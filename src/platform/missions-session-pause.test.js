// Misiones (diarias sembradas por fecha + semanal), recordatorio de sesión y pausa voluntaria.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ECONOMY, DAILY_MISSIONS, dailyMissions } from '../rules/economy.js';
import { defaultState as baseDefaultState } from './state.js';
import { unlockEverything } from './features.js';
// En estos tests el jugador ya lo tiene todo desbloqueado; los bloqueos se prueban en features.test.js.
const defaultState = (opts) => unlockEverything(baseDefaultState(opts));
import { ensureMissions as ensureMissionsFor, trackMission, swapMission, swapCandidate, claimMission, claimWeekly, missionsView } from './missions.js';
import { touchSession, reminderDue, acknowledgeReminder, sessionMinutes, SESSION_GAP_MS } from './session.js';
import { startPause, isPaused, settlePause, PAUSE_OPTIONS } from './pause.js';
import { makePlatform, fakeClock } from './testkit.js';
import { createMemoryStorage } from './store.js';
import { createPlatform } from './platform.js';
import { localDayIndex } from './clock.js';

// Estos tests de misiones asumen los 3 juegos disponibles (la selección por disponibilidad está en features.test.js).
const ALL = { available: ['mines', 'towers', 'derby'] };
const ensureMissions = (d, date) => ensureMissionsFor(d, date, ALL);
const def = (id) => DAILY_MISSIONS.find((m) => m.id === id);

// --- Misiones ----------------------------------------------------------------------------------

test('misiones del día: las 3 de dailyMissions(fecha), iguales para todos', () => {
  const a = defaultState();
  const b = defaultState();
  ensureMissions(a, '2026-11-23');
  ensureMissions(b, '2026-11-23');
  assert.deepEqual(a.missions.ids, dailyMissions('2026-11-23').map((m) => m.id));
  assert.deepEqual(a.missions.ids, b.missions.ids);
  assert.equal(a.missions.ids.length, ECONOMY.dailyMissionCount);
  ensureMissions(a, '2026-11-24');
  assert.deepEqual(a.missions.ids, dailyMissions('2026-11-24').map((m) => m.id));
});

test('misiones: si el reloj retrocede se conservan las del día más nuevo (no se re-cobran)', () => {
  const d = defaultState();
  ensureMissions(d, '2026-11-24');
  const id = d.missions.ids[0];
  d.missions.completed[id] = true;
  d.missions.claimed[id] = true;
  ensureMissions(d, '2026-11-23');
  assert.equal(d.missions.date, '2026-11-24');
  assert.equal(claimMission(d, id).reason, 'claimed');
});

test('misiones: el progreso cuenta solo, se cumple en la meta y se reclama una vez', () => {
  const d = defaultState();
  ensureMissions(d, '2026-11-23');
  const id = d.missions.ids[0];
  const m = def(id);
  assert.equal(claimMission(d, id).reason, 'not-completed');
  for (let i = 0; i < m.target - 1; i++) {
    if (m.event === 'distinctGames') trackMission(d, 'distinctGames', 1, { gameId: ['mines', 'towers', 'derby'][i] });
    else trackMission(d, m.event, 1);
  }
  assert.equal(missionsView(d).daily[0].completed, false);
  const res = m.event === 'distinctGames' ? trackMission(d, 'distinctGames', 1, { gameId: 'derby' }) : trackMission(d, m.event, 1);
  assert.deepEqual(res.completed.map((x) => x.id), [id]);
  const c = claimMission(d, id);
  assert.deepEqual(c.reward, { fichas: m.fichas, xp: m.xp, streakFreezes: 0 });
  assert.equal(claimMission(d, id).reason, 'claimed');
  assert.equal(d.weekly.completed, 1);
});

test('misiones: "juega una ronda de cada juego" cuenta juegos distintos, no rondas', () => {
  const d = defaultState();
  ensureMissions(d, '2026-11-23');
  trackMission(d, 'distinctGames', 1, { gameId: 'mines' });
  trackMission(d, 'distinctGames', 1, { gameId: 'mines' });
  trackMission(d, 'distinctGames', 1, { gameId: 'towers' });
  assert.equal(d.missions.counters.distinctGames, 2);
});

test('misiones: eventos desconocidos o cantidades no válidas se ignoran', () => {
  const d = defaultState();
  ensureMissions(d, '2026-11-23');
  assert.equal(trackMission(d, 'minutosJugados', 30).ignored, true); // tipo prohibido: tiempo de juego
  assert.equal(trackMission(d, 'rounds', -3).ignored, true);
  assert.deepEqual(d.missions.counters, {});
});

test('cambio de misión: una vez al día, sustituta sembrada por la fecha y solo si no está cumplida', () => {
  const d = defaultState();
  ensureMissions(d, '2026-11-23');
  const [first, second] = d.missions.ids;
  const expected = swapCandidate('2026-11-23', d.missions.ids);
  const r = swapMission(d, first);
  assert.equal(r.ok, true);
  assert.equal(r.replacement.id, expected.id);
  assert.ok(!d.missions.ids.includes(first));
  assert.equal(new Set(d.missions.ids).size, 3);
  assert.equal(swapMission(d, second).reason, 'used');
  // Otro jugador el mismo día obtiene la misma sustituta (no depende de cómo juega)
  const e = defaultState();
  ensureMissions(e, '2026-11-23');
  assert.equal(swapMission(e, e.missions.ids[2]).replacement.id, expected.id);
  // Al día siguiente se puede volver a cambiar
  ensureMissions(d, '2026-11-24');
  assert.equal(d.missions.swapUsed, false);
});

test('cambio de misión: no se puede cambiar una misión ya cumplida', () => {
  const d = defaultState();
  ensureMissions(d, '2026-11-23');
  const id = d.missions.ids[1];
  d.missions.completed[id] = true;
  assert.equal(swapMission(d, id).reason, 'completed');
});

test('semanal: 12 misiones diarias cumplidas en la semana → fichas, XP y 1 comodín', () => {
  const d = defaultState();
  ensureMissions(d, '2026-11-23'); // lunes
  d.weekly.completed = ECONOMY.weeklyMission.target - 1;
  assert.equal(claimWeekly(d).reason, 'not-completed');
  d.weekly.completed += 1;
  const r = claimWeekly(d);
  assert.equal(r.ok, true);
  assert.equal(r.reward.fichas, ECONOMY.weeklyMission.fichas);
  assert.equal(d.streak.freezes, Math.min(ECONOMY.maxStreakFreezes, ECONOMY.weeklyMission.streakFreezes));
  assert.equal(claimWeekly(d).reason, 'claimed');
  ensureMissions(d, '2026-11-29'); // domingo: misma semana ISO
  assert.equal(d.weekly.claimed, true);
  ensureMissions(d, '2026-11-30'); // lunes siguiente: se renueva
  assert.deepEqual(d.weekly, { week: '2026-W49', completed: 0, claimed: false });
});

test('plataforma: completar una misión emite mission:completed y reclamarla acredita y sube XP', () => {
  const { platform, typesOf } = makePlatform();
  const m = platform.view().missions.daily[0];
  const ctx = platform.createGameContext('zona-de-strike');
  const target = m.target;
  for (let i = 0; i < target; i++) {
    if (m.event === 'distinctGames') platform.createGameContext(['zona-de-strike', 'subida-al-palco', 'derby-de-jonrones'][i]).round.start();
    else if (m.event === 'rounds') { ctx.round.start(); ctx.round.end(); }
    else ctx.missions.track(m.event, 1);
  }
  assert.ok(typesOf('mission:completed').some((e) => e.payload.mission.id === m.id));
  const before = platform.view();
  const r = platform.claimMission(m.id);
  assert.equal(r.ok, true);
  assert.equal(platform.view().xpTotal, before.xpTotal + m.xp);
  assert.ok(platform.view().balance >= before.balance + m.fichas);
});

// --- Recordatorio de sesión ------------------------------------------------------------------

test('recordatorio: 30 min por defecto, desactivable y con 15/60 min', () => {
  const d = defaultState();
  const t0 = Date.parse('2026-11-23T10:00:00');
  touchSession(d, t0);
  assert.equal(reminderDue(d, t0 + 29 * 60000), false);
  assert.equal(reminderDue(d, t0 + 30 * 60000), true);
  assert.equal(sessionMinutes(d, t0 + 30 * 60000), 30);
  d.settings.reminderMinutes = 60;
  assert.equal(reminderDue(d, t0 + 30 * 60000), false);
  d.settings.reminderMinutes = 15;
  assert.equal(reminderDue(d, t0 + 15 * 60000), true);
  d.settings.reminderMinutes = 0;
  assert.equal(reminderDue(d, t0 + 600 * 60000), false);
});

test('recordatorio: nunca interrumpe una ronda; tras responder, el siguiente llega un intervalo después', () => {
  const d = defaultState();
  const t0 = Date.parse('2026-11-23T10:00:00');
  touchSession(d, t0);
  assert.equal(reminderDue(d, t0 + 40 * 60000, { inRound: true }), false);
  assert.equal(reminderDue(d, t0 + 40 * 60000), true);
  acknowledgeReminder(d, t0 + 40 * 60000);
  assert.equal(reminderDue(d, t0 + 60 * 60000), false);
  assert.equal(reminderDue(d, t0 + 70 * 60000), true);
});

test('sesión: sobrevive a recargar; 30 min sin actividad o reloj hacia atrás abren otra', () => {
  const d = defaultState();
  const t0 = Date.parse('2026-11-23T10:00:00');
  assert.equal(touchSession(d, t0), true);
  assert.equal(touchSession(d, t0 + 10 * 60000), false);
  assert.equal(d.session.startedAt, t0);
  assert.equal(touchSession(d, t0 + 10 * 60000 + SESSION_GAP_MS + 1), true);
  const t1 = d.session.startedAt;
  assert.equal(touchSession(d, t1 - 60000), true);
});

test('plataforma: el recordatorio se emite al terminar la ronda, no durante', () => {
  const clock = fakeClock('2026-11-23T10:00:00');
  const { platform, typesOf } = makePlatform({ clock });
  const ctx = platform.createGameContext('zona-de-strike');
  ctx.round.start();
  for (let i = 0; i < 31; i++) { // la app late cada pocos segundos con la pestaña visible
    clock.addMinutes(1);
    assert.equal(platform.tick().reminderDue, false); // ronda en curso: no interrumpe
  }
  assert.equal(typesOf('session:reminder').length, 0);
  assert.equal(ctx.round.end().reminderDue, true);
  assert.equal(typesOf('session:reminder').length, 1);
  assert.equal(typesOf('session:reminder')[0].payload.minutes, 31);
  platform.acknowledgeReminder();
  assert.equal(platform.tick().reminderDue, false);
});

// --- Pausa voluntaria --------------------------------------------------------------------------

test('pausa: 24 h o 7 días; no se acorta, solo se alarga', () => {
  const d = defaultState();
  const t0 = Date.parse('2026-11-23T10:00:00');
  const r = startPause(d, t0, '7d', 20415);
  assert.equal(r.until, t0 + PAUSE_OPTIONS['7d'].ms);
  assert.equal(isPaused(d, t0 + 1), true);
  assert.equal(startPause(d, t0 + 1, '24h', 20415).reason, 'shorter');
  assert.equal(d.pause.until, t0 + PAUSE_OPTIONS['7d'].ms);
  assert.equal(isPaused(d, t0 + PAUSE_OPTIONS['7d'].ms), false);
  assert.throws(() => startPause(d, t0, '1h', 1));
});

test('plataforma: la pausa bloquea jugar y el bono, y la racha queda congelada', () => {
  const clock = fakeClock('2026-11-23T10:00:00');
  const storage = createMemoryStorage();
  const { platform } = makePlatform({ clock, storage });
  platform.claimDaily(); // día 1 de la racha
  platform.startPause('7d');
  const ctx = platform.createGameContext('derby-de-jonrones');
  assert.equal(ctx.isPaused(), true);
  assert.deepEqual(ctx.wallet.chargeEntry(20), { ok: false, reason: 'paused' });
  assert.deepEqual(ctx.round.start(), { ok: false, reason: 'paused' });
  clock.addDays(1);
  assert.equal(platform.view().streak.state, 'paused');
  assert.equal(platform.claimDaily().reason, 'paused');
  // "Recargar" no quita la pausa
  const reloaded = createPlatform({ storage, now: clock.now });
  assert.equal(reloaded.view().pause.active, true);
  // Termina la pausa (7 días después, una hora más tarde): la racha sigue en el día 2
  clock.set('2026-11-30T11:00:00');
  assert.equal(reloaded.view().pause.active, false);
  reloaded.tick();
  const r = reloaded.claimDaily();
  assert.equal(r.ok, true);
  assert.equal(r.cycleDay, 2);
});

test('settlePause: sin cobro previo no toca la racha', () => {
  const d = defaultState();
  const t0 = Date.parse('2026-11-23T10:00:00');
  startPause(d, t0, '24h', localDayIndex(t0));
  assert.equal(settlePause(d, t0 + 1, localDayIndex), false);
  assert.equal(settlePause(d, t0 + PAUSE_OPTIONS['24h'].ms, localDayIndex), true);
  assert.equal(d.streak.lastClaimDay, null);
  assert.equal(d.pause, null);
});

test('borrar el perfil: vuelve a pedir +18 y el saldo inicial, pero conserva una pausa activa', () => {
  const { platform } = makePlatform();
  platform.claimDaily();
  platform.startPause('24h');
  const r = platform.resetAll();
  assert.equal(r.keptPause, true);
  const v = platform.view();
  assert.equal(v.age, null);
  assert.equal(v.profile, null);
  assert.equal(v.balance, ECONOMY.startingBalance);
  assert.equal(v.pause.active, true);
  assert.equal(v.streak.streak, 0);
});
