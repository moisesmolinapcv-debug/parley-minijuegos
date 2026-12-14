// events.js — Bus de eventos mínimo. La UI se suscribe a eventos (HUD por eventos, skill
// game-ui-ux) en vez de consultar el estado en cada fotograma.

/**
 * Crea un bus. `onError` recibe los errores de los oyentes (por defecto se relanzan fuera del
 * emit, para que un oyente roto no impida que los demás reciban el evento).
 */
export function createEventBus({ onError } = {}) {
  const handlers = new Map();
  const report = onError ?? ((err) => setTimeout(() => { throw err; }, 0));

  function on(type, fn) {
    if (typeof fn !== 'function') throw new TypeError('El oyente debe ser una función');
    if (!handlers.has(type)) handlers.set(type, new Set());
    handlers.get(type).add(fn);
    return () => off(type, fn);
  }

  function off(type, fn) {
    handlers.get(type)?.delete(fn);
  }

  function once(type, fn) {
    const unsubscribe = on(type, (payload, t) => {
      unsubscribe();
      fn(payload, t);
    });
    return unsubscribe;
  }

  /** Emite `type` a sus oyentes y luego a los oyentes comodín '*'. */
  function emit(type, payload) {
    const list = [...(handlers.get(type) ?? []), ...(type === '*' ? [] : handlers.get('*') ?? [])];
    for (const fn of list) {
      try {
        fn(payload, type);
      } catch (err) {
        report(err);
      }
    }
  }

  function listenerCount(type) {
    return handlers.get(type)?.size ?? 0;
  }

  return { on, off, once, emit, listenerCount };
}
