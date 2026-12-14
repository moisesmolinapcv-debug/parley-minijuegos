// settings.js — Ajustes del jugador: sonido por bus, movimiento, destellos, vibración,
// recordatorio de sesión y autoexclusión del ranking. Lógica pura (sin DOM).

/**
 * Buses de audio (skill audio-design + metajuego regla 34). Aún no hay archivos de audio:
 * los controles ya guardan el valor para cuando llegue D5-Audio.
 */
export const AUDIO_BUSES = Object.freeze([
  Object.freeze({ id: 'music', label: 'Música' }),
  Object.freeze({ id: 'sfx', label: 'Efectos' }),
  Object.freeze({ id: 'voice', label: 'Narrador' }),
  Object.freeze({ id: 'ui', label: 'Interfaz' }),
  Object.freeze({ id: 'crowd', label: 'Público' }),
]);

/** Recordatorio de sesión: desactivado (0) o cada 15, 30 o 60 minutos; 30 por defecto (regla 38). */
export const REMINDER_OPTIONS = Object.freeze([0, 15, 30, 60]);
export const DEFAULT_REMINDER_MINUTES = 30;

/** Cada control de volumen empieza a media altura (regla 34). Escala 0–100. */
export const DEFAULT_VOLUME = 50;

/** Ajustes por defecto. Si el sistema pide menos movimiento, movimiento y destellos arrancan reducidos (regla 35). */
export function defaultSettings({ prefersReducedMotion = false } = {}) {
  return {
    volumes: Object.fromEntries(AUDIO_BUSES.map((b) => [b.id, DEFAULT_VOLUME])),
    muteAll: false,
    reduceMotion: Boolean(prefersReducedMotion),
    reduceFlashes: Boolean(prefersReducedMotion),
    vibration: true,
    reminderMinutes: DEFAULT_REMINDER_MINUTES,
    rankingOptOut: false,
  };
}

const clampInt = (v, min, max, fallback) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const bool = (v, fallback) => (typeof v === 'boolean' ? v : fallback);

/** Normaliza ajustes (de localStorage o de la UI): valores fuera de rango vuelven a un valor válido. */
export function sanitizeSettings(raw, defaults = defaultSettings()) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const volumes = {};
  for (const b of AUDIO_BUSES) volumes[b.id] = clampInt(s.volumes?.[b.id], 0, 100, defaults.volumes[b.id]);
  return {
    volumes,
    muteAll: bool(s.muteAll, defaults.muteAll),
    reduceMotion: bool(s.reduceMotion, defaults.reduceMotion),
    reduceFlashes: bool(s.reduceFlashes, defaults.reduceFlashes),
    vibration: bool(s.vibration, defaults.vibration),
    reminderMinutes: REMINDER_OPTIONS.includes(Number(s.reminderMinutes)) ? Number(s.reminderMinutes) : defaults.reminderMinutes,
    rankingOptOut: bool(s.rankingOptOut, defaults.rankingOptOut),
  };
}

/**
 * Control deslizante (0–100) → ganancia lineal del bus. Se eleva al cuadrado para repartir el
 * cambio audible en todo el recorrido (skill audio-design) y 0 es silencio real.
 */
export function sliderToGain(value) {
  const v = Math.min(100, Math.max(0, Number(value) || 0)) / 100;
  return v * v;
}

/** Ganancia efectiva de un bus teniendo en cuenta "silenciar todo". */
export function busGain(settings, busId) {
  if (settings.muteAll) return 0;
  return sliderToGain(settings.volumes?.[busId] ?? 0);
}

/** Ganancia en decibelios (−Infinity = silencio) para mostrarla o pasarla a Web Audio. */
export function gainToDb(gain) {
  return gain <= 0 ? -Infinity : 20 * Math.log10(gain);
}
