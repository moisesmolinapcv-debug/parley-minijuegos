// avatar.js — Avatares SVG de fanáticos y peloteros inventados (universo). Marcado estático: los
// rasgos salen de src/platform/universe.js, nunca de texto del jugador.
import { avatarById, teamById, AVATARS } from '../../platform/universe.js';
import { h } from './dom.js';

const NEUTRAL = { color1: '#2954C6', color2: '#F5E525' };

function head(kind, c1, c2) {
  switch (kind) {
    case 'gorra':
      return `<path d="M17.5 28a14.5 14.5 0 0 1 29 0h9v5h-38z" fill="${c1}" stroke="#020100" stroke-width="3"/><circle cx="32" cy="20.5" r="3.2" fill="${c2}"/>`;
    case 'casco':
      return `<path d="M17 31a15 15 0 0 1 30 0v3H17z" fill="${c1}" stroke="#020100" stroke-width="3"/><path d="M43 31h8v4h-8z" fill="${c1}" stroke="#020100" stroke-width="2.5"/><path d="M22 24q10-6 20 0" fill="none" stroke="${c2}" stroke-width="2.5" stroke-linecap="round"/>`;
    case 'sombrero':
      return `<ellipse cx="32" cy="27" rx="22" ry="5" fill="#E9D7A6" stroke="#020100" stroke-width="3"/><path d="M22 27q0-11 10-11t10 11z" fill="#E9D7A6" stroke="#020100" stroke-width="3"/><path d="M22.5 24h19" stroke="${c1}" stroke-width="3"/>`;
    case 'moño':
      return `<circle cx="32" cy="14" r="6" fill="#2B1A12" stroke="#020100" stroke-width="3"/><path d="M19 30q0-13 13-13t13 13q-4-6-13-6t-13 6z" fill="#2B1A12" stroke="#020100" stroke-width="3"/><circle cx="32" cy="14" r="2" fill="${c2}"/>`;
    default: // pelo
      return `<path d="M19 30q-1-14 13-14t13 14q-3-7-13-7t-13 7z" fill="#3A2416" stroke="#020100" stroke-width="3"/>`;
  }
}

function extra(kind) {
  switch (kind) {
    case 'bigote': return '<path d="M26 37.5q6-3 12 0q-6 2.5-12 0z" fill="#3A2416" stroke="#020100" stroke-width="1.5"/>';
    case 'lentes': return '<g fill="rgba(255,255,255,.25)" stroke="#020100" stroke-width="2"><circle cx="27" cy="32" r="3.6"/><circle cx="37" cy="32" r="3.6"/><path d="M30.6 32h2.8"/></g>';
    case 'barba': return '<path d="M20.5 34q2 11 11.5 11t11.5-11q-3 5-11.5 5t-11.5-5z" fill="#3A2416" stroke="#020100" stroke-width="2"/>';
    default: return '';
  }
}

/** Marcado SVG de un avatar con los colores del equipo favorito (o azul Parley si no hay). */
export function avatarMarkup(avatarId, teamId = null) {
  const a = avatarById(avatarId) ?? AVATARS[0];
  const t = teamById(teamId) ?? NEUTRAL;
  const mouth = a.extra === 'bigote' ? '' : '<path d="M27.5 38q4.5 3.5 9 0" fill="none" stroke="#020100" stroke-width="2" stroke-linecap="round"/>';
  return `<svg class="avatar-svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><rect width="64" height="64" fill="#244093"/>`
    + `<path d="M8 64c2-13 11-19 24-19s22 6 24 19z" fill="${t.color1}" stroke="#020100" stroke-width="3"/>`
    + `<path d="M27 45l5 7 5-7" fill="none" stroke="${t.color2}" stroke-width="3"/>`
    + `<circle cx="32" cy="31" r="13" fill="${a.skin}" stroke="#020100" stroke-width="3"/>`
    + head(a.head, t.color1, t.color2)
    + `<circle cx="27" cy="32" r="1.6" fill="#020100"/><circle cx="37" cy="32" r="1.6" fill="#020100"/>`
    + extra(a.extra) + mouth + '</svg>';
}

/** Avatar circular con su nivel, como en el kit (.avatar + .avatar__nivel). */
export function avatarBadge(profile, level, { big = false } = {}) {
  const team = teamById(profile?.team);
  return h('div', {
    class: `avatar${big ? ' avatar--grande' : ''}`,
    'data-equipo': team ? team.id : null,
    style: team ? { '--eq1': team.color1, '--eq2': team.color2 } : null,
    html: avatarMarkup(profile?.avatar, profile?.team),
  }, level ? h('span', { class: 'avatar__nivel', 'aria-hidden': 'true' }, String(level)) : null);
}
