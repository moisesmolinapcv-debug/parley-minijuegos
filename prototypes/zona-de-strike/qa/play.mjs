// play.mjs — QA del prototipo en gris de Zona de Strike, en Chrome headless real (CDP).
// Uso (con `npm run dev` ya levantado en la raíz):  node prototypes/zona-de-strike/qa/play.mjs <carpeta-capturas>
// 1) Juego automatizado: 45 rondas en cada nivel 1, 8, 15, 22 y 30 (225), estrategia "destapar hasta la
//    meta y cobrar". Comprueba multiplicador mostrado = multiplier(), pago = floor(entrada × M) con tope,
//    saldo cuadrado (inicial − entradas + pagos + recargas) y tablero revelado = el de la semilla.
//    Mezcla clic, teclado (flechas + Enter, C, R), Revancha y una recarga de página a mitad de ronda.
// 2) Exportar sesión (descarga real del JSON) y Reiniciar prototipo (sin tocar la clave de la plataforma).
// 3) Capturas a 360×740 y 1920×1080: selector, ronda a mitad, tras ponche y Resultados, con auditoría de
//    scroll horizontal y objetivos táctiles ≥ 44 px. Errores de consola y peticiones externas = 0.
import { mkdirSync, writeFileSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { launchChrome, waitForHttp } from '../../../tools/qa/cdp.mjs';
import { pageAudit } from '../../../tools/qa/page-audit.mjs';
import { multiplier, displayMultiplier, generateBoard } from '../../../src/rules/mines.js';
import { MINES_LEVELS } from '../../../src/rules/levels.js';
import { ECONOMY, entryCost, minesPayout } from '../../../src/rules/economy.js';
import { createChildRng } from '../../../src/rules/rng.js';

const OUT = resolve(process.argv[2] ?? 'qa-out');
mkdirSync(OUT, { recursive: true });
const ORIGIN = 'http://127.0.0.1:5173';
const URL_PROTO = `${ORIGIN}/prototypes/zona-de-strike/`;
const LEVELS = [1, 8, 15, 22, 30];
const ROUNDS_PER_LEVEL = 45;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const failures = [];
let checks = 0;
const check = (ok, msg) => { checks++; if (!ok) { failures.push(msg); console.log(`  ✖ ${msg}`); } return ok; };
const say = (...a) => console.log(...a);

await waitForHttp(URL_PROTO);
const chrome = await launchChrome({ port: 9341 });
const S = chrome.session;
const consoleErrors = [];
const externalRequests = [];
S.on('Runtime.consoleAPICalled', (p) => { if (p.type === 'error' || p.type === 'assert') consoleErrors.push(p.args.map((a) => a.value ?? a.description).join(' ')); });
S.on('Runtime.exceptionThrown', (p) => consoleErrors.push(p.exceptionDetails?.exception?.description ?? p.exceptionDetails?.text));
S.on('Log.entryAdded', (p) => { if (p.entry.level === 'error') consoleErrors.push(`${p.entry.text} ${p.entry.url ?? ''}`); });
S.on('Network.requestWillBeSent', (p) => { const u = p.request.url; if (!/^(data:|blob:)/.test(u) && !u.startsWith(ORIGIN) && !u.startsWith('ws://127.0.0.1:5173')) externalRequests.push(u); });
await S.send('Page.enable');
await S.send('Runtime.enable');
await S.send('Log.enable');
await S.send('Network.enable');

async function ev(expression) {
  const r = await S.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(`evaluate: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
  return r.result.value;
}
async function waitFor(expr, ms = 6000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (await ev(expr)) return true; await sleep(15); }
  throw new Error(`Timeout esperando: ${expr}`);
}
async function setViewport(width, height) {
  await S.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 800 });
}
async function load() {
  const p = S.once('Page.loadEventFired');
  await S.send('Page.navigate', { url: URL_PROTO });
  await p;
  await waitFor(`!!window.__zdsProto`);
}
async function reload() {
  const p = S.once('Page.loadEventFired');
  await S.send('Page.reload', { ignoreCache: false });
  await p;
  await waitFor(`!!window.__zdsProto`);
}
async function rectOf(sel, scroll = true) {
  return ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null;
    ${scroll ? "e.scrollIntoView({ block: 'nearest' });" : ''} const r = e.getBoundingClientRect();
    return { x: r.x, y: r.y + scrollY, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2 }; })()`);
}
async function click(sel) {
  const r = await rectOf(sel);
  if (!r) throw new Error(`No existe ${sel}`);
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
    await S.send('Input.dispatchMouseEvent', { type, x: r.cx, y: r.cy, button: 'left', clickCount: 1 });
  }
}
const KEYS = { ArrowUp: [38, 'ArrowUp'], ArrowDown: [40, 'ArrowDown'], ArrowLeft: [37, 'ArrowLeft'], ArrowRight: [39, 'ArrowRight'],
  Enter: [13, 'Enter', '\r'], c: [67, 'KeyC', 'c'], r: [82, 'KeyR', 'r'] };
async function key(k) {
  const [vk, code, text] = KEYS[k];
  await S.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key: k, code, windowsVirtualKeyCode: vk, text });
  await S.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk });
}
const readUi = () => ev(`(() => {
  const q = (id) => document.getElementById(id);
  const cash = q('btn-cash');
  return {
    state: document.body.dataset.state, busy: !!document.body.dataset.busy,
    balance: Number(q('balance').dataset.value),
    mText: q('m-current')?.textContent ?? null, mRaw: Number(q('m-current')?.dataset.raw),
    cash: cash ? { text: cash.textContent.trim(), payout: Number(cash.dataset.payout), disabled: cash.disabled } : null,
    cells: [...document.querySelectorAll('#board .cell')].map((c) => c.dataset.state),
    revancha: !!q('btn-revancha'), revanchaDisabled: q('btn-revancha')?.disabled ?? null,
    next: !!q('btn-next'), recharge: !!q('btn-recharge'),
    seed: q('hud-seed')?.dataset.seed ?? null,
    results: q('results').hidden ? null : { outcome: q('results').dataset.outcome, stars: Number(q('results').dataset.stars), payout: Number(q('results').dataset.payout), text: q('results').innerText },
    focus: document.activeElement?.dataset?.i ?? null,
  };
})()`);
const parseMult = (t) => Number(t.replace('×', '').replace(/\./g, '').replace(',', '.'));
const shuffled = () => { const a = [...Array(25).keys()]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const expectedStrikes = (seed, level) => generateBoard(createChildRng(BigInt(`0x${seed}`), `mines:N${level}:tablero`), MINES_LEVELS[level - 1].strikes).strikes;
const NEAR_MISS = /casi|por poco|estuviste cerca|a una de|te faltó|tan cerca/i;
const shot = async (name) => {
  const { data } = await S.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(OUT, `${name}.png`), Buffer.from(data, 'base64'));
};
const audit = async (name) => {
  const a = await ev(`(${pageAudit.toString()})({ minFont: 12 })`);
  check(!a.horizontalScroll, `${name}: sin scroll horizontal (scrollWidth ${a.scrollWidth} en ${a.viewport[0]})`);
  check(a.smallTargets.length === 0, `${name}: objetivos táctiles ≥ 44 px (${a.targets} medidos) ${a.smallTargets.join('; ')}`);
  return a;
};

// ==== 1) Juego automatizado ======================================================================
await setViewport(360, 740);
await load();
await ev(`localStorage.setItem('parley-mini-juegos', 'CENTINELA'); true`); // la clave de la plataforma no se debe tocar
const TUNING = await ev('({ REVEAL_LOCK_MS: window.__zdsProto.TUNING.REVEAL_LOCK_MS, REPLAY_LOCK_MS: window.__zdsProto.TUNING.REPLAY_LOCK_MS, FACTOR: window.__zdsProto.TUNING.FACTOR })');
check(TUNING.FACTOR === 0.97, `FACTOR por defecto = 0,97 de BALANCE (es ${TUNING.FACTOR})`);

const tally = { rounds: 0, entries: 0, payouts: 0, recharged: 0, recharges: 0, busts: 0, cashes: 0, passes: 0, revanchas: 0 };
const stats = { multChecks: 0, multBad: 0, payChecks: 0, payBad: 0, payFloorBad: 0, boardChecks: 0, boardBad: 0, balanceBad: 0, naiveFloatDiff: 0, kbdRounds: 0, keyCash: 0, keyRevancha: 0 };
let expected = ECONOMY.startingBalance;
let ui = await readUi();
check(ui.balance === ECONOMY.startingBalance, `saldo inicial ${ui.balance} = ECONOMY.startingBalance (${ECONOMY.startingBalance})`);
let reloadDone = false;

for (const L of LEVELS) {
  const cfg = MINES_LEVELS[L - 1];
  const entry = entryCost(cfg);
  const m = cfg.strikes;
  for (let i = 0; i < ROUNDS_PER_LEVEL; i++) {
    ui = await readUi();
    // Recarga gratis cuando el saldo baja del umbral (siempre se ofrece; aquí se usa).
    if (ui.balance < ECONOMY.recharge.threshold) {
      check(ui.recharge, `N${L}: se ofrece la recarga con saldo ${ui.balance}`);
      await click('#btn-recharge');
      await waitFor(`Number(document.getElementById('balance').dataset.value) === ${ECONOMY.recharge.refillTo}`);
      tally.recharged += ECONOMY.recharge.refillTo - expected; tally.recharges++;
      expected = ECONOMY.recharge.refillTo;
    }
    // Empezar: primera ronda del nivel desde la tarjeta; el resto con Revancha (clic o tecla R).
    if (i === 0) {
      if (ui.state === 'over') await click('#btn-select');
      await waitFor(`document.body.dataset.state === 'select'`);
      await click(`.lvl[data-level="${L}"]`);
      await waitFor(`document.getElementById('card-title')?.textContent.startsWith('Nivel ${L} ')`);
      const card = await ev(`({ entry: Number(document.getElementById('card-entry').dataset.value), strikes: Number(document.getElementById('card-strikes').textContent), pass: document.getElementById('card-pass').textContent, start: document.getElementById('btn-start').textContent })`);
      check(card.entry === entry && card.strikes === m, `N${L}: la tarjeta muestra entrada ${card.entry} y ${card.strikes} ponches (reglas: ${entry}, ${m})`);
      check(card.pass.startsWith((cfg.passProbability * 100).toFixed(1).replace('.', ',')), `N${L}: la tarjeta muestra P(superar) ${card.pass}`);
      check(card.start.includes(`${entry} fichas`), `N${L}: el botón de inicio dice la entrada ("${card.start}")`);
      await click('#btn-start');
    } else {
      await sleep(TUNING.REPLAY_LOCK_MS + 30);
      if (i % 3 === 0) { await key('r'); stats.keyRevancha++; } else await click('#btn-revancha');
      tally.revanchas++;
    }
    await waitFor(`document.body.dataset.state === 'playing'`);
    expected -= entry; tally.entries += entry; tally.rounds++;
    ui = await readUi();
    if (!check(ui.balance === expected, `N${L} r${i}: saldo tras pagar la entrada ${ui.balance} = ${expected}`)) stats.balanceBad++;
    check(!ui.revancha, `N${L} r${i}: no hay Revancha durante la ronda`);
    check(ui.cash?.disabled === true, `N${L} r${i}: Cobrar deshabilitado sin pelotas`);
    check(ui.cells.every((c) => c === 'hidden'), `N${L} r${i}: el tablero empieza tapado`);

    const useKbd = i % 4 === 1;
    if (useKbd) stats.kbdRounds++;
    const order = shuffled();
    let picks = 0;
    let busted = false;
    let cashRect = null;
    for (const cell of order) {
      await waitFor(`!document.body.dataset.busy`);
      if (useKbd) {
        const f = Number((await readUi()).focus);
        check(Number.isInteger(f), `N${L} r${i}: el foco está en una casilla (teclado)`);
        const [fr, fc, tr, tc] = [Math.floor(f / 5), f % 5, Math.floor(cell / 5), cell % 5];
        for (let k = 0; k < Math.abs(tr - fr); k++) await key(tr > fr ? 'ArrowDown' : 'ArrowUp');
        for (let k = 0; k < Math.abs(tc - fc); k++) await key(tc > fc ? 'ArrowRight' : 'ArrowLeft');
        await key('Enter');
      } else {
        await click(`#board .cell[data-i="${cell}"]`);
      }
      await waitFor(`document.querySelector('#board .cell[data-i="${cell}"]').dataset.state !== 'hidden'`);
      ui = await readUi();
      if (ui.state === 'over') { busted = true; break; }
      picks++;
      // Multiplicador mostrado = multiplier() de las reglas (truncado a 2 decimales para mostrar).
      const M = multiplier(picks, m);
      stats.multChecks++;
      if (!(parseMult(ui.mText) === displayMultiplier(M) && ui.mRaw === M)) { stats.multBad++; check(false, `N${L}: M mostrado ${ui.mText} (crudo ${ui.mRaw}) ≠ multiplier(${picks}, ${m}) = ${M}`); }
      // Pago del botón Cobrar = floor(entrada × M) con el tope, y = minesPayout exacto.
      // floor(entrada × M) con la fracción exacta: en coma flotante 100 × 4,85 da 484,99999999999994 y un
      // floor ingenuo daría 484 (N30, 1 pelota). El 1e-9 absorbe ese error de redondeo; minesPayout usa BigInt.
      const floorPay = Math.min(ECONOMY.payoutCapFichas, Math.floor(entry * M + 1e-9));
      if (Math.floor(entry * M) !== floorPay) stats.naiveFloatDiff++;
      stats.payChecks++;
      if (ui.cash.payout !== minesPayout(entry, picks, m)) { stats.payBad++; check(false, `N${L}: Cobrar ${ui.cash.payout} ≠ minesPayout ${minesPayout(entry, picks, m)}`); }
      if (ui.cash.payout !== floorPay) { stats.payFloorBad++; check(false, `N${L}: Cobrar ${ui.cash.payout} ≠ floor(entrada × M) ${floorPay}`); }
      if (!ui.cash.text.includes(`${ui.cash.payout} fichas`)) check(false, `N${L}: el texto de Cobrar ("${ui.cash.text}") no dice las fichas`);
      if (!reloadDone && L === 8 && picks === 1) {
        // Recargar la página a mitad de ronda: se reanuda la misma ronda, sin cobrar la entrada otra vez.
        const before = ui;
        await reload();
        const after = await readUi();
        reloadDone = true;
        check(after.state === 'playing' && after.balance === before.balance && after.mText === before.mText && JSON.stringify(after.cells) === JSON.stringify(before.cells),
          'recarga a mitad de ronda: se reanuda la misma ronda (mismas casillas, mismo M, mismo saldo)');
        if (useKbd) await ev(`document.querySelector('#board .cell[data-i="${cell}"]').focus(); true`);
      }
      if (picks === cfg.goalPicks) { cashRect = await rectOf('#btn-cash', false); break; }
    }
    if (!busted) {
      if (i % 2 === 0) { await key('c'); stats.keyCash++; } else await click('#btn-cash');
      await waitFor(`document.body.dataset.state === 'over'`);
      ui = await readUi();
    }
    // Resultado
    const pay = busted ? 0 : minesPayout(entry, picks, m);
    expected += pay; tally.payouts += pay;
    if (busted) tally.busts++; else { tally.cashes++; tally.passes++; }
    if (!check(ui.balance === expected, `N${L} r${i}: saldo al terminar ${ui.balance} = ${expected}`)) stats.balanceBad++;
    check(ui.results && ui.results.outcome === (busted ? 'busted' : 'cashed') && ui.results.payout === pay,
      `N${L} r${i}: Resultados ${JSON.stringify(ui.results && { o: ui.results.outcome, p: ui.results.payout })} = ${busted ? 'busted' : 'cashed'}/${pay}`);
    check(ui.results.stars === (busted ? 0 : 1), `N${L} r${i}: estrellas ${ui.results.stars} (cobrar en la meta = 1★)`);
    check(!NEAR_MISS.test(ui.results.text), `N${L} r${i}: sin textos de casi-premio`);
    check(ui.revancha && ui.next === (!busted && L < 30), `N${L} r${i}: botones Revancha${!busted && L < 30 ? ' + Siguiente nivel' : ''}`);
    if (cashRect) {
      const rv = await rectOf('#btn-revancha', false);
      check(Math.abs(rv.x - cashRect.x) < 1 && Math.abs(rv.y - cashRect.y) < 1 && Math.abs(rv.w - cashRect.w) < 1, `N${L} r${i}: Revancha aparece donde estaba Cobrar`);
    }
    // Tablero revelado = el de la semilla.
    const strikes = expectedStrikes(ui.seed, L);
    const shown = ui.cells.map((c, k) => (c === 'strike' || c === 'strike-hit' ? k : -1)).filter((k) => k >= 0);
    stats.boardChecks++;
    const balls = ui.cells.filter((c) => c === 'ball' || c === 'ball-unpicked').length;
    if (JSON.stringify(shown) !== JSON.stringify(strikes) || balls !== 25 - m || ui.cells.includes('hidden')) {
      stats.boardBad++; check(false, `N${L} r${i}: tablero revelado ${shown} ≠ semilla ${strikes}`);
    }
  }
  say(`  N${L}: ${ROUNDS_PER_LEVEL} rondas jugadas`);
}

// Cuadre global con el registro exportado.
const exp = await ev('window.__zdsProto.buildExport()');
ui = await readUi();
const sumEntries = exp.rounds.reduce((a, r) => a + r.entry, 0);
const sumPayouts = exp.rounds.reduce((a, r) => a + r.payout, 0);
const sumRecharges = exp.recharges.reduce((a, r) => a + (r.to - r.from), 0);
const identity = ECONOMY.startingBalance - sumEntries + sumPayouts + sumRecharges;
check(identity === ui.balance && ui.balance === expected, `cuadre: ${ECONOMY.startingBalance} − ${sumEntries} + ${sumPayouts} + ${sumRecharges} = ${identity} = saldo ${ui.balance} = esperado ${expected}`);
check(exp.rounds.length === tally.rounds && sumEntries === tally.entries && sumPayouts === tally.payouts && sumRecharges === tally.recharged && exp.recharges.length === tally.recharges,
  `registro: ${exp.rounds.length} rondas, entradas/pagos/recargas iguales a los del QA`);
check(exp.rounds.every((r) => JSON.stringify(r.strikePositions) === JSON.stringify(expectedStrikes(r.seed, r.level))), 'registro: cada ronda guarda una semilla que reproduce su tablero');
const hudStats = await ev(`Object.fromEntries([...document.querySelectorAll('[data-stat]')].map((e) => [e.dataset.stat, e.textContent]))`);
check(Number(hudStats.rounds) === tally.rounds && Number(hudStats.revanchas) === tally.revanchas && Number(hudStats.busts) === tally.busts && Number(hudStats.passes) === tally.passes,
  `HUD: rondas ${hudStats.rounds}, Revanchas ${hudStats.revanchas}, ponches ${hudStats.busts}, metas ${hudStats.passes}`);

// ==== 2) Exportar (descarga real) y Reiniciar =====================================================
const DL = join(OUT, 'descargas');
rmSync(DL, { recursive: true, force: true });
mkdirSync(DL, { recursive: true });
await S.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: DL });
await click('#btn-export');
let file = null;
for (let t = 0; t < 100 && !file; t++) { await sleep(50); file = readdirSync(DL).find((f) => /^zona-de-strike-sesion-.*\.json$/.test(f)); }
let dlRounds = -1;
if (file) { try { dlRounds = JSON.parse(readFileSync(join(DL, file), 'utf8')).rounds.length; } catch { /* sigue -1 */ } }
check(dlRounds === tally.rounds, `Exportar sesión descarga ${file} con ${dlRounds} rondas`);
await click('#btn-reset');
await click('#btn-reset');
await waitFor(`document.body.dataset.state === 'select'`);
const afterReset = await ev(`({ bal: Number(document.getElementById('balance').dataset.value), rounds: window.__zdsProto.buildExport().rounds.length, platform: localStorage.getItem('parley-mini-juegos'), keys: Object.keys(localStorage) })`);
check(afterReset.bal === ECONOMY.startingBalance && afterReset.rounds === 0, `Reiniciar: saldo ${afterReset.bal}, ${afterReset.rounds} rondas`);
check(afterReset.platform === 'CENTINELA', 'Reiniciar no toca la clave de la plataforma');
check(afterReset.keys.every((k) => k.startsWith('proto-zds:') || k === 'parley-mini-juegos'), `claves usadas: ${afterReset.keys.join(', ')}`);
await ev(`localStorage.removeItem('parley-mini-juegos'); true`);

// ==== 3) Capturas y auditoría ====================================================================
for (const [w, h] of [[360, 740], [1920, 1080]]) {
  const tag = `${w}x${h}`;
  await setViewport(w, h);
  await load();
  await click('#btn-reset'); await click('#btn-reset');
  await waitFor(`document.body.dataset.state === 'select'`);
  await click('.lvl[data-level="8"]');
  await waitFor(`document.getElementById('card-title').textContent.startsWith('Nivel 8 ')`);
  await ev('scrollTo(0, 0); true');
  await audit(`${tag} selector`); await shot(`${tag}-1-selector`);

  await click('#btn-start');
  await waitFor(`document.body.dataset.state === 'playing'`);
  let seed = await ev(`JSON.parse(localStorage.getItem('proto-zds:state')).current.seed`);
  let strikes = expectedStrikes(seed, 8);
  const safe = [...Array(25).keys()].filter((k) => !strikes.includes(k));
  for (const c of safe.slice(0, 2)) { await waitFor(`!document.body.dataset.busy`); await click(`#board .cell[data-i="${c}"]`); }
  await waitFor(`!document.body.dataset.busy`);
  await ev('scrollTo(0, 0); true');
  const mid = await readUi();
  check(!mid.revancha && mid.cash && !mid.cash.disabled, `${tag} ronda a mitad: Cobrar activo y sin Revancha`);
  const cashRect = await rectOf('#btn-cash', false);
  await audit(`${tag} ronda a mitad`); await shot(`${tag}-2-ronda-a-mitad`);

  await click(`#board .cell[data-i="${strikes[0]}"]`);
  await waitFor(`document.body.dataset.state === 'over'`);
  const bust = await readUi();
  const rv = await rectOf('#btn-revancha', false);
  check(bust.results.outcome === 'busted' && Math.abs(rv.x - cashRect.x) < 1 && Math.abs(rv.y - cashRect.y) < 1, `${tag} tras ponche: Revancha en el lugar de Cobrar`);
  check(!NEAR_MISS.test(bust.results.text), `${tag} tras ponche: texto neutral ("${bust.results.text.split('\n')[0]}")`);
  await audit(`${tag} tras ponche`); await shot(`${tag}-3-tras-ponche`);

  await sleep(TUNING.REPLAY_LOCK_MS + 30);
  await click('#btn-revancha');
  await waitFor(`document.body.dataset.state === 'playing'`);
  seed = await ev(`JSON.parse(localStorage.getItem('proto-zds:state')).current.seed`);
  strikes = expectedStrikes(seed, 8);
  const cfg8 = MINES_LEVELS[7];
  for (const c of [...Array(25).keys()].filter((k) => !strikes.includes(k)).slice(0, cfg8.star2Picks)) {
    await waitFor(`!document.body.dataset.busy`); await click(`#board .cell[data-i="${c}"]`);
  }
  await waitFor(`!document.body.dataset.busy`);
  await click('#btn-cash');
  await waitFor(`document.body.dataset.state === 'over'`);
  const res = await readUi();
  check(res.results.stars === 2 && res.results.payout === minesPayout(40, cfg8.star2Picks, cfg8.strikes), `${tag} Resultados: 2★ y ${res.results.payout} fichas`);
  await audit(`${tag} resultados`); await shot(`${tag}-4-resultados`);
}

check(consoleErrors.length === 0, `errores de consola: ${consoleErrors.length} ${consoleErrors.slice(0, 5).join(' | ')}`);
check(externalRequests.length === 0, `peticiones fuera del servidor local: ${externalRequests.length} ${externalRequests.slice(0, 5).join(' ')}`);
await chrome.close();

say('\n=== Resumen ===');
say(`Rondas jugadas: ${tally.rounds} (niveles ${LEVELS.join(', ')}; ${stats.kbdRounds} con teclado, ${tally.revanchas} Revanchas de las que ${stats.keyRevancha} con R, ${stats.keyCash} cobros con C)`);
say(`Cobros (meta superada): ${tally.cashes} · Ponches: ${tally.busts} · Recargas gratis: ${tally.recharges} (+${tally.recharged})`);
say(`Multiplicador mostrado = multiplier(): ${stats.multChecks - stats.multBad}/${stats.multChecks}`);
say(`Pago = floor(entrada × M) con tope: ${stats.payChecks - stats.payFloorBad}/${stats.payChecks} · = minesPayout exacto: ${stats.payChecks - stats.payBad}/${stats.payChecks} · casos donde un floor ingenuo en coma flotante daría 1 ficha menos: ${stats.naiveFloatDiff}`);
say(`Saldo cuadrado en cada paso: ${stats.balanceBad === 0 ? 'sí' : `NO (${stats.balanceBad} fallos)`} · final ${ui.balance} = ${ECONOMY.startingBalance} − ${sumEntries} + ${sumPayouts} + ${sumRecharges}`);
say(`Tablero revelado = semilla: ${stats.boardChecks - stats.boardBad}/${stats.boardChecks}`);
say(`Errores de consola: ${consoleErrors.length} · Peticiones externas: ${externalRequests.length}`);
say(`Capturas en ${OUT}`);
say(`Comprobaciones: ${checks} · Fallos: ${failures.length}`);
process.exit(failures.length ? 1 : 0);
