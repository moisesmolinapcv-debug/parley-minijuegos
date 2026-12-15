// fase6.mjs — QA de navegador de Fase 6 (Ranking Semanal, Premios Demo y Verificador de Equidad)
// en Chrome headless real (CDP), sobre el build de producción.
// Puertos: vite preview en 4184, Chrome CDP en 9344. Salida: tools/qa/out/fase6/.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchChrome, waitForHttp } from './cdp.mjs';
import { pageAudit } from './page-audit.mjs';
import { defaultState } from '../../src/platform/state.js';
import { unlockEverything } from '../../src/platform/features.js';
import { DEMO_REWARDS } from '../../src/rules/rewards.js';
import { boardFromSeed, levelConfig, STORAGE_KEYS as ZDS_KEYS } from '../../src/app/games/zona-de-strike/logic.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'tools', 'qa', 'out', 'fase6'));
const PORT = 4184;
const CDP_PORT = 9344;
const BASE = `http://127.0.0.1:${PORT}/`;
const KEY = 'parley-mini-juegos';
const VIEWPORTS = [[360, 740], [375, 667], [1280, 800]];
mkdirSync(OUT, { recursive: true });

const sha256 = (s) => createHash('sha256').update(s).digest('hex');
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
  const waitFor = async (sel, ms = 6000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if (await ev(`Boolean(document.querySelector(${JSON.stringify(sel)}))`)) return true;
      await sleep(70);
    }
    return false;
  };
  const click = async (sel) => {
    const ok = await ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; el.click(); return true; })()`);
    if (!ok) throw new Error(`No encontrado: ${sel}`);
    await sleep(180);
  };
  const auditAllVps = async (label) => {
    for (const vp of VIEWPORTS) {
      await setVp(vp[0], vp[1]);
      await sleep(140);
      await shot(`${label}-${vp[0]}x${vp[1]}`);
      const a = await ev(`(${pageAudit.toString()})({ minFont: 16, minTarget: 44, minContrast: 4.5 })`);
      audits.push({ label, vp: `${vp[0]}×${vp[1]}`, ...a });
      check(!a.horizontalScroll, `[${label} ${vp[0]}×${vp[1]}] sin scroll horizontal (scrollW=${a.scrollWidth})`);
      check(a.smallText.length === 0, `[${label} ${vp[0]}×${vp[1]}] texto ≥ 16 px (${a.smallText.length} pequeños)`);
      check(a.smallTargets.length === 0, `[${label} ${vp[0]}×${vp[1]}] targets ≥ 44 px (${a.smallTargets.length} pequeños)`);
      check(a.lowContrast.length === 0, `[${label} ${vp[0]}×${vp[1]}] contraste ≥ 4,5:1 (${a.lowContrast.length} bajos${a.lowContrast.length ? ': ' + a.lowContrast.slice(0, 3).join(', ') : ''})`);
      check((a.internalOverflow?.length ?? 0) === 0, `[${label} ${vp[0]}×${vp[1]}] 0 overflow interno (${a.internalOverflow?.slice(0, 3).join(' | ') || 'ok'})`);
      check((a.overlaps?.length ?? 0) === 0, `[${label} ${vp[0]}×${vp[1]}] 0 colisiones (${a.overlaps?.slice(0, 3).join(' | ') || 'ok'})`);
      check((a.collapsedText?.length ?? 0) === 0, `[${label} ${vp[0]}×${vp[1]}] 0 texto colapsado (${a.collapsedText?.slice(0, 3).join(' | ') || 'ok'})`);
    }
    await setVp(360, 740);
  };

  // --- 1. Sembrar jugador avanzado (N5+, 1200 fichas, ranking + premios desbloqueados) ---
  await setVp(360, 740);
  await s.send('Page.navigate', { url: BASE });
  await sleep(300);
  const st = unlockEverything(defaultState());
  st.age = 'adult';
  st.profile = { nickname: 'ChamoQA', avatar: 'fanatica-gorra', team: 'cocuyos' };
  st.wallet.balance = 2000;
  st.ranking.points = 650;
  st.games.mines.level = 5;
  st.games.mines.tutorialDone = true;
  await ev(`localStorage.clear(); localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(JSON.stringify(st))});`);
  await s.send('Page.navigate', { url: `${BASE}?qa=1#/lobby` });
  check(await waitFor('[data-f6="open-ranking"]'), 'lobby desbloqueado muestra acceso real a Ranking');
  check(await waitFor('[data-f6="open-rewards"]'), 'lobby desbloqueado muestra acceso real a Premios Demo');
  const hasSoon = await ev('/Muy pronto/i.test(document.body.innerText)');
  check(!hasSoon, 'lobby desbloqueado tiene 0 textos "Muy pronto"');

  // --- 2. Ranking semanal (#/ranking) ---
  await click('[data-f6="open-ranking"]');
  check(await waitFor('[data-f6="ranking-table"]'), '#/ranking renderiza tabla semanal');
  const rk = await ev(`(() => ({
    disc: document.querySelector('[data-f6="ranking-disclaimer"]')?.textContent ?? '',
    podium: document.querySelectorAll('[data-f6="ranking-podium"] > *').length,
    playerRow: Boolean(document.querySelector('[data-f6="player-row"]')),
    rivals: document.querySelectorAll('[data-f6="rival-row"]').length,
  }))()`);
  check(/simulad/i.test(rk.disc) && /PREMIO DEMO/i.test(rk.disc), 'ranking muestra aviso honesto de simulación y PREMIO DEMO');
  check(rk.podium === 3 && rk.playerRow && rk.rivals === 16, `podio Top 3 (${rk.podium}), fila del jugador destacada y 16 rivales (${rk.rivals})`);
  await auditAllVps('ranking');

  // --- 3. Vitrina de Premios Demo (#/premios) + canje + persistencia ---
  await click('[data-f6="open-rewards"]');
  check(await waitFor('[data-f6="rewards-catalog"]'), '#/premios renderiza catálogo de premios demo');
  const rwBanner = await ev(`document.querySelector('[data-f6="rewards-banner"]')?.textContent ?? ''`);
  check(/PREMIO DEMO/i.test(rwBanner), 'vitrina muestra banner claro PREMIO DEMO');
  const firstReward = DEMO_REWARDS[0]; // 1500 fichas (D-39)
  await click(`[data-f6="redeem"][data-reward-id="${firstReward.id}"]`);
  check(await waitFor('[role="dialog"] .btn--cta'), 'canje abre modal de confirmación (BUG-14)');
  await click('[role="dialog"] .btn--cta');
  check(await waitFor('[data-f6="latest-receipt"]'), 'canje de premio demo muestra comprobante inmediato');
  const balAfterRedeem = await ev(`JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})).wallet.balance`);
  check(balAfterRedeem === 2000 - firstReward.costFichas, `canje descuenta exactamente ${firstReward.costFichas} fichas (saldo=${balAfterRedeem})`);
  await auditAllVps('premios');

  // Recargar y confirmar persistencia del comprobante
  await s.send('Page.navigate', { url: `${BASE}?qa=2#/premios` });
  check(await waitFor('[data-f6="receipt-item"]'), 'comprobante de premio demo persiste tras recargar');

  // --- 4. Jugar una ronda real de Zona de Strike para registrar ronda verificable ---
  await s.send('Page.navigate', { url: `${BASE}?qa=3#/juego/zona-de-strike` });
  await waitFor('.zs-mapa, .zs-tarjeta');
  if (await ev('Boolean(document.querySelector(".zs-mapa"))')) {
    await click('.zs-nodo--actual button, .zs-nodo--superado button');
  }
  check(await waitFor('.zs-tarjeta button'), 'abre tarjeta de nivel de Zona de Strike');
  await click('.zs-tarjeta .btn--cta, .zs-tarjeta .btn--primario');
  check(await waitFor('.zs-casilla[data-i="0"]'), 'ronda real Zona de Strike iniciada');
  const recRaw = await ev(`localStorage.getItem(${JSON.stringify(ZDS_KEYS.round)})`);
  const zdsRec = JSON.parse(recRaw);
  const board = boardFromSeed(zdsRec.seed, levelConfig(zdsRec.level).strikes);
  const safeIdx = Array.from({ length: 25 }, (_, i) => i).find((i) => !board.isStrike[i]);
  await click(`.zs-casilla[data-i="${safeIdx}"]`);
  await sleep(220);
  await click('.zs-acciones button'); // Cobrar
  await sleep(700);
  const histLen = await ev(`JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})).history.length`);
  check(histLen >= 1, `ronda real terminada quedó registrada automáticamente en history (${histLen})`);

  // --- 5. Ajustes → Verificador de Equidad (#/equidad) ---
  await s.send('Page.navigate', { url: `${BASE}?qa=4#/ajustes` });
  check(await waitFor('[data-f6="open-fairness"]'), 'Ajustes muestra acceso directo a #/equidad (sin "Muy pronto")');
  await click('[data-f6="open-fairness"]');
  check(await waitFor('[data-f6="recent-round"]'), '#/equidad lista la ronda reciente registrada');
  await click('[data-f6="recent-round"]');
  check(await waitFor('[data-f6="verdict-ok"]'), 'verificar ronda reciente devuelve veredicto OK');
  check(await waitFor('[data-f6="reconstruction"]'), 'verificación muestra reconstrucción legible del tablero');
  await auditAllVps('equidad');

  // Verificación manual válida (Derby) + commit inválido (fail)
  const testSeed = 'deadbeef01234567';
  const validCommit = sha256(testSeed);
  await ev(`(() => {
    const g = document.querySelector('[data-f6="field-game"]');
    const l = document.querySelector('[data-f6="field-level"]');
    const sd = document.querySelector('[data-f6="field-seed"]');
    const cm = document.querySelector('[data-f6="field-commit"]');
    g.value = 'derby-de-jonrones'; g.dispatchEvent(new Event('change', { bubbles: true }));
    l.value = '13';
    sd.value = ${JSON.stringify(testSeed)};
    cm.value = ${JSON.stringify(validCommit)};
  })()`);
  await click('[data-f6="verify"]');
  check(await waitFor('[data-f6="verdict-ok"]'), 'verificación manual con semilla + commit válido (Derby N13) → veredicto OK');

  await ev(`document.querySelector('[data-f6="field-commit"]').value = '${'0'.repeat(64)}';`);
  await click('[data-f6="verify"]');
  check(await waitFor('[data-f6="verdict-fail"]'), 'verificación manual con commit alterado → veredicto FAIL');

  // --- 6. Cero errores de consola y cero peticiones externas ---
  const external = requests.filter((u) => !u.startsWith(BASE) && !u.startsWith('data:') && !u.startsWith('blob:'));
  check(consoleErrors.length === 0, `0 errores de consola/excepciones (${consoleErrors.length}${consoleErrors.length ? ': ' + consoleErrors.join(' | ') : ''})`);
  check(external.length === 0, `0 peticiones externas (${external.length})`);

  writeFileSync(join(OUT, 'qa-resumen.json'), JSON.stringify({ audits, consoleErrors, external, failures }, null, 2));
}
