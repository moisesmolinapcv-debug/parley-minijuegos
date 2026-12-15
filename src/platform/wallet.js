// wallet.js — Billetera de Fichas Parley sobre el estado (funciones puras que modifican un borrador).
// Las Fichas NO se compran con dinero y no existe ningún botón de compra (Plan §3, metajuego 12).
// Todas las cifras salen de src/rules/economy.js.

import { isUnlocked } from './features.js';
import { ECONOMY, canRecharge as rulesCanRecharge, applyRecharge, multiplierPayout } from '../rules/economy.js';

/** Fuentes de ingreso. Solo 'round' (premios de ronda y sobres) suma puntos de ranking (BALANCE §5), y solo con el ranking desbloqueado. */
export const CREDIT_SOURCES = Object.freeze(['round', 'bonus', 'mission', 'levelUp', 'star', 'recharge', 'ranking']);

const checkAmount = (n) => {
  if (!Number.isFinite(n) || n < 0) throw new RangeError('La cantidad de fichas debe ser un número ≥ 0');
};

export function balanceOf(state) {
  return state.wallet.balance;
}

/**
 * Cobra la entrada de un intento (D-13). Nunca deja el saldo en negativo: si no alcanza,
 * devuelve { ok: false, reason: 'insufficient' } y no cambia nada.
 */
export function chargeEntry(draft, amount) {
  if (!Number.isSafeInteger(amount) || amount < 0) throw new RangeError('La entrada debe ser un entero ≥ 0');
  if (draft.wallet.balance < amount) return { ok: false, reason: 'insufficient', balance: draft.wallet.balance };
  draft.wallet.balance -= amount;
  draft.wallet.spent += amount;
  return { ok: true, charged: amount, balance: draft.wallet.balance };
}

/** Descuenta fichas enteras para canjes de PREMIOS DEMO; nunca deja saldo negativo. */
export function spend(draft, amount) {
  return chargeEntry(draft, amount);
}

/** Acredita fichas enteras (truncadas hacia abajo) de una fuente. Devuelve lo acreditado. */
export function credit(draft, amount, source) {
  checkAmount(amount);
  if (!CREDIT_SOURCES.includes(source)) throw new RangeError(`Fuente de fichas desconocida: ${source}`);
  const fichas = Math.floor(amount);
  draft.wallet.balance += fichas;
  draft.wallet.earned += fichas;
  return fichas;
}

/**
 * Paga el premio de una ronda: ⌊cantidad⌋ con el tope publicado por ronda
 * (ECONOMY.payoutCapFichas). El pago nunca supera la fórmula (se trunca, no se redondea).
 */
export function payout(draft, amount) {
  checkAmount(amount);
  const fichas = Math.min(ECONOMY.payoutCapFichas, Math.floor(amount));
  credit(draft, fichas, 'round');
  // El ranking no suma antes de desbloquearse (D-25): lo jugado antes no se acumula.
  if (isUnlocked(draft, 'ranking')) draft.ranking.points += fichas;
  draft.stats.roundFichasWon += fichas;
  return fichas;
}

/** Paga ⌊entrada × multiplicador⌋ (Zona de Strike / Subida al Palco), con tope. */
export function payoutMultiplier(draft, entry, mult) {
  return payout(draft, multiplierPayout(entry, mult));
}

/** ¿Puede pedir la recarga gratis del bullpen? (saldo por debajo de la entrada más cara) */
export function canRecharge(state) {
  return rulesCanRecharge(state.wallet.balance);
}

/** Recarga gratis, sin espera y sin límite de veces (metajuego 13). */
export function recharge(draft) {
  if (!canRecharge(draft)) return { ok: false, reason: 'not-needed', balance: draft.wallet.balance };
  const before = draft.wallet.balance;
  draft.wallet.balance = applyRecharge(before);
  draft.wallet.recharges += 1;
  return { ok: true, added: draft.wallet.balance - before, balance: draft.wallet.balance };
}
