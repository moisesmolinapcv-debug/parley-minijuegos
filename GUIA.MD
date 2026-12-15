# GUÍA TÉCNICA Y DE CONTINUIDAD — Mini Juegos con Grandes Premios (Parley.com.ve)

> **Rol de este documento:** Manual práctico de operación, arquitectura y desarrollo técnico, tecnológico y digital del proyecto.  
> **Documento complementario:** Para normas vinculantes, línea roja ética, identidad visual, vocabulario prohibido y gobernanza, consultar **`REGLAS.MD`**.

---

## 1. Visión general y estado actual del proyecto

**Mini Juegos con Grandes Premios** es un micrositio web *mobile-first*, estático y autocontenido para **Parley.com.ve**, ambientado en el universo 100 % ficticio de la **Liga Estelar Parley** (sin referencias a ligas ni equipos reales).

- **Modalidad:** 100 % gratuito, sin login ni backend en esta entrega (perfil y progreso en `localStorage`), con moneda virtual **Fichas Parley** (sin valor monetario), recarga gratuita del bullpen cuando el saldo baja de 100 fichas, y premios simulados etiquetados **PREMIO DEMO**.
- **Stack tecnológico vigente (D-09 modificado por D-35):**
  - **Runtime / Bundler:** Node.js (verificado en `v26.13.1`), ES Modules (`"type": "module"`), **Vite `8.3.8`** (única `devDependency`; **0 dependencias de runtime**).
  - **Frontend:** HTML5 + CSS3 con tokens + JavaScript vanilla (ES2022) para la plataforma, Zona de Strike y Subida al Palco; **JS + Canvas 2D (sin Phaser)** para Derby de Jonrones (D-35 revoca el uso previo de Phaser 4.2).
  - **Audio:** 100 % sintetizado por código con WebAudio API (cero archivos de audio y cero voz, D-27).
  - **Empaquetado:** Salida estática autocontenida en `dist/` con rutas relativas (`base: './'`), cero peticiones de red externas y presupuesto total `< 2,5 MB`.

### Los 3 minijuegos del catálogo

| ID de ruta (`#/juego/<id>`) | `rulesId` | Nombre | Mecánica y progresión | Estado en código (`src/platform/games.js`) |
|---|---|---|---|---|
| `zona-de-strike` | `mines` | **Zona de Strike** | Mines 5×5 (pelotas vs. ponches), 30 niveles en 4 tramos | **Activo en producción** (`load` conectado) |
| `subida-al-palco` | `towers` | **Subida al Palco** | Towers por gradería, 5 estadios × 5 torres = 25 torres (5 tramos) | **Activo en producción** (`load` conectado) |
| `derby-de-jonrones` | `derby` | **Derby de Jonrones** | Habilidad de *timing* (**4 outs/ronda**, D-37), 30 lanzadores en 4 tramos | **Activo en producción** (`load` conectado, D-36/D-37) |

### Estado del roadmap por fases

| Fase | Alcance | Estado actual |
|---|---|---|
| **Fase 0 — Fundación** | Estructura base, gobernanza y lineamientos iniciales | ✅ Completada y aprobada |
| **Fase 1 — Diseño** | GDD, diseños por feature, balance matemático y UI kit (`D-18`) | ✅ Completada y aprobada |
| **Fase 2 — Plataforma base** | Vite, tokens, aviso +18, lobby, metajuego, contrato de juegos (`D-19`) | ✅ Completada y aprobada |
| **Fase 3 — Zona de Strike** | Reglas, práctica guiada, 30 niveles, audio, desbloqueo progresivo (`D-25`..`D-30`) | ✅ Completada y aprobada |
| **Fase 4 — Subida al Palco** | 25 torres, práctica con Gumersindo, 30 SVGs, torre sin scroll (`D-31`..`D-34`) | ✅ Completada y aprobada |
| **Fase 5 — Derby de Jonrones** | JS + Canvas 2D sin Phaser (`D-35`, `D-36`), 30 lanzadores, práctica Gumersindo, sobres directos y QA CDP 54/54 | ✅ **Implementada y verificada** (3/3 juegos activos en `src/platform/games.js`) |
| **Fase 6 — Premios, ranking y juego responsable** | Ranking semanal (`#/ranking`), Premios Demo (`#/premios`), Verificador de Equidad (`#/equidad`) y `docs/BACKEND_REQUISITOS.md` | ✅ **Implementada y verificada** (268/268 tests, QA Fase 6 58/58, `dist/` 0,59 MB) |
| **Fase 7 — QA final y entrega** | Regresión integral (6 runners CDP), auditoría móvil Slow 4G, WCAG AA/S-06, `package.json` (`qa:*`) y `docs/ENTREGA_FINAL.md` | ✅ **Completada y verificada (v1.0)** |
| **M1–M5 — Endurecimiento, rebalanceo (`D-36..D-40`) y v1.1** | Limpieza raíz, harness `320×568` + `page-audit.mjs` (`D-40`), rebalanceo Mines/Towers/Derby (`D-36 M2`, `D-37`), lobby juegos primero + cosméticos/16 rivales/`DEMO_REWARDS` (`D-38`, `D-39`) y sync docs (`M5`) | ✅ **Completada y verificada (v1.1 · 285/285 tests · 31/31 sim)** |

---

## 2. Mapa completo del repositorio

```text
c:\Users\Admin\Desktop\MINI JUEGOS\
├── index.html                                  # Entrada HTML (lang="es-VE", no-referrer, carga src/app/main.js)
├── package.json                                # Scripts npm y única dependencia: vite 8.3.8
├── vite.config.js                              # base: './', target: 'es2022', assetsInlineLimit: 4096, outDir: 'dist'
├── PLAN_MAESTRO.md                             # Plan maestro, bitácora y registro de decisiones D-01..D-40
├── GUIA.MD                                     # Este manual técnico y de continuidad
├── REGLAS.MD                                   # Constitución operativa, ética, visual, UX y técnica
├── dist/                                       # Build de producción generado por Vite (~0,61 MB)
│
├── src/
│   ├── rules/                                  # CAPA 1: Reglas puras y matemáticas (SIN DOM, fuente única de números)
│   │   ├── rng.js (+ .test.js)                 # PRNG xoshiro128** + SplitMix64 (BigInt) + FNV-1a 64-bit
│   │   ├── economy.js (+ .test.js)             # Saldos, recarga, entradas, estrellas, XP, rangos, racha, misiones, FEATURE_UNLOCKS
│   │   ├── levels.js (+ .test.js)              # Tablas de los 3 juegos (30 Mines, 25 Towers, 30 Derby) y pacingProblems()
│   │   ├── mines.js / mines-result.js / mines-practice.js (+ tests)
│   │   ├── towers.js / towers-result.js / towers-practice.js (+ tests)
│   │   ├── derby.js / derby-players.js / derby-result.js / derby-practice.js (+ tests)
│   │   └── ranking.js / rewards.js / fairness.js (+ tests) # Ranking semanal simulado, Premios Demo y Verificador de Equidad
│   │
│   ├── platform/                               # CAPA 2: Estado, persistencia y fachada de plataforma (SIN DOM)
│   │   ├── README.md                           # Especificación oficial del contrato de juegos (mount/unmount/ctx)
│   │   ├── platform.js                         # Fachada principal, createGameContext() y coordinación de eventos
│   │   ├── store.js (+ .test.js) / state.js    # Persistencia localStorage (esquema v2, migraciones, saneado, fallback RAM)
│   │   ├── events.js                           # Bus de eventos desacoplado
│   │   ├── wallet.js / progression.js          # Billetera (floor + tope), recarga bullpen, XP/niveles/rangos
│   │   ├── features.js (+ .test.js)            # Desbloqueo progresivo (D-25) y ofertas de perfil (D-29)
│   │   ├── streak.js / missions.js             # Racha 7 días (anti-retroceso reloj, comodín) y misiones diarias/semanal
│   │   ├── session.js / pause.js               # Recordatorio de sesión (15/30/60 min) y pausa voluntaria (24h/7d)
│   │   ├── settings.js / profile.js            # Ajustes de audio/accesibilidad y validación de apodo
│   │   ├── universe.js / clock.js / config.js  # Equipos/avatares, día local, URLs configurables y clave storage
│   │   ├── platform.js                         # Fachada principal (`platform.cosmetics` D-39), `createGameContext()` y coordinación de eventos
│   │   ├── games.js                            # Registro de catálogo de juegos y carga dinámica (`load`)
│   │   └── testkit.js + *.test.js              # Utilidades y suites (`game-contract`, `fase6`, `m1-regressions`, `m3-regressions`, etc.)
│   │
│   ├── app/                                    # CAPA 3: Interfaz de usuario, router, audio y juegos jugables
│   │   ├── main.js                             # Bootstrap, topbar, pila de pantallas, celebraciones, listeners globales
│   │   ├── router.js                           # Hash router (#/lobby, #/perfil, #/ajustes, #/ranking, #/premios, #/equidad, #/juego/<id>)
│   │   ├── app-extra.css                       # Ajustes CSS complementarios de la app
│   │   ├── audio/synth.js (+ .test.js)         # Sintetizador WebAudio parametrizable compartido (buses, recetas, vibrato)
│   │   ├── ui/                                 # dom.js (h, patch, section), modal.js, fx.js, avatar.js, icons.js, profile-form.js
│   │   ├── screens/                            # gate.js, lobby.js, profile.js, settings.js, game.js, ranking.js, rewards.js, fairness.js, fase6.css, common.js
│   │   └── games/
│   │       ├── shared/                         # game-shell.css, sha256.js (+ test), utils.js (+ test)
│   │       ├── zona-de-strike/                 # index.js, logic.js (+ test), zds.css
│   │       ├── subida-al-palco/                # index.js, logic.js (+ test), sfx.js, sap.css
│   │       └── derby-de-jonrones/              # index.js, logic.js (+ test), renderer.js (Canvas 2D), sfx.js, ddj.css
│   │
│   ├── styles/                                 # fonts.css, tokens.css, components.css, app.css
│   └── assets/                                 # fonts/ (.woff2), icons/ (16 SVG), img/ (PNG), zona-de-strike/ (17), subida-al-palco/ (30), derby-de-jonrones/ (11), fase6/ (4 SVG)
│
├── prototypes/                                 # Prototipos desechables en gris (NO importados por la plataforma)
│   ├── zona-de-strike/                         # Histórico Fase 3 (BRIEF.md, index.html, main.js, style.css, qa/play.mjs)
│   └── derby-de-jonrones/                      # Histórico Fase 5 aprobado en D-36 (BRIEF.md, Canvas 2D main.js, qa/qa.mjs)
│
├── tools/
│   ├── sim/                                    # Simuladores Monte Carlo deterministas (run-all.mjs, sim-*.mjs, lib.mjs, out/)
│   └── qa/                                     # QA CDP sin dependencias (cdp.mjs, page-audit.mjs, run.mjs, zona-de-strike.mjs, subida-al-palco.mjs, derby-de-jonrones.mjs, fase6.mjs, fase7-release.mjs, out/)
│
├── docs/                                       # GDD.md, CONTEXTO_AGENTES.md, BACKEND_REQUISITOS.md, ENTREGA_FINAL.md, balance/BALANCE.md, features/*/design.md
├── design/                                     # ui-kit/ (tokens.css, CONTRASTE.md, equipos.json), mockups/, verificar-recursos.mjs, assets fuente
├── LOGOS/                                      # Referencia oficial SOLO LECTURA (PARLEY LOGO.png, PARLEY LOGO ISO.png)
└── .claude/                                    # 10 skills de diseño/ingeniería (game-docs, level-design, game-feel, etc.)
```

---

## 3. Entorno local y comandos esenciales

### Requisitos y nota para Windows PowerShell
- **Node.js** ≥ 20 (probado con `v26.13.1`) y **Google Chrome** instalado en `C:\Program Files\Google\Chrome\Application\chrome.exe` (o ruta en `CHROME_PATH`) para los scripts de QA CDP.
- **Nota Windows PowerShell:** Si la política de ejecución bloquea `npm.ps1` (`PSSecurityException`), usar **`npm.cmd`** o invocar **`node`** directamente como se indica abajo.

### Comandos verificados

| Tarea | Comando estándar | Alternativa directa (sin `npm.ps1`) | Notas |
|---|---|---|---|
| Servidor de desarrollo | `npm.cmd run dev` | `node ./node_modules/vite/bin/vite.js` | Sirve en `http://127.0.0.1:5173/` (expone `window.__mjDev` en modo dev) |
| Build de producción | `npm.cmd run build` | `node ./node_modules/vite/bin/vite.js build` | Genera `dist/` (~125 ms, 138 módulos, ~**0,61 MB** `< 2,5 MB`, code-splitting por juego) |
| Previsualizar build | `npm.cmd run preview` | `node ./node_modules/vite/bin/vite.js preview` | Sirve `dist/` en `http://127.0.0.1:4173/` |
| Suite de tests unitarios | `npm.cmd test` | `node --test src/` | **285/285 tests** en ~0,8 s (sin navegador, sin dependencias) |
| Simulación de balance | `npm.cmd run sim` | `node tools/sim/run-all.mjs` | Corre 100.000 rondas/nivel y regenera `tools/sim/out/{results.json,tables.md}` (**31/31 OK**, SHA-256 `bf166eda…`) |
| Simulación rápida (solo lectura) | — | `node tools/sim/run-all.mjs --rounds=20000 --players=200 --no-write` | Verifica balance y tolerancias (±0,5 pp) sin sobrescribir archivos |
| QA navegador (Plataforma) | `npm.cmd run qa:plataforma` | `node tools/qa/run.mjs` | Requiere `dist/`. Incluye `320×568` y `#/perfil` con `profile === null` (0 fallos, 0 externas) |
| QA navegador (Zona de Strike) | `npm.cmd run qa:zds` | `node tools/qa/zona-de-strike.mjs` | Puerto `4181` / CDP `9341`. **335/335 checks**, práctica, cobro, ponche (D-36 en N1/N2), recarga y teclado |
| QA navegador (Subida al Palco) | `npm.cmd run qa:sap` | `node tools/qa/subida-al-palco.mjs` | Puerto `4182` / CDP `9342`. **502/502 checks**, 4 viewports (incl. 375×667), práctica, cobro (D-36 en T1/T2) y recarga |
| QA navegador (Derby de Jonrones) | `npm.cmd run qa:derby` | `node tools/qa/derby-de-jonrones.mjs` | Puerto `4183` / CDP `9343`, salida `tools/qa/out/ddj/`. **70/70 checks**, 4 outs (`D-37`), 0 scroll en `360×740`/`375×667`/`1280×800` |
| QA navegador (Fase 6: Ranking, Premios y Equidad) | `npm.cmd run qa:fase6` | `node tools/qa/fase6.mjs` | Puerto `4184` / CDP `9344`, salida `tools/qa/out/fase6/`. **86/86 checks**, 16 rivales, `DEMO_REWARDS` con confirmación y verificación SHA-256 |
| Auditoría final de entrega (Fase 7) | `npm.cmd run qa:release` | `node tools/qa/fase7-release.mjs` | Puerto `4185` / CDP `9345`, salida `tools/qa/out/fase7/release-audit.json`. **18/18 checks**, inventario `dist/` + Slow 4G/4× CPU |
| Verificación de recursos de diseño | `npm.cmd run verify:assets` | `node design/verificar-recursos.mjs` | Valida referencias locales y contraste del UI kit y juegos (`762/762`, 0 rotas) |
| Prototipo Derby de Jonrones | — | Servir raíz con Vite (`dev`) y abrir `/prototypes/derby-de-jonrones/` | Tecla `D` abre HUD de depuración; QA en `prototypes/derby-de-jonrones/qa/qa.mjs` |

---

## 4. Arquitectura técnica y flujo de trabajo

### 4.1 Separación estricta de 3 capas
1. **`src/rules/` (Lógica pura):** Sin DOM, sin `localStorage`, sin `Date.now()` ni `Math.random()`. Contiene el PRNG, todas las fórmulas exactas (usando aritmética entera/`floor`), las tablas de niveles y los parámetros de economía. Ninguna otra capa debe duplicar cifras.
2. **`src/platform/` (Estado y reglas de negocio):** Orquesta `store.js`, `wallet.js`, `progression.js`, `streak.js`, `missions.js`, `features.js`, `session.js` y `pause.js` mediante `platform.js`. Toda mutación pasa por `act()` → `housekeep()` → actualización inmutable del borrador → `refreshFeatures()` → emisión en `bus` (`state:changed` y eventos específicos).
3. **`src/app/` (Presentación y juegos):** Escucha `platform.bus`, consulta `platform.view()` y pinta el DOM. Los juegos no acceden nunca al `store` interno: operan exclusivamente a través del objeto `ctx` entregado por `platform.createGameContext()`.

### 4.2 Contrato de juegos (`src/platform/README.md`)
Cada juego es un módulo ES cargado de forma diferida (`load: () => import(...)` en `src/platform/games.js`) que exporta:

```js
export default {
  id: 'nombre-del-juego',
  mount(el, ctx) { /* construye la UI dentro de `el` y conecta listeners */ },
  unmount() { /* limpia listeners, timers, rAF, AudioContext y DOM */ },
};
```

- **Ciclo de vida de una ronda:** `ctx.wallet.chargeEntry(cost)` → `ctx.round.start()` → juego → `ctx.wallet.payout(n)` → `ctx.xp.add(n)` → `ctx.missions.track(evento, n)` → `ctx.progress.completeLevel({ level, stars })` (si superó) → `ctx.round.end()`.
- **Recuperación tras recarga:** si el juego restaura una ronda en curso desde `localStorage`, llama a `ctx.round.resume()` (oculta el saldo en la cabecera y bloquea recarga gratis sin volver a cobrar ni duplicar contadores).
- **Práctica guiada:** gratuita, separada de las reglas con fichas; no llama a `chargeEntry`, `round.start`, `round.resume` ni `round.end`.
- **Pausa voluntaria:** `src/app/screens/game.js` bloquea automáticamente el montaje del juego si `v.pause.active` es `true`.

### 4.3 Determinismo, persistencia y verificabilidad
- **PRNG (`src/rules/rng.js`):** `xoshiro128**` (32 bits, rápido y exacto entre motores JS) sembrado con `SplitMix64` (BigInt). Las semillas hijas se derivan con `childSeed(seed, label)` sin interferencia entre flujos.
- **Guardado de ronda (DG-02):** en lugar de guardar el tablero/torre resuelto, se persiste únicamente `{ seed, commit, taps/picks, cashed, ... }`. Al recargar, `replay(record)` regenera exactamente el mismo tablero o torre desde `src/rules/`.
- **Huella verificable:** `sha256Hex` / `sha256HexSync` en `src/app/games/shared/sha256.js` genera el compromiso SHA-256 de la semilla antes de revelar resultados.
- **Persistencia de plataforma (`src/platform/state.js`):** clave `parley-mini-juegos`, `SCHEMA_VERSION = 2`. Todo dato leído pasa por `sanitizeState()` (tolera JSON corrupto o manipulado) y si `localStorage` falla, `store.js` degrada de forma transparente a memoria.

### 4.4 UI, accesibilidad, CSS y audio
- **DOM seguro (`src/app/ui/dom.js`):** `h()` inserta cadenas como `TextNode` (prohibido `innerHTML` con datos de usuario). `patch()` preserva el foco de teclado mediante `data-fk`. `section()` evita repintados innecesarios comparando snapshots JSON.
- **Accesibilidad:** `aria-live="polite"` para anuncios (`announce()`), gestión de foco en cambios de pantalla y modales (`modal.js`), soporte de `Esc` para volver al lobby, clases globales `reducir-movimiento` y `reducir-destellos` en `<html>` (`fx.js`).
- **Estilos:** `tokens.css` (paleta oficial + derivados con contraste verificado) → `components.css` → `app.css` → `app-extra.css` + CSS específico por juego.
- **Audio:** `AudioContext` solo se instancia tras el primer gesto del usuario (`unlock()`), respeta `muteAll` y la curva de volumen por bus (`ui`, `sfx`, `crowd`), y se cierra en `dispose()`.

---

## 5. Manual paso a paso para desarrollar nuevas funcionalidades o juegos

1. **Diseño y validación normativa:** Revisar `PLAN_MAESTRO.md`, `REGLAS.MD` y `docs/features/<feature>/design.md`. Si hay una decisión de diseño/producto nueva, registrarla como `D-XX` antes de codificar.
2. **Reglas puras en `src/rules/`:**
   - Implementar la lógica determinista (usando `rng.js`, `economy.js` y `levels.js`) y su modo práctica separado si aplica.
   - Escribir tests exhaustivos `*.test.js` cubriendo matemática, límites, reproducibilidad por semilla y validaciones.
   - Ejecutar `node --test src/` y verificar 100 % en verde.
3. **Validación matemática y de balance (`tools/sim/`):**
   - Si se alteran niveles, pagos o economía, ejecutar `node tools/sim/run-all.mjs` (o `--no-write` en pruebas rápidas) y confirmar que todos los checks pasan dentro de `±0,5 pp`.
   - Actualizar `docs/balance/BALANCE.md` con las tablas generadas en `tools/sim/out/tables.md`.
4. **Prototipo en gris (cuando aplique):**
   - Construir en `prototypes/<id>/` importando únicamente `src/rules/`, con `BRIEF.md` (criterios KEEP/KILL/RETUNE). No importar nada de `prototypes/` desde `src/`.
   - Esperar aprobación explícita del Director antes de pasar a producción.
5. **Implementación de producción en `src/app/games/<id>/`:**
   - Separar módulos: `logic.js` (+ `logic.test.js`), render/UI (`renderer.js` si usa Canvas + `index.js`), recetas de audio (`sfx.js`) y estilos dedicados.
   - Cumplir el contrato `{ id, mount, unmount }`, las reglas de simplicidad (máx. 2 datos en juego, solo enteros en UI principal, práctica guiada con Gumersindo) y el guardado/recuperación de ronda.
   - Registrar `load: () => import('../app/games/<id>/index.js')` en `src/platform/games.js`.
6. **Build y QA automatizado en Chrome headless (CDP):**
   - Ejecutar `node ./node_modules/vite/bin/vite.js build` y `node --test src/`.
   - Crear/actualizar runner en `tools/qa/<id>.mjs` (puerto libre propio) validando viewports `360×740`, `375×667`, `768×1024`, `1920×1080`, 0 errores de consola, 0 peticiones externas, contraste ≥ 4,5:1, targets ≥ 44 px, teclado y cuentas exactas contra `src/rules/`.
   - Re-ejecutar `tools/qa/run.mjs` para verificar no-regresión de la plataforma.
7. **Cierre y sincronización documental:**
   - Actualizar `PLAN_MAESTRO.md` (checklist de fase y bitácora), `docs/GDD.md`, `docs/CONTEXTO_AGENTES.md`, `docs/features/<feature>/design.md` y este `GUIA.MD`.

---

## 6. Plan de continuidad técnica, tecnológica y digital (Qué hacer a continuación)

Hoja de ruta ordenada por dependencias lógicas para llevar el proyecto a entrega final:

### Etapa A — Sincronización documental ✅ Completada
Sincronizados `PLAN_MAESTRO.md`, `docs/GDD.md`, `docs/CONTEXTO_AGENTES.md`, `docs/features/derby-de-jonrones/design.md` y `docs/balance/BALANCE.md` con D-29..D-36 (`check_docs.py --strict`: 0 errors, 0 warnings).

### Etapa B — Saneamiento técnico previo a Fase 5 ✅ Completada
1. Extraído `src/app/games/shared/` (`sha256.js`, `utils.js`, `game-shell.css`); `subida-al-palco` y `derby-de-jonrones` tienen **0 imports cruzados** hacia otros juegos.
2. Unificado `createSynth()` en `src/app/audio/synth.js` (con `buses`, `recipes` y `vibrato`); `subida-al-palco/sfx.js` y `derby-de-jonrones/sfx.js` delegan en él.
3. Consolidada la salida de `tools/qa/run.mjs` en `tools/qa/out/plataforma` (eliminado `qa-out/` duplicado en raíz) y actualizados comentarios/textos de `game.js` y `settings.js`.

### Etapa C — Fase 5: Producción de **Derby de Jonrones** ✅ Completada (D-36)
1. Prototipo aprobado por el Director (`D-36`).
2. Implementados `src/rules/derby-{practice,result}.js` (+ tests), `src/app/games/derby-de-jonrones/{logic.js,renderer.js,sfx.js,index.js,ddj.css}` (JS + Canvas 2D sin Phaser) y 11 SVGs en `src/assets/derby-de-jonrones/` (6,83 KB).
3. Activado `load` en `src/platform/games.js` (3/3 juegos activos), creado `tools/qa/derby-de-jonrones.mjs` y verificado con **254/254 tests**, `dist/` **0,54 MB** y **54/54 checks** de QA CDP sin scroll ni errores.

### Etapa D — Fase 6: Premios demo, ranking semanal, verificación y spec de backend ✅ Completada
1. Implementadas reglas puras `src/rules/{ranking,rewards,fairness}.js` (+ tests) y su integración en `src/platform/` (`rewards.redeemed`, `history` de 10 rondas verificables, `ranking.board()`, `rewards.*`, `fairness.*`).
2. Construidas las pantallas `#/ranking` (`ranking.js`), `#/premios` (`rewards.js`) y `#/equidad` (`fairness.js`) con `fase6.css` y 4 SVGs en `src/assets/fase6/` (3,57 KB), sustituyendo todos los placeholders "Muy pronto" en lobby y Ajustes, con registro automático de rondas verificables en los 3 juegos.
3. Redactada la especificación técnica de backend futuro en `docs/BACKEND_REQUISITOS.md` y validado todo con **268/268 tests**, `dist/` **0,59 MB**, `tools/qa/fase6.mjs` (**58/58**) y `tools/qa/run.mjs` (0 fallos).

### Etapa E — Fase 7: QA final, rendimiento y entrega ✅ Completada (v1.0)
1. Añadidos scripts de entrega en `package.json` (`verify:assets`, `qa:plataforma`, `qa:zds`, `qa:sap`, `qa:derby`, `qa:fase6`, `qa:release`) y auditoría móvil `tools/qa/fase7-release.mjs` (`tools/qa/out/fase7/release-audit.json`).
2. Ejecutada regresión integral completa con **0 fallos**: `268/268` tests, `28/28` simulador (huella `b06ec706…`), `762/762` recursos locales, 6/6 runners CDP (`run.mjs`, `zds` 335/335, `sap` 502/502, `derby` 54/54, `fase6` 58/58, `fase7-release` 18/18), `dist/` **0,59 MB** (`235,8 KB` gzip, `< 2,50 MB`), rendimiento móvil Slow 4G + 4× CPU (`FCP`/`LCP` 1.060 ms, `CLS` 0,0387) y auditoría WCAG AA/seguridad/marca/S-06 aprobada.
3. Redactado informe final de entrega y guía de despliegue estático en **`docs/ENTREGA_FINAL.md`**. Para pasar a premios reales, seguir la hoja de ruta M1–M4 de **`docs/BACKEND_REQUISITOS.md`** y cerrar los 5 bloqueantes de **`REGLAS.MD §8`**.

### Etapa F — Endurecimiento, rebalanceo (`D-36..D-40`) y entrega v1.1 (M1–M5) ✅ Completada
1. **M1 (QA + BUG-01..19):** eliminado `zona-de-strike-sesion-20261126-1003.json` de raíz (`BUG-19`), endurecido `tools/qa/page-audit.mjs` con `internalOverflow`, `overlaps`, `collapsedText`, `320×568` y verificación de `#/perfil` con `profile === null`.
2. **M2 (Balance `D-36..D-39`):** meta asegurada solo en N1/T1 (`hasSecuredTarget`), cero metas de 1 paso (`goalPicks/goalFloor ≥ 2`), `FREE_FIRST_ATTEMPT.derby = false`, Derby a 4 outs con tope 2× entrada y ventanas `76→44 ms`, `DERBY_COSMETICS`, ranking unificado a 16 rivales y `DEMO_REWARDS` (`1.500–20.000`). Simulación **31/31 OK** (huella `bf166eda…`).
3. **M3–M4 (UX & pulido móvil):** lobby juegos primero con entrada directa + botón *"Mapa"*, cosméticos en `#/perfil`/Canvas 2D, modal de confirmación en `#/premios`, ajuste `320×568` / `375×667` en SAP, tabla Derby y pancarta responsiva compartida en `game-shell.css`.
4. **M5 (Docs Sync & 6 Puertas):** documentación sincronizada (v1.1 / v1.4 Balance), `285/285` tests, `31/31` sim, `verify:assets`, `check_docs.py` y 6/6 runners CDP con 0 fallos.

---

## 7. Deuda técnica conocida, riesgos y bloqueantes pre-lanzamiento real

### Deuda técnica en código
- **Monolitos de UI en juegos previos:** `zona-de-strike/index.js` (923 líneas) y `subida-al-palco/index.js` (1039 líneas) mantienen estado mutable a nivel de módulo y concentran vistas/modales/HUD (ya evitado en `derby-de-jonrones/`, que separa `logic.js`, `renderer.js`, `sfx.js` e `index.js`).
- **Pendientes menores de plataforma/UI:** revisar saldo duplicado en vista de Resultados, superposición del título del recordatorio sobre `✕`, campo `game` en `DAILY_MISSIONS`, limpieza de la palabra `"trampa"` en la maqueta legada `design/mockups/subida-al-palco.html`, y decidir visibilidad definitiva de sliders de Música/Narrador (actualmente ocultos en `settings.js` mediante `HIDDEN_BUSES`).
- **Configuración pendiente:** `CONFIG.URL_JUEGO_RESPONSABLE` en `src/platform/config.js` sigue con el marcador `'{URL_JUEGO_RESPONSABLE}'` (actualmente abre modal interno de ayuda).

### Riesgos y bloqueantes antes de pasar a premios reales (fuera de alcance demo)
- **Seguridad e integridad (bloqueante para premios reales):** la ejecución actual es 100 % cliente (`localStorage` y PRNG local). Antes de ofrecer premios con valor real es obligatorio migrar RNG (*commit-reveal*), billetera, ranking y validación de rondas a servidor.
- **Legal y marca:** validación legal de términos y juego responsable, entrega de la URL oficial de juego responsable, registro/revisión de nombres del universo Liga Estelar Parley y obtención de logos vectoriales (SVG/AI/EPS) de Parley.
- **Decisiones futuras aplazadas:** umbral de estrellas para tramos/estadios (hoy 1★ abre el siguiente, `D-32`) y modo libre de Zona de Strike (`D-27`). *(Nota: `"días seguidos"` vs. `"racha"` y `FREE_FIRST_ATTEMPT.derby = false` quedaron cerrados en v1.1/M2–M5.)*
