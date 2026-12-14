import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from './rng.js';
import {
  TOWER_TIERS, floorPassProbability, reachProbability, floorMultiplier, multiplierLadder,
  generateTower, startClimb, pickCell, cashOut,
} from './towers.js';

const close = (a, b, eps = 1e-12) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);

test('tramos de la tabla 6.2 del plan', () => {
  const p = Object.fromEntries(Object.values(TOWER_TIERS).map((t) => [t.id, floorPassProbability(t.width, t.traps)]));
  close(p.facil, 0.75);
  close(p.medio, 2 / 3);
  close(p.dificil, 0.5);
  close(p.experto, 1 / 3);
  close(p.maestro, 0.25);
});

test('probabilidad de llegar al piso f = p^f', () => {
  close(reachProbability(0, 4, 1), 1);
  close(reachProbability(3, 4, 1), 0.75 ** 3);
  close(reachProbability(2, 3, 2), 1 / 9);
});

test('multiplicador por piso = factor × (1/p)^f y juego limpio (M × P = factor)', () => {
  close(floorMultiplier(1, 2, 1), 0.97 * 2);
  close(floorMultiplier(3, 4, 3), 0.97 * 64);
  for (const t of Object.values(TOWER_TIERS)) {
    for (let f = 1; f <= 10; f++) close(floorMultiplier(f, t.width, t.traps) * reachProbability(f, t.width, t.traps), 0.97, 1e-9);
  }
  const ladder = multiplierLadder(8, 4, 1);
  assert.equal(ladder.length, 8);
  close(ladder[7], 0.97 * (4 / 3) ** 8);
});

test('validación', () => {
  assert.throws(() => floorPassProbability(4, 0));
  assert.throws(() => floorPassProbability(4, 4));
  assert.throws(() => reachProbability(-1, 4, 1));
});

test('generateTower: T trampas por piso, determinista por semilla', () => {
  const a = generateTower(createRng('torre'), { floors: 9, width: 4, traps: 3 });
  const b = generateTower(createRng('torre'), { floors: 9, width: 4, traps: 3 });
  assert.deepEqual(a.rows.map((r) => r.traps), b.rows.map((r) => r.traps));
  assert.equal(a.rows.length, 9);
  for (const row of a.rows) {
    assert.equal(row.traps.length, 3);
    assert.equal(new Set(row.traps).size, 3);
  }
  assert.deepEqual(generateTower(createRng('parley'), { floors: 3, width: 4, traps: 1 }).rows.map((r) => r.traps), [[3], [1], [2]]);
});

test('generateTower: la trampa cae en cada casilla con prob. T/W (barrido de semillas)', () => {
  const counts = [0, 0, 0];
  for (let s = 0; s < 30000; s++) {
    const t = generateTower(createRng(s), { floors: 1, width: 3, traps: 1 });
    counts[t.rows[0].traps[0]]++;
  }
  for (const c of counts) assert.ok(Math.abs(c / 30000 - 1 / 3) < 0.012);
});

test('subida: subir, cobrar, caer y cima', () => {
  const tower = generateTower(createRng('subida'), { floors: 2, width: 2, traps: 1 });
  const safe = (f) => (tower.rows[f].isTrap[0] ? 1 : 0);
  let c = startClimb(tower);
  assert.throws(() => cashOut(c));
  c = pickCell(c, safe(0));
  assert.equal(c.floor, 1);
  close(c.multiplier, 0.97 * 2);
  const fallen = pickCell(c, 1 - safe(1));
  assert.equal(fallen.status, 'fallen');
  const top = pickCell(c, safe(1));
  assert.equal(top.status, 'top');
  close(top.multiplier, 0.97 * 4);
  assert.equal(cashOut(top).status, 'cashed');
  assert.throws(() => pickCell(fallen, 0));
});

test('La subida con fichas rechaza las subidas de práctica', async () => {
  const { startPracticeClimb, pickPracticeCell } = await import('./towers-practice.js');
  const p0 = startPracticeClimb(createRng(7));
  assert.throws(() => pickCell(p0, 0), TypeError);
  const p1 = pickPracticeCell(p0, 0);
  assert.throws(() => cashOut(p1), TypeError);
});
