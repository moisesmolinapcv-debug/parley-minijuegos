// Regresiones M1: BUG-01, BUG-02, BUG-03, BUG-06, BUG-07.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from './config.js';
import { ECONOMY } from '../rules/economy.js';
import { createMemoryStorage } from './store.js';
import { makePlatform, fakeClock } from './testkit.js';
import { profileDisplay } from './profile.js';
import { profileForm } from '../app/ui/profile-form.js';
import { initModals, confirmModal, closeAllModals } from '../app/ui/modal.js';
import { claimDailyWithPrompt } from '../app/ui/streak-claim.js';
import { createGameMountController } from '../app/screens/game-mount.js';
import { createCelebrationQueue } from '../app/ui/celebrations.js';

// --- DOM mínimo en memoria para probar UI/modales en node --test ---------------------------------

function installFakeDom() {
  const prev = {
    Node: globalThis.Node,
    document: globalThis.document,
    CSS: globalThis.CSS,
  };

  class FakeNode {
    constructor() {
      this.parentNode = null;
      this.childNodes = [];
    }
    contains(node) {
      let cur = node;
      while (cur) {
        if (cur === this) return true;
        cur = cur.parentNode;
      }
      return false;
    }
    remove() {
      if (!this.parentNode) return;
      const i = this.parentNode.childNodes.indexOf(this);
      if (i !== -1) this.parentNode.childNodes.splice(i, 1);
      this.parentNode = null;
    }
  }

  class FakeText extends FakeNode {
    constructor(text) {
      super();
      this._text = String(text);
    }
    get textContent() { return this._text; }
    set textContent(v) { this._text = String(v); }
  }

  class FakeElement extends FakeNode {
    constructor(tag) {
      super();
      this.tagName = String(tag).toUpperCase();
      this.attrs = new Map();
      this.dataset = {};
      this.listeners = new Map();
      this.className = '';
      this.value = '';
      this.checked = false;
      this.disabled = false;
      this.hidden = false;
      this.inert = false;
      this.type = '';
      this.style = {
        props: {},
        setProperty: (k, v) => { this.style.props[k] = v; },
      };
      this.classList = {
        add: (...cs) => {
          const set = new Set(this.className.split(/\s+/).filter(Boolean));
          for (const c of cs) set.add(c);
          this.className = [...set].join(' ');
        },
        remove: (...cs) => {
          const drop = new Set(cs);
          this.className = this.className.split(/\s+/).filter((c) => c && !drop.has(c)).join(' ');
        },
        toggle: (c, force) => {
          const set = new Set(this.className.split(/\s+/).filter(Boolean));
          const has = set.has(c);
          const on = force === undefined ? !has : Boolean(force);
          if (on) set.add(c);
          else set.delete(c);
          this.className = [...set].join(' ');
          return on;
        },
        contains: (c) => this.className.split(/\s+/).filter(Boolean).includes(c),
      };
      this._innerHTML = '';
    }
    get children() { return this.childNodes.filter((n) => n instanceof FakeElement); }
    get textContent() {
      return this.childNodes.map((n) => n.textContent).join('');
    }
    set textContent(v) {
      this.childNodes = v === '' || v === null || v === undefined ? [] : [new FakeText(v)];
    }
    get innerHTML() { return this._innerHTML; }
    set innerHTML(v) { this._innerHTML = String(v); this.childNodes = []; }
    setAttribute(k, v) {
      const s = String(v);
      this.attrs.set(k, s);
      if (k === 'type') this.type = s;
      if (k === 'value') this.value = s;
      if (k.startsWith('data-')) {
        const key = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        this.dataset[key] = s;
      }
    }
    getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
    removeAttribute(k) { this.attrs.delete(k); }
    append(...nodes) {
      for (const n of nodes) {
        const node = n instanceof FakeNode ? n : new FakeText(n);
        if (node.parentNode) node.remove();
        node.parentNode = this;
        this.childNodes.push(node);
      }
    }
    replaceChildren(...nodes) {
      for (const c of [...this.childNodes]) c.parentNode = null;
      this.childNodes = [];
      this.append(...nodes);
    }
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, new Set());
      this.listeners.get(type).add(fn);
    }
    async dispatchEvent(evt) {
      evt.target ??= this;
      evt.currentTarget = this;
      evt.preventDefault ??= () => { evt.defaultPrevented = true; };
      evt.stopPropagation ??= () => { evt.cancelBubble = true; };
      for (const fn of [...(this.listeners.get(evt.type) ?? [])]) {
        await fn(evt);
      }
    }
    async click() {
      await this.dispatchEvent({ type: 'click', target: this });
    }
    focus() { doc.activeElement = this; }
    querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; }
    querySelectorAll(sel) {
      const parts = sel.split(',').map((s) => s.trim()).filter(Boolean);
      const out = [];
      const walk = (node) => {
        for (const c of node.childNodes) {
          if (c instanceof FakeElement) {
            if (parts.some((p) => matchesSelector(c, p))) out.push(c);
            walk(c);
          }
        }
      };
      walk(this);
      return out;
    }
  }

  function matchesSelector(el, sel) {
    if (sel === 'button[type="submit"]') return el.tagName === 'BUTTON' && el.type === 'submit';
    if (sel === 'button:not([disabled])') return el.tagName === 'BUTTON' && !el.disabled;
    if (sel === 'input:not([disabled])') return el.tagName === 'INPUT' && !el.disabled;
    if (sel === 'a[href]') return el.tagName === 'A' && el.attrs.has('href');
    if (sel === 'select:not([disabled])' || sel === 'textarea:not([disabled])') return false;
    if (sel === '[tabindex]:not([tabindex="-1"])') return el.attrs.has('tabindex') && el.getAttribute('tabindex') !== '-1';
    if (sel.startsWith('.')) return el.classList.contains(sel.slice(1));
    const dataAttr = sel.match(/^\[([a-z0-9-]+)="([^"]*)"\]$/i);
    if (dataAttr) return el.getAttribute(dataAttr[1]) === dataAttr[2];
    return el.tagName === sel.toUpperCase();
  }

  const docListeners = new Map();
  const root = new FakeElement('div');
  const modalLayer = new FakeElement('div');
  const doc = {
    activeElement: null,
    createElement: (tag) => new FakeElement(tag),
    createTextNode: (text) => new FakeText(text),
    contains: (node) => root.contains(node) || modalLayer.contains(node),
    addEventListener: (type, fn) => {
      if (!docListeners.has(type)) docListeners.set(type, new Set());
      docListeners.get(type).add(fn);
    },
    dispatchKey: (key) => {
      const evt = { key, shiftKey: false, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} };
      for (const fn of [...(docListeners.get('keydown') ?? [])]) fn(evt);
    },
  };

  globalThis.Node = FakeNode;
  globalThis.document = doc;
  globalThis.CSS = { escape: (s) => String(s) };
  initModals({ root, container: modalLayer });

  return {
    root,
    modalLayer,
    doc,
    restore() {
      closeAllModals();
      globalThis.Node = prev.Node;
      globalThis.document = prev.document;
      globalThis.CSS = prev.CSS;
    },
  };
}

// --- BUG-01: #/perfil con profile === null ------------------------------------------------------

test('BUG-01: profileDisplay y profileForm soportan profile === null sin TypeError y permiten crear perfil', async () => {
  const dom = installFakeDom();
  try {
    const { platform } = makePlatform({ profile: false });
    assert.equal(platform.view().profile, null);

    // profileDisplay(null) devuelve valores seguros para la vista inicial de creación
    const emptyInfo = profileDisplay(null);
    assert.equal(emptyInfo.hasProfile, false);
    assert.equal(emptyInfo.nickname, 'Sin perfil aún');
    assert.equal(emptyInfo.submitLabel, 'Crear perfil');

    // profileForm({ initial: null }) no lanza TypeError y guarda el nuevo perfil en platform
    const form = profileForm({
      initial: platform.view().profile,
      submitLabel: emptyInfo.submitLabel,
      onSubmit: (values) => platform.saveProfile(values),
    });
    assert.equal(form.tagName, 'FORM');

    const input = form.querySelector('input');
    input.value = 'PanaNuevo';
    await form.dispatchEvent({ type: 'submit' });

    const created = platform.view().profile;
    assert.equal(created.nickname, 'PanaNuevo');
    const createdInfo = profileDisplay(created);
    assert.equal(createdInfo.hasProfile, true);
    assert.equal(createdInfo.nickname, 'PanaNuevo');
    assert.equal(createdInfo.submitLabel, 'Guardar cambios');
  } finally {
    dom.restore();
  }
});

// --- BUG-02: Misión 'passes' cuenta solo 1 por ronda aunque se ganen 1★, 2★ y 3★ ----------------

test('BUG-02: completeLevel cuenta passes una sola vez por ronda (con countPass y deduplicación en ronda)', () => {
  const { platform } = makePlatform();
  platform.store.update((d) => {
    d.missions.ids = ['superar', 'jugar-3', 'estrellas-3'];
    d.missions.counters = {};
    d.missions.completed = {};
    d.missions.claimed = {};
  });

  const ctx = platform.createGameContext('zona-de-strike');
  ctx.round.start();
  const r1 = ctx.progress.completeLevel({ level: 1, stars: 1, countPass: true });
  const r2 = ctx.progress.completeLevel({ level: 1, stars: 2, countPass: false });
  const r3 = ctx.progress.completeLevel({ level: 1, stars: 3, countPass: false });
  ctx.round.end();

  assert.equal(r1.newStars, 1);
  assert.equal(r2.newStars, 1);
  assert.equal(r3.newStars, 1);
  assert.equal(platform.store.get().missions.counters.passes, 1);
  assert.equal(platform.store.get().missions.counters.newStars, 3);

  // Defensa en profundidad: incluso sin pasar countPass: false, la misma ronda activa deduplica passes
  ctx.round.start();
  ctx.progress.completeLevel({ level: 2, stars: 1 });
  ctx.progress.completeLevel({ level: 2, stars: 2 });
  ctx.round.end();
  assert.equal(platform.store.get().missions.counters.passes, 2);

  // Tras recargar (round.resume), countPass: false evita contar un segundo pase en la misma ronda
  ctx.round.resume();
  ctx.progress.completeLevel({ level: 2, stars: 3, countPass: false });
  ctx.round.end();
  assert.equal(platform.store.get().missions.counters.passes, 2);
  ctx.dispose();
});

// --- BUG-03: Cancelar modal de comodín de racha NO destruye la racha ---------------------------

test('BUG-03: cancelar modal de comodín (×, Escape o fondo) resuelve cancel y no destruye la racha', async () => {
  const dom = installFakeDom();
  try {
    const clock = fakeClock('2026-11-23T10:00:00');
    const { platform } = makePlatform({ clock });
    platform.claimDaily();
    clock.addDays(1);
    platform.claimDaily();
    platform.store.update((d) => { d.streak.freezes = 1; });
    clock.addDays(2); // saltó 1 día -> freezeOffer = true

    const askFreeze = () => claimDailyWithPrompt({
      platform,
      confirmFreeze: () => confirmModal({
        title: 'Te saltaste un día',
        body: null,
        yes: 'Usar comodín',
        no: 'No, empezar de nuevo',
        yesValue: 'use_freeze',
        noValue: 'reset_streak',
        cancelValue: 'cancel',
      }),
    });

    // 1. Cerrar con ×
    let p = askFreeze();
    await dom.modalLayer.querySelector('.modal__cerrar').click();
    let res = await p;
    assert.deepEqual(res, { ok: false, canceled: true });
    assert.equal(platform.view().streak.streak, 2);
    assert.equal(platform.view().streak.freezes, 1);
    assert.equal(platform.view().streak.state, 'available');

    // 2. Cerrar con Escape
    p = askFreeze();
    dom.doc.dispatchKey('Escape');
    res = await p;
    assert.deepEqual(res, { ok: false, canceled: true });
    assert.equal(platform.view().streak.streak, 2);
    assert.equal(platform.view().streak.freezes, 1);

    // 3. Cerrar haciendo clic en el fondo (backdrop)
    p = askFreeze();
    const backdrop = dom.modalLayer.querySelector('.modal-fondo');
    await backdrop.dispatchEvent({ type: 'click', target: backdrop });
    res = await p;
    assert.deepEqual(res, { ok: false, canceled: true });
    assert.equal(platform.view().streak.streak, 2);
    assert.equal(platform.view().streak.freezes, 1);

    // 4. Confirmar "No, empezar de nuevo" SÍ reinicia la racha a 1 y conserva el comodín
    p = askFreeze();
    const actions = dom.modalLayer.querySelector('.modal__acciones').children;
    await actions[0].click(); // no: 'reset_streak'
    res = await p;
    assert.equal(res.ok, true);
    assert.equal(res.wasReset, true);
    assert.equal(platform.view().streak.streak, 1);
    assert.equal(platform.view().streak.freezes, 1);
    assert.equal(platform.view().streak.state, 'claimed');

    // 5. Verificar outcome 'use_freeze' cuando hay oferta
    clock.addDays(1);
    platform.claimDaily();
    clock.addDays(2);
    p = askFreeze();
    await dom.modalLayer.querySelector('.modal__acciones').children[1].click(); // yes: 'use_freeze'
    res = await p;
    assert.equal(res.ok, true);
    assert.equal(res.usedFreeze, true);
    assert.equal(platform.view().streak.streak, 3);
    assert.equal(platform.view().streak.freezes, 0);
  } finally {
    dom.restore();
  }
});

// --- BUG-06: resetAll() limpia las 7 claves de juego, conserva pausa y vacía celebraciones ------

test('BUG-06: resetAll() borra las 7 claves localStorage de juegos, preserva pausa activa y no filtra celebraciones', () => {
  const clock = fakeClock('2026-11-23T10:00:00');
  const storage = createMemoryStorage();
  const { platform } = makePlatform({ storage, clock });

  assert.equal(CONFIG.GAME_STORAGE_KEYS.length, 7);
  for (const k of CONFIG.GAME_STORAGE_KEYS) storage.setItem(k, JSON.stringify({ seeded: k }));
  storage.setItem(`${CONFIG.STORAGE_KEY}:respaldo`, 'corrupto');

  assert.equal(platform.startPause('24h').ok, true);
  assert.equal(platform.view().pause.active, true);

  const dom = installFakeDom();
  try {
    const opened = [];
    const scheduled = [];
    const queue = createCelebrationQueue({
      platform,
      openModal: (opts) => { opened.push(opts.title); return { close() { opts.onClose?.(); } }; },
      confetti: () => {},
      announce: () => {},
      schedule: (fn, ms) => { const id = scheduled.length + 1; scheduled.push({ id, fn, ms, cancelled: false }); return id; },
      cancelSchedule: (id) => { const item = scheduled.find((x) => x.id === id); if (item) item.cancelled = true; },
    });

    queue.push({ title: '¡Siete días seguidos!', body: null });
    queue.pushLevelUp({ level: 2, fichas: ECONOMY.levelUpReward.base + 2 * ECONOMY.levelUpReward.perLevel, rankChanged: false, rank: { name: 'Novato' } });
    queue.flush();
    assert.equal(opened.length, 1);

    // Secuencia de app.resetAll(): limpiar colas ANTES de closeAllModals(), volver a limpiar y platform.resetAll()
    queue.clear();
    closeAllModals();
    queue.clear();
    const res = platform.resetAll();

    assert.equal(res.ok, true);
    assert.equal(res.keptPause, true);
    assert.equal(platform.view().age, null);
    assert.equal(platform.view().pause.active, true);
    assert.equal(storage.getItem(`${CONFIG.STORAGE_KEY}:respaldo`), null);
    for (const k of CONFIG.GAME_STORAGE_KEYS) {
      assert.equal(storage.getItem(k), null, `clave ${k} debe quedar borrada`);
    }

    // Incluso si se ejecutara cualquier timer o flush pendiente, nunca salta sobre el gate +18
    for (const s of scheduled) if (!s.cancelled) s.fn();
    queue.flush();
    assert.equal(opened.length, 1);
    assert.deepEqual(queue.pendingCounts(), { celebrations: 0, levelUps: 0, celebrating: false });
  } finally {
    dom.restore();
  }
});

// --- BUG-07: Race condition de ruta al cambiar de pantalla antes de resolver import() -----------

test('BUG-07: createGameMountController usa mountId incremental para cancelar montajes obsoletos', async () => {
  const dom = installFakeDom();
  try {
    const { platform } = makePlatform();
    const events = [];
    let resolveLoad;
    const stage = dom.doc.createElement('div');

    // Caso 1: sale de la ruta (unmount) antes de que game.load() resuelva
    const mounter1 = createGameMountController({
      game: { id: 'zona-de-strike', load: () => new Promise((r) => { resolveLoad = r; }) },
      platform,
      stage,
      onExit() {},
    });
    const p1 = mounter1.mount();
    mounter1.unmount();

    resolveLoad({
      default: {
        mount() { events.push('stale-mount'); },
        unmount() { events.push('stale-unmount'); },
      },
    });
    assert.equal(await p1, false);
    assert.equal(mounter1.isMounted(), false);
    assert.deepEqual(events, []);

    // Caso 2: montaje rápido en paralelo -> solo el último token monta
    let rA;
    let rB;
    let call = 0;
    const mounter2 = createGameMountController({
      game: {
        id: 'zona-de-strike',
        load: () => new Promise((r) => {
          call += 1;
          if (call === 1) rA = r;
          else rB = r;
        }),
      },
      platform,
      stage,
      onExit() {},
    });
    const pA = mounter2.mount();
    mounter2.unmount();
    const pB = mounter2.mount();

    rA({ default: { mount: () => events.push('A-mount'), unmount: () => events.push('A-unmount') } });
    assert.equal(await pA, false);
    assert.deepEqual(events, []);

    let activeCtx = null;
    rB({
      default: {
        mount: (_el, ctx) => { activeCtx = ctx; events.push('B-mount'); },
        unmount: () => events.push('B-unmount'),
      },
    });
    assert.equal(await pB, true);
    assert.equal(mounter2.isMounted(), true);
    assert.deepEqual(events, ['B-mount']);

    mounter2.unmount();
    assert.equal(mounter2.isMounted(), false);
    assert.deepEqual(events, ['B-mount', 'B-unmount']);
    assert.throws(() => activeCtx.wallet.payout(10), /ya se cerró/);

    // Caso 3: unmount disparado sincrónicamente dentro de module.mount() (ej. onExit inmediato)
    let innerCtx = null;
    const mounter3 = createGameMountController({
      game: {
        id: 'zona-de-strike',
        load: async () => ({
          default: {
            mount(_el, ctx) {
              innerCtx = ctx;
              events.push('sync-mount');
              mounter3.unmount();
            },
            unmount() { events.push('sync-unmount'); },
          },
        }),
      },
      platform,
      stage,
      onExit() {},
    });
    assert.equal(await mounter3.mount(), false);
    assert.equal(mounter3.isMounted(), false);
    assert.deepEqual(events, ['B-mount', 'B-unmount', 'sync-mount', 'sync-unmount']);
    assert.throws(() => innerCtx.wallet.payout(10), /ya se cerró/);
  } finally {
    dom.restore();
  }
});
