import test from 'node:test';
import assert from 'node:assert/strict';
import {
  newSeed, newRoundRecord, newPracticeRecord, view, applyTap, applyCashout, settlement, practiceSettlement,
  boardFromSeed, parseRecord, saveRecord, loadRecord, clearRecord, safeStorage, levelStates, totalStars,
  resultText, probabilityRows, nextStar, entryFor, levelConfig, STORAGE_KEYS, hasSecuredTarget,
} from './logic.js';
import { minesPayout } from '../../../rules/economy.js';
import { MINES_LEVELS } from '../../../rules/levels.js';

const memStorage = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m };
};
const SEED = '00112233aabbccdd';
const fresh = (level = 2, seed = SEED) => newRoundRecord({ level, seed });
const safeCells = (record) => {
  const b = boardFromSeed(record.seed, levelConfig(record.level).strikes);
  return [...Array(25).keys()].filter((c) => !b.isStrike[c]);
};
const strikeCell = (record) => boardFromSeed(record.seed, levelConfig(record.level).strikes).strikes[0];
const tapN = (rec, n) => safeCells(rec).slice(0, n).reduce((r, c) => applyTap(r, c).record, rec);

test('la semilla es de 16 hex y distinta cada vez', () => {
  const a = newSeed(); const b = newSeed();
  assert.match(a, /^[0-9a-f]{16}$/);
  assert.notEqual(a, b);
});

test('el tablero sale solo de la semilla (misma semilla = mismo tablero)', () => {
  assert.deepEqual(boardFromSeed(SEED, 2).strikes, boardFromSeed(SEED, 2).strikes);
  assert.notDeepEqual(boardFromSeed(SEED, 5).strikes, boardFromSeed('ffeeddccbbaa9988', 5).strikes);
});

test('meta asegurada: goalJustReached salta en el MISMO toque que alcanza la meta (y solo en ese)', () => {
  const cfg = levelConfig(2); // meta 4
  let rec = fresh(2);
  const cells = safeCells(rec);
  const flags = [];
  for (let i = 0; i < cfg.goalPicks + 2; i++) {
    const r = applyTap(rec, cells[i]);
    flags.push(r.events.goalJustReached);
    rec = r.record;
  }
  assert.deepEqual(flags, flags.map((_, i) => i === cfg.goalPicks - 1));
  assert.equal(view(rec).stars >= 1, true);
});

test('estrellas por alcance: 2★ y 3★ se anuncian en el toque que las alcanza', () => {
  const cfg = levelConfig(2);
  let rec = fresh(2);
  const seen = {};
  for (const c of safeCells(rec).slice(0, cfg.star3Picks)) {
    const r = applyTap(rec, c); rec = r.record;
    if (r.events.starJustReached) seen[r.events.starJustReached] = r.events.picks;
  }
  assert.equal(seen[2], cfg.star2Picks);
  assert.equal(seen[3], cfg.star3Picks);
});

test('ponche antes de la meta: no pasa el nivel, 0 fichas, 0 estrellas', () => {
  const rec = applyTap(fresh(2), strikeCell(fresh(2))).record;
  const s = settlement(rec);
  assert.equal(s.outcome, 'ponche');
  assert.equal(s.passed, false);
  assert.equal(s.stars, 0);
  assert.equal(s.payout, 0);
});

test('D-36 ponche DESPUÉS de la meta: N1 conserva nivel y estrellas; N2+ exige cobrar', () => {
  // N1 tiene Meta Asegurada
  assert.equal(hasSecuredTarget(1), true);
  const cfg1 = levelConfig(1);
  let r1 = tapN(fresh(1), cfg1.goalPicks);
  r1 = applyTap(r1, strikeCell(r1)).record;
  const s1 = settlement(r1);
  assert.equal(s1.outcome, 'ponche-tras-meta');
  assert.equal(s1.passed, true);
  assert.equal(s1.stars, 1);
  assert.equal(s1.payout, 0);
  assert.equal(s1.busted, true);

  // N2+ exige cobrar en o sobre la meta
  assert.equal(hasSecuredTarget(2), false);
  const cfg2 = levelConfig(2);
  let r2 = tapN(fresh(2), cfg2.goalPicks);
  r2 = applyTap(r2, strikeCell(r2)).record;
  const s2 = settlement(r2);
  assert.equal(s2.outcome, 'ponche');
  assert.equal(s2.passed, false);
  assert.equal(s2.stars, 0);
  assert.equal(s2.payout, 0);
  assert.equal(view(r2).stars, 0);
});

test('cobro: el premio sale de minesPayout y la entrada del nivel', () => {
  const rec = applyCashout(tapN(fresh(2), 3));
  const s = settlement(rec);
  assert.equal(s.payout, minesPayout(entryFor(2), 3, levelConfig(2).strikes));
  assert.equal(s.passed, false);
  assert.equal(s.outcome, 'cobro-antes');
  const rec2 = applyCashout(tapN(fresh(2), levelConfig(2).goalPicks));
  assert.equal(settlement(rec2).outcome, 'cobro-superado');
});

test('no se puede cobrar sin pelotas ni tocar después de terminar ni repetir casilla', () => {
  assert.throws(() => applyCashout(fresh(2)));
  const done = applyCashout(tapN(fresh(2), 1));
  assert.throws(() => applyTap(done, safeCells(done)[5]));
  const one = tapN(fresh(2), 1);
  assert.throws(() => applyTap(one, one.taps[0]));
});

test('guardado y recuperación: tras "recargar" el tablero es idéntico y no se regenera', () => {
  const st = memStorage();
  const rec = tapN({ ...fresh(2), charged: true, savedStars: 0 }, 2);
  saveRecord(st, rec);
  const back = loadRecord(st, 'normal');
  assert.deepEqual(back, rec);
  assert.deepEqual(boardFromSeed(back.seed, 1).strikes, boardFromSeed(rec.seed, 1).strikes);
  const v1 = view(rec); const v2 = view(back);
  assert.deepEqual([...v2.revealed], [...v1.revealed]);
  assert.equal(v2.cashNow, v1.cashNow);
  // seguir jugando desde el registro recuperado llega al mismo ponche
  const cfg = levelConfig(2);
  const end = applyTap(back, strikeCell(back)).record;
  assert.deepEqual(boardFromSeed(end.seed, cfg.strikes).strikes, boardFromSeed(rec.seed, cfg.strikes).strikes);
  assert.deepEqual(view(end).strikeCells, boardFromSeed(rec.seed, cfg.strikes).strikes);
  clearRecord(st, 'normal');
  assert.equal(loadRecord(st, 'normal'), null);
});

test('guardado: datos corruptos o manipulados no sirven; la entrada guardada se ignora', () => {
  assert.equal(parseRecord('no es json', 'normal'), null);
  assert.equal(parseRecord('{}', 'normal'), null);
  const rec = fresh(2);
  assert.equal(parseRecord({ ...rec, seed: 'zz' }, 'normal'), null);
  assert.equal(parseRecord({ ...rec, level: 99 }, 'normal'), null);
  assert.equal(parseRecord({ ...rec, taps: [3, 3] }, 'normal'), null);
  assert.equal(parseRecord({ ...rec, taps: [30] }, 'normal'), null);
  assert.equal(parseRecord({ ...rec, kind: 'practice' }, 'normal'), null);
  assert.equal(parseRecord({ ...rec, entry: 1 }, 'normal').entry, entryFor(2));
  // toque tras el ponche = historial imposible
  const bust = applyTap(rec, strikeCell(rec)).record;
  assert.equal(parseRecord({ ...bust, taps: [...bust.taps, safeCells(rec)[0]] }, 'normal'), null);
});

test('safeStorage juega en memoria si localStorage falla', () => {
  const broken = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } };
  const s = safeStorage(broken);
  s.setItem('a', '1');
  assert.equal(s.getItem('a'), '1');
  s.removeItem('a');
  assert.equal(s.getItem('a'), null);
});

// --- Práctica ------------------------------------------------------------------------------------------

test('práctica: los 3 primeros toques SIEMPRE son pelota, con cualquier semilla y cualquier orden', () => {
  for (let s = 0; s < 200; s++) {
    const seed = (s * 7919 + 12345).toString(16).padStart(16, '0');
    const order = [...Array(25).keys()].sort((a, b) => ((a * 13 + s) % 25) - ((b * 13 + s) % 25));
    let rec = newPracticeRecord({ seed });
    for (let i = 0; i < 3; i++) {
      const r = applyTap(rec, order[i]);
      assert.equal(r.events.strike, false, `semilla ${seed}, toque ${i + 1}`);
      rec = r.record;
    }
    assert.equal(view(rec).goalReached, true);
  }
});

test('práctica: no cobra, no paga, no da XP ni estrellas y no admite liquidación con fichas', () => {
  let rec = newPracticeRecord({ seed: SEED });
  assert.equal(rec.entry, undefined);
  for (const c of [0, 1, 2]) rec = applyTap(rec, c).record;
  const v = view(rec);
  assert.equal(v.cashNow, minesPayout(entryFor(1), 3, 1)); // "fichas de práctica": se enseñan, no se pagan
  rec = applyCashout(rec);
  const p = practiceSettlement(rec);
  assert.equal(p.payout, 0);
  assert.equal(p.xp, 0);
  assert.equal(p.stars, 0);
  assert.equal(p.rankingPoints, 0);
  assert.equal(p.goalReached, true);
  assert.ok(Number.isInteger(p.strikeCell)); // al terminar se ve dónde estaba el ponche
  assert.throws(() => settlement(rec), /práctica/);
});

test('práctica: ponche después de la meta se revela y se guarda/recupera igual', () => {
  const st = memStorage();
  let rec = newPracticeRecord({ seed: 'abcdefabcdefabcd' });
  for (const c of [0, 1, 2]) rec = applyTap(rec, c).record;
  saveRecord(st, rec);
  assert.ok(st._m.has(STORAGE_KEYS.practice));
  assert.ok(!st._m.has(STORAGE_KEYS.round)); // la práctica nunca toca la ronda con fichas
  const back = loadRecord(st, 'practice');
  assert.deepEqual(back, rec);
  const strike = [...Array(25).keys()].find((c) => !back.taps.includes(c) && applyTap(back, c).events.strike);
  const end = applyTap(back, strike).record;
  assert.equal(practiceSettlement(end).busted, true);
  assert.equal(practiceSettlement(end).strikeCell, strike);
});

// --- Mapa, tablas y textos ---------------------------------------------------------------------------------

test('mapa: estados por nivel según el progreso', () => {
  const st = levelStates({ level: 4, stars: { 1: 1, 2: 1, 3: 2 } });
  assert.equal(st.length, 30);
  assert.deepEqual(st.slice(0, 5).map((x) => x.state), ['superado', 'superado', 'superado', 'actual', 'cerrado']);
  assert.equal(st[3].playable, true);
  assert.equal(st[4].playable, false);
  assert.equal(totalStars({ stars: { 1: 1, 2: 1, 3: 2 } }), 4);
  assert.equal(levelStates(null)[0].state, 'actual');
});

test('tabla de probabilidades: coherente con las reglas y con la meta', () => {
  const cfg = levelConfig(2);
  const rows = probabilityRows(cfg, 20, 2);
  assert.equal(rows.find((r) => r.tag === 'meta').k, cfg.goalPicks);
  assert.equal(rows.find((r) => r.now).k, 2);
  assert.equal(rows.find((r) => r.k === 3).fichas, minesPayout(20, 3, cfg.strikes));
  assert.equal(nextStar(cfg, cfg.goalPicks).target, cfg.star2Picks);
  assert.equal(nextStar(cfg, cfg.star3Picks), null);
});

test('los textos de resultado son neutrales: nunca "casi" ni nada parecido', () => {
  for (const o of ['ponche', 'ponche-tras-meta', 'cobro-antes', 'cobro-superado', 'tres-estrellas']) {
    assert.doesNotMatch(resultText(o, 25), /casi|a una|por poco/i);
  }
  assert.throws(() => resultText('x'));
});

test('los 30 niveles se pueden jugar hasta la meta y cobrar con las reglas (humo)', () => {
  for (const cfg of MINES_LEVELS) {
    let rec = newRoundRecord({ level: cfg.level, seed: SEED });
    const cells = safeCells(rec);
    for (let i = 0; i < cfg.goalPicks; i++) rec = applyTap(rec, cells[i]).record;
    rec = applyCashout(rec);
    const s = settlement(rec);
    assert.equal(s.passed, true);
    assert.ok(s.payout >= 0);
  }
});
