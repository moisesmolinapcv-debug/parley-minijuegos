import test from 'node:test';
import assert from 'node:assert/strict';
import { SIMULATED_RIVALS, WEEKLY_PODIUM_DEMO_PRIZES, buildWeeklyBoard } from './ranking.js';

test('buildWeeklyBoard es 100 % determinista por weekKey e independiente del jugador (DG-03)', () => {
  const a = buildWeeklyBoard({ weekKey: '2026-W48', playerPoints: 0, playerName: 'Ana' });
  const b = buildWeeklyBoard({ weekKey: '2026-W48', playerPoints: 9000, playerName: 'Ana' });
  const c = buildWeeklyBoard({ weekKey: '2026-W49', playerPoints: 0, playerName: 'Ana' });

  const rivalsA = a.rows.filter((r) => r.simulated).map((r) => [r.id, r.points]);
  const rivalsB = b.rows.filter((r) => r.simulated).map((r) => [r.id, r.points]);
  const rivalsC = c.rows.filter((r) => r.simulated).map((r) => [r.id, r.points]);

  assert.deepEqual(rivalsA, rivalsB);
  assert.notDeepEqual(rivalsA, rivalsC);
  assert.equal(a.isSimulated, true);
  assert.equal(a.rows.length, SIMULATED_RIVALS.length + 1);
});

test('inserta al jugador, calcula puesto, división, distancia al siguiente y podio PREMIO DEMO', () => {
  const high = buildWeeklyBoard({ weekKey: '2026-W48', playerPoints: 50000, playerName: 'Chamo', playerTeam: 'cocuyos' });
  assert.equal(high.playerRank, 1);
  assert.equal(high.pointsToNext, 0);
  assert.equal(high.nextRival, null);
  assert.equal(high.division.id, 'palco-vip');
  assert.equal(high.podium.length, 3);
  assert.equal(high.podium[0].demoPrize.badge, 'PREMIO DEMO');
  assert.equal(WEEKLY_PODIUM_DEMO_PRIZES.length, 3);

  const mid = buildWeeklyBoard({ weekKey: '2026-W48', playerPoints: 400, playerName: 'Chamo' });
  assert.ok(mid.playerRank > 1);
  assert.ok(mid.nextRival);
  assert.ok(mid.pointsToNext >= 1);
});

test('autoexclusión (optedOut) oculta al jugador sin alterar los rivales', () => {
  const board = buildWeeklyBoard({ weekKey: '2026-W48', playerPoints: 2000, optedOut: true });
  assert.equal(board.optedOut, true);
  assert.equal(board.playerEntry, null);
  assert.equal(board.playerRank, null);
  assert.equal(board.rows.length, SIMULATED_RIVALS.length);
  assert.ok(board.rows.every((r) => r.simulated));
});
