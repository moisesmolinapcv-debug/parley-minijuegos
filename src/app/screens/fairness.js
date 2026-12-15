// fairness.js — Verificador de Equidad / Rondas verificables (#/equidad, Fase 6, DG-02).
// Permite elegir una de las últimas 10 rondas guardadas o ingresar datos manuales para validar
// el compromiso SHA-256 y reconstruir determinísticamente la partida desde src/rules/.
import { h, section, fmtDateTime } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { verifyFairness, FAIRNESS_GAMES } from '../../rules/fairness.js';
import { sha256HexSync } from '../games/shared/sha256.js';
import { backButton } from './common.js';
import { announce } from '../ui/fx.js';
import escudoEquidadSvg from '../../assets/fase6/escudo-equidad.svg';

const GAME_NAMES = Object.freeze({
  'zona-de-strike': 'Zona de Strike',
  'subida-al-palco': 'Subida al Palco',
  'derby-de-jonrones': 'Derby de Jonrones',
});

const GAME_MAX_LEVEL = Object.freeze({
  'zona-de-strike': 30,
  'subida-al-palco': 25,
  'derby-de-jonrones': 30,
});

function renderReconstruction(res) {
  if (!res.details) return null;

  if (res.game === 'zona-de-strike') {
    const strikes = new Set(res.details.strikePositions);
    const cells = Array.from({ length: res.details.gridSize }, (_, idx) => {
      const isStrike = strikes.has(idx);
      const row = Math.floor(idx / 5) + 1;
      const col = (idx % 5) + 1;
      return h('div', {
        class: `f6-celda-mine ${isStrike ? 'f6-celda-mine--ponche' : 'f6-celda-mine--ok'}`,
        'aria-label': `Fila ${row} Columna ${col}: ${isStrike ? 'ponche' : 'pelota'}`,
      }, isStrike ? 'K' : '✓');
    });
    return h('div', { class: 'f6-desglose', 'data-f6': 'reconstruction' },
      h('h3', {}, `Tablero 5×5 reconstruido (Nivel ${res.level})`),
      h('p', { class: 'nota' }, `Ponches (${res.details.strikes}): ${res.details.strikeCoords.join(', ')}`),
      h('div', { class: 'f6-grid-mines', role: 'img', 'aria-label': res.summary }, cells));
  }

  if (res.game === 'subida-al-palco') {
    const rowsTopDown = [...res.details.trapRows].reverse();
    return h('div', { class: 'f6-desglose', 'data-f6': 'reconstruction' },
      h('h3', {}, `Torre reconstruida (Nivel ${res.level} · ${res.details.floors} pisos)`),
      h('ol', { class: 'f6-torre-lista' },
        rowsTopDown.map((row) => {
          const ushers = new Set(row.ushers);
          const seats = Array.from({ length: res.details.width }, (_, i) => {
            const seat = i + 1;
            const isUsher = ushers.has(seat);
            return h('span', {
              class: `f6-torre-puesto ${isUsher ? 'f6-torre-puesto--ujier' : 'f6-torre-puesto--libre'}`,
              'aria-label': `Puesto ${seat}: ${isUsher ? 'ujier' : 'libre'}`,
            }, isUsher ? `U${seat}` : `✓${seat}`);
          });
          return h('li', { class: 'f6-torre-fila' },
            h('strong', {}, `Piso ${row.floor}`),
            h('span', { class: 'f6-torre-fila__puestos' }, seats));
        })));
  }

  return h('div', { class: 'f6-desglose', 'data-f6': 'reconstruction' },
    h('h3', {}, `Secuencia inicial de lanzamientos (Nivel ${res.level})`),
    h('ol', { class: 'f6-derby-pitches' },
      res.details.pitches.map((p) => h('li', { class: 'f6-derby-pitch' },
        h('strong', {}, `#${p.index}`),
        `${p.name} · ${p.mph} mph`))));
}

function renderVerdict(res) {
  if (!res) return null;
  const ok = Boolean(res.ok);
  const title = ok ? '✓ Ronda verificada sin alteraciones' : '✕ La verificación falló';
  let commitLine = null;
  if (res.expectedCommit) {
    const status = res.commitChecked
      ? (res.commitValid ? 'El compromiso SHA-256 coincide exactamente con la semilla.' : 'El compromiso SHA-256 ingresado NO coincide con la semilla.')
      : 'No ingresaste compromiso; abajo ves la huella SHA-256 oficial de esta semilla.';
    commitLine = [
      h('p', { class: 'nota' }, status),
      h('code', { class: 'f6-veredicto__hash', 'data-f6': 'expected-commit' }, res.expectedCommit),
    ];
  }

  return h('section', {
    class: `f6-veredicto ${ok ? 'f6-veredicto--ok' : 'f6-veredicto--fail'}`,
    'data-f6': ok ? 'verdict-ok' : 'verdict-fail',
    'aria-label': 'Resultado de la verificación',
  },
  h('h2', { class: 'f6-veredicto__titulo' }, title),
  h('p', {}, res.error ?? res.summary),
  commitLine,
  renderReconstruction(res));
}

export function fairnessScreen(app) {
  const { platform } = app;
  const heading = h('h1', { tabindex: '-1' }, 'Rondas verificables');
  let selectedKey = '';

  const recentBox = h('div', {});
  const verdictBox = h('div', { 'data-f6': 'verdict-box', 'aria-live': 'polite' });

  // Formulario creado una vez para no perder foco ni valores al refrescar estado.
  const gameSelect = h('select', { id: 'f6-game', name: 'game', 'data-f6': 'field-game' },
    FAIRNESS_GAMES.map((id) => h('option', { value: id }, GAME_NAMES[id] ?? id)));
  const levelInput = h('input', {
    id: 'f6-level', name: 'level', type: 'number', min: '1', max: '30', value: '1', required: true, 'data-f6': 'field-level',
  });
  const seedInput = h('input', {
    id: 'f6-seed', name: 'seed', type: 'text', class: 'f6-mono', autocomplete: 'off', spellcheck: 'false',
    placeholder: 'Ej: 0123456789abcdef (16 hex)', required: true, 'data-f6': 'field-seed',
  });
  const commitInput = h('input', {
    id: 'f6-commit', name: 'commit', type: 'text', class: 'f6-mono', autocomplete: 'off', spellcheck: 'false',
    placeholder: 'Opcional: huella SHA-256 de 64 hex', 'data-f6': 'field-commit',
  });

  gameSelect.addEventListener('change', () => {
    const max = GAME_MAX_LEVEL[gameSelect.value] ?? 30;
    levelInput.max = String(max);
    if (Number(levelInput.value) > max) levelInput.value = String(max);
  });

  function runVerification() {
    const res = verifyFairness({
      game: gameSelect.value,
      level: Number(levelInput.value),
      seed: seedInput.value,
      commit: commitInput.value || null,
      hashHex: sha256HexSync,
    });
    verdictBox.replaceChildren(renderVerdict(res));
    announce(res.ok ? `Ronda verificada: ${res.summary}` : `Verificación fallida: ${res.error}`);
  }

  const form = h('form', {
    class: 'f6-form',
    'data-f6': 'verify-form',
    onsubmit: (e) => {
      e.preventDefault();
      runVerification();
    },
  },
  h('div', { class: 'f6-campo--dos' },
    h('div', { class: 'f6-campo' },
      h('label', { for: 'f6-game' }, 'Juego'),
      gameSelect),
    h('div', { class: 'f6-campo' },
      h('label', { for: 'f6-level' }, 'Nivel'),
      levelInput)),
  h('div', { class: 'f6-campo' },
    h('label', { for: 'f6-seed' }, 'Semilla de la ronda (16 caracteres hex)'),
    seedInput),
  h('div', { class: 'f6-campo' },
    h('label', { for: 'f6-commit' }, 'Compromiso SHA-256 (opcional)'),
    commitInput,
    h('span', { class: 'f6-campo__ayuda' }, 'Si ingresas la huella previa a la ronda, comprobamos que coincida exactamente con la semilla.')),
  h('button', { type: 'submit', class: 'btn btn--cta btn--bloque', 'data-f6': 'verify' }, 'Verificar ronda'));

  const recentSec = section(recentBox, ({ items, selectedKey: sel }) => {
    if (!items.length) {
      return h('p', { class: 'f6-vacio', 'data-f6': 'recent-empty' },
        'Todavía no hay rondas guardadas. Juega una ronda con fichas en cualquiera de los 3 juegos y aparecerá aquí lista para verificar.');
    }
    return h('ul', { class: 'f6-recientes', 'data-f6': 'recent-list' },
      items.map((item) => {
        const key = `${item.game}:${item.seed}`;
        return h('li', {},
          h('button', {
            type: 'button',
            class: 'f6-ronda-btn',
            'data-f6': 'recent-round',
            'data-game': item.game,
            'data-seed': item.seed,
            'aria-pressed': String(sel === key),
            onclick: () => {
              selectedKey = key;
              gameSelect.value = item.game;
              levelInput.max = String(GAME_MAX_LEVEL[item.game] ?? 30);
              levelInput.value = String(item.level);
              seedInput.value = item.seed;
              commitInput.value = item.commit ?? '';
              recentSec.update({ items: platform.fairness.recent(), selectedKey });
              runVerification();
            },
          },
          h('span', { class: 'f6-ronda-btn__titulo' }, `${GAME_NAMES[item.game] ?? item.game} · Nivel ${item.level}`),
          h('span', { class: 'f6-ronda-btn__meta' }, fmtDateTime(item.at)),
          item.summary ? h('span', { class: 'f6-ronda-btn__meta' }, item.summary) : null,
          h('span', { class: 'f6-ronda-btn__hash' }, `Semilla: ${item.seed}`)));
      }));
  });

  const el = h('div', { class: 'contenedor contenedor--estrecho subpantalla f6-pantalla' },
    h('div', { class: 'subcabecera' }, backButton(), heading),
    h('div', { class: 'f6-fairness' },
      h('section', { class: 'f6-cabecera', 'aria-label': 'Transparencia y verificación' },
        h('img', { class: 'f6-cabecera__arte', src: escudoEquidadSvg, alt: '', width: 60, height: 60 }),
        h('div', { class: 'f6-cabecera__cuerpo' },
          h('h2', { class: 'f6-cabecera__titulo' }, 'Verificador de equidad'),
          h('p', { class: 'f6-cabecera__sub' }, 'Cada ronda sale de una semilla fija. Aquí puedes comprobar la huella SHA-256 y reconstruir el tablero, la torre o los lanzamientos exactos.'))),
      h('section', { class: 'panel f6-fairness', 'aria-labelledby': 'f6-recientes-t' },
        h('h2', { id: 'f6-recientes-t', class: 'panel__titulo' }, icon('check'), 'Últimas rondas guardadas'),
        recentBox),
      h('section', { class: 'panel f6-fairness', 'aria-labelledby': 'f6-manual-t' },
        h('h2', { id: 'f6-manual-t', class: 'panel__titulo' }, icon('ajustes'), 'Verificar por semilla y huella'),
        form),
      verdictBox));

  function update() {
    recentSec.update({ items: platform.fairness.recent(), selectedKey });
  }

  return { el, title: 'Rondas verificables · Mini Juegos Parley', update, focusTarget: heading };
}
