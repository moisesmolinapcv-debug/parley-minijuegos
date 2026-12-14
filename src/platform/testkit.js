// testkit.js — Utilidades compartidas por los tests de src/platform/ (no se usan en la app).

import { createPlatform } from './platform.js';
import { createMemoryStorage } from './store.js';
import { createEventBus } from './events.js';
import { unlockEverything } from './features.js';

/** Reloj manipulable. Las fechas sin "Z" se interpretan en hora LOCAL, como en el navegador. */
export function fakeClock(start = '2026-11-23T10:00:00') {
  let t = Date.parse(start);
  return {
    now: () => t,
    set: (iso) => { t = Date.parse(iso); },
    addMinutes: (m) => { t += m * 60000; },
    addHours: (h) => { t += h * 3600000; },
    addDays: (d) => { t += d * 86400000; },
  };
}

/** Estado de un jugador avanzado: todo desbloqueado (para tests que usan defaultState directo). */
export function advanced(draft) {
  return unlockEverything(draft);
}

/** Plataforma con almacenamiento en memoria y bus que registra los eventos emitidos. */
export function makePlatform({ storage = createMemoryStorage(), clock = fakeClock(), adult = true, profile = true, unlockAll = true } = {}) {
  const events = [];
  const bus = createEventBus({ onError: (e) => { throw e; } });
  bus.on('*', (payload, type) => events.push({ type, payload }));
  const platform = createPlatform({ storage, now: clock.now, bus });
  if (adult) platform.confirmAge(true);
  // Por defecto el jugador de los tests ya lo tiene todo desbloqueado; unlockAll: false = primera visita.
  if (unlockAll) platform.store.update((d) => { unlockEverything(d); });
  if (adult && profile) platform.saveProfile({ nickname: 'PanaJonronero', avatar: 'fanatica-gorra', team: 'cocuyos' });
  const typesOf = (type) => events.filter((e) => e.type === type);
  return { platform, storage, clock, events, typesOf, bus };
}
