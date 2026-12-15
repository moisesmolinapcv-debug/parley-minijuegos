# src/platform — Lógica de plataforma (sin DOM)

Módulos puros con tests `node --test` (`npm test`). Los números salen de `src/rules/economy.js` y `src/rules/levels.js`; aquí no se duplica ninguna cifra.

| Módulo | Qué hace |
|---|---|
| `platform.js` | Fachada: une todo, emite eventos y crea el contexto de los juegos |
| `store.js` · `state.js` | Estado en `localStorage` con versión de esquema (v2: desbloqueos y ofertas de perfil; la migración 1→2 conserva todo lo ganado), migraciones y saneado (tolera datos corruptos; sin almacenamiento juega en memoria) |
| `events.js` | Bus de eventos |
| `wallet.js` | Fichas: cobrar entrada, pagar premio (truncado y con tope) y recarga gratis |
| `progression.js` | XP, nivel y rango |
| `features.js` | Desbloqueo progresivo (D-25): guarda lo desbloqueado (`FEATURE_UNLOCKS` de las reglas), las tarjetas "¡Nuevo!" vistas y cuándo ofrecer apodo y avatar (D-29). Antes de desbloquearse, la racha no se cobra, las misiones no cuentan y el ranking no suma |
| `streak.js` | Racha de 7 días con el día local; si el reloj retrocede, no se cobra; estado `locked` hasta desbloquearla |
| `missions.js` | 3 diarias sembradas por fecha (solo de juegos con `load` en `games.js`), 1 cambio al día y la semanal |
| `session.js` · `pause.js` | Recordatorio de sesión y pausa voluntaria |
| `settings.js` · `profile.js` · `universe.js` · `games.js` · `config.js` | Ajustes, apodo (con filtro), universo, catálogo de juegos y URLs configurables |

## Contrato de los juegos (Fases 3–5)

Un juego es un módulo ES con export por defecto:

```js
export default {
  id: 'zona-de-strike',          // id de ruta (#/juego/<id>), ver games.js
  mount(el, ctx) { /* pinta dentro de `el` (un <div> vacío) */ },
  unmount() { /* quita listeners, timers y lo pintado */ },
};
```

Para activarlo, en `games.js` se pone `load: () => import('../app/games/<id>/index.js')`. La plataforma (`src/app/screens/game.js`) crea `ctx` con `platform.createGameContext(id, { onExit })`, llama a `mount` y, al salir de la ruta, a `unmount()` y después a `ctx.dispose()`. Con la pausa voluntaria activa, el juego **no se monta**.

### `ctx`

| Miembro | Uso |
|---|---|
| `ctx.gameId`, `ctx.rulesId`, `ctx.initialView` | `'zona-de-strike'` / `'mines'` / `'play'` o `'map'` |
| `ctx.wallet.balance` | Saldo actual (solo lectura) |
| `ctx.wallet.chargeEntry(n)` | Cobra la entrada del intento. `{ ok, balance }` o `{ ok: false, reason: 'insufficient' \| 'paused' }`. Nunca deja saldo negativo |
| `ctx.wallet.payout(n)` | Paga el premio de la ronda: `⌊n⌋` con el tope `ECONOMY.payoutCapFichas`. Suma puntos de ranking. Devuelve las fichas pagadas |
| `ctx.wallet.canRecharge()` / `recharge()` | Recarga gratis del bullpen (saldo < umbral). Rechazada en mitad de una ronda |
| `ctx.xp.add(n)` | Suma XP; las subidas de nivel pagan sus fichas. Devuelve `{ xp, fichas, levelUps }` |
| `ctx.missions.track(evento, n = 1)` | Eventos publicados en `ctx.missions.events` (`homeRuns`, `minesCashouts`, `towersFloors`, …). Otros se ignoran |
| `ctx.progress.get()` | `{ level, stars, rounds, tutorialDone }` del juego |
| `ctx.progress.completeLevel({ level, stars, countPass = true })` | Nivel superado: paga solo estrellas nuevas (`newStarRewards`), desbloquea el siguiente y cuenta `passes` (si `countPass !== false` y aún no se contó en la ronda) y `newStars` |
| `ctx.progress.markTutorialDone()` | Primer intento gratis del Nivel 1 ya usado |
| `ctx.round.start()` / `ctx.round.end()` | Marcan la ronda. `start` cuenta `rounds` y `distinctGames`; `end` cuenta la ronda terminada (desbloqueo de la barra de nivel de jugador) y dispara el recordatorio de sesión si toca (nunca a mitad de ronda) |
| `ctx.round.resume()` | Para una ronda **guardada** que se recupera al recargar la página: la marca como en curso **sin contarla otra vez** (no suma `rounds`, no cuenta misiones, no cobra entrada). Mientras dura, la cabecera de la plataforma no muestra el saldo (D-23) y la recarga gratis queda bloqueada. Emite `round:resumed`. Al terminar se llama a `round.end()` como siempre. La práctica no es una ronda: no llama a `start`, `resume` ni `end` |
| `ctx.cosmetics` | `owned()`, `equipped()`, `unlock(id)`, `equip(id)`, `unequip(catOrId)` (cosméticos del Derby, D-39) |
| `ctx.settings` | Copia congelada de los ajustes (volúmenes, `reduceMotion`, `reduceFlashes`, `vibration`…) |
| `ctx.onSettingsChange(fn)` | Aviso cuando cambian los ajustes (se desuscribe solo en `dispose`) |
| `ctx.isPaused()` | Pausa voluntaria activa |
| `ctx.onExit()` | El juego pide volver al lobby |

Orden típico de una ronda: `chargeEntry` → `round.start` → (jugar) → `payout` → `xp.add` → `missions.track` → `progress.completeLevel` (si superó el nivel) → `round.end`.

Reglas para los juegos: el RNG y los pagos salen de `src/rules/`; la oferta de Parley **nunca** aparece dentro de un juego ni en Resultados (DG-06); sin mensajes de "¡casi!" en Zona de Strike y Subida al Palco (DG-05); la ronda en curso se guarda (DG-02, a implementar en cada juego) y, al recuperarla, el juego llama a `ctx.round.resume()`.

El juego de prueba que valida este contrato está en `game-contract.test.js` (solo existe en los tests).

## Eventos del bus (`platform.bus`)

`state:changed` · `wallet:changed` · `xp:changed` · `level:up` · `daily:claimed` · `mission:completed` · `mission:claimed` · `weekly:completed` · `recharge` · `settings:changed` · `pause:started` · `round:started` · `round:resumed` · `round:ended` · `feature:unlocked` · `profile:changed` · `ranking:settled` · `cosmetic:unlocked` · `cosmetic:equipped` · `session:reminder` · `storage:error`.
