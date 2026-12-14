// streak.js — Racha de 7 días con el día LOCAL del dispositivo (metajuego 14–18, BALANCE §6).
// Usa claimDaily() de las reglas y añade lo que la plataforma necesita:
//  - Guardia de reloj: si la fecha retrocede (respecto al mayor día visto o al último cobro),
//    el bono se bloquea hasta que vuelva a avanzar. Nunca se cobra dos veces el mismo día.
//  - El comodín nunca se gasta solo: el jugador elige (useFreeze).

import { ECONOMY, claimDaily, dailyRewardTotals, streakReward } from '../rules/economy.js';
import { isUnlocked } from './features.js';

/** Registra el día visto (para detectar que el reloj retrocede). */
export function observeDay(draft, today) {
  if (draft.clock.maxDay === null || today > draft.clock.maxDay) draft.clock.maxDay = today;
}

/** ¿La fecha del dispositivo está por detrás de lo ya visto o cobrado? */
export function isClockBack(state, today) {
  const { maxDay } = state.clock;
  const { lastClaimDay } = state.streak;
  return (maxDay !== null && today < maxDay) || (lastClaimDay !== null && today < lastClaimDay);
}

const cycleOf = (streak) => ((streak - 1) % 7) + 1;

/**
 * Estado de la racha para la UI:
 *  state: 'available' (se puede cobrar) · 'claimed' (ya cobrado hoy) · 'clock-back' · 'paused' ·
 *         'locked' (la racha aún no se desbloquea, D-25: no se cobra, el primer día no hay bono)
 *  cycleDay: día del ciclo 1–7 que se cobra (o se cobró) hoy
 *  freezeOffer: faltó exactamente 1 día y hay comodín → preguntar "¿Usas tu comodín?"
 *  willReset: si se cobra sin comodín, la racha vuelve al día 1
 *  days: los 7 días del ciclo con su recompensa y su estado ('claimed' | 'today' | 'today-claimed' | 'future')
 */
export function streakStatus(state, today, { paused = false } = {}) {
  const st = state.streak;
  let status;
  if (!isUnlocked(state, 'streak')) status = 'locked';
  else if (isClockBack(state, today)) status = 'clock-back';
  else if (st.lastClaimDay === today) status = 'claimed';
  else if (paused) status = 'paused';
  else status = 'available';

  let cycleDay;
  let todayPos = null;
  let claimedThrough;
  let freezeOffer = false;
  let willReset = false;
  if (status === 'claimed') {
    cycleDay = cycleOf(st.streak);
    todayPos = cycleDay;
    claimedThrough = cycleDay - 1;
  } else if (status === 'clock-back') {
    cycleDay = st.streak > 0 ? cycleOf(st.streak) : 1;
    claimedThrough = st.streak > 0 ? cycleDay : 0;
  } else {
    const gap = st.lastClaimDay === null ? Infinity : today - st.lastClaimDay;
    const continues = gap === 1;
    freezeOffer = gap === 2 && st.freezes > 0;
    willReset = !continues && st.streak > 0;
    const next = continues || freezeOffer ? st.streak + 1 : 1;
    cycleDay = cycleOf(next);
    todayPos = cycleDay;
    claimedThrough = cycleDay - 1;
  }
  const reward = streakReward(cycleDay);
  const days = ECONOMY.streak.map((r) => {
    let dayState = 'future';
    if (r.day <= claimedThrough) dayState = 'claimed';
    if (r.day === todayPos) dayState = status === 'claimed' ? 'today-claimed' : 'today';
    return { day: r.day, ...dailyRewardTotals(r), baseFichas: r.fichas, chest: Boolean(r.chest), state: dayState };
  });
  return {
    state: status,
    streak: st.streak,
    best: st.best,
    freezes: st.freezes,
    cycleDay,
    reward,
    totals: dailyRewardTotals(reward),
    freezeOffer,
    willReset,
    days,
  };
}

/**
 * Cobra el bono del día. No acredita nada: devuelve las fichas y la XP para que la plataforma
 * las sume. { ok: false, reason } si no se puede ('claimed' | 'clock-back' | 'paused').
 */
export function claimStreak(draft, today, { useFreeze = true, paused = false } = {}) {
  const status = streakStatus(draft, today, { paused });
  if (status.state !== 'available') return { ok: false, reason: status.state };
  const prev = draft.streak;
  const res = claimDaily({ streak: prev.streak, lastClaimDay: prev.lastClaimDay, freezes: useFreeze ? prev.freezes : 0 }, today);
  // Si el jugador NO quiso usar el comodín, lo conserva (más el del cofre, si tocara).
  const freezes = useFreeze
    ? res.state.freezes
    : Math.min(ECONOMY.maxStreakFreezes, prev.freezes + (res.reward.chest ? res.reward.chest.streakFreezes : 0));
  draft.streak = {
    streak: res.state.streak,
    lastClaimDay: today,
    freezes,
    best: Math.max(prev.best, res.state.streak),
  };
  observeDay(draft, today);
  return {
    ok: true,
    cycleDay: res.cycleDay,
    reward: res.reward,
    totals: dailyRewardTotals(res.reward),
    usedFreeze: res.usedFreeze,
    wasReset: prev.streak > 0 && res.state.streak === 1,
    chest: Boolean(res.reward.chest),
    streak: res.state.streak,
  };
}
