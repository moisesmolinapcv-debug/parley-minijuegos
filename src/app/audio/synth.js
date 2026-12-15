// synth.js — Sintetizador compartido de efectos con WebAudio (D-27): todo sale de osciladores,
// ruido y filtros; no hay archivos de audio ni voces. Cada sonido va a un bus de los ajustes
// (sfx, ui o crowd) y respeta el volumen de ese bus y el silencio general (`muteAll`).
// El AudioContext NO se crea hasta que el usuario hace un gesto (unlock) y se cierra en dispose().
// Admite `buses` y `recipes` configurables por juego (p. ej. Subida al Palco, Derby de Jonrones).

/** Tope de la subida de tono de las pelotas seguidas (semitonos). No depende de lo cerca que esté un ponche. */
export const PITCH_CAP_STEPS = 7;
const BASE_PEAK = 0.4;

/** Ganancia de un bus (0–1) según los ajustes: curva suave y 0 si está en silencio. */
export function busGain(settings, bus) {
  if (!settings || settings.muteAll) return 0;
  const v = Number(settings.volumes?.[bus] ?? 50);
  if (!(v > 0)) return 0;
  return Math.pow(Math.min(100, v) / 100, 1.6) * BASE_PEAK * 2;
}

/** Frecuencia del "toc" de la pelota número `streak` (1, 2, 3…): sube un semitono por pelota, con tope. */
export function ballPitch(streak, base = 150) {
  const steps = Math.min(PITCH_CAP_STEPS, Math.max(0, (streak | 0) - 1));
  return base * Math.pow(2, steps / 12);
}

/** Qué sonidos existen por defecto (Zona de Strike) y a qué bus van. */
export const SOUND_BUSES = Object.freeze({
  tap: 'ui', ball: 'sfx', strike: 'sfx', cash: 'sfx', goal: 'sfx', star: 'sfx', reveal: 'ui', crowd: 'crowd',
});

function defaultRecipes({ tone, burst }) {
  return {
    tap(out) { tone(out, { f0: 520, f1: 380, dur: 0.05, peak: 0.25 }); },
    ball(out, { streak = 1 } = {}) {
      const f = ballPitch(streak);
      burst(out, { f0: 900, q: 0.9, dur: 0.07, peak: 0.55 });
      tone(out, { f0: f * 1.6, f1: f, dur: 0.12, peak: 0.5 });
    },
    strike(out) {
      tone(out, { f0: 110, f1: 42, dur: 0.38, peak: 0.55 });
      burst(out, { filter: 'lowpass', f0: 1800, f1: 120, q: 0.7, dur: 0.4, peak: 0.35 });
    },
    cash(out) {
      [1320, 1568, 1760, 2093, 2349].forEach((f, i) => tone(out, { type: 'triangle', f0: f, f1: f * 0.99, at: i * 0.06, dur: 0.16, peak: 0.3 }));
    },
    goal(out) {
      [[880, 0], [1320, 0.07], [1760, 0.14]].forEach(([f, at]) => tone(out, { f0: f, at, dur: 0.9, peak: 0.28, attack: 0.01 }));
    },
    star(out) {
      [660, 830, 990].forEach((f, i) => tone(out, { type: 'triangle', f0: f, at: i * 0.09, dur: 0.22, peak: 0.32 }));
    },
    reveal(out) { burst(out, { filter: 'bandpass', f0: 500, f1: 2400, q: 0.8, dur: 0.28, peak: 0.18, attack: 0.05 }); },
    crowd(out) {
      burst(out, { filter: 'bandpass', f0: 500, f1: 900, q: 0.5, dur: 1.4, peak: 0.22, attack: 0.5 });
    },
  };
}

export function createSynth({
  getSettings,
  createContext,
  buses = SOUND_BUSES,
  recipes: customRecipes = null,
  noiseSeed = 12345,
} = {}) {
  let ctx = null;
  let noiseBuf = null;
  let disposed = false;
  const makeContext = createContext ?? (() => {
    const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    return AC ? new AC() : null;
  });

  function unlock() {
    if (disposed) return false;
    if (!ctx) {
      try { ctx = makeContext(); } catch { ctx = null; }
      if (!ctx) return false;
    }
    if (ctx.state === 'suspended') ctx.resume?.().catch?.(() => {});
    return true;
  }

  function noise() {
    if (noiseBuf) return noiseBuf;
    const len = Math.floor(ctx.sampleRate * 1.6);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let seed = noiseSeed >>> 0; // ruido determinista: no necesita Math.random
    for (let i = 0; i < len; i++) { seed = (seed * 1664525 + 1013904223) >>> 0; d[i] = (seed / 4294967296) * 2 - 1; }
    return noiseBuf;
  }

  // Un tono con envolvente: sube rápido y cae exponencialmente. Admite vibrato opcional (LFO).
  function tone(out, { type = 'sine', f0, f1 = f0, at = 0, dur = 0.2, peak = 0.5, attack = 0.005, vibrato = 0, vibratoHz = 38 }) {
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    if (vibrato) {
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      lfo.frequency.value = vibratoHz;
      lg.gain.value = vibrato;
      lfo.connect(lg).connect(o.frequency);
      lfo.start(t);
      lfo.stop(t + dur + 0.02);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  // Una ráfaga de ruido filtrado (guante, barrido, público).
  function burst(out, { filter = 'bandpass', f0, f1 = f0, q = 1, at = 0, dur = 0.08, peak = 0.5, attack = 0.004 }) {
    const t = ctx.currentTime + at;
    const s = ctx.createBufferSource();
    s.buffer = noise();
    s.loop = true;
    const fl = ctx.createBiquadFilter();
    fl.type = filter;
    fl.Q.value = q;
    fl.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) fl.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl).connect(g).connect(out);
    s.start(t);
    s.stop(t + dur + 0.02);
  }

  const helpers = { tone, burst };
  const recipes = typeof customRecipes === 'function'
    ? customRecipes(helpers)
    : (customRecipes ?? defaultRecipes(helpers));

  /** Toca un sonido. Devuelve false si todavía no hay gesto del usuario, está en silencio o no existe. */
  function play(name, opts = {}) {
    if (disposed || !ctx || !recipes[name]) return false;
    const gain = busGain(getSettings?.(), buses[name]);
    if (gain <= 0) return false;
    if (ctx.state === 'suspended') ctx.resume?.().catch?.(() => {});
    const out = ctx.createGain();
    out.gain.value = gain;
    out.connect(ctx.destination);
    try { recipes[name](out, opts); } catch { return false; }
    return true;
  }

  function dispose() {
    disposed = true;
    const c = ctx;
    ctx = null;
    noiseBuf = null;
    if (c && c.state !== 'closed') c.close?.().catch?.(() => {});
  }

  return { unlock, play, dispose, get ready() { return Boolean(ctx); } };
}
