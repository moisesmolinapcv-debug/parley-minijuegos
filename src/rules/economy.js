// economy.js — Economía de Fichas Parley y metajuego (XP, racha, misiones). Reglas puras.
// Las Fichas Parley NO se compran con dinero: solo se ganan jugando y con los bonos.
// Ninguna regla de este módulo cambia probabilidades: solo define costos y recompensas fijas.

import { createRng, seedFromString } from './rng.js';
import { binomial, GRID_SIZE, DEFAULT_FACTOR } from './mines.js';

export const ECONOMY = Object.freeze({
  startingBalance: 1000,
  // "Recarga del bullpen": gratis, sin espera, cuando el saldo no alcanza para la entrada más cara.
  recharge: Object.freeze({ threshold: 100, refillTo: 300 }),
  // Tope de premio por ronda (publicado): evita que una cima de ×1.000.000 rompa el ranking.
  payoutCapFichas: 10000,
  entryCost: Object.freeze({
    mines: Object.freeze({ novato: 30, 'doble-a': 50, 'triple-a': 80, 'grandes-ligas': 100 }),
    towers: Object.freeze({ 1: 30, 2: 50, 3: 70, 4: 90, 5: 100 }), // por estadio
    derby: Object.freeze({ novato: 30, 'doble-a': 50, 'triple-a': 80, 'grandes-ligas': 100 }),
  }),
  // Derby: cada jonrón paga `homeRunValue` × entrada (valor fijo por nivel, tabla del Derby), con un
  // tope de 2,0 × la entrada por ronda (D-37): la habilidad se premia sin convertir el Derby en granja.
  derbyMaxPayoutMultiple: 2,
  // Recompensa por estrella NUEVA (la primera vez que se consigue en ese nivel), en múltiplos de la entrada.
  starReward: Object.freeze([
    Object.freeze({ star: 1, entryMultiple: 0.5, xp: 20 }),
    Object.freeze({ star: 2, entryMultiple: 0.5, xp: 20 }),
    Object.freeze({ star: 3, entryMultiple: 1, xp: 30 }),
  ]),
  xp: Object.freeze({ perAttempt: 5, perPass: 15 }),
  // Curva de XP: XP para pasar del nivel L al L+1 = round(base × L^exponente).
  xpCurve: Object.freeze({ base: 100, exponent: 1.5 }),
  levelUpReward: Object.freeze({ base: 10, perLevel: 5 }),
  // Racha diaria: el bono diario depende del día de la racha (1–7, luego vuelve a empezar el ciclo).
  streak: Object.freeze([
    Object.freeze({ day: 1, fichas: 25, xp: 10 }),
    Object.freeze({ day: 2, fichas: 30, xp: 15 }),
    Object.freeze({ day: 3, fichas: 40, xp: 20 }),
    Object.freeze({ day: 4, fichas: 50, xp: 25 }),
    Object.freeze({ day: 5, fichas: 60, xp: 30 }),
    Object.freeze({ day: 6, fichas: 75, xp: 40 }),
    Object.freeze({ day: 7, fichas: 100, xp: 60, chest: Object.freeze({ fichas: 75, xp: 100, streakFreezes: 1 }) }),
  ]),
  maxStreakFreezes: 1, // "comodín de racha": cubre UN día perdido; se gana en el cofre y en la misión semanal
  dailyMissionCount: 3,
  weeklyMission: Object.freeze({ id: 'semanal', text: 'Completa 12 misiones diarias esta semana', target: 12, fichas: 250, xp: 250, streakFreezes: 1 }),
});

/** Misiones diarias posibles (pesos enteros). Se eligen 3 distintas por día con semilla de la fecha. */
export const DAILY_MISSIONS = Object.freeze([
  Object.freeze({ id: 'rondas', text: 'Juega 8 rondas', event: 'rounds', target: 8, fichas: 20, xp: 30, weight: 3 }),
  Object.freeze({ id: 'superar', text: 'Supera 2 niveles', event: 'passes', target: 2, fichas: 30, xp: 50, weight: 3 }),
  Object.freeze({ id: 'estrellas', text: 'Gana 3 estrellas nuevas', event: 'newStars', target: 3, fichas: 40, xp: 60, weight: 2 }),
  Object.freeze({ id: 'jonrones', text: 'Conecta 10 jonrones en el Derby', event: 'homeRuns', target: 10, fichas: 30, xp: 40, weight: 2 }),
  Object.freeze({ id: 'cobros', text: 'Cobra 3 veces en Zona de Strike', event: 'minesCashouts', target: 3, fichas: 25, xp: 40, weight: 2 }),
  Object.freeze({ id: 'pisos', text: 'Sube 10 pisos en Subida al Palco', event: 'towersFloors', target: 10, fichas: 25, xp: 40, weight: 2 }),
  Object.freeze({ id: 'tres-juegos', text: 'Juega una ronda de cada juego', event: 'distinctGames', target: 3, fichas: 25, xp: 40, weight: 2 }),
]);

// --- XP y nivel global ---------------------------------------------------------------------------

/**
 * Rangos del JUGADOR por nivel global de XP (umbral = nivel desde el que se obtiene el rango).
 * Escala propia y criolla: no reutiliza los nombres de los tramos de los juegos (Novato, Doble A,
 * Triple A, Grandes Ligas) para que "Nivel 8 · Titular" no se confunda con "tramo Doble A".
 */
export const RANKS = Object.freeze([
  Object.freeze({ id: 'fanatico', name: 'Fanático', from: 1 }),
  Object.freeze({ id: 'bate-de-barrio', name: 'Bate de Barrio', from: 3 }),
  Object.freeze({ id: 'prospecto', name: 'Prospecto', from: 5 }),
  Object.freeze({ id: 'titular', name: 'Titular', from: 8 }),
  Object.freeze({ id: 'cuarto-bate', name: 'Cuarto Bate', from: 11 }),
  Object.freeze({ id: 'estrella', name: 'Estrella', from: 14 }),
  Object.freeze({ id: 'idolo', name: 'Ídolo', from: 17 }),
  Object.freeze({ id: 'leyenda', name: 'Leyenda', from: 20 }),
]);

/** XP necesaria para pasar del nivel L al L+1. */
export function xpForLevel(L, curve = ECONOMY.xpCurve) {
  if (!Number.isInteger(L) || L < 1) throw new RangeError('Nivel no válido');
  return Math.round(curve.base * L ** curve.exponent);
}

/** XP total acumulada para llegar al nivel L (nivel 1 = 0 XP). */
export function totalXpToReach(L, curve = ECONOMY.xpCurve) {
  let total = 0;
  for (let i = 1; i < L; i++) total += xpForLevel(i, curve);
  return total;
}

/** Nivel global a partir de la XP total. */
export function levelFromXp(xp, curve = ECONOMY.xpCurve) {
  if (!(xp >= 0)) throw new RangeError('XP no válida');
  let level = 1;
  let rest = xp;
  while (rest >= xpForLevel(level, curve)) {
    rest -= xpForLevel(level, curve);
    level++;
  }
  return { level, xpIntoLevel: rest, xpForNext: xpForLevel(level, curve) };
}

export function rankFor(level) {
  let rank = RANKS[0];
  for (const r of RANKS) if (level >= r.from) rank = r;
  return rank;
}

/** Fichas al subir AL nivel L. */
export function levelUpReward(L) {
  return ECONOMY.levelUpReward.base + ECONOMY.levelUpReward.perLevel * L;
}

// --- Racha diaria --------------------------------------------------------------------------------

/** Día absoluto (entero) de una fecha 'AAAA-MM-DD' (UTC). */
export function dayIndex(isoDate) {
  const t = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(t)) throw new RangeError(`Fecha no válida: ${isoDate}`);
  return Math.floor(t / 86400000);
}

export function initialStreak() {
  return Object.freeze({ streak: 0, lastClaimDay: null, freezes: 0 });
}

/** Recompensa del día `cycleDay` (1–7) de la racha. */
export function streakReward(cycleDay) {
  const r = ECONOMY.streak[cycleDay - 1];
  if (!r) throw new RangeError('Día de racha no válido');
  return r;
}

/**
 * Reclama el bono diario del día `today` (entero de dayIndex). Reglas publicadas:
 *  - ayer reclamado → la racha sube 1;
 *  - se perdió exactamente 1 día y tienes comodín → se gasta y la racha sigue;
 *  - en otro caso → vuelve al día 1.
 * Devuelve { state, reward, cycleDay, usedFreeze } o null si ya se reclamó hoy.
 */
export function claimDaily(state, today) {
  if (state.lastClaimDay === today) return null;
  if (state.lastClaimDay !== null && today < state.lastClaimDay) throw new RangeError('La fecha va hacia atrás');
  let { streak, freezes } = state;
  let usedFreeze = false;
  const gap = state.lastClaimDay === null ? Infinity : today - state.lastClaimDay;
  if (gap === 1) streak += 1;
  else if (gap === 2 && freezes > 0) { streak += 1; freezes -= 1; usedFreeze = true; }
  else streak = 1;
  const cycleDay = ((streak - 1) % 7) + 1;
  const reward = streakReward(cycleDay);
  if (reward.chest) freezes = Math.min(ECONOMY.maxStreakFreezes, freezes + reward.chest.streakFreezes);
  return { state: Object.freeze({ streak, lastClaimDay: today, freezes }), reward, cycleDay, usedFreeze };
}

/** Fichas y XP totales del bono de un día de racha (incluye el cofre del día 7). */
export function dailyRewardTotals(reward) {
  return {
    fichas: reward.fichas + (reward.chest?.fichas ?? 0),
    xp: reward.xp + (reward.chest?.xp ?? 0),
  };
}

// --- Misiones ------------------------------------------------------------------------------------

/**
 * Las 3 misiones del día. Se eligen con un RNG sembrado SOLO con la fecha ('misiones:AAAA-MM-DD'),
 * así que son iguales para todos los jugadores ese día y no dependen de cómo juega cada uno.
 */
export function dailyMissions(isoDate, count = ECONOMY.dailyMissionCount) {
  const rng = createRng(seedFromString(`misiones:${isoDate}`));
  const pool = DAILY_MISSIONS.map((m) => ({ value: m, weight: m.weight }));
  const chosen = [];
  while (chosen.length < count && pool.length > 0) {
    const m = rng.weightedPick(pool);
    chosen.push(m);
    pool.splice(pool.findIndex((e) => e.value === m), 1);
  }
  return chosen;
}

// --- Costos y pagos ------------------------------------------------------------------------------

/**
 * Costo de entrada (fichas) de un intento en un nivel. Es el mismo en los tres juegos (D-13) y
 * también lo cobra la Revancha. Se muestra SIEMPRE en la UI antes de jugar.
 */
export function entryCost(levelConfig) {
  const table = ECONOMY.entryCost[levelConfig.game];
  const key = levelConfig.game === 'towers' ? levelConfig.stadium : levelConfig.tier;
  const cost = table?.[key];
  if (!cost) throw new RangeError(`Sin costo de entrada para ${levelConfig.game}/${key}`);
  return cost;
}

// Todos los pagos se TRUNCAN a fichas enteras (floor): el pago nunca supera la fórmula publicada.
// Para evitar errores de coma flotante, los pagos de Mines, Towers y Derby se calculan con
// aritmética entera exacta (BigInt) a partir de las fracciones de la fórmula.

function toBasisPoints(factor) {
  const bp = Math.round(factor * 10000);
  if (Math.abs(factor * 10000 - bp) > 1e-6) return null; // factor con más de 4 decimales
  return bp;
}

function checkEntry(entry) {
  if (!Number.isInteger(entry) || entry < 0) throw new RangeError('La entrada debe ser un entero ≥ 0');
}

/** floor(entrada × factor × num / den) exacto; num y den son enteros (o BigInt). */
function exactPayout(entry, factor, num, den) {
  checkEntry(entry);
  const bp = toBasisPoints(factor);
  if (bp === null) return Math.floor((entry * factor * Number(num)) / Number(den));
  return Number((BigInt(entry) * BigInt(bp) * BigInt(num)) / (10000n * BigInt(den)));
}

/** Pago genérico: floor(entrada × multiplicador), con tope. Nunca supera la fórmula. */
export function multiplierPayout(entry, mult) {
  checkEntry(entry);
  return Math.min(ECONOMY.payoutCapFichas, Math.floor(entry * mult));
}

/** Pago exacto de Zona de Strike al cobrar con k pelotas y m ponches: floor(entrada × M(k, m)), con tope. */
export function minesPayout(entry, k, m, { factor = DEFAULT_FACTOR, n = GRID_SIZE } = {}) {
  return Math.min(ECONOMY.payoutCapFichas, exactPayout(entry, factor, binomial(n, k), binomial(n - m, k)));
}

/** Pago exacto de Subida al Palco al cobrar en el piso f: floor(entrada × factor × (W/(W−T))^f), con tope. */
export function towersPayout(entry, f, width, traps, { factor = DEFAULT_FACTOR } = {}) {
  const num = BigInt(width) ** BigInt(f);
  const den = BigInt(width - traps) ** BigInt(f);
  return Math.min(ECONOMY.payoutCapFichas, exactPayout(entry, factor, num, den));
}

/** Pago del Derby: floor(jonrones × valor del jonrón × entrada), con tope de floor(1,5 × entrada). */
export function derbyPayout(entry, homeRuns, level) {
  checkEntry(entry);
  if (!(level?.homeRunValue > 0)) throw new RangeError('El nivel del Derby no tiene valor de jonrón');
  const milli = Math.round(level.homeRunValue * 1000);
  const raw = Math.floor((entry * milli * homeRuns) / 1000); // enteros exactos (valor con 3 decimales)
  const cap = Math.min(ECONOMY.payoutCapFichas, Math.floor(entry * ECONOMY.derbyMaxPayoutMultiple));
  return Math.min(cap, raw);
}

/**
 * Recompensa por estrellas NUEVAS: si antes tenías `previousStars` y ahora `stars`, se pagan
 * solo las estrellas que no tenías. Repetir un nivel ya dominado no da recompensa de estrellas.
 */
export function newStarRewards(entry, previousStars, stars) {
  let fichas = 0;
  let xp = 0;
  for (const r of ECONOMY.starReward) {
    if (r.star > previousStars && r.star <= stars) {
      fichas += Math.floor(r.entryMultiple * entry);
      xp += r.xp;
    }
  }
  return { fichas, xp, newStars: Math.max(0, stars - previousStars) };
}

/** ¿Puede pedir la recarga gratuita? (saldo por debajo de la entrada más cara) */
export function canRecharge(balance) {
  return balance < ECONOMY.recharge.threshold;
}

/** Aplica la recarga gratuita: lleva el saldo a `refillTo`. */
export function applyRecharge(balance) {
  if (!canRecharge(balance)) throw new Error('La recarga solo se puede pedir con saldo bajo');
  return ECONOMY.recharge.refillTo;
}

// --- Sobres del Derby (instant-win) --------------------------------------------------------------

/**
 * Contenido publicado de los sobres (pesos enteros que suman 100). Solo fichas, XP y cosméticos.
 * Al terminar la ronda se abre UN sobre si el puntaje ≥ `level.envelopeScore` (tabla del Derby).
 * El premio sale de un RNG derivado de la semilla de la ronda (etiqueta "sobre"): no depende
 * del historial, de la racha, del saldo ni de los sobres anteriores.
 */
export const ENVELOPE_PRIZES = Object.freeze([
  Object.freeze({ id: 'fichas-chico', type: 'fichas', entryMultiple: 0.5, weight: 40, label: 'Puñado de fichas (½ entrada)' }),
  Object.freeze({ id: 'fichas-grande', type: 'fichas', entryMultiple: 2, weight: 5, label: 'Bolsa de fichas (2 × entrada)' }),
  Object.freeze({ id: 'xp-chico', type: 'xp', xp: 40, weight: 35, label: '+40 XP' }),
  Object.freeze({ id: 'xp-grande', type: 'xp', xp: 120, weight: 8, label: '+120 XP' }),
  Object.freeze({ id: 'cosmetico-comun', type: 'cosmetic', rarity: 'comun', weight: 10, label: 'Cosmético común al azar' }),
  Object.freeze({ id: 'cosmetico-raro', type: 'cosmetic', rarity: 'raro', weight: 2, label: 'Cosmético raro al azar' }),
]);
/** Si el cosmético del sobre ya es tuyo, se convierte en esta XP (regla publicada). */
export const ENVELOPE_DUPLICATE_XP = 50;

/** ¿Gana sobre en esta ronda? (puntaje = suma de distancias de los jonrones + bono de racha) */
export function envelopeEarned(score, level) {
  return Number.isFinite(level?.envelopeScore) && score >= level.envelopeScore;
}

/** Abre un sobre: premio según la tabla publicada (y el cosmético concreto si toca). */
export function openEnvelope(rng) {
  const prize = rng.weightedPick(ENVELOPE_PRIZES.map((p) => ({ value: p, weight: p.weight })));
  if (prize.type !== 'cosmetic') return prize;
  const pool = COSMETICS.filter((c) => c.rarity === prize.rarity && c.inEnvelopes);
  return { ...prize, cosmetic: pool[rng.below(pool.length)] };
}

/** Fichas que da un premio de sobre (truncadas a enteras). */
export function envelopeFichas(prize, entry) {
  checkEntry(entry);
  return prize.type === 'fichas' ? Math.floor(prize.entryMultiple * entry) : 0;
}

/** Fichas esperadas de un sobre, en múltiplos de la entrada (dato publicado: 0,30). */
export function envelopeExpectedEntryMultiple() {
  const total = ENVELOPE_PRIZES.reduce((a, p) => a + p.weight, 0);
  return ENVELOPE_PRIZES.reduce((a, p) => a + (p.type === 'fichas' ? (p.weight / total) * p.entryMultiple : 0), 0);
}

// --- Cosméticos (sumidero voluntario de fichas) ----------------------------------------------------

/** Catálogo con precios orientativos. Solo estética: ningún cosmético cambia probabilidades. */
export const COSMETICS = Object.freeze([
  Object.freeze({ id: 'avatar-gorra-roja', category: 'avatar', name: 'Avatar: gorra roja', rarity: 'comun', price: 1500, inEnvelopes: true }),
  Object.freeze({ id: 'avatar-casco', category: 'avatar', name: 'Avatar: casco de bateo', rarity: 'comun', price: 2000, inEnvelopes: true }),
  Object.freeze({ id: 'avatar-bigote', category: 'avatar', name: 'Avatar: bigote de pelotero', rarity: 'comun', price: 2500, inEnvelopes: true }),
  Object.freeze({ id: 'marco-azul-noche', category: 'marco', name: 'Marco azul noche', rarity: 'comun', price: 3000, inEnvelopes: true }),
  Object.freeze({ id: 'swing-chispas', game: 'derby', unlockLevel: 6, category: 'efecto-swing', name: 'Efecto de swing: chispas', rarity: 'comun', price: 3000, inEnvelopes: true }),
  Object.freeze({ id: 'marco-relampago', category: 'marco', name: 'Marco relámpago', rarity: 'raro', price: 6000, inEnvelopes: true }),
  Object.freeze({ id: 'swing-fuego', game: 'derby', unlockLevel: 13, category: 'efecto-swing', name: 'Efecto de swing: fuego', rarity: 'raro', price: 6000, inEnvelopes: true }),
  Object.freeze({ id: 'torre-palco-vip', game: 'towers', category: 'tema-torre', name: 'Tema de torre: palco VIP', rarity: 'raro', price: 8000, inEnvelopes: true }),
  Object.freeze({ id: 'jonron-fuegos', game: 'derby', unlockLevel: 21, category: 'celebracion', name: 'Celebración de jonrón: fuegos artificiales', rarity: 'raro', price: 10000, inEnvelopes: true }),
  Object.freeze({ id: 'bate-estelar', game: 'derby', unlockLevel: 30, category: 'bate', name: 'Bate Estelar de Leyenda', rarity: 'leyenda', price: null, inEnvelopes: false }),
  Object.freeze({ id: 'marco-leyenda', category: 'marco', name: 'Marco Leyenda', rarity: 'leyenda', price: 20000, inEnvelopes: false }),
  // Solo se obtiene ganando el ranking semanal (no está a la venta):
  Object.freeze({ id: 'marco-campeon-semanal', category: 'marco', name: 'Marco campeón semanal', rarity: 'leyenda', price: null, inEnvelopes: false }),
]);

/** Cosméticos propios del Derby de Jonrones y sus hitos de desbloqueo (D-39). */
export const DERBY_COSMETICS = Object.freeze(COSMETICS.filter((c) => c.game === 'derby'));

export const DERBY_COSMETIC_UNLOCKS = Object.freeze(
  DERBY_COSMETICS.map((c) => Object.freeze({ id: c.id, level: c.unlockLevel, inEnvelopes: c.inEnvelopes, category: c.category, name: c.name })),
);

export function cosmeticById(id) {
  return COSMETICS.find((c) => c.id === id) ?? null;
}

/** IDs de cosméticos del Derby desbloqueados al haber superado hasta `highestClearedLevel`. */
export function derbyCosmeticUnlocksForLevel(highestClearedLevel = 0) {
  if (!Number.isInteger(highestClearedLevel) || highestClearedLevel < 1) return [];
  return DERBY_COSMETIC_UNLOCKS.filter((u) => u.level <= highestClearedLevel).map((u) => u.id);
}

/** Compra un cosmético: descuenta su precio si hay saldo y aún no lo tienes. */
export function buyCosmetic(balance, owned, cosmeticId) {
  const c = COSMETICS.find((x) => x.id === cosmeticId);
  if (!c || c.price === null) throw new RangeError('Cosmético no disponible en la tienda');
  if (owned.includes(cosmeticId)) throw new Error('Ya tienes este cosmético');
  if (balance < c.price) throw new Error('Saldo insuficiente');
  return { balance: balance - c.price, owned: [...owned, cosmeticId] };
}

// --- Canje SIMULADO de PREMIOS DEMO ---------------------------------------------------------------

/** Catálogo DEMO: canjear descuenta fichas y NO entrega nada (modo prueba, D-08). Sin valor en dinero. */
export const DEMO_PRIZES = Object.freeze([
  Object.freeze({ id: 'gorra-demo', name: 'Gorra Parley — PREMIO DEMO', cost: 20000 }),
  Object.freeze({ id: 'camiseta-demo', name: 'Camiseta Parley — PREMIO DEMO', cost: 35000 }),
  Object.freeze({ id: 'palco-demo', name: 'Visita al palco (simulada) — PREMIO DEMO', cost: 60000 }),
  Object.freeze({ id: 'kit-bateo-demo', name: 'Kit de bateo — PREMIO DEMO', cost: 90000 }),
]);
export const DEMO_REDEEM_MESSAGE = '¡Listo! Esto es una demostración: no vas a recibir ningún producto.';

/** Canje simulado: descuenta el costo y devuelve el mensaje de demostración. */
export function redeemDemoPrize(balance, prizeId) {
  const p = DEMO_PRIZES.find((x) => x.id === prizeId);
  if (!p) throw new RangeError('PREMIO DEMO no encontrado');
  if (balance < p.cost) throw new Error('Saldo insuficiente');
  return { balance: balance - p.cost, prize: p, message: DEMO_REDEEM_MESSAGE };
}

// --- Ranking semanal con rivales simulados ---------------------------------------------------------

/**
 * Puntos de ranking = suma de los premios de ronda de la semana (cobros y jonrones + fichas de
 * sobres), SIN restar las entradas. No cuentan bono diario, racha, misiones, estrellas ni recargas.
 * D-39: unificado a 16 rivales ficticios cuyas curvas son FIJAS (semilla 'ranking:<semana ISO>')
 * y nunca reaccionan a lo que haga el jugador.
 */
export const RANKING = Object.freeze({
  rivals: 16,
  pointsMedian: 4500, // puntos semanales del rival mediano
  pointsSigma: 0.9, // dispersión log-normal de los totales semanales
  minPoints: 250,
  dailyShareMin: 0.5, // peso de cada día de la semana: uniforme en [0,5; 1,5)
});

const RIVAL_NAMES = Object.freeze(['Zurdo', 'Cañonero', 'Toletero', 'Jonronero', 'Cuadrangular', 'Receptor', 'Jardinero',
  'Campocorto', 'Abridor', 'Cerrador', 'Relevista', 'Pelotero', 'Fildeador', 'Bateador', 'Antesalista', 'Inicialista']);

export const RANKING_REWARDS = Object.freeze([
  Object.freeze({ from: 1, to: 1, fichas: 600, demoPrize: true, badge: 'PREMIO DEMO', title: 'Trofeo Estelar Semanal', detail: 'Insignia de campeón + 600 Fichas Parley (PREMIO DEMO)', cosmetic: 'marco-campeon-semanal' }),
  Object.freeze({ from: 2, to: 2, fichas: 350, demoPrize: true, badge: 'PREMIO DEMO', title: 'Medalla de Plata del Palco', detail: '350 Fichas Parley de demostración (PREMIO DEMO)', cosmetic: null }),
  Object.freeze({ from: 3, to: 3, fichas: 200, demoPrize: true, badge: 'PREMIO DEMO', title: 'Medalla de Bronce de la Grada', detail: '200 Fichas Parley de demostración (PREMIO DEMO)', cosmetic: null }),
  Object.freeze({ from: 4, to: 7, fichas: 120, demoPrize: false, badge: null, title: null, detail: null, cosmetic: null }),
  Object.freeze({ from: 8, to: 12, fichas: 75, demoPrize: false, badge: null, title: null, detail: null, cosmetic: null }),
  Object.freeze({ from: 13, to: 17, fichas: 40, demoPrize: false, badge: null, title: null, detail: null, cosmetic: null }),
]);

/** Semana ISO 'AAAA-Www' de una fecha 'AAAA-MM-DD' (UTC; la semana empieza el lunes). */
export function isoWeek(isoDate) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) throw new RangeError(`Fecha no válida: ${isoDate}`);
  const dow = (d.getUTCDay() + 6) % 7; // lunes = 0
  const thursday = new Date(d.getTime() + (3 - dow) * 86400000);
  const year = thursday.getUTCFullYear();
  const firstThursday = new Date(Date.UTC(year, 0, 4));
  const firstMonday = firstThursday.getTime() - ((firstThursday.getUTCDay() + 6) % 7) * 86400000;
  const week = 1 + Math.floor((thursday.getTime() - firstMonday) / (7 * 86400000));
  return `${year}-W${String(week).padStart(2, '0')}`;
}

/** Día de la semana ISO (0 = lunes … 6 = domingo). */
export function isoDayOfWeek(isoDate) {
  return (new Date(`${isoDate}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/** Rivales de una semana (deterministas: solo dependen de la semana). */
export function weeklyRivals(weekKey) {
  const rng = createRng(seedFromString(`ranking:${weekKey}`));
  const rivals = [];
  for (let i = 0; i < RANKING.rivals; i++) {
    const total = Math.max(RANKING.minPoints, Math.round(RANKING.pointsMedian * Math.exp(RANKING.pointsSigma * rng.normal())));
    const weights = Array.from({ length: 7 }, () => RANKING.dailyShareMin + rng.nextFloat());
    const sum = weights.reduce((a, b) => a + b, 0);
    let acc = 0;
    const cumulative = weights.map((w) => (acc += w / sum));
    cumulative[6] = 1;
    const name = `${RIVAL_NAMES[rng.below(RIVAL_NAMES.length)]}${10 + rng.below(90)}`;
    rivals.push(Object.freeze({ id: i + 1, name, total, cumulative: Object.freeze(cumulative) }));
  }
  return Object.freeze(rivals);
}

/** Puntos de un rival el día `dayOfWeek` (0 = lunes) con `fractionOfDay` ∈ [0, 1] transcurrido. */
export function rivalPointsAt(rival, dayOfWeek, fractionOfDay = 1) {
  const before = dayOfWeek === 0 ? 0 : rival.cumulative[dayOfWeek - 1];
  const share = rival.cumulative[dayOfWeek] - before;
  return Math.floor(rival.total * (before + share * Math.min(1, Math.max(0, fractionOfDay))));
}

/** Puesto del jugador (1 = primero) frente a los rivales en ese momento; los empates favorecen al jugador. */
export function rankingPosition(playerPoints, rivals, dayOfWeek = 6, fractionOfDay = 1) {
  return 1 + rivals.filter((r) => rivalPointsAt(r, dayOfWeek, fractionOfDay) > playerPoints).length;
}

/** Recompensa publicada por puesto final de la semana. */
export function rankingReward(position) {
  const r = RANKING_REWARDS.find((x) => position >= x.from && position <= x.to);
  if (!r) throw new RangeError('Puesto fuera de rango');
  return r;
}

// --- Tutorial y modo libre -------------------------------------------------------------------------

/**
 * Juegos cuyo PRIMER intento del Nivel 1 es gratis (tutorial). La práctica guiada sustituye a ese
 * intento gratis en los 3 juegos (D-22, D-32, D-35): todos los N1 cobran entrada desde el inicio.
 */
export const FREE_FIRST_ATTEMPT = Object.freeze({ mines: false, towers: false, derby: false });

/**
 * Lo que se descuenta del saldo al empezar un intento. El tutorial (el PRIMER intento del Nivel 1
 * de un juego con FREE_FIRST_ATTEMPT) no cobra entrada; su premio se calcula con la entrada nominal
 * del nivel para que la primera victoria ya dé fichas. Cualquier otro intento, incluida la Revancha,
 * cobra la entrada.
 */
export function attemptCharge(levelConfig, { isTutorial = false } = {}) {
  if (isTutorial && levelConfig.level === 1 && FREE_FIRST_ATTEMPT[levelConfig.game]) return 0;
  return entryCost(levelConfig);
}

/**
 * Modo libre de Zona de Strike (1–24 ponches): el jugador elige la entrada entre las de los tramos
 * que ya desbloqueó en la campaña. El pago es el mismo de siempre: floor(entrada × M(k, m)).
 */
export function freeModeEntryOptions(unlockedTierIds) {
  const table = ECONOMY.entryCost.mines;
  const opts = Object.entries(table).filter(([tier]) => tier === 'novato' || unlockedTierIds.includes(tier)).map(([, c]) => c);
  return [...new Set(opts)].sort((a, b) => a - b);
}

/**
 * Puntos del ranking semanal de una ronda = su premio en fichas (cobro o jonrones + fichas del
 * sobre). Las entradas NO se restan. Los bonos, misiones, estrellas y recargas no cuentan.
 */
export function rankingPointsForRound(roundPayout, envelopeFichasWon = 0) {
  return roundPayout + envelopeFichasWon;
}

// --- Desbloqueo progresivo del metajuego (D-25) ------------------------------------------------------

/**
 * Tabla publicada que lee la plataforma. La primera vez solo se ven las fichas, el mapa de niveles
 * y las estrellas; el resto aparece de a una función, con una frase que la explica (`text`, borrador
 * para D1-Docs). Condiciones (`when`):
 *  - always: desde el inicio;
 *  - roundsPlayed: tras N rondas con fichas terminadas (la práctica no cuenta);
 *  - levelPassed: al superar el nivel L de CUALQUIER juego;
 *  - returnDay: al volver un día local distinto (posterior) al primero;
 *  - levelUnlocked: al tener desbloqueado el nivel L de CUALQUIER juego.
 * Antes de desbloquearse, la función NO CORRE (no se pierde nada: no se acumula): la racha no se
 * cobra, las misiones no cuentan eventos y el ranking no suma puntos. La XP sí corre desde el
 * inicio; lo que se desbloquea es la barra que la muestra.
 */
export const FEATURE_UNLOCKS = Object.freeze([
  Object.freeze({ id: 'fichas', when: Object.freeze({ type: 'always' }), text: null }),
  Object.freeze({ id: 'levelMap', when: Object.freeze({ type: 'always' }), text: null }),
  Object.freeze({ id: 'stars', when: Object.freeze({ type: 'always' }), text: null }),
  Object.freeze({ id: 'playerLevel', when: Object.freeze({ type: 'roundsPlayed', rounds: 1 }), text: 'Cada ronda te da experiencia: así sube tu nivel de jugador.' }),
  Object.freeze({ id: 'missions', when: Object.freeze({ type: 'levelPassed', level: 3 }), text: 'Misiones del día: cumple retos cortos y gana fichas extra.' }),
  Object.freeze({ id: 'streak', when: Object.freeze({ type: 'returnDay' }), text: 'Volviste: cada día seguido que juegues, tu bono diario crece.' }),
  Object.freeze({ id: 'ranking', when: Object.freeze({ type: 'levelUnlocked', level: 5 }), text: 'Ranking semanal: tus premios de ronda suman puntos.' }),
]);

/** Ids de FEATURE_UNLOCKS en orden. */
export const FEATURE_IDS = Object.freeze(FEATURE_UNLOCKS.map((f) => f.id));

const levelPassedIn = (g, L) => (g?.stars?.[L] ?? 0) >= 1 || (Number.isInteger(g?.level) && g.level > L);

function highestUnlockedIn(g) {
  let h = Number.isInteger(g?.level) && g.level >= 1 ? g.level : 1;
  for (const [k, v] of Object.entries(g?.stars ?? {})) if (v >= 1 && Number.isInteger(Number(k))) h = Math.max(h, Number(k) + 1);
  return h;
}

/**
 * Funciones del metajuego desbloqueadas. `stateLike` (todo opcional):
 *   games    — { mines: { level, stars }, towers: {…}, derby: {…} } como en el estado de la plataforma
 *              (level = nivel más alto desbloqueado; stars = { [nivel]: 0–3 });
 *   rounds   — rondas con fichas terminadas (sin contar la práctica);
 *   firstDay — día local (dayIndex) de la primera visita;
 *   lastDay  — mayor día local visto (solo avanza, así que el desbloqueo nunca se pierde);
 *   unlocked — ids ya desbloqueados antes (una función desbloqueada no vuelve a bloquearse).
 * Devuelve un objeto congelado { [id]: boolean } con todas las funciones de FEATURE_UNLOCKS.
 */
export function unlockedFeatures(stateLike = {}) {
  const { games = {}, rounds = 0, firstDay = null, lastDay = null, unlocked = [] } = stateLike;
  const list = Object.values(games ?? {});
  const meets = (when) => {
    switch (when.type) {
      case 'always': return true;
      case 'roundsPlayed': return Number.isInteger(rounds) && rounds >= when.rounds;
      case 'levelPassed': return list.some((g) => levelPassedIn(g, when.level));
      case 'returnDay': return Number.isInteger(firstDay) && Number.isInteger(lastDay) && lastDay > firstDay;
      case 'levelUnlocked': return list.some((g) => highestUnlockedIn(g) >= when.level);
      default: throw new RangeError(`Condición de desbloqueo desconocida: ${when.type}`);
    }
  };
  const before = new Set(Array.isArray(unlocked) ? unlocked : []);
  return Object.freeze(Object.fromEntries(FEATURE_UNLOCKS.map((f) => [f.id, before.has(f.id) || meets(f.when)])));
}

/** Funciones que pasan de bloqueadas a desbloqueadas entre dos resultados de unlockedFeatures (en orden de la tabla). */
export function newlyUnlockedFeatures(before, after) {
  return FEATURE_UNLOCKS.filter((f) => !before?.[f.id] && after?.[f.id]);
}
