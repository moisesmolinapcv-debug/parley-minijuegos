// index.js — Derby de Jonrones (habilidad de timing, JS + Canvas 2D sin Phaser, D-35).
// Contrato de juegos: export default { id, mount(el, ctx), unmount() } (src/platform/README.md).
// Conecta logic.js, renderer.js, sfx.js, ddj.css y ../shared/game-shell.css.
import '../shared/game-shell.css';
import './ddj.css';
import { h, fmt } from '../../ui/dom.js';
import { icon, ICONS } from '../../ui/icons.js';
import { hasOpenModal } from '../../ui/modal.js';
import { createDerbyRenderer } from './renderer.js';
import { createSfx } from './sfx.js';
import * as L from './logic.js';

import sobreCerradoUrl from '../../../assets/derby-de-jonrones/sobre-cerrado.svg';
import sobreAbiertoUrl from '../../../assets/derby-de-jonrones/sobre-abierto.svg';
import batePelotaUrl from '../../../assets/derby-de-jonrones/bate-pelota.svg';
import pitchRectaUrl from '../../../assets/derby-de-jonrones/pitch-recta.svg';
import pitchCambioUrl from '../../../assets/derby-de-jonrones/pitch-cambio.svg';
import pitchCurvaUrl from '../../../assets/derby-de-jonrones/pitch-curva.svg';
import pitchSliderUrl from '../../../assets/derby-de-jonrones/pitch-slider.svg';
import pitchSplitterUrl from '../../../assets/derby-de-jonrones/pitch-splitter.svg';

const PITCH_ICONS = {
  recta: pitchRectaUrl,
  cambio: pitchCambioUrl,
  curva: pitchCurvaUrl,
  slider: pitchSliderUrl,
  splitter: pitchSplitterUrl,
};

const FIRST_WINDUP_MS = 850;
const WINDUP_MS = 650;
const RESULT_MS = 1050;
const HR_RESULT_MS = 1450;
const LATE_GRACE_MS = 260;
const HITSTOP_MS = 70;
const SWING_ANIM_MS = 240;

const pct = (p) => `${Math.round(p * 100)} %`;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// --- Estado del módulo (un solo juego montado a la vez) -----------------------------------------
let ctx = null;
let host = null;
let root = null;
let hudBox = null;
let stage = null;
let liveBox = null;
let modalEl = null;
let modalOpener = null;
let modalDismiss = null;
let storage = null;
let sfx = null;
let renderer = null;
let disposed = true;
let rafId = 0;
let timers = new Set();
let unsubSettings = null;
let onKey = null;
let onResize = null;
let onVis = null;
let S = null;

const reduced = () => Boolean(ctx?.settings?.reduceMotion)
  || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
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

function stopLoop() {
  if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  if (renderer) { renderer.destroy(); renderer = null; }
}

// --- Piezas de interfaz compartidas -------------------------------------------------------------

function estrellas(n, { cls = '' } = {}) {
  return [0, 1, 2].map((i) => h('img', {
    class: i < n ? cls : `${cls} vacia`.trim(),
    src: ICONS.estrella,
    alt: '',
    width: 22,
    height: 22,
  }));
}

function infoButton(onClick) {
  return h('button', {
    class: 'btn btn--fantasma zs-info',
    type: 'button',
    'data-ddj': 'info',
    onclick: onClick,
    'aria-haspopup': 'dialog',
  }, h('span', { class: 'zs-info__i', 'aria-hidden': 'true' }, 'i'), h('span', { class: 'zs-info__txt' }, 'Probabilidades'));
}

function mapHudButton(onClick) {
  return h('button', {
    class: 'btn btn--fantasma zs-hud__mapa',
    type: 'button',
    'data-ddj': 'mapa',
    onclick: onClick,
  }, 'Mapa');
}

function setHud({ title, sub, info, map }) {
  fill(hudBox, h('div', { class: 'zs-hud' },
    h('div', { class: 'hud__centro zs-hud__titulo' },
      h('span', { class: 'hud__juego' }, title),
      sub ? h('span', { class: 'hud__nivel' }, sub) : null),
    h('div', { class: 'zs-hud__der' },
      map ? mapHudButton(map) : null,
      info ? infoButton(info) : null)));
}

// --- Modales ("ℹ Probabilidades" y Pausa) -------------------------------------------------------

function closeModal() {
  if (!modalEl) return;
  modalDismiss = null;
  modalEl.classList.remove('is-activa');
  modalEl.replaceChildren();
  modalEl.onclick = null;
  root?.removeAttribute('inert');
  modalOpener?.focus?.();
  modalOpener = null;
}

function dismissModal() {
  const onDismiss = modalDismiss;
  closeModal();
  onDismiss?.();
}

function showModal(title, bodyNodes, { onDismiss = null } = {}) {
  modalOpener = document.activeElement;
  modalDismiss = onDismiss;
  const closeBtn = h('button', {
    type: 'button',
    class: 'btn btn--icono btn--fantasma zs-modal__cerrar',
    'aria-label': 'Cerrar',
    onclick: dismissModal,
  }, icon('cerrar'));
  const dialog = h('div', { class: 'zs-modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ddj-m-t' },
    closeBtn,
    h('h2', { id: 'ddj-m-t', class: 'zs-modal__titulo' }, title),
    ...bodyNodes);
  fill(modalEl, dialog);
  modalEl.onclick = (e) => { if (e.target === modalEl) dismissModal(); };
  modalEl.classList.add('is-activa');
  root?.setAttribute('inert', '');
  closeBtn.focus();
}

function openProbabilities(level) {
  if (S.screen === 'play' && S.phase === 'flight') return;
  sfx?.unlock();
  sfx?.play('ui');
  const cfg = L.levelConfig(level);
  const entry = L.entryFor(level);
  const info = L.probabilityInfo(cfg, entry);
  const pitcher = L.pitcherOf(level);
  const wasPlaying = S.screen === 'play' && S.phase !== 'paused';
  if (wasPlaying) pauseActivePlay();

  const mixRows = info.mix.map((m) => h('tr', {},
    h('td', {}, m.name),
    h('td', {}, pct(m.share)),
    h('td', {}, m.mphOffset === 0 ? 'Base' : `${m.mphOffset} mph`)));

  const starRows = info.stars.map((st) => h('tr', {},
    h('td', {}, `${st.star}★`),
    h('td', {}, plural(st.homeRuns, 'jonrón', 'jonrones')),
    h('td', {}, `${fmt(st.payout)} fichas`)));

  const envRows = info.envelopePrizes.map((p) => h('tr', {},
    h('td', {}, p.type === 'fichas' ? `${fmt(p.fichas)} fichas` : p.label),
    h('td', {}, `${p.weight} %`)));

  const rec = S.record;
  const verifNodes = rec?.kind === 'normal'
    ? [
      h('div', { class: 'zs-verif' },
        h('h3', { class: 'zs-modal__sub' }, 'Ronda verificable'),
        h('p', { class: 'zs-formula' }, 'La secuencia de lanzamientos y el sobre salen únicamente de esta semilla:'),
        h('code', { class: 'zs-codigo' }, `Huella SHA-256: ${rec.commit ?? '—'}`),
        S.screen === 'results' ? h('code', { class: 'zs-codigo' }, `Semilla: ${rec.seed}`) : null,
        S.screen === 'results' && L.verifySeedCommit(rec.seed, rec.commit)
          ? h('p', { class: 'zs-verif-ok' }, '✔ Semilla verificada contra su huella SHA-256.')
          : null),
    ]
    : [];

  showModal(`ℹ Probabilidades · N${level}`, [
    h('p', {}, `${pitcher.name} (${pitcher.team?.short ?? ''}) · Velocidad base: ${info.mphRange[0]}–${info.mphRange[1]} mph · ${info.outs} outs.`),
    h('div', { class: 'destacado' },
      h('p', {}, `Ventana perfecta de jonrón: ±${info.perfectWindowMs / 2} ms (${info.perfectWindowMs} ms totales). Tope por ronda: `,
        h('b', {}, `${fmt(info.maxPayout)} fichas`), '.')),
    h('h3', { class: 'zs-modal__sub' }, 'Repertorio publicado'),
    h('div', { class: 'zs-tabla-wrap', 'data-qa-scrollable': '' },
      h('table', { class: 'zs-tabla ddj-tabla-mix' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Lanzamiento'), h('th', {}, 'Frecuencia'), h('th', {}, 'Velocidad'))),
        h('tbody', {}, mixRows))),
    h('h3', { class: 'zs-modal__sub' }, 'Metas y pago por jonrones'),
    h('div', { class: 'zs-tabla-wrap', 'data-qa-scrollable': '' },
      h('table', { class: 'zs-tabla ddj-tabla-mix' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Estrellas'), h('th', {}, 'Meta'), h('th', {}, 'Premio'))),
        h('tbody', {}, starRows))),
    h('h3', { class: 'zs-modal__sub' }, `Sobre sorpresa (desde ${fmt(info.envelopeScore)} pts de puntaje)`),
    h('p', { class: 'zs-formula' }, 'Apertura directa sin ruleta. Cosmético repetido = +50 XP.'),
    h('div', { class: 'zs-tabla-wrap', 'data-qa-scrollable': '' },
      h('table', { class: 'zs-tabla ddj-tabla-mix' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Contenido'), h('th', {}, 'Probabilidad'))),
        h('tbody', {}, envRows))),
    ...verifNodes,
    h('button', { type: 'button', class: 'btn btn--primario', onclick: () => { closeModal(); if (wasPlaying) resumeActivePlay(); } }, 'Entendido'),
  ], { onDismiss: () => { if (wasPlaying) resumeActivePlay(); } });
}

// --- Pantalla 1: Tarjeta del lanzador / Entrada -------------------------------------------------

function showCard(level = S.selectedLevel) {
  stopLoop();
  S.screen = 'card';
  S.selectedLevel = level;
  const prog = ctx.progress.get();
  const needPractice = !prog.tutorialDone;
  const cfg = L.levelConfig(level);
  const pitcher = L.pitcherOf(level);
  const tier = L.tierOfLevel(level);
  const entry = L.entryFor(level);
  const newPitch = L.newPitchInLevel(level);
  const stars = prog.stars?.[level] ?? 0;
  const bestFt = L.loadBestDistances(storage)[level] ?? 0;
  const canAfford = ctx.wallet.balance >= entry;

  setHud({
    title: needPractice ? 'Derby de Jonrones' : `Lanzador ${level} · ${tier.name}`,
    sub: needPractice ? 'Práctica guiada' : pitcher.team?.name ?? '',
    map: () => showMap(),
  });

  if (needPractice) {
    fill(stage, h('div', { class: 'zs-tarjeta-pantalla' },
      h('section', { class: 'panel zs-tarjeta ddj-tarjeta', 'aria-label': 'Práctica de Derby de Jonrones' },
        h('div', { class: 'ddj-tarjeta__cabecera' },
          h('div', { class: 'ddj-tarjeta__retrato', 'aria-hidden': 'true' },
            h('img', { src: batePelotaUrl, alt: '', width: 42, height: 42 })),
          h('div', {},
            h('h2', { class: 'zs-tarjeta__titulo' }, '¡Bienvenido al Derby!'),
            h('span', { class: 'ddj-equipo-badge ddj-equipo-badge--cocuyos' }, 'Liga Estelar Parley'))),
        h('p', { class: 'ddj-tarjeta__frase' }, '"Antes de enfrentar a los lanzadores, vamos con 3 lanzamientos lentos pa\' que le agarres el ritmo al anillo." — Gumersindo'),
        h('ul', { class: 'zs-tarjeta__datos' },
          h('li', {}, '3 lanzamientos lentos, gratis y sin outs'),
          h('li', {}, 'Toca cuando la pelota llegue al anillo')),
        h('button', {
          type: 'button',
          class: 'btn btn--primario btn--grande',
          'data-ddj': 'practicar',
          onclick: () => startPractice(),
        }, '¡A practicar! · Gratis'),
        h('div', { class: 'zs-fila-sec zs-fila-sec--una' },
          infoButton(() => openProbabilities(level))))));
    return;
  }

  const mixChips = L.PITCH_ORDER
    .filter((t) => (cfg.pitchMix[t] ?? 0) > 0)
    .map((t) => h('li', { class: `ddj-pitch-chip ddj-pitch-chip--${t}` },
      h('img', { src: PITCH_ICONS[t], alt: '', width: 22, height: 22 }),
      L.PITCH_TYPES[t].name));

  const primaryBtn = canAfford
    ? h('button', {
      type: 'button',
      class: 'btn btn--primario btn--grande',
      'data-ddj': 'jugar',
      onclick: () => startRound(level),
    }, `¡A batear! · ${fmt(entry)} fichas`)
    : h('button', {
      type: 'button',
      class: 'btn btn--cobrar btn--grande',
      'data-ddj': 'recargar',
      onclick: () => {
        sfx?.unlock();
        sfx?.play('ui');
        ctx.wallet.recharge();
        showCard(level);
      },
    }, 'Recarga gratis del bullpen');

  fill(stage, h('div', { class: 'zs-tarjeta-pantalla' },
    h('section', { class: 'panel zs-tarjeta ddj-tarjeta', 'aria-label': `Tarjeta de ${pitcher.name}` },
      h('div', { class: 'ddj-tarjeta__cabecera' },
        h('div', { class: 'ddj-tarjeta__retrato', 'aria-hidden': 'true' }, `N${level}`),
        h('div', {},
          h('h2', { class: 'zs-tarjeta__titulo' }, pitcher.name),
          pitcher.team
            ? h('span', { class: `ddj-equipo-badge ddj-equipo-badge--${pitcher.team.id}` }, pitcher.team.short)
            : null)),
      h('p', { class: 'ddj-tarjeta__frase' }, `"${pitcher.quote}"`),
      newPitch
        ? h('p', { class: 'ddj-nuevo-pitch' }, `¡Ojo! Estrena ${newPitch.name.toLowerCase()}: ${newPitch.cue.toLowerCase()}.`)
        : null,
      h('ul', { class: 'ddj-repertorio', 'aria-label': 'Repertorio' }, mixChips),
      h('ul', { class: 'zs-tarjeta__datos' },
        h('li', {}, `Meta: ${plural(cfg.goalHomeRuns, 'jonrón', 'jonrones')} en ${cfg.outs} outs`),
        h('li', {}, h('span', { class: 'ddj-lanzador__estrellas', 'aria-label': `${stars} de 3 estrellas` }, estrellas(stars)),
          bestFt > 0 ? h('span', { class: 'ddj-lanzador__record' }, `Récord: ${bestFt} pies`) : null)),
      h('p', { class: 'zs-regla' }, `Batea ${plural(cfg.goalHomeRuns, 'jonrón', 'jonrones')} antes de los ${cfg.outs} outs y pasas al lanzador.`),
      primaryBtn,
      h('div', { class: 'zs-fila-sec' },
        infoButton(() => openProbabilities(level)),
        h('button', { type: 'button', class: 'btn btn--fantasma', 'data-ddj': 'practicar', onclick: () => startPractice() }, 'Práctica')))));
}

// --- Pantalla 2: Mapa de 30 lanzadores en 4 tramos ----------------------------------------------

function showMap() {
  stopLoop();
  S.screen = 'map';
  const prog = ctx.progress.get();
  const bests = L.loadBestDistances(storage);
  const states = L.levelStates(prog, bests);
  const tot = L.totalStars(prog);

  setHud({
    title: 'Mapa del Derby',
    sub: '30 lanzadores en 4 tramos',
  });

  const sections = L.DERBY_TIERS.map((tier) => {
    const items = states.filter((st) => st.tier === tier.id);
    const entry = L.entryFor(tier.from);
    return h('section', { class: `panel ddj-tramo ddj-tramo--${tier.id}` },
      h('div', { class: 'zs-tramo__cabecera' },
        h('h2', {}, tier.name),
        h('span', { class: 'ddj-tramo__insignia' }, `N${tier.from}–N${tier.to} · ${entry} fichas`)),
      h('ul', { class: 'ddj-lanzadores' }, items.map((st) => {
        const cls = [
          'ddj-lanzador',
          `ddj-lanzador--${st.state}`,
          st.level % 5 === 0 ? 'ddj-lanzador--jefe' : '',
        ].filter(Boolean).join(' ');
        return h('li', {}, h('button', {
          type: 'button',
          class: cls,
          disabled: !st.playable,
          'data-ddj': `nivel-${st.level}`,
          'aria-label': `Nivel ${st.level}: ${st.pitcher.name}, ${st.stars} de 3 estrellas${st.playable ? '' : ', cerrado'}`,
          onclick: () => { sfx?.unlock(); sfx?.play('ui'); showCard(st.level); },
        },
        h('div', { class: 'ddj-lanzador__top' },
          h('span', { class: 'ddj-lanzador__num' }, String(st.level)),
          !st.playable ? icon('candado') : null),
        h('span', { class: 'ddj-lanzador__apodo' }, st.pitcher.name),
        h('span', { class: 'ddj-lanzador__equipo' }, st.pitcher.team?.short ?? ''),
        h('div', { class: 'ddj-lanzador__pie' },
          h('span', { class: 'ddj-lanzador__estrellas', 'aria-hidden': 'true' }, estrellas(st.stars)),
          st.bestFt > 0 ? h('span', { class: 'ddj-lanzador__record' }, `${st.bestFt} pies`) : null)));
      })));
  });

  fill(stage, h('div', { class: 'ddj-mapa', 'data-ddj': 'mapa-lista' },
    h('div', { class: 'zs-mapa__resumen' },
      h('span', { class: 'total' }, h('img', { src: ICONS.estrella, alt: '', width: 32, height: 32 }), `${tot} / ${L.LAST_LEVEL * 3}`),
      h('button', { type: 'button', class: 'btn btn--primario', 'data-ddj': 'volver-tarjeta', onclick: () => showCard(S.selectedLevel) }, 'Jugar')),
    ...sections));
}

// --- Pantalla 3: Juego activo (Práctica guiada y Ronda real en Canvas 2D) -----------------------

function startPractice() {
  sfx?.unlock();
  sfx?.play('ui');
  S.record = L.newPracticeRecord();
  L.saveRecord(storage, S.record);
  enterPlay();
}

function startRound(level) {
  sfx?.unlock();
  const entry = L.entryFor(level);
  const charge = ctx.wallet.chargeEntry(entry);
  if (!charge.ok) { showCard(level); return; }
  const seed = L.newSeed();
  const prevStars = ctx.progress.get().stars?.[level] ?? 0;
  S.record = L.newRoundRecord({ level, seed, prevStars });
  S.record.charged = true;
  S.balanceBefore = charge.balance + entry;
  L.saveRecord(storage, S.record);
  ctx.round.start();
  enterPlay();
}

function resumeSavedRound(rec) {
  S.record = rec;
  S.selectedLevel = rec.level;
  S.balanceBefore = ctx.wallet.balance;
  ctx.round.resume();
  enterPlay();
}

function enterPlay() {
  stopLoop();
  S.screen = 'play';
  S.phase = 'windup';
  S.phaseStart = performance.now();
  S.windupMs = FIRST_WINDUP_MS;
  S.releaseAt = 0;
  S.idealAt = 0;
  S.swung = false;
  S.swingAt = 0;
  S.hitstopUntil = 0;
  S.resultEnd = 0;
  S.lastOutcome = null;
  S.lastTiming = null;
  S.lastPitch = null;
  S.pitchCount = 0;
  S.pausedFromFlight = false;
  S.view = L.view(S.record);

  const v = S.view;
  setHud({
    title: v.practice ? 'Práctica · Derby' : `Lanzador ${v.cfg.level}`,
    sub: v.practice ? '3 lanzamientos lentos' : v.pitcher.name,
    info: () => openProbabilities(v.cfg.level),
  });

  // Contenedores reactivos (sin recrear el canvas en cada swing)
  const avisoBox = h('div', { class: 'zs-aviso' });
  const datosBox = h('div', { class: 'ddj-datos', 'aria-live': 'off' });
  const eventoBox = h('div', { class: 'ddj-evento', 'aria-hidden': 'true' });
  const sobreTag = h('div', { class: 'ddj-sobre-ganado', hidden: true },
    h('img', { src: sobreCerradoUrl, alt: '', width: 24, height: 24 }), '¡Sobre!');
  const canvas = h('canvas', { class: 'ddj-canvas', 'aria-label': 'Campo de bateo del Derby de Jonrones' });
  const marco = h('div', { class: 'ddj-marco' }, canvas, eventoBox, sobreTag);
  const campo = h('div', { class: 'ddj-campo', 'data-ddj': 'campo' }, marco);

  const batBtn = h('button', {
    type: 'button',
    class: 'btn ddj-batear',
    'data-ddj': 'batear',
  }, '¡BATEAR!');

  const lastPitchEl = h('span', { class: 'ddj-ultimo-pitch' });
  const timingTrack = h('div', { class: 'ddj-timing__pista', 'aria-hidden': 'true' });
  const timingWordEl = h('span', { class: 'ddj-timing__palabra' }, 'Listo');
  const pausaBtn = h('button', {
    type: 'button',
    class: 'btn btn--fantasma ddj-pausa-btn',
    'data-ddj': 'pausa',
    onclick: () => openPauseModal(),
  }, 'Pausa');

  const pie = h('div', { class: 'ddj-pie' },
    h('div', { class: 'ddj-pie__info' },
      h('div', { class: 'ddj-pie__meta' },
        h('span', { class: 'ddj-lanzador-actual' }, v.practice ? 'Gumersindo · Práctica' : v.pitcher.name),
        lastPitchEl),
      h('div', { class: 'ddj-timing' }, timingTrack, timingWordEl)),
    pausaBtn);

  const gameEl = h('div', { class: `zs-juego ddj-juego${v.practice ? ' zs-juego--practica' : ''}` },
    avisoBox, datosBox, campo, h('div', { class: 'zs-acciones' }, batBtn), pie);
  fill(stage, gameEl);

  S.ui = { avisoBox, datosBox, eventoBox, sobreTag, marco, campo, canvas, batBtn, lastPitchEl, timingTrack, timingWordEl };

  const onSwingPointer = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    handleSwingInput(e.timeStamp);
  };
  batBtn.addEventListener('pointerdown', onSwingPointer);
  canvas.addEventListener('pointerdown', onSwingPointer);

  renderer = createDerbyRenderer(canvas, {
    getPrefs: () => ({ reduceMotion: reduced(), reduceFlashes: noFlash() }),
  });
  renderer.resize();

  updatePlayDom();
  beginWindup(performance.now(), FIRST_WINDUP_MS);
  rafId = requestAnimationFrame(tickPlay);
}

function updatePlayDom() {
  if (!S?.ui || !S.record) return;
  const v = S.view ?? L.view(S.record);
  const { avisoBox, datosBox, sobreTag, marco, lastPitchEl, timingTrack, timingWordEl } = S.ui;

  if (v.practice) {
    fill(avisoBox,
      h('p', { class: 'zs-aviso-practica' }, L.DERBY_PRACTICE.notice),
      h('div', { class: 'zs-globo' },
        h('img', { class: 'zs-globo__avatar', src: batePelotaUrl, alt: 'Gumersindo', width: 52, height: 52 }),
        h('div', { class: 'zs-globo__burbuja' },
          h('div', { class: 'zs-globo__texto' }, v.hint))));

    fill(datosBox,
      h('span', { class: 'ddj-outs__etq' }, `Lanzamiento ${Math.min(v.pitches + 1, v.totalPitches)} de ${v.totalPitches}`),
      h('span', { class: `ddj-meta-jr${v.homeRuns > 0 ? ' ddj-meta-jr--ok' : ''}` }, plural(v.homeRuns, 'jonrón', 'jonrones')));
  } else {
    fill(avisoBox);
    const balls = Array.from({ length: v.maxOuts }, (_, i) => h('li', {
      class: `ddj-out-bola${i < v.outs ? ' ddj-out-bola--fuera' : ''}`,
      'aria-hidden': 'true',
    }));
    const hrLabel = v.goalReached && v.nextStar
      ? `${v.nextStar.star}★: ${v.homeRuns} de ${v.nextStar.target}`
      : `${v.homeRuns} de ${plural(v.goal, 'jonrón', 'jonrones')}`;
    fill(datosBox,
      h('div', { class: 'ddj-outs', 'aria-label': `${v.outsLeft} outs restantes` },
        h('span', { class: 'ddj-outs__etq' }, 'Outs'),
        h('ul', { class: 'ddj-outs__lista' }, balls)),
      h('span', { class: `ddj-meta-jr${v.goalReached ? ' ddj-meta-jr--ok' : ''}` }, hrLabel));
    marco.classList.toggle('is-meta', v.goalReached);
    sobreTag.hidden = !v.envelopeEarned;
  }

  // Último pitch y barra de timing (sin ms, D-35; BUG-09: nunca revelar el próximo pitch antes de lanzarlo)
  if (S.lastPitch) {
    const meta = L.PITCH_TYPES[S.lastPitch.type];
    fill(lastPitchEl,
      h('img', { src: PITCH_ICONS[S.lastPitch.type], alt: '', width: 22, height: 22 }),
      meta?.name ?? S.lastPitch.type);
  } else {
    fill(lastPitchEl);
  }

  const winMs = v.practice ? L.DERBY_PRACTICE.perfectWindowMs : v.cfg.perfectWindowMs;
  const maxRange = 220;
  const sweetW = Math.min(90, Math.round((winMs / (maxRange * 2)) * 100));
  const sweetLeft = (100 - sweetW) / 2;
  const markEl = S.lastOutcome && Number.isFinite(S.lastOutcome.timingErrorMs)
    ? h('span', {
      class: 'ddj-timing__marca',
      style: { '--ddj-marca': `${Math.max(4, Math.min(96, 50 + (S.lastOutcome.timingErrorMs / maxRange) * 46))}%` },
    })
    : null;
  fill(timingTrack,
    h('span', { class: 'ddj-timing__dulce', style: { left: `${sweetLeft}%`, width: `${sweetW}%` } }),
    markEl);

  if (S.lastTiming) {
    timingWordEl.textContent = S.lastTiming.label;
    timingWordEl.className = `ddj-timing__palabra ddj-timing__palabra--${S.lastTiming.code}`;
  } else {
    timingWordEl.textContent = 'Listo';
    timingWordEl.className = 'ddj-timing__palabra';
  }
}

function beginWindup(now, durationMs) {
  const v = S.view ?? L.view(S.record);
  if (v.over) { finishPlay(); return; }
  S.phase = 'windup';
  S.phaseStart = now;
  S.windupMs = durationMs;
  S.currentPitch = v.nextPitch;
  S.swung = false;
  S.lastOutcome = null;
  if (S.ui?.eventoBox) fill(S.ui.eventoBox);
  if (S.ui?.campo) {
    S.ui.campo.dataset.ddjPhase = 'windup';
    S.ui.campo.dataset.ddjFlight = String(Math.round(S.currentPitch.flightMs));
  }
}

function startFlight(now) {
  S.phase = 'flight';
  S.releaseAt = now;
  S.idealAt = now + S.currentPitch.flightMs;
  S.swung = false;
  sfx?.play('pitch');
  if (S.ui?.campo) {
    S.ui.campo.dataset.ddjPhase = 'flight';
    S.ui.campo.dataset.ddjIdeal = String(Math.round(S.idealAt));
  }
}

function handleSwingInput(eventTimeStamp) {
  if (disposed || S.screen !== 'play' || S.phase === 'paused') return;
  sfx?.unlock();
  if (S.phase !== 'flight' || S.swung) return;
  S.swung = true;
  const now = performance.now();
  // `event.timeStamp` está en la misma escala que performance.now() en navegadores modernos.
  const ts = Number.isFinite(eventTimeStamp) && Math.abs(eventTimeStamp - now) < 5000 ? eventTimeStamp : now;
  const timingErrorMs = ts - S.idealAt;
  S.swingAt = now;
  S.ui?.batBtn?.classList.add('is-swing');
  later(() => S.ui?.batBtn?.classList.remove('is-swing'), 140);
  resolveCurrentPitch(timingErrorMs, now);
}

function resolveCurrentPitch(timingErrorMs, now) {
  const pitch = S.currentPitch;
  const action = L.applySwingAction(S.record, timingErrorMs);
  S.record = action.record;
  S.view = L.view(S.record);
  L.saveRecord(storage, S.record);
  S.lastPitch = pitch;
  S.lastOutcome = action.outcome;
  S.lastTiming = action.timing;
  S.pitchCount += 1;

  const { outcome, events } = action;
  const isHr = events.isHr;
  S.phase = 'result';
  S.phaseStart = now;
  S.hitstopUntil = (isHr || outcome.result === 'hit') && !reduced() ? now + HITSTOP_MS : 0;
  S.resultEnd = now + (isHr ? HR_RESULT_MS : RESULT_MS);
  if (S.ui?.campo) S.ui.campo.dataset.ddjPhase = 'result';

  // Sonido por evento
  if (isHr) {
    sfx?.play('hr', { streak: events.streak });
    if (events.sweep) sfx?.play('win');
    else sfx?.play('crowd');
  } else if (outcome.result === 'hit') {
    sfx?.play('hit', { variation: S.pitchCount });
  } else if (outcome.result === 'foul') {
    sfx?.play('foul');
  } else if (outcome.result === 'abanicada') {
    sfx?.play('swing');
  } else {
    sfx?.play('out');
  }
  if (events.envelopeJustEarned) sfx?.play('envelope');

  // Banner flotante + anuncio accesible
  const EVENT_COPY = {
    jonron: { cls: events.sweep ? 'ddj-evento--barrida' : 'ddj-evento--jonron', title: events.sweep ? '¡BARRIDA!' : '¡JONRÓN!', sub: `${outcome.distanceFt} pies` },
    hit: { cls: 'ddj-evento--hit', title: 'Hit de línea', sub: `${outcome.distanceFt} pies` },
    rolata: { cls: 'ddj-evento--out', title: 'Rolata', sub: 'Out' },
    elevado: { cls: 'ddj-evento--out', title: 'Elevado', sub: 'Out' },
    foul: { cls: 'ddj-evento--out', title: 'Foul', sub: 'Out' },
    abanicada: { cls: 'ddj-evento--out', title: 'Abanicada', sub: 'Out' },
    strike: { cls: 'ddj-evento--out', title: 'Strike cantado', sub: 'Out' },
  };
  const copy = EVENT_COPY[outcome.result] ?? EVENT_COPY.strike;
  const isPractice = S.record.kind === 'practice';
  fill(S.ui.eventoBox, h('div', { class: copy.cls },
    h('span', { class: 'ddj-evento__titulo' }, copy.title),
    (!isPractice || isHr || outcome.result === 'hit')
      ? h('span', { class: 'ddj-evento__sub' }, copy.sub)
      : null));

  say(isHr ? `Jonrón, ${outcome.distanceFt} pies.` : `${copy.title}. ${action.timing.label}.`);
  updatePlayDom();
}

function pauseActivePlay() {
  if (S.screen !== 'play' || S.phase === 'paused') return;
  // BUG-09: pausar en pleno vuelo no permite repetir gratis el mismo lanzamiento
  if (S.phase === 'flight' && !S.swung) {
    S.pausedFromFlight = true;
    resolveCurrentPitch(null, performance.now());
  } else {
    S.pausedFromFlight = false;
  }
  S.phase = 'paused';
  if (S.ui?.campo) S.ui.campo.dataset.ddjPhase = 'paused';
}

function resumeActivePlay() {
  if (S.screen !== 'play' || S.phase !== 'paused') return;
  S.pausedFromFlight = false;
  // Al volver de una pausa fuera de vuelo, la preparación vuelve a empezar (design.md).
  beginWindup(performance.now(), WINDUP_MS);
}

function openPauseModal({ silent = false } = {}) {
  if (modalEl?.classList.contains('is-activa')) return;
  if (!silent) {
    sfx?.unlock();
    sfx?.play('ui');
  }
  pauseActivePlay();
  const note = S.pausedFromFlight
    ? 'Pausaste con la pelota en vuelo: ese lanzamiento contó como strike cantado.'
    : 'El lanzamiento en curso se repite desde la preparación al volver.';
  showModal('Pausa', [
    h('p', {}, note),
    h('button', { type: 'button', class: 'btn btn--primario', 'data-ddj': 'reanudar', onclick: () => { closeModal(); resumeActivePlay(); } }, 'Seguir bateando'),
    h('button', {
      type: 'button',
      class: 'btn btn--fantasma',
      'data-ddj': 'salir-juego',
      onclick: () => {
        closeModal();
        if (S.record?.kind === 'practice') {
          L.clearRecord(storage, 'practice');
          showCard(S.selectedLevel);
        } else {
          ctx.onExit();
        }
      },
    }, S.record?.kind === 'practice' ? 'Salir de la práctica' : 'Volver al lobby'),
  ], { onDismiss: () => resumeActivePlay() });
}

function tickPlay(now) {
  if (disposed || S.screen !== 'play') return;
  const v = S.view ?? L.view(S.record);
  const winMs = v.practice ? L.DERBY_PRACTICE.perfectWindowMs : v.cfg.perfectWindowMs;

  if (S.phase === 'windup') {
    const prog = Math.min(1, (now - S.phaseStart) / S.windupMs);
    if (prog >= 1) startFlight(now);
    renderFrame(v, now, { phase: 'windup', windupProgress: prog, winMs });
  } else if (S.phase === 'flight') {
    const elapsed = now - S.releaseAt;
    const fProg = elapsed / S.currentPitch.flightMs;
    if (!S.swung && now >= S.idealAt + LATE_GRACE_MS) {
      resolveCurrentPitch(null, now);
    }
    renderFrame(v, now, { phase: 'flight', flightProgress: fProg, winMs });
  } else if (S.phase === 'result') {
    const effNow = S.hitstopUntil && now < S.hitstopUntil ? S.phaseStart : now;
    const dur = Math.max(1, S.resultEnd - S.phaseStart);
    const prog = Math.min(1, Math.max(0, (effNow - S.phaseStart) / dur));
    const swingProg = S.swung ? Math.min(1, (effNow - S.swingAt) / SWING_ANIM_MS) : 0;
    const dir = S.lastOutcome?.timingErrorMs == null ? 0 : (S.lastOutcome.timingErrorMs < 0 ? -1 : 1);
    renderFrame(v, effNow, {
      phase: 'result',
      swingProgress: swingProg,
      winMs,
      outcome: S.lastOutcome ? {
        result: S.lastOutcome.result,
        distanceFt: S.lastOutcome.distanceFt,
        timingErrorMs: S.lastOutcome.timingErrorMs,
        progress: prog,
        dir,
        streak: v.streak,
        isSweep: v.sweep,
        isRoundEnd: v.over,
      } : null,
    });
    if (now >= S.resultEnd) {
      if (v.over) { finishPlay(); return; }
      beginWindup(now, WINDUP_MS);
    }
  } else {
    renderFrame(v, now, { phase: 'paused', winMs });
  }

  rafId = requestAnimationFrame(tickPlay);
}

function renderFrame(v, now, extra) {
  if (!renderer) return;
  renderer.render({
    phase: extra.phase,
    level: v.cfg.level,
    showSweetSpotFlash: L.showSweetSpotFlash(v.cfg.level, v.practice),
    cosmetics: ctx.cosmetics?.equipped?.() ?? null,
    tier: v.cfg.tier,
    pitcherAccent: v.pitcher?.team?.color1 ?? null,
    isPractice: v.practice,
    windupProgress: extra.windupProgress ?? 0,
    pitch: S.currentPitch ?? v.nextPitch ?? null,
    flightProgress: extra.flightProgress ?? 0,
    perfectWindowMs: extra.winMs,
    swingProgress: extra.swingProgress ?? 0,
    swung: S.swung,
    outcome: extra.outcome ?? null,
    now,
  });
}

// --- Pantalla 4: Resultados, Sobre directo y "Ver detalle" --------------------------------------

function finishPlay() {
  stopLoop();
  S.screen = 'results';
  const rec = S.record;

  if (rec.kind === 'practice') {
    const ps = L.practiceSettlement(rec);
    L.clearRecord(storage, 'practice');
    ctx.progress.markTutorialDone();
    setHud({ title: '¡Práctica lista!', sub: 'Ya conoces el anillo', info: () => openProbabilities(1), chip: false });
    fill(stage, h('div', { class: 'zs-resultados', 'data-ddj': 'resultados' },
      h('section', { class: 'panel zs-resumen' },
        h('h2', { class: 'zs-tarjeta__titulo' }, ps.homeRuns > 0 ? '¡Buen contacto, pana!' : '¡Ya le cogiste el golpe!'),
        h('p', {}, `Conectaste ${plural(ps.homeRuns, 'jonrón', 'jonrones')} en los ${ps.pitches} lanzamientos de práctica${ps.longestFt > 0 ? ` (máxima: ${ps.longestFt} pies)` : ''}.`),
        h('p', { class: 'nota' }, 'La práctica no descuenta ni paga fichas. ¡Ahora sí vamos contra el primer lanzador!')),
      h('div', { class: 'zs-resultados__botones' },
        h('button', { type: 'button', class: 'btn btn--primario btn--grande', 'data-ddj': 'ir-nivel', onclick: () => showCard(1) }, '¡Ahora, de verdad!'),
        h('button', { type: 'button', class: 'btn btn--revancha', 'data-ddj': 'repetir-practica', onclick: () => startPractice() }, 'Repetir práctica'))));
    return;
  }

  // Liquidar ronda real (una sola vez)
  const ownedCosmetics = ctx.cosmetics?.owned?.() ?? [];
  const settled = L.settlement(rec, { ownedCosmetics });
  if (!rec.settled) {
    const paid = settled.payout > 0 ? ctx.wallet.payout(settled.payout) : 0;
    ctx.xp.add(settled.xp);
    if (settled.detail.homeRuns > 0) ctx.missions.track('homeRuns', settled.detail.homeRuns);
    let starRes = { fichas: 0, xp: 0, newStars: 0 };
    if (settled.passed) {
      starRes = ctx.progress.completeLevel({ level: rec.level, stars: settled.stars });
    }
    if (settled.detail.longestFt > 0) {
      L.saveBestDistance(storage, rec.level, settled.detail.longestFt);
    }
    ctx.round.end({
      level: rec.level,
      seed: rec.seed,
      commit: rec.commit,
      summary: `${settled.detail.homeRuns} jonrones · ${settled.stars}★ (+${paid} fichas)`,
    });
    rec.settled = {
      outcome: settled.outcome,
      passed: settled.passed,
      stars: settled.stars,
      payout: settled.payout,
      paid: paid + (starRes.fichas ?? 0),
      xp: settled.xp + (starRes.xp ?? 0),
      xpTotal: 0,
      balanceBefore: S.balanceBefore ?? ctx.wallet.balance,
      balanceAfter: ctx.wallet.balance,
      longestFt: settled.detail.longestFt,
      missions: [],
    };
    L.saveRecord(storage, rec);
  }

  renderResults(rec, settled);
}

function renderResults(rec, settled) {
  const pitcher = L.pitcherOf(rec.level);
  const entry = L.entryFor(rec.level);
  const v = L.view(rec);
  const hasNext = settled.passed && rec.level < L.LAST_LEVEL;
  const totalFichas = rec.settled?.paid ?? settled.payout;

  setHud({
    title: settled.sweep ? '¡Barrida!' : settled.passed ? '¡Lanzador superado!' : 'Fin de la ronda',
    sub: `N${rec.level} · ${pitcher.name}`,
    map: () => { L.clearRecord(storage, 'normal'); showMap(); },
  });

  // Sobre instant-win directo (sin ruleta, D-35)
  let envelopeNode = null;
  if (settled.envelopeEarned) {
    if (!rec.envelopeOpened) {
      envelopeNode = h('div', { class: 'ddj-sobres' },
        h('div', { class: 'ddj-sobre ddj-sobre--cerrado', 'data-ddj': 'sobre-cerrado' },
          h('img', { class: 'ddj-sobre__arte', src: sobreCerradoUrl, alt: 'Sobre sorpresa', width: 64, height: 64 }),
          h('div', { class: 'ddj-sobre__contenido' },
            h('span', { class: 'ddj-sobre__etq' }, '¡Ganaste un sobre sorpresa!'),
            h('span', { class: 'ddj-sobre__premio' }, 'Apertura directa, sin ruleta')),
          h('button', {
            type: 'button',
            class: 'btn btn--cobrar ddj-sobre__accion',
            'data-ddj': 'abrir-sobre',
            onclick: () => {
              sfx?.unlock();
              sfx?.play('envelope');
              const owned = ctx.cosmetics?.owned?.() ?? [];
              const opened = L.openRoundEnvelope(rec, { ownedCosmetics: owned });
              S.record = opened.record;
              if (opened.reward.fichas > 0) ctx.wallet.payout(opened.reward.fichas);
              if (opened.reward.xp > 0) ctx.xp.add(opened.reward.xp);
              if (opened.reward.cosmetic?.id) ctx.cosmetics?.unlock?.(opened.reward.cosmetic.id);
              L.saveRecord(storage, S.record);
              say(`Sobre abierto: ${describeEnvelopeReward(opened.reward)}.`);
              renderResults(S.record, { ...settled, envelope: opened.reward });
            },
          }, 'Abrir sobre')));
    } else if (settled.envelope) {
      envelopeNode = h('div', { class: 'ddj-sobres' },
        h('div', { class: 'ddj-sobre ddj-sobre--abierto', 'data-ddj': 'sobre-abierto' },
          h('img', { class: 'ddj-sobre__arte', src: sobreAbiertoUrl, alt: 'Sobre abierto', width: 64, height: 64 }),
          h('div', { class: 'ddj-sobre__contenido' },
            h('span', { class: 'ddj-sobre__etq' }, '¡Mira lo que te salió!'),
            h('span', { class: 'ddj-sobre__premio' }, describeEnvelopeReward(settled.envelope)))));
    }
  }

  // Panel desplegable "Ver detalle" (ms, puntaje, mejor racha, log de lanzamientos)
  const detailBox = h('section', { class: 'panel zs-detalle ddj-detalle', hidden: true, 'data-ddj': 'detalle-panel' },
    h('div', { class: 'ddj-detalle__grid' },
      statTile('Precisión media', settled.detail.meanAbsErrorMs !== null ? `${settled.detail.meanAbsErrorMs} ms` : '—'),
      statTile('Puntaje', `${fmt(settled.detail.score)} pts`),
      statTile('Mejor seguidilla', `${settled.detail.bestStreak}`),
      statTile('Distancia máx.', settled.detail.longestFt > 0 ? `${settled.detail.longestFt} pies` : '—')),
    h('h3', { class: 'zs-modal__sub' }, 'Lanzamientos de la ronda'),
    h('ol', { class: 'ddj-log' }, settled.log.map((item) => {
      const errTxt = item.outcome.timingErrorMs === null
        ? 'Sin swing'
        : `${item.outcome.timingErrorMs > 0 ? '+' : ''}${Math.round(item.outcome.timingErrorMs)} ms`;
      const msCls = item.outcome.result === 'jonron' ? 'ddj-log__ms--ok'
        : item.outcome.timingErrorMs === null ? 'ddj-log__ms--out'
          : item.outcome.timingErrorMs < 0 ? 'ddj-log__ms--temprano' : 'ddj-log__ms--tarde';
      return h('li', { class: 'ddj-log__fila' },
        h('img', { src: PITCH_ICONS[item.pitch.type], alt: '', width: 22, height: 22 }),
        h('span', {}, `${L.PITCH_TYPES[item.pitch.type].name} (${item.pitch.mph.toFixed(1)} mph) · ${outcomeLabel(item.outcome)}`),
        h('span', { class: `ddj-log__ms ${msCls}` }, errTxt));
    })));

  const toggleDetailBtn = h('button', {
    type: 'button',
    class: 'zs-enlace-detalle',
    'data-ddj': 'ver-detalle',
    'aria-expanded': 'false',
    onclick: () => {
      const open = detailBox.hidden;
      detailBox.hidden = !open;
      toggleDetailBtn.setAttribute('aria-expanded', String(open));
      toggleDetailBtn.textContent = open ? 'Ocultar detalle' : 'Ver detalle';
    },
  }, 'Ver detalle');

  const needOpenFirst = v.canOpenEnvelope;
  const primaryAction = hasNext
    ? h('button', {
      type: 'button',
      class: 'btn btn--primario btn--grande',
      'data-ddj': 'siguiente',
      onclick: () => { L.clearRecord(storage, 'normal'); showCard(rec.level + 1); },
    }, 'Siguiente lanzador')
    : h('button', {
      type: 'button',
      class: 'btn btn--primario btn--grande',
      'data-ddj': 'revancha',
      onclick: () => { L.clearRecord(storage, 'normal'); startRound(rec.level); },
    }, `Revancha · ${fmt(entry)} fichas`);

  const secondaryRow = hasNext
    ? h('div', { class: 'zs-fila-sec' },
      h('button', {
        type: 'button',
        class: 'btn btn--revancha',
        'data-ddj': 'revancha',
        onclick: () => { L.clearRecord(storage, 'normal'); startRound(rec.level); },
      }, `Revancha · ${fmt(entry)} fichas`),
      h('button', {
        type: 'button',
        class: 'btn btn--fantasma',
        'data-ddj': 'mapa',
        onclick: () => { L.clearRecord(storage, 'normal'); showMap(); },
      }, 'Mapa'))
    : h('button', {
      type: 'button',
      class: 'btn btn--revancha',
      'data-ddj': 'mapa',
      onclick: () => { L.clearRecord(storage, 'normal'); showMap(); },
    }, 'Mapa de lanzadores');

  fill(stage, h('div', { class: 'zs-resultados', 'data-ddj': 'resultados' },
    h('section', { class: 'panel zs-resultados__premio' },
      h('div', { class: 'zs-resultados__sello-vacio', 'aria-label': `${settled.stars} de 3 estrellas` },
        h('span', { class: 'ddj-lanzador__estrellas' }, estrellas(settled.stars))),
      h('div', { class: 'zs-resultados__cobro' },
        h('p', { class: 'grande' }, `+${fmt(totalFichas)} `, h('small', {}, 'fichas')),
        h('p', {}, `${plural(settled.detail.homeRuns, 'jonrón', 'jonrones')} de ${v.goal} · Máxima: ${settled.detail.longestFt > 0 ? `${settled.detail.longestFt} pies` : '—'}`),
        h('p', { class: 'suave' }, L.resultText(settled.outcome, { pitcherName: pitcher.name, fichas: totalFichas })))),
    envelopeNode,
    needOpenFirst ? null : h('div', { class: 'zs-resultados__botones' }, primaryAction, secondaryRow),
    h('div', { class: 'zs-enlaces' }, toggleDetailBtn, infoButton(() => openProbabilities(rec.level))),
    detailBox));
}

function statTile(label, value) {
  return h('div', { class: 'ddj-stat' },
    h('span', { class: 'ddj-stat__etq' }, label),
    h('strong', { class: 'ddj-stat__val' }, value));
}

function describeEnvelopeReward(reward) {
  if (reward.fichas > 0) return `+${fmt(reward.fichas)} Fichas Parley`;
  if (reward.cosmetic) return reward.cosmetic.name;
  if (reward.xp > 0) return reward.duplicate ? `+${reward.xp} XP (cosmético repetido)` : `+${reward.xp} XP`;
  return reward.prize?.label ?? 'Premio';
}

function outcomeLabel(o) {
  if (o.result === 'jonron') return `Jonrón (${o.distanceFt} pies)`;
  if (o.result === 'hit') return `Hit (${o.distanceFt} pies)`;
  return { rolata: 'Rolata', elevado: 'Elevado', foul: 'Foul', abanicada: 'Abanicada', strike: 'Strike cantado' }[o.result] ?? o.result;
}

// --- Contrato del juego: mount / unmount --------------------------------------------------------

export default {
  id: L.GAME_ID,

  mount(el, gameCtx) {
    disposed = false;
    ctx = gameCtx;
    host = el;
    storage = L.safeStorage();
    sfx = createSfx({ getSettings: () => ctx?.settings });

    const prog = ctx.progress.get();
    S = {
      screen: 'card',
      selectedLevel: Math.min(L.LAST_LEVEL, Math.max(1, prog.level ?? 1)),
      record: null,
      phase: 'idle',
      ui: null,
    };

    hudBox = h('div', { class: 'zs-hud-caja' });
    stage = h('div', { class: 'zs-escenario' });
    liveBox = h('div', { class: 'sr-only', 'aria-live': 'polite', 'aria-atomic': 'true' });
    modalEl = h('div', { class: 'zs-modal-fondo' });
    root = h('div', { class: 'zs-root ddj-root' }, hudBox, stage, liveBox);
    fill(host, root, modalEl);

    applySettings();
    unsubSettings = ctx.onSettingsChange?.(() => applySettings()) ?? null;

    onKey = (e) => {
      if (disposed || hasOpenModal()) return;
      const modalOpen = Boolean(modalEl?.classList.contains('is-activa'));
      if (modalOpen && e.key === 'Tab') {
        const f = [...modalEl.querySelectorAll('button, a[href], [tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled);
        if (f.length) {
          const first = f[0];
          const lastEl = f[f.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastEl.focus(); }
          else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); first.focus(); }
        }
        return;
      }
      const interactiveTarget = Boolean(e.target?.closest?.('button:not([data-ddj="batear"]), a[href], input, select, textarea'));
      const act = L.resolvePlayKeyAction({
        key: e.key,
        screen: S.screen,
        modalOpen,
        interactiveTarget,
        altKey: e.altKey,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
      });
      if (!act) return;
      if (act === 'dismiss-modal') {
        e.preventDefault();
        dismissModal();
      } else if (act === 'info') {
        if (S.screen === 'play' && S.phase === 'flight') return;
        e.preventDefault();
        openProbabilities(S.screen === 'card' ? S.selectedLevel : (S.record?.level ?? S.selectedLevel));
      } else if (act === 'swing') {
        e.preventDefault();
        handleSwingInput(e.timeStamp);
      } else if (act === 'pause') {
        e.preventDefault();
        openPauseModal();
      } else if (act === 'rematch') {
        e.preventDefault();
        const rec = S.record;
        if (rec?.kind === 'normal' && !L.view(rec).canOpenEnvelope) {
          L.clearRecord(storage, 'normal');
          startRound(rec.level);
        }
      }
    };
    document.addEventListener('keydown', onKey, true); // en captura: Esc lo gestiona el juego antes que el router

    onResize = () => { renderer?.resize(); };
    window.addEventListener('resize', onResize);

    onVis = () => {
      if (L.shouldPauseOnVisibility({
        visibilityState: document.visibilityState,
        screen: S.screen,
        phase: S.phase,
        modalOpen: Boolean(modalEl?.classList.contains('is-activa')),
      })) {
        openPauseModal({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', onVis);

    // Recuperación de ronda guardada (DG-02 / BUG-05) o entrada directa (S-10 / M4)
    const saved = L.loadRecord(storage, 'normal');
    const recovery = L.mountRecoveryAction(saved);
    if (recovery.clear) L.clearRecord(storage, 'normal');
    if (recovery.action === 'resume') {
      resumeSavedRound(saved);
    } else if (recovery.action === 'results') {
      S.record = saved;
      S.selectedLevel = saved.level;
      S.balanceBefore = ctx.wallet.balance;
      finishPlay();
    } else {
      const prac = L.loadRecord(storage, 'practice');
      if (prac && !L.view(prac).over) {
        S.record = prac;
        enterPlay();
      } else {
        if (prac) L.clearRecord(storage, 'practice');
        if (!prog.tutorialDone) startPractice();
        else if (ctx.initialView === 'map') showMap();
        else showCard(S.selectedLevel);
      }
    }
  },

  unmount() {
    disposed = true;
    stopLoop();
    for (const id of timers) clearTimeout(id);
    timers.clear();
    if (onKey) { document.removeEventListener('keydown', onKey, true); onKey = null; }
    if (onResize) { window.removeEventListener('resize', onResize); onResize = null; }
    if (onVis) { document.removeEventListener('visibilitychange', onVis); onVis = null; }
    unsubSettings?.();
    unsubSettings = null;
    sfx?.dispose();
    sfx = null;
    host?.replaceChildren();
    host = null; root = null; hudBox = null; stage = null; liveBox = null; modalEl = null;
    modalOpener = null; modalDismiss = null; storage = null; ctx = null; S = null;
  },
};
