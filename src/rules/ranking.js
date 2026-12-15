// ranking.js — Tabla semanal simulada de la Liga Estelar Parley (Fase 6, DG-03, D-08, D-11).
// 100 % determinista: sembrada únicamente por `weekKey` usando xoshiro128** (src/rules/rng.js).
// Los puntajes de los rivales ficticios NUNCA dependen del puntaje ni del historial del jugador.
// Todos los premios de podio están explícitamente etiquetados como PREMIO DEMO (sin sorteos).

import { createChildRng } from './rng.js';
import { RANKING, RANKING_REWARDS, rankingReward } from './economy.js';

export const RANKING_SEED_LABEL = 'ranking-semanal';
export { RANKING, RANKING_REWARDS };

// 16 rivales ficticios oficiales (unificados con RANKING.rivals = 16, D-39), cero nombres reales ni LVBP/MLB.
export const SIMULATED_RIVALS = Object.freeze([
  Object.freeze({ id: 'rival-01', nickname: 'Cotufa_Master', team: 'cocuyos', base: 11500, spread: 3500 }),
  Object.freeze({ id: 'rival-02', nickname: 'LaTíaDeLaTribuna', team: 'guacamayas', base: 9600, spread: 2800 }),
  Object.freeze({ id: 'rival-03', nickname: 'ElPanaDelPalco', team: 'picures', base: 8000, spread: 2400 }),
  Object.freeze({ id: 'rival-04', nickname: 'DoñaGuarapita', team: 'morrocoyes', base: 6800, spread: 2000 }),
  Object.freeze({ id: 'rival-05', nickname: 'ChamoBatazo', team: 'toninas', base: 5700, spread: 1700 }),
  Object.freeze({ id: 'rival-06', nickname: 'MorrocoyVeloz', team: 'morrocoyes', base: 4800, spread: 1400 }),
  Object.freeze({ id: 'rival-07', nickname: 'LaReinaDelJonrón', team: 'paraulatas', base: 4000, spread: 1200 }),
  Object.freeze({ id: 'rival-08', nickname: 'CompadreBoxScore', team: 'cachicamos', base: 3300, spread: 1000 }),
  Object.freeze({ id: 'rival-09', nickname: 'ElDelBateDeOro', team: 'baquiros', base: 2700, spread: 850 }),
  Object.freeze({ id: 'rival-10', nickname: 'GuacamayaFiestera', team: 'guacamayas', base: 2200, spread: 700 }),
  Object.freeze({ id: 'rival-11', nickname: 'CocuyitoFeliz', team: 'cocuyos', base: 1750, spread: 550 }),
  Object.freeze({ id: 'rival-12', nickname: 'TerquitoDelPáramo', team: 'baquiros', base: 1350, spread: 450 }),
  Object.freeze({ id: 'rival-13', nickname: 'ElCatireDeLaGrada', team: 'cachicamos', base: 1000, spread: 350 }),
  Object.freeze({ id: 'rival-14', nickname: 'MandarinaPicure', team: 'picures', base: 700, spread: 280 }),
  Object.freeze({ id: 'rival-15', nickname: 'SilbadorDeMesaVerde', team: 'paraulatas', base: 450, spread: 220 }),
  Object.freeze({ id: 'rival-16', nickname: 'LaSeñoraDelMegáfono', team: 'toninas', base: 250, spread: 150 }),
]);

export const WEEKLY_PODIUM_DEMO_PRIZES = Object.freeze(
  RANKING_REWARDS.slice(0, 3).map((r) => Object.freeze({
    rank: r.from,
    badge: r.badge,
    title: r.title,
    detail: r.detail,
    fichas: r.fichas,
    cosmetic: r.cosmetic,
  })),
);

export const RANKING_DIVISIONS = Object.freeze([
  Object.freeze({ id: 'palco-vip', name: 'Palco VIP', maxRank: 3 }),
  Object.freeze({ id: 'estelar', name: 'Liga Estelar', maxRank: 7 }),
  Object.freeze({ id: 'titular', name: 'Titular', maxRank: 12 }),
  Object.freeze({ id: 'novato', name: 'Grada Novato', maxRank: Infinity }),
]);

export function divisionForRank(rank) {
  if (!Number.isInteger(rank) || rank < 1) return RANKING_DIVISIONS[RANKING_DIVISIONS.length - 1];
  return RANKING_DIVISIONS.find((d) => rank <= d.maxRank) ?? RANKING_DIVISIONS[RANKING_DIVISIONS.length - 1];
}

/**
 * Construye la tabla semanal simulada para `weekKey` (ej. '2026-W48').
 * - Los puntajes de los 16 rivales dependen SOLO de `weekKey` (DG-03).
 * - Si `optedOut` es true, el jugador no aparece en la tabla (autoexclusión de ranking).
 */
export function buildWeeklyBoard({
  weekKey,
  playerPoints = 0,
  playerName = 'Jugador',
  playerTeam = null,
  playerAvatar = null,
  optedOut = false,
} = {}) {
  const week = typeof weekKey === 'string' && weekKey.length > 0 ? weekKey : '2026-W01';
  const rng = createChildRng(week, RANKING_SEED_LABEL);

  const rows = SIMULATED_RIVALS.map((rival) => {
    const jitter = rng.below(rival.spread + 1);
    const points = Math.max(10, Math.round((rival.base + jitter) / 5) * 5);
    return {
      id: rival.id,
      nickname: rival.nickname,
      team: rival.team,
      avatar: null,
      points,
      isPlayer: false,
      simulated: true,
    };
  });

  const safePoints = Number.isFinite(playerPoints) && playerPoints > 0 ? Math.floor(playerPoints) : 0;
  if (!optedOut) {
    rows.push({
      id: 'player',
      nickname: (typeof playerName === 'string' && playerName.trim()) ? playerName.trim() : 'Jugador',
      team: playerTeam ?? null,
      avatar: playerAvatar ?? null,
      points: safePoints,
      isPlayer: true,
      simulated: false,
    });
  }

  // Orden descendente por puntos; empate favorece al jugador, luego orden determinista por id.
  rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (a.isPlayer !== b.isPlayer) return a.isPlayer ? -1 : 1;
    return a.id.localeCompare(b.id);
  });

  const ranked = Object.freeze(rows.map((row, idx) => {
    const rank = idx + 1;
    const demoPrize = WEEKLY_PODIUM_DEMO_PRIZES[idx] ?? null;
    const reward = rankingReward(rank);
    return Object.freeze({ ...row, rank, demoPrize, weeklyFichas: reward.fichas });
  }));

  const playerEntry = ranked.find((r) => r.isPlayer) ?? null;
  const playerRank = playerEntry ? playerEntry.rank : null;
  const nextRival = playerRank && playerRank > 1 ? ranked[playerRank - 2] : null;
  const pointsToNext = nextRival && playerEntry ? Math.max(1, nextRival.points - playerEntry.points + 1) : 0;
  const division = playerRank ? divisionForRank(playerRank) : null;

  return Object.freeze({
    weekKey: week,
    isSimulated: true,
    optedOut: Boolean(optedOut),
    disclaimer: 'Ranking semanal simulado con rivales ficticios de la Liga Estelar Parley. Los premios son PREMIO DEMO y no tienen valor monetario.',
    rows: ranked,
    podium: Object.freeze(ranked.slice(0, 3)),
    podiumPrizes: WEEKLY_PODIUM_DEMO_PRIZES,
    playerEntry,
    playerRank,
    totalPlayers: ranked.length,
    division,
    nextRival,
    pointsToNext,
  });
}

/**
 * Liquidación semanal de ranking al cerrar `weekKey` (D-39).
 * Requiere no estar autoexcluido y haber participado en la semana (`hadActivity && playerPoints > 0` o `hadActivity`).
 */
export function weeklyRankingPayout({ weekKey, playerPoints = 0, optedOut = false, hadActivity = true } = {}) {
  if (optedOut || !hadActivity) {
    return Object.freeze({
      weekKey,
      eligible: false,
      rank: null,
      division: null,
      fichas: 0,
      demoPrize: false,
      prize: null,
      cosmetic: null,
    });
  }
  const board = buildWeeklyBoard({ weekKey, playerPoints, optedOut: false });
  const rank = board.playerRank;
  const reward = rankingReward(rank);
  return Object.freeze({
    weekKey: board.weekKey,
    eligible: true,
    rank,
    division: board.division,
    fichas: reward.fichas,
    demoPrize: reward.demoPrize,
    prize: reward.demoPrize ? (WEEKLY_PODIUM_DEMO_PRIZES[rank - 1] ?? null) : null,
    cosmetic: reward.cosmetic,
  });
}
