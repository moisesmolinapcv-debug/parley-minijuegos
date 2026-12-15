# Guía de simplicidad: testing

**Updated:** 2026-12-15 · [Design](design.md) · [Implementation](implementation.md)

## Acceptance criteria
- [x] Máximo 2 datos en pantalla de juego, saldo oculto en cabecera durante ronda activa (`S-01`) y 0 scroll en juego (`360×740`, `375×667`). *(`tools/qa/zona-de-strike.mjs`, `tools/qa/subida-al-palco.mjs`, `tools/qa/derby-de-jonrones.mjs`)*
- [x] UI principal sin decimales, `"%"`, `"×"` ni léxico prohibido `S-05` / `S-06` (salvo excepción `"ℹ Probabilidades"`). *(`tools/qa/zona-de-strike.mjs`, `tools/qa/subida-al-palco.mjs`, `tools/qa/run.mjs`)*
- [x] Un solo botón principal por pantalla representando el siguiente paso obvio (`S-08`, `DG-09`, `D-33`, `D-38`). *(`tools/qa/run.mjs`, `tools/qa/zona-de-strike.mjs`, `tools/qa/subida-al-palco.mjs`, `tools/qa/derby-de-jonrones.mjs`)*
- [x] Práctica guiada gratuita de ≤ 3 indicaciones en los 3 juegos con aviso honesto (`S-10`) y probabilidades a un toque (`S-12`). *(`tools/qa/zona-de-strike.mjs` 335/335, `subida-al-palco.mjs` 502/502, `derby-de-jonrones.mjs` 70/70)*
- [x] Auditoría visual estricta (`internalOverflow`, `overlaps`, `collapsedText`, `≥ 16 px`, `≥ 44 px`, WCAG AA `≥ 4,5:1`) desde `320×568` hasta `1920×1080`. *(`tools/qa/page-audit.mjs` en todos los runners CDP)*
- [ ] Prueba cronometrada con usuarios primerizos en dispositivo real (`S-09` ≤ 15 s). *(not proven: solo verificado flujo automatizado en headless Chrome)*

## Playtest checks
1. Recorrer la primera visita desde el aviso +18 hasta el primer toque en Zona de Strike y verificar ≤ 3 frases y acceso en ≤ 15 s.
2. Comprobar que toda pantalla muestra un único botón principal claro y que `"ℹ Probabilidades"` abre la capa técnica desde tarjeta, ronda y resultados.

## History
- 2026-12-15: criterios y pruebas actualizados tras M1–M5 (`v1.1`).
