// ranking.js — Pantalla de Ranking Semanal Simulado (#/ranking, Fase 6, DG-03, D-08).
// Muestra aviso honesto de simulación + PREMIO DEMO, resumen del puesto actual, podio Top 3,
// tabla completa con fila destacada del jugador y estado amable ante autoexclusión.
import { h, section, fmt } from '../ui/dom.js';
import { cosmeticById } from '../../rules/economy.js';
import { teamById } from '../../platform/universe.js';
import { hrefFor } from '../router.js';
import { backButton } from './common.js';
import trofeoSemanal from '../../assets/fase6/trofeo-semanal.svg';

function teamBadge(teamId) {
  const team = teamById(teamId);
  if (!team) return null;
  return h('span', { class: 'f6-equipo-tag' },
    h('span', { class: 'f6-equipo-tag__punto', 'aria-hidden': 'true', style: { '--c1': team.color1, '--c2': team.color2 } }),
    team.short);
}

function renderSummary(board) {
  if (board.optedOut) {
    return h('section', { class: 'f6-ranking-oculto', 'data-f6': 'ranking-opted-out', 'aria-label': 'Autoexclusión del ranking' },
      h('h2', { class: 'panel__titulo' }, 'Estás oculto del ranking semanal'),
      h('p', { class: 'nota' }, 'Activaste la autoexclusión del ranking en Ajustes. Sigues jugando normalmente, pero no apareces en la tabla semanal ni recibes premios demo del podio.'),
      h('a', { class: 'btn btn--revancha', href: hrefFor('ajustes', 'responsable'), 'data-f6': 'ranking-settings' }, 'Cambiar en Ajustes'));
  }

  const nextText = board.nextRival
    ? [
      'Te faltan ',
      h('strong', {}, `${fmt(board.pointsToNext)} pts`),
      ` para superar a ${board.nextRival.nickname} (#${board.nextRival.rank}).`,
    ]
    : [h('strong', {}, '¡Vas de primero en la tabla semanal!'), ' Mantén el ritmo, pana.'];

  return h('section', { class: 'f6-mi-resumen', 'data-f6': 'ranking-summary', 'aria-label': 'Tu posición esta semana' },
    h('div', { class: 'f6-mi-resumen__top' },
      h('div', { class: 'f6-mi-resumen__puesto' },
        h('span', { class: 'f6-mi-resumen__num', 'data-f6': 'player-rank' }, `#${board.playerRank}`),
        h('span', { class: 'nota' }, `de ${board.totalPlayers} jugadores`)),
      board.division ? h('span', { class: 'f6-division', 'data-f6': 'player-division' }, board.division.name) : null),
    h('div', { class: 'f6-mi-resumen__stats' },
      h('div', { class: 'f6-mi-stat' },
        h('span', { class: 'f6-mi-stat__etq' }, 'Tus puntos semanales'),
        h('span', { class: 'f6-mi-stat__val f6-mi-stat__val--oro', 'data-f6': 'player-points' }, `${fmt(board.playerEntry?.points ?? 0)} pts`)),
      h('div', { class: 'f6-mi-stat' },
        h('span', { class: 'f6-mi-stat__etq' }, 'Semana'),
        h('span', { class: 'f6-mi-stat__val' }, board.weekKey)),
      h('div', { class: 'f6-mi-stat' },
        h('span', { class: 'f6-mi-stat__etq' }, 'Próximo puesto'),
        h('span', { class: 'f6-mi-stat__val f6-mi-stat__val--ok' }, board.nextRival ? `+${fmt(board.pointsToNext)} pts` : 'Líder #1'))),
    h('p', { class: 'f6-siguiente' }, nextText),
    h('a', { class: 'btn btn--revancha btn--bloque', href: hrefFor('premios'), 'data-f6': 'open-rewards' }, 'Ver Premios Demo'));
}

function renderPodium(board) {
  return h('section', { class: 'panel f6-ranking', 'aria-labelledby': 'f6-podio-t' },
    h('h2', { id: 'f6-podio-t', class: 'panel__titulo' }, 'Podio semanal · Top 3'),
    h('ol', { class: 'f6-podio', 'data-f6': 'ranking-podium' },
      board.podium.map((row) => h('li', { class: `f6-podio__item f6-podio__item--${row.rank}` },
        h('span', { class: 'f6-podio__medalla', 'aria-label': `Puesto ${row.rank}` }, String(row.rank)),
        h('span', { class: 'f6-podio__nombre' }, row.nickname),
        row.isPlayer
          ? h('span', { class: 'f6-tu-badge' }, 'TÚ')
          : h('span', { class: 'etiqueta-sim' }, 'SIMULADO'),
        teamBadge(row.team),
        h('span', { class: 'f6-podio__pts' }, `${fmt(row.points)} pts`),
        row.demoPrize ? h('span', { class: 'f6-premio-tag' }, row.demoPrize.badge) : null,
        row.demoPrize ? h('span', { class: 'f6-podio__premio' }, row.demoPrize.title) : null))));
}

function renderTable(board) {
  return h('section', { class: 'panel f6-tabla-wrap', 'aria-labelledby': 'f6-tabla-t' },
    h('h2', { id: 'f6-tabla-t', class: 'panel__titulo' }, 'Tabla de posiciones'),
    h('p', { class: 'nota' }, 'Los puntos suman las Fichas Parley ganadas en premios de ronda durante la semana (sin restar entradas ni sumar bonos).'),
    h('ol', { class: 'f6-tabla', 'data-f6': 'ranking-table', 'aria-label': 'Posiciones del ranking semanal' },
      board.rows.map((row) => h('li', {
        class: `f6-fila${row.isPlayer ? ' f6-fila--tu' : ''}`,
        'data-f6': row.isPlayer ? 'player-row' : 'rival-row',
        'aria-current': row.isPlayer ? 'true' : null,
      },
      h('span', { class: `f6-pos${row.rank <= 3 ? ` f6-pos--${row.rank}` : ''}`, 'aria-label': `Puesto ${row.rank}` }, String(row.rank)),
      h('div', { class: 'f6-jugador' },
        h('div', { class: 'f6-jugador__linea' },
          h('span', { class: 'f6-jugador__nombre' }, row.nickname),
          row.isPlayer ? h('span', { class: 'f6-tu-badge' }, 'TÚ') : h('span', { class: 'etiqueta-sim' }, 'SIMULADO')),
        h('div', { class: 'f6-jugador__linea' },
          teamBadge(row.team),
          row.demoPrize ? h('span', { class: 'f6-premio-tag' }, `${row.demoPrize.badge} · ${row.demoPrize.title}`) : null)),
      h('div', { class: 'f6-puntos' },
        h('span', { class: 'f6-puntos__val' }, fmt(row.points)),
        h('span', { class: 'f6-puntos__etq' }, 'pts'))))));
}

function renderSettlement(settlement) {
  if (!settlement || !settlement.eligible) return null;
  const cos = settlement.cosmetic ? cosmeticById(settlement.cosmetic) : null;
  const extras = [];
  if (settlement.prizeTitle) extras.push(`${settlement.prizeTitle} (PREMIO DEMO)`);
  if (cos) extras.push(`Cosmético desbloqueado: ${cos.name}`);
  return h('section', { class: 'f6-aviso-demo', role: 'status', 'data-f6': 'ranking-settlement' },
    h('div', { class: 'f6-aviso-demo__fila' },
      h('span', { class: 'etiqueta-demo' }, 'PREMIO DEMO'),
      h('strong', {}, `Cierre de ${settlement.weekKey}: Puesto #${settlement.rank}${settlement.division ? ` · ${settlement.division.name}` : ''}`)),
    h('p', {}, `Recibiste +${fmt(settlement.fichas)} Fichas Parley por tu posición semanal.${extras.length ? ` ${extras.join(' · ')}.` : ''}`));
}

export function rankingScreen(app) {
  const { platform } = app;
  const heading = h('h1', { tabindex: '-1' }, 'Ranking semanal');
  const bodyEl = h('div', { class: 'f6-ranking' });

  const sec = section(bodyEl, ({ board, settlement }) => [
    h('section', { class: 'f6-cabecera', 'aria-label': 'Resumen del ranking semanal' },
      h('img', { class: 'f6-cabecera__arte', src: trofeoSemanal, alt: '', width: 60, height: 60 }),
      h('div', { class: 'f6-cabecera__cuerpo' },
        h('h2', { class: 'f6-cabecera__titulo' }, `Liga Estelar · Semana ${board.weekKey}`),
        h('p', { class: 'f6-cabecera__sub' }, 'De lunes a domingo con reglas fijas y transparentes.'),
        h('div', { class: 'f6-cabecera__etiquetas' },
          h('span', { class: 'etiqueta-sim' }, 'SIMULADO'),
          h('span', { class: 'etiqueta-demo' }, 'PREMIO DEMO')))),
    renderSettlement(settlement),
    h('div', { class: 'f6-aviso-demo', role: 'note', 'data-f6': 'ranking-disclaimer' },
      h('div', { class: 'f6-aviso-demo__fila' },
        h('span', { class: 'etiqueta-sim' }, 'RIVALES SIMULADOS'),
        h('strong', {}, 'Competencia de demostración (sin sorteos)')),
      h('p', {}, board.disclaimer)),
    renderSummary(board),
    renderPodium(board),
    renderTable(board),
  ]);

  const el = h('div', { class: 'contenedor contenedor--estrecho subpantalla f6-pantalla' },
    h('div', { class: 'subcabecera' }, backButton(), heading),
    bodyEl);

  function update() {
    const settlement = platform.ranking.lastSettlement();
    if (settlement && !settlement.seen) platform.ranking.acknowledgeSettlement();
    sec.update({ board: platform.ranking.board(), settlement });
  }

  return { el, title: 'Ranking semanal · Mini Juegos Parley', update, focusTarget: heading };
}
