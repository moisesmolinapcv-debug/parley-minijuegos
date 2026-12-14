// Contrato plataforma ↔ juego (src/platform/README.md) probado con un "juego de prueba" mínimo
// que SOLO existe en este test. Juega una ronda del Nivel 1 de Zona de Strike con las reglas reales.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ECONOMY, entryCost, minesPayout } from '../rules/economy.js';
import { MINES_LEVELS } from '../rules/levels.js';
import { createRng } from '../rules/rng.js';
import { generateBoard, startRound, revealCell, cashOut } from '../rules/mines.js';
import { makePlatform } from './testkit.js';

/** Juego de prueba: cumple la interfaz { id, mount(el, ctx), unmount() }. */
function createTestGame({ seed = 7, picks = 3 } = {}) {
  let ctx = null;
  let el = null;
  const log = [];
  return {
    id: 'zona-de-strike',
    log,
    mount(element, context) {
      el = element;
      ctx = context;
      el.textContent = `Saldo: ${ctx.wallet.balance}`;
      log.push(['mount', ctx.settings.reduceMotion]);
    },
    /** Una ronda completa: entrada → ronda → destapar → cobrar → XP → misiones → fin. */
    playRound() {
      const cfg = MINES_LEVELS[0];
      const entry = entryCost(cfg);
      const charge = ctx.wallet.chargeEntry(entry);
      if (!charge.ok) return { charge };
      ctx.round.start();
      const board = generateBoard(createRng(seed), cfg.strikes);
      let round = startRound(board);
      for (let cell = 0; cell < board.size && round.picks < picks; cell++) {
        if (!board.isStrike[cell]) round = revealCell(round, cell);
      }
      round = cashOut(round);
      const paid = ctx.wallet.payout(minesPayout(entry, round.picks, cfg.strikes));
      ctx.missions.track('minesCashouts', 1);
      const xp = ctx.xp.add(ECONOMY.xp.perAttempt + ECONOMY.xp.perPass);
      const level = ctx.progress.completeLevel({ level: 1, stars: 1 });
      const end = ctx.round.end();
      el.textContent = `Saldo: ${ctx.wallet.balance}`;
      return { charge, entry, paid, xp, level, end, picks: round.picks };
    },
    unmount() {
      log.push(['unmount']);
      el.textContent = '';
      ctx = null;
    },
  };
}

test('contrato: un juego se monta, juega una ronda con las reglas y se desmonta', () => {
  const { platform, typesOf } = makePlatform();
  const start = platform.view().balance;
  const exits = [];
  const ctx = platform.createGameContext('zona-de-strike', { onExit: () => exits.push('lobby') });
  const el = { textContent: '' };
  const game = createTestGame();
  game.mount(el, ctx);
  assert.equal(el.textContent, `Saldo: ${start}`);

  const r = game.playRound();
  const cfg = MINES_LEVELS[0];
  assert.equal(r.charge.ok, true);
  assert.equal(r.entry, ECONOMY.entryCost.mines.novato);
  assert.equal(r.paid, minesPayout(r.entry, 3, cfg.strikes)); // truncado como en las reglas
  // Estrella nueva del nivel 1: ⌊0,5 × entrada⌋ fichas (BALANCE §5)
  const starFichas = Math.floor(ECONOMY.starReward[0].entryMultiple * r.entry);
  assert.equal(r.level.fichas, starFichas);
  const levelUpFichas = r.xp.fichas + r.level.levelUps.reduce((a, l) => a + l.fichas, 0) + r.xp.levelUps.reduce((a, l) => a + l.fichas, 0);
  assert.equal(platform.view().balance, start - r.entry + r.paid + starFichas + levelUpFichas);
  assert.equal(platform.view().games[0].level, 2); // desbloquea el nivel 2
  assert.equal(platform.view().stats.rounds, 1);
  assert.equal(platform.store.get().ranking.points, r.paid); // solo el premio de ronda puntúa

  // Eventos que la UI escucha
  assert.ok(typesOf('round:started').length === 1 && typesOf('round:ended').length === 1);
  assert.ok(typesOf('wallet:changed').some((e) => e.payload.source === 'entry' && e.payload.delta === -r.entry));
  assert.ok(typesOf('wallet:changed').some((e) => e.payload.source === 'round' && e.payload.delta === r.paid));

  // Salir y desmontar: tras dispose el contexto ya no se puede usar
  ctx.onExit();
  assert.deepEqual(exits, ['lobby']);
  game.unmount();
  ctx.dispose();
  assert.throws(() => ctx.wallet.payout(10), /ya se cerró/);
  ctx.onExit(); // no hace nada tras dispose
  assert.deepEqual(exits, ['lobby']);
});

test('contrato: repetir un nivel ya dominado no vuelve a pagar estrellas', () => {
  const { platform } = makePlatform();
  const ctx = platform.createGameContext('zona-de-strike');
  const a = ctx.progress.completeLevel({ level: 1, stars: 2 });
  const b = ctx.progress.completeLevel({ level: 1, stars: 2 });
  const c = ctx.progress.completeLevel({ level: 1, stars: 3 });
  assert.equal(a.newStars, 2);
  assert.equal(b.newStars, 0);
  assert.equal(b.fichas, 0);
  assert.equal(c.newStars, 1);
  assert.equal(c.fichas, Math.floor(ECONOMY.starReward[2].entryMultiple * ECONOMY.entryCost.mines.novato));
  assert.throws(() => ctx.progress.completeLevel({ level: 99, stars: 1 }));
});

test('contrato: sin saldo la entrada se rechaza y la recarga gratis repone (nunca en mitad de una ronda)', () => {
  const { platform, typesOf } = makePlatform();
  platform.store.update((d) => { d.wallet.balance = 10; });
  const ctx = platform.createGameContext('derby-de-jonrones');
  assert.deepEqual(ctx.wallet.chargeEntry(20), { ok: false, reason: 'insufficient', balance: 10 });
  assert.equal(ctx.wallet.canRecharge(), true);
  ctx.round.start();
  assert.equal(ctx.wallet.recharge().reason, 'in-round');
  ctx.round.end();
  const r = ctx.wallet.recharge();
  assert.equal(r.ok, true);
  assert.equal(ctx.wallet.balance, ECONOMY.recharge.refillTo);
  assert.equal(typesOf('recharge').length, 1);
});

test('contrato: ajustes de solo lectura y aviso de cambios al juego', () => {
  const { platform } = makePlatform();
  const ctx = platform.createGameContext('subida-al-palco');
  const seen = [];
  ctx.onSettingsChange((s) => seen.push(s.reduceFlashes));
  assert.throws(() => { 'use strict'; ctx.settings.reduceFlashes = true; });
  platform.updateSettings({ reduceFlashes: true });
  assert.deepEqual(seen, [true]);
  assert.equal(ctx.settings.reduceFlashes, true);
  ctx.dispose();
  platform.updateSettings({ reduceFlashes: false });
  assert.deepEqual(seen, [true]); // tras dispose ya no escucha
});

test('contrato: un juego desconocido se rechaza; las misiones aceptan solo eventos publicados', () => {
  const { platform } = makePlatform();
  assert.throws(() => platform.createGameContext('ruleta'));
  const ctx = platform.createGameContext('derby-de-jonrones');
  assert.deepEqual(ctx.missions.track('minutosJugados', 10), []);
  assert.ok(ctx.missions.events.includes('homeRuns'));
});
