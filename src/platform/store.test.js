import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, createMemoryStorage } from './store.js';
import { SCHEMA_VERSION, defaultState, migrate, sanitizeState } from './state.js';
import { ECONOMY } from '../rules/economy.js';
import { createEventBus } from './events.js';

const KEY = 'parley-mini-juegos';

test('estado inicial: saldo de bienvenida de economy.js y versión de esquema', () => {
  const store = createStore({ storage: createMemoryStorage() });
  const s = store.get();
  assert.equal(s.v, SCHEMA_VERSION);
  assert.equal(s.wallet.balance, ECONOMY.startingBalance);
  assert.equal(s.age, null);
  assert.equal(s.profile, null);
  assert.equal(s.settings.reminderMinutes, 30);
});

test('persiste en el almacenamiento y se recupera al recargar', () => {
  const storage = createMemoryStorage();
  const a = createStore({ storage });
  a.update((d) => { d.wallet.balance = 777; d.age = 'adult'; });
  const b = createStore({ storage });
  assert.equal(b.get().wallet.balance, 777);
  assert.equal(b.get().age, 'adult');
  assert.equal(JSON.parse(storage.getItem(KEY)).v, SCHEMA_VERSION);
});

test('JSON corrupto: arranca limpio, marca recovered y guarda un respaldo', () => {
  const storage = createMemoryStorage({ [KEY]: '{"v":1,"wallet":{"balance":5' });
  const store = createStore({ storage });
  assert.equal(store.get().wallet.balance, ECONOMY.startingBalance);
  assert.equal(store.status().recovered, true);
  assert.equal(storage.getItem(`${KEY}:respaldo`), '{"v":1,"wallet":{"balance":5');
});

test('campos corruptos vuelven a su valor por defecto sin perder el resto', () => {
  const raw = {
    v: 1, age: 'adult',
    profile: { nickname: 'PanaJonronero', avatar: 'no-existe', team: 'equipo-real' },
    wallet: { balance: -50, earned: 'mucho' },
    xp: { total: 1234.5 },
    streak: { streak: 3, lastClaimDay: 20000, freezes: 9 },
    settings: { reminderMinutes: 45, volumes: { music: 300, sfx: 20 }, reduceMotion: 'sí' },
    pause: { startedAt: 10, until: 5 },
    missions: 'roto',
  };
  const s = sanitizeState(raw);
  assert.equal(s.wallet.balance, ECONOMY.startingBalance); // negativo → por defecto
  assert.equal(s.xp.total, 0); // no entero → 0
  assert.equal(s.profile.nickname, 'PanaJonronero');
  assert.equal(s.profile.avatar, 'fanatica-gorra'); // avatar desconocido → el primero
  assert.equal(s.profile.team, null);
  assert.equal(s.streak.streak, 3);
  assert.equal(s.streak.freezes, 0); // fuera del tope → 0
  assert.equal(s.settings.reminderMinutes, 30);
  assert.equal(s.settings.volumes.music, 100);
  assert.equal(s.settings.volumes.sfx, 20);
  assert.equal(s.settings.reduceMotion, false);
  assert.equal(s.pause, null);
  assert.equal(s.missions, null);
});

test('un perfil sin +18 confirmado se descarta (se vuelve a pedir todo en orden)', () => {
  const s = sanitizeState({ v: 1, age: null, profile: { nickname: 'PanaJonronero', avatar: 'fanatica-gorra' } });
  assert.equal(s.profile, null);
});

test('migración 0 → actual: el formato del prototipo (sin "v") se convierte', () => {
  const old = { fichas: 2450, xp: 900, apodo: 'ChamoBatazo', avatar: 'pelotera-casco', equipo: 'toninas', mayorDeEdad: true };
  const { state, from } = migrate(old);
  assert.equal(from, 0);
  assert.equal(state.v, SCHEMA_VERSION);
  assert.equal(state.wallet.balance, 2450);
  assert.equal(state.xp.total, 900);
  assert.equal(state.age, 'adult');
  assert.deepEqual(state.profile, { nickname: 'ChamoBatazo', avatar: 'pelotera-casco', team: 'toninas' });

  const storage = createMemoryStorage({ [KEY]: JSON.stringify(old) });
  const store = createStore({ storage });
  assert.equal(store.status().migratedFrom, 0);
  assert.equal(store.get().wallet.balance, 2450);
});

test('datos de una versión futura: se aprovechan, se respaldan y se avisa', () => {
  const storage = createMemoryStorage({ [KEY]: JSON.stringify({ v: 99, wallet: { balance: 321 }, age: 'adult' }) });
  const store = createStore({ storage });
  assert.equal(store.status().future, true);
  assert.equal(store.get().wallet.balance, 321);
  assert.ok(storage.getItem(`${KEY}:respaldo`));
});

test('almacenamiento lleno o bloqueado: sigue en memoria y lo indica', () => {
  const broken = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); }, removeItem: () => {} };
  const store = createStore({ storage: broken });
  store.update((d) => { d.wallet.balance = 5; });
  assert.equal(store.get().wallet.balance, 5);
  assert.equal(store.status().persistent, false);
  assert.equal(store.status().error, 'write');
});

test('sin almacenamiento (null): funciona solo en memoria', () => {
  const store = createStore({ storage: null });
  store.update((d) => { d.age = 'adult'; });
  assert.equal(store.get().age, 'adult');
  assert.equal(store.status().persistent, false);
});

test('update: si el mutador lanza, el estado no cambia', () => {
  const store = createStore({ storage: createMemoryStorage() });
  assert.throws(() => store.update((d) => { d.wallet.balance = 1; throw new Error('x'); }));
  assert.equal(store.get().wallet.balance, ECONOMY.startingBalance);
});

test('reload: relee lo que escribió otra pestaña', () => {
  const storage = createMemoryStorage();
  const a = createStore({ storage });
  const b = createStore({ storage });
  a.update((d) => { d.wallet.balance = 42; });
  assert.equal(b.get().wallet.balance, ECONOMY.startingBalance);
  b.reload();
  assert.equal(b.get().wallet.balance, 42);
});

test('preferencia del sistema de menos movimiento: ajustes iniciales reducidos', () => {
  const s = defaultState({ prefersReducedMotion: true });
  assert.equal(s.settings.reduceMotion, true);
  assert.equal(s.settings.reduceFlashes, true);
});

test('bus de eventos: on/off/once/comodín y aislamiento de errores', () => {
  const errors = [];
  const bus = createEventBus({ onError: (e) => errors.push(e.message) });
  const got = [];
  const off = bus.on('a', (p) => got.push(['a', p]));
  bus.once('a', (p) => got.push(['once', p]));
  bus.on('*', (p, type) => got.push(['*', type]));
  bus.on('a', () => { throw new Error('oyente roto'); });
  bus.emit('a', 1);
  bus.emit('a', 2);
  off();
  bus.emit('a', 3);
  assert.deepEqual(got, [['a', 1], ['once', 1], ['*', 'a'], ['a', 2], ['*', 'a'], ['*', 'a']]);
  assert.deepEqual(errors, ['oyente roto', 'oyente roto', 'oyente roto']);
});
