# Universo ficticio: implementation

**Updated:** 2026-12-15 · [Design](design.md) · [Testing](testing.md)

## Approach
Los datos del universo "Liga Estelar Parley" viven centralizados en módulos estáticos de `src/rules/` y `src/platform/`, con sus activos gráficos dedicados en `src/assets/` (`100 %` ficticios según `D-11`).

## Code map
| File / module | Role in this feature |
|---|---|
| `src/platform/universe.js` | 8 equipos ficticios (`TEAMS`), colores y mascotas |
| `src/rules/levels.js` | `TOWERS_STADIUMS` (5 estadios y 5 torres jefe) |
| `src/rules/derby-players.js` | 30 lanzadores ficticios del Derby y frases |
| `src/rules/ranking.js` | `SIMULATED_RIVALS` (16 rivales semanales ficticios, `D-39`) |
| `src/assets/zona-de-strike/`, `src/assets/subida-al-palco/`, `src/assets/derby-de-jonrones/` | SVGs locales de Gumersindo, emblemas de mascotas jefe y lanzadores |

## Data and config
- **Config constants:** `TEAMS` (`src/platform/universe.js`), `TOWERS_STADIUMS` (`src/rules/levels.js`), `SIMULATED_RIVALS` (`src/rules/ranking.js`).
- **Persistence:** `profile.team` en `src/platform/state.js`.

## Deviations from design
- Ninguna respecto a la versión vigente de `design.md` (`16` rivales unificados en `D-39`).

## History
- 2026-12-15: documentada la implementación vigente (`D-11`, `D-16`, `D-39`).
