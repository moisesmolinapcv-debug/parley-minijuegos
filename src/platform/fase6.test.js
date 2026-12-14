import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { makePlatform } from './testkit.js';
import { rewardsUnlocked, unlockEverything } from './features.js';
import { verifyFairness } from '../rules/fairness.js';

const sha256 = (s) => createHash('sha256').update(s).digest('hex');

test('platform.ranking.board(): tabla simulada determinista con posición del jugador y autoexclusión', () => {
  const { platform } = makePlatform();
  platform.saveProfile({ nickname: 'Chamo', avatar: 'fanatica-gorra', team: 'cocuyos' });

  const b1 = platform.ranking.board();
  assert.equal(b1.isSimulated, true);
  assert.equal(b1.playerEntry.nickname, 'Chamo');
  assert.equal(b1.playerEntry.team, 'cocuyos');
  assert.equal(b1.playerEntry.points, 0);

  // Sumar premios de ronda sube el puesto en el ranking
  const ctx = platform.createGameContext('zona-de-strike');
  ctx.wallet.payout(2000);
  ctx.dispose();
  const b2 = platform.ranking.board();
  assert.equal(b2.playerEntry.points, 2000);
  assert.ok(b2.playerRank <= b1.playerRank);

  // Autoexclusión en ajustes oculta al jugador
  platform.updateSettings({ rankingOptOut: true });
  const b3 = platform.ranking.board();
  assert.equal(b3.optedOut, true);
  assert.equal(b3.playerEntry, null);
  assert.equal(rewardsUnlocked(platform.store.get()), true);
});

test('platform.rewards: catálogo, canje con billetera oficial, comprobante demo y evento reward:redeemed', () => {
  const { platform, typesOf } = makePlatform();
  const catalog = platform.rewards.catalog();
  assert.ok(catalog.length >= 4);
  const first = catalog[0]; // 400 fichas

  const before = platform.view().balance;
  const res = platform.rewards.redeem(first.id);
  assert.equal(res.ok, true);
  assert.equal(res.receipt.badge, 'PREMIO DEMO');
  assert.equal(res.balance, before - first.costFichas);
  assert.equal(platform.rewards.redeemed().length, 1);
  assert.equal(typesOf('reward:redeemed').length, 1);

  // Rechaza saldo insuficiente sin dejar negativo
  const expensive = catalog[catalog.length - 1]; // 4000 fichas
  const fail = platform.rewards.redeem(expensive.id);
  assert.equal(fail.ok, false);
  assert.equal(fail.reason, 'insufficient-fichas');
  assert.equal(platform.view().balance, before - first.costFichas);
});

test('platform.fairness: registra hasta 10 rondas verificables (vía API y round.end) y persiste', () => {
  const { platform, storage, clock } = makePlatform();
  const seed = '0123456789abcdef';
  const commit = sha256(seed);

  const ctx = platform.createGameContext('derby-de-jonrones');
  ctx.round.start();
  ctx.round.end({ level: 1, seed, commit, summary: '5 jonrones · ¡Barrida!' });
  ctx.dispose();

  const recent = platform.fairness.recent();
  assert.equal(recent.length, 1);
  assert.equal(recent[0].game, 'derby-de-jonrones');
  assert.equal(recent[0].seed, seed);
  assert.equal(recent[0].commit, commit);

  const v = verifyFairness({ ...recent[0], hashHex: sha256 });
  assert.equal(v.ok, true);
  assert.equal(v.commitValid, true);

  // Límite de 10 entradas más recientes
  for (let i = 0; i < 12; i++) {
    platform.fairness.record({
      game: 'zona-de-strike',
      level: 1,
      seed: i.toString(16).padStart(16, '0'),
      summary: `Ronda ${i}`,
    });
  }
  assert.equal(platform.fairness.recent().length, 10);

  // Persistencia tras recargar
  const raw = JSON.parse(storage.getItem('parley-mini-juegos'));
  assert.equal(raw.history.length, 10);
  const env2 = makePlatform({ storage, clock, adult: false, profile: false, unlockAll: false });
  assert.equal(env2.platform.fairness.recent().length, 10);
});

test('estado v2 previo sin rewards ni history se sanea sin pérdida de datos', () => {
  const { platform } = makePlatform({ unlockAll: false });
  const s = platform.store.get();
  assert.deepEqual(s.rewards, { redeemed: [] });
  assert.deepEqual(s.history, []);
  const draft = unlockEverything(structuredClone(s));
  assert.equal(rewardsUnlocked(draft), true);
});
