// mines-practice.js — Práctica guiada de "Zona de Strike" (D-22). API pura y SEPARADA de la ronda
// con fichas (mines.js): no recibe entrada ni nivel, no paga fichas, no da puntos de ranking, XP
// ni estrellas, y sus rondas no se pueden pasar a revealCell / cashOut / minesRoundResult.
//
// Regla ANUNCIADA al jugador antes de empezar: "En la práctica, tus 3 primeros toques siempre son
// pelota." Mismo tablero 5×5 que el N1: 1 ponche y meta de 3 pelotas.
//
// Cómo se cumple la regla sin trampa oculta (y de forma reproducible con la semilla y los toques):
//  - Al empezar, el RNG con semilla baraja las 25 casillas (`order`, Fisher-Yates).
//  - El ponche NO existe hasta el 3.er acierto. En ese momento se coloca en la primera casilla de
//    `order` que siga tapada. Como `order` es una permutación uniforme, el ponche queda uniforme
//    entre las 22 casillas tapadas: desde el 4.º toque el tablero es exactamente un tablero de
//    1 ponche condicionado a 3 aciertos (P(pelota en el 4.º toque) = 21/22, como en el N1).
//  - Si el jugador cobra antes del 3.er acierto, el ponche se coloca igual al cobrar, para poder
//    mostrar al final dónde quedó.

import { GRID_SIZE } from './mines.js';

export const MINES_PRACTICE = Object.freeze({
  size: GRID_SIZE,
  strikes: 1,
  goalPicks: 3,
  guaranteedPicks: 3, // los N primeros toques son pelota (regla anunciada)
  entry: 0, // gratis
  payout: 0, // no paga fichas
  rankingPoints: 0,
  xp: 0,
  stars: 0,
  referenceLevel: 1, // mismo tablero que el N1 (1 ponche, meta 3 pelotas)
  rule: 'En la práctica, tus 3 primeros toques siempre son pelota.',
});

function assertPractice(round) {
  if (round?.kind !== 'practice') throw new TypeError('Esta función solo acepta rondas de práctica (startPracticeRound)');
}

/** Primera casilla de `order` aún tapada (donde queda el ponche). */
function placeStrike(order, revealed) {
  return order.find((c) => !revealed.includes(c));
}

/**
 * Empieza una práctica. Solo recibe el RNG con semilla: no admite entrada, nivel ni opciones.
 * Consume del RNG una única mezcla de 25 casillas.
 */
export function startPracticeRound(rng, ...extra) {
  if (extra.length > 0) throw new TypeError('La práctica no admite entrada, nivel ni opciones');
  if (typeof rng?.shuffle !== 'function') throw new TypeError('Se necesita un RNG con semilla (createRng)');
  const order = Object.freeze(rng.shuffle(Array.from({ length: MINES_PRACTICE.size }, (_, i) => i)));
  return Object.freeze({
    kind: 'practice',
    size: MINES_PRACTICE.size,
    m: MINES_PRACTICE.strikes,
    order,
    revealed: Object.freeze([]),
    picks: 0,
    strikeCell: null, // se fija en el 3.er acierto (o al cobrar antes)
    status: 'playing', // 'playing' | 'busted' | 'cashed' | 'cleared'
  });
}

/** Destapa una casilla de la práctica. Devuelve el nuevo estado (no muta el anterior). */
export function revealPracticeCell(round, cell) {
  assertPractice(round);
  if (round.status !== 'playing') throw new Error('La práctica ya terminó');
  if (!Number.isInteger(cell) || cell < 0 || cell >= round.size) throw new RangeError('Casilla no válida');
  if (round.revealed.includes(cell)) throw new Error('Casilla ya destapada');
  const revealed = Object.freeze([...round.revealed, cell]);
  if (round.strikeCell !== null && cell === round.strikeCell) {
    return Object.freeze({ ...round, revealed, status: 'busted' });
  }
  const picks = round.picks + 1;
  const strikeCell = round.strikeCell === null && picks === MINES_PRACTICE.guaranteedPicks
    ? placeStrike(round.order, revealed)
    : round.strikeCell;
  const cleared = picks === round.size - round.m;
  return Object.freeze({ ...round, revealed, picks, strikeCell, status: cleared ? 'cleared' : 'playing' });
}

/** Cobra la práctica (al menos una pelota). No paga nada; fija el ponche si aún no estaba. */
export function cashOutPractice(round) {
  assertPractice(round);
  if (round.status !== 'playing' && round.status !== 'cleared') throw new Error('No se puede cobrar');
  if (round.picks < 1) throw new Error('Destapa al menos una pelota antes de cobrar');
  const strikeCell = round.strikeCell ?? placeStrike(round.order, round.revealed);
  return Object.freeze({ ...round, strikeCell, status: 'cashed' });
}

/**
 * Resultado de una práctica TERMINADA: si llegó a la meta, cuántas pelotas destapó y dónde quedó
 * el ponche (para mostrarlo). Nunca hay premio: 0 fichas, 0 puntos de ranking, 0 XP, 0 estrellas.
 */
export function practiceResult(round) {
  assertPractice(round);
  if (round.status === 'playing') throw new Error('La práctica no ha terminado');
  return Object.freeze({
    goalReached: round.picks >= MINES_PRACTICE.goalPicks,
    picks: round.picks,
    strikeCell: round.strikeCell,
    payout: MINES_PRACTICE.payout,
    rankingPoints: MINES_PRACTICE.rankingPoints,
    xp: MINES_PRACTICE.xp,
    stars: MINES_PRACTICE.stars,
  });
}
