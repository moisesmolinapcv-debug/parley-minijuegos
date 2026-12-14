// capturar.mjs — QA visual de la maqueta de Subida al Palco (D2-Arte).
// Uso: node design/subida-al-palco/capturar.mjs
// - Levanta un servidor estático DENTRO de este proceso (raíz = carpeta del proyecto) y lo cierra al terminar.
// - Abre Chrome headless (tools/qa/cdp.mjs, solo lectura), fija el viewport con
//   Emulation.setDeviceMetricsOverride (360×740 móvil y 1440×900 escritorio) y guarda PNG en capturas/.
// - Cuenta las peticiones de red: cualquier host que no sea 127.0.0.1 es "externa" (debe ser 0).
// - Mide en cada pantalla: texto < 16 px visible y objetivos táctiles < 44 px (botones, enlaces, casillas).
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { extname, join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchChrome } from '../../tools/qa/cdp.mjs';

const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = resolve(aqui, '..', '..');
const salida = join(aqui, 'capturas');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };

const servidor = createServer(async (req, res) => {
  const ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const archivo = resolve(raiz, '.' + ruta);
  if (!archivo.startsWith(raiz)) { res.writeHead(403).end(); return; }
  try {
    const datos = await readFile(archivo);
    res.writeHead(200, { 'content-type': TIPOS[extname(archivo)] ?? 'application/octet-stream' }).end(datos);
  } catch { res.writeHead(404).end('no existe'); }
});
await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${servidor.address().port}`;

const PANTALLAS = ['t1', 't2', 'p1', 'p2', 'p3', 'pf', 'r', 'i', 'b', 'u', 'pa', 'rs', 'rj', 'm'];
const VISTAS = [
  { sufijo: '360', width: 360, height: 740, mobile: true, dpr: 2 },
  { sufijo: 'escritorio', width: 1440, height: 900, mobile: false, dpr: 1 },
];
const extra = [{ nombre: 'hoja-de-arte', url: '/design/subida-al-palco/hoja-de-arte.html', width: 1100, height: 900 }];

const chrome = await launchChrome({ port: 9361 });
let nav = 0;
const informe = [];
const externas = [];
const todas = [];
const consola = [];
const s = chrome.session;
try {
s.on('Network.requestWillBeSent', (p) => {
  const u = p.request.url;
  todas.push(u);
  if (!u.startsWith(base) && !u.startsWith('data:') && !u.startsWith('about:')) externas.push(u);
});
s.on('Runtime.exceptionThrown', (p) => consola.push(p.exceptionDetails.text));
s.on('Log.entryAdded', (p) => { if (p.entry.level === 'error') consola.push(p.entry.text + ' ' + (p.entry.url ?? '')); });
await s.send('Page.enable');
await s.send('Network.enable');
await s.send('Runtime.enable');
await s.send('Log.enable');
await mkdir(salida, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function ir(url) {
  const carga = s.once('Page.loadEventFired', 20000);
  await s.send('Page.navigate', { url: url.replace('#', (url.includes('?') ? '&' : '?') + 'n=' + (++nav) + '#') });
  await carga;
  await s.send('Runtime.evaluate', { expression: 'document.fonts.ready.then(() => true)', awaitPromise: true });
  await sleep(700); // animaciones de entrada (las de la maqueta duran ≤ 480 ms)
}
async function foto(nombre, fullPage = false) {
  let clip;
  if (fullPage) {
    const { result } = await s.send('Runtime.evaluate', { expression: 'JSON.stringify([document.documentElement.scrollWidth, document.documentElement.scrollHeight])', returnByValue: true });
    const [w, h] = JSON.parse(result.value);
    clip = { x: 0, y: 0, width: w, height: h, scale: 1 };
  }
  const { data } = await s.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !!fullPage, ...(clip ? { clip } : {}) });
  await writeFile(join(salida, `${nombre}.png`), Buffer.from(data, 'base64'));
  return `${nombre}.png`;
}

// Auditoría en página: texto < 16 px y objetivos táctiles < 44 px dentro de la pantalla visible.
const AUDITAR = `(() => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('[hidden], .maqueta-barra, .sr-only'); };
  const chicos = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const t = walker.currentNode; if (!t.textContent.trim()) continue;
    const el = t.parentElement; if (!el || !vis(el)) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize); if (fs < 15.95) chicos.push(fs + 'px «' + t.textContent.trim().slice(0, 30) + '»');
  }
  const pequenos = [];
  for (const el of document.querySelectorAll('button, a[href], [role="button"], input, select, summary')) {
    if (!vis(el)) continue; const r = el.getBoundingClientRect();
    if (r.width < 43.5 || r.height < 43.5) pequenos.push(Math.round(r.width) + '×' + Math.round(r.height) + ' ' + (el.getAttribute('aria-label') || el.textContent.trim()).slice(0, 30));
  }
  const desborde = document.documentElement.scrollWidth > window.innerWidth + 1;
  // Léxico y reglas de simplicidad: sin trampa, intento, casi; sin × % ni decimales fuera de ℹ Probabilidades
  const extra = [];
  const visible = document.querySelector('.pantalla.is-activa');
  const enPanel = !!document.querySelector('#i.is-activa');
  const w2 = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w2.nextNode()) {
    const t = w2.currentNode; const txt = t.textContent.trim(); if (!txt) continue;
    const el = t.parentElement; if (!el || !vis(el) || el.closest('.hoja__panel')) continue;
    if (/trampa|intento|¡casi|casi!/i.test(txt)) extra.push('léxico «' + txt.slice(0, 30) + '»');
    if (/[×%]|d,d/.test(txt)) extra.push('cifra técnica fuera de ℹ «' + txt.slice(0, 30) + '»');
  }
  // Pantalla de juego a 360×740: piso activo, 2 datos y Cobrar visibles sin desplazarse
  const juego = visible && visible.classList.contains('pantalla--juego') && !enPanel;
  if (juego && window.innerWidth < 600) {
    const dentro = (el, caja) => { if (!el) return false; const r = el.getBoundingClientRect(), c = caja.getBoundingClientRect(); return r.top >= c.top - 1 && r.bottom <= c.bottom + 1 && r.bottom <= window.innerHeight + 1; };
    const vista = visible.querySelector('.torre-vista');
    if (!dentro(visible.querySelector('.piso--activo'), vista)) extra.push('piso activo no se ve entero');
    const vh = { getBoundingClientRect: () => ({ top: 0, bottom: window.innerHeight }) };
    if (!dentro(visible.querySelector('.datos'), vh)) extra.push('los 2 datos no se ven');
    if (!dentro(visible.querySelector('[data-cobrar]'), vh)) extra.push('Cobrar no se ve');
    if (document.documentElement.scrollHeight > window.innerHeight + 1) extra.push('la página se desplaza');
  }
  // Puestos de 44 px o más
  document.querySelectorAll('.puesto').forEach((b) => { if (vis(b)) { const r = b.getBoundingClientRect(); if (r.width < 43.5 || r.height < 43.5) pequenos.push(Math.round(r.width) + '×' + Math.round(r.height) + ' puesto'); } });
  return JSON.stringify({ chicos, pequenos, desborde, extra, alto: document.documentElement.scrollHeight });
})()`;

for (const v of VISTAS) {
  await s.send('Emulation.setDeviceMetricsOverride', { width: v.width, height: v.height, deviceScaleFactor: v.dpr, mobile: v.mobile });
  await s.send('Emulation.setTouchEmulationEnabled', { enabled: v.mobile });
  for (const p of PANTALLAS) {
    await ir(`${base}/design/subida-al-palco/index.html?captura=1#${p}`);
    const archivo = await foto(`${p}-${v.sufijo}`);
    const { result } = await s.send('Runtime.evaluate', { expression: AUDITAR, returnByValue: true });
    informe.push({ archivo, ...JSON.parse(result.value) });
  }
}
// Reducir movimiento: la pantalla d con prefers-reduced-motion (debe verse igual, sin animación)
await s.send('Emulation.setDeviceMetricsOverride', { width: 360, height: 740, deviceScaleFactor: 2, mobile: true });
await s.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await ir(`${base}/design/subida-al-palco/index.html?captura=1#pa`);
informe.push({ archivo: await foto('pa-360-reducir-movimiento'), chicos: [], pequenos: [], desborde: false });
await s.send('Emulation.setEmulatedMedia', { features: [] });
// Maqueta con su barra de navegación (como la ve el Director)
await ir(`${base}/design/subida-al-palco/index.html#r`);
informe.push({ archivo: await foto('navegacion-maqueta-360'), chicos: [], pequenos: [], desborde: false });
for (const e of extra) {
  await s.send('Emulation.setDeviceMetricsOverride', { width: e.width, height: e.height, deviceScaleFactor: 1, mobile: false });
  await ir(base + e.url);
  informe.push({ archivo: await foto(e.nombre, true), chicos: [], pequenos: [], desborde: false });
}

} finally {
  await chrome.close();
  await new Promise((r) => servidor.close(r));
}

let fallos = 0;
for (const i of informe) {
  const malo = i.chicos.length || i.pequenos.length || i.desborde || (i.extra ?? []).length;
  if (malo) fallos++;
  console.log(`${malo ? 'FALLA' : 'OK   '} ${i.archivo}${i.alto ? ` (alto ${i.alto}px)` : ''}`);
  for (const c of i.chicos) console.log(`      texto < 16 px: ${c}`);
  for (const c of i.pequenos) console.log(`      objetivo < 44 px: ${c}`);
  if (i.desborde) console.log('      desborde horizontal');
  for (const c of i.extra ?? []) console.log('      ' + c);
}
console.log(`\n${informe.length} capturas · ${fallos} con fallos · ${todas.length} peticiones · ${externas.length} externas${externas.length ? ': ' + [...new Set(externas)].join(', ') : ''}`);
console.log(`Errores de consola: ${consola.length}${consola.length ? '\n  ' + consola.join('\n  ') : ''}`);
process.exit(fallos || externas.length || consola.length ? 1 : 0);
