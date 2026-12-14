// towers-practice.js — Práctica guiada de "Subida al Palco" (D-32, como D-22). API pura y SEPARADA de
// la subida con fichas (towers.js): no recibe entrada ni nivel, no paga fichas, no da puntos de
// ranking, XP ni estrellas, y sus subidas no se pueden pasar a pickCell / cashOut / towersRoundResult.
//
// Regla ANUNCIADA al jugador antes de empezar: "En la práctica, tus 2 primeros pisos siempre están
// libres." Misma torre que el N1 (tramo Fácil: 4 puestos, 1 ujier, 8 pisos), con bandera en el piso 2.
//
// Cómo se cumple la regla sin trampa oculta (reproducible con la semilla y los toques):
//  - Al empezar se consumen del RNG con semilla, en este orden: para los pisos 1 y 2, dos sorteos
//    below(3) (ujier entre los 3 puestos NO elegidos) y dos sorteos below(4) (ujier entre los 4, solo
//    si el jugador cobra sin haber jugado ese piso); y luego, para los pisos 3 a 8, un ujier por piso
//    con generateTower (rng.sampleIndices(4, 1) por piso).
//  - El ujier de los pisos 1 y 2 no existe hasta que se elige el puesto: entonces se coloca de forma
//    perezosa en el below(3)-ésimo de los puestos no elegidos (ordenados), uniforme entre los otros 3.
//    Si se cobra antes de jugar ese piso, se coloca con el below(4) (uniforme entre los 4) para poder
//    mostrar al final dónde estaba.
//  - Desde el piso 3, el azar es real: P(libre) = 3/4 exacta, como en el N1.

import { generateTower, TOWER_TIERS } from './towers.js';
import { towersPayout, entryCost } from './economy.js';
import { TOWERS_LEVELS } from './levels.js';

const TIER = TOWER_TIERS.facil;
const FLOORS = 8; // mismos pisos que el N1

export const TOWERS_PRACTICE = Object.freeze({
  tier: TIER.id,
  width: TIER.width,
  traps: TIER.traps,
  floors: FLOORS,
  goalFloor: 2, // bandera en el piso 2
  guaranteedFloors: 2, // los N primeros pisos siempre están libres (regla anunciada)
  entry: 0, // gratis
  payout: 0, // no paga fichas
  rankingPoints: 0,
  xp: 0,
  stars: 0,
  referenceLevel: 1, // misma torre que el N1 (Fácil, 8 pisos)
  rule: 'En la práctica, tus 2 primeros pisos siempre están libres.',
});

function assertPractice(climb) {
  if (climb?.kind !== 'practice') throw new TypeError('Esta función solo acepta subidas de práctica (startPracticeClimb)');
}

/** Ujieres de todos los pisos; los de pisos con regla aún sin jugar quedan uniformes entre los 4. */
function finalTraps(climb) {
  return climb.trapCells.map((t, i) => (t !== null ? t : climb.draws4[i]));
}

/** Empieza una práctica. Solo recibe el RNG con semilla: no admite entrada, nivel ni opciones. */
export function startPracticeClimb(rng, ...extra) {
  if (extra.length > 0) throw new TypeError('La práctica no admite entrada, nivel ni opciones');
  if (typeof rng?.below !== 'function' || typeof rng?.sampleIndices !== 'function') throw new TypeError('Se necesita un RNG con semilla (createRng)');
  const g = TOWERS_PRACTICE.guaranteedFloors;
  const draws3 = Array.from({ length: g }, () => rng.below(TIER.width - 1));
  const draws4 = Array.from({ length: g }, () => rng.below(TIER.width));
  const upper = generateTower(rng, { floors: FLOORS - g, width: TIER.width, traps: TIER.traps });
  const trapCells = [...Array.from({ length: g }, () => null), ...upper.rows.map((r) => r.traps[0])];
  return Object.freeze({
    kind: 'practice',
    width: TIER.width,
    traps: TIER.traps,
    floors: FLOORS,
    draws3: Object.freeze(draws3),
    draws4: Object.freeze(draws4),
    trapCells: Object.freeze(trapCells), // null = piso con regla aún sin colocar
    floor: 0,
    picks: Object.freeze([]),
    status: 'playing', // 'playing' | 'fallen' | 'cashed' | 'top'
  });
}

/** Elige el puesto `cell` del siguiente piso. Devuelve el nuevo estado (no muta el anterior). */
export function pickPracticeCell(climb, cell) {
  assertPractice(climb);
  if (climb.status !== 'playing') throw new Error('La práctica ya terminó');
  if (!Number.isInteger(cell) || cell < 0 || cell >= climb.width) throw new RangeError('Puesto no válido');
  const f = climb.floor;
  const picks = Object.freeze([...climb.picks, cell]);
  let trapCells = climb.trapCells;
  if (trapCells[f] === null) { // pisos con regla: el ujier va a uno de los OTROS puestos
    const others = Array.from({ length: climb.width }, (_, i) => i).filter((i) => i !== cell);
    const next = [...trapCells];
    next[f] = others[climb.draws3[f]];
    trapCells = Object.freeze(next);
  }
  if (trapCells[f] === cell) return Object.freeze({ ...climb, picks, trapCells, status: 'fallen' });
  const floor = f + 1;
  return Object.freeze({ ...climb, picks, trapCells, floor, status: floor === climb.floors ? 'top' : 'playing' });
}

/** Cobra la práctica (al menos un piso). No paga nada; fija los ujieres que faltaban. */
export function cashOutPractice(climb) {
  assertPractice(climb);
  if (climb.status !== 'playing' && climb.status !== 'top') throw new Error('No se puede cobrar');
  if (climb.floor < 1) throw new Error('Sube al menos un piso antes de cobrar');
  return Object.freeze({ ...climb, trapCells: Object.freeze(finalTraps(climb)), status: 'cashed' });
}

/**
 * Resultado de una práctica TERMINADA: si llegó a la bandera, el piso alcanzado y dónde estaba el
 * ujier en TODOS los pisos (índice 0 = piso 1). Nunca hay premio: 0 fichas, 0 ranking, 0 XP, 0 estrellas.
 */
export function practiceResult(climb) {
  assertPractice(climb);
  if (climb.status === 'playing') throw new Error('La práctica no ha terminado');
  return Object.freeze({
    goalReached: climb.floor >= TOWERS_PRACTICE.goalFloor,
    floor: climb.floor,
    trapCells: Object.freeze(finalTraps(climb)),
    payout: TOWERS_PRACTICE.payout,
    rankingPoints: TOWERS_PRACTICE.rankingPoints,
    xp: TOWERS_PRACTICE.xp,
    stars: TOWERS_PRACTICE.stars,
  });
}

/**
 * "Fichas de práctica" que se muestran al subir (y NO se pagan, D-29): la cifra del N1 con la
 * entrada nominal del N1. Piso 0 → 0.
 */
export function practiceDisplayFichas(floor) {
  if (!Number.isInteger(floor) || floor < 0 || floor > FLOORS) throw new RangeError('Piso no válido');
  if (floor === 0) return 0;
  return towersPayout(entryCost(TOWERS_LEVELS[0]), floor, TIER.width, TIER.traps);
}
