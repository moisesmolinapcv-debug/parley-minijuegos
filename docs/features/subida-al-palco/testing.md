# Subida al Palco: testing

**Updated:** 2026-12-15 · [Design](design.md) · [Implementation](implementation.md)

## Acceptance criteria
- [x] Multiplicadores `floorMultiplier`, `p^F`, pagos truncados `towersPayout` y 25 torres válidas (`goalFloor ≥ 2`). *(`src/rules/towers.test.js`, `src/rules/levels.test.js`)*
- [x] Meta asegurada solo en Torre 1 (`hasSecuredTarget(1)`); Torres 2–25 pierden ronda y estrellas si sale ujier antes de cobrar. *(`src/rules/towers-result.test.js`, `src/app/games/subida-al-palco/logic.test.js`)*
- [x] Práctica guiada: pisos 1–2 siempre libres, azar `3/4` desde piso 3 y separación estricta de `startClimb`. *(`src/rules/towers-practice.test.js`)*
- [x] Simulación (100.000 rondas/nivel y prácticas) verifica `p^F`, `2★/3★` y uniformidad del ujier. *(`tools/sim/run-all.mjs`, 31/31 OK)*
- [x] Torre completa sin scroll en `320×568`, `360×740` y `375×667`, banner sin solapes, números de piso `≥ 16 px`, D-36 T1/T2, teclado y audio sin errores. *(`npm.cmd run qa:sap` — 502/502 checks en `tools/qa/subida-al-palco.mjs` + `pass3-verify.mjs` a `320×568`)*
- [ ] Playtest en dispositivo móvil físico iOS/Android. *(not proven: verificado en Chrome headless CDP)*

## Playtest checks
1. Completar práctica en `#/juego/subida-al-palco` y verificar visibilidad completa de la torre sin scroll a `360×740` y `375×667`.
2. Alcanzar bandera (piso 2) en Torre 1, continuar y caer en ujier: comprobar conservación de Torre 1 y 1★.
3. En Torre 2, caer con ujier tras la bandera sin cobrar: verificar que no supera Torre 2.

## History
- 2026-12-15: criterios y pruebas actualizados tras M1–M5 (`v1.1`).
