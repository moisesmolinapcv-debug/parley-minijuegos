// main.js — Arranque de la plataforma: estilos, store, pila de pantallas, router y feedback.
// Sin dependencias externas ni peticiones de red en tiempo de ejecución.
import '../styles/fonts.css';
import '../styles/tokens.css';
import '../styles/components.css';
import '../styles/app.css';
import './app-extra.css';
import './screens/fase6.css';

import { createPlatform } from '../platform/platform.js';
import { safeLocalStorage } from '../platform/store.js';
import { CONFIG, isConfiguredUrl } from '../platform/config.js';
import { h, fmt } from './ui/dom.js';
import { icon } from './ui/icons.js';
import { avatarMarkup } from './ui/avatar.js';
import { initModals, openModal, hasOpenModal, closeAllModals } from './ui/modal.js';
import { initFx, applyMotionClasses, announce, toast, confetti, replay } from './ui/fx.js';
import { currentRoute, onRouteChange, navigate, hrefFor } from './router.js';
import { ageGateScreen, minorScreen } from './screens/gate.js';
import { lobbyScreen } from './screens/lobby.js';
import { profileScreen } from './screens/profile.js';
import { settingsScreen } from './screens/settings.js';
import { gameScreen } from './screens/game.js';
import { rankingScreen } from './screens/ranking.js';
import { rewardsScreen } from './screens/rewards.js';
import { fairnessScreen } from './screens/fairness.js';
import logoUrl from '../assets/img/logo-110.png';

const prefersReducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const platform = createPlatform({ storage: safeLocalStorage(), prefersReducedMotion });

// --- Esqueleto -----------------------------------------------------------------------------------
const root = document.getElementById('app');
const screenBox = h('main', { id: 'pantalla', class: 'pantalla' });
const chipValue = h('span', {}, '0');
const chip = h('span', { class: 'chip-fichas' }, icon('ficha'), chipValue, h('span', { class: 'sr-only' }, ' Fichas Parley'));
const topAvatar = h('a', { class: 'topbar__perfil', href: hrefFor('perfil'), 'aria-label': 'Mi perfil' });
const topbar = h('header', { class: 'topbar', hidden: true },
  h('a', { class: 'topbar__marca', href: hrefFor('lobby'), 'aria-label': 'Parley.com.ve · Ir al lobby' },
    h('img', { class: 'topbar__logo', src: logoUrl, alt: '', width: 350, height: 110 })),
  chip,
  topAvatar,
  h('a', { class: 'btn btn--icono btn--fantasma', href: hrefFor('ajustes'), 'aria-label': 'Ajustes' }, icon('ajustes')));
root.replaceChildren(topbar, screenBox);
const modalLayer = h('div', { id: 'capa-modal' });
const toasts = h('div', { id: 'toasts', class: 'toasts', role: 'status', 'aria-live': 'polite' });
const live = h('div', { id: 'anuncios', class: 'sr-only', 'aria-live': 'polite', 'aria-atomic': 'true' });
const fxLayer = h('div', { id: 'fx', 'aria-hidden': 'true' });
document.body.append(modalLayer, toasts, live, fxLayer);

initModals({ root, container: modalLayer });
initFx({ getSettings: () => platform.store.get().settings, live, toasts, layer: fxLayer });

// --- Celebraciones (tier large) ----------------------------------------------------------------
const celebrations = [];
let pendingLevelUps = [];
let celebrating = false;

function flushCelebrations() {
  if (celebrating || platform.isInRound()) return;
  // La barra de nivel de jugador aun no existe para quien no ha terminado su 1.ª ronda: la subida espera.
  const levelBarShown = platform.store.get().features.unlocked.includes('playerLevel');
  if (pendingLevelUps.length && levelBarShown) {
    const ups = pendingLevelUps;
    pendingLevelUps = [];
    const last = ups[ups.length - 1];
    const fichas = ups.reduce((a, u) => a + u.fichas, 0);
    const rankUp = [...ups].reverse().find((u) => u.rankChanged);
    const avatarEl = h('div', { class: 'avatar avatar--grande brillo-rango', html: avatarMarkup(platform.store.get().profile?.avatar, platform.store.get().profile?.team) },
      h('span', { class: 'avatar__nivel', 'aria-hidden': 'true' }, String(last.level)));
    celebrations.push({
      title: rankUp ? `¡Subiste a ${rankUp.rank.name}, pana!` : `¡Subiste al nivel ${last.level}!`,
      before: avatarEl,
      body: [
        h('p', { class: 'modal__numero texto-logo texto-logo--amarillo' }, `+${fmt(fichas)}`),
        h('p', {}, rankUp ? `Nivel ${last.level}: estrenas el rango ${rankUp.rank.name}. Te ganaste ${fmt(fichas)} fichas por subir.` : `Te ganaste ${fmt(fichas)} fichas por subir de nivel.`),
      ],
      announce: rankUp ? `Subiste al nivel ${last.level} y al rango ${rankUp.rank.name}. Más ${fichas} fichas.` : `Subiste al nivel ${last.level}. Más ${fichas} fichas.`,
    });
  }
  const next = celebrations.shift();
  if (!next) return;
  celebrating = true;
  confetti();
  if (next.announce) announce(next.announce);
  openModal({
    title: next.title,
    titleClass: 'texto-logo texto-logo--amarillo',
    tone: 'celebracion',
    before: next.before ?? null,
    body: next.body,
    actions: [{ label: '¡Dale!', variant: 'btn--primario', autofocus: true }],
    onClose: () => { celebrating = false; setTimeout(flushCelebrations, 0); },
  });
}

const scheduleCelebrations = () => setTimeout(flushCelebrations, 750); // tras el vuelo de fichas

// --- App (lo que reciben las pantallas) --------------------------------------------------------
const app = {
  platform,
  go: (name, param) => navigate(name, param),
  chip: () => chip,
  answerAge(isAdult) {
    platform.confirmAge(isAdult);
    render(true);
  },
  /** Apodo y avatar, ofrecidos en el lobby tras la 1.ª ronda (D-29). */
  createProfile(values) {
    const res = platform.saveProfile(values);
    if (res.ok) announce(`¡Listo, ${res.profile.nickname}! Tu perfil quedó guardado.`);
    return res;
  },
  resetAll() {
    closeAllModals();
    platform.resetAll();
    if (location.hash !== hrefFor('lobby')) history.replaceState(null, '', hrefFor('lobby'));
    render(true);
  },
  queueCelebration(c) {
    celebrations.push(c);
    scheduleCelebrations();
  },
  /** Enlace de ayuda de juego responsable: {URL_JUEGO_RESPONSABLE} o, si falta, una ayuda interna. */
  responsibleLink({ fk = null, cls = 'enlace' } = {}) {
    const url = CONFIG.URL_JUEGO_RESPONSABLE;
    if (isConfiguredUrl(url)) return h('a', { class: cls || null, href: url, target: '_blank', rel: 'noopener noreferrer', 'data-fk': fk }, 'Ayuda de juego responsable');
    return h('button', { type: 'button', class: 'enlace', 'data-fk': fk, onclick: openResponsibleHelp }, 'Ayuda de juego responsable');
  },
};

function openResponsibleHelp() {
  openModal({
    title: 'Juego responsable',
    body: [
      h('ul', { class: 'lista-texto' },
        h('li', {}, 'Juega para divertirte: las Fichas Parley no valen dinero y los premios son de demostración.'),
        h('li', {}, 'Ponte un tiempo: el recordatorio de sesión te avisa cada 15, 30 o 60 minutos.'),
        h('li', {}, 'Si lo necesitas, pausa los juegos 24 horas o 7 días.'),
        h('li', {}, 'Jugar más no mejora tus probabilidades: son fijas y públicas.')),
      h('p', { class: 'nota' }, 'El enlace oficial de ayuda de Parley se publicará aquí muy pronto.'),
    ],
    pair: true,
    actions: [
      { label: 'Ir a la pausa', variant: 'btn--revancha', onClick: () => navigate('ajustes', 'pausa') },
      { label: 'Cerrar', variant: 'btn--revancha', autofocus: true },
    ],
  });
}

// --- Pila de pantallas ---------------------------------------------------------------------------
let current = null; // { key, screen }

function resolveScreen(v) {
  if (v.age === 'minor') return { key: 'salida', make: () => minorScreen(app) };
  if (v.age !== 'adult') return { key: 'edad', make: () => ageGateScreen(app) };
  const r = currentRoute();
  switch (r.name) {
    case 'perfil': return { key: 'perfil', make: () => profileScreen(app) };
    case 'ajustes': return { key: `ajustes:${r.param ?? ''}`, make: () => settingsScreen(app, r.param) };
    case 'juego': return { key: `juego:${r.param ?? ''}`, make: () => gameScreen(app, r.param) };
    case 'ranking': return { key: 'ranking', make: () => rankingScreen(app) };
    case 'premios': return { key: 'premios', make: () => rewardsScreen(app) };
    case 'equidad': return { key: 'equidad', make: () => fairnessScreen(app) };
    default: return { key: 'lobby', make: () => lobbyScreen(app) };
  }
}

function updateTopbar(v) {
  const show = v.age === 'adult';
  topbar.hidden = !show;
  if (!show) return;
  // D-23: con una ronda en curso la cabecera no muestra el saldo.
  chip.hidden = v.inRound;
  const text = fmt(v.balance);
  if (chipValue.textContent !== text) chipValue.textContent = text;
  chip.setAttribute('aria-label', `${text} Fichas Parley`);
  // El avatar llega con la barra de nivel de jugador (tras la 1.ª ronda con fichas).
  topAvatar.hidden = !v.features.unlocked.playerLevel;
  const sig = `${v.profile?.avatar ?? ''}|${v.profile?.team ?? ''}`;
  if (topAvatar.dataset.sig !== sig) {
    topAvatar.dataset.sig = sig;
    topAvatar.innerHTML = avatarMarkup(v.profile?.avatar, v.profile?.team);
  }
}

function render(force = false) {
  const v = platform.view();
  applyMotionClasses(v.settings);
  updateTopbar(v);
  const next = resolveScreen(v);
  if (!force && current && current.key === next.key) {
    current.screen.update?.(v);
    return;
  }
  current?.screen.destroy?.();
  updateTopbar(platform.view()); // al salir de un juego (destroy suelta la ronda) la cabecera recupera el saldo
  closeAllModals();
  const screen = next.make();
  current = { key: next.key, screen };
  screenBox.replaceChildren(screen.el);
  document.title = screen.title;
  screen.update?.(v);
  // Foco al abrir la pantalla (lectores de pantalla y teclado)
  const target = screen.focusTarget ?? screen.el.querySelector('h1');
  if (screen.scrollTo) screen.scrollTo.scrollIntoView({ block: 'start' });
  else window.scrollTo(0, 0);
  target?.focus({ preventScroll: true });
}

// --- Eventos de la plataforma (HUD por eventos) ------------------------------------------------
const { bus } = platform;
bus.on('state:changed', () => render(false));
bus.on('level:up', (lu) => { pendingLevelUps.push(lu); scheduleCelebrations(); });
bus.on('round:ended', () => scheduleCelebrations());
bus.on('mission:completed', ({ mission }) => toast({ title: '¡Misión cumplida! Reclama tu premio.', text: mission.text, kind: 'exito', iconName: 'check' }));
bus.on('weekly:completed', () => toast({ title: '¡Misión semanal cumplida!', text: 'Reclama tu premio en el lobby.', kind: 'premio', iconName: 'trofeo' }));
bus.on('recharge', ({ added }) => {
  toast({ title: '¡Llegó el relevo del bullpen!', text: `Te repusimos las fichas pa' que sigas jugando (+${fmt(added)}).`, kind: 'premio', iconName: 'ficha' });
  replay(chip, 'fx-pop');
});
bus.on('storage:error', () => toast({ title: 'No se pudo guardar', text: 'Tu navegador no deja guardar el progreso.', kind: 'aviso', iconName: 'ajustes' }));
bus.on('session:reminder', ({ minutes }) => {
  openModal({
    id: 'recordatorio',
    title: '¿Te tomas un descanso?',
    body: h('p', {}, `Llevas ${minutes} minutos jugando. ¿Te tomas un descanso?`),
    pair: true,
    actions: [
      { label: 'Tomar un descanso', variant: 'btn--revancha', onClick: () => { platform.acknowledgeReminder(); navigate('lobby'); toast({ title: '¡Buen descanso, pana!', text: 'Aquí te esperamos.', kind: 'exito' }); } },
      { label: 'Seguir jugando', variant: 'btn--revancha', onClick: () => platform.acknowledgeReminder() },
    ],
    onClose: (reason) => { if (reason !== 'action') platform.acknowledgeReminder(); },
  });
});

// --- Router, teclado, latido y varias pestañas ---------------------------------------------------
onRouteChange(() => render(false));
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || hasOpenModal() || e.defaultPrevented) return;
  const r = currentRoute();
  if (current && !['lobby', 'edad', 'salida'].includes(current.key) && r.name !== 'lobby') {
    e.preventDefault();
    navigate('lobby');
  }
});
setInterval(() => { if (document.visibilityState === 'visible') platform.tick(); }, 15000);
window.addEventListener('storage', (e) => { if (e.key === null || e.key === CONFIG.STORAGE_KEY) platform.reload(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { platform.reload(); platform.tick(); } });

// Primer pintado (y después el latido: un recordatorio pendiente se abre sobre la pantalla ya pintada)
render(true);
platform.tick();
document.documentElement.classList.add('app-lista');

// Herramientas SOLO en desarrollo (npm run dev): simulan una ronda para revisar el feedback.
if (import.meta.env.DEV) {
  window.__mjDev = {
    platform,
    simulateRound({ game = 'zona-de-strike', entry = 20, payout = 0, events = {} } = {}) {
      const ctx = platform.createGameContext(game);
      ctx.wallet.chargeEntry(entry);
      ctx.round.start();
      for (const [ev, n] of Object.entries(events)) ctx.missions.track(ev, n);
      if (payout) ctx.wallet.payout(payout);
      const end = ctx.round.end();
      ctx.dispose();
      return end;
    },
    addXp(n) {
      const ctx = platform.createGameContext('zona-de-strike');
      const r = ctx.xp.add(n);
      ctx.dispose();
      return r;
    },
  };
}
