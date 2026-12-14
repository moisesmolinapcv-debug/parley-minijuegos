// derby-result.js — Resultado puro de una ronda terminada de "Derby de Jonrones" (D-15, D-35).
// Calcula estrellas (0–3), premio en fichas (derbyPayout con floor y tope), sobre instant-win
// determinista (sin ruleta, derivado de la semilla con etiqueta "sobre"), puntos de ranking, XP
// y detalle desglosado para "Ver detalle" (jonrones, distancia máx., precisión media en ms, racha).

import { starsForHomeRuns } from './derby.js';
import {
  ECONOMY, derbyPayout, envelopeEarned, openEnvelope, envelopeFichas, ENVELOPE_DUPLICATE_XP, rankingPointsForRound,
} from './economy.js';
import { createChildRng } from './rng.js';

export const ENVELOPE_LABEL = 'sobre';

function checkLevel(levelCfg) {
  if (levelCfg?.game !== 'derby') throw new TypeError('Se esperaba un nivel de Derby de Jonrones');
}

/** Estrellas alcanzadas (0–3) según la meta del nivel. */
export function derbyStarsReached(levelCfg, homeRuns) {
  checkLevel(levelCfg);
  if (!Number.isInteger(homeRuns) || homeRuns < 0) throw new RangeError('Cantidad de jonrones no válida');
  return starsForHomeRuns(homeRuns, levelCfg);
}

/**
 * Abre de forma determinista el sobre instant-win de una ronda si `score >= levelCfg.envelopeScore`.
 * Usa `createChildRng(seed, 'sobre')` (xoshiro128**): mismo resultado siempre para la misma semilla.
 * Devuelve null si no se alcanzó el umbral de puntaje.
 */
export function derbyEnvelopeReward(score, levelCfg, entry, seed, { ownedCosmetics = [] } = {}) {
  checkLevel(levelCfg);
  if (!Number.isInteger(entry) || entry < 0) throw new RangeError('La entrada debe ser un entero ≥ 0');
  if (!envelopeEarned(score, levelCfg)) return null;
  if (seed === null || seed === undefined) throw new TypeError('Se necesita la semilla de la ronda para abrir el sobre');
  const rng = createChildRng(seed, ENVELOPE_LABEL);
  const prize = openEnvelope(rng);
  if (prize.type === 'fichas') {
    const fichas = envelopeFichas(prize, entry);
    return Object.freeze({ earned: true, prize, fichas, xp: 0, cosmetic: null, duplicate: false });
  }
  if (prize.type === 'xp') {
    return Object.freeze({ earned: true, prize, fichas: 0, xp: prize.xp, cosmetic: null, duplicate: false });
  }
  const owned = new Set(ownedCosmetics ?? []);
  const duplicate = owned.has(prize.cosmetic.id);
  return Object.freeze({
    earned: true,
    prize,
    fichas: 0,
    xp: duplicate ? ENVELOPE_DUPLICATE_XP : 0,
    cosmetic: duplicate ? null : prize.cosmetic,
    duplicate,
  });
}

/**
 * Resume una ronda TERMINADA de Derby con fichas (no acepta práctica).
 * `swingErrors`: lista opcional de errores de timing en ms (null = sin swing) para "Ver detalle".
 */
export function derbyRoundResult(levelCfg, round, entry, { seed = null, swingErrors = [], ownedCosmetics = [] } = {}) {
  checkLevel(levelCfg);
  if (round?.kind === 'practice' || !round?.level) {
    throw new TypeError('derbyRoundResult solo acepta rondas con fichas (createDerbyRound)');
  }
  if (round.level.level !== levelCfg.level) {
    throw new RangeError(`La ronda pertenece al N${round.level.level} y no al N${levelCfg.level}`);
  }
  if (!round.finished) throw new Error('La ronda no ha terminado');
  if (!Number.isInteger(entry) || entry < 0) throw new RangeError('La entrada debe ser un entero ≥ 0');

  const stars = derbyStarsReached(levelCfg, round.homeRuns);
  const passed = stars >= 1;
  const sweep = round.homeRuns >= levelCfg.star3HomeRuns;
  const payout = derbyPayout(entry, round.homeRuns, levelCfg);
  const earnedEnvelope = envelopeEarned(round.score, levelCfg);
  const envelope = earnedEnvelope && seed !== null && seed !== undefined
    ? derbyEnvelopeReward(round.score, levelCfg, entry, seed, { ownedCosmetics })
    : null;
  const rankingPoints = rankingPointsForRound(payout, envelope?.fichas ?? 0);
  const xp = ECONOMY.xp.perAttempt + (passed ? ECONOMY.xp.perPass : 0);

  const finiteErrors = (swingErrors ?? []).filter((e) => Number.isFinite(e));
  const meanAbsErrorMs = finiteErrors.length
    ? Math.round(finiteErrors.reduce((a, e) => a + Math.abs(e), 0) / finiteErrors.length)
    : null;

  return Object.freeze({
    stars,
    passed,
    sweep,
    payout,
    envelopeEarned: earnedEnvelope,
    envelope,
    rankingPoints,
    xp,
    detail: Object.freeze({
      homeRuns: round.homeRuns,
      outs: round.outs,
      pitches: round.pitches,
      score: round.score,
      bestStreak: round.bestStreak,
      longestFt: round.longestFt,
      meanAbsErrorMs,
    }),
  });
}
