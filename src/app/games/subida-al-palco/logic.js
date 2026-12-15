// logic.js — Lógica pura de Subida al Palco (sin DOM): registro de la ronda, meta asegurada,
// estrellas por alcance, guardado y recuperación (DG-02) y práctica guiada.
// La ronda se guarda como { semilla, puestos elegidos } y la torre se REGENERA SIEMPRE desde la
// semilla con las reglas de src/rules/. Ningún número se escribe aquí: todo sale de src/rules/.

import { TOWERS_LEVELS, TOWERS_STADIUMS } from '../../../rules/levels.js';
import { entryCost, towersPayout, ECONOMY } from '../../../rules/economy.js';
import { createChildRng } from '../../../rules/rng.js';
import {
  generateTower, startClimb, pickCell, cashOut, floorMultiplier, floorPassProbability, reachProbability,
  TOWER_TIERS, DEFAULT_FACTOR,
} from '../../../rules/towers.js';
import { displayMultiplier } from '../../../rules/mines.js';
import { towersRoundResult, towersStarsReached, hasSecuredTarget } from '../../../rules/towers-result.js';
import {
  TOWERS_PRACTICE, startPracticeClimb, pickPracticeCell, cashOutPractice, practiceResult, practiceDisplayFichas,
} from '../../../rules/towers-practice.js';
import { newSeed, isSeed, COMMIT_RE, safeStorage } from '../shared/utils.js';

export { newSeed, isSeed, safeStorage, DEFAULT_FACTOR, TOWERS_PRACTICE, TOWERS_STADIUMS, ECONOMY, displayMultiplier, hasSecuredTarget };

export const GAME_ID = 'subida-al-palco';
export const RECORD_VERSION = 1;
export const STORAGE_KEYS = Object.freeze({ round: 'parley-sap-ronda-v1', practice: 'parley-sap-practica-v1' });
export const TOWER_LABEL = 'subida-al-palco';
export const PRACTICE_LABEL = 'subida-al-palco:practica';
export const LAST_LEVEL = TOWERS_LEVELS.length;
export const TIER_LABELS = Object.freeze({ facil: 'Fácil', medio: 'Medio', dificil: 'Difícil', experto: 'Experto', maestro: 'Maestro' });

// --- Utilidades de nivel -------------------------------------------------------------------------

export const levelConfig = (level) => TOWERS_LEVELS[level - 1];
export const entryFor = (level) => entryCost(levelConfig(level));
export const tierOf = (level) => TOWER_TIERS[levelConfig(level).tier];
export const stadiumOf = (level) => TOWERS_STADIUMS[levelConfig(level).stadium - 1];
export const practiceEntry = () => entryFor(TOWERS_PRACTICE.referenceLevel);

/** ¿Esta torre trae un tramo distinto al de la anterior (o es la primera)? "¡Nuevo tramo!" (regla 12). */
export function isNewTier(level) {
  if (level <= 1) return true;
  return levelConfig(level).tier !== levelConfig(level - 1).tier;
}

/** Estado de cada torre: 'superado' | 'actual' | 'abierto' | 'cerrado'. Cada torre superada abre la siguiente (D-32). */
export function levelStates(progress) {
  const unlocked = Math.min(LAST_LEVEL, Math.max(1, progress?.level ?? 1));
  return TOWERS_LEVELS.map((cfg) => {
    const stars = progress?.stars?.[cfg.level] ?? 0;
    let state;
    if (stars > 0) state = 'superado';
    else if (cfg.level === unlocked) state = 'actual';
    else if (cfg.level < unlocked) state = 'abierto';
    else state = 'cerrado';
    return { level: cfg.level, stadium: cfg.stadium, tower: cfg.tower, stars, state, playable: cfg.level <= unlocked };
  });
}
export const totalStars = (progress) => Object.values(progress?.stars ?? {}).reduce((a, b) => a + b, 0);

const seedBig = (seed) => BigInt(`0x${seed}`);

/** Torre de una ronda con fichas: sale SOLO de la semilla. */
export function towerFromSeed(seed, cfg) {
  return generateTower(createChildRng(seedBig(seed), TOWER_LABEL), { floors: cfg.floors, width: cfg.width, traps: cfg.traps });
}

// --- Registro de la ronda ---------------------------------------------------------------------------

export function newRoundRecord({ level, seed, commit = null, prevStars = 0, now = Date.now() }) {
  if (!levelConfig(level)) throw new RangeError('Torre no válida');
  if (!isSeed(seed)) throw new TypeError('Semilla no válida');
  return {
    v: RECORD_VERSION, kind: 'normal', level, seed, commit, entry: entryFor(level),
    picks: [], cashed: false, charged: false, prevStars,
    savedStars: 0, starFichas: 0, newStars: 0, xpStars: 0, settled: null, at: now,
  };
}

export function newPracticeRecord({ seed, commit = null, now = Date.now() }) {
  if (!isSeed(seed)) throw new TypeError('Semilla no válida');
  return { v: RECORD_VERSION, kind: 'practice', seed, commit, picks: [], cashed: false, done: false, at: now };
}

/** Reconstruye la subida desde la semilla y los puestos elegidos. Lanza si el registro es incoherente. */
export function replay(record) {
  const big = seedBig(record.seed);
  let climb;
  if (record.kind === 'practice') {
    climb = startPracticeClimb(createChildRng(big, PRACTICE_LABEL));
    for (const c of record.picks) climb = pickPracticeCell(climb, c);
    if (record.cashed) climb = cashOutPractice(climb);
  } else {
    const cfg = levelConfig(record.level);
    climb = startClimb(towerFromSeed(record.seed, cfg));
    for (const c of record.picks) climb = pickCell(climb, c);
    if (record.cashed) climb = cashOut(climb);
  }
  return climb;
}

/** Vista derivada: todo lo que la interfaz necesita. `trapRows` solo trae datos cuando la ronda terminó. */
export function view(record) {
  const climb = replay(record);
  const practice = record.kind === 'practice';
  const cfg = practice ? levelConfig(TOWERS_PRACTICE.referenceLevel) : levelConfig(record.level);
  const over = climb.status !== 'playing';
  const floors = practice ? TOWERS_PRACTICE.floors : cfg.floors;
  const width = practice ? TOWERS_PRACTICE.width : cfg.width;
  const traps = practice ? TOWERS_PRACTICE.traps : cfg.traps;
  const goal = practice ? TOWERS_PRACTICE.goalFloor : cfg.goalFloor;
  const entry = practice ? practiceEntry() : record.entry;
  const floor = climb.floor;
  let trapRows = [];
  if (over) trapRows = practice ? practiceResult(climb).trapCells.map((c) => [c]) : climb.tower.rows.map((r) => [...r.traps]);
  const stars = practice ? 0 : (climb.status === 'fallen' && !hasSecuredTarget(record.level)) ? 0 : towersStarsReached(cfg, floor);
  return {
    kind: record.kind, practice, cfg, climb, floor, status: climb.status, over, floors, width, traps, goal, entry,
    stars, picks: record.picks, trapRows,
    fallen: climb.status === 'fallen',
    goalReached: floor >= goal,
    cashNow: floor > 0 ? (practice ? practiceDisplayFichas(floor) : towersPayout(entry, floor, width, traps)) : 0,
    canCash: !over && floor > 0,
    floorProbability: floorPassProbability(width, traps),
    reachTop: reachProbability(floors - floor, width, traps),
    reachGoal: floor >= goal ? 1 : reachProbability(goal - floor, width, traps),
  };
}

/** Aplica la elección de un puesto. Devuelve { record, events }. No muta nada. */
export function applyPick(record, cell) {
  const before = view(record);
  if (before.over) throw new Error('La ronda ya terminó');
  const next = { ...record, picks: [...record.picks, cell] };
  const after = view(next);
  const usher = after.status === 'fallen';
  return {
    record: next,
    events: {
      free: !usher, usher, floor: after.floor,
      goalJustReached: !before.goalReached && after.goalReached && !usher,
      starJustReached: !usher && after.stars > before.stars && after.stars >= 2 ? after.stars : 0,
      stars: after.stars, top: after.status === 'top', over: after.over,
    },
  };
}

/** Cobra. Necesita al menos un piso. */
export function applyCashout(record) {
  const next = { ...record, cashed: true };
  view(next);
  return next;
}

// --- Liquidación -------------------------------------------------------------------------------------

/** Texto del resultado. Nunca "¡casi!" ni nada que mida lo cerca que estuvo el palco (DG-05). */
export function resultText(outcome, fichas = 0) {
  switch (outcome) {
    case 'ujier': return '¡Epa, el ujier te pidió el boleto! ¿Revancha?';
    case 'ujier-tras-meta': return '¡Ujier! La torre ya es tuya; las fichas de esta ronda, no.';
    case 'cobro-antes': return `Te llevas ${fichas} fichas. Para pasar la torre, llega a la bandera.`;
    case 'cobro-superado': return `Te bajaste a tiempo: ${fichas} Fichas Parley pa'l bolsillo.`;
    case 'palco': return '¡Llegaste al palco, mi hermano! Ahora sí, a ver el juego como VIP.';
    default: throw new RangeError(`Resultado desconocido: ${outcome}`);
  }
}

/** Resultado de una ronda TERMINADA con fichas, con towersRoundResult. */
export function settlement(record) {
  if (record.kind !== 'normal') throw new TypeError('La práctica no se liquida: no paga nada');
  const v = view(record);
  if (!v.over) throw new Error('La ronda no ha terminado');
  const res = towersRoundResult(v.cfg, v.climb, record.entry);
  const usher = v.status === 'fallen';
  let outcome;
  if (usher) outcome = res.passed ? 'ujier-tras-meta' : 'ujier';
  else if (v.status === 'top') outcome = 'palco';
  else outcome = res.passed ? 'cobro-superado' : 'cobro-antes';
  return {
    outcome, usher, cashed: !usher, passed: res.passed, stars: res.stars, payout: res.payout,
    floor: v.floor, entry: record.entry,
    mult: v.floor > 0 ? displayMultiplier(floorMultiplier(v.floor, v.width, v.traps)) : 0,
    xp: ECONOMY.xp.perAttempt + (res.passed ? ECONOMY.xp.perPass : 0),
  };
}

export function practiceSettlement(record) {
  if (record.kind !== 'practice') throw new TypeError('No es una práctica');
  const v = view(record);
  if (!v.over) throw new Error('La práctica no ha terminado');
  return { usher: v.status === 'fallen', ...practiceResult(v.climb) };
}

// --- Tablas para "ℹ Probabilidades" y la barra de estrella ----------------------------------------------

/** Una fila por piso: premio en fichas, multiplicador y probabilidad de llegar (desde el suelo). */
export function probabilityRows(cfg, entry, currentFloor = 0) {
  return Array.from({ length: cfg.floors }, (_, i) => {
    const f = i + 1;
    return {
      f,
      tag: f === cfg.star3Floor ? '3★' : f === cfg.star2Floor ? '2★' : f === cfg.goalFloor ? 'bandera' : f === cfg.floors ? 'palco' : null,
      now: f === currentFloor,
      fichas: towersPayout(entry, f, cfg.width, cfg.traps),
      mult: displayMultiplier(floorMultiplier(f, cfg.width, cfg.traps)),
      reach: reachProbability(f, cfg.width, cfg.traps),
    };
  });
}

/** Siguiente estrella tras la bandera: { star, target } o null. */
export function nextStar(cfg, floor) {
  if (floor < cfg.star2Floor) return { star: 2, target: cfg.star2Floor };
  if (floor < cfg.star3Floor) return { star: 3, target: cfg.star3Floor };
  return null;
}

// --- Guardado (DG-02) ----------------------------------------------------------------------------------

const isInt = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;

export function parseRecord(raw, kind) {
  let r = raw;
  try { if (typeof r === 'string') r = JSON.parse(r); } catch { return null; }
  if (!r || typeof r !== 'object' || r.v !== RECORD_VERSION || r.kind !== kind) return null;
  if (!isSeed(r.seed)) return null;
  if (!Array.isArray(r.picks) || r.picks.length > 12 || !r.picks.every((c) => isInt(c, 0, 3))) return null;
  const commit = typeof r.commit === 'string' && COMMIT_RE.test(r.commit) ? r.commit : null;
  let rec;
  if (kind === 'practice') {
    rec = { v: RECORD_VERSION, kind, seed: r.seed, commit, picks: [...r.picks], cashed: r.cashed === true, done: r.done === true, at: isInt(r.at, 0, 8.64e15) ? r.at : 0 };
  } else {
    if (!isInt(r.level, 1, LAST_LEVEL)) return null;
    const settled = r.settled && typeof r.settled === 'object' ? sanitizeSettled(r.settled) : null;
    rec = {
      v: RECORD_VERSION, kind, level: r.level, seed: r.seed, commit,
      entry: entryFor(r.level), // nunca se confía en la entrada guardada
      picks: [...r.picks], cashed: r.cashed === true, charged: r.charged === true,
      prevStars: isInt(r.prevStars, 0, 3) ? r.prevStars : 0,
      savedStars: isInt(r.savedStars, 0, 3) ? r.savedStars : 0,
      starFichas: isInt(r.starFichas, 0, 1e6) ? r.starFichas : 0,
      newStars: isInt(r.newStars, 0, 3) ? r.newStars : 0,
      xpStars: isInt(r.xpStars, 0, 1e6) ? r.xpStars : 0,
      settled, at: isInt(r.at, 0, 8.64e15) ? r.at : 0,
    };
  }
  try { replay(rec); } catch { return null; }
  return rec;
}

function sanitizeSettled(s) {
  const n = (v, max = 1e9) => (isInt(v, 0, max) ? v : 0);
  return {
    outcome: ['ujier', 'ujier-tras-meta', 'cobro-antes', 'cobro-superado', 'palco'].includes(s.outcome) ? s.outcome : 'ujier',
    passed: s.passed === true, stars: n(s.stars, 3), payout: n(s.payout), paid: n(s.paid), xp: n(s.xp, 1e6),
    xpTotal: n(s.xpTotal, 1e6), balanceBefore: n(s.balanceBefore), balanceAfter: n(s.balanceAfter),
    floors: n(s.floors, 12),
    missions: Array.isArray(s.missions) ? s.missions.filter((x) => typeof x === 'string').slice(0, 5) : [],
  };
}

export function loadRecord(storage, kind) {
  const raw = storage.getItem(kind === 'practice' ? STORAGE_KEYS.practice : STORAGE_KEYS.round);
  return raw ? parseRecord(raw, kind) : null;
}
export function saveRecord(storage, record) {
  storage.setItem(record.kind === 'practice' ? STORAGE_KEYS.practice : STORAGE_KEYS.round, JSON.stringify(record));
}
export function clearRecord(storage, kind) {
  storage.removeItem(kind === 'practice' ? STORAGE_KEYS.practice : STORAGE_KEYS.round);
}
