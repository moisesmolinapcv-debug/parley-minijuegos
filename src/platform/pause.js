// pause.js — Pausa voluntaria (metajuego 43): bloquea los juegos en este navegador por 24 horas
// o 7 días. No se puede deshacer antes de tiempo (solo alargar). El perfil y los ajustes siguen
// disponibles. Decisiones de la plataforma:
//  - Durante la pausa no se cobra el bono diario, pero la racha queda CONGELADA: al terminar la
//    pausa se desplaza el último cobro para que descansar no rompa la racha.
//  - Borrar el perfil local NO quita una pausa activa (ver platform.resetAll).

import { DAY_MS, HOUR_MS } from './clock.js';

export const PAUSE_OPTIONS = Object.freeze({
  '24h': Object.freeze({ id: '24h', label: '24 horas', ms: 24 * HOUR_MS }),
  '7d': Object.freeze({ id: '7d', label: '7 días', ms: 7 * DAY_MS }),
});

export function isPaused(state, now) {
  return Boolean(state.pause && now < state.pause.until);
}

export function pauseStatus(state, now) {
  return isPaused(state, now)
    ? { active: true, until: state.pause.until, option: state.pause.option, startedAt: state.pause.startedAt }
    : { active: false, until: null, option: null, startedAt: null };
}

/**
 * Empieza (o alarga) la pausa. Si ya hay una pausa más larga, no cambia nada: la pausa nunca se
 * acorta. Devuelve { ok, until, extended }.
 */
export function startPause(draft, now, optionId, today) {
  const opt = PAUSE_OPTIONS[optionId];
  if (!opt) throw new RangeError(`Pausa no válida: ${optionId}`);
  const until = now + opt.ms;
  if (isPaused(draft, now)) {
    if (until <= draft.pause.until) return { ok: false, reason: 'shorter', until: draft.pause.until };
    draft.pause.until = until;
    draft.pause.option = optionId;
    return { ok: true, until, extended: true };
  }
  draft.pause = { startedAt: now, until, fromDay: today, option: optionId };
  return { ok: true, until, extended: false };
}

/**
 * Cierra una pausa vencida y congela la racha: el último cobro se desplaza los días completos que
 * duró la pausa, de modo que al volver la racha sigue donde estaba (o usa las reglas de siempre
 * si ya se había perdido un día antes de pausar). Devuelve true si se cerró una pausa.
 */
export function settlePause(draft, now, untilDayOf) {
  const p = draft.pause;
  if (!p || now < p.until) return false;
  const untilDay = untilDayOf(p.until);
  if (p.fromDay !== null && draft.streak.lastClaimDay !== null) {
    const shift = Math.max(0, untilDay - p.fromDay - 1);
    draft.streak.lastClaimDay += shift;
    if (draft.clock.maxDay !== null && draft.clock.maxDay < draft.streak.lastClaimDay) draft.clock.maxDay = draft.streak.lastClaimDay;
  }
  draft.pause = null;
  return true;
}
