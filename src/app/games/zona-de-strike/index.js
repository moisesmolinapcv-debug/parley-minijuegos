// index.js — Zona de Strike (Mines 5×5 de béisbol): versión de producción. Contrato de los juegos:
// export por defecto { id, mount(el, ctx), unmount() } (ver src/platform/README.md).
// Diseño: docs/features/zona-de-strike/design.md (D-21 a D-29). La lógica pura vive en logic.js;
// aquí solo hay interfaz, efectos y la secuencia de llamadas a `ctx`.
import '../shared/game-shell.css';
import './zds.css';
import { h, fmt } from '../../ui/dom.js';
import { icon, ICONS } from '../../ui/icons.js';
import { hasOpenModal } from '../../ui/modal.js';
import { createSynth } from '../../audio/synth.js';
import { sha256Hex, sha256HexSync } from '../shared/sha256.js';
import * as L from './logic.js';
import { DEFAULT_FACTOR } from '../../../rules/mines.js';
import { MINES_TIERS } from '../../../rules/levels.js';
import { DAILY_MISSIONS } from '../../../rules/economy.js';
import { MINES_PRACTICE } from '../../../rules/mines-practice.js';
import metaVacia from '../../../assets/zona-de-strike/meta-pelota-vacia.svg';
import metaLlena from '../../../assets/zona-de-strike/meta-pelota-llena.svg';
import gumNeutral from '../../../assets/zona-de-strike/gumersindo-neutral.svg';
import gumContento from '../../../assets/zona-de-strike/gumersindo-contento.svg';
import gumAy from '../../../assets/zona-de-strike/gumersindo-ay.svg';
import pancartaImg from '../../../assets/zona-de-strike/pancarta-nivel-superado.svg';
import sello1 from '../../../assets/zona-de-strike/sello-estrella-1.svg';
import sello2 from '../../../assets/zona-de-strike/sello-estrella-2.svg';
import sello3 from '../../../assets/zona-de-strike/sello-estrella-3.svg';
import fichaParticula from '../../../assets/zona-de-strike/ficha-particula.svg';
import casillaPelotaUrl from '../../../assets/zona-de-strike/casilla-pelota.svg';
import casillaPelotaRevUrl from '../../../assets/zona-de-strike/casilla-pelota-revelada.svg';
import casillaPoncheRevUrl from '../../../assets/zona-de-strike/casilla-ponche-revelado.svg';

const GUM = { neutral: gumNeutral, contento: gumContento, ay: gumAy };
const SELLOS = [null, sello1, sello2, sello3];
const NF2 = new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (p, d = 1) => `${new Intl.NumberFormat('es-VE', { maximumFractionDigits: d }).format(Math.round(p * 100 * 10 ** d) / 10 ** d)} %`;
const rowCol = (i) => `Fila ${Math.floor(i / 5) + 1}, columna ${(i % 5) + 1}`;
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
let synth = null;
let disposed = true;
let timers = new Set();
let frames = new Set();
let particles = new Set();
let unsubSettings = null;
let onKey = null;
let S = null; // estado de pantalla

const reduced = () => {
  const st = ctx?.settings;
  return Boolean(st?.reduceMotion) || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
};
const noFlash = () => Boolean(ctx?.settings?.reduceFlashes) || reduced();

function later(fn, ms) {
  const id = setTimeout(() => { timers.delete(id); if (!disposed) fn(); }, ms);
  timers.add(id);
  return id;
}

/** replaceChildren que ignora null/false (replaceChildren los convertiría en el texto "null"). */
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

function countTo(node, from, to, { suffix = '', dur = 260 } = {}) {
  if (reduced() || from === to || typeof requestAnimationFrame !== 'function') { node.textContent = `${fmt(to)}${suffix}`; return; }
  const t0 = performance.now();
  const step = (t) => {
    frames.delete(id);
    const k = Math.min(1, (t - t0) / dur);
    node.textContent = `${fmt(Math.round(from + (to - from) * k))}${suffix}`;
    if (k < 1 && !disposed) { id = requestAnimationFrame(step); frames.add(id); }
  };
  let id = requestAnimationFrame(step);
  frames.add(id);
}

/** Fichas que vuelan de un elemento a otro (reducir movimiento: sin vuelo, solo cambia la cifra). */
function flyChips(fromEl, toEl, n) {
  if (reduced() || !fromEl || !toEl || typeof Element.prototype.animate !== 'function') return;
  const a = fromEl.getBoundingClientRect();
  const b = toEl.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const img = h('img', { class: 'zs-particula', src: fichaParticula, alt: '', 'aria-hidden': 'true' });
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

function clearParticles() {
  for (const p of particles) p.remove();
  particles.clear();
}

// --- Navegación entre pantallas ----------------------------------------------------------------------------

function show(name, node) {
  S.view = name;
  S.rematch = null;
  stage.replaceChildren(node);
  closePanel(false);
  clearParticles();
}

function focusIn(sel) {
  later(() => { stage.querySelector(sel)?.focus({ preventScroll: true }); }, 30);
}

const tierName = (level) => MINES_TIERS.find((t) => L.levelConfig(level).tier === t.id).name;
const canAfford = (entry) => ctx.wallet.balance >= entry;

// ============================== MAPA ==============================================================

function showMap() {
  const progress = ctx.progress.get();
  const states = L.levelStates(progress);
  const current = states.find((s) => s.state === 'actual') ?? states[states.length - 1];
  const total = L.totalStars(progress);
  const max = L.LAST_LEVEL * 3;
  const sections = MINES_TIERS.map((tier) => {
    const items = states.filter((s) => s.level >= tier.from && s.level <= tier.to).map((s) => nodo(s));
    const closed = tier.from > current.level;
    return h('section', { class: `zs-tramo panel${closed ? ' zs-tramo--cerrado' : ''}`, 'aria-label': tier.name },
      h('div', { class: 'zs-tramo__cabecera' }, h('h2', {}, tier.name),
        h('p', {}, `Niveles ${tier.from}–${tier.to} · entrada ${L.entryFor(tier.from)} fichas`)),
      h('ol', { class: 'zs-niveles' }, items));
  });
  const main = h('div', { class: 'zs-mapa' },
    h('div', { class: 'zs-mapa__resumen panel' },
      h('span', { class: 'total', 'aria-label': `${total} de ${max} estrellas` }, icon('estrella'), `${total} / ${max}`),
      h('button', { class: 'btn btn--primario', type: 'button', 'data-fk': 'jugar', onclick: () => showCard(current.level) }, `Jugar Nivel ${current.level}`)),
    sections,
    h('ul', { class: 'zs-leyenda-mapa' },
      h('li', {}, h('i', { style: { background: '#53CC55' } }), 'Superado'),
      h('li', {}, h('i', { style: { background: '#F5E525' } }), 'Abierto'),
      h('li', {}, h('i', { style: { background: '#2A3358', 'border-style': 'dashed' } }), 'Con candado: supera el anterior')));
  setHud({ title: 'Zona de Strike', sub: 'Mapa de niveles' });
  show('map', main);
  focusIn('[data-fk="jugar"]');
}

function nodo(s) {
  const est = h('span', { class: 'zs-nodo__estrellas', 'aria-hidden': 'true' }, estrellas(s.stars));
  if (s.state === 'cerrado') {
    return h('li', { class: 'zs-nodo zs-nodo--cerrado' },
      h('span', { class: 'zs-nodo__num', role: 'img', 'aria-label': `Nivel ${s.level}, con candado` }, icon('candado')),
      h('span', { class: 'zs-nodo__etq' }, String(s.level)));
  }
  const label = s.state === 'superado' ? `Nivel ${s.level}, superado, ${s.stars} de 3 estrellas` : s.state === 'actual' ? `Nivel ${s.level}, abierto: juega ahora` : `Nivel ${s.level}, abierto`;
  return h('li', { class: `zs-nodo zs-nodo--${s.state === 'abierto' ? 'abierto' : s.state}` },
    h('button', { class: 'zs-nodo__num', type: 'button', 'aria-label': label, onclick: () => showCard(s.level) }, String(s.level)),
    s.state === 'actual' ? h('span', { class: 'zs-nodo__etq' }, '¡Juega!') : s.state === 'superado' ? est : h('span', { class: 'zs-nodo__etq' }, 'Abierto'));
}

// ============================== TARJETA DEL NIVEL ==================================================

function showCard(level, message = '') {
  const cfg = L.levelConfig(level);
  const entry = L.entryFor(level);
  const stars = ctx.progress.get().stars[level] ?? 0;
  S.cardLevel = level;
  const affordable = canAfford(entry);
  const msg = h('p', { class: 'zs-aviso-error', role: 'status' }, message);
  const play = affordable
    ? h('button', { class: 'btn btn--primario btn--grande btn--bloque', type: 'button', 'data-fk': 'batear', onclick: () => beginRound(level) }, `¡A batear! · ${fmt(entry)} fichas`)
    : ctx.wallet.canRecharge()
      ? h('button', { class: 'btn btn--cobrar btn--grande btn--bloque', type: 'button', 'data-fk': 'batear', onclick: () => doRecharge(() => showCard(level)) }, 'Recarga gratis')
      : h('button', { class: 'btn btn--primario btn--grande btn--bloque', type: 'button', disabled: true }, `¡A batear! · ${fmt(entry)} fichas`);
  const main = h('div', { class: 'zs-tarjeta-pantalla' },
    h('section', { class: 'zs-tarjeta panel', 'aria-label': `Nivel ${level}` },
      h('h2', { class: 'zs-tarjeta__titulo' }, `Nivel ${level} · ${tierName(level)}`),
      h('ul', { class: 'zs-tarjeta__datos' },
        h('li', {}, plural(cfg.strikes, 'ponche escondido', 'ponches escondidos')),
        h('li', {}, `Meta: ${plural(cfg.goalPicks, 'pelota', 'pelotas')}`),
        h('li', { 'aria-label': `Estrellas del nivel: ${stars} de 3` }, h('span', { class: 'zs-barra-estrella__estrellas', 'aria-hidden': 'true' }, estrellas(stars)))),
      h('p', { class: 'zs-regla' }, L.hasSecuredTarget(level) ? 'Llega a la meta y pasas el nivel.' : 'Llega a la meta y cobra para pasar el nivel.'),
      play,
      msg,
      h('div', { class: 'zs-fila-sec zs-fila-sec--una' },
        h('button', { class: 'btn btn--fantasma', type: 'button', onclick: () => openPanel() }, h('span', { class: 'zs-info__i', 'aria-hidden': 'true' }, 'i'), 'Probabilidades'))));
  setHud({ title: `Nivel ${level}`, sub: tierName(level), map: showMap });
  show('card', main);
  focusIn('[data-fk="batear"]');
}

function doRecharge(after) {
  const r = ctx.wallet.recharge();
  if (r?.ok) { say('Recarga lista: ya tienes fichas para jugar.'); after(); } else say('La recarga no está disponible ahora.');
}

// ============================== PRÁCTICA GUIADA =====================================================

function startPractice() {
  const rec = L.newPracticeRecord({ seed: L.newSeed() });
  L.saveRecord(storage, rec);
  showPlay(rec);
}

// ============================== RONDA ===============================================================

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
    L.saveRecord(storage, rec); // antes de cobrar: si se cae, la entrada no se pierde sin rastro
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

/** Pinta la pantalla de juego (ronda o práctica) y deja las referencias en S.p. */
function showPlay(rec) {
  S.rec = rec;
  S.ending = false;
  S.lock = false;
  S.rematch = null;
  const v = L.view(rec);
  const p = { cells: [], lastCash: v.cashNow, lastPicks: v.picks, msg: '' };
  S.p = p;
  const grid = h('div', { class: 'zs-cuadricula', role: 'grid', 'aria-label': 'Zona de strike, 5 por 5' });
  for (let r = 0; r < 5; r++) {
    const row = h('div', { role: 'row', class: 'zs-fila' });
    for (let c = 0; c < 5; c++) {
      const i = r * 5 + c;
      const b = h('button', { type: 'button', class: 'zs-casilla zs-casilla--tapada', role: 'gridcell', tabindex: i === 0 ? '0' : '-1', 'data-i': i, 'aria-label': `${rowCol(i)}, tapada` });
      b.style.setProperty('--i', i);
      b.addEventListener('click', () => onCell(i));
      b.addEventListener('focus', () => { for (const x of p.cells) x.tabIndex = x === b ? 0 : -1; });
      p.cells.push(b);
      row.append(b);
    }
    grid.append(row);
  }
  grid.addEventListener('keydown', onGridKey);
  p.grid = grid;
  p.marco = h('div', { class: 'zs-marco' }, grid);
  p.tablero = h('section', { class: 'zs-tablero', 'aria-label': 'Tablero' }, p.marco);
  p.aviso = h('div', { class: 'zs-aviso' });
  p.datos = h('section', { class: 'zs-datos panel', 'aria-label': v.practice ? 'Tu práctica' : 'Tu ronda' });
  p.acciones = h('div', { class: 'zs-acciones' });
  p.cobrar = h('button', { class: 'btn zs-cobrar-sec', type: 'button', 'data-fk': 'cobrar', onclick: onCash }, 'Cobrar');
  const main = h('div', { class: `zs-juego${v.practice ? ' zs-juego--practica' : ''}` }, p.aviso, p.tablero, p.datos, p.acciones);
  setHud(v.practice
    ? { title: 'Práctica', sub: 'Zona de Strike', info: true }
    : { title: `Nivel ${rec.level}`, sub: tierName(rec.level), info: true });
  show(v.practice ? 'practice' : 'round', main);
  renderBoard(v, null);
  renderAviso(v);
  renderDatos(v, { first: true });
  renderAcciones(v);
  if (v.practice && !v.over) say(`Práctica sin fichas: tus 3 primeros toques siempre son pelota. ${practiceStep(v).text}`);
  later(() => (v.over ? stage.querySelector('[data-fk="principal"]') : p.cells.find((c) => c.tabIndex === 0))?.focus({ preventScroll: true }), 40);
  if (v.over) later(() => endFlow(true), 0);
}

function renderBoard(v, newCell, partial = false) {
  const p = S.p;
  const over = v.over && !partial;
  const strikes = new Set(v.strikeCells);
  const revealed = new Set(v.revealed);
  const lastStrike = v.status === 'busted' ? v.revealed[v.revealed.length - 1] : null;
  p.grid.classList.toggle('is-revelado', over);
  p.marco.classList.toggle('is-meta', v.goalReached && !over);
  p.marco.classList.toggle('is-oscuro', v.status === 'busted');
  p.cells.forEach((b, i) => {
    let cls; let name;
    if (revealed.has(i)) {
      if (strikes.has(i) && i === lastStrike) { cls = 'ponche'; name = 'ponche'; } else { cls = 'pelota'; name = 'pelota'; }
    } else if (over) {
      if (strikes.has(i)) { cls = 'ponche-rev'; name = 'ponche sin destapar'; } else { cls = 'pelota-rev'; name = 'pelota sin destapar'; }
    } else { cls = 'tapada'; name = 'tapada'; }
    b.className = `zs-casilla zs-casilla--${cls}${i === newCell ? ' is-nueva' : ''}`;
    b.setAttribute('aria-label', `${rowCol(i)}, ${name}`);
    const closed = cls === 'tapada';
    b.setAttribute('aria-disabled', closed ? 'false' : 'true');
  });
  // pie del tablero: la huella de la ronda, solo antes del primer toque (Ronda verificable)
  p.tablero.querySelector('.zs-pie-tablero')?.remove();
  if (!v.practice && v.picks === 0 && !over && S.rec.commit) {
    p.tablero.append(h('p', { class: 'zs-pie-tablero' }, `Ronda verificable · huella ${S.rec.commit.slice(0, 8)}…${S.rec.commit.slice(-4)}`));
  }
}

function practiceStep(v) {
  if (v.over) return { n: 4, avatar: 'contento', text: 'Así estaba la zona.', note: `En el Nivel 1, el ponche puede estar en cualquier casilla.${v.status === 'busted' && v.goalReached ? ' En la práctica no pierdes nada.' : ''}` };
  if (v.goalReached) return { n: 3, avatar: 'contento', text: '¡Meta! Así se pasa el nivel. Ahora tú decides: cobrar o seguir.' };
  if (v.picks >= 1) return { n: 2, avatar: 'contento', text: '¡Pelota! Cada pelota sube lo que te llevas si cobras.' };
  return { n: 1, avatar: 'neutral', text: 'Debajo hay pelotas y un ponche. Toca una casilla.' };
}

function globo({ avatar, paso, texto, nota }) {
  return h('div', { class: 'zs-globo', role: 'status' },
    h('img', { class: 'zs-globo__avatar', src: GUM[avatar], alt: avatar === 'ay' ? 'Gumersindo' : 'Gumersindo, el acomodador', width: 68, height: 68 }),
    h('div', { class: 'zs-globo__burbuja' },
      paso ? h('p', { class: 'zs-globo__paso' }, paso) : null,
      h('p', { class: 'zs-globo__texto' }, texto),
      nota ? h('p', { class: 'zs-globo__nota' }, nota) : null));
}

function renderAviso(v) {
  const p = S.p;
  if (!v.practice) { p.aviso.replaceChildren(); return; }
  const st = practiceStep(v);
  const key = `p${st.n}`;
  if (p.avisoKey === key) return;
  p.avisoKey = key;
  fill(p.aviso,
    v.over ? null : h('p', { class: 'zs-aviso-practica' }, MINES_PRACTICE.rule.replace('En la práctica, tus', 'Práctica sin fichas: tus')),
    globo({ avatar: st.avatar, paso: v.over ? null : `${st.n} de 3`, texto: st.text, nota: st.note }));
}

function metaBar(v) {
  const filled = Math.min(v.picks, v.goal);
  const items = Array.from({ length: v.goal }, (_, i) => h('li', { class: i === filled - 1 && S.p.newBall ? 'is-nueva' : '' }, h('img', { src: i < filled ? metaLlena : metaVacia, alt: '', width: 30, height: 30 })));
  return h('div', { class: 'zs-meta', role: 'group', 'aria-label': `Meta: ${filled} de ${v.goal} pelotas` },
    h('span', { class: 'zs-meta__etq', 'aria-hidden': 'true' }, 'Meta'),
    h('ol', { class: 'zs-meta__pelotas', 'aria-hidden': 'true' }, items),
    h('span', { class: `zs-meta__texto${v.goalReached ? ' zs-meta__texto--ok' : ''}`, 'aria-hidden': 'true' }, `${filled} de ${v.goal} pelotas`));
}

function starBar(v) {
  const ns = L.nextStar(v.cfg, v.picks);
  const prev = S.rec.prevStars ?? 0;
  const have = Math.max(v.stars, 0);
  const label = ns ? `Siguiente estrella: ${v.picks} de ${ns.target} pelotas. Ya tienes ${have} ${have === 1 ? 'estrella' : 'estrellas'}.` : 'Tienes las tres estrellas.';
  return h('div', { class: 'zs-barra-estrella', role: 'group', 'aria-label': label },
    h('span', { class: 'zs-barra-estrella__estrellas', 'aria-hidden': 'true' }, estrellas(have),
      prev > 0 ? h('span', { class: 'zs-ya' }, `✓ ${prev}`) : null),
    h('span', { class: 'zs-barra-estrella__texto', 'aria-hidden': 'true' }, ns ? ['Siguiente estrella: ', h('b', {}, `${v.picks} de ${ns.target}`), ' pelotas'] : '¡Tres estrellas!'),
    ns ? h('span', { class: 'zs-barra-estrella__pista', 'aria-hidden': 'true' }, h('span', { style: { '--valor': `${Math.round((v.picks / ns.target) * 100)}%` } })) : null);
}

function renderDatos(v, { first = false } = {}) {
  const p = S.p;
  if (v.over && v.practice) {
    p.datos.replaceChildren(h('p', { class: 'zs-nota-practica zs-nota-practica--sola' }, 'En la práctica no pierdes ni ganas fichas.'));
    return;
  }
  const postGoal = !v.practice && v.goalReached;
  const num = h('span', { 'data-cash': '' }, fmt(first ? v.cashNow : p.lastCash));
  const premio = v.picks === 0
    ? h('p', { class: 'zs-premio zs-premio--vacio' }, 'Destapa una casilla para empezar')
    : h('p', { class: 'zs-premio' }, h('span', { class: 'zs-premio__etq' }, 'Si cobras ahora:'),
      h('span', { class: 'zs-premio__valor' }, icon('ficha'), num, ' ', h('small', {}, v.practice ? 'fichas de práctica' : 'fichas')));
  let msg = null;
  if (postGoal) {
    const secured = L.hasSecuredTarget(S.rec.level);
    const txt = secured
      ? (p.msg === 'estrella' ? '¡Estrella! Es tuya.' : v.stars >= 3 ? '¡Tres estrellas! Ya puedes cobrar tus fichas.' : '¡Nivel superado! Cobra tus fichas o sigue por la estrella.')
      : (p.msg === 'estrella' ? '¡Otra estrella en juego! Cobra para asegurarla.' : v.stars >= 3 ? '¡Tres estrellas! Cobra para pasar el nivel.' : '¡Meta alcanzada! Cobra ahora para pasar el nivel.');
    msg = h('p', { class: 'zs-mensaje-meta' }, txt);
  }
  fill(p.datos, postGoal ? starBar(v) : metaBar(v), msg, premio, v.practice ? h('p', { class: 'zs-nota-practica' }, 'En la práctica no pierdes ni ganas fichas.') : null);
  if (v.picks > 0 && !first && p.lastCash !== v.cashNow) {
    countTo(num, p.lastCash, v.cashNow);
    num.parentElement.classList.add('is-sube');
  }
  p.lastCash = v.cashNow;
  p.lastPicks = v.picks;
}

function renderAcciones(v) {
  const p = S.p;
  if (v.practice && v.over) {
    p.acciones.replaceChildren(
      h('button', { class: 'btn btn--primario btn--grande btn--bloque', type: 'button', 'data-fk': 'principal', onclick: () => { L.clearRecord(storage, 'practice'); showCard(1); } }, '¡Al Nivel 1!'),
      h('button', { class: 'btn btn--fantasma btn--bloque', type: 'button', onclick: () => { L.clearRecord(storage, 'practice'); startPractice(); } }, 'Repetir práctica'));
    return;
  }
  const hot = v.goalReached && !v.over;
  p.cobrar.className = hot ? `btn btn--cobrar${noFlash() ? '' : ' is-latiendo'}` : 'btn zs-cobrar-sec';
  p.cobrar.disabled = !v.canCash;
  p.acciones.replaceChildren(p.cobrar);
}

// --- Interacción con el tablero -------------------------------------------------------------------------------

function lockFor(ms) {
  S.lock = true;
  later(() => { S.lock = false; }, ms);
}

function onCell(i) {
  synth.unlock();
  if (S.lock || S.modalOpen || (S.view !== 'round' && S.view !== 'practice') || S.ending) return;
  const rec0 = S.rec;
  const v0 = L.view(rec0);
  if (v0.over || v0.revealed.includes(i)) return;
  lockFor(reduced() ? 120 : 260);
  const r = L.applyTap(rec0, i);
  let rec = r.record;
  L.saveRecord(storage, rec); // DG-02: el toque queda guardado antes que nada
  S.rec = rec;
  const ev = r.events;
  // META ASEGURADA (D-36): solo N1 guarda estrellas en el mismo toque; N2+ exige cobrar
  if (rec.kind === 'normal' && L.hasSecuredTarget(rec.level) && ev.stars > rec.savedStars) rec = saveStars(rec, ev.stars);
  const v = L.view(rec);
  const p = S.p;
  p.newBall = ev.ball;
  p.msg = ev.starJustReached ? 'estrella' : '';
  if (ev.strike) {
    // Ponche: la casilla muestra la K con una sacudida y el resto se oscurece; luego se revela todo (sin "casi").
    S.ending = true;
    renderBoard(v, i, true);
    p.cobrar.disabled = true;
    synth.play('strike');
    if (ctx.settings.vibration && !reduced() && navigator.userActivation?.hasBeenActive && navigator.vibrate) navigator.vibrate(40);
    if (!reduced()) { p.marco.classList.remove('zs-sacude'); void p.marco.offsetWidth; p.marco.classList.add('zs-sacude'); }
    say('Ponche. Ronda terminada.');
    later(() => { renderBoard(L.view(S.rec), null); synth.play('reveal'); }, reduced() ? 200 : 450);
    later(() => endFlow(false), reduced() ? 500 : 1250);
    return;
  }
  renderBoard(v, i);
  p.newBall = false;
  if (ev.cleared) {
    S.ending = true;
    p.cobrar.disabled = true;
    synth.play('cash');
    say('Destapaste todas las pelotas. Cobro automático.');
    later(() => endFlow(false), reduced() ? 300 : 800);
    return;
  }
  renderAviso(v);
  renderDatos(v);
  renderAcciones(v);
  synth.play('ball', { streak: ev.picks });
  if (ev.goalJustReached) {
    synth.play('goal');
    if (!v.practice) showBanner();
    say(v.practice
      ? 'Meta alcanzada. Ahora tú decides: cobrar o seguir.'
      : L.hasSecuredTarget(rec.level)
        ? 'Nivel superado. Cobra tus fichas o sigue por la estrella.'
        : 'Meta alcanzada. Cobra ahora para superar el nivel.');
  } else if (ev.starJustReached) {
    synth.play('star');
    say(L.hasSecuredTarget(rec.level) ? 'Estrella. Es tuya.' : 'Alcanzaste otra estrella. Cobra para asegurarla.');
  } else {
    say(`Pelota. Si cobras ahora: ${fmt(v.cashNow)} fichas. ${v.picks} de ${v.goal} pelotas.`);
  }
}

/** Guarda estrellas nuevas en la plataforma (completeLevel paga solo las nuevas). */
function saveStars(rec, stars) {
  const res = ctx.progress.completeLevel({ level: rec.level, stars, countPass: rec.savedStars === 0 });
  const next = { ...rec, savedStars: stars, starFichas: rec.starFichas + (res.fichas ?? 0), newStars: rec.newStars + (res.newStars ?? 0), xpStars: rec.xpStars + (res.xp ?? 0) };
  L.saveRecord(storage, next);
  S.rec = next;
  return next;
}

function showBanner() {
  const secured = L.hasSecuredTarget(S.rec?.level ?? 1);
  const b = h('div', { class: 'zs-pancarta zs-pancarta--sobre', role: 'status' }, h('img', { src: pancartaImg, alt: '' }), h('p', { class: 'zs-pancarta__texto' }, secured ? '¡Nivel superado!' : '¡Meta alcanzada!'));
  S.p.datos.append(b);
  later(() => b.remove(), 1900);
}

function onCash() {
  synth.unlock();
  if (S.lock || S.modalOpen || S.ending) return;
  const v0 = L.view(S.rec);
  if (!v0.canCash) return;
  S.ending = true;
  synth.play('cash');
  const rec = L.applyCashout(S.rec);
  S.rec = rec;
  L.saveRecord(storage, rec);
  const v = L.view(rec);
  renderBoard(v, null);
  synth.play('reveal');
  p_cash_disable();
  say(v.practice ? 'Cobraste en la práctica. Mira cómo estaba la zona.' : `Cobraste ${fmt(v.cashNow)} fichas.`);
  later(() => endFlow(false), reduced() ? 300 : 800);
}

function p_cash_disable() { if (S.p) S.p.cobrar.disabled = true; }

function onGridKey(ev) {
  const keys = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 5, ArrowUp: -5, d: 1, a: -1, s: 5, w: -5, D: 1, A: -1, S: 5, W: -5 };
  const d = keys[ev.key];
  if (!d || ev.altKey || ev.ctrlKey || ev.metaKey) return;
  const i = Number(document.activeElement?.dataset?.i);
  if (!Number.isInteger(i)) return;
  ev.preventDefault();
  let j = i + d;
  if ((d === 1 && i % 5 === 4) || (d === -1 && i % 5 === 0)) j = i;
  if (j < 0 || j > 24) j = i;
  S.p.cells[j].focus({ preventScroll: true });
}

// ============================== FIN DE RONDA ======================================================

/** Termina la práctica o liquida la ronda y muestra Resultados. `resumed`: viene de recargar la página. */
function endFlow(resumed) {
  const rec = S.rec;
  const v = L.view(rec);
  if (!v.over) return;
  S.ending = true;
  if (rec.kind === 'practice') { endPractice(rec, v); return; }
  const done = rec.settled ? rec : settleRound(rec);
  showResults(done, resumed);
}

function endPractice(rec, v) {
  // Práctica: nada de chargeEntry, round.start, payout, xp ni missions (D-22).
  if (!rec.done) {
    const done = { ...rec, done: true };
    L.saveRecord(storage, done);
    S.rec = done;
  }
  if (!ctx.progress.get().tutorialDone) ctx.progress.markTutorialDone();
  const vv = L.view(S.rec);
  S.p.marco.classList.remove('is-oscuro');
  renderBoard(vv, null);
  renderAviso(vv);
  renderDatos(vv);
  renderAcciones(vv);
  synth.play('reveal');
  say(`Así estaba la zona. ${practiceStep(vv).note ?? ''}`);
  S.ending = false;
  later(() => stage.querySelector('[data-fk="principal"]')?.focus({ preventScroll: true }), 60);
}

/** Liquida una ronda con fichas, en el orden del contrato. Marca `settled` ANTES de pagar: nunca se paga dos veces. */
function settleRound(rec) {
  const s = L.settlement(rec);
  const balanceBefore = ctx.wallet.balance;
  let cur = { ...rec, settled: { outcome: s.outcome, passed: s.passed, stars: s.stars, payout: s.payout, paid: 0, xp: s.xp, xpTotal: s.xp, balanceBefore, balanceAfter: balanceBefore, missions: [] } };
  L.saveRecord(storage, cur);
  let paid = 0;
  if (s.payout > 0) paid = ctx.wallet.payout(s.payout);
  ctx.xp.add(s.xp);
  let missions = [];
  if (s.cashed) missions = (ctx.missions.track('minesCashouts') ?? []).map((m) => (typeof m === 'string' ? m : m?.id)).map((id) => DAILY_MISSIONS.find((d) => d.id === id)?.text ?? 'Misión cumplida');
  if (s.stars > cur.savedStars) cur = saveStars(cur, s.stars); // red de seguridad: normalmente ya se guardó al alcanzarla
  ctx.round.end({
    level: cur.level,
    seed: cur.seed,
    commit: cur.commit,
    summary: s.cashed ? `Cobro (+${paid} fichas · ${s.stars}★)` : `Ponche (${s.stars}★)`,
  });
  cur = { ...cur, settled: { ...cur.settled, paid, xpTotal: s.xp + cur.xpStars, balanceAfter: ctx.wallet.balance, missions } };
  L.saveRecord(storage, cur);
  S.rec = cur;
  return cur;
}

// ============================== RESULTADOS ========================================================

function showResults(rec, resumed = false) {
  S.rec = rec;
  const v = L.view(rec);
  const st = rec.settled;
  const level = rec.level;
  const entry = rec.entry;
  const passed = st.passed;
  const phrase = L.resultText(st.outcome, st.paid);
  const avatar = st.outcome.startsWith('ponche') ? 'ay' : 'contento';
  const last = level >= L.LAST_LEVEL;
  const next = h('button', { class: 'btn btn--primario btn--grande btn--bloque', type: 'button', 'data-fk': 'principal', onclick: () => leaveResults(() => showCard(level + 1)) }, 'Siguiente nivel');
  const mapOnly = h('button', { class: 'btn btn--primario btn--grande btn--bloque', type: 'button', 'data-fk': 'principal', onclick: () => leaveResults(showMap) }, 'Ver el mapa');
  const rematchLabel = canAfford(entry) ? `Revancha · ${fmt(entry)} fichas` : 'Recarga gratis';
  const rematchAction = () => {
    if (!canAfford(entry)) { doRecharge(() => showResults(S.rec)); return; }
    leaveResults(() => beginRound(level));
  };
  const rematch = (primary) => h('button', { class: primary ? 'btn btn--revancha btn--grande btn--bloque' : 'btn btn--revancha', type: 'button', 'data-fk': primary ? 'principal' : 'revancha', onclick: rematchAction }, rematchLabel);
  const detalle = h('section', { class: 'zs-detalle panel', hidden: true, 'aria-label': 'Detalle de la ronda' },
    fila('Entrada', `${fmt(entry)} fichas`),
    fila('Pelotas destapadas', String(v.picks)),
    fila('Premio', v.picks > 0 ? `×${NF2.format(v.mult)}` : '—'),
    fila('Fichas de la ronda', `${fmt(st.paid)}`),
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
  const premio = h('section', { class: 'zs-resultados__premio panel', 'aria-label': 'Lo que ganaste' },
    st.stars > 0
      ? h('img', { class: 'zs-resultados__sello', src: SELLOS[st.stars], alt: `${st.stars} de 3 estrellas` })
      : h('span', { class: 'zs-barra-estrella__estrellas zs-resultados__sello-vacio', role: 'img', 'aria-label': '0 de 3 estrellas' }, estrellas(0)),
    h('div', { class: 'zs-resultados__cobro' },
      h('p', { class: 'grande' }, numNode, ' ', h('small', {}, 'fichas')),
      rec.starFichas > 0 ? h('p', {}, `+${fmt(rec.starFichas)} fichas por ${plural(rec.newStars, 'estrella nueva', 'estrellas nuevas')}`) : null,
      passed && st.stars < 3 ? h('p', { class: 'suave' }, `La ${st.stars + 1}.ª estrella sale con ${st.stars === 1 ? v.cfg.star2Picks : v.cfg.star3Picks} pelotas.`) : null));
  const main = h('div', { class: 'zs-resultados' },
    passed ? h('div', { class: 'zs-pancarta' }, h('img', { src: pancartaImg, alt: '' }), h('p', { class: 'zs-pancarta__texto' }, '¡Nivel superado!')) : null,
    globo({ avatar, texto: phrase }),
    premio,
    h('div', { class: 'zs-resultados__botones' },
      passed ? (last ? mapOnly : next) : rematch(true),
      passed ? h('div', { class: 'zs-fila-sec zs-fila-sec--una' }, rematch(false)) : null,
      h('div', { class: 'zs-enlaces' },
        h('button', { type: 'button', class: 'zs-enlace-info', onclick: () => openPanel() }, h('span', { class: 'zs-info__i', 'aria-hidden': 'true' }, 'i'), 'Probabilidades'),
        detalleBtn),
      detalle),
    h('section', { class: 'zs-resultados__zona', 'aria-labelledby': 'zs-t-zona' },
      h('h2', { id: 'zs-t-zona' }, 'Así estaba la zona'),
      miniBoard(v),
      h('ul', { class: 'zs-leyenda' },
        h('li', {}, h('span', { style: { 'background-image': `url("${casillaPelotaUrl}")` } }), 'Destapada'),
        h('li', {}, h('span', { style: { 'background-image': `url("${casillaPelotaRevUrl}")` } }), 'Pelota'),
        h('li', {}, h('span', { style: { 'background-image': `url("${casillaPoncheRevUrl}")` } }), 'Ponche'))));
  setHud({ title: `Nivel ${level}`, sub: tierName(level), map: () => leaveResults(showMap) });
  show('results', main);
  S.rematch = rematchAction;
  S.ending = false;
  if (!resumed) {
    countTo(numNode, 0, st.paid, { dur: 700 });
    if (st.paid > 0) {
      later(() => flyChips(premio, document.querySelector('.topbar .chip-fichas'), st.stars >= 1 && st.outcome !== 'cobro-antes' ? 10 : 6), 120);
      later(() => synth.play('crowd'), 80);
    }
  }
  if (passed && !resumed) synth.play(st.stars >= 2 ? 'star' : 'goal');
  say(`${phrase} ${passed ? 'Nivel superado.' : ''} ${st.stars} de 3 estrellas.`);
  later(() => stage.querySelector('[data-fk="principal"]')?.focus({ preventScroll: true }), 80);
}

const fila = (a, b) => h('p', { class: 'zs-resumen__fila' }, h('span', {}, a), h('b', {}, b));

function miniBoard(v) {
  const strikes = new Set(v.strikeCells);
  const revealed = new Set(v.revealed);
  const last = v.status === 'busted' ? v.revealed[v.revealed.length - 1] : null;
  const cells = Array.from({ length: 25 }, (_, i) => {
    let c;
    if (revealed.has(i)) c = i === last ? 'K' : 'P';
    else c = strikes.has(i) ? 'k' : 'p';
    return h('span', { class: c });
  });
  const nP = v.picks; const nK = v.strikeCells.length;
  return h('div', { class: 'zs-mini', role: 'img', 'aria-label': `Tablero revelado: ${plural(nP, 'pelota destapada', 'pelotas destapadas')}, ${plural(nK, 'ponche', 'ponches')} y el resto, pelotas sin destapar` }, cells);
}

/** Sale de Resultados: la ronda ya está pagada, así que se borra el registro guardado. */
function leaveResults(next) {
  L.clearRecord(storage, 'normal');
  S.rec = null;
  next();
}

// ============================== PANEL "ℹ PROBABILIDADES" ===========================================

function panelContext() {
  const rec = S.rec;
  if (rec && (S.view === 'round' || S.view === 'practice' || S.view === 'results')) {
    const v = L.view(rec);
    return { v, rec, level: v.practice ? 1 : rec.level, practice: v.practice };
  }
  const level = S.cardLevel ?? 1;
  return { v: null, rec: null, level, practice: false };
}

function openPanel() {
  const { v, rec, level, practice } = panelContext();
  const cfg = L.levelConfig(level);
  const entry = practice ? L.practiceEntry() : L.entryFor(level);
  const picks = v ? v.picks : 0;
  const inRound = v && !v.over;
  const strikes = cfg.strikes;
  const covered = v ? v.covered : 25;
  const nextP = v ? v.nextProbability : L.nextTouchProbability({ practice: false, picks: 0, covered: 25, strikes });
  const ahora = v && !v.over
    ? [`Quedan ${covered} casillas tapadas; ${plural(strikes, 'esconde un ponche', 'esconden un ponche')}. `, practice && picks < MINES_PRACTICE.guaranteedPicks ? 'Práctica: tus 3 primeros toques siempre son pelota. ' : '', 'Próximo toque: ', h('b', {}, `${pct(nextP, 2)} de pelota`), '.']
    : [`Al empezar: 25 casillas tapadas; ${plural(strikes, 'esconde un ponche', 'esconden un ponche')}. Primer toque: `, h('b', {}, `${pct(nextP, 2)} de pelota`), '.'];
  const rows = L.probabilityRows(cfg, entry, picks);
  const tabla = h('table', { class: 'zs-tabla' },
    h('caption', { class: 'sr-only' }, 'Fichas, premio y probabilidad de llegar, por pelotas destapadas'),
    h('thead', {}, h('tr', {}, ['Pelotas', 'Te llevas', 'Premio', 'Llegar'].map((t) => h('th', { scope: 'col' }, t)))),
    h('tbody', {}, rows.map((r) => h('tr', { class: r.now && inRound ? 'actual' : '' },
      h('td', {}, `${r.k}${r.now && inRound ? ' · ahora' : ''}${r.tag === 'meta' ? ' · meta ★' : r.tag === '2★' ? ' · ★★' : r.tag === '3★' ? ' · ★★★' : ''}`),
      h('td', {}, fmt(r.fichas)), h('td', {}, `×${NF2.format(r.mult)}`), h('td', {}, pct(r.reach, 1))))));
  const verif = verifySection(rec, v);
  const secured = L.hasSecuredTarget(level);
  const reglas = h('ul', { class: 'zs-reglas' },
    h('li', {}, 'El tablero tiene 25 casillas. Al empezar la ronda se fija cuántas esconden un ponche y dónde, y no cambia nunca durante la ronda.'),
    h('li', {}, 'Cada toque destapa una casilla. Cada pelota sube lo que te llevas; puedes cobrar desde la primera pelota.'),
    h('li', {}, secured
      ? 'En el Nivel 1, llegas a la meta y pasas el nivel en ese mismo toque, aunque luego salga un ponche. En ese caso pierdes las fichas de la ronda, pero no el nivel ni las estrellas.'
      : 'Desde el Nivel 2, debes cobrar al llegar a la meta o más arriba para superar el nivel y conservar tus estrellas. Si sale ponche antes de cobrar, pierdes la ronda.'),
    h('li', {}, secured
      ? 'En el Nivel 1 las estrellas se quedan al alcanzarlas: 2★ y 3★ con más pelotas. Las fichas de la ronda solo se ganan al cobrar.'
      : 'Las estrellas de 1★, 2★ y 3★ se ganan al cobrar con suficientes pelotas (o al destapar todas las pelotas sin ponche).'),
    h('li', {}, 'Cada ronda, incluida la Revancha, cuesta la entrada del tramo. El cobro se redondea hacia abajo y tiene un tope por ronda.'),
    h('li', {}, 'No hay ayudas ni trucos, y las probabilidades son fijas: no cambian según cómo juegues.'));
  const body = [
    h('h2', { id: 'zs-t-prob', class: 'zs-modal__titulo' }, practice ? 'Probabilidades · Práctica' : `Probabilidades · Nivel ${level}`),
    h('button', { class: 'btn btn--icono btn--fantasma zs-modal__cerrar', type: 'button', 'aria-label': 'Cerrar', 'data-fk': 'cerrar', onclick: () => closePanel(true) }, icon('cerrar')),
    h('p', { class: 'zs-regla' }, secured ? 'Llega a la meta y pasas el nivel.' : 'Llega a la meta y cobra para pasar el nivel.'),
    h('p', { class: 'destacado' }, ahora),
    h('p', {}, `Superar el nivel (llegar a ${plural(cfg.goalPicks, 'pelota', 'pelotas')}): `, h('strong', { class: 'texto-premio' }, pct(cfg.passProbability, 1)),
      ` · 2.ª estrella (${cfg.star2Picks}): `, h('strong', { class: 'texto-premio' }, pct(cfg.star2Probability, 1)),
      ` · 3.ª estrella (${cfg.star3Picks}): `, h('strong', { class: 'texto-premio' }, pct(cfg.star3Probability, 1)),
      `. Entrada: ${fmt(entry)} fichas${practice ? ' (la práctica no cobra nada)' : ''}.`),
    h('div', { class: 'zs-tabla-wrap', 'data-qa-scrollable': '' }, tabla),
    h('p', { class: 'zs-formula' }, h('b', {}, 'Cómo se calcula: '), `premio = ${String(DEFAULT_FACTOR).replace('.', ',')} × C(25, k) ÷ C(${25 - strikes}, k) con k pelotas; te llevas la entrada × el premio, redondeado hacia abajo. «Llegar» es la probabilidad de destapar esas pelotas seguidas desde el primer toque.`),
    h('h3', { class: 'zs-modal__sub' }, 'Reglas completas'),
    reglas,
    verif,
    h('div', { class: 'zs-modal__enlaces' },
      inRound && !practice ? null : h('button', { class: 'btn btn--fantasma', type: 'button', onclick: () => { closePanel(false); repeatPractice(); } }, 'Repetir la práctica'),
      h('button', { class: 'btn btn--revancha', type: 'button', onclick: () => closePanel(true) }, 'Entendido'))];
  mountModal(body);
}

function repeatPractice() {
  // No se ofrece con una ronda con fichas en curso (solo hay un registro de ronda guardado).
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
    lines.push(h('p', {}, 'Cada ronda con fichas es verificable: la huella de su semilla aparece antes del primer toque y la semilla se publica al terminar.'));
  } else {
    lines.push(h('p', {}, commit ? ['Huella de esta ronda (se fijó antes del primer toque): ', h('code', { class: 'zs-codigo' }, commit)] : 'Esta ronda no tiene huella guardada.'));
    lines.push(h('p', {}, done ? ['Semilla de la ronda: ', h('code', { class: 'zs-codigo' }, rec.seed)] : 'La semilla se publica al terminar la ronda.'));
    if (done && commit) lines.push(h('p', { class: 'zs-verif-ok' }, sha256HexSync(rec.seed) === commit ? '✓ La huella coincide con la semilla.' : '✗ La huella no coincide.'));
  }
  lines.push(h('p', { class: 'zs-formula' }, 'Para comprobarla: calcula el SHA-256 del texto de la semilla (16 caracteres hexadecimales); debe ser igual a la huella. El tablero sale de esa semilla con las reglas publicadas: generateBoard sobre createChildRng(semilla leída como número hexadecimal, "zona-de-strike") en src/rules/mines.js y rng.js.'));
  return h('section', { class: 'zs-verif' }, h('h3', { class: 'zs-modal__sub' }, 'Ronda verificable'), lines);
}

function openVerify() {
  const rec = S.rec;
  const v = rec ? L.view(rec) : null;
  const strikes = v ? v.strikeCells.map((c) => rowCol(c).toLowerCase()) : [];
  mountModal([
    h('h2', { id: 'zs-t-prob', class: 'zs-modal__titulo' }, 'Verificar ronda'),
    h('button', { class: 'btn btn--icono btn--fantasma zs-modal__cerrar', type: 'button', 'aria-label': 'Cerrar', 'data-fk': 'cerrar', onclick: () => closePanel(true) }, icon('cerrar')),
    verifySection(rec, v),
    strikes.length ? h('p', {}, `Ponches de esta ronda: ${strikes.join('; ')}.`) : null,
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
  synth.unlock();
  synth.play('tap');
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

function handleKey(e) {
  if (disposed || e.altKey || e.ctrlKey || e.metaKey || hasOpenModal()) return;
  if (modalEl) {
    if (e.key === 'Escape') { e.preventDefault(); closePanel(true); return; }
    if (e.key === 'Tab') { // el foco se queda dentro del panel
      const f = [...modalEl.querySelectorAll('button, a[href], [tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled);
      if (!f.length) return;
      const first = f[0]; const lastEl = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastEl.focus(); } else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); first.focus(); }
    }
    return;
  }
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (S.view === 'round' || S.view === 'practice') {
    if (k === 'c') { e.preventDefault(); onCash(); } else if (k === 'i') { e.preventDefault(); openPanel(); } else if (k === 'Escape') { e.preventDefault(); ctx.onExit(); }
  } else if (S.view === 'results') {
    if (k === 'r') { e.preventDefault(); S.rematch?.(); } else if (k === 'i') { e.preventDefault(); openPanel(); } else if (k === 'Escape') { e.preventDefault(); leaveResults(showMap); }
  } else if (S.view === 'card') {
    if (k === 'i') { e.preventDefault(); openPanel(); } else if (k === 'Escape') { e.preventDefault(); showMap(); }
  } else if (S.view === 'map' && k === 'Escape') { e.preventDefault(); ctx.onExit(); }
}

// ============================== MONTAJE ===========================================================

function resume() {
  const round = L.loadRecord(storage, 'normal');
  if (round) {
    if (!round.charged) { L.clearRecord(storage, 'normal'); } else {
      let rec = round;
      S.rec = rec;
      const v = L.view(rec);
      if (L.hasSecuredTarget(rec.level) && v.stars > rec.savedStars) rec = saveStars(rec, v.stars); // la meta se guardó en el toque, pero por si se cayó justo antes
      if (v.over) {
        const done = rec.settled ? rec : settleRound(rec);
        showResults(done, true);
      } else {
        ctx.round.resume(); // ronda guardada: vuelve a estar en curso (sin contarla otra vez, D-23)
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
    storage = L.safeStorage();
    S = { view: 'map', rec: null, p: null, lock: false, modalOpen: false, ending: false, starting: false, cardLevel: 1 };
    synth = createSynth({ getSettings: () => ctx.settings });
    hudBox = h('div', { class: 'zs-hud-caja' });
    stage = h('div', { class: 'zs-escenario' });
    liveBox = h('div', { class: 'sr-only', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
    root = h('div', { class: 'zs-root' }, hudBox, stage, liveBox);
    host.append(root);
    applySettings();
    unsubSettings = ctx.onSettingsChange(() => applySettings());
    onKey = handleKey;
    document.addEventListener('keydown', onKey, true); // en captura: Esc lo gestiona el juego antes que el router
    // El audio solo arranca tras un gesto del usuario.
    root.addEventListener('pointerdown', () => synth.unlock(), { passive: true });
    resume();
  },

  unmount() {
    disposed = true;
    if (onKey) document.removeEventListener('keydown', onKey, true);
    onKey = null;
    unsubSettings?.();
    unsubSettings = null;
    for (const t of timers) clearTimeout(t);
    timers.clear();
    for (const f of frames) cancelAnimationFrame(f);
    frames.clear();
    clearParticles();
    modalEl?.remove();
    modalEl = null;
    // Si se sale desde Resultados, la ronda ya está pagada: no hay nada que reanudar.
    if (S?.view === 'results' && storage) L.clearRecord(storage, 'normal');
    synth?.dispose();
    synth = null;
    root?.remove();
    host?.replaceChildren();
    host = null; root = null; stage = null; hudBox = null; liveBox = null; ctx = null; storage = null; S = null;
  },
};
