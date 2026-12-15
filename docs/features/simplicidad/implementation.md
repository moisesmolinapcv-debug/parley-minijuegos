# Guía de simplicidad: implementation

**Updated:** 2026-12-15 · [Design](design.md) · [Testing](testing.md)

## Approach
Las reglas `S-01..S-15` se implementan directamente en las pantallas de `src/app/screens/` y `src/app/games/` (máx. 2 datos en ronda, saldo oculto en cabecera durante ronda activa, enteros en UI principal, modal `"ℹ Probabilidades"` en un toque y prácticas guiadas de Gumersindo) y se validan automáticamente en el harness CDP (`tools/qa/page-audit.mjs` + runners por juego).

## Code map
| File / module | Role in this feature |
|---|---|
| `src/rules/{mines,towers,derby}-practice.js` | APIs de prácticas guiadas gratuitas (`S-10`) |
| `src/rules/economy.js` | `FEATURE_UNLOCKS` (`S-14`, texto `"días seguidos"` en `streak`) |
| `src/app/games/shared/game-shell.css` | Layout móvil sin scroll en área de juego (`S-01`, `D-33`, `D-40`) |
| `tools/qa/page-audit.mjs` | Auditoría DOM en Chrome: texto `≥ 16 px`, targets `≥ 44 px`, contraste `≥ 4,5:1`, `internalOverflow`, `overlaps`, `collapsedText` |
| `tools/qa/{run,zona-de-strike,subida-al-palco,derby-de-jonrones,fase6}.mjs` | Aserciones automatizadas de léxico `S-06`, 0 decimales/`%`/`×` `S-05`, botón principal `S-08` y desbloqueo `S-14` |

## Data and config
- **Config constants:** `FEATURE_UNLOCKS` (`src/rules/economy.js`), `MINES_PRACTICE` (`src/rules/mines-practice.js`), `TOWERS_PRACTICE` (`src/rules/towers-practice.js`), `DERBY_PRACTICE` (`src/rules/derby-practice.js`).
- **Persistence:** `tutorialDone` por juego y `unlocked` en `src/platform/state.js`.

## Deviations from design
- Ninguna respecto a la versión vigente de `design.md`.

## History
- 2026-12-15: documentada la implementación vigente (`D-21..D-40`).
