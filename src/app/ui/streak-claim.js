// streak-claim.js — Resuelve el cobro diario respetando cancelación del modal de comodín (BUG-03).

/**
 * Ejecuta `platform.claimDaily({ useFreeze })` tras confirmar comodín si aplica.
 * Si el jugador cancela (×, Escape o fondo), devuelve `{ ok: false, canceled: true }` sin tocar la racha.
 */
export async function claimDailyWithPrompt({ platform, confirmFreeze }) {
  const v = platform.view();
  let useFreeze = true;
  if (v.streak.freezeOffer) {
    const outcome = await confirmFreeze();
    if (outcome !== 'use_freeze' && outcome !== 'reset_streak') return { ok: false, canceled: true };
    useFreeze = outcome === 'use_freeze';
  }
  return platform.claimDaily({ useFreeze });
}
