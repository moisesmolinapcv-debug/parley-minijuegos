import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from './rng.js';
import { startRound, revealCell, cashOut, generateBoard, GRID_SIZE } from './mines.js';
import { MINES_LEVELS } from './levels.js';
import { entryCost, minesPayout, newStarRewards } from './economy.js';
import { minesStarsReached, minesRoundResult } from './mines-result.js';
import { startPracticeRound } from './mines-practice.js';

// Tablero fijo con los ponches en las últimas casillas: las casillas 0, 1, 2… son pelota.
function fixedBoard(m) {
  const strikes = Array.from({ length: m }, (_, i) => GRID_SIZE - m + i);
  const isStrike = new Uint8Array(GRID_SIZE);
  for (const s of strikes) isStrike[s] = 1;
  return { size: GRID_SIZE, strikes, isStrike };
}

/** Destapa `picks` pelotas y luego: 'bust' (toca un ponche), 'cash' (cobra) o 'clear' (todas). */
function play(level, picks, end) {
  const board = fixedBoard(level.strikes);
  let r = startRound(board);
  const n = end === 'clear' ? GRID_SIZE - level.strikes : picks;
  for (let c = 0; c < n; c++) r = revealCell(r, c);
  if (end === 'bust') r = revealCell(r, board.strikes[0]);
  if (end === 'cash') r = cashOut(r);
  return r;
}

const N1 = MINES_LEVELS[0]; // 1 ponche, meta 3, 2★ = 11, 3★ = 18
const N10 = MINES_LEVELS[9]; // 5 ponches, meta 3, 2★ = 5, 3★ = 7

test('minesStarsReached: 0–3 según goalPicks, star2Picks y star3Picks (los 30 niveles)', () => {
  for (const l of MINES_LEVELS) {
    assert.equal(minesStarsReached(l, 0), 0);
    assert.equal(minesStarsReached(l, l.goalPicks - 1), 0);
    assert.equal(minesStarsReached(l, l.goalPicks), 1);
    assert.equal(minesStarsReached(l, l.star2Picks - 1), 1);
    assert.equal(minesStarsReached(l, l.star2Picks), 2);
    assert.equal(minesStarsReached(l, l.star3Picks - 1), 2);
    assert.equal(minesStarsReached(l, l.star3Picks), 3);
    assert.equal(minesStarsReached(l, GRID_SIZE - l.strikes), 3);
  }
  assert.throws(() => minesStarsReached(N1, -1));
  assert.throws(() => minesStarsReached(N1, 1.5));
  assert.throws(() => minesStarsReached({ game: 'towers' }, 3));
});

test('ponche ANTES de la meta: 0★, nivel no superado, 0 fichas', () => {
  for (const l of [N1, N10]) {
    const r = play(l, l.goalPicks - 1, 'bust');
    assert.equal(r.status, 'busted');
    assert.deepEqual({ ...minesRoundResult(l, r, entryCost(l)) }, { stars: 0, passed: false, payout: 0 });
  }
});

test('ponche JUSTO DESPUÉS de la meta (D-24): 1★ y nivel superado, pero 0 fichas', () => {
  for (const l of [N1, N10]) {
    const r = play(l, l.goalPicks, 'bust');
    assert.equal(r.status, 'busted');
    assert.deepEqual({ ...minesRoundResult(l, r, entryCost(l)) }, { stars: 1, passed: true, payout: 0 });
  }
});

test('ponche tras la 2★ (D-26): la 2★ se queda, 0 fichas; tras la 3★ se quedan las 3', () => {
  for (const l of [N1, N10]) {
    assert.deepEqual({ ...minesRoundResult(l, play(l, l.star2Picks, 'bust'), entryCost(l)) }, { stars: 2, passed: true, payout: 0 });
    assert.deepEqual({ ...minesRoundResult(l, play(l, l.star3Picks - 1, 'bust'), entryCost(l)) }, { stars: 2, passed: true, payout: 0 });
    assert.deepEqual({ ...minesRoundResult(l, play(l, l.star3Picks, 'bust'), entryCost(l)) }, { stars: 3, passed: true, payout: 0 });
  }
});

test('cobrar: el pago es minesPayout (sin cambios) y las estrellas son las alcanzadas', () => {
  for (const l of MINES_LEVELS) {
    const entry = entryCost(l);
    for (const [picks, stars] of [[l.goalPicks - 1, 0], [l.goalPicks, 1], [l.star2Picks, 2], [l.star3Picks, 3]]) {
      if (picks < 1) continue;
      const res = minesRoundResult(l, play(l, picks, 'cash'), entry);
      assert.equal(res.stars, stars, `N${l.level} con ${picks}`);
      assert.equal(res.passed, stars >= 1);
      assert.equal(res.payout, minesPayout(entry, picks, l.strikes));
    }
  }
  // cifra publicada: cobro en la meta del N1 = 22 fichas
  assert.equal(minesRoundResult(N1, play(N1, 3, 'cash'), 20).payout, 22);
});

test('tablero limpio: 3★, superado y pago del multiplicador máximo', () => {
  for (const l of [N1, N10, MINES_LEVELS[29]]) {
    const r = play(l, 0, 'clear');
    assert.equal(r.status, 'cleared');
    const res = minesRoundResult(l, r, entryCost(l));
    assert.deepEqual({ ...res }, { stars: 3, passed: true, payout: minesPayout(entryCost(l), GRID_SIZE - l.strikes, l.strikes) });
    assert.deepEqual({ ...minesRoundResult(l, cashOut(r), entryCost(l)) }, { ...res }); // cobrar tras limpiar = lo mismo
  }
});

test('la recompensa de estrellas nuevas también se paga si la ronda termina en ponche', () => {
  const res = minesRoundResult(N1, play(N1, N1.star2Picks, 'bust'), 20);
  assert.deepEqual(newStarRewards(20, 0, res.stars), { fichas: 20, xp: 40, newStars: 2 });
  assert.equal(res.payout, 0);
});

test('minesRoundResult: rechaza rondas sin terminar, de otro nivel y de práctica', () => {
  const board = generateBoard(createRng('x'), N1.strikes);
  assert.throws(() => minesRoundResult(N1, startRound(board), 20), /no ha terminado/);
  assert.throws(() => minesRoundResult(N10, play(N1, 3, 'cash'), 40), /ponches/);
  assert.throws(() => minesRoundResult(N1, startPracticeRound(createRng('p')), 20), TypeError);
  assert.throws(() => minesRoundResult(N1, play(N1, 3, 'cash'), -1), RangeError);
  assert.throws(() => minesRoundResult(N1, play(N1, 3, 'bust'), 2.5), RangeError);
  assert.equal(Object.isFrozen(minesRoundResult(N1, play(N1, 3, 'cash'), 20)), true);
});

test('las probabilidades publicadas no cambian: P(meta) sigue siendo la del nivel', () => {
  // Monte Carlo corto: jugando hasta la 3★, la tasa de "superado" es P(meta), no P(3★).
  const l = MINES_LEVELS[2];
  const rng = createRng('estrellas-por-alcance');
  let passed = 0;
  const N = 20000;
  for (let i = 0; i < N; i++) {
    let r = startRound(generateBoard(rng, l.strikes));
    for (const c of rng.sampleIndices(GRID_SIZE, l.star3Picks)) {
      r = revealCell(r, c);
      if (r.status !== 'playing') break;
    }
    if (r.status === 'playing') r = cashOut(r);
    if (minesRoundResult(l, r, 20).passed) passed++;
  }
  assert.ok(Math.abs(passed / N - l.passProbability) < 0.012, `${passed / N} vs ${l.passProbability}`);
});
