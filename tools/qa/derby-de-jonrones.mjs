// derby-de-jonrones.mjs — QA de navegador de Derby de Jonrones en Chrome headless real (CDP), sobre el build.
// Uso:  node ./node_modules/vite/bin/vite.js build && node tools/qa/derby-de-jonrones.mjs [carpeta-de-capturas]
// Puertos: vite preview en 4183, Chrome CDP en 9343. Cierra ambos al terminar.
// Valida en 360×740, 375×667 y 1280×800: entrada desde lobby, práctica completa (3 lanzamientos,
// 0 fichas), ronda real en N1 (0 scroll horizontal y 0 scroll vertical en vista de juego),
// resultados + sobre (si aplica) + "Ver detalle", mapa de 30 lanzadores, 0 errores y 0 externas.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchChrome, waitForHttp } from './cdp.mjs';
import { pageAudit, collectAuditIssues } from './page-audit.mjs';
import { defaultState } from '../../src/platform/state.js';
import { ECONOMY } from '../../src/rules/economy.js';
import { entryFor } from '../../src/app/games/derby-de-jonrones/logic.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'tools', 'qa', 'out', 'ddj'));
const PORT = 4183;
const CDP_PORT = 9343;
const BASE = `http://127.0.0.1:${PORT}/`;
const KEY = 'parley-mini-juegos';
const VIEWPORTS = [[360, 740], [375, 667], [1280, 800]];
mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);
const failures = [];
let checks = 0;
const check = (ok, msg) => { checks++; log(`${ok ? '  ✔' : '  ✖'} ${msg}`); if (!ok) failures.push(msg); return ok; };

if (!existsSync(join(ROOT, 'dist', 'index.html'))) {
  log('No hay dist/: ejecuta antes el build de Vite.');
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
  const audits = [];
  await s.send('Page.enable');
  await s.send('Runtime.enable');
  await s.send('Network.enable');
  await s.send('Log.enable');
  s.on('Runtime.consoleAPICalled', (p) => { if (p.type === 'error' || p.type === 'assert') consoleErrors.push(p.args.map((a) => a.value ?? a.description).join(' ')); });
  s.on('Runtime.exceptionThrown', (p) => consoleErrors.push(`Excepción: ${p.exceptionDetails.exception?.description ?? p.exceptionDetails.text}`));
  s.on('Log.entryAdded', (p) => { if (p.entry.level === 'error') consoleErrors.push(`Log: ${p.entry.text} ${p.entry.url ?? ''}`); });
  s.on('Network.requestWillBeSent', (p) => requests.push(p.request.url));

  const ev = async (expr) => {
    const r = await s.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const setVp = async (w, h) => {
    await s.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 768 });
    await s.send('Emulation.setTouchEmulationEnabled', { enabled: w < 768 });
  };
  const shot = async (name) => {
    const { data } = await s.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(OUT, `${name}.png`), Buffer.from(data, 'base64'));
  };
  const waitFor = async (sel, ms = 8000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if (await ev(`Boolean(document.querySelector(${JSON.stringify(sel)}))`)) return true;
      await sleep(80);
    }
    return false;
  };
  const click = async (sel) => {
    const ok = await ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; el.click(); return true; })()`);
    if (!ok) throw new Error(`No encontrado: ${sel}`);
    await sleep(160);
  };
  const auditScreen = async (label, vp, { checkVertical = false } = {}) => {
    const a = await ev(`(${pageAudit.toString()})({ minFont: 16, minTarget: 44, minContrast: 4.5 })`);
    const vert = await ev('({ scrollHeight: document.documentElement.scrollHeight, innerHeight: window.innerHeight })');
    const rec = { label, vp: `${vp[0]}×${vp[1]}`, ...a, ...vert, verticalScroll: vert.scrollHeight > vert.innerHeight + 2 };
    audits.push(rec);
    check(!a.horizontalScroll, `[${label} ${rec.vp}] sin scroll horizontal (scrollW=${a.scrollWidth})`);
    if (checkVertical) {
      check(!rec.verticalScroll, `[${label} ${rec.vp}] vista de juego sin scroll vertical (scrollH=${vert.scrollHeight} ≤ ${vert.innerHeight})`);
    }
    check(a.smallText.length === 0, `[${label} ${rec.vp}] texto ≥ 16 px (${a.smallText.length} pequeños)`);
    check(a.smallTargets.length === 0, `[${label} ${rec.vp}] targets ≥ 44 px (${a.smallTargets.length} pequeños)`);
    check(a.lowContrast.length === 0, `[${label} ${rec.vp}] contraste ≥ 4,5:1 (${a.lowContrast.length} bajos${a.lowContrast.length ? ': ' + a.lowContrast.slice(0, 3).join(', ') : ''})`);
    check((a.internalOverflow?.length ?? 0) === 0, `[${label} ${rec.vp}] 0 overflow interno (${a.internalOverflow?.slice(0, 3).join(' | ') || 'ok'})`);
    check((a.overlaps?.length ?? 0) === 0, `[${label} ${rec.vp}] 0 colisiones (${a.overlaps?.slice(0, 3).join(' | ') || 'ok'})`);
    check((a.collapsedText?.length ?? 0) === 0, `[${label} ${rec.vp}] 0 texto colapsado (${a.collapsedText?.slice(0, 3).join(' | ') || 'ok'})`);
    return rec;
  };

  // Helper: esperar a que un lanzamiento esté cerca de idealAt y disparar swing en el botón ¡BATEAR!
  const swingOnNextPitch = async (offsetMs = 0) => {
    const t0 = Date.now();
    while (Date.now() - t0 < 6000) {
      const info = await ev(`(() => {
        const c = document.querySelector('[data-ddj="campo"]');
        if (!c) return null;
        return { phase: c.dataset.ddjPhase, ideal: Number(c.dataset.ddjIdeal || 0), now: performance.now() };
      })()`);
      if (info && info.phase === 'flight' && info.ideal > 0) {
        const waitMs = Math.max(0, info.ideal + offsetMs - info.now);
        if (waitMs > 12) await sleep(waitMs);
        await ev(`(() => {
          const btn = document.querySelector('[data-ddj="batear"]');
          if (btn) btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }));
        })()`);
        return true;
      }
      await sleep(30);
    }
    return false;
  };

  // --- 1. Sembrar estado adulto y entrar desde el Lobby ---
  await setVp(360, 740);
  await s.send('Page.navigate', { url: BASE });
  await sleep(350);
  const st = defaultState();
  st.age = 'adult';
  await ev(`localStorage.clear(); localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(JSON.stringify(st))});`);
  await s.send('Page.navigate', { url: `${BASE}?qa=1#/lobby` });
  await waitFor('a[href="#/juego/derby-de-jonrones"]');
  await click('a[href="#/juego/derby-de-jonrones"]');
  check(await waitFor('[data-ddj="campo"]'), 'entrada desde lobby en 1.ª visita abre directo la práctica guiada (S-10)');
  await sleep(200);
  await shot('practica-360');
  await auditScreen('practica', [360, 740], { checkVertical: true });

  for (let i = 0; i < 3; i++) {
    const ok = await swingOnNextPitch(0);
    check(ok, `práctica: swing ${i + 1}/3 ejecutado en vuelo`);
    await sleep(300);
  }
  check(await waitFor('[data-ddj="ir-nivel"]', 8000), 'práctica termina y muestra "¡Ahora, de verdad!"');
  const balAfterPractice = await ev(`JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})).wallet.balance`);
  check(balAfterPractice === ECONOMY.startingBalance, `práctica no descuenta fichas (saldo=${balAfterPractice})`);
  await shot('practica-fin-360');

  // --- 3. Ir al Lanzador N1 y probar 0 scroll en 360×740, 375×667 y 1280×800 ---
  await click('[data-ddj="ir-nivel"]');
  check(await waitFor('[data-ddj="jugar"]'), 'tarjeta del Lanzador N1 visible tras práctica');
  await shot('tarjeta-n1-360');
  await auditScreen('tarjeta-n1', [360, 740]);

  // Modal Probabilidades
  await click('[data-ddj="info"]');
  check(await waitFor('.zs-modal'), 'modal "ℹ Probabilidades" se abre desde tarjeta');
  await shot('probabilidades-360');
  await click('.zs-modal__cerrar');

  // Iniciar ronda real N1
  await click('[data-ddj="jugar"]');
  check(await waitFor('[data-ddj="campo"]'), 'ronda real N1 iniciada en Canvas 2D');
  const balAfterEntry = await ev(`JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})).wallet.balance`);
  check(balAfterEntry === ECONOMY.startingBalance - entryFor(1), `entrada N1 descontada (${balAfterEntry})`);

  for (const vp of VIEWPORTS) {
    await setVp(vp[0], vp[1]);
    await sleep(160);
    await shot(`ronda-${vp[0]}x${vp[1]}`);
    await auditScreen('ronda', vp, { checkVertical: true });
  }
  await setVp(360, 740);

  // Jugar lanzamientos hasta llegar a Resultados (6 HR = Barrida o 4 outs)
  let reachedResults = false;
  for (let i = 0; i < 12; i++) {
    if (await ev('Boolean(document.querySelector(\'[data-ddj="resultados"]\'))')) { reachedResults = true; break; }
    await swingOnNextPitch(0);
    await sleep(350);
  }
  if (!reachedResults) reachedResults = await waitFor('[data-ddj="resultados"]', 6000);
  check(reachedResults, 'ronda real N1 llega a pantalla de Resultados');
  await shot('resultados-360');

  // Descartar modal de celebración de subida de nivel de plataforma si se abrió tras completar N1
  const dismissCelebration = async () => {
    for (let k = 0; k < 3; k++) {
      const closed = await ev(`(() => { const b = document.querySelector('#capa-modal .modal button'); if (!b) return false; b.click(); return true; })()`);
      if (!closed) break;
      await sleep(180);
    }
  };
  await sleep(850);
  await dismissCelebration();

  // Si ganó sobre instant-win, abrirlo
  if (await ev('Boolean(document.querySelector(\'[data-ddj="abrir-sobre"]\'))')) {
    await click('[data-ddj="abrir-sobre"]');
    check(await waitFor('[data-ddj="sobre-abierto"]'), 'sobre instant-win se abre directamente sin ruleta');
    await sleep(850);
    await dismissCelebration();
    await shot('sobre-abierto-360');
  }

  // Verificar desplegable "Ver detalle"
  await click('[data-ddj="ver-detalle"]');
  const detailVisible = await ev('!document.querySelector(\'[data-ddj="detalle-panel"]\')?.hidden');
  const logCount = await ev('document.querySelectorAll(".ddj-log__fila").length');
  check(detailVisible && logCount > 0, `"Ver detalle" se despliega con log de lanzamientos (${logCount})`);
  await shot('resultados-detalle-360');
  await auditScreen('resultados', [360, 740]);

  // --- 4. Mapa de 30 lanzadores en 4 tramos ---
  await click('[data-ddj="mapa"]');
  check(await waitFor('[data-ddj="mapa-lista"]'), 'mapa de lanzadores se abre');
  const mapCounts = await ev('({ tramos: document.querySelectorAll(".ddj-tramo").length, pitchers: document.querySelectorAll(".ddj-lanzador").length })');
  check(mapCounts.tramos === 4 && mapCounts.pitchers === 30, `mapa muestra 4 tramos y 30 lanzadores (${mapCounts.tramos} / ${mapCounts.pitchers})`);
  await shot('mapa-360');
  await auditScreen('mapa', [360, 740]);

  // --- 5. Errores de consola y peticiones externas ---
  const external = requests.filter((u) => !u.startsWith(BASE) && !u.startsWith('data:') && !u.startsWith('blob:'));
  check(consoleErrors.length === 0, `0 errores de consola/excepciones (${consoleErrors.length}${consoleErrors.length ? ': ' + consoleErrors.join(' | ') : ''})`);
  check(external.length === 0, `0 peticiones externas (${external.length})`);

  writeFileSync(join(OUT, 'qa-resumen.json'), JSON.stringify({ audits, consoleErrors, external, failures }, null, 2));
}
