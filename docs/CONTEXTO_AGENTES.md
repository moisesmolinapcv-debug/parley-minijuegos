# Ficha de contexto para subagentes (D-28 · v1.1 endurecida y rebalanceada)

Lee SOLO esta ficha y los archivos que tu encargo nombre. No recorras el proyecto entero ni leas completos PLAN_MAESTRO.md, GDD.md o BALANCE.md salvo que el encargo lo pida. Para referencia operativa completa, consulta [`GUIA.MD`](../GUIA.MD) (manual práctico y arquitectura), [`REGLAS.MD`](../REGLAS.MD) (normas vinculantes) y [`docs/ENTREGA_FINAL.md`](ENTREGA_FINAL.md) (informe v1.0).

## Proyecto y estado actual
"Mini Juegos con Grandes Premios": micrositio independiente de Parley.com.ve **verificado en v1.1 (Fases 0–7 + M1–M5 · D-01 a D-40)** con los 3 mini juegos de béisbol activos en `src/platform/games.js` (**Zona de Strike**, **Subida al Palco** y **Derby de Jonrones** en JS + Canvas 2D sin Phaser), Fase 6 (`#/ranking`, `#/premios`, `#/equidad`, `docs/BACKEND_REQUISITOS.md`) y Fase 7 (`tools/qa/fase7-release.mjs`, `docs/ENTREGA_FINAL.md`; **285/285** tests, **31/31** sim huella `bf166eda…`, **6/6** runners CDP con 0 fallos, `dist/` ~0,61 MB). Solo gratis, con "Fichas Parley" virtuales y premios "PREMIO DEMO". Perfil local y sin login. No se toca parley.com.ve.

## Reglas que no se rompen
- Solo escribes en las rutas que tu encargo autoriza. `LOGOS/` es de solo lectura. No descargues nada, no instales paquetes y no mates procesos. Si levantas un servidor, lo cierras tú.
- Ante una duda de negocio, marca o reglas, NO decidas: plantéala en el informe.
- **Ética (línea roja):**
  - probabilidades fijas y publicadas por nivel;
  - nunca se manipulan según el historial;
  - sin "¡casi!" ni near-miss en los juegos de azar;
  - sin temporizadores ni "solo hoy";
  - al terminar se ve dónde estaban los ponches;
  - las fichas no se venden;
  - la oferta de Parley solo aparece en el lobby, nunca dentro de un juego.
- **Nada de LVBP.** El universo "Liga Estelar Parley" es 100 % ficticio: 8 equipos de fauna criolla, 5 estadios y Gumersindo, el acomodador y guía.
- **Los números salen de `src/rules/`** (`levels.js`, `economy.js`, `mines*.js`, `towers*.js`, `derby*.js`, `ranking.js`, `rewards.js`, `fairness.js`). Nunca se escriben a mano. La documentación de las cifras está en `docs/balance/BALANCE.md`, que es la fuente única (D-17).

## Simplicidad (D-21, guía `docs/features/simplicidad/design.md`, S-01 a S-15)
- Pantalla de juego con 2 datos como máximo.
- En la interfaz principal: sin decimales, sin "%" y sin "×". El léxico usa "premio" en vez de "multiplicador", "nivel de jugador" en vez de "XP" o "rango", y "ponche" en vez de "mina".
- Un solo botón principal por pantalla, que es el siguiente paso obvio.
- Las probabilidades, a un toque, en "ℹ Probabilidades".
- Cada concepto se presenta cuando hace falta, en 1 frase.

## Estado de los 3 juegos y plataforma (D-22 a D-40)
- **Zona de Strike (✅ implementada, D-22 a D-30, D-36 M2):** práctica guiada gratis (`src/rules/mines-practice.js`, 1 ponche, meta 3, 3 primeros toques seguros, "fichas de práctica"), 2 datos en pantalla, meta asegurada y estrellas con ponche **solo en N1** (`hasSecuredTarget(1)` en `D-36` M2; N2–N30 exigen cobrar), cero metas de 1 toque (`goalPicks ≥ 2`), `FREE_FIRST_ATTEMPT.mines = false` (entrada N1 30). Modo libre aplazado (D-27).
- **Subida al Palco (✅ implementada, D-31 a D-34, D-36 M2, D-40):** 25 torres (5 estadios), práctica guiada gratis (`src/rules/towers-practice.js`, 2 primeros pisos libres, Gumersindo doble papel), meta asegurada **solo en Torre 1** (`hasSecuredTarget(1)` en `D-36` M2; T2–T25 exigen cobrar o cima), cero torres con meta en piso 1 (`goalFloor ≥ 2`), `FREE_FIRST_ATTEMPT.towers = false` (entrada T1 30), torre completa sin scroll (`D-33`) y ajuste móvil `320×568` / `375×667`.
- **Derby de Jonrones (✅ implementada, D-35 a D-37, D-39):** **JS + Canvas 2D sin Phaser** (`src/app/games/derby-de-jonrones/`), **4 outs** (`D-37`), tope **2,0 × entrada**, ventanas `76→44 ms`, variedad temprana (N3/N8/N15/N18), destello guía verde `showSweetSpotFlash` solo en Práctica/N1, `FREE_FIRST_ATTEMPT.derby = false`, práctica de 3 lanzamientos lentos con Gumersindo (`src/rules/derby-practice.js`), sobres directos sin ruleta, cosméticos propios (`DERBY_COSMETICS`) en Canvas 2D y tabla `Repertorio publicado` sin recorte en `320×568`.
- **Módulos compartidos:** `src/app/games/shared/` (`game-shell.css` con pancarta `container-type: inline-size`, `sha256.js`, `utils.js`, 0 acoplamiento cruzado entre juegos) y `createSynth()` unificado en `src/app/audio/synth.js`.
- **Fase 6 y Metajuego (✅ implementada, D-25, D-29, D-38, D-39):** `#/lobby` centrado en los 3 juegos con entrada directa (`#/juego/<id>`) y botón secundario *"Mapa"* (`#/juego/<id>/mapa`), desbloqueo progresivo (`FEATURE_UNLOCKS`), UI orientada al jugador con `"días seguidos"` (S-06), `#/ranking` unificado a **16 rivales** (`SIMULATED_RIVALS`, `RANKING.rivals = 16`) con podio `PREMIO DEMO`, `#/premios` (`DEMO_REWARDS` 1.500–20.000 fichas con confirmación), `#/perfil` con cosméticos del Derby y seguro con `profile === null` (`D-40`), y `#/equidad` SHA-256.
- **Audio (D-27):** 100 % sintetizado por código (Web Audio API), sin archivos descargados ni voz; frases de personajes siempre en texto.

## Marca
- **Paleta:**
  - rojo #E22426 / sombra #970A0B;
  - amarillo #F5E525;
  - azul noche #00082C / profundo #010A30;
  - azul eléctrico #2954C6;
  - verde CTA #53CC55.
- **Fuentes y tokens:** Lilita One (títulos) y Roboto (texto), alojadas en `src/assets/fonts`. Los tokens están en `src/styles/tokens.css` (copia de `design/ui-kit/tokens.css`).
- **Estilo:** "estadio de noche".
- **Mínimos:** contraste ≥ 4,5:1 en texto, texto ≥ 16 px en móvil, objetivos táctiles ≥ 44 px y modo "reducir movimiento".

## Stack y comandos
- Vite 8.3.8 y JS vanilla (ES Modules, 0 dependencias de runtime; Canvas 2D sin Phaser para el Derby, D-35).
- **Contrato de juegos:** `src/platform/README.md`.
- **Comandos:** `node --test src/` (`npm.cmd test`), `node tools/sim/run-all.mjs` (`npm.cmd run sim`), `npm.cmd run build`, `npm.cmd run verify:assets`, y runners CDP `npm.cmd run qa:{plataforma,zds,sap,derby,fase6,release}`.
- **QA de navegador:** Chrome headless en `C:\Program Files\Google\Chrome\Application\chrome.exe`, por CDP (`tools/qa/cdp.mjs`). Para 360/375 px usa `Emulation.setDeviceMetricsOverride`.

## Informe final
15 líneas como máximo: archivos tocados, comprobaciones con su resultado (pega la salida corta) y las dudas para el Director.
