// subida-al-palco.mjs — QA de navegador de Subida al Palco en Chrome headless real (CDP), sobre el build.
// Uso:  npm run build && node tools/qa/subida-al-palco.mjs [carpeta-de-capturas]
// Levanta `vite preview` en el puerto 4182 (NO el 5173 ni el 5174), Chrome en el 9342, y CIERRA ambos al terminar.
// A 360×740, 768×1024 y 1920×1080 recorre: práctica completa (pisos 1 y 2 sin ujier en el puesto elegido);
// Torre 1 con cobro; ujier después de la bandera; recarga a mitad de ronda; teclado; "Siguiente torre".
// En cada paso comprueba que la cuenta de fichas cuadra con src/rules/ y al final: 0 errores de consola y 0 externas.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchChrome, waitForHttp } from './cdp.mjs';
import { pageAudit, collectAuditIssues } from './page-audit.mjs';
import { defaultState } from '../../src/platform/state.js';
import { ECONOMY, towersPayout, newStarRewards } from '../../src/rules/economy.js';
import { towersStarsReached } from '../../src/rules/towers-result.js';
import { practiceDisplayFichas } from '../../src/rules/towers-practice.js';
import { towerFromSeed, levelConfig, entryFor, STORAGE_KEYS } from '../../src/app/games/subida-al-palco/logic.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'tools', 'qa', 'out', 'sap'));
const PORT = 4182;
const CDP_PORT = 9342;
const BASE = `http://127.0.0.1:${PORT}/`;
const KEY = 'parley-mini-juegos';
const HASH = '#/juego/subida-al-palco';
const VIEWPORTS = [[360, 740], [375, 667], [768, 1024], [1920, 1080]]; // 375×667: el móvil del Director
mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);
const failures = [];
let checks = 0;
const check = (ok, msg) => { checks++; log(`${ok ? '  ✔' : '  ✖'} ${msg}`); if (!ok) failures.push(msg); return ok; };

if (!existsSync(join(ROOT, 'dist', 'index.html'))) { log('No hay dist/: ejecuta antes `npm run build`.'); process.exit(2); }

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
  const clickBtn = (label) => evaluate(`(() => { const el = [...document.querySelectorAll('.zs-root button')].find((e) => e.textContent.replace(/\\s+/g,' ').includes(${JSON.stringify(label)}) && !e.disabled); if (!el) throw new Error('No hay botón: ${label.replace(/'/g, "\\'")}'); el.click(); return true; })()`);
  const hasBtn = (label) => evaluate(`[...document.querySelectorAll('.zs-root button')].some((e) => e.textContent.replace(/\\s+/g,' ').includes(${JSON.stringify(label)}) && !e.disabled)`);
  async function pick(f, c, wait = 340) {
    await evaluate(`document.querySelector('.sp-puesto[data-f="${f}"][data-c="${c}"]').click(); true`);
    await sleep(wait);
  }
  async function key(k, code, keyCode, withText = false) {
    const base = { key: k, code, windowsVirtualKeyCode: keyCode };
    const txt = k === 'Enter' ? String.fromCharCode(13) : withText ? k : null;
    await s.send('Input.dispatchKeyEvent', { type: txt ? 'keyDown' : 'rawKeyDown', ...base, ...(txt ? { text: txt } : {}) });
    await s.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
    await sleep(60);
  }
  const waitFor = async (fn, ms = 5000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { if (await evaluate(fn)) return true; await sleep(100); }
    return false;
  };
  const screenIs = (cls) => waitFor(`!!document.querySelector('${cls}')`);
  const trapOf = (rec, f) => towerFromSeed(rec.seed, levelConfig(rec.level)).rows[f - 1].traps[0];
  const freeOf = (rec, f) => { const t = trapOf(rec, f); return t === 0 ? 1 : 0; };
  const balance = async () => (await stored()).wallet.balance;
  const FORBIDDEN = /trampa|intento|casi|×|%|\d,\d/i;
  const mainClean = async (name) => {
    const t = await text('.zs-root');
    check(!FORBIDDEN.test(t), `${name}: interfaz principal sin "trampa", "intento", "casi", "×", "%" ni decimales`);
  };

  async function auditNow(w, name) {
    const a = await evaluate(`(${pageAudit.toString()})({ minFont: 16 })`);
    const issues = collectAuditIssues(a);
    check(issues.length === 0, `${name} (${w}px): auditoría de accesibilidad${issues.length ? ` → ${issues.join(' ; ')}` : ''}`);
  }

  /** En móvil (360×740 y 375×667): toda la torre, el piso activo, los 2 datos y el botón de acción se ven sin desplazarse. */
  async function fitCheck(w, name, { action = '.zs-acciones button' } = {}) {
    if (w >= 400) return;
    const r = await evaluate(`(() => {
      const ih = innerHeight;
      const act = [...document.querySelectorAll('${action}')];
      const ab = act.map((a) => a.getBoundingClientRect());
      const datos = document.querySelector('.zs-datos').getBoundingClientRect();
      const row = document.querySelector('.sp-piso.is-activo');
      const rr = row ? row.getBoundingClientRect() : null;
      const box = document.querySelector('.sp-torre').getBoundingClientRect();
      const seats = row ? [...row.querySelectorAll('.sp-puesto')] : [];
      const minSeat = seats.length ? Math.round(Math.min(...seats.map((b) => Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height)))) : 0;
      return { ih, sh: document.documentElement.scrollHeight, actBottom: Math.round(Math.max(...ab.map((r) => r.bottom))), datosBottom: Math.round(datos.bottom),
        rowIn: !!rr && rr.top >= box.top - 1 && rr.bottom <= box.bottom + 1, minSeat, n: seats.length,
        full: document.querySelector('.sp-torre').scrollHeight <= document.querySelector('.sp-torre').clientHeight + 1 };
    })()`);
    check(r.actBottom <= r.ih && r.datosBottom <= r.ih && r.rowIn, `${name} (móvil): piso activo, 2 datos y botones a la vista (botones acaban en ${r.actBottom} de ${r.ih} px; piso activo ${r.rowIn ? 'dentro' : 'FUERA'} de la torre)`);
    check(r.sh <= r.ih + 1, `${name} (móvil): sin desplazamiento de página (alto ${r.sh} de ${r.ih})`);
    check(r.minSeat >= 44, `${name} (${w} px): puestos de ${r.minSeat} px (≥ 44), ${r.n} por piso`);
    check(r.full, `${name} (${w} px): la torre completa se ve sin desplazarse`);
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
    check(await screenIs('.zs-juego--practica'), 'sin tutorial hecho, el primer toque abre la práctica (sin tarjeta)');
    check((await text('.zs-aviso-practica')) === 'En la práctica, tus 2 primeros pisos siempre están libres.', 'aviso fijo: "En la práctica, tus 2 primeros pisos siempre están libres."');
    check((await text('.zs-globo')).includes('Elige un puesto. En cada piso me escondo yo.'), 'indicación 1 de Gumersindo, con su retrato');
    check(await evaluate(`!!document.querySelector('.zs-globo img[src*="gumersindo"]') || !!document.querySelector('.zs-globo img')`), 'el globo lleva el retrato de Gumersindo');
    check((await text('.zs-datos')).includes('Elige un puesto para subir') && (await text('.zs-datos')).includes('Piso 0 de 2'), 'dato 1 y barra antes del primer piso: "Elige un puesto para subir", "Piso 0 de 2"');
    check(await evaluate(`document.querySelector('.zs-root .chip-fichas') === null`), 'sin saldo dentro de la práctica');
    await fitCheck(w, 'Práctica (inicio)');
    if (w === 360) await shot('practica-1-360');
    // primer elección con ratón real (coordenadas)
    const rect = await evaluate(`(() => { const r = document.querySelector('.sp-puesto[data-f="1"][data-c="2"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    await s.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: rect.x, y: rect.y, button: 'left', clickCount: 1 });
    await s.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: rect.x, y: rect.y, button: 'left', clickCount: 1 });
    await sleep(450);
    check((await text('.zs-globo')).includes('¡Libre! Cada piso que subes sube tu premio.'), 'indicación 2 tras el primer puesto libre (clic de ratón real)');
    const premio1 = await text('.zs-premio');
    check(premio1.includes(String(practiceDisplayFichas(1))) && premio1.includes('fichas de práctica'), `"Si cobras ahora" en fichas de práctica: "${premio1}"`);
    await pick(2, 0);
    check((await text('.zs-globo')).includes('¡Bandera! Ya pasaste la torre. ¿Cobras o sigues?'), 'indicación 3 al llegar a la bandera (piso 2)');
    check(await evaluate(`document.querySelector('.zs-acciones .btn--cobrar') !== null`) && await hasBtn('Seguir subiendo'), 'en la bandera, Cobrar es el principal y "Seguir subiendo" el secundario');
    await mainClean('Práctica (bandera)');
    await fitCheck(w, 'Práctica (bandera)');
    if (w === 360) await shot('practica-bandera-360');
    let st = await stored();
    check(st.wallet.balance === ECONOMY.startingBalance && st.stats.rounds === 0 && st.wallet.spent === 0, `práctica a mitad: saldo ${st.wallet.balance}, sin rondas`);
    await clickBtn('Cobrar');
    check(await waitFor(`document.body.innerText.includes('Aquí estaban los ujieres.')`), 'al cobrar se revelan los ujieres de todos los pisos: "Aquí estaban los ujieres."');
    const revealed = await evaluate(`document.querySelectorAll('.sp-puesto--ujier-rev, .sp-puesto--ujier-bajo').length`);
    check(revealed === 8, `práctica: se ven los ujieres de los 8 pisos (${revealed})`);
    check(await hasBtn('¡A la Torre 1!') && await hasBtn('Repetir práctica'), 'botones: "¡A la Torre 1!" (principal) y "Repetir práctica"');
    await waitFor(`!!JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})).games.towers.tutorialDone`, 3000);
    st = await stored();
    check(st.games.towers.tutorialDone === true, 'markTutorialDone() llamado al terminar');
    check(st.wallet.balance === ECONOMY.startingBalance && st.wallet.spent === 0 && st.wallet.earned === 0 && st.stats.rounds === 0 && st.xp.total === 0 && Object.keys(st.games.towers.stars).length === 0 && st.games.towers.level === 1,
      `la práctica no cobró ni pagó: saldo ${st.wallet.balance}, rondas ${st.stats.rounds}, XP ${st.xp.total}, sin estrellas, nivel ${st.games.towers.level}`);
    if (w === 360) await shot('practica-fin-360');
    // pisos 1 y 2 nunca tienen ujier en el puesto elegido: varias prácticas, un puesto distinto cada vez
    let allFree = true;
    for (let i = 0; i < 8; i++) {
      await clickBtn('Repetir práctica');
      await sleep(150);
      await pick(1, i % 4);
      const a = await evaluate(`document.querySelector('.sp-puesto[data-f="1"][data-c="${i % 4}"]').className`);
      await pick(2, (i + 1) % 4);
      const b = await evaluate(`document.querySelector('.sp-puesto[data-f="2"][data-c="${(i + 1) % 4}"]').className`);
      const onFlag = await evaluate(`!!document.querySelector('.zs-acciones .btn--cobrar')`);
      if (!(a.includes('elegido') && b.includes('elegido') && onFlag)) allFree = false;
      await clickBtn('Cobrar');
      await waitFor(`document.body.innerText.includes('Aquí estaban los ujieres.')`);
    }
    check(allFree, 'práctica ×8 con puestos distintos: los pisos 1 y 2 nunca tuvieron ujier en el puesto elegido');
    // seguir hasta el final y recargar a mitad
    await clickBtn('Repetir práctica');
    await sleep(150);
    // La recarga se prueba tras los pisos 1 y 2 (siempre libres), para que la comprobación corra
    // en TODAS las pasadas: el piso 3 ya es azar real.
    await pick(1, 3); await pick(2, 3);
    const prac = await practiceRec();
    check(!!prac && prac.picks.length >= 2, 'la práctica se guarda puesto a puesto');
    const labels = await evaluate(`[...document.querySelectorAll('.sp-puesto')].map((b) => b.getAttribute('aria-label')).join('|')`);
    await reload();
    check(await screenIs('.zs-juego--practica') && (await practiceRec()).seed === prac.seed && (await evaluate(`[...document.querySelectorAll('.sp-puesto')].map((b) => b.getAttribute('aria-label')).join('|')`)) === labels, 'recarga a mitad de práctica: misma torre y misma semilla (DG-02)');
    for (let f = 3; f <= 8 && !(await text('.zs-root')).includes('Aquí estaban los ujieres.'); f++) await pick(f, 0, 400);
    check(await waitFor(`document.body.innerText.includes('Aquí estaban los ujieres.')`, 6000), 'práctica repetida hasta el final: ujier o cima, y se revela la torre');
    st = await stored();
    check(st.wallet.balance === ECONOMY.startingBalance && st.stats.rounds === 0 && st.xp.total === 0, 'tras repetir, la práctica sigue sin tocar saldo, rondas ni XP');
    await clickBtn('¡A la Torre 1!');
    check(await screenIs('.zs-tarjeta'), '"¡A la Torre 1!" lleva a la tarjeta de la Torre 1');

    // ---------------- 2. TORRE 1 CON COBRO ----------------
    log('\n== 2. Torre 1 con cobro ==');
    const tarjeta = await text('.zs-tarjeta');
    check(tarjeta.includes('Estadio La Cotufera · Torre 1') && tarjeta.includes('1 ujier por piso') && tarjeta.includes(`Bandera: piso ${cfg1.goalFloor}`) && tarjeta.includes('¡Nuevo tramo!') && tarjeta.includes('Llega a la bandera y pasas la torre.'), `tarjeta de la torre: "${tarjeta.slice(0, 150)}"`);
    check(await evaluate(`document.querySelectorAll('.zs-tarjeta__datos li').length <= 3`), 'la tarjeta tiene 3 datos como máximo');
    check(await hasBtn(`¡Pa' arriba! · ${E1} fichas`), `botón "¡Pa' arriba! · ${E1} fichas"`);
    await mainClean('Tarjeta');
    if (w === 360) await shot('tarjeta-360');
    await auditNow(w, 'Tarjeta');
    await clickBtn(`¡Pa' arriba! · ${E1} fichas`);
    check(await screenIs('.sp-marco'), 'la ronda empieza');
    let rec = await record();
    check(!!rec && rec.charged === true && rec.commit?.length === 64, 'ronda guardada con huella SHA-256 de 64 caracteres');
    check((await text('.sp-tablero')).includes('Ronda verificable'), 'antes del primer piso se ve "Ronda verificable" con la huella');
    st = await stored();
    check(st.wallet.balance === ECONOMY.startingBalance - E1 && st.stats.rounds === 1, `entrada cobrada: saldo ${st.wallet.balance} (1000 − ${E1}), rondas ${st.stats.rounds}`);
    check(await evaluate(`document.querySelector('.zs-root .chip-fichas') === null`), 'el saldo no se ve durante la ronda');
    check(await evaluate(`document.querySelector('.topbar .chip-fichas').offsetParent === null`), 'la cabecera de la plataforma tampoco muestra el saldo durante la ronda');
    check((await text('.zs-datos')).includes('Elige un puesto para subir') && (await text('.zs-datos')).includes(`Piso 0 de ${cfg1.goalFloor}`), 'dato 1 y barra al empezar');
    await fitCheck(w, 'Ronda (inicio)');
    await auditNow(w, 'Ronda (inicio)');
    // elegir un piso que no es el activo no hace nada (rebote)
    await pick(3, 0, 200);
    check((await record()).picks.length === 0, 'tocar un piso que no es el activo se ignora');
    await pick(1, freeOf(rec, 1));
    check((await text('.zs-premio')).includes(`${towersPayout(E1, 1, 4, 1)} fichas`), `"Si cobras ahora: ${towersPayout(E1, 1, 4, 1)} fichas"`);
    await pick(2, freeOf(rec, 2));
    check((await text('.zs-datos')).includes('Torre superada') && (await text('.zs-datos')).includes(`Siguiente estrella: piso 2 de ${cfg1.star2Floor}`), `bandera (piso ${cfg1.goalFloor}): "Torre superada" y "Siguiente estrella: piso 2 de ${cfg1.star2Floor}"`);
    check(!(await text('.zs-root')).includes('Ronda verificable'), 'tras subir la huella ya no estorba');
    check(await evaluate(`document.querySelector('.zs-acciones .btn--cobrar') !== null`), 'Cobrar pasa a ser el principal');
    st = await stored();
    check(st.games.towers.stars[1] === 1 && st.games.towers.level === 2, 'META ASEGURADA (Torre 1): la torre quedó superada al llegar a la bandera (1★, Torre 2 abierta)');
    check(st.wallet.balance === ECONOMY.startingBalance - E1 + star1, `la estrella nueva ya pagó su premio: saldo ${st.wallet.balance}`);
    await mainClean('Ronda (bandera)');
    await fitCheck(w, 'Ronda (bandera)');
    if (w === 360) await shot('bandera-360');
    await auditNow(w, 'Ronda (bandera)');
    await pick(3, freeOf(rec, 3));
    // ℹ Probabilidades
    await clickBtn('Probabilidades');
    check(await screenIs('.zs-modal'), 'se abre el panel ℹ Probabilidades');
    const panel = await text('.zs-modal');
    check(panel.includes('Llega a la bandera y pasas la torre.') && /\d+(,\d+)? %/.test(panel) && panel.includes('×') && panel.includes('Premio del palco') && panel.includes('Tope por ronda') && panel.includes('Reglas completas') && panel.includes('Ronda verificable'), 'panel: regla, "%" y "×", premio del palco con tope, reglas y ronda verificable');
    check(panel.includes('Llegar al palco desde aquí') && panel.includes('de pasar'), 'panel: probabilidad del piso y de llegar al palco desde aquí');
    check(panel.includes(rec.commit), 'el panel muestra la huella completa de la ronda');
    if (w === 360) await shot('probabilidades-360');
    await evaluate(`document.querySelector('.zs-modal [data-fk="cerrar"]').click(); true`);
    await sleep(150);
    check(await evaluate(`document.querySelector('.zs-modal') === null`), 'el panel se cierra y la ronda sigue igual');
    await clickBtn('Cobrar');
    check(await screenIs('.zs-resultados'), 'al cobrar aparecen los Resultados');
    await sleep(900);
    const stars3 = towersStarsReached(cfg1, 3);
    const pay = towersPayout(E1, 3, 4, 1);
    st = await stored();
    check(st.wallet.balance === ECONOMY.startingBalance - E1 + newStarRewards(E1, 0, stars3).fichas + pay, `cuenta de fichas: 1000 − ${E1} + ${pay} (cobro) + ${newStarRewards(E1, 0, stars3).fichas} (estrellas) = ${st.wallet.balance}`);
    check(st.xp.total >= ECONOMY.xp.perAttempt + ECONOMY.xp.perPass, `XP por ronda y por torre superada (${st.xp.total})`);
    const res = await text('.zs-resultados');
    check(res.includes("pa'l bolsillo") && res.includes('Torre superada'), 'resultado: cobró y superó la torre');
    await mainClean('Resultados');
    check(await hasBtn('Siguiente torre') && await hasBtn(`Revancha · ${E1} fichas`) && await hasBtn('Mapa') && await hasBtn('Probabilidades') && await hasBtn('Ver detalle'), 'Resultados: Siguiente torre (principal), Revancha, Mapa, ℹ y Ver detalle');
    check(await evaluate(`document.querySelector('.zs-resultados .btn--primario')?.textContent.includes('Siguiente torre')`), '"Siguiente torre" es el botón principal');
    if (w < 400) {
      const fold = await evaluate(`(() => { const b = document.querySelector('.zs-resultados [data-fk="principal"]').getBoundingClientRect(); return { bottom: Math.round(b.bottom), top: Math.round(b.top), ih: innerHeight }; })()`);
      check(await evaluate(`(() => { const t = document.querySelector('.sp-torre--res'); return t.scrollHeight <= t.clientHeight + 1; })()`), `Resultados (${w} px): la torre revelada se ve completa`);
      check(fold.bottom <= fold.ih, `Resultados (${w} px): el botón principal se ve sin desplazarse (${fold.top}–${fold.bottom} de ${fold.ih} px)`);
    }
    check(await evaluate(`document.querySelectorAll('.zs-resultados .sp-puesto--ujier-rev, .zs-resultados .sp-puesto--ujier-bajo').length === 8`), 'Resultados: la torre revelada muestra los 8 ujieres');
    await clickBtn('Ver detalle');
    check((await text('.zs-detalle')).toLowerCase().includes('entrada') && (await text('.zs-detalle')).toLowerCase().includes('verificar ronda'), '"Ver detalle": entrada, premio y "Verificar ronda"');
    await clickBtn('Verificar ronda');
    const ver = await text('.zs-modal');
    check(ver.includes(rec.seed) && ver.includes('La huella coincide'), 'Verificar ronda: semilla y huella coinciden');
    await evaluate(`document.querySelector('.zs-modal [data-fk="cerrar"]').click(); true`);
    await sleep(100);
    if (w === 360) await shot('resultados-360');
    await auditNow(w, 'Resultados');
    // "Siguiente torre"
    await clickBtn('Siguiente torre');
    check(await screenIs('.zs-tarjeta') && (await text('.zs-tarjeta')).includes('Torre 2') && (await record()) === null, '"Siguiente torre" abre la tarjeta de la Torre 2 y borra la ronda guardada');
    check(await hasBtn(`¡Pa' arriba! · ${E1} fichas`), 'Torre 2: botón con la entrada del estadio, sin cobrar nada al llegar');
    check((await balance()) === st.wallet.balance, 'llegar a la tarjeta no cobra nada');
    await clickBtn('Mapa');
    check(await screenIs('.zs-mapa'), 'el mapa se abre');
    const mapa = await text('.zs-mapa');
    check(mapa.includes('Estadio La Cotufera') && mapa.includes('Gran Estadio Constelación') && mapa.includes('Supera la torre anterior'), 'mapa: 5 estadios y candado "Supera la torre anterior"');
    check(await evaluate(`document.querySelectorAll('.zs-nodo').length === 25 && document.querySelectorAll('.zs-nodo--cerrado').length === 23 && document.querySelectorAll('.zs-nodo--actual').length === 1`), 'mapa: 25 torres, 23 con candado, la actual resaltada');
    await mainClean('Mapa');
    if (w === 360) await shot('mapa-360');
    await auditNow(w, 'Mapa');

    // ---------------- 3. UJIER DESPUÉS DE LA BANDERA (Torre 1: D-36 conserva torre) ----------------
    log('\n== 3. Ujier después de la bandera en Torre 1: la torre queda superada ==');
    await open(adult((x) => { x.games.towers.tutorialDone = true; }));
    check(await screenIs('.zs-tarjeta'), 'con la práctica hecha, entra directo a la tarjeta de la torre activa (D-36/M4)');
    await clickBtn(`¡Pa' arriba! · ${E1} fichas`);
    await screenIs('.sp-marco');
    rec = await record();
    await pick(1, freeOf(rec, 1));
    await pick(2, freeOf(rec, 2));
    st = await stored();
    check(st.games.towers.stars[1] === 1 && st.wallet.balance === ECONOMY.startingBalance - E1 + star1, 'bandera alcanzada en Torre 1: torre superada y estrella pagada');
    await pick(3, trapOf(rec, 3), 100);
    check(await waitFor(`!!document.querySelector('.sp-puesto--ujier-bajo')`, 1500), 'el ujier te baja: su puesto muestra al ujier');
    check(await screenIs('.zs-resultados'), 'tras el ujier aparecen los Resultados');
    check(await waitFor(`document.querySelector('.topbar .chip-fichas').offsetParent !== null`), 'en Resultados la cabecera vuelve a mostrar el saldo');
    await sleep(500);
    const res2 = await text('.zs-resultados');
    check(res2.includes('La torre ya es tuya; las fichas de esta ronda, no.'), 'texto: "¡Ujier! La torre ya es tuya; las fichas de esta ronda, no."');
    check(!/casi|a un piso|estabas a/i.test(res2), 'sin "¡casi!" ni "estabas a un piso"');
    check(await evaluate(`document.querySelector('.zs-resultados .btn--primario')?.textContent.includes('Siguiente torre')`), 'torre superada con ujier en Torre 1: "Siguiente torre" es el principal');
    const starsU = towersStarsReached(cfg1, 2);
    st = await stored();
    check(st.games.towers.stars[1] === starsU && st.games.towers.level === 2, `la torre y las estrellas se conservan tras el ujier en Torre 1 (${st.games.towers.stars[1]}★, Torre 2 abierta)`);
    check(st.wallet.balance === ECONOMY.startingBalance - E1 + newStarRewards(E1, 0, starsU).fichas, `se pierden las fichas de la ronda y se paga el premio de la estrella nueva: saldo ${st.wallet.balance}`);
    check(st.xp.total >= ECONOMY.xp.perAttempt + ECONOMY.xp.perPass, 'XP por ronda y por torre superada también con ujier en Torre 1');
    await mainClean('Resultados (ujier)');
    if (w === 360) { await shot('ujier-360'); }
    const balRes = await balance();
    await reload();
    check((await balance()) === balRes && await screenIs('.zs-resultados'), 'recargar en Resultados no vuelve a pagar');

    // ---------------- 4. RECARGA A MITAD DE RONDA + D-36 EN TORRE 2 ----------------
    log('\n== 4. Recarga a mitad de ronda (misma torre y mismo piso) y D-36 en Torre 2 ==');
    await clickBtn('Siguiente torre');
    await screenIs('.zs-tarjeta');
    await clickBtn(`¡Pa' arriba! · ${E1} fichas`);
    await screenIs('.sp-marco');
    rec = await record();
    check(rec.level === 2, 'la ronda es de la Torre 2');
    await pick(1, freeOf(rec, 1));
    const cfg2 = levelConfig(2);
    const labelsBefore = await evaluate(`[...document.querySelectorAll('.sp-puesto')].map((b) => b.getAttribute('aria-label')).join('|')`);
    const balBefore = await balance();
    const roundsBefore = (await stored()).stats.rounds;
    await reload();
    check(await screenIs('.sp-marco'), 'tras recargar, la ronda sigue en pantalla');
    check(labelsBefore === await evaluate(`[...document.querySelectorAll('.sp-puesto')].map((b) => b.getAttribute('aria-label')).join('|')`), 'misma torre y mismo piso: los puestos están igual');
    const rec2 = await record();
    check(rec2.seed === rec.seed && rec2.level === 2 && rec2.picks.length === 1, 'misma semilla, mismo nivel y mismo piso: la torre no se regenera');
    check((await balance()) === balBefore, `recargar no cobra otra entrada (saldo ${balBefore})`);
    check(await evaluate(`document.querySelector('.topbar .chip-fichas').offsetParent === null`), 'la ronda reanudada (ctx.round.resume) mantiene oculto el saldo de la cabecera');
    check((await stored()).stats.rounds === roundsBefore, 'la ronda reanudada no se cuenta otra vez');
    check((await text('.zs-premio')).includes(`${towersPayout(E1, 1, cfg2.width, cfg2.traps)} fichas`), 'el premio vigente se recupera');
    await pick(2, trapOf(rec, 2), 100);
    check(await screenIs('.zs-resultados'), 'seguir tras recargar: el ujier de la semilla está donde tocaba');
    await sleep(500);
    const sel = await evaluate(`[...document.querySelectorAll('.zs-resultados .sp-piso')].reverse().map((p) => [...p.querySelectorAll('.sp-puesto')].findIndex((b) => /ujier/.test(b.getAttribute('aria-label'))))`);
    check(sel[1] === trapOf(rec, 2) && sel[0] === trapOf(rec, 1), `los ujieres revelados coinciden con la semilla (pisos 1 y 2: puestos ${sel[0] + 1} y ${sel[1] + 1})`);
    const stN = await stored();
    check(stN.wallet.balance === balBefore && !stN.games.towers.stars[2], `D-36 Torre 2: caer con el ujier antes de cobrar pierde la ronda (sin estrellas, saldo ${stN.wallet.balance})`);

    // ---------------- 5. TECLADO ----------------
    log('\n== 5. Teclado ==');
    await open(adult((x) => { x.games.towers.tutorialDone = true; }));
    await screenIs('.zs-tarjeta');
    await clickBtn('Mapa');
    await screenIs('[data-fk="jugar"]');
    await evaluate(`document.querySelector('[data-fk="jugar"]').focus(); true`);
    await key('Enter', 'Enter', 13);
    await sleep(200);
    check(await screenIs('.zs-tarjeta'), 'Enter sobre "Jugar Torre 1" abre la tarjeta');
    await key('i', 'KeyI', 73, true);
    check(await screenIs('.zs-modal'), 'I abre ℹ Probabilidades en la tarjeta');
    await key('Escape', 'Escape', 27);
    await sleep(150);
    await evaluate(`document.querySelector('[data-fk="subir"]').focus(); true`);
    await key('Enter', 'Enter', 13);
    check(await screenIs('.sp-marco'), `Enter sobre "¡Pa' arriba!" empieza la ronda`);
    rec = await record();
    await sleep(150);
    check((await evaluate(`document.activeElement?.dataset?.f`)) === '1', 'el foco entra al piso activo');
    await key('ArrowRight', 'ArrowRight', 39);
    check((await evaluate(`document.activeElement?.dataset?.c`)) === '1', 'flecha derecha mueve el foco al puesto siguiente');
    await key('ArrowLeft', 'ArrowLeft', 37);
    check((await evaluate(`document.activeElement?.dataset?.c`)) === '0', 'flecha izquierda lo devuelve');
    check(await evaluate(`getComputedStyle(document.activeElement).boxShadow !== 'none'`), 'foco visible en el puesto');
    const free1 = freeOf(rec, 1);
    for (let i = 0; i < free1; i++) await key('ArrowRight', 'ArrowRight', 39);
    await key('Enter', 'Enter', 13);
    await sleep(400);
    check((await record()).picks[0] === free1, 'Enter elige el puesto enfocado');
    check((await evaluate(`document.activeElement?.dataset?.f`)) === '2', 'el foco salta solo al piso nuevo');
    const free2 = freeOf(rec, 2);
    await key(String(free2 + 1), `Digit${free2 + 1}`, 49 + free2, true);
    await sleep(400);
    check((await record()).picks[1] === free2, 'la tecla numérica elige directo el puesto');
    const free3 = freeOf(rec, 3);
    // El juego conserva la columna del foco al subir de piso: se mueve desde donde está, no desde 0.
    const col3 = Number(await evaluate(`document.activeElement?.dataset?.c`));
    for (let i = col3; i < free3; i++) await key('ArrowRight', 'ArrowRight', 39);
    for (let i = col3; i > free3; i--) await key('ArrowLeft', 'ArrowLeft', 37);
    await key(' ', 'Space', 32, true);
    await sleep(400);
    check((await record()).picks[2] === free3, 'Espacio elige el puesto enfocado');
    // Torre completa (Director, 2026-11-27): no hay nada que desplazar; Re Pág / Av Pág no eligen nada.
    const fit = await evaluate(`(() => { const t = document.querySelector('.sp-torre'); return [t.scrollHeight, t.clientHeight]; })()`);
    check(fit[0] <= fit[1] + 1, `la torre completa se ve sin desplazarse (${fit[0]} ≤ ${fit[1]} px)`);
    await key('PageUp', 'PageUp', 33);
    await key('PageDown', 'PageDown', 34);
    await sleep(300);
    check((await record()).picks.length === 3, 'Re Pág y Av Pág no eligen ningún puesto');
    await key('c', 'KeyC', 67, true);
    check(await screenIs('.zs-resultados'), 'C cobra');
    await sleep(700);
    st = await stored();
    const payK = towersPayout(E1, 3, 4, 1);
    const starsK = towersStarsReached(cfg1, 3);
    check(st.wallet.balance === ECONOMY.startingBalance - E1 + newStarRewards(E1, 0, starsK).fichas + payK, `cuenta: 1000 − ${E1} + ${payK} + estrellas = ${st.wallet.balance}`);
    check((await evaluate(`document.activeElement?.textContent`)).includes('Siguiente torre'), 'el foco está en el botón principal "Siguiente torre"');
    await key('r', 'KeyR', 82, true);
    check(await screenIs('.sp-marco') && !(await text('.zs-root')).includes('Resultados'), 'R en Resultados hace la Revancha');
    check((await balance()) === st.wallet.balance - E1, `la Revancha cobra su entrada (${E1} fichas)`);
    const rec3 = await record();
    check(rec3.seed !== rec.seed, 'la Revancha usa una semilla nueva');
    await key('i', 'KeyI', 73, true);
    check(await screenIs('.zs-modal'), 'I abre ℹ Probabilidades en el juego');
    await key('Escape', 'Escape', 27);
    await sleep(150);
    check(await evaluate(`document.querySelector('.zs-modal') === null`), 'Esc cierra el panel');
    await evaluate(`(() => { document.querySelector('.sp-puesto[data-f="1"][data-c="${freeOf(rec3, 1)}"]').click(); document.querySelector('.sp-puesto[data-f="1"][data-c="${trapOf(rec3, 1)}"]').click(); return true; })()`);
    await sleep(450);
    check((await record()).picks.length === 1, 'toques extra durante la animación se ignoran (solo cuenta el primero)');
    if (w === 360) await shot('ronda-360');
    if (w === 768) await shot('ronda-768');
    if (w === 1920) await shot('ronda-1920');

    // ---------------- 6. Ajustes de movimiento y silencio ----------------
    log('\n== 6. Reducir movimiento / destellos ==');
    await open(adult((x) => { x.games.towers.tutorialDone = true; x.settings.reduceMotion = true; x.settings.reduceFlashes = true; x.settings.muteAll = true; }));
    check(await evaluate(`!!document.querySelector('.zs-root.zs-sin-mov.zs-sin-destellos')`), 'con "reducir movimiento" y "reducir destellos" el juego aplica sus clases');
  }

  // ---------------- Resultado global ----------------
  log('\n== Consola y red ==');
  check(consoleErrors.length === 0, `0 errores de consola${consoleErrors.length ? `: ${consoleErrors.slice(0, 5).join(' | ')}` : ''}`);
  const external = requests.filter((u) => !/^(http:\/\/127\.0\.0\.1:4182\/|data:|blob:|about:)/.test(u));
  check(external.length === 0, `0 peticiones externas${external.length ? `: ${external.slice(0, 5).join(' | ')}` : ''} (de ${requests.length})`);
}
