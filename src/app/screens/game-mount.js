// game-mount.js — Controlador de montaje asíncrono de juegos con token `mountId` (BUG-07).
import { h } from '../ui/dom.js';

/**
 * Gestiona `mount()` y `unmount()` garantizando que un import() lento o cambio rápido de ruta
 * nunca monte un módulo obsoleto ni deje un contexto sin cerrar.
 */
export function createGameMountController({ game, platform, stage, onExit, initialView = 'play' }) {
  let mounted = null; // { module, ctx }
  let mountId = 0;

  async function mount() {
    const token = ++mountId;
    const box = h('div', { class: 'juego-host' });
    stage.replaceChildren(box);
    const loaded = await game.load();
    if (token !== mountId) return false;
    const module = loaded.default;
    const ctx = platform.createGameContext(game.id, { onExit, initialView });
    try {
      module.mount(box, ctx);
    } catch (err) {
      ctx.dispose();
      throw err;
    }
    if (token !== mountId) {
      try { module.unmount(); } finally { ctx.dispose(); }
      return false;
    }
    mounted = { module, ctx };
    return true;
  }

  function unmount() {
    mountId += 1;
    if (!mounted) return;
    try { mounted.module.unmount(); } finally { mounted.ctx.dispose(); mounted = null; }
  }

  return { mount, unmount, isMounted: () => mounted !== null };
}
