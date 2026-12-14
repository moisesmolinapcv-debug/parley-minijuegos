// dom.js — Ayudas mínimas para construir DOM sin innerHTML con datos del jugador.

/**
 * h('button', { class: 'btn', onclick: fn, 'aria-label': '…' }, 'Texto', otroNodo)
 * - Las cadenas hijas se insertan como texto (nunca como HTML).
 * - `html` (solo para SVG/marcado ESTÁTICO de la app) se asigna como innerHTML.
 * - `dataset`, `style` (objeto) y `on<evento>` se aplican como propiedades.
 */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'style' && typeof v === 'object') {
      for (const [p, val] of Object.entries(v)) el.style.setProperty(p, val);
    } else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

/**
 * Sustituye el contenido de `container` conservando el foco: si el elemento enfocado tenía
 * data-fk="clave", tras el cambio se enfoca el nuevo elemento con la misma clave.
 */
export function patch(container, ...children) {
  const active = document.activeElement;
  const key = active && container.contains(active) ? active.dataset?.fk : null;
  container.replaceChildren();
  append(container, children);
  if (key) {
    const next = container.querySelector(`[data-fk="${CSS.escape(key)}"]`);
    if (next) next.focus({ preventScroll: true });
  }
}

/** Sección que solo se vuelve a pintar si cambian sus datos (evita cortar animaciones y foco). */
export function section(container, render) {
  let last;
  return {
    el: container,
    update(data) {
      const sig = JSON.stringify(data);
      if (sig === last) return false;
      last = sig;
      patch(container, render(data));
      return true;
    },
  };
}

const NF = new Intl.NumberFormat('es-VE');
export const fmt = (n) => NF.format(n);

const DF = new Intl.DateTimeFormat('es-VE', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
export const fmtDateTime = (ms) => DF.format(new Date(ms));

/** Primer elemento enfocable dentro de un nodo. */
export const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
