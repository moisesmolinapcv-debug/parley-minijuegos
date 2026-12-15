// run.mjs — QA de la Fase 2 en Chrome headless real (CDP), sobre el build de producción.
// Uso:  npm run build && node tools/qa/run.mjs <carpeta-de-capturas>
// 1) Barrido de pantallas a 360×740, 768×1024 y 1920×1080: errores de consola, peticiones externas,
//    scroll horizontal, texto ≥ 16 px (móvil), objetivos táctiles ≥ 44 px y contraste ≥ 4,5:1.
// 2) Foco visible recorriendo con Tab.
// 3) Primera visita (D-25, D-29, S-09): +18 → lobby limpio → práctica → N1 con cobro → vuelta al lobby
//    con la barra de nivel, la oferta de Parley y el apodo ofrecido. Después, con un jugador avanzado:
//    cobrar bono → recargar (persiste, sin doble cobro) → reloj hacia atrás → ajustes → pausa voluntaria.
// 4) Feedback: subida de nivel (large + aria-live), toast de misión, recordatorio de sesión y
//    reducir movimiento (sin confeti).
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchChrome, waitForHttp } from './cdp.mjs';
import { pageAudit, focusProbe, collectAuditIssues, QA_VIEWPORTS } from './page-audit.mjs';
import { defaultState } from '../../src/platform/state.js';
import { unlockEverything } from '../../src/platform/features.js';
import { boardFromSeed, levelConfig, entryFor, STORAGE_KEYS } from '../../src/app/games/zona-de-strike/logic.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'tools', 'qa', 'out', 'plataforma'));
const PORT = Number(process.env.QA_PORT ?? 4173); // no usar 5173 ni 5174
const CDP_PORT = Number(process.env.QA_CDP_PORT ?? 9333);
const BASE = `http://127.0.0.1:${PORT}/`;
const KEY = 'parley-mini-juegos';
const VIEWPORTS = QA_VIEWPORTS;
mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);
const failures = [];
const check = (ok, msg) => { log(`${ok ? '  ✔' : '  ✖'} ${msg}`); if (!ok) failures.push(msg); return ok; };

// --- Servidor (vite preview del build) -----------------------------------------------------------
const server = spawn(process.execPath, [join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore' });
await waitForHttp(BASE);
const chrome = await launchChrome({ port: CDP_PORT });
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
/** Carga completa (una consulta distinta en cada visita evita la navegación solo por hash). */
async function load(url) {
  const u = new URL(url);
  u.searchParams.set('qa', String(++nav));
  const loaded = s.once('Page.loadEventFired');
  await s.send('Page.navigate', { url: u.href });
  await loaded;
  await evaluate('document.fonts.ready.then(() => true)');
  await sleep(350);
}
/** Abre la app con un estado guardado (o vacío) y una ruta. */
async function open(hash, state) {
  await load(`${BASE}#/lobby`);
  await evaluate(`localStorage.clear(); ${state ? `localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(JSON.stringify(state))});` : ''} true`);
  await load(`${BASE}${hash}`);
}
async function reload() {
  const loaded = s.once('Page.loadEventFired');
  await s.send('Page.reload', {});
  await loaded;
  await evaluate('document.fonts.ready.then(() => true)');
  await sleep(350);
}
async function shot(name) {
  const { cssContentSize } = await s.send('Page.getLayoutMetrics');
  const { data } = await s.send('Page.captureScreenshot', {
    format: 'png', captureBeyondViewport: true,
    clip: { x: 0, y: 0, width: cssContentSize.width, height: Math.min(cssContentSize.height, 9000), scale: 1 },
  });
  writeFileSync(join(OUT, `${name}.png`), Buffer.from(data, 'base64'));
}
const click = (sel) => evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) throw new Error('No existe ${sel.replace(/'/g, '')}'); el.click(); return true; })()`);
const clickText = (sel, text) => evaluate(`(() => { const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find((e) => e.textContent.includes(${JSON.stringify(text)})); if (!el) throw new Error('No hay ${sel} con ${text}'); el.click(); return true; })()`);
const text = (sel) => evaluate(`document.querySelector(${JSON.stringify(sel)})?.textContent?.trim() ?? null`);
const stored = () => evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(KEY)}))`);
const audit = (minFont) => evaluate(`(${pageAudit.toString()})({ minFont: ${minFont} })`);
async function key(k, code, keyCode, shift = false) {
  const modifiers = shift ? 8 : 0;
  await s.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: keyCode, modifiers });
  await s.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: keyCode, modifiers });
}
let clockScript = null;
async function setClockOffset(ms) {
  if (clockScript) await s.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: clockScript });
  clockScript = null;
  if (ms) {
    const src = `(() => { const R = Date; const OFF = ${ms}; class D extends R { constructor(...a) { if (a.length === 0) super(R.now() + OFF); else super(...a); } static now() { return R.now() + OFF; } } globalThis.Date = D; })();`;
    clockScript = (await s.send('Page.addScriptToEvaluateOnNewDocument', { source: src })).identifier;
  }
}

// --- Estados de ejemplo (con el esquema real de src/platform/state.js) --------------------------
const profile = { nickname: 'PanaJonronero', avatar: 'abuelo-tribuna', team: 'cocuyos' };
const adult = () => ({ ...defaultState(), age: 'adult' });
const withProfile = (mut = (x) => x) => { const st = { ...adult(), profile }; mut(st); return st; };
// Jugador avanzado: todo desbloqueado, ya jugó una ronda y tiene perfil (el lobby "completo").
const advanced = (mut = (x) => x) => withProfile((x) => { unlockEverything(x); x.stats.rounds = 3; x.stats.roundsDone = 3; mut(x); });
// Tras la 1.ª ronda con fichas, sin perfil: barra de nivel + tarjeta "¡Nuevo!" + oferta de apodo y avatar.
const afterFirstRound = () => { const st = adult(); st.stats.rounds = 1; st.stats.roundsDone = 1; st.xp.total = 30; st.wallet.balance = 1000; st.features.unlocked = ['fichas', 'levelMap', 'stars', 'playerLevel']; st.games.mines.tutorialDone = true; return st; };

const SCREENS = [
  { name: 'edad', hash: '#/lobby', state: null },
  { name: 'lobby-primera', hash: '#/lobby', state: adult() },
  { name: 'lobby-tras-ronda', hash: '#/lobby', state: afterFirstRound() },
  { name: 'lobby', hash: '#/lobby', state: advanced() },
  { name: 'perfil', hash: '#/perfil', state: advanced() },
  { name: 'perfil-nulo', hash: '#/perfil', state: adult() },
  { name: 'ajustes', hash: '#/ajustes', state: advanced() },
  { name: 'juego', hash: '#/juego/zona-de-strike', state: advanced() },
  { name: 'lobby-pausa', hash: '#/lobby', state: withProfile((x) => { x.pause = { startedAt: Date.now() - 1000, until: Date.now() + 86400000, fromDay: null, option: '24h' }; }) },
  { name: 'juego-pausa', hash: '#/juego/derby-de-jonrones', state: withProfile((x) => { x.pause = { startedAt: Date.now() - 1000, until: Date.now() + 7 * 86400000, fromDay: null, option: '7d' }; }) },
  { name: 'modal-recordatorio', hash: '#/lobby', state: withProfile((x) => { x.session = { startedAt: Date.now() - 31 * 60000, lastActiveAt: Date.now() - 60000, lastReminderAt: null }; }) },
  { name: 'salida-menor', hash: '#/lobby', state: { ...defaultState(), age: 'minor' } },
];

// ============================== 1. Barrido de pantallas ==============================
log('\n== 1. Barrido de pantallas (3 tamaños) ==');
const summary = [];
for (const [w, hgt] of VIEWPORTS) {
  await setViewport(w, hgt);
  for (const sc of SCREENS) {
    await open(sc.hash, sc.state);
    const a = await audit(w < 768 ? 16 : 16);
    await shot(`${sc.name}-${w}x${hgt}`);
    summary.push({ screen: sc.name, vp: `${w}×${hgt}`, ...a });
    const issues = collectAuditIssues(a);
    check(issues.length === 0, `${sc.name} @ ${w}×${hgt}: textos=${a.textElements} (mín ${a.minFontSeen}px) · objetivos=${a.targets} · contraste mín ${a.minContrastSeen}:1${issues.length ? ' → ' + issues.join(' ; ') : ''}`);
  }
}

// Explicit check: #/perfil with profile === null yields 0 console errors across mobile viewports
log('\n== 1a. #/perfil con profile === null (BUG-01) ==');
for (const [w, hgt] of [[320, 568], [360, 740]]) {
  await setViewport(w, hgt);
  const errsBefore = consoleErrors.length;
  await open('#/perfil', adult());
  const errsAfter = consoleErrors.length;
  const formReady = await evaluate(`Boolean(document.querySelector('h1') && document.querySelector('form input[name="apodo"], form'))`);
  check(formReady && errsAfter === errsBefore, `#/perfil (profile === null) @ ${w}×${hgt}: formulario renderizado y 0 errores de consola (delta=${errsAfter - errsBefore})`);
}

// ============================== 1b. Orden del lobby ==============================
log('\n== 1b. Orden del lobby ==');
const lobbyState = SCREENS.find((x) => x.name === 'lobby').state;
for (const [w, hgt] of VIEWPORTS) {
  await setViewport(w, hgt);
  await open('#/lobby', lobbyState);
  const pos = await evaluate(`(() => {
    const top = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { y: Math.round(r.top + scrollY), x: Math.round(r.left), w: Math.round(r.width) }; };
    const cards = [...document.querySelectorAll('.a-juegos .tarjeta-juego')].map((el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top + scrollY) }; });
    return { tira: top('.a-tira'), perfil: top('.a-perfil'), racha: top('.a-racha'), juegosTitulo: top('.a-juegos h2'), tarjeta: top('.a-juegos .tarjeta-juego'), cards, misiones: top('.a-misiones'), ranking: top('.a-ranking'), responsable: top('.a-responsable'), pie: top('.pie') };
  })()`);
  check(pos.responsable === null, `${w}×${hgt}: sin caja duplicada .a-responsable en el cuerpo del lobby (M3)`);
  if (w < 768) {
    const seq = ['tira', 'juegosTitulo', 'perfil', 'racha', 'misiones', 'ranking', 'pie'];
    const ordered = seq.every((k, i) => i === 0 || pos[seq[i - 1]].y < pos[k].y);
    check(ordered, `${w}×${hgt}: juegos primero en móvil tira(${pos.tira.y}) → juegos(${pos.juegosTitulo.y}) → perfil(${pos.perfil.y}) → racha(${pos.racha.y}) → misiones(${pos.misiones.y}) → ranking(${pos.ranking.y}) → pie(${pos.pie.y})`);
    check(pos.juegosTitulo.y <= hgt && pos.tarjeta.y <= hgt, `${w}×${hgt}: juegos visibles en la primera pantalla ("Elige tu juego" a ${pos.juegosTitulo.y}px, 1.ª tarjeta a ${pos.tarjeta.y}px ≤ ${hgt}px)`);
  } else if (w < 1024) {
    const cols = new Set(pos.cards.map((c) => c.x)).size;
    check(cols === 2 && pos.juegosTitulo.y < pos.perfil.y, `${w}×${hgt}: tablet ${cols} columnas de juegos arriba de meta`);
  } else {
    const cols = new Set(pos.cards.map((c) => c.x)).size;
    check(cols === 3 && pos.juegosTitulo.y < pos.perfil.y && pos.juegosTitulo.y < pos.ranking.y, `${w}×${hgt}: desktop ${cols} columnas de juegos a ancho completo arriba de .lobby-meta`);
  }
  await s.send('Page.captureScreenshot', { format: 'png' }).then(({ data }) => writeFileSync(join(OUT, `lobby-primera-pantalla-${w}x${hgt}.png`), Buffer.from(data, 'base64')));
}

// ============================== 2. Foco visible con teclado ==============================
log('\n== 2. Foco visible (Tab) ==');
for (const [w, hgt, sc, tabs] of [[1920, 1080, 'lobby', 45], [360, 740, 'lobby', 45], [768, 1024, 'ajustes', 40], [360, 740, 'lobby-primera', 25]]) {
  await setViewport(w, hgt);
  const def = SCREENS.find((x) => x.name === sc);
  await open(def.hash, def.state);
  const seen = [];
  for (let i = 0; i < tabs; i++) {
    await key('Tab', 'Tab', 9);
    await sleep(260); // los botones animan su sombra 140 ms: se mide el estado final
    seen.push(await evaluate(`(${focusProbe.toString()})()`));
    if (i === 3) await shot(`foco-${sc}-${w}x${hgt}`);
  }
  const bad = seen.filter((f) => !f.visible && f.tag !== 'body');
  check(bad.length === 0, `${sc} @ ${w}×${hgt}: ${seen.length} pasos de Tab, ${new Set(seen.map((f) => f.tag + f.name)).size} controles distintos, sin foco visible: ${bad.length}${bad.length ? ' → ' + bad.slice(0, 4).map((b) => `${b.tag} "${b.name}"`).join(', ') : ''}`);
}
// Foco atrapado en el diálogo + Esc
await setViewport(360, 740);
await open('#/lobby', SCREENS.find((x) => x.name === 'modal-recordatorio').state);
let inDialog = true;
for (let i = 0; i < 6; i++) {
  await key('Tab', 'Tab', 9);
  inDialog = inDialog && await evaluate(`Boolean(document.activeElement.closest('[role="dialog"]'))`);
}
check(inDialog, 'El foco queda atrapado dentro del diálogo del recordatorio (6 Tab)');
await key('Escape', 'Escape', 27);
await sleep(150);
check(await evaluate(`!document.querySelector('[role="dialog"]')`), 'Esc cierra el diálogo');

// ============================== 3. Primera visita completa ==============================
log('\n== 3. Primera visita: +18 → lobby limpio → práctica → N1 → lobby con nivel, oferta y apodo (360×740) ==');
await setViewport(360, 740);
await open('#/lobby', null);
const tStart = Date.now();
let taps = 0;
check((await text('h1'))?.includes('18 años'), 'Aviso +18 al entrar por primera vez');
await shot('flujo-01-edad');
await clickText('button', 'Sí, tengo 18 o más'); taps++;
await sleep(300);
// S-09 / D-29: el +18 se mantiene y NO se pide perfil: se llega directo al lobby
check((await text('h1'))?.includes('Mini Juegos'), 'Tras el +18 se entra directo al lobby (sin pedir apodo ni avatar)');
check(await evaluate(`!document.querySelector('input[name="apodo"]')`), 'No se pide apodo ni avatar en la entrada');
const bal0 = await text('.chip-fichas');
check(bal0.startsWith('1.000'), `Saldo de bienvenida 1.000 visible (chip: "${bal0}")`);
const clean = await evaluate(`(() => {
  const vis = (q) => { const e = document.querySelector(q); return Boolean(e) && !e.hidden && e.offsetParent !== null; };
  const body = document.body.innerText;
  return {
    perfil: vis('.a-perfil'), racha: vis('.a-racha'), misiones: vis('.a-misiones'), ranking: vis('.a-ranking'), premios: vis('.a-premios'),
    nuevo: vis('.a-nuevo'), resp: vis('.a-responsable'), oferta: vis('.pie__oferta'), avatarTop: vis('.topbar__perfil'),
    primarios: [...document.querySelectorAll('main .btn--cta, main .btn--primario')].filter((b) => b.offsetParent !== null).map((b) => b.textContent.trim()),
    xp: /\\bXP\\b/.test(body),
    pie: { mas18: Boolean(document.querySelector('.sello-18')), ayuda: /Ayuda de juego responsable/.test(body), ajustes: [...document.querySelectorAll('.pie a')].some((a) => a.textContent.includes('Ajustes')) },
  };
})()`);
check(!clean.perfil && !clean.racha && !clean.misiones && !clean.ranking && !clean.premios && !clean.nuevo && !clean.avatarTop, `Lobby de primera visita limpio: sin perfil, racha, misiones ni ranking (${JSON.stringify({ p: clean.perfil, r: clean.racha, m: clean.misiones, k: clean.ranking })})`);
check(!clean.oferta && !clean.resp, 'Sin oferta de Parley ni panel de juego responsable antes de la 1.ª ronda (el pie sí)');
check(!clean.xp, 'La palabra "XP" no aparece en el lobby de primera visita');
check(clean.pie.mas18 && clean.pie.ayuda && clean.pie.ajustes, 'Siguen visibles el +18, la ayuda de juego responsable y Ajustes (pie)');
check(clean.primarios.length === 1 && /A jugar/.test(clean.primarios[0]), `Un solo botón principal y lleva a Zona de Strike: "${clean.primarios.join(' | ')}"`);
const nonPlayable = await evaluate(`document.querySelectorAll('.tarjeta-juego--pronto').length === 0`);
check(nonPlayable, 'Los 3 juegos son jugables: 0 tarjetas "Muy pronto" (Fase 5)');
check(await evaluate(`['j-subida-al-palco', 'j-derby-de-jonrones'].every((fk) => { const b = document.querySelector(\`[data-fk="\${fk}"]\`); return !!b && b.offsetParent !== null && b.classList.contains('btn--fantasma') && b.textContent.trim() === 'Jugar'; })`), 'Subida al Palco y Derby de Jonrones tienen botón secundario "Jugar" en la primera visita (no compiten con "¡A jugar!")');
const above = await evaluate(`(() => { const b = document.querySelector('.a-juegos .btn--cta').getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom), innerHeight]; })()`);
check(above[1] <= above[2], `El botón "¡A jugar!" se ve sin desplazarse (${above[0]}–${above[1]} de ${above[2]} px)`);
await shot('flujo-02-lobby-primera-visita');
await clickText('a', '¡A jugar!'); taps++;
await sleep(500);
check(await evaluate(`!!document.querySelector('.zs-juego--practica')`), 'El botón principal abre directo la práctica de Zona de Strike');
await evaluate(`document.querySelector('.zs-casilla[data-i="12"]').click(); true`); taps++;
const firstTouchMs = Date.now() - tStart;
check(taps === 3 && firstTouchMs <= 15000, `Primer toque en una casilla tras ${taps} toques (+18, ¡A jugar!, casilla) y ${(firstTouchMs / 1000).toFixed(1)} s en el script (S-09: ≤ 15 s)`);
await sleep(380);
check(await evaluate(`getComputedStyle(document.querySelector('.topbar .chip-fichas')).display !== 'none'`), 'En la práctica (no es una ronda) la cabecera conserva el saldo');
for (const i of [0, 1]) { await evaluate(`document.querySelector('.zs-casilla[data-i="${i}"]').click(); true`); await sleep(340); }
await clickText('.zs-root button', 'Cobrar');
await sleep(1500);
await clickText('.zs-root button', '¡Al Nivel 1!');
await sleep(300);
const E1 = entryFor(1);
await clickText('.zs-root button', `¡A batear! · ${E1} fichas`);
await sleep(400);
const roundRec = await evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEYS.round)}))`);
check(Boolean(roundRec?.charged), `N1: ronda con fichas empezada (entrada de ${E1} cobrada)`);
check(await evaluate(`document.querySelector('.topbar .chip-fichas').offsetParent === null`), 'Durante la ronda la cabecera de la plataforma NO muestra el saldo (D-23)');
const bSafe = [...Array(25).keys()].filter((c) => !boardFromSeed(roundRec.seed, levelConfig(1).strikes).isStrike[c]);
for (const c of bSafe.slice(0, 3)) { await evaluate(`document.querySelector('.zs-casilla[data-i="${c}"]').click(); true`); await sleep(340); }
// Recargar a mitad de ronda: se reanuda sin contarla otra vez y el saldo sigue oculto
await reload();
check(await evaluate(`!!document.querySelector('.zs-juego') && document.querySelector('.topbar .chip-fichas').offsetParent === null`), 'Tras recargar en plena ronda, la ronda se reanuda y el saldo sigue oculto (ctx.round.resume)');
const stR = await stored();
check(stR.stats.rounds === 1 && stR.wallet.spent === E1, `La ronda reanudada no se cuenta otra vez (rondas ${stR.stats.rounds}, entradas cobradas ${stR.wallet.spent})`);
await clickText('.zs-root button', 'Cobrar');
await sleep(1200);
check(await evaluate(`document.querySelector('.topbar .chip-fichas').offsetParent !== null`), 'En Resultados el saldo vuelve a la cabecera');
const stN1 = await stored();
check(stN1.stats.roundsDone === 1 && stN1.features.unlocked.includes('playerLevel') && !stN1.features.unlocked.includes('streak') && !stN1.features.unlocked.includes('missions') && !stN1.features.unlocked.includes('ranking'),
  `Tras la 1.ª ronda con fichas solo se abrió el nivel de jugador (${stN1.features.unlocked.join(', ')})`);
check(stN1.ranking.points === 0 && Object.keys(stN1.missions?.counters ?? {}).length === 0 && stN1.streak.lastClaimDay === null, 'Nada corrió antes de desbloquearse: ranking 0, misiones sin contadores, sin bono de racha');
await clickText('.zs-root button', 'Mapa');
await sleep(300);
await click('.btn-volver'); // la flecha de la cabecera compacta
await sleep(500);
check((await text('h1'))?.includes('Mini Juegos'), 'La flecha vuelve al lobby');
const after = await evaluate(`(() => {
  const vis = (q) => { const e = document.querySelector(q); return Boolean(e) && !e.hidden && e.offsetParent !== null; };
  return { perfil: vis('.a-perfil'), barra: vis('.a-perfil .barra-xp__pista'), rango: document.querySelector('.perfil__rango')?.textContent, nuevo: document.querySelector('.a-nuevo')?.innerText.replace(/\\s+/g, ' ').trim(), oferta: vis('.pie__oferta'), prompt: vis('.oferta-perfil'), racha: vis('.a-racha'), misiones: vis('.a-misiones'), ranking: vis('.a-ranking'), avatarTop: vis('.topbar__perfil'), xp: /\\bXP\\b/.test(document.body.innerText) };
})()`);
check(after.perfil && after.barra && /Fanático · Nivel \d/.test(after.rango ?? ''), `Aparece la barra de nivel de jugador: "${after.rango}"`);
check(after.avatarTop, 'El avatar llega a la cabecera junto con la barra');
check(/nivel de jugador/.test(after.nuevo ?? '') && /Nuevo/.test(after.nuevo ?? ''), `Tarjeta "¡Nuevo!" de una frase: "${after.nuevo}"`);
check(after.oferta, 'La oferta de Parley aparece en el lobby tras la 1.ª ronda');
check(after.prompt, 'Se ofrece apodo y avatar (con "Ahora no")');
check(!after.racha && !after.misiones && !after.ranking, 'Racha, misiones y ranking siguen sin aparecer');
check(!after.xp, 'La palabra "XP" no aparece en la interfaz principal del lobby');
await shot('flujo-03-lobby-tras-ronda');
// Apodo ofensivo rechazado en el formulario ofrecido; luego apodo y avatar válidos
await clickText('button', 'Elegir apodo y avatar');
await sleep(250);
await evaluate(`(() => { const i = document.querySelector('[role="dialog"] input[name="apodo"]'); i.focus(); return true; })()`);
await s.send('Input.insertText', { text: 'pendejo' });
await click('[role="dialog"] form button[type="submit"]');
await sleep(200);
check((await text('[role="dialog"] .campo__error'))?.includes('no está permitido'), 'El filtro rechaza un apodo ofensivo');
await evaluate(`(() => { const i = document.querySelector('[role="dialog"] input[name="apodo"]'); i.value = ''; i.focus(); return true; })()`);
await s.send('Input.insertText', { text: 'PanaJonronero' });
await click('[role="dialog"] input[value="pelotera-casco"]');
await click('[role="dialog"] input[value="guacamayas"]');
await shot('flujo-04-ofrecer-apodo');
await click('[role="dialog"] form button[type="submit"]');
await sleep(400);
check((await text('.perfil__nombre')) === 'PanaJonronero' && await evaluate(`!document.querySelector('.oferta-perfil')`), 'Apodo guardado: el perfil lo muestra y la oferta desaparece');
await clickText('button', 'Entendido');
await sleep(200);
check(await evaluate(`!document.querySelector('.a-nuevo') || document.querySelector('.a-nuevo').hidden`), 'La tarjeta "¡Nuevo!" se descarta con un toque');
await reload();
check(await evaluate(`!document.querySelector('.a-nuevo') || document.querySelector('.a-nuevo').hidden`), 'La tarjeta descartada no vuelve a salir (se muestra una sola vez)');
// Saltar la oferta: se puede, y no se repite
await open('#/lobby', afterFirstRound());
await clickText('button', 'Ahora no');
await sleep(200);
await reload();
check(await evaluate(`!document.querySelector('.oferta-perfil')`), 'Saltar la oferta de apodo y avatar es posible y no se repite al recargar');

// ============================== 3b. Jugador avanzado: bono, recarga, reloj, ajustes, pausa ==============================
log('\n== 3b. Flujo de un jugador avanzado (360×740) ==');
await open('#/lobby', advanced());
check((await text('.perfil__nombre')) === 'PanaJonronero', 'Lobby con el perfil creado');
await shot('flujo-05-lobby-completo');
await clickText('button', 'Cobrar bono de hoy');
await sleep(150);
const liveAfterBonus = await text('#anuncios');
await sleep(900);
await shot('flujo-04-bono-cobrado');
const bal1 = await text('.chip-fichas');
check(bal1.startsWith('1.025'), `Tras cobrar el bono: 1.025 fichas (chip: "${bal1}")`);
check(/Día 1 de tu racha/.test(liveAfterBonus ?? '') || /Día 1 de tu racha/.test(await text('#anuncios') ?? ''), `Recompensa anunciada en aria-live: "${await text('#anuncios')}"`);
check((await text('.btn-cobrar-bono'))?.includes('cobrado'), 'El botón pasa a "Bono de hoy cobrado"');
await reload();
const bal2 = await text('.chip-fichas');
check(bal2.startsWith('1.025'), `Tras recargar la página el saldo persiste (${bal2})`);
await click('.btn-cobrar-bono'); // botón aria-disabled: no debe cobrar
await sleep(200);
const st1 = await stored();
check(st1.wallet.balance === 1025 && st1.streak.streak === 1 && st1.stats.bonusesClaimed === 1, `Tras recargar NO se cobra dos veces (saldo ${st1.wallet.balance}, racha ${st1.streak.streak}, bonos ${st1.stats.bonusesClaimed})`);
// Reloj: mañana → día 2; luego hoy otra vez → bloqueado
await setClockOffset(86400000);
await reload();
check((await text('.btn-cobrar-bono'))?.includes('Cobrar bono de hoy'), 'Con el reloj en mañana el bono del día 2 está disponible');
await clickText('button', 'Cobrar bono de hoy');
await sleep(300);
const st2 = await stored();
check(st2.streak.streak === 2 && st2.wallet.balance === 1025 + 30, `Día 2 cobrado (+30): saldo ${st2.wallet.balance}`);
await setClockOffset(0);
await reload();
const backText = await text('.a-racha .racha-estado');
check(/retrocedió/.test(backText ?? '') && !(await evaluate(`[...document.querySelectorAll('button')].some((b) => b.textContent.includes('Cobrar bono de hoy'))`)), `Reloj hacia atrás: bono bloqueado ("${backText}")`);
await shot('flujo-05-reloj-atras');
// Ajustes
await load(`${BASE}#/ajustes`);
{
  const labels = await evaluate(`[...document.querySelectorAll('#ajustes-sonido label, #ajustes-sonido .interruptor')].map((l) => l.textContent.trim())`);
  check(!labels.some((l) => /Música|Narrador/.test(l)) && labels.some((l) => /Efectos/.test(l)) && labels.some((l) => /Silenciar/.test(l)), `Ajustes de sonido: sin Música ni Narrador, con Efectos y volumen general (${labels.join(' | ')})`);
}
await click('input[name^="recordatorio"][value="15"]');
await click('#ajustes-accesibilidad input[role="switch"]');
await sleep(200);
await reload();
const st3 = await stored();
check(st3.settings.reminderMinutes === 15 && st3.settings.reduceMotion === true, `Ajustes persisten tras recargar (recordatorio ${st3.settings.reminderMinutes} min, reducir movimiento ${st3.settings.reduceMotion})`);
check(await evaluate(`document.documentElement.classList.contains('reducir-movimiento')`), 'La clase reducir-movimiento se aplica al documento');
await shot('flujo-06-ajustes');
// Pausa voluntaria
await clickText('button', 'Pausar 24 horas');
await sleep(200);
check((await text('[role="dialog"] h2'))?.includes('24 horas'), 'La pausa pide confirmación');
await shot('flujo-07-confirmar-pausa');
await clickText('[role="dialog"] button', 'Sí, pausar');
await sleep(300);
const st4 = await stored();
check(st4.pause && st4.pause.until - st4.pause.startedAt === 86400000, 'Pausa de 24 h guardada');
check((await text('#ajustes-pausa .aviso'))?.includes('No se puede deshacer'), 'Ajustes indican que la pausa no se puede deshacer');
await load(`${BASE}#/lobby`);
check((await text('.aviso--pausa'))?.includes('Los juegos vuelven a abrir'), `Lobby avisa la pausa: "${(await text('.aviso--pausa'))?.slice(0, 90)}…"`);
await shot('flujo-08-lobby-pausa');
await load(`${BASE}#/juego/zona-de-strike`);
check((await text('.proximamente h2')) === 'En pausa', 'El juego queda bloqueado con la pausa activa');
await shot('flujo-09-juego-pausa');
// Ética: la oferta de Parley solo en el lobby
const offerOutsideLobby = [];
for (const hash of ['#/perfil', '#/ajustes', '#/juego/zona-de-strike']) {
  await load(`${BASE}${hash}`);
  if (await evaluate(`[...document.querySelectorAll('a')].some((a) => /parley\\.com\\.ve/i.test(a.href))`)) offerOutsideLobby.push(hash);
}
check(offerOutsideLobby.length === 0, `La oferta de Parley no aparece fuera del lobby (${offerOutsideLobby.join(', ') || 'ok'})`);
check(await evaluate(`!/comprar fichas|compra fichas/i.test(document.body.innerText)`), 'No existe ningún "comprar fichas"');

// ============================== 4. Feedback ==============================
log('\n== 4. Feedback (game-feel) ==');
await setViewport(768, 1024);
await open('#/lobby', advanced((x) => { x.xp.total = 95; }));
await clickText('button', 'Cobrar bono de hoy');
await sleep(120);
const popOn = await evaluate(`Boolean(document.querySelector('.fx-sello'))`);
const flying = await evaluate(`Boolean(document.querySelector('.ficha-vuela'))`);
await sleep(900);
const lvlTitle = await text('[role="dialog"] h2');
const confettiOn = await evaluate(`document.querySelectorAll('.confeti').length`);
await shot('feedback-01-subida-nivel');
check(popOn && flying, `Bono (medium): sello en el día y fichas volando al saldo (sello ${popOn}, vuelo ${flying})`);
check(/nivel 2/.test(lvlTitle ?? ''), `Subida de nivel (large): diálogo "${lvlTitle}"`);
check(confettiOn > 0, `Celebración breve con confeti (${confettiOn} piezas)`);
check(/Subiste al nivel 2/.test(await text('#anuncios') ?? ''), `Subida anunciada en aria-live: "${await text('#anuncios')}"`);
// Subida de RANGO (nivel 3 = Bate de Barrio) con reducir movimiento: sin confeti
await open('#/lobby', advanced((x) => { x.xp.total = 380; x.settings.reduceMotion = true; }));
await clickText('button', 'Cobrar bono de hoy');
await sleep(900);
const rankTitle = await text('[role="dialog"] h2');
check(/Bate de Barrio/.test(rankTitle ?? ''), `Subida de rango: "${rankTitle}"`);
check((await evaluate(`document.querySelectorAll('.confeti').length`)) === 0 && !(await evaluate(`Boolean(document.querySelector('.ficha-vuela'))`)), 'Con "Reducir movimiento" no hay confeti ni vuelo de fichas');
await shot('feedback-02-subida-rango-reducido');
// prefers-reduced-motion del sistema
await s.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await open('#/lobby', advanced((x) => { x.xp.total = 95; }));
await clickText('button', 'Cobrar bono de hoy');
await sleep(900);
check((await evaluate(`document.querySelectorAll('.confeti').length`)) === 0, 'Con prefers-reduced-motion del sistema tampoco hay confeti');
await s.send('Emulation.setEmulatedMedia', { features: [] });
// Toast de misión cumplida: al cambiar a una misión cuyo progreso de hoy ya alcanza la meta
const today = await evaluate(`(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })()`);
await open('#/lobby', advanced());
const st5 = await stored();
st5.missions.counters = { rounds: 8, passes: 2, newStars: 3, homeRuns: 10, minesCashouts: 3, towersFloors: 10, distinctGames: 3 };
await open('#/lobby', st5);
await clickText('.mision button', 'Cambiar');
await sleep(150);
await clickText('[role="dialog"] button', 'Cambiar');
await sleep(250);
const toastText = await text('#toasts');
await shot('feedback-03-toast-mision');
check(/Misión cumplida/.test(toastText ?? ''), `Toast de misión cumplida (región aria-live): "${toastText?.slice(0, 80)}"`);
check(st5.missions.date === today, `Misiones sembradas para hoy (${st5.missions.date})`);
await clickText('.mision button', 'Reclamar');
await sleep(250);
check(/Misión cobrada/.test(await text('#anuncios') ?? ''), `Reclamar misión anunciado: "${await text('#anuncios')}"`);
// Recordatorio de sesión: dos botones del mismo tamaño
await setViewport(360, 740);
await open('#/lobby', SCREENS.find((x) => x.name === 'modal-recordatorio').state);
const sizes = await evaluate(`[...document.querySelectorAll('[role="dialog"] .modal__acciones button')].map((b) => { const r = b.getBoundingClientRect(); return [b.textContent.trim(), Math.round(r.width), Math.round(r.height)]; })`);
check(sizes.length === 2 && sizes[0][1] === sizes[1][1] && sizes[0][2] === sizes[1][2], `Recordatorio: "${sizes.map((x) => `${x[0]} ${x[1]}×${x[2]}`).join('" y "')}"`);
await shot('feedback-04-recordatorio');

// ============================== 5. Consola y red ==============================
log('\n== 5. Consola y red ==');
const external = requests.filter((u) => !u.startsWith(BASE) && !u.startsWith('data:') && !u.startsWith('blob:') && !u.startsWith('about:'));
check(consoleErrors.length === 0, `Errores de consola: ${consoleErrors.length}${consoleErrors.length ? ' → ' + consoleErrors.slice(0, 5).join(' | ') : ''}`);
check(external.length === 0, `Peticiones a hosts externos: ${external.length} de ${requests.length} peticiones${external.length ? ' → ' + external.slice(0, 5).join(', ') : ''}`);
log(`  · Hosts vistos: ${[...new Set(requests.map((u) => { try { return new URL(u).host || u.slice(0, 20); } catch { return u.slice(0, 20); } }))].join(', ')}`);

writeFileSync(join(OUT, 'qa-resumen.json'), JSON.stringify({ summary, consoleErrors, requests: [...new Set(requests)], failures }, null, 2));
await chrome.close();
server.kill();
log(`\nCapturas y resumen en: ${OUT}`);
log(failures.length ? `\n✖ ${failures.length} comprobaciones fallaron` : '\n✔ Todas las comprobaciones pasaron');
process.exit(failures.length ? 1 : 0);
