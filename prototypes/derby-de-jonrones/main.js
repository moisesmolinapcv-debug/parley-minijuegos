// Derby de Jonrones — prototipo en gris del TIMING de bateo (D5-Proto, D-35). DESECHABLE.
// Canvas 2D + DOM, sin librerías. Las reglas (franjas, distancia, velocidad, ronda) vienen de
// src/rules/ y NO se reescriben aquí; solo se importan.
import { DERBY_LEVELS } from '../../src/rules/levels.js';
import {
  OUTS_PER_ROUND, HIT_BAND_MS, CONTACT_BAND_MS, FOUL_BAND_MS, PITCH_TYPES,
  flightTimeMs, pickPitch, pitchTable, swingOutcome, createDerbyRound, applySwing,
} from '../../src/rules/derby.js';
import { createRng } from '../../src/rules/rng.js';

// --- Constantes del PROTOTIPO (no existen en src/rules/; se tunean aquí) -----------------------
const PRACTICE_MPH = 55;       // velocidad de los 3 lanzamientos de práctica (D-35: "lentos")
const PRACTICE_PITCHES = 3;
const FIRST_WINDUP_MS = 900;   // preparación del primer lanzamiento tras tocar el botón
const WINDUP_MS = 700;         // preparación entre lanzamientos (el diseño dice ~1 s; prototipo más ágil)
const RESULT_MS = 1100;
const HR_RESULT_MS = 1600;
const LATE_GRACE_MS = 260;     // tras el instante ideal aún cuenta un swing tardío (abanicada); luego, strike cantado
const CATCH_MS = 110;          // la pelota sin bateada llega al receptor
const HITSTOP_MS = 70;         // congelado corto al contactar (0 con reducir movimiento)
const PITCHERS = [1, 6, 13, 30];
const PITCHER_LABEL = { 1: 'N1', 6: 'N6 · cambio', 13: 'N13 · curva', 30: 'N30 · jefe' };
const PITCH_COLOR = { recta: '#ffffff', cambio: '#4fa3ff', curva: '#f5e525', slider: '#53cc55', splitter: '#e22426' };
const STORAGE_KEY = 'derby-proto:first-hr';
const HINTS = [
  'Toca cuando la pelota llegue al anillo.',
  '¡Eso! El momento del toque decide el batazo.',
  '¡Jonrón! Batea los de la meta y pasas al lanzador.',
];
const HINT_EARLY = 'Temprano: espérala un poquito más';

// --- DOM ----------------------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const app = $('app'), canvas = $('scene'), ctx = canvas.getContext('2d');
const el = {
  hud: $('hud'), outs: $('outs'), goal: $('goal'), notice: $('notice'), bubble: $('bubble'), bubbleText: $('bubble-text'),
  result: $('result'), word: $('result-word'), sub: $('result-sub'), timing: $('timing'), track: $('track'), mark: $('mark'),
  tword: $('timing-word'), debug: $('debug'), overlay: $('overlay'), ovTitle: $('ov-title'), ovText: $('ov-text'),
  chips: $('chips'), primary: $('primary'), secondary: $('secondary'),
};
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// --- Estado -------------------------------------------------------------------------------------
const S = {
  mode: 'intro',          // intro | practice | ready | round | end | select
  phase: 'idle',          // idle | windup | flight | result | paused
  level: DERBY_LEVELS[0], round: null, rng: null, attempt: 0, selected: 1, practiceIdx: 0,
  pitch: null, t0: 0, rel: 0, ideal: 0, swung: false, anim: null, resultEnd: 0, frozenUntil: 0,
  lastOutcome: null, lastEventTime: null, latencyMs: null, log: [], firstHrMs: null, firstHrWhere: null,
  shakeUntil: 0, batStart: 0,
};
let W = 0, H = 0, U = 0, G = {};

// --- Audio sintetizado (WebAudio, sin archivos) ---------------------------------------------------
let ac = null;
function audio() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { ac = null; } }
  if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
  return ac;
}
function tone(freq, dur, { type = 'sine', vol = 0.12, to = null, delay = 0 } = {}) {
  const a = ac; if (!a) return;
  const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, { vol = 0.15, freq = 1500, q = 0.8, delay = 0 } = {}) {
  const a = ac; if (!a) return;
  const n = Math.max(1, Math.floor(a.sampleRate * dur)), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime + delay;
  s.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(a.destination); s.start(t);
}
const sfx = {
  release() { noise(0.12, { vol: 0.08, freq: 700 }); tone(240, 0.1, { type: 'triangle', vol: 0.05, to: 160 }); },
  crack() { noise(0.07, { vol: 0.3, freq: 2400, q: 1.2 }); tone(190, 0.08, { type: 'square', vol: 0.08, to: 90 }); },
  homer() { sfx.crack(); [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, { vol: 0.09, delay: 0.08 + i * 0.07 })); },
  out() { tone(110, 0.16, { type: 'sine', vol: 0.12, to: 70 }); },
  swish() { noise(0.1, { vol: 0.1, freq: 900 }); },
  mitt() { noise(0.06, { vol: 0.2, freq: 500 }); tone(140, 0.07, { type: 'sine', vol: 0.1 }); },
};

// --- Geometría y dibujo ---------------------------------------------------------------------------
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = app.clientWidth; H = app.clientHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  U = Math.min(W, H * 0.62);
  G = { cx: W / 2, yH: H * 0.30, moundY: H * 0.40, ballY1: H * 0.70, plateY: H * 0.78, catchY: H * 0.86 };
}
window.addEventListener('resize', resize);

const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const armAngle = (p) => (p < 0.7 ? lerp(Math.PI / 2, -1.9, p / 0.7) : lerp(-1.9, 1.05, (p - 0.7) / 0.3));
const shoulder = () => ({ x: G.cx + 0.03 * U, y: G.moundY - 0.075 * U });
function handPos(p) { const s = shoulder(), a = armAngle(p); return { x: s.x + 0.06 * U * Math.cos(a), y: s.y + 0.06 * U * Math.sin(a) }; }

/** Posición de la pelota en el vuelo; t = 0 al soltar, 1 en el plato (instante ideal), > 1 hacia el receptor. */
function ballPos(t, type) {
  const hand = handPos(1), r0 = Math.max(2, 0.007 * U), r1 = 0.045 * U;
  if (t > 1) {
    const k = clamp(((t - 1) * S.pitch.flightMs) / CATCH_MS, 0, 1);
    return { x: G.cx, y: lerp(G.ballY1, G.catchY, k), r: r1 * (1 + 0.4 * k) };
  }
  const a = 1.2, tc = clamp(t, 0, 1);
  const f = (1 / (a + (1 - tc)) - 1 / (a + 1)) / (1 / a - 1 / (a + 1)); // perspectiva: se acelera al acercarse
  let x = lerp(hand.x, G.cx, f), y = lerp(hand.y, G.ballY1, f);
  if (type === 'curva') y -= 0.24 * U * Math.sin(Math.PI * tc) * (0.4 + 0.6 * f);   // arco alto y cae
  if (type === 'slider') x += 0.17 * U * Math.sin(Math.PI * tc) * f;                  // se desliza de lado
  if (type === 'splitter') y -= 0.2 * U * (tc * (1 - tc ** 5)) * 1.8;                 // cae al final
  return { x, y, r: lerp(r0, r1, f) };
}

const ANIMS = {
  // end = destino (fracciones de W/H), arc = altura del arco (fracción de H), dur = ms, r = radio final (fracción de U)
  jonron: { ex: 0.12, ey: 0.16, arc: 0.18, dur: 1300, r: 0.008 },
  hit: { ex: 0.30, ey: 0.50, arc: 0.06, dur: 800, r: 0.014 },
  elevado: { ex: 0.08, ey: 0.40, arc: 0.36, dur: 1100, r: 0.016 },
  rolata: { ex: 0.30, ey: 0.58, arc: 0.0, dur: 900, r: 0.02, bounce: true },
  foul: { ex: 0.62, ey: 0.62, arc: 0.10, dur: 800, r: 0.016 },
};
const contactKind = (k) => k in ANIMS;

function currentBall(now) {
  if (S.phase === 'windup') return { ...handPos(clamp((now - S.t0) / (S.rel - S.t0), 0, 1)), r: Math.max(2, 0.007 * U), type: null };
  if (S.phase === 'flight') return { ...ballPos((now - S.rel) / S.pitch.flightMs, S.pitch.type), type: S.pitch.type, t: (now - S.rel) / S.pitch.flightMs };
  if (S.phase === 'result' && S.anim) {
    const an = S.anim;
    if (!contactKind(an.kind)) { // abanicada o strike: la pelota sigue su camino hasta el receptor
      const t = clamp((now - S.rel) / S.pitch.flightMs, 0, 1 + CATCH_MS / S.pitch.flightMs);
      return { ...ballPos(t, S.pitch.type), type: S.pitch.type, t };
    }
    const def = ANIMS[an.kind], s = clamp((now - an.start) / (reducedMotion() ? def.dur * 0.5 : def.dur), 0, 1), dir = an.dir;
    const ex = G.cx + dir * def.ex * W, ey = def.ey * H;
    let y = lerp(an.from.y, ey, s) - def.arc * H * 4 * s * (1 - s);
    if (def.bounce) y -= Math.abs(Math.sin(s * Math.PI * 3)) * 0.035 * H * (1 - s);
    return { x: lerp(an.from.x, ex, s), y, r: lerp(an.from.r, def.r * U, s), type: an.type, s, contact: true };
  }
  return null;
}

function draw(now) {
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  if (now < S.shakeUntil && !reducedMotion()) { const m = ((S.shakeUntil - now) / 220) * 4; ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m); }
  // fondo y campo (grises)
  ctx.fillStyle = '#1b2030'; ctx.fillRect(0, 0, W, G.yH);
  ctx.fillStyle = '#2c3430'; ctx.fillRect(0, G.yH, W, H - G.yH);
  ctx.strokeStyle = '#4d5a52'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(G.cx, G.plateY); ctx.lineTo(G.cx - W * 0.75, G.yH); ctx.moveTo(G.cx, G.plateY); ctx.lineTo(G.cx + W * 0.75, G.yH); ctx.stroke();
  ctx.fillStyle = '#4a4540'; ctx.beginPath(); ctx.ellipse(G.cx, G.plateY, 0.34 * U, 0.12 * U, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(G.cx, G.moundY + 0.01 * U, 0.1 * U, 0.025 * U, 0, 0, Math.PI * 2); ctx.fill();
  // lanzador (formas simples)
  const sh = shoulder(), p = S.phase === 'windup' ? clamp((now - S.t0) / (S.rel - S.t0), 0, 1) : (S.phase === 'idle' ? 0 : 1);
  ctx.fillStyle = '#7b8396'; ctx.fillRect(G.cx - 0.02 * U, G.moundY - 0.09 * U, 0.05 * U, 0.09 * U);
  ctx.beginPath(); ctx.arc(G.cx + 0.005 * U, G.moundY - 0.115 * U, 0.025 * U, 0, Math.PI * 2); ctx.fill();
  const hp = handPos(p); ctx.strokeStyle = '#7b8396'; ctx.lineWidth = Math.max(3, 0.012 * U);
  ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(hp.x, hp.y); ctx.stroke();
  // plato
  ctx.fillStyle = '#e8eaf0'; ctx.beginPath(); const pw = 0.07 * U;
  ctx.moveTo(G.cx - pw, G.plateY - 0.02 * U); ctx.lineTo(G.cx + pw, G.plateY - 0.02 * U); ctx.lineTo(G.cx + pw, G.plateY + 0.02 * U);
  ctx.lineTo(G.cx, G.plateY + 0.06 * U); ctx.lineTo(G.cx - pw, G.plateY + 0.02 * U); ctx.closePath(); ctx.fill();
  // anillo de contacto: se cierra y coincide con el instante ideal (siempre activo)
  if (S.phase === 'flight' || (S.phase === 'result' && S.anim && !contactKind(S.anim.kind))) {
    const t = (now - S.rel) / S.pitch.flightMs;
    if (t > 0 && t < 1.15) {
      const rr = lerp(0.24 * U, 0.056 * U, clamp(t, 0, 1));
      ctx.globalAlpha = t > 1 ? clamp(1 - (t - 1) / 0.15, 0, 1) : clamp(t / 0.2, 0, 1);
      ctx.strokeStyle = '#f5e525'; ctx.lineWidth = Math.max(3, 0.014 * U);
      ctx.beginPath(); ctx.arc(G.cx, G.ballY1, rr, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
    }
  }
  // pelota y estela (el color de la estela delata el tipo)
  const b = currentBall(now);
  if (b) {
    if (b.t !== undefined && b.type) {
      for (let i = 5; i >= 1; i--) {
        const tp = b.t - (i * 22) / S.pitch.flightMs; if (tp <= 0) continue;
        const g = ballPos(tp, b.type); ctx.globalAlpha = 0.5 / i; ctx.fillStyle = PITCH_COLOR[b.type];
        ctx.beginPath(); ctx.arc(g.x, g.y, g.r * 0.9, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (b.contact) {
      for (let i = 4; i >= 1; i--) {
        ctx.globalAlpha = 0.4 / i; ctx.fillStyle = '#ffffff';
        const sp = Math.max(0, b.s - i * 0.04), def = ANIMS[S.anim.kind], ex = G.cx + S.anim.dir * def.ex * W, ey = def.ey * H;
        const gy = lerp(S.anim.from.y, ey, sp) - def.arc * H * 4 * sp * (1 - sp);
        ctx.beginPath(); ctx.arc(lerp(S.anim.from.x, ex, sp), gy, b.r * 0.8, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#f3f3f3'; ctx.strokeStyle = '#555'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(b.x, b.y, Math.max(1.5, b.r), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  // bate
  if (S.phase !== 'idle') {
    const bs = S.batStart ? clamp((now - S.batStart) / 140, 0, 1) : 0, ang = lerp(-1.05, -3.3, bs) ;
    const px = G.cx + 0.3 * U, py = G.plateY + 0.1 * U, len = 0.5 * U;
    ctx.strokeStyle = '#b9a98a'; ctx.lineWidth = Math.max(6, 0.025 * U); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + len * Math.cos(ang), py + len * Math.sin(ang)); ctx.stroke(); ctx.lineCap = 'butt';
  }
  ctx.restore();
  // destello del jonrón (no con reducir movimiento)
  if (S.phase === 'result' && S.lastOutcome?.result === 'jonron' && S.anim && !reducedMotion()) {
    const k = clamp((now - S.anim.start) / 200, 0, 1); if (k < 1) { ctx.fillStyle = `rgba(255,255,255,${0.22 * (1 - k)})`; ctx.fillRect(0, 0, W, H); }
  }
}

// --- Ciclo del lanzamiento --------------------------------------------------------------------------
function schedulePitch(delay, reuse = false) {
  const now = performance.now();
  if (!reuse) {
    S.pitch = S.mode === 'practice'
      ? { type: 'recta', mph: PRACTICE_MPH, flightMs: flightTimeMs(PRACTICE_MPH) }
      : pickPitch(S.rng, S.level);
  }
  S.t0 = now; S.rel = now + delay; S.ideal = S.rel + S.pitch.flightMs;
  S.phase = 'windup'; S.swung = false; S.anim = null; S.batStart = 0; S.frozenUntil = 0; S.released = false;
  clearResultUi();
}

function clearResultUi() {
  el.word.textContent = ''; el.sub.textContent = ''; el.result.dataset.kind = '';
  el.timing.classList.remove('on'); el.tword.textContent = '';
}

function startPractice() {
  S.mode = 'practice'; S.level = DERBY_LEVELS[0]; S.practiceIdx = 0;
  hideOverlay(); updateHud(); setHint(HINTS[0]);
  schedulePitch(FIRST_WINDUP_MS);
}

function startRound(n) {
  S.selected = n; S.level = DERBY_LEVELS[n - 1]; S.mode = 'round'; S.attempt += 1;
  S.round = createDerbyRound(S.level); S.rng = createRng(`derby-proto:N${n}:${S.attempt}`);
  hideOverlay(); setHint(null); updateHud();
  schedulePitch(FIRST_WINDUP_MS);
}

/** Juzga un toque con la marca de tiempo del evento (mismo reloj que performance.now), no con lo pintado. */
function swing(evTime) {
  if (S.swung || (S.phase !== 'windup' && S.phase !== 'flight')) return;
  if (evTime < S.rel || evTime > S.ideal + LATE_GRACE_MS) return; // en la preparación no cuenta; tras la gracia lo cobra el strike cantado
  resolve(evTime - S.ideal, evTime);
}

function resolve(err, evTime) {
  const now = performance.now(), pitch = S.pitch, out = swingOutcome(err, pitch, S.level);
  const contact = out.result !== 'abanicada' && out.result !== 'strike';
  const hitstop = contact && !reducedMotion() ? HITSTOP_MS : 0;
  S.swung = true; S.lastOutcome = out; S.lastEventTime = evTime;
  if (err !== null) S.batStart = now;
  const tAt = err === null ? 1 : clamp((evTime - S.rel) / pitch.flightMs, 0, 1);
  S.anim = {
    kind: out.result, type: pitch.type, start: now + hitstop, dir: err !== null && err < 0 ? -1 : 1,
    from: err === null ? null : ballPos(tAt, pitch.type),
  };
  const hr = out.result === 'jonron';
  S.frozenUntil = now + hitstop; S.phase = 'result';
  S.resultEnd = now + hitstop + (hr ? HR_RESULT_MS : RESULT_MS);
  if (hr && !reducedMotion()) S.shakeUntil = now + hitstop + 220;
  S.log.push({ mode: S.mode, pitchType: pitch.type, mph: pitch.mph, errorMs: err, result: out.result, distanceFt: out.distanceFt });
  if (S.mode === 'round') S.round = applySwing(S.round, out);
  if (hr && S.firstHrMs === null) { S.firstHrMs = evTime; S.firstHrWhere = S.mode; saveFirstHr(); }
  if (ac) { if (hr) sfx.homer(); else if (out.result === 'strike') sfx.mitt(); else if (out.result === 'abanicada') sfx.swish(); else { sfx.crack(); sfx.out(); } }
  showResult(out, err);
  if (S.mode === 'practice') practiceHint(out, err);
  updateHud();
}

function afterResult() {
  if (S.mode === 'practice') {
    S.practiceIdx += 1;
    if (S.practiceIdx >= PRACTICE_PITCHES) return showOverlay('ready');
    return schedulePitch(WINDUP_MS);
  }
  if (S.round.finished) return showOverlay('end');
  schedulePitch(WINDUP_MS);
}

// --- Interfaz --------------------------------------------------------------------------------------
const wordFor = (err, half) => (err < -half ? 'Temprano' : err > half ? 'Tarde' : '¡Perfecto!');
const RESULT_TEXT = { abanicada: '¡Abanicada!', foul: 'Foul', rolata: 'Rolata', elevado: 'Elevado', hit: 'Hit', strike: '¡Strike cantado!' };

function showResult(out, err) {
  el.result.dataset.kind = out.result;
  el.word.textContent = out.result === 'jonron' ? '¡JONRÓN!' : RESULT_TEXT[out.result];
  el.sub.textContent = out.result === 'jonron' ? `${out.distanceFt} pies` : '';
  if (err === null) return;
  const half = S.level.perfectWindowMs / 2, range = half + HIT_BAND_MS + CONTACT_BAND_MS + FOUL_BAND_MS;
  buildTrack(half, range);
  el.mark.style.left = `${50 + 50 * clamp(err / range, -1, 1)}%`;
  const w = wordFor(err, half);
  el.tword.textContent = w; el.tword.style.color = w === '¡Perfecto!' ? '#53cc55' : '#f5e525';
  el.timing.classList.add('on');
}

function buildTrack(half, range) {
  const bands = [[range, '#3a4152'], [half + HIT_BAND_MS + CONTACT_BAND_MS, '#556079'], [half + HIT_BAND_MS, '#7384a8'], [half, '#53cc55']];
  el.track.querySelectorAll('.band').forEach((n) => n.remove());
  for (const [w, color] of bands) {
    const d = document.createElement('div'); d.className = 'band';
    d.style.left = `${50 - 50 * (w / range)}%`; d.style.width = `${100 * (w / range)}%`; d.style.background = color;
    el.track.insertBefore(d, el.mark);
  }
}

function setHint(text) { el.bubble.hidden = !text; if (text) el.bubbleText.textContent = text; }
function practiceHint(out, err) {
  const i = S.practiceIdx; // lanzamiento que acaba de batearse (0..2)
  if (i >= PRACTICE_PITCHES - 1) return;
  // Indicación 3 ("¡Jonrón!…") SOLO tras un jonrón de verdad (corrección del Co-Director: antes salía
  // tras el 2.º toque aunque no fuera jonrón). Si no, la 2 tras un contacto, o la variante "Temprano".
  const half = S.level.perfectWindowMs / 2, missed = out.result === 'strike' || out.result === 'abanicada';
  if (i >= 1 && out.result === 'jonron') return setHint(HINTS[2]); // un concepto por vez (S-07): la 2 va primero
  if (missed) return setHint(HINTS[0]);
  if (err < -half) return setHint(HINT_EARLY);
  setHint(HINTS[1]);
}

function updateHud() {
  const practice = S.mode === 'practice';
  el.hud.dataset.practice = practice ? '1' : '0';
  el.notice.hidden = !practice;
  const hidden = S.mode === 'intro' || S.mode === 'select';
  el.hud.style.visibility = hidden ? 'hidden' : 'visible';
  if (practice || !S.round) return;
  const left = (S.level.outs ?? OUTS_PER_ROUND) - S.round.outs, total = S.level.outs ?? OUTS_PER_ROUND;
  el.outs.innerHTML = Array.from({ length: total }, (_, k) => `<span class="${k < left ? 'on' : 'off'}">${k < left ? '●' : '✕'}</span>`).join('');
  el.outs.setAttribute('aria-label', `Outs que quedan: ${left}`);
  el.goal.textContent = `${S.round.homeRuns} de ${S.level.goalHomeRuns} jonrones`;
}

function repertoire(level) { return pitchTable(level).map((e) => PITCH_TYPES[e.value].name).join(', '); }

function renderChips() {
  el.chips.innerHTML = '';
  for (const n of PITCHERS) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = PITCHER_LABEL[n];
    b.setAttribute('aria-pressed', String(n === S.selected));
    b.addEventListener('click', () => { S.selected = n; renderChips(); if (S.mode === 'ready' || S.mode === 'select') fillOverlayText(); });
    el.chips.append(b);
  }
}

function fillOverlayText() {
  const lv = DERBY_LEVELS[S.selected - 1];
  if (S.mode === 'ready' || S.mode === 'select') {
    el.ovText.textContent = `Lanzador ${PITCHER_LABEL[S.selected].split(' ')[0]}: ${repertoire(lv)}. Meta: ${lv.goalHomeRuns} jonrones antes de ${lv.outs} outs.`;
  }
}

function showOverlay(mode) {
  S.mode = mode; S.phase = 'idle'; updateHud(); setHint(null); clearResultUi();
  el.overlay.hidden = false; el.secondary.hidden = true; el.chips.hidden = false;
  if (mode === 'intro') {
    el.ovTitle.textContent = 'Derby de Jonrones'; el.ovText.textContent = 'Prototipo en gris del timing. Elige el lanzador de la ronda.';
    el.primary.textContent = '¡A practicar!'; el.primary.onclick = () => { audio(); startPractice(); };
  } else if (mode === 'ready') {
    el.ovTitle.textContent = 'Práctica lista'; fillOverlayText();
    el.primary.textContent = '¡A batear!'; el.primary.onclick = () => { audio(); startRound(S.selected); };
  } else if (mode === 'select') {
    el.ovTitle.textContent = 'Otro lanzador'; fillOverlayText();
    el.primary.textContent = '¡A batear!'; el.primary.onclick = () => { audio(); startRound(S.selected); };
  } else if (mode === 'end') {
    const r = S.round, passed = r.homeRuns >= S.level.goalHomeRuns;
    el.ovTitle.textContent = `${r.homeRuns} ${r.homeRuns === 1 ? 'jonrón' : 'jonrones'}`;
    el.ovText.textContent = r.homeRuns >= S.level.star3HomeRuns ? '¡Barrida! Nivel superado.' : passed ? '¡Nivel superado!' : `La meta era ${S.level.goalHomeRuns} jonrones. ¿Otra vez?`;
    el.chips.hidden = true; el.primary.textContent = 'Revancha'; el.primary.onclick = () => { audio(); startRound(S.selected); };
    el.secondary.hidden = false; el.secondary.textContent = 'Otro lanzador'; el.secondary.onclick = () => showOverlay('select');
  }
  if (mode !== 'end') renderChips();
  el.primary.focus({ preventScroll: true });
}
function hideOverlay() { el.overlay.hidden = true; }

// --- Entrada -----------------------------------------------------------------------------------------
app.addEventListener('pointerdown', (e) => {
  if (e.target.closest('#overlay, #debug, button')) return;
  audio(); swing(e.timeStamp);
});
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyD' && !e.repeat) { el.debug.hidden = !el.debug.hidden; return; }
  if (e.target.closest?.('.chip')) return;
  if (e.code === 'KeyR' && S.mode === 'end' && !el.overlay.hidden) { el.primary.click(); return; }
  if (e.code !== 'Space' && e.code !== 'Enter') return;
  e.preventDefault(); if (e.repeat) return;
  if (!el.overlay.hidden) { el.primary.click(); return; }
  audio(); swing(e.timeStamp);
});
window.addEventListener('keyup', (e) => { if (e.code === 'Space') e.preventDefault(); });
document.addEventListener('visibilitychange', () => {
  // Pausa o cambio de pestaña: el lanzamiento en curso se anula y se repite sin contar (caso límite del diseño).
  if (document.hidden) { if ((S.phase === 'windup' || S.phase === 'flight') && !S.swung) S.phase = 'paused'; }
  else if (S.phase === 'paused') schedulePitch(WINDUP_MS, true);
});

// --- Cronómetro hasta el primer jonrón (lo lee el Co-Director en localStorage) -----------------------
function saveFirstHr() {
  try {
    const prev = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    const entry = { firstHrMs: Math.round(S.firstHrMs), where: S.mode, at: new Date().toISOString() };
    const history = [...(prev?.history ?? []), entry].slice(-20);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...entry, history }));
  } catch { /* sin almacenamiento: no pasa nada */ }
}

// --- Bucle y HUD de depuración -------------------------------------------------------------------------
let lastFrame = performance.now(), fps = 0, lastDbg = 0;
function tick() {
  const now = performance.now();
  fps = lerp(fps, 1000 / Math.max(1, now - lastFrame), 0.1); lastFrame = now;
  if (S.phase === 'windup' && now >= S.rel && !S.released) { S.released = true; S.phase = 'flight'; if (ac) sfx.release(); }
  if (S.phase === 'flight' && !S.swung && now > S.ideal + LATE_GRACE_MS) resolve(null, now);
  if (S.phase === 'result' && now >= S.resultEnd) afterResult();
  if (now >= S.frozenUntil) draw(now);
  if (S.lastEventTime !== null) { S.latencyMs = performance.now() - S.lastEventTime; S.lastEventTime = null; }
  if (!el.debug.hidden && now - lastDbg > 120) { lastDbg = now; renderDebug(now); }
  requestAnimationFrame(tick);
}
function renderDebug(now) {
  const o = S.lastOutcome, p = S.pitch, fr = o ? { jonron: 'perfecta (jonrón)', hit: 'línea (hit)', rolata: 'contacto (rolata)', elevado: 'contacto (elevado)', foul: 'foul', abanicada: 'abanicada', strike: 'strike cantado' }[o.result] : '-';
  el.debug.textContent = [
    `lanzamiento: ${p ? `${p.type} ${p.mph.toFixed(1)} mph · vuelo ${Math.round(p.flightMs)} ms` : '-'}`,
    `ventana perfecta: ${S.level.perfectWindowMs} ms · modo: ${S.mode}`,
    `último error: ${o && o.timingErrorMs !== null ? `${o.timingErrorMs.toFixed(1)} ms` : '-'} · franja: ${fr}`,
    `latencia evento→cuadro: ${S.latencyMs === null ? '-' : `${S.latencyMs.toFixed(1)} ms`}`,
    `fps: ${Math.round(fps)}`,
    `primer jonrón: ${S.firstHrMs === null ? `${(now / 1000).toFixed(1)} s (corriendo)` : `${(S.firstHrMs / 1000).toFixed(2)} s (${S.firstHrWhere ?? S.log.find((l) => l.result === 'jonron')?.mode})`}`,
  ].join('\n');
}

// --- Gancho de prueba (SOLO del prototipo; lo usa qa/qa.mjs) -----------------------------------------------
window.__derby = {
  /** Instante ideal (reloj performance.now) del lanzamiento en curso que aún no se batea; null si no hay. */
  ideal() { return (S.phase === 'windup' || S.phase === 'flight') && !S.swung ? S.ideal : null; },
  release() { return S.rel; },
  ball() { return currentBall(performance.now()); },
  pitch() { return S.pitch; },
  level() { return S.level; },
  log: S.log,
  startPractice, startRound, showOverlay,
  state() {
    return { mode: S.mode, phase: S.phase, outs: S.round?.outs ?? null, homeRuns: S.round?.homeRuns ?? null,
      finished: S.round?.finished ?? null, practiceIdx: S.practiceIdx, firstHrMs: S.firstHrMs, overlay: !el.overlay.hidden };
  },
};

resize();
showOverlay('intro');
requestAnimationFrame(tick);
