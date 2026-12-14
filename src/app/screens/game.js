// game.js — Anfitrión de juegos (#/juego/<id>). Si el juego ya existe (game.load), lo importa y
// lo monta con el contrato mount(el, ctx) / unmount(); si `load` es null (ej. Derby de Jonrones
// hasta Fase 5), muestra "Muy pronto". Con la pausa voluntaria activa, el juego no se monta.
import { h, fmtDateTime } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { gameById } from '../../platform/games.js';
import { backButton } from './common.js';
import { hrefFor } from '../router.js';

export function gameScreen(app, gameId) {
  const { platform } = app;
  const game = gameById(gameId);
  const heading = h('h1', { tabindex: '-1' }, game ? game.name : 'Juego no encontrado');
  const stage = h('div', { class: 'lista' });
  const el = h('div', { class: 'contenedor contenedor--estrecho subpantalla subpantalla--juego' },
    h('div', { class: 'subcabecera' }, backButton(), heading),
    stage);

  let mounted = null; // { module, ctx }
  let shown = '';

  function renderBlocked(v) {
    stage.replaceChildren(h('section', { class: 'panel proximamente', 'aria-label': 'Pausa voluntaria' },
      h('div', { class: 'proximamente__arte' }, icon('candado', { cls: '' })),
      h('h2', { class: 'texto-logo texto-logo--blanco' }, 'En pausa'),
      h('p', {}, `Activaste una pausa voluntaria. Los juegos vuelven a abrir el ${fmtDateTime(v.pause.until)}.`),
      h('p', {}, 'Tu perfil y tus ajustes siguen disponibles. ¡Descansa, pana!'),
      h('a', { class: 'btn btn--revancha', href: hrefFor('lobby') }, 'Volver al lobby')));
  }

  function renderSoon(v) {
    const info = v.games.find((g) => g.id === game.id);
    stage.replaceChildren(h('section', { class: 'panel proximamente', 'aria-label': `${game.name}: muy pronto` },
      h('div', { class: 'proximamente__arte' }, icon(game.icon, { cls: '' })),
      h('h2', { class: 'texto-logo' }, 'Muy pronto'),
      h('p', {}, `${game.desc} Estamos calentando en el bullpen: este juego llega muy pronto a la Liga Estelar.`),
      h('div', { class: 'datos' },
        h('span', { class: 'etiqueta' }, info.stage),
        h('span', { class: 'etiqueta' }, `Entrada por intento: ${info.entry} fichas`)),
      h('p', { class: 'nota' }, 'Las reglas y las probabilidades de cada nivel se publicarán dentro del juego antes de jugar.'),
      h('a', { class: 'btn btn--primario', href: hrefFor('lobby') }, 'Volver al lobby')));
  }

  function renderMissing() {
    stage.replaceChildren(h('section', { class: 'panel proximamente' },
      h('h2', { class: 'texto-logo texto-logo--blanco' }, '¡Foul!'),
      h('p', {}, 'Ese juego no existe en la Liga Estelar.'),
      h('a', { class: 'btn btn--primario', href: hrefFor('lobby') }, 'Volver al lobby')));
  }

  async function mountGame() {
    const box = h('div', { class: 'juego-host' });
    stage.replaceChildren(box);
    const module = (await game.load()).default;
    const ctx = platform.createGameContext(game.id, { onExit: () => app.go('lobby') });
    module.mount(box, ctx);
    mounted = { module, ctx };
  }

  function unmountGame() {
    if (!mounted) return;
    try { mounted.module.unmount(); } finally { mounted.ctx.dispose(); mounted = null; }
  }

  function update(v) {
    const mode = !game ? 'missing' : v.pause.active ? 'blocked' : game.load ? 'game' : 'soon';
    if (mode === shown && mode !== 'blocked') return;
    if (mode === 'blocked' && shown === 'blocked') return;
    if (shown === 'game' && mode !== 'game') unmountGame();
    shown = mode;
    if (mode === 'missing') renderMissing();
    else if (mode === 'blocked') renderBlocked(v);
    else if (mode === 'game') mountGame();
    else renderSoon(v);
  }

  return { el, title: `${game ? game.name : 'Juego'} · Mini Juegos Parley`, update, focusTarget: heading, destroy: unmountGame };
}
