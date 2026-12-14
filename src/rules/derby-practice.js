// derby-practice.js — Práctica guiada de "Derby de Jonrones" (D-35, como D-22 y D-31).
// API pura y SEPARADA de la ronda con fichas (derby.js): 3 lanzamientos lentos (recta a 55 mph),
// sin entrada, sin outs, sin premio en fichas, sin ranking, sin XP ni estrellas.
// Sustituye el primer intento gratis del N1 y pone el primer jonrón al alcance en pocos segundos.

import { flightTimeMs, swingOutcome } from './derby.js';

const PRACTICE_MPH = 55;
const PRACTICE_WINDOW_MS = 180; // ventana amplia para sentir el anillo y conectar en pocos segundos
const PRACTICE_LEVEL = Object.freeze({
  game: 'derby-practice',
  perfectWindowMs: PRACTICE_WINDOW_MS,
  mphRange: Object.freeze([PRACTICE_MPH, PRACTICE_MPH]),
});

export const DERBY_PRACTICE = Object.freeze({
  pitches: 3,
  pitchType: 'recta',
  mph: PRACTICE_MPH,
  flightMs: flightTimeMs(PRACTICE_MPH),
  perfectWindowMs: PRACTICE_WINDOW_MS,
  entry: 0,
  payout: 0,
  rankingPoints: 0,
  xp: 0,
  stars: 0,
  referenceLevel: 1,
  notice: 'Práctica: lanzamientos lentos y sin fichas',
  hints: Object.freeze({
    start: 'Toca cuando la pelota llegue al anillo.',
    afterTap: '¡Eso! El momento del toque decide el batazo.',
    early: 'Temprano: espérala un poquito más.',
    late: 'Tarde: toca un poquito antes.',
    hr: '¡Jonrón! Batea los de la meta y pasas al lanzador.',
  }),
});

/** Clasificación textual del error de timing (en pantalla va palabra y marca, sin ms: D-35). */
export function timingFeedback(timingErrorMs, perfectWindowMs) {
  if (timingErrorMs === null || timingErrorMs === undefined) {
    return Object.freeze({ code: 'sin-swing', label: 'Sin batear' });
  }
  const half = perfectWindowMs / 2;
  if (Math.abs(timingErrorMs) <= half) return Object.freeze({ code: 'perfecto', label: '¡Perfecto!' });
  if (timingErrorMs < 0) return Object.freeze({ code: 'temprano', label: 'Temprano' });
  return Object.freeze({ code: 'tarde', label: 'Tarde' });
}

function assertPractice(state) {
  if (state?.kind !== 'practice') throw new TypeError('Esta función solo acepta una práctica del Derby (startPracticeDerby)');
}

/** Inicia la práctica guiada de 3 lanzamientos lentos. No admite entrada, nivel ni opciones. */
export function startPracticeDerby(...extra) {
  if (extra.length > 0) throw new TypeError('La práctica no admite entrada, nivel ni opciones');
  return Object.freeze({
    kind: 'practice',
    totalPitches: DERBY_PRACTICE.pitches,
    pitchIndex: 0,
    homeRuns: 0,
    longestFt: 0,
    swings: Object.freeze([]),
    status: 'playing', // 'playing' | 'done'
    hint: DERBY_PRACTICE.hints.start,
  });
}

/** Siguiente lanzamiento de la práctica (siempre recta lenta a 55 mph), o null si terminó. */
export function currentPracticePitch(state) {
  assertPractice(state);
  if (state.status !== 'playing') return null;
  return Object.freeze({ type: DERBY_PRACTICE.pitchType, mph: DERBY_PRACTICE.mph, flightMs: DERBY_PRACTICE.flightMs });
}

/** Aplica un toque de práctica (timingErrorMs o null si no bateó). Nunca cuenta outs. */
export function applyPracticeSwing(state, timingErrorMs) {
  assertPractice(state);
  if (state.status !== 'playing') throw new Error('La práctica ya terminó');
  const pitch = currentPracticePitch(state);
  const outcome = swingOutcome(timingErrorMs, pitch, PRACTICE_LEVEL);
  const timing = timingFeedback(timingErrorMs, PRACTICE_WINDOW_MS);
  const isHr = outcome.result === 'jonron';
  const homeRuns = state.homeRuns + (isHr ? 1 : 0);
  const longestFt = Math.max(state.longestFt, outcome.distanceFt);
  const pitchIndex = state.pitchIndex + 1;
  const status = pitchIndex >= state.totalPitches ? 'done' : 'playing';
  let hint;
  if (isHr) hint = DERBY_PRACTICE.hints.hr;
  else if (timing.code === 'temprano') hint = DERBY_PRACTICE.hints.early;
  else if (timing.code === 'tarde') hint = DERBY_PRACTICE.hints.late;
  else hint = DERBY_PRACTICE.hints.afterTap;
  const entry = Object.freeze({ index: state.pitchIndex, pitch, outcome: Object.freeze(outcome), timing });
  return Object.freeze({
    ...state,
    pitchIndex,
    homeRuns,
    longestFt,
    swings: Object.freeze([...state.swings, entry]),
    status,
    hint,
  });
}

/** Resultado final de una práctica terminada. Siempre 0 fichas, 0 ranking, 0 XP y 0 estrellas. */
export function practiceResult(state) {
  assertPractice(state);
  if (state.status !== 'done') throw new Error('La práctica no ha terminado');
  return Object.freeze({
    pitches: state.pitchIndex,
    homeRuns: state.homeRuns,
    longestFt: state.longestFt,
    payout: DERBY_PRACTICE.payout,
    rankingPoints: DERBY_PRACTICE.rankingPoints,
    xp: DERBY_PRACTICE.xp,
    stars: DERBY_PRACTICE.stars,
  });
}
