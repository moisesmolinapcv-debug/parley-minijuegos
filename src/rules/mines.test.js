import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from './rng.js';
import {
  binomial, survivalProbability, multiplier, displayMultiplier, picksForMultiplier, maxMultiplier,
  generateBoard, startRound, revealCell, cashOut, GRID_SIZE, DEFAULT_FACTOR,
} from './mines.js';

const close = (a, b, eps = 1e-12) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);

test('binomial exacto', () => {
  assert.equal(binomial(25, 0), 1);
  assert.equal(binomial(25, 1), 25);
  assert.equal(binomial(25, 3), 2300);
  assert.equal(binomial(25, 12), 5200300);
  assert.equal(binomial(5, 6), 0);
});

test('probabilidad de sobrevivir: C(25−m,k)/C(25,k) con fracciones conocidas', () => {
  close(survivalProbability(3, 1), 22 / 25);
  close(survivalProbability(2, 3), (22 * 21) / (25 * 24));
  close(survivalProbability(1, 20), 5 / 25);
  close(survivalProbability(5, 20), 1 / 53130);
  close(survivalProbability(0, 10), 1);
});

test('multiplicador exacto M(k,m) = factor × C(25,k)/C(25−m,k)', () => {
  close(multiplier(1, 1), 0.97 * 25 / 24);
  close(multiplier(3, 5), 0.97 * 2300 / 1140);
  close(multiplier(1, 20), 0.97 * 5);
  close(multiplier(2, 20), 0.97 * 300 / 10);
  close(multiplier(5, 20), 0.97 * 53130);
  close(multiplier(3, 2, { factor: 1 }), 2300 / 1771);
  close(multiplier(3, 4, { factor: 1 }), 2300 / 1330);
  assert.equal(DEFAULT_FACTOR, 0.97);
});

test('juego limpio: M × P = factor en cualquier (k, m) (el valor esperado no depende de cuándo cobras)', () => {
  for (let m = 1; m <= 24; m++) {
    for (let k = 1; k <= GRID_SIZE - m; k++) close(multiplier(k, m) * survivalProbability(k, m), 0.97, 1e-9);
  }
});

test('el multiplicador crece con cada pelota', () => {
  for (let m = 1; m <= 24; m++) {
    for (let k = 1; k < GRID_SIZE - m; k++) assert.ok(multiplier(k + 1, m) > multiplier(k, m));
  }
});

test('displayMultiplier trunca (nunca promete de más)', () => {
  assert.equal(displayMultiplier(1.9599), 1.95);
  assert.equal(displayMultiplier(4.85), 4.85);
  assert.equal(displayMultiplier(1.1), 1.1);
});

test('picksForMultiplier y maxMultiplier', () => {
  assert.equal(picksForMultiplier(5, 1.95), 3);
  assert.equal(picksForMultiplier(20, 4.85), 1);
  assert.equal(picksForMultiplier(20, 29), 2);
  assert.equal(picksForMultiplier(24, 1e9), null);
  close(maxMultiplier(24), 0.97 * 25);
});

test('validación de rangos', () => {
  assert.throws(() => survivalProbability(1, 0));
  assert.throws(() => survivalProbability(1, 25));
  assert.throws(() => survivalProbability(6, 20));
  assert.throws(() => multiplier(-1, 3));
});

test('generateBoard: m ponches distintos, deterministas por semilla', () => {
  const a = generateBoard(createRng('tablero-1'), 7);
  const b = generateBoard(createRng('tablero-1'), 7);
  assert.deepEqual(a.strikes, b.strikes);
  assert.equal(a.strikes.length, 7);
  assert.equal(new Set(a.strikes).size, 7);
  assert.equal(a.isStrike.reduce((s, x) => s + x, 0), 7);
  assert.ok(a.strikes.every((x, i) => x >= 0 && x < 25 && (i === 0 || x > a.strikes[i - 1])));
  // tablero fijado (si cambia, se rompe la reproducibilidad de semillas compartidas)
  assert.deepEqual(generateBoard(createRng('parley'), 3).strikes, [13, 14, 24]);
});

test('generateBoard: cada casilla es ponche con probabilidad m/25 (barrido de 20.000 semillas)', () => {
  const counts = new Array(25).fill(0);
  const digests = new Set();
  for (let s = 0; s < 20000; s++) {
    const board = generateBoard(createRng(s), 5);
    for (const i of board.strikes) counts[i]++;
    digests.add(board.strikes.join(','));
  }
  for (const c of counts) assert.ok(Math.abs(c / 20000 - 0.2) < 0.012);
  // C(25,5) = 53.130 tableros posibles. Con 20.000 sorteos uniformes se esperan
  // 53.130 × (1 − e^(−20.000/53.130)) ≈ 16.668 distintos (hay colisiones por azar).
  // Si la semilla no llegara al generador saldrían muchos menos.
  const expected = 53130 * (1 - Math.exp(-20000 / 53130));
  assert.ok(Math.abs(digests.size - expected) < 300, `tableros distintos: ${digests.size} (esperado ≈ ${expected.toFixed(0)})`);
});

test('ronda: destapar, cobrar y ponche', () => {
  const board = { size: 25, strikes: [0], isStrike: Uint8Array.from({ length: 25 }, (_, i) => (i === 0 ? 1 : 0)) };
  let r = startRound(board);
  assert.throws(() => cashOut(r));
  r = revealCell(r, 5);
  assert.equal(r.picks, 1);
  close(r.multiplier, multiplier(1, 1));
  assert.throws(() => revealCell(r, 5));
  const cashed = cashOut(r);
  assert.equal(cashed.status, 'cashed');
  const busted = revealCell(r, 0);
  assert.equal(busted.status, 'busted');
  assert.equal(busted.multiplier, 0);
  assert.throws(() => revealCell(busted, 7));
  assert.equal(r.status, 'playing'); // inmutable
});

test('ronda: destapar todas las pelotas deja el tablero limpio', () => {
  const board = generateBoard(createRng('limpio'), 24);
  let r = startRound(board);
  const safe = [...Array(25).keys()].find((i) => !board.isStrike[i]);
  r = revealCell(r, safe);
  assert.equal(r.status, 'cleared');
  close(r.multiplier, 0.97 * 25);
  assert.equal(cashOut(r).status, 'cashed');
});
