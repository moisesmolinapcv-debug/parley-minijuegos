# Metajuego: implementation

**Updated:** 2026-12-15 · [Design](design.md) · [Testing](testing.md)

## Approach
Arquitectura de 3 capas sin dependencias externas: reglas puras en `src/rules/{economy,ranking,rewards,fairness}.js`, fachada/persistencia sin DOM en `src/platform/` y UI declarativa con `h()`/`patch()` en `src/app/` (router hash en `src/app/router.js`).

## Code map
| File / module | Role in this feature |
|---|---|
| `src/rules/economy.js` | `ECONOMY`, `RANKS`, `FEATURE_UNLOCKS`, `DERBY_COSMETICS`, `RANKING`, `RANKING_REWARDS`, `FREE_FIRST_ATTEMPT` |
| `src/rules/ranking.js` | `SIMULATED_RIVALS` (16 rivales, `D-39`), `WEEKLY_PODIUM_DEMO_PRIZES`, `buildWeeklyBoard` |
| `src/rules/rewards.js` | `DEMO_REWARDS` (`1.500–20.000` fichas, `D-39`), `canRedeemDemoReward`, `buildDemoReceipt` |
| `src/rules/fairness.js` | Historial y reconstrucción determinista de rondas para `#/equidad` |
| `src/platform/platform.js` | Fachada `platform`, `createGameContext()`, `platform.cosmetics` (`D-39`) |
| `src/platform/{state,store,wallet,progression,features,streak,missions,session,pause,settings,profile}.js` | Persistencia `localStorage` esquema v2, recarga del bullpen, desbloqueo progresivo y juego responsable |
| `src/app/screens/{gate,lobby,profile,settings,game,game-mount,ranking,rewards,fairness}.js` | Pantallas de plataforma (`#/lobby` juegos primero `D-38`, `#/perfil`, `#/ranking`, `#/premios`, `#/equidad`) |
| `src/app/ui/{dom,modal,fx,avatar,icons,profile-form,streak-claim,celebrations}.js` | Helpers seguros sin `innerHTML`, `hasOpenModal()`, `confirmModal()` y accesibilidad |

## Data and config
- **Config constants:** `CONFIG` (`src/platform/config.js`), `FEATURE_UNLOCKS`, `DAILY_MISSIONS`, `ECONOMY` (`src/rules/economy.js`), `DEMO_REWARDS` (`src/rules/rewards.js`), `RANKING.rivals = 16` (`src/rules/ranking.js`).
- **Persistence:** `localStorage` clave `parley-mini-juegos` (`SCHEMA_VERSION = 2` en `src/platform/state.js`), con fallback en memoria en `src/platform/store.js`.

## Deviations from design
- `HIDDEN_BUSES` en `src/app/screens/settings.js` oculta los deslizadores de Música y Narrador mientras no haya música ni voz (`D-27`).
- En `src/platform/config.js`, `CONFIG.URL_JUEGO_RESPONSABLE` usa marcador hasta recibir la URL oficial y abre un modal de ayuda interno.

## History
- 2026-12-15: documentada la implementación vigente (`D-38`, `D-39`, `D-40`).
