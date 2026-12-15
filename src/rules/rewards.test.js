import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_REWARDS, demoRewardById, canRedeemDemoReward, buildDemoReceipt } from './rewards.js';
import { ECONOMY } from './economy.js';

test('catálogo DEMO_REWARDS: todos marcados PREMIO DEMO y escalados sobre el saldo inicial (D-39)', () => {
  assert.ok(DEMO_REWARDS.length >= 4);
  assert.ok(DEMO_REWARDS[0].costFichas >= 1500 && DEMO_REWARDS[0].costFichas > ECONOMY.startingBalance);
  for (let i = 0; i < DEMO_REWARDS.length; i++) {
    const r = DEMO_REWARDS[i];
    assert.equal(r.badge, 'PREMIO DEMO');
    assert.ok(Number.isInteger(r.costFichas) && r.costFichas > 0);
    if (i > 0) assert.ok(r.costFichas > DEMO_REWARDS[i - 1].costFichas);
    assert.equal(demoRewardById(r.id), r);
  }
  assert.equal(demoRewardById('no-existe'), null);
});

test('canRedeemDemoReward valida saldo, pausa y existencia', () => {
  const r = DEMO_REWARDS[0]; // 1500 fichas
  assert.equal(canRedeemDemoReward(null, { balance: 2000 }).reason, 'not-found');
  assert.equal(canRedeemDemoReward(r, { balance: 2000, paused: true }).reason, 'paused');
  const low = canRedeemDemoReward(r, { balance: 1000 });
  assert.equal(low.ok, false);
  assert.equal(low.reason, 'insufficient-fichas');
  assert.equal(low.missing, r.costFichas - 1000);
  assert.equal(canRedeemDemoReward(r, { balance: r.costFichas }).ok, true);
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
