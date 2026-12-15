// platform.js — Fachada de la plataforma: une store, billetera, XP, racha, misiones, sesión y
// pausa, y emite eventos por el bus. Sin DOM: la UI (src/app/) solo llama a estas acciones y
// escucha los eventos. Los juegos usan createGameContext() (contrato en README.md).

import { dayIndex, isoWeek, newStarRewards, entryCost, DERBY_COSMETICS, cosmeticById, derbyCosmeticUnlocksForLevel } from '../rules/economy.js';
import { LEVELS } from '../rules/levels.js';
import { buildWeeklyBoard, weeklyRankingPayout } from '../rules/ranking.js';
import { DEMO_REWARDS, demoRewardById, canRedeemDemoReward, buildDemoReceipt } from '../rules/rewards.js';
import { FAIRNESS_GAMES } from '../rules/fairness.js';
import { CONFIG } from './config.js';
import { createEventBus } from './events.js';
import { createStore } from './store.js';
import { defaultState } from './state.js';
import { localDateKey, localDayIndex } from './clock.js';
import * as wallet from './wallet.js';
import { addXp, levelInfo } from './progression.js';
import { observeDay, streakStatus, claimStreak } from './streak.js';
import { ensureMissions, trackMission, claimMission, claimWeekly, swapMission, missionsView, MISSION_EVENTS } from './missions.js';
import { touchSession, reminderDue, acknowledgeReminder, sessionMinutes } from './session.js';
import { isPaused, pauseStatus, startPause, settlePause } from './pause.js';
import { sanitizeSettings } from './settings.js';
import { validateNickname } from './profile.js';
import { avatarById, teamById } from './universe.js';
import { GAMES, gameById, gameCardInfo, isAvailable } from './games.js';
import { observeFirstDay, refreshFeatures, featureView, markFeatureSeen, profilePromptDue, isUnlocked } from './features.js';

/**
 * Eventos del bus (payload entre paréntesis):
 *  state:changed (state) · wallet:changed ({ balance, delta, source }) · xp:changed ({ total, gained })
 *  level:up ({ level, fichas, rank, rankChanged }) · daily:claimed (resultado de claimStreak + fichas/xp)
 *  mission:completed ({ mission }) · mission:claimed ({ mission, reward }) · weekly:completed ({ mission })
 *  recharge ({ added, balance }) · settings:changed (settings) · pause:started ({ until })
 *  round:started ({ gameId }) · round:resumed ({ gameId }) · round:ended ({ gameId }) · session:reminder ({ minutes })
 *  feature:unlocked ({ id, text }) · profile:changed (perfil)
 *  storage:error (status)
 */
export function createPlatform({ storage = null, now = Date.now, prefersReducedMotion = false, bus = createEventBus(), key = CONFIG.STORAGE_KEY } = {}) {
  const store = createStore({ storage, now, prefersReducedMotion, key });
  let roundGame = null; // juego con una ronda en curso (el recordatorio espera a que termine)
  let roundPassCounted = false; // evita contar 'passes' más de una vez en la misma ronda (BUG-02)

  function unlockCosmeticOnDraft(draft, id, emit) {
    const cosmetic = typeof id === 'string' ? cosmeticById(id) : null;
    if (!cosmetic) return { ok: false, reason: 'not-found' };
    if (!draft.cosmetics) draft.cosmetics = { owned: [], equipped: {} };
    if (draft.cosmetics.owned.includes(cosmetic.id)) {
      return { ok: true, unlocked: false, duplicate: true, cosmetic };
    }
    draft.cosmetics.owned = [...draft.cosmetics.owned, cosmetic.id];
    emit?.('cosmetic:unlocked', { cosmetic });
    return { ok: true, unlocked: true, duplicate: false, cosmetic };
  }

  function syncDerbyUnlocksOnDraft(draft, emit) {
    const g = draft.games?.derby;
    let highest = Number.isInteger(g?.level) && g.level > 1 ? g.level - 1 : 0;
    for (const [k, v] of Object.entries(g?.stars ?? {})) {
      const lvl = Number(k);
      if (Number.isInteger(lvl) && v >= 1 && lvl > highest) highest = lvl;
    }
    const unlockedIds = [];
    for (const id of derbyCosmeticUnlocksForLevel(highest)) {
      const r = unlockCosmeticOnDraft(draft, id, emit);
      if (r.unlocked) unlockedIds.push(id);
    }
    return unlockedIds;
  }

  // Mantenimiento antes de cada acción: cierra pausas vencidas, registra el día, renueva misiones
  // y liquida/renueva el ranking semanal. Todo es idempotente.
  function housekeep(draft, t, emit) {
    const dateKey = localDateKey(t);
    const day = dayIndex(dateKey);
    settlePause(draft, t, localDayIndex);
    observeDay(draft, day);
    observeFirstDay(draft, day);
    ensureMissions(draft, dateKey);
    const week = isoWeek(dateKey);
    if (draft.ranking.week === null) {
      draft.ranking = { week, points: 0, hadActivity: false, lastSettlement: draft.ranking.lastSettlement ?? null };
    } else if (week > draft.ranking.week) {
      const prevWeek = draft.ranking.week;
      const hadActivity = draft.ranking.hadActivity === true || draft.ranking.points > 0;
      const settlement = weeklyRankingPayout({
        weekKey: prevWeek,
        playerPoints: draft.ranking.points,
        optedOut: draft.settings.rankingOptOut === true,
        hadActivity: isUnlocked(draft, 'ranking') && hadActivity,
      });
      let lastSettlement = draft.ranking.lastSettlement ?? null;
      if (settlement.eligible) {
        const credited = settlement.fichas > 0 ? wallet.credit(draft, settlement.fichas, 'ranking') : 0;
        if (credited > 0) emit?.('wallet:changed', { balance: draft.wallet.balance, delta: credited, source: 'ranking' });
        if (settlement.cosmetic) unlockCosmeticOnDraft(draft, settlement.cosmetic, emit);
        lastSettlement = {
          weekKey: settlement.weekKey,
          eligible: true,
          rank: settlement.rank,
          division: settlement.division ? { id: settlement.division.id, name: settlement.division.name } : null,
          fichas: credited,
          demoPrize: settlement.demoPrize,
          prizeTitle: settlement.prize?.title ?? null,
          cosmetic: settlement.cosmetic,
          settledAt: t,
          seen: false,
        };
        emit?.('ranking:settled', lastSettlement);
      }
      draft.ranking = { week, points: 0, hadActivity: false, lastSettlement };
    }
  }

  /** Ejecuta una acción sobre un borrador del estado y emite sus eventos al terminar. */
  function act(fn) {
    const events = [];
    const emit = (type, payload) => events.push([type, payload]);
    const before = store.status().persistent;
    const result = store.update((draft) => {
      const t = now();
      housekeep(draft, t, emit);
      const out = fn(draft, t, emit);
      // Desbloqueo progresivo (D-25): tras cada acción se mira si algo nuevo se abrió.
      for (const f of refreshFeatures(draft)) emit('feature:unlocked', { id: f.id, text: f.text });
      return out;
    });
    for (const [type, payload] of events) bus.emit(type, payload);
    bus.emit('state:changed', store.get());
    const st = store.status();
    if (st.error && before !== st.persistent) bus.emit('storage:error', st);
    return result;
  }

  // Acredita fichas y XP de una recompensa y emite los eventos de nivel.
  function grant(draft, { fichas = 0, xp = 0, source }, emit) {
    let credited = 0;
    if (fichas > 0) {
      credited = wallet.credit(draft, fichas, source);
      emit('wallet:changed', { balance: draft.wallet.balance, delta: credited, source });
    }
    let levelUps = [];
    if (xp > 0) {
      const res = addXp(draft, xp);
      levelUps = res.levelUps;
      emit('xp:changed', { total: draft.xp.total, gained: res.gained });
      for (const lu of levelUps) {
        emit('wallet:changed', { balance: draft.wallet.balance, delta: lu.fichas, source: 'levelUp' });
        emit('level:up', lu);
      }
    }
    return { fichas: credited, xp: Math.floor(xp), levelUps };
  }

  function emitMissionResults(res, emit) {
    for (const m of res.completed ?? []) emit('mission:completed', { mission: m });
    if (res.weeklyCompleted) emit('weekly:completed', {});
  }

  // --- Vista para la UI --------------------------------------------------------------------

  function view() {
    const s = store.get();
    const t = now();
    const dateKey = localDateKey(t);
    const day = dayIndex(dateKey);
    const paused = isPaused(s, t);
    return {
      now: t,
      dateKey,
      day,
      age: s.age,
      profile: s.profile,
      balance: s.wallet.balance,
      wallet: { ...s.wallet },
      xpTotal: s.xp.total,
      level: levelInfo(s.xp.total),
      streak: streakStatus(s, day, { paused }),
      missions: missionsView(s),
      pause: pauseStatus(s, t),
      ranking: { ...s.ranking },
      rewardsRedeemed: s.rewards.redeemed,
      cosmetics: structuredClone(s.cosmetics),
      history: s.history,
      settings: s.settings,
      stats: s.stats,
      games: GAMES.map((g) => ({ ...g, available: isAvailable(g), ...gameCardInfo(s, g) })),
      features: featureView(s),
      profilePrompt: profilePromptDue(s),
      roundsDone: s.stats.roundsDone,
      inRound: roundGame !== null,
      canRecharge: wallet.canRecharge(s),
      session: { minutes: sessionMinutes(s, t) },
      storage: store.status(),
    };
  }

  // --- Acciones de la UI -------------------------------------------------------------------

  function confirmAge(isAdult) {
    return act((d) => {
      d.age = isAdult ? 'adult' : 'minor';
      return d.age;
    });
  }

  function saveProfile({ nickname, avatar, team = null }) {
    const nick = validateNickname(nickname);
    if (!nick.ok) return nick;
    if (!avatarById(avatar)) return { ok: false, error: 'Elige un avatar.' };
    if (team !== null && !teamById(team)) return { ok: false, error: 'Ese equipo no existe en la Liga Estelar.' };
    return act((d, t, emit) => {
      if (d.age !== 'adult') return { ok: false, error: 'Primero confirma que tienes 18 años o más.' };
      const first = d.profile === null;
      d.profile = { nickname: nick.value, avatar, team };
      d.profilePrompts = { afterRound: true, atRanking: true };
      if (first) touchSession(d, t);
      emit('profile:changed', d.profile);
      return { ok: true, profile: d.profile, first };
    });
  }

  /** Descarta la tarjeta "¡Nuevo!" de una función (se muestra una sola vez). */
  function dismissFeatureIntro(id) {
    return act((d) => markFeatureSeen(d, id));
  }

  /** El jugador saltó la oferta de apodo y avatar (D-29): no se repite hasta que aparezca el ranking. */
  function dismissProfilePrompt() {
    return act((d) => {
      const due = profilePromptDue(d);
      if (!due) return false;
      d.profilePrompts[due] = true;
      if (due === 'afterRound' && d.features.unlocked.includes('ranking')) d.profilePrompts.atRanking = true;
      return true;
    });
  }

  function claimDaily({ useFreeze = true } = {}) {
    return act((d, t, emit) => {
      const res = claimStreak(d, localDayIndex(t), { useFreeze, paused: isPaused(d, t) });
      if (!res.ok) return res;
      const granted = grant(d, { fichas: res.totals.fichas, xp: res.totals.xp, source: 'bonus' }, emit);
      d.stats.bonusesClaimed += 1;
      const out = { ...res, fichas: granted.fichas, xp: granted.xp, levelUps: granted.levelUps };
      emit('daily:claimed', out);
      return out;
    });
  }

  function claimMissionAction(id) {
    return act((d, t, emit) => {
      const res = claimMission(d, id);
      if (!res.ok) return res;
      const granted = grant(d, { fichas: res.reward.fichas, xp: res.reward.xp, source: 'mission' }, emit);
      const out = { ...res, ...granted };
      emit('mission:claimed', out);
      return out;
    });
  }

  function claimWeeklyAction() {
    return act((d, t, emit) => {
      const res = claimWeekly(d);
      if (!res.ok) return res;
      const granted = grant(d, { fichas: res.reward.fichas, xp: res.reward.xp, source: 'mission' }, emit);
      const out = { ...res, ...granted };
      emit('mission:claimed', out);
      return out;
    });
  }

  function swapMissionAction(id) {
    return act((d, t, emit) => {
      const res = swapMission(d, id);
      if (res.ok) emitMissionResults(res, emit);
      return res;
    });
  }

  function updateSettings(patch) {
    return act((d, t, emit) => {
      const merged = { ...d.settings, ...patch, volumes: { ...d.settings.volumes, ...(patch.volumes ?? {}) } };
      d.settings = sanitizeSettings(merged, d.settings);
      emit('settings:changed', d.settings);
      return d.settings;
    });
  }

  function startPauseAction(optionId) {
    return act((d, t, emit) => {
      const res = startPause(d, t, optionId, localDayIndex(t));
      if (res.ok) emit('pause:started', { until: res.until, extended: res.extended });
      return res;
    });
  }

  function rechargeAction() {
    return act((d, t, emit) => {
      const res = wallet.recharge(d);
      if (res.ok) {
        emit('recharge', res);
        emit('wallet:changed', { balance: res.balance, delta: res.added, source: 'recharge' });
      }
      return res;
    });
  }

  /** Latido de la app (cada ~30 s con la pestaña visible, o tras una interacción). */
  function tick() {
    return act((d, t, emit) => {
      touchSession(d, t);
      const due = reminderDue(d, t, { inRound: roundGame !== null });
      if (due) emit('session:reminder', { minutes: sessionMinutes(d, t) });
      return { reminderDue: due };
    });
  }

  function acknowledgeReminderAction() {
    return act((d, t) => acknowledgeReminder(d, t));
  }

  /**
   * Borra el progreso local (Ajustes → Datos). Se vuelve a pedir el +18 y se devuelve el saldo
   * inicial. Una pausa voluntaria activa SE CONSERVA: borrar datos no debe saltarse la pausa.
   */
  function resetAll() {
    const t = now();
    const s = store.get();
    const keepPause = isPaused(s, t) ? s.pause : null;
    const fresh = defaultState({ now: t, prefersReducedMotion });
    fresh.pause = keepPause;
    try { storage?.removeItem?.(`${key}:respaldo`); } catch { /* nada */ }
    for (const gk of CONFIG.GAME_STORAGE_KEYS) {
      try { storage?.removeItem?.(gk); } catch { /* nada */ }
    }
    store.replace(fresh);
    roundGame = null;
    roundPassCounted = false;
    bus.emit('state:changed', store.get());
    return { ok: true, keptPause: Boolean(keepPause) };
  }

  function reload() {
    store.reload();
    bus.emit('state:changed', store.get());
  }

  // --- Contrato con los juegos -------------------------------------------------------------

  /**
   * Contexto que recibe un juego en mount(el, ctx). Ver src/platform/README.md.
   * `onExit` lo llama el juego para volver al lobby. dispose() lo llama la plataforma al desmontar.
   */
  function createGameContext(gameId, { onExit = () => {}, initialView = 'play' } = {}) {
    const game = gameById(gameId) ?? GAMES.find((g) => g.rulesId === gameId);
    if (!game) throw new RangeError(`Juego desconocido: ${gameId}`);
    const { rulesId } = game;
    const viewMode = initialView === 'map' ? 'map' : 'play';
    let disposed = false;
    const unsubs = [];
    const guard = () => {
      if (disposed) throw new Error('El contexto del juego ya se cerró (unmount)');
    };
    const paused = () => isPaused(store.get(), now());

    const ctx = {
      gameId: game.id,
      rulesId,
      initialView: viewMode,
      wallet: {
        get balance() { return store.get().wallet.balance; },
        /** Cobra la entrada de un intento. { ok, balance } o { ok: false, reason: 'insufficient' | 'paused' }. */
        chargeEntry(amount) {
          guard();
          if (paused()) return { ok: false, reason: 'paused' };
          return act((d, t, emit) => {
            const res = wallet.chargeEntry(d, amount);
            if (res.ok && amount > 0) emit('wallet:changed', { balance: d.wallet.balance, delta: -amount, source: 'entry' });
            return res;
          });
        },
        /** Paga el premio de la ronda truncado hacia abajo y con tope. Devuelve las fichas pagadas. */
        payout(amount) {
          guard();
          return act((d, t, emit) => {
            const fichas = wallet.payout(d, amount);
            if (fichas > 0) emit('wallet:changed', { balance: d.wallet.balance, delta: fichas, source: 'round' });
            return fichas;
          });
        },
        canRecharge() { return wallet.canRecharge(store.get()); },
        /** Recarga gratis del bullpen (solo con saldo bajo; nunca en mitad de una ronda). */
        recharge() {
          guard();
          if (roundGame !== null) return { ok: false, reason: 'in-round' };
          return rechargeAction();
        },
      },
      xp: {
        /** Suma XP. Devuelve { xp, fichas, levelUps }. */
        add(amount) {
          guard();
          return act((d, t, emit) => grant(d, { xp: amount, source: 'levelUp' }, emit));
        },
      },
      missions: {
        /** Reporta un evento de misión (MISSION_EVENTS). Devuelve las misiones cumplidas ahora. */
        track(event, amount = 1) {
          guard();
          return act((d, t, emit) => {
            const res = trackMission(d, event, amount, { gameId: rulesId });
            emitMissionResults(res, emit);
            return res.completed;
          });
        },
        events: MISSION_EVENTS,
      },
      progress: {
        get() { return structuredClone(store.get().games[rulesId]); },
        /**
         * Nivel superado con `stars` (1–3). Paga solo las estrellas NUEVAS (newStarRewards de las
         * reglas), desbloquea el siguiente nivel y cuenta las misiones 'passes' (máx. 1 por ronda
         * o cuando `countPass !== false`) y 'newStars'.
         */
        completeLevel({ level, stars, countPass = true }) {
          guard();
          const cfg = LEVELS[rulesId][level - 1];
          if (!cfg) throw new RangeError('Nivel no válido');
          if (!Number.isInteger(stars) || stars < 1 || stars > 3) throw new RangeError('Estrellas no válidas');
          return act((d, t, emit) => {
            const g = d.games[rulesId];
            const prev = g.stars[level] ?? 0;
            const rewards = newStarRewards(entryCost(cfg), prev, stars);
            g.stars[level] = Math.max(prev, stars);
            if (level >= g.level && level < LEVELS[rulesId].length) g.level = level + 1;
            const granted = grant(d, { fichas: rewards.fichas, xp: rewards.xp, source: 'star' }, emit);
            const shouldCountPass = countPass !== false && !roundPassCounted;
            if (shouldCountPass && roundGame === game.id) roundPassCounted = true;
            const res1 = shouldCountPass ? trackMission(d, 'passes', 1) : { completed: [] };
            const res2 = rewards.newStars > 0 ? trackMission(d, 'newStars', rewards.newStars) : { completed: [] };
            emitMissionResults({ completed: [...res1.completed, ...res2.completed], weeklyCompleted: Boolean(res1.weeklyCompleted || res2.weeklyCompleted) }, emit);
            const newCosmetics = rulesId === 'derby' ? syncDerbyUnlocksOnDraft(d, emit) : [];
            return { ...granted, newStars: rewards.newStars, newCosmetics };
          });
        },
        /** Marca el tutorial (primer intento gratis del Nivel 1) como usado. */
        markTutorialDone() {
          guard();
          return act((d) => { d.games[rulesId].tutorialDone = true; });
        },
      },
      round: {
        /** Empieza una ronda (después de chargeEntry). Cuenta la misión 'rounds' y 'distinctGames'. */
        start() {
          guard();
          if (paused()) return { ok: false, reason: 'paused' };
          roundGame = game.id;
          roundPassCounted = false;
          return act((d, t, emit) => {
            touchSession(d, t);
            d.games[rulesId].rounds += 1;
            d.stats.rounds += 1;
            const a = trackMission(d, 'rounds', 1);
            const b = trackMission(d, 'distinctGames', 1, { gameId: rulesId });
            emitMissionResults({ completed: [...a.completed, ...b.completed], weeklyCompleted: a.weeklyCompleted || b.weeklyCompleted }, emit);
            emit('round:started', { gameId: game.id });
            return { ok: true };
          });
        },
        /**
         * Retoma una ronda guardada (la página se recargó a mitad de ronda): la marca como en curso
         * SIN contarla otra vez (no suma `rounds`, no cuenta misiones ni cobra entrada).
         */
        resume() {
          guard();
          if (paused()) return { ok: false, reason: 'paused' };
          roundGame = game.id;
          roundPassCounted = false;
          return act((d, t, emit) => {
            touchSession(d, t);
            emit('round:resumed', { gameId: game.id });
            return { ok: true };
          });
        },
        /** Termina la ronda. Opcionalmente guarda su registro verificable (`meta: { level, seed, commit, summary }`). */
        end(meta = null) {
          guard();
          roundGame = null;
          roundPassCounted = false;
          return act((d, t, emit) => {
            touchSession(d, t);
            d.stats.roundsDone += 1; // ronda con fichas terminada: la práctica nunca llama a round.end
            if (isUnlocked(d, 'ranking')) d.ranking.hadActivity = true;
            if (meta && meta.seed) {
              pushFairnessRecord(d, { game: game.id, level: meta.level, seed: meta.seed, commit: meta.commit ?? null, summary: meta.summary ?? '' }, t, emit);
            }
            emit('round:ended', { gameId: game.id });
            const due = reminderDue(d, t);
            if (due) emit('session:reminder', { minutes: sessionMinutes(d, t) });
            return { reminderDue: due };
          });
        },
        get active() { return roundGame === game.id; },
      },
      fairness: {
        record({ level, seed, commit = null, summary = '' }) {
          guard();
          return recordFairness({ game: game.id, level, seed, commit, summary });
        },
      },
      cosmetics: {
        owned() { guard(); return [...store.get().cosmetics.owned]; },
        equipped() { guard(); return { ...store.get().cosmetics.equipped }; },
        unlock(id) { guard(); return unlockCosmeticAction(id); },
        equip(id) { guard(); return equipCosmeticAction(id); },
        unequip(categoryOrId) { guard(); return unequipCosmeticAction(categoryOrId); },
      },
      /** Ajustes actuales (copia de solo lectura). */
      get settings() { return Object.freeze(structuredClone(store.get().settings)); },
      onSettingsChange(fn) {
        guard();
        const off = bus.on('settings:changed', fn);
        unsubs.push(off);
        return off;
      },
      isPaused: paused,
      /** El juego pide volver al lobby. */
      onExit() {
        if (disposed) return;
        onExit();
      },
    };
    Object.defineProperty(ctx, 'dispose', {
      enumerable: false,
      value() {
        if (disposed) return;
        disposed = true;
        if (roundGame === game.id) {
          roundGame = null;
          roundPassCounted = false;
        }
        for (const off of unsubs) off();
      },
    });
    return ctx;
  }

  // --- Fase 6: Ranking semanal simulado, Premios Demo y Verificación de equidad ------------------

  function rankingBoard() {
    const s = store.get();
    const weekKey = s.ranking.week ?? isoWeek(localDateKey(now()));
    return buildWeeklyBoard({
      weekKey,
      playerPoints: s.ranking.points,
      playerName: s.profile?.nickname ?? 'Jugador',
      playerTeam: s.profile?.team ?? null,
      playerAvatar: s.profile?.avatar ?? null,
      optedOut: s.settings.rankingOptOut === true,
    });
  }

  function redeemReward(rewardId) {
    const reward = demoRewardById(rewardId);
    if (!reward) return { ok: false, reason: 'not-found' };
    return act((d, t, emit) => {
      const paused = isPaused(d, t);
      const check = canRedeemDemoReward(reward, { balance: d.wallet.balance, paused });
      if (!check.ok) return check;
      const spent = wallet.spend(d, reward.costFichas);
      if (!spent.ok) return { ok: false, reason: 'insufficient-fichas', missing: reward.costFichas - d.wallet.balance };
      const receipt = buildDemoReceipt(reward, { nickname: d.profile?.nickname ?? 'Jugador', redeemedCount: d.rewards.redeemed.length }, t);
      d.rewards.redeemed = [receipt, ...d.rewards.redeemed].slice(0, 50);
      emit('wallet:changed', { balance: d.wallet.balance, delta: -reward.costFichas, source: 'reward' });
      emit('reward:redeemed', { reward, receipt, balance: d.wallet.balance });
      return { ok: true, receipt, balance: d.wallet.balance };
    });
  }

  function pushFairnessRecord(draft, { game, level, seed, commit = null, summary = '' }, t, emit) {
    if (!FAIRNESS_GAMES.includes(game)) return null;
    const cleanSeed = typeof seed === 'string' ? seed.trim().toLowerCase() : '';
    if (!/^[0-9a-f]{16}$/.test(cleanSeed)) return null;
    const lvl = Number(level);
    if (!Number.isInteger(lvl) || lvl < 1 || lvl > 100) return null;
    const cleanCommit = typeof commit === 'string' && /^[0-9a-f]{64}$/i.test(commit.trim()) ? commit.trim().toLowerCase() : null;
    const entry = {
      game,
      level: lvl,
      seed: cleanSeed,
      commit: cleanCommit,
      summary: typeof summary === 'string' ? summary.slice(0, 160) : '',
      at: t,
    };
    draft.history = [entry, ...draft.history.filter((x) => !(x.game === entry.game && x.seed === entry.seed))].slice(0, 10);
    emit('fairness:recorded', entry);
    return entry;
  }

  function recordFairness(payload) {
    return act((d, t, emit) => pushFairnessRecord(d, payload ?? {}, t, emit));
  }

  function unlockCosmeticAction(id) {
    return act((d, _t, emit) => unlockCosmeticOnDraft(d, id, emit));
  }

  function equipCosmeticAction(id) {
    const cosmetic = typeof id === 'string' ? cosmeticById(id) : null;
    if (!cosmetic) return { ok: false, reason: 'not-found' };
    return act((d, _t, emit) => {
      if (!d.cosmetics.owned.includes(cosmetic.id)) return { ok: false, reason: 'locked' };
      d.cosmetics.equipped = { ...d.cosmetics.equipped, [cosmetic.category]: cosmetic.id };
      emit('cosmetic:equipped', { category: cosmetic.category, id: cosmetic.id, equipped: { ...d.cosmetics.equipped } });
      return { ok: true, cosmetic, equipped: { ...d.cosmetics.equipped } };
    });
  }

  function unequipCosmeticAction(categoryOrId) {
    if (typeof categoryOrId !== 'string' || !categoryOrId) return { ok: false, reason: 'not-found' };
    return act((d, _t, emit) => {
      const byId = cosmeticById(categoryOrId);
      const category = byId ? byId.category : categoryOrId;
      if (byId && d.cosmetics.equipped[category] !== byId.id) {
        return { ok: true, equipped: { ...d.cosmetics.equipped } };
      }
      if (!Object.prototype.hasOwnProperty.call(d.cosmetics.equipped, category)) {
        return { ok: true, equipped: { ...d.cosmetics.equipped } };
      }
      const next = { ...d.cosmetics.equipped };
      delete next[category];
      d.cosmetics.equipped = next;
      emit('cosmetic:equipped', { category, id: null, equipped: { ...next } });
      return { ok: true, equipped: { ...next } };
    });
  }

  function acknowledgeSettlement() {
    return act((d) => {
      if (d.ranking.lastSettlement) d.ranking.lastSettlement.seen = true;
      return Boolean(d.ranking.lastSettlement);
    });
  }

  const rankingApi = {
    board: rankingBoard,
    lastSettlement: () => structuredClone(store.get().ranking.lastSettlement),
    acknowledgeSettlement,
  };

  const cosmeticsApi = {
    catalog: () => DERBY_COSMETICS,
    owned: () => [...store.get().cosmetics.owned],
    equipped: () => ({ ...store.get().cosmetics.equipped }),
    unlock: unlockCosmeticAction,
    equip: equipCosmeticAction,
    unequip: unequipCosmeticAction,
  };

  const rewardsApi = {
    catalog: () => DEMO_REWARDS,
    redeemed: () => structuredClone(store.get().rewards.redeemed),
    redeem: redeemReward,
  };

  const fairnessApi = {
    recent: () => structuredClone(store.get().history),
    record: recordFairness,
  };

  // Estado listo al crear la plataforma (renueva día/misiones si hace falta).
  act(() => {});

  return {
    bus,
    store,
    now,
    view,
    isInRound: () => roundGame !== null,
    confirmAge,
    saveProfile,
    claimDaily,
    dismissFeatureIntro,
    dismissProfilePrompt,
    claimMission: claimMissionAction,
    claimWeekly: claimWeeklyAction,
    swapMission: swapMissionAction,
    updateSettings,
    startPause: startPauseAction,
    recharge: rechargeAction,
    tick,
    acknowledgeReminder: acknowledgeReminderAction,
    resetAll,
    reload,
    createGameContext,
    ranking: rankingApi,
    rewards: rewardsApi,
    fairness: fairnessApi,
    cosmetics: cosmeticsApi,
  };
}
