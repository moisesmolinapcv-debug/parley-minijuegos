// state.js — Esquema del estado guardado (versión, valores por defecto, saneado y migraciones).
// El estado es un objeto JSON plano. Todo lo que viene de localStorage pasa por sanitizeState:
// un campo corrupto vuelve a su valor por defecto sin tumbar el resto del progreso.

import { ECONOMY, FEATURE_IDS, unlockedFeatures, cosmeticById, derbyCosmeticUnlocksForLevel } from '../rules/economy.js';
import { defaultSettings, sanitizeSettings } from './settings.js';
import { sanitizeProfile } from './profile.js';
import { localDayIndex } from './clock.js';
import { ALWAYS_UNLOCKED } from './features.js';
import { reconcileMissions } from './missions.js';

export const SCHEMA_VERSION = 2;

export const GAME_IDS = Object.freeze(['mines', 'towers', 'derby']);

/** Estado inicial de un jugador nuevo. */
export function defaultState({ now = Date.now(), prefersReducedMotion = false } = {}) {
  return {
    v: SCHEMA_VERSION,
    createdAt: now,
    age: null, // null = sin responder · 'adult' = confirmó +18 · 'minor' = dijo que no
    profile: null, // { nickname, avatar, team }
    wallet: { balance: ECONOMY.startingBalance, earned: 0, spent: 0, recharges: 0 },
    xp: { total: 0 },
    streak: { streak: 0, lastClaimDay: null, freezes: 0, best: 0 },
    clock: { maxDay: null }, // mayor día local visto: si la fecha retrocede, el bono se bloquea
    missions: null, // { day, date, ids, counters, completed, claimed, swapUsed, swappedOut, games }
    weekly: null, // { week, completed, claimed }
    ranking: { week: null, points: 0, hadActivity: false, lastSettlement: null }, // puntos = premios de ronda de la semana (Fase 6)
    rewards: { redeemed: [] }, // comprobantes de PREMIOS DEMO canjeados (Fase 6)
    cosmetics: { owned: [], equipped: {} }, // cosméticos desbloqueados y equipados (D-39)
    history: [], // últimas 10 rondas verificables { game, level, seed, commit, summary, at }
    games: Object.fromEntries(GAME_IDS.map((g) => [g, { level: 1, stars: {}, rounds: 0, tutorialDone: false }])),
    stats: { rounds: 0, roundsDone: 0, missionsCompleted: 0, bonusesClaimed: 0, roundFichasWon: 0, bestDerbyFeet: 0 },
    // Desbloqueo progresivo (D-25): lo desbloqueado, el día de la primera visita y las tarjetas "¡Nuevo!" ya vistas.
    features: { unlocked: [...ALWAYS_UNLOCKED], firstDay: null, seen: [] },
    // Apodo y avatar se ofrecen una vez tras la 1.ª ronda con fichas y otra al aparecer el ranking (D-29).
    profilePrompts: { afterRound: false, atRanking: false },
    settings: defaultSettings({ prefersReducedMotion }),
    pause: null, // { startedAt, until, fromDay, option }
    session: { startedAt: null, lastActiveAt: null, lastReminderAt: null },
  };
}

// --- Saneado ---------------------------------------------------------------------------------

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const int = (v, fallback, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  (Number.isSafeInteger(v) && v >= min && v <= max ? v : fallback);
const intOrNull = (v, min = -1e7, max = 1e7) => (Number.isSafeInteger(v) && v >= min && v <= max ? v : null);
const time = (v) => (Number.isFinite(v) && v > 0 && v < 8.64e15 ? v : null);
const str = (v, fallback = null, max = 64) => (typeof v === 'string' && v.length <= max ? v : fallback);
const bool = (v, fallback = false) => (typeof v === 'boolean' ? v : fallback);
const intMap = (v, max = 1e9) => {
  const out = {};
  if (!isObj(v)) return out;
  for (const [k, n] of Object.entries(v)) if (k.length <= 32 && Number.isSafeInteger(n) && n >= 0 && n <= max) out[k] = n;
  return out;
};
const strList = (v, maxLen = 16) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.length <= 32).slice(0, maxLen) : []);
const boolMap = (v) => {
  const out = {};
  if (!isObj(v)) return out;
  for (const [k, b] of Object.entries(v)) if (k.length <= 32 && b === true) out[k] = true;
  return out;
};

function sanitizeMissions(m) {
  if (!isObj(m) || !Number.isSafeInteger(m.day) || typeof m.date !== 'string' || !Array.isArray(m.ids)) return null;
  return {
    day: m.day,
    date: str(m.date, '', 10),
    ids: strList(m.ids, ECONOMY.dailyMissionCount),
    counters: intMap(m.counters),
    completed: boolMap(m.completed),
    claimed: boolMap(m.claimed),
    swapUsed: bool(m.swapUsed),
    swappedOut: strList(m.swappedOut, 8),
    games: strList(m.games, 8),
  };
}

function sanitizeWeekly(w) {
  if (!isObj(w) || typeof w.week !== 'string') return null;
  return { week: str(w.week, '', 10), completed: int(w.completed, 0, 0, 1000), claimed: bool(w.claimed) };
}

function sanitizePause(p) {
  if (!isObj(p)) return null;
  const startedAt = time(p.startedAt);
  const until = time(p.until);
  if (!startedAt || !until || until <= startedAt) return null;
  return { startedAt, until, fromDay: intOrNull(p.fromDay), option: str(p.option, '24h', 8) };
}

function sanitizeFeatures(f) {
  const ids = (v) => (Array.isArray(v) ? v.filter((x) => FEATURE_IDS.includes(x)) : []);
  const unlocked = new Set([...ALWAYS_UNLOCKED, ...ids(f?.unlocked)]);
  return {
    unlocked: FEATURE_IDS.filter((id) => unlocked.has(id)),
    firstDay: intOrNull(f?.firstDay),
    seen: [...new Set(ids(f?.seen))].filter((id) => unlocked.has(id)),
  };
}

function sanitizeGame(g, d) {
  if (!isObj(g)) return { ...d, stars: {} };
  return {
    level: int(g.level, d.level, 1, 100),
    stars: intMap(g.stars, 3),
    rounds: int(g.rounds, 0),
    tutorialDone: bool(g.tutorialDone),
  };
}

function sanitizeRedeemed(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const r of list.slice(0, 50)) {
    if (!isObj(r)) continue;
    const receiptId = str(r.receiptId, null, 48);
    const rewardId = str(r.rewardId, null, 64);
    const title = str(r.title, null, 96);
    const costFichas = int(r.costFichas, -1, 1, 1e7);
    const redeemedAt = time(r.redeemedAt);
    if (!receiptId || !rewardId || !title || costFichas < 1 || !redeemedAt) continue;
    out.push({
      receiptId,
      rewardId,
      title,
      badge: 'PREMIO DEMO',
      category: str(r.category, 'demo', 32),
      costFichas,
      nickname: str(r.nickname, 'Jugador', 48),
      redeemedAt,
      isDemo: true,
      disclaimer: str(r.disclaimer, 'Comprobante de demostración (PREMIO DEMO). Sin valor monetario ni envío físico.', 160),
    });
  }
  return out;
}

function sanitizeHistory(list) {
  if (!Array.isArray(list)) return [];
  const VALID_GAMES = new Set(['zona-de-strike', 'subida-al-palco', 'derby-de-jonrones']);
  const out = [];
  for (const h of list.slice(0, 10)) {
    if (!isObj(h) || !VALID_GAMES.has(h.game)) continue;
    const seed = str(h.seed, null, 16);
    const level = int(h.level, -1, 1, 100);
    if (!seed || !/^[0-9a-f]{16}$/.test(seed) || level < 1) continue;
    const commit = str(h.commit, null, 64);
    out.push({
      game: h.game,
      level,
      seed,
      commit: commit && /^[0-9a-f]{64}$/.test(commit) ? commit : null,
      summary: str(h.summary, '', 160),
      at: time(h.at) ?? 0,
    });
  }
  return out;
}

function sanitizeSettlement(s) {
  if (!isObj(s) || typeof s.weekKey !== 'string') return null;
  const weekKey = str(s.weekKey, '', 10);
  const rank = int(s.rank, 0, 1, 100);
  if (!weekKey || rank < 1) return null;
  const cosmetic = s.cosmetic && cosmeticById(s.cosmetic) ? s.cosmetic : null;
  return {
    weekKey,
    eligible: s.eligible === true,
    rank,
    division: isObj(s.division) ? { id: str(s.division.id, 'novato', 24), name: str(s.division.name, 'Grada Novato', 48) } : null,
    fichas: int(s.fichas, 0),
    demoPrize: bool(s.demoPrize),
    prizeTitle: str(s.prizeTitle, null, 96),
    cosmetic,
    settledAt: time(s.settledAt) ?? 0,
    seen: bool(s.seen),
  };
}

function highestClearedLevel(g) {
  let max = Number.isInteger(g?.level) && g.level > 1 ? g.level - 1 : 0;
  for (const [k, v] of Object.entries(g?.stars ?? {})) {
    const lvl = Number(k);
    if (Number.isInteger(lvl) && v >= 1 && lvl > max) max = lvl;
  }
  return max;
}

function sanitizeCosmetics(raw, derbyGame) {
  const src = isObj(raw) ? raw : {};
  const ownedSet = new Set();
  if (Array.isArray(src.owned)) {
    for (const id of src.owned) {
      if (typeof id === 'string' && cosmeticById(id)) ownedSet.add(id);
    }
  }
  for (const id of derbyCosmeticUnlocksForLevel(highestClearedLevel(derbyGame))) ownedSet.add(id);
  const owned = [...ownedSet];
  const equipped = {};
  if (isObj(src.equipped)) {
    for (const [cat, id] of Object.entries(src.equipped)) {
      const c = typeof id === 'string' ? cosmeticById(id) : null;
      if (c && c.category === cat && ownedSet.has(c.id)) equipped[cat] = c.id;
    }
  }
  return { owned, equipped };
}

/** Normaliza un estado (ya migrado a la versión actual) campo por campo. */
export function sanitizeState(raw, { now = Date.now(), prefersReducedMotion = false } = {}) {
  const d = defaultState({ now, prefersReducedMotion });
  const s = isObj(raw) ? raw : {};
  const wallet = isObj(s.wallet) ? s.wallet : {};
  const streak = isObj(s.streak) ? s.streak : {};
  const stats = isObj(s.stats) ? s.stats : {};
  const session = isObj(s.session) ? s.session : {};
  const games = isObj(s.games) ? s.games : {};
  const sanitizedGames = Object.fromEntries(GAME_IDS.map((g) => [g, sanitizeGame(games[g], d.games[g])]));
  const st = {
    v: SCHEMA_VERSION,
    createdAt: time(s.createdAt) ?? d.createdAt,
    age: s.age === 'adult' || s.age === 'minor' ? s.age : null,
    profile: sanitizeProfile(s.profile),
    wallet: {
      balance: int(wallet.balance, d.wallet.balance),
      earned: int(wallet.earned, 0),
      spent: int(wallet.spent, 0),
      recharges: int(wallet.recharges, 0),
    },
    xp: { total: int(s.xp?.total, 0) },
    streak: {
      streak: int(streak.streak, 0),
      lastClaimDay: intOrNull(streak.lastClaimDay),
      freezes: int(streak.freezes, 0, 0, ECONOMY.maxStreakFreezes),
      best: int(streak.best, 0),
    },
    clock: { maxDay: intOrNull(s.clock?.maxDay) },
    missions: sanitizeMissions(s.missions),
    weekly: sanitizeWeekly(s.weekly),
    ranking: {
      week: str(s.ranking?.week, null, 10),
      points: int(s.ranking?.points, 0),
      hadActivity: bool(s.ranking?.hadActivity),
      lastSettlement: sanitizeSettlement(s.ranking?.lastSettlement),
    },
    rewards: { redeemed: sanitizeRedeemed(s.rewards?.redeemed) },
    cosmetics: sanitizeCosmetics(s.cosmetics, sanitizedGames.derby),
    history: sanitizeHistory(s.history),
    games: sanitizedGames,
    stats: {
      rounds: int(stats.rounds, 0),
      missionsCompleted: int(stats.missionsCompleted, 0),
      bonusesClaimed: int(stats.bonusesClaimed, 0),
      roundsDone: int(stats.roundsDone, 0),
      roundFichasWon: int(stats.roundFichasWon, 0),
      bestDerbyFeet: int(stats.bestDerbyFeet, 0),
    },
    features: sanitizeFeatures(s.features),
    profilePrompts: { afterRound: bool(s.profilePrompts?.afterRound), atRanking: bool(s.profilePrompts?.atRanking) },
    settings: sanitizeSettings(s.settings, d.settings),
    pause: sanitizePause(s.pause),
    session: {
      startedAt: time(session.startedAt),
      lastActiveAt: time(session.lastActiveAt),
      lastReminderAt: time(session.lastReminderAt),
    },
  };
  // Sin respuesta +18 no puede haber perfil: se vuelve a pedir todo en orden.
  if (st.age !== 'adult') st.profile = null;
  if (st.streak.best < st.streak.streak) st.streak.best = st.streak.streak;
  return st;
}

// --- Migraciones -----------------------------------------------------------------------------

/**
 * MIGRATIONS[n] convierte un estado de la versión n en uno de la versión n + 1.
 * Versión 0 = formato del prototipo, sin campo `v` y con los datos sueltos en la raíz
 * ({ fichas, xp, apodo, ... }). Para un cambio futuro de esquema se añade MIGRATIONS[1], etc.
 */
export const MIGRATIONS = Object.freeze({
  0: (old) => ({
    v: 1,
    createdAt: old.createdAt,
    age: old.mayorDeEdad === true ? 'adult' : old.mayorDeEdad === false ? 'minor' : null,
    profile: old.apodo ? { nickname: old.apodo, avatar: old.avatar, team: old.equipo ?? null } : null,
    wallet: { balance: old.fichas },
    xp: { total: typeof old.xp === 'number' ? old.xp : old.xp?.total },
    streak: old.racha && typeof old.racha === 'object' ? old.racha : undefined,
    settings: old.ajustes,
  }),
  /**
   * 1 → 2 (desbloqueo progresivo, D-25): un perfil que ya jugaba no pierde nada. Lo ganado se queda
   * y se desbloquea lo que corresponde a su progreso (por la tabla de las reglas y por lo que ya
   * hizo: haber cobrado un bono, cumplido una misión o sumado puntos de ranking). Sus tarjetas
   * "¡Nuevo!" se dan por vistas y, si ya tenía perfil, no se le vuelve a ofrecer apodo y avatar.
   * Las misiones del día que proponen juegos todavía sin jugar se reemplazan por otras.
   */
  1: (old) => {
    const base = sanitizeState({ ...old, v: 1 });
    const lastDay = base.clock.maxDay;
    const created = localDayIndex(base.createdAt);
    const firstDay = lastDay !== null ? Math.min(created, lastDay) : created;
    const evidence = [];
    const everPlayed = base.stats.rounds > 0 || base.xp.total > 0 || Object.values(base.games).some((g) => g.rounds > 0);
    if (everPlayed) evidence.push('playerLevel');
    if (base.stats.missionsCompleted > 0 || (base.weekly?.completed ?? 0) > 0) evidence.push('missions');
    if (base.stats.bonusesClaimed > 0 || base.streak.lastClaimDay !== null || base.streak.streak > 0) evidence.push('streak');
    if (base.ranking.points > 0) evidence.push('ranking');
    const after = unlockedFeatures({ games: base.games, rounds: base.stats.rounds, firstDay, lastDay, unlocked: evidence });
    const unlocked = FEATURE_IDS.filter((id) => after[id]);
    const hasProfile = base.profile !== null;
    return {
      ...old,
      v: 2,
      stats: { ...(isObj(old.stats) ? old.stats : {}), roundsDone: base.stats.rounds },
      missions: reconcileMissions(base.missions),
      features: { unlocked, firstDay, seen: unlocked },
      profilePrompts: { afterRound: hasProfile, atRanking: hasProfile },
    };
  },
});

/**
 * Lleva cualquier objeto leído de localStorage a la versión actual.
 * Devuelve { state, from, future } — `future` indica datos de una versión más nueva que este código.
 */
export function migrate(raw, opts = {}) {
  if (!isObj(raw)) return { state: defaultState(opts), from: null, future: false };
  let from = Number.isSafeInteger(raw.v) && raw.v >= 0 ? raw.v : 0;
  if (from > SCHEMA_VERSION) {
    // Datos de una versión futura: se aprovecha lo que se entienda (sanitize) y se avisa.
    return { state: sanitizeState(raw, opts), from, future: true };
  }
  let cur = raw;
  const start = from;
  while (from < SCHEMA_VERSION) {
    const step = MIGRATIONS[from];
    if (!step) throw new Error(`Falta la migración ${from} → ${from + 1}`);
    cur = step(cur);
    from += 1;
  }
  return { state: sanitizeState(cur, opts), from: start, future: false };
}
