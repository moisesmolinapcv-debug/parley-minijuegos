// construir.mjs — Escribe design/subida-al-palco/index.html y hoja-de-arte.html a partir de las cifras de src/rules/.
// Uso: node design/subida-al-palco/construir.mjs   (después de generar-arte.mjs). La maqueta no lleva cifras escritas a mano.
import { writeFileSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOWERS_LEVELS, TOWERS_STADIUMS } from '../../src/rules/levels.js';
import { entryCost } from '../../src/rules/economy.js';
import { TOWER_TIERS } from '../../src/rules/towers.js';
import { NIVELES, PRACTICA, UJIERES_N3, CAMINO_UJIER, CAMINO_PALCO, UJIERES_N5, CAMINO_N5, ESTRELLAS_MAPA, construirDatos, miles, estrellasEn } from './cifras.mjs';

const aqui = dirname(fileURLToPath(import.meta.url));
const IMG = '../../src/assets/subida-al-palco/';
const ICO = '../ui-kit/icons/';
const D = construirDatos();
const { N1, N3, N5, N10 } = NIVELES;
const ujieres = (n) => `${n} ${n === 1 ? 'ujier' : 'ujieres'}`;
const img = (f, cls = '', alt = '', extra = '') => `<img${cls ? ` class="${cls}"` : ''} src="${IMG}${f}" alt="${alt}"${extra}>`;
const ico = (f, cls = 'icono') => `<img class="${cls}" src="${ICO}${f}" alt="">`;
const tramoIcono = (N, cls = 'tramo-ico') => `<img class="${cls}" src="${IMG}tramo-${N.tier}.svg" role="img" alt="Tramo ${TOWER_TIERS[N.tier].name}">`;
const nombreTorre = (N) => `Torre ${N.tower}`;
const corto = (N) => N.stadiumName.replace(/^(Estadio|Parque|Gran Estadio|Diamante de la)\s+(de la |de |del )?/, '');

// ---------- Puestos y pisos ----------
const PUESTO = {
  tapado: ['puesto-tapado.svg', 'tapado'], activo: ['puesto-activo.svg', 'tapado, con foco'], libre: ['puesto-libre-elegido.svg', 'libre, elegido'],
  ujier: ['ujier-bajo.svg', 'ujier, te bajó'], 'rev-libre': ['puesto-libre-revelado.svg', 'libre'], 'rev-ujier': ['ujier-revelado.svg', 'ujier'],
};
const puestoHTML = (tipo, n, i, { interactivo, siguiente }) => {
  const [f, nombre] = PUESTO[tipo];
  const tab = interactivo && (tipo === 'activo') ? 0 : -1;
  const sig = interactivo && siguiente ? ` data-siguiente="${siguiente}"` : '';
  const dis = interactivo ? '' : ' aria-disabled="true"';
  return `<button class="puesto puesto--${tipo}" type="button" tabindex="${tab}"${dis}${sig} aria-label="Piso ${n}, puesto ${i + 1}, ${nombre}">${img(f)}</button>`;
};
function marcaDe(N, n, soloBandera) {
  if (n === N.goalFloor) return img('bandera-meta.svg', 'marca', 'Bandera de meta');
  if (soloBandera) return '';
  if (n === N.star2Floor) return img('marca-estrella-2.svg', 'marca', 'Marca de la estrella 2');
  if (n === N.star3Floor) return img('marca-estrella-3.svg', 'marca', 'Marca de la estrella 3');
  return '';
}
// cfg: { N (o práctica), pisos, ancho, trampas, meta, camino, ujieres, pasados, activo, revelar, golpe, siguiente, palcoLleno, soloBandera }
function filaPiso(c, n) {
  let estado, tipos;
  const base = Array(c.ancho).fill('tapado');
  if (c.revelar) {
    estado = (n === c.golpe || (c.golpe === 0 && n === c.camino.length)) ? 'golpe' : 'revelado';
    tipos = Array(c.ancho).fill('rev-libre');
    const u = c.ujieres[n - 1];
    tipos[u] = 'rev-ujier';
    if (n <= c.camino.length) tipos[c.camino[n - 1]] = n === c.golpe ? 'ujier' : 'libre';
  } else if (n <= c.pasados) {
    estado = 'pasado'; tipos = base.slice(); tipos[c.camino[n - 1]] = 'libre';
  } else if (n === c.activo) {
    estado = 'activo'; tipos = base.slice(); tipos[0] = 'activo';
  } else { estado = 'futuro'; tipos = base; }
  const interactivo = estado === 'activo';
  const marca = c.marca(n);
  const etq = `Piso ${n} de ${c.pisos}, ${c.ancho} puestos, ${ujieres(c.trampas)}`;
  return `<li class="piso piso--${estado}" data-piso="${n}" aria-label="${etq}">
    <span class="piso__lado" aria-hidden="${marca ? 'false' : 'true'}">${marca}<b class="piso__num">${n}</b></span>
    <div class="piso__puestos" style="--w:${c.ancho}" role="group" aria-label="Puestos del piso ${n}">${tipos.map((t, i) => puestoHTML(t, n, i, { interactivo, siguiente: c.siguiente })).join('')}</div></li>`;
}
function torreVista(c, { altura = '' } = {}) {
  const filas = [];
  for (let n = c.pisos; n >= 1; n--) filas.push(filaPiso(c, n));
  return `<div class="torre-vista${altura ? ' ' + altura : ''}" tabindex="0" role="region" aria-label="La torre: deslizar para verla completa">
    <div class="palco${c.palcoLleno ? ' palco--llegaste' : ''}">${img('palco-trofeo.svg', '', 'Palco con un trofeo brillando', ' width="288" height="120"')}</div>
    <ol class="torre">${filas.join('')}</ol></div>`;
}
function mini(c, grande = false) {
  const filas = [];
  for (let n = c.pisos; n >= 1; n--) {
    const cl = c.revelar ? 'is-pasado' : n <= c.pasados ? 'is-pasado' : n === c.activo ? 'is-actual' : 'is-futuro';
    const m = c.marca(n);
    filas.push(`<li class="mini__piso ${cl}">${m ? m.replace('class="marca"', 'class="mini__marca"').replace(/alt="[^"]*"/, 'alt=""') : ''}</li>`);
  }
  return `<ol class="mini${grande ? ' mini--grande' : ''}" aria-hidden="true"><li class="mini__palco">${img('palco-trofeo.svg', '', '')}</li>${filas.join('')}</ol>`;
}
const cfgN = (N, extra = {}) => ({ pisos: N.floors, ancho: N.width, trampas: N.traps, meta: N.goalFloor, marca: (n) => marcaDe(N, n, false), ...extra });
const cfgPractica = (extra = {}) => ({ pisos: PRACTICA.pisos, ancho: PRACTICA.puestos, trampas: PRACTICA.ujieres, meta: PRACTICA.banderaPiso, marca: (n) => (n === PRACTICA.banderaPiso ? img('bandera-meta.svg', 'marca', 'Bandera de meta') : ''), ...extra });

// ---------- Piezas de pantalla ----------
const hud = ({ volver, titulo, sub, info = true, saldo = null }) => `<header class="hud">
    <a class="btn btn--icono btn--fantasma" href="${volver}" aria-label="Volver"><span class="flecha" aria-hidden="true">‹</span></a>
    <div class="hud__centro"><span class="hud__juego">${titulo}</span><span class="hud__nivel">${sub}</span></div>
    ${saldo !== null ? `<span class="chip-fichas" aria-label="${miles(saldo)} Fichas Parley">${ico('ficha.svg')}${miles(saldo)}</span>` : ''}
    ${info ? `<a class="btn btn--fantasma sp-info" href="#i"><span class="sp-info__i" aria-hidden="true">i</span>Probabilidades</a>` : ''}
  </header>`;
const globo = (avatar, alt, paso, texto) => `<div class="globo" role="status">
      ${img(avatar, 'globo__avatar', alt, ' width="68" height="68"')}
      <div class="globo__burbuja">${paso ? `<p class="globo__paso">${paso}</p>` : ''}<p class="globo__texto">${texto}</p></div></div>`;
const fichas = (n, unidad = 'fichas') => `<span class="premio__valor is-sube">${ico('ficha.svg', '')}${miles(n)} <small>${unidad}</small></span>`;
function datos({ premio, unidad = 'fichas', vacio = false, altura, pct, nota = '', estrella = false }) {
  return `<section class="datos panel" aria-label="Tu ronda">
      ${vacio ? '<p class="premio premio--vacio">Elige un puesto para subir</p>' : `<p class="premio"><span class="premio__etq">Si cobras ahora:</span>${fichas(premio, unidad)}</p>`}
      <div class="altura" role="img" aria-label="${altura}">
        <p class="altura__texto">${estrella ? altura.replace(/^(Siguiente estrella:)/, '<span class="altura__etq">$1</span>') : altura}</p>
        <span class="altura__pista" aria-hidden="true"><span style="--valor:${pct}%"></span></span>
      </div>${nota ? `<p class="nota">${nota}</p>` : ''}
    </section>`;
}
const accionesAntes = (dis = false) => `<div class="acciones"><button class="btn btn--bloque btn--cobrar-sec" type="button"${dis ? ' disabled' : ''} data-cobrar>Cobrar</button></div>`;
const accionesBandera = (siguiente = '') => `<div class="acciones"><button class="btn btn--bloque btn--cobrar btn--cobrar-grande" type="button" data-cobrar${siguiente ? ` data-siguiente="${siguiente}"` : ''}>Cobrar</button><button class="btn btn--bloque btn--fantasma btn--seguir" type="button" data-seguir>Seguir subiendo</button></div>`;
const pancarta = (txt) => `<div class="pancarta"><img src="${IMG}pancarta-torre-superada.svg" alt="" width="320" height="104"><p class="pancarta__texto">${txt}</p></div>`;
const estrellasFila = (n, total = 3) => `<span class="estrellas-fila" role="img" aria-label="${n} de ${total} estrellas">${[...Array(total)].map((_, i) => `<img class="${i < n ? '' : 'vacia'}" src="${ICO}estrella.svg" alt="">`).join('')}</span>`;

// ---------- Pantallas ----------
const pantallas = [];
const pantalla = (id, etq, clase, html) => pantallas.push(`<section class="pantalla ${clase}" id="${id}" aria-label="${etq}">${html}</section>`);

// t1 / t2) Tarjeta de la torre
function tarjeta(id, N, { nuevoTramo = false, volver = '#m' } = {}) {
  const e = entryCost(N);
  const c = cfgN(N, { pasados: 0, activo: 0, camino: [] });
  const jefe = N.isBossTower;
  pantalla(id, `Tarjeta de la torre ${N.level}`, 'pantalla--libre', `${hud({ volver, titulo: 'Subida al Palco', sub: corto(N), info: false, saldo: D.saldo0 })}
  <main class="tarjeta">
    <section class="panel tarjeta-torre" aria-labelledby="t-${id}">
      <p class="tarjeta-torre__estadio">${N.stadiumName}</p>
      <h1 id="t-${id}" class="tarjeta-torre__titulo">${nombreTorre(N)}${jefe ? ` · ${img(`emblema-jefe-${N.stadium}.svg`, 'emblema-mini', '')}` : ''}</h1>
      ${jefe ? `<p class="tarjeta-torre__jefe"><b>Torre jefe:</b> ${N.bossTowerName}</p>` : ''}
      ${nuevoTramo ? '<p class="tarjeta-torre__nuevo"><span class="etiqueta etiqueta--nuevo">¡Nuevo tramo!</span></p>' : ''}
      <div class="tarjeta-torre__cuerpo">
        ${mini(c, true)}
        <ul class="datos-torre">
          <li>${tramoIcono(N)}<span>${nuevoTramo ? `Ahora hay ${ujieres(N.traps)} por piso` : `${ujieres(N.traps)} por piso`}</span></li>
          <li>${img('bandera-meta.svg', 'dato-ico', '')}<span>Bandera: piso ${N.goalFloor}</span></li>
          <li>${estrellasFila(0)}<span>Gana hasta 3</span></li>
        </ul>
      </div>
      <a class="btn btn--primario btn--grande btn--torre btn--bloque" href="#r">¡Pa' arriba! · ${e} fichas</a>
      <div class="tarjeta-torre__sec"><a class="btn btn--fantasma sp-info" href="#i"><span class="sp-info__i" aria-hidden="true">i</span>Probabilidades</a><a class="btn btn--fantasma" href="#m">Mapa</a></div>
    </section>
  </main>`);
}
tarjeta('t1', N1, { volver: '#m' });
tarjeta('t2', N10, { nuevoTramo: true });

// p1, p2, p3) Práctica guiada
const AVISO = `En la práctica, tus ${PRACTICA.librePisos} primeros pisos siempre están libres.`;
const avisoHTML = (g) => `<div class="aviso"><p class="aviso-practica">${AVISO}</p>${g}</div>`;
function juego({ cab, aviso = '', cfg, datosHTML, acciones, ancho = '' }) {
  return `${cab}<main class="juego${ancho}">${aviso}
    <div class="torre-zona">${torreVista(cfg)}${mini(cfg)}</div>
    ${datosHTML}${acciones}</main>`;
}
const cabPractica = hud({ volver: '#t1', titulo: 'Práctica', sub: corto(N1) });
const cfgP = (extra) => cfgPractica({ camino: CAMINO_PALCO, ujieres: UJIERES_N3, ...extra });
pantalla('p1', 'Práctica, paso 1', 'pantalla--juego', juego({
  cab: cabPractica,
  aviso: avisoHTML(globo('gumersindo-neutral.svg', 'Gumersindo, el ujier y guía', '1 de 3', 'Elige un puesto. En cada piso me escondo yo.')),
  cfg: cfgP({ pasados: 0, activo: 1, siguiente: '#p2' }),
  datosHTML: datos({ vacio: true, altura: `Piso 0 de ${PRACTICA.banderaPiso}`, pct: 0, nota: 'Práctica: no pierdes ni ganas fichas.' }),
  acciones: accionesAntes(true),
}));
pantalla('p2', 'Práctica, paso 2', 'pantalla--juego', juego({
  cab: cabPractica,
  aviso: avisoHTML(globo('gumersindo-contento.svg', 'Gumersindo, contento', '2 de 3', '¡Libre! Cada piso que subes sube tu premio.')),
  cfg: cfgP({ pasados: 1, activo: 2, siguiente: '#p3' }),
  datosHTML: datos({ premio: D.practica.p2, unidad: 'fichas de práctica', altura: `Piso 1 de ${PRACTICA.banderaPiso}`, pct: (1 / PRACTICA.banderaPiso) * 100, nota: 'Las fichas de práctica no se pagan.' }),
  acciones: accionesAntes(),
}));
pantalla('p3', 'Práctica, paso 3, bandera', 'pantalla--juego', juego({
  cab: cabPractica,
  aviso: avisoHTML(globo('gumersindo-contento.svg', 'Gumersindo, contento', '3 de 3', '¡Bandera! Ya pasaste la torre. ¿Cobras o sigues?')),
  cfg: cfgP({ pasados: 2, activo: 3, siguiente: '#p3' }),
  datosHTML: datos({ premio: D.practica.p3, unidad: 'fichas de práctica', altura: `Piso ${PRACTICA.banderaPiso} de ${PRACTICA.banderaPiso}: ¡Bandera!`, pct: 100 }),
  acciones: accionesBandera('#pf'),
}));

// pf) Fin de la práctica
pantalla('pf', 'Fin de la práctica', 'pantalla--libre', `${hud({ volver: '#t1', titulo: 'Práctica', sub: corto(N1), info: false })}
  <main class="res">
    <div class="res__texto">${globo('gumersindo-contento.svg', 'Gumersindo, contento', '', '¡Práctica lista! Aquí estaban los ujieres.')}
      <section class="datos panel" aria-label="Tu práctica"><p class="premio"><span class="premio__etq">Habrías cobrado:</span>${fichas(D.practica.p3, 'fichas de práctica')}</p><p class="nota">En la práctica no hay fichas ni estrellas: la Torre 1 sí cuenta.</p></section></div>
    <section class="panel res__torre" aria-label="Así estaba la torre"><h2 class="panel__titulo">Así estaba la torre</h2>
      <div class="torre-zona torre-zona--rev">${torreVista(cfgP({ revelar: true, camino: CAMINO_PALCO.slice(0, PRACTICA.banderaPiso) }), { altura: 'torre-vista--rev' })}</div></section>
    <div class="res__botones"><a class="btn btn--primario btn--grande btn--bloque" href="#t1">¡A la Torre 1!</a><a class="btn btn--revancha btn--bloque" href="#p1">Repetir práctica</a></div>
  </main>`);

// r) Ronda normal (Torre 3, piso 1 superado)
const cabRonda = hud({ volver: '#t1', titulo: nombreTorre(N3), sub: corto(N3) });
const cfgR = (extra) => cfgN(N3, { camino: CAMINO_PALCO, ujieres: UJIERES_N3, ...extra });
pantalla('r', 'Ronda normal en juego', 'pantalla--juego', juego({
  cab: cabRonda,
  cfg: cfgR({ pasados: 1, activo: 2, siguiente: '#b' }),
  datosHTML: datos({ premio: D.ronda.fichas, altura: `Piso ${D.ronda.piso} de ${D.ronda.meta}`, pct: (D.ronda.piso / D.ronda.meta) * 100 }),
  acciones: accionesAntes(),
}));
// b) Bandera alcanzada
pantalla('b', 'Bandera alcanzada', 'pantalla--juego', juego({
  cab: cabRonda,
  aviso: `<div class="aviso aviso--bandera"><p class="bandera-aviso" role="status">${ico('check.svg')}<span><b>¡Torre superada!</b> Cobra tus fichas o sigue por la estrella.</span></p></div>`,
  cfg: cfgR({ pasados: 2, activo: 3, siguiente: '#u' }),
  datosHTML: datos({ premio: D.bandera.fichas, altura: `Siguiente estrella: piso ${D.bandera.piso} de ${D.bandera.siguiente}`, pct: (D.bandera.piso / D.bandera.siguiente) * 100, estrella: true }),
  acciones: accionesBandera('#rs'),
}));
// u) Ujier después de la bandera
const cfgU = cfgR({ revelar: true, camino: CAMINO_UJIER, golpe: CAMINO_UJIER.length });
pantalla('u', 'Ujier después de la bandera', 'pantalla--libre', `${hud({ volver: '#r', titulo: nombreTorre(N3), sub: corto(N3), info: false, saldo: D.saldo0 - D.entrada3 })}
  <main class="res">
    <div class="res__texto">${globo('gumersindo-ujier.svg', 'Gumersindo, el ujier, con su boleto y su linterna', '', '¡Boleto, por favor! El ujier te bajó.')}
      <section class="datos panel resumen" aria-label="Resumen de la ronda">
        <p class="resumen__ok">${ico('check.svg')}<b>Torre superada: se queda</b></p>
        <p class="resumen__linea">${estrellasFila(D.u.estrellas)}<span>Tu estrella se queda</span></p>
        <p class="resumen__perdida"><span class="premio__etq">Fichas de esta ronda:</span><span class="premio__valor premio__valor--perdida">${ico('ficha.svg', '')}−${miles(D.u.perdidas)}</span></p>
      </section></div>
    <section class="panel res__torre" aria-label="Así estaba la torre"><h2 class="panel__titulo">Aquí estaban los ujieres</h2>
      <div class="torre-zona torre-zona--rev">${torreVista(cfgU, { altura: 'torre-vista--rev' })}</div></section>
    <div class="res__botones"><a class="btn btn--primario btn--grande btn--bloque" href="#t1">Siguiente torre</a><a class="btn btn--revancha btn--bloque" href="#r">Revancha · ${D.entrada3} fichas</a><a class="btn btn--fantasma btn--bloque" href="#m">Mapa</a></div>
  </main>`);
// pa) Palco alcanzado
pantalla('pa', 'Palco alcanzado', 'pantalla--libre pantalla--fiesta', `${hud({ volver: '#r', titulo: nombreTorre(N3), sub: corto(N3), info: false, saldo: D.saldo0 - D.entrada3 + D.pa.fichas + D.pa.recompensa })}
  <main class="res res--palco">
    <div class="palco-grande">${img('palco-trofeo.svg', '', 'Palco con un trofeo brillando', ' width="288" height="120"')}<span class="chispa chispa--1" aria-hidden="true">★</span><span class="chispa chispa--2" aria-hidden="true">★</span><span class="chispa chispa--3" aria-hidden="true">★</span></div>
    ${pancarta('¡Llegaste al palco!')}
    <section class="panel res__premio" aria-label="Tu cobro"><img class="sello" src="${IMG}sello-estrella-${D.pa.estrellas}.svg" alt="${D.pa.estrellas} estrellas" width="96" height="96">
      <div><p class="premio__etq">Cobro del palco</p>${fichas(D.pa.fichas)}<p class="premio__etq">Estrellas nuevas: +${D.pa.recompensa} fichas</p></div></section>
    ${globo('gumersindo-contento.svg', 'Gumersindo, contento', '', '¡Llegaste al palco, mi hermano! Ahora sí, a ver el juego como VIP.')}
    <div class="res__botones"><a class="btn btn--primario btn--grande btn--bloque" href="#t1">Siguiente torre</a><a class="btn btn--revancha btn--bloque" href="#r">Revancha · ${D.entrada3} fichas</a><a class="btn btn--fantasma btn--bloque" href="#m">Mapa</a></div>
  </main>`);
// rs) Resultados con "Siguiente torre"
const cfgRS = cfgR({ revelar: true, camino: CAMINO_PALCO.slice(0, D.rs.piso), golpe: 0 });
pantalla('rs', 'Resultados, torre superada', 'pantalla--libre', `${hud({ volver: '#r', titulo: 'Resultados', sub: nombreTorre(N3), info: false, saldo: D.rs.saldo })}
  <main class="res">
    ${pancarta('¡Torre superada!')}
    <section class="panel res__premio" aria-label="Tus fichas"><img class="sello" src="${IMG}sello-estrella-${D.rs.estrellas}.svg" alt="${D.rs.estrellas} estrellas" width="96" height="96">
      <div><p class="premio__etq">Te bajaste a tiempo</p>${fichas(D.rs.fichas)}<p class="premio__etq">Estrellas nuevas: +${D.rs.recompensa} fichas</p></div></section>
    <section class="panel res__torre" aria-label="Así estaba la torre"><h2 class="panel__titulo">Aquí estaban los ujieres</h2>
      <div class="torre-zona torre-zona--rev">${torreVista(cfgRS, { altura: 'torre-vista--rev' })}</div></section>
    <div class="res__botones"><a class="btn btn--primario btn--grande btn--bloque" href="#t1">Siguiente torre</a><a class="btn btn--revancha btn--bloque" href="#r">Revancha · ${D.entrada3} fichas</a><a class="btn btn--fantasma btn--bloque" href="#m">Mapa</a><button class="btn btn--fantasma btn--bloque btn--texto" type="button">Ver detalle</button></div>
  </main>`);
// rj) Torre jefe superada
const cfgRJ = cfgN(N5, { revelar: true, camino: CAMINO_N5, ujieres: UJIERES_N5, golpe: 0 });
pantalla('rj', 'Torre jefe superada', 'pantalla--libre pantalla--fiesta', `${hud({ volver: '#r', titulo: 'Resultados', sub: N5.bossTowerName.replace('La ', ''), info: false, saldo: D.rj.saldo })}
  <main class="res">
    <div class="jefe-medalla">${img('emblema-jefe-1.svg', '', 'Chispita, la mascota de los Cocuyos', ' width="96" height="96"')}</div>
    ${pancarta('¡Torre superada!')}
    <section class="panel res__premio" aria-label="Tus fichas"><img class="sello" src="${IMG}sello-estrella-${D.rj.estrellas}.svg" alt="${D.rj.estrellas} estrellas" width="96" height="96">
      <div><p class="premio__etq">Te bajaste a tiempo</p>${fichas(D.rj.fichas)}<p class="premio__etq">Estrellas nuevas: +${D.rj.recompensa} fichas</p></div></section>
    ${globo('gumersindo-contento.svg', 'Gumersindo, contento', '', '¡Le ganaste la torre a la mascota! Se abre un estadio nuevo.')}
    <p class="estadio-nuevo"><span class="etiqueta etiqueta--nuevo">¡Nuevo!</span> ${TOWERS_STADIUMS[N5.stadium].name}</p>
    <section class="panel res__torre" aria-label="Así estaba la torre"><h2 class="panel__titulo">Aquí estaban los ujieres</h2>
      <div class="torre-zona torre-zona--rev">${torreVista(cfgRJ, { altura: 'torre-vista--rev' })}</div></section>
    <div class="res__botones"><a class="btn btn--primario btn--grande btn--bloque" href="#t2">Siguiente estadio</a><a class="btn btn--fantasma btn--bloque" href="#m">Mapa</a></div>
  </main>`);

// i) Panel ℹ Probabilidades (sobre la ronda normal)
const P = D.panel;
pantalla('i', 'ℹ Probabilidades', 'hoja', `<div class="hoja__fondo"></div>
  <section class="hoja__panel panel" role="dialog" aria-modal="true" aria-labelledby="t-i">
    <header class="hoja__cab"><h2 id="t-i"><span class="sp-info__i" aria-hidden="true">i</span> Probabilidades</h2><a class="btn btn--icono btn--fantasma" href="#r" aria-label="Cerrar">${ico('cerrar.svg')}</a></header>
    <p class="hoja__intro">${tramoIcono(N3)}<span><b>${nombreTorre(N3)}: tramo ${P.tramo.name}.</b> ${P.tramo.width} puestos y ${ujieres(P.tramo.traps)} por piso. Fijo, igual para todos y no cambia con tu historial.</span></p>
    <dl class="hoja__lista">
      <div><dt>Pasar el piso siguiente</dt><dd>${P.pasaPiso}</dd></div>
      <div><dt>Premio ahora / piso siguiente</dt><dd>${P.multActual} / ${P.multSiguiente}</dd></div>
      <div><dt>Superar la torre (bandera en el piso ${N3.goalFloor})</dt><dd>${P.superar}<small>desde aquí: ${P.desdeAqui}</small></dd></div>
      <div><dt>2.ª estrella (piso ${N3.star2Floor})</dt><dd>${P.star2}</dd></div>
      <div><dt>3.ª estrella (piso ${N3.star3Floor})</dt><dd>${P.star3}</dd></div>
      <div><dt>Llegar al palco desde aquí</dt><dd>${P.palcoDesdeAqui}</dd></div>
      <div><dt>Premio del palco</dt><dd>${miles(P.palco)} fichas<small>${P.palcoMult} · tope por ronda: ${miles(P.tope)} fichas</small></dd></div>
    </dl>
    <table class="hoja__tabla"><caption>Si cobras en cada piso</caption><thead><tr><th scope="col">Piso</th><th scope="col">Fichas</th><th scope="col">Premio</th><th scope="col">Llegar</th></tr></thead>
      <tbody>${D.tabla.map((t) => `<tr${t.piso === D.f ? ' aria-current="true" class="fila-actual"' : ''}><th scope="row">${t.piso}</th><td>${miles(t.fichas)}</td><td>${t.mult}</td><td>${t.prob}</td></tr>`).join('')}</tbody></table>
    <p class="hoja__nota"><b>Ronda verificable:</b> al terminar puedes comprobar que la torre estaba fijada desde el inicio.</p>
  </section>`);

// m) Mapa: 5 estadios × 5 torres
const actual = ESTRELLAS_MAPA.length + 1;
const estadios = TOWERS_STADIUMS.map((st, si) => {
  const niveles = TOWERS_LEVELS.slice(si * 5, si * 5 + 5);
  const abierto = niveles[0].level <= actual;
  const items = niveles.map((N) => {
    const n = N.level, jefe = N.isBossTower;
    const ti = tramoIcono(N, 'nodo__tramo');
    const cuerpo = jefe ? img(`emblema-jefe-${st.id}.svg`, 'nodo__emblema', '') : '';
    if (n < actual) {
      const e = ESTRELLAS_MAPA[n - 1];
      return `<li class="nodo nodo--superado${jefe ? ' nodo--jefe' : ''}"><a class="nodo__num" href="#t${n === 1 ? 1 : 2}" aria-label="Torre ${N.tower}${jefe ? ', jefe' : ''}, superada, ${e} de 3 estrellas">${cuerpo}<span class="nodo__n">${N.tower}</span></a>${estrellasFila(e)}${ti}</li>`;
    }
    if (n === actual) return `<li class="nodo nodo--actual${jefe ? ' nodo--jefe' : ''}"><a class="nodo__num" href="#t2" aria-label="Torre ${N.tower}${jefe ? ', jefe' : ''}, abierta: juega ahora">${cuerpo}<span class="nodo__n">${N.tower}</span></a><span class="nodo__etq">¡Juega!</span>${ti}</li>`;
    return `<li class="nodo nodo--cerrado${jefe ? ' nodo--jefe' : ''}"><span class="nodo__num" role="img" aria-label="Torre ${N.tower}${jefe ? ', jefe' : ''}, con candado">${cuerpo}${ico('candado.svg', 'nodo__candado')}<span class="nodo__n">${N.tower}</span></span><span class="nodo__etq">${N.tower}</span>${ti}</li>`;
  }).join('');
  return `<section class="estadio panel${abierto ? '' : ' estadio--cerrado'}" aria-labelledby="e-${st.id}">
    <div class="estadio__cab">${img(`emblema-jefe-${st.id}.svg`, 'estadio__emblema', '')}<div><h2 id="e-${st.id}">${st.name}</h2><p>${st.floors} pisos · entrada ${D.mapa[si].entrada} fichas</p></div>${abierto ? '' : ico('candado.svg', 'estadio__candado')}</div>
    <ol class="nodos">${items}</ol>${abierto ? '' : '<p class="estadio__aviso">Supera la torre jefe del estadio anterior.</p>'}</section>`;
}).join('');
pantalla('m', 'Mapa de estadios', 'pantalla--libre', `${hud({ volver: '#t1', titulo: 'Mapa', sub: 'Subida al Palco', info: false, saldo: D.saldo0 })}
  <main class="mapa"><h1 class="mapa__titulo">Elige tu torre</h1>${estadios}
    <ul class="leyenda"><li><b class="ley ley--sup" aria-hidden="true">✓</b>Superada (con sus estrellas)</li><li><b class="ley ley--act" aria-hidden="true">▶</b>Abierta: ¡Juega!</li><li><img class="ley-ico" src="${ICO}candado.svg" alt="">Con candado: supera la anterior</li></ul></main>`);

const IDS = ['t1', 't2', 'p1', 'p2', 'p3', 'pf', 'r', 'b', 'u', 'pa', 'rs', 'rj', 'i', 'm'];
const NAV = [['t1', 't1 Torre 1'], ['t2', 't2 Jefe, nuevo tramo'], ['p1', 'p1 Práctica 1'], ['p2', 'p2 Práctica 2'], ['p3', 'p3 Práctica 3'], ['pf', 'pf Fin práctica'], ['r', 'r Ronda'], ['i', 'i Probabilidades'], ['b', 'b Bandera'], ['u', 'u Ujier tras bandera'], ['pa', 'pa Palco'], ['rs', 'rs Resultados'], ['rj', 'rj Jefe superado'], ['m', 'm Mapa']];

const html = `<!DOCTYPE html>
<html lang="es-VE">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Subida al Palco · maqueta de producción (DEMO)</title>
<link rel="icon" href="../ui-kit/assets/parley-iso.png">
<link rel="stylesheet" href="../../src/styles/tokens.css">
<link rel="stylesheet" href="../../src/styles/fonts.css">
<link rel="stylesheet" href="../../src/styles/components.css">
<link rel="stylesheet" href="subida-al-palco.css">
<!-- ARCHIVO GENERADO por construir.mjs a partir de las cifras de src/rules/ (ver cifras.mjs). No editar a mano.
     Textos: docs/features/subida-al-palco/design.md y decisiones D-31 y D-32. Sin "trampa" (léxico: "ujier"). -->
</head>
<body class="sp">
<nav class="maqueta-barra" aria-label="Pantallas de la maqueta"><b>MAQUETA</b>${NAV.map(([id, t]) => `<a href="#${id}">${t}</a>`).join('')}</nav>
${pantallas.join('\n')}
<script src="subida-al-palco.js"></script>
</body>
</html>
`;
writeFileSync(join(aqui, 'index.html'), html, 'utf8');

// ---------- Hoja de arte ----------
const arte = readdirSync(resolve(aqui, '..', '..', 'src', 'assets', 'subida-al-palco')).filter((f) => f.endsWith('.svg')).sort();
const grupos = [
  ['Puestos', arte.filter((f) => /^(puesto|ujier)/.test(f)), 'c64'], ['Gradería, bandera y marcas', arte.filter((f) => /^(piso|bandera|marca)/.test(f)), 'c64'],
  ['Palco', arte.filter((f) => /^palco/.test(f)), 'cancho'], ['Gumersindo', arte.filter((f) => /^gumersindo/.test(f)), 'c128'],
  ['Resultados', arte.filter((f) => /^(pancarta|sello)/.test(f)), 'c128'], ['Tramos', arte.filter((f) => /^tramo/.test(f)), 'c64'],
  ['Emblemas de torre jefe', arte.filter((f) => /^emblema/.test(f)), 'c128'], ['Fondo', arte.filter((f) => /^fondo/.test(f)), 'cfondo'],
];
const hoja = `<!DOCTYPE html>
<html lang="es-VE">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Subida al Palco · hoja de arte</title>
<link rel="icon" href="../ui-kit/assets/parley-iso.png">
<link rel="stylesheet" href="../../src/styles/tokens.css">
<link rel="stylesheet" href="../../src/styles/fonts.css">
<link rel="stylesheet" href="../../src/styles/components.css">
<style>
  .hoja-arte { width: min(100% - 2rem, 1100px); margin: 0 auto; padding: 1.5rem 0 3rem; display: grid; gap: 1.25rem; }
  .hoja-arte h1 { font-size: var(--fs-2xl); } .hoja-arte h2 { font-size: var(--fs-lg); }
  .fila { display: flex; flex-wrap: wrap; gap: 1rem; align-items: end; }
  figure { margin: 0; display: grid; justify-items: center; gap: .4rem; padding: .75rem; border-radius: var(--r-md); background: #071552; border: 2px solid rgba(58,99,216,.5); }
  figcaption { font-size: var(--fs-min); color: var(--texto-suave); text-align: center; }
  .c64 img { width: 64px; height: 64px; } .c128 img { width: 128px; height: 128px; } .cancho img { width: 288px; } .cfondo img { width: 480px; }
  .c128 img[src*="pancarta"] { width: 256px; height: auto; } .c64 img[src*="piso"] { width: 192px; height: 48px; } .c64 img[src*="bandera"], .c64 img[src*="marca"] { width: 48px; }
</style>
</head>
<body>
<main class="hoja-arte"><h1 class="texto-logo">Subida al Palco · hoja de arte (${arte.length} SVG)</h1>
${grupos.map(([t, fs, c]) => `<section><h2>${t}</h2><div class="fila ${c}">${fs.map((f) => `<figure><img src="${IMG}${f}" alt="${f.replace('.svg', '').replace(/-/g, ' ')}"><figcaption>${f}</figcaption></figure>`).join('')}</div></section>`).join('\n')}
</main>
</body>
</html>
`;
writeFileSync(join(aqui, 'hoja-de-arte.html'), hoja, 'utf8');
console.log(`index.html (${html.length} bytes) y hoja-de-arte.html escritos · ${arte.length} SVG`);
