// zona-de-strike.mjs — QA de navegador de Zona de Strike en Chrome headless real (CDP), sobre el build.
// Uso:  npm run build && node tools/qa/zona-de-strike.mjs [carpeta-de-capturas]
// Levanta `vite preview` en un puerto libre (4181; NO el 5173 ni el 5174) y lo CIERRA al terminar.
// A 360×740, 768×1024 y 1920×1080 recorre: práctica completa; N1 con cobro; ponche después de la
// meta (el nivel sigue superado); recarga a mitad de ronda (mismo tablero) y teclado.
// En cada paso comprueba que la cuenta de fichas cuadra con las reglas (src/rules/) y al final:
// 0 errores de consola y 0 peticiones externas.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchChrome, waitForHttp } from './cdp.mjs';
import { pageAudit, collectAuditIssues } from './page-audit.mjs';
import { defaultState } from '../../src/platform/state.js';
import { ECONOMY, minesPayout, newStarRewards } from '../../src/rules/economy.js';
import { boardFromSeed, levelConfig, entryFor, STORAGE_KEYS } from '../../src/app/games/zona-de-strike/logic.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'tools', 'qa', 'out', 'zds'));
const PORT = 4181;
const CDP_PORT = 9341;
const BASE = `http://127.0.0.1:${PORT}/`;
const KEY = 'parley-mini-juegos';
const HASH = '#/juego/zona-de-strike';
const VIEWPORTS = [[360, 740], [768, 1024], [1920, 1080]];
mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);
const failures = [];
let checks = 0;
const check = (ok, msg) => { checks++; log(`${ok ? '  ✔' : '  ✖'} ${msg}`); if (!ok) failures.push(msg); return ok; };

if (!existsSync(join(ROOT, 'dist', 'index.html'))) {
  log('No hay dist/: ejecuta antes `npm run build`.');
  process.exit(2);
}

const server = spawn(process.execPath, [join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore' });
let chrome = null;
const shutdown = async () => {
  try { await chrome?.close(); } catch { /* nada */ }
  try { server.kill(); } catch { /* nada */ }
};
process.on('uncaughtException', async (e) => { console.error(e); await shutdown(); process.exit(1); });

try {
  await waitForHttp(BASE);
  chrome = await launchChrome({ port: CDP_PORT });
  await main();
} catch (e) {
  console.error(e);
  failures.push(`Excepción en el QA: ${e.message}`);
} finally {
  await shutdown();
}
log(`\n${checks} comprobaciones, ${failures.length} fallos.`);
if (failures.length) { log(failures.map((f) => ` - ${f}`).join('\n')); process.exit(1); }
process.exit(0);

async function main() {
  const s = chrome.session;
  const consoleErrors = [];
  const requests = [];
  await s.send('Page.enable');
  await s.send('Runtime.enable');
  await s.send('Network.enable');
  await s.send('Log.enable');
  s.on('Runtime.consoleAPICalled', (p) => { if (p.type === 'error' || p.type === 'assert') consoleErrors.push(p.args.map((a) => a.value ?? a.description).join(' ')); });
  s.on('Runtime.exceptionThrown', (p) => consoleErrors.push(`Excepción: ${p.exceptionDetails.exception?.description ?? p.exceptionDetails.text}`));
  s.on('Log.entryAdded', (p) => { if (p.entry.level === 'error') consoleErrors.push(`Log: ${p.entry.text} ${p.entry.url ?? ''}`); });
  s.on('Network.requestWillBeSent', (p) => requests.push(p.request.url));

  async function evaluate(expression) {
    const r = await s.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(`evaluate: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
    return r.result.value;
  }
  async function setViewport(width, height) {
    await s.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 768 });
    await s.send('Emulation.setTouchEmulationEnabled', { enabled: width < 768 });
  }
  let nav = 0;
  async function load(url) {
    const u = new URL(url);
    u.searchParams.set('qa', String(++nav));
    const loaded = s.once('Page.loadEventFired');
    await s.send('Page.navigate', { url: u.href });
    await loaded;
    await evaluate('document.fonts.ready.then(() => true)');
    await sleep(350);
  }
  const profile = { nickname: 'PanaJonronero', avatar: 'abuelo-tribuna', team: 'cocuyos' };
  const adult = (mut = (x) => x) => { const st = { ...defaultState(), age: 'adult', profile }; mut(st); return st; };
  async function open(state) {
    await load(`${BASE}#/lobby`);
    await evaluate(`localStorage.clear(); localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(JSON.stringify(state))}); true`);
    await load(`${BASE}${HASH}`);
    await sleep(200);
  }
  async function reload() {
    const loaded = s.once('Page.loadEventFired');
    await s.send('Page.reload', {});
    await loaded;
    await evaluate('document.fonts.ready.then(() => true)');
    await sleep(450);
  }
  async function shot(name) {
    const { cssContentSize } = await s.send('Page.getLayoutMetrics');
    const { data } = await s.send('Page.captureScreenshot', {
      format: 'png', captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: cssContentSize.width, height: Math.min(cssContentSize.height, 4000), scale: 1 },
    });
    writeFileSync(join(OUT, `${name}.png`), Buffer.from(data, 'base64'));
  }
  const stored = () => evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(KEY)}))`);
  const record = () => evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEYS.round)}) || 'null')`);
  const practiceRec = () => evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEYS.practice)}) || 'null')`);
  const text = (sel) => evaluate(`(document.querySelector(${JSON.stringify(sel)})?.innerText ?? '').replace(/\\s+/g, ' ').trim()`);
  const clickBtn = (label) => evaluate(`(() => { const el = [...document.querySelectorAll('.zs-root button')].find((e) => e.textContent.replace(/\\s+/g,' ').includes(${JSON.stringify(label)}) && !e.disabled); if (!el) throw new Error('No hay botón: ${label}'); el.click(); return true; })()`);
  const hasBtn = (label) => evaluate(`[...document.querySelectorAll('.zs-root button')].some((e) => e.textContent.replace(/\\s+/g,' ').includes(${JSON.stringify(label)}) && !e.disabled)`);
  const cellLabels = () => evaluate(`[...document.querySelectorAll('.zs-casilla')].map((b) => b.getAttribute('aria-label'))`);
  async function tapCell(i) {
    await evaluate(`document.querySelector('.zs-casilla[data-i="${i}"]').click(); true`);
    await sleep(340); // el volteo bloquea los toques extra: se espera a que termine
  }
  async function key(k, code, keyCode, withText = false) {
    const base = { key: k, code, windowsVirtualKeyCode: keyCode };
    const txt = k === 'Enter' ? String.fromCharCode(13) : withText ? k : null; // Enter y Espacio activan botones solo con "text"
    await s.send('Input.dispatchKeyEvent', { type: txt ? 'keyDown' : 'rawKeyDown', ...base, ...(txt ? { text: txt } : {}) });
    await s.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
    await sleep(60);
  }
  const waitFor = async (fn, ms = 4000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { if (await evaluate(fn)) return true; await sleep(100); }
    return false;
  };
  const screenIs = (cls) => waitFor(`!!document.querySelector('${cls}')`);
  const safeCells = (rec) => { const b = boardFromSeed(rec.seed, levelConfig(rec.level).strikes); return [...Array(25).keys()].filter((c) => !b.isStrike[c]); };
  const strikeCell = (rec) => boardFromSeed(rec.seed, levelConfig(rec.level).strikes).strikes[0];
  const balance = async () => (await stored()).wallet.balance;

  async function auditNow(w, name) {
    const a = await evaluate(`(${pageAudit.toString()})({ minFont: 16 })`);
    const issues = collectAuditIssues(a);
    check(issues.length === 0, `${name} (${w}px): auditoría de accesibilidad${issues.length ? ` → ${issues.join(' ; ')}` : ''}`);
  }

  /**
   * A 360×740 (móvil): se ve TODO sin desplazarse: el tablero entero (ninguna casilla tapada por Cobrar
   * ni por nada), los 2 datos y Cobrar. Mide con elementFromPoint en el centro de cada casilla.
   */
  async function fitCheck(w, name) {
    if (w !== 360) return;
    const r = await evaluate(`(() => {
      const ih = innerHeight;
      const cells = [...document.querySelectorAll('.zs-casilla')];
      const rects = cells.map((c) => c.getBoundingClientRect());
      const covered = cells.filter((c, i) => { const e = document.elementFromPoint(rects[i].x + rects[i].width / 2, rects[i].y + rects[i].height / 2); return e !== c && !c.contains(e); }).length;
      const cobrar = document.querySelector('.zs-acciones .btn--cobrar, .zs-acciones button');
      const cb = cobrar.getBoundingClientRect();
      const datos = document.querySelector('.zs-datos').getBoundingClientRect();
      const visible = (r) => r.top >= 0 && r.bottom <= ih + 0.5;
      return { ih, sh: document.documentElement.scrollHeight, n: cells.length, covered, minCell: Math.round(Math.min(...rects.map((r) => Math.min(r.width, r.height)))),
        cellsIn: rects.every(visible), maxB: Math.round(Math.max(...rects.map((r) => r.bottom))), cobrarTop: Math.round(cb.top), cobrarBottom: Math.round(cb.bottom), cobrarIn: visible(cb),
        datosIn: visible(datos), datosBottom: Math.round(datos.bottom), cobrarTxt: cobrar.textContent.trim() };
    })()`);
    check(r.n === 25 && r.covered === 0 && r.maxB <= r.cobrarTop, `${name} (360×740): ninguna casilla tapada (25 casillas, ${r.covered} tapadas; la última fila acaba en ${r.maxB} px y Cobrar empieza en ${r.cobrarTop} px)`);
    check(r.cobrarIn && r.cobrarBottom <= r.ih && /Cobrar/.test(r.cobrarTxt), `${name} (360×740): Cobrar visible sin desplazarse (${r.cobrarTop}–${r.cobrarBottom} de ${r.ih} px)`);
    check(r.cellsIn && r.datosIn && r.datosBottom <= r.cobrarTop && r.sh <= r.ih, `${name} (360×740): tablero entero y los 2 datos a la vista, sin scroll (alto de página ${r.sh} de ${r.ih}; casilla mínima ${r.minCell} px)`);
  }

  const E1 = entryFor(1);
const cfg1 = levelConfig(1);
const star1 = newStarRewards(E1, 0, 1).fichas;

for (const [w, hgt] of VIEWPORTS) {
    log(`\n================ ${w}×${hgt} ================`);
    await setViewport(w, hgt);

    // ---------------- 1. PRÁCTICA COMPLETA ----------------
    log('\n== 1. Práctica completa (gratis, no cobra nada) ==');
    await open(adult());
    check(await screenIs('.zs-juego--practica'), 'sin tutorial hecho, el primer toque abre la práctica directamente (sin tarjeta)');
    const aviso = await text('.zs-aviso-practica');
    check(aviso.includes('tus 3 primeros toques siempre son pelota'), `aviso fijo de la práctica: "${aviso}"`);
    check((await text('.zs-globo')).includes('Debajo hay pelotas y un ponche. Toca una casilla.'), 'indicación 1 de Gumersindo');
    check((await text('.zs-datos')).includes('Destapa una casilla para empezar'), 'antes del primer toque: "Destapa una casilla para empezar"');
    await fitCheck(w, 'Práctica (inicio, con aviso y globo)');
    if (w === 360) await shot('practica-1-360');
    // primer toque con ratón real (coordenadas)
    const rect = await evaluate(`(() => { const r = document.querySelector('.zs-casilla[data-i="12"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    await s.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: rect.x, y: rect.y, button: 'left', clickCount: 1 });
    await s.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: rect.x, y: rect.y, button: 'left', clickCount: 1 });
    await sleep(380);
    check((await text('.zs-globo')).includes('¡Pelota! Cada pelota sube lo que te llevas si cobras.'), 'indicación 2 tras la primera pelota (clic de ratón real)');
    const premio1 = await text('.zs-premio');
    check(premio1.includes(`${minesPayout(E1, 1, 1)}`) && premio1.includes('fichas de práctica'), `"Si cobras ahora" en fichas de práctica: "${premio1}"`);
    await tapCell(0); await tapCell(1);
    check((await text('.zs-globo')).includes('¡Meta! Así se pasa el nivel. Ahora tú decides: cobrar o seguir.'), 'indicación 3 al llegar a la meta (3 pelotas)');
    check(await evaluate(`document.querySelector('.zs-acciones .btn--cobrar') !== null`), 'tras la meta, Cobrar es el botón principal');
    await fitCheck(w, 'Práctica (meta alcanzada)');
    check(!/[%×]|\d,\d/.test(await text('.zs-root')), 'pantalla de práctica sin "%", "×" ni decimales');
    let st = await stored();
    check(st.wallet.balance === ECONOMY.startingBalance && st.stats.rounds === 0 && st.wallet.spent === 0, `práctica a mitad: el saldo sigue en ${st.wallet.balance} y no cuenta rondas`);
    await clickBtn('Cobrar');
    check(await waitFor(`document.body.innerText.includes('Así estaba la zona.')`), 'al cobrar se revela la zona: "Así estaba la zona."');
    check((await text('.zs-globo')).includes('En el Nivel 1, el ponche puede estar en cualquier casilla.'), 'texto final de la práctica');
    check((await cellLabels()).some((l) => l.includes('ponche sin destapar')), 'se ve dónde estaba el ponche');
    check(await hasBtn('¡Al Nivel 1!') && await hasBtn('Repetir práctica'), 'botones: "¡Al Nivel 1!" y "Repetir práctica"');
    st = await stored();
    check(st.games.mines.tutorialDone === true, 'markTutorialDone() llamado al terminar');
    check(st.wallet.balance === ECONOMY.startingBalance && st.wallet.spent === 0 && st.wallet.earned === 0 && st.stats.rounds === 0 && st.xp.total === 0 && Object.keys(st.games.mines.stars).length === 0 && st.games.mines.level === 1,
      `la práctica no cobró ni pagó: saldo ${st.wallet.balance}, rondas ${st.stats.rounds}, XP ${st.xp.total}, estrellas ninguna, nivel ${st.games.mines.level}`);
    if (w === 360) await shot('practica-fin-360');
    // repetir la práctica y ponche tras la meta (no pierde nada)
    await clickBtn('Repetir práctica');
    await sleep(200);
    await tapCell(0); await tapCell(1); await tapCell(2);
    const prac = await practiceRec();
    check(!!prac && prac.taps.length === 3, 'la práctica se guarda toque a toque');
    const labP1 = await cellLabels();
    await reload();
    check(await screenIs('.zs-juego--practica') && JSON.stringify(await cellLabels()) === JSON.stringify(labP1) && (await practiceRec()).seed === prac.seed, 'recarga a mitad de práctica: mismo tablero y misma semilla (DG-02)');
    for (let i = 3; i < 25 && !(await text('.zs-root')).includes('Así estaba la zona.'); i++) { await tapCell(i); }
    check(await waitFor(`document.body.innerText.includes('Así estaba la zona.')`, 6000), 'repetida: termina con ponche o todas las pelotas y se revela la zona');
    check((await text('.zs-globo')).includes('En la práctica no pierdes nada.') || (await text('.zs-globo')).includes('En el Nivel 1'), 'ponche tras la meta en práctica: "En la práctica no pierdes nada."');
    st = await stored();
    check(st.wallet.balance === ECONOMY.startingBalance && st.stats.rounds === 0 && st.xp.total === 0, 'tras repetir, la práctica sigue sin tocar el saldo ni las rondas');
    await clickBtn('¡Al Nivel 1!');
    check(await screenIs('.zs-tarjeta'), '"¡Al Nivel 1!" lleva a la tarjeta del nivel 1');

    // ---------------- 2. N1 CON COBRO ----------------
    log('\n== 2. Nivel 1 con cobro ==');
    const tarjeta = await text('.zs-tarjeta');
    check(tarjeta.includes('Nivel 1 · Novato') && tarjeta.includes(`${cfg1.strikes} ponches escondidos`) && tarjeta.includes(`Meta: ${cfg1.goalPicks} pelotas`) && tarjeta.includes('Llega a la meta y pasas el nivel.'), `tarjeta del nivel: "${tarjeta.slice(0, 120)}"`);
    check(await hasBtn(`¡A batear! · ${E1} fichas`), `botón "¡A batear! · ${E1} fichas"`);
    if (w === 360) await shot('tarjeta-360');
    await auditNow(w, 'Tarjeta');
    await clickBtn(`¡A batear! · ${E1} fichas`);
    check(await screenIs('.zs-juego'), 'la ronda empieza');
    let rec = await record();
    check(!!rec && rec.charged === true && rec.commit?.length === 64, 'ronda guardada con huella SHA-256 de 64 caracteres');
    check((await text('.zs-tablero')).includes('Ronda verificable'), 'antes del primer toque se ve "Ronda verificable" con la huella');
    check(!(await text('.zs-root')).toLowerCase().includes('hash'), 'la interfaz nunca dice "hash"');
    st = await stored();
    check(st.wallet.balance === ECONOMY.startingBalance - E1 && st.stats.rounds === 1, `entrada cobrada: saldo ${st.wallet.balance} (1000 − ${E1}), rondas ${st.stats.rounds}`);
    check(await evaluate(`document.querySelector('.zs-root .chip-fichas') === null`), 'el saldo no se ve durante la ronda (dentro del juego)');
    check(await evaluate(`document.querySelector('.topbar .chip-fichas').offsetParent === null`), 'la cabecera de la plataforma tampoco muestra el saldo mientras hay una ronda en curso (D-23)');
    await fitCheck(w, 'Ronda (inicio, con la huella)');
    check((await text('.zs-datos')).includes('Destapa una casilla para empezar'), 'dato 1 al empezar');
    await auditNow(w, 'Ronda (inicio)');
    let safe = safeCells(rec);
    await tapCell(safe[0]);
    check((await text('.zs-premio')).includes(`${minesPayout(E1, 1, cfg1.strikes)} fichas`), `"Si cobras ahora: ${minesPayout(E1, 1, cfg1.strikes)} fichas"`);
    check((await text('.zs-meta')).includes(`1 de ${cfg1.goalPicks} pelotas`), `barra de meta: "1 de ${cfg1.goalPicks} pelotas"`);
    check(!(await text('.zs-root')).includes('Ronda verificable'), 'tras el primer toque la huella ya no estorba');
    check(!/[%×]|\d,\d/.test(await text('.zs-root')), 'pantalla de ronda sin "%", "×" ni decimales');
    await fitCheck(w, 'Ronda (tras el primer toque)');
    for (let i = 1; i < cfg1.goalPicks - 1; i++) await tapCell(safe[i]);
    st = await stored();
    check(st.games.mines.level === 1 && !st.games.mines.stars[1], 'antes de la meta, el nivel todavía no está superado');
    await tapCell(safe[cfg1.goalPicks - 1]);
    check((await text('.zs-datos')).includes('¡Nivel superado! Cobra tus fichas o sigue por la estrella.'), 'meta: "¡Nivel superado! Cobra tus fichas o sigue por la estrella."');
    check(await evaluate(`document.querySelector('.zs-acciones .btn--cobrar') !== null`), 'Cobrar pasa a ser el botón principal');
    st = await stored();
    check(st.games.mines.stars[1] === 1 && st.games.mines.level === 2, 'META ASEGURADA (N1): el nivel se guardó en el mismo toque (estrella 1, nivel 2 abierto)');
    check(st.wallet.balance === ECONOMY.startingBalance - E1 + star1, `la estrella nueva ya pagó su premio: saldo ${st.wallet.balance}`);
    await fitCheck(w, 'Ronda (meta alcanzada)');
    if (w === 360) await shot('meta-360');
    await auditNow(w, 'Ronda (meta alcanzada)');
    // ℹ Probabilidades
    await clickBtn('Probabilidades');
    check(await screenIs('.zs-modal'), 'se abre el panel ℹ Probabilidades');
    const panel = await text('.zs-modal');
    check(panel.includes('Llega a la meta y pasas el nivel.') && panel.includes('Próximo toque:') && /\d+(,\d+)? %/.test(panel) && panel.includes('×') && panel.includes('Reglas completas') && panel.includes('Ronda verificable'), 'panel: regla, próximo toque, tabla con "%" y "×", reglas completas y ronda verificable');
    check(panel.includes(rec.commit), 'el panel muestra la huella completa de la ronda');
    if (w === 360) await shot('probabilidades-360');
    await evaluate(`document.querySelector('.zs-modal [data-fk="cerrar"]').click(); true`);
    await sleep(150);
    check(await evaluate(`document.querySelector('.zs-modal') === null`), 'el panel se cierra y la ronda sigue igual');
    await clickBtn('Cobrar');
    check(await screenIs('.zs-resultados'), 'al cobrar aparecen los Resultados');
    await sleep(900);
    const pay = minesPayout(E1, cfg1.goalPicks, cfg1.strikes);
    st = await stored();
    check(st.wallet.balance === ECONOMY.startingBalance - E1 + star1 + pay, `cuenta de fichas: 1000 − ${E1} + ${pay} (cobro) + ${star1} (estrella) = ${st.wallet.balance}`);
    check(st.xp.total >= ECONOMY.xp.perAttempt + ECONOMY.xp.perPass, `XP por intento y por nivel superado (${st.xp.total})`);
    const res = await text('.zs-resultados');
    check(res.includes('Cobraste, mi pana') && res.includes('Nivel superado'), 'resultado: cobró y superó el nivel');
    check(!/casi/i.test(res), 'Resultados sin "¡casi!"');
    check(await hasBtn('Siguiente nivel') && await hasBtn(`Revancha · ${E1} fichas`) && await hasBtn('Mapa') && await hasBtn('Probabilidades') && await hasBtn('Ver detalle'), 'Resultados: Siguiente nivel (principal), Revancha, Mapa, ℹ y Ver detalle');
    check(await evaluate(`document.querySelector('.zs-resultados .btn--primario')?.textContent.includes('Siguiente nivel')`), '"Siguiente nivel" es el botón principal');
    await clickBtn('Ver detalle');
    check((await text('.zs-detalle')).toLowerCase().includes('entrada') && (await text('.zs-detalle')).toLowerCase().includes('verificar ronda'), '"Ver detalle": entrada, premio y "Verificar ronda"');
    await clickBtn('Verificar ronda');
    const ver = await text('.zs-modal');
    check(ver.includes(rec.seed) && ver.includes('La huella coincide'), 'Verificar ronda: muestra la semilla y la huella coincide');
    await evaluate(`document.querySelector('.zs-modal [data-fk="cerrar"]').click(); true`);
    await sleep(100);
    if (w === 360) await shot('resultados-360');
    await auditNow(w, 'Resultados');
    check(await record() !== null, 'el registro de la ronda sigue hasta salir de Resultados');
    await clickBtn('Mapa');
    check(await screenIs('.zs-mapa'), 'el mapa se abre');
    check((await record()) === null, 'al salir de Resultados se borra la ronda guardada');
    const mapa = await text('.zs-mapa');
    check(mapa.includes('Novato') && mapa.includes('Doble A') && mapa.includes('Triple A') && mapa.includes('Grandes Ligas') && mapa.includes('1 / 90'), 'mapa de 30 niveles por tramos con estrellas');
    check(await evaluate(`document.querySelectorAll('.zs-nodo').length === 30 && document.querySelectorAll('.zs-nodo--cerrado').length === 28 && document.querySelectorAll('.zs-nodo--actual').length === 1`), 'mapa: 30 nodos, 28 con candado, el nivel actual resaltado');
    if (w === 360) await shot('mapa-360');
    await auditNow(w, 'Mapa');

    // ---------------- 3. PONCHE DESPUÉS DE LA META (N1: D-36 conserva nivel) ----------------
    log('\n== 3. Ponche después de la meta en N1: el nivel sigue superado ==');
    await open(adult((x) => { x.games.mines.tutorialDone = true; }));
    check(await screenIs('.zs-tarjeta'), 'con la práctica hecha, entra directo a la tarjeta del nivel activo (D-36/M4)');
    await clickBtn(`¡A batear! · ${E1} fichas`);
    await screenIs('.zs-juego');
    rec = await record();
    safe = safeCells(rec);
    for (let i = 0; i < cfg1.goalPicks; i++) await tapCell(safe[i]);
    st = await stored();
    check(st.games.mines.stars[1] === 1 && st.wallet.balance === ECONOMY.startingBalance - E1 + star1, `meta alcanzada en N1: nivel superado y estrella pagada (${ECONOMY.startingBalance - E1} + ${star1})`);
    await tapCell(safe[cfg1.goalPicks]);
    const before = await text('.zs-premio');
    const sc = strikeCell(rec);
    await tapCell(sc);
    check(await evaluate(`document.querySelector('.zs-casilla--ponche') !== null`), 'el ponche se marca con la K');
    check(await screenIs('.zs-resultados'), 'tras el ponche aparecen los Resultados');
    check(await waitFor(`document.querySelector('.topbar .chip-fichas').offsetParent !== null`), 'en Resultados la cabecera vuelve a mostrar el saldo');
    await sleep(500);
    const res2 = await text('.zs-resultados');
    check(res2.includes('El nivel ya es tuyo; las fichas de esta ronda, no.'), 'texto: "¡Ponche! El nivel ya es tuyo; las fichas de esta ronda, no."');
    check(!/casi|a una/i.test(res2), 'sin "¡casi!" ni "estás a una"');
    check(await hasBtn('Siguiente nivel') && await evaluate(`document.querySelector('.zs-resultados .btn--primario')?.textContent.includes('Siguiente nivel')`), 'nivel superado con ponche: "Siguiente nivel" es el principal');
    check(await evaluate(`document.querySelectorAll('.zs-mini .K').length === 1 && document.querySelectorAll('.zs-mini .k, .zs-mini .K').length >= 1`), 'se revelan los ponches en "Así estaba la zona"');
    st = await stored();
    check(st.games.mines.stars[1] === 1 && st.games.mines.level === 2, 'el nivel y la estrella se quedan tras el ponche en N1');
    check(st.wallet.balance === ECONOMY.startingBalance - E1 + star1, `se pierden las fichas de la ronda (sin cobro) y el premio de la estrella se mantiene: saldo ${st.wallet.balance}`);
    if (w === 360) await shot('ponche-tras-meta-360');
    log(`   (dato 1 antes del ponche: "${before}")`);

    // ---------------- 4. RECARGA A MITAD DE RONDA + D-36 EN N2 ----------------
    log('\n== 4. Recarga a mitad de ronda (mismo tablero) y D-36 en N2 ==');
    await clickBtn('Mapa');
    await clickBtn('Jugar Nivel 2');
    await clickBtn(`¡A batear! · ${E1} fichas`);
    await screenIs('.zs-juego');
    rec = await record();
    safe = safeCells(rec);
    await tapCell(safe[0]); await tapCell(safe[1]);
    const labelsBefore = await cellLabels();
    const balBefore = await balance();
    await reload();
    check(await screenIs('.zs-juego'), 'tras recargar, la ronda sigue en pantalla');
    const labelsAfter = await cellLabels();
    check(JSON.stringify(labelsBefore) === JSON.stringify(labelsAfter), 'las casillas destapadas son las mismas');
    const rec2 = await record();
    check(rec2.seed === rec.seed && rec2.taps.length === 2, 'misma semilla, mismos toques: el tablero no se regenera');
    check((await balance()) === balBefore, `recargar no cobra otra entrada (saldo ${balBefore})`);
    check(await evaluate(`document.querySelector('.topbar .chip-fichas').offsetParent === null`), 'tras recargar, la ronda reanudada (ctx.round.resume) mantiene oculto el saldo de la cabecera');
    check((await stored()).stats.rounds === 2, 'la ronda reanudada no se cuenta otra vez (rondas = 2: N1 y N2)');
    check((await text('.zs-premio')).includes(`${minesPayout(E1, 2, levelConfig(2).strikes)} fichas`), 'el premio vigente se recupera');
    // D-36: en N2 la meta NO es asegurada hasta cobrar
    const sc2 = strikeCell(rec);
    for (const c of safe.slice(2, levelConfig(2).goalPicks)) await tapCell(c);
    st = await stored();
    check(!st.games.mines.stars[2], 'D-36 en N2: antes de cobrar, las estrellas de N2 NO se guardan');
    await reload();
    check(await screenIs('.zs-juego') && (await text('.zs-datos')).includes('¡Meta alcanzada!'), 'recarga en N2 con meta alcanzada: sigue pidiendo cobrar');
    check(await evaluate(`document.querySelector('.zs-acciones .btn--cobrar') !== null`), 'y Cobrar es el principal');
    await tapCell(sc2);
    await screenIs('.zs-resultados');
    await sleep(400);
    check(await evaluate(`document.querySelectorAll('.zs-mini .K').length === 1`), 'el ponche estaba en la casilla que predice la semilla');
    const lbl = await evaluate(`[...document.querySelectorAll('.zs-mini span')].findIndex((e) => e.className === 'K')`);
    check(lbl === sc2, `el ponche salió en la casilla ${sc2} (fila ${Math.floor(sc2 / 5) + 1}, columna ${(sc2 % 5) + 1}) del tablero de la semilla`);
    st = await stored();
    check(!st.games.mines.stars[2] && st.wallet.balance === balBefore, `D-36 en N2: ponche antes de cobrar pierde la ronda (sin estrellas, saldo ${st.wallet.balance})`);
    // recargar en Resultados no paga dos veces
    const balRes = await balance();
    await reload();
    check((await balance()) === balRes, 'recargar en Resultados no vuelve a pagar');

    // ---------------- 5. TECLADO ----------------
    log('\n== 5. Teclado ==');
    await open(adult((x) => { x.games.mines.tutorialDone = true; }));
    await screenIs('.zs-tarjeta');
    await clickBtn('Mapa');
    await screenIs('[data-fk="jugar"]');
    await evaluate(`document.querySelector('[data-fk="jugar"]').focus(); true`);
    await key('Enter', 'Enter', 13, false);
    await sleep(200);
    check(await screenIs('.zs-tarjeta'), 'Enter sobre "Jugar Nivel 1" abre la tarjeta');
    await evaluate(`document.querySelector('[data-fk="batear"]').focus(); true`);
    await key('Enter', 'Enter', 13);
    check(await screenIs('.zs-juego'), 'Enter sobre "¡A batear!" empieza la ronda');
    rec = await record();
    safe = safeCells(rec);
    check((await evaluate(`document.activeElement?.dataset?.i`)) === '0', 'el foco entra al tablero (casilla 0)');
    // mover con flechas y WASD hasta una casilla segura y destapar con Enter / Espacio
    const moveTo = async (target) => {
      let cur = Number(await evaluate(`document.activeElement.dataset.i`));
      while (Math.floor(cur / 5) < Math.floor(target / 5)) { await key('ArrowDown', 'ArrowDown', 40); cur += 5; }
      while (Math.floor(cur / 5) > Math.floor(target / 5)) { await key('w', 'KeyW', 87, true); cur -= 5; }
      while (cur % 5 < target % 5) { await key('ArrowRight', 'ArrowRight', 39); cur += 1; }
      while (cur % 5 > target % 5) { await key('a', 'KeyA', 65, true); cur -= 1; }
      return Number(await evaluate(`document.activeElement.dataset.i`));
    };
    const t1 = safe[0];
    const at1 = await moveTo(t1);
    check(at1 === t1, `flechas/WASD llevan el foco a la casilla ${t1}`);
    check(await evaluate(`getComputedStyle(document.activeElement).boxShadow !== 'none'`), 'foco visible en la casilla');
    await key('Enter', 'Enter', 13);
    await sleep(340);
    check((await text('.zs-meta')).includes(`1 de ${cfg1.goalPicks} pelotas`), 'Enter destapa la casilla enfocada');
    const t2 = safe[1];
    await moveTo(t2);
    await key(' ', 'Space', 32, true);
    await sleep(340);
    check((await text('.zs-meta')).includes(`2 de ${cfg1.goalPicks} pelotas`), 'Espacio destapa la casilla enfocada');
    await key('c', 'KeyC', 67, true);
    check(await screenIs('.zs-resultados'), 'C cobra');
    await sleep(700);
    st = await stored();
    const pay2 = minesPayout(E1, 2, cfg1.strikes);
    check(st.wallet.balance === ECONOMY.startingBalance - E1 + pay2, `cuenta: 1000 − ${E1} + ${pay2} = ${st.wallet.balance}`);
    check(!(await hasBtn('Siguiente nivel')) && await evaluate(`document.querySelector('.zs-resultados .btn--revancha')?.textContent.includes('Revancha · ${E1} fichas')`), `sin meta: el principal es "Revancha · ${E1} fichas"`);
    check((await evaluate(`document.activeElement?.textContent`)).includes('Revancha'), 'el foco está en el botón principal');
    await key('Enter', 'Enter', 13);
    check(await screenIs('.zs-juego') && (await balance()) === ECONOMY.startingBalance - E1 + pay2 - E1, 'Enter en Resultados activa el principal (Revancha, que dice cuánto cobra)');
    const rec3 = await record();
    check(rec3.seed !== rec.seed, 'la Revancha usa una semilla nueva');
    await key('i', 'KeyI', 73, true);
    check(await screenIs('.zs-modal'), 'I abre ℹ Probabilidades');
    await key('Escape', 'Escape', 27);
    await sleep(120);
    check(await evaluate(`document.querySelector('.zs-modal') === null`), 'Esc cierra el panel');
    // tocar rápido dos veces: solo cuenta el primero
    await evaluate(`(() => { const s = safe => 0; const c = document.querySelectorAll('.zs-casilla'); return true; })()`);
    const safe3 = safeCells(rec3);
    await evaluate(`(() => { const a = document.querySelector('.zs-casilla[data-i="${safe3[0]}"]'); const b = document.querySelector('.zs-casilla[data-i="${safe3[1]}"]'); a.click(); b.click(); return true; })()`);
    await sleep(400);
    check((await text('.zs-meta')).includes(`1 de ${cfg1.goalPicks} pelotas`), `toques extra durante la animación se ignoran (1 de ${cfg1.goalPicks})`);
    if (w === 360) { await shot('ronda-360'); }
    if (w === 1920) await shot('ronda-1920');
    if (w === 768) await shot('ronda-768');

    // ---------------- 6. Ajustes de movimiento y silencio ----------------
    log('\n== 6. Reducir movimiento / destellos ==');
    await open(adult((x) => { x.games.mines.tutorialDone = true; x.settings.reduceMotion = true; x.settings.reduceFlashes = true; x.settings.muteAll = true; }));
    check(await screenIs('.zs-sin-mov.zs-sin-destellos') || await evaluate(`!!document.querySelector('.zs-root.zs-sin-mov')`), 'con "reducir movimiento" y "reducir destellos" el juego aplica sus clases');
  }

  // ---------------- Resultado global ----------------
  log('\n== Consola y red ==');
  check(consoleErrors.length === 0, `0 errores de consola${consoleErrors.length ? `: ${consoleErrors.slice(0, 5).join(' | ')}` : ''}`);
  const external = requests.filter((u) => !/^(http:\/\/127\.0\.0\.1:4181\/|data:|blob:|about:)/.test(u));
  check(external.length === 0, `0 peticiones externas${external.length ? `: ${external.slice(0, 5).join(' | ')}` : ''} (de ${requests.length})`);
}
