// main.js — PROTOTIPO EN GRIS de "Zona de Strike" (desechable; skill prototype-fast).
// Pregunta: ¿el bucle destapar → decidir cobrar → Revancha da ganas de jugar "una más"?
// Solo importa reglas YA VERIFICADAS de src/rules/ (nada de src/app/ ni de src/platform/), y la
// plataforma no importa nada de esta carpeta. Los números viven en BALANCE.md (D-17): aquí no se
// duplica ninguna cifra, solo se leen de las reglas.

import {
  GRID_SIZE, DEFAULT_FACTOR, multiplier, displayMultiplier, survivalProbability,
  generateBoard, startRound, revealCell, cashOut,
} from '../../src/rules/mines.js';
import { MINES_LEVELS, MINES_TIERS, ROLE_LABELS } from '../../src/rules/levels.js';
import { ECONOMY, entryCost, minesPayout, canRecharge, applyRecharge } from '../../src/rules/economy.js';
import { createChildRng } from '../../src/rules/rng.js';

// ==== CONSTANTES DE AJUSTE (un reajuste = cambiar una línea) =====================================
const TUNING = Object.freeze({
  FACTOR: DEFAULT_FACTOR, // factor del multiplicador; por defecto el de BALANCE §2. Probar variantes aquí.
  ENTRY_SCALE: 1, // escala sobre la entrada por tramo de ECONOMY (1 = BALANCE §5)
  STARTING_BALANCE: ECONOMY.startingBalance, // saldo inicial (BALANCE §5)
  REVEAL_LOCK_MS: 150, // durante el "volteo" se ignoran toques extra (no hay cola de toques)
  REPLAY_LOCK_MS: 400, // al terminar la ronda, Revancha ignora toques durante este tiempo (evita revanchas por un toque de más)
  SHOW_NEXT_PROBABILITY: true, // "Próximo toque: p % de pelota" bajo el tablero
  FIXED_SEED: null, // 16 cifras hex para repetir siempre el mismo tablero; null = semilla nueva por ronda
  SEED_LABEL: (level) => `mines:N${level}:tablero`, // flujo de azar del tablero (BALANCE §1)
});

const STORE_KEY = 'proto-zds:state'; // saldo, inicio de sesión, recargas y ronda en curso
const LOG_KEY = 'proto-zds:log'; // una entrada por ronda terminada
const MAX_LEVEL = MINES_LEVELS.length;

// ==== Utilidades =================================================================================
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fmtInt = (n) => String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const fmtDec = (x, d) => { const [i, f] = x.toFixed(d).split('.'); return f ? `${fmtInt(Number(i))},${f}` : fmtInt(Number(i)); };
/** Multiplicador como se muestra: truncado a 2 decimales (regla displayMultiplier). */
function fmtMult(x) {
  const d = displayMultiplier(x);
  return d >= 1000 ? `×${fmtInt(Math.floor(d))}` : `×${fmtDec(d, 2)}`;
}
const fmtPct = (p, d = 1) => `${fmtDec(p * 100, d)} %`;
const fmtSecs = (ms) => (ms == null ? '—' : `${fmtDec(ms / 1000, 1)} s`);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const now = () => Date.now();

const levelCfg = (n) => MINES_LEVELS[n - 1];
const tierName = (cfg) => MINES_TIERS.find((t) => t.id === cfg.tier).name;
const mult = (k, m) => multiplier(k, m, { factor: TUNING.FACTOR });
const entryFor = (cfg) => Math.max(1, Math.round(entryCost(cfg) * TUNING.ENTRY_SCALE));
const payoutFor = (entry, k, m) => minesPayout(entry, k, m, { factor: TUNING.FACTOR });

function goalText(cfg) {
  const k = cfg.goalPicks;
  return cfg.goal.type === 'picks'
    ? `Destapa ${plural(k, 'pelota', 'pelotas')} y cobra`
    : `Cobra con ${fmtMult(mult(k, cfg.strikes))} (${plural(k, 'pelota', 'pelotas')})`;
}
const starGoalText = (cfg, k) => `${fmtMult(mult(k, cfg.strikes))} (${plural(k, 'pelota', 'pelotas')})`;

/** Estrellas de una ronda terminada, por pelotas destapadas (equivale a la regla por multiplicador). */
function starsFor(cfg, picks, outcome) {
  if (outcome === 'busted') return 0;
  if (picks >= cfg.star3Picks) return 3;
  if (picks >= cfg.star2Picks) return 2;
  return picks >= cfg.goalPicks ? 1 : 0;
}
const starGlyphs = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);

function newSeed() {
  if (TUNING.FIXED_SEED) return String(TUNING.FIXED_SEED).toLowerCase();
  const w = crypto.getRandomValues(new Uint32Array(2));
  return [...w].map((x) => x.toString(16).padStart(8, '0')).join('');
}
const boardFromSeed = (seedHex, level) => generateBoard(createChildRng(BigInt(`0x${seedHex}`), TUNING.SEED_LABEL(level)), levelCfg(level).strikes);

/** Huella corta de la semilla (SHA-256): se muestra durante la ronda; la semilla, al terminar. */
async function fingerprint(seedHex) {
  if (!crypto.subtle) return '—';
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(seedHex));
  return [...new Uint8Array(buf)].slice(0, 6).map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ==== Persistencia (solo claves proto-zds:*) =====================================================
function freshStore() {
  return { schema: 1, balance: TUNING.STARTING_BALANCE, sessionStart: now(), recharges: [], current: null, lastLevel: 1 };
}
function loadJson(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; }
}
let store = loadJson(STORE_KEY, null);
if (!store || store.schema !== 1) store = freshStore();
let log = loadJson(LOG_KEY, []);
if (!Array.isArray(log)) log = [];
function save() {
  localStorage.setItem(STORE_KEY, JSON.stringify(store));
  localStorage.setItem(LOG_KEY, JSON.stringify(log));
}

// ==== Estado en memoria ==========================================================================
let view = 'select'; // 'select' | 'round'
let selectedLevel = store.lastLevel || 1;
let round = null; // estado de reglas (mines.startRound / revealCell / cashOut)
let lastRecord = null; // registro de la última ronda terminada (para Resultados)
let lockUntil = 0;
let replayLockUntil = 0;
let focusIndex = 12;
let seedPrint = '…';
let message = '';

const cells = [];
function buildBoard() {
  const board = $('board');
  for (let i = 0; i < GRID_SIZE; i++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cell cell--hidden';
    b.dataset.i = String(i);
    b.innerHTML = '<span class="glyph" aria-hidden="true"></span>';
    b.addEventListener('click', () => reveal(i));
    b.addEventListener('focus', () => { focusIndex = i; syncTabIndex(); });
    board.appendChild(b);
    cells.push(b);
  }
}
function syncTabIndex() { cells.forEach((c, i) => { c.tabIndex = i === focusIndex ? 0 : -1; }); }

// ==== Acciones ===================================================================================
function startAttempt(level, { isRevancha = false } = {}) {
  const cfg = levelCfg(level);
  const entry = entryFor(cfg);
  if (store.current || store.balance < entry) return;
  const seed = newSeed();
  const balanceBefore = store.balance;
  store.balance -= entry; // D-13: cada intento (incluida la Revancha) cobra la entrada
  store.current = {
    level, entry, factor: TUNING.FACTOR, seed, revealed: [], startedAt: now(), isRevancha,
    prevOutcome: isRevancha && lastRecord ? lastRecord.outcome : null, balanceBefore,
  };
  store.lastLevel = level;
  selectedLevel = level;
  save();
  round = startRound(boardFromSeed(seed, level), { factor: TUNING.FACTOR });
  lastRecord = null;
  view = 'round';
  focusIndex = 12;
  message = `Nivel ${level}: ${plural(cfg.strikes, 'ponche escondido', 'ponches escondidos')}. Entrada: ${entry} fichas.`;
  seedPrint = '…';
  fingerprint(seed).then((h) => { if (store.current?.seed === seed) { seedPrint = h; renderHud(); } });
  render();
  cells[focusIndex].focus({ preventScroll: true });
}

function reveal(i) {
  if (!round || round.status !== 'playing' || now() < lockUntil) return;
  if (round.revealed.includes(i)) return;
  round = revealCell(round, i);
  store.current.revealed.push(i);
  lockUntil = now() + TUNING.REVEAL_LOCK_MS;
  document.body.dataset.busy = '1';
  setTimeout(() => { delete document.body.dataset.busy; }, TUNING.REVEAL_LOCK_MS);
  const cfg = levelCfg(store.current.level);
  if (round.status === 'busted') return finish('busted');
  if (round.status === 'cleared') return finish('cleared'); // todas las pelotas: cobro automático
  if (round.picks === cfg.goalPicks) message = '¡Ahí está la meta! Puedes cobrar o arriesgarte por la estrella.';
  else if (round.picks === 1) message = '¡Pelota! Sigue leyendo la zona.';
  else message = `¡Pelota! Multiplicador ${fmtMult(round.multiplier)}.`;
  save();
  render();
}

function cash() {
  if (!round || round.status !== 'playing' || round.picks < 1) return;
  round = cashOut(round);
  finish('cashed');
}

function finish(outcome) {
  const c = store.current;
  const cfg = levelCfg(c.level);
  const picks = round.picks;
  const payout = outcome === 'busted' ? 0 : payoutFor(c.entry, picks, cfg.strikes);
  const stars = starsFor(cfg, picks, outcome);
  store.balance += payout;
  const endedAt = now();
  lastRecord = {
    n: log.length + 1, level: c.level, tier: cfg.tier, strikes: cfg.strikes, goalPicks: cfg.goalPicks,
    star2Picks: cfg.star2Picks, star3Picks: cfg.star3Picks, passProbability: cfg.passProbability,
    entry: c.entry, factor: c.factor, seed: c.seed, seedLabel: TUNING.SEED_LABEL(c.level),
    strikePositions: [...round.board.strikes], revealed: [...c.revealed], picks, outcome,
    multiplier: outcome === 'busted' ? 0 : round.multiplier, payout, passed: stars >= 1, stars,
    isRevancha: c.isRevancha, prevOutcome: c.prevOutcome,
    balanceBefore: c.balanceBefore, balanceAfter: store.balance,
    startedAt: c.startedAt, endedAt, durationMs: endedAt - c.startedAt,
  };
  log.push(lastRecord);
  store.current = null;
  save();
  replayLockUntil = now() + TUNING.REPLAY_LOCK_MS;
  message = outcome === 'busted' ? 'Ponche. Ronda terminada.' : `Cobraste ${lastRecord.payout} fichas.`;
  render();
  $('btn-revancha')?.focus({ preventScroll: true });
  $('results').scrollIntoView({ block: 'nearest' });
}

function revancha() {
  if (view !== 'round' || store.current || !lastRecord || now() < replayLockUntil) return;
  startAttempt(lastRecord.level, { isRevancha: true });
}

function recharge() {
  if (store.current || !canRecharge(store.balance)) return;
  const from = store.balance;
  store.balance = applyRecharge(from); // "Recarga del bullpen": gratis, sin espera
  store.recharges.push({ at: now(), from, to: store.balance });
  save();
  render();
}

function goSelect(level = selectedLevel) {
  if (store.current) return;
  view = 'select';
  selectedLevel = level;
  round = null;
  render();
  $('level-card').scrollIntoView({ block: 'nearest' });
}

/** Si se recargó la página a mitad de ronda, se reanuda la misma ronda (misma semilla, mismos toques). */
function restoreRound() {
  const c = store.current;
  if (!c) return;
  round = startRound(boardFromSeed(c.seed, c.level), { factor: c.factor });
  for (const i of c.revealed) round = revealCell(round, i);
  view = 'round';
  selectedLevel = c.level;
  message = 'Ronda reanudada.';
  fingerprint(c.seed).then((h) => { seedPrint = h; renderHud(); });
  if (round.status === 'busted') finish('busted');
  else if (round.status === 'cleared') finish('cleared');
}

// ==== Estadísticas de la sesión (desde el registro) ==============================================
function computeStats() {
  const s = {
    rounds: log.length, passes: 0, revanchas: 0, revanchasAfterBust: 0, cashouts: 0, cashoutsBelowGoal: 0,
    busts: 0, netFichas: 0, recharges: store.recharges.length, rechargedFichas: 0, maxLevelPassed: 0,
    firstCashMs: null, avgRoundMs: null,
  };
  let totalMs = 0;
  for (const r of log) {
    if (r.passed) { s.passes++; s.maxLevelPassed = Math.max(s.maxLevelPassed, r.level); }
    if (r.isRevancha) { s.revanchas++; if (r.prevOutcome === 'busted') s.revanchasAfterBust++; }
    if (r.outcome === 'busted') s.busts++;
    else { s.cashouts++; if (!r.passed) s.cashoutsBelowGoal++; if (s.firstCashMs == null) s.firstCashMs = r.endedAt - store.sessionStart; }
    s.netFichas += r.payout - r.entry;
    totalMs += r.durationMs;
  }
  for (const r of store.recharges) s.rechargedFichas += r.to - r.from;
  if (log.length) s.avgRoundMs = totalMs / log.length;
  return s;
}
function bestStars(level) {
  let best = 0;
  for (const r of log) if (r.level === level) best = Math.max(best, r.stars);
  return best;
}

function buildExport() {
  return {
    prototype: 'zona-de-strike', schema: 1, exportedAt: new Date().toISOString(),
    tuning: { ...TUNING, SEED_LABEL: TUNING.SEED_LABEL(0).replace('N0', 'N{nivel}') },
    economy: { startingBalance: ECONOMY.startingBalance, recharge: ECONOMY.recharge, payoutCapFichas: ECONOMY.payoutCapFichas },
    sessionStart: new Date(store.sessionStart).toISOString(), balance: store.balance,
    stats: computeStats(), recharges: store.recharges, rounds: log,
    roundInProgress: store.current ? { level: store.current.level, entry: store.current.entry, revealed: store.current.revealed.length } : null,
  };
}
function downloadExport() {
  const blob = new Blob([JSON.stringify(buildExport(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const d = new Date();
  const p2 = (x) => String(x).padStart(2, '0');
  a.href = url;
  a.download = `zona-de-strike-sesion-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

let resetArmedUntil = 0;
function resetPrototype() {
  const btn = $('btn-reset');
  if (now() > resetArmedUntil) {
    resetArmedUntil = now() + 4000;
    btn.textContent = '¿Seguro? Toca otra vez para borrar todo';
    setTimeout(() => { if (now() > resetArmedUntil) btn.textContent = 'Reiniciar prototipo'; }, 4100);
    return;
  }
  resetArmedUntil = 0;
  btn.textContent = 'Reiniciar prototipo';
  for (const k of Object.keys(localStorage)) if (k.startsWith('proto-zds:')) localStorage.removeItem(k);
  store = freshStore();
  log = [];
  save();
  view = 'select'; selectedLevel = 1; round = null; lastRecord = null; message = '';
  render();
}

// ==== Render =====================================================================================
function uiState() {
  if (view === 'select') return 'select';
  return round && round.status === 'playing' ? 'playing' : 'over';
}

function render() {
  const st = uiState();
  document.body.dataset.state = st;
  $('balance').textContent = fmtInt(store.balance);
  $('balance').dataset.value = String(store.balance);
  $('select-view').hidden = st !== 'select';
  $('round-view').hidden = st === 'select';
  if (st === 'select') renderSelect(); else renderRound(st);
  renderHud();
}

function rechargeButton() {
  return canRecharge(store.balance) && !store.current
    ? `<button type="button" id="btn-recharge">Recarga gratis · saldo a ${ECONOMY.recharge.refillTo} fichas</button>`
    : '';
}

function renderSelect() {
  const cfg = levelCfg(selectedLevel);
  const entry = entryFor(cfg);
  const enough = store.balance >= entry;
  $('level-card').innerHTML = `
    <h2 class="card-title" id="card-title">Nivel ${cfg.level} · ${esc(tierName(cfg))} · ${esc(ROLE_LABELS[cfg.role])}</h2>
    <p class="card-intro">Aquí hay ${plural(cfg.strikes, 'ponche escondido', 'ponches escondidos')} entre 25 casillas. Llega a la meta y cobra.</p>
    <dl class="facts">
      <dt>Tramo</dt><dd>${esc(tierName(cfg))}</dd>
      <dt>Ponches</dt><dd id="card-strikes">${cfg.strikes}</dd>
      <dt>Meta</dt><dd id="card-goal">${esc(goalText(cfg))}</dd>
      <dt>2★</dt><dd>${esc(starGoalText(cfg, cfg.star2Picks))}</dd>
      <dt>3★</dt><dd>${esc(starGoalText(cfg, cfg.star3Picks))}</dd>
      <dt>Entrada</dt><dd id="card-entry" data-value="${entry}">${entry} fichas</dd>
      <dt>Prob. de superarlo</dt><dd id="card-pass">${fmtPct(cfg.passProbability)} <span class="tag">(jugando hasta la meta)</span></dd>
    </dl>
    <div class="card-actions">
      <button type="button" class="primary" id="btn-start" ${enough ? '' : 'disabled'}>${enough ? `¡A batear! · ${entry} fichas` : `Saldo insuficiente (${entry} fichas)`}</button>
      ${rechargeButton()}
    </div>`;
  $('btn-start').addEventListener('click', () => startAttempt(selectedLevel));
  $('btn-recharge')?.addEventListener('click', recharge);

  $('level-list').innerHTML = MINES_TIERS.map((t) => `
    <section class="tier">
      <h2>${esc(t.name)} · niveles ${t.from}–${t.to} · entrada ${entryFor(levelCfg(t.from))} fichas</h2>
      <div class="levels">${MINES_LEVELS.filter((l) => l.tier === t.id).map((l) => {
        const best = bestStars(l.level);
        return `<button type="button" class="lvl" data-level="${l.level}" aria-pressed="${l.level === selectedLevel}"
          aria-label="Nivel ${l.level}, ${best} de 3 estrellas"><span>${l.level}</span><span class="stars" aria-hidden="true">${starGlyphs(best)}</span></button>`;
      }).join('')}</div>
    </section>`).join('');
  for (const b of $('level-list').querySelectorAll('.lvl')) {
    b.addEventListener('click', () => {
      selectedLevel = Number(b.dataset.level);
      render();
      $('level-card').scrollIntoView({ block: 'nearest' });
      $('btn-start').focus({ preventScroll: true });
    });
  }
}

function renderRound(st) {
  const level = store.current?.level ?? lastRecord.level;
  const cfg = levelCfg(level);
  const entry = store.current?.entry ?? lastRecord.entry;
  const m = cfg.strikes;
  const picks = round.picks;
  const over = st === 'over';

  $('round-head').innerHTML = `
    <strong>Nivel ${level} · ${esc(tierName(cfg))}</strong>
    <span>${plural(m, 'ponche escondido', 'ponches escondidos')}</span>
    <span id="picks">Pelotas: ${picks} / meta ${cfg.goalPicks}</span>
    <span class="mult" id="m-current" data-raw="${round.multiplier}" aria-label="Multiplicador actual">${picks ? fmtMult(round.multiplier) : '×1,00'}</span>`;
  $('goal-line').textContent = `Meta: ${goalText(cfg)} · 2★ ${starGoalText(cfg, cfg.star2Picks)} · 3★ ${starGoalText(cfg, cfg.star3Picks)} · Entrada ${entry} fichas`;

  cells.forEach((btn, i) => {
    const picked = round.revealed.includes(i);
    const strike = round.board.isStrike[i] === 1;
    let state = 'hidden'; let glyph = ''; let label = 'tapada';
    if (picked && !strike) { state = 'ball'; glyph = '●'; label = 'pelota'; }
    else if (picked && strike) { state = 'strike-hit'; glyph = 'K'; label = 'ponche'; }
    else if (over && strike) { state = 'strike'; glyph = 'K'; label = 'ponche sin destapar'; }
    else if (over) { state = 'ball-unpicked'; glyph = '●'; label = 'pelota sin destapar'; }
    btn.className = `cell cell--${state}`;
    btn.dataset.state = state;
    btn.firstChild.textContent = glyph;
    btn.setAttribute('aria-label', `Fila ${Math.floor(i / 5) + 1}, columna ${(i % 5) + 1}, ${label}`);
    btn.setAttribute('aria-disabled', String(over || picked));
  });
  syncTabIndex();

  const left = GRID_SIZE - picks;
  if (over) $('next-prob').textContent = 'Así estaba la zona.';
  else if (TUNING.SHOW_NEXT_PROBABILITY) $('next-prob').textContent = `Próximo toque: ${fmtPct(survivalProbability(1, m, left))} de pelota`;
  else $('next-prob').textContent = '';
  $('status').textContent = message;

  // Acciones: Cobrar durante la ronda; al terminar, Revancha ocupa su lugar (diseño aprobado).
  const actions = $('actions');
  if (!over) {
    const pay = picks ? payoutFor(entry, picks, m) : 0;
    const label = picks === 0 ? 'Destapa una pelota para cobrar'
      : picks >= cfg.goalPicks ? `Cobrar y superar · ${pay} fichas` : `Cobrar ${pay} fichas`;
    actions.innerHTML = `<button type="button" class="primary" id="btn-cash" data-payout="${pay}" ${picks ? '' : 'disabled'}>${label}</button>`;
    $('btn-cash').addEventListener('click', cash);
    $('results').hidden = true;
  } else {
    const r = lastRecord;
    const enough = store.balance >= r.entry;
    actions.innerHTML = `
      <button type="button" class="primary" id="btn-revancha" ${enough ? '' : 'disabled'}>${enough ? `Revancha · ${r.entry} fichas` : `Saldo insuficiente (${r.entry} fichas)`}</button>
      <div class="secondary">
        ${r.passed && r.level < MAX_LEVEL ? '<button type="button" id="btn-next">Siguiente nivel</button>' : ''}
        <button type="button" id="btn-select">Elegir nivel</button>
        ${rechargeButton()}
      </div>`;
    $('btn-revancha').addEventListener('click', revancha);
    $('btn-next')?.addEventListener('click', () => goSelect(r.level + 1));
    $('btn-select').addEventListener('click', () => goSelect(r.level));
    $('btn-recharge')?.addEventListener('click', recharge);
    renderResults(r);
  }
}

function renderResults(r) {
  const cfg = levelCfg(r.level);
  let title; let line;
  if (r.outcome === 'busted') { title = '¡Te poncharon, pana!'; line = 'La ronda terminó sin premio.'; }
  else if (r.outcome === 'cleared') { title = '¡Zona limpia!'; line = `Cobro automático: te llevas ${r.payout} Fichas Parley.`; }
  else if (r.passed) { title = '¡Cobraste, mi pana!'; line = `Te llevas ${r.payout} Fichas Parley. Nivel superado.`; }
  else { title = `Cobraste ${r.payout} fichas.`; line = `El nivel se supera cobrando con la meta: ${goalText(cfg).toLowerCase()}.`; }
  if (r.stars === 3) line += ' ¡Tres estrellas! Eso fue de Grandes Ligas.';
  const net = r.payout - r.entry;
  const $res = $('results');
  $res.hidden = false;
  $res.dataset.outcome = r.outcome;
  $res.dataset.stars = String(r.stars);
  $res.dataset.payout = String(r.payout);
  $res.innerHTML = `
    <h2 id="res-title">${esc(title)}</h2>
    <p>${esc(line)}</p>
    <p class="stars-big" aria-label="${r.stars} de 3 estrellas">${starGlyphs(r.stars)} <span class="tag">${r.stars} de 3 estrellas</span></p>
    <p id="res-fichas">Entrada −${r.entry} · Cobro +${r.payout} · Neto ${net >= 0 ? '+' : '−'}${Math.abs(net)} fichas</p>
    <p class="tag">Así estaba la zona: «K» = ponche (con borde punteado si no lo destapaste); «●» gris = pelota sin destapar.</p>`;
}

function renderHud() {
  const s = computeStats();
  const c = store.current;
  const rows = [];
  const add = (k, v, id = '') => rows.push(`<tr><th>${esc(k)}</th><td${id ? ` id="${id}"` : ''}>${v}</td></tr>`);
  const level = c?.level ?? lastRecord?.level ?? selectedLevel;
  const cfg = levelCfg(level);
  const m = cfg.strikes;
  if (view === 'round' && round) {
    const picks = round.picks;
    if (c) add('Semilla', `huella ${esc(seedPrint)} <span class="tag">(la semilla se publica al terminar)</span>`, 'hud-seed');
    else rows.push(`<tr><th>Semilla</th><td id="hud-seed" data-seed="${esc(lastRecord.seed)}">${esc(lastRecord.seed)}<br><span class="tag">${esc(lastRecord.seedLabel)}</span></td></tr>`);
    add('M actual', `${fmtDec(round.multiplier || 0, 4)} (se ve ${picks ? fmtMult(round.multiplier) : '×1,00'})`, 'hud-m');
    const canNext = round.status === 'playing' && picks + 1 <= GRID_SIZE - m;
    add('M siguiente', canNext ? `${fmtDec(mult(picks + 1, m), 4)} (${fmtMult(mult(picks + 1, m))})` : '—', 'hud-m-next');
    add('P(siguiente)', canNext ? fmtPct(survivalProbability(1, m, GRID_SIZE - picks), 2) : '—', 'hud-p-next');
    const need = cfg.goalPicks - picks;
    const pFromHere = round.status !== 'playing' ? '—' : need <= 0 ? '100 % (meta cumplida: cobra para superar)' : fmtPct(survivalProbability(need, m, GRID_SIZE - picks), 2);
    add('P(superar) inicial · desde aquí', `${fmtPct(cfg.passProbability, 2)} · ${pFromHere}`, 'hud-p-pass');
  } else {
    add('Semilla', '— (se crea al empezar la ronda)', 'hud-seed');
    add('P(superar)', fmtPct(cfg.passProbability, 2), 'hud-p-pass');
  }
  add('Nivel y config', `N${level} · ${esc(cfg.tier)} · ${esc(ROLE_LABELS[cfg.role])} · ponches ${m} · meta ${cfg.goalPicks} · 2★ ${cfg.star2Picks} · 3★ ${cfg.star3Picks} pelotas · factor ${fmtDec(TUNING.FACTOR, 2)}`, 'hud-config');
  add('Entrada', `${entryFor(cfg)} fichas`, 'hud-entry');
  add('Saldo', `${fmtInt(store.balance)} fichas`, 'hud-balance');

  const srows = [];
  const sadd = (k, v, key) => srows.push(`<tr><th>${esc(k)}</th><td data-stat="${key}">${v}</td></tr>`);
  sadd('Rondas', s.rounds, 'rounds');
  sadd('Metas superadas', s.passes, 'passes');
  sadd('Revanchas usadas', s.revanchas, 'revanchas');
  sadd('Revanchas tras ponche', s.revanchasAfterBust, 'revanchasAfterBust');
  sadd('Cobros (sin meta)', `${s.cashouts} (${s.cashoutsBelowGoal})`, 'cashouts');
  sadd('Ponches', s.busts, 'busts');
  sadd('Fichas netas (sin recargas)', `${s.netFichas >= 0 ? '+' : '−'}${fmtInt(Math.abs(s.netFichas))}`, 'netFichas');
  sadd('Recargas gratis', `${s.recharges} (+${fmtInt(s.rechargedFichas)} fichas)`, 'recharges');
  sadd('Nivel máx. superado', s.maxLevelPassed || '—', 'maxLevelPassed');
  sadd('Tiempo hasta el primer cobro', fmtSecs(s.firstCashMs), 'firstCashMs');
  sadd('Duración media de la ronda', fmtSecs(s.avgRoundMs), 'avgRoundMs');

  $('hud-body').innerHTML = `<table>${rows.join('')}</table><h3>Sesión</h3><table>${srows.join('')}</table>`;
}

// ==== Entrada: toque/clic y teclado ==============================================================
const MOVES = { ArrowUp: -5, ArrowDown: 5, ArrowLeft: -1, ArrowRight: 1, w: -5, s: 5, a: -1, d: 1 };
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const st = uiState();
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (st === 'playing' && key in MOVES) {
    const d = MOVES[key];
    const col = focusIndex % 5;
    if ((d === -1 && col === 0) || (d === 1 && col === 4)) { e.preventDefault(); return; }
    const next = focusIndex + d;
    if (next >= 0 && next < GRID_SIZE) { focusIndex = next; syncTabIndex(); cells[next].focus(); }
    e.preventDefault();
    return;
  }
  // Enter/Espacio sobre una casilla los maneja el propio botón; aquí solo si el foco no está en un botón.
  if (st === 'playing' && (key === 'Enter' || key === ' ') && document.activeElement?.tagName !== 'BUTTON') {
    e.preventDefault();
    reveal(focusIndex);
    return;
  }
  if (key === 'c' && st === 'playing') { e.preventDefault(); cash(); return; }
  if (key === 'r' && st === 'over') { e.preventDefault(); revancha(); }
});

$('btn-export').addEventListener('click', downloadExport);
$('btn-reset').addEventListener('click', resetPrototype);

// Gancho de solo lectura para el QA automatizado (qa/play.mjs).
window.__zdsProto = Object.freeze({ buildExport, TUNING });

buildBoard();
restoreRound();
render();
