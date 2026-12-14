// derby-players.js — Modelo de JUGADORES para simular y calibrar el Derby.
// NO lo usa el juego: describe a quién simulamos. Vive en src/rules/ para que los tests de
// las tablas (levels.test.js) no dependan de tools/sim/.
//
// El error de timing de un swing ~ Normal(sesgo, σ_efectiva):
//   - σ base por perfil: novato 90 ms, promedio 60 ms, experto 35 ms (valores del encargo; están
//     en el orden de la variabilidad de timing medida en tareas de interceptación con toque en
//     pantalla, 30–100 ms, y separan bien los tres perfiles).
//   - Presión de velocidad: σ_efectiva = σ × sqrt(t_ref / t_vuelo), con t_ref = vuelo a 75 mph.
//     A 100 mph hay un 25 % menos de tiempo para leer la pelota → σ sube ~15 %.
//   - Sesgo perceptivo del tipo de lanzamiento (publicado en PITCH_TYPES) × (1 − compensación).
//     La compensación modela cuánto aprovecha el jugador la señal visible del lanzamiento:
//     novato 20 %, promedio 50 %, experto 80 %.
// Ninguna de estas cifras cambia el juego: solo describen a quién simulamos.

import { PITCH_TYPES, PITCH_ORDER, flightTimeMs, homeRunProbability } from './derby.js';

export const REFERENCE_FLIGHT_MS = flightTimeMs(75);

export const PROFILES = Object.freeze({
  novato: Object.freeze({ id: 'novato', name: 'Novato', sigmaMs: 90, compensation: 0.2 }),
  promedio: Object.freeze({ id: 'promedio', name: 'Promedio', sigmaMs: 60, compensation: 0.5 }),
  experto: Object.freeze({ id: 'experto', name: 'Experto', sigmaMs: 35, compensation: 0.8 }),
});

export const PROFILE_ORDER = Object.freeze(['novato', 'promedio', 'experto']);

/** Media y desviación del error de timing de un perfil ante un lanzamiento concreto. */
export function errorModel(profile, pitch) {
  const mean = PITCH_TYPES[pitch.type].perceptualBiasMs * (1 - profile.compensation);
  const sd = profile.sigmaMs * Math.sqrt(REFERENCE_FLIGHT_MS / flightTimeMs(pitch.mph));
  return { mean, sd };
}

/** Tira el error de timing de un swing con el RNG de la simulación. */
export function sampleTimingError(rng, profile, pitch) {
  const { mean, sd } = errorModel(profile, pitch);
  return rng.normal(mean, sd);
}

/**
 * P(jonrón) por lanzamiento para un perfil, promediada exactamente sobre la tabla de tipos y
 * numéricamente sobre la velocidad base (uniforme por décimas de mph, igual que pickPitch).
 */
export function meanHomeRunProbability(profile, level) {
  const total = PITCH_ORDER.reduce((s, t) => s + (level.pitchMix[t] ?? 0), 0);
  const lo = Math.round(level.mphRange[0] * 10);
  const hi = Math.round(level.mphRange[1] * 10);
  let q = 0;
  for (const type of PITCH_ORDER) {
    const w = level.pitchMix[type] ?? 0;
    if (w === 0) continue;
    let sum = 0;
    for (let t = lo; t <= hi; t++) {
      const mph = t / 10 + PITCH_TYPES[type].mphOffset;
      const { mean, sd } = errorModel(profile, { type, mph });
      sum += homeRunProbability(mean, sd, level);
    }
    q += (w / total) * (sum / (hi - lo + 1));
  }
  return q;
}
