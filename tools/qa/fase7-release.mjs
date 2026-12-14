// fase7-release.mjs — Auditoría final de entrega (Fase 7) en Chrome headless real (CDP) sobre dist/.
// Puertos: vite preview en 4185, Chrome CDP en 9345. Salida: tools/qa/out/fase7/release-audit.json.
// Valida: inventario exacto de dist/ (< 2,5 MB, gzip real, 0 recursos externos), rendimiento móvil
// en 360×740 con throttling Slow 4G + 4× CPU (DCL, load, FCP, LCP, CLS, Long Tasks), metadatos de
// entrega (lang="es-VE", no-referrer) y 0 errores HTTP/consola/externos navegando todas las rutas.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, relative, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { launchChrome, waitForHttp } from './cdp.mjs';
import { defaultState } from '../../src/platform/state.js';
import { unlockEverything } from '../../src/platform/features.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = join(ROOT, 'dist');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'tools', 'qa', 'out', 'fase7'));
const PORT = 4185;
const CDP_PORT = 9345;
const BASE = `http://127.0.0.1:${PORT}/`;
const KEY = 'parley-mini-juegos';
const BUDGET_BYTES = Math.round(2.5 * 1024 * 1024); // 2,5 MB
mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);
const failures = [];
let checks = 0;
const check = (ok, msg) => { checks++; log(`${ok ? '  ✔' : '  ✖'} ${msg}`); if (!ok) failures.push(msg); return ok; };

if (!existsSync(join(DIST, 'index.html'))) {
  log('No hay dist/: ejecuta antes el build de Vite.');
  process.exit(2);
}

// --- 1. Inventario exacto de dist/ ---
function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

function classifyExt(ext) {
  const e = ext.toLowerCase();
  if (e === '.js' || e === '.mjs') return 'js';
  if (e === '.css') return 'css';
  if (e === '.woff2' || e === '.woff' || e === '.ttf') return 'fonts';
  if (e === '.png' || e === '.svg' || e === '.webp' || e === '.jpg' || e === '.ico') return 'images';
  if (e === '.html') return 'html';
  return 'other';
}

const distFiles = walk(DIST).map((full) => {
  const buf = readFileSync(full);
  const rel = relative(DIST, full).replace(/\\/g, '/');
  const category = classifyExt(extname(full));
  return {
    file: rel,
    category,
    bytes: statSync(full).size,
    gzipBytes: gzipSync(buf, { level: 9 }).length,
  };
});

const byCategory = {};
for (const f of distFiles) {
  if (!byCategory[f.category]) byCategory[f.category] = { files: 0, bytes: 0, gzipBytes: 0 };
  byCategory[f.category].files += 1;
  byCategory[f.category].bytes += f.bytes;
  byCategory[f.category].gzipBytes += f.gzipBytes;
}

const totalBytes = distFiles.reduce((a, f) => a + f.bytes, 0);
const totalGzipBytes = distFiles.reduce((a, f) => a + f.gzipBytes, 0);

log('== 1. Inventario de dist/ ==');
check(distFiles.length > 0, `dist/ contiene ${distFiles.length} archivos`);
check(totalBytes < BUDGET_BYTES, `peso total dist/ = ${totalBytes} B (${(totalBytes / 1048576).toFixed(2)} MB) < 2,50 MB (gzip total: ${totalGzipBytes} B / ${(totalGzipBytes / 1024).toFixed(1)} KB)`);

const htmlSrc = readFileSync(join(DIST, 'index.html'), 'utf8');
check(!/https?:\/\/fonts\.(googleapis|gstatic)\.com/i.test(htmlSrc), 'dist/index.html sin enlaces a Google Fonts ni CDNs externos');

// --- 2. Auditoría CDP en Chrome headless ---
const server = spawn(process.execPath, [join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore' });
let chrome = null;
const shutdown = async () => {
  try { await chrome?.close(); } catch { /* nada */ }
  try { server.kill(); } catch { /* nada */ }
};
process.on('uncaughtException', async (e) => { console.error(e); await shutdown(); process.exit(1); });

let perfMetrics = null;
let metaChecks = null;
const httpErrors = [];
const consoleErrors = [];
const requests = [];

try {
  await waitForHttp(BASE);
  chrome = await launchChrome({ port: CDP_PORT });
  const s = chrome.session;

  await s.send('Page.enable');
  await s.send('Runtime.enable');
  await s.send('Network.enable');
  await s.send('Log.enable');

  s.on('Runtime.consoleAPICalled', (p) => {
    if (p.type === 'error' || p.type === 'assert') consoleErrors.push(p.args.map((a) => a.value ?? a.description).join(' '));
  });
  s.on('Runtime.exceptionThrown', (p) => {
    consoleErrors.push(`Excepción: ${p.exceptionDetails.exception?.description ?? p.exceptionDetails.text}`);
  });
  s.on('Log.entryAdded', (p) => {
    if (p.entry.level === 'error') consoleErrors.push(`Log: ${p.entry.text} ${p.entry.url ?? ''}`);
  });
  s.on('Network.requestWillBeSent', (p) => requests.push(p.request.url));
  s.on('Network.responseReceived', (p) => {
    if (p.response.status >= 400) httpErrors.push({ status: p.response.status, url: p.response.url });
  });

  const ev = async (expr) => {
    const r = await s.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };

  // Inyectar observadores de FCP, LCP, CLS y Long Tasks antes de la carga inicial
  await s.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `(() => {
      window.__f7Perf = { fcp: null, lcp: null, cls: 0, longTasks: [] };
      try {
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) {
            if (e.name === 'first-contentful-paint') window.__f7Perf.fcp = Math.round(e.startTime);
          }
        }).observe({ type: 'paint', buffered: true });
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) window.__f7Perf.lcp = Math.round(e.startTime);
        }).observe({ type: 'largest-contentful-paint', buffered: true });
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) if (!e.hadRecentInput) window.__f7Perf.cls += e.value;
        }).observe({ type: 'layout-shift', buffered: true });
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) window.__f7Perf.longTasks.push(Math.round(e.duration));
        }).observe({ type: 'longtask', buffered: true });
      } catch {}
    })();`,
  });

  // Viewport móvil 360×740 + Throttling Slow 4G + 4× CPU
  log('\n== 2. Rendimiento móvil (360×740 · Slow 4G + 4× CPU) ==');
  await s.send('Emulation.setDeviceMetricsOverride', { width: 360, height: 740, deviceScaleFactor: 2, mobile: true });
  await s.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await s.send('Network.setCacheDisabled', { cacheDisabled: true });
  await s.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  });
  await s.send('Emulation.setCPUThrottlingRate', { rate: 4 });

  await s.send('Page.navigate', { url: BASE });
  await sleep(1600);

  perfMetrics = await ev(`(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const p = window.__f7Perf || {};
    return {
      domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
      loadMs: nav ? Math.round(nav.loadEventEnd) : null,
      fcpMs: p.fcp,
      lcpMs: p.lcp,
      cls: Number((p.cls || 0).toFixed(4)),
      longTaskCount: (p.longTasks || []).length,
      maxLongTaskMs: (p.longTasks || []).length ? Math.max(...p.longTasks) : 0,
    };
  })()`);

  check(perfMetrics.fcpMs !== null && perfMetrics.fcpMs <= 1800, `FCP móvil = ${perfMetrics.fcpMs} ms (≤ 1800 ms)`);
  check(perfMetrics.lcpMs !== null && perfMetrics.lcpMs <= 2500, `LCP móvil = ${perfMetrics.lcpMs} ms (≤ 2500 ms)`);
  check(perfMetrics.cls <= 0.1, `CLS móvil = ${perfMetrics.cls} (≤ 0,1)`);
  check(perfMetrics.domContentLoadedMs !== null && perfMetrics.domContentLoadedMs <= 2500, `DOMContentLoaded = ${perfMetrics.domContentLoadedMs} ms · load = ${perfMetrics.loadMs} ms · longTasks = ${perfMetrics.longTaskCount} (máx ${perfMetrics.maxLongTaskMs} ms)`);

  // Quitar throttling para recorrido rápido de rutas y metadatos
  await s.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await s.send('Emulation.setCPUThrottlingRate', { rate: 1 });

  log('\n== 3. Metadatos y navegación por todas las rutas principales ==');
  metaChecks = await ev(`(() => ({
    lang: document.documentElement.lang,
    referrer: document.querySelector('meta[name="referrer"]')?.getAttribute('content') ?? '',
    viewport: document.querySelector('meta[name="viewport"]')?.getAttribute('content') ?? '',
    title: document.title,
  }))()`);
  check(metaChecks.lang === 'es-VE', `html lang="${metaChecks.lang}" === "es-VE"`);
  check(metaChecks.referrer === 'no-referrer', `meta referrer="${metaChecks.referrer}" === "no-referrer"`);

  // Sembrar perfil adulto desbloqueado y recorrer las 6 rutas principales
  const st = unlockEverything(defaultState());
  st.age = 'adult';
  st.profile = { nickname: 'ReleaseQA', avatar: 'fanatica-gorra', team: 'cocuyos' };
  st.ranking.points = 500;
  await ev(`localStorage.clear(); localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(JSON.stringify(st))});`);

  const routes = ['#/lobby', '#/perfil', '#/ajustes', '#/ranking', '#/premios', '#/equidad'];
  for (let i = 0; i < routes.length; i++) {
    await s.send('Page.navigate', { url: `${BASE}?r=${i}${routes[i]}` });
    await sleep(320);
    const info = await ev(`({ hash: location.hash, h1: document.querySelector('h1')?.textContent?.trim() ?? '', scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth })`);
    check(info.h1.length > 0 && info.scrollW <= info.innerW, `ruta ${routes[i]} carga limpia ("${info.h1}", scrollW=${info.scrollW}/${info.innerW})`);
  }

  const external = requests.filter((u) => !u.startsWith(BASE) && !u.startsWith('data:') && !u.startsWith('blob:'));
  check(httpErrors.length === 0, `0 errores HTTP 4xx/5xx (${httpErrors.length})`);
  check(consoleErrors.length === 0, `0 errores de consola/excepciones (${consoleErrors.length})`);
  check(external.length === 0, `0 peticiones externas en carga y navegación (${external.length} de ${requests.length})`);

  const report = {
    generatedAt: new Date().toISOString(),
    dist: { fileCount: distFiles.length, totalBytes, totalMB: Number((totalBytes / 1048576).toFixed(3)), totalGzipBytes, budgetBytes: BUDGET_BYTES, byCategory, files: distFiles },
    mobilePerfSlow4G4xCPU: perfMetrics,
    metadata: metaChecks,
    routesChecked: routes,
    totalRequests: requests.length,
    externalRequests: external,
    httpErrors,
    consoleErrors,
    checks,
    failures,
  };
  writeFileSync(join(OUT, 'release-audit.json'), JSON.stringify(report, null, 2));
} catch (e) {
  console.error(e);
  failures.push(`Excepción en fase7-release: ${e.message}`);
} finally {
  await shutdown();
}

log(`\n${checks} comprobaciones, ${failures.length} fallos.`);
if (failures.length) { log(failures.map((f) => ` - ${f}`).join('\n')); process.exit(1); }
process.exit(0);
