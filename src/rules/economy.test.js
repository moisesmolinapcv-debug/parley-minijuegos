import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ECONOMY, DAILY_MISSIONS, xpForLevel, totalXpToReach, levelFromXp, rankFor, levelUpReward, dayIndex,
  initialStreak, claimDaily, streakReward, dailyRewardTotals, dailyMissions, entryCost, multiplierPayout,
  derbyPayout, newStarRewards, canRecharge, applyRecharge, RANKS, minesPayout, towersPayout,
  ENVELOPE_PRIZES, envelopeEarned, openEnvelope, envelopeFichas, envelopeExpectedEntryMultiple, COSMETICS, buyCosmetic,
  DERBY_COSMETICS, DERBY_COSMETIC_UNLOCKS, cosmeticById, derbyCosmeticUnlocksForLevel,
  DEMO_PRIZES, redeemDemoPrize, DEMO_REDEEM_MESSAGE, RANKING, RANKING_REWARDS, isoWeek, isoDayOfWeek, weeklyRivals,
  rivalPointsAt, rankingPosition, rankingReward, attemptCharge, freeModeEntryOptions, rankingPointsForRound,
  FREE_FIRST_ATTEMPT, FEATURE_UNLOCKS, FEATURE_IDS, unlockedFeatures, newlyUnlockedFeatures,
} from './economy.js';
import { multiplier } from './mines.js';
import { TOWER_TIERS, floorMultiplier } from './towers.js';
import { createRng } from './rng.js';
import { MINES_LEVELS, TOWERS_LEVELS, DERBY_LEVELS } from './levels.js';

test('curva de XP: round(100 × L^1,5) y nivel desde la XP', () => {
  assert.equal(xpForLevel(1), 100);
  assert.equal(xpForLevel(2), 283);
  assert.equal(xpForLevel(4), 800);
  assert.equal(xpForLevel(10), 3162);
  assert.equal(totalXpToReach(1), 0);
  assert.equal(totalXpToReach(3), 383);
  assert.deepEqual(levelFromXp(0), { level: 1, xpIntoLevel: 0, xpForNext: 100 });
  assert.deepEqual(levelFromXp(383), { level: 3, xpIntoLevel: 0, xpForNext: 520 });
  assert.equal(levelFromXp(totalXpToReach(20) - 1).level, 19);
  assert.throws(() => xpForLevel(0));
});

test('rangos criollos del jugador (sin nombres de tramos) y premio por subir de nivel', () => {
  assert.deepEqual(RANKS.map((r) => [r.name, r.from]), [['Fanático', 1], ['Bate de Barrio', 3], ['Prospecto', 5], ['Titular', 8],
    ['Cuarto Bate', 11], ['Estrella', 14], ['Ídolo', 17], ['Leyenda', 20]]);
  for (const r of RANKS) assert.ok(!['Novato', 'Doble A', 'Triple A', 'Grandes Ligas'].includes(r.name));
  assert.equal(rankFor(1).name, 'Fanático');
  assert.equal(rankFor(10).name, 'Titular');
  assert.equal(rankFor(40).name, 'Leyenda');
  assert.equal(levelUpReward(2), 20);
});

test('racha: días seguidos suben, el día 7 trae cofre y comodín, luego vuelve al ciclo', () => {
  let s = initialStreak();
  const d0 = dayIndex('2026-12-01');
  const got = [];
  for (let i = 0; i < 8; i++) {
    const r = claimDaily(s, d0 + i);
    s = r.state;
    got.push(r.cycleDay);
  }
  assert.deepEqual(got, [1, 2, 3, 4, 5, 6, 7, 1]);
  assert.equal(s.streak, 8);
  assert.equal(s.freezes, 1);
  assert.equal(claimDaily(s, d0 + 7), null); // ya reclamado hoy
  assert.deepEqual(dailyRewardTotals(streakReward(7)), { fichas: 175, xp: 160 });
});

test('racha: perder un día gasta el comodín; perder dos vuelve al día 1', () => {
  const d = dayIndex('2026-12-01');
  const withFreeze = { streak: 7, lastClaimDay: d, freezes: 1 };
  const r1 = claimDaily(withFreeze, d + 2);
  assert.equal(r1.usedFreeze, true);
  assert.equal(r1.state.streak, 8);
  assert.equal(r1.state.freezes, 0);
  const r2 = claimDaily(withFreeze, d + 3);
  assert.equal(r2.state.streak, 1);
  const r3 = claimDaily({ streak: 3, lastClaimDay: d, freezes: 0 }, d + 2);
  assert.equal(r3.state.streak, 1);
  assert.throws(() => claimDaily({ streak: 3, lastClaimDay: d, freezes: 0 }, d - 1));
});

test('el comodín nunca pasa del máximo', () => {
  const d = dayIndex('2026-12-01');
  const r = claimDaily({ streak: 6, lastClaimDay: d, freezes: 1 }, d + 1);
  assert.equal(r.cycleDay, 7);
  assert.equal(r.state.freezes, ECONOMY.maxStreakFreezes);
});

test('misiones diarias: 3 distintas, iguales para todos ese día (semilla = fecha)', () => {
  const a = dailyMissions('2026-12-01');
  assert.equal(a.length, 3);
  assert.equal(new Set(a.map((m) => m.id)).size, 3);
  assert.deepEqual(a, dailyMissions('2026-12-01'));
  const seen = new Set();
  for (let i = 1; i <= 28; i++) for (const m of dailyMissions(`2026-12-${String(i).padStart(2, '0')}`)) seen.add(m.id);
  assert.equal(seen.size, DAILY_MISSIONS.length); // en 4 semanas salen todas
});

test('costos de entrada definidos para todos los niveles; la recarga cubre la entrada más cara', () => {
  let max = 0;
  for (const l of [...MINES_LEVELS, ...TOWERS_LEVELS, ...DERBY_LEVELS]) max = Math.max(max, entryCost(l));
  assert.equal(entryCost(MINES_LEVELS[0]), 30);
  assert.equal(entryCost(TOWERS_LEVELS[24]), 100);
  assert.ok(ECONOMY.recharge.threshold >= max, 'con saldo < umbral debe poderse recargar → nunca bloqueado');
  assert.ok(ECONOMY.recharge.refillTo >= max);
});

test('pagos: SIEMPRE truncados (floor), Derby por jonrón del nivel, topes publicados', () => {
  assert.equal(multiplierPayout(10, 1.95), 19);
  assert.equal(multiplierPayout(10, 1.1023), 11);
  assert.equal(minesPayout(20, 3, 1), 22); // 20 × 0,97 × 25/22 = 22,045…
  assert.equal(towersPayout(20, 1, 4, 1), 25); // 20 × 0,97 × 4/3 = 25,866…
  assert.equal(minesPayout(100, 5, 20), ECONOMY.payoutCapFichas);
  assert.equal(derbyPayout(30, 5, DERBY_LEVELS[0]), Math.floor(30 * DERBY_LEVELS[0].homeRunValue * 5 + 1e-9));
  assert.equal(multiplierPayout(20, 1.5), 30);
  assert.equal(multiplierPayout(50, 1e6), ECONOMY.payoutCapFichas);
  assert.equal(derbyPayout(50, 14, DERBY_LEVELS[29]), 100); // tope floor(2,0 × 50)
  assert.equal(derbyPayout(21, 99, DERBY_LEVELS[29]), 42); // tope floor(2,0 × 21) = 42
  assert.equal(derbyPayout(50, 0, DERBY_LEVELS[29]), 0);
  assert.throws(() => derbyPayout(10, 3, {}));
});

test('el pago nunca supera la fórmula (barrido exhaustivo de Mines y Towers)', () => {
  for (const entry of [20, 40, 60, 100]) {
    for (let m = 1; m <= 24; m++) {
      for (let k = 1; k <= 25 - m; k++) {
        const exact = entry * multiplier(k, m);
        const p = minesPayout(entry, k, m);
        assert.ok(p <= exact + 1e-9 && (p === ECONOMY.payoutCapFichas || p > exact - 1 - 1e-9), `Mines ${entry} k=${k} m=${m}`);
      }
    }
    for (const t of Object.values(TOWER_TIERS)) {
      for (let f = 1; f <= 10; f++) {
        const exact = entry * floorMultiplier(f, t.width, t.traps);
        const p = towersPayout(entry, f, t.width, t.traps);
        assert.ok(p <= exact + 1e-9 && (p === ECONOMY.payoutCapFichas || p > exact - 1 - 1e-9), `Towers ${entry} f=${f}`);
      }
    }
  }
});

test('recompensas de estrellas: solo las nuevas', () => {
  assert.deepEqual(newStarRewards(20, 0, 1), { fichas: 10, xp: 20, newStars: 1 });
  assert.deepEqual(newStarRewards(20, 0, 3), { fichas: 40, xp: 70, newStars: 3 });
  assert.deepEqual(newStarRewards(20, 1, 2), { fichas: 10, xp: 20, newStars: 1 });
  assert.deepEqual(newStarRewards(10, 3, 3), { fichas: 0, xp: 0, newStars: 0 });
  assert.deepEqual(newStarRewards(10, 2, 1), { fichas: 0, xp: 0, newStars: 0 });
});

test('recarga gratuita solo con saldo bajo', () => {
  assert.equal(canRecharge(99), true);
  assert.equal(canRecharge(100), false);
  assert.equal(applyRecharge(0), ECONOMY.recharge.refillTo);
  assert.throws(() => applyRecharge(150));
});

test('sobres: tabla publicada (pesos 100), solo fichas/XP/cosméticos y fichas esperadas = 0,30 × entrada', () => {
  assert.equal(ENVELOPE_PRIZES.reduce((a, p) => a + p.weight, 0), 100);
  for (const p of ENVELOPE_PRIZES) assert.ok(['fichas', 'xp', 'cosmetic'].includes(p.type));
  assert.ok(Math.abs(envelopeExpectedEntryMultiple() - 0.3) < 1e-12);
  assert.equal(envelopeFichas(ENVELOPE_PRIZES[0], 20), 10);
  assert.equal(envelopeFichas(ENVELOPE_PRIZES[1], 60), 120);
  assert.equal(envelopeFichas(ENVELOPE_PRIZES[2], 60), 0);
  assert.equal(envelopeEarned(DERBY_LEVELS[0].envelopeScore, DERBY_LEVELS[0]), true);
  assert.equal(envelopeEarned(DERBY_LEVELS[0].envelopeScore - 1, DERBY_LEVELS[0]), false);
});

test('sobres: el premio solo depende del RNG (misma semilla = mismo premio) y respeta las probabilidades', () => {
  const a = createRng('sobre-1');
  const b = createRng('sobre-1');
  const counts = Object.fromEntries(ENVELOPE_PRIZES.map((p) => [p.id, 0]));
  for (let i = 0; i < 50000; i++) {
    const x = openEnvelope(a);
    assert.deepEqual(x, openEnvelope(b));
    counts[x.id]++;
    if (x.type === 'cosmetic') assert.equal(x.cosmetic.rarity, x.rarity);
  }
  for (const p of ENVELOPE_PRIZES) assert.ok(Math.abs(counts[p.id] / 50000 - p.weight / 100) < 0.01, p.id);
});

test('cosméticos y canje DEMO: descuentan fichas; el canje no entrega nada', () => {
  assert.ok(COSMETICS.every((c) => c.price === null || c.price > 0));
  const r = buyCosmetic(5000, [], 'avatar-gorra-roja');
  assert.equal(r.balance, 3500);
  assert.throws(() => buyCosmetic(5000, ['avatar-gorra-roja'], 'avatar-gorra-roja'));
  assert.throws(() => buyCosmetic(100, [], 'marco-leyenda'));
  assert.throws(() => buyCosmetic(1e6, [], 'marco-campeon-semanal'));
  assert.ok(DEMO_PRIZES.every((p) => p.name.includes('PREMIO DEMO')));
  const d = redeemDemoPrize(25000, 'gorra-demo');
  assert.equal(d.balance, 5000);
  assert.equal(d.message, DEMO_REDEEM_MESSAGE);
  assert.throws(() => redeemDemoPrize(100, 'gorra-demo'));
  assert.ok(DERBY_COSMETICS.length >= 4);
  assert.ok(DERBY_COSMETIC_UNLOCKS.every((u) => cosmeticById(u.id)?.game === 'derby'));
  assert.deepEqual(derbyCosmeticUnlocksForLevel(0), []);
  assert.deepEqual(derbyCosmeticUnlocksForLevel(6), ['swing-chispas']);
  assert.deepEqual(derbyCosmeticUnlocksForLevel(30), ['swing-chispas', 'swing-fuego', 'jonron-fuegos', 'bate-estelar']);
});

test('semana ISO', () => {
  assert.equal(isoWeek('2026-12-01'), '2026-W49');
  assert.equal(isoWeek('2026-01-01'), '2026-W01');
  assert.equal(isoWeek('2024-12-30'), '2025-W01');
  assert.equal(isoWeek('2027-01-03'), '2026-W53');
  assert.equal(isoDayOfWeek('2026-11-30'), 0); // lunes
  assert.equal(isoDayOfWeek('2026-12-06'), 6); // domingo
});

test('rivales del ranking: 16 curvas fijas por semana, crecientes y sin reaccionar al jugador (D-39)', () => {
  assert.equal(RANKING.rivals, 16);
  const w = weeklyRivals('2026-W49');
  assert.equal(w.length, 16);
  assert.deepEqual(w, weeklyRivals('2026-W49'));
  assert.notDeepEqual(w.map((r) => r.total), weeklyRivals('2026-W50').map((r) => r.total));
  for (const r of w) {
    let prev = -1;
    for (let d = 0; d < 7; d++) for (const f of [0, 0.5, 1]) {
      const p = rivalPointsAt(r, d, f);
      assert.ok(p >= prev);
      prev = p;
    }
    assert.equal(rivalPointsAt(r, 6, 1), r.total);
  }
  // el puesto solo compara números: la curva de los rivales no cambia con los puntos del jugador
  const before = JSON.stringify(w);
  assert.equal(rankingPosition(1e9, w), 1);
  assert.equal(rankingPosition(-1, w), 17);
  assert.equal(JSON.stringify(w), before);
});

test('recompensas por puesto: cubren del 1 al 17 sin huecos (D-39)', () => {
  for (let pos = 1; pos <= 17; pos++) assert.ok(rankingReward(pos).fichas > 0);
  assert.equal(rankingReward(1).demoPrize, true);
  assert.equal(rankingReward(2).demoPrize, true);
  assert.equal(rankingReward(3).demoPrize, true);
  assert.equal(rankingReward(4).demoPrize, false);
  assert.equal(RANKING_REWARDS.at(-1).to, 17);
  assert.throws(() => rankingReward(18));
});

test('práctica guiada sustituye al primer intento gratis en los 3 juegos; Revancha y resto con entrada', () => {
  assert.deepEqual({ ...FREE_FIRST_ATTEMPT }, { mines: false, towers: false, derby: false });
  assert.equal(attemptCharge(MINES_LEVELS[0], { isTutorial: true }), 30);
  assert.equal(attemptCharge(TOWERS_LEVELS[0], { isTutorial: true }), entryCost(TOWERS_LEVELS[0]));
  assert.equal(attemptCharge(DERBY_LEVELS[0], { isTutorial: true }), entryCost(DERBY_LEVELS[0]));
  assert.equal(attemptCharge(MINES_LEVELS[0]), 30); // Revancha o segundo intento
  assert.equal(attemptCharge(MINES_LEVELS[5], { isTutorial: true }), 50); // solo el N1 es tutorial
  assert.deepEqual(freeModeEntryOptions([]), [30]);
  assert.deepEqual(freeModeEntryOptions(['doble-a', 'triple-a']), [30, 50, 80]);
  assert.equal(rankingPointsForRound(37, 10), 47);
});

// --- Desbloqueo progresivo (D-25) ---------------------------------------------------------------

const fresh = () => ({ games: { mines: { level: 1, stars: {} }, towers: { level: 1, stars: {} }, derby: { level: 1, stars: {} } }, rounds: 0, firstDay: 20000, lastDay: 20000 });

test('FEATURE_UNLOCKS: tabla congelada con las 7 funciones en orden y condiciones conocidas', () => {
  assert.deepEqual([...FEATURE_IDS], ['fichas', 'levelMap', 'stars', 'playerLevel', 'missions', 'streak', 'ranking']);
  assert.ok(Object.isFrozen(FEATURE_UNLOCKS) && FEATURE_UNLOCKS.every((f) => Object.isFrozen(f) && Object.isFrozen(f.when)));
  const by = Object.fromEntries(FEATURE_UNLOCKS.map((f) => [f.id, f.when]));
  assert.deepEqual({ ...by.playerLevel }, { type: 'roundsPlayed', rounds: 1 });
  assert.deepEqual({ ...by.missions }, { type: 'levelPassed', level: 3 });
  assert.deepEqual({ ...by.streak }, { type: 'returnDay' });
  assert.deepEqual({ ...by.ranking }, { type: 'levelUnlocked', level: 5 });
  for (const f of FEATURE_UNLOCKS) assert.equal(f.when.type === 'always', f.text === null, f.id);
});

test('unlockedFeatures: la primera vez solo fichas, mapa de niveles y estrellas', () => {
  assert.deepEqual({ ...unlockedFeatures(fresh()) }, { fichas: true, levelMap: true, stars: true, playerLevel: false, missions: false, streak: false, ranking: false });
  assert.deepEqual({ ...unlockedFeatures() }, { ...unlockedFeatures(fresh()) });
  assert.ok(Object.isFrozen(unlockedFeatures(fresh())));
});

test('unlockedFeatures: barra de nivel de jugador tras la primera ronda con fichas', () => {
  assert.equal(unlockedFeatures({ ...fresh(), rounds: 1 }).playerLevel, true);
  assert.equal(unlockedFeatures({ ...fresh(), rounds: 0 }).playerLevel, false);
});

test('unlockedFeatures: misiones al superar el N3 de CUALQUIER juego (no el N2)', () => {
  const s = fresh();
  s.games.derby = { level: 3, stars: { 1: 1, 2: 2 } };
  assert.equal(unlockedFeatures(s).missions, false);
  s.games.derby = { level: 4, stars: { 1: 1, 2: 2, 3: 1 } };
  assert.equal(unlockedFeatures(s).missions, true);
  const t = fresh();
  t.games.towers = { level: 1, stars: { 3: 1 } }; // con las estrellas basta
  assert.equal(unlockedFeatures(t).missions, true);
  const u = fresh();
  u.games.mines = { level: 4, stars: {} }; // o con el nivel desbloqueado más alto
  assert.equal(unlockedFeatures(u).missions, true);
});

test('unlockedFeatures: racha al volver otro día local distinto (posterior) al primero', () => {
  assert.equal(unlockedFeatures({ ...fresh(), lastDay: 20001 }).streak, true);
  assert.equal(unlockedFeatures({ ...fresh(), lastDay: 20000 }).streak, false);
  assert.equal(unlockedFeatures({ ...fresh(), lastDay: 19999 }).streak, false); // reloj hacia atrás
  assert.equal(unlockedFeatures({ ...fresh(), firstDay: null }).streak, false);
});

test('unlockedFeatures: ranking al tener desbloqueado el N5 de cualquier juego', () => {
  const s = fresh();
  s.games.mines = { level: 4, stars: { 1: 1, 2: 1, 3: 1 } };
  assert.equal(unlockedFeatures(s).ranking, false);
  s.games.mines = { level: 5, stars: { 1: 1, 2: 1, 3: 1, 4: 1 } };
  assert.equal(unlockedFeatures(s).ranking, true);
  const t = fresh();
  t.games.towers = { level: 1, stars: { '4': 1 } }; // claves de texto, como en el JSON guardado
  assert.equal(unlockedFeatures(t).ranking, true);
});

test('unlockedFeatures: lo ya desbloqueado no vuelve a bloquearse; newlyUnlockedFeatures da el orden de la tabla', () => {
  assert.equal(unlockedFeatures({ ...fresh(), unlocked: ['missions', 'streak'] }).missions, true);
  const before = unlockedFeatures(fresh());
  const after = unlockedFeatures({ ...fresh(), rounds: 3, lastDay: 20002, games: { mines: { level: 5, stars: { 1: 1, 2: 1, 3: 1, 4: 1 } } } });
  assert.deepEqual(newlyUnlockedFeatures(before, after).map((f) => f.id), ['playerLevel', 'missions', 'streak', 'ranking']);
  assert.deepEqual(newlyUnlockedFeatures(after, after), []);
});
