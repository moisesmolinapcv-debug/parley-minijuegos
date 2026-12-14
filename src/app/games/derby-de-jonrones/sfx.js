// sfx.js — Recetas de sonido de Derby de Jonrones sobre el sintetizador WebAudio compartido
// (src/app/audio/synth.js). Sin archivos de audio ni voces (D-27, D-35).
// Nota de diseño: `pitch` (suelta) mantiene siempre el mismo tono para servir de referencia de ritmo.
import { createSynth } from '../../audio/synth.js';

export const DERBY_BUSES = Object.freeze({
  pitch: 'sfx',
  swing: 'sfx',
  hit: 'sfx',
  hr: 'sfx',
  foul: 'sfx',
  out: 'sfx',
  envelope: 'ui',
  win: 'sfx',
  ui: 'ui',
  crowd: 'crowd',
});

const derbyRecipes = ({ tone, burst }) => ({
  // Suelta del lanzamiento: siempre idéntica (referencia auditiva de ritmo)
  pitch(out) {
    burst(out, { filter: 'bandpass', f0: 720, q: 0.9, dur: 0.11, peak: 0.28 });
    tone(out, { type: 'triangle', f0: 240, f1: 165, dur: 0.1, peak: 0.22 });
  },
  // Abanicada (swish del bate)
  swing(out) {
    burst(out, { filter: 'bandpass', f0: 950, f1: 420, q: 0.9, dur: 0.12, peak: 0.36 });
  },
  // Hit de línea / contacto sólido
  hit(out, { variation = 0 } = {}) {
    const k = 1 + (variation % 3) * 0.03;
    burst(out, { filter: 'bandpass', f0: 2200 * k, q: 1.2, dur: 0.07, peak: 0.6 });
    tone(out, { type: 'square', f0: 190 * k, f1: 92, dur: 0.08, peak: 0.28 });
  },
  // Jonrón: crack con capas + arpegio celebratorio
  hr(out, { streak = 1 } = {}) {
    const shift = 2 ** (Math.min(4, Math.max(0, (streak | 0) - 1)) / 12);
    burst(out, { filter: 'bandpass', f0: 2500, q: 1.3, dur: 0.08, peak: 0.72 });
    tone(out, { type: 'square', f0: 210, f1: 85, dur: 0.1, peak: 0.34 });
    [523, 659, 784, 1047].forEach((f, i) => {
      tone(out, { type: 'triangle', f0: f * shift, at: 0.07 + i * 0.065, dur: 0.24, peak: 0.28 });
    });
  },
  // Foul: "toc" seco de madera
  foul(out) {
    burst(out, { filter: 'bandpass', f0: 1400, q: 1.8, dur: 0.05, peak: 0.42 });
    tone(out, { type: 'triangle', f0: 360, f1: 180, dur: 0.06, peak: 0.28 });
  },
  // Out / guante del receptor
  out(out) {
    burst(out, { filter: 'lowpass', f0: 620, f1: 180, q: 0.8, dur: 0.09, peak: 0.48 });
    tone(out, { type: 'sine', f0: 135, f1: 68, dur: 0.16, peak: 0.36 });
  },
  // Sobre instant-win ganado / abierto
  envelope(out) {
    [880, 1175, 1568].forEach((f, i) => {
      tone(out, { type: 'triangle', f0: f, at: i * 0.07, dur: 0.2, peak: 0.3 });
    });
  },
  // Lanzador superado / ¡Barrida!
  win(out) {
    [[523, 0], [659, 0.09], [784, 0.18], [1047, 0.27], [1319, 0.42]].forEach(([f, at]) => {
      tone(out, { type: 'triangle', f0: f, at, dur: 0.32, peak: 0.28, attack: 0.01 });
    });
  },
  // Toque de botón UI
  ui(out) {
    tone(out, { f0: 520, f1: 380, dur: 0.05, peak: 0.25 });
  },
  // Ovación del estadio
  crowd(out) {
    burst(out, { filter: 'bandpass', f0: 520, f1: 960, q: 0.5, dur: 1.3, peak: 0.24, attack: 0.4 });
  },
});

export function createSfx({ getSettings, createContext } = {}) {
  return createSynth({ getSettings, createContext, buses: DERBY_BUSES, recipes: derbyRecipes, noiseSeed: 2026 });
}
