// Billetera, XP/nivel/rango y racha diaria, con las cifras importadas de src/rules/economy.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ECONOMY, levelUpReward, RANKS, totalXpToReach, streakReward, dailyRewardTotals } from '../rules/economy.js';
import { defaultState as baseDefaultState } from './state.js';
import { unlockEverything } from './features.js';
// En estos tests el jugador ya lo tiene todo desbloqueado; los bloqueos se prueban en features.test.js.
const defaultState = (opts) => unlockEverything(baseDefaultState(opts));
import * as wallet from './wallet.js';
import { addXp, levelInfo } from './progression.js';
import { streakStatus, claimStreak } from './streak.js';
import { makePlatform, fakeClock } from './testkit.js';
import { createMemoryStorage } from './store.js';
import { createPlatform } from './platform.js';

// --- Billetera ---------------------------------------------------------------------------------

test('cobrar entrada: descuenta y nunca deja saldo negativo', () => {
  const d = defaultState();
  assert.deepEqual(wallet.chargeEntry(d, 40), { ok: true, charged: 40, balance: ECONOMY.startingBalance - 40 });
  d.wallet.balance = 30;
  assert.equal(wallet.chargeEntry(d, 40).ok, false);
  assert.equal(d.wallet.balance, 30);
  assert.throws(() => wallet.chargeEntry(d, -1));
  assert.throws(() => wallet.chargeEntry(d, 2.5));
});

test('pagar premio: truncado hacia abajo, con el tope por ronda y suma puntos de ranking', () => {
  const d = defaultState();
  assert.equal(wallet.payout(d, 37.99), 37);
  assert.equal(wallet.payoutMultiplier(d, 20, 1.95), 39); // ⌊20 × 1,95⌋ = 39
  assert.equal(wallet.payout(d, 1e9), ECONOMY.payoutCapFichas);
  assert.equal(d.wallet.balance, ECONOMY.startingBalance + 37 + 39 + ECONOMY.payoutCapFichas);
  assert.equal(d.ranking.points, 37 + 39 + ECONOMY.payoutCapFichas);
});

test('los bonos NO suman puntos de ranking (solo los premios de ronda)', () => {
  const d = defaultState();
  wallet.credit(d, 25, 'bonus');
  wallet.credit(d, 40, 'mission');
  assert.equal(d.ranking.points, 0);
  assert.throws(() => wallet.credit(d, 5, 'compra')); // no existe ninguna fuente de compra
});

test('recarga gratis del bullpen según economy.js (umbral y cantidad)', () => {
  const d = defaultState();
  d.wallet.balance = ECONOMY.recharge.threshold; // no está por debajo
  assert.equal(wallet.recharge(d).ok, false);
  d.wallet.balance = ECONOMY.recharge.threshold - 1;
  const r = wallet.recharge(d);
  assert.equal(r.ok, true);
  assert.equal(d.wallet.balance, ECONOMY.recharge.refillTo);
  d.wallet.balance = 0;
  assert.equal(wallet.recharge(d).ok, true); // sin límite de veces
  assert.equal(d.wallet.recharges, 2);
});

// --- XP, nivel y rango ---------------------------------------------------------------------------

test('XP: sube de nivel con la curva de economy.js y paga 10 + 5 × nivel', () => {
  const d = defaultState();
  const res = addXp(d, totalXpToReach(3));
  assert.deepEqual(res.levelUps.map((l) => l.level), [2, 3]);
  assert.equal(d.wallet.balance, ECONOMY.startingBalance + levelUpReward(2) + levelUpReward(3));
  assert.equal(res.levelUps[1].rankChanged, true); // nivel 3 = Bate de Barrio
  assert.equal(res.levelUps[1].rank.id, RANKS[1].id);
  assert.equal(res.levelUps[0].rankChanged, false);
});

test('levelInfo: rango actual y siguiente', () => {
  const info = levelInfo(totalXpToReach(8));
  assert.equal(info.level, 8);
  assert.equal(info.rank.name, 'Titular');
  assert.equal(info.nextRank.name, 'Cuarto Bate');
  assert.equal(info.xpIntoLevel, 0);
  assert.equal(levelInfo(0).rank.id, 'fanatico');
  assert.throws(() => addXp(defaultState(), -1));
});

// --- Racha diaria ----------------------------------------------------------------------------------

test('racha: cobrar el día 1 con un toque; segundo cobro el mismo día bloqueado', () => {
  const d = defaultState();
  const r = claimStreak(d, 20000);
  assert.equal(r.ok, true);
  assert.equal(r.cycleDay, 1);
  assert.deepEqual(r.totals, dailyRewardTotals(streakReward(1)));
  assert.deepEqual(claimStreak(d, 20000), { ok: false, reason: 'claimed' });
  assert.equal(streakStatus(d, 20000).state, 'claimed');
});

test('racha: si el reloj retrocede no se puede cobrar dos veces (ni el día anterior)', () => {
  const d = defaultState();
  claimStreak(d, 20005);
  assert.equal(streakStatus(d, 20004).state, 'clock-back');
  assert.deepEqual(claimStreak(d, 20004), { ok: false, reason: 'clock-back' });
  assert.deepEqual(claimStreak(d, 20005), { ok: false, reason: 'claimed' });
  // al volver a avanzar, se cobra el día siguiente normal
  assert.equal(claimStreak(d, 20006).cycleDay, 2);
});

test('racha: el mayor día visto también bloquea (adelantar y volver atrás no sirve)', () => {
  const d = defaultState();
  claimStreak(d, 20000);
  d.clock.maxDay = 20003; // la app llegó a ver el día 20003
  assert.equal(streakStatus(d, 20001).state, 'clock-back');
  assert.equal(streakStatus(d, 20003).state, 'available');
});

test('racha: 7 días seguidos dan el cofre (con comodín) y el día 8 vuelve al día 1 del ciclo', () => {
  const d = defaultState();
  let r;
  for (let i = 0; i < 7; i++) r = claimStreak(d, 20000 + i);
  assert.equal(r.cycleDay, 7);
  assert.equal(r.chest, true);
  assert.equal(r.totals.fichas, ECONOMY.streak[6].fichas + ECONOMY.streak[6].chest.fichas);
  assert.equal(d.streak.freezes, 1);
  r = claimStreak(d, 20007);
  assert.equal(r.cycleDay, 1);
  assert.equal(d.streak.streak, 8);
});

test('racha: faltar un día con comodín pregunta; el comodín nunca se gasta solo', () => {
  const d = defaultState();
  d.streak = { streak: 3, lastClaimDay: 20000, freezes: 1, best: 3 };
  const st = streakStatus(d, 20002);
  assert.equal(st.freezeOffer, true);
  // El jugador dice que NO: la racha vuelve al día 1 y conserva su comodín
  const no = claimStreak(d, 20002, { useFreeze: false });
  assert.equal(no.cycleDay, 1);
  assert.equal(no.wasReset, true);
  assert.equal(d.streak.freezes, 1);
  // Otro caso: el jugador dice que SÍ
  const d2 = defaultState();
  d2.streak = { streak: 3, lastClaimDay: 20000, freezes: 1, best: 3 };
  const yes = claimStreak(d2, 20002, { useFreeze: true });
  assert.equal(yes.cycleDay, 4);
  assert.equal(yes.usedFreeze, true);
  assert.equal(d2.streak.freezes, 0);
});

test('racha: faltar 2 días o más vuelve al día 1 (mensaje neutral, sin castigo extra)', () => {
  const d = defaultState();
  d.streak = { streak: 5, lastClaimDay: 20000, freezes: 0, best: 5 };
  const st = streakStatus(d, 20003);
  assert.equal(st.willReset, true);
  assert.equal(st.cycleDay, 1);
  const r = claimStreak(d, 20003);
  assert.equal(r.wasReset, true);
  assert.equal(d.streak.best, 5);
});

test('plataforma: cobrar el bono acredita fichas y XP; tras recargar no se cobra dos veces', () => {
  const storage = createMemoryStorage();
  const clock = fakeClock('2026-11-23T09:00:00');
  const { platform } = makePlatform({ storage, clock });
  const before = platform.view().balance;
  const r = platform.claimDaily();
  assert.equal(r.ok, true);
  assert.equal(platform.view().balance, before + streakReward(1).fichas);
  assert.equal(platform.view().xpTotal, streakReward(1).xp);
  // "Recargar la página": nueva plataforma sobre el mismo almacenamiento
  const again = createPlatform({ storage, now: clock.now });
  assert.equal(again.view().streak.state, 'claimed');
  assert.equal(again.claimDaily().ok, false);
  assert.equal(again.view().balance, before + streakReward(1).fichas);
  // Mismo día pero más tarde: sigue cobrado. Día siguiente: día 2.
  clock.set('2026-11-23T23:59:00');
  assert.equal(again.claimDaily().ok, false);
  clock.set('2026-11-24T00:01:00');
  assert.equal(again.claimDaily().cycleDay, 2);
  // Reloj hacia atrás: bloqueado
  clock.set('2026-11-23T12:00:00');
  assert.equal(again.view().streak.state, 'clock-back');
  assert.equal(again.claimDaily().reason, 'clock-back');
});

test('plataforma: la subida de nivel por el bono emite level:up con sus fichas', () => {
  const { platform, typesOf, storage, clock } = makePlatform();
  platform.store.update((d) => { d.xp.total = 95; });
  const r = platform.claimDaily();
  assert.equal(r.levelUps.length, 1);
  assert.equal(typesOf('level:up')[0].payload.level, 2);
  assert.equal(typesOf('level:up')[0].payload.fichas, levelUpReward(2));
  assert.ok(storage && clock);
});
