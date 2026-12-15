// logic.js — Lógica pura de Zona de Strike (sin DOM): registro de la ronda, meta asegurada,
// estrellas por alcance, guardado y recuperación (DG-02) y práctica guiada.
//
// Idea central: la ronda se guarda como { semilla, toques } y el tablero se REGENERA SIEMPRE desde
// la semilla con las reglas de src/rules/ (createChildRng + generateBoard). Nunca se guardan ni se
// recalculan posiciones "a mano": recargar la página da exactamente el mismo tablero.
// Ningún número se escribe aquí: todo sale de src/rules/.

import { MINES_LEVELS, MINES_TIERS } from '../../../rules/levels.js';
import { entryCost, minesPayout, ECONOMY } from '../../../rules/economy.js';
import { createChildRng } from '../../../rules/rng.js';
import {
  GRID_SIZE, DEFAULT_FACTOR, generateBoard, startRound, revealCell, cashOut,
  multiplier, displayMultiplier, survivalProbability,
} from '../../../rules/mines.js';
import { minesRoundResult, minesStarsReached, hasSecuredTarget } from '../../../rules/mines-result.js';
import {
  MINES_PRACTICE, startPracticeRound, revealPracticeCell, cashOutPractice, practiceResult,
} from '../../../rules/mines-practice.js';
import { newSeed, isSeed, COMMIT_RE, safeStorage } from '../shared/utils.js';

export { newSeed, isSeed, safeStorage, hasSecuredTarget };

export const GAME_ID = 'zona-de-strike';
export const RECORD_VERSION = 1;
export const STORAGE_KEYS = Object.freeze({ round: 'parley-zds-ronda-v1', practice: 'parley-zds-practica-v1' });
export const BOARD_LABEL = 'zona-de-strike';
export const PRACTICE_LABEL = 'zona-de-strike:practica';
export const LAST_LEVEL = MINES_LEVELS.length;

// --- Utilidades de nivel -------------------------------------------------------------------------

export const levelConfig = (level) => MINES_LEVELS[level - 1];
export const entryFor = (level) => entryCost(levelConfig(level));
export const tierOfLevel = (level) => MINES_TIERS.find((t) => levelConfig(level).tier === t.id);
/** Entrada nominal con la que la práctica calcula sus "fichas de práctica" (la del N1; no se paga). */
export const practiceEntry = () => entryFor(MINES_PRACTICE.referenceLevel);

/** Estado de cada nivel del mapa según el progreso de la plataforma ({ level, stars }). */
export function levelStates(progress) {
  const unlocked = Math.min(LAST_LEVEL, Math.max(1, progress?.level ?? 1));
  return MINES_LEVELS.map((cfg) => {
    const stars = progress?.stars?.[cfg.level] ?? 0;
    let state;
    if (stars > 0) state = 'superado';
    else if (cfg.level === unlocked) state = 'actual';
    else if (cfg.level < unlocked) state = 'abierto';
    else state = 'cerrado';
    return { level: cfg.level, tier: cfg.tier, stars, state, playable: cfg.level <= unlocked };
  });
}

export const totalStars = (progress) => Object.values(progress?.stars ?? {}).reduce((a, b) => a + b, 0);

// --- Semilla y huella ("Ronda verificable") -------------------------------------------------------

const seedBig = (seed) => BigInt(`0x${seed}`);

/** Tablero de una ronda con fichas: sale SOLO de la semilla (misma semilla = mismo tablero). */
export function boardFromSeed(seed, strikes) {
  return generateBoard(createChildRng(seedBig(seed), BOARD_LABEL), strikes);
}

// --- Registro de la ronda ---------------------------------------------------------------------------

/** Registro nuevo de una ronda con fichas. `commit` es la huella SHA-256 de la semilla. */
export function newRoundRecord({ level, seed, commit = null, prevStars = 0, now = Date.now() }) {
  if (!levelConfig(level)) throw new RangeError('Nivel no válido');
  if (!isSeed(seed)) throw new TypeError('Semilla no válida');
  return {
    v: RECORD_VERSION, kind: 'normal', level, seed, commit, entry: entryFor(level),
    taps: [], cashed: false, charged: false, prevStars,
    savedStars: 0, starFichas: 0, newStars: 0, xpStars: 0, settled: null, at: now,
  };
}

/** Registro nuevo de una práctica: gratis, sin entrada, sin nivel y sin nada que pagar. */
export function newPracticeRecord({ seed, commit = null, now = Date.now() }) {
  if (!isSeed(seed)) throw new TypeError('Semilla no válida');
  return { v: RECORD_VERSION, kind: 'practice', seed, commit, taps: [], cashed: false, done: false, at: now };
}

/** Reconstruye el estado de las reglas desde la semilla y los toques. Lanza si el registro es incoherente. */
export function replay(record) {
  const big = seedBig(record.seed);
  let round;
  if (record.kind === 'practice') {
    round = startPracticeRound(createChildRng(big, PRACTICE_LABEL));
    for (const cell of record.taps) round = revealPracticeCell(round, cell);
    if (record.cashed) round = cashOutPractice(round);
  } else {
    const cfg = levelConfig(record.level);
    round = startRound(boardFromSeed(record.seed, cfg.strikes));
    for (const cell of record.taps) round = revealCell(round, cell);
    if (record.cashed) round = cashOut(round);
  }
  return round;
}

/**
 * Vista derivada de un registro: todo lo que la interfaz necesita saber, calculado con las reglas.
 * `strikeCells` solo trae datos cuando la ronda ya terminó (antes, la interfaz no sabe dónde están).
 */
export function view(record) {
  const round = replay(record);
  const practice = record.kind === 'practice';
  const cfg = practice ? levelConfig(MINES_PRACTICE.referenceLevel) : levelConfig(record.level);
  const picks = round.picks;
  const over = round.status !== 'playing';
  const strikes = practice ? MINES_PRACTICE.strikes : cfg.strikes;
  const goal = practice ? MINES_PRACTICE.goalPicks : cfg.goalPicks;
  const entry = practice ? practiceEntry() : record.entry;
  const stars = practice ? 0 : (round.status === 'busted' && !hasSecuredTarget(record.level)) ? 0 : minesStarsReached(cfg, picks);
  const covered = GRID_SIZE - round.revealed.length;
  let strikeCells = [];
  if (over) strikeCells = practice ? (round.strikeCell === null ? [] : [round.strikeCell]) : [...round.board.strikes];
  return {
    kind: record.kind, practice, cfg, round, picks, status: round.status, over, strikes, goal, entry,
    stars, covered, revealed: round.revealed, strikeCells,
    goalReached: picks >= goal,
    cashNow: picks > 0 ? minesPayout(entry, picks, strikes) : 0,
    mult: picks > 0 ? displayMultiplier(multiplier(picks, strikes)) : 0,
    canCash: !over && picks > 0,
    nextProbability: nextTouchProbability({ practice, picks, covered, strikes }),
  };
}

/** Probabilidad de que el siguiente toque sea pelota (para "ℹ Probabilidades"). */
export function nextTouchProbability({ practice, picks, covered, strikes }) {
  if (practice && picks < MINES_PRACTICE.guaranteedPicks) return 1;
  return (covered - strikes) / covered;
}

/**
 * Aplica un toque. Devuelve { record, events }. No muta nada.
 * events: { ball, strike, picks, goalJustReached, starJustReached (2 o 3), stars, cleared, over }.
 * META ASEGURADA (D-24): `goalJustReached` es true en el MISMO toque que alcanza la meta; el
 * controlador guarda el nivel en ese instante.
 */
export function applyTap(record, cell) {
  const before = view(record);
  if (before.over) throw new Error('La ronda ya terminó');
  const next = { ...record, taps: [...record.taps, cell] };
  const after = view(next); // lanza si la casilla ya estaba destapada o no existe
  const strike = after.status === 'busted';
  return {
    record: next,
    events: {
      ball: !strike, strike, picks: after.picks,
      goalJustReached: !before.goalReached && after.goalReached && !strike,
      starJustReached: !strike && after.stars > before.stars && after.stars >= 2 ? after.stars : 0,
      stars: after.stars, cleared: after.status === 'cleared', over: after.over,
    },
  };
}

/** Cobra. Necesita al menos una pelota. */
export function applyCashout(record) {
  const next = { ...record, cashed: true };
  view(next); // valida con las reglas
  return next;
}

// --- Liquidación -------------------------------------------------------------------------------------

/** Texto neutral del resultado. Nunca "¡casi!" ni nada que mida lo cerca que estuvo un ponche (DG-05). */
export function resultText(outcome, fichas = 0) {
  switch (outcome) {
    case 'ponche': return '¡Te poncharon, pana! ¿Revancha?';
    case 'ponche-tras-meta': return '¡Ponche! El nivel ya es tuyo; las fichas de esta ronda, no.';
    case 'cobro-antes': return `Te llevas ${fichas} fichas. Para pasar el nivel, llega a la meta.`;
    case 'cobro-superado': return `¡Cobraste, mi pana! Te llevas ${fichas} Fichas Parley.`;
    case 'tres-estrellas': return '¡Tres estrellas! Eso fue de Grandes Ligas.';
    default: throw new RangeError(`Resultado desconocido: ${outcome}`);
  }
}

/**
 * Resultado de una ronda TERMINADA con fichas (nunca de la práctica), con minesRoundResult:
 * estrellas por alcance, nivel superado y premio (solo si cobró o limpió el tablero).
 */
export function settlement(record) {
  if (record.kind !== 'normal') throw new TypeError('La práctica no se liquida: no paga nada');
  const v = view(record);
  if (!v.over) throw new Error('La ronda no ha terminado');
  const res = minesRoundResult(v.cfg, v.round, record.entry);
  const busted = v.status === 'busted';
  let outcome;
  if (busted) outcome = res.passed ? 'ponche-tras-meta' : 'ponche';
  else if (res.stars >= 3) outcome = 'tres-estrellas';
  else outcome = res.passed ? 'cobro-superado' : 'cobro-antes';
  return {
    outcome, busted, cashed: !busted, passed: res.passed, stars: res.stars, payout: res.payout,
    picks: v.picks, entry: record.entry, mult: v.mult,
    xp: ECONOMY.xp.perAttempt + (res.passed ? ECONOMY.xp.perPass : 0),
  };
}

/** Resultado de la práctica terminada: nunca hay premio, XP ni estrellas. */
export function practiceSettlement(record) {
  if (record.kind !== 'practice') throw new TypeError('No es una práctica');
  const v = view(record);
  if (!v.over) throw new Error('La práctica no ha terminado');
  return { busted: v.status === 'busted', ...practiceResult(v.round) };
}

// --- Tablas para "ℹ Probabilidades" y la barra de estrella ----------------------------------------------

/** Filas del panel: cada pelota de la meta, la 2★, la 3★ y la pelota actual; premio en fichas y probabilidad de llegar. */
export function probabilityRows(cfg, entry, currentPicks = 0) {
  const ks = new Set();
  for (let k = 1; k <= cfg.goalPicks; k++) ks.add(k);
  ks.add(cfg.star2Picks);
  ks.add(cfg.star3Picks);
  if (currentPicks > 0) ks.add(currentPicks);
  return [...ks].sort((a, b) => a - b).map((k) => ({
    k,
    tag: k === cfg.star3Picks ? '3★' : k === cfg.star2Picks ? '2★' : k === cfg.goalPicks ? 'meta' : null,
    now: k === currentPicks,
    fichas: minesPayout(entry, k, cfg.strikes),
    mult: displayMultiplier(multiplier(k, cfg.strikes)),
    reach: survivalProbability(k, cfg.strikes),
  }));
}

/** Siguiente estrella tras la meta: { star, target } o null si ya tiene las tres. */
export function nextStar(cfg, picks) {
  if (picks < cfg.star2Picks) return { star: 2, target: cfg.star2Picks };
  if (picks < cfg.star3Picks) return { star: 3, target: cfg.star3Picks };
  return null;
}

export { DEFAULT_FACTOR, GRID_SIZE };

// --- Guardado (DG-02) ----------------------------------------------------------------------------------

const isInt = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;

/** Valida un registro leído de localStorage. Devuelve el registro saneado o null si no sirve. */
export function parseRecord(raw, kind) {
  let r = raw;
  try {
    if (typeof r === 'string') r = JSON.parse(r);
  } catch { return null; }
  if (!r || typeof r !== 'object' || r.v !== RECORD_VERSION || r.kind !== kind) return null;
  if (!isSeed(r.seed)) return null;
  if (!Array.isArray(r.taps) || r.taps.length > GRID_SIZE || !r.taps.every((c) => isInt(c, 0, GRID_SIZE - 1))) return null;
  if (new Set(r.taps).size !== r.taps.length) return null;
  const commit = typeof r.commit === 'string' && COMMIT_RE.test(r.commit) ? r.commit : null;
  let rec;
  if (kind === 'practice') {
    rec = { v: RECORD_VERSION, kind, seed: r.seed, commit, taps: [...r.taps], cashed: r.cashed === true, done: r.done === true, at: isInt(r.at, 0, 8.64e15) ? r.at : 0 };
  } else {
    if (!isInt(r.level, 1, LAST_LEVEL)) return null;
    const settled = r.settled && typeof r.settled === 'object' ? sanitizeSettled(r.settled) : null;
    rec = {
      v: RECORD_VERSION, kind, level: r.level, seed: r.seed, commit,
      entry: entryFor(r.level), // nunca se confía en la entrada guardada
      taps: [...r.taps], cashed: r.cashed === true, charged: r.charged === true,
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
    outcome: ['ponche', 'ponche-tras-meta', 'cobro-antes', 'cobro-superado', 'tres-estrellas'].includes(s.outcome) ? s.outcome : 'ponche',
    passed: s.passed === true, stars: n(s.stars, 3), payout: n(s.payout), paid: n(s.paid), xp: n(s.xp, 1e6),
    xpTotal: n(s.xpTotal, 1e6), balanceBefore: n(s.balanceBefore), balanceAfter: n(s.balanceAfter),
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
