import test from 'node:test';
import assert from 'node:assert/strict';
import { DERBY_LEVELS } from './levels.js';
import { createDerbyRound, applySwing, swingOutcome, flightTimeMs } from './derby.js';
import { entryCost, derbyPayout, ECONOMY, ENVELOPE_DUPLICATE_XP } from './economy.js';
import { startPracticeDerby, applyPracticeSwing } from './derby-practice.js';
import { derbyStarsReached, derbyEnvelopeReward, derbyRoundResult } from './derby-result.js';

const pitch72 = { type: 'recta', mph: 72, flightMs: flightTimeMs(72) };

function finishRound(levelCfg, errors) {
  let r = createDerbyRound(levelCfg);
  for (const e of errors) {
    if (r.finished) break;
    r = applySwing(r, swingOutcome(e, pitch72, levelCfg));
  }
  return r;
}

test('derbyStarsReached: 0–3 estrellas según metas del nivel en los 30 niveles', () => {
  for (const cfg of DERBY_LEVELS) {
    assert.equal(derbyStarsReached(cfg, 0), 0);
    assert.equal(derbyStarsReached(cfg, cfg.goalHomeRuns - 1), 0);
    assert.equal(derbyStarsReached(cfg, cfg.goalHomeRuns), 1);
    assert.equal(derbyStarsReached(cfg, cfg.star2HomeRuns), 2);
    assert.equal(derbyStarsReached(cfg, cfg.star3HomeRuns), 3);
  }
});

test('derbyRoundResult: barrida (3★), pago exacto, sobre determinista y detalle en ms', () => {
  const cfg = DERBY_LEVELS[0]; // N1: goal=3, star2=5, star3=6, envelopeScore=1000
  const entry = entryCost(cfg);
  const errors = [0, -10, 15, -5, 20, -10]; // 6 HR seguidos → barrida + score ≥ 1000
  const round = finishRound(cfg, errors);
  assert.equal(round.finished, true);

  const res1 = derbyRoundResult(cfg, round, entry, { seed: 'deadbeef01234567', swingErrors: errors });
  const res2 = derbyRoundResult(cfg, round, entry, { seed: 'deadbeef01234567', swingErrors: errors });
  assert.deepEqual(res1, res2); // determinista

  assert.equal(res1.stars, 3);
  assert.equal(res1.passed, true);
  assert.equal(res1.sweep, true);
  assert.equal(res1.payout, derbyPayout(entry, cfg.star3HomeRuns, cfg));
  assert.equal(res1.xp, ECONOMY.xp.perAttempt + ECONOMY.xp.perPass);
  assert.equal(res1.envelopeEarned, true);
  assert.ok(res1.envelope);
  assert.equal(res1.rankingPoints, res1.payout + res1.envelope.fichas);
  assert.equal(res1.detail.homeRuns, cfg.star3HomeRuns);
  assert.equal(res1.detail.bestStreak, cfg.star3HomeRuns);
  assert.equal(res1.detail.meanAbsErrorMs, 10); // (0+10+15+5+20+10)/6 = 10
});

test('derbyRoundResult: 4 outs sin meta → 0★, no superado, 0 fichas, solo XP por intento', () => {
  const cfg = DERBY_LEVELS[0];
  const entry = entryCost(cfg);
  const errors = [null, 200, -250, 300];
  const round = finishRound(cfg, errors);
  const res = derbyRoundResult(cfg, round, entry, { seed: '0011223344556677', swingErrors: errors });
  assert.equal(res.stars, 0);
  assert.equal(res.passed, false);
  assert.equal(res.sweep, false);
  assert.equal(res.payout, 0);
  assert.equal(res.envelopeEarned, false);
  assert.equal(res.envelope, null);
  assert.equal(res.xp, ECONOMY.xp.perAttempt);
  assert.equal(res.detail.outs, 4);
  assert.equal(res.detail.meanAbsErrorMs, 250);
});

test('derbyEnvelopeReward: cosmético duplicado se convierte en ENVELOPE_DUPLICATE_XP', () => {
  const cfg = DERBY_LEVELS[0];
  const entry = entryCost(cfg);
  // Buscar determinísticamente una semilla cuyo sobre entregue un cosmético
  let found = null;
  for (let i = 0; i < 500; i++) {
    const seed = `seed-cosmetic-${i}`;
    const env = derbyEnvelopeReward(cfg.envelopeScore, cfg, entry, seed);
    if (env?.prize.type === 'cosmetic') { found = { seed, env }; break; }
  }
  assert.ok(found, 'debe existir una semilla con cosmético');
  assert.equal(found.env.duplicate, false);
  assert.ok(found.env.cosmetic?.id);
  const dup = derbyEnvelopeReward(cfg.envelopeScore, cfg, entry, found.seed, { ownedCosmetics: [found.env.cosmetic.id] });
  assert.equal(dup.duplicate, true);
  assert.equal(dup.cosmetic, null);
  assert.equal(dup.xp, ENVELOPE_DUPLICATE_XP);
});

test('derbyRoundResult rechaza práctica, ronda sin terminar y nivel equivocado', () => {
  const cfg = DERBY_LEVELS[0];
  let p = startPracticeDerby();
  p = applyPracticeSwing(p, 0);
  p = applyPracticeSwing(p, 0);
  p = applyPracticeSwing(p, 0);
  assert.throws(() => derbyRoundResult(cfg, p, 20), TypeError);
  assert.throws(() => derbyRoundResult(cfg, createDerbyRound(cfg), 20));
  const r2 = finishRound(DERBY_LEVELS[1], [null, null, null, null, null]);
  assert.throws(() => derbyRoundResult(cfg, r2, 20), RangeError);
});
