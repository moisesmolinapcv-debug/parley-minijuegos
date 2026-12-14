// session.js — Recordatorio de sesión (metajuego 38 y 42).
// "Llevas {minutos} minutos jugando. ¿Te tomas un descanso?" aparece al cumplirse el intervalo
// elegido (15/30/60 min; 30 por defecto; 0 = desactivado), SIEMPRE al terminar la ronda en curso:
// nunca interrumpe una ronda. La sesión sobrevive a recargar la página; si pasan 30 minutos sin
// actividad (o el reloj retrocede), empieza una sesión nueva.

import { MINUTE_MS } from './clock.js';

export const SESSION_GAP_MS = 30 * MINUTE_MS;

/** Marca actividad. Empieza una sesión nueva si no había, si hubo una pausa larga o si el reloj retrocedió. */
export function touchSession(draft, now) {
  const s = draft.session;
  const stale = !s.startedAt || !s.lastActiveAt || now - s.lastActiveAt > SESSION_GAP_MS || now < s.lastActiveAt;
  if (stale) {
    draft.session = { startedAt: now, lastActiveAt: now, lastReminderAt: null };
    return true;
  }
  s.lastActiveAt = now;
  return false;
}

/** Minutos jugados en la sesión actual. */
export function sessionMinutes(state, now) {
  const start = state.session.startedAt;
  return start ? Math.max(0, Math.floor((now - start) / MINUTE_MS)) : 0;
}

/**
 * ¿Toca mostrar el recordatorio? Cuenta desde el último recordatorio (o desde el inicio).
 * `inRound` = hay una ronda en curso: entonces espera a que termine.
 */
export function reminderDue(state, now, { inRound = false } = {}) {
  const minutes = state.settings.reminderMinutes;
  if (!minutes || inRound) return false;
  const from = state.session.lastReminderAt ?? state.session.startedAt;
  if (!from) return false;
  return now - from >= minutes * MINUTE_MS;
}

/** El jugador respondió al recordatorio (descanso o seguir): el siguiente llega dentro de un intervalo. */
export function acknowledgeReminder(draft, now) {
  draft.session.lastReminderAt = now;
}
