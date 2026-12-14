// common.js — Piezas compartidas por las subpantallas.
import { h } from '../ui/dom.js';
import { hrefFor } from '../router.js';

/** Botón "Volver al lobby" (Esc hace lo mismo cuando no hay un diálogo abierto). */
export function backButton() {
  return h('a', { class: 'btn btn--fantasma btn-volver', href: hrefFor('lobby'), 'data-fk': 'volver' },
    h('span', { class: 'flecha', 'aria-hidden': 'true' }, '←'), h('span', { class: 'btn-volver__texto' }, 'Volver al lobby'));
}
