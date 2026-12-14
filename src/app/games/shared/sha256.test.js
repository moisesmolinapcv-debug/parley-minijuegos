import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { sha256Hex, sha256HexSync } from './sha256.js';

const ref = (t) => createHash('sha256').update(t).digest('hex');

test('SHA-256 en JS puro coincide con el de Node (vacío, corto, 55/56/64 bytes, UTF-8)', () => {
  for (const t of ['', 'abc', '00112233aabbccdd', 'a'.repeat(55), 'a'.repeat(56), 'a'.repeat(64), 'a'.repeat(1000), 'pelota ñandú ✓']) {
    assert.equal(sha256HexSync(t), ref(t));
  }
});

test('sha256Hex (crypto.subtle) coincide con la referencia', async () => {
  assert.equal(await sha256Hex('00112233aabbccdd'), ref('00112233aabbccdd'));
});
