# Zona de Strike: testing

**Updated:** 2026-12-15 · [Design](design.md) · [Implementation](implementation.md)

## Acceptance criteria
- [x] Multiplicadores, probabilidades, cobros truncados `minesPayout` y 30 niveles válidos (`goalPicks ≥ 2`). *(`src/rules/mines.test.js`, `src/rules/levels.test.js`)*
- [x] Meta asegurada (`hasSecuredTarget(1)`) solo en N1; N2–N30 exigen cobrar tras ponche sin otorgar estrellas ni nivel. *(`src/rules/mines-result.test.js`, `src/app/games/zona-de-strike/logic.test.js`)*
- [x] Práctica guiada: los 3 primeros toques siempre son pelota, 0 fichas/XP/estrellas y rechaza rondas con fichas. *(`src/rules/mines-practice.test.js`)*
- [x] Simulación Monte Carlo (100.000 rondas/nivel) coincide con analítica (±0,5 pp) y verifica curva en dientes de sierra. *(`tools/sim/run-all.mjs`, 31/31 OK)*
- [x] Flujo E2E, práctica, cobro, ponche N1/N2, recarga `DG-02`, teclado, accesibilidad y pancarta `container-type: inline-size` sin overflow. *(`npm.cmd run qa:zds` — 335/335 checks en `tools/qa/zona-de-strike.mjs`, headless Chrome `360×740`, `768×1024`, `1920×1080`)*
- [ ] Playtest en dispositivo móvil Android físico. *(not proven: verificado solo en Chrome headless CDP)*

## Playtest checks
1. Entrar por 1.ª vez desde `#/lobby` a `#/juego/zona-de-strike`: abre práctica directa, completar 3 toques seguros, cobrar y pasar a tarjeta N1.
2. Jugar N1 hasta la meta (`5` pelotas) y provocar ponche: verificar que N1 queda superado con 1★.
3. Jugar N2 hasta la meta y provocar ponche antes de cobrar: verificar que N2 no se supera ni conserva estrellas (`D-36` M2).

## History
- 2026-12-15: criterios y pruebas actualizados tras M1–M5 (`v1.1`).
