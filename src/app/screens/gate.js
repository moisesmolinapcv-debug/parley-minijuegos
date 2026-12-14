// gate.js — Pantallas de entrada: aviso +18 y salida para menores. El apodo y el avatar ya no se
// piden aquí: se ofrecen en el lobby tras la 1.ª ronda con fichas (D-29, S-09).
import { h } from '../ui/dom.js';
import logoUrl from '../../assets/img/logo-110.png';

const logo = () => h('img', { class: 'entrada__logo', src: logoUrl, alt: 'Parley.com.ve', width: 350, height: 110 });

/** Aviso +18 (metajuego, regla 41). */
export function ageGateScreen(app) {
  const el = h('div', { class: 'entrada' },
    h('section', { class: 'entrada__panel panel', 'aria-labelledby': 't-edad' },
      logo(),
      h('span', { class: 'sello-18 sello-18--grande', 'aria-hidden': 'true' }, '+18'),
      h('h1', { id: 't-edad', tabindex: '-1' }, '¡Épale! Este sitio es solo para mayores de 18 años.'),
      h('p', {}, '¿Tienes 18 años o más?'),
      h('div', { class: 'entrada__acciones entrada__acciones--par' },
        h('button', { type: 'button', class: 'btn btn--primario btn--grande', onclick: () => app.answerAge(true) }, 'Sí, tengo 18 o más'),
        h('button', { type: 'button', class: 'btn btn--revancha btn--grande', onclick: () => app.answerAge(false) }, 'No')),
      h('p', { class: 'nota' }, 'Juego gratuito con premios promocionales de demostración. Las Fichas Parley no se compran ni se cambian por dinero.')));
  return { el, title: 'Aviso +18 · Mini Juegos Parley' };
}

/** Salida para quien responde "No" (la respuesta se recuerda en el navegador). */
export function minorScreen() {
  const el = h('div', { class: 'entrada' },
    h('section', { class: 'entrada__panel panel', 'aria-labelledby': 't-salida' },
      logo(),
      h('h1', { id: 't-salida', tabindex: '-1' }, 'Vuelve cuando seas mayor de edad.'),
      h('p', {}, '¡Aquí te esperamos!')));
  return { el, title: 'Solo mayores de 18 · Mini Juegos Parley' };
}
