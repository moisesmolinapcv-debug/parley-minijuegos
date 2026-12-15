// Desbloqueo progresivo (D-25), primer ingreso (D-29), ronda reanudada (D-23) y misiones solo con
// juegos disponibles. Lo que no está desbloqueado NO corre: ni racha, ni misiones, ni ranking.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ECONOMY, FEATURE_IDS, dailyMissions, DAILY_MISSIONS } from '../rules/economy.js';
import { defaultState, migrate, SCHEMA_VERSION } from './state.js';
import { featureView, profilePromptDue, unlockEverything } from './features.js';
import { ensureMissions, trackMission, pickDailyMissions, missionAvailable, claimMission, swapMission } from './missions.js';
import * as wallet from './wallet.js';
import { availableRulesIds, GAMES } from './games.js';
import { makePlatform, fakeClock } from './testkit.js';
import { createMemoryStorage } from './store.js';
import { createPlatform } from './platform.js';
import { localDayIndex } from './clock.js';

/** Juega una ronda con fichas del N1 de Zona de Strike. */
function playRound(platform, { payout = 0 } = {}) {
  const ctx = platform.createGameContext('zona-de-strike');
  assert.ok(ctx.wallet.chargeEntry(20).ok);
  ctx.round.start();
  if (payout) ctx.wallet.payout(payout);
  ctx.xp.add(ECONOMY.xp.perAttempt);
  ctx.missions.track('minesCashouts', 1);
  ctx.round.end();
  ctx.dispose();
}

const first = (o = {}) => makePlatform({ unlockAll: false, profile: false, ...o });

// --- Primera visita ----------------------------------------------------------------------------

test('primera visita: solo fichas, mapa de niveles y estrellas; sin perfil hasta después de la 1.ª ronda', () => {
  const { platform } = first();
  const v = platform.view();
  assert.equal(v.profile, null);
  assert.equal(v.balance, ECONOMY.startingBalance);
  assert.deepEqual(Object.keys(v.features.unlocked).filter((id) => v.features.unlocked[id]), ['fichas', 'levelMap', 'stars']);
  assert.equal(v.features.pending, null);
  assert.equal(v.profilePrompt, null);
  assert.equal(v.roundsDone, 0);
  assert.equal(v.inRound, false);
});

test('el primer día no hay bono de racha: la racha no corre antes de desbloquearse', () => {
  const { platform } = first();
  assert.equal(platform.view().streak.state, 'locked');
  const res = platform.claimDaily();
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'locked');
  assert.equal(platform.view().balance, ECONOMY.startingBalance);
  assert.equal(platform.store.get().streak.lastClaimDay, null);
});

test('las misiones no cuentan eventos antes de desbloquearse (y no se acumula nada)', () => {
  const { platform } = first();
  playRound(platform);
  playRound(platform);
  assert.deepEqual(platform.store.get().missions.counters, {});
  assert.equal(platform.store.get().stats.missionsCompleted, 0);
  const d = platform.store.get();
  assert.equal(trackMission(structuredClone(d), 'rounds', 5).locked, true);
  assert.equal(claimMission(structuredClone(d), d.missions.ids[0]).reason, 'locked');
  assert.equal(swapMission(structuredClone(d), d.missions.ids[0]).reason, 'locked');
});

test('el ranking no suma puntos antes de desbloquearse', () => {
  const { platform } = first();
  playRound(platform, { payout: 55 });
  const s = platform.store.get();
  assert.equal(s.ranking.points, 0);
  assert.equal(s.stats.roundFichasWon, 55); // el premio sí se paga: solo los puntos esperan
  const open = unlockEverything(defaultState());
  wallet.payout(open, 40);
  assert.equal(open.ranking.points, 40);
  const locked = defaultState();
  wallet.payout(locked, 40);
  assert.equal(locked.ranking.points, 0);
});

test('la XP sí corre desde la primera ronda', () => {
  const { platform } = first();
  playRound(platform);
  assert.equal(platform.view().xpTotal, ECONOMY.xp.perAttempt);
});

// --- Secuencia de desbloqueos ----------------------------------------------------------------

test('tras la 1.ª ronda con fichas llega la barra de nivel de jugador y se ofrece apodo y avatar', () => {
  const { platform, typesOf } = first();
  const ctx = platform.createGameContext('zona-de-strike');
  ctx.round.start();
  assert.equal(platform.view().features.unlocked.playerLevel, false); // empezar no basta: debe terminar
  ctx.round.end();
  const v = platform.view();
  assert.equal(v.features.unlocked.playerLevel, true);
  assert.equal(v.roundsDone, 1);
  assert.equal(v.features.pending.id, 'playerLevel');
  assert.match(v.features.pending.text, /nivel de jugador/);
  assert.equal(v.profilePrompt, 'afterRound');
  assert.deepEqual(typesOf('feature:unlocked').map((e) => e.payload.id), ['playerLevel']);
});

test('la práctica no cuenta: sin round.end no se desbloquea nada', () => {
  const { platform } = first();
  platform.createGameContext('zona-de-strike').progress.markTutorialDone();
  assert.equal(platform.view().features.unlocked.playerLevel, false);
});

test('misiones al superar el N3, ranking al desbloquear el N5; cada uno se anuncia una vez y desde entonces corre', () => {
  const { platform, typesOf } = first();
  const ctx = platform.createGameContext('zona-de-strike');
  ctx.progress.completeLevel({ level: 1, stars: 1 });
  ctx.progress.completeLevel({ level: 2, stars: 1 });
  assert.equal(platform.view().features.unlocked.missions, false);
  ctx.progress.completeLevel({ level: 3, stars: 1 });
  assert.equal(platform.view().features.unlocked.missions, true);
  assert.equal(platform.view().features.unlocked.ranking, false);
  ctx.progress.completeLevel({ level: 4, stars: 1 }); // abre el N5
  assert.equal(platform.view().features.unlocked.ranking, true);
  assert.deepEqual(typesOf('feature:unlocked').map((e) => e.payload.id), ['missions', 'ranking']);
  ctx.missions.track('minesCashouts', 2);
  assert.equal(platform.store.get().missions.counters.minesCashouts, 2);
  ctx.wallet.payout(30);
  assert.equal(platform.store.get().ranking.points, 30);
});

test('la racha aparece al volver otro día (la 2.ª visita es el día 1) y no el mismo día', () => {
  const { platform, clock } = first();
  clock.addHours(3); // mismo día local
  platform.tick();
  assert.equal(platform.view().features.unlocked.streak, false);
  clock.set('2026-11-24T09:00:00');
  platform.tick();
  assert.equal(platform.view().features.unlocked.streak, true);
  assert.equal(platform.view().streak.state, 'available');
  const res = platform.claimDaily();
  assert.equal(res.ok, true);
  assert.equal(res.cycleDay, 1);
  assert.equal(platform.store.get().streak.streak, 1);
});

test('si dos tarjetas "¡Nuevo!" coinciden, se presenta una y la otra espera; descartar es una sola vez', () => {
  const { platform, clock } = first();
  platform.createGameContext('zona-de-strike').round.end(); // playerLevel
  clock.set('2026-11-24T09:00:00');
  platform.tick(); // racha, sin haber descartado la primera
  let v = platform.view();
  assert.equal(v.features.unlocked.playerLevel && v.features.unlocked.streak, true);
  assert.equal(v.features.pending.id, 'playerLevel');
  assert.equal(v.features.visible.playerLevel, true);
  assert.equal(v.features.visible.streak, false);
  platform.dismissFeatureIntro('playerLevel');
  v = platform.view();
  assert.equal(v.features.pending.id, 'streak');
  assert.equal(v.features.visible.streak, true);
  platform.dismissFeatureIntro('streak');
  platform.dismissFeatureIntro('streak'); // repetir no cambia nada
  v = platform.view();
  assert.equal(v.features.pending, null);
  assert.equal(v.features.visible.playerLevel && v.features.visible.streak, true);
});

test('lo desbloqueado no se vuelve a esconder al recargar', () => {
  const storage = createMemoryStorage();
  const clock = fakeClock();
  const a = makePlatform({ storage, clock, unlockAll: false, profile: false });
  a.platform.createGameContext('zona-de-strike').round.end();
  const b = createPlatform({ storage, now: clock.now });
  assert.equal(b.view().features.unlocked.playerLevel, true);
  assert.equal(b.view().roundsDone, 1);
});

test('"Borrar mi progreso" reinicia la secuencia', () => {
  const { platform } = first();
  platform.createGameContext('zona-de-strike').round.end();
  assert.equal(platform.view().features.unlocked.playerLevel, true);
  platform.resetAll();
  assert.equal(platform.view().features.unlocked.playerLevel, false);
  assert.equal(platform.view().age, null);
});

// --- Apodo y avatar (D-29) ---------------------------------------------------------------------

test('apodo y avatar: se ofrecen tras la 1.ª ronda, se pueden saltar y se vuelven a ofrecer al aparecer el ranking', () => {
  const { platform } = first();
  assert.equal(platform.view().profilePrompt, null);
  const ctx = platform.createGameContext('zona-de-strike');
  ctx.round.end();
  assert.equal(platform.view().profilePrompt, 'afterRound');
  assert.equal(platform.dismissProfilePrompt(), true);
  assert.equal(platform.view().profilePrompt, null);
  assert.equal(platform.dismissProfilePrompt(), false);
  for (const level of [1, 2, 3, 4]) ctx.progress.completeLevel({ level, stars: 1 });
  assert.equal(platform.view().profilePrompt, 'atRanking');
  platform.dismissProfilePrompt();
  assert.equal(platform.view().profilePrompt, null);
  assert.equal(platform.view().profile, null); // sin apodo: se juega igual
});

test('si saltó la 1.ª oferta con el ranking ya abierto, no se repite de inmediato', () => {
  const { platform } = first();
  const ctx = platform.createGameContext('zona-de-strike');
  for (const level of [1, 2, 3, 4]) ctx.progress.completeLevel({ level, stars: 1 });
  ctx.round.end();
  assert.equal(platform.view().profilePrompt, 'afterRound');
  platform.dismissProfilePrompt();
  assert.equal(platform.view().profilePrompt, null);
});

test('guardar el perfil (por la oferta) apaga las dos ofertas', () => {
  const { platform } = first();
  platform.createGameContext('zona-de-strike').round.end();
  const res = platform.saveProfile({ nickname: 'PanaJonronero', avatar: 'fanatica-gorra', team: null });
  assert.equal(res.ok, true);
  assert.equal(res.first, true);
  assert.equal(platform.view().profilePrompt, null);
  assert.deepEqual(platform.store.get().profilePrompts, { afterRound: true, atRanking: true });
  assert.equal(profilePromptDue(platform.store.get()), null);
});

// --- Ronda reanudada (D-23) --------------------------------------------------------------------

test('ctx.round.resume(): marca la ronda en curso sin contarla otra vez', () => {
  const { platform, typesOf } = first();
  const ctx = platform.createGameContext('zona-de-strike');
  ctx.wallet.chargeEntry(20);
  ctx.round.start();
  const before = structuredClone(platform.store.get().stats);
  const gameRounds = platform.store.get().games.mines.rounds;
  ctx.dispose(); // la página se recargó
  assert.equal(platform.view().inRound, false);

  const again = platform.createGameContext('zona-de-strike');
  assert.equal(again.round.active, false);
  assert.deepEqual(again.round.resume(), { ok: true });
  assert.equal(again.round.active, true);
  assert.equal(platform.view().inRound, true);
  assert.equal(platform.isInRound(), true);
  assert.deepEqual(platform.store.get().stats, before); // no cuenta rondas
  assert.equal(platform.store.get().games.mines.rounds, gameRounds);
  assert.equal(typesOf('round:started').length, 1);
  assert.equal(typesOf('round:resumed').length, 1);
  assert.equal(platform.store.get().wallet.spent, 20); // sin segunda entrada
  again.round.end();
  assert.equal(platform.view().inRound, false);
  assert.equal(platform.store.get().stats.roundsDone, 1);
});

test('ctx.round.resume(): la recarga gratis queda bloqueada mientras dura la ronda', () => {
  const { platform } = makePlatform();
  const ctx = platform.createGameContext('zona-de-strike');
  ctx.round.resume();
  assert.equal(ctx.wallet.recharge().reason, 'in-round');
  ctx.round.end();
});

// --- Misiones solo con juegos disponibles -----------------------------------------------------

test('los 3 juegos tienen `load`: availableRulesIds devuelve mines, towers y derby; si se filtra a 2 juegos, no propone el Derby', () => {
  assert.deepEqual(availableRulesIds(), GAMES.filter((g) => g.load).map((g) => g.rulesId));
  assert.deepEqual(availableRulesIds(), ['mines', 'towers', 'derby']);
  for (let i = 0; i < 90; i++) {
    const date = new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10);
    const ids = pickDailyMissions(date, ['mines', 'towers']).map((m) => m.id);
    assert.equal(ids.length, ECONOMY.dailyMissionCount);
    for (const id of ids) {
      const ev = DAILY_MISSIONS.find((m) => m.id === id).event;
      assert.ok(!['homeRuns', 'distinctGames'].includes(ev), `${date}: ${id}`);
    }
  }
  const d = defaultState();
  ensureMissions(d, '2026-11-23');
  assert.ok(d.missions.ids.every((id) => missionAvailable(DAILY_MISSIONS.find((m) => m.id === id))));
});

test('con los 3 juegos disponibles, la selección es idéntica a dailyMissions de las reglas', () => {
  for (const date of ['2026-11-23', '2026-11-24', '2026-12-01', '2027-01-15']) {
    assert.deepEqual(pickDailyMissions(date, ['mines', 'towers', 'derby']).map((m) => m.id), dailyMissions(date).map((m) => m.id));
  }
});

test('el cambio de misión tampoco propone juegos no disponibles', () => {
  const d = unlockEverything(defaultState());
  ensureMissions(d, '2026-11-23');
  const res = swapMission(d, d.missions.ids[0]);
  if (res.ok) assert.ok(missionAvailable(res.replacement));
});

// --- Migración de perfiles existentes ---------------------------------------------------------

const OLD = (o) => ({
  v: 1,
  createdAt: Date.parse('2026-11-01T10:00:00'),
  age: 'adult',
  profile: { nickname: 'ChamoBatazo', avatar: 'pelotera-casco', team: 'toninas' },
  wallet: { balance: 1234, earned: 500, spent: 200, recharges: 1 },
  xp: { total: 640 },
  streak: { streak: 4, lastClaimDay: 20800, freezes: 1, best: 6 },
  clock: { maxDay: 20800 },
  ranking: { week: '2026-W47', points: 310 },
  games: { mines: { level: 6, stars: { 1: 3, 2: 2, 3: 1, 4: 1, 5: 1 }, rounds: 12, tutorialDone: true } },
  stats: { rounds: 12, missionsCompleted: 3, bonusesClaimed: 4, roundFichasWon: 900, bestDerbyFeet: 0 },
  ...o,
});

test('migración v1 → v2: un perfil que ya jugaba no pierde nada y queda con lo que le corresponde desbloqueado', () => {
  assert.equal(SCHEMA_VERSION, 2);
  const old = OLD();
  const { state, from } = migrate(old);
  assert.equal(from, 1);
  assert.equal(state.v, 2);
  // todo lo ganado se queda
  assert.equal(state.wallet.balance, 1234);
  assert.equal(state.wallet.earned, 500);
  assert.equal(state.xp.total, 640);
  assert.deepEqual(state.streak, { streak: 4, lastClaimDay: 20800, freezes: 1, best: 6 });
  assert.equal(state.ranking.points, 310);
  assert.deepEqual(state.profile, { nickname: 'ChamoBatazo', avatar: 'pelotera-casco', team: 'toninas' });
  assert.equal(state.games.mines.level, 6);
  assert.equal(state.games.mines.stars[1], 3);
  assert.equal(state.stats.missionsCompleted, 3);
  assert.equal(state.stats.roundsDone, 12);
  // y se desbloquea todo lo que su progreso merece, sin tarjetas pendientes ni oferta de perfil
  for (const id of FEATURE_IDS) assert.equal(state.features.unlocked.includes(id), true, id);
  assert.deepEqual(state.features.seen, state.features.unlocked);
  assert.equal(profilePromptDue(state), null);
  assert.equal(featureView(state).pending, null);
  assert.equal(state.features.firstDay, Math.min(localDayIndex(old.createdAt), 20800));
});

test('migración v1 → v2: un perfil casi nuevo no se desbloquea de más', () => {
  const { state } = migrate({ v: 1, age: 'adult', profile: { nickname: 'Novato123', avatar: 'fanatica-gorra' }, wallet: { balance: 1000 }, createdAt: Date.now() });
  assert.deepEqual(state.features.unlocked, ['fichas', 'levelMap', 'stars']);
  assert.equal(state.stats.roundsDone, 0);
  assert.equal(state.wallet.balance, 1000);
});

test('migración v1 → v2: también por lo que ya hizo (bono cobrado, misión cumplida, puntos de ranking)', () => {
  const { state } = migrate({ v: 1, age: 'adult', profile: { nickname: 'Novato123', avatar: 'fanatica-gorra' }, wallet: { balance: 1000 }, createdAt: Date.now(), stats: { rounds: 0, bonusesClaimed: 1, missionsCompleted: 1 }, ranking: { week: '2026-W47', points: 5 } });
  assert.equal(state.features.unlocked.includes('streak'), true);
  assert.equal(state.features.unlocked.includes('missions'), true);
  assert.equal(state.features.unlocked.includes('ranking'), true);
});

test('migración v1 → v2: las misiones del día con juegos sin jugar se cambian sin tocar contadores', () => {
  const missions = { day: 20800, date: '2026-11-23', ids: ['jonrones', 'pisos', 'cobros'], counters: { minesCashouts: 2, homeRuns: 0 }, completed: {}, claimed: {}, swapUsed: false, swappedOut: [], games: [] };
  const { state } = migrate(OLD({ missions }));
  assert.equal(state.missions.ids.length, 3);
  assert.ok(state.missions.ids.includes('cobros'));
  for (const id of state.missions.ids) assert.ok(missionAvailable(DAILY_MISSIONS.find((m) => m.id === id)), id);
  assert.equal(new Set(state.missions.ids).size, 3);
  assert.equal(state.missions.counters.minesCashouts, 2);
});

test('migración v1 → v2 a través del store: se guarda ya en la versión nueva', () => {
  const KEY = 'parley-mini-juegos';
  const storage = createMemoryStorage({ [KEY]: JSON.stringify(OLD()) });
  const platform = createPlatform({ storage, now: fakeClock('2026-11-20T10:00:00').now });
  assert.equal(platform.store.status().migratedFrom, 1);
  assert.equal(platform.view().balance, 1234);
  assert.equal(platform.view().features.unlocked.ranking, true);
  assert.equal(JSON.parse(storage.getItem(KEY)).v, 2);
});

test('saneado: ids de desbloqueo desconocidos se descartan y lo siempre disponible no se pierde', () => {
  const { state } = migrate({ v: 2, age: 'adult', features: { unlocked: ['missions', 'inventada'], firstDay: 5, seen: ['ranking', 'missions'] } });
  assert.deepEqual(state.features.unlocked, ['fichas', 'levelMap', 'stars', 'missions']);
  assert.deepEqual(state.features.seen, ['missions']); // una función bloqueada no se da por vista
  const { state: broken } = migrate({ v: 2, age: 'adult', features: 'roto', profilePrompts: 7 });
  assert.deepEqual(broken.features.unlocked, ['fichas', 'levelMap', 'stars']);
  assert.deepEqual(broken.profilePrompts, { afterRound: false, atRanking: false });
});
