// store.js — Estado persistente en localStorage (o cualquier objeto con getItem/setItem/removeItem).
// - Versión de esquema y migración (state.js).
// - Tolerante a datos corruptos: el JSON roto se guarda aparte como respaldo y se arranca limpio.
// - Si el almacenamiento está lleno o bloqueado (incógnito), se sigue jugando en memoria y se avisa.
// - Varias pestañas: reload() relee lo guardado (la última que escribe gana).

import { CONFIG } from './config.js';
import { defaultState, migrate } from './state.js';

/** Almacenamiento en memoria con la misma interfaz que localStorage (tests y modo sin guardado). */
export function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    clear: () => map.clear(),
    get length() { return map.size; },
    key: (i) => [...map.keys()][i] ?? null,
  };
}

/** Obtiene window.localStorage si existe y funciona; si no, null. */
export function safeLocalStorage(globalObj = globalThis) {
  try {
    const ls = globalObj.localStorage;
    if (!ls) return null;
    const probe = '__mj_probe__';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return ls;
  } catch {
    return null;
  }
}

/**
 * Crea el store. Opciones:
 *  - storage: objeto tipo localStorage (null = solo memoria)
 *  - key: clave de guardado
 *  - now: () => ms
 *  - prefersReducedMotion: preferencia del sistema para los ajustes iniciales
 */
export function createStore({ storage = null, key = CONFIG.STORAGE_KEY, now = Date.now, prefersReducedMotion = false } = {}) {
  const opts = () => ({ now: now(), prefersReducedMotion });
  const listeners = new Set();
  const status = { persistent: Boolean(storage), recovered: false, migratedFrom: null, future: false, error: null };
  let state = read();

  function read() {
    status.recovered = false;
    status.migratedFrom = null;
    status.future = false;
    if (!storage) return defaultState(opts());
    let raw = null;
    try {
      raw = storage.getItem(key);
    } catch (err) {
      status.persistent = false;
      status.error = 'read';
      return defaultState(opts());
    }
    if (raw === null || raw === undefined) return defaultState(opts());
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      backup(raw);
      status.recovered = true;
      return defaultState(opts());
    }
    try {
      const { state: migrated, from, future } = migrate(parsed, opts());
      status.migratedFrom = from !== null && from !== migrated.v ? from : null;
      status.future = future;
      if (future) backup(raw);
      return migrated;
    } catch {
      backup(raw);
      status.recovered = true;
      return defaultState(opts());
    }
  }

  function backup(raw) {
    try {
      storage?.setItem(`${key}:respaldo`, String(raw).slice(0, 200000));
    } catch {
      /* sin espacio para el respaldo: se ignora */
    }
  }

  function save() {
    if (!storage) return false;
    try {
      storage.setItem(key, JSON.stringify(state));
      status.persistent = true;
      status.error = null;
      return true;
    } catch {
      status.persistent = false;
      status.error = 'write';
      return false;
    }
  }

  function notify() {
    for (const fn of listeners) fn(state);
  }

  return {
    /** Estado actual. Trátalo como solo lectura: los cambios van por update(). */
    get: () => state,
    status: () => ({ ...status }),
    /**
     * Aplica `mutator(draft)` sobre una copia, guarda y avisa. Si el mutador lanza un error, el
     * estado no cambia. Devuelve lo que devuelva el mutador.
     */
    update(mutator) {
      const draft = structuredClone(state);
      const result = mutator(draft);
      state = draft;
      save();
      notify();
      return result;
    },
    /** Relee el almacenamiento (otra pestaña pudo escribir). */
    reload() {
      state = read();
      notify();
      return state;
    },
    /** Sustituye el estado entero (borrar progreso). */
    replace(next) {
      state = structuredClone(next);
      save();
      notify();
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    save,
  };
}
