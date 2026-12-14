// qa.mjs — QA del prototipo en gris del Derby de Jonrones, en Chrome headless real (CDP).
// Uso:  node prototypes/derby-de-jonrones/qa/qa.mjs
// Levanta su PROPIO servidor estático (puerto 4183) y Chrome con CDP en el 9343; los cierra al terminar.
// Comprueba: jonrón con toque ideal en N1/N13/N30; franjas reales de swingOutcome a ±(perfecta/2+20) ms y
// el resto de franjas; strike cantado; solo el primer toque; práctica → primer jonrón < 30 s; 0 errores de
// consola y 0 peticiones externas; capturas a 375×667 y 1366×768 en qa/out/.
import http from 'node:http';
import { mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchChrome } from '../../../tools/qa/cdp.mjs';
import { DERBY_LEVELS } from '../../../src/rules/levels.js';
import { swingOutcome, HIT_BAND_MS, CONTACT_BAND_MS, FOUL_BAND_MS } from '../../../src/rules/derby.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../../..');
const OUT = join(HERE, 'out');
mkdirSync(OUT, { recursive: true });
const HTTP_PORT = 4183, CDP_PORT = 9343;
const ORIGIN = `http://127.0.0.1:${HTTP_PORT}`;
const URL_PROTO = `${ORIGIN}/prototypes/derby-de-jonrones/`;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, ORIGIN).pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = normalize(join(ROOT, p));
  if (!file.startsWith(ROOT + sep) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); return res.end('no'); }
  res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  res.end(readFileSync(file));
});
await new Promise((ok) => server.listen(HTTP_PORT, '127.0.0.1', ok));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const failures = [];
let checks = 0;
const check = (ok, msg) => { checks++; if (!ok) { failures.push(msg); console.log(`  ✖ ${msg}`); } return ok; };
const say = (...a) => console.log(...a);

let chrome;
const consoleErrors = [], externalRequests = [];
try {
  chrome = await launchChrome({ port: CDP_PORT });
  const S = chrome.session;
  S.on('Runtime.consoleAPICalled', (p) => { if (p.type === 'error' || p.type === 'assert') consoleErrors.push(p.args.map((a) => a.value ?? a.description).join(' ')); });
  S.on('Runtime.exceptionThrown', (p) => consoleErrors.push(p.exceptionDetails?.exception?.description ?? p.exceptionDetails?.text));
  S.on('Log.entryAdded', (p) => { if (p.entry.level === 'error') consoleErrors.push(`${p.entry.text} ${p.entry.url ?? ''}`); });
  S.on('Network.requestWillBeSent', (p) => { const u = p.request.url; if (!/^(data:|blob:|about:)/.test(u) && !u.startsWith(ORIGIN)) externalRequests.push(u); });
  for (const d of ['Page', 'Runtime', 'Log', 'Network']) await S.send(`${d}.enable`);

  const ev = async (expression) => {
    const r = await S.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const viewport = (w, h, mobile) => S.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, mobile });
  const INJECT = `window.__qa = {
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    last: null,
    async waitIdeal() { const D = window.__derby; for (;;) { const i = D.ideal(); if (i != null && i !== this.last) return i; await this.sleep(2); } },
    async waitUntil(ts) { while (performance.now() < ts - 20) await this.sleep(1); while (performance.now() < ts) {} },
    tapNow() { document.getElementById('app').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true, pointerId: 1, pointerType: 'touch' })); },
    async tapAt(offset, extra = []) {
      const D = window.__derby, ideal = await this.waitIdeal(); this.last = ideal;
      const n = D.log.length, lvl = D.level(), pitch = D.pitch();
      for (const off of [offset, ...extra]) { await this.waitUntil(ideal + off); this.tapNow(); }
      return { entries: D.log.slice(n), ideal, level: lvl.level, pitchType: pitch.type, flightMs: pitch.flightMs };
    },
    async waitState(fn, ms = 20000) { const t = performance.now(); while (performance.now() - t < ms) { if (fn(window.__derby.state())) return true; await this.sleep(10); } return false; },
  }; true`;
  async function load() {
    const loaded = S.once('Page.loadEventFired');
    await S.send('Page.navigate', { url: URL_PROTO });
    await loaded;
    await ev(INJECT);
  }
  const tapAt = (off, extra = []) => ev(`__qa.tapAt(${off}, ${JSON.stringify(extra)})`);
  const state = () => ev('__derby.state()');
  const waitState = (fn, ms) => ev(`__qa.waitState(${fn}, ${ms ?? 20000})`);
  const shot = async (name) => { const r = await S.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(OUT, name), Buffer.from(r.data, 'base64')); };

  // ===== 1. Carga y práctica guiada: primer jonrón < 30 s ==========================================
  say('1) Carga + práctica guiada');
  await viewport(1366, 768, false);
  await load();
  await ev('localStorage.clear()');
  await load();
  let st = await state();
  check(st.mode === 'intro' && st.overlay, 'carga: pantalla inicial con el botón "¡A practicar!"');
  check((await ev('document.getElementById("primary").textContent')) === '¡A practicar!', 'botón principal inicial');
  await ev('document.getElementById("primary").click()');
  check(await ev('getComputedStyle(document.getElementById("notice")).display !== "none" && document.getElementById("notice").textContent'), 'práctica: aviso fijo visible');
  check((await ev('document.getElementById("notice").textContent')) === 'Práctica: lanzamientos lentos y sin fichas', 'práctica: texto exacto del aviso');
  check((await ev('document.getElementById("bubble-text").textContent')) === 'Toca cuando la pelota llegue al anillo.', 'práctica: indicación 1 de Gumersindo');
  const pr = [];
  for (let i = 0; i < 3; i++) {
    pr.push(await tapAt(0));
    if (i === 0) {
      await sleep(30);
      check((await ev('document.getElementById("bubble-text").textContent')) === '¡Eso! El momento del toque decide el batazo.', 'práctica: indicación 2 tras el 1.er toque');
    }
  }
  check(pr.every((r) => r.entries.length === 1 && r.entries[0].mode === 'practice' && r.entries[0].result === 'jonron'), 'práctica: 3 toques ideales = 3 jonrones');
  check(pr.every((r) => Math.abs(r.entries[0].mph - 55) < 1e-9 && r.flightMs > 600), 'práctica: lanzamientos lentos (55 mph)');
  check((await state()).outs === null, 'práctica: sin outs');
  check((await ev('document.getElementById("bubble-text").textContent')) === '¡Jonrón! Batea los de la meta y pasas al lanzador.', 'práctica: indicación 3');
  check(await ev('__qa.waitState((s) => s.mode === "ready" && s.overlay, 6000)'), 'práctica: al terminar, pantalla "Práctica lista"');
  st = await state();
  check(st.firstHrMs !== null && st.firstHrMs < 30000, `primer jonrón en práctica en < 30 s (${(st.firstHrMs / 1000).toFixed(2)} s)`);
  const stored = JSON.parse(await ev('localStorage.getItem("derby-proto:first-hr")'));
  check(stored && stored.where === 'practice' && Math.abs(stored.firstHrMs - st.firstHrMs) <= 1, 'cronómetro guardado en localStorage (derby-proto:first-hr)');
  say(`   primer jonrón: ${(st.firstHrMs / 1000).toFixed(2)} s desde la carga (QA automático; un humano tardará más)`);
  writeFileSync(join(OUT, 'first-hr.json'), JSON.stringify({ firstHrMs: st.firstHrMs, stored }, null, 2));

  // ===== 2. Toque ideal = jonrón en N1, N13 y N30 =====================================================
  say('2) Toque ideal → jonrón (N1, N13, N30)');
  const typesSeen = {};
  for (const [n, count] of [[1, 5], [13, 8], [30, 8]]) {
    await ev(`__derby.startRound(${n})`);
    const rs = [];
    for (let i = 0; i < count; i++) rs.push(await tapAt(0));
    const e = rs.map((r) => r.entries[0]);
    typesSeen[n] = [...new Set(e.map((x) => x.pitchType))];
    check(e.length === count && e.every((x) => x.result === 'jonron'), `N${n}: ${count}/${count} toques ideales = jonrón (${typesSeen[n].join(', ')})`);
    check(e.every((x) => Math.abs(x.errorMs) < 12 && x.distanceFt >= 360), `N${n}: error medido < 12 ms y distancia ≥ 360 ft`);
    check(await ev('__qa.waitState((s) => s.finished === true, 8000)'), `N${n}: la ronda termina al llegar a 3★ (¡Barrida!)`);
    check(await ev('__qa.waitState((s) => s.mode === "end" && s.overlay, 8000)'), `N${n}: pantalla final`);
  }
  check(typesSeen[13].length >= 1 && typesSeen[30].length >= 2, `N30 usa varios tipos de lanzamiento (${typesSeen[30].join(', ')})`);

  // ===== 3. Franjas reales =====================================================================================
  say('3) Franjas (tocar a ±(perfecta/2 + 20) ms y el resto)');
  const bandRuns = [];
  for (const n of [6, 30]) {
    const half = DERBY_LEVELS[n - 1].perfectWindowMs / 2;
    await ev(`__derby.startRound(${n})`);
    for (const off of [-(half + 20), half + 20]) {
      const r = await tapAt(off), x = r.entries[0], lvl = DERBY_LEVELS[n - 1];
      const exp = swingOutcome(x.errorMs, { mph: x.mph, type: x.pitchType }, lvl).result;
      bandRuns.push({ n, off, got: x.result, err: x.errorMs });
      check(Math.abs(x.errorMs - off) < 12, `N${n} ${off.toFixed(0)} ms: error medido ${x.errorMs.toFixed(1)} ms ≈ pedido`);
      check(x.result === exp && x.result === 'hit', `N${n} ${off.toFixed(0)} ms: franja "${x.result}" = swingOutcome("${exp}") = hit`);
    }
  }
  {
    const lvl = DERBY_LEVELS[12], half = lvl.perfectWindowMs / 2;
    await ev('__derby.startRound(13)');
    const plan = [
      [-(half + HIT_BAND_MS + 30), 'rolata'], [half + HIT_BAND_MS + 30, 'elevado'],
      [half + HIT_BAND_MS + CONTACT_BAND_MS + 30, 'foul'], [-(half + HIT_BAND_MS + CONTACT_BAND_MS + FOUL_BAND_MS + 30), 'abanicada'],
      [-(half + HIT_BAND_MS + CONTACT_BAND_MS + 30), 'foul'],
    ];
    for (const [off, want] of plan) {
      const x = (await tapAt(off)).entries[0];
      const exp = swingOutcome(x.errorMs, { mph: x.mph, type: x.pitchType }, lvl).result;
      check(x.result === exp && x.result === want, `N13 ${off.toFixed(0)} ms: "${x.result}" = swingOutcome "${exp}" = esperado "${want}"`);
    }
    check(await ev('__qa.waitState((s) => s.mode === "end" && s.outs === 5, 8000)'), 'N13: 5 outs terminan la ronda (todo lo que no es jonrón es out)');
  }

  // ===== 4. Strike cantado y solo el primer toque =========================================================
  say('4) Strike cantado y primer toque');
  await ev('__derby.startRound(1)');
  const n0 = await ev('__derby.log.length');
  check(await ev(`__qa.waitState((s) => s.outs === 1, 5000)`), 'sin batear: el lanzamiento cuenta como out');
  const sk = await ev(`__derby.log.slice(${n0})`);
  check(sk.length === 1 && sk[0].result === 'strike' && sk[0].errorMs === null && sk[0].distanceFt === 0, 'sin batear: strike cantado (sin error, 0 ft)');
  check((await ev('document.getElementById("result-word").textContent')) === '¡Strike cantado!', 'strike cantado: texto en pantalla');
  const multi = await tapAt(0, [15, 45, 90]);
  check(multi.entries.length === 1 && multi.entries[0].result === 'jonron', 'varios toques en un lanzamiento: solo cuenta el primero (jonrón)');
  await sleep(250);
  check(await ev('(() => { const b = __derby.ball(); return !!b && [b.x, b.y, b.r].every(Number.isFinite) && b.y < innerHeight * 0.7; })()'), 'tras el jonrón la pelota sale volando (posición finita y subiendo)');
  const nAfter = await ev('__derby.log.length');
  await ev('__qa.tapNow()'); await sleep(50);
  check((await ev('__derby.log.length')) === nAfter, 'un toque durante el resultado no cuenta');
  const early = await ev(`(async () => { const D = __derby; await __qa.waitState((s) => s.phase === 'windup', 5000); const n = D.log.length; __qa.tapNow(); await __qa.sleep(30); return D.log.length - n; })()`);
  check(early === 0, 'un toque en la preparación (antes de soltar) no cuenta');

  // ===== 5. Reducir movimiento ============================================================================
  say('5) prefers-reduced-motion');
  await S.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  check(await ev('matchMedia("(prefers-reduced-motion: reduce)").matches'), 'reducir movimiento emulado');
  await ev('__derby.startRound(1)');
  const rm = (await tapAt(0)).entries[0];
  check(rm.result === 'jonron', 'con reducir movimiento sigue siendo jugable (jonrón con toque ideal)');
  await S.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });

  // ===== 6. Móvil: tamaños y desbordes =========================================================================
  say('6) 375×667: objetivos táctiles, texto, desborde');
  await viewport(375, 667, true);
  await load();
  const audit = async (label) => {
    const r = await ev(`(() => {
      const bad = [], small = [];
      for (const b of document.querySelectorAll('button')) { const r = b.getBoundingClientRect(); if (r.width && (r.height < 44 || r.width < 44)) bad.push(b.textContent + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); }
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) { const n = w.currentNode; if (!n.textContent.trim()) continue; const e = n.parentElement; if (e.closest('[hidden], script, style')) continue; const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') continue; if (parseFloat(cs.fontSize) < 16) small.push(n.textContent.trim().slice(0, 20) + ' ' + cs.fontSize); }
      return { bad, small, hscroll: document.documentElement.scrollWidth > innerWidth + 1 };
    })()`);
    check(r.bad.length === 0, `${label}: botones ≥ 44 px (${r.bad.join('; ') || 'ok'})`);
    check(r.small.length === 0, `${label}: texto ≥ 16 px (${r.small.join('; ') || 'ok'})`);
    check(!r.hscroll, `${label}: sin scroll horizontal`);
  };
  await audit('inicio');

  // ===== 7. Capturas ==============================================================================================
  const sequence = async (tag) => {
    await load();
    await shot(`${tag}-01-inicio.png`);
    await audit(`${tag} inicio`);
    await ev('document.getElementById("primary").click()');
    const ideal = await ev('__qa.waitIdeal()');
    const rel = await ev('__derby.release()'), fl = await ev('__derby.pitch().flightMs');
    await ev(`__qa.waitUntil(${rel + fl * 0.42})`);
    await shot(`${tag}-02-practica-vuelo.png`);
    await ev('__qa.last = null'); // el lanzamiento sigue en curso: se batea a tiempo
    await tapAt(0);
    await sleep(220);
    await shot(`${tag}-03-practica-jonron.png`);
    await audit(`${tag} práctica`);
    await tapAt(0); await tapAt(0);
    await ev('__qa.waitState((s) => s.mode === "ready" && s.overlay, 6000)');
    await shot(`${tag}-04-lista.png`);
    await ev('__derby.startRound(13)');
    await ev('window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyD" }))');
    await ev('__qa.last = null');
    await ev('__qa.waitIdeal()');
    const rel2 = await ev('__derby.release()'), fl2 = await ev('__derby.pitch().flightMs');
    await ev(`__qa.waitUntil(${rel2 + fl2 * 0.5})`);
    await shot(`${tag}-05-ronda-vuelo.png`);
    await ev('__qa.last = null');
    await tapAt(0);
    await sleep(200);
    await audit(`${tag} ronda`);
    await shot(`${tag}-06-ronda-resultado.png`);
    await ev('window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyD" }))');
    for (let i = 0; i < 4; i++) await tapAt(200); // abanicadas tardías hasta agotar los 5 outs (el primero ya fue jonrón)
    await ev('__qa.waitState((s) => s.mode === "end" && s.overlay, 8000)');
    await shot(`${tag}-07-final.png`);
    await audit(`${tag} final`);
  };
  say('7) Capturas');
  await viewport(375, 667, true); await sequence('movil-375x667');
  await viewport(1366, 768, false); await sequence('escritorio-1366x768');

  // ===== 8. Final: consola y red ===================================================================================
  check(consoleErrors.length === 0, `0 errores de consola (${consoleErrors.length}: ${consoleErrors.slice(0, 3).join(' | ')})`);
  check(externalRequests.length === 0, `0 peticiones externas (${externalRequests.length}: ${externalRequests.slice(0, 3).join(' | ')})`);
  say(`\nRESULTADO: ${checks} comprobaciones, ${failures.length} fallos, ${consoleErrors.length} errores de consola, ${externalRequests.length} peticiones externas`);
} catch (err) {
  failures.push(`excepción: ${err.stack ?? err}`);
  console.error(err);
} finally {
  try { await chrome?.close(); } catch { /* nada */ }
  server.close();
}
if (failures.length) { console.log('FALLOS:\n' + failures.map((f) => ' - ' + f).join('\n')); process.exit(1); }
process.exit(0);
