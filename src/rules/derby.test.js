import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from './rng.js';
import {
  PITCH_TYPES, flightTimeMs, pickPitch, pitchTable, swingOutcome, starsForHomeRuns, createDerbyRound,
  applySwing, normalCdf, homeRunProbability, reachHomeRunsProbability, HIT_BAND_MS, CONTACT_BAND_MS,
  FOUL_BAND_MS, OUTS_PER_ROUND, showSweetSpotFlash,
} from './derby.js';
import { DERBY_LEVELS } from './levels.js';

const L1 = DERBY_LEVELS[0];
const L30 = DERBY_LEVELS[29];
const recta = { type: 'recta', mph: 75 };

test('ventana perfecta: |error| ≤ ventana/2 es JONRÓN; justo fuera ya no', () => {
  const half = L1.perfectWindowMs / 2;
  assert.equal(swingOutcome(0, recta, L1).result, 'jonron');
  assert.equal(swingOutcome(half, recta, L1).result, 'jonron');
  assert.equal(swingOutcome(-half, recta, L1).result, 'jonron');
  assert.equal(swingOutcome(half + 0.01, recta, L1).result, 'hit');
});

test('bandas de resultado: hit, rolata (adelantado), elevado (tarde), foul, abanicada y strike', () => {
  const half = L30.perfectWindowMs / 2;
  const p = { type: 'recta', mph: 99 };
  assert.equal(swingOutcome(half + HIT_BAND_MS, p, L30).result, 'hit');
  assert.equal(swingOutcome(-(half + HIT_BAND_MS + 1), p, L30).result, 'rolata');
  assert.equal(swingOutcome(half + HIT_BAND_MS + 1, p, L30).result, 'elevado');
  assert.equal(swingOutcome(half + HIT_BAND_MS + CONTACT_BAND_MS + 1, p, L30).result, 'foul');
  assert.equal(swingOutcome(-(half + HIT_BAND_MS + CONTACT_BAND_MS + FOUL_BAND_MS), p, L30).result, 'foul');
  assert.equal(swingOutcome(half + HIT_BAND_MS + CONTACT_BAND_MS + FOUL_BAND_MS + 0.01, p, L30).result, 'abanicada');
  assert.equal(swingOutcome(-500, p, L30).result, 'abanicada');
  const whiff = swingOutcome(400, p, L30);
  assert.equal(whiff.isOut, true);
  assert.equal(whiff.distanceFt, 0);
  const none = swingOutcome(null, p, L30);
  assert.equal(none.result, 'strike');
  assert.equal(none.isOut, true);
});

test('el modelo es determinista y solo depende del error, el lanzamiento y el nivel', () => {
  for (const e of [-200, -61, -30, 0, 12.5, 59, 90, 160]) {
    assert.deepEqual(swingOutcome(e, recta, L1), swingOutcome(e, recta, L1));
  }
});

test('distancias: el jonrón centrado y rápido va más lejos; rangos publicados', () => {
  const centered = swingOutcome(0, { type: 'recta', mph: 100 }, L30).distanceFt;
  const edge = swingOutcome(L30.perfectWindowMs / 2, { type: 'recta', mph: 100 }, L30).distanceFt;
  const slow = swingOutcome(0, { type: 'recta', mph: 70 }, L1).distanceFt;
  assert.equal(centered, 505);
  assert.equal(edge, 405);
  assert.equal(slow, 460);
  assert.ok(centered > edge && centered > slow);
  for (let e = -300; e <= 300; e += 0.5) {
    const o = swingOutcome(e, recta, L1);
    const d = o.distanceFt;
    if (o.result === 'jonron') assert.ok(d >= 360 && d <= 505);
    if (o.result === 'hit') assert.ok(d >= 210 && d <= 340);
    if (o.result === 'rolata') assert.ok(d >= 50 && d <= 120);
    if (o.result === 'elevado') assert.ok(d >= 160 && d <= 290);
    if (o.result === 'foul' || o.result === 'abanicada') assert.equal(d, 0);
    assert.equal(o.isOut, o.result !== 'jonron');
  }
});

test('tipos de lanzamiento: los lentos se adelantan (sesgo negativo publicado)', () => {
  assert.equal(PITCH_TYPES.recta.perceptualBiasMs, 0);
  for (const t of ['cambio', 'curva', 'slider', 'splitter']) {
    assert.ok(PITCH_TYPES[t].mphOffset < 0);
    assert.ok(PITCH_TYPES[t].perceptualBiasMs < 0);
    assert.ok(PITCH_TYPES[t].cue.length > 0);
  }
});

test('tiempo de vuelo: 75 mph ≈ 491 ms; 100 mph ≈ 368 ms', () => {
  assert.ok(Math.abs(flightTimeMs(75) - 490.9) < 0.1);
  assert.ok(Math.abs(flightTimeMs(100) - 368.2) < 0.1);
});

test('pickPitch: tabla publicada, rango de velocidad y determinismo', () => {
  assert.deepEqual(pitchTable(L1), [{ value: 'recta', weight: 100 }]);
  const a = createRng('pitches');
  const b = createRng('pitches');
  const counts = { recta: 0, cambio: 0, curva: 0, slider: 0, splitter: 0 };
  for (let i = 0; i < 50000; i++) {
    const p = pickPitch(a, L30);
    assert.deepEqual(p, pickPitch(b, L30));
    counts[p.type]++;
    const base = p.mph - PITCH_TYPES[p.type].mphOffset;
    assert.ok(base >= L30.mphRange[0] - 1e-9 && base <= L30.mphRange[1] + 1e-9);
  }
  const total = Object.values(L30.pitchMix).reduce((s, w) => s + w, 0);
  for (const [t, w] of Object.entries(L30.pitchMix)) assert.ok(Math.abs(counts[t] / 50000 - w / total) < 0.01);
});

test('ronda: 4 outs terminan la ronda (D-37); los jonrones no son out; racha y puntaje', () => {
  assert.equal(OUTS_PER_ROUND, 4);
  assert.equal(L1.outs, 4);
  let s = createDerbyRound(L1);
  const hr = swingOutcome(0, recta, L1);
  const out = swingOutcome(200, recta, L1);
  s = applySwing(s, hr);
  s = applySwing(s, hr);
  assert.equal(s.homeRuns, 2);
  assert.equal(s.streak, 2);
  assert.equal(s.score, 2 * hr.distanceFt + 50);
  for (let i = 0; i < OUTS_PER_ROUND - 1; i++) s = applySwing(s, out);
  assert.equal(s.finished, false);
  s = applySwing(s, out);
  assert.equal(s.finished, true);
  assert.equal(s.outs, OUTS_PER_ROUND);
  assert.equal(s.streak, 0);
  assert.throws(() => applySwing(s, hr));
  assert.equal(showSweetSpotFlash(1, false), true);
  assert.equal(showSweetSpotFlash(2, true), true);
  assert.equal(showSweetSpotFlash(2, false), false);
});

test('ronda: al llegar a 3★ termina ("barrida") y las estrellas siguen la tabla', () => {
  let s = createDerbyRound(L1);
  const hr = swingOutcome(0, recta, L1);
  for (let i = 0; i < L1.star3HomeRuns; i++) s = applySwing(s, hr);
  assert.equal(s.finished, true);
  assert.equal(s.stars, 3);
  assert.equal(starsForHomeRuns(L1.goalHomeRuns - 1, L1), 0);
  assert.equal(starsForHomeRuns(L1.goalHomeRuns, L1), 1);
  assert.equal(starsForHomeRuns(L1.star2HomeRuns, L1), 2);
});

test('normalCdf con valores conocidos', () => {
  assert.ok(Math.abs(normalCdf(0) - 0.5) < 1e-7);
  assert.ok(Math.abs(normalCdf(1.959964) - 0.975) < 1e-6);
  assert.ok(Math.abs(normalCdf(-1) - 0.1586553) < 1e-6);
});

test('homeRunProbability y binomial negativa', () => {
  // σ = 60, ventana ±60 → P = 2Φ(1) − 1
  assert.ok(Math.abs(homeRunProbability(0, 60, { perfectWindowMs: 120 }) - 0.6826895) < 1e-6);
  // q = 0,5, N = 5, 10 outs → 1 − P(Bin(14, 0,5) ≤ 4) = 1 − 1471/16384
  assert.ok(Math.abs(reachHomeRunsProbability(0.5, 5, 10) - (1 - 1471 / 16384)) < 1e-12);
  assert.equal(reachHomeRunsProbability(0.3, 0, 10), 1);
  assert.equal(reachHomeRunsProbability(0, 3, 10), 0);
});

test('Monte Carlo pequeño = binomial negativa (el modelo de ronda es el analizado)', () => {
  const rng = createRng('derby-mc');
  const q = 0.4;
  const N = 4;
  let pass = 0;
  const n = 40000;
  for (let i = 0; i < n; i++) {
    let s = createDerbyRound({ ...L1, star3HomeRuns: 99 });
    while (!s.finished) s = applySwing(s, rng.nextFloat() < q ? { isOut: false, distanceFt: 400 } : { isOut: true, distanceFt: 0 });
    if (s.homeRuns >= N) pass++;
  }
  assert.ok(Math.abs(pass / n - reachHomeRunsProbability(q, N, OUTS_PER_ROUND)) < 0.01);
});
