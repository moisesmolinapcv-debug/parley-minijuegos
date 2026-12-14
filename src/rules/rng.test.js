import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitmix64, seedFromString, childSeed, createRng, createChildRng, Rng, toSeed64 } from './rng.js';

// Chi-cuadrado simple contra una distribución uniforme.
function chiSquare(counts) {
  const total = counts.reduce((a, b) => a + b, 0);
  const expected = total / counts.length;
  return counts.reduce((s, c) => s + (c - expected) ** 2 / expected, 0);
}

test('SplitMix64(0): primeras salidas de referencia (las mismas que la skill procedural-gen)', () => {
  const sm = splitmix64(0n);
  assert.deepEqual([sm.next(), sm.next(), sm.next()], [0xe220a8397b1dcdafn, 0x6e789e6aa1b965f4n, 0x06c45d188009454fn]);
});

test('xoshiro128** desde el estado {1,2,3,4}: vector de referencia del algoritmo', () => {
  const r = Rng.fromState([1, 2, 3, 4]);
  assert.deepEqual(Array.from({ length: 6 }, () => r.nextU32()), [11520, 0, 5927040, 70819200, 2031721883, 1637235492]);
});

test('createRng("parley"): primeras salidas fijadas (si cambian, cambian TODAS las semillas)', () => {
  const r = createRng('parley');
  assert.deepEqual(Array.from({ length: 5 }, () => r.nextU32()), [3842336299, 3159005029, 3102579974, 3195770318, 1954399454]);
  const z = createRng(0);
  assert.deepEqual(Array.from({ length: 3 }, () => z.nextU32()), [3737715805, 2584255861, 2876756834]);
});

test('createRng("parley"): float, below y shuffle fijados', () => {
  const r = createRng('parley');
  assert.equal(r.nextFloat(), 0.8946136365496603);
  assert.equal(r.below(25), 24);
  assert.deepEqual(r.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), [2, 7, 6, 4, 3, 5, 1, 0, 9, 8]);
});

test('seedFromString es FNV-1a de 64 bits (vectores conocidos)', () => {
  assert.equal(seedFromString(''), 0xcbf29ce484222325n);
  assert.equal(seedFromString('a'), 0xaf63dc4c8601ec8cn);
  assert.equal(seedFromString('foobar'), 0x85944171f73967e8n);
});

test('misma semilla = misma secuencia; semillas distintas = secuencias distintas', () => {
  const a = createRng('semilla-1');
  const b = createRng('semilla-1');
  const c = createRng('semilla-2');
  const sa = Array.from({ length: 100 }, () => a.nextU32());
  assert.deepEqual(sa, Array.from({ length: 100 }, () => b.nextU32()));
  assert.notDeepEqual(sa, Array.from({ length: 100 }, () => c.nextU32()));
});

test('las semillas numéricas, BigInt y de texto se normalizan', () => {
  assert.equal(toSeed64(5), 5n);
  assert.equal(toSeed64(-1), (1n << 64n) - 1n);
  assert.equal(toSeed64('a'), 0xaf63dc4c8601ec8cn);
  assert.throws(() => toSeed64(1.5));
  assert.throws(() => toSeed64({}));
});

test('childSeed: depende solo de (semilla, etiqueta) y separa flujos', () => {
  assert.equal(childSeed('parley', 'mines'), childSeed('parley', 'mines'));
  assert.notEqual(childSeed('parley', 'mines'), childSeed('parley', 'towers'));
  assert.notEqual(childSeed('parley', 'mines'), childSeed('parley2', 'mines'));
  // Consumir tiradas de un flujo no altera otro flujo hijo.
  const before = createChildRng('parley', 'board').nextU32();
  const other = createChildRng('parley', 'player');
  for (let i = 0; i < 50; i++) other.nextU32();
  assert.equal(createChildRng('parley', 'board').nextU32(), before);
});

test('nextFloat está en [0, 1) y su media ≈ 0,5', () => {
  const r = createRng('float');
  let sum = 0;
  for (let i = 0; i < 100000; i++) {
    const x = r.nextFloat();
    assert.ok(x >= 0 && x < 1);
    sum += x;
  }
  assert.ok(Math.abs(sum / 100000 - 0.5) < 0.005);
});

test('below(n) sin sesgo de módulo: uniforme con n = 3, 7 y 25 (chi-cuadrado)', () => {
  // Valores críticos chi-cuadrado al 99,9 %: gl=2 → 13,8; gl=6 → 22,5; gl=24 → 51,2
  const critical = { 3: 13.8, 7: 22.5, 25: 51.2 };
  for (const n of [3, 7, 25]) {
    const r = createRng(`below-${n}`);
    const counts = new Array(n).fill(0);
    for (let i = 0; i < 70000; i++) counts[r.below(n)]++;
    assert.ok(chiSquare(counts) < critical[n], `below(${n}) no uniforme: χ² = ${chiSquare(counts)}`);
  }
});

test('below(n) rechaza correctamente con n enorme (donde el módulo ingenuo sesga mucho)', () => {
  // n = 3·2^30: el módulo ingenuo daría a la mitad inferior el doble de probabilidad.
  const n = 3 * 2 ** 30;
  const r = createRng('big');
  let low = 0;
  const trials = 60000;
  for (let i = 0; i < trials; i++) if (r.below(n) < n / 2) low++;
  assert.ok(Math.abs(low / trials - 0.5) < 0.01, `fracción baja = ${low / trials}`);
});

test('below valida su argumento', () => {
  const r = createRng(1);
  assert.equal(r.below(1), 0);
  assert.throws(() => r.below(0));
  assert.throws(() => r.below(2.5));
  assert.throws(() => r.below(2 ** 32 + 1));
});

test('shuffle (Fisher-Yates): las 6 permutaciones de 3 elementos son equiprobables', () => {
  const r = createRng('shuffle');
  const counts = new Map();
  for (let i = 0; i < 60000; i++) {
    const key = r.shuffle([0, 1, 2]).join('');
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  assert.equal(counts.size, 6);
  assert.ok(chiSquare([...counts.values()]) < 20.5); // gl=5, 99,9 %
});

test('sampleIndices devuelve k índices distintos y cada casilla sale con prob. k/n', () => {
  const r = createRng('sample');
  const counts = new Array(25).fill(0);
  for (let i = 0; i < 20000; i++) {
    const s = r.sampleIndices(25, 5);
    assert.equal(new Set(s).size, 5);
    for (const x of s) counts[x]++;
  }
  assert.ok(chiSquare(counts) < 51.2);
});

test('weightedPick con pesos enteros respeta las proporciones', () => {
  const r = createRng('weights');
  const table = [{ value: 'a', weight: 1 }, { value: 'b', weight: 3 }, { value: 'c', weight: 0 }, { value: 'd', weight: 6 }];
  const counts = { a: 0, b: 0, c: 0, d: 0 };
  for (let i = 0; i < 100000; i++) counts[r.weightedPick(table)]++;
  assert.equal(counts.c, 0);
  assert.ok(Math.abs(counts.a / 100000 - 0.1) < 0.005);
  assert.ok(Math.abs(counts.b / 100000 - 0.3) < 0.005);
  assert.ok(Math.abs(counts.d / 100000 - 0.6) < 0.005);
  assert.throws(() => r.weightedPick([{ value: 'x', weight: 0.5 }]));
  assert.throws(() => r.weightedPick([{ value: 'x', weight: 0 }]));
});

test('normal(): media y desviación correctas', () => {
  const r = createRng('normal');
  let s = 0;
  let s2 = 0;
  const n = 100000;
  for (let i = 0; i < n; i++) {
    const x = r.normal(10, 60);
    s += x;
    s2 += x * x;
  }
  const mean = s / n;
  const sd = Math.sqrt(s2 / n - mean * mean);
  assert.ok(Math.abs(mean - 10) < 1);
  assert.ok(Math.abs(sd - 60) < 0.6);
});

test('getState/fromState reanuda la secuencia exactamente', () => {
  const r = createRng('resume');
  for (let i = 0; i < 10; i++) r.nextU32();
  const copy = Rng.fromState(r.getState());
  assert.deepEqual(Array.from({ length: 5 }, () => r.nextU32()), Array.from({ length: 5 }, () => copy.nextU32()));
});

test('el estado nulo se corrige (xoshiro no admite 0,0,0,0)', () => {
  const r = Rng.fromState([0, 0, 0, 0]);
  const xs = Array.from({ length: 4 }, () => r.nextU32());
  assert.ok(xs.some((x) => x !== 0));
});
