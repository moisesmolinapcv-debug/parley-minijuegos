# Metajuego: testing

**Updated:** 2026-12-15 · [Design](design.md) · [Implementation](implementation.md)

## Acceptance criteria
- [x] Economía, XP, rangos, recarga del bullpen, cosméticos del Derby (`D-39`), 16 rivales deterministas (`D-39`) y catálogo `DEMO_REWARDS`. *(`src/rules/economy.test.js`, `src/rules/ranking.test.js`, `src/rules/rewards.test.js`, `src/rules/fairness.test.js`)*
- [x] Persistencia v2, desbloqueo progresivo `D-25`, contrato de juegos `ctx`, pausa irreversible, misiones y regresiones M1/M3 (`hasOpenModal()`, `#/juego/<id>/mapa`, cosméticos). *(`src/platform/{store,features,game-contract,economy-platform,missions-session-pause,profile-settings,fase6,m1-regressions,m3-regressions}.test.js`)*
- [x] Simulación de economía (30 días × 3 perfiles × 1.000 jugadores): 0 bloqueos y crecimiento acotado (≤ 50 % del gasto diario). *(`tools/sim/run-all.mjs`, 31/31 OK)*
- [x] Navegación completa `#/lobby` (juegos primero, entrada directa + "Mapa"), `#/perfil` con `profile === null` (0 errores) y cosméticos deduplicados, `#/ajustes`, `320×568`..`1920×1080`, 0 peticiones externas. *(`npm.cmd run qa:plataforma` — `tools/qa/run.mjs`)*
- [x] Ranking de 16 rivales, canje `DEMO_REWARDS` con `confirmModal`, verificación SHA-256 en `#/equidad` y rendimiento Slow 4G/4× CPU (`FCP ≤ 1,8 s`, `LCP ≤ 2,5 s`, `CLS ≤ 0,1`, `dist/ < 2,5 MB`). *(`npm.cmd run qa:fase6` 86/86 + `npm.cmd run qa:release` 18/18)*
- [ ] Prueba en dispositivos físicos con Safari iOS / Chrome Android reales. *(not proven: verificado en Chrome headless CDP)*

## Playtest checks
1. Borrar almacenamiento, aceptar +18 y verificar `#/lobby` centrado en los 3 juegos con un solo botón principal `"¡A jugar!"` y `#/perfil` limpio sin perfil guardado.
2. Canjear `"Gorra Liga Estelar"` (`1.500` fichas) en `#/premios` confirmando el modal y verificar comprobante `PREMIO DEMO` tras recargar.
3. Verificar en `#/ranking` la tabla de 16 rivales `SIMULADO` + fila del jugador y en `#/equidad` la reconstrucción de una ronda jugada.

## History
- 2026-12-15: criterios y pruebas actualizados tras M1–M5 (`v1.1`).
