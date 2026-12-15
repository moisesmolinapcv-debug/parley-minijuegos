// mines-result.js — Resultado de una ronda de "Zona de Strike".
// D-36: "Meta asegurada" aplica ÚNICAMENTE en el Nivel 1 (`hasSecuredTarget(1) === true`):
//   al llegar a la meta (goalPicks) en el N1 el nivel queda superado y se conservan las estrellas
//   alcanzadas aunque luego salga ponche. Desde el Nivel 2 en adelante, el jugador DEBE cobrar
//   en o por encima de la meta para superar el nivel y conservar estrellas; si sale ponche antes
//   de cobrar, pierde la ronda (stars: 0, passed: false, payout: 0).

import { minesPayout } from './economy.js';
import { hasSecuredTarget } from './levels.js';

export { hasSecuredTarget };

function checkLevel(levelCfg) {
  if (levelCfg?.game !== 'mines') throw new TypeError('Se esperaba un nivel de Zona de Strike');
}

/**
 * Estrellas alcanzadas con `picks` pelotas destapadas en un nivel de Zona de Strike (0–3):
 * 1★ si picks ≥ goalPicks, 2★ si ≥ star2Picks y 3★ si ≥ star3Picks.
 */
export function minesStarsReached(levelCfg, picks) {
  checkLevel(levelCfg);
  if (!Number.isInteger(picks) || picks < 0) throw new RangeError('Pelotas destapadas no válidas');
  if (picks >= levelCfg.star3Picks) return 3;
  if (picks >= levelCfg.star2Picks) return 2;
  if (picks >= levelCfg.goalPicks) return 1;
  return 0;
}

/**
 * Resume una ronda TERMINADA ('busted' | 'cashed' | 'cleared') de un nivel con fichas:
 *   stars  = estrellas alcanzadas (por alcance, también si terminó en ponche);
 *   passed = stars ≥ 1 (llegó a la meta);
 *   payout = minesPayout(entrada, pelotas, ponches) si cobró o limpió el tablero; 0 si ponchó.
 * `entry` es la entrada nominal del nivel (entryCost). La práctica no se acepta aquí.
 */
export function minesRoundResult(levelCfg, round, entry) {
  checkLevel(levelCfg);
  if (round?.kind === 'practice' || !round?.board) throw new TypeError('minesRoundResult solo acepta rondas con fichas (startRound)');
  if (round.m !== levelCfg.strikes) throw new RangeError(`El tablero tiene ${round.m} ponches y el N${levelCfg.level} tiene ${levelCfg.strikes}`);
  const { status, picks } = round;
  if (status === 'playing') throw new Error('La ronda no ha terminado');
  if (status !== 'busted' && status !== 'cashed' && status !== 'cleared') throw new Error(`Estado de ronda desconocido: ${status}`);
  if (!Number.isInteger(entry) || entry < 0) throw new RangeError('La entrada debe ser un entero ≥ 0');
  const busted = status === 'busted';
  const secured = hasSecuredTarget(levelCfg.level);
  const stars = busted && !secured ? 0 : minesStarsReached(levelCfg, picks);
  const payout = busted ? 0 : minesPayout(entry, picks, round.m, { factor: round.factor, n: round.board.size });
  return Object.freeze({ stars, passed: stars >= 1, payout });
}
