// fairness.js — Verificador puro y determinista de equidad ("Ronda verificable", Fase 6).
// Recibe `{ game, level, seed, commit, hashHex }` y reconstruye la partida exactamente con
// `src/rules/{rng,mines,towers,derby}.js`, usando las mismas etiquetas de semilla hija que producción.

import { createChildRng } from './rng.js';
import { LEVELS } from './levels.js';
import { generateBoard, GRID_SIZE } from './mines.js';
import { generateTower } from './towers.js';
import { pickPitch, PITCH_TYPES } from './derby.js';

export const FAIRNESS_GAMES = Object.freeze(['zona-de-strike', 'subida-al-palco', 'derby-de-jonrones']);

const GAME_MAP = Object.freeze({
  'zona-de-strike': Object.freeze({ rulesId: 'mines', label: 'zona-de-strike', name: 'Zona de Strike' }),
  'subida-al-palco': Object.freeze({ rulesId: 'towers', label: 'subida-al-palco', name: 'Subida al Palco' }),
  'derby-de-jonrones': Object.freeze({ rulesId: 'derby', label: 'derby-de-jonrones', name: 'Derby de Jonrones' }),
});

const SEED_RE = /^[0-9a-f]{16}$/;
const COMMIT_RE = /^[0-9a-f]{64}$/;

/**
 * Verifica una ronda de cualquiera de los 3 juegos a partir de su semilla y (opcionalmente) su huella SHA-256.
 * `hashHex`: función síncrona `(text) => 64-hex` (ej. `sha256HexSync`) para validar `commit`.
 */
export function verifyFairness({
  game,
  level = 1,
  seed,
  commit = null,
  hashHex = null,
  derbyPreviewCount = 8,
} = {}) {
  const meta = GAME_MAP[game];
  if (!meta) return Object.freeze({ ok: false, error: 'Juego no válido para verificación.' });
  const cleanSeed = typeof seed === 'string' ? seed.trim().toLowerCase() : '';
  if (!SEED_RE.test(cleanSeed)) {
    return Object.freeze({ ok: false, error: 'La semilla debe tener 16 caracteres hexadecimales (0–9, a–f).' });
  }
  const levels = LEVELS[meta.rulesId];
  const lvl = Number(level);
  if (!Number.isInteger(lvl) || lvl < 1 || lvl > levels.length) {
    return Object.freeze({ ok: false, error: `Nivel fuera de rango para ${meta.name} (1–${levels.length}).` });
  }
  const cfg = levels[lvl - 1];
  const cleanCommit = typeof commit === 'string' && commit.trim() ? commit.trim().toLowerCase() : null;
  let commitChecked = false;
  let commitValid = null;
  let expectedCommit = null;

  if (typeof hashHex === 'function') {
    expectedCommit = hashHex(cleanSeed);
    if (cleanCommit) {
      commitChecked = true;
      commitValid = COMMIT_RE.test(cleanCommit) && expectedCommit === cleanCommit;
    }
  } else if (cleanCommit) {
    commitChecked = true;
    commitValid = false;
  }

  const rng = createChildRng(BigInt(`0x${cleanSeed}`), meta.label);
  let details;
  let summary;

  if (game === 'zona-de-strike') {
    const board = generateBoard(rng, cfg.strikes);
    const coords = board.strikes.map((i) => `F${Math.floor(i / 5) + 1}C${(i % 5) + 1}`);
    details = Object.freeze({
      gridSize: GRID_SIZE,
      strikes: cfg.strikes,
      goalPicks: cfg.goalPicks,
      strikePositions: Object.freeze([...board.strikes]),
      strikeCoords: Object.freeze(coords),
    });
    summary = `Tablero 5×5 reconstruido (N${lvl}): ${cfg.strikes} ${cfg.strikes === 1 ? 'ponche' : 'ponches'} en ${coords.join(', ')}.`;
  } else if (game === 'subida-al-palco') {
    const tower = generateTower(rng, { floors: cfg.floors, width: cfg.width, traps: cfg.traps });
    const trapRows = tower.rows.map((r, idx) => Object.freeze({
      floor: idx + 1,
      ushers: Object.freeze(r.traps.map((c) => c + 1)), // puestos 1..width para lectura humana
    }));
    details = Object.freeze({
      floors: cfg.floors,
      width: cfg.width,
      traps: cfg.traps,
      goalFloor: cfg.goalFloor,
      trapRows: Object.freeze(trapRows),
    });
    summary = `Torre N${lvl} (${cfg.floors} pisos × ${cfg.width} puestos) reconstruida con ${cfg.traps} ${cfg.traps === 1 ? 'ujier' : 'ujieres'} por piso.`;
  } else {
    const count = Math.max(1, Math.min(20, Number(derbyPreviewCount) || 8));
    const pitches = Array.from({ length: count }, (_, idx) => {
      const p = pickPitch(rng, cfg);
      return Object.freeze({
        index: idx + 1,
        type: p.type,
        name: PITCH_TYPES[p.type].name,
        mph: Number(p.mph.toFixed(1)),
      });
    });
    details = Object.freeze({
      perfectWindowMs: cfg.perfectWindowMs,
      mphRange: cfg.mphRange,
      pitches: Object.freeze(pitches),
    });
    summary = `Secuencia N${lvl} reconstruida: primeros ${count} lanzamientos (${pitches.slice(0, 3).map((p) => `${p.name} ${p.mph} mph`).join(' · ')}…).`;
  }

  return Object.freeze({
    ok: commitValid !== false,
    error: commitValid === false ? 'La huella SHA-256 no coincide con la semilla ingresada.' : null,
    game,
    gameName: meta.name,
    level: lvl,
    seed: cleanSeed,
    commit: cleanCommit,
    expectedCommit,
    commitChecked,
    commitValid,
    summary,
    details,
  });
}
