import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MINES_LEVELS, TOWERS_LEVELS, DERBY_LEVELS, MINES_TIERS, roleOf, starSteps, pacingProblems,
  hasSecuredTarget, showSweetSpotFlash, PACING_DEFAULTS,
} from './levels.js';
import { multiplier, survivalProbability, displayMultiplier, picksForMultiplier } from './mines.js';
import { TOWER_TIERS, floorMultiplier } from './towers.js';
import { reachHomeRunsProbability, PITCH_ORDER, OUTS_PER_ROUND } from './derby.js';
// Modelo de jugadores (src/rules/derby-players.js): solo para comprobar la curva del Derby.
import { PROFILES, meanHomeRunProbability } from './derby-players.js';

test('roles de ritmo: bloques de 5 (respiro, subida, subida, calentamiento, jefe)', () => {
  assert.equal(roleOf(1), 'teach');
  assert.deepEqual([2, 3, 4, 5, 6].map(roleOf), ['build', 'build', 'warmup', 'boss', 'rest']);
  assert.equal(roleOf(30), 'boss');
});

test('starSteps: regla ×1,5 y ×3 con al menos un paso más', () => {
  const m20 = (k) => multiplier(k, 20);
  assert.deepEqual(starSteps(1, m20, 5), { star2: 2, star3: 3 });
  const m1 = (k) => multiplier(k, 1);
  const { star2, star3 } = starSteps(3, m1, 24);
  assert.ok(m1(star2) >= 1.5 * m1(3) && m1(star2 - 1) < 1.5 * m1(3));
  assert.ok(m1(star3) >= 3 * m1(3) && m1(star3 - 1) < 3 * m1(3));
});

test('D-36/D-37 helpers: hasSecuredTarget solo en N1; showSweetSpotFlash solo en Práctica o N1', () => {
  assert.equal(hasSecuredTarget(1), true);
  assert.equal(hasSecuredTarget(2), false);
  assert.equal(hasSecuredTarget(30), false);
  assert.equal(hasSecuredTarget(0), false);

  assert.equal(showSweetSpotFlash(1, false), true);
  assert.equal(showSweetSpotFlash(1, true), true);
  assert.equal(showSweetSpotFlash(2, true), true);
  assert.equal(showSweetSpotFlash(2, false), false);
  assert.equal(showSweetSpotFlash(30, false), false);
});

test('Zona de Strike: 30 niveles, ponches dentro de cada tramo, sin metas de 1 toque (D-36)', () => {
  assert.equal(MINES_LEVELS.length, 30);
  const strikeRange = { novato: [1, 2], 'doble-a': [3, 5], 'triple-a': [6, 10], 'grandes-ligas': [11, 20] };
  assert.ok(MINES_LEVELS[0].passProbability >= 0.55 && MINES_LEVELS[0].passProbability <= 0.65);
  for (const l of MINES_LEVELS) {
    const [lo, hi] = strikeRange[l.tier];
    assert.ok(l.strikes >= lo && l.strikes <= hi, `N${l.level}: ${l.strikes} ponches fuera de ${lo}–${hi}`);
    assert.ok(l.goalPicks >= 2, `N${l.level}: meta de 1 toque prohibida por D-36`);
    assert.ok(l.goalPicks < l.star2Picks && l.star2Picks < l.star3Picks && l.star3Picks <= 25 - l.strikes);
    assert.equal(l.passProbability, survivalProbability(l.goalPicks, l.strikes));
    assert.equal(l.goalMultiplier, displayMultiplier(multiplier(l.goalPicks, l.strikes)));
    assert.ok(l.star2Multiplier >= 1.5 * l.goalMultiplier - 0.02);
    if (l.tier === 'novato') {
      assert.equal(l.goal.type, 'picks');
      assert.ok(l.goal.picks >= 2 && l.goal.picks <= 8);
    } else {
      assert.equal(l.goal.type, 'multiplier');
      // La meta mostrada se alcanza exactamente con goalPicks pelotas (ni una antes).
      assert.equal(picksForMultiplier(l.strikes, l.goal.target), l.goalPicks);
    }
  }
  assert.equal(MINES_TIERS.at(-1).to, 30);
});

test('Subida al Palco: 25 niveles = 5 estadios × 5 torres; sin Meta = Piso 1 (D-36)', () => {
  assert.equal(TOWERS_LEVELS.length, 25);
  assert.ok(TOWERS_LEVELS[0].passProbability >= 0.55 && TOWERS_LEVELS[0].passProbability <= 0.65);
  for (const l of TOWERS_LEVELS) {
    assert.equal(l.stadium, Math.ceil(l.level / 5));
    assert.equal(l.isBossTower, l.tower === 5);
    assert.ok(l.goalFloor >= 2, `N${l.level}: Meta = Piso 1 prohibida por D-36`);
    const tier = TOWER_TIERS[l.tier];
    assert.equal(l.width, tier.width);
    assert.equal(l.traps, tier.traps);
    assert.ok(l.floors >= 8 && l.floors <= 10);
    assert.ok(l.goalFloor < l.star2Floor && l.star2Floor < l.star3Floor && l.star3Floor <= l.floors);
    assert.ok(Math.abs(l.passProbability - ((tier.width - tier.traps) / tier.width) ** l.goalFloor) < 1e-12);
    assert.equal(l.topMultiplier, displayMultiplier(floorMultiplier(l.floors, tier.width, tier.traps)));
  }
});

test('Derby: 30 niveles con 4 outs, ventanas más exigentes y variedad temprana (D-37)', () => {
  assert.equal(DERBY_LEVELS.length, 30);
  const allowed = {
    novato: ['recta', 'cambio'],
    'doble-a': ['recta', 'cambio', 'curva'],
    'triple-a': PITCH_ORDER,
    'grandes-ligas': PITCH_ORDER,
  };
  const mph = { novato: [70, 80], 'doble-a': [80, 88], 'triple-a': [88, 94], 'grandes-ligas': [94, 101] };
  for (const l of DERBY_LEVELS) {
    for (const t of PITCH_ORDER) if (l.pitchMix[t] > 0) assert.ok(allowed[l.tier].includes(t), `N${l.level}: ${t}`);
    assert.ok(l.mphRange[0] >= mph[l.tier][0] && l.mphRange[1] <= mph[l.tier][1], `N${l.level}: velocidad`);
    assert.ok(l.goalHomeRuns < l.star2HomeRuns && l.star2HomeRuns < l.star3HomeRuns);
    assert.equal(l.star2HomeRuns, l.goalHomeRuns + Math.ceil(l.goalHomeRuns / 2));
    assert.equal(l.outs, OUTS_PER_ROUND);
    assert.ok(Number.isInteger(l.envelopeScore / 50) && l.envelopeScore > 0, `N${l.level}: umbral del sobre`);
    assert.ok(l.homeRunValue > 0 && l.homeRunValue < 1, `N${l.level}: valor del jonrón`);
  }
  // la ventana perfecta nunca se agranda de un nivel al siguiente (dificultad visible)
  for (let i = 1; i < 30; i++) assert.ok(DERBY_LEVELS[i].perfectWindowMs <= DERBY_LEVELS[i - 1].perfectWindowMs);
});

test('ritmo en dientes de sierra: Zona de Strike (analítico, D-36) sin problemas', () => {
  assert.equal(PACING_DEFAULTS.teachMin, 0.55);
  assert.equal(PACING_DEFAULTS.teachMax, 0.65);
  assert.deepEqual(pacingProblems(MINES_LEVELS.map((l) => l.passProbability)), []);
});

test('ritmo en dientes de sierra: Subida al Palco (analítico, D-36) sin problemas', () => {
  assert.deepEqual(pacingProblems(TOWERS_LEVELS.map((l) => l.passProbability)), []);
});

test('ritmo en dientes de sierra: Derby, perfil promedio ~55-65 % N1 y experto sin 100 % en N1-N6 (D-37)', () => {
  const curve = (p) => DERBY_LEVELS.map((l) => reachHomeRunsProbability(meanHomeRunProbability(p, l), l.goalHomeRuns, l.outs));
  const avg = curve(PROFILES.promedio);
  const exp = curve(PROFILES.experto);
  const nov = curve(PROFILES.novato);
  assert.deepEqual(pacingProblems(avg), []);
  for (let i = 0; i < 30; i++) assert.ok(exp[i] > avg[i] && avg[i] > nov[i]);
  for (let i = 0; i < 6; i++) assert.ok(exp[i] < 0.99, `experto en N${i + 1}: ${exp[i]}`);
  assert.ok(avg[0] >= 0.55 && avg[0] <= 0.65, `promedio en N1: ${avg[0]}`);
  assert.ok(exp[29] >= 0.5, `experto en N30: ${exp[29]}`);
});

test('pacingProblems detecta curvas planas, jefes fáciles y rachas muy difíciles', () => {
  const flat = new Array(30).fill(0.5);
  assert.ok(pacingProblems(flat).length > 0);
  const hardRun = MINES_LEVELS.map((l) => l.passProbability);
  hardRun[20] = 0.2;
  hardRun[21] = 0.2;
  hardRun[22] = 0.2;
  assert.ok(pacingProblems(hardRun).some((p) => p.includes('muy difíciles seguidos')));
});
