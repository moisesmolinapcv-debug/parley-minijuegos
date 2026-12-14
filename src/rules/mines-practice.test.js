import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from './rng.js';
import { startRound, revealCell, cashOut, GRID_SIZE } from './mines.js';
import { MINES_LEVELS } from './levels.js';
import { minesRoundResult } from './mines-result.js';
import { MINES_PRACTICE, startPracticeRound, revealPracticeCell, cashOutPractice, practiceResult } from './mines-practice.js';

/** Juega la práctica tocando `taps` en orden (se detiene si termina). */
function playTaps(seed, taps) {
  let r = startPracticeRound(createRng(seed));
  for (const c of taps) {
    if (r.status !== 'playing') break;
    r = revealPracticeCell(r, c);
  }
  return r;
}

test('práctica: mismo tablero que el N1 (5×5, 1 ponche, meta 3), gratis y sin premio; regla anunciada', () => {
  assert.equal(MINES_PRACTICE.size, 25);
  assert.equal(MINES_PRACTICE.strikes, 1);
  assert.equal(MINES_PRACTICE.goalPicks, 3);
  assert.equal(MINES_PRACTICE.guaranteedPicks, 3);
  assert.equal(MINES_PRACTICE.strikes, MINES_LEVELS[0].strikes);
  assert.equal(MINES_PRACTICE.goalPicks, MINES_LEVELS[0].goalPicks);
  for (const k of ['entry', 'payout', 'rankingPoints', 'xp', 'stars']) assert.equal(MINES_PRACTICE[k], 0, k);
  assert.equal(MINES_PRACTICE.rule, 'En la práctica, tus 3 primeros toques siempre son pelota.');
  assert.ok(Object.isFrozen(MINES_PRACTICE));
});

test('práctica: los 3 primeros toques SIEMPRE son pelota (2.000 semillas × toques al azar)', () => {
  for (let s = 0; s < 2000; s++) {
    const tapRng = createRng(`toques-${s}`);
    const taps = tapRng.sampleIndices(GRID_SIZE, 3);
    const r = playTaps(`practica-${s}`, taps);
    assert.equal(r.picks, 3);
    assert.equal(r.status, 'playing');
    assert.ok(r.strikeCell !== null && !taps.includes(r.strikeCell), 'el ponche queda entre las tapadas');
  }
});

test('práctica: el ponche se coloca en el 3.er acierto, no antes', () => {
  let r = startPracticeRound(createRng('momento'));
  assert.equal(r.strikeCell, null);
  r = revealPracticeCell(r, 0);
  r = revealPracticeCell(r, 1);
  assert.equal(r.strikeCell, null);
  r = revealPracticeCell(r, 2);
  assert.ok(Number.isInteger(r.strikeCell) && r.strikeCell > 2);
  const busted = revealPracticeCell(r, r.strikeCell);
  assert.equal(busted.status, 'busted');
  assert.equal(busted.picks, 3);
  assert.equal(r.status, 'playing'); // inmutable
});

test('práctica: reproducible con la semilla y los toques', () => {
  const taps = [12, 7, 3, 0, 1, 2, 4, 5, 6, 8];
  const a = playTaps('semilla-fija', taps);
  const b = playTaps('semilla-fija', taps);
  assert.deepEqual(a, b);
  // otros toques con la misma semilla también son deterministas
  assert.deepEqual(playTaps('semilla-fija', [1, 2, 3]), playTaps('semilla-fija', [1, 2, 3]));
});

test('práctica: el ponche es uniforme entre las 22 tapadas y P(pelota en el 4.º toque) = 21/22', () => {
  const taps = [0, 1, 2];
  const counts = new Map();
  let fourthSafe = 0;
  const N = 44000;
  for (let s = 0; s < N; s++) {
    const r = playTaps(`uniforme-${s}`, taps);
    counts.set(r.strikeCell, (counts.get(r.strikeCell) ?? 0) + 1);
    if (revealPracticeCell(r, 24).status === 'playing') fourthSafe++;
  }
  assert.equal(counts.size, 22);
  for (const [cell, c] of counts) {
    assert.ok(cell >= 3 && cell < 25);
    assert.ok(Math.abs(c / N - 1 / 22) < 0.006, `casilla ${cell}: ${c / N}`);
  }
  assert.ok(Math.abs(fourthSafe / N - 21 / 22) < 0.006, `${fourthSafe / N}`);
});

test('práctica: cobrar, ponche y tablero limpio; el resultado nunca paga y muestra el ponche', () => {
  // cobrar antes del 3.er acierto: el ponche se fija al cobrar (para mostrarlo)
  let r = revealPracticeCell(startPracticeRound(createRng('cobro')), 5);
  assert.throws(() => cashOutPractice(startPracticeRound(createRng('cobro'))));
  const cashed = cashOutPractice(r);
  assert.equal(cashed.status, 'cashed');
  assert.ok(Number.isInteger(cashed.strikeCell) && cashed.strikeCell !== 5);
  assert.deepEqual({ ...practiceResult(cashed) }, { goalReached: false, picks: 1, strikeCell: cashed.strikeCell, payout: 0, rankingPoints: 0, xp: 0, stars: 0 });
  // tablero limpio: 24 pelotas
  r = playTaps('limpio', [0, 1, 2]);
  for (let c = 0; c < GRID_SIZE; c++) if (!r.revealed.includes(c) && c !== r.strikeCell) r = revealPracticeCell(r, c);
  assert.equal(r.status, 'cleared');
  assert.equal(r.picks, 24);
  const res = practiceResult(cashOutPractice(r));
  assert.equal(res.goalReached, true);
  assert.equal(res.payout, 0);
  assert.equal(res.rankingPoints, 0);
  // en juego todavía no hay resultado
  assert.throws(() => practiceResult(playTaps('x', [0])), /no ha terminado/);
  assert.throws(() => revealPracticeCell(cashed, 9), /terminó/);
  assert.throws(() => revealPracticeCell(playTaps('x', [0]), 0), /ya destapada/);
  assert.throws(() => revealPracticeCell(playTaps('x', [0]), 25), RangeError);
});

test('IMPOSIBLE usar la práctica con fichas: APIs separadas que se rechazan entre sí', () => {
  const practice = startPracticeRound(createRng('separada'));
  // la práctica no admite entrada, nivel ni opciones
  assert.throws(() => startPracticeRound(createRng('a'), { entry: 20 }), TypeError);
  assert.throws(() => startPracticeRound(createRng('a'), MINES_LEVELS[0]), TypeError);
  assert.throws(() => startPracticeRound(undefined), TypeError);
  assert.equal(practice.board, undefined);
  assert.equal('entry' in practice || 'factor' in practice, false);
  // la API con fichas no acepta rondas de práctica…
  assert.throws(() => revealCell(practice, 0), TypeError);
  assert.throws(() => cashOut(revealPracticeCell(practice, 0)), TypeError);
  assert.throws(() => minesRoundResult(MINES_LEVELS[0], cashOutPractice(revealPracticeCell(practice, 0)), 20), TypeError);
  // …y la de práctica no acepta rondas con fichas
  const board = { size: 25, strikes: [0], isStrike: Uint8Array.from({ length: 25 }, (_, i) => (i === 0 ? 1 : 0)) };
  const real = startRound(board);
  assert.throws(() => revealPracticeCell(real, 0), TypeError);
  assert.throws(() => cashOutPractice(revealCell(real, 3)), TypeError);
  assert.throws(() => practiceResult(revealCell(real, 0)), TypeError);
});

test('startRound no tiene modo práctica: un flag se ignora y el ponche sigue donde está', () => {
  const board = { size: 25, strikes: [0], isStrike: Uint8Array.from({ length: 25 }, (_, i) => (i === 0 ? 1 : 0)) };
  const r = startRound(board, { practice: true, guaranteedPicks: 3, kind: 'practice' });
  assert.notEqual(r.kind, 'practice');
  assert.equal(revealCell(r, 0).status, 'busted'); // el primer toque puede ser ponche en una ronda con fichas
});
