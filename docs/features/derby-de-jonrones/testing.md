# Derby de Jonrones: testing

**Updated:** 2026-12-15 · [Design](design.md) · [Implementation](implementation.md)

## Acceptance criteria
- [x] `OUTS_PER_ROUND = 4`, `swingOutcome` determinista, `showSweetSpotFlash` solo en Práctica/N1 y tope `2,0 × entrada`. *(`src/rules/derby.test.js`, `src/rules/derby-result.test.js`, `src/app/games/derby-de-jonrones/logic.test.js`)*
- [x] Práctica guiada de 3 lanzamientos lentos sin fichas ni outs, separada de rondas reales. *(`src/rules/derby-practice.test.js`)*
- [x] Render Canvas 2D de cosméticos (`DERBY_COSMETICS`) y destello dulce según nivel sin errores. *(`src/app/games/derby-de-jonrones/renderer.test.js`)*
- [x] Audio crowd usa `loop = true` con buffer `>= 1,5 s` sin cortes (`BUG-17`) y pausa limpia por visibilidad/Escape (`BUG-04`). *(`src/app/audio/synth.test.js`, `src/app/games/derby-de-jonrones/logic.test.js`)*
- [x] Simulación de 3 perfiles × 30 niveles (100.000 rondas/nivel) coincide con binomial negativa de 4 outs y retorno promedio `0,966–0,977`. *(`tools/sim/run-all.mjs`, 31/31 OK)*
- [x] Práctica, tarjeta N1, modal ℹ Probabilidades (`320×568` sin scroll ni recorte en `.ddj-tabla-mix`), ronda Canvas, sobre directo, Ver detalle y mapa de 30 lanzadores. *(`npm.cmd run qa:derby` — 70/70 checks en `tools/qa/derby-de-jonrones.mjs` + `pass3-verify.mjs` a `320×568`)*
- [ ] Medición de latencia táctil en dispositivo móvil físico Android de gama media. *(not proven: verificado en Chrome headless CDP)*

## Playtest checks
1. Completar práctica de 3 swings lentos en `#/juego/derby-de-jonrones` y confirmar saldo intacto (`1.000`).
2. Abrir `"ℹ Probabilidades"` en `320×568` y confirmar que `Repertorio publicado` cabe sin scroll ni texto `< 16 px`.
3. Jugar ronda real N1 (4 outs), verificar apertura directa de sobre sin ruleta y registro en `#/equidad`.

## History
- 2026-12-15: criterios y pruebas actualizados tras M1–M5 (`v1.1`).
