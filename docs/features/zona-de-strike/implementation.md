# Zona de Strike: implementation

**Updated:** 2026-12-15 · [Design](design.md) · [Testing](testing.md)

## Approach
Reglas puras deterministas en `src/rules/mines*.js` y `src/rules/levels.js`, desacopladas de DOM y almacenaje; la UI en `src/app/games/zona-de-strike/` usa únicamente `ctx` (`src/platform/platform.js`) y comparte `game-shell.css`, `sha256.js` y `utils.js` desde `src/app/games/shared/`.

## Code map
| File / module | Role in this feature |
|---|---|
| `src/rules/mines.js` | Tablero 5×5, `generateBoard`, `multiplier`, `survivalProbability`, `displayMultiplier` y ronda con fichas |
| `src/rules/mines-result.js` | `minesStarsReached`, `minesRoundResult` y `hasSecuredTarget` (`D-36` M2) |
| `src/rules/mines-practice.js` | Práctica guiada aislada (`MINES_PRACTICE`, 3 toques seguros) |
| `src/rules/levels.js` | Tabla `MINES_LEVELS` (30 niveles, `goalPicks ≥ 2`) y `MINES_TIERS` |
| `src/app/games/zona-de-strike/logic.js` | Adaptador puro de estado, replay y verificación SHA-256 |
| `src/app/games/zona-de-strike/index.js` | Pantallas (tarjeta, juego, mapa, resultados, modal ℹ), roving tabindex y audio vía `createSynth()` |
| `src/app/games/zona-de-strike/zds.css` | Estilos específicos sobre `src/app/games/shared/game-shell.css` |

## Data and config
- **Config constants:** `MINES_LEVELS` y `MINES_TIERS` (`src/rules/levels.js`); `ECONOMY.entryCost.mines` (`src/rules/economy.js`); `MINES_PRACTICE` (`src/rules/mines-practice.js`).
- **Persistence:** ronda en curso persistida con `{ seed, commit, picks, status }` mediante `safeStorage` (`src/app/games/shared/utils.js`) y reconstruida al recargar llamando a `ctx.round.resume()`.

## Deviations from design
- La meta asegurada (`hasSecuredTarget`) se restringió al Nivel 1 (`D-36` M2); los niveles 2–30 exigen cobrar para superar el nivel y consolidar estrellas (`design.md` ya actualizado).

## History
- 2026-12-15: documentada la implementación vigente (`D-36` M2, `D-38`, `D-40`).
