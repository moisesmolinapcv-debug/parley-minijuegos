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
import { OUTS_PER_ROUND, showSweetSpotFlash } from './derby.js';

export { showSweetSpotFlash };

/**
 * D-36: "Meta asegurada" aplica ÚNICAMENTE en el Nivel 1 / Torre 1 (`levelIndex === 1`).
 * Desde el Nivel 2 en adelante, el jugador debe cobrar en o por encima de la meta para superar el nivel.
 */
export function hasSecuredTarget(levelIndex) {
  return levelIndex === 1;
}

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

// [nivel, ponches m, meta en pelotas k]. D-36: cero metas de 1 toque (k >= 2 en todos los
// niveles) y N1 en 55–65 % (63,33 %). En Novato se muestra en pelotas; desde Doble A como
// multiplicador objetivo (= M(k, m) truncado a 2 decimales).
const MINES_TABLE = [
  [1, 2, 5], [2, 2, 6], [3, 2, 7], [4, 2, 5], [5, 2, 8],
  [6, 3, 4], [7, 4, 4], [8, 4, 5], [9, 5, 3], [10, 3, 7],
  [11, 5, 3], [12, 4, 5], [13, 7, 3], [14, 6, 3], [15, 6, 4],
  [16, 6, 3], [17, 6, 4], [18, 8, 3], [19, 7, 3], [20, 7, 4],
  [21, 11, 2], [22, 12, 2], [23, 13, 2], [24, 11, 2], [25, 14, 2],
  [26, 11, 2], [27, 13, 2], [28, 14, 2], [29, 11, 2], [30, 11, 3],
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
// D-36: cero torres con Meta = Piso 1 (F >= 2 en todo el mapa; 3–6 en torres medias/jefe/altas)
// y N1 en 55–65 % (56,25 %).
const TOWERS_TABLE = [
  [1, 'facil', 2], [2, 'medio', 2], [3, 'facil', 3], [4, 'medio', 2], [5, 'facil', 4],
  [6, 'medio', 2], [7, 'facil', 3], [8, 'facil', 4], [9, 'facil', 3], [10, 'medio', 3],
  [11, 'facil', 3], [12, 'facil', 4], [13, 'medio', 3], [14, 'facil', 4], [15, 'facil', 5],
  [16, 'facil', 4], [17, 'medio', 3], [18, 'facil', 5], [19, 'facil', 4], [20, 'medio', 4],
  [21, 'facil', 4], [22, 'facil', 5], [23, 'medio', 4], [24, 'facil', 4], [25, 'facil', 6],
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
// D-37: rondas de 4 outs, ventanas de punto dulce más exigentes (76→44 ms), variedad de
// lanzamientos más temprana (cambio desde N3, curva desde N8, slider desde N15, splitter desde N18)
// y N1 promedio ≈ 62,5 % sin que el experto domine al 100 % en N1–N6.
const HRV = [
  0.234, 0.254, 0.25, 0.267, 0.281, 0.3, 0.316, 0.314, 0.308, 0.336,
  0.334, 0.36, 0.369, 0.348, 0.392, 0.425, 0.455, 0.48, 0.441, 0.638,
  0.597, 0.655, 0.657, 0.607, 0.725, 0.654, 0.735, 0.72, 0.715, 0.79,
];
const ENVELOPE_SCORE = [
  1000, 1250, 1000, 1150, 1400, 1250, 1000, 1000, 800, 1400,
  1000, 1000, 1000, 800, 1400, 1000, 1000, 1000, 800, 1050,
  800, 1000, 1000, 800, 1000, 800, 1000, 1000, 800, 1000,
];
const DERBY_TABLE = [
  [1, 76, 70, 73, R, 3, 5, 6, HRV[0]],
  [2, 74, 71, 74, R, 3, 5, 6, HRV[1]],
  [3, 74, 72, 75, { recta: 90, cambio: 10 }, 3, 5, 6, HRV[2]],
  [4, 74, 72, 76, { recta: 95, cambio: 5 }, 2, 3, 5, HRV[3]],
  [5, 72, 75, 80, { recta: 85, cambio: 15 }, 4, 6, 8, HRV[4]],
  [6, 70, 80, 83, { recta: 85, cambio: 15 }, 3, 5, 6, HRV[5]],
  [7, 68, 81, 84, { recta: 80, cambio: 20 }, 3, 5, 6, HRV[6]],
  [8, 68, 82, 85, { recta: 75, cambio: 15, curva: 10 }, 3, 5, 6, HRV[7]],
  [9, 68, 82, 86, { recta: 80, cambio: 10, curva: 10 }, 2, 3, 5, HRV[8]],
  [10, 68, 84, 88, { recta: 65, cambio: 20, curva: 15 }, 4, 6, 8, HRV[9]],
  [11, 66, 83, 86, { recta: 75, cambio: 15, curva: 10 }, 3, 5, 6, HRV[10]],
  [12, 64, 85, 88, { recta: 70, cambio: 15, curva: 15 }, 3, 5, 6, HRV[11]],
  [13, 64, 88, 90, { recta: 65, cambio: 20, curva: 15 }, 3, 5, 6, HRV[12]],
  [14, 64, 88, 91, { recta: 75, cambio: 15, curva: 10 }, 2, 3, 5, HRV[13]],
  [15, 64, 89, 92, { recta: 60, cambio: 15, curva: 15, slider: 10 }, 4, 6, 8, HRV[14]],
  [16, 60, 89, 92, { recta: 65, cambio: 15, curva: 10, slider: 10 }, 3, 5, 6, HRV[15]],
  [17, 58, 90, 93, { recta: 60, cambio: 15, curva: 15, slider: 10 }, 3, 5, 6, HRV[16]],
  [18, 56, 90, 93, { recta: 55, cambio: 15, curva: 15, slider: 10, splitter: 5 }, 3, 5, 6, HRV[17]],
  [19, 56, 90, 94, { recta: 65, cambio: 15, curva: 10, slider: 10 }, 2, 3, 5, HRV[18]],
  [20, 48, 91, 94, { recta: 50, cambio: 15, curva: 15, slider: 10, splitter: 10 }, 3, 5, 6, HRV[19]],
  [21, 48, 94, 96, { recta: 70, cambio: 10, curva: 10, slider: 10 }, 2, 3, 5, HRV[20]],
  [22, 48, 94, 97, { recta: 60, cambio: 15, curva: 10, slider: 15 }, 3, 5, 6, HRV[21]],
  [23, 48, 95, 98, { recta: 50, cambio: 15, curva: 15, slider: 10, splitter: 10 }, 3, 5, 6, HRV[22]],
  [24, 48, 95, 98, { recta: 60, cambio: 15, curva: 10, slider: 10, splitter: 5 }, 2, 3, 5, HRV[23]],
  [25, 46, 96, 99, { recta: 45, cambio: 15, curva: 15, slider: 10, splitter: 15 }, 3, 5, 6, HRV[24]],
  [26, 46, 96, 99, { recta: 60, cambio: 15, curva: 10, slider: 10, splitter: 5 }, 2, 3, 5, HRV[25]],
  [27, 46, 97, 100, { recta: 50, cambio: 15, curva: 15, slider: 10, splitter: 10 }, 3, 5, 6, HRV[26]],
  [28, 46, 97, 100, { recta: 40, cambio: 15, curva: 15, slider: 15, splitter: 15 }, 3, 5, 6, HRV[27]],
  [29, 44, 97, 100, { recta: 55, cambio: 15, curva: 10, slider: 10, splitter: 10 }, 2, 3, 5, HRV[28]],
  [30, 44, 98, 101, { recta: 40, cambio: 15, curva: 15, slider: 15, splitter: 15 }, 3, 5, 6, HRV[29]],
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
    outs: OUTS_PER_ROUND,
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
  teachMin: 0.55, // D-36/D-37: el nivel 1 apunta a ~55–65 % de superación
  teachMax: 0.65,
  veryHardMax: 0.30, // "muy difícil" = superación ≤ 30 % (intensidad ≥ 0,7, umbral de la skill)
  maxVeryHardRun: 2, // nunca más de 2 muy difíciles seguidos
  finalMin: 0.15,
  finalMax: 0.25,
});

/**
 * Devuelve la lista de problemas de ritmo de una curva (rates[i] = % de superación del nivel i+1,
 * en tanto por uno). Vacía = cumple. Reglas: nivel 1 en rango [teachMin, teachMax]; cada jefe es
 * el más difícil de su bloque y más difícil que el siguiente (respiro); el calentamiento no es más
 * difícil que el nivel previo; los jefes se endurecen; ≤ 2 muy difíciles seguidos; el último nivel
 * en rango; y la media de cada bloque baja.
 */
export function pacingProblems(rates, options = {}) {
  const o = { ...PACING_DEFAULTS, ...options };
  const problems = [];
  const n = rates.length;
  if (rates[0] < o.teachMin || rates[0] > o.teachMax) {
    problems.push(`N1: enseñanza con ${(rates[0] * 100).toFixed(1)} % (fuera de ${o.teachMin * 100}–${o.teachMax * 100} %)`);
  }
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
