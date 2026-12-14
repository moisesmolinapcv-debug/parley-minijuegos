// icons.js — Íconos del UI kit (copiados de design/ui-kit/icons/). Vite los incrusta como data URI
// (son < 4 KB), así que no hay peticiones extra.
import ajustes from '../../assets/icons/ajustes.svg';
import bate from '../../assets/icons/bate.svg';
import candado from '../../assets/icons/candado.svg';
import cerrar from '../../assets/icons/cerrar.svg';
import check from '../../assets/icons/check.svg';
import estrella from '../../assets/icons/estrella.svg';
import ficha from '../../assets/icons/ficha.svg';
import guante from '../../assets/icons/guante.svg';
import llama from '../../assets/icons/llama.svg';
import palco from '../../assets/icons/palco.svg';
import pelota from '../../assets/icons/pelota.svg';
import trofeo from '../../assets/icons/trofeo.svg';
import sonido from '../../assets/icons/sonido.svg';
import { h } from './dom.js';

export const ICONS = { ajustes, bate, candado, cerrar, check, estrella, ficha, guante, llama, palco, pelota, trofeo, sonido };

/** <img> decorativo (alt vacío) o con texto alternativo. */
export function icon(name, { alt = '', cls = 'icono' } = {}) {
  return h('img', { class: cls, src: ICONS[name], alt, width: 24, height: 24, decoding: 'async' });
}
