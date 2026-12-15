import test from 'node:test';
import assert from 'node:assert/strict';
import { busGain, ballPitch, PITCH_CAP_STEPS, createSynth, SOUND_BUSES } from './synth.js';

const settings = (over = {}) => ({ muteAll: false, volumes: { sfx: 50, ui: 50, crowd: 50 }, ...over });

test('volumen por bus: silencio general y volumen 0 dan 0; crece con el control', () => {
  assert.equal(busGain(settings({ muteAll: true }), 'sfx'), 0);
  assert.equal(busGain(settings({ volumes: { sfx: 0 } }), 'sfx'), 0);
  assert.ok(busGain(settings({ volumes: { sfx: 80 } }), 'sfx') > busGain(settings({ volumes: { sfx: 30 } }), 'sfx'));
  assert.ok(busGain(settings({ volumes: { sfx: 100 } }), 'sfx') <= 1);
  assert.equal(busGain(null, 'sfx'), 0);
});

test('el tono de la pelota sube con las seguidas y tiene tope', () => {
  assert.ok(ballPitch(2) > ballPitch(1));
  assert.ok(ballPitch(5) > ballPitch(3));
  assert.equal(ballPitch(PITCH_CAP_STEPS + 1), ballPitch(PITCH_CAP_STEPS + 20));
  assert.equal(ballPitch(1), ballPitch(0));
});

test('todos los sonidos van a un bus conocido', () => {
  for (const bus of Object.values(SOUND_BUSES)) assert.ok(['sfx', 'ui', 'crowd'].includes(bus));
});

test('el AudioContext no existe hasta el gesto del usuario y se cierra en dispose', () => {
  let created = 0; let closed = 0;
  const fake = () => { created++; return { state: 'running', close: () => { closed++; return Promise.resolve(); } }; };
  const s = createSynth({ getSettings: () => settings(), createContext: fake });
  assert.equal(created, 0);
  assert.equal(s.play('ball'), false); // sin gesto: no suena
  assert.equal(s.unlock(), true);
  assert.equal(s.unlock(), true);
  assert.equal(created, 1);
  s.dispose();
  assert.equal(closed, 1);
  assert.equal(s.unlock(), false);
  assert.equal(s.play('ball'), false);
});

test('createSynth admite buses, recetas personalizadas y vibrato', () => {
  const oscs = [];
  const fakeParam = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const fakeNode = () => ({ connect(dest) { return dest; }, start() {}, stop() {} });
  const fakeCtx = () => ({
    state: 'running',
    currentTime: 0,
    destination: {},
    createGain: () => ({ ...fakeNode(), gain: fakeParam() }),
    createOscillator: () => { const o = { ...fakeNode(), type: 'sine', frequency: fakeParam() }; oscs.push(o); return o; },
    close: () => Promise.resolve(),
  });
  const s = createSynth({
    getSettings: () => settings(),
    createContext: fakeCtx,
    buses: { whistle: 'sfx' },
    recipes: ({ tone }) => ({
      whistle(out) { tone(out, { f0: 2500, f1: 2100, dur: 0.2, peak: 0.4, vibrato: 90 }); },
    }),
  });
  s.unlock();
  assert.equal(s.play('whistle'), true);
  assert.equal(s.play('ball'), false);
  assert.equal(oscs.length, 2); // oscilador principal + LFO de vibrato
  s.dispose();
});

test('BUG-17: crowd usa loop=true y buffer de ruido >= 1.5s para no cortarse a los 0.6s', () => {
  const buffers = [];
  const sources = [];
  const fakeParam = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const fakeNode = () => ({ connect(dest) { return dest; }, start() {}, stop() {} });
  const fakeCtx = () => ({
    state: 'running',
    currentTime: 0,
    sampleRate: 48000,
    destination: {},
    createBuffer: (ch, len, sr) => {
      const data = new Float32Array(len);
      const buf = { numberOfChannels: ch, length: len, sampleRate: sr, getChannelData: () => data };
      buffers.push(buf);
      return buf;
    },
    createBufferSource: () => {
      const src = { ...fakeNode(), buffer: null, loop: false, stopAt: null, stop(t) { this.stopAt = t; } };
      sources.push(src);
      return src;
    },
    createBiquadFilter: () => ({ ...fakeNode(), type: 'lowpass', Q: fakeParam(), frequency: fakeParam() }),
    createGain: () => ({ ...fakeNode(), gain: fakeParam() }),
    close: () => Promise.resolve(),
  });
  const s = createSynth({ getSettings: () => settings(), createContext: fakeCtx });
  s.unlock();
  assert.equal(s.play('crowd'), true);
  assert.equal(buffers.length, 1);
  assert.ok(buffers[0].length >= 48000 * 1.5, `buffer len ${buffers[0].length} < 1.5s`);
  assert.equal(sources.length, 1);
  assert.equal(sources[0].loop, true);
  assert.ok(sources[0].stopAt >= 1.4);
  s.dispose();
});
