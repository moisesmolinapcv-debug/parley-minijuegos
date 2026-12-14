// sim-towers.mjs — Monte Carlo de "Subida al Palco" (25 niveles = 5 estadios × 5 torres).
// Cada ronda: torre con semilla (generateTower) y un jugador que elige una casilla al azar por
// piso (pickCell) hasta caer o llegar al piso de 3★. Se compara la meta con p^F. v1.3: estrellas por
// alcance (D-32: 2★/3★ = p^piso) y verificación de la práctica guiada (simulatePractice).

import { createChildRng } from '../../src/rules/rng.js';
import { generateTower, startClimb, pickCell, floorMultiplier } from '../../src/rules/towers.js';
import { TOWERS_LEVELS } from '../../src/rules/levels.js';
import { entryCost, towersPayout } from '../../src/rules/economy.js';
import { startPracticeClimb, pickPracticeCell, TOWERS_PRACTICE } from '../../src/rules/towers-practice.js';
import { MASTER_SEED, TOLERANCE_PP } from './lib.mjs';

export function simulateTowersLevel(level, rounds, seed = MASTER_SEED) {
  const towerRng = createChildRng(seed, `towers:N${level.level}:torre`);
  const playerRng = createChildRng(seed, `towers:N${level.level}:jugador`);
  let pass = 0;
  let star2 = 0;
  let star3 = 0;
  let payoutAtGoal = 0;
  const goalMult = floorMultiplier(level.goalFloor, level.width, level.traps);
  const entry = entryCost(level);
  const goalFichas = towersPayout(entry, level.goalFloor, level.width, level.traps);
  let fichasAtGoal = 0;
  for (let r = 0; r < rounds; r++) {
    const tower = generateTower(towerRng, { floors: level.floors, width: level.width, traps: level.traps });
    let climb = startClimb(tower);
    while (climb.status === 'playing' && climb.floor < level.star3Floor) {
      climb = pickCell(climb, playerRng.below(level.width));
    }
    const reached = climb.floor;
    if (reached >= level.goalFloor) { pass++; payoutAtGoal += goalMult; fichasAtGoal += goalFichas; }
    if (reached >= level.star2Floor) star2++;
    if (reached >= level.star3Floor) star3++;
  }
  const simPass = pass / rounds;
  const diff = simPass - level.passProbability;
  return {
    level: level.level,
    stadium: level.stadium,
    stadiumName: level.stadiumName,
    bossTowerName: level.bossTowerName,
    tower: level.tower,
    isBossTower: level.isBossTower,
    role: level.role,
    tier: level.tier,
    width: level.width,
    traps: level.traps,
    floors: level.floors,
    floorProbability: level.floorProbability,
    goalFloor: level.goalFloor,
    goalMultiplier: level.goalMultiplier,
    star2Floor: level.star2Floor,
    star2Multiplier: level.star2Multiplier,
    star3Floor: level.star3Floor,
    star3Multiplier: level.star3Multiplier,
    topMultiplier: level.topMultiplier,
    analyticPass: level.passProbability,
    simPass,
    diff,
    withinTolerance: Math.abs(diff) * 100 <= TOLERANCE_PP,
    analyticStar2: level.star2Probability,
    simStar2: star2 / rounds,
    analyticStar3: level.star3Probability,
    simStar3: star3 / rounds,
    simRtpAtGoal: payoutAtGoal / rounds,
    entry,
    goalFichas,
    simReturnFichas: fichasAtGoal / rounds / entry,
    rounds,
  };
}

export function simulateTowers(rounds, seed = MASTER_SEED) {
  return TOWERS_LEVELS.map((l) => simulateTowersLevel(l, rounds, seed));
}

/**
 * Práctica guiada (D-32) con jugador que elige puestos al azar. Comprueba: llega siempre a la
 * bandera (piso 2); P(libre) del piso 3 = 3/4; el ujier de los pisos 1 y 2 es uniforme entre los
 * puestos NO elegidos (rango del ujier entre ellos, 3 posibilidades) y nunca está en el elegido.
 */
export function simulatePractice(rounds, seed = MASTER_SEED) {
  const rng = createChildRng(seed, 'towers:practica:azar');
  const player = createChildRng(seed, 'towers:practica:jugador');
  let reachedGoal = 0;
  let floor3Free = 0;
  let floor3Tries = 0;
  let trapOnPick = 0;
  const rank = [[0, 0, 0], [0, 0, 0]]; // [piso 1|2][rango del ujier entre los no elegidos]
  for (let r = 0; r < rounds; r++) {
    let c = startPracticeClimb(rng);
    const picks = [];
    for (let f = 0; f < 2; f++) {
      const cell = player.below(TOWERS_PRACTICE.width);
      picks.push(cell);
      c = pickPracticeCell(c, cell);
    }
    if (c.floor >= TOWERS_PRACTICE.goalFloor) reachedGoal++;
    for (let f = 0; f < 2; f++) {
      const t = c.trapCells[f];
      if (t === picks[f]) trapOnPick++;
      else rank[f][t < picks[f] ? t : t - 1]++;
    }
    if (c.status === 'playing') {
      c = pickPracticeCell(c, player.below(TOWERS_PRACTICE.width));
      floor3Tries++;
      if (c.floor === 3) floor3Free++;
    }
  }
  const uniformDev = Math.max(...rank.flat().map((n) => Math.abs(n / rounds - 1 / 3)));
  return {
    rounds,
    alwaysReachesGoal: reachedGoal === rounds,
    trapOnPick,
    simFloor3Free: floor3Free / floor3Tries,
    floor3Diff: floor3Free / floor3Tries - 0.75,
    rank: rank.map((row) => row.map((n) => n / rounds)),
    uniformDev,
  };
}
