// settings.js — Ajustes: Sonido · Accesibilidad · Juego responsable (recordatorio, pausa, ranking,
// ayuda) · Verificación de rondas · Datos (borrar progreso con doble confirmación).
// Los controles se crean una vez y update() solo sincroniza sus valores: así no se corta un
// deslizador mientras se arrastra.
import { h, fmtDateTime } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { AUDIO_BUSES, REMINDER_OPTIONS } from '../../platform/settings.js';
import { PAUSE_OPTIONS } from '../../platform/pause.js';
import { confirmModal } from '../ui/modal.js';
import { announce, toast } from '../ui/fx.js';
import { hrefFor } from '../router.js';
import { backButton } from './common.js';

let uid = 0;

function toggle({ label, help, checked, onChange }) {
  const id = `t-${++uid}`;
  const state = h('span', { class: 'interruptor__estado', 'aria-hidden': 'true' }, checked ? 'Sí' : 'No');
  const input = h('input', { id, type: 'checkbox', role: 'switch', checked, 'aria-describedby': help ? `${id}-h` : null });
  input.addEventListener('change', () => { state.textContent = input.checked ? 'Sí' : 'No'; onChange(input.checked); });
  const row = h('div', { class: 'fila-ajuste' },
    h('label', { class: 'interruptor', for: id }, h('span', {}, label), h('span', { style: { display: 'inline-flex', 'align-items': 'center', gap: 'var(--sp-2)' } }, state, input)),
    help ? h('p', { id: `${id}-h` }, help) : null);
  return { row, sync: (v) => { if (document.activeElement !== input) { input.checked = v; state.textContent = v ? 'Sí' : 'No'; } } };
}

function slider({ label, value, onInput, disabled }) {
  const id = `s-${++uid}`;
  const out = h('output', { for: id, id: `${id}-o` }, `${value} %`);
  const input = h('input', { id, type: 'range', min: '0', max: '100', step: '5', value: String(value), 'aria-valuetext': `${value} %`, style: { '--valor': `${value}%` } });
  const paint = (v) => { out.textContent = `${v} %`; input.style.setProperty('--valor', `${v}%`); input.setAttribute('aria-valuetext', v === 0 ? 'Silencio' : `${v} %`); };
  input.addEventListener('input', () => { const v = Number(input.value); paint(v); onInput(v); });
  input.disabled = disabled;
  const row = h('div', { class: 'fila-ajuste deslizador' }, h('label', { for: id }, label), out, input);
  return { row, sync: (v, dis) => { input.disabled = dis; if (document.activeElement !== input) { input.value = String(v); paint(v); } } };
}

export function settingsScreen(app, param = null) {
  const { platform } = app;
  const v0 = platform.view();
  const set = (patch) => platform.updateSettings(patch);
  const heading = h('h1', { tabindex: '-1' }, 'Ajustes');

  // --- Sonido --------------------------------------------------------------------------------
  const mute = toggle({ label: 'Silenciar todo', checked: v0.settings.muteAll, onChange: (c) => set({ muteAll: c }) });
  // Música y Narrador no existen todavía: sus controles no se muestran (el valor guardado se conserva).
const HIDDEN_BUSES = ['music', 'voice'];
const sliders = AUDIO_BUSES.filter((b) => !HIDDEN_BUSES.includes(b.id)).map((b) => ({
    id: b.id,
    ...slider({ label: b.label, value: v0.settings.volumes[b.id], disabled: v0.settings.muteAll, onInput: (val) => set({ volumes: { [b.id]: val } }) }),
  }));

  // --- Accesibilidad ------------------------------------------------------------------------
  const motion = toggle({ label: 'Reducir movimiento', help: 'Quita los saltos, el confeti y las animaciones largas; los cambios pasan a ser fundidos cortos.', checked: v0.settings.reduceMotion, onChange: (c) => set({ reduceMotion: c }) });
  const flashes = toggle({ label: 'Reducir destellos', help: 'Sin brillos animados ni confeti: los destellos se cambian por un color fijo.', checked: v0.settings.reduceFlashes, onChange: (c) => set({ reduceFlashes: c }) });
  const vibration = toggle({ label: 'Vibración', help: 'Solo donde el navegador lo permita (opcional; disponible próximamente).', checked: v0.settings.vibration, onChange: (c) => set({ vibration: c }) });

  // --- Recordatorio de sesión ------------------------------------------------------------
  const remName = `recordatorio-${++uid}`;
  const remInputs = REMINDER_OPTIONS.map((m) => h('input', { type: 'radio', name: remName, value: String(m), checked: v0.settings.reminderMinutes === m, onchange: () => {
    set({ reminderMinutes: m });
    announce(m ? `Recordatorio cada ${m} minutos.` : 'Recordatorio desactivado.');
  } }));
  const reminder = h('fieldset', { class: 'segmentado', 'aria-describedby': 'recordatorio-ayuda' },
    h('legend', {}, 'Avísame cada'),
    REMINDER_OPTIONS.map((m, i) => h('label', { class: 'opcion-seg' }, remInputs[i], h('span', {}, m ? `${m} min` : 'Desactivado'))));

  // --- Pausa voluntaria --------------------------------------------------------------------
  const pauseBox = h('div', { class: 'lista' });
  const askPause = async (optId) => {
    const opt = PAUSE_OPTIONS[optId];
    const until = platform.now() + opt.ms;
    const ok = await confirmModal({
      title: `¿Pausar los juegos ${opt.label}?`,
      body: [
        h('p', {}, `No podrás jugar en este navegador hasta el ${fmtDateTime(until)}.`),
        h('p', {}, 'La pausa no se puede deshacer antes de tiempo. Tu perfil y tus ajustes siguen disponibles, y tu racha queda congelada.'),
      ],
      yes: 'Sí, pausar', no: 'Cancelar',
    });
    if (!ok) return;
    const res = platform.startPause(optId);
    if (res.ok) {
      const msg = `Listo. Los juegos vuelven a abrir el ${fmtDateTime(res.until)}. ¡Descansa, pana!`;
      toast({ title: 'Pausa voluntaria activa', text: msg, kind: 'premio', iconName: 'candado', ms: 6000 });
      announce(msg);
    }
  };
  const renderPause = (p) => {
    const kids = [];
    if (p.active) {
      kids.push(h('div', { class: 'aviso aviso--pausa', role: 'status' }, icon('candado', { cls: '' }),
        h('div', {}, h('strong', {}, 'Pausa activa'), `Los juegos vuelven a abrir el ${fmtDateTime(p.until)}. No se puede deshacer antes de tiempo.`)));
      if (p.option === '24h') kids.push(h('button', { type: 'button', class: 'btn btn--revancha btn--bloque', 'data-fk': 'pausa-7d', onclick: () => askPause('7d') }, 'Alargar a 7 días'));
    } else {
      kids.push(h('div', { class: 'responsable__acciones' },
        h('button', { type: 'button', class: 'btn btn--revancha', 'data-fk': 'pausa-24h', onclick: () => askPause('24h') }, 'Pausar 24 horas'),
        h('button', { type: 'button', class: 'btn btn--revancha', 'data-fk': 'pausa-7d', onclick: () => askPause('7d') }, 'Pausar 7 días')));
    }
    const active = document.activeElement;
    const key = active && pauseBox.contains(active) ? active.dataset.fk : null;
    pauseBox.replaceChildren(...kids);
    if (key) (pauseBox.querySelector(`[data-fk="${key}"]`) ?? pauseBox.querySelector('button'))?.focus();
  };
  let lastPause = '';

  const ranking = toggle({ label: 'Ocultarme del ranking', help: 'Sigues jugando, pero no apareces en el ranking semanal ni recibes sus premios demo.', checked: v0.settings.rankingOptOut, onChange: (c) => set({ rankingOptOut: c }) });
  const recentCountEl = h('p', { class: 'nota' });

  // --- Datos ---------------------------------------------------------------------------------
  const erase = async () => {
    const first = await confirmModal({
      title: '¿Borrar tu progreso?',
      body: [h('p', {}, 'Se borra todo lo guardado en este navegador: perfil, Fichas, XP, racha, misiones y ajustes. Se vuelve a pedir el aviso +18.'),
        platform.view().pause.active ? h('p', {}, 'Tu pausa voluntaria activa se mantiene hasta que termine.') : null],
      yes: 'Sí, borrar', no: 'Cancelar',
    });
    if (!first) return;
    const second = await confirmModal({
      title: '¿Seguro, pana?',
      body: h('p', {}, 'Esto no se puede deshacer.'),
      yes: 'Borrar definitivamente', no: 'No, mejor no',
    });
    if (!second) return;
    app.resetAll();
  };

  const sectionEl = (id, title, iconName, ...kids) => h('section', { class: 'panel seccion', id: `ajustes-${id}`, 'aria-labelledby': `ajustes-${id}-t` },
    h('h2', { id: `ajustes-${id}-t`, class: 'panel__titulo', tabindex: '-1' }, icon(iconName), title), ...kids);

  const el = h('div', { class: 'contenedor subpantalla subpantalla--dos' },
    h('div', { class: 'subcabecera' }, backButton(), heading),
    h('div', { class: 'lista' },
      sectionEl('responsable', 'Juego responsable', 'candado',
        h('div', { class: 'seccion', id: 'ajustes-recordatorio' },
          h('h3', { class: 'fila-ajuste__titulo', id: 'ajustes-recordatorio-t', tabindex: '-1' }, 'Recordatorio de sesión'),
          h('p', { id: 'recordatorio-ayuda', class: 'nota' }, 'Te avisamos cuánto llevas jugando al terminar la ronda en curso, nunca en mitad de una.'),
          reminder),
        h('div', { class: 'seccion fila-ajuste', id: 'ajustes-pausa' },
          h('h3', { class: 'fila-ajuste__titulo', id: 'ajustes-pausa-t', tabindex: '-1' }, 'Pausa voluntaria'),
          h('p', {}, 'Bloquea los juegos en este navegador por 24 horas o 7 días. Se ve en el lobby hasta cuándo dura.'),
          pauseBox),
        ranking.row,
        h('div', { class: 'fila-ajuste' },
          h('span', { class: 'fila-ajuste__titulo' }, 'Ayuda'),
          h('p', {}, 'Si sientes que el juego dejó de ser diversión, busca apoyo.'),
          app.responsibleLink({ fk: 'ayuda' }))),
      sectionEl('accesibilidad', 'Accesibilidad', 'ajustes', motion.row, flashes.row, vibration.row)),
    h('div', { class: 'lista' },
      sectionEl('sonido', 'Sonido', 'sonido',
        h('p', { class: 'nota' }, 'Los efectos de sonido y el volumen general se ajustan aquí. En 0 % el canal queda en silencio.'),
        mute.row, sliders.map((s) => s.row)),
      sectionEl('verificacion', 'Verificación de rondas', 'check',
        h('p', { class: 'nota' }, 'Comprueba el compromiso SHA-256 y reconstruye cualquier ronda de Zona de Strike, Subida al Palco o Derby de Jonrones desde su semilla.'),
        recentCountEl,
        h('a', { class: 'btn btn--revancha btn--bloque', href: hrefFor('equidad'), 'data-f6': 'open-fairness', 'data-fk': 'open-fairness' }, 'Verificar mis rondas')),
      sectionEl('datos', 'Datos', 'cerrar',
        h('p', { class: 'nota' }, 'Tu perfil vive solo en este navegador. No pedimos nombre, correo, teléfono ni cédula.'),
        h('button', { type: 'button', class: 'btn btn--primario btn--bloque', 'data-fk': 'borrar', onclick: erase }, 'Borrar mi progreso'))));

  function update(v) {
    const s = v.settings;
    mute.sync(s.muteAll);
    for (const sl of sliders) sl.sync(s.volumes[sl.id], s.muteAll);
    motion.sync(s.reduceMotion);
    flashes.sync(s.reduceFlashes);
    vibration.sync(s.vibration);
    ranking.sync(s.rankingOptOut);
    remInputs.forEach((inp, i) => { inp.checked = REMINDER_OPTIONS[i] === s.reminderMinutes; });
    const sig = JSON.stringify(v.pause);
    if (sig !== lastPause) { lastPause = sig; renderPause(v.pause); }
    const count = (v.history ?? []).length;
    recentCountEl.textContent = count > 0
      ? `Rondas recientes listas para verificar: ${count}.`
      : 'Cuando juegues una ronda con fichas aparecerá aquí lista para verificar.';
  }

  // #/ajustes/pausa, #/ajustes/recordatorio, #/ajustes/sonido…: enfoca esa sección
  const target = param ? el.querySelector(`#ajustes-${CSS.escape(param)}-t`) : null;
  return { el, title: 'Ajustes · Mini Juegos Parley', update, focusTarget: target ?? heading, scrollTo: target ? el.querySelector(`#ajustes-${CSS.escape(param)}`) : null };
}
