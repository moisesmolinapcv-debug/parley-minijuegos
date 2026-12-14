// levels.js — Tablas de niveles de los 3 juegos (DATOS publicados). La simulación, los tests y
// el juego leen estas tablas; los números derivados (probabilidad, multiplicadores, estrellas)
// se calculan aquí con las fórmulas públicas para que nunca se desincronicen.
// Fuente de verdad documentada: docs/balance/BALANCE.md.
//
// Ritmo (skill level-design): bloques de 5 niveles con forma de dientes de sierra:
//   posición 1 = respiro tras el jefe (el nivel 1 es de enseñanza), 2–3 = subida,
//   4 = calentamiento (descanso antes del pico), 5 = jefe (pico del bloque).

import { multiplier, survivalProbability, displayMultiplier, maxMultiplier, GRID_SIZE } from './mines.js';
import { TOWER_TIERS, reachProbability, floorMultiplier } from './towers.js';

export const ROLE_LABELS = Object.freeze({
  teach: 'Enseñanza', rest: 'Respiro', build: 'Subida', warmup: 'Calentamiento', boss: 'Jefe',
});

/** Rol de un nivel según su posición en el bloque de 5. */
export function roleOf(level) {
  if (level === 1) return 'teach';
  return ['rest', 'build', 'build', 'warmup', 'boss'][(level - 1) % 5];
}

/**
 * Regla publicada de estrellas (Mines y Towers), sobre el multiplicador al cobrar:
 *   1★ = cobrar con la meta; 2★ = al menos ×1,5 el multiplicador de la meta;
 *   3★ = al menos ×3 el multiplicador de la meta. Cada estrella exige al menos un paso más.
 * `multAt(step)` devuelve el multiplicador del paso (acierto o piso); `maxStep` es el tope.
 */
export function starSteps(goalStep, multAt, maxStep) {
  const base = multAt(goalStep);
  const firstAtLeast = (ratio, from) => {
    for (let s = from; s <= maxStep; s++) if (multAt(s) >= ratio * base - 1e-12) return s;
    return maxStep;
  };
  const star2 = Math.min(maxStep, Math.max(goalStep + 1, firstAtLeast(1.5, goalStep + 1)));
  const star3 = Math.min(maxStep, Math.max(star2 + 1, firstAtLeast(3, star2 + 1)));
  return { star2, star3 };
}

// --- ZONA DE STRIKE (Mines 5×5) ----------------------------------------------------------------

export const MINES_TIERS = Object.freeze([
  Object.freeze({ id: 'novato', name: 'Novato', from: 1, to: 5 }),
  Object.freeze({ id: 'doble-a', name: 'Doble A', from: 6, to: 12 }),
  Object.freeze({ id: 'triple-a', name: 'Triple A', from: 13, to: 20 }),
  Object.freeze({ id: 'grandes-ligas', name: 'Grandes Ligas', from: 21, to: 30 }),
]);

// [nivel, ponches m, meta en pelotas k]. En Novato la meta se muestra en pelotas; desde
// Doble A se muestra como multiplicador objetivo (= M(k, m) truncado a 2 decimales).
const MINES_TABLE = [
  [1, 1, 3], [2, 1, 4], [3, 2, 3], [4, 1, 5], [5, 2, 4],
  [6, 3, 2], [7, 3, 3], [8, 3, 4], [9, 4, 2], [10, 5, 3],
  [11, 5, 2], [12, 4, 3], [13, 7, 2], [14, 6, 2], [15, 6, 3],
  [16, 10, 1], [17, 9, 2], [18, 10, 2], [19, 8, 2], [20, 8, 3],
  [21, 15, 1], [22, 16, 1], [23, 12, 2], [24, 17, 1], [25, 13, 2],
  [26, 11, 2], [27, 18, 1], [28, 19, 1], [29, 17, 1], [30, 20, 1],
];

function tierOf(tiers, level) {
  return tiers.find((t) => level >= t.from && level <= t.to);
}

export const MINES_LEVELS = Object.freeze(MINES_TABLE.map(([level, strikes, goalPicks]) => {
  const tier = tierOf(MINES_TIERS, level);
  const multAt = (k) => multiplier(k, strikes);
  const maxPicks = GRID_SIZE - strikes;
  const { star2, star3 } = starSteps(goalPicks, multAt, maxPicks);
  return Object.freeze({
    game: 'mines',
    level,
    tier: tier.id,
    role: roleOf(level),
    strikes,
    goal: Object.freeze(tier.id === 'novato'
      ? { type: 'picks', picks: goalPicks }
      : { type: 'multiplier', target: displayMultiplier(multAt(goalPicks)) }),
    goalPicks,
    goalMultiplier: displayMultiplier(multAt(goalPicks)),
    star2Picks: star2,
    star2Multiplier: displayMultiplier(multAt(star2)),
    star3Picks: star3,
    star3Multiplier: displayMultiplier(multAt(star3)),
    maxMultiplier: displayMultiplier(maxMultiplier(strikes)),
    passProbability: survivalProbability(goalPicks, strikes),
    star2Probability: survivalProbability(star2, strikes),
    star3Probability: survivalProbability(star3, strikes),
  });
}));

// --- SUBIDA AL PALCO (Towers) -------------------------------------------------------------------

// Estadios ficticios (D-11) y su torre jefe, según el universo aprobado (docs/features/universo/design.md).
export const TOWERS_STADIUMS = Object.freeze([
  Object.freeze({ id: 1, name: 'Estadio La Cotufera', bossTower: 'La Torre de Chispita', floors: 8 }),
  Object.freeze({ id: 2, name: 'Parque El Cocal', bossTower: 'El Mirador de Don Pausa', floors: 8 }),
  Object.freeze({ id: 3, name: 'Estadio Brisas del Llano', bossTower: 'La Percha de Lola', floors: 9 }),
  Object.freeze({ id: 4, name: 'Diamante de la Neblina', bossTower: 'El Refugio de Terco', floors: 9 }),
  Object.freeze({ id: 5, name: 'Gran Estadio Constelación', bossTower: 'El Palco de las Estrellas', floors: 10 }),
]);

// [nivel, tramo, piso meta F]. Torre = 5.ª de cada estadio es la "torre jefe".
const TOWERS_TABLE = [
  [1, 'facil', 1], [2, 'medio', 1], [3, 'facil', 2], [4, 'medio', 1], [5, 'dificil', 1],
  [6, 'facil', 2], [7, 'medio', 2], [8, 'facil', 3], [9, 'dificil', 1], [10, 'experto', 1],
  [11, 'medio', 2], [12, 'facil', 3], [13, 'facil', 4], [14, 'experto', 1], [15, 'medio', 3],
  [16, 'facil', 4], [17, 'medio', 3], [18, 'dificil', 2], [19, 'experto', 1], [20, 'facil', 5],
  [21, 'facil', 4], [22, 'maestro', 1], [23, 'facil', 5], [24, 'experto', 1], [25, 'medio', 4],
];

export const TOWERS_LEVELS = Object.freeze(TOWERS_TABLE.map(([level, tierId, goalFloor]) => {
  const tier = TOWER_TIERS[tierId];
  const stadium = TOWERS_STADIUMS[Math.floor((level - 1) / 5)];
  const multAt = (f) => floorMultiplier(f, tier.width, tier.traps);
  const { star2, star3 } = starSteps(goalFloor, multAt, stadium.floors);
  return Object.freeze({
    game: 'towers',
    level,
    stadium: stadium.id,
    stadiumName: stadium.name,
    tower: ((level - 1) % 5) + 1,
    isBossTower: level % 5 === 0,
    bossTowerName: level % 5 === 0 ? stadium.bossTower : null,
    role: roleOf(level),
    tier: tier.id,
    width: tier.width,
    traps: tier.traps,
    floors: stadium.floors,
    goalFloor,
    goalMultiplier: displayMultiplier(multAt(goalFloor)),
    star2Floor: star2,
    star2Multiplier: displayMultiplier(multAt(star2)),
    star3Floor: star3,
    star3Multiplier: displayMultiplier(multAt(star3)),
    topMultiplier: displayMultiplier(multAt(stadium.floors)),
    floorProbability: (tier.width - tier.traps) / tier.width,
    passProbability: reachProbability(goalFloor, tier.width, tier.traps),
    star2Probability: reachProbability(star2, tier.width, tier.traps),
    star3Probability: reachProbability(star3, tier.width, tier.traps),
  });
}));

// --- DERBY DE JONRONES (habilidad) --------------------------------------------------------------

export const DERBY_TIERS = Object.freeze([
  Object.freeze({ id: 'novato', name: 'Novato', from: 1, to: 5 }),
  Object.freeze({ id: 'doble-a', name: 'Doble A', from: 6, to: 12 }),
  Object.freeze({ id: 'triple-a', name: 'Triple A', from: 13, to: 20 }),
  Object.freeze({ id: 'grandes-ligas', name: 'Grandes Ligas', from: 21, to: 30 }),
]);

const R = { recta: 100 };
// D-15: rondas de 5 outs. Columnas:
// [nivel, ventana perfecta (ms, total), mph mín, mph máx, pesos de lanzamientos,
//  meta 1★ (jonrones N), 2★, 3★, valor del jonrón (fracción de la entrada que paga cada jonrón)]
// - La ventana nunca se agranda de un nivel al siguiente (dificultad visible).
// - 2★ = N + ⌈N/2⌉. 3★ = el mayor entre 2N y 2★+1, ajustado para que la ronda del jugador
//   promedio dure ≈ 25–40 s (al llegar a 3★ la ronda termina: "¡Barrida!").
// - Valor del jonrón: el que hace que el jugador PROMEDIO recupere ≈ 97 % de la entrada sumando
//   los jonrones (con tope de 1,5 × la entrada por ronda y pago truncado a fichas enteras) y las
//   fichas de los sobres. Es un número FIJO y publicado, igual para todos los jugadores.
const HRV = [
  0.175, 0.13, 0.125, 0.15, 0.122, 0.163, 0.138, 0.143, 0.157, 0.154, 0.147, 0.16, 0.187, 0.192, 0.21,
  0.209, 0.22, 0.248, 0.224, 0.263, 0.324, 0.335, 0.355, 0.374, 0.424, 0.435, 0.485, 0.515, 0.495, 0.56,
];
// Umbral del sobre (puntaje en pies): base = 400 ft × jonrones de 2★, ajustado en pasos de 50 ft
// (junto con el valor del jonrón) para que el retorno del jugador promedio sea ≈ 0,97.
const ENVELOPE_SCORE = [
  2300, 1900, 1400, 2050, 2450, 1250, 2450, 2300, 1500, 3200, 2250, 2600, 2700, 1800, 3300,
  2500, 2400, 3250, 2100, 3100, 2450, 2250, 2200, 1950, 2450, 1950, 2500, 2450, 1950, 2350,
];
const DERBY_TABLE = [
  [1, 120, 70, 73, R, 2, 3, 5, HRV[0]],
  [2, 120, 71, 74, R, 3, 5, 6, HRV[1]],
  [3, 118, 72, 75, R, 3, 5, 6, HRV[2]],
  [4, 118, 72, 76, R, 2, 3, 5, HRV[3]],
  [5, 116, 75, 80, R, 4, 6, 7, HRV[4]],
  [6, 104, 80, 83, { recta: 90, cambio: 10 }, 2, 3, 5, HRV[5]],
  [7, 102, 81, 84, { recta: 85, cambio: 15 }, 4, 6, 8, HRV[6]],
  [8, 100, 82, 85, { recta: 80, cambio: 20 }, 4, 6, 8, HRV[7]],
  [9, 100, 82, 86, { recta: 80, cambio: 20 }, 3, 5, 6, HRV[8]],
  [10, 98, 84, 88, { recta: 70, cambio: 30 }, 5, 8, 9, HRV[9]],
  [11, 98, 83, 86, { recta: 75, cambio: 25 }, 4, 6, 8, HRV[10]],
  [12, 96, 85, 88, { recta: 70, cambio: 30 }, 4, 6, 8, HRV[11]],
  [13, 88, 88, 90, { recta: 80, cambio: 10, curva: 10 }, 4, 6, 8, HRV[12]],
  [14, 88, 88, 91, { recta: 75, cambio: 15, curva: 10 }, 3, 5, 6, HRV[13]],
  [15, 86, 89, 92, { recta: 60, cambio: 20, curva: 20 }, 5, 8, 10, HRV[14]],
  [16, 84, 89, 92, { recta: 65, cambio: 20, curva: 15 }, 4, 6, 8, HRV[15]],
  [17, 82, 90, 93, { recta: 60, cambio: 20, curva: 20 }, 4, 6, 8, HRV[16]],
  [18, 80, 90, 93, { recta: 55, cambio: 20, curva: 25 }, 5, 8, 10, HRV[17]],
  [19, 80, 90, 94, { recta: 60, cambio: 20, curva: 20 }, 4, 6, 8, HRV[18]],
  [20, 78, 91, 94, { recta: 50, cambio: 25, curva: 25 }, 5, 8, 10, HRV[19]],
  [21, 70, 94, 96, { recta: 70, cambio: 10, curva: 10, slider: 10 }, 4, 6, 8, HRV[20]],
  [22, 68, 94, 97, { recta: 60, cambio: 15, curva: 10, slider: 15 }, 4, 6, 8, HRV[21]],
  [23, 66, 95, 98, { recta: 50, cambio: 15, curva: 15, slider: 10, splitter: 10 }, 4, 6, 8, HRV[22]],
  [24, 64, 95, 98, { recta: 55, cambio: 15, curva: 10, slider: 10, splitter: 10 }, 3, 5, 6, HRV[23]],
  [25, 62, 96, 99, { recta: 45, cambio: 15, curva: 15, slider: 10, splitter: 15 }, 4, 6, 8, HRV[24]],
  [26, 60, 96, 99, { recta: 50, cambio: 15, curva: 15, slider: 10, splitter: 10 }, 3, 5, 6, HRV[25]],
  [27, 58, 97, 100, { recta: 45, cambio: 15, curva: 15, slider: 15, splitter: 10 }, 4, 6, 8, HRV[26]],
  [28, 56, 97, 100, { recta: 40, cambio: 15, curva: 15, slider: 15, splitter: 15 }, 4, 6, 8, HRV[27]],
  [29, 56, 97, 100, { recta: 45, cambio: 15, curva: 15, slider: 10, splitter: 15 }, 3, 5, 7, HRV[28]],
  [30, 54, 98, 101, { recta: 40, cambio: 15, curva: 15, slider: 15, splitter: 15 }, 4, 6, 8, HRV[29]],
];

/** Base del umbral del sobre: 400 ft por cada jonrón de 2★ (el umbral publicado de cada nivel está en ENVELOPE_SCORE). */
export const ENVELOPE_FT_PER_STAR2_HR = 400;

export const DERBY_LEVELS = Object.freeze(DERBY_TABLE.map(([level, perfectWindowMs, mphMin, mphMax, mix, goalHomeRuns, star2HomeRuns, star3HomeRuns, homeRunValue]) => {
  const tier = tierOf(DERBY_TIERS, level);
  return Object.freeze({
    game: 'derby',
    level,
    tier: tier.id,
    role: roleOf(level),
    perfectWindowMs,
    mphRange: Object.freeze([mphMin, mphMax]),
    pitchMix: Object.freeze({ recta: 0, cambio: 0, curva: 0, slider: 0, splitter: 0, ...mix }),
    outs: 5,
    goalHomeRuns,
    star2HomeRuns,
    star3HomeRuns,
    homeRunValue,
    envelopeScore: ENVELOPE_SCORE[level - 1],
  });
}));

export const LEVELS = Object.freeze({ mines: MINES_LEVELS, towers: TOWERS_LEVELS, derby: DERBY_LEVELS });

// --- Verificador del ritmo (dientes de sierra) ---------------------------------------------------

export const PACING_DEFAULTS = Object.freeze({
  teachMin: 0.85, // el nivel 1 se gana casi siempre
  veryHardMax: 0.30, // "muy difícil" = superación ≤ 30 % (intensidad ≥ 0,7, umbral de la skill)
  maxVeryHardRun: 2, // nunca más de 2 muy difíciles seguidos
  finalMin: 0.15,
  finalMax: 0.25,
});

/**
 * Devuelve la lista de problemas de ritmo de una curva (rates[i] = % de superación del nivel i+1,
 * en tanto por uno). Vacía = cumple. Reglas: nivel 1 fácil; cada jefe es el más difícil de su
 * bloque y más difícil que el siguiente (respiro); el calentamiento no es más difícil que el
 * nivel previo; los jefes se endurecen; ≤ 2 muy difíciles seguidos; el último nivel en rango;
 * y la media de cada bloque baja.
 */
export function pacingProblems(rates, options = {}) {
  const o = { ...PACING_DEFAULTS, ...options };
  const problems = [];
  const n = rates.length;
  if (rates[0] < o.teachMin) problems.push(`N1: enseñanza con ${(rates[0] * 100).toFixed(1)} % (< ${o.teachMin * 100} %)`);
  let run = 0;
  let prevBoss = Infinity;
  for (let i = 0; i < n; i++) {
    const L = i + 1;
    run = rates[i] <= o.veryHardMax ? run + 1 : 0;
    if (run > o.maxVeryHardRun) problems.push(`N${L}: ${run} niveles muy difíciles seguidos`);
    if (L % 5 === 0) {
      const block = rates.slice(i - 4, i + 1);
      if (Math.min(...block.slice(0, 4)) <= rates[i]) problems.push(`N${L}: el jefe no es el más difícil de su bloque`);
      if (i + 1 < n && rates[i + 1] <= rates[i]) problems.push(`N${L + 1}: el respiro no es más fácil que el jefe`);
      if (rates[i] >= prevBoss) problems.push(`N${L}: el jefe no es más difícil que el jefe anterior`);
      prevBoss = rates[i];
    }
    if (L % 5 === 4 && rates[i] < rates[i - 1]) problems.push(`N${L}: el calentamiento es más difícil que el nivel anterior`);
  }
  const last = rates[n - 1];
  if (last < o.finalMin || last > o.finalMax) problems.push(`N${n}: último nivel con ${(last * 100).toFixed(1)} % (fuera de ${o.finalMin * 100}–${o.finalMax * 100} %)`);
  for (let b = 5; b + 5 <= n; b += 5) {
    const avg = (s) => rates.slice(s, s + 5).reduce((a, x) => a + x, 0) / 5;
    if (avg(b) >= avg(b - 5)) problems.push(`Bloque N${b + 1}–N${b + 5}: la media no baja respecto al bloque anterior`);
  }
  return problems;
}
