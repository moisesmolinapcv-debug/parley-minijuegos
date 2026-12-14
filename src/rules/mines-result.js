// mines-result.js — Resultado de una ronda de "Zona de Strike" con estrellas por alcance.
// D-24 (meta asegurada): al llegar a la meta (goalPicks) el nivel queda superado pase lo que pase;
//   si después sale ponche se pierden las fichas de la ronda, pero no el nivel.
// D-26: cada estrella que se alcanza se queda (2★ al llegar a star2Picks y 3★ a star3Picks, aunque
//   luego salga ponche). Las fichas solo se ganan cobrando (o limpiando el tablero).
// No cambia ninguna probabilidad, multiplicador ni pago publicado: solo dice qué se conserva.

import { minesPayout } from './economy.js';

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
  const stars = minesStarsReached(levelCfg, picks);
  const payout = status === 'busted' ? 0 : minesPayout(entry, picks, round.m, { factor: round.factor, n: round.board.size });
  return Object.freeze({ stars, passed: stars >= 1, payout });
}
