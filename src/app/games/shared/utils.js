// utils.js — Utilidades compartidas por los juegos (sin DOM): generación y validación de semillas
// ("Ronda verificable") y almacenamiento seguro tolerante a fallos de localStorage (DG-02).

export const SEED_RE = /^[0-9a-f]{16}$/;
export const COMMIT_RE = /^[0-9a-f]{64}$/;

/** Valida que `s` sea una semilla hexadecimal de 64 bits (16 caracteres). */
export const isSeed = (s) => typeof s === 'string' && SEED_RE.test(s);

/** Semilla nueva: 64 bits en 16 caracteres hexadecimales (crypto.getRandomValues cuando existe). */
export function newSeed(randomBytes) {
  const bytes = new Uint8Array(8);
  if (randomBytes) randomBytes(bytes);
  else if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
  else for (let i = 0; i < 8; i++) bytes[i] = Math.floor(Math.random() * 256);
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Almacén con la forma de localStorage; si no hay (o falla), juega en memoria. */
export function safeStorage(storage = globalThis.localStorage) {
  const mem = new Map();
  const ok = (fn, fallback) => { try { return fn(); } catch { return fallback; } };
  return {
    getItem: (k) => (storage ? ok(() => storage.getItem(k), mem.get(k) ?? null) : mem.get(k) ?? null),
    setItem: (k, v) => { mem.set(k, String(v)); if (storage) ok(() => storage.setItem(k, String(v))); },
    removeItem: (k) => { mem.delete(k); if (storage) ok(() => storage.removeItem(k)); },
  };
}
