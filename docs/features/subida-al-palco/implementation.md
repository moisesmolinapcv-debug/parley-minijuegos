# Subida al Palco: implementation

**Updated:** 2026-12-15 · [Design](design.md) · [Testing](testing.md)

## Approach
Reglas puras de torre vertical y práctica en `src/rules/towers*.js`, sin estado global ni DOM. La UI (`src/app/games/subida-al-palco/`) muestra los 8–10 pisos completos en un único marco sin scroll vertical (`sap.css`) y comparte el shell base y verificación SHA-256 en `src/app/games/shared/`.

## Code map
| File / module | Role in this feature |
|---|---|
| `src/rules/towers.js` | Tramos (`TOWER_TIERS`), `reachProbability`, `floorMultiplier`, `generateTower` y subida |
| `src/rules/towers-result.js` | `towersStarsReached`, `towersRoundResult` y `hasSecuredTarget` (`D-36` M2) |
| `src/rules/towers-practice.js` | Práctica guiada (2 primeros pisos seguros con Gumersindo) |
| `src/rules/levels.js` | `TOWERS_STADIUMS` (5 estadios) y `TOWERS_LEVELS` (25 torres, `goalFloor ≥ 2`) |
| `src/app/games/subida-al-palco/logic.js` | Adaptador de subida, persistencia de semilla y replay |
| `src/app/games/subida-al-palco/sfx.js` | Recetas de audio sintetizado vía `src/app/audio/synth.js` |
| `src/app/games/subida-al-palco/index.js` | Pantallas, mapa por estadios, teclado numérico/flechas y bandera |
| `src/app/games/subida-al-palco/sap.css` | Layout sin scroll (`52 px` piso activo) y responsividad `320×568` / `375×667` |

## Data and config
- **Config constants:** `TOWERS_LEVELS`, `TOWERS_STADIUMS` (`src/rules/levels.js`); `TOWER_TIERS` (`src/rules/towers.js`); `ECONOMY.entryCost.towers` (`src/rules/economy.js`).
- **Persistence:** subida activa persistida `{ seed, picks, status }` vía `safeStorage`, reanudada con `ctx.round.resume()`.

## Deviations from design
- La meta asegurada (`hasSecuredTarget`) aplica solo en Torre 1 (`D-36` M2); Torres 2–25 exigen cobrar o llegar al palco (`design.md` ya actualizado).

## History
- 2026-12-15: documentada la implementación vigente (`D-36` M2, `D-38`, `D-40`).
