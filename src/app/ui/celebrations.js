// celebrations.js — Cola de celebraciones (subidas de nivel, cofres) y limpieza segura en resetAll().
import { h, fmt } from './dom.js';
import { avatarMarkup } from './avatar.js';

/**
 * Crea la cola de celebraciones (nivel/rango y cofres). Permite vaciarla por completo en resetAll()
 * para que ninguna celebración quede pendiente sobre la pantalla de +18.
 */
export function createCelebrationQueue({
  platform,
  openModal,
  confetti,
  announce,
  schedule = setTimeout,
  cancelSchedule = clearTimeout,
}) {
  const celebrations = [];
  let pendingLevelUps = [];
  let celebrating = false;
  let timer = null;

  function clear() {
    celebrations.length = 0;
    pendingLevelUps = [];
    celebrating = false;
    if (timer !== null) {
      cancelSchedule(timer);
      timer = null;
    }
  }

  function scheduleFlush(delay = 750) {
    if (timer !== null) cancelSchedule(timer);
    timer = schedule(flush, delay);
  }

  function flush() {
    timer = null;
    if (celebrating || platform.isInRound()) return;
    const state = platform.store.get();
    if (state.age !== 'adult') return;
    // La barra de nivel de jugador aún no existe para quien no ha terminado su 1.ª ronda: la subida espera.
    const levelBarShown = state.features.unlocked.includes('playerLevel');
    if (pendingLevelUps.length && levelBarShown) {
      const ups = pendingLevelUps;
      pendingLevelUps = [];
      const last = ups[ups.length - 1];
      const fichas = ups.reduce((a, u) => a + u.fichas, 0);
      const rankUp = [...ups].reverse().find((u) => u.rankChanged);
      const avatarEl = h('div', { class: 'avatar avatar--grande brillo-rango', html: avatarMarkup(state.profile?.avatar, state.profile?.team) },
        h('span', { class: 'avatar__nivel', 'aria-hidden': 'true' }, String(last.level)));
      celebrations.push({
        title: rankUp ? `¡Subiste a ${rankUp.rank.name}, pana!` : `¡Subiste al nivel ${last.level}!`,
        before: avatarEl,
        body: [
          h('p', { class: 'modal__numero texto-logo texto-logo--amarillo' }, `+${fmt(fichas)}`),
          h('p', {}, rankUp ? `Nivel ${last.level}: estrenas el rango ${rankUp.rank.name}. Te ganaste ${fmt(fichas)} fichas por subir.` : `Te ganaste ${fmt(fichas)} fichas por subir de nivel.`),
        ],
        announce: rankUp ? `Subiste al nivel ${last.level} y al rango ${rankUp.rank.name}. Más ${fichas} fichas.` : `Subiste al nivel ${last.level}. Más ${fichas} fichas.`,
      });
    }
    const next = celebrations.shift();
    if (!next) return;
    celebrating = true;
    confetti();
    if (next.announce) announce(next.announce);
    openModal({
      title: next.title,
      titleClass: 'texto-logo texto-logo--amarillo',
      tone: 'celebracion',
      before: next.before ?? null,
      body: next.body,
      actions: [{ label: '¡Dale!', variant: 'btn--primario', autofocus: true }],
      onClose: () => { celebrating = false; scheduleFlush(0); },
    });
  }

  return {
    push(c) {
      celebrations.push(c);
      scheduleFlush();
    },
    pushLevelUp(lu) {
      pendingLevelUps.push(lu);
      scheduleFlush();
    },
    schedule: scheduleFlush,
    flush,
    clear,
    pendingCounts: () => ({ celebrations: celebrations.length, levelUps: pendingLevelUps.length, celebrating }),
  };
}
