// games.js — Catálogo de los 3 juegos para el lobby y el router (#/juego/<id>).
// Los ids de ruta van en español (DG-07); `rulesId` es el id de src/rules/ (mines, towers, derby).
// `phase` indica en qué fase del Plan llega el juego jugable; mientras `load` sea null, la ruta
// del juego muestra "Muy pronto".

import { entryCost } from '../rules/economy.js';
import { LEVELS, MINES_TIERS, DERBY_TIERS } from '../rules/levels.js';

export const GAMES = Object.freeze([
  Object.freeze({
    id: 'zona-de-strike',
    rulesId: 'mines',
    name: 'Zona de Strike',
    desc: 'Destapa pelotas, esquiva los ponches y cobra cuando quieras.',
    icon: 'pelota',
    phase: 3,
    load: () => import('../app/games/zona-de-strike/index.js'),
  }),
  Object.freeze({
    id: 'subida-al-palco',
    rulesId: 'towers',
    name: 'Subida al Palco',
    desc: 'Sube piso a piso por la gradería hasta el palco VIP… si Gumersindo te deja.',
    icon: 'palco',
    phase: 4,
    load: () => import('../app/games/subida-al-palco/index.js'),
  }),
  Object.freeze({
    id: 'derby-de-jonrones',
    rulesId: 'derby',
    name: 'Derby de Jonrones',
    desc: 'Toca a tiempo y ¡se fue, se fue, se fue!',
    icon: 'bate',
    phase: 5,
    load: () => import('../app/games/derby-de-jonrones/index.js'),
  }),
]);

/** ¿El juego se puede jugar ya? (tiene `load`) */
export const isAvailable = (game) => typeof game?.load === "function";

/** Ids de reglas (mines, towers, derby) de los juegos disponibles. */
export function availableRulesIds() {
  return GAMES.filter(isAvailable).map((x) => x.rulesId);
}

export function gameById(id) {
  return GAMES.find((g) => g.id === id) ?? null;
}

/** Nivel actual, tramo/estadio, entrada y estrellas de un juego para su tarjeta del lobby. */
export function gameCardInfo(state, game) {
  const progress = state.games[game.rulesId];
  const levels = LEVELS[game.rulesId];
  const level = Math.min(levels.length, Math.max(1, progress?.level ?? 1));
  const cfg = levels[level - 1];
  let stage;
  if (game.rulesId === 'towers') stage = `${cfg.stadiumName} · Torre ${cfg.tower}/5`;
  else {
    const tiers = game.rulesId === 'mines' ? MINES_TIERS : DERBY_TIERS;
    const tier = tiers.find((t) => t.id === cfg.tier);
    stage = `${game.rulesId === 'derby' ? 'Lanzador' : 'Nivel'} ${level} · ${tier.name}`;
  }
  const stars = Object.values(progress?.stars ?? {}).reduce((a, b) => a + b, 0);
  return { level, stage, entry: entryCost(cfg), stars, maxStars: levels.length * 3 };
}
