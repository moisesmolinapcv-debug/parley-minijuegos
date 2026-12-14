// sim-mines.mjs — Monte Carlo de "Zona de Strike" (niveles 1–30) con el código de producción.
// Cada ronda: tablero con semilla (generateBoard) y un jugador que destapa casillas al azar
// (revealCell) hasta ponchar o llegar al umbral de 3★. Con la racha de pelotas de cada ronda se
// evalúan las tres estrategias "jugar hasta la meta", "hasta 2★" y "hasta 3★".
// v1.2 (D-24, D-26): con las mismas rondas (sin consumir más azar) se resuelve cada estrategia con
// el código de producción (minesRoundResult: estrellas por alcance) y se mide el retorno efectivo
// con la recompensa de estrellas nuevas (newStarRewards), que ahora también se paga con ponche.
// "Retorno efectivo hasta la estrella t": un jugador nuevo repite el nivel apuntando a la estrella t
// hasta conseguirla; retorno = (premios de ronda + recompensas de estrellas) / entradas pagadas.
// Analítico (teoría de renovación): P_t × ⌊entrada × M_t⌋ / entrada + P_t × S_t / entrada, donde S_t
// es la recompensa de las estrellas 1..t. Es el mismo valor con la regla anterior (solo cobrando):
// cambia CUÁNDO se paga la estrella, no cuánto suma en total.

import { createChildRng } from '../../src/rules/rng.js';
import { generateBoard, startRound, revealCell, cashOut, multiplier } from '../../src/rules/mines.js';
import { minesRoundResult } from '../../src/rules/mines-result.js';
import { MINES_LEVELS } from '../../src/rules/levels.js';
import { entryCost, minesPayout, newStarRewards } from '../../src/rules/economy.js';
import { MASTER_SEED, TOLERANCE_PP } from './lib.mjs';

export function simulateMinesLevel(level, rounds, seed = MASTER_SEED) {
  const boardRng = createChildRng(seed, `mines:N${level.level}:tablero`);
  const playerRng = createChildRng(seed, `mines:N${level.level}:jugador`);
  let pass = 0;
  let star2 = 0;
  let star3 = 0;
  let payoutAtGoal = 0; // suma de multiplicadores cobrados jugando hasta la meta
  const goalMult = multiplier(level.goalPicks, level.strikes);
  const entry = entryCost(level);
  const goalFichas = minesPayout(entry, level.goalPicks, level.strikes); // pago truncado a fichas enteras
  let fichasAtGoal = 0;
  const targets = [level.goalPicks, level.star2Picks, level.star3Picks];
  const strat = targets.map(() => ({ prev: 0, payout: 0, starFichas: 0, careers: 0 }));
  let passAim3 = 0; // apuntando a la 3★: superados por alcance (D-24)
  for (let r = 0; r < rounds; r++) {
    const board = generateBoard(boardRng, level.strikes);
    const order = playerRng.sampleIndices(board.size, level.star3Picks);
    let round = startRound(board);
    const snap = [null, null, null]; // estado al llegar a la meta, a la 2★ y a la 3★ (rondas inmutables)
    for (const cell of order) {
      round = revealCell(round, cell);
      if (round.status === 'busted') break;
      for (let t = 0; t < 3; t++) if (round.picks === targets[t]) snap[t] = round;
      if (round.status !== 'playing') break;
    }
    const streak = round.picks; // pelotas destapadas antes del ponche (o hasta 3★)
    if (streak >= level.goalPicks) { pass++; payoutAtGoal += goalMult; fichasAtGoal += goalFichas; }
    if (streak >= level.star2Picks) star2++;
    if (streak >= level.star3Picks) star3++;
    for (let t = 0; t < 3; t++) {
      // Estrategia "hasta la estrella t+1": cobra al llegar; si antes sale ponche, la ronda termina ahí.
      const res = minesRoundResult(level, snap[t] ? cashOut(snap[t]) : round, entry);
      const s = strat[t];
      s.payout += res.payout;
      s.starFichas += newStarRewards(entry, s.prev, res.stars).fichas;
      s.prev = Math.max(s.prev, res.stars);
      if (s.prev >= t + 1) { s.careers++; s.prev = 0; } // consiguió su estrella: empieza un nivel nuevo
      if (t === 2 && res.passed) passAim3++;
    }
  }
  const probs = [level.passProbability, level.star2Probability, level.star3Probability];
  const effective = strat.map((s, t) => {
    const p = probs[t];
    const analyticRoundReturn = (p * minesPayout(entry, targets[t], level.strikes)) / entry;
    const analyticStarReturn = (p * newStarRewards(entry, 0, t + 1).fichas) / entry;
    const simRoundReturn = s.payout / rounds / entry;
    const simStarReturn = s.starFichas / rounds / entry;
    return {
      star: t + 1,
      picks: targets[t],
      attempts: 1 / p,
      careers: s.careers,
      analyticRoundReturn,
      analyticStarReturn,
      analyticEffective: analyticRoundReturn + analyticStarReturn,
      simRoundReturn,
      simStarReturn,
      simEffective: simRoundReturn + simStarReturn,
    };
  });
  const simPass = pass / rounds;
  const diff = simPass - level.passProbability;
  return {
    level: level.level,
    tier: level.tier,
    role: level.role,
    strikes: level.strikes,
    goal: level.goal,
    goalPicks: level.goalPicks,
    goalMultiplier: level.goalMultiplier,
    star2Picks: level.star2Picks,
    star2Multiplier: level.star2Multiplier,
    star3Picks: level.star3Picks,
    star3Multiplier: level.star3Multiplier,
    maxMultiplier: level.maxMultiplier,
    analyticPass: level.passProbability,
    simPass,
    diff,
    withinTolerance: Math.abs(diff) * 100 <= TOLERANCE_PP,
    analyticStar2: level.star2Probability,
    simStar2: star2 / rounds,
    analyticStar3: level.star3Probability,
    simStar3: star3 / rounds,
    simRtpAtGoal: payoutAtGoal / rounds, // debe rondar 0,97 (fórmula exacta)
    entry,
    goalFichas,
    simReturnFichas: fichasAtGoal / rounds / entry, // con el pago truncado a fichas enteras
    simPassAim3: passAim3 / rounds, // D-24: apuntando a la 3★ se supera con P(meta) (antes: P(3★))
    starStock: newStarRewards(entry, 0, 3).fichas, // recompensa total de estrellas del nivel (fichas)
    effective,
    rounds,
  };
}

export function simulateMines(rounds, seed = MASTER_SEED) {
  return MINES_LEVELS.map((l) => simulateMinesLevel(l, rounds, seed));
}
