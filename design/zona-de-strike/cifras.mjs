// cifras.mjs — Recalcula TODAS las cifras de ejemplo de la maqueta design/zona-de-strike/index.html
// con las reglas reales de src/rules/ (solo lectura; Balance v1.2). Uso: node design/zona-de-strike/cifras.mjs
// Si alguna cifra impresa aquí no coincide con la maqueta, la maqueta está mal.
//
// Historia de ejemplo (jugador nuevo):
//   práctica (gratis, no paga, no da estrellas ni supera el N1) → N1 real (entrada 20, cobra en la meta)
//   → N2 (llega a la meta y luego sale ponche) → N3 (cobra con 7 pelotas, 2★) → lobby: "¡Nuevo! Misiones".
import { MINES_LEVELS } from '../../src/rules/levels.js';
import { entryCost, attemptCharge, minesPayout, newStarRewards, dailyMissions, ECONOMY } from '../../src/rules/economy.js';
import { multiplier, displayMultiplier, survivalProbability } from '../../src/rules/mines.js';
import { MINES_PRACTICE } from '../../src/rules/mines-practice.js';
import { minesStarsReached } from '../../src/rules/mines-result.js';

const pct = (x) => `${(x * 100).toFixed(2).replace('.', ',')} %`;
const mult = (k, m) => `×${displayMultiplier(multiplier(k, m)).toFixed(2).replace('.', ',')}`;
const next = (k, m) => `${pct((25 - m - k) / (25 - k))} (${25 - m - k} de ${25 - k})`;
const miles = (n) => n.toLocaleString('es-VE');
const filas = [];
const dato = (pantalla, que, valor, fuente) => filas.push({ pantalla, que, valor: String(valor), fuente });

const [N1, N2, N3, N4] = MINES_LEVELS;
const e1 = entryCost(N1), e2 = entryCost(N2), e3 = entryCost(N3);
let saldo = ECONOMY.startingBalance;
dato('i1', 'Saldo inicial', miles(saldo), 'ECONOMY.startingBalance');

// ---- a, a2, b, b2) Práctica guiada (src/rules/mines-practice.js) ---------------------------------
dato('a', 'Práctica: entrada / fichas que paga / estrellas / XP', `${MINES_PRACTICE.entry} / ${MINES_PRACTICE.payout} / ${MINES_PRACTICE.stars} / ${MINES_PRACTICE.xp}`, 'MINES_PRACTICE.entry / .payout / .stars / .xp');
dato('a', 'Práctica: ponches y meta', `${MINES_PRACTICE.strikes} ponche · ${MINES_PRACTICE.goalPicks} pelotas`, 'MINES_PRACTICE.strikes / .goalPicks');
dato('a', 'Aviso (toques garantizados)', `${MINES_PRACTICE.guaranteedPicks} — «${MINES_PRACTICE.rule}»`, 'MINES_PRACTICE.guaranteedPicks / .rule');
// "Si cobras ahora" en la práctica = la cifra que tendría el N1 (PROVISIONAL, no se paga)
dato('a2', '«Fichas de práctica» con 1 pelota (no se pagan)', minesPayout(e1, 1, MINES_PRACTICE.strikes), `minesPayout(entryCost(N1)=${e1}, 1, ${MINES_PRACTICE.strikes})`);
dato('b', '«Fichas de práctica» con 3 pelotas (no se pagan)', minesPayout(e1, 3, MINES_PRACTICE.strikes), `minesPayout(${e1}, 3, ${MINES_PRACTICE.strikes})`);
dato('b2', 'Saldo al terminar la práctica (no cambia)', miles(saldo), `saldo + MINES_PRACTICE.payout (${MINES_PRACTICE.payout})`);

// ---- N1 real (fuera de pantalla): paga entrada desde el primer intento y cobra en la meta --------
const cargoN1 = attemptCharge(N1);
const pagoN1 = minesPayout(e1, N1.goalPicks, N1.strikes);
const estN1 = newStarRewards(e1, 0, minesStarsReached(N1, N1.goalPicks));
saldo += -cargoN1 + pagoN1 + estN1.fichas;
dato('(N1)', 'N1 real: entrada, cobro en la meta y 1★ nueva', `−${cargoN1} +${pagoN1} +${estN1.fichas} → ${miles(saldo)}`, `attemptCharge(N1), minesPayout(${e1}, ${N1.goalPicks}, ${N1.strikes}), newStarRewards`);

// ---- c, d, e, g) Nivel 2 ------------------------------------------------------------------------
saldo -= attemptCharge(N2);
dato('c', 'Saldo tras pagar la entrada del N2 (no se ve durante la ronda, S-01)', miles(saldo), `− attemptCharge(N2) = ${attemptCharge(N2)}`);
dato('c', 'Si cobras ahora (2 pelotas)', minesPayout(e2, 2, N2.strikes), `minesPayout(${e2}, 2, ${N2.strikes})`);
dato('c', 'Barra de meta', `2 de ${N2.goalPicks} pelotas`, 'MINES_LEVELS[1].goalPicks');
dato('d', 'Si cobras ahora (4 pelotas = meta)', minesPayout(e2, 4, N2.strikes), `minesPayout(${e2}, 4, ${N2.strikes})`);
dato('d', 'Estrellas alcanzadas con 4 pelotas', minesStarsReached(N2, 4), 'minesStarsReached(N2, 4)');
dato('d', 'Barra de la siguiente estrella', `4 de ${N2.star2Picks} pelotas`, 'MINES_LEVELS[1].star2Picks');
dato('e', 'Fichas de la ronda que se pierden (ponche tras 5 pelotas)', minesPayout(e2, 5, N2.strikes), `minesPayout(${e2}, 5, ${N2.strikes}); minesRoundResult → payout 0`);
const estN2 = newStarRewards(e2, 0, minesStarsReached(N2, 5));
saldo += estN2.fichas;
dato('e', 'Estrella que se queda / premio por estrella nueva', `${minesStarsReached(N2, 5)}★ / +${estN2.fichas}`, 'minesStarsReached(N2, 5); newStarRewards — se paga hoy: PENDIENTE del Director');
dato('e', 'Saldo en la cabecera de Resultados', miles(saldo), 'saldo + estrella nueva [PENDIENTE]');
// g) Panel en el estado de c
dato('g', 'Casillas tapadas / próximo toque', next(2, N2.strikes), '(25 − m − k) / (25 − k)');
dato('g', 'Multiplicador actual', mult(2, N2.strikes), 'displayMultiplier(multiplier(2, 1))');
dato('g', 'Superar el nivel (llegar a la meta) / 2★ / 3★', `${pct(N2.passProbability)} / ${pct(N2.star2Probability)} / ${pct(N2.star3Probability)}`, 'passProbability / star2Probability / star3Probability');
for (const k of [1, 2, 3, 4, N2.star2Picks, N2.star3Picks]) {
  dato('g', `Tabla: ${k} pelotas`, `${minesPayout(e2, k, N2.strikes)} fichas · ${mult(k, N2.strikes)} · ${pct(survivalProbability(k, N2.strikes))}`, `minesPayout / multiplier / survivalProbability(${k}, 1)`);
}

// ---- f) Nivel 3: cobra con 7 pelotas ------------------------------------------------------------
saldo -= attemptCharge(N3);
const pagoN3 = minesPayout(e3, 7, N3.strikes);
const estrellasN3 = minesStarsReached(N3, 7);
const estN3 = newStarRewards(e3, 0, estrellasN3);
dato('f', 'Cobro con 7 pelotas', pagoN3, `minesPayout(${e3}, 7, ${N3.strikes})`);
dato('f', 'Estrellas alcanzadas / premio por estrellas nuevas', `${estrellasN3}★ / +${estN3.fichas}`, `minesStarsReached(N3, 7); newStarRewards(${e3}, 0, ${estrellasN3})`);
saldo += pagoN3 + estN3.fichas;
dato('f', 'Saldo en la cabecera de Resultados', miles(saldo), `− ${attemptCharge(N3)} + ${pagoN3} + ${estN3.fichas}`);
dato('f', 'Pelotas de la 3★', N3.star3Picks, 'MINES_LEVELS[2].star3Picks');

// ---- h, i2) Mapa y lobby ------------------------------------------------------------------------
dato('h', 'Estrellas totales', `${estN1.newStars + minesStarsReached(N2, 5) + estrellasN3} de ${MINES_LEVELS.length * 3}`, 'N1 1★ + N2 1★ + N3 2★');
dato('h', 'N4 (abierto)', `${N4.strikes} ponche · meta ${N4.goalPicks} pelotas · entrada ${entryCost(N4)}`, 'MINES_LEVELS[3]');
for (const t of ['novato', 'doble-a', 'triple-a', 'grandes-ligas']) dato('h', `Entrada ${t}`, ECONOMY.entryCost.mines[t], 'ECONOMY.entryCost.mines');
for (const m of dailyMissions('2026-11-26')) dato('i2', `Misión: ${m.text}`, `+${m.fichas} fichas`, "dailyMissions('2026-11-26')");

console.table(filas);
