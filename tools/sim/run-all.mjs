// run-all.mjs — Ejecuta todas las simulaciones de balance, verifica los criterios y escribe
// tools/sim/out/results.json (datos) y tools/sim/out/tables.md (tablas para BALANCE.md).
// Uso: npm run sim                                   (100.000 rondas por nivel, 1.000 jugadores por perfil)
//      node tools/sim/run-all.mjs --rounds=20000 --players=200 --no-write   (prueba rápida)
// Determinista: misma semilla y mismas tablas → mismos resultados y misma huella SHA-256.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pacingProblems, ROLE_LABELS, DERBY_LEVELS, hasSecuredTarget } from '../../src/rules/levels.js';
import { totalXpToReach, ECONOMY, RANKS, RANKING, envelopeExpectedEntryMultiple } from '../../src/rules/economy.js';
import { multiplier } from '../../src/rules/mines.js';
import { floorMultiplier } from '../../src/rules/towers.js';
import { simulateMines } from './sim-mines.mjs';
import { simulateTowers, simulatePractice } from './sim-towers.mjs';
import { simulateDerby } from './sim-derby.mjs';
import { simulateEconomy } from './sim-economy.mjs';
import { PROFILE_ORDER } from '../../src/rules/derby-players.js';
import { MASTER_SEED, TOLERANCE_PP, SECONDS_PER_OUT_PITCH, SECONDS_PER_HOME_RUN, parseArgs, pct, pp, num, mult, mdTable, textTable, standardError } from './lib.mjs';

const args = parseArgs();
const here = dirname(fileURLToPath(import.meta.url));
const t0 = Date.now();
const log = (s = '') => process.stdout.write(`${s}\n`);
const tierName = { novato: 'Novato', 'doble-a': 'Doble A', 'triple-a': 'Triple A', 'grandes-ligas': 'Grandes Ligas' };
const towerTierName = { facil: 'Fácil', medio: 'Medio', dificil: 'Difícil', experto: 'Experto', maestro: 'Maestro' };
const q3 = (q, d = 0) => `${num(q.p10, d)} / ${num(q.p50, d)} / ${num(q.p90, d)}`;
const FEATURE_LABELS = { playerLevel: 'Nivel de jugador', missions: 'Misiones', streak: 'Racha', ranking: 'Ranking' };
const unlockCell = (u) => (u.day ? `día ${num(u.day.p50, 0)} · ronda ${num(u.round.p50, 0)} (P90: día ${num(u.day.p90, 0)}) · ${pct(u.share, 0)}` : 'nunca');
const effCell = (e) => `${num(e.attempts, 1)} · ${num(e.analyticEffective, 3)}`;
const TIER_ORDER = ['novato', 'doble-a', 'triple-a', 'grandes-ligas'];
const mean = (xs) => xs.reduce((a, x) => a + x, 0) / xs.length;

log(`Simulación de balance — semilla "${MASTER_SEED}", ${args.rounds.toLocaleString('es-VE')} rondas por nivel, economía: ${args.players} jugadores × ${args.days} días por perfil`);
log(`Tolerancia simulado vs analítico: ±${num(TOLERANCE_PP, 1)} pp (error estándar máx., p = 0,5: ${num(standardError(0.5, args.rounds) * 100, 3)} pp)`);
log();

// --- Simulaciones -----------------------------------------------------------------------------
const timed = (fn) => { const s = Date.now(); const r = fn(); return [r, Date.now() - s]; };
const [mines, tMines] = timed(() => simulateMines(args.rounds));
const [towers, tTowers] = timed(() => simulateTowers(args.rounds));
const practice = simulatePractice(args.rounds);
const [derby, tDerby] = timed(() => simulateDerby(args.rounds));
const [economy, tEconomy] = timed(() => simulateEconomy(args.days, MASTER_SEED, args.players));

// --- Verificaciones -----------------------------------------------------------------------------
const checks = [];
const check = (name, pass, detail = '') => checks.push({ name, pass, detail });
const maxAbs = (rs) => num(Math.max(...rs.map((r) => Math.abs(r.diff))) * 100, 3);

check('Zona de Strike: simulado = analítico C(25−m,k)/C(25,k) (±0,5 pp) en los 30 niveles', mines.every((r) => r.withinTolerance), `máx. |dif| = ${maxAbs(mines)} pp`);
check('Subida al Palco: simulado = p^F (±0,5 pp) en los 25 niveles', towers.every((r) => r.withinTolerance), `máx. |dif| = ${maxAbs(towers)} pp`);
const derbyAll = PROFILE_ORDER.flatMap((p) => derby.byProfile[p]);
check('Derby: simulado = modelo de binomial negativa (±0,5 pp) en 30 niveles × 3 perfiles', derbyAll.every((r) => r.withinTolerance), `máx. |dif| = ${maxAbs(derbyAll)} pp`);

// El ritmo se comprueba sobre la curva SIMULADA (D-36/D-37: N1 en 55–65 % ± tolerancia).
const pacing = [
  ['Zona de Strike', pacingProblems(mines.map((r) => r.simPass), { teachMin: 0.55 - TOLERANCE_PP / 100, teachMax: 0.65 + TOLERANCE_PP / 100 })],
  ['Subida al Palco', pacingProblems(towers.map((r) => r.simPass), { teachMin: 0.55 - TOLERANCE_PP / 100, teachMax: 0.65 + TOLERANCE_PP / 100 })],
  ['Derby, perfil promedio', pacingProblems(derby.byProfile.promedio.map((r) => r.simPass), { teachMin: 0.55 - TOLERANCE_PP / 100, teachMax: 0.65 + TOLERANCE_PP / 100 })],
];
for (const [name, problems] of pacing) check(`Ritmo en dientes de sierra — ${name}`, problems.length === 0, problems.join('; '));
check('Zona de Strike (D-36): sin metas de 1 toque (goalPicks ≥ 2 en los 30 niveles)',
  mines.every((r) => r.goalPicks >= 2), `mín. goalPicks = ${Math.min(...mines.map((r) => r.goalPicks))}`);
check('Subida al Palco (D-36): sin torres Meta = Piso 1 (goalFloor ≥ 2 en los 25 niveles)',
  towers.every((r) => r.goalFloor >= 2), `mín. goalFloor = ${Math.min(...towers.map((r) => r.goalFloor))}`);
check('Derby: experto > promedio > novato en todos los niveles (la habilidad se premia)',
  derby.levels.every((l) => l.experto.simPass > l.promedio.simPass && l.promedio.simPass > l.novato.simPass));
check('Derby (D-37): el perfil promedio supera el N1 en ~55–65 % y el experto no domina al 100 % en N1–N6',
  derby.byProfile.promedio[0].simPass >= 0.545 && derby.byProfile.promedio[0].simPass <= 0.655
  && derby.levels.slice(0, 6).every((l) => l.experto.simPass < 0.99),
  `N1 prom ${pct(derby.byProfile.promedio[0].simPass)}; N1–N6 exp máx ${pct(Math.max(...derby.levels.slice(0, 6).map((l) => l.experto.simPass)))}`);

// D-36: meta asegurada solo en N1; N2–N30 exigen cobrar para superar el nivel.
check('Zona de Strike (D-36): apuntando a 3★, N1 pasa con P(meta) y N2–N30 exigen cobro P(3★) (±0,5 pp)',
  mines.every((r) => {
    const expected = hasSecuredTarget(r.level) ? r.analyticPass : r.analyticStar3;
    return Math.abs(r.simPassAim3 - expected) * 100 <= TOLERANCE_PP;
  }),
  `máx. |dif| = ${num(Math.max(...mines.map((r) => Math.abs(r.simPassAim3 - (hasSecuredTarget(r.level) ? r.analyticPass : r.analyticStar3)))) * 100, 3)} pp`);
const starDiffs = mines.flatMap((r) => r.effective.map((e) => Math.abs(e.simStarReturn - e.analyticStarReturn)));
check('Zona de Strike (D-26): recompensa de estrellas por intento = P(estrella) × recompensa publicada (±0,01 × entrada) en 30 niveles × 3 objetivos',
  starDiffs.every((d) => d <= 0.01), `máx. |dif| = ${num(Math.max(...starDiffs), 4)} × entrada`);
check('Zona de Strike: la recompensa total de estrellas de cada nivel sigue siendo 2 × la entrada (no se infla con D-26)',
  mines.every((r) => r.starStock === 2 * r.entry), `${mines.map((r) => r.starStock / r.entry).every((x) => x === 2) ? '2 × entrada en los 30 niveles' : 'distinta'}`);

// D-31 / D-32: Subida al Palco con estrellas por alcance y práctica guiada.
const tStar = (r, k) => Math.abs(r['sim' + k] - r['analytic' + k]) * 100;
check('Subida al Palco (D-32): estrellas por alcance — P(2★) y P(3★) simuladas = p^piso (±0,5 pp) en los 25 niveles',
  towers.every((r) => tStar(r, 'Star2') <= TOLERANCE_PP && tStar(r, 'Star3') <= TOLERANCE_PP),
  `máx. |dif| = ${num(Math.max(...towers.flatMap((r) => [tStar(r, 'Star2'), tStar(r, 'Star3')])), 3)} pp`);
check('Subida al Palco (D-32): la práctica siempre llega a la bandera (piso 2)', practice.alwaysReachesGoal && practice.trapOnPick === 0,
  `${args.rounds.toLocaleString('es-VE')} prácticas; ujier en el puesto elegido: ${practice.trapOnPick}`);
check('Subida al Palco (D-32): práctica, P(libre en el piso 3) = 0,75 (±0,5 pp)', Math.abs(practice.floor3Diff) * 100 <= TOLERANCE_PP,
  `${pct(practice.simFloor3Free, 2)} (${pp(practice.floor3Diff)} pp)`);
check('Subida al Palco (D-32): práctica, el ujier de los pisos 1 y 2 es uniforme entre los puestos no elegidos (1/3 ± 0,5 pp)', practice.uniformDev * 100 <= TOLERANCE_PP,
  `piso 1: ${practice.rank[0].map((x) => pct(x, 2)).join(' / ')}; piso 2: ${practice.rank[1].map((x) => pct(x, 2)).join(' / ')}`);

const rtpMines = mines.map((r) => r.simRtpAtGoal);
const rtpTowers = towers.map((r) => r.simRtpAtGoal);
const rtpDerby = derby.byProfile.promedio.map((r) => r.simReturn);
const range = (xs) => `${num(Math.min(...xs), 3)}–${num(Math.max(...xs), 3)}`;
const inBand = (xs, lo, hi) => xs.every((x) => x >= lo && x <= hi);
check('Retorno jugando hasta la meta (fórmula) = 0,97 ± 0,03 (Mines y Towers)', inBand(rtpMines, 0.94, 1.0) && inBand(rtpTowers, 0.94, 1.0),
  `Mines ${range(rtpMines)}; Towers ${range(rtpTowers)}`);
const fichasMines = mines.map((r) => r.simReturnFichas);
const fichasTowers = towers.map((r) => r.simReturnFichas);
check('Pago truncado: el retorno en fichas nunca supera al de la fórmula (Mines y Towers)',
  mines.every((r) => r.goalFichas <= r.entry * multiplier(r.goalPicks, r.strikes) + 1e-9 && r.simReturnFichas <= r.simRtpAtGoal + 1e-12)
  && towers.every((r) => r.goalFichas <= r.entry * floorMultiplier(r.goalFloor, r.width, r.traps) + 1e-9 && r.simReturnFichas <= r.simRtpAtGoal + 1e-12),
  `retorno en fichas: Mines ${range(fichasMines)}; Towers ${range(fichasTowers)}`);
check('Derby: retorno del perfil promedio (jonrones + sobres) entre 0,96 y 0,98', inBand(rtpDerby, 0.96, 0.98), range(rtpDerby));
const secs = derby.byProfile.promedio.map((r) => r.avgSeconds);
check('Derby (D-37): ronda de 4 outs del perfil promedio ≈ 17–27 s', inBand(secs, 16, 28),
  `${num(Math.min(...secs), 1)}–${num(Math.max(...secs), 1)} s con ${num(SECONDS_PER_OUT_PITCH, 1)} s por out y ${num(SECONDS_PER_HOME_RUN, 1)} s por jonrón`);
check('Ranking (D-39): unificado a 16 rivales semanales', RANKING.rivals === 16, `${RANKING.rivals} rivales`);

for (const e of economy) {
  check(`Economía ${e.name}: ningún jugador bloqueado sin poder jugar (${e.players} jugadores)`, e.blockedTotal === 0,
    `jugadores que usaron la recarga gratis: ${e.playersNeedingRecharge}; máx. recargas de uno: ${e.maxRechargesOnePlayer}`);
  check(`Economía ${e.name}: saldo mediano del día 30 ≤ 15 días de su propio gasto`, e.daysOfPlayCovered.p50 <= 15, `${num(e.daysOfPlayCovered.p50, 1)} días`);
  check(`Economía ${e.name}: crecimiento mediano de los últimos 10 días jugados ≤ 50 % del gasto diario`,
    e.growthPerPlayedDay.p50 <= 0.5 * e.spendPerPlayedDay.p50, `${num(e.growthPerPlayedDay.p50, 0)} vs ${num(e.spendPerPlayedDay.p50, 0)} fichas/día`);
}

// --- Salida en consola ------------------------------------------------------------------------
log('ZONA DE STRIKE (jugando hasta la meta)');
log(textTable(['N', 'Rol', 'Ponches', 'Meta', 'Analítica', 'Simulada', 'Dif (pp)', '2★ sim', '3★ sim', 'Retorno', 'Supera ap. 3★', 'Efectivo meta/2★/3★'],
  mines.map((r) => [r.level, ROLE_LABELS[r.role], r.strikes, r.goal.type === 'picks' ? `${r.goalPicks} pelotas` : mult(r.goalMultiplier),
    pct(r.analyticPass, 2), pct(r.simPass, 2), pp(r.diff), pct(r.simStar2), pct(r.simStar3), num(r.simRtpAtGoal, 3), pct(r.simPassAim3, 2),
    r.effective.map((e) => num(e.analyticEffective, 3)).join(' / ')])));
log();
log('SUBIDA AL PALCO (meta = piso F)');
log(textTable(['N', 'Estadio', 'Torre', 'Tramo', 'Meta', 'p^F', 'Simulada', 'Dif (pp)', '2★ sim', '3★ sim', 'Retorno'],
  towers.map((r) => [r.level, r.stadium, r.isBossTower ? '5 (jefe)' : r.tower, towerTierName[r.tier], `piso ${r.goalFloor}`,
    pct(r.analyticPass, 2), pct(r.simPass, 2), pp(r.diff), pct(r.simStar2), pct(r.simStar3), num(r.simRtpAtGoal, 3)])));
log();
log('DERBY DE JONRONES (% de superación simulado; modelo = binomial negativa)');
log(textTable(['N', 'Rol', 'Ventana', 'Meta (1★/2★/3★)', 'Novato', 'Promedio', 'Modelo prom.', 'Dif (pp)', 'Experto', 'Lanz. prom.', 'Seg. prom.', 'Sobre prom.', 'Retorno prom.'],
  derby.levels.map((l) => [l.level, ROLE_LABELS[l.role], `${l.perfectWindowMs} ms`, `${l.goalHomeRuns}/${l.star2HomeRuns}/${l.star3HomeRuns} HR`,
    pct(l.novato.simPass), pct(l.promedio.simPass, 2), pct(l.promedio.modelPass, 2), pp(l.promedio.diff), pct(l.experto.simPass),
    num(l.promedio.avgPitches, 1), num(l.promedio.avgSeconds, 1), pct(l.promedio.envelopeRate), num(l.promedio.simReturn, 3)])));
log();
log(`ECONOMÍA (${args.players} jugadores por perfil, ${args.days} días; valores P10 / mediana / P90)`);
log(textTable(['Jugador', 'Derby', 'Días jugados', 'Saldo día 30', 'Días de gasto en saldo', 'Nivel día 30', 'Puesto semanal', 'Recarga usada', 'Bloqueos', 'Campaña completa (día mediano)'],
  economy.map((e) => [e.name, e.skill, q3(e.daysPlayed), q3(e.finalBalance), q3(e.daysOfPlayCovered, 1), q3(e.finalLevel), q3(e.rankingPosition),
    `${e.playersNeedingRecharge}/${e.players}`, e.blockedTotal, `${pct(e.campaignDoneShare, 0)} (${e.campaignDoneDayMedian ?? '—'})`])));
log();
log('DESBLOQUEO PROGRESIVO (D-25): día y ronda con fichas en que aparece cada función (mediana; P90 del día; % que la desbloquea en 30 días)');
log(textTable(['Jugador', ...Object.values(FEATURE_LABELS)], economy.map((e) => [e.name, ...Object.keys(FEATURE_LABELS).map((id) => unlockCell(e.unlocks[id]))])));
log();
log('VERIFICACIONES');
for (const c of checks) log(`  [${c.pass ? 'OK' : 'FALLA'}] ${c.name}${c.detail ? ` — ${c.detail}` : ''}`);
const failed = checks.filter((c) => !c.pass);

// --- Resultados y huella ----------------------------------------------------------------------
const results = {
  seed: MASTER_SEED, rounds: args.rounds, days: args.days, players: args.players,
  mines, towers, practice, derby: derby.levels,
  economy: economy.map(({ example, ...rest }) => ({ ...rest, exampleDays: example.days })),
  checks,
};
const json = JSON.stringify(results, null, 1);
const digest = createHash('sha256').update(json).digest('hex');
log();
log(`Huella SHA-256 de los resultados: ${digest}`);
log(`Tiempo: Mines ${tMines} ms · Towers ${tTowers} ms · Derby ${tDerby} ms · Economía ${tEconomy} ms · total ${Date.now() - t0} ms`);
const balanceDoc = join(here, '..', '..', 'docs', 'balance', 'BALANCE.md');
const docInSync = existsSync(balanceDoc) && readFileSync(balanceDoc, 'utf8').includes(digest);
log(`docs/balance/BALANCE.md documenta esta huella: ${docInSync ? 'sí' : 'NO (actualiza las tablas con tools/sim/out/tables.md)'}`);
log(failed.length === 0 ? `RESULTADO: ${checks.length}/${checks.length} verificaciones OK` : `RESULTADO: ${failed.length} de ${checks.length} verificaciones FALLAN`);

// --- Tablas Markdown para BALANCE.md -----------------------------------------------------------
if (args.write) {
  const out = join(here, 'out');
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'results.json'), json);
  const md = [];
  md.push(`<!-- Generado por tools/sim/run-all.mjs — semilla "${MASTER_SEED}", ${args.rounds} rondas/nivel, ${args.players} jugadores/perfil — SHA-256 ${digest} -->`);
  md.push('### Zona de Strike');
  md.push(mdTable(['N', 'Tramo', 'Rol', 'Entrada', 'Ponches', 'Meta', 'Mult. meta', 'Cobro en la meta', '2★ (pelotas · mult.)', '3★ (pelotas · mult.)', 'Mult. máx. tablero', 'P analítica', 'P simulada', 'Dif (pp)', '2★ sim', '3★ sim'],
    mines.map((r) => [r.level, tierName[r.tier], ROLE_LABELS[r.role], r.entry, r.strikes, r.goal.type === 'picks' ? `Destapa ${r.goalPicks} pelotas` : `Cobra con ${mult(r.goalMultiplier)} (${r.goalPicks} ${r.goalPicks === 1 ? 'pelota' : 'pelotas'})`,
      mult(r.goalMultiplier), `${r.goalFichas} fichas`, `${r.star2Picks} · ${mult(r.star2Multiplier)}`, `${r.star3Picks} · ${mult(r.star3Multiplier)}`, mult(r.maxMultiplier),
      pct(r.analyticPass, 2), pct(r.simPass, 2), pp(r.diff), pct(r.simStar2, 2), pct(r.simStar3, 2)])));
  md.push('### Zona de Strike — retorno efectivo con la recompensa de estrellas (D-24, D-26)');
  md.push(mdTable(['N', 'Tramo', 'Entrada', 'Estrellas del nivel (fichas)', 'Superar apuntando a la 3★: antes → ahora', 'Hasta la meta (intentos · retorno)', 'Hasta 2★ (intentos · retorno)', 'Hasta 3★ (intentos · retorno)', 'Simulado (meta · 2★ · 3★)', 'Estrellas por intento sim (meta · 2★ · 3★)'],
    mines.map((r) => [r.level, tierName[r.tier], r.entry, r.starStock, `${pct(r.simStar3, 2)} → ${pct(r.simPassAim3, 2)}`,
      effCell(r.effective[0]), effCell(r.effective[1]), effCell(r.effective[2]),
      r.effective.map((e) => num(e.simEffective, 3)).join(' · '), r.effective.map((e) => num(e.simStarReturn, 3)).join(' · ')])));
  md.push('### Zona de Strike — retorno efectivo por tramo (media de los niveles; mín–máx)');
  md.push(mdTable(['Tramo', 'Niveles', 'Entrada', 'Retorno de las rondas (hasta la meta)', 'Efectivo hasta la meta', 'Efectivo hasta 2★', 'Efectivo hasta 3★'],
    TIER_ORDER.map((t) => {
      const rs = mines.filter((r) => r.tier === t);
      const band = (f) => `${num(mean(rs.map(f)), 3)} (${num(Math.min(...rs.map(f)), 3)}–${num(Math.max(...rs.map(f)), 3)})`;
      return [tierName[t], `${rs[0].level}–${rs.at(-1).level}`, rs[0].entry, band((r) => r.effective[0].analyticRoundReturn),
        band((r) => r.effective[0].analyticEffective), band((r) => r.effective[1].analyticEffective), band((r) => r.effective[2].analyticEffective)];
    })));
  md.push('### Subida al Palco');
  md.push(mdTable(['N', 'Estadio', 'Torre', 'Rol', 'Entrada', 'Tramo (W/T)', 'p piso', 'Pisos', 'Meta', 'Mult. meta', 'Cobro en la meta', '2★ (piso · mult.)', '3★ (piso · mult.)', 'Mult. cima', 'p^F analítica', 'Simulada', 'Dif (pp)', '2★ sim', '3★ sim'],
    towers.map((r) => [r.level, `${r.stadium} · ${r.stadiumName}`, r.isBossTower ? `5 (jefe: ${r.bossTowerName})` : r.tower, ROLE_LABELS[r.role], r.entry, `${towerTierName[r.tier]} (${r.width}/${r.traps})`,
      pct(r.floorProbability, 1), r.floors, `Piso ${r.goalFloor}`, mult(r.goalMultiplier), `${r.goalFichas} fichas`, `${r.star2Floor} · ${mult(r.star2Multiplier)}`, `${r.star3Floor} · ${mult(r.star3Multiplier)}`,
      mult(r.topMultiplier), pct(r.analyticPass, 2), pct(r.simPass, 2), pp(r.diff), pct(r.simStar2, 2), pct(r.simStar3, 2)])));
  md.push('### Derby de Jonrones — configuración');
  md.push(mdTable(['N', 'Tramo', 'Rol', 'Entrada', 'Ventana perfecta', 'Velocidad base (mph)', 'Lanzamientos (pesos)', 'Meta 1★', '2★', '3★ (fin de ronda)', 'Valor del jonrón (× entrada)', 'Umbral del sobre'],
    derby.levels.map((l) => [l.level, tierName[l.tier], ROLE_LABELS[l.role], l.promedio.rounds ? ECONOMY.entryCost.derby[l.tier] : '', `${l.perfectWindowMs} ms`, `${l.mphRange[0]}–${l.mphRange[1]}`,
      Object.entries(l.pitchMix).filter(([, w]) => w > 0).map(([k, w]) => `${k} ${w}`).join(', '),
      `${l.goalHomeRuns} HR`, `${l.star2HomeRuns} HR`, `${l.star3HomeRuns} HR`, `×${num(DERBY_LEVELS[l.level - 1].homeRunValue, 3)}`, `${l.envelopeScore.toLocaleString('es-VE')} ft`])));
  md.push('### Derby de Jonrones — superación por perfil');
  md.push(mdTable(['N', 'Rol', 'Novato sim', 'Promedio modelo', 'Promedio sim', 'Dif (pp)', 'Experto sim', 'Prom. 2★ sim', 'Prom. 3★ sim', 'Lanzamientos (nov · prom · exp)', 'Segundos (nov · prom · exp)', 'Sobre (nov · prom · exp)', 'Retorno (nov · prom · exp)'],
    derby.levels.map((l) => [l.level, ROLE_LABELS[l.role], pct(l.novato.simPass), pct(l.promedio.modelPass, 2), pct(l.promedio.simPass, 2), pp(l.promedio.diff),
      pct(l.experto.simPass), pct(l.promedio.simStar2), pct(l.promedio.simStar3),
      `${num(l.novato.avgPitches, 1)} · ${num(l.promedio.avgPitches, 1)} · ${num(l.experto.avgPitches, 1)}`,
      `${num(l.novato.avgSeconds, 0)} · ${num(l.promedio.avgSeconds, 0)} · ${num(l.experto.avgSeconds, 0)}`,
      `${pct(l.novato.envelopeRate, 0)} · ${pct(l.promedio.envelopeRate, 0)} · ${pct(l.experto.envelopeRate, 0)}`,
      `${num(l.novato.simReturn, 2)} · ${num(l.promedio.simReturn, 2)} · ${num(l.experto.simReturn, 2)}`])));
  md.push('### Curva de dificultad (% de superación simulado)');
  md.push(mdTable(['N', 'Rol', 'Zona de Strike', 'Subida al Palco', 'Derby novato', 'Derby promedio', 'Derby experto'],
    mines.map((r, i) => [r.level, ROLE_LABELS[r.role], pct(r.simPass), towers[i] ? pct(towers[i].simPass) : '—',
      pct(derby.levels[i].novato.simPass), pct(derby.levels[i].promedio.simPass), pct(derby.levels[i].experto.simPass)])));
  md.push(`### Economía (${args.players} jugadores por perfil, ${args.days} días; P10 / mediana / P90)`);
  md.push(mdTable(['Jugador', 'Comportamiento', 'Días jugados', 'Saldo día 30', 'Días de gasto en saldo', 'Crec. últimos 10 días jugados', 'Gasto por día jugado', 'Nivel día 30', 'Estrellas', 'Recarga usada', 'Bloqueos', 'Campaña completa'],
    economy.map((e) => [e.name, `${e.config.sessions} ses. × ${e.config.roundsPerSession} rondas; juega el ${pct(e.config.playProbability, 0)} de los días; Derby ${e.skill}; busca ${e.config.aim.frontier}★ en nivel nuevo y ${e.config.aim.replay}★ al repetir`,
      q3(e.daysPlayed), q3(e.finalBalance), q3(e.daysOfPlayCovered, 1), q3(e.growthPerPlayedDay), q3(e.spendPerPlayedDay), q3(e.finalLevel), q3(e.stars),
      `${e.playersNeedingRecharge} de ${e.players} (máx. ${e.maxRechargesOnePlayer})`, e.blockedTotal,
      `${pct(e.campaignDoneShare, 0)}${e.campaignDoneDayMedian ? ` (día mediano ${e.campaignDoneDayMedian})` : ''}`])));
  md.push('### Economía — flujo medio de fichas por jugador (30 días)');
  md.push(mdTable(['Jugador', 'Entradas pagadas', 'Premios de rondas', 'Fichas de sobres', 'Retorno de rondas (+ sobres)', 'Bono diario + racha', 'Misiones diarias', 'Misión semanal', 'Estrellas nuevas', 'Subidas de nivel', 'Ranking semanal', 'Recargas gratis', 'Ahorro del tutorial'],
    economy.map((e) => { const a = e.avgTotals; return [e.name, num(a.entries, 0), num(a.payouts, 0), num(a.envelopeFichas, 0), num((a.payouts + a.envelopeFichas) / a.entries, 3), num(a.daily, 0), num(a.missions, 0), num(a.weekly, 0), num(a.starRewards, 0), num(a.levelUps, 0), num(a.ranking, 0), num(a.recharges, 0), num(a.tutorialSaved, 0)]; })));
  md.push('### Economía — Zona de Strike con meta asegurada (D-24, D-26)');
  md.push(mdTable(['Jugador', 'Campaña de Zona de Strike completa (día P10 / mediana / P90)', 'Rondas que superan el nivel y terminan en ponche (media por jugador)', 'Fichas de estrellas pagadas en rondas con ponche (media)', 'Fichas de estrellas nuevas (todas, media)'],
    economy.map((e) => [e.name, e.minesDoneDay ? `${q3(e.minesDoneDay)} (${pct(e.minesDoneShare, 0)})` : `— (${pct(e.minesDoneShare, 0)})`,
      num(e.avgTotals.minesPassesBusted, 1), num(e.avgTotals.minesStarRewardsBusted, 0), num(e.avgTotals.starRewards, 0)])));
  md.push('### Economía — desbloqueo progresivo (D-25): día y ronda con fichas en que aparece cada función');
  md.push(mdTable(['Jugador', ...Object.values(FEATURE_LABELS)],
    economy.map((e) => [e.name, ...Object.keys(FEATURE_LABELS).map((id) => unlockCell(e.unlocks[id]))])));
  md.push(`### Ranking semanal simulado (${RANKING.rivals} rivales + el jugador; 4 semanas completas)`);
  md.push(mdTable(['Jugador', 'Puntos por semana (P10 / mediana / P90)', 'Puesto final (P10 / mediana / P90)', 'Semanas en el 1.er puesto', 'Semanas en el top 10', 'Fichas de ranking (media, 30 días)'],
    economy.map((e) => [e.name, q3(e.rankingWeekPoints), q3(e.rankingPosition), pct(e.rankingTopShare, 1), pct(e.rankingTop10Share, 0), num(e.avgTotals.ranking, 0)])));
  md.push('### Economía — saldo mediano por día (P10–P90 entre paréntesis)');
  md.push(mdTable(['Día', ...economy.map((e) => e.name)],
    economy[0].perDay.map((_, d) => [d + 1, ...economy.map((e) => { const b = e.perDay[d].balance; return `${num(b.p50, 0)} (${num(b.p10, 0)}–${num(b.p90, 0)})`; })])));
  md.push('### Economía — nivel global mediano por día');
  md.push(mdTable(['Día', ...economy.map((e) => e.name)], [1, 2, 3, 7, 14, 21, 30].map((d) => [d, ...economy.map((e) => num(e.perDay[d - 1].level.p50, 0))])));
  md.push(`### XP total para llegar a cada rango\n\n${mdTable(['Rango del jugador', 'Desde el nivel', 'XP total acumulada'], RANKS.map((r) => [r.name, r.from, totalXpToReach(r.from).toLocaleString('es-VE')]))}`);
  md.push(`### Verificaciones\n\n${checks.map((c) => `- [${c.pass ? 'x' : ' '}] ${c.name}${c.detail ? ` — ${c.detail}` : ''}`).join('\n')}`);
  md.push(`Recarga gratis: con saldo < ${ECONOMY.recharge.threshold} se repone a ${ECONOMY.recharge.refillTo}. Fichas esperadas por sobre: ${num(envelopeExpectedEntryMultiple(), 2)} × la entrada.`);
  writeFileSync(join(out, 'tables.md'), `${md.join('\n\n')}\n`);
  log('Escrito: tools/sim/out/results.json y tools/sim/out/tables.md');
}

process.exitCode = failed.length === 0 ? 0 : 1;
