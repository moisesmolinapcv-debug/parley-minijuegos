// modal.js — Pila de pantallas superpuestas (skill game-ui-ux): solo la de arriba recibe la
// entrada. Al abrir: lo de abajo queda `inert`, el foco va a un control del diálogo y queda
// atrapado (Tab/Shift+Tab); Esc cierra si se puede. Al cerrar: el foco vuelve a donde estaba.
import { h, FOCUSABLE } from './dom.js';

const stack = [];
let layer;
let appRoot;

export function initModals({ root, container }) {
  appRoot = root;
  layer = container;
  document.addEventListener('keydown', onKey, true);
}

function setInert() {
  if (appRoot) appRoot.inert = stack.length > 0;
  stack.forEach((m, i) => { m.wrap.inert = i < stack.length - 1; });
}

function onKey(e) {
  const top = stack[stack.length - 1];
  if (!top) return;
  if (e.key === 'Escape') {
    if (top.dismissible) {
      e.preventDefault();
      e.stopPropagation();
      top.close('escape');
    }
    return;
  }
  if (e.key === 'Tab') {
    const items = [...top.dialog.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (items.length === 0) { e.preventDefault(); top.dialog.focus(); return; }
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || !top.dialog.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (document.activeElement === last || !top.dialog.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
  }
}

export function hasOpenModal() {
  return stack.length > 0;
}

/**
 * Abre un diálogo.
 * opts: { title, body (Node|string|array), actions: [{ label, variant, onClick, close = true, autofocus }],
 *         dismissible = true, tone ('' | 'celebracion'), pair (dos botones iguales), id, onClose }
 * Devuelve { close(reason), dialog }.
 */
export function openModal({ title, titleClass = '', body = null, actions = [], dismissible = true, tone = '', pair = false, id = null, onClose = null, before = null }) {
  if (id && stack.some((m) => m.id === id)) return stack.find((m) => m.id === id);
  const prevFocus = document.activeElement;
  const titleId = `modal-t-${Math.random().toString(36).slice(2, 8)}`;
  const entry = { id, dismissible, closed: false };
  const close = (reason = 'action') => {
    if (entry.closed) return;
    entry.closed = true;
    const i = stack.indexOf(entry);
    if (i !== -1) stack.splice(i, 1);
    entry.wrap.remove();
    setInert();
    if (prevFocus && document.contains(prevFocus) && typeof prevFocus.focus === 'function') prevFocus.focus({ preventScroll: true });
    onClose?.(reason);
  };
  entry.close = close;
  const buttons = actions.map((a) => h('button', {
    type: 'button',
    class: `btn ${a.variant ?? 'btn--revancha'} btn--bloque`,
    'data-autofocus': a.autofocus ? 'true' : null,
    onclick: async () => {
      const keep = a.onClick ? await a.onClick(close) : undefined;
      if (a.close !== false && keep !== false) close('action');
    },
  }, a.label));
  const header = h('div', { class: 'modal__cabecera' },
    h('h2', { id: titleId, class: `modal__titulo ${titleClass}` }, title),
    dismissible ? h('button', { type: 'button', class: 'btn btn--icono btn--fantasma modal__cerrar', 'aria-label': 'Cerrar', onclick: () => close('x') }, h('span', { 'aria-hidden': 'true', style: { 'font-size': '1.4rem', 'line-height': '1' } }, '×')) : null);
  const dialog = h('div', {
    class: `modal${tone ? ` modal--${tone}` : ''}${dismissible ? ' modal--cerrable' : ''}`,
    role: 'dialog',
    'aria-modal': 'true',
    'aria-labelledby': titleId,
    tabindex: '-1',
  },
  before,
  header,
  body ? h('div', { class: 'modal__cuerpo' }, body) : null,
  buttons.length ? h('div', { class: `modal__acciones${pair ? ' modal__acciones--par' : ''}` }, buttons) : null);
  const wrap = h('div', { class: 'modal-fondo', onclick: (e) => { if (e.target === wrap && dismissible) close('fondo'); } }, dialog);
  entry.wrap = wrap;
  entry.dialog = dialog;
  stack.push(entry);
  layer.append(wrap);
  setInert();
  const target = dialog.querySelector('[data-autofocus="true"]') ?? buttons[0] ?? dialog;
  target.focus({ preventScroll: true });
  return entry;
}

/** Confirmación con dos botones del mismo tamaño. Resuelve true/false (o los valores configurados). */
export function confirmModal({
  title,
  body,
  yes,
  no = 'Cancelar',
  yesVariant = 'btn--primario',
  noVariant = 'btn--revancha',
  focusNo = true,
  yesValue = true,
  noValue = false,
  cancelValue = false,
}) {
  return new Promise((resolve) => {
    let answered = false;
    openModal({
      title,
      body,
      pair: true,
      actions: [
        { label: no, variant: noVariant, autofocus: focusNo, onClick: () => { answered = true; resolve(noValue); } },
        { label: yes, variant: yesVariant, autofocus: !focusNo, onClick: () => { answered = true; resolve(yesValue); } },
      ],
      onClose: () => { if (!answered) resolve(cancelValue); },
    });
  });
}

export function closeAllModals() {
  while (stack.length) stack[stack.length - 1].close('route');
}
