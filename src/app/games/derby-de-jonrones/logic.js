// logic.js — Lógica pura de Derby de Jonrones (sin DOM): catálogo de los 30 lanzadores,
// secuencia determinista de lanzamientos por semilla, evaluación de swings, sobres instant-win,
// guardado y recuperación (DG-02) y práctica guiada con Gumersindo (D-35).
// Ningún número de balance se escribe aquí: todo sale de src/rules/.

import { DERBY_LEVELS, DERBY_TIERS } from '../../../rules/levels.js';
import {
  entryCost, derbyPayout, ECONOMY, ENVELOPE_PRIZES, ENVELOPE_DUPLICATE_XP, envelopeEarned,
} from '../../../rules/economy.js';
import { createChildRng } from '../../../rules/rng.js';
import {
  OUTS_PER_ROUND, HIT_BAND_MS, CONTACT_BAND_MS, FOUL_BAND_MS, STREAK_BONUS_FT,
  PITCH_TYPES, PITCH_ORDER, pickPitch, swingOutcome, createDerbyRound, applySwing,
  showSweetSpotFlash,
} from '../../../rules/derby.js';
import { derbyRoundResult, derbyEnvelopeReward, ENVELOPE_LABEL } from '../../../rules/derby-result.js';
import {
  DERBY_PRACTICE, startPracticeDerby, currentPracticePitch, applyPracticeSwing, practiceResult, timingFeedback,
} from '../../../rules/derby-practice.js';
import { teamById } from '../../../platform/universe.js';
import { newSeed, isSeed, COMMIT_RE, safeStorage } from '../shared/utils.js';
import { sha256Hex, sha256HexSync } from '../shared/sha256.js';

export {
  newSeed, isSeed, safeStorage, sha256Hex, sha256HexSync,
  DERBY_LEVELS, DERBY_TIERS, DERBY_PRACTICE, PITCH_TYPES, PITCH_ORDER,
  OUTS_PER_ROUND, ECONOMY, ENVELOPE_PRIZES, ENVELOPE_DUPLICATE_XP, ENVELOPE_LABEL,
  timingFeedback, showSweetSpotFlash,
};

export const GAME_ID = 'derby-de-jonrones';
export const RECORD_VERSION = 1;
export const STORAGE_KEYS = Object.freeze({
  round: 'parley-ddj-ronda-v1',
  practice: 'parley-ddj-practica-v1',
  records: 'parley-ddj-records-v1',
});
export const PITCH_LABEL = 'derby-de-jonrones';
export const LAST_LEVEL = DERBY_LEVELS.length;

// Los 30 lanzadores oficiales de la Liga Estelar Parley (docs/features/universo/design.md).
export const PITCHERS = Object.freeze([
  [1, 'Cheo "El Pelaíto" Ventolera', 'morrocoyes', 'Tranquilo, chamo, que yo apenas estoy aprendiendo.'],
  [2, 'Lucho "Cotufa" Brisamar', 'toninas', 'Esta la vas a ver venir clarita.'],
  [3, 'Nando "Malta" Recoveco', 'cachicamos', '¡Batea rápido, que la malta se calienta!'],
  [4, 'Toñito "Papelón" Cañaveral', 'picures', 'Te la mando dulcita, como papelón con limón.'],
  [5, 'Kike "Tequeño" Sabrosón', 'cocuyos', 'Te la sirvo calentica, recién salida.'],
  [6, 'Wuilmer "Chinchorro" Mecedor', 'guacamayas', 'Con este cambio te voy a dormir.'],
  [7, 'Moncho "Pitazo" Silbatón', 'paraulatas', 'Fíjate bien, que no todas vienen igual de rápido.'],
  [8, 'Goyo "Guarapo" Fresquera', 'baquiros', 'Refréscate, que esto apenas empieza.'],
  [9, 'Fito "Cambur" Platanal', 'morrocoyes', '¿Verde o maduro? Adivina cuál te lanzo.'],
  [10, 'Chepe "Ñapa" Regalón', 'toninas', 'Y de ñapa, un cambio de velocidad.'],
  [11, 'Licho "Chévere" Buenaonda', 'cachicamos', 'Tranquilo, que aquí todo es chévere… menos tu swing.'],
  [12, 'Beto "Cachapa" Maizal', 'picures', 'Esta viene con queso de mano.'],
  [13, 'Nacho "Zancudo" Picapica', 'cocuyos', 'Te voy a picar por donde no la esperas.'],
  [14, 'Tito "Tumbarrancho" Fritanga', 'guacamayas', 'Mi curva cae más pesada que un tumbarrancho.'],
  [15, 'Memo "Chubasco" Nublado', 'paraulatas', 'Saca el impermeable, que viene curva.'],
  [16, 'Pipo "Remolino" Ventarrón', 'baquiros', 'Te voy a dar vueltas como trompo.'],
  [17, 'Mingo "Culebra" Zigzag', 'morrocoyes', 'Mi pelota no va derechito, pana.'],
  [18, 'Wicho "Mapanare" Colmillo', 'toninas', 'Esta muerde.'],
  [19, 'Yayo "Melcocha" Caramelero', 'cachicamos', 'Se te va a pegar en el bate… o no.'],
  [20, 'Polo "Neblina" Paramero', 'picures', 'A ver si la ves entre la neblina.'],
  [21, 'Chicho "Ciclón" Torbellino', 'cocuyos', 'Bienvenido a las grandes, chamo.'],
  [22, 'Pacho "Centella" Chispazo', 'guacamayas', 'No parpadees.'],
  [23, 'Cayito "Cohete" Pólvora', 'paraulatas', 'Esta sale con despegue incluido.'],
  [24, 'Neno "Trueno" Retumbo', 'baquiros', 'Primero la ves, después la oyes.'],
  [25, 'Lalo "Aguacero" Tormentoso', 'morrocoyes', 'Hoy llueven strikes.'],
  [26, 'Tuto "Candelita" Fogón', 'toninas', 'Cuidado, que esta quema.'],
  [27, 'Juancho "Ají Picante" Ajicero', 'cachicamos', 'Te pica la lengua y el swing.'],
  [28, 'Chucho "Mandarria" Golpetazo', 'picures', 'Mi splitter cae como mandarria.'],
  [29, 'Yeyo "Joropo" Arpista', 'baquiros', 'Baila al ritmo de mi slider, pues.'],
  [30, 'Eleazar "Míster Ponche" Lanzallamas', 'cocuyos', 'Dicen que nadie me ha sacado una. ¿Tú vas a ser el primero?'],
].map(([level, name, teamId, quote]) => Object.freeze({ level, name, teamId, quote })));

// --- Utilidades de nivel y lanzador -------------------------------------------------------------

export const levelConfig = (level) => DERBY_LEVELS[level - 1];
export const entryFor = (level) => entryCost(levelConfig(level));
export const tierOfLevel = (level) => DERBY_TIERS.find((t) => levelConfig(level).tier === t.id);

export function pitcherOf(level) {
  const p = PITCHERS[level - 1];
  if (!p) return null;
  const team = teamById(p.teamId);
  return { ...p, team };
}

/** Tipo de lanzamiento que se estrena en este nivel (p. ej. cambio en N6, curva en N13), o null. */
export function newPitchInLevel(level) {
  if (level <= 1 || level > LAST_LEVEL) return null;
  const prev = levelConfig(level - 1).pitchMix;
  const cur = levelConfig(level).pitchMix;
  for (const type of PITCH_ORDER) {
    if ((cur[type] ?? 0) > 0 && (prev[type] ?? 0) === 0) return PITCH_TYPES[type];
  }
  return null;
}

/** Estado de cada lanzador en el mapa según el progreso de la plataforma (1★ abre el siguiente). */
export function levelStates(progress, bestByLevel = {}) {
  const unlocked = Math.min(LAST_LEVEL, Math.max(1, progress?.level ?? 1));
  return DERBY_LEVELS.map((cfg) => {
    const stars = progress?.stars?.[cfg.level] ?? 0;
    let state;
    if (stars > 0) state = 'superado';
    else if (cfg.level === unlocked) state = 'actual';
    else if (cfg.level < unlocked) state = 'abierto';
    else state = 'cerrado';
    return {
      level: cfg.level,
      tier: cfg.tier,
      stars,
      state,
      playable: cfg.level <= unlocked,
      pitcher: pitcherOf(cfg.level),
      bestFt: bestByLevel?.[cfg.level] ?? 0,
    };
  });
}

export const totalStars = (progress) => Object.values(progress?.stars ?? {}).reduce((a, b) => a + b, 0);

const seedBig = (seed) => BigInt(`0x${seed}`);

/** Comprueba que la huella SHA-256 corresponde a la semilla ("Ronda verificable"). */
export function verifySeedCommit(seed, commit) {
  if (!isSeed(seed) || typeof commit !== 'string' || !COMMIT_RE.test(commit)) return false;
  return sha256HexSync(seed) === commit;
}

// --- Registro y replay determinista (DG-02) -----------------------------------------------------

/**
 * Crea un registro nuevo de ronda con fichas (D-35: la práctica guiada sustituye el intento
 * gratis del N1, por lo que toda ronda normal cobra `entryFor(level)`).
 */
export function newRoundRecord({ level, seed, commit = null, prevStars = 0, now = Date.now() }) {
  if (!levelConfig(level)) throw new RangeError('Lanzador no válido');
  if (!isSeed(seed)) throw new TypeError('Semilla no válida');
  return {
    v: RECORD_VERSION,
    kind: 'normal',
    level,
    seed,
    commit: commit ?? sha256HexSync(seed),
    entry: entryFor(level),
    swings: [], // cada elemento: null (strike cantado) o número finito (timingErrorMs redondeado a 0,1 ms)
    charged: false,
    prevStars,
    envelopeOpened: false,
    settled: null,
    at: now,
  };
}

/** Crea un registro nuevo de práctica guiada (3 rectas lentas, sin fichas ni outs). */
export function newPracticeRecord({ now = Date.now() } = {}) {
  return { v: RECORD_VERSION, kind: 'practice', swings: [], done: false, at: now };
}

function normalizeError(timingErrorMs) {
  if (timingErrorMs === null || timingErrorMs === undefined) return null;
  if (!Number.isFinite(timingErrorMs)) throw new RangeError('Error de timing no válido');
  return Math.round(timingErrorMs * 10) / 10;
}

/**
 * Reconstruye la ronda completa desde la semilla y la lista de swings.
 * Devuelve `{ round, log, nextPitch }` donde `log` tiene cada lanzamiento + resultado + palabra.
 */
export function replay(record) {
  if (record.kind === 'practice') {
    let state = startPracticeDerby();
    for (const err of record.swings) state = applyPracticeSwing(state, err);
    return {
      round: state,
      log: state.swings,
      nextPitch: currentPracticePitch(state),
    };
  }
  const cfg = levelConfig(record.level);
  const rng = createChildRng(seedBig(record.seed), PITCH_LABEL);
  let round = createDerbyRound(cfg);
  const log = [];
  for (let i = 0; i < record.swings.length; i++) {
    const pitch = pickPitch(rng, cfg);
    const outcome = swingOutcome(record.swings[i], pitch, cfg);
    round = applySwing(round, outcome);
    log.push(Object.freeze({
      index: i,
      pitch: Object.freeze(pitch),
      outcome: Object.freeze(outcome),
      timing: timingFeedback(record.swings[i], cfg.perfectWindowMs),
    }));
  }
  const nextPitch = round.finished ? null : Object.freeze(pickPitch(rng, cfg));
  return { round, log, nextPitch };
}

/** Siguiente meta de estrella tras superar la meta de 1★: `{ star, target }` o null. */
export function nextStar(cfg, homeRuns) {
  if (homeRuns < cfg.star2HomeRuns) return { star: 2, target: cfg.star2HomeRuns };
  if (homeRuns < cfg.star3HomeRuns) return { star: 3, target: cfg.star3HomeRuns };
  return null;
}

/** Vista derivada de un registro para la interfaz y el renderizador Canvas. */
export function view(record) {
  const { round, log, nextPitch } = replay(record);
  const practice = record.kind === 'practice';
  if (practice) {
    return {
      kind: 'practice',
      practice: true,
      cfg: levelConfig(DERBY_PRACTICE.referenceLevel),
      pitcher: null,
      round,
      over: round.status === 'done',
      pitches: round.pitchIndex,
      totalPitches: round.totalPitches,
      outs: 0,
      outsLeft: 0,
      maxOuts: 0,
      homeRuns: round.homeRuns,
      goal: DERBY_PRACTICE.pitches,
      nextStar: null,
      stars: 0,
      sweep: false,
      longestFt: round.longestFt,
      score: 0,
      streak: 0,
      bestStreak: 0,
      hint: round.hint,
      nextPitch,
      log,
      envelopeEarned: false,
      envelopeOpened: false,
      canOpenEnvelope: false,
    };
  }
  const cfg = levelConfig(record.level);
  const maxOuts = cfg.outs ?? OUTS_PER_ROUND;
  const earned = envelopeEarned(round.score, cfg);
  return {
    kind: 'normal',
    practice: false,
    cfg,
    pitcher: pitcherOf(record.level),
    round,
    over: round.finished,
    pitches: round.pitches,
    totalPitches: null,
    outs: round.outs,
    outsLeft: Math.max(0, maxOuts - round.outs),
    maxOuts,
    homeRuns: round.homeRuns,
    goal: cfg.goalHomeRuns,
    goalReached: round.homeRuns >= cfg.goalHomeRuns,
    nextStar: round.homeRuns >= cfg.goalHomeRuns ? nextStar(cfg, round.homeRuns) : null,
    stars: round.stars,
    sweep: round.homeRuns >= cfg.star3HomeRuns,
    longestFt: round.longestFt,
    score: round.score,
    streak: round.streak,
    bestStreak: round.bestStreak,
    hint: null,
    nextPitch,
    log,
    envelopeEarned: earned,
    envelopeOpened: record.envelopeOpened === true,
    canOpenEnvelope: round.finished && earned && record.envelopeOpened !== true,
  };
}

/** Aplica un swing (timingErrorMs o null si strike cantado). Devuelve `{ record, outcome, timing, events }`. */
export function applySwingAction(record, timingErrorMs) {
  const before = view(record);
  if (before.over) throw new Error('La ronda ya terminó');
  const err = normalizeError(timingErrorMs);
  const next = { ...record, swings: [...record.swings, err] };
  const after = view(next);
  const last = after.log[after.log.length - 1];
  const isHr = last.outcome.result === 'jonron';
  return {
    record: next,
    outcome: last.outcome,
    timing: last.timing,
    events: {
      isHr,
      isOut: last.outcome.isOut,
      result: last.outcome.result,
      distanceFt: last.outcome.distanceFt,
      streak: after.streak,
      goalJustReached: !before.practice && !before.goalReached && after.goalReached,
      starJustReached: !before.practice && after.stars > before.stars && after.stars >= 2 ? after.stars : 0,
      stars: after.stars,
      sweep: !before.practice && after.sweep,
      envelopeJustEarned: !before.practice && !before.envelopeEarned && after.envelopeEarned,
      over: after.over,
    },
  };
}

/** Abre el sobre instant-win ganado al terminar la ronda (determinista desde la semilla). */
export function openRoundEnvelope(record, { ownedCosmetics = [] } = {}) {
  if (record.kind !== 'normal') throw new TypeError('La práctica no tiene sobres');
  const v = view(record);
  if (!v.over) throw new Error('La ronda no ha terminado');
  if (!v.envelopeEarned) throw new Error('Esta ronda no ganó sobre');
  const reward = derbyEnvelopeReward(v.score, v.cfg, record.entry, seedBig(record.seed), { ownedCosmetics });
  return { record: { ...record, envelopeOpened: true }, reward };
}

// --- Liquidación y textos -----------------------------------------------------------------------

export function settlement(record, { ownedCosmetics = [] } = {}) {
  if (record.kind !== 'normal') throw new TypeError('La práctica no se liquida: no paga nada');
  const v = view(record);
  if (!v.over) throw new Error('La ronda no ha terminado');
  const res = derbyRoundResult(v.cfg, v.round, record.entry, {
    seed: seedBig(record.seed),
    swingErrors: record.swings,
    ownedCosmetics,
  });
  let outcome;
  if (res.sweep) outcome = 'barrida';
  else if (res.passed) outcome = 'superado';
  else outcome = 'no-superado';
  return { outcome, ...res, entry: record.entry, log: v.log };
}

export function practiceSettlement(record) {
  if (record.kind !== 'practice') throw new TypeError('No es una práctica');
  const v = view(record);
  if (!v.over) throw new Error('La práctica no ha terminado');
  return practiceResult(v.round);
}

/** Textos de resultado (tono criollo es-VE, sin "trampa", sin "intento", sin "casi"). */
export function resultText(outcome, { pitcherName = '', fichas = 0 } = {}) {
  switch (outcome) {
    case 'barrida': return '¡Barrida, pana! ¡No dejaste ni una!';
    case 'superado': return pitcherName
      ? `¡Le ganaste el duelo a ${pitcherName}! Te llevas ${fichas} fichas.`
      : `¡Lanzador superado! Te llevas ${fichas} Fichas Parley.`;
    case 'no-superado': return '¡Se acabaron los outs, pana! ¿Revancha?';
    default: throw new RangeError(`Resultado desconocido: ${outcome}`);
  }
}

/** Datos estructurados para el panel "ℹ Probabilidades" del lanzador. */
export function probabilityInfo(cfg, entry) {
  const totalWeight = PITCH_ORDER.reduce((a, t) => a + (cfg.pitchMix[t] ?? 0), 0);
  const mix = PITCH_ORDER
    .filter((t) => (cfg.pitchMix[t] ?? 0) > 0)
    .map((t) => ({
      ...PITCH_TYPES[t],
      weight: cfg.pitchMix[t],
      share: cfg.pitchMix[t] / totalWeight,
    }));
  const maxPayout = Math.min(ECONOMY.payoutCapFichas, Math.floor(entry * ECONOMY.derbyMaxPayoutMultiple));
  return {
    level: cfg.level,
    outs: cfg.outs ?? OUTS_PER_ROUND,
    mphRange: cfg.mphRange,
    perfectWindowMs: cfg.perfectWindowMs,
    hitBandMs: HIT_BAND_MS,
    contactBandMs: CONTACT_BAND_MS,
    foulBandMs: FOUL_BAND_MS,
    streakBonusFt: STREAK_BONUS_FT,
    mix,
    stars: [
      { star: 1, homeRuns: cfg.goalHomeRuns, payout: derbyPayout(entry, cfg.goalHomeRuns, cfg) },
      { star: 2, homeRuns: cfg.star2HomeRuns, payout: derbyPayout(entry, cfg.star2HomeRuns, cfg) },
      { star: 3, homeRuns: cfg.star3HomeRuns, payout: derbyPayout(entry, cfg.star3HomeRuns, cfg) },
    ],
    homeRunValue: cfg.homeRunValue,
    maxPayout,
    envelopeScore: cfg.envelopeScore,
    envelopePrizes: ENVELOPE_PRIZES.map((p) => ({
      ...p,
      fichas: p.type === 'fichas' ? Math.floor(p.entryMultiple * entry) : 0,
    })),
  };
}

// --- Guardado y recuperación (DG-02) ------------------------------------------------------------

const isInt = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
const isValidSwing = (v) => v === null || (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 5000);

export function parseRecord(raw, kind) {
  let r = raw;
  try { if (typeof r === 'string') r = JSON.parse(r); } catch { return null; }
  if (!r || typeof r !== 'object' || r.v !== RECORD_VERSION || r.kind !== kind) return null;
  if (!Array.isArray(r.swings) || r.swings.length > 40 || !r.swings.every(isValidSwing)) return null;
  let rec;
  if (kind === 'practice') {
    if (r.swings.length > DERBY_PRACTICE.pitches) return null;
    rec = { v: RECORD_VERSION, kind, swings: [...r.swings], done: r.done === true, at: isInt(r.at, 0, 8.64e15) ? r.at : 0 };
  } else {
    if (!isSeed(r.seed) || !isInt(r.level, 1, LAST_LEVEL)) return null;
    const commit = typeof r.commit === 'string' && COMMIT_RE.test(r.commit) ? r.commit : null;
    rec = {
      v: RECORD_VERSION,
      kind,
      level: r.level,
      seed: r.seed,
      commit,
      entry: entryFor(r.level), // nunca se confía en la entrada guardada
      swings: [...r.swings],
      charged: r.charged === true,
      prevStars: isInt(r.prevStars, 0, 3) ? r.prevStars : 0,
      envelopeOpened: r.envelopeOpened === true,
      settled: r.settled && typeof r.settled === 'object' ? sanitizeSettled(r.settled) : null,
      at: isInt(r.at, 0, 8.64e15) ? r.at : 0,
    };
  }
  try { replay(rec); } catch { return null; }
  return rec;
}

function sanitizeSettled(s) {
  const n = (v, max = 1e9) => (isInt(v, 0, max) ? v : 0);
  return {
    outcome: ['barrida', 'superado', 'no-superado'].includes(s.outcome) ? s.outcome : 'no-superado',
    passed: s.passed === true,
    stars: n(s.stars, 3),
    payout: n(s.payout),
    paid: n(s.paid),
    xp: n(s.xp, 1e6),
    xpTotal: n(s.xpTotal, 1e6),
    balanceBefore: n(s.balanceBefore),
    balanceAfter: n(s.balanceAfter),
    longestFt: n(s.longestFt, 1000),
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

/** Récord personal de distancia (en pies) por lanzador (1–30). */
export function loadBestDistances(storage) {
  try {
    const raw = storage.getItem(STORAGE_KEYS.records);
    const parsed = raw ? JSON.parse(raw) : null;
    if (!parsed || typeof parsed !== 'object') return {};
    const out = {};
    for (const [k, v] of Object.entries(parsed)) {
      const lvl = Number(k);
      if (isInt(lvl, 1, LAST_LEVEL) && isInt(v, 1, 1000)) out[lvl] = v;
    }
    return out;
  } catch { return {}; }
}

export function saveBestDistance(storage, level, ft) {
  if (!isInt(level, 1, LAST_LEVEL) || !isInt(ft, 1, 1000)) return { best: 0, isRecord: false };
  const map = loadBestDistances(storage);
  const prev = map[level] ?? 0;
  if (ft > prev) {
    map[level] = ft;
    storage.setItem(STORAGE_KEYS.records, JSON.stringify(map));
    return { best: ft, isRecord: true };
  }
  return { best: prev, isRecord: false };
}

// --- Recuperación al montar y reglas de pausa/teclado (BUG-04, BUG-05) -------------------------

/**
 * Decide qué hacer al montar Derby según el registro guardado (DG-02 / BUG-05).
 * Preserva las rondas terminadas que todavía tienen un sobre sorpresa pendiente por abrir.
 */
export function mountRecoveryAction(saved) {
  if (!saved || !saved.charged) return { action: 'card', clear: Boolean(saved) };
  const v = view(saved);
  if (!v.over) return { action: 'resume', clear: false };
  if (!saved.settled || v.canOpenEnvelope) return { action: 'results', clear: false };
  return { action: 'card', clear: true };
}

/** Devuelve true cuando un cambio de visibilidad debe pausar el juego activo y mostrar el modal. */
export function shouldPauseOnVisibility({ visibilityState, screen, phase, modalOpen }) {
  return visibilityState === 'hidden' && screen === 'play' && phase !== 'paused' && !modalOpen;
}

/** Resuelve la acción de teclado global del Derby (capture phase, BUG-04, BUG-10). */
export function resolvePlayKeyAction({
  key, screen, modalOpen, interactiveTarget = false,
  altKey = false, ctrlKey = false, metaKey = false,
}) {
  if (altKey || ctrlKey || metaKey) return null;
  if (modalOpen) return key === 'Escape' ? 'dismiss-modal' : null;
  if (key === 'i' || key === 'I') return 'info';
  if (screen === 'play') {
    if ((key === ' ' || key === 'Enter') && !interactiveTarget) return 'swing';
    if (key === 'Escape' || key === 'p' || key === 'P') return 'pause';
  } else if (screen === 'results' && (key === 'r' || key === 'R')) {
    return 'rematch';
  }
  return null;
}
