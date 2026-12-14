// lobby.js — Lobby "Mini Juegos con Grandes Premios" (metajuego, regla 1):
// perfil · racha · misiones · juegos · ranking semanal · PREMIOS DEMO ·
// juego responsable · pie con la oferta de Parley (el ÚNICO lugar donde aparece, DG-06).
import { h, section, fmt, fmtDateTime } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { avatarBadge } from '../ui/avatar.js';
import { teamById } from '../../platform/universe.js';
import { CONFIG } from '../../platform/config.js';
import { hrefFor } from '../router.js';
import { confirmModal, openModal } from '../ui/modal.js';
import { profileForm } from '../ui/profile-form.js';
import { announce, toast, flyFichas, replay, confetti } from '../ui/fx.js';

const EVENT_ICON = { rounds: 'ficha', passes: 'estrella', newStars: 'estrella', homeRuns: 'bate', minesCashouts: 'pelota', towersFloors: 'palco', distinctGames: 'trofeo' };

function progressBar(value, max, label, mini = true) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return h('div', { class: `barra-xp${mini ? ' barra-xp--mini' : ''}` },
    h('div', { class: 'barra-xp__pista', role: 'progressbar', 'aria-label': label, 'aria-valuemin': '0', 'aria-valuemax': String(max), 'aria-valuenow': String(value) },
      h('div', { class: 'barra-xp__relleno', style: { '--valor': `${pct}%` } })));
}

// --- Perfil y nivel de jugador ------------------------------------------------------------------
// Una sola barra: rango y nivel juntos, sin la palabra XP ni cifras de XP (están en Perfil, D-21).
const PROMPT_TEXT = {
  afterRound: 'Tu primera ronda ya está en los libros. ¿Le pones apodo y avatar a tu perfil? Si no, seguimos igual.',
  atRanking: 'Para salir en el ranking, ponle apodo y avatar a tu perfil. Si no quieres, sigues jugando igual.',
};

function renderProfile(d, handlers) {
  const team = teamById(d.profile?.team);
  const { level, xpIntoLevel, xpForNext, rank } = d.level;
  const shown = d.profile ?? { nickname: 'Jugador', avatar: undefined, team: null };
  return [
    h('div', { class: 'perfil' },
      avatarBadge(shown, level),
      h('div', { class: 'perfil__datos' },
        h('h2', { class: 'perfil__nombre' }, shown.nickname),
        h('span', { class: 'perfil__rango' }, `${rank.name} · Nivel ${level}`),
        team ? h('span', { class: 'mascota' }, h('span', { class: 'escudo', 'aria-hidden': 'true', style: { '--c1': team.color1, '--c2': team.color2 } }), `${team.mascot} te acompaña · ${team.short}`) : null)),
    h('div', { class: 'barra-xp' },
      h('div', { class: 'barra-xp__fila' }, h('span', {}, `Nivel ${level} → ${level + 1}`)),
      progressBar(xpIntoLevel, xpForNext, `Tu nivel de jugador: nivel ${level}`, false)),
    d.prompt
      ? h('div', { class: 'oferta-perfil', role: 'group', 'aria-label': 'Apodo y avatar' },
        h('p', {}, PROMPT_TEXT[d.prompt]),
        h('div', { class: 'oferta-perfil__acciones' },
          h('button', { type: 'button', class: 'btn btn--revancha', 'data-fk': 'perfil-elegir', onclick: handlers.onChoose }, 'Elegir apodo y avatar'),
          h('button', { type: 'button', class: 'btn btn--fantasma', 'data-fk': 'perfil-saltar', onclick: handlers.onSkip }, 'Ahora no')))
      : null,
    h('a', { class: 'btn btn--fantasma perfil__enlace', href: hrefFor('perfil'), 'data-fk': 'ver-perfil' }, 'Ver mi perfil'),
  ];
}

// --- Racha -------------------------------------------------------------------------------------
function dayLabel(day) {
  const base = `Día ${day.day}: ${day.baseFichas} fichas${day.chest ? ' más el cofre especial' : ''}`;
  switch (day.state) {
    case 'claimed': return `${base}. Cobrado.`;
    case 'today': return `${base}. Hoy, disponible.`;
    case 'today-claimed': return `${base}. Hoy, cobrado.`;
    default: return `${base}. Pendiente.`;
  }
}

function renderStreak(d, onClaim) {
  const s = d.streak;
  const title = s.streak > 0 && s.state !== 'available' ? `Racha: día ${s.cycleDay}` : 'Tu racha';
  const days = s.days.map((day) => {
    let img;
    if (day.state === 'claimed' || day.state === 'today-claimed') img = icon('check', { cls: '' });
    else if (day.state === 'today') img = icon('ficha', { cls: '' });
    else if (day.chest) img = icon('trofeo', { cls: '' });
    else img = icon('candado', { cls: '' });
    const cls = {
      claimed: 'racha__dia--cobrado', today: 'racha__dia--hoy', 'today-claimed': 'racha__dia--hoy-cobrado', future: 'racha__dia--futuro',
    }[day.state];
    return h('li', {
      class: `racha__dia ${cls}${day.chest ? ' racha__dia--cofre' : ''}`,
      'data-dia': String(day.day),
      'aria-current': day.state.startsWith('today') ? 'date' : null,
      'aria-label': dayLabel(day),
    },
    h('span', { class: 'racha__num', 'aria-hidden': 'true' }, day.state.startsWith('today') ? 'Hoy' : String(day.day)),
    img,
    h('span', { class: 'racha__premio', 'aria-hidden': 'true' }, String(day.baseFichas)));
  });
  let action;
  if (s.state === 'available') {
    action = h('button', { type: 'button', class: 'btn btn--cobrar btn--bloque btn-cobrar-bono', 'data-fk': 'bono', onclick: onClaim },
      'Cobrar bono de hoy', h('small', {}, `+${fmt(s.totals.fichas)} fichas`));
  } else if (s.state === 'claimed') {
    action = h('button', { type: 'button', class: 'btn btn--cobrar btn--bloque btn-cobrar-bono', 'data-fk': 'bono', 'aria-disabled': 'true' },
      'Bono de hoy cobrado', h('small', {}, 'Vuelve mañana por el siguiente día'));
  } else if (s.state === 'paused') {
    action = h('p', { class: 'racha-estado' }, h('strong', {}, 'Pausa voluntaria activa. '), 'El bono espera y tu racha queda congelada hasta que vuelvas.');
  } else {
    action = h('p', { class: 'racha-estado' }, h('strong', {}, 'La fecha de tu dispositivo retrocedió. '), 'El bono vuelve cuando la fecha avance de nuevo.');
  }
  const notes = [];
  if (s.state === 'available' && s.freezeOffer) notes.push('Te saltaste un día: puedes usar tu comodín de racha al cobrar.');
  else if (s.state === 'available' && s.willReset) notes.push('Te saltaste unos días: tu racha arranca de nuevo en el día 1.');
  return [
    h('div', { class: 'cabecera-seccion' },
      h('h2', { class: 'panel__titulo' }, icon('llama'), title),
      h('small', {}, 'Día 7 = cofre')),
    h('ol', { class: 'racha', 'aria-label': 'Calendario de 7 días' }, days),
    action,
    notes.map((n) => h('p', { class: 'racha-estado' }, n)),
    h('p', { class: 'racha-estado' }, `Comodines de racha: ${s.freezes} de 1 · Mejor racha: ${s.best} ${s.best === 1 ? 'día' : 'días'}`),
  ];
}

// --- Misiones ----------------------------------------------------------------------------------
function missionCard(m, { weekly = false, onClaim, onSwap }) {
  const title = weekly ? `Semanal: ${m.text.charAt(0).toLowerCase()}${m.text.slice(1)}` : m.text;
  const rewardText = `+${fmt(m.fichas)} fichas${weekly ? ' · +1 comodín de racha' : ''}`;
  const status = m.claimed ? 'Lista y cobrada.' : m.completed ? '¡Lista! Reclama tu premio.' : `Llevas ${m.progress} de ${m.target}.`;
  let actions;
  if (m.completed && !m.claimed) {
    actions = h('button', { type: 'button', class: 'btn btn--cta', 'data-fk': `m-${m.id}`, onclick: (e) => onClaim(m, e.currentTarget) }, 'Reclamar');
  } else if (m.claimed) {
    actions = h('span', { class: 'mision__estado' }, icon('check', { cls: '' }), 'Cobrada');
  } else {
    actions = [
      h('span', { class: 'mision__premio' }, icon('ficha', { cls: '' }), `+${fmt(m.fichas)}`),
      !weekly && m.canSwap ? h('button', { type: 'button', class: 'btn btn--fantasma mision__cambiar', 'data-fk': `c-${m.id}`, 'aria-label': `Cambiar la misión ${m.text}`, onclick: () => onSwap(m) }, 'Cambiar') : null,
    ];
  }
  return h('div', {
    class: `mision${m.completed ? ' mision--completa' : ''}${m.claimed ? ' mision--reclamada' : ''}${weekly ? ' mision__semanal' : ''}`,
    role: 'group',
    'aria-label': `Misión: ${title}. ${status}`,
  },
  icon(m.completed ? 'check' : EVENT_ICON[m.event] ?? 'trofeo', { cls: 'mision__icono' }),
  h('div', { class: 'mision__texto' },
    h('span', { class: 'mision__titulo' }, title),
    m.completed ? null : progressBar(m.progress, m.target, `Progreso de ${m.text}`),
    h('span', { class: 'mision__progreso' }, m.completed ? `${m.claimed ? '✓ Cobrada' : '✓ ¡Lista!'} ${m.target} / ${m.target} · ${rewardText}` : `${m.progress} / ${m.target} · ${rewardText}`)),
  h('div', { class: 'mision__acciones' }, actions));
}

function renderMissions(d, handlers) {
  const { daily, weekly, swapUsed } = d.missions;
  return [
    h('div', { class: 'cabecera-seccion' },
      h('h2', { class: 'panel__titulo' }, icon('check'), 'Misiones del día'),
      h('small', {}, 'Se renuevan a medianoche')),
    h('div', { class: 'lista' },
      daily.map((m) => missionCard(m, handlers)),
      missionCard({ ...weekly, event: 'distinctGames' }, { ...handlers, weekly: true })),
    h('p', { class: 'nota', style: { 'margin-top': 'var(--sp-3)' } },
      swapUsed ? 'Ya usaste tu cambio de misión de hoy.' : 'Puedes cambiar 1 misión del día. Las misiones avanzan solas mientras juegas.'),
  ];
}

// --- Juegos ------------------------------------------------------------------------------------
const ART = { mines: 'strike', towers: 'palco', derby: 'derby' };

// Un juego disponible (con `load` en games.js) lleva botón; los que aún no existen son una fila de
// información, sin botón. En la primera visita solo el primer juego (Zona de Strike) lleva el botón
// principal "¡A jugar!"; los demás, un botón secundario "Jugar" (S-08, decisión del Director, Fase 4).
function gameCard(g, d, primary = true) {
  const stage = h('div', { class: 'tarjeta-juego__meta' },
    h('span', { class: 'etiqueta' }, g.stage),
    h('span', { class: 'etiqueta', 'aria-label': `${g.stars} de ${g.maxStars} estrellas` }, icon('estrella', { cls: '' }), `${g.stars} / ${g.maxStars}`));
  const entry = d.paused
    ? h('p', { class: 'nota' }, icon('candado', { cls: 'icono icono--sm' }), ` En pausa hasta el ${fmtDateTime(d.pauseUntil)}.`)
    : h('p', { class: 'nota' }, `Entrada por intento: ${g.entry} fichas`);
  if (!g.available) {
    return h('article', { class: 'tarjeta-juego tarjeta-juego--pronto' },
      h('div', { class: 'tarjeta-juego__cuerpo' },
        h('div', { class: 'pronto__cabecera' }, h('h3', { class: 'tarjeta-juego__titulo' }, g.name), h('span', { class: 'etiqueta etiqueta--nuevo' }, 'Muy pronto')),
        h('p', { class: 'tarjeta-juego__desc' }, g.desc)));
  }
  return h('article', { class: `tarjeta-juego tarjeta-juego--jugable${d.paused ? ' tarjeta-juego--pausa' : ''}` },
    h('div', { class: `tarjeta-juego__arte tarjeta-juego__arte--${ART[g.rulesId]}` }, icon(g.icon, { cls: '' })),
    h('div', { class: 'tarjeta-juego__cuerpo' },
      h('h3', { class: 'tarjeta-juego__titulo' }, g.name),
      h('p', { class: 'tarjeta-juego__desc' }, g.desc),
      d.firstVisit ? null : stage,
      entry,
      h('a', { class: primary ? 'btn btn--cta btn--grande btn--bloque' : 'btn btn--fantasma btn--bloque', href: hrefFor('juego', g.id), 'data-fk': `j-${g.id}`, 'aria-label': `${d.firstVisit ? 'Jugar' : 'Entrar a'} ${g.name}` }, d.firstVisit && primary ? '¡A jugar!' : 'Jugar')));
}

function renderGames(d) {
  const sorted = [...d.games].sort((a, b) => Number(b.available) - Number(a.available));
  return [
    h('h2', {}, d.firstVisit ? 'Tu primer juego' : 'Elige tu juego'),
    h('div', { class: 'juegos__lista lista' }, sorted.map((g, i) => gameCard(g, d, !d.firstVisit || i === 0))),
  ];
}

// --- Avisos ------------------------------------------------------------------------------------
function renderNotices(d) {
  const out = [];
  if (d.paused) {
    out.push(h('div', { class: 'aviso aviso--pausa', role: 'status' }, icon('candado', { cls: '' }),
      h('div', {}, h('strong', {}, 'Pausa voluntaria activa'), `Los juegos vuelven a abrir el ${fmtDateTime(d.pauseUntil)}. Tu perfil y tus ajustes siguen disponibles. ¡Descansa, pana!`)));
  }
  if (!d.persistent) {
    out.push(h('div', { class: 'aviso aviso--alerta', role: 'status' }, icon('ajustes', { cls: '' }),
      h('div', {}, h('strong', {}, 'Tu progreso no se está guardando'), 'Este navegador no permite guardar datos (por ejemplo, en modo incógnito). Puedes jugar, pero el progreso se pierde al cerrar.')));
  }
  return out;
}

// --- Ranking semanal y Premios Demo (tarjetas del lobby, Fase 6) -------------------------------
function renderLobbyRanking(d) {
  const rankText = d.optedOut
    ? 'Oculto del ranking'
    : `#${d.playerRank} · ${d.divisionName}`;
  const subText = d.optedOut
    ? 'Autoexclusión activa en Ajustes'
    : `${fmt(d.playerPoints)} pts esta semana`;
  return [
    h('div', { class: 'cabecera-seccion' },
      h('h2', { id: 't-ranking', class: 'panel__titulo' }, icon('trofeo'), 'Ranking semanal'),
      h('span', { class: 'etiqueta-sim' }, 'SIMULADO')),
    h('div', { class: 'f6-lobby-card__resumen' },
      h('span', { class: 'f6-lobby-card__metrica' }, rankText),
      h('span', { class: 'nota' }, subText)),
    h('p', { class: 'nota' }, 'De lunes a domingo contra rivales simulados con reglas fijas. Premios de demostración, sin sorteos.'),
    h('a', { class: 'btn btn--revancha btn--bloque', href: hrefFor('ranking'), 'data-f6': 'open-ranking', 'data-fk': 'open-ranking' }, 'Ver ranking semanal'),
  ];
}

function renderLobbyRewards(d) {
  return [
    h('div', { class: 'cabecera-seccion' },
      h('h2', { id: 't-premios', class: 'panel__titulo' }, icon('estrella'), 'Premios Demo'),
      h('span', { class: 'etiqueta-demo' }, 'PREMIO DEMO')),
    h('div', { class: 'f6-lobby-card__resumen' },
      h('span', { class: 'f6-lobby-card__metrica' }, `${d.catalogCount} premios demo`),
      h('span', { class: 'nota' }, d.redeemedCount > 0 ? `Canjeados: ${d.redeemedCount}` : 'Canje simulado con fichas')),
    h('p', { class: 'nota' }, 'Catálogo de artículos ficticios de la Liga Estelar. Premio de demostración: no se entrega ni tiene valor comercial.'),
    h('a', { class: 'btn btn--revancha btn--bloque', href: hrefFor('premios'), 'data-f6': 'open-rewards', 'data-fk': 'open-rewards' }, 'Ver Premios Demo'),
  ];
}

// --- Juego responsable ---------------------------------------------------------------------------
function renderResponsible(d, app) {
  const reminder = d.reminderMinutes ? `Recordatorio de sesión: cada ${d.reminderMinutes} minutos.` : 'Recordatorio de sesión: desactivado.';
  return [
    h('h2', { class: 'panel__titulo' }, icon('ajustes'), 'Juega con cabeza'),
    h('p', { class: 'nota' }, reminder, ' ', d.paused ? `Pausa voluntaria hasta el ${fmtDateTime(d.pauseUntil)}.` : 'Si lo necesitas, puedes pausar los juegos 24 horas o 7 días.'),
    h('div', { class: 'responsable__acciones' },
      h('a', { class: 'btn btn--revancha', href: hrefFor('ajustes', 'pausa'), 'data-fk': 'r-pausa' }, 'Pausa voluntaria'),
      h('a', { class: 'btn btn--revancha', href: hrefFor('ajustes', 'recordatorio'), 'data-fk': 'r-recordatorio' }, 'Recordatorio')),
    app.responsibleLink({ fk: 'r-ayuda' }),
  ];
}

export function lobbyScreen(app) {
  const { platform } = app;
  const mk = (tag, cls, attrs = {}) => h(tag, { class: cls, ...attrs });
  const avisos = mk('div', 'a-avisos');
  const perfilEl = mk('section', 'a-perfil panel perfil-card', { 'aria-label': 'Tu perfil' });
  const rachaEl = mk('section', 'a-racha panel', { 'aria-label': 'Racha diaria' });
  const misionesEl = mk('section', 'a-misiones panel', { 'aria-label': 'Misiones' });
  const juegosEl = mk('section', 'a-juegos juegos', { 'aria-label': 'Juegos' });
  const respEl = mk('section', 'a-responsable panel responsable', { 'aria-label': 'Juego responsable' });
  const nuevoEl = mk('section', 'a-nuevo panel nuevo', { 'aria-label': 'Novedad', role: 'status' });

  const claim = async () => {
    const v = platform.view();
    let useFreeze = true;
    if (v.streak.freezeOffer) {
      useFreeze = await confirmModal({
        title: 'Te saltaste un día',
        body: h('p', {}, '¿Usas tu comodín de racha? Si lo usas, tu racha sigue. Si no, arranca de nuevo en el día 1 y guardas el comodín.'),
        yes: 'Usar comodín', no: 'No, empezar de nuevo', yesVariant: 'btn--revancha',
      });
    }
    const res = platform.claimDaily({ useFreeze });
    if (!res.ok) return;
    const cell = rachaEl.querySelector(`[data-dia="${res.cycleDay}"]`);
    replay(cell, 'fx-sello');
    flyFichas(cell, app.chip(), res.fichas);
    announce(`¡Día ${res.cycleDay} de tu racha! Cobraste ${res.fichas} fichas.`);
    if (res.wasReset) toast({ title: 'Tu racha volvió al día 1', text: '¡Arrancamos de nuevo!', kind: 'premio', iconName: 'llama' });
    if (res.chest) {
      confetti();
      app.queueCelebration({
        title: '¡Siete días seguidos!',
        body: [h('p', { class: 'modal__numero texto-logo texto-logo--amarillo' }, `+${fmt(res.fichas)}`), h('p', {}, `Ábrelo, que te lo ganaste: el cofre trae ${res.reward.chest.fichas} fichas y 1 comodín de racha.`)],
      });
    }
  };

  const onClaimMission = (m, btn) => {
    const res = m.id === 'semanal' ? platform.claimWeekly() : platform.claimMission(m.id);
    if (!res.ok) return;
    flyFichas(btn, app.chip(), res.fichas);
    announce(`Misión cobrada: ${m.text}. +${res.fichas} fichas.`);
  };

  const onSwap = async (m) => {
    const ok = await confirmModal({
      title: '¿Cambiar esta misión?',
      body: [h('p', {}, `"${m.text}" se cambia por otra misión del día. Solo puedes cambiar una al día.`), h('p', {}, 'La nueva misión es la misma para todos los jugadores hoy.')],
      yes: 'Cambiar', no: 'Dejarla', yesVariant: 'btn--revancha',
    });
    if (!ok) return;
    const res = platform.swapMission(m.id);
    if (res.ok) {
      toast({ title: 'Nueva misión', text: res.replacement.text, kind: 'premio', iconName: 'check' });
      announce(`Nueva misión: ${res.replacement.text}.`);
    }
  };

  const profileModal = () => {
    const modal = openModal({
      title: 'Tu apodo y tu avatar',
      body: profileForm({
        submitLabel: 'Guardar',
        onSubmit: (values) => {
          const res = app.createProfile(values);
          if (res.ok) modal.close('action');
          return res;
        },
      }),
    });
  };
  const sec = {
    avisos: section(avisos, renderNotices),
    perfil: section(perfilEl, (d) => renderProfile(d, { onChoose: profileModal, onSkip: () => platform.dismissProfilePrompt() })),
    racha: section(rachaEl, (d) => renderStreak(d, claim)),
    misiones: section(misionesEl, (d) => renderMissions(d, { onClaim: onClaimMission, onSwap })),
    juegos: section(juegosEl, renderGames),
    resp: section(respEl, (d) => renderResponsible(d, app)),
    nuevo: section(nuevoEl, (d) => renderNew(d, (id) => platform.dismissFeatureIntro(id))),
  };

  const heading = h('h1', { class: 'texto-logo', tabindex: '-1' }, 'Mini Juegos con Grandes Premios');
  const heroText = h('p', {});
  const rankingEl = h('section', { class: 'a-ranking panel f6-lobby-card', 'aria-labelledby': 't-ranking' });
  const premiosEl = h('section', { class: 'a-premios panel f6-lobby-card', 'aria-labelledby': 't-premios' });
  sec.ranking = section(rankingEl, renderLobbyRanking);
  sec.premios = section(premiosEl, renderLobbyRewards);
  const foot = footer(app);
  const offerEl = foot.querySelector('.pie__oferta');
  const lobbyEl = h('div', { class: 'contenedor lobby' },
    avisos,
    h('section', { class: 'a-hero hero', 'aria-label': 'Bienvenida' }, heading, heroText),
    nuevoEl,
    h('div', { class: 'col' }, perfilEl, rachaEl),
    h('div', { class: 'col' }, juegosEl, misionesEl),
    h('div', { class: 'col' }, rankingEl, premiosEl, respEl));
  const el = h('div', {},
    h('p', { class: 'aviso-demo' }, h('span', { class: 'etiqueta-demo' }, 'MODO DEMO'), 'Premios inventados y Fichas sin valor en dinero.'),
    lobbyEl,
    foot);

  // Lo que necesita cada sección (comparado por firma para no repintar sin cambios).
  // Desbloqueo progresivo (D-25): lo que aún no se desbloqueó no se pinta.
  function update(v) {
    const paused = v.pause.active;
    const vis = v.features.visible;
    const firstVisit = v.roundsDone === 0 && !vis.playerLevel;
    perfilEl.hidden = !vis.playerLevel;
    rachaEl.hidden = !vis.streak;
    misionesEl.hidden = !vis.missions;
    rankingEl.hidden = !vis.ranking;
    premiosEl.hidden = !vis.ranking;
    respEl.hidden = firstVisit; // en la primera visita basta el pie (+18, ayuda, pausa, ajustes)
    offerEl.hidden = v.roundsDone < 1; // la oferta de Parley solo tras la 1.ª ronda (D-29) y solo en el lobby (DG-06)
    nuevoEl.hidden = !v.features.pending;
    lobbyEl.classList.toggle('lobby--inicio', !vis.playerLevel && !vis.streak && !vis.missions && !vis.ranking);
    const text = firstVisit ? 'Estas son tus Fichas Parley: con ellas juegas. Nunca se compran.' : 'Bienvenido a la Liga Estelar Parley. ¡Épale, que hoy se batea!';
    if (heroText.textContent !== text) heroText.textContent = text;
    sec.avisos.update({ paused, pauseUntil: v.pause.until, persistent: v.storage.persistent });
    if (vis.playerLevel) sec.perfil.update({ profile: v.profile, level: v.level, prompt: v.profilePrompt });
    if (vis.streak) sec.racha.update({ streak: v.streak });
    if (vis.missions) sec.misiones.update({ missions: v.missions });
    if (vis.ranking) {
      const board = platform.ranking.board();
      sec.ranking.update({
        optedOut: board.optedOut,
        playerRank: board.playerRank,
        divisionName: board.division?.name ?? 'Grada Novato',
        playerPoints: board.playerEntry?.points ?? 0,
      });
      sec.premios.update({
        catalogCount: platform.rewards.catalog().length,
        redeemedCount: (v.rewardsRedeemed ?? []).length,
      });
    }
    sec.juegos.update({ games: v.games.map(({ id, name, desc, icon: ic, rulesId, available, stage, entry, stars, maxStars }) => ({ id, name, desc, icon: ic, rulesId, available, stage, entry, stars, maxStars })), paused, pauseUntil: v.pause.until, firstVisit });
    sec.resp.update({ reminderMinutes: v.settings.reminderMinutes, paused, pauseUntil: v.pause.until });
    sec.nuevo.update({ pending: v.features.pending });
  }

  return { el, title: 'Lobby · Mini Juegos con Grandes Premios · Parley', update, focusTarget: heading };
}

// --- Tarjeta "¡Nuevo!" (una por pantalla, se muestra una vez y se descarta) -------------------------
function renderNew(d, onDismiss) {
  if (!d.pending) return [];
  return [
    h('span', { class: 'etiqueta etiqueta--nuevo' }, '¡Nuevo!'),
    h('p', { class: 'nuevo__texto' }, d.pending.text),
    h('button', { type: 'button', class: 'btn btn--revancha', 'data-fk': `nuevo-${d.pending.id}`, onclick: () => onDismiss(d.pending.id) }, 'Entendido'),
  ];
}

/** Pie del lobby: +18, juego responsable y el único acceso a la oferta de Parley (DG-06). */
function footer(app) {
  return h('footer', { class: 'pie' },
    h('span', { class: 'sello-18', role: 'img', 'aria-label': 'Solo mayores de 18 años' }, '+18'),
    h('p', {}, 'Juego gratuito con premios promocionales de demostración. Las Fichas Parley no se compran, no se venden y no se cambian por dinero.'),
    h('nav', { 'aria-label': 'Juego responsable' },
      app.responsibleLink({ cls: '' }),
      h('a', { href: hrefFor('ajustes', 'pausa') }, 'Pausa voluntaria'),
      h('a', { href: hrefFor('ajustes', 'recordatorio') }, 'Recordatorio de sesión'),
      h('a', { href: hrefFor('ajustes') }, 'Ajustes')),
    h('div', { class: 'pie__oferta' },
      h('p', {}, '¿Buscas la casa principal? Conoce la oferta de Parley.com.ve (+18).'),
      h('a', { class: 'btn btn--revancha', href: CONFIG.URL_OFERTA_PARLEY, target: '_blank', rel: 'noopener noreferrer' }, 'Ir a Parley.com.ve')));
}
