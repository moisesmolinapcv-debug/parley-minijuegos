// towers.js — Reglas puras de "Subida al Palco" (Towers).
// Torre de F pisos; cada piso tiene W casillas (butacas) y T trampas. Eliges una casilla por
// piso: si es segura subes, si es trampa caes. Puedes cobrar en cualquier piso alcanzado.
// La probabilidad de cada piso es fija: p = (W − T) / W. No depende de nada más.

export const DEFAULT_FACTOR = 0.97;

/** Tramos publicados (tabla 6.2 del plan). Datos: el juego y la simulación leen estos. */
export const TOWER_TIERS = Object.freeze({
  facil: Object.freeze({ id: 'facil', name: 'Fácil', width: 4, traps: 1 }),
  medio: Object.freeze({ id: 'medio', name: 'Medio', width: 3, traps: 1 }),
  dificil: Object.freeze({ id: 'dificil', name: 'Difícil', width: 2, traps: 1 }),
  experto: Object.freeze({ id: 'experto', name: 'Experto', width: 3, traps: 2 }),
  maestro: Object.freeze({ id: 'maestro', name: 'Maestro', width: 4, traps: 3 }),
});

function checkFloor(width, traps) {
  if (!Number.isInteger(width) || width < 2) throw new RangeError('Ancho de piso no válido');
  if (!Number.isInteger(traps) || traps < 1 || traps >= width) throw new RangeError('Trampas fuera de rango');
}

/** Probabilidad de pasar un piso: p = (W − T) / W. */
export function floorPassProbability(width, traps) {
  checkFloor(width, traps);
  return (width - traps) / width;
}

/** Probabilidad de llegar (vivo) al piso f: p^f. Es la probabilidad de superar una meta de f pisos. */
export function reachProbability(f, width, traps) {
  if (!Number.isInteger(f) || f < 0) throw new RangeError('Piso no válido');
  return floorPassProbability(width, traps) ** f;
}

/** Multiplicador al cobrar en el piso f: factor × (1/p)^f. (f = 0 → no se puede cobrar.) */
export function floorMultiplier(f, width, traps, { factor = DEFAULT_FACTOR } = {}) {
  if (!Number.isInteger(f) || f < 0) throw new RangeError('Piso no válido');
  return factor * (width / (width - traps)) ** f;
}

/** Tabla de multiplicadores de una torre de F pisos (índice 0 = piso 1). */
export function multiplierLadder(floors, width, traps, opts = {}) {
  return Array.from({ length: floors }, (_, i) => floorMultiplier(i + 1, width, traps, opts));
}

/**
 * Genera la torre con el RNG con semilla: en cada piso, T trampas en casillas distintas y
 * equiprobables (Fisher-Yates parcial). Los pisos se generan de abajo (1) hacia arriba (F).
 */
export function generateTower(rng, { floors, width, traps }) {
  checkFloor(width, traps);
  if (!Number.isInteger(floors) || floors < 1) throw new RangeError('Número de pisos no válido');
  const rows = [];
  for (let f = 0; f < floors; f++) {
    const trapCells = rng.sampleIndices(width, traps).sort((a, b) => a - b);
    const isTrap = new Uint8Array(width);
    for (const c of trapCells) isTrap[c] = 1;
    rows.push(Object.freeze({ traps: trapCells, isTrap }));
  }
  return Object.freeze({ floors, width, traps, rows: Object.freeze(rows) });
}

// --- Subida (estado inmutable) ---------------------------------------------------------------

/** La práctica (towers-practice.js) tiene su propia API: aquí no se acepta. */
function rejectPractice(climb) {
  if (climb?.kind === 'practice') throw new TypeError('La práctica usa pickPracticeCell / cashOutPractice');
}

export function startClimb(tower, { factor = DEFAULT_FACTOR } = {}) {
  return Object.freeze({ tower, factor, floor: 0, picks: Object.freeze([]), status: 'playing', multiplier: 1 });
}

/** Elige la casilla `cell` del siguiente piso. */
export function pickCell(climb, cell) {
  rejectPractice(climb);
  if (climb.status !== 'playing') throw new Error('La subida ya terminó');
  const { tower } = climb;
  if (!Number.isInteger(cell) || cell < 0 || cell >= tower.width) throw new RangeError('Casilla no válida');
  const row = tower.rows[climb.floor];
  const picks = Object.freeze([...climb.picks, cell]);
  if (row.isTrap[cell]) return Object.freeze({ ...climb, picks, status: 'fallen', multiplier: 0 });
  const floor = climb.floor + 1;
  const mult = floorMultiplier(floor, tower.width, tower.traps, { factor: climb.factor });
  const top = floor === tower.floors;
  return Object.freeze({ ...climb, picks, floor, multiplier: mult, status: top ? 'top' : 'playing' });
}

/** Cobra en el piso actual (hace falta haber subido al menos un piso). */
export function cashOut(climb) {
  rejectPractice(climb);
  if (climb.status !== 'playing' && climb.status !== 'top') throw new Error('No se puede cobrar');
  if (climb.floor < 1) throw new Error('Sube al menos un piso antes de cobrar');
  return Object.freeze({ ...climb, status: 'cashed' });
}
