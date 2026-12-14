import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from './logic.js';
import { derbyPayout } from '../../../rules/economy.js';

test('catálogo de 30 lanzadores: todos tienen nombre, equipo válido y frase', () => {
  assert.equal(L.PITCHERS.length, 30);
  for (let i = 1; i <= 30; i++) {
    const p = L.pitcherOf(i);
    assert.equal(p.level, i);
    assert.ok(p.name.length > 3);
    assert.ok(p.team?.id, `equipo válido en N${i}`);
    assert.ok(p.quote.length > 3);
  }
  assert.equal(L.newPitchInLevel(1), null);
  assert.equal(L.newPitchInLevel(6).id, 'cambio');
  assert.equal(L.newPitchInLevel(13).id, 'curva');
  assert.equal(L.newPitchInLevel(21).id, 'slider');
  assert.equal(L.newPitchInLevel(23).id, 'splitter');
});

test('misma semilla = misma secuencia de lanzamientos; huella SHA-256 verificable', () => {
  const seed = '0123456789abcdef';
  const r1 = L.newRoundRecord({ level: 13, seed });
  const r2 = L.newRoundRecord({ level: 13, seed });
  assert.equal(L.verifySeedCommit(seed, r1.commit), true);
  assert.equal(L.verifySeedCommit('fedcba9876543210', r1.commit), false);
  assert.deepEqual(L.view(r1).nextPitch, L.view(r2).nextPitch);

  const a1 = L.applySwingAction(r1, 0);
  const a2 = L.applySwingAction(r2, 0);
  assert.deepEqual(L.view(a1.record).nextPitch, L.view(a2.record).nextPitch);
  assert.equal(a1.events.isHr, true);
  assert.equal(a1.outcome.distanceFt, a2.outcome.distanceFt);
});

test('ronda completa hasta barrida (3★): pago, sobre determinista y persistencia', () => {
  const storage = L.safeStorage(null);
  let rec = L.newRoundRecord({ level: 1, seed: 'aabbccddeeff0011' });
  const cfg = L.levelConfig(1); // star3HomeRuns = 5
  for (let i = 0; i < cfg.star3HomeRuns; i++) {
    const res = L.applySwingAction(rec, i % 2 === 0 ? 5 : -8);
    rec = res.record;
  }
  L.saveRecord(storage, rec);
  const loaded = L.loadRecord(storage, 'normal');
  assert.deepEqual(loaded.swings, rec.swings);

  const v = L.view(loaded);
  assert.equal(v.over, true);
  assert.equal(v.sweep, true);
  assert.equal(v.stars, 3);
  assert.equal(v.canOpenEnvelope, true);

  const settled = L.settlement(loaded);
  assert.equal(settled.outcome, 'barrida');
  assert.equal(settled.payout, derbyPayout(rec.entry, cfg.star3HomeRuns, cfg));
  assert.equal(settled.passed, true);
  assert.equal(settled.log.length, 5);

  const opened = L.openRoundEnvelope(loaded);
  assert.equal(opened.record.envelopeOpened, true);
  assert.deepEqual(opened.reward, settled.envelope);
});

test('práctica guiada: 3 lanzamientos sin outs, sin liquidación ni fichas', () => {
  const storage = L.safeStorage(null);
  let rec = L.newPracticeRecord();
  rec = L.applySwingAction(rec, -120).record;
  rec = L.applySwingAction(rec, null).record;
  rec = L.applySwingAction(rec, 15).record;
  L.saveRecord(storage, rec);
  const loaded = L.loadRecord(storage, 'practice');
  const v = L.view(loaded);
  assert.equal(v.over, true);
  assert.equal(v.homeRuns, 1);
  assert.equal(v.outs, 0);
  const ps = L.practiceSettlement(loaded);
  assert.equal(ps.payout, 0);
  assert.equal(ps.xp, 0);
  assert.equal(ps.stars, 0);
  assert.throws(() => L.settlement(loaded), TypeError);
});

test('parseRecord descarta datos corruptos e ignora entrada manipulada', () => {
  const rec = L.newRoundRecord({ level: 6, seed: '1122334455667788' });
  const tampered = { ...rec, entry: 99999 };
  const parsed = L.parseRecord(JSON.stringify(tampered), 'normal');
  assert.equal(parsed.entry, L.entryFor(6));
  assert.equal(L.parseRecord('not-json', 'normal'), null);
  assert.equal(L.parseRecord({ ...rec, seed: 'bad' }, 'normal'), null);
  assert.equal(L.parseRecord({ ...rec, level: 99 }, 'normal'), null);
});

test('mapa de lanzadores, récords de distancia, probabilidades y textos limpios', () => {
  const storage = L.safeStorage(null);
  const b1 = L.saveBestDistance(storage, 1, 430);
  assert.equal(b1.isRecord, true);
  const b2 = L.saveBestDistance(storage, 1, 410);
  assert.equal(b2.isRecord, false);
  assert.equal(b2.best, 430);

  const states = L.levelStates({ level: 2, stars: { 1: 2 } }, L.loadBestDistances(storage));
  assert.equal(states[0].state, 'superado');
  assert.equal(states[0].bestFt, 430);
  assert.equal(states[1].state, 'actual');
  assert.equal(states[2].state, 'cerrado');

  const info = L.probabilityInfo(L.levelConfig(6), L.entryFor(6));
  assert.equal(info.mix.length, 2);
  assert.equal(info.stars.length, 3);
  assert.ok(info.envelopePrizes.length > 0);

  for (const out of ['barrida', 'superado', 'no-superado']) {
    const t = L.resultText(out, { pitcherName: 'Cheo', fichas: 20 }).toLowerCase();
    assert.ok(!t.includes('trampa') && !t.includes('casi') && !t.includes('intento'));
  }
});
