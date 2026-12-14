// profile.js — Perfil: rango, escalera de rangos, estadísticas y cambio de apodo/avatar/equipo.
import { h, section, fmt } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { avatarBadge } from '../ui/avatar.js';
import { profileForm } from '../ui/profile-form.js';
import { RANKS, totalXpToReach } from '../../rules/economy.js';
import { teamById } from '../../platform/universe.js';
import { announce, toast } from '../ui/fx.js';
import { backButton } from './common.js';

function renderHeader(d) {
  const team = teamById(d.profile.team);
  const { level, xpIntoLevel, xpForNext, rank } = d.level;
  const pct = Math.round((xpIntoLevel / xpForNext) * 100);
  return [
    h('div', { class: 'perfil-cabecera' },
      avatarBadge(d.profile, level, { big: true }),
      h('div', { class: 'perfil__datos' },
        h('h2', { class: 'perfil__nombre' }, d.profile.nickname),
        h('span', { class: 'perfil__rango' }, `${rank.name} · Nivel ${level}`),
        team ? h('span', { class: 'mascota' }, h('span', { class: 'escudo', 'aria-hidden': 'true', style: { '--c1': team.color1, '--c2': team.color2 } }), `Fan de los ${team.name} · ${team.mascot}`) : h('span', { class: 'mascota' }, 'Sin equipo favorito'))),
    h('div', { class: 'barra-xp' },
      h('div', { class: 'barra-xp__fila' }, h('span', {}, `Nivel ${level} → ${level + 1}`), h('strong', {}, `${fmt(xpIntoLevel)} / ${fmt(xpForNext)} XP`)),
      h('div', { class: 'barra-xp__pista', role: 'progressbar', 'aria-label': `Experiencia del nivel ${level}`, 'aria-valuemin': '0', 'aria-valuemax': String(xpForNext), 'aria-valuenow': String(xpIntoLevel) },
        h('div', { class: 'barra-xp__relleno', style: { '--valor': `${pct}%` } }))),
  ];
}

function renderStats(d) {
  const rows = [
    ['XP total', fmt(d.xpTotal)],
    ['Fichas Parley', fmt(d.balance)],
    ['Racha actual', `${d.streak.streak} ${d.streak.streak === 1 ? 'día' : 'días'}`],
    ['Mejor racha', `${d.streak.best} ${d.streak.best === 1 ? 'día' : 'días'}`],
    ['Bonos cobrados', fmt(d.stats.bonusesClaimed)],
    ['Misiones cumplidas', fmt(d.stats.missionsCompleted)],
    ['Rondas jugadas', fmt(d.stats.rounds)],
    ['Fichas ganadas en rondas', fmt(d.stats.roundFichasWon)],
  ];
  return [
    h('h2', { class: 'panel__titulo' }, icon('trofeo'), 'Estadísticas'),
    h('dl', { class: 'estadisticas' }, rows.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))),
    h('h3', { class: 'panel__titulo', style: { 'margin-top': 'var(--sp-4)' } }, icon('estrella'), 'Estrellas por juego'),
    h('dl', { class: 'estadisticas' }, d.games.map((g) => h('div', {}, h('dt', {}, g.name), h('dd', {}, `${g.stars} / ${g.maxStars}`)))),
  ];
}

function renderRanks(d) {
  const level = d.level.level;
  return [
    h('h2', { class: 'panel__titulo' }, icon('llama'), 'Rangos de la Estelar'),
    h('p', { class: 'nota', style: { 'margin-bottom': 'var(--sp-3)' } }, 'Sube de nivel con XP: rondas, niveles superados, estrellas, bonos y misiones. La XP nunca se pierde.'),
    h('ol', { class: 'escalera' }, RANKS.map((r, i) => {
      const next = RANKS[i + 1];
      const current = level >= r.from && (!next || level < next.from);
      const done = next && level >= next.from;
      return h('li', { class: current ? 'actual' : done ? 'logrado' : '' },
        h('span', { class: 'marca', 'aria-hidden': 'true' }, done || current ? icon('check', { cls: '' }) : icon('candado', { cls: '' })),
        h('span', {}, h('b', {}, r.name), h('br'), `Desde el nivel ${r.from} · ${fmt(totalXpToReach(r.from))} XP`),
        h('span', { class: 'estado' }, current ? 'Tu rango' : done ? 'Logrado' : 'Por lograr'));
    })),
  ];
}

export function profileScreen(app) {
  const { platform } = app;
  const heading = h('h1', { tabindex: '-1' }, 'Mi perfil');
  const headEl = h('section', { class: 'panel perfil-card', 'aria-label': 'Resumen del perfil' });
  const statsEl = h('section', { class: 'panel', 'aria-label': 'Estadísticas' });
  const ranksEl = h('section', { class: 'panel', 'aria-label': 'Rangos' });
  const v0 = platform.view();
  const form = profileForm({
    initial: v0.profile,
    submitLabel: 'Guardar cambios',
    onSubmit: (values) => {
      const res = platform.saveProfile(values);
      if (res.ok) {
        toast({ title: 'Perfil guardado', text: `¡Listo, ${res.profile.nickname}!`, kind: 'exito' });
        announce('Perfil guardado.');
      }
      return res;
    },
  });
  const sec = {
    head: section(headEl, renderHeader),
    stats: section(statsEl, renderStats),
    ranks: section(ranksEl, renderRanks),
  };
  const el = h('div', { class: 'contenedor subpantalla subpantalla--dos' },
    h('div', { class: 'subcabecera' }, backButton(), heading),
    h('div', { class: 'lista' }, headEl, statsEl),
    h('div', { class: 'lista' },
      ranksEl,
      h('section', { class: 'panel', 'aria-labelledby': 't-editar' },
        h('h2', { id: 't-editar', class: 'panel__titulo' }, icon('ajustes'), 'Cambiar apodo, avatar y equipo'),
        form)));
  function update(v) {
    sec.head.update({ profile: v.profile, level: v.level });
    sec.stats.update({ xpTotal: v.xpTotal, balance: v.balance, streak: { streak: v.streak.streak, best: v.streak.best }, stats: v.stats, games: v.games.map((g) => ({ name: g.name, stars: g.stars, maxStars: g.maxStars })) });
    sec.ranks.update({ level: v.level });
  }
  return { el, title: 'Mi perfil · Mini Juegos Parley', update, focusTarget: heading };
}
