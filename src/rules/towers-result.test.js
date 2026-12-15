import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from './rng.js';
import { generateTower, startClimb, pickCell, cashOut } from './towers.js';
import { TOWERS_LEVELS } from './levels.js';
import { entryCost, towersPayout } from './economy.js';
import { towersStarsReached, towersRoundResult } from './towers-result.js';
import { startPracticeClimb } from './towers-practice.js';

/** Torre del nivel con el ujier en el puesto 0 de todos los pisos. */
function fixedTower(level) {
  const rows = Array.from({ length: level.floors }, () => {
    const isTrap = new Uint8Array(level.width);
    isTrap[0] = 1;
    return Object.freeze({ traps: [0], isTrap });
  });
  return Object.freeze({ floors: level.floors, width: level.width, traps: level.traps, rows: Object.freeze(rows) });
}

/** Sube `floors` pisos (puesto 1, libre) y termina según `finish`. */
function climbTo(level, floors, finish) {
  let c = startClimb(fixedTower(level));
  for (let i = 0; i < floors; i++) c = pickCell(c, 1);
  if (finish === 'fall') c = pickCell(c, 0);
  if (finish === 'cash') c = cashOut(c);
  return c;
}

test('estrellas por alcance en los 25 niveles: 1★ en la meta, 2★ y 3★ en sus pisos', () => {
  for (const l of TOWERS_LEVELS) {
    assert.equal(towersStarsReached(l, 0), 0);
    assert.equal(towersStarsReached(l, l.goalFloor - 1), 0);
    assert.equal(towersStarsReached(l, l.goalFloor), 1);
    assert.equal(towersStarsReached(l, l.star2Floor), 2);
    assert.equal(towersStarsReached(l, l.star3Floor), 3);
    assert.equal(towersStarsReached(l, l.floors), 3);
  }
  assert.throws(() => towersStarsReached(TOWERS_LEVELS[0], -1));
  assert.throws(() => towersStarsReached({ game: 'mines' }, 1));
});

test('meta asegurada solo en Torre 1 (D-36): en Torre 2+ caer antes de cobrar pierde la ronda', () => {
  const l1 = TOWERS_LEVELS[0];
  const entry1 = entryCost(l1);
  const fell = towersRoundResult(l1, climbTo(l1, l1.goalFloor, 'fall'), entry1);
  assert.deepEqual({ ...fell }, { stars: 1, passed: true, payout: 0 });
  const early = towersRoundResult(l1, climbTo(l1, l1.goalFloor - 1, 'fall'), entry1);
  assert.deepEqual({ ...early }, { stars: 0, passed: false, payout: 0 });
  const fell3 = towersRoundResult(l1, climbTo(l1, l1.star3Floor, 'fall'), entry1);
  assert.equal(fell3.stars, 3);
  assert.equal(fell3.payout, 0);

  const l2 = TOWERS_LEVELS[1];
  const entry2 = entryCost(l2);
  const fell2 = towersRoundResult(l2, climbTo(l2, l2.goalFloor, 'fall'), entry2);
  assert.deepEqual({ ...fell2 }, { stars: 0, passed: false, payout: 0 });
  const cashed2 = towersRoundResult(l2, climbTo(l2, l2.goalFloor, 'cash'), entry2);
  assert.equal(cashed2.passed, true);
  assert.equal(cashed2.stars, 1);
  assert.equal(cashed2.payout, towersPayout(entry2, l2.goalFloor, l2.width, l2.traps));
});

test('cobrar paga towersPayout; la cima cobra sola', () => {
  const l = TOWERS_LEVELS[0];
  const entry = entryCost(l);
  const cashed = towersRoundResult(l, climbTo(l, l.goalFloor, 'cash'), entry);
  assert.equal(cashed.payout, towersPayout(entry, l.goalFloor, l.width, l.traps));
  assert.equal(cashed.stars, 1);
  const top = climbTo(l, l.floors, 'none');
  assert.equal(top.status, 'top');
  const r = towersRoundResult(l, top, entry);
  assert.equal(r.payout, towersPayout(entry, l.floors, l.width, l.traps));
  assert.equal(r.stars, 3);
});

test('validaciones: no acepta práctica, torre de otro nivel, subida en curso ni entrada inválida', () => {
  const l = TOWERS_LEVELS[0];
  assert.throws(() => towersRoundResult(l, startPracticeClimb(createRng('p')), 0), TypeError);
  const other = TOWERS_LEVELS.find((x) => x.width !== l.width || x.traps !== l.traps || x.floors !== l.floors);
  const tower = generateTower(createRng('t'), { floors: other.floors, width: other.width, traps: other.traps });
  assert.throws(() => towersRoundResult(l, { ...startClimb(tower), status: 'fallen' }, 20), RangeError);
  assert.throws(() => towersRoundResult(l, startClimb(fixedTower(l)), 20), /no ha terminado/);
  assert.throws(() => towersRoundResult(l, climbTo(l, 2, 'cash'), -1), RangeError);
});
