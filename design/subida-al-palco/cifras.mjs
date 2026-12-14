// cifras.mjs — TODAS las cifras de la maqueta de Subida al Palco salen de src/rules/ (solo lectura; Balance v1.2).
// Uso: node design/subida-al-palco/cifras.mjs  → imprime la tabla de cifras por pantalla.
// construir.mjs importa este módulo para escribir index.html: la maqueta no lleva ninguna cifra escrita a mano.
//
// Historia de ejemplo (jugador nuevo, saldo inicial):
//   práctica (gratis, "fichas de práctica") → Torre 3 (Fácil, bandera en el piso 2):
//     ronda normal (piso 1) → bandera (piso 2) → ujier en el piso 4 con la torre conservada
//     → otra ronda que cobra en el piso 4 (2★) → otra que llega al palco (3★)
//   → Torre 5 de La Cotufera (jefe, Chispita) superada → "Siguiente estadio".
import { pathToFileURL } from 'node:url';
import { TOWERS_LEVELS, TOWERS_STADIUMS } from '../../src/rules/levels.js';
import { ECONOMY, entryCost, towersPayout, newStarRewards } from '../../src/rules/economy.js';
import { TOWER_TIERS, floorPassProbability, reachProbability, floorMultiplier } from '../../src/rules/towers.js';
import { displayMultiplier } from '../../src/rules/mines.js';
import { TOWERS_PRACTICE, practiceDisplayFichas } from '../../src/rules/towers-practice.js';

export const pct = (x) => `${(x * 100).toFixed(2).replace('.', ',')} %`;
export const mult = (m) => `×${displayMultiplier(m).toFixed(2).replace('.', ',')}`;
export const miles = (n) => n.toLocaleString('es-VE');
export const estrellasEn = (N, f) => (f >= N.goalFloor ? 1 : 0) + (f >= N.star2Floor ? 1 : 0) + (f >= N.star3Floor ? 1 : 0);
export const pago = (N, f) => towersPayout(entryCost(N), f, N.width, N.traps);

const [N1] = TOWERS_LEVELS;
export const NIVELES = { N1, N3: TOWERS_LEVELS[2], N5: TOWERS_LEVELS[4], N9: TOWERS_LEVELS[8], N10: TOWERS_LEVELS[9] };
const { N3, N5, N10 } = NIVELES;
if (N10.tier === NIVELES.N9.tier) throw new Error('N10 ya no estrena tramo: elegir otra torre jefe para "¡Nuevo tramo!"');

// Práctica (D-31): torre Fácil de 8 pisos con 4 puestos, 1 ujier y la bandera en el piso 2; los 2 primeros pisos
// siempre libres; gratis ("fichas de práctica"). Datos y cifras de src/rules/towers-practice.js.
export const PRACTICA = Object.freeze({ entrada: entryCost(TOWERS_LEVELS[TOWERS_PRACTICE.referenceLevel - 1]), pisos: TOWERS_PRACTICE.floors, puestos: TOWERS_PRACTICE.width, ujieres: TOWERS_PRACTICE.traps, banderaPiso: TOWERS_PRACTICE.goalFloor, librePisos: TOWERS_PRACTICE.guaranteedFloors });
export const pagoPractica = (f) => practiceDisplayFichas(f);

// Torre de ejemplo (N3): posición de los ujieres por piso (0-based, puesto de izquierda a derecha) y el camino del jugador.
export const UJIERES_N3 = [2, 0, 3, 2, 1, 3, 0, 2];
export const CAMINO_UJIER = [1, 3, 0, 2]; // sube 3 pisos y en el 4.º elige el puesto del ujier
export const CAMINO_PALCO = [1, 3, 0, 1, 0, 2, 1, 3];
for (let i = 0; i < CAMINO_PALCO.length; i++) if (CAMINO_PALCO[i] === UJIERES_N3[i]) throw new Error('camino en un puesto de ujier');
export const UJIERES_N5 = [1, 0, 1, 0, 1, 0, 1, 0]; // torre jefe 1 (2 puestos por piso)
export const CAMINO_N5 = [0, 1, 0];

// Mapa: estrellas de las torres ya jugadas (historia de ejemplo; la 6.ª está abierta)
export const ESTRELLAS_MAPA = [3, 2, 2, 1, 3];

const entrada = (N) => entryCost(N);
const tramo = (N) => TOWER_TIERS[N.tier];

export function construirDatos() {
  const e3 = entrada(N3);
  const saldo0 = ECONOMY.startingBalance;
  const rs = { piso: N3.star2Floor, fichas: pago(N3, N3.star2Floor), estrellas: estrellasEn(N3, N3.star2Floor) };
  rs.recompensa = newStarRewards(e3, 0, rs.estrellas).fichas;
  rs.saldo = saldo0 - e3 + rs.fichas + rs.recompensa;
  const pa = { piso: N3.floors, fichas: pago(N3, N3.floors), estrellas: estrellasEn(N3, N3.floors) };
  pa.recompensa = newStarRewards(e3, 0, pa.estrellas).fichas;
  const rj = { piso: N5.star3Floor, fichas: pago(N5, N5.star3Floor), estrellas: estrellasEn(N5, N5.star3Floor) };
  rj.recompensa = newStarRewards(entrada(N5), 0, rj.estrellas).fichas;
  rj.saldo = saldo0 - entrada(N5) + rj.fichas + rj.recompensa;
  const caidaPiso = CAMINO_UJIER.length - 1; // pisos superados antes del ujier
  const u = { superados: caidaPiso, perdidas: pago(N3, caidaPiso), estrellas: estrellasEn(N3, caidaPiso) };
  // Panel ℹ Probabilidades en el estado de la ronda normal (piso 1 superado)
  const f = 1;
  const p = floorPassProbability(N3.width, N3.traps);
  const tabla = Array.from({ length: N3.floors }, (_, i) => {
    const k = i + 1;
    return { piso: k, fichas: pago(N3, k), mult: mult(floorMultiplier(k, N3.width, N3.traps)), prob: pct(reachProbability(k, N3.width, N3.traps)) };
  });
  return {
    saldo0, entrada3: e3, rs, pa, rj, u, f, p, tabla,
    ronda: { piso: f, fichas: pago(N3, f), meta: N3.goalFloor },
    bandera: { piso: N3.goalFloor, fichas: pago(N3, N3.goalFloor), siguiente: N3.star2Floor },
    panel: {
      tramo: tramo(N3), pasaPiso: pct(p), multActual: mult(floorMultiplier(f, N3.width, N3.traps)),
      multSiguiente: mult(floorMultiplier(f + 1, N3.width, N3.traps)), superar: pct(N3.passProbability),
      desdeAqui: pct(p ** (N3.goalFloor - f)), palcoDesdeAqui: pct(p ** (N3.floors - f)),
      star2: pct(N3.star2Probability), star3: pct(N3.star3Probability),
      palco: pago(N3, N3.floors), palcoMult: mult(floorMultiplier(N3.floors, N3.width, N3.traps)), tope: ECONOMY.payoutCapFichas,
    },
    practica: { p2: pagoPractica(1), p3: pagoPractica(PRACTICA.banderaPiso), reveladoPalco: pagoPractica(PRACTICA.pisos) },
    mapa: Array.from({ length: 5 }, (_, i) => ({ estadio: TOWERS_STADIUMS[i], entrada: ECONOMY.entryCost.towers[i + 1] })),
  };
}

// ---- Salida por consola ----------------------------------------------------------------------------------------
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const D = construirDatos();
  const filas = [];
  const dato = (pantalla, que, valor, fuente) => filas.push({ pantalla, que, valor: String(valor), fuente });
  dato('t1', 'N1: entrada / ujieres por piso / bandera', `${entrada(N1)} / ${N1.traps} / piso ${N1.goalFloor}`, 'entryCost(N1), N1.traps, N1.goalFloor');
  dato('t2', 'N10 (jefe): tramo / ujieres / entrada / bandera', `${tramo(N10).name} / ${N10.traps} / ${entrada(N10)} / piso ${N10.goalFloor}`, 'TOWERS_LEVELS[9], entryCost');
  dato('t2', 'Torre jefe de ese estadio', N10.bossTowerName, 'TOWERS_LEVELS[9].bossTowerName');
  dato('p', 'Práctica: pisos / puestos / ujieres / bandera / libres', `${PRACTICA.pisos} / ${PRACTICA.puestos} / ${PRACTICA.ujieres} / piso ${PRACTICA.banderaPiso} / ${PRACTICA.librePisos}`, 'D-31 (towers-practice.js)');
  dato('p2', 'Fichas de práctica con 1 piso (no se pagan)', D.practica.p2, `towersPayout(${PRACTICA.entrada}, 1, ${PRACTICA.puestos}, ${PRACTICA.ujieres})`);
  dato('p3', 'Fichas de práctica en la bandera (no se pagan)', D.practica.p3, `towersPayout(${PRACTICA.entrada}, ${PRACTICA.banderaPiso}, …)`);
  dato('r', 'Torre 3: tramo / puestos / ujieres / pisos / meta', `${tramo(N3).name} / ${N3.width} / ${N3.traps} / ${N3.floors} / piso ${N3.goalFloor}`, 'TOWERS_LEVELS[2]');
  dato('r', 'Si cobras ahora (piso 1) / barra', `${D.ronda.fichas} fichas / Piso ${D.ronda.piso} de ${D.ronda.meta}`, `towersPayout(${D.entrada3}, 1, ${N3.width}, ${N3.traps})`);
  dato('b', 'Si cobras ahora (bandera) / siguiente estrella', `${D.bandera.fichas} fichas / piso ${D.bandera.piso} de ${D.bandera.siguiente}`, 'towersPayout(…, goalFloor), star2Floor');
  dato('u', 'Ujier tras la bandera: pisos superados / fichas perdidas / estrellas', `${D.u.superados} / ${D.u.perdidas} / ${D.u.estrellas}★`, 'towersPayout(…, 3); goal/star2/star3');
  dato('pa', 'Palco: cobro automático / estrellas / premio por estrellas nuevas', `${D.pa.fichas} / ${D.pa.estrellas}★ / +${D.pa.recompensa}`, 'towersPayout(…, floors); newStarRewards');
  dato('rs', 'Resultados (cobra en el piso 4): fichas / estrellas / premio por estrellas / saldo', `${D.rs.fichas} / ${D.rs.estrellas}★ / +${D.rs.recompensa} / ${miles(D.rs.saldo)}`, 'towersPayout, newStarRewards, ECONOMY.startingBalance');
  dato('rs', 'Revancha', `${D.entrada3} fichas`, 'entryCost(N3)');
  dato('rj', 'Torre jefe 1 (Chispita): fichas / estrellas / saldo', `${D.rj.fichas} / ${D.rj.estrellas}★ / ${miles(D.rj.saldo)}`, 'TOWERS_LEVELS[4]');
  dato('rj', 'Estadio que se abre', TOWERS_STADIUMS[1].name, 'TOWERS_STADIUMS[1]');
  dato('i', 'Probabilidad de pasar un piso / multiplicador actual / siguiente', `${D.panel.pasaPiso} / ${D.panel.multActual} / ${D.panel.multSiguiente}`, 'floorPassProbability, floorMultiplier');
  dato('i', 'Superar la torre / desde aquí / palco desde aquí', `${D.panel.superar} / ${D.panel.desdeAqui} / ${D.panel.palcoDesdeAqui}`, 'N3.passProbability');
  dato('i', '2★ / 3★', `${D.panel.star2} / ${D.panel.star3}`, 'star2Probability / star3Probability');
  dato('i', 'Premio del palco (con el tope por ronda)', `${D.panel.palco} fichas (${D.panel.palcoMult}); tope ${miles(D.panel.tope)}`, 'towersPayout(…, floors), ECONOMY.payoutCapFichas');
  for (const t of D.tabla) dato('i', `Tabla: piso ${t.piso}`, `${t.fichas} fichas · ${t.mult} · ${t.prob}`, 'towersPayout / floorMultiplier / reachProbability');
  for (const m of D.mapa) dato('m', `${m.estadio.name}: entrada / pisos / jefe`, `${m.entrada} / ${m.estadio.floors} / ${m.estadio.bossTower}`, 'ECONOMY.entryCost.towers, TOWERS_STADIUMS');
  console.table(filas);
}
