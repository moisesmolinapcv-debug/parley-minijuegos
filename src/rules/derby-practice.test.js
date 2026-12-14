import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DERBY_PRACTICE, startPracticeDerby, currentPracticePitch, applyPracticeSwing, practiceResult, timingFeedback,
} from './derby-practice.js';

test('práctica del Derby: 3 lanzamientos lentos, gratis, sin outs y con aviso honesto', () => {
  assert.equal(DERBY_PRACTICE.pitches, 3);
  assert.equal(DERBY_PRACTICE.mph, 55);
  assert.equal(DERBY_PRACTICE.entry, 0);
  assert.equal(DERBY_PRACTICE.payout, 0);
  assert.equal(DERBY_PRACTICE.xp, 0);
  assert.equal(DERBY_PRACTICE.stars, 0);
  assert.throws(() => startPracticeDerby({ level: 1 }), TypeError);

  const s0 = startPracticeDerby();
  assert.equal(s0.kind, 'practice');
  assert.equal(s0.status, 'playing');
  assert.equal(s0.hint, DERBY_PRACTICE.hints.start);
  assert.equal(currentPracticePitch(s0).mph, 55);
  assert.equal(currentPracticePitch(s0).type, 'recta');
});

test('práctica del Derby: indicaciones de Gumersindo y sin outs aunque se falle', () => {
  let s = startPracticeDerby();
  s = applyPracticeSwing(s, -110); // temprano (fuera de ±90 ms)
  assert.equal(s.status, 'playing');
  assert.equal(s.hint, DERBY_PRACTICE.hints.early);
  assert.equal(s.homeRuns, 0);

  s = applyPracticeSwing(s, 120); // tarde
  assert.equal(s.status, 'playing');
  assert.equal(s.hint, DERBY_PRACTICE.hints.late);

  s = applyPracticeSwing(s, 10); // jonrón (dentro de ±90 ms)
  assert.equal(s.status, 'done');
  assert.equal(s.hint, DERBY_PRACTICE.hints.hr);
  assert.equal(s.homeRuns, 1);
  assert.ok(s.longestFt >= 360);
  assert.equal(currentPracticePitch(s), null);
  assert.throws(() => applyPracticeSwing(s, 0));

  const res = practiceResult(s);
  assert.equal(res.pitches, 3);
  assert.equal(res.homeRuns, 1);
  assert.equal(res.payout, 0);
  assert.equal(res.rankingPoints, 0);
  assert.equal(res.xp, 0);
  assert.equal(res.stars, 0);
});

test('práctica del Derby: sin batear (null) avanza y da indicación neutra', () => {
  let s = startPracticeDerby();
  s = applyPracticeSwing(s, null);
  assert.equal(s.swings[0].outcome.result, 'strike');
  assert.equal(s.hint, DERBY_PRACTICE.hints.afterTap);
  assert.equal(timingFeedback(null, 180).code, 'sin-swing');
  assert.equal(timingFeedback(0, 180).code, 'perfecto');
  assert.throws(() => practiceResult(s));
});
