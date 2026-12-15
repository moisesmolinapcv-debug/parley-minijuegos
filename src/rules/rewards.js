// rewards.js — Catálogo y reglas puras de PREMIOS DEMO canjeables con Fichas Parley (Fase 6).
// Todos los artículos son 100 % ficticios y de demostración (D-08, D-13): sin dinero real,
// sin sorteos ni envíos físicos. Las Fichas Parley nunca se compran ni se cambian por dinero.

export const DEMO_REWARDS = Object.freeze([
  Object.freeze({
    id: 'gorra-estelar-demo',
    title: 'Gorra Liga Estelar',
    badge: 'PREMIO DEMO',
    category: 'merch',
    icon: 'trofeo',
    costFichas: 1500,
    description: 'Gorra bordada ficticia de tu equipo favorito de la Liga Estelar Parley.',
    demoNote: 'Artículo promocional de demostración. Sin valor monetario ni envío físico.',
  }),
  Object.freeze({
    id: 'combo-cotufas-demo',
    title: 'Combo Cotufas + Papelón',
    badge: 'PREMIO DEMO',
    category: 'estadio',
    icon: 'ficha',
    costFichas: 2500,
    description: 'Vale ficticio para disfrutar en el Estadio La Cotufera.',
    demoNote: 'Artículo promocional de demostración. Sin valor monetario ni envío físico.',
  }),
  Object.freeze({
    id: 'franela-estelar-demo',
    title: 'Franela Oficial de la Estelar',
    badge: 'PREMIO DEMO',
    category: 'merch',
    icon: 'estrella',
    costFichas: 4500,
    description: 'Camiseta ficticia edición nocturna con los colores de la Liga Estelar.',
    demoNote: 'Artículo promocional de demostración. Sin valor monetario ni envío físico.',
  }),
  Object.freeze({
    id: 'pase-palco-demo',
    title: 'Pase Doble al Palco VIP',
    badge: 'PREMIO DEMO',
    category: 'experiencia',
    icon: 'palco',
    costFichas: 7500,
    description: 'Entrada simulada con vista preferencial al Gran Estadio Constelación.',
    demoNote: 'Artículo promocional de demostración. Sin valor monetario ni envío físico.',
  }),
  Object.freeze({
    id: 'bate-dorado-demo',
    title: 'Bate Conmemorativo del Derby',
    badge: 'PREMIO DEMO',
    category: 'coleccion',
    icon: 'bate',
    costFichas: 12000,
    description: 'Réplica ficticia firmada por las leyendas inventadas del Derby de Jonrones.',
    demoNote: 'Artículo promocional de demostración. Sin valor monetario ni envío físico.',
  }),
  Object.freeze({
    id: 'trofeo-leyenda-demo',
    title: 'Trofeo Leyenda Parley',
    badge: 'PREMIO DEMO',
    category: 'coleccion',
    icon: 'trofeo',
    costFichas: 20000,
    description: 'Máximo reconocimiento de demostración para los veteranos de la Liga Estelar.',
    demoNote: 'Artículo promocional de demostración. Sin valor monetario ni envío físico.',
  }),
]);

export function demoRewardById(id) {
  return DEMO_REWARDS.find((r) => r.id === id) ?? null;
}

/**
 * Comprueba de forma pura si un premio demo puede canjearse con el estado actual.
 * `stateLike`: `{ balance, paused }` (o el estado completo de plataforma `{ wallet: { balance }, paused }`).
 */
export function canRedeemDemoReward(reward, stateLike = {}) {
  if (!reward || typeof reward.id !== 'string' || !Number.isInteger(reward.costFichas) || reward.costFichas <= 0) {
    return Object.freeze({ ok: false, reason: 'not-found', missing: 0 });
  }
  if (stateLike.paused === true) {
    return Object.freeze({ ok: false, reason: 'paused', missing: 0 });
  }
  const balance = Number.isFinite(stateLike.balance)
    ? Math.floor(stateLike.balance)
    : Math.floor(stateLike.wallet?.balance ?? 0);
  if (balance < reward.costFichas) {
    return Object.freeze({ ok: false, reason: 'insufficient-fichas', missing: reward.costFichas - balance });
  }
  return Object.freeze({ ok: true, reason: null, missing: 0 });
}

/** Construye un comprobante inmutable de canje de demostración (sin dinero real ni envío). */
export function buildDemoReceipt(reward, stateLike = {}, now = Date.now()) {
  if (!reward || !reward.id) throw new TypeError('Se esperaba un premio demo válido');
  const ts = Number.isFinite(now) ? Math.floor(now) : Date.now();
  const count = Number.isInteger(stateLike.redeemedCount)
    ? stateLike.redeemedCount
    : (stateLike.rewards?.redeemed?.length ?? 0);
  const codeNum = ((ts % 100000) + count * 17) % 100000;
  const receiptId = `DEMO-${String(codeNum).padStart(5, '0')}-${count + 1}`;
  const nickname = stateLike.nickname ?? stateLike.profile?.nickname ?? 'Jugador';
  return Object.freeze({
    receiptId,
    rewardId: reward.id,
    title: reward.title,
    badge: 'PREMIO DEMO',
    category: reward.category,
    costFichas: reward.costFichas,
    nickname,
    redeemedAt: ts,
    isDemo: true,
    disclaimer: 'Comprobante de demostración (PREMIO DEMO). Sin valor monetario ni envío físico.',
  });
}
