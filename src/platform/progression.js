// progression.js — XP, nivel global y rango del jugador (BALANCE §6). La XP nunca se pierde.

import { levelFromXp, rankFor, levelUpReward, RANKS } from '../rules/economy.js';
import { credit } from './wallet.js';

/** Datos de nivel para la UI a partir de la XP total. */
export function levelInfo(totalXp) {
  const { level, xpIntoLevel, xpForNext } = levelFromXp(totalXp);
  const rank = rankFor(level);
  const nextRank = RANKS.find((r) => r.from > level) ?? null;
  return { level, xpIntoLevel, xpForNext, rank, nextRank, nextRankLevel: nextRank?.from ?? null };
}

/**
 * Suma XP. Cada subida de nivel acredita sus fichas (10 + 5 × nivel nuevo) y se informa en
 * `levelUps` (una entrada por nivel, por si se suben varios de golpe), con `rankChanged` cuando
 * el nivel nuevo estrena rango.
 */
export function addXp(draft, amount) {
  if (!Number.isFinite(amount) || amount < 0) throw new RangeError('La XP debe ser un número ≥ 0');
  const gained = Math.floor(amount);
  const before = levelFromXp(draft.xp.total).level;
  draft.xp.total += gained;
  const after = levelFromXp(draft.xp.total).level;
  const levelUps = [];
  for (let L = before + 1; L <= after; L++) {
    const fichas = credit(draft, levelUpReward(L), 'levelUp');
    const rank = rankFor(L);
    levelUps.push({ level: L, fichas, rank, rankChanged: rank.id !== rankFor(L - 1).id });
  }
  return { gained, levelUps, level: after };
}
