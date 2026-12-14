// towers-result.js — Resultado de una subida de "Subida al Palco" con estrellas por alcance.
// D-31 (meta asegurada): al llegar al piso meta (goalFloor) la torre queda superada pase lo que pase;
//   si después sale el ujier se pierden las fichas de la ronda, pero no la torre.
// D-32: cada estrella alcanzada se queda (2★ en star2Floor y 3★ en star3Floor, aunque luego salga el
//   ujier). Las fichas solo se ganan cobrando (o llegando a la cima, que cobra sola).
// No cambia ninguna probabilidad, multiplicador ni pago publicado: solo dice qué se conserva.

import { towersPayout } from './economy.js';

function checkLevel(levelCfg) {
  if (levelCfg?.game !== 'towers') throw new TypeError('Se esperaba un nivel de Subida al Palco');
}

/** Estrellas alcanzadas habiendo llegado al piso `floor` (0–3): 1★ ≥ goalFloor, 2★ ≥ star2Floor, 3★ ≥ star3Floor. */
export function towersStarsReached(levelCfg, floor) {
  checkLevel(levelCfg);
  if (!Number.isInteger(floor) || floor < 0) throw new RangeError('Piso no válido');
  if (floor >= levelCfg.star3Floor) return 3;
  if (floor >= levelCfg.star2Floor) return 2;
  if (floor >= levelCfg.goalFloor) return 1;
  return 0;
}

/**
 * Resume una subida TERMINADA ('fallen' | 'cashed' | 'top') de un nivel con fichas:
 *   stars  = estrellas alcanzadas (por alcance, también si terminó en ujier);
 *   passed = stars ≥ 1 (llegó a la meta);
 *   payout = towersPayout(entrada, piso, ancho, ujieres) si cobró o llegó a la cima; 0 si cayó.
 * `entry` es la entrada nominal del nivel (entryCost). La práctica no se acepta aquí.
 */
export function towersRoundResult(levelCfg, climb, entry) {
  checkLevel(levelCfg);
  if (climb?.kind === 'practice' || !climb?.tower) throw new TypeError('towersRoundResult solo acepta subidas con fichas (startClimb)');
  const { width, traps, floors } = climb.tower;
  if (width !== levelCfg.width || traps !== levelCfg.traps || floors !== levelCfg.floors) {
    throw new RangeError(`La torre (${width}/${traps}, ${floors} pisos) no corresponde al N${levelCfg.level} (${levelCfg.width}/${levelCfg.traps}, ${levelCfg.floors} pisos)`);
  }
  const { status, floor } = climb;
  if (status === 'playing') throw new Error('La subida no ha terminado');
  if (status !== 'fallen' && status !== 'cashed' && status !== 'top') throw new Error(`Estado de subida desconocido: ${status}`);
  if (!Number.isInteger(entry) || entry < 0) throw new RangeError('La entrada debe ser un entero ≥ 0');
  const stars = towersStarsReached(levelCfg, floor);
  const payout = status === 'fallen' ? 0 : towersPayout(entry, floor, width, traps, { factor: climb.factor });
  return Object.freeze({ stars, passed: stars >= 1, payout });
}
