// clock.js — Fechas del calendario LOCAL del dispositivo (la racha y las misiones usan el día local).
// Las reglas (src/rules/economy.js) trabajan con claves 'AAAA-MM-DD'; aquí se construyen con la
// hora local y luego se convierten con dayIndex/isoWeek de las reglas.

import { dayIndex, isoWeek } from '../rules/economy.js';

const pad = (n) => String(n).padStart(2, '0');

/** Clave 'AAAA-MM-DD' del día local de un instante (ms). */
export function localDateKey(ms) {
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) throw new RangeError('Instante no válido');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Día absoluto (entero) del día local de un instante. */
export function localDayIndex(ms) {
  return dayIndex(localDateKey(ms));
}

/** Semana ISO 'AAAA-Www' del día local de un instante (la semana empieza el lunes). */
export function localWeekKey(ms) {
  return isoWeek(localDateKey(ms));
}

export const MINUTE_MS = 60 * 1000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;
