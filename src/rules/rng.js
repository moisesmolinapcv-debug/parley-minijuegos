// rng.js — Generador pseudoaleatorio propio con semilla (juego limpio y reproducible).
//
// Decisión: xoshiro128** (Blackman y Vigna, 2018) como generador principal y SplitMix64
// (con BigInt) SOLO para sembrar el estado y derivar semillas hijas.
//   - xoshiro128** trabaja con enteros de 32 bits (Math.imul y >>> 0), así que es exacto en
//     cualquier motor JS y rápido: las simulaciones hacen cientos de millones de tiradas y en el
//     cliente se usa en cada casilla. SplitMix64 con BigInt es entre 10 y 50 veces más lento.
//   - Periodo 2^128 − 1 y buena calidad estadística (pasa BigCrush), más que suficiente.
//   - SplitMix64 convierte cualquier semilla (número, texto o BigInt) en un estado de 128 bits
//     bien mezclado y nunca nulo, como recomiendan los autores de xoshiro.
// La secuencia es NUESTRA: no depende de Math.random ni de la versión del navegador o de Node.
// Las primeras salidas están fijadas en rng.test.js para que un refactor no cambie las semillas.
//
// Nada de este módulo mira el historial, el saldo ni la racha del jugador: solo la semilla.

const MASK64 = (1n << 64n) - 1n;
const TWO_POW_32 = 4294967296;
const TWO_POW_53 = 9007199254740992;

// --- SplitMix64 (BigInt) ---------------------------------------------------------------------

/** Paso de mezcla final de SplitMix64 (función biyectiva de 64 bits). */
export function mix64(z) {
  z = BigInt.asUintN(64, z);
  z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & MASK64;
  z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & MASK64;
  return z ^ (z >> 31n);
}

/** Generador SplitMix64. Se usa para sembrar xoshiro y en el test de referencia. */
export function splitmix64(seed) {
  let state = BigInt.asUintN(64, BigInt(seed));
  return {
    next() {
      state = (state + 0x9e3779b97f4a7c15n) & MASK64;
      return mix64(state);
    },
  };
}

/** Hash FNV-1a de 64 bits de un texto (UTF-8). Convierte "misiones:2026-11-23" en semilla. */
export function seedFromString(text) {
  const bytes = new TextEncoder().encode(String(text));
  let h = 0xcbf29ce484222325n;
  for (const b of bytes) {
    h ^= BigInt(b);
    h = (h * 0x100000001b3n) & MASK64;
  }
  return h;
}

/** Normaliza una semilla (número entero, BigInt o texto) a un BigInt de 64 bits sin signo. */
export function toSeed64(seed) {
  if (typeof seed === 'bigint') return BigInt.asUintN(64, seed);
  if (typeof seed === 'number') {
    if (!Number.isSafeInteger(seed)) throw new TypeError('La semilla numérica debe ser un entero seguro');
    return BigInt.asUintN(64, BigInt(seed));
  }
  if (typeof seed === 'string') return seedFromString(seed);
  throw new TypeError('Semilla no válida: usa número entero, BigInt o texto');
}

/**
 * Deriva una semilla hija a partir de una semilla madre y una etiqueta, SIN consumir tiradas
 * de nadie: el resultado solo depende de (semilla, etiqueta). Así el tablero, los lanzamientos
 * y las misiones usan flujos independientes y añadir una tirada en uno no altera los demás.
 */
export function childSeed(seed, label) {
  return mix64(toSeed64(seed) ^ mix64(seedFromString(label) + 0x9e3779b97f4a7c15n));
}

// --- xoshiro128** -----------------------------------------------------------------------------

function rotl(x, k) {
  return ((x << k) | (x >>> (32 - k))) >>> 0;
}

export class Rng {
  /** Usa createRng(semilla). El constructor recibe el estado crudo de 4 palabras de 32 bits. */
  constructor(s0, s1, s2, s3) {
    this.s0 = s0 >>> 0;
    this.s1 = s1 >>> 0;
    this.s2 = s2 >>> 0;
    this.s3 = s3 >>> 0;
    if ((this.s0 | this.s1 | this.s2 | this.s3) === 0) this.s0 = 1; // el estado nulo es ilegal
  }

  /** Crea el generador desde un estado crudo (para vectores de referencia y para reanudar). */
  static fromState([a, b, c, d]) {
    return new Rng(a, b, c, d);
  }

  /** Estado actual (para guardar y reanudar una partida a mitad de secuencia). */
  getState() {
    return [this.s0, this.s1, this.s2, this.s3];
  }

  /** Siguiente entero sin signo de 32 bits (0 ≤ x < 2^32). */
  nextU32() {
    const result = Math.imul(rotl(Math.imul(this.s1, 5) >>> 0, 7), 9) >>> 0;
    const t = (this.s1 << 9) >>> 0;
    this.s2 = (this.s2 ^ this.s0) >>> 0;
    this.s3 = (this.s3 ^ this.s1) >>> 0;
    this.s1 = (this.s1 ^ this.s2) >>> 0;
    this.s0 = (this.s0 ^ this.s3) >>> 0;
    this.s2 = (this.s2 ^ t) >>> 0;
    this.s3 = rotl(this.s3, 11);
    return result;
  }

  /** Flotante uniforme en [0, 1) con 53 bits de resolución (dos salidas de 32 bits). */
  nextFloat() {
    const a = this.nextU32() >>> 5; // 27 bits
    const b = this.nextU32() >>> 6; // 26 bits
    return (a * 67108864 + b) / TWO_POW_53;
  }

  /**
   * Entero uniforme en [0, n) SIN sesgo de módulo (muestreo por rechazo).
   * Se descartan los valores ≥ límite, donde límite es el mayor múltiplo de n que cabe en 2^32.
   */
  below(n) {
    if (!Number.isInteger(n) || n < 1 || n > TWO_POW_32) {
      throw new RangeError(`below(n) necesita un entero 1 ≤ n ≤ 2^32 (recibido ${n})`);
    }
    if (n === 1) return 0;
    const limit = TWO_POW_32 - (TWO_POW_32 % n);
    let x = this.nextU32();
    while (x >= limit) x = this.nextU32();
    return x % n;
  }

  /** Entero uniforme en [min, max] (ambos incluidos). */
  intBetween(min, max) {
    return min + this.below(max - min + 1);
  }

  /** Flotante uniforme en [min, max). */
  floatBetween(min, max) {
    return min + (max - min) * this.nextFloat();
  }

  /** Mezcla Fisher-Yates EN SITIO (todas las permutaciones equiprobables). Devuelve el array. */
  shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = this.below(i + 1);
      const tmp = array[i];
      array[i] = array[j];
      array[j] = tmp;
    }
    return array;
  }

  /**
   * Muestra de k índices distintos de [0, n) por Fisher-Yates parcial (sin sesgo).
   * Devuelve los índices en el orden en que salieron.
   */
  sampleIndices(n, k) {
    if (!Number.isInteger(k) || k < 0 || k > n) throw new RangeError('sampleIndices: 0 ≤ k ≤ n');
    const pool = Array.from({ length: n }, (_, i) => i);
    for (let i = 0; i < k; i++) {
      const j = i + this.below(n - i);
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    return pool.slice(0, k);
  }

  /**
   * Tabla ponderada con pesos ENTEROS (exacta, sin errores de coma flotante).
   * table: [{ value, weight }]. Pesos 0 = nunca sale.
   */
  weightedPick(table) {
    let total = 0;
    for (const { weight } of table) {
      if (!Number.isInteger(weight) || weight < 0) throw new RangeError('Los pesos deben ser enteros ≥ 0');
      total += weight;
    }
    if (total <= 0) throw new RangeError('La tabla ponderada no tiene peso');
    let roll = this.below(total);
    for (const entry of table) {
      if (roll < entry.weight) return entry.value;
      roll -= entry.weight;
    }
    /* c8 ignore next */
    throw new Error('Inalcanzable');
  }

  /** Normal(media, desviación) por Box-Muller. Solo para simulaciones de jugadores. */
  normal(mean = 0, sd = 1) {
    let u = this.nextFloat();
    while (u === 0) u = this.nextFloat();
    const v = this.nextFloat();
    return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  /** Generador hijo que consume una tirada de este (útil dentro de una misma ronda). */
  fork() {
    return new Rng(this.nextU32(), this.nextU32(), this.nextU32(), this.nextU32());
  }
}

/** Crea un generador a partir de una semilla (número, BigInt o texto). Misma semilla = misma secuencia. */
export function createRng(seed) {
  const sm = splitmix64(toSeed64(seed));
  const a = sm.next();
  const b = sm.next();
  return new Rng(
    Number(a & 0xffffffffn),
    Number(a >> 32n),
    Number(b & 0xffffffffn),
    Number(b >> 32n),
  );
}

/** Atajo: generador de una semilla hija (semilla madre + etiqueta). */
export function createChildRng(seed, label) {
  return createRng(childSeed(seed, label));
}
