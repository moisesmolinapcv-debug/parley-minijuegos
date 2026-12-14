// missions.js — 3 misiones diarias sembradas por la fecha + 1 semanal (metajuego 19–23, BALANCE §5).
// - Las del día salen de dailyMissions('AAAA-MM-DD') de las reglas: iguales para todos.
// - Una vez al día se puede cambiar UNA misión no cumplida; la sustituta también sale de una
//   semilla de la fecha (no depende de cómo juega cada uno).
// - El progreso se cuenta por contadores del día: si cambias a una misión cuyo evento ya hiciste
//   hoy, cuenta lo que ya jugaste.
// - La semanal cuenta las misiones diarias cumplidas en la semana ISO (lunes a domingo).
// - Solo avanzan hacia adelante: si el reloj retrocede, se conservan las misiones del día más nuevo.

import { ECONOMY, DAILY_MISSIONS, dayIndex, isoWeek } from '../rules/economy.js';
import { createRng, seedFromString } from '../rules/rng.js';
import { isUnlocked } from './features.js';
import { availableRulesIds } from './games.js';

/** Eventos que un juego puede reportar con ctx.missions.track(evento, cantidad). */
export const MISSION_EVENTS = Object.freeze([...new Set(DAILY_MISSIONS.map((m) => m.event))]);

const byId = (id) => DAILY_MISSIONS.find((m) => m.id === id) ?? null;

/**
 * Juego (id de reglas) del que depende cada evento. Las reglas no lo traen, así que se declara
 * aquí; 'distinctGames' ("una ronda de cada juego") necesita que estén todos disponibles.
 * Pendiente para el Director: que DAILY_MISSIONS lleve su campo `game` y esta tabla desaparezca.
 */
export const MISSION_EVENT_GAME = Object.freeze({ homeRuns: 'derby', minesCashouts: 'mines', towersFloors: 'towers' });
const ALL_RULES_IDS = Object.freeze(['mines', 'towers', 'derby']);

/** ¿La misión se puede cumplir con los juegos disponibles (los que tienen `load` en games.js)? */
export function missionAvailable(def, available = availableRulesIds()) {
  if (def.event === 'distinctGames') return ALL_RULES_IDS.every((g) => available.includes(g));
  const g = MISSION_EVENT_GAME[def.event];
  return !g || available.includes(g);
}

/**
 * Las misiones del día: lo mismo que dailyMissions(fecha) de las reglas (misma semilla y mismo
 * orden), pero solo entre las misiones de juegos disponibles. Con los 3 juegos disponibles el
 * resultado es idéntico al de las reglas.
 */
export function pickDailyMissions(dateKey, available = availableRulesIds(), count = ECONOMY.dailyMissionCount) {
  const rng = createRng(seedFromString(`misiones:${dateKey}`));
  const pool = DAILY_MISSIONS.filter((m) => missionAvailable(m, available)).map((m) => ({ value: m, weight: m.weight }));
  const chosen = [];
  while (chosen.length < count && pool.length > 0) {
    const m = rng.weightedPick(pool);
    chosen.push(m);
    pool.splice(pool.findIndex((e) => e.value === m), 1);
  }
  return chosen;
}

/**
 * Cambia las misiones sin cumplir que proponen juegos no disponibles por otras disponibles
 * (migración de perfiles guardados antes de este filtro). No toca contadores ni lo ya cumplido.
 */
export function reconcileMissions(m, available = availableRulesIds()) {
  if (!m) return m;
  const out = structuredClone(m);
  const ok = (id) => { const d = byId(id); return d && missionAvailable(d, available); };
  const spare = pickDailyMissions(out.date, available, DAILY_MISSIONS.length).map((d) => d.id).filter((id) => !out.ids.includes(id));
  out.ids = out.ids.map((id) => (ok(id) || out.completed[id] ? id : (spare.shift() ?? id)));
  return out;
}

/** Pone al día las misiones para la fecha local `dateKey` (renovación a medianoche y el lunes). */
export function ensureMissions(draft, dateKey, { available = availableRulesIds() } = {}) {
  const day = dayIndex(dateKey);
  const week = isoWeek(dateKey);
  if (!draft.missions || day > draft.missions.day) {
    draft.missions = {
      day,
      date: dateKey,
      ids: pickDailyMissions(dateKey, available).map((m) => m.id),
      counters: {},
      completed: {},
      claimed: {},
      swapUsed: false,
      swappedOut: [],
      games: [],
    };
  }
  if (!draft.weekly || (week > draft.weekly.week && day >= draft.missions.day)) {
    draft.weekly = { week, completed: 0, claimed: false };
  }
  return draft.missions;
}

/** Misión sustituta del día (determinista por la fecha). */
export function swapCandidate(dateKey, currentIds, swappedOut = [], available = availableRulesIds()) {
  const exclude = new Set([...currentIds, ...swappedOut]);
  const pool = DAILY_MISSIONS.filter((m) => !exclude.has(m.id) && missionAvailable(m, available)).map((m) => ({ value: m, weight: m.weight }));
  if (pool.length === 0) return null;
  const rng = createRng(seedFromString(`misiones-cambio:${dateKey}`));
  return rng.weightedPick(pool);
}

/** Marca como cumplidas las misiones activas que llegaron a su meta. Devuelve las nuevas. */
function settle(draft) {
  const m = draft.missions;
  const newly = [];
  for (const id of m.ids) {
    const def = byId(id);
    if (!def || m.completed[id]) continue;
    if ((m.counters[def.event] ?? 0) >= def.target) {
      m.completed[id] = true;
      newly.push(def);
      draft.stats.missionsCompleted += 1;
      if (draft.weekly) draft.weekly.completed += 1;
    }
  }
  return newly;
}

/**
 * Registra un evento de juego. `distinctGames` se calcula solo: basta pasar { gameId } con el
 * evento 'rounds'. Devuelve { completed: [misiones cumplidas ahora], weeklyCompleted }.
 */
export function trackMission(draft, event, amount = 1, { gameId = null } = {}) {
  // Antes de desbloquearse las misiones no cuentan eventos (D-25): no se acumula, no se pierde nada.
  if (!isUnlocked(draft, 'missions')) return { completed: [], weeklyCompleted: false, ignored: true, locked: true };
  if (!MISSION_EVENTS.includes(event)) return { completed: [], weeklyCompleted: false, ignored: true };
  if (!Number.isFinite(amount) || amount <= 0) return { completed: [], weeklyCompleted: false, ignored: true };
  const m = draft.missions;
  const weeklyBefore = draft.weekly ? draft.weekly.completed : 0;
  if (event === 'distinctGames') {
    if (gameId && !m.games.includes(gameId)) m.games.push(gameId);
    m.counters.distinctGames = m.games.length;
  } else {
    m.counters[event] = (m.counters[event] ?? 0) + Math.floor(amount);
  }
  const completed = settle(draft);
  const target = ECONOMY.weeklyMission.target;
  const weeklyCompleted = Boolean(draft.weekly) && weeklyBefore < target && draft.weekly.completed >= target;
  return { completed, weeklyCompleted };
}

/** Cambia una misión diaria no cumplida por la sustituta del día (1 vez al día). */
export function swapMission(draft, id, { available = availableRulesIds() } = {}) {
  if (!isUnlocked(draft, 'missions')) return { ok: false, reason: 'locked' };
  const m = draft.missions;
  if (m.swapUsed) return { ok: false, reason: 'used' };
  const idx = m.ids.indexOf(id);
  if (idx === -1) return { ok: false, reason: 'unknown' };
  if (m.completed[id]) return { ok: false, reason: 'completed' };
  const next = swapCandidate(m.date, m.ids, m.swappedOut, available);
  if (!next) return { ok: false, reason: 'none' };
  m.ids[idx] = next.id;
  m.swappedOut.push(id);
  m.swapUsed = true;
  const completed = settle(draft);
  return { ok: true, replacement: next, completed };
}

/** Reclama una misión diaria cumplida. Devuelve la recompensa para que la plataforma la acredite. */
export function claimMission(draft, id) {
  if (!isUnlocked(draft, 'missions')) return { ok: false, reason: 'locked' };
  const m = draft.missions;
  const def = byId(id);
  if (!def || !m.ids.includes(id)) return { ok: false, reason: 'unknown' };
  if (!m.completed[id]) return { ok: false, reason: 'not-completed' };
  if (m.claimed[id]) return { ok: false, reason: 'claimed' };
  m.claimed[id] = true;
  return { ok: true, mission: def, reward: { fichas: def.fichas, xp: def.xp, streakFreezes: 0 } };
}

/** Reclama la misión semanal (12 misiones diarias cumplidas en la semana). */
export function claimWeekly(draft) {
  if (!isUnlocked(draft, 'missions')) return { ok: false, reason: 'locked' };
  const w = draft.weekly;
  const def = ECONOMY.weeklyMission;
  if (!w || w.completed < def.target) return { ok: false, reason: 'not-completed' };
  if (w.claimed) return { ok: false, reason: 'claimed' };
  w.claimed = true;
  draft.streak.freezes = Math.min(ECONOMY.maxStreakFreezes, draft.streak.freezes + def.streakFreezes);
  return { ok: true, mission: def, reward: { fichas: def.fichas, xp: def.xp, streakFreezes: def.streakFreezes } };
}

/** Vista de las misiones para la UI. */
export function missionsView(state) {
  const m = state.missions;
  const w = state.weekly;
  const daily = (m?.ids ?? []).map((id) => {
    const def = byId(id);
    const progress = Math.min(def.target, m.counters[def.event] ?? 0);
    return {
      id,
      text: def.text,
      event: def.event,
      target: def.target,
      progress,
      fichas: def.fichas,
      xp: def.xp,
      completed: Boolean(m.completed[id]),
      claimed: Boolean(m.claimed[id]),
      canSwap: !m.swapUsed && !m.completed[id],
    };
  });
  const def = ECONOMY.weeklyMission;
  return {
    date: m?.date ?? null,
    daily,
    swapUsed: Boolean(m?.swapUsed),
    weekly: {
      id: def.id,
      text: def.text,
      target: def.target,
      progress: Math.min(def.target, w?.completed ?? 0),
      fichas: def.fichas,
      xp: def.xp,
      streakFreezes: def.streakFreezes,
      completed: (w?.completed ?? 0) >= def.target,
      claimed: Boolean(w?.claimed),
    },
  };
}
