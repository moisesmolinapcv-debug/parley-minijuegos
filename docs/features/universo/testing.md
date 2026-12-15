# Universo ficticio: testing

**Updated:** 2026-12-15 · [Design](design.md) · [Implementation](implementation.md)

## Acceptance criteria
- [x] Los 30 lanzadores del Derby tienen nombre, equipo válido y frase sin términos reales ni LVBP/MLB. *(`src/app/games/derby-de-jonrones/logic.test.js`)*
- [x] Los 16 rivales del ranking (`SIMULATED_RIVALS`) son deterministas, ficticios y están unificados con `RANKING.rivals = 16` (`D-39`). *(`src/rules/ranking.test.js`, `src/rules/economy.test.js`)*
- [x] Todas las referencias locales a SVGs y recursos del universo existen y cumplen contraste WCAG AA. *(`npm.cmd run verify:assets` en `design/verificar-recursos.mjs`)*
- [ ] Búsqueda legal de marcas registradas para el nombre de la liga, los 8 equipos y sus mascotas antes de lanzamiento real. *(not proven: tarea legal externa pre-producción)*

## Playtest checks
1. Revisar selector de equipo favorito en `#/perfil`, emblemas jefe en el mapa de Subida al Palco y los 16 rivales en `#/ranking` confirmando etiqueta `SIMULADO` y ausencia de referencias reales.

## History
- 2026-12-15: criterios y pruebas actualizados tras M1–M5 (`v1.1`).
