# Ficha de contexto para subagentes (D-28 · v1.0 entrega final)

Lee SOLO esta ficha y los archivos que tu encargo nombre. No recorras el proyecto entero ni leas completos PLAN_MAESTRO.md, GDD.md o BALANCE.md salvo que el encargo lo pida. Para referencia operativa completa, consulta [`GUIA.MD`](../GUIA.MD) (manual práctico y arquitectura), [`REGLAS.MD`](../REGLAS.MD) (normas vinculantes) y [`docs/ENTREGA_FINAL.md`](ENTREGA_FINAL.md) (informe v1.0).

## Proyecto y estado actual
"Mini Juegos con Grandes Premios": micrositio independiente de Parley.com.ve **entregado en v1.0 (Fases 0–7 completadas y verificadas)** con los 3 mini juegos de béisbol activos en `src/platform/games.js` (**Zona de Strike**, **Subida al Palco** y **Derby de Jonrones** en JS + Canvas 2D sin Phaser), Fase 6 (`#/ranking`, `#/premios`, `#/equidad`, `docs/BACKEND_REQUISITOS.md`) y Fase 7 (`tools/qa/fase7-release.mjs`, `docs/ENTREGA_FINAL.md`; 268/268 tests, 28/28 sim, 6/6 runners CDP con 0 fallos, `dist/` 0,59 MB / 235,8 KB gzip). Solo gratis, con "Fichas Parley" virtuales y premios "PREMIO DEMO". Perfil local y sin login. No se toca parley.com.ve.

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

## Estado de los 3 juegos y plataforma (D-22 a D-36)
- **Zona de Strike (✅ aprobada, D-22 a D-30):** práctica guiada gratis (1 ponche, meta 3, 3 primeros toques seguros, "fichas de práctica", API `src/rules/mines-practice.js`), 2 datos en pantalla ("Si cobras ahora" y barra de meta), meta asegurada, estrellas por alcance (`src/rules/mines-result.js`), premio fijo de estrella nueva se paga incluso con ponche (D-29). Modo libre aplazado (D-27).
- **Subida al Palco (✅ aprobada, D-31 a D-34):** 25 torres (5 estadios), práctica guiada gratis (Fácil, 4 puestos, 1 ujier, bandera en piso 2, 2 primeros pisos libres, API `src/rules/towers-practice.js`), Gumersindo doble papel (ujier + guía en texto), meta asegurada y estrellas por alcance (`src/rules/towers-result.js`), palco con trofeo sin cifra, desbloqueo torre a torre (1★ abre la siguiente y estadio nuevo, D-32), torre completa a la vista sin scroll (piso activo 52 px, resto compacto, D-33).
- **Derby de Jonrones (✅ Fase 5 implementada, D-35 y D-36):** **JS + Canvas 2D sin Phaser** (`src/app/games/derby-de-jonrones/{logic,renderer,sfx,index}.js`, `ddj.css`, 11 SVGs en `src/assets/derby-de-jonrones/`), práctica guiada de 3 lanzamientos lentos sin fichas ni outs con Gumersindo (`src/rules/derby-practice.js`), liquidación y sobres directos sin ruleta (`src/rules/derby-result.js`), 2 datos en pantalla (outs restantes y "j de meta jonrones"), *timing* con palabra y marca (ms/puntaje/racha en "Ver detalle"), anillo siempre activo y sin calibración, conectado en `src/platform/games.js`.
- **Módulos compartidos:** `src/app/games/shared/` (`game-shell.css`, `sha256.js`, `utils.js`, 0 acoplamiento cruzado entre juegos) y `createSynth()` unificado en `src/app/audio/synth.js`.
- **Fase 6 — Ranking, Premios Demo y Equidad (✅ implementada):** reglas puras `src/rules/{ranking,rewards,fairness}.js`, pantallas `src/app/screens/{ranking,rewards,fairness}.js` + `fase6.css` + 4 SVGs (`src/assets/fase6/`), rutas `#/ranking`, `#/premios` y `#/equidad` (0 placeholders "Muy pronto"), registro automático de últimas 10 rondas verificables en los 3 juegos y especificación de backend futuro en `docs/BACKEND_REQUISITOS.md`.
- **Plataforma y entrada (D-25, D-29, D-33):** desbloqueo progresivo (`FEATURE_UNLOCKS` y `unlockedFeatures()` en `src/rules/economy.js`), apodo y avatar tras la 1.ª ronda (saltable) o al aparecer el ranking, oferta de Parley solo en pie del lobby tras la 1.ª ronda, lobby de primera visita con un solo botón principal ("¡A jugar!").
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
