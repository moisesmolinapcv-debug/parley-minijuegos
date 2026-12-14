// sfx.js — Recetas de sonido de Subida al Palco sobre el sintetizador WebAudio compartido
// (src/app/audio/synth.js): asiento que cruje, silbato del ujier con vibrato, corneta, fanfarria,
// barrido y monedas. Sin archivos de audio ni voces.
import { createSynth } from '../../audio/synth.js';

export const SAP_BUSES = Object.freeze({
  tap: 'ui', seat: 'sfx', whistle: 'sfx', goal: 'sfx', star: 'sfx', cash: 'sfx', top: 'sfx', reveal: 'ui', crowd: 'crowd',
});

/** Tono del asiento número `streak`: sube con la altura (no con la cercanía de un ujier), con tope. */
export const seatPitch = (streak, base = 160) => base * 2 ** (Math.min(7, Math.max(0, (streak | 0) - 1)) / 12);

const sapRecipes = ({ tone, burst }) => ({
  tap(out) { tone(out, { f0: 520, f1: 380, dur: 0.05, peak: 0.25 }); },
  seat(out, { streak = 1 } = {}) { // asiento de plástico que cruje
    burst(out, { f0: 420, q: 1.4, dur: 0.09, peak: 0.5 });
    tone(out, { type: 'triangle', f0: seatPitch(streak) * 1.5, f1: seatPitch(streak), dur: 0.14, peak: 0.45 });
  },
  whistle(out) { // silbato: dos soplidos con vibrato
    tone(out, { type: 'sine', f0: 2500, f1: 2300, dur: 0.22, peak: 0.4, vibrato: 90 });
    tone(out, { type: 'sine', f0: 2500, f1: 2100, at: 0.28, dur: 0.38, peak: 0.4, vibrato: 90 });
    tone(out, { f0: 120, f1: 60, at: 0.28, dur: 0.3, peak: 0.25 });
  },
  goal(out) { // corneta del estadio
    [[392, 0], [523, 0.12], [659, 0.24], [784, 0.36]].forEach(([f, at]) => tone(out, { type: 'sawtooth', f0: f, at, dur: 0.3, peak: 0.16, attack: 0.02 }));
  },
  star(out) { [660, 830, 990].forEach((f, i) => tone(out, { type: 'triangle', f0: f, at: i * 0.09, dur: 0.22, peak: 0.32 })); },
  cash(out) { [1320, 1568, 1760, 2093, 2349].forEach((f, i) => tone(out, { type: 'triangle', f0: f, f1: f * 0.99, at: i * 0.06, dur: 0.16, peak: 0.3 })); },
  top(out) { // fanfarria del palco
    [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.3], [784, 0.5], [1047, 0.6], [1319, 0.7]].forEach(([f, at]) => tone(out, { type: 'triangle', f0: f, at, dur: 0.35, peak: 0.28, attack: 0.01 }));
  },
  reveal(out) { burst(out, { f0: 500, f1: 2400, q: 0.8, dur: 0.34, peak: 0.18, attack: 0.05 }); },
  crowd(out) { burst(out, { f0: 500, f1: 900, q: 0.5, dur: 1.4, peak: 0.22, attack: 0.5 }); },
});

export function createSfx({ getSettings, createContext } = {}) {
  return createSynth({ getSettings, createContext, buses: SAP_BUSES, recipes: sapRecipes, noiseSeed: 777 });
}
