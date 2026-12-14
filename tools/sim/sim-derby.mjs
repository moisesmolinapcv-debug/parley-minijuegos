// sim-derby.mjs — Monte Carlo de "Derby de Jonrones" (niveles 1–30 × 3 perfiles de jugador).
// Cada ronda usa el código de producción: pickPitch (lanzamiento con semilla), el error de timing
// del perfil (src/rules/derby-players.js), swingOutcome (resultado y distancia), applySwing
// (5 outs o 3★), derbyPayout (pago truncado con tope) y los sobres (envelopeEarned/openEnvelope).
// Además del % simulado se calcula el % del modelo (binomial negativa con la P(jonrón) media
// exacta) para comprobar que la simulación y el modelo coinciden.

import { createChildRng } from '../../src/rules/rng.js';
import { pickPitch, swingOutcome, createDerbyRound, applySwing, reachHomeRunsProbability } from '../../src/rules/derby.js';
import { DERBY_LEVELS } from '../../src/rules/levels.js';
import { derbyPayout, entryCost, envelopeEarned, openEnvelope, envelopeFichas } from '../../src/rules/economy.js';
import { PROFILES, PROFILE_ORDER, sampleTimingError, meanHomeRunProbability } from '../../src/rules/derby-players.js';
import { MASTER_SEED, TOLERANCE_PP, SECONDS_PER_OUT_PITCH, SECONDS_PER_HOME_RUN } from './lib.mjs';

export function simulateDerbyLevel(level, profile, rounds, seed = MASTER_SEED) {
  const rng = createChildRng(seed, `derby:N${level.level}:${profile.id}`);
  const envelopeRng = createChildRng(seed, `derby:N${level.level}:${profile.id}:sobre`);
  let pass = 0;
  let star2 = 0;
  let star3 = 0;
  let pitches = 0;
  let homeRuns = 0;
  let outs = 0;
  let score = 0;
  let payout = 0;
  let envelopes = 0;
  let envelopeFichasTotal = 0;
  const results = { jonron: 0, hit: 0, elevado: 0, rolata: 0, foul: 0, abanicada: 0, strike: 0 };
  const entry = entryCost(level);
  for (let r = 0; r < rounds; r++) {
    let s = createDerbyRound(level);
    while (!s.finished) {
      const pitch = pickPitch(rng, level);
      const outcome = swingOutcome(sampleTimingError(rng, profile, pitch), pitch, level);
      results[outcome.result]++;
      s = applySwing(s, outcome);
    }
    if (s.stars >= 1) pass++;
    if (s.stars >= 2) star2++;
    if (s.stars >= 3) star3++;
    pitches += s.pitches;
    homeRuns += s.homeRuns;
    outs += s.outs;
    score += s.score;
    payout += derbyPayout(entry, s.homeRuns, level);
    if (envelopeEarned(s.score, level)) {
      envelopes++;
      envelopeFichasTotal += envelopeFichas(openEnvelope(envelopeRng), entry);
    }
  }
  const q = meanHomeRunProbability(profile, level);
  const modelPass = reachHomeRunsProbability(q, level.goalHomeRuns, level.outs);
  const simPass = pass / rounds;
  const totalSwings = Object.values(results).reduce((a, b) => a + b, 0);
  return {
    level: level.level,
    profile: profile.id,
    tier: level.tier,
    role: level.role,
    q,
    modelPass,
    simPass,
    diff: simPass - modelPass,
    withinTolerance: Math.abs(simPass - modelPass) * 100 <= TOLERANCE_PP,
    modelStar2: reachHomeRunsProbability(q, level.star2HomeRuns, level.outs),
    simStar2: star2 / rounds,
    modelStar3: reachHomeRunsProbability(q, level.star3HomeRuns, level.outs),
    simStar3: star3 / rounds,
    avgPitches: pitches / rounds,
    avgHomeRuns: homeRuns / rounds,
    avgSeconds: (outs * SECONDS_PER_OUT_PITCH + homeRuns * SECONDS_PER_HOME_RUN) / rounds,
    avgScore: score / rounds,
    envelopeRate: envelopes / rounds,
    homeRunReturn: payout / rounds / entry, // fichas de jonrones por ficha de entrada
    envelopeReturn: envelopeFichasTotal / rounds / entry, // fichas de sobres por ficha de entrada
    simReturn: (payout + envelopeFichasTotal) / rounds / entry, // retorno total
    resultShare: Object.fromEntries(Object.entries(results).map(([k, v]) => [k, v / totalSwings])),
    rounds,
  };
}

/** Devuelve { levels: [...], byProfile: { novato: [...], ... } }. */
export function simulateDerby(rounds, seed = MASTER_SEED) {
  const byProfile = {};
  for (const id of PROFILE_ORDER) byProfile[id] = DERBY_LEVELS.map((l) => simulateDerbyLevel(l, PROFILES[id], rounds, seed));
  const levels = DERBY_LEVELS.map((l, i) => ({
    level: l.level,
    tier: l.tier,
    role: l.role,
    perfectWindowMs: l.perfectWindowMs,
    mphRange: l.mphRange,
    pitchMix: l.pitchMix,
    goalHomeRuns: l.goalHomeRuns,
    star2HomeRuns: l.star2HomeRuns,
    star3HomeRuns: l.star3HomeRuns,
    homeRunValue: l.homeRunValue,
    envelopeScore: l.envelopeScore,
    ...Object.fromEntries(PROFILE_ORDER.map((id) => [id, byProfile[id][i]])),
  }));
  return { levels, byProfile };
}
