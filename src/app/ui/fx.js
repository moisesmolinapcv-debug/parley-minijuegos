// fx.js — Feedback de la plataforma (skill game-feel) con tiers:
//  small  → toast discreto (misión cumplida, recarga)
//  medium → pop con overshoot + fichas que vuelan al saldo (cobrar el bono, reclamar misión)
//  large  → celebración breve: confeti ≤ 1,6 s + diálogo (subida de nivel y de rango)
// Respeta "Reducir movimiento", "Reducir destellos" y prefers-reduced-motion. Las recompensas se
// anuncian en una región aria-live.
import { h } from './dom.js';
import { icon } from './icons.js';

let settingsRef = () => ({ reduceMotion: false, reduceFlashes: false });
let liveRegion;
let toastBox;
let fxLayer;

export function initFx({ getSettings, live, toasts, layer }) {
  settingsRef = getSettings;
  liveRegion = live;
  toastBox = toasts;
  fxLayer = layer;
}

const systemReduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const motionReduced = () => settingsRef().reduceMotion || systemReduced();
export const flashesReduced = () => settingsRef().reduceFlashes || systemReduced();

/** Aplica las clases globales de accesibilidad de movimiento y destellos. */
export function applyMotionClasses(settings) {
  document.documentElement.classList.toggle('reducir-movimiento', Boolean(settings.reduceMotion));
  document.documentElement.classList.toggle('reducir-destellos', Boolean(settings.reduceFlashes));
}

/** Anuncia un texto a lectores de pantalla (región aria-live="polite"). */
export function announce(text) {
  if (!liveRegion) return;
  liveRegion.textContent = '';
  // pequeño respiro para que el lector detecte el cambio aunque el texto se repita
  setTimeout(() => { liveRegion.textContent = text; }, 40);
}

/** Reinicia una animación CSS de una clase (pop, sello…). */
export function replay(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth; // fuerza el reinicio de la animación
  el.classList.add(cls);
  el.addEventListener('animationend', () => el.classList.remove(cls), { once: true });
}

/** small: toast arriba, sin tapar el HUD. El texto ya se anuncia por el propio contenedor (aria-live). */
export function toast({ title, text = '', kind = 'exito', iconName = 'check', ms = 3600 }) {
  if (!toastBox) return;
  const el = h('div', { class: `toast toast--${kind}` }, icon(iconName), h('div', {}, h('strong', {}, title), text));
  toastBox.append(el);
  while (toastBox.children.length > 3) toastBox.firstElementChild.remove();
  setTimeout(() => {
    el.classList.add('sale');
    setTimeout(() => el.remove(), motionReduced() ? 0 : 260);
  }, ms);
}

/** medium: "+N" con una ficha que vuela desde `from` hasta `to` (el saldo) y luego pop del saldo. */
export function flyFichas(from, to, amount) {
  if (!from || !to) return;
  if (motionReduced()) { replay(to, 'fx-pop'); return; }
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const el = h('div', { class: 'ficha-vuela', 'aria-hidden': 'true' }, icon('ficha', { cls: '' }), `+${amount}`);
  fxLayer.append(el);
  const x0 = a.left + a.width / 2 - 30;
  const y0 = a.top + a.height / 2 - 16;
  const x1 = b.left + b.width / 2 - 30;
  const y1 = b.top + b.height / 2 - 16;
  const anim = el.animate([
    { transform: `translate(${x0}px, ${y0}px) scale(0.6)`, opacity: 0 },
    { transform: `translate(${x0}px, ${y0 - 36}px) scale(1.15)`, opacity: 1, offset: 0.3 },
    { transform: `translate(${x1}px, ${y1}px) scale(0.8)`, opacity: 0.9 },
  ], { duration: 700, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  anim.onfinish = () => { el.remove(); replay(to, 'fx-pop'); };
}

/** large: confeti breve. No hay destellos de pantalla completa; se omite con movimiento/destellos reducidos. */
export function confetti(pieces = 28) {
  if (motionReduced() || flashesReduced() || !fxLayer) return;
  const colors = ['#E22426', '#F5E525', '#53CC55', '#FFFFFF', '#2954C6'];
  const box = h('div', { class: 'fx-capa', 'aria-hidden': 'true' });
  for (let i = 0; i < pieces; i++) {
    box.append(h('i', {
      class: 'confeti',
      style: {
        left: `${(i * 37) % 100}%`,
        background: colors[i % colors.length],
        '--dx': `${((i * 53) % 120) - 60}px`,
        '--rot': `${360 + ((i * 97) % 360)}deg`,
        '--dur-c': `${1100 + ((i * 71) % 500)}ms`,
        'animation-delay': `${(i * 23) % 220}ms`,
      },
    }));
  }
  fxLayer.append(box);
  setTimeout(() => box.remove(), 1900);
}
