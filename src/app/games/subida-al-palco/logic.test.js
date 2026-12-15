import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from './logic.js';
import { towersPayout, newStarRewards } from '../../../rules/economy.js';
import { floorMultiplier } from '../../../rules/towers.js';
import { displayMultiplier } from '../../../rules/mines.js';

const SEED = '00112233445566ff';
const mkStore = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

/** Sube `floors` pisos esquivando (o chocando con) el ujier; la torre se regenera solo en tests. */
function playUntil(rec, floors, { avoid = true } = {}) {
  let r = rec;
  for (let i = 0; i < floors; i++) {
    const v = L.view(r);
    if (v.over) break;
    const trap = L.towerFromSeed(r.seed, v.cfg).rows[v.floor].traps[0];
    const cell = avoid ? (trap === 0 ? 1 : 0) : trap;
    r = L.applyPick(r, cell).record;
  }
  return r;
}

test('misma semilla = misma torre', () => {
  const a = L.towerFromSeed(SEED, L.levelConfig(1));
  const b = L.towerFromSeed(SEED, L.levelConfig(1));
  assert.deepEqual(a.rows.map((r) => r.traps), b.rows.map((r) => r.traps));
});

test('la vista no revela ujieres mientras se juega y sí al terminar', () => {
  let r = L.newRoundRecord({ level: 1, seed: SEED });
  assert.deepEqual(L.view(r).trapRows, []);
  r = playUntil(r, 1);
  assert.deepEqual(L.view(r).trapRows, []);
  r = L.applyCashout(r);
  const v = L.view(r);
  assert.equal(v.trapRows.length, v.floors);
});

test('cobro: la liquidación sale de towersPayout', () => {
  let r = L.newRoundRecord({ level: 1, seed: SEED });
  r = playUntil(r, 3);
  r = L.applyCashout(r);
  const s = L.settlement(r);
  assert.equal(s.payout, towersPayout(L.entryFor(1), 3, 4, 1));
  assert.equal(s.passed, true);
  assert.equal(s.outcome, 'cobro-superado');
});

test('D-36 ujier tras la bandera: Torre 1 conserva torre y estrellas; Torre 2+ exige cobrar', () => {
  assert.equal(L.hasSecuredTarget(1), true);
  const cfg1 = L.levelConfig(1);
  let r = L.newRoundRecord({ level: 1, seed: SEED });
  r = playUntil(r, cfg1.goalFloor);
  assert.equal(L.view(r).goalReached, true);
  r = playUntil(r, 1, { avoid: false });
  const s = L.settlement(r);
  assert.equal(s.payout, 0);
  assert.equal(s.outcome, 'ujier-tras-meta');
  assert.ok(s.stars >= 1);
  assert.equal(s.passed, true);

  assert.equal(L.hasSecuredTarget(2), false);
  const cfg2 = L.levelConfig(2);
  let r2 = L.newRoundRecord({ level: 2, seed: SEED });
  r2 = playUntil(r2, cfg2.goalFloor);
  r2 = playUntil(r2, 1, { avoid: false });
  const s2 = L.settlement(r2);
  assert.equal(s2.payout, 0);
  assert.equal(s2.outcome, 'ujier');
  assert.equal(s2.stars, 0);
  assert.equal(s2.passed, false);
  assert.equal(L.view(r2).stars, 0);
});

test('ujier antes de la bandera: sin estrellas', () => {
  const cfg = L.levelConfig(5);
  let r = L.newRoundRecord({ level: 5, seed: SEED });
  r = L.applyPick(r, L.towerFromSeed(SEED, cfg).rows[0].traps[0]).record;
  const s = L.settlement(r);
  assert.equal(s.outcome, 'ujier');
  assert.equal(s.stars, 0);
  assert.equal(s.passed, false);
});

test('llegar a la cima: estado top y cobro del palco', () => {
  let r = L.newRoundRecord({ level: 1, seed: SEED });
  r = playUntil(r, 99);
  const v = L.view(r);
  assert.equal(v.status, 'top');
  const s = L.settlement(r);
  assert.equal(s.outcome, 'palco');
  assert.equal(s.payout, towersPayout(L.entryFor(1), v.floors, v.width, v.traps));
});

test('la práctica: pisos 1 y 2 nunca tienen ujier en el puesto elegido (muchas semillas)', () => {
  for (let i = 0; i < 100; i++) {
    const seed = L.newSeed();
    const r = L.newPracticeRecord({ seed });
    for (let c = 0; c < 4; c++) {
      const n = L.applyPick(r, c);
      assert.equal(n.events.usher, false, `piso 1, puesto ${c}`);
      for (let d = 0; d < 4; d++) assert.equal(L.applyPick(n.record, d).events.usher, false, `piso 2, puesto ${d}`);
    }
  }
});

test('la práctica no paga: liquidación sin fichas, XP ni estrellas', () => {
  let r = L.newPracticeRecord({ seed: SEED });
  r = L.applyPick(r, 0).record;
  r = L.applyCashout(r);
  const s = L.practiceSettlement(r);
  assert.equal(s.payout, 0);
  assert.equal(s.xp, 0);
  assert.equal(s.stars, 0);
  assert.throws(() => L.settlement(r));
  assert.ok(L.view(r).cashNow > 0);
});

test('guardar y recuperar: mismo estado; registros incoherentes se descartan', () => {
  const st = mkStore();
  let r = { ...L.newRoundRecord({ level: 3, seed: SEED, commit: 'a'.repeat(64) }), charged: true };
  r = playUntil(r, 1);
  L.saveRecord(st, r);
  const back = L.loadRecord(st, 'normal');
  assert.deepEqual(back.picks, r.picks);
  assert.equal(L.view(back).floor, L.view(r).floor);
  assert.equal(back.entry, L.entryFor(3));
  st.setItem(L.STORAGE_KEYS.round, '{"v":1,"kind":"normal","level":3,"seed":"zz","picks":[]}');
  assert.equal(L.loadRecord(st, 'normal'), null);
  st.setItem(L.STORAGE_KEYS.round, 'no es json');
  assert.equal(L.loadRecord(st, 'normal'), null);
});

test('mapa: cada torre superada abre la siguiente, también la del estadio nuevo', () => {
  const s0 = L.levelStates({ level: 1, stars: {} });
  assert.equal(s0[0].state, 'actual');
  assert.equal(s0[1].state, 'cerrado');
  const s1 = L.levelStates({ level: 2, stars: { 1: 1 } });
  assert.equal(s1[0].state, 'superado');
  assert.equal(s1[1].state, 'actual');
  assert.equal(L.levelStates({ level: 6, stars: { 5: 1 } })[5].state, 'actual');
});

test('probabilityRows: una fila por piso', () => {
  const cfg = L.levelConfig(1);
  const rows = L.probabilityRows(cfg, 20, 2);
  assert.equal(rows.length, cfg.floors);
  assert.equal(rows[1].now, true);
  assert.ok(rows.every((r) => r.fichas <= L.ECONOMY.payoutCapFichas));
});

test('estrella nueva: el premio fijo sale de newStarRewards', () => {
  assert.equal(newStarRewards(20, 0, 1).fichas, 10);
});

test('textos de resultado sin "casi", "trampa" ni "intento"', () => {
  for (const o of ['ujier', 'ujier-tras-meta', 'cobro-antes', 'cobro-superado', 'palco']) {
    assert.doesNotMatch(L.resultText(o, 10), /casi|trampa|intento/i);
  }
});

test('isNewTier marca la primera torre y los cambios de tramo', () => {
  assert.equal(L.isNewTier(1), true);
  assert.equal(L.isNewTier(2), true);
  assert.equal(L.isNewTier(4), true);
});

test('BUG-08: settlement y probabilityRows truncan multiplicadores con displayMultiplier (sin redondear hacia arriba)', () => {
  // En N1 (4 puestos, 1 ujier), piso 3: 0.97 * (4/3)^3 = 2.299259... -> debe truncarse a 2.29, nunca 2.30
  const raw = floorMultiplier(3, 4, 1);
  assert.ok(raw > 2.299 && raw < 2.3);
  assert.equal(displayMultiplier(raw), 2.29);
  assert.equal(L.displayMultiplier(raw), 2.29);

  let r = L.newRoundRecord({ level: 1, seed: SEED });
  r = playUntil(r, 3);
  r = L.applyCashout(r);
  assert.equal(L.settlement(r).mult, 2.29);

  const cfg1 = L.levelConfig(1);
  const rows1 = L.probabilityRows(cfg1, L.entryFor(1), 3);
  assert.equal(rows1[2].mult, 2.29);

  for (let lvl = 1; lvl <= L.LAST_LEVEL; lvl++) {
    const cfg = L.levelConfig(lvl);
    const rows = L.probabilityRows(cfg, L.entryFor(lvl));
    for (const row of rows) {
      const exact = floorMultiplier(row.f, cfg.width, cfg.traps);
      assert.equal(row.mult, displayMultiplier(exact));
      assert.ok(row.mult <= exact + 1e-12);
    }
  }
});
