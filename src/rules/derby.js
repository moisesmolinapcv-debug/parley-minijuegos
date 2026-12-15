// derby.js — Modelo puro del bateo de "Derby de Jonrones" (juego de HABILIDAD).
//
// Entrada: el error de timing del swing en ms (negativo = te adelantaste, positivo = llegaste
// tarde; null = no hiciste swing) y el lanzamiento (tipo y velocidad). Salida: resultado y
// distancia en pies. La función es DETERMINISTA: el mismo error produce siempre el mismo batazo.
// El azar solo elige qué lanzamiento viene (tabla de pesos publicada por nivel).
// Nada depende del historial, de la racha ni del saldo del jugador.

export const OUTS_PER_ROUND = 4; // D-37: rondas de 4 outs (sustituye 5 outs de D-15)
export const HIT_BAND_MS = 45; // fuera de la ventana perfecta: línea (hit) hasta +45 ms
export const CONTACT_BAND_MS = 60; // luego: rolata (adelantado) o elevado (tarde) hasta +60 ms más
export const FOUL_BAND_MS = 60; // luego: foul (contacto malo) hasta +60 ms más; fuera de todo → abanicada
export const STREAK_BONUS_FT = 50; // bono de puntaje por cada jonrón seguido después del primero
export const RELEASE_TO_PLATE_FT = 54; // 60,5 ft menos ~6,5 ft de extensión del lanzador

/**
 * Tipos de lanzamiento. `mphOffset` se suma a la velocidad base del nivel. `perceptualBiasMs`
 * es el sesgo CONOCIDO que produce en un bateador que espera una recta: un lanzamiento más
 * lento llega después de lo esperado y el bateador se adelanta (error negativo). No es un
 * truco del juego: es física y percepción, y se avisa con una señal visible (`cue`) al soltar
 * la pelota. Un jugador atento lo compensa; por eso la habilidad se premia.
 */
export const PITCH_TYPES = Object.freeze({
  recta: Object.freeze({ id: 'recta', name: 'Recta', mphOffset: 0, perceptualBiasMs: 0, cue: 'Estela blanca, trayectoria recta' }),
  cambio: Object.freeze({ id: 'cambio', name: 'Cambio de velocidad', mphOffset: -10, perceptualBiasMs: -45, cue: 'Estela azul y velocímetro más bajo: espera la pelota' }),
  curva: Object.freeze({ id: 'curva', name: 'Curva', mphOffset: -15, perceptualBiasMs: -35, cue: 'Estela amarilla que cae en arco' }),
  slider: Object.freeze({ id: 'slider', name: 'Slider', mphOffset: -7, perceptualBiasMs: -20, cue: 'Estela verde que se desliza de lado' }),
  splitter: Object.freeze({ id: 'splitter', name: 'Splitter', mphOffset: -6, perceptualBiasMs: -30, cue: 'Estela roja que cae al final' }),
});

export const PITCH_ORDER = Object.freeze(['recta', 'cambio', 'curva', 'slider', 'splitter']);

/**
 * D-37: el destello guía de punto dulce en el anillo solo se muestra en Práctica y en el Nivel 1.
 * `levelIndex` es 1-based (1..30).
 */
export function showSweetSpotFlash(levelIndex, isPractice = false) {
  return Boolean(isPractice) || levelIndex === 1;
}

/** Tiempo de vuelo del lanzamiento (ms) desde que se suelta hasta el plato. */
export function flightTimeMs(mph) {
  if (!(mph > 0)) throw new RangeError('Velocidad no válida');
  return (RELEASE_TO_PLATE_FT / (mph * (5280 / 3600))) * 1000;
}

const pitchTableCache = new WeakMap();

/** Tabla ponderada (pesos enteros) del nivel, sin los tipos con peso 0 (se calcula una vez por nivel). */
export function pitchTable(level) {
  let table = pitchTableCache.get(level);
  if (!table) {
    table = Object.freeze(PITCH_ORDER.filter((t) => (level.pitchMix[t] ?? 0) > 0).map((t) => Object.freeze({ value: t, weight: level.pitchMix[t] })));
    pitchTableCache.set(level, table);
  }
  return table;
}

/**
 * Elige el siguiente lanzamiento con el RNG con semilla: tipo según la tabla publicada y
 * velocidad base uniforme en el rango del nivel (a 0,1 mph) más el ajuste del tipo.
 */
export function pickPitch(rng, level) {
  const type = rng.weightedPick(pitchTable(level));
  const [min, max] = level.mphRange;
  const tenths = rng.intBetween(Math.round(min * 10), Math.round(max * 10));
  const mph = tenths / 10 + PITCH_TYPES[type].mphOffset;
  return { type, mph, flightMs: flightTimeMs(mph) };
}

/**
 * Resultado del swing. Ventana perfecta = level.perfectWindowMs en total (± la mitad).
 *  |error| ≤ ventana/2                       → JONRÓN (360–505 ft según lo centrado y la velocidad)
 *  ≤ ventana/2 + HIT_BAND_MS                 → hit de línea (210–340 ft)
 *  ≤ ventana/2 + HIT_BAND_MS + CONTACT_BAND  → rolata si te adelantaste (50–120 ft) o elevado si
 *                                              llegaste tarde (160–290 ft)
 *  ≤ … + CONTACT_BAND + FOUL_BAND_MS          → foul (contacto malo, 0 ft)
 *  más lejos                                 → ABANICADA (swing y fallo, 0 ft)
 *  sin swing (null)                          → strike (0 ft)
 * Todo lo que no es jonrón cuenta como out.
 */
export function swingOutcome(timingErrorMs, pitch, level) {
  if (timingErrorMs === null || timingErrorMs === undefined) {
    return { result: 'strike', distanceFt: 0, isOut: true, timingErrorMs: null };
  }
  if (!Number.isFinite(timingErrorMs)) throw new RangeError('Error de timing no válido');
  const half = level.perfectWindowMs / 2;
  const a = Math.abs(timingErrorMs);
  if (a <= half) {
    const centered = 1 - a / half;
    const distanceFt = Math.round(360 + 100 * centered + 1.5 * Math.max(0, pitch.mph - 70));
    return { result: 'jonron', distanceFt, isOut: false, timingErrorMs };
  }
  if (a <= half + HIT_BAND_MS) {
    const x = (a - half) / HIT_BAND_MS;
    return { result: 'hit', distanceFt: Math.round(340 - 130 * x), isOut: true, timingErrorMs };
  }
  if (a <= half + HIT_BAND_MS + CONTACT_BAND_MS) {
    const x = (a - half - HIT_BAND_MS) / CONTACT_BAND_MS;
    if (timingErrorMs < 0) return { result: 'rolata', distanceFt: Math.round(120 - 70 * x), isOut: true, timingErrorMs };
    return { result: 'elevado', distanceFt: Math.round(290 - 130 * x), isOut: true, timingErrorMs };
  }
  if (a <= half + HIT_BAND_MS + CONTACT_BAND_MS + FOUL_BAND_MS) {
    return { result: 'foul', distanceFt: 0, isOut: true, timingErrorMs };
  }
  return { result: 'abanicada', distanceFt: 0, isOut: true, timingErrorMs };
}

/** Estrellas por jonrones: 1★ = meta, 2★ y 3★ = umbrales del nivel. */
export function starsForHomeRuns(homeRuns, level) {
  if (homeRuns >= level.star3HomeRuns) return 3;
  if (homeRuns >= level.star2HomeRuns) return 2;
  if (homeRuns >= level.goalHomeRuns) return 1;
  return 0;
}

// --- Ronda (estado inmutable) ----------------------------------------------------------------

export function createDerbyRound(level) {
  return Object.freeze({ outs: 0, homeRuns: 0, streak: 0, bestStreak: 0, score: 0, pitches: 0, longestFt: 0, finished: false, stars: 0, level });
}

/**
 * Aplica un resultado de swing. La ronda termina con `level.outs` outs (10) o al llegar a la
 * meta de 3★ ("¡Barrida!"): pasado ese punto ya no cambia nada del nivel y la ronda se mantiene corta.
 */
export function applySwing(state, outcome) {
  if (state.finished) throw new Error('La ronda ya terminó');
  const { level } = state;
  let { outs, homeRuns, streak, bestStreak, score, longestFt } = state;
  if (outcome.isOut) {
    outs += 1;
    streak = 0;
  } else {
    homeRuns += 1;
    streak += 1;
    bestStreak = Math.max(bestStreak, streak);
    score += outcome.distanceFt + STREAK_BONUS_FT * (streak - 1);
    longestFt = Math.max(longestFt, outcome.distanceFt);
  }
  const finished = outs >= (level.outs ?? OUTS_PER_ROUND) || homeRuns >= level.star3HomeRuns;
  return Object.freeze({
    ...state, outs, homeRuns, streak, bestStreak, score, longestFt,
    pitches: state.pitches + 1, finished, stars: starsForHomeRuns(homeRuns, level),
  });
}

// --- Matemática del modelo (para documentar y verificar la simulación) ------------------------

/** CDF de la normal estándar (erfc de Numerical Recipes, error relativo < 1,2e-7). */
export function normalCdf(x) {
  const z = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.5 * z);
  const erfc = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
    t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? 1 - erfc / 2 : erfc / 2;
}

/** P(jonrón) si el error de timing sigue una Normal(media, sd): P(|error| ≤ ventana/2). */
export function homeRunProbability(meanMs, sdMs, level) {
  const half = level.perfectWindowMs / 2;
  return normalCdf((half - meanMs) / sdMs) - normalCdf((-half - meanMs) / sdMs);
}

/**
 * P(conectar al menos N jonrones antes de `outs` outs) si cada lanzamiento es jonrón con
 * probabilidad q independiente (binomial negativa).
 */
export function reachHomeRunsProbability(q, N, outs = OUTS_PER_ROUND) {
  if (N <= 0) return 1;
  if (q <= 0) return 0;
  if (q >= 1) return 1;
  let term = (1 - q) ** outs; // h = 0
  let below = term;
  for (let h = 1; h < N; h++) {
    term *= (q * (h + outs - 1)) / h;
    below += term;
  }
  return Math.max(0, 1 - below);
}
