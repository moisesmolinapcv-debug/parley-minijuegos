// features.js — Desbloqueo progresivo del metajuego (D-25) sobre el estado guardado.
// La tabla y las condiciones salen de FEATURE_UNLOCKS / unlockedFeatures() en src/rules/economy.js;
// aquí solo se guarda lo desbloqueado (nunca se vuelve a esconder), se avisa de lo nuevo y se
// recuerda qué tarjetas "¡Nuevo!" ya se descartaron.
//
// Antes de desbloquearse, una función NO CORRE: la racha no se cobra, las misiones no cuentan
// eventos y el ranking no suma puntos (streak.js, missions.js y wallet.js consultan isUnlocked).

import { FEATURE_UNLOCKS, FEATURE_IDS, unlockedFeatures, newlyUnlockedFeatures } from '../rules/economy.js';

/** Funciones con condición 'always': desbloqueadas desde la primera visita. */
export const ALWAYS_UNLOCKED = Object.freeze(FEATURE_UNLOCKS.filter((f) => f.when.type === 'always').map((f) => f.id));

/** ¿La función `id` está desbloqueada en este estado (o borrador)? */
export function isUnlocked(state, id) {
  return Array.isArray(state?.features?.unlocked) && state.features.unlocked.includes(id);
}

/** Los PREMIOS DEMO se desbloquean junto con el ranking semanal al llegar al N5 (D-25). */
export function rewardsUnlocked(state) {
  return isUnlocked(state, 'ranking');
}

/** Entrada de unlockedFeatures() construida desde el estado de la plataforma. */
export function featureInput(state) {
  return {
    games: state.games,
    rounds: state.stats.roundsDone,
    firstDay: state.features.firstDay,
    lastDay: state.clock.maxDay,
    unlocked: state.features.unlocked,
  };
}

/** Registra el día local de la primera visita (una sola vez). */
export function observeFirstDay(draft, day) {
  if (draft.features.firstDay === null) draft.features.firstDay = day;
}

/**
 * Recalcula lo desbloqueado y lo guarda en el borrador. Devuelve las funciones recién
 * desbloqueadas (filas de FEATURE_UNLOCKS, en orden de la tabla).
 */
export function refreshFeatures(draft) {
  const before = unlockedFeatures({ unlocked: draft.features.unlocked });
  const after = unlockedFeatures(featureInput(draft));
  draft.features.unlocked = FEATURE_IDS.filter((id) => after[id]);
  return newlyUnlockedFeatures(before, after);
}

/**
 * Qué se ve en el lobby. Una función desbloqueada solo se muestra cuando su tarjeta "¡Nuevo!" es
 * la actual o ya se descartó: si dos se desbloquean a la vez, se presenta una y la otra espera.
 * `pending` = la tarjeta actual { id, text } (o null).
 */
export function featureView(state) {
  const unlocked = {};
  for (const id of FEATURE_IDS) unlocked[id] = isUnlocked(state, id);
  const seen = new Set(state.features.seen);
  const next = FEATURE_UNLOCKS.find((f) => f.text && unlocked[f.id] && !seen.has(f.id));
  const visible = {};
  for (const f of FEATURE_UNLOCKS) visible[f.id] = unlocked[f.id] && (!f.text || seen.has(f.id) || next?.id === f.id);
  return { unlocked, visible, pending: next ? { id: next.id, text: next.text } : null };
}

/** Descarta la tarjeta "¡Nuevo!" de una función. Devuelve true si cambió algo. */
export function markFeatureSeen(draft, id) {
  if (!FEATURE_IDS.includes(id) || !isUnlocked(draft, id) || draft.features.seen.includes(id)) return false;
  draft.features.seen.push(id);
  return true;
}

/** Desbloquea todo y da todas las tarjetas por vistas (tests y QA con un jugador "ya avanzado"). */
export function unlockEverything(draft) {
  draft.features.unlocked = [...FEATURE_IDS];
  draft.features.seen = [...FEATURE_IDS];
  draft.profilePrompts = { afterRound: true, atRanking: true };
  return draft;
}

/**
 * ¿Toca ofrecer apodo y avatar? (D-29) Solo si aún no hay perfil: tras la 1.ª ronda con fichas
 * ('afterRound') y, si lo saltó, de nuevo al aparecer el ranking ('atRanking'). Una vez cada vez.
 */
export function profilePromptDue(state) {
  if (state.profile) return null;
  if (isUnlocked(state, 'playerLevel') && !state.profilePrompts.afterRound) return 'afterRound';
  if (isUnlocked(state, 'ranking') && !state.profilePrompts.atRanking) return 'atRanking';
  return null;
}
