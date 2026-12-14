// lib.mjs — Utilidades comunes de las simulaciones (semilla maestra, formato y tablas).

export const MASTER_SEED = 'parley-balance-v1';
export const DEFAULT_ROUNDS = 100000;
export const TOLERANCE_PP = 0.5; // puntos porcentuales de tolerancia simulado vs analítico
// Duración estimada de un lanzamiento del Derby (SUPUESTO para D4: medir en el prototipo):
// lanzamiento ≈ 1,8 s + vuelo ≈ 0,4 s + resultado ≈ 0,8 s; el jonrón añade ≈ 1,5 s de vuelo y celebración.
export const SECONDS_PER_OUT_PITCH = 3.0;
export const SECONDS_PER_HOME_RUN = 4.5;

/** Lee --rounds=N, --days=N, --players=N y --no-write de la línea de comandos. */
export function parseArgs(argv = process.argv.slice(2)) {
  const out = { rounds: DEFAULT_ROUNDS, days: 30, players: 1000, write: true };
  for (const a of argv) {
    const m = /^--([\w-]+)(?:=(.*))?$/.exec(a);
    if (!m) continue;
    if (m[1] === 'rounds') out.rounds = Number(m[2]);
    if (m[1] === 'days') out.days = Number(m[2]);
    if (m[1] === 'players') out.players = Number(m[2]);
    if (m[1] === 'no-write') out.write = false;
  }
  if (!Number.isInteger(out.rounds) || out.rounds < 1) throw new Error('--rounds debe ser un entero ≥ 1');
  if (!Number.isInteger(out.players) || out.players < 1) throw new Error('--players debe ser un entero ≥ 1');
  return out;
}

/** Tanto por uno → texto "12,3 %" (coma decimal, estilo del proyecto). */
export function pct(x, digits = 1) {
  return `${(x * 100).toFixed(digits).replace('.', ',')} %`;
}

/** Diferencia en puntos porcentuales con signo: "+0,12". */
export function pp(diff, digits = 2) {
  const v = (diff * 100).toFixed(digits).replace('.', ',');
  return diff >= 0 ? `+${v}` : v;
}

/** Número con coma decimal. */
export function num(x, digits = 2) {
  return Number(x).toFixed(digits).replace('.', ',');
}

/** Multiplicador "×1,95". */
export function mult(x) {
  const s = x >= 1000 ? Math.floor(x).toLocaleString('es-VE') : num(x, 2);
  return `×${s}`;
}

/** Tabla Markdown a partir de cabeceras y filas. */
export function mdTable(headers, rows) {
  const line = (cells) => `| ${cells.join(' | ')} |`;
  return [line(headers), line(headers.map(() => '---')), ...rows.map(line)].join('\n');
}

/** Tabla de texto con columnas alineadas para la consola. */
export function textTable(headers, rows) {
  const all = [headers, ...rows].map((r) => r.map(String));
  const widths = headers.map((_, i) => Math.max(...all.map((r) => r[i].length)));
  const fmt = (r) => r.map((c, i) => c.padEnd(widths[i])).join('  ');
  return [fmt(all[0]), widths.map((w) => '-'.repeat(w)).join('  '), ...all.slice(1).map(fmt)].join('\n');
}

/** Error estándar de una proporción (para documentar la precisión de 100.000 rondas). */
export function standardError(p, n) {
  return Math.sqrt((p * (1 - p)) / n);
}

/** Percentil (0–1) de una lista de números (interpolación lineal). */
export function percentile(xs, q) {
  const a = [...xs].sort((x, y) => x - y);
  if (a.length === 0) return NaN;
  const i = (a.length - 1) * q;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return a[lo] + (a[hi] - a[lo]) * (i - lo);
}
