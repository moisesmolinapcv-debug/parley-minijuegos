import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { verifyFairness } from './fairness.js';
import { boardFromSeed } from '../app/games/zona-de-strike/logic.js';
import { towerFromSeed, levelConfig as sapCfg } from '../app/games/subida-al-palco/logic.js';
import { newRoundRecord as newDerby, view as derbyView } from '../app/games/derby-de-jonrones/logic.js';

const sha256 = (s) => createHash('sha256').update(s).digest('hex');

test('verifyFairness reconstruye exactamente Zona de Strike y valida huella SHA-256', () => {
  const seed = '0123456789abcdef';
  const commit = sha256(seed);
  const res = verifyFairness({ game: 'zona-de-strike', level: 10, seed, commit, hashHex: sha256 });
  assert.equal(res.ok, true);
  assert.equal(res.commitChecked, true);
  assert.equal(res.commitValid, true);
  assert.deepEqual(res.details.strikePositions, boardFromSeed(seed, res.details.strikes).strikes);

  const bad = verifyFairness({ game: 'zona-de-strike', level: 10, seed, commit: '0'.repeat(64), hashHex: sha256 });
  assert.equal(bad.ok, false);
  assert.equal(bad.commitValid, false);
});

test('verifyFairness reconstruye exactamente Subida al Palco', () => {
  const seed = 'aabbccddeeff0011';
  const res = verifyFairness({ game: 'subida-al-palco', level: 1, seed, commit: sha256(seed), hashHex: sha256 });
  assert.equal(res.ok, true);
  const tower = towerFromSeed(seed, sapCfg(1));
  assert.equal(res.details.trapRows.length, tower.rows.length);
  assert.deepEqual(res.details.trapRows[0].ushers, tower.rows[0].traps.map((c) => c + 1));
});

test('verifyFairness reconstruye exactamente la secuencia de Derby de Jonrones', () => {
  const seed = 'deadbeef12345678';
  const res = verifyFairness({ game: 'derby-de-jonrones', level: 13, seed, commit: sha256(seed), hashHex: sha256, derbyPreviewCount: 5 });
  assert.equal(res.ok, true);
  const firstPitch = derbyView(newDerby({ level: 13, seed })).nextPitch;
  assert.equal(res.details.pitches[0].type, firstPitch.type);
  assert.equal(res.details.pitches[0].mph, Number(firstPitch.mph.toFixed(1)));
});

test('verifyFairness rechaza juego, semilla o nivel inválidos', () => {
  assert.equal(verifyFairness({ game: 'otro', level: 1, seed: '0123456789abcdef' }).ok, false);
  assert.equal(verifyFairness({ game: 'zona-de-strike', level: 1, seed: 'corto' }).ok, false);
  assert.equal(verifyFairness({ game: 'zona-de-strike', level: 99, seed: '0123456789abcdef' }).ok, false);
});
