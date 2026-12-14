// mines.js — Reglas puras de "Zona de Strike" (Mines 5×5).
// Pelota = casilla segura (sube el multiplicador). Ponche = pierdes la ronda.
// Probabilidades exactas y fijas: dependen solo de (ponches m, aciertos k). Nada más.

export const GRID_SIZE = 25; // 5 × 5
export const DEFAULT_FACTOR = 0.97; // regula la economía de fichas (EV = factor × entrada)

/** Coeficiente binomial exacto C(n, k) (enteros pequeños: n ≤ 25 → cabe sin pérdida). */
export function binomial(n, k) {
  if (!Number.isInteger(n) || !Number.isInteger(k)) throw new TypeError('binomial: enteros');
  if (k < 0 || k > n) return 0;
  k = Math.min(k, n - k);
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; // siempre entero en cada paso
  return Math.round(r);
}

function checkConfig(m, k, n) {
  if (!Number.isInteger(n) || n < 2) throw new RangeError('Tamaño de tablero no válido');
  if (!Number.isInteger(m) || m < 1 || m > n - 1) throw new RangeError(`Ponches fuera de rango: ${m}`);
  if (!Number.isInteger(k) || k < 0 || k > n - m) throw new RangeError(`Aciertos fuera de rango: ${k}`);
}

/**
 * Probabilidad de destapar k pelotas seguidas sin ponche: C(n−m, k) / C(n, k).
 * Es la probabilidad exacta de superar un nivel cuya meta son k aciertos.
 */
export function survivalProbability(k, m, n = GRID_SIZE) {
  checkConfig(m, k, n);
  return binomial(n - m, k) / binomial(n, k);
}

/**
 * Multiplicador al cobrar tras k aciertos: M(k, m) = factor × C(n, k) / C(n−m, k).
 * Por construcción M × P(k) = factor: el valor esperado de cobrar en cualquier k es el mismo.
 * (k = 0 devuelve factor; en el juego no se puede cobrar sin destapar al menos una pelota.)
 */
export function multiplier(k, m, { factor = DEFAULT_FACTOR, n = GRID_SIZE } = {}) {
  checkConfig(m, k, n);
  return (factor * binomial(n, k)) / binomial(n - m, k);
}

/** Multiplicador para mostrar: truncado (nunca redondeado hacia arriba) a 2 decimales. */
export function displayMultiplier(x) {
  return Math.floor(x * 100 + 1e-9) / 100;
}

/** Aciertos mínimos para cobrar con al menos `target` (null si no se puede en este tablero). */
export function picksForMultiplier(m, target, opts = {}) {
  const n = opts.n ?? GRID_SIZE;
  for (let k = 1; k <= n - m; k++) {
    if (multiplier(k, m, opts) >= target - 1e-12) return k;
  }
  return null;
}

/** Multiplicador máximo del tablero (destapar todas las pelotas). */
export function maxMultiplier(m, opts = {}) {
  const n = opts.n ?? GRID_SIZE;
  return multiplier(n - m, m, opts);
}

/**
 * Genera el tablero con el RNG con semilla: m posiciones de ponche distintas y equiprobables
 * (Fisher-Yates parcial). Devuelve las posiciones ordenadas y un mapa por casilla.
 */
export function generateBoard(rng, m, n = GRID_SIZE) {
  checkConfig(m, 0, n);
  const strikes = rng.sampleIndices(n, m).sort((a, b) => a - b);
  const isStrike = new Uint8Array(n);
  for (const i of strikes) isStrike[i] = 1;
  return { size: n, strikes, isStrike };
}

// --- Ronda (estado inmutable, para el juego y la simulación) ---------------------------------

/** Empieza una ronda sobre un tablero ya generado. */
export function startRound(board, { factor = DEFAULT_FACTOR } = {}) {
  return Object.freeze({
    board,
    m: board.strikes.length,
    factor,
    revealed: Object.freeze([]),
    picks: 0,
    status: 'playing', // 'playing' | 'busted' | 'cashed' | 'cleared'
    multiplier: 1,
  });
}

// La práctica guiada (D-22) tiene su propia API en mines-practice.js. Estas funciones la rechazan
// para que su garantía de "3 primeros toques" nunca pueda aplicarse a una ronda con fichas.
function rejectPractice(round) {
  if (round?.kind === 'practice' || !round?.board) throw new TypeError('Ronda no válida: la práctica usa revealPracticeCell / cashOutPractice');
}

/** Destapa una casilla. Devuelve el nuevo estado (no muta el anterior). */
export function revealCell(round, cell) {
  rejectPractice(round);
  if (round.status !== 'playing') throw new Error('La ronda ya terminó');
  if (!Number.isInteger(cell) || cell < 0 || cell >= round.board.size) throw new RangeError('Casilla no válida');
  if (round.revealed.includes(cell)) throw new Error('Casilla ya destapada');
  const revealed = Object.freeze([...round.revealed, cell]);
  if (round.board.isStrike[cell]) {
    return Object.freeze({ ...round, revealed, status: 'busted', multiplier: 0 });
  }
  const picks = round.picks + 1;
  const mult = multiplier(picks, round.m, { factor: round.factor, n: round.board.size });
  const cleared = picks === round.board.size - round.m;
  return Object.freeze({ ...round, revealed, picks, multiplier: mult, status: cleared ? 'cleared' : 'playing' });
}

/** Cobra: necesita al menos una pelota destapada. */
export function cashOut(round) {
  rejectPractice(round);
  if (round.status !== 'playing' && round.status !== 'cleared') throw new Error('No se puede cobrar');
  if (round.picks < 1) throw new Error('Destapa al menos una pelota antes de cobrar');
  return Object.freeze({ ...round, status: 'cashed' });
}
