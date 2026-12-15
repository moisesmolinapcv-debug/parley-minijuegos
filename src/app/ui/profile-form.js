// profile-form.js — Formulario de apodo + avatar + equipo favorito (primera vez y Perfil).
// Solo se pide un apodo: nada de nombre real, correo, teléfono ni cédula (metajuego, regla 3).
import { h } from './dom.js';
import { avatarMarkup } from './avatar.js';
import { AVATARS, TEAMS } from '../../platform/universe.js';
import { validateNickname, NICKNAME_MAX } from '../../platform/profile.js';

let uid = 0;

/**
 * opts: { initial: { nickname, avatar, team }, submitLabel, onSubmit(values) → { ok, error } }
 * Devuelve el <form>.
 */
export function profileForm({ initial = {}, submitLabel, onSubmit }) {
  const n = ++uid;
  const init = initial ?? {};
  const values = { nickname: init.nickname ?? '', avatar: init.avatar ?? AVATARS[0].id, team: init.team ?? null };
  const errId = `apodo-err-${n}`;
  const helpId = `apodo-ayuda-${n}`;
  const error = h('p', { id: errId, class: 'campo__error', role: 'alert' });
  const input = h('input', {
    id: `apodo-${n}`, class: 'entrada-texto', type: 'text', name: 'apodo', value: values.nickname,
    maxlength: String(NICKNAME_MAX), autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false',
    placeholder: 'Ej.: PanaJonronero', 'aria-describedby': `${helpId} ${errId}`, required: true,
  });
  input.addEventListener('input', () => { input.removeAttribute('aria-invalid'); error.textContent = ''; });

  const avatarPreviews = [];
  const repaintAvatars = () => {
    for (const { el, id } of avatarPreviews) el.innerHTML = avatarMarkup(id, values.team);
  };

  const avatars = h('div', { class: 'galeria' }, AVATARS.map((a) => {
    const preview = h('span', { class: 'avatar-prev', 'aria-hidden': 'true', html: avatarMarkup(a.id, values.team) });
    avatarPreviews.push({ el: preview, id: a.id });
    const radio = h('input', { type: 'radio', name: `avatar-${n}`, value: a.id, checked: a.id === values.avatar, onchange: () => { values.avatar = a.id; } });
    return h('label', { class: 'opcion-avatar' }, radio, preview, h('span', {}, a.name));
  }));

  const teamOption = (t) => {
    const radio = h('input', {
      type: 'radio', name: `equipo-${n}`, value: t ? t.id : '', checked: (t ? t.id : null) === values.team,
      onchange: () => { values.team = t ? t.id : null; repaintAvatars(); },
    });
    return h('label', { class: 'opcion-equipo' }, radio,
      h('span', { class: `escudo${t ? '' : ' escudo--ninguno'}`, 'aria-hidden': 'true', style: t ? { '--c1': t.color1, '--c2': t.color2 } : null }),
      h('span', {}, t ? t.name : 'Sin equipo por ahora'));
  };

  const form = h('form', { class: 'formulario', novalidate: true },
    h('div', { class: 'campo' },
      h('label', { for: `apodo-${n}` }, 'Tu apodo'),
      h('p', { id: helpId, class: 'campo__ayuda' }, `De 3 a ${NICKNAME_MAX} caracteres: letras, números y guion bajo. Es lo único que te pedimos.`),
      input,
      error),
    h('fieldset', { class: 'campo' },
      h('legend', {}, 'Elige tu avatar'),
      avatars),
    h('fieldset', { class: 'campo' },
      h('legend', {}, 'Equipo favorito (opcional)'),
      h('p', { class: 'campo__ayuda' }, 'Tiñe tu marco con sus colores y su mascota te acompaña en el lobby. Todos los equipos son de la Liga Estelar Parley, inventada.'),
      h('div', { class: 'equipos-lista' }, teamOption(null), TEAMS.map(teamOption))),
    h('button', { type: 'submit', class: 'btn btn--primario btn--grande btn--bloque', 'data-fk': `guardar-${n}` }, submitLabel));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    values.nickname = input.value;
    const check = validateNickname(values.nickname);
    if (!check.ok) {
      error.textContent = check.error;
      input.setAttribute('aria-invalid', 'true');
      input.focus();
      return;
    }
    const res = onSubmit({ ...values, nickname: check.value });
    if (res && !res.ok) {
      error.textContent = res.error;
      input.setAttribute('aria-invalid', 'true');
      input.focus();
    }
  });
  return form;
}
