import test from 'node:test';
import assert from 'node:assert/strict';
import { newSeed, isSeed, COMMIT_RE, safeStorage } from './utils.js';

test('newSeed genera 16 hex válidos y distintos; isSeed valida el formato', () => {
  const a = newSeed();
  const b = newSeed();
  assert.equal(isSeed(a), true);
  assert.equal(isSeed(b), true);
  assert.notEqual(a, b);
  assert.equal(isSeed('short'), false);
  assert.equal(isSeed('00112233AABBCCDD'), false);
  assert.equal(isSeed(null), false);
  assert.equal(COMMIT_RE.test('a'.repeat(64)), true);
  assert.equal(COMMIT_RE.test('a'.repeat(63)), false);
});

test('safeStorage funciona en memoria cuando el almacenamiento subyacente falta o falla', () => {
  const broken = {
    getItem() { throw new Error('denied'); },
    setItem() { throw new Error('quota'); },
    removeItem() { throw new Error('denied'); },
  };
  const s = safeStorage(broken);
  assert.equal(s.getItem('k'), null);
  s.setItem('k', 42);
  assert.equal(s.getItem('k'), '42');
  s.removeItem('k');
  assert.equal(s.getItem('k'), null);
});
