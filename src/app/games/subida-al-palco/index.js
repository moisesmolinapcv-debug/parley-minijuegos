// index.js — Subida al Palco (Towers de béisbol): versión de producción. Contrato de los juegos:
// export por defecto { id, mount(el, ctx), unmount() } (ver src/platform/README.md).
// Diseño: docs/features/subida-al-palco/design.md (D-29, D-31, D-32). La lógica pura vive en logic.js;
// aquí solo hay interfaz, efectos y la secuencia de llamadas a `ctx`.
import '../shared/game-shell.css';
import './sap.css';
import { h, fmt } from '../../ui/dom.js';
import { icon, ICONS } from '../../ui/icons.js';
import { hasOpenModal } from '../../ui/modal.js';
import { createSfx } from './sfx.js';
import { sha256Hex, sha256HexSync } from '../shared/sha256.js';
import * as L from './logic.js';
import { floorMultiplier } from '../../../rules/towers.js';
import { towersPayout, DAILY_MISSIONS } from '../../../rules/economy.js';
import gumNeutral from '../../../assets/subida-al-palco/gumersindo-neutral.svg';
import gumContento from '../../../assets/subida-al-palco/gumersindo-contento.svg';
import gumUjier from '../../../assets/subida-al-palco/gumersindo-ujier.svg';
import pancartaImg from '../../../assets/subida-al-palco/pancarta-torre-superada.svg';
import sello1 from '../../../assets/subida-al-palco/sello-estrella-1.svg';
import sello2 from '../../../assets/subida-al-palco/sello-estrella-2.svg';
import sello3 from '../../../assets/subida-al-palco/sello-estrella-3.svg';
import banderaImg from '../../../assets/subida-al-palco/bandera-meta.svg';
import marca2 from '../../../assets/subida-al-palco/marca-estrella-2.svg';
import marca3 from '../../../assets/subida-al-palco/marca-estrella-3.svg';
import palcoImg from '../../../assets/subida-al-palco/palco-trofeo.svg';
import tFacil from '../../../assets/subida-al-palco/tramo-facil.svg';
import tMedio from '../../../assets/subida-al-palco/tramo-medio.svg';
import tDificil from '../../../assets/subida-al-palco/tramo-dificil.svg';
import tExperto from '../../../assets/subida-al-palco/tramo-experto.svg';
import tMaestro from '../../../assets/subida-al-palco/tramo-maestro.svg';
import jefe1 from '../../../assets/subida-al-palco/emblema-jefe-1.svg';
import jefe2 from '../../../assets/subida-al-palco/emblema-jefe-2.svg';
import jefe3 from '../../../assets/subida-al-palco/emblema-jefe-3.svg';
import jefe4 from '../../../assets/subida-al-palco/emblema-jefe-4.svg';
import jefe5 from '../../../assets/subida-al-palco/emblema-jefe-5.svg';

const GUM = { neutral: gumNeutral, contento: gumContento, ujier: gumUjier };
const SELLOS = [null, sello1, sello2, sello3];
const TRAMOS = { facil: tFacil, medio: tMedio, dificil: tDificil, experto: tExperto, maestro: tMaestro };
const JEFES = [null, jefe1, jefe2, jefe3, jefe4, jefe5];
const NF2 = new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (p, d = 1) => `${new Intl.NumberFormat('es-VE', { maximumFractionDigits: d }).format(Math.round(p * 100 * 10 ** d) / 10 ** d)} %`;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// --- Estado del módulo (un solo juego montado a la vez) -----------------------------------------------
let ctx = null;
let host = null;
let root = null;
let stage = null;
let hudBox = null;
let liveBox = null;
let modalEl = null;
let modalOpener = null;
let storage = null;
let sfx = null;
let disposed = true;
let timers = new Set();
let frames = new Set();
let particles = new Set();
let unsubSettings = null;
let onKey = null;
let onResize = null;
let fitObserver = null;
let S = null;

const reduced = () => Boolean(ctx?.settings?.reduceMotion) || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
const noFlash = () => Boolean(ctx?.settings?.reduceFlashes) || reduced();

function later(fn, ms) {
  const id = setTimeout(() => { timers.delete(id); if (!disposed) fn(); }, ms);
  timers.add(id);
  return id;
}
function fill(node, ...children) {
  node.replaceChildren(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
}
function say(text) {
  if (!liveBox) return;
  liveBox.textContent = '';
  later(() => { liveBox.textContent = text; }, 40);
}
function applySettings() {
  if (!root) return;
  root.classList.toggle('zs-sin-mov', reduced());
  root.classList.toggle('zs-sin-destellos', noFlash());
}

// --- Piezas de interfaz --------------------------------------------------------------------------------

function estrellas(n, { cls = '' } = {}) {
  return [0, 1, 2].map((i) => h('img', { class: i < n ? cls : `${cls} vacia`.trim(), src: ICONS.estrella, alt: '', width: 24, height: 24 }));
}
function infoButton(onClick) {
  return h('button', { class: 'btn btn--fantasma zs-info', type: 'button', onclick: onClick, 'aria-haspopup': 'dialog' },
    h('span', { class: 'zs-info__i', 'aria-hidden': 'true' }, 'i'), h('span', { class: 'zs-info__txt' }, 'Probabilidades'));
}
function mapHudButton(onClick) {
  return h('button', { class: 'btn btn--fantasma zs-hud__mapa', type: 'button', onclick: onClick }, 'Mapa');
}
function setHud({ title, sub, info, map }) {
  const right = h('div', { class: 'zs-hud__der' }, map ? mapHudButton(map) : null, info ? infoButton(() => openPanel()) : null);
  hudBox.replaceChildren(h('div', { class: 'zs-hud' },
    h('div', { class: 'hud__centro zs-hud__titulo' }, h('span', { class: 'hud__juego' }, title), h('span', { class: 'hud__nivel' }, sub)),
    right));
}
function countTo(node, from, to, { dur = 260 } = {}) {
  if (reduced() || from === to || typeof requestAnimationFrame !== 'function') { node.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = (t) => {
    frames.delete(id);
    const k = Math.min(1, (t - t0) / dur);
    node.textContent = fmt(Math.round(from + (to - from) * k));
    if (k < 1 && !disposed) { id = requestAnimationFrame(step); frames.add(id); }
  };
  let id = requestAnimationFrame(step);
  frames.add(id);
}
function flyChips(fromEl, toEl, n) {
  if (reduced() || !fromEl || !toEl || typeof Element.prototype.animate !== 'function') return;
  const a = fromEl.getBoundingClientRect();
  const b = toEl.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const img = h('img', { class: 'zs-particula', src: ICONS.ficha, alt: '', 'aria-hidden': 'true' });
    document.body.append(img);
    particles.add(img);
    const x0 = a.left + a.width / 2 - 13; const y0 = a.top + a.height / 2 - 13;
    const x1 = b.left + 18; const y1 = b.top + b.height / 2 - 13;
    const dx = (((i * 37) % 11) / 11 - 0.5) * 120; const dy = -40 - ((i * 53) % 9) * 9;
    const anim = img.animate([
      { transform: `translate(${x0}px, ${y0}px) scale(0.6)`, opacity: 0 },
      { transform: `translate(${x0 + dx}px, ${y0 + dy}px) scale(1.1)`, opacity: 1, offset: 0.35 },
      { transform: `translate(${x1}px, ${y1}px) scale(0.7)`, opacity: 0.9 },
    ], { duration: 650, delay: i * 35, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' });
    anim.onfinish = () => { particles.delete(img); img.remove(); };
  }
}
function clearParticles() { for (const p of particles) p.remove(); particles.clear(); }

function show(name, node) {
  S.view = name;
  S.rematch = null;
  stage.replaceChildren(node);
  closePanel(false);
  clearParticles();
  scheduleFit();
}
function focusIn(sel) { later(() => { stage.querySelector(sel)?.focus({ preventScroll: true }); }, 30); }
const canAfford = (entry) => ctx.wallet.balance >= entry;
// En la cabecera, el nombre corto ("La Cotufera", "Constelación"): el completo se truncaba a 360 px.
const stadiumName = (level) => L.stadiumOf(level).name.replace(/^(Gran )?Estadio /, '');
const towerTitle = (level) => `Torre ${L.levelConfig(level).tower}`;

// --- Torre (dibujo de la gradería) ---------------------------------------------------------------------

/** Columna en miniatura: posición, bandera, estrellas y el palco con su trofeo (sin cifra). */
function miniTower(v) {
  const items = [];
  for (let f = v.floors; f >= 1; f--) {
    let cls = 'sp-mini__piso';
    if (f <= v.floor) cls += ' is-hecho';
    else if (f === v.floor + 1 && !v.over) cls += ' is-activo';
    let mark = null;
    if (f === v.goal) mark = h('img', { src: banderaImg, alt: '' });
    else if (!v.practice && f === v.cfg.star3Floor) mark = h('img', { src: marca3, alt: '' });
    else if (!v.practice && f === v.cfg.star2Floor) mark = h('img', { src: marca2, alt: '' });
    items.push(h('li', { class: cls }, mark));
  }
  return h('div', { class: 'sp-mini', 'aria-hidden': 'true' }, h('img', { class: 'sp-mini__palco', src: palcoImg, alt: '' }), h('ol', {}, items));
}

function seatInfo(v, f, c, reveal) {
  const chosen = v.picks[f - 1];
  const fallenHere = v.fallen && f === v.floor + 1;
  const trap = reveal ? (v.trapRows[f - 1] ?? []) : [];
  if (reveal || (fallenHere && c === chosen)) {
    if (chosen === c && (trap.includes(c) || fallenHere)) return { cls: 'ujier-bajo', name: 'ujier, te bajó' };
    if (chosen === c) return { cls: 'elegido', name: 'libre, elegido' };
    if (trap.includes(c)) return { cls: 'ujier-rev', name: 'ujier' };
    return { cls: 'libre-rev', name: 'libre' };
  }
  if (chosen !== undefined) return chosen === c ? { cls: 'elegido', name: 'libre, elegido' } : { cls: 'pasado', name: 'sin elegir' };
  if (f === v.floor + 1 && !v.over) return { cls: 'tapado', name: 'sin elegir', active: true };
  return { cls: 'futuro', name: 'sin elegir' };
}

/** Crea la gradería: devuelve { box, lista, rows } y la deja pintada según `v`. */
function buildTower(v, { interactive }) {
  const rows = [];
  const lista = h('div', { class: 'sp-lista' });
  lista.append(h('img', { class: 'sp-palco', src: palcoImg, alt: 'El palco, con su trofeo' }));
  for (let f = v.floors; f >= 1; f--) {
    const seats = [];
    for (let c = 0; c < v.width; c++) {
      // Solo la torre jugable tiene botones; la revelada de Resultados es un dibujo con etiquetas.
      const b = interactive
        ? h('button', { type: 'button', class: 'sp-puesto sp-puesto--futuro', 'data-c': c, 'data-f': f })
        : h('span', { role: 'img', class: 'sp-puesto sp-puesto--futuro', 'data-c': c, 'data-f': f });
      if (interactive) b.addEventListener('click', () => onSeat(f, c));
      seats.push(b);
    }
    let mark = null;
    if (f === v.goal) mark = h('img', { src: banderaImg, alt: 'Bandera', class: 'sp-marca' });
    else if (!v.practice && f === v.cfg.star3Floor) mark = h('img', { src: marca3, alt: 'Tercera estrella', class: 'sp-marca' });
    else if (!v.practice && f === v.cfg.star2Floor) mark = h('img', { src: marca2, alt: 'Segunda estrella', class: 'sp-marca' });
    const el = h('div', { class: 'sp-piso', role: 'group', 'data-f': f, style: { '--i': f } },
      h('span', { class: 'sp-piso__num' }, mark, h('b', {}, String(f))), h('div', { class: 'sp-piso__puestos' }, seats));
    rows.push({ f, el, seats });
    lista.append(el);
  }
  const box = h('div', { class: 'sp-torre', tabindex: interactive ? '-1' : '0', role: 'group', 'aria-label': 'La torre' }, lista);
  // Los pisos que no se juegan quedan inertes (paintTower): un toque ahí llega a la caja y solo
  // hace rebotar el piso activo como pista.
  if (interactive) box.addEventListener('click', (e) => { if (!e.target.closest?.('.sp-piso.is-activo') && S.p && !L.view(S.rec).over) bounceActive(); });
  return { box, lista, rows, interactive };
}

function paintTower(t, v, { reveal = false, newFloor = null } = {}) {
  t.box.classList.toggle('is-revelado', reveal);
  for (const r of t.rows) {
    const active = r.f === v.floor + 1 && !v.over;
    r.el.classList.toggle('is-activo', active);
    r.el.inert = Boolean(t.interactive) && !active; // compactos: no son objetivos táctiles
    r.el.classList.toggle('is-nuevo', r.f === newFloor);
    r.el.setAttribute('aria-label', active
      ? `Piso ${r.f} de ${v.goal >= r.f || !v.goalReached ? v.goal : v.floors}, ${plural(v.width, 'puesto', 'puestos')}, ${plural(v.traps, 'ujier', 'ujieres')}`
      : `Piso ${r.f}`);
    r.seats.forEach((b, c) => {
      const info = seatInfo(v, r.f, c, reveal);
      b.className = `sp-puesto sp-puesto--${info.cls}${r.f === newFloor && info.cls === 'elegido' ? ' is-nueva' : ''}`;
      b.setAttribute('aria-label', `Piso ${r.f}, puesto ${c + 1}, ${info.name}`);
      if (t.interactive) {
        b.setAttribute('aria-disabled', info.active ? 'false' : 'true');
        b.tabIndex = info.active && c === (S.p?.focusIdx ?? 0) ? 0 : -1;
      }
    });
  }
}

/**
 * Torre completa (Director, 2026-11-27): el marco toma justo el alto que queda en pantalla para que
 * se vean la torre entera y, debajo, los 2 datos y Cobrar (o, en Resultados, "Siguiente torre").
 */
function fitTower() {
  const marco = stage?.querySelector('.sp-marco');
  if (!marco) return;
  const res = marco.classList.contains('sp-marco--res');
  const target = res ? stage.querySelector('[data-fk="principal"]') : stage.querySelector('.zs-acciones');
  if (!target) return;
  const cur = marco.getBoundingClientRect().height;
  // Debajo de Cobrar queda el relleno inferior de la página (~16 px); en Resultados hay más cosas debajo del botón.
  const room = innerHeight - (res ? 10 : 22) - target.getBoundingClientRect().bottom;
  const minH = res ? 150 : 210;
  const next = Math.round(Math.max(minH, Math.min(res ? 420 : 620, cur + room)));
  if (Math.abs(next - cur) > 1) marco.style.height = `${next}px`;
}
let fitPending = false;
function scheduleFit() {
  if (fitPending) return;
  fitPending = true;
  later(() => { fitPending = false; fitTower(); }, 0); // temporizador, no rAF: rAF se pausa en vistas en segundo plano
}

function scrollToFloor(t, f, instant = false) {
  const row = t.rows.find((r) => r.f === f);
  if (!row) return;
  const top = Math.max(0, row.el.offsetTop - (t.box.clientHeight - row.el.offsetHeight) * 0.6);
  if (instant || reduced() || typeof t.box.scrollTo !== 'function') t.box.scrollTop = top;
  else t.box.scrollTo({ top, behavior: 'smooth' });
}

// ============================== MAPA ==============================================================

function showMap() {
  const progress = ctx.progress.get();
  const states = L.levelStates(progress);
  const current = states.find((s) => s.state === 'actual') ?? states[states.length - 1];
  const total = L.totalStars(progress);
  const max = L.LAST_LEVEL * 3;
  const sections = L.TOWERS_STADIUMS.map((st) => {
    const items = states.filter((s) => s.stadium === st.id).map(nodo);
    const first = (st.id - 1) * 5 + 1;
    const closed = first > current.level;
    return h('section', { class: `zs-tramo panel${closed ? ' zs-tramo--cerrado' : ''}`, 'aria-label': st.name },
      h('div', { class: 'zs-tramo__cabecera' }, h('h2', {}, st.name), h('p', {}, `Estadio ${st.id} · entrada ${fmt(L.entryFor(first))} fichas`)),
      h('ol', { class: 'sp-torres' }, items));
  });
  const main = h('div', { class: 'zs-mapa' },
    h('div', { class: 'zs-mapa__resumen panel' },
      h('span', { class: 'total', 'aria-label': `${total} de ${max} estrellas` }, icon('estrella'), `${total} / ${max}`),
      h('button', { class: 'btn btn--primario', type: 'button', 'data-fk': 'jugar', onclick: () => showCard(current.level) }, `Jugar Torre ${current.level}`)),
    sections,
    h('ul', { class: 'zs-leyenda-mapa' },
      h('li', {}, h('i', { style: { background: '#53CC55' } }), 'Superada'),
      h('li', {}, h('i', { style: { background: '#F5E525' } }), 'Abierta'),
      h('li', {}, h('i', { style: { background: '#2A3358', 'border-style': 'dashed' } }), 'Con candado: Supera la torre anterior')));
  setHud({ title: 'Subida al Palco', sub: 'Mapa de estadios' });
  show('map', main);
  focusIn('[data-fk="jugar"]');
}

function nodo(s) {
  const cfg = L.levelConfig(s.level);
  const num = cfg.tower;
  if (s.state === 'cerrado') {
    return h('li', { class: 'zs-nodo zs-nodo--cerrado' },
      h('span', { class: 'zs-nodo__num', role: 'img', 'aria-label': `Torre ${num}, con candado. Supera la torre anterior` }, icon('candado')),
      h('span', { class: 'zs-nodo__etq' }, cfg.isBossTower ? 'Jefe' : `Torre ${num}`));
  }
  const label = s.state === 'superado' ? `Torre ${num} del ${cfg.stadiumName}, superada, ${s.stars} de 3 estrellas` : s.state === 'actual' ? `Torre ${num} del ${cfg.stadiumName}, abierta: sube ahora` : `Torre ${num} del ${cfg.stadiumName}, abierta`;
  const est = h('span', { class: 'zs-nodo__estrellas', 'aria-hidden': 'true' }, estrellas(s.stars));
  return h('li', { class: `zs-nodo zs-nodo--${s.state === 'abierto' ? 'abierto' : s.state}` },
    h('button', { class: 'zs-nodo__num sp-nodo-btn', type: 'button', 'aria-label': label, onclick: () => showCard(s.level) },
      h('img', { class: 'sp-nodo-tramo', src: TRAMOS[cfg.tier], alt: '' }), h('span', {}, String(num))),
    s.state === 'actual' ? h('span', { class: 'zs-nodo__etq' }, '¡Sube!') : s.state === 'superado' ? est : h('span', { class: 'zs-nodo__etq' }, 'Abierta'));
}

// ============================== TARJETA DE LA TORRE ================================================

function showCard(level, message = '') {
  const cfg = L.levelConfig(level);
  const entry = L.entryFor(level);
  const stars = ctx.progress.get().stars[level] ?? 0;
  S.cardLevel = level;
  const play = canAfford(entry)
    ? h('button', { class: 'btn btn--primario btn--grande btn--bloque', type: 'button', 'data-fk': 'subir', onclick: () => beginRound(level) }, `¡Pa' arriba! · ${fmt(entry)} fichas`)
    : ctx.wallet.canRecharge()
      ? h('button', { class: 'btn btn--cobrar btn--grande btn--bloque', type: 'button', 'data-fk': 'subir', onclick: () => doRecharge(() => showCard(level)) }, 'Recarga gratis')
      : h('button', { class: 'btn btn--primario btn--grande btn--bloque', type: 'button', disabled: true }, `¡Pa' arriba! · ${fmt(entry)} fichas`);
  const demo = L.view({ ...L.newRoundRecord({ level, seed: '0000000000000000' }) });
  const nuevoTramo = L.isNewTier(level);
  const main = h('div', { class: 'zs-tarjeta-pantalla' },
    h('section', { class: 'zs-tarjeta panel', 'aria-label': `Torre ${cfg.tower}` },
      h('h2', { class: 'zs-tarjeta__titulo' }, `${cfg.stadiumName} · Torre ${cfg.tower}`),
      cfg.isBossTower ? h('p', { class: 'sp-jefe' }, h('img', { src: JEFES[cfg.stadium], alt: '', width: 56, height: 56 }), `Torre jefe: ${cfg.bossTowerName}`) : null,
      nuevoTramo ? h('p', { class: 'sp-nuevo-tramo', role: 'status' }, h('b', {}, '¡Nuevo tramo! '), `Ahora hay ${plural(cfg.traps, 'ujier', 'ujieres')} por piso.`) : null,
      h('div', { class: 'sp-tarjeta__cuerpo' },
        h('ul', { class: 'zs-tarjeta__datos' },
          h('li', {}, h('img', { src: TRAMOS[cfg.tier], alt: `Tramo ${L.TIER_LABELS[cfg.tier]}`, width: 36, height: 36 }), `${plural(cfg.traps, 'ujier', 'ujieres')} por piso`),
          h('li', {}, h('img', { src: banderaImg, alt: '', width: 28, height: 36 }), `Bandera: piso ${cfg.goalFloor}`),
          h('li', { 'aria-label': `Estrellas de la torre: ${stars} de 3` }, h('span', { class: 'zs-barra-estrella__estrellas', 'aria-hidden': 'true' }, estrellas(stars)))),
        h('div', { class: 'sp-mini-caja' }, miniTower(demo))),
      cfg.width - cfg.traps === 1 ? h('p', { class: 'sp-aviso-uno' }, 'Aquí hay un solo puesto libre por piso.') : null,
      h('p', { class: 'zs-regla' }, L.hasSecuredTarget(level) ? 'Llega a la bandera y pasas la torre.' : 'Llega a la bandera y cobra para pasar la torre.'),
      play,
      h('p', { class: 'zs-aviso-error', role: 'status' }, message),
      h('div', { class: 'zs-fila-sec zs-fila-sec--una' },
        h('button', { class: 'btn btn--fantasma', type: 'button', onclick: () => openPanel() }, h('span', { class: 'zs-info__i', 'aria-hidden': 'true' }, 'i'), 'Probabilidades'))));
  setHud({ title: towerTitle(level), sub: stadiumName(level), map: showMap });
  show('card', main);
  focusIn('[data-fk="subir"]');
}

function doRecharge(after) {
  const r = ctx.wallet.recharge();
  if (r?.ok) { say('Recarga lista: ya tienes fichas para jugar.'); after(); } else say('La recarga no está disponible ahora.');
}

// ============================== PRÁCTICA ===========================================================

function startPractice() {
  const rec = L.newPracticeRecord({ seed: L.newSeed() });
  L.saveRecord(storage, rec);
  showPlay(rec);
}

// ============================== RONDA ==============================================================

async function beginRound(level) {
  if (S.starting) return;
  S.starting = true;
  try {
    const entry = L.entryFor(level);
    if (!canAfford(entry)) { showCard(level, 'Te faltan fichas para esta entrada.'); return; }
    const seed = L.newSeed();
    const commit = await sha256Hex(seed);
    if (disposed) return;
    let rec = L.newRoundRecord({ level, seed, commit, prevStars: ctx.progress.get().stars[level] ?? 0 });
    L.saveRecord(storage, rec);
    const paid = ctx.wallet.chargeEntry(entry);
    if (!paid.ok) {
      L.clearRecord(storage, 'normal');
      showCard(level, paid.reason === 'paused' ? 'Tienes una pausa voluntaria activa.' : 'Te faltan fichas para esta entrada.');
      return;
    }
    rec = { ...rec, charged: true };
    L.saveRecord(storage, rec);
    ctx.round.start();
    showPlay(rec);
  } finally {
    S.starting = false;
  }
}

function showPlay(rec) {
  S.rec = rec;
  S.ending = false;
  S.lock = false;
  S.rematch = null;
  const v = L.view(rec);
  const p = { lastCash: v.cashNow, msg: '', focusIdx: 0, dragged: false, startXY: null };
  S.p = p;
  p.tower = buildTower(v, { interactive: true });
  p.mini = h('div', { class: 'sp-mini-caja' });
  p.marco = h('div', { class: 'sp-marco' }, p.tower.box, p.mini);
  p.tablero = h('section', { class: 'sp-tablero', 'aria-label': 'Gradería' }, p.marco);
  p.aviso = h('div', { class: 'zs-aviso' });
  p.datos = h('section', { class: 'zs-datos panel', 'aria-label': v.practice ? 'Tu práctica' : 'Tu ronda' });
  p.acciones = h('div', { class: 'zs-acciones' });
  p.cobrar = h('button', { class: 'btn zs-cobrar-sec', type: 'button', 'data-fk': 'cobrar', onclick: onCash }, 'Cobrar');
  p.seguir = h('button', { class: 'btn btn--fantasma btn--bloque sp-seguir', type: 'button', 'data-fk': 'seguir', onclick: () => focusSeat() }, 'Seguir subiendo');
  // Mirar la torre (deslizar) nunca elige un puesto: un arrastre anula el toque siguiente.
  p.tower.box.addEventListener('pointerdown', (e) => { p.dragged = false; p.startXY = [e.clientX, e.clientY]; }, { passive: true });
  p.tower.box.addEventListener('pointermove', (e) => {
    if (p.startXY && Math.hypot(e.clientX - p.startXY[0], e.clientY - p.startXY[1]) > 8) p.dragged = true;
  }, { passive: true });
  p.tower.box.addEventListener('keydown', onTowerKey);
  const main = h('div', { class: `zs-juego sp-juego${v.practice ? ' zs-juego--practica' : ''}` }, p.aviso, p.tablero, p.datos, p.acciones);
  setHud(v.practice
    ? { title: 'Práctica', sub: 'Subida al Palco', info: true }
    : { title: towerTitle(rec.level), sub: stadiumName(rec.level), info: true });
  show(v.practice ? 'practice' : 'round', main);
  refresh(v, { first: true, instant: true });
  if (v.practice && !v.over) say(`${L.TOWERS_PRACTICE.rule} ${practiceStep(v).text}`);
  else if (!v.over) say(`Piso ${v.floor + 1} de ${v.goal}, ${plural(v.width, 'puesto', 'puestos')}, ${plural(v.traps, 'ujier', 'ujieres')}.`);
  later(() => (v.over ? stage.querySelector('[data-fk="principal"]') : focusSeat(true)), 60);
  if (v.over) later(() => endFlow(true), 0);
}

function refresh(v, { first = false, instant = false, newFloor = null, reveal = false } = {}) {
  const p = S.p;
  paintTower(p.tower, v, { reveal: reveal || (v.over && first), newFloor });
  p.mini.replaceChildren(miniTower(v));
  p.marco.classList.toggle('is-meta', v.goalReached && !v.over);
  renderAviso(v);
  renderDatos(v, { first });
  renderAcciones(v);
  p.tablero.querySelector('.zs-pie-tablero')?.remove();
  if (!v.practice && v.floor === 0 && !v.over && S.rec.commit) {
    p.tablero.append(h('p', { class: 'zs-pie-tablero' }, `Ronda verificable · huella ${S.rec.commit.slice(0, 8)}…${S.rec.commit.slice(-4)}`));
  }
  scrollToFloor(p.tower, v.over ? Math.max(1, v.floor) : v.floor + 1, instant);
  scheduleFit();
}

function focusSeat(noScroll = false) {
  const p = S.p;
  if (!p || S.view === 'results') return;
  const v = L.view(S.rec);
  if (v.over) return;
  const row = p.tower.rows.find((r) => r.f === v.floor + 1);
  const b = row?.seats[p.focusIdx] ?? row?.seats[0];
  b?.focus({ preventScroll: noScroll || true });
}

function practiceStep(v) {
  if (v.over) return { n: 4, avatar: v.fallen ? 'ujier' : 'contento', text: 'Aquí estaban los ujieres.', note: v.fallen ? 'Este era el mío, pero en la práctica no pierdes nada.' : 'Desde el piso 3 el ujier puede estar en cualquier puesto.' };
  if (v.goalReached) return { n: 3, avatar: 'contento', text: '¡Bandera! Ya pasaste la torre. ¿Cobras o sigues?' };
  if (v.floor >= 1) return { n: 2, avatar: 'contento', text: '¡Libre! Cada piso que subes sube tu premio.' };
  return { n: 1, avatar: 'neutral', text: 'Elige un puesto. En cada piso me escondo yo.' };
}

function globo({ avatar, paso, texto, nota }) {
  return h('div', { class: 'zs-globo', role: 'status' },
    h('img', { class: 'zs-globo__avatar', src: GUM[avatar], alt: avatar === 'ujier' ? 'Gumersindo, el ujier' : 'Gumersindo, el acomodador', width: 68, height: 68 }),
    h('div', { class: 'zs-globo__burbuja' },
      paso ? h('p', { class: 'zs-globo__paso' }, paso) : null,
      h('p', { class: 'zs-globo__texto' }, texto),
      nota ? h('p', { class: 'zs-globo__nota' }, nota) : null));
}

function renderAviso(v) {
  const p = S.p;
  if (!v.practice) { p.aviso.replaceChildren(); return; }
  const st = practiceStep(v);
  const key = `p${st.n}${st.avatar}`;
  if (p.avisoKey === key) return;
  p.avisoKey = key;
  fill(p.aviso,
    v.over ? null : h('p', { class: 'zs-aviso-practica' }, L.TOWERS_PRACTICE.rule),
    globo({ avatar: st.avatar, paso: v.over ? null : `${st.n} de 3`, texto: st.text, nota: st.note }));
}

/** Barra de altura: "Piso p de meta" o, pasada la bandera, "Siguiente estrella: piso p de q". */
function heightBar(v) {
  let texto; let valor; let label;
  if (!v.practice && v.goalReached) {
    const ns = L.nextStar(v.cfg, v.floor);
    if (ns) {
      texto = ['Siguiente estrella: ', h('b', {}, `piso ${v.floor} de ${ns.target}`)];
      valor = Math.round((v.floor / ns.target) * 100);
      label = `Siguiente estrella: piso ${v.floor} de ${ns.target}. Ya tienes ${v.stars} ${v.stars === 1 ? 'estrella' : 'estrellas'}.`;
    } else { texto = ['¡Tres estrellas!']; valor = 100; label = 'Tienes las tres estrellas.'; }
  } else {
    const filled = Math.min(v.floor, v.goal);
    texto = [h('b', {}, `Piso ${filled} de ${v.goal}`)];
    valor = Math.round((filled / v.goal) * 100);
    label = `Piso ${filled} de ${v.goal}`;
  }
  return h('div', { class: 'zs-barra-estrella sp-altura', role: 'group', 'aria-label': label },
    h('span', { class: 'zs-barra-estrella__texto', 'aria-hidden': 'true' }, texto),
    h('span', { class: 'zs-barra-estrella__pista', 'aria-hidden': 'true' }, h('span', { style: { '--valor': `${valor}%` } })));
}

function renderDatos(v, { first = false } = {}) {
  const p = S.p;
  if (v.over && v.practice) {
    p.datos.replaceChildren(h('p', { class: 'zs-nota-practica zs-nota-practica--sola' }, 'En la práctica no pierdes ni ganas fichas.'));
    return;
  }
  const num = h('span', { 'data-cash': '' }, fmt(first ? v.cashNow : p.lastCash));
  const premio = v.floor === 0
    ? h('p', { class: 'zs-premio zs-premio--vacio' }, 'Elige un puesto para subir')
    : h('p', { class: 'zs-premio' }, h('span', { class: 'zs-premio__etq' }, 'Si cobras ahora:'),
      h('span', { class: 'zs-premio__valor' }, icon('ficha'), num, ' ', h('small', {}, v.practice ? 'fichas de práctica' : 'fichas')));
  let msg = null;
  if (!v.practice && v.goalReached) {
    const secured = L.hasSecuredTarget(S.rec.level);
    const txt = secured
      ? (p.msg === 'estrella' ? '¡Estrella! Es tuya.' : v.stars >= 3 ? '¡Tres estrellas! Ya puedes cobrar tus fichas.' : '¡Torre superada! Cobra tus fichas o sigue por la estrella.')
      : (p.msg === 'estrella' ? '¡Otra estrella en juego! Cobra para asegurarla.' : v.stars >= 3 ? '¡Tres estrellas! Cobra para pasar la torre.' : '¡Bandera alcanzada! Cobra ahora para pasar la torre.');
    msg = h('p', { class: 'zs-mensaje-meta' }, txt);
  }
  fill(p.datos, premio, heightBar(v), msg);
  if (v.floor > 0 && !first && p.lastCash !== v.cashNow) {
    countTo(num, p.lastCash, v.cashNow);
    num.parentElement.classList.add('is-sube');
  }
  p.lastCash = v.cashNow;
}

function renderAcciones(v) {
  const p = S.p;
  if (v.practice && v.over) {
    p.acciones.replaceChildren(
      h('button', { class: 'btn btn--primario btn--grande btn--bloque', type: 'button', 'data-fk': 'principal', onclick: () => { L.clearRecord(storage, 'practice'); showCard(1); } }, '¡A la Torre 1!'),
      h('button', { class: 'btn btn--fantasma btn--bloque', type: 'button', onclick: () => { L.clearRecord(storage, 'practice'); startPractice(); } }, 'Repetir práctica'));
    return;
  }
  const hot = v.goalReached && !v.over;
  p.cobrar.className = hot ? `btn btn--cobrar${noFlash() ? '' : ' is-latiendo'}` : 'btn zs-cobrar-sec';
  p.cobrar.disabled = !v.canCash;
  fill(p.acciones, p.cobrar, hot ? p.seguir : null);
  p.acciones.classList.toggle('sp-acciones--doble', hot); // en la bandera: Cobrar y Seguir subiendo, lado a lado
}

// --- Interacción con la torre ---------------------------------------------------------------------------

function lockFor(ms) { S.lock = true; later(() => { S.lock = false; }, ms); }

function bounceActive() {
  const v = L.view(S.rec);
  const row = S.p.tower.rows.find((r) => r.f === v.floor + 1);
  if (!row || reduced()) return;
  row.el.classList.remove('sp-rebote'); void row.el.offsetWidth; row.el.classList.add('sp-rebote');
}

function onSeat(f, c) {
  sfx.unlock();
  if (S.modalOpen || (S.view !== 'round' && S.view !== 'practice') || S.ending) return;
  const p = S.p;
  if (p.dragged) { p.dragged = false; return; } // deslizar nunca elige
  const v0 = L.view(S.rec);
  if (v0.over) return;
  if (f !== v0.floor + 1) { bounceActive(); return; }
  if (S.lock) return;
  lockFor(reduced() ? 120 : 280);
  p.focusIdx = c;
  const r = L.applyPick(S.rec, c);
  let rec = r.record;
  L.saveRecord(storage, rec); // DG-02: la elección queda guardada antes que nada
  S.rec = rec;
  const ev = r.events;
  if (rec.kind === 'normal' && L.hasSecuredTarget(rec.level) && ev.stars > rec.savedStars) rec = saveStars(rec, ev.stars); // META ASEGURADA solo en Torre 1 (D-36)
  const v = L.view(rec);
  p.msg = ev.starJustReached ? 'estrella' : '';
  if (ev.usher) {
    S.ending = true;
    p.cobrar.disabled = true;
    paintTower(p.tower, v, { reveal: false });
    p.marco.classList.add('is-oscuro');
    sfx.play('whistle');
    if (ctx.settings.vibration && !reduced() && navigator.userActivation?.hasBeenActive && navigator.vibrate) navigator.vibrate(40);
    if (!reduced()) { p.marco.classList.remove('sp-sacude'); void p.marco.offsetWidth; p.marco.classList.add('sp-sacude'); }
    say('Ujier. Ronda terminada.');
    later(() => { p.marco.classList.remove('is-oscuro'); refresh(L.view(S.rec), { reveal: true }); sfx.play('reveal'); }, reduced() ? 200 : 520);
    later(() => endFlow(false), reduced() ? 600 : 1700);
    return;
  }
  refresh(v, { newFloor: v.floor });
  sfx.play('seat', { streak: ev.floor });
  if (ev.top) {
    S.ending = true;
    p.cobrar.disabled = true;
    sfx.play('top');
    say('Llegaste al palco. Cobro automático.');
    later(() => endFlow(false), reduced() ? 400 : 1100);
    return;
  }
  if (ev.goalJustReached) {
    sfx.play('goal');
    if (!v.practice) showBanner();
    say(v.practice
      ? 'Bandera alcanzada. Ahora tú decides: cobrar o seguir.'
      : L.hasSecuredTarget(rec.level)
        ? `Torre superada. Si cobras ahora: ${fmt(v.cashNow)} fichas.`
        : `Bandera alcanzada. Cobra ahora para pasar la torre (${fmt(v.cashNow)} fichas).`);
  } else if (ev.starJustReached) {
    sfx.play('star');
    say(L.hasSecuredTarget(rec.level) ? 'Estrella. Es tuya.' : 'Alcanzaste otra estrella. Cobra para asegurarla.');
  } else {
    say(`Puesto libre. Subes al piso ${v.floor}. Si cobras ahora: ${fmt(v.cashNow)} fichas.`);
  }
  later(() => focusSeat(true), 40);
}

function saveStars(rec, stars) {
  const res = ctx.progress.completeLevel({ level: rec.level, stars, countPass: rec.savedStars === 0 });
  const next = { ...rec, savedStars: stars, starFichas: rec.starFichas + (res.fichas ?? 0), newStars: rec.newStars + (res.newStars ?? 0), xpStars: rec.xpStars + (res.xp ?? 0) };
  L.saveRecord(storage, next);
  S.rec = next;
  return next;
}

function showBanner() {
  const secured = L.hasSecuredTarget(S.rec?.level ?? 1);
  const b = h('div', { class: 'zs-pancarta zs-pancarta--sobre', role: 'status' }, h('img', { src: pancartaImg, alt: '' }), h('p', { class: 'zs-pancarta__texto' }, secured ? '¡Torre superada!' : '¡Bandera alcanzada!'));
  S.p.datos.append(b);
  scheduleFit();
  later(() => { b.remove(); scheduleFit(); }, 1900);
}

function onCash() {
  sfx.unlock();
  if (S.lock || S.modalOpen || S.ending) return;
  const v0 = L.view(S.rec);
  if (!v0.canCash) return;
  S.ending = true;
  sfx.play('cash');
  const rec = L.applyCashout(S.rec);
  S.rec = rec;
  L.saveRecord(storage, rec);
  const v = L.view(rec);
  S.p.cobrar.disabled = true;
  refresh(v, { reveal: true });
  sfx.play('reveal');
  say(v.practice ? 'Cobraste en la práctica. Mira dónde estaban los ujieres.' : `Cobraste ${fmt(v.cashNow)} fichas.`);
  later(() => endFlow(false), reduced() ? 300 : 900);
}

function onTowerKey(ev) {
  if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
  const el = document.activeElement;
  const c = Number(el?.dataset?.c);
  if (!Number.isInteger(c) || el.dataset.f === undefined) return;
  const v = L.view(S.rec);
  const row = S.p.tower.rows.find((r) => r.f === v.floor + 1);
  if (!row || Number(el.dataset.f) !== row.f) return;
  const d = { ArrowRight: 1, ArrowLeft: -1, d: 1, a: -1, D: 1, A: -1 }[ev.key];
  if (!d) return;
  ev.preventDefault();
  const j = Math.min(v.width - 1, Math.max(0, c + d));
  S.p.focusIdx = j;
  for (const [i, b] of row.seats.entries()) b.tabIndex = i === j ? 0 : -1;
  row.seats[j].focus({ preventScroll: true });
}

// ============================== FIN DE RONDA =======================================================

function endFlow(resumed) {
  const rec = S.rec;
  const v = L.view(rec);
  if (!v.over) return;
  S.ending = true;
  if (rec.kind === 'practice') { endPractice(rec); return; }
  const done = rec.settled ? rec : settleRound(rec);
  showResults(done, resumed);
}

function endPractice(rec) {
  // Práctica: nada de chargeEntry, round.*, payout, xp ni missions.
  if (!rec.done) {
    const done = { ...rec, done: true };
    L.saveRecord(storage, done);
    S.rec = done;
  }
  if (!ctx.progress.get().tutorialDone) ctx.progress.markTutorialDone();
  const vv = L.view(S.rec);
  S.p.marco.classList.remove('is-oscuro');
  refresh(vv, { reveal: true });
  sfx.play('reveal');
  say(`${practiceStep(vv).text} ${practiceStep(vv).note ?? ''}`);
  S.ending = false;
  later(() => stage.querySelector('[data-fk="principal"]')?.focus({ preventScroll: true }), 60);
}

/** Liquida una ronda con fichas, en el orden del contrato. Marca `settled` ANTES de pagar: nunca se paga dos veces. */
function settleRound(rec) {
  const s = L.settlement(rec);
  const balanceBefore = ctx.wallet.balance;
  let cur = { ...rec, settled: { outcome: s.outcome, passed: s.passed, stars: s.stars, payout: s.payout, paid: 0, xp: s.xp, xpTotal: s.xp, balanceBefore, balanceAfter: balanceBefore, floors: s.floor, missions: [] } };
  L.saveRecord(storage, cur);
  let paid = 0;
  if (s.payout > 0) paid = ctx.wallet.payout(s.payout);
  ctx.xp.add(s.xp);
  let missions = [];
  if (s.floor > 0) missions = (ctx.missions.track('towersFloors', s.floor) ?? []).map((m) => (typeof m === 'string' ? m : m?.id)).map((id) => DAILY_MISSIONS.find((d) => d.id === id)?.text ?? 'Misión cumplida');
  if (s.stars > cur.savedStars) cur = saveStars(cur, s.stars); // red de seguridad (también si salió el ujier, D-29)
  ctx.round.end({
    level: cur.level,
    seed: cur.seed,
    commit: cur.commit,
    summary: s.usher ? `Ujier en piso ${s.floor + 1} (${s.stars}★)` : `Piso ${s.floor} (+${paid} fichas · ${s.stars}★)`,
  });
  cur = { ...cur, settled: { ...cur.settled, paid, xpTotal: s.xp + cur.xpStars, balanceAfter: ctx.wallet.balance, missions } };
  L.saveRecord(storage, cur);
  S.rec = cur;
  return cur;
}

// ============================== RESULTADOS =========================================================

const fila = (a, b) => h('p', { class: 'zs-resumen__fila' }, h('span', {}, a), h('b', {}, b));

function showResults(rec, resumed = false) {
  S.rec = rec;
  const v = L.view(rec);
  const st = rec.settled;
  const level = rec.level;
  const cfg = v.cfg;
  const entry = rec.entry;
  const passed = st.passed;
  const phrase = cfg.isBossTower && passed && st.outcome !== 'palco' ? '¡Le ganaste la torre a la mascota! Se abre un estadio nuevo.' : L.resultText(st.outcome, st.paid);
  const avatar = st.outcome.startsWith('ujier') ? 'ujier' : 'contento';
  const last = level >= L.LAST_LEVEL;
  const principalLabel = cfg.isBossTower ? 'Siguiente estadio' : 'Siguiente torre';
  const next = h('button', { class: 'btn btn--primario btn--grande btn--bloque', type: 'button', 'data-fk': 'principal', onclick: () => leaveResults(() => showCard(level + 1)) }, principalLabel);
  const mapOnly = h('button', { class: 'btn btn--primario btn--grande btn--bloque', type: 'button', 'data-fk': 'principal', onclick: () => leaveResults(showMap) }, 'Ver el mapa');
  const rematchLabel = canAfford(entry) ? `Revancha · ${fmt(entry)} fichas` : 'Recarga gratis';
  const rematchAction = () => {
    if (!canAfford(entry)) { doRecharge(() => showResults(S.rec)); return; }
    leaveResults(() => beginRound(level));
  };
  const rematch = (primary) => h('button', { class: primary ? 'btn btn--revancha btn--grande btn--bloque' : 'btn btn--revancha', type: 'button', 'data-fk': primary ? 'principal' : 'revancha', onclick: rematchAction }, rematchLabel);
  const detalle = h('section', { class: 'zs-detalle panel', hidden: true, 'aria-label': 'Detalle de la ronda' },
    fila('Entrada', `${fmt(entry)} fichas`),
    fila('Pisos subidos', String(v.floor)),
    fila('Premio', v.floor > 0 ? `×${NF2.format(L.displayMultiplier(floorMultiplier(v.floor, v.width, v.traps)))}` : '—'),
    fila('Fichas de la ronda', fmt(st.paid)),
    rec.starFichas > 0 ? fila('Por estrellas nuevas', `+${fmt(rec.starFichas)}`) : null,
    fila('Nivel de jugador', `+${fmt(st.xpTotal)}`),
    st.missions.length ? fila('Misión cumplida', st.missions.join(' · ')) : null,
    h('button', { class: 'btn btn--fantasma btn--bloque', type: 'button', onclick: () => openVerify() }, 'Verificar ronda'));
  const detalleBtn = h('button', { type: 'button', class: 'zs-enlace-detalle', 'aria-expanded': 'false', onclick: (e) => {
    const open = detalle.hidden;
    detalle.hidden = !open;
    e.currentTarget.setAttribute('aria-expanded', String(open));
  } }, 'Ver detalle');
  const numNode = h('span', { 'data-origen-fichas': '' }, fmt(st.paid));
  const premio = h('section', { class: 'zs-resultados__premio panel sp-premio', 'aria-label': 'Lo que ganaste' },
    st.stars > 0
      ? h('img', { class: 'zs-resultados__sello', src: SELLOS[st.stars], alt: `${st.stars} de 3 estrellas` })
      : h('span', { class: 'zs-barra-estrella__estrellas zs-resultados__sello-vacio', role: 'img', 'aria-label': '0 de 3 estrellas' }, estrellas(0)),
    h('div', { class: 'zs-resultados__cobro' },
      h('p', { class: 'sp-frase', 'aria-hidden': 'true' }, phrase), // en pantallas bajas sustituye al globo (CSS)
      h('p', { class: 'grande' }, numNode, ' ', h('small', {}, 'fichas')),
      rec.starFichas > 0 ? h('p', {}, `+${fmt(rec.starFichas)} por ${plural(rec.newStars, 'estrella nueva', 'estrellas nuevas')}`) : null,
      passed && st.stars < 3 ? h('p', { class: 'suave' }, `${st.stars + 1}.ª estrella: piso ${st.stars === 1 ? cfg.star2Floor : cfg.star3Floor}.`) : null));
  const tower = buildTower(v, { interactive: false });
  tower.box.classList.add('sp-torre--res');
  paintTower(tower, v, { reveal: true });
  const main = h('div', { class: `zs-resultados sp-resultados sp-res--${st.outcome}${passed ? ' sp-res--superada' : ''}` },
    passed ? h('div', { class: 'zs-pancarta sp-pancarta-res' }, h('img', { src: pancartaImg, alt: '' }), h('p', { class: 'zs-pancarta__texto' }, '¡Torre superada!')) : null,
    globo({ avatar, texto: phrase }),
    premio,
    h('section', { class: 'sp-resultados__torre', 'aria-labelledby': 'sp-t-rev' },
      h('h2', { id: 'sp-t-rev' }, 'Aquí estaban los ujieres'), h('div', { class: 'sp-marco sp-marco--res' }, tower.box)),
    h('div', { class: 'zs-resultados__botones' },
      passed ? (last ? mapOnly : next) : rematch(true),
      passed ? h('div', { class: 'zs-fila-sec zs-fila-sec--una' }, rematch(false)) : null,
      h('div', { class: 'zs-enlaces' },
        h('button', { type: 'button', class: 'zs-enlace-info', onclick: () => openPanel() }, h('span', { class: 'zs-info__i', 'aria-hidden': 'true' }, 'i'), 'Probabilidades'),
        detalleBtn),
      detalle));
  setHud({ title: 'Resultados', sub: towerTitle(level), map: () => leaveResults(showMap) });
  show('results', main);
  S.rematch = rematchAction;
  S.ending = false;
  S.resTower = tower;
  scrollToFloor(tower, Math.max(1, v.floor), true);
  if (!resumed) {
    countTo(numNode, 0, st.paid, { dur: 700 });
    if (st.paid > 0) {
      later(() => flyChips(premio, document.querySelector('.topbar .chip-fichas'), st.stars >= 1 ? 10 : 6), 120);
      later(() => sfx.play('crowd'), 80);
    }
    if (passed) sfx.play(st.stars >= 2 ? 'star' : 'goal');
  }
  say(`${phrase} ${passed ? 'Torre superada.' : ''} ${st.stars} de 3 estrellas.`);
  later(() => stage.querySelector('[data-fk="principal"]')?.focus({ preventScroll: true }), 80);
}

function leaveResults(next) {
  L.clearRecord(storage, 'normal');
  S.rec = null;
  S.resTower = null;
  next();
}

// ============================== PANEL "ℹ PROBABILIDADES" ===========================================

function panelContext() {
  const rec = S.rec;
  if (rec && (S.view === 'round' || S.view === 'practice' || S.view === 'results')) {
    const v = L.view(rec);
    return { v, rec, level: v.practice ? L.TOWERS_PRACTICE.referenceLevel : rec.level, practice: v.practice };
  }
  return { v: null, rec: null, level: S.cardLevel ?? 1, practice: false };
}

function openPanel() {
  const { v, rec, level, practice } = panelContext();
  const cfg = L.levelConfig(level);
  const entry = practice ? L.practiceEntry() : L.entryFor(level);
  const floor = v ? v.floor : 0;
  const inRound = v && !v.over;
  const W = cfg.width; const T = cfg.traps;
  const goal = practice ? L.TOWERS_PRACTICE.goalFloor : cfg.goalFloor;
  const floors = cfg.floors;
  const reachTop = v ? v.reachTop : L.view({ ...L.newRoundRecord({ level, seed: '0000000000000000' }) }).reachTop;
  const reachGoal = v ? v.reachGoal : L.view({ ...L.newRoundRecord({ level, seed: '0000000000000000' }) }).reachGoal;
  const cap = L.ECONOMY.payoutCapFichas;
  const palcoFichas = towersPayout(entry, floors, W, T);
  const ahora = [
    inRound ? `Piso ${floor + 1}: ` : 'Cada piso: ', `${plural(W - T, 'puesto libre', 'puestos libres')} de ${W} (`, h('b', {}, pct((W - T) / W, 2)), ' de pasar). ',
    practice && inRound && floor < L.TOWERS_PRACTICE.guaranteedFloors ? 'Práctica: tus 2 primeros pisos siempre están libres. ' : '',
  ];
  const rows = L.probabilityRows({ ...cfg, goalFloor: goal, star2Floor: practice ? -1 : cfg.star2Floor, star3Floor: practice ? -1 : cfg.star3Floor }, entry, floor);
  const tabla = h('table', { class: 'zs-tabla' },
    h('caption', { class: 'sr-only' }, 'Fichas, premio y probabilidad de llegar, por piso'),
    h('thead', {}, h('tr', {}, ['Piso', 'Te llevas', 'Premio', 'Llegar'].map((t) => h('th', { scope: 'col' }, t)))),
    h('tbody', {}, rows.map((r) => h('tr', { class: r.now && inRound ? 'actual' : '' },
      h('td', {}, `${r.f}${r.now && inRound ? ' · ahora' : ''}${r.tag === 'bandera' ? ' · bandera' : r.tag === '2★' ? ' · ★★' : r.tag === '3★' ? ' · ★★★' : r.tag === 'palco' ? ' · palco' : ''}`),
      h('td', {}, fmt(r.fichas)), h('td', {}, `×${NF2.format(L.displayMultiplier(r.mult))}`), h('td', {}, pct(r.reach, 1))))));
  const secured = L.hasSecuredTarget(level);
  const reglas = h('ul', { class: 'zs-reglas' },
    h('li', {}, 'Cada torre tiene un solo tramo para todos sus pisos. Al empezar la ronda se fija dónde está el ujier de cada piso, y no cambia nunca ni depende de lo que elijas.'),
    h('li', {}, 'Eliges un puesto por piso. Si está libre, subes y sube lo que te llevas; puedes cobrar desde el primer piso.'),
    h('li', {}, secured
      ? 'En la Torre 1, llegas a la bandera y pasas la torre en ese mismo piso, aunque luego salga el ujier. En ese caso pierdes las fichas de la ronda, pero no la torre ni las estrellas.'
      : 'Desde la Torre 2, debes cobrar en la bandera o más arriba (o llegar al palco) para pasar la torre y conservar tus estrellas. Si sale ujier antes de cobrar, pierdes la ronda.'),
    h('li', {}, secured
      ? 'En la Torre 1 las estrellas se quedan al alcanzarlas; su premio fijo se paga aunque salga el ujier. Las fichas de la ronda solo se ganan al cobrar o al llegar al palco.'
      : 'Las estrellas de 1★, 2★ y 3★ se ganan al cobrar en o por encima de su piso (o al llegar al palco).'),
    h('li', {}, 'Cada ronda, incluida la Revancha, cuesta la entrada del estadio. El cobro se redondea hacia abajo y tiene un tope por ronda.'),
    h('li', {}, 'No hay ayudas ni trucos, y las probabilidades son fijas: no cambian según cómo juegues.'));
  const body = [
    h('h2', { id: 'zs-t-prob', class: 'zs-modal__titulo' }, practice ? 'Probabilidades · Práctica' : `Probabilidades · ${cfg.stadiumName}, Torre ${cfg.tower}`),
    h('button', { class: 'btn btn--icono btn--fantasma zs-modal__cerrar', type: 'button', 'aria-label': 'Cerrar', 'data-fk': 'cerrar', onclick: () => closePanel(true) }, icon('cerrar')),
    h('p', { class: 'zs-regla' }, secured ? 'Llega a la bandera y pasas la torre.' : 'Llega a la bandera y cobra para pasar la torre.'),
    h('p', { class: 'destacado' }, ahora),
    h('p', {}, `Tramo ${L.TIER_LABELS[cfg.tier]}: ${plural(W, 'puesto', 'puestos')} y ${plural(T, 'ujier', 'ujieres')} por piso. `,
      floor >= goal ? 'Ya pasaste la torre. ' : ['Superar la torre (bandera en el piso ', String(goal), ') desde aquí: '],
      floor >= goal ? null : h('strong', { class: 'texto-premio' }, pct(reachGoal, 1)),
      floor >= goal ? null : '. ', 'Llegar al palco desde aquí: ', h('strong', { class: 'texto-premio' }, pct(reachTop, 2)),
      `. Entrada: ${fmt(entry)} fichas${practice ? ' (la práctica no cobra nada)' : ''}.`),
    h('p', {}, `Premio del palco: ${fmt(palcoFichas)} fichas${palcoFichas >= cap ? ` (llegaste al tope por ronda: ${fmt(cap)} fichas)` : `. Tope por ronda: ${fmt(cap)} fichas`}.`),
    h('div', { class: 'zs-tabla-wrap', 'data-qa-scrollable': '' }, tabla),
    h('p', { class: 'zs-formula' }, h('b', {}, 'Cómo se calcula: '), `premio = ${String(L.DEFAULT_FACTOR).replace('.', ',')} × (${W} ÷ ${W - T}) elevado al piso; te llevas la entrada × el premio, redondeado hacia abajo. «Llegar» es la probabilidad de pasar esos pisos seguidos desde el primero.`),
    h('h3', { class: 'zs-modal__sub' }, 'Reglas completas'),
    reglas,
    verifySection(rec, v),
    h('div', { class: 'zs-modal__enlaces' },
      inRound && !practice ? null : h('button', { class: 'btn btn--fantasma', type: 'button', onclick: () => { closePanel(false); repeatPractice(); } }, 'Repetir la práctica'),
      h('button', { class: 'btn btn--revancha', type: 'button', onclick: () => closePanel(true) }, 'Entendido'))];
  mountModal(body);
}

function repeatPractice() {
  if (S.view === 'round' && S.rec && !L.view(S.rec).over) return;
  if (S.view === 'results') L.clearRecord(storage, 'normal');
  L.clearRecord(storage, 'practice');
  startPractice();
}

function verifySection(rec, v) {
  const done = Boolean(rec && rec.kind === 'normal' && v?.over);
  const commit = rec?.kind === 'normal' ? rec.commit : null;
  const lines = [];
  if (!rec || rec.kind !== 'normal') {
    lines.push(h('p', {}, 'Cada ronda con fichas es verificable: la huella de su semilla aparece antes del primer piso y la semilla se publica al terminar.'));
  } else {
    lines.push(h('p', {}, commit ? ['Huella de esta ronda (se fijó antes del primer piso): ', h('code', { class: 'zs-codigo' }, commit)] : 'Esta ronda no tiene huella guardada.'));
    lines.push(h('p', {}, done ? ['Semilla de la ronda: ', h('code', { class: 'zs-codigo' }, rec.seed)] : 'La semilla se publica al terminar la ronda.'));
    if (done && commit) lines.push(h('p', { class: 'zs-verif-ok' }, sha256HexSync(rec.seed) === commit ? '✓ La huella coincide con la semilla.' : '✗ La huella no coincide.'));
  }
  lines.push(h('p', { class: 'zs-formula' }, 'Para comprobarla: calcula el SHA-256 del texto de la semilla (16 caracteres hexadecimales); debe ser igual a la huella. La torre sale de esa semilla con las reglas publicadas: generateTower sobre createChildRng(semilla leída como número hexadecimal, "subida-al-palco") en src/rules/towers.js y rng.js.'));
  return h('section', { class: 'zs-verif' }, h('h3', { class: 'zs-modal__sub' }, 'Ronda verificable'), lines);
}

function openVerify() {
  const rec = S.rec;
  const v = rec ? L.view(rec) : null;
  const ujieres = v ? v.trapRows.map((t, i) => `piso ${i + 1}: ${t.length > 1 ? 'puestos' : 'puesto'} ${t.map((c) => c + 1).join(', ')}`) : [];
  mountModal([
    h('h2', { id: 'zs-t-prob', class: 'zs-modal__titulo' }, 'Verificar ronda'),
    h('button', { class: 'btn btn--icono btn--fantasma zs-modal__cerrar', type: 'button', 'aria-label': 'Cerrar', 'data-fk': 'cerrar', onclick: () => closePanel(true) }, icon('cerrar')),
    verifySection(rec, v),
    ujieres.length ? h('p', {}, `Ujieres de esta ronda: ${ujieres.join('; ')}.`) : null,
    h('button', { class: 'btn btn--revancha btn--bloque', type: 'button', onclick: () => closePanel(true) }, 'Entendido'),
  ]);
}

function mountModal(children) {
  closePanel(false);
  modalOpener = document.activeElement;
  modalEl = h('div', { class: 'zs-modal-fondo is-activa', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'zs-t-prob' }, h('div', { class: 'zs-modal' }, children));
  modalEl.addEventListener('click', (e) => { if (e.target === modalEl) closePanel(true); });
  document.body.append(modalEl);
  root.inert = true;
  S.modalOpen = true;
  sfx.unlock();
  sfx.play('tap');
  later(() => modalEl?.querySelector('[data-fk="cerrar"]')?.focus({ preventScroll: true }), 30);
}

function closePanel(restore) {
  if (!modalEl) return;
  modalEl.remove();
  modalEl = null;
  root.inert = false;
  S.modalOpen = false;
  if (restore && modalOpener?.isConnected) modalOpener.focus({ preventScroll: true });
  else if (restore) later(() => stage.querySelector('button:not([disabled])')?.focus({ preventScroll: true }), 30);
  modalOpener = null;
}

// ============================== TECLADO GLOBAL =====================================================

function scrollTowerBy(dir) {
  const box = S.p?.tower?.box ?? S.resTower?.box;
  if (box) box.scrollBy({ top: dir * box.clientHeight * 0.8, behavior: reduced() ? 'auto' : 'smooth' });
}

function handleKey(e) {
  if (disposed || e.altKey || e.ctrlKey || e.metaKey || hasOpenModal()) return;
  if (modalEl) {
    if (e.key === 'Escape') { e.preventDefault(); closePanel(true); return; }
    if (e.key === 'Tab') {
      const f = [...modalEl.querySelectorAll('button, a[href], [tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled);
      if (!f.length) return;
      const first = f[0]; const lastEl = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastEl.focus(); } else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); first.focus(); }
    }
    return;
  }
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (S.view === 'round' || S.view === 'practice') {
    const v = S.rec ? L.view(S.rec) : null;
    if (k === 'c') { e.preventDefault(); onCash(); }
    else if (k === 'i') { e.preventDefault(); openPanel(); }
    else if (k === 'Escape') { e.preventDefault(); ctx.onExit(); }
    else if (k === 'PageUp') { e.preventDefault(); scrollTowerBy(-1); }
    else if (k === 'PageDown') { e.preventDefault(); scrollTowerBy(1); }
    else if (v && !v.over && /^[1-9]$/.test(k) && Number(k) <= v.width) { e.preventDefault(); onSeat(v.floor + 1, Number(k) - 1); }
    else if (v && !v.over && (k === 'Enter' || k === ' ') && !document.activeElement?.matches?.('button')) { e.preventDefault(); onSeat(v.floor + 1, S.p.focusIdx); }
  } else if (S.view === 'results') {
    if (k === 'r') { e.preventDefault(); S.rematch?.(); }
    else if (k === 'i') { e.preventDefault(); openPanel(); }
    else if (k === 'PageUp') { e.preventDefault(); scrollTowerBy(-1); }
    else if (k === 'PageDown') { e.preventDefault(); scrollTowerBy(1); }
    else if (k === 'Escape') { e.preventDefault(); leaveResults(showMap); }
  } else if (S.view === 'card') {
    if (k === 'i') { e.preventDefault(); openPanel(); } else if (k === 'Escape') { e.preventDefault(); showMap(); }
  } else if (S.view === 'map' && k === 'Escape') { e.preventDefault(); ctx.onExit(); }
}

// ============================== MONTAJE ============================================================

function resume() {
  const round = L.loadRecord(storage, 'normal');
  if (round) {
    if (!round.charged) { L.clearRecord(storage, 'normal'); } else {
      let rec = round;
      S.rec = rec;
      const v = L.view(rec);
      if (L.hasSecuredTarget(rec.level) && v.stars > rec.savedStars) rec = saveStars(rec, v.stars);
      if (v.over) {
        const done = rec.settled ? rec : settleRound(rec);
        showResults(done, true);
      } else {
        ctx.round.resume(); // misma torre y mismo piso, sin cobrar otra vez la entrada
        showPlay(rec);
      }
      return;
    }
  }
  const prac = L.loadRecord(storage, 'practice');
  if (prac) { showPlay(prac); return; }
  if (!ctx.progress.get().tutorialDone) { startPractice(); return; }
  if (ctx.initialView === 'map') { showMap(); return; }
  const curLevel = Math.min(L.LAST_LEVEL, Math.max(1, ctx.progress.get().level ?? 1));
  showCard(curLevel);
}

export default {
  id: L.GAME_ID,

  mount(el, context) {
    host = el;
    ctx = context;
    disposed = false;
    timers = new Set(); frames = new Set(); particles = new Set();
    fitPending = false;
    storage = L.safeStorage();
    S = { view: 'map', rec: null, p: null, lock: false, modalOpen: false, ending: false, starting: false, cardLevel: 1, resTower: null };
    sfx = createSfx({ getSettings: () => ctx.settings });
    hudBox = h('div', { class: 'zs-hud-caja' });
    stage = h('div', { class: 'zs-escenario' });
    liveBox = h('div', { class: 'sr-only', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
    root = h('div', { class: 'zs-root sp-root' }, hudBox, stage, liveBox);
    host.append(root);
    applySettings();
    unsubSettings = ctx.onSettingsChange(() => applySettings());
    onKey = handleKey;
    document.addEventListener('keydown', onKey, true);
    root.addEventListener('pointerdown', () => sfx.unlock(), { passive: true });
    onResize = () => scheduleFit();
    window.addEventListener('resize', onResize);
    fitObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(() => scheduleFit()) : null;
    fitObserver?.observe(stage);
    resume();
  },

  unmount() {
    disposed = true;
    if (onKey) document.removeEventListener('keydown', onKey, true);
    onKey = null;
    if (onResize) window.removeEventListener('resize', onResize);
    onResize = null;
    fitObserver?.disconnect();
    fitObserver = null;
    unsubSettings?.();
    unsubSettings = null;
    for (const t of timers) clearTimeout(t);
    timers.clear();
    for (const f of frames) cancelAnimationFrame(f);
    frames.clear();
    clearParticles();
    modalEl?.remove();
    modalEl = null;
    if (S?.view === 'results' && storage) L.clearRecord(storage, 'normal');
    sfx?.dispose();
    sfx = null;
    root?.remove();
    host?.replaceChildren();
    host = null; root = null; stage = null; hudBox = null; liveBox = null; ctx = null; storage = null; S = null;
  },
};
