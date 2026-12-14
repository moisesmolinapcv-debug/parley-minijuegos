import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from './rng.js';
import { startClimb, pickCell } from './towers.js';
import { TOWERS_LEVELS } from './levels.js';
import { entryCost, towersPayout } from './economy.js';
import { towersRoundResult } from './towers-result.js';
import { TOWERS_PRACTICE, startPracticeClimb, pickPracticeCell, cashOutPractice, practiceResult, practiceDisplayFichas } from './towers-practice.js';

function playTaps(seed, taps) {
  let c = startPracticeClimb(createRng(seed));
  for (const t of taps) {
    if (c.status !== 'playing') break;
    c = pickPracticeCell(c, t);
  }
  return c;
}

test('práctica: misma torre que el N1, bandera en el piso 2, gratis y sin premio; regla anunciada', () => {
  const l = TOWERS_LEVELS[0];
  assert.equal(TOWERS_PRACTICE.width, l.width);
  assert.equal(TOWERS_PRACTICE.traps, l.traps);
  assert.equal(TOWERS_PRACTICE.floors, l.floors);
  assert.equal(TOWERS_PRACTICE.tier, l.tier);
  assert.equal(TOWERS_PRACTICE.goalFloor, 2);
  assert.equal(TOWERS_PRACTICE.guaranteedFloors, 2);
  for (const k of ['entry', 'payout', 'rankingPoints', 'xp', 'stars']) assert.equal(TOWERS_PRACTICE[k], 0, k);
  assert.equal(TOWERS_PRACTICE.referenceLevel, 1);
  assert.equal(TOWERS_PRACTICE.rule, 'En la práctica, tus 2 primeros pisos siempre están libres.');
  assert.ok(Object.isFrozen(TOWERS_PRACTICE));
});

test('los 2 primeros pisos SIEMPRE están libres (3.000 semillas × puestos al azar)', () => {
  for (let s = 0; s < 3000; s++) {
    const tapRng = createRng(`toques-${s}`);
    const c = playTaps(`practica-${s}`, [tapRng.below(4), tapRng.below(4)]);
    assert.equal(c.floor, 2);
    assert.equal(c.status, 'playing');
  }
});

test('el ujier de los pisos 1 y 2 es uniforme entre los puestos no elegidos', () => {
  const N = 30000;
  const counts = [0, 0, 0, 0];
  for (let s = 0; s < N; s++) {
    const c = playTaps(`u-${s}`, [1, 2]);
    counts[c.trapCells[0]]++;
    assert.notEqual(c.trapCells[0], 1);
    assert.notEqual(c.trapCells[1], 2);
  }
  assert.equal(counts[1], 0);
  for (const i of [0, 2, 3]) assert.ok(Math.abs(counts[i] / N - 1 / 3) < 0.015, `puesto ${i}: ${counts[i] / N}`);
});

test('desde el piso 3 el azar es real: P(libre) = 3/4', () => {
  const N = 40000;
  let free = 0;
  for (let s = 0; s < N; s++) {
    if (playTaps(`p3-${s}`, [0, 0, 0]).floor === 3) free++;
  }
  assert.ok(Math.abs(free / N - 0.75) < 0.01, `P = ${free / N}`);
});

test('reproducible con la semilla y los toques', () => {
  assert.deepEqual(playTaps('misma', [0, 1, 2, 3, 0]), playTaps('misma', [0, 1, 2, 3, 0]));
});

test('cobrar antes de jugar un piso coloca el ujier uniforme entre los 4; el resultado muestra TODOS los pisos', () => {
  const N = 20000;
  const counts = [0, 0, 0, 0];
  for (let s = 0; s < N; s++) {
    const r = practiceResult(cashOutPractice(playTaps(`c-${s}`, [0])));
    assert.equal(r.trapCells.length, 8);
    assert.ok(r.trapCells.every((x) => Number.isInteger(x) && x >= 0 && x < 4));
    assert.equal(r.floor, 1);
    assert.equal(r.goalReached, false);
    counts[r.trapCells[1]]++;
  }
  for (const n of counts) assert.ok(Math.abs(n / N - 0.25) < 0.015);
});

test('resultado: bandera, premio en cero, cima y errores', () => {
  const done = cashOutPractice(playTaps('x', [0, 0]));
  const r = practiceResult(done);
  assert.equal(r.goalReached, true);
  assert.deepEqual([r.payout, r.rankingPoints, r.xp, r.stars], [0, 0, 0, 0]);
  assert.throws(() => practiceResult(playTaps('y', [0, 0])), /no ha terminado/);
  assert.throws(() => cashOutPractice(startPracticeClimb(createRng('z'))), /al menos un piso/);
  assert.throws(() => pickPracticeCell(done, 0), /ya terminó/);
  assert.throws(() => pickPracticeCell(startPracticeClimb(createRng('z')), 4), RangeError);
  assert.throws(() => startPracticeClimb(createRng('z'), 20), TypeError);
  assert.throws(() => startPracticeClimb({}), TypeError);
  let top;
  for (let s = 0; s < 20000 && !top; s++) {
    const c = playTaps(`top-${s}`, [0, 0, 0, 0, 0, 0, 0, 0]);
    if (c.status === 'top') top = c;
  }
  assert.ok(top, 'alguna semilla llega a la cima');
  assert.equal(practiceResult(top).goalReached, true);
  assert.equal(cashOutPractice(top).status, 'cashed');
});

test('separada de la subida con fichas: la práctica no entra a pickCell, cashOut ni towersRoundResult', () => {
  assert.throws(() => pickCell(startPracticeClimb(createRng('s')), 0));
  assert.throws(() => towersRoundResult(TOWERS_LEVELS[0], cashOutPractice(playTaps('s', [0])), 0), TypeError);
  assert.throws(() => pickPracticeCell(startClimb({ floors: 8, width: 4, traps: 1, rows: [] }), 0), TypeError);
});

test('fichas de práctica: la cifra del N1 (se muestran, no se pagan)', () => {
  const l = TOWERS_LEVELS[0];
  for (let f = 1; f <= 8; f++) assert.equal(practiceDisplayFichas(f), towersPayout(entryCost(l), f, 4, 1));
  assert.equal(practiceDisplayFichas(0), 0);
  assert.throws(() => practiceDisplayFichas(9), RangeError);
});
