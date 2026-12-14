# REGLAS.MD — Constitución Operativa, Normativa y de Estilo

**Proyecto:** Mini Juegos con Grandes Premios (Parley.com.ve)  
**Rol destinatario:** Encargado del Proyecto (dirección técnica, diseño, producto y QA)  
**Vigencia:** Decisiones **D-01 a D-35** · Ver [`GUIA.MD`](GUIA.MD) para el manual práctico y el plan de continuidad.

> Este documento reúne las reglas vinculantes del proyecto. Ninguna entrega se aprueba si viola una norma aquí establecida.

---

## 1. Jerarquía de fuentes de verdad

Ante cualquier contradicción entre documentos, código o maquetas, prevalece el siguiente orden estricto:

1. **Decisiones aprobadas más recientes (`D-XX`)** en [`PLAN_MAESTRO.md`](PLAN_MAESTRO.md) §1 (vigentes: **D-01 a D-35**). Una decisión posterior sustituye a cualquier texto anterior (por ejemplo, **D-35** sustituye a **D-09** para el Derby).
2. **Código de reglas puras (`src/rules/`)** para **todos** los números, probabilidades, multiplicadores, entradas, pagos, curvas de XP y tablas de niveles.
3. **[`docs/balance/BALANCE.md`](docs/balance/BALANCE.md)** como documentación única de esos números (D-17). Si difiere de `src/rules/`, manda `src/rules/` y `BALANCE.md` debe regenerarse vía simulación (`node tools/sim/run-all.mjs`).
4. **[`REGLAS.MD`](REGLAS.MD)** (este archivo) y **[`GUIA.MD`](GUIA.MD)** como síntesis vigente y reconciliada.
5. **Notas de diseño (`docs/features/*/design.md`) y `docs/GDD.md`**: deben mantenerse alineadas; si presentan desfases respecto a `D-29..D-35`, **mandan las decisiones `D-XX`**.
6. **Maquetas y arte en `design/`**: referencia visual. Las maquetas de Fase 1 (`design/mockups/`) son legadas y no prevalecen sobre `D-21..D-35` ni sobre producción.

### Resolución explícita de desfases vigentes
- **Motor del Derby de Jonrones:** **JS + Canvas 2D sin Phaser** (**D-35**). Ignorar las menciones a Phaser 4.2 en `PLAN_MAESTRO.md §7–§8` y `docs/GDD.md`, así como las skills `.claude/skills/phaser-*`.
- **Apodo y avatar (primera visita):** se solicitan **después de la 1.ª ronda** (se puede saltar) o al aparecer el ranking (**D-29**), nunca antes del primer juego como indicaba el flujo antiguo de `docs/GDD.md`.
- **Oferta principal de Parley:** aparece **solo en el pie del lobby tras la 1.ª ronda**, nunca dentro de un juego ni en Resultados (**DG-06**, **D-29**).
- **Pago de estrellas nuevas:** la recompensa fija de una estrella nueva **se paga aunque la ronda termine en ponche o ujier** (**D-29**, **D-31**). Las fichas acumuladas de la ronda solo se ganan al cobrar (o al limpiar el tablero / llegar al palco).
- **Práctica guiada y "fichas de práctica":** en los 3 juegos sustituye al primer intento gratis del N1 (**D-22**, **D-31**, **D-35**); muestra *"fichas de práctica"* (cifra del N1, que no se paga, **D-29**). `BALANCE.md` debe actualizarse a v1.4 cuando el Derby pase a producción para retirar `FREE_FIRST_ATTEMPT.derby`.
- **Desbloqueo de niveles y estadios:** cada nivel/torre superado (1★) abre el siguiente, incluido un estadio nuevo; no se exige total de estrellas mientras no haya decisión nueva (**D-32**).
- **Subida al Palco en pantalla:** torre completa a la vista **sin scroll** (piso activo grande de 52 px, resto compacto no interactivo, sin miniatura lateral) y lobby de primera visita con un solo botón principal (**D-33**).
- **Derby de Jonrones:** anillo de *timing* siempre activo, **sin calibración** en esta entrega, 2 datos en pantalla, milisegundos/puntaje/racha solo en *"Ver detalle"*, guía **Gumersindo** (**D-35**).

---

## 2. Reglas de producto, negocio y juego responsable

### Modelo gratuito y premios (D-01, D-08, D-10, D-13)
- **100 % gratis:** nunca se apuesta dinero real ni saldo de Parley dentro de los mini juegos.
- **Moneda virtual ("Fichas Parley", D-07):** se usa para pagar la entrada por ronda (incluida Revancha), cosméticos y canje simulado. **Jamás** se compran con dinero, ni se venden, transfieren o convierten en dinero real.
- **Recarga gratis "del bullpen":** si el saldo baja de la entrada más cara (`< 100` → repone a `300`), se ofrece gratis y sin espera, cuantas veces haga falta, para que nadie quede bloqueado. Nunca aparece en mitad de una ronda.
- **Etapa actual ("PREMIO DEMO", D-08):** todos los premios son ficticios y deben llevar la etiqueta visible **"PREMIO DEMO"** junto con el texto *"Premio de demostración. No se entrega y no tiene valor comercial"*. Se obtienen solo por ranking semanal simulado o canje simulado; **no hay sorteos**.
- **Micrositio independiente (D-10):** no se modifica `parley.com.ve`. Sin login de Parley ni servidor en esta etapa: todo vive en perfil local (`localStorage`).

### Ética y juego limpio — Línea roja (PLAN_MAESTRO §3, DG-02..DG-06)
- **Probabilidades fijas y publicadas por nivel:** siempre accesibles a un toque en **"ℹ Probabilidades"**.
- **Cero manipulación:** ningún módulo lee el historial, la racha, el saldo ni el tiempo de juego para alterar probabilidades, lanzamientos, tableros o rivales.
- **Rivales simulados honestos (DG-03):** etiquetados como **"SIMULADO"**, con curvas fijas sembradas al inicio de la semana; nunca reaccionan al progreso del jugador.
- **Sin casi-premios (*near-miss*, DG-05):** prohibido mostrar *"¡casi!"*, *"estuviste a una"* o animaciones de ruleta/carrusel en sobres o juegos de azar. En el Derby (habilidad pura), el error de *timing* sí se informa en *"Ver detalle"* porque es feedback deportivo útil.
- **Sin presión ni FOMO (S-15):** cero temporizadores de turno, cero cuentas regresivas de urgencia, cero *"solo hoy"*, cero *"recupera lo perdido"*.
- **Transparencia y persistencia de ronda (DG-02):** al terminar cada ronda de azar se revelan todas las posiciones (ponches o ujieres). Recargar la página reanuda exactamente la misma ronda con la misma semilla; nunca genera un tablero/torre nuevo.
- **Conversión responsable (DG-06, D-29):** el enlace a la oferta principal de Parley vive **exclusivamente** en el pie del lobby (tras la 1.ª ronda); jamás en Resultados, tras una derrota ni dentro de un juego.

### Juego responsable (siempre activo desde el primer segundo)
- **Aviso +18 obligatorio** al entrar (respuesta guardada localmente; con "No", pantalla de salida bloqueante).
- **Recordatorio de sesión** configurable (desactivado, 15, 30 [defecto] o 60 min); solo aparece **al terminar una ronda**, nunca la interrumpe, y los botones *"Tomar un descanso"* y *"Seguir jugando"* tienen igual peso visual.
- **Pausa voluntaria** (24 horas o 7 días): irreversible hasta su vencimiento; bloquea los juegos pero conserva acceso a Ajustes/Perfil; borrar progreso **no** elimina una pausa activa.
- **Autoexclusión del ranking** y **enlace de ayuda** (`CONFIG.URL_JUEGO_RESPONSABLE`, hoy modal interno hasta recibir URL oficial) siempre visibles en pie del lobby y Ajustes.
- **Sin notificaciones *push*** en esta etapa.

---

## 3. Reglas de universo, tono y vocabulario

### Universo "Liga Estelar Parley" (D-11, D-16)
- **100 % ficticio:** cero referencias a equipos, colores, logos, mascotas, estadios, ciudades sede o peloteros de la LVBP, MLB u otras ligas reales. Ante la mínima duda, se cambia el nombre.
- **Entidades aprobadas (`docs/features/universo/design.md`, `design/ui-kit/equipos.json`):** 8 equipos de fauna criolla (*Cocuyos, Cachicamos, Morrocoyes, Guacamayas, Toninas, Báquiros, Paraulatas, Picures*), 5 estadios (*La Cotufera, Parque El Cocal, Brisas del Llano, Diamante de la Neblina, Gran Estadio Constelación*) y 30 lanzadores.
- **Personajes oficiales:** Tano *"La Voz"* Vozarrón (narrador), Don Severo Chapita (umpire) y **Gumersindo** (ujier de Subida al Palco y guía de práctica en los **3 juegos**, D-22/D-31/D-35). Sus frases siempre van en **texto**, nunca en audio/voz (D-27).
- **Tono de voz:** venezolano (`es-VE`), cercano, alegre y celebratorio. Se ríe del momento, **nunca** del jugador ni de grupos, regiones, política o apariencia.

### Léxico obligatorio en interfaz principal (S-06)
En la **interfaz principal** (lobby, mapa, tarjeta de nivel, juego, mensajes de evento y vista inicial de Resultados) rigen estas sustituciones obligatorias. La capa de detalle (*"ℹ Probabilidades"*, *"Ver detalle"*, *"Verificar ronda"*, Perfil, Ajustes) puede usar términos técnicos, salvo los de presión/dinero real que están prohibidos en **toda** la app:

| Prohibido en UI principal | Usar en su lugar | Alcance de prohibición |
|---|---|---|
| `apuesta`, `apostar`, `apostador`, `dinero real` | **jugar**, **entrada**, **Fichas Parley** | **Toda la app** |
| `¡casi!`, `estuviste a una`, `por poco` (en azar) | *(nada)* | **Toda la app** (en juegos de azar) |
| `recupera`, `desquite`, `última oportunidad`, `solo hoy`, `apúrate` | *(nada)* (`Revancha` sí está permitida) | **Toda la app** |
| `mina`, `trampa` | **ponche** (Zona de Strike), **ujier** (Subida al Palco) | UI principal (corregir `trampa` en maqueta legada) |
| `multiplicador`, `×1,50` | **premio** (*"Si cobras ahora: X fichas"*) | UI principal (vive en *"ℹ Probabilidades"*) |
| `probabilidad`, `porcentaje`, `chance`, `%` | *(nada; única excepción: botón **"ℹ Probabilidades"**)* | UI principal |
| `ganancia`, `pago`, `retorno`, `RTP`, `ventaja de la casa` | **premio**, **fichas** | UI principal |
| `intento` | **ronda** | UI principal |
| `XP`, `experiencia`, `rango` | **nivel de jugador** o el nombre del rango (*"Bate de Barrio"*) | UI principal (cifras de XP solo en Perfil) |
| `tramo` | solo el nombre del tramo (*"Doble A"*) | UI principal |
| `racha de aciertos`, `racha de jonrones` | *(celebración: "¡Dos seguidos!", sin contador en pantalla)* | UI principal |
| `semilla`, `hash`, `huella`, `RNG`, `commit-reveal`, `provably fair` | **"Ronda verificable"**, **"Verificar ronda"** | UI principal |
| `factor`, `fórmula`, `combinaciones` | *(nada; vive en "ℹ Probabilidades")* | UI principal |

- **Resolución de ambigüedad `"racha"` vs `"días seguidos"`:** mientras el Director no resuelva formalmente la consulta de `docs/features/simplicidad/design.md`, en textos orientados al jugador de la interfaz principal usar **"días seguidos"** (*"Llevas 2 días seguidos"*) para evitar jerga de casino, y reservar `"racha"` solo para documentación técnica o etiquetas internas si ya está en uso consistente con D-25.
- **Formato numérico:** números grandes con punto de miles (`1.234`), nunca abreviados (`1K`).

---

## 4. Reglas de simplicidad y UX (D-21, S-01 a S-15)

Todo juego y pantalla de la plataforma debe cumplir de forma verificable:

1. **Límite de datos en pantalla (S-01, S-03, S-04):**
   - **Durante la ronda:** máximo **2 datos** visibles y **sin mostrar el saldo** en cabecera:
     - *Zona de Strike:* `"Si cobras ahora: X fichas"` + barra `"k de meta pelotas"`.
     - *Subida al Palco:* `"Si cobras ahora: X fichas"` + `"Piso p de meta"` (palco brilla con trofeo, sin cifra, D-31).
     - *Derby de Jonrones:* outs restantes (pelotas que se tachan) + `"j de meta jonrones"` (D-35).
   - **Tarjeta del nivel:** ≤ 3 datos y ≤ 3 líneas de texto.
   - **Resultados (vista inicial):** ≤ 3 datos (qué pasó, premio/estrellas y siguiente paso). El resto va a *"Ver detalle"*.
2. **Solo enteros en UI principal (S-05):** 0 decimales, 0 `%`, 0 `×`. Todo dato técnico vive a un toque en **"ℹ Probabilidades"** o **"Ver detalle"** (S-12, S-13).
3. **Un solo botón principal por pantalla (S-08, DG-09, D-33):**
   - Representa siempre el siguiente paso obvio (≤ 3 palabras + costo si cobra).
   - En la primera visita al lobby, **solo** un juego lleva botón principal (*"¡A jugar!"*); los demás, secundario (*"Jugar"*).
   - En Resultados: *"Siguiente nivel/torre/lanzador"* (o *"Siguiente estadio"* en torre jefe) si se superó; *"Revancha · X fichas"* si no. Si hay sobres del Derby, primero *"Abrir sobre"* (apertura directa, sin ruleta, D-35).
   - Cuando el paso obvio es tocar el tablero/puesto/batear, **no** hay botón principal.
4. **Cero scroll en el área de juego (D-33):** a `360×740` y `375×667`, el tablero 5×5 o la torre completa (piso activo de 52 px + pisos compactos no botones), los 2 datos y el botón Cobrar deben verse completos sin desplazarse.
5. **Práctica guiada obligatoria y honesta (S-10, D-22, D-31, D-35):**
   - Gratis, sin fichas/XP/estrellas, con aviso fijo antes de empezar indicando la ayuda real (3 toques seguros en Mines; 2 pisos seguros en Towers; 3 lanzamientos lentos sin outs en Derby).
   - Máximo **3 indicaciones** en texto de Gumersindo (≤ 12 palabras por frase, S-07).
6. **Primer toque rápido (S-09):** ≤ 15 s desde la entrada (incluyendo +18) y ≤ 3 frases antes de jugar.
7. **Desbloqueo progresivo del metajuego (S-14, D-25):** 1 función nueva por pantalla con 1 frase explicativa. Primera visita: solo fichas, mapa y estrellas; barra de nivel de jugador tras la 1.ª ronda con fichas; misiones al superar N3; racha al volver otro día; ranking y PREMIOS DEMO al llegar al N5.
8. **Una regla en una frase (S-11)** repetida idéntica en tarjeta, práctica y *"ℹ Probabilidades"*: *"Llega a la meta y pasas el nivel"* / *"Llega a la bandera y pasas la torre"* / *"Batea X jonrones antes de los 5 outs y pasas al lanzador"*.
9. **Sin calibraciones ni modos complejos innecesarios:** sin calibración de *timing* en Derby en esta entrega (anillo siempre activo, D-35) y modo libre de Zona de Strike aplazado (D-27).
10. **Mensajes de evento breves (S-02):** ≤ 1 cifra, se van solos en ≤ 2 s sin tapar el tablero ni frenar el siguiente toque (excepción: aviso de meta alcanzada, que permanece hasta el siguiente toque o cobro).

---

## 5. Reglas visuales, marca y accesibilidad (WCAG AA)

### Paleta oficial y tokens (`design/ui-kit/tokens.css`, `src/styles/tokens.css`)
- **Colores oficiales (no alterar sin aprobación del Director):**
  - `--parley-rojo: #E22426` · `--parley-rojo-sombra: #970A0B`
  - `--parley-amarillo: #F5E525`
  - `--parley-azul-noche: #00082C` · `--parley-azul-profundo: #010A30`
  - `--parley-azul-electrico: #2954C6` · `--parley-azul-web: #2C5CA2` · `--parley-azul-header: #244093`
  - `--parley-verde-cta: #53CC55`
  - `--blanco: #FFFFFF` · `--negro-contorno: #020100`
- **Derivados obligatorios de legibilidad:** `--panel-alto: #0D1F63`, `--texto-suave: #B9C6EE`, `--rojo-texto: #FF6B6D`, `--verde-texto: #6FE071`.
- **Colores de los 8 equipos:** usar exclusivamente los tokens `--equipo-*-1/2/texto` (`design/ui-kit/equipos.json`) para marcos/insignias/uniformes; nunca sustituyen la paleta Parley.

### Exclusiones de contraste obligatorias (`CONTRASTE.md`)
Mínimo WCAG AA: **≥ 4,5:1** en texto normal y **≥ 3:1** en texto grande (≥ 24 px o ≥ 18,7 px bold) y gráficos.
- **PROHIBIDO** usar `#E22426` como texto sobre `#00082C` (da 4,21:1) → usar `--rojo-texto` (`#FF6B6D`, 7,07:1).
- **PROHIBIDO** usar `#FFFFFF` sobre `#53CC55` (2,07:1) → el CTA verde lleva texto `#00082C` (9,46:1).
- **PROHIBIDO** usar `#FFFFFF` sobre `#F5E525` (1,30:1) → sobre amarillo usar `#00082C` o `#020100` (≥ 15:1).
- El brillo superior en botones rojos se limita al 22 % superior para no degradar el contraste del texto blanco.

### Tipografía, assets y accesibilidad
- **Fuentes (D-12):** **Lilita One** (títulos) y **Roboto** (cuerpo) alojadas localmente en `src/assets/fonts/` (`.woff2`). **Cero peticiones a Google Fonts ni CDNs externos** en producción.
- **`LOGOS/` es solo lectura:** nunca editar ni sobrescribir `LOGOS/PARLEY LOGO.png` ni `LOGOS/PARLEY LOGO ISO.png`.
- **Tamaños y tacto:** texto mínimo **16 px** en móvil y **18 px** en escritorio (`--fs-min: 1rem`); objetivos táctiles **≥ 44 px** (`--tap-min: 48px`; puestos activos 52 px); respetar `env(safe-area-inset-*)`.
- **No depender solo del color:** todo estado (pelota/ponche, libre/ujier, misiones, tramos, *timing*, etiquetas `SIMULADO` y `PREMIO DEMO`) debe diferenciarse por forma, ícono y texto.
- **Teclado y lector de pantalla:** navegación completa con `Tab`/`Shift+Tab`, flechas (`roving tabindex` en cuadrícula/pisos), `Enter`/`Espacio`, `C` (cobrar), `I` (probabilidades), `R` (revancha), `Esc` (cerrar/atrás); foco visible (`--anillo-foco`) y preservado (`data-fk`); anuncios de estado en regiones `aria-live`.
- **Movimiento y destellos:** respetar `prefers-reduced-motion` y las clases `html.reducir-movimiento` y `html.reducir-destellos`; máximo **3 destellos por segundo** en toda animación (WCAG 2.3.1).
- **Game feel (`game-feel`):** usar los 3 tiers (`small`, `medium`, `large`); **perder nunca supera `medium`** (no dramatizar derrotas para empujar Revancha).

---

## 6. Reglas de arquitectura y calidad técnica

### Separación estricta de capas
1. **`src/rules/` (motor matemático puro):** cero DOM, cero `window`/`localStorage`, cero estado global mutable, cero `Math.random()`. Única fuente de verdad de reglas y cifras.
2. **`src/platform/` (lógica de plataforma sin DOM):** estado persistido (`localStorage` esquema v2 con migración y fallback en memoria), billetera, progresión, racha, misiones, sesión, pausa, ajustes y contrato de juegos (`src/platform/README.md`).
3. **`src/app/` (UI, router, audio y juegos):** DOM imperativo con `h()`/`patch()` (`src/app/ui/dom.js`), pantallas y módulos de juegos registrados dinámicamente en `src/platform/games.js` con interfaz uniforme `{ id, mount(el, ctx), unmount() }`.

### Normas técnicas obligatorias
- **Cero dependencias de runtime:** `package.json` solo puede tener herramientas de desarrollo (`vite`). **Prohibido** instalar frameworks, librerías externas o Phaser (**D-35**).
- **Motor del Derby:** JS vanilla + **Canvas 2D** sin Phaser (**D-35**), modularizado desde el inicio en `logic.js`, `renderer.js`, `sfx.js` e `index.js`.
- **PRNG determinista y reproducibilidad:** usar exclusivamente `xoshiro128**` + `SplitMix64` (`src/rules/rng.js`) con flujos aislados (`childSeed`). Toda ronda en curso persiste `{ seed, acciones }` y se reconstruye mediante `replay()` desde `src/rules/`.
- **Aritmética entera exacta (B-09):** todos los pagos se calculan con fracciones enteras (`BigInt`) y truncado `floor` (`minesPayout`, `towersPayout`, etc.). Prohibido calcular pagos reales con redondeo flotante impreciso.
- **Seguridad DOM:** **cero `innerHTML`** con datos de usuario o interpolaciones dinámicas; usar exclusivamente `h()` / `textContent`.
- **Cero acoplamiento cruzado entre juegos:** ningún juego en `src/app/games/<juegoA>/` puede importar archivos de `src/app/games/<juegoB>/`. Toda utilidad, CSS base, `sha256`, storage o helpers de HUD compartidos deben vivir en **`src/app/games/shared/`** (deuda actual de `subida-al-palco` importando de `zona-de-strike` a resolver antes de Fase 5).
- **Audio 100 % sintetizado (D-27):** Web Audio API por código sin archivos de audio descargados ni voz; buses unificados vía `createSynth()` parametrizable en `src/app/audio/synth.js` (sin duplicar el sintetizador en cada juego).
- **Rendimiento y aislamiento:** bundle total de producción (`dist/`) **< 2,5 MB**, rutas relativas (`base: './'`), **0 peticiones externas** en runtime y **0 errores de consola**.
- **Convenciones de código:** ES Modules (`"type": "module"`, target `es2022`); identificadores/código en inglés; clases CSS y textos de interfaz en español (`es-VE`).
- **Aislamiento de prototipos:** `prototypes/` es desechable; `src/` **nunca** importa código de `prototypes/`.

---

## 7. Reglas de balance, pruebas, QA y documentación

### Comandos de verificación obligatorios
*(Nota Windows PowerShell: si `npm.ps1` está bloqueado por política de ejecución, usar `npm.cmd` o invocar `node` directamente.)*

| Cambio realizado | Verificación obligatoria | Criterio de aprobación |
|---|---|---|
| Cualquier cambio en `src/` | `node --test src/` | 100 % tests en verde (línea base actual: **237/237**) |
| Cambio en `src/rules/levels.js`, `economy.js` o reglas de juego | `node tools/sim/run-all.mjs` (`npm.cmd run sim`) | 100 % verificaciones OK (actual: **28/28**), huella SHA-256 reproducida en 2 corridas y actualizada en `docs/balance/BALANCE.md` |
| Cambio de build, assets o imports | `npm.cmd run build` (o `node ./node_modules/vite/bin/vite.js build`) | Compila sin errores, bundle `< 2,5 MB` |
| Cambio visual, de UI, CSS o flujo de juego | Runners CDP en `tools/qa/` (`run.mjs`, `zona-de-strike.mjs`, `subida-al-palco.mjs`, y futuro `derby-de-jonrones.mjs`) en `360×740`, `375×667`, `768×1024` y `1920×1080` | `failures: []`, 0 errores de consola, 0 peticiones externas, 0 scroll horizontal, contraste ≥ 4,5:1, targets ≥ 44 px |
| Cambio en arte o tokens en `design/` | `node design/verificar-recursos.mjs` y `contraste*.mjs` | 0 referencias rotas, 0 fallos WCAG |
| Cambio en documentación (`docs/`) | `python .claude/skills/game-docs/scripts/check_docs.py` | 0 errores |

### Obligación de sincronización documental al cerrar cada fase
Al cerrar una tarea o fase (y antes de presentarla al Director), es **obligatorio** sincronizar:
1. [`PLAN_MAESTRO.md`](PLAN_MAESTRO.md) (checkboxes de fase, decisiones `D-XX` y bitácora §12).
2. [`docs/GDD.md`](docs/GDD.md) y la ficha `docs/features/<juego>/design.md` correspondiente (retirando `[ASSUMPTION]` y preguntas cerradas).
3. [`docs/balance/BALANCE.md`](docs/balance/BALANCE.md) si cambió algún número o verificación.
4. [`docs/CONTEXTO_AGENTES.md`](docs/CONTEXTO_AGENTES.md), [`GUIA.MD`](GUIA.MD) y [`REGLAS.MD`](REGLAS.MD) si cambió arquitectura, stack, contrato o normas.
5. **Regla de no duplicación (`doc-rules.md`):** un hecho vive en un solo lugar; los demás documentos lo enlazan en lugar de copiar cifras.

---

## 8. Gobernanza, control de cambios y prohibiciones absolutas

### Protocolo operativo (PLAN_MAESTRO §0 y §8)
- **Ciclo LOOP:** Planificar/Asignar (con DoD y skills aplicables) → Construir → Verificar ejecutando pruebas reales (tests, sim, navegador) → Corregir si falla → Presentar al Director → Registrar aprobación.
- **Cómo registrar nuevas decisiones (`D-XX`):**
  - Se numeran secuencialmente en [`PLAN_MAESTRO.md`](PLAN_MAESTRO.md) §1 con fecha, texto exacto y fuente (Director / Co-Director).
  - Nunca se reutiliza ni borra un ID; si una decisión nueva reemplaza a una anterior, se indica explícitamente (*"cambia D-XX"*).
- **Qué requiere aprobación explícita del Director antes de ejecutarse:**
  - Iniciar una nueva fase o pasar de prototipo en gris a producción (por ejemplo, veredicto sobre `prototypes/derby-de-jonrones/` antes de producir Fase 5).
  - Cualquier decisión de negocio, marca, legal, premios, economía o reglas de juego limpio.
  - Instalar paquetes npm o skills nuevas en `.claude/skills/`.
  - Cambiar la paleta oficial, tipografía o modificar cualquier regla de `REGLAS.MD`.
- **Bloqueantes obligatorios antes de lanzar con premios reales (no negociables):**
  1. Migrar RNG (*commit-reveal* criptográfico `SHA-256`/`HMAC-SHA256`), saldos y antifraude a un **servidor propio**.
  2. Validación legal de bases promocionales por Parley.
  3. Reemplazar `{URL_JUEGO_RESPONSABLE}` por la URL oficial real.
  4. Búsqueda de marcas registradas para la *Liga Estelar Parley*, sus 8 equipos y mascotas.
  5. Incorporar versiones vectoriales (`SVG`/`AI`/`EPS`) de los logos de Parley.

### Lista de prohibiciones absolutas ("Nunca hacer")
- ❌ **Nunca** manipular en secreto probabilidades, secuencias de lanzamientos ni rivales del ranking según historial, racha, saldo o tiempo.
- ❌ **Nunca** vender Fichas Parley ni vincular dinero real o saldo de apuestas dentro de los mini juegos.
- ❌ **Nunca** incluir mensajes de casi-premio (*"¡casi!"*, ruletas falsas) ni tácticas de presión (temporizadores, FOMO, *"recupera lo perdido"*).
- ❌ **Nunca** mostrar el enlace a la oferta principal de Parley en Resultados, tras una derrota o dentro de un juego.
- ❌ **Nunca** usar nombres, colores, logos, equipos, estadios o peloteros reales (LVBP, MLB, etc.).
- ❌ **Nunca** escribir cifras de balance a mano en UI, maquetas o docs en lugar de derivarlas de `src/rules/`.
- ❌ **Nunca** usar `Math.random()` en lógica de juego ni punto flotante impreciso para calcular pagos.
- ❌ **Nunca** usar `innerHTML` con datos dinámicos/de usuario ni cargar recursos externos (CDNs, Google Fonts) en producción.
- ❌ **Nunca** acoplar directamente dos carpetas de juegos en `src/app/games/` ni importar desde `prototypes/` en `src/`.
- ❌ **Nunca** modificar ni sobrescribir los archivos originales de `LOGOS/`.
- ❌ **Nunca** dar una tarea por terminada sin ejecutar y comprobar los tests, la simulación (si aplica) y el QA de navegador.
- ❌ **Nunca** iniciar producción de una fase ni cambiar reglas de negocio/marca sin el "SÍ" expreso del Director.
