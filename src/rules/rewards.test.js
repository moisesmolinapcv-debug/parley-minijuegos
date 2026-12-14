import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_REWARDS, demoRewardById, canRedeemDemoReward, buildDemoReceipt } from './rewards.js';

test('catálogo DEMO_REWARDS: todos marcados PREMIO DEMO con costos enteros positivos', () => {
  assert.ok(DEMO_REWARDS.length >= 4);
  for (const r of DEMO_REWARDS) {
    assert.equal(r.badge, 'PREMIO DEMO');
    assert.ok(Number.isInteger(r.costFichas) && r.costFichas > 0);
    assert.equal(demoRewardById(r.id), r);
  }
  assert.equal(demoRewardById('no-existe'), null);
});

test('canRedeemDemoReward valida saldo, pausa y existencia', () => {
  const r = DEMO_REWARDS[0]; // 400 fichas
  assert.equal(canRedeemDemoReward(null, { balance: 1000 }).reason, 'not-found');
  assert.equal(canRedeemDemoReward(r, { balance: 1000, paused: true }).reason, 'paused');
  const low = canRedeemDemoReward(r, { balance: 250 });
  assert.equal(low.ok, false);
  assert.equal(low.reason, 'insufficient-fichas');
  assert.equal(low.missing, 150);
  assert.equal(canRedeemDemoReward(r, { balance: 400 }).ok, true);
});

test('buildDemoReceipt genera comprobante determinista etiquetado PREMIO DEMO', () => {
  const r = DEMO_REWARDS[0];
  const rec = buildDemoReceipt(r, { nickname: 'Chamo', redeemedCount: 2 }, 1795700000000);
  assert.equal(rec.rewardId, r.id);
  assert.equal(rec.badge, 'PREMIO DEMO');
  assert.equal(rec.isDemo, true);
  assert.equal(rec.costFichas, r.costFichas);
  assert.equal(rec.nickname, 'Chamo');
  assert.ok(rec.receiptId.startsWith('DEMO-'));
  assert.throws(() => buildDemoReceipt(null), TypeError);
});
