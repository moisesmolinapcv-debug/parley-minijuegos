// Regresiones M3: cosméticos del Derby (D-39), entrada directa/router, modal header + hasOpenModal().
import test from 'node:test';
import assert from 'node:assert/strict';
import { DERBY_COSMETICS } from '../rules/economy.js';
import { createMemoryStorage } from './store.js';
import { makePlatform, fakeClock } from './testkit.js';
import { parseHash, hrefFor } from '../app/router.js';
import { initModals, openModal, hasOpenModal, closeAllModals } from '../app/ui/modal.js';

test('M3 D-39: cosméticos del Derby se desbloquean, equipan/desequipan, persisten y detectan duplicados', () => {
  const storage = createMemoryStorage();
  const clock = fakeClock();
  const { platform, typesOf } = makePlatform({ storage, clock });

  assert.equal(platform.cosmetics.catalog().length, DERBY_COSMETICS.length);
  assert.deepEqual(platform.cosmetics.owned(), []);
  assert.deepEqual(platform.cosmetics.equipped(), {});

  // No se puede equipar un cosmético bloqueado
  assert.equal(platform.cosmetics.equip('swing-chispas').reason, 'locked');

  // Al superar el nivel 6 del Derby, completeLevel desbloquea automáticamente 'swing-chispas'
  const ctx = platform.createGameContext('derby-de-jonrones');
  assert.equal(ctx.initialView, 'play');
  const lvlRes = ctx.progress.completeLevel({ level: 6, stars: 1 });
  assert.ok(lvlRes.newCosmetics.includes('swing-chispas'));
  assert.ok(ctx.cosmetics.owned().includes('swing-chispas'));
  assert.equal(typesOf('cosmetic:unlocked').length, 1);

  // Unlock desde sobre del Derby: duplicado si ya existe, nuevo si no existe
  const dup = ctx.cosmetics.unlock('swing-chispas');
  assert.equal(dup.ok, true);
  assert.equal(dup.unlocked, false);
  assert.equal(dup.duplicate, true);

  const fromEnv = ctx.cosmetics.unlock('jonron-fuegos');
  assert.equal(fromEnv.ok, true);
  assert.equal(fromEnv.unlocked, true);
  assert.equal(fromEnv.duplicate, false);

  // Equipar y desequipar desde plataforma / ctx
  const eq = platform.cosmetics.equip('swing-chispas');
  assert.equal(eq.ok, true);
  assert.equal(ctx.cosmetics.equipped()['efecto-swing'], 'swing-chispas');

  // Persiste tras recargar la plataforma
  const reloaded = makePlatform({ storage, clock, adult: false, profile: false, unlockAll: false }).platform;
  assert.ok(reloaded.cosmetics.owned().includes('swing-chispas'));
  assert.ok(reloaded.cosmetics.owned().includes('jonron-fuegos'));
  assert.equal(reloaded.cosmetics.equipped()['efecto-swing'], 'swing-chispas');

  // Quitar cosmético
  const un = platform.cosmetics.unequip('efecto-swing');
  assert.equal(un.ok, true);
  assert.equal(platform.cosmetics.equipped()['efecto-swing'], undefined);
  ctx.dispose();
});

test('M3 entrada directa y router: soporta #/juego/<id> (play) y #/juego/<id>/mapa (map)', () => {
  assert.deepEqual(parseHash('#/juego/zona-de-strike'), { name: 'juego', param: 'zona-de-strike', sub: null });
  assert.deepEqual(parseHash('#/juego/derby-de-jonrones/mapa'), { name: 'juego', param: 'derby-de-jonrones', sub: 'mapa' });
  assert.equal(hrefFor('juego', 'subida-al-palco', 'mapa'), '#/juego/subida-al-palco/mapa');

  const { platform } = makePlatform();
  const playCtx = platform.createGameContext('subida-al-palco');
  const mapCtx = platform.createGameContext('subida-al-palco', { initialView: 'map' });
  assert.equal(playCtx.initialView, 'play');
  assert.equal(mapCtx.initialView, 'map');
  playCtx.dispose();
  mapCtx.dispose();
});

test('M3 modal.js: exporta hasOpenModal() y separa título y botón cerrar en .modal__cabecera', () => {
  const prev = { Node: globalThis.Node, document: globalThis.document };
  class FakeNode {
    constructor() { this.parentNode = null; this.childNodes = []; }
    contains(n) { let c = n; while (c) { if (c === this) return true; c = c.parentNode; } return false; }
    remove() { if (this.parentNode) { const i = this.parentNode.childNodes.indexOf(this); if (i !== -1) this.parentNode.childNodes.splice(i, 1); this.parentNode = null; } }
  }
  class FakeText extends FakeNode { constructor(t) { super(); this._t = String(t); } get textContent() { return this._t; } }
  class FakeEl extends FakeNode {
    constructor(tag) { super(); this.tagName = tag.toUpperCase(); this.className = ''; this.attrs = new Map(); this.style = { setProperty() {} }; }
    setAttribute(k, v) { this.attrs.set(k, String(v)); }
    append(...ns) { for (const n of ns) { const x = n instanceof FakeNode ? n : new FakeText(n); x.parentNode = this; this.childNodes.push(x); } }
    addEventListener() {}
    focus() {}
    querySelector(sel) {
      const cls = sel.startsWith('.') ? sel.slice(1) : null;
      const walk = (node) => {
        for (const c of node.childNodes) {
          if (c instanceof FakeEl) {
            if (cls && c.className.split(/\s+/).includes(cls)) return c;
            const found = walk(c);
            if (found) return found;
          }
        }
        return null;
      };
      return walk(this);
    }
    querySelectorAll() { return []; }
  }
  const root = new FakeEl('div');
  const container = new FakeEl('div');
  globalThis.Node = FakeNode;
  globalThis.document = {
    activeElement: null,
    createElement: (t) => new FakeEl(t),
    createTextNode: (t) => new FakeText(t),
    contains: (n) => root.contains(n) || container.contains(n),
    addEventListener() {},
  };
  try {
    initModals({ root, container });
    assert.equal(hasOpenModal(), false);
    const m = openModal({ title: '¿Canjear Gorra Liga Estelar?', body: null });
    assert.equal(hasOpenModal(), true);
    const header = m.dialog.querySelector('.modal__cabecera');
    assert.ok(header);
    assert.ok(header.querySelector('.modal__titulo'));
    assert.ok(header.querySelector('.modal__cerrar'));
    m.close();
    assert.equal(hasOpenModal(), false);
  } finally {
    closeAllModals();
    globalThis.Node = prev.Node;
    globalThis.document = prev.document;
  }
});
