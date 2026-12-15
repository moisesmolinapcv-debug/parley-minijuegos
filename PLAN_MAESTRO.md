# PLAN MAESTRO — "MINI JUEGOS CON GRANDES PREMIOS"
### Parley.com.ve · Documento faro del proyecto

> **Este archivo manda.** Ninguna tarea se inicia si no está aquí, y ninguna se da por terminada si no cumple su "Definición de Hecho" (DoD).
> Cualquier cambio de este documento requiere la aprobación de los dos Co-Directores.

| Campo | Valor |
|---|---|
| Versión | v1.1 — entrega endurecida y rebalanceada (Fases 0–7 + M1–M5 · D-01 a D-40) |
| Fecha de creación | 2026-11-23 |
| Co-Directores | Director (cliente / Parley) · Claude (Co-Director técnico y creativo) |
| Estado global | ✅ **PROYECTO v1.1 VERIFICADO (Fases 0–7 + M1–M5)** · 285/285 tests · 31/31 sim (`bf166eda…`) · 6/6 runners CDP con 0 fallos · `dist/` 0,61 MB · Ver [`docs/ENTREGA_FINAL.md`](docs/ENTREGA_FINAL.md) |
| Carpeta del proyecto | `C:\Users\Admin\Desktop\MINI JUEGOS` |

---

## 0. Reglas de operación (no negociables)

1. **Sin cambios sin autorización.** Toda creación o modificación de archivos, código o assets requiere el "SÍ" explícito del Director. Una aprobación vale solo para la tarea aprobada.
2. **Ante la duda, preguntar.** No se asumen decisiones de negocio, marca, legales ni de premios. Las dudas van a la sección 11 (Preguntas abiertas).
3. **Trabajo en LOOP.** Los Departamentos (subagentes) construyen → el Co-Director revisa con checklist → si hay fallos, devuelve la tarea con instrucciones concretas → se repite hasta aprobar → se presenta al Director.
4. **Nada se da por hecho sin prueba.** Cada entregable se verifica ejecutándolo de verdad (navegador, tests y simulaciones), no solo leyendo el código.
5. **Las skills se usan siempre que apliquen** (sección 9). Cada tarea indica qué skills la gobiernan.
6. **Juego limpio (línea roja).** Ver la sección 3. Las probabilidades nunca se manipulan en secreto.

---

## 1. Decisiones aprobadas (registro)

| ID | Fecha | Decisión | Fuente |
|---|---|---|---|
| D-40 | 2026-12-15 | **Endurecimiento del QA CDP, soporte móvil `320×568` y sincronización documental (M1/M5):** `tools/qa/page-audit.mjs` incorpora detección real de `internalOverflow`, colisiones `overlaps` y texto colapsado `collapsedText`; los runners validan `320×568` y `#/perfil` con `profile === null` (0 errores de consola); se elimina `zona-de-strike-sesion-20261126-1003.json` de la raíz (BUG-19) y se sincroniza toda la documentación con código y simulación. | Director / Enjambre QA |
| D-39 | 2026-12-15 | **Cosméticos del Derby, ranking a 16 rivales y Premios Demo accesibles (M2–M4):** cosméticos propios del Derby (`DERBY_COSMETICS`, `platform.cosmetics` / `ctx.cosmetics` en `src/platform/platform.js`) desbloqueables en N6/N13/N21/N30 y sobres, equipables en `#/perfil` y renderizados en Canvas 2D; ranking semanal unificado a **16 rivales** (`RANKING.rivals = 16`, `SIMULATED_RIVALS`) con liquidación `rankingPayout` de podio `PREMIO DEMO`; catálogo `DEMO_REWARDS` reescalado (`1.500–20.000` fichas) con modal de confirmación previo al canje en `#/premios`. | Director / Rebalanceo M2–M4 |
| D-38 | 2026-12-15 | **Lobby centrado en los juegos, entrada directa y pulido UX (M3–M4):** en `#/lobby` las tarjetas de juego van primero con entrada directa al juego activo (`#/juego/<id>`) y botón secundario *"Mapa"* (`#/juego/<id>/mapa`); se retira `.a-responsable` redundante; modales limpios (`hasOpenModal()`); deduplicación de categoría/nombre en cosméticos de `#/perfil` y ajustes responsivos compartidos (`game-shell.css`, `sap.css`, `ddj.css`, incluido `320×568`). | Director / Revisión UX M3–M4 |
| D-37 | 2026-12-15 | **Rebalanceo de habilidad en Derby de Jonrones (cambia `D-15`):** rondas de **4 outs** (`OUTS_PER_ROUND = 4`), tope de premio **2,0 × entrada** por ronda (`derbyMaxPayoutMultiple: 2`), ventanas de punto dulce más exigentes (`76→44 ms`), variedad temprana (cambio N3, curva N8, slider N15, splitter N18), destello guía verde `showSweetSpotFlash` solo en Práctica y N1, y tasa N1 promedio ≈ 62,5 % (~17–26 s/ronda). | Director / Rebalanceo M2–M3 |
| D-36 (M2) | 2026-12-15 | **Rebalanceo de riesgo en Mines y Towers (cambia `D-24`, `D-26` y `D-31`; distinto de `D-36` del 2026-12-11):** la "meta asegurada" (`hasSecuredTarget`) aplica **solo en Nivel 1 / Torre 1**; desde N2/T2 es obligatorio cobrar en o sobre la meta para superar el nivel y conservar estrellas. Eliminadas metas de 1 toque/piso (`goalPicks ≥ 2`, `goalFloor ≥ 2`), recalibrados tramos con N1 `55–65 %` (63,33 % Mines / 56,25 % Towers) y entrada N1 de 30 fichas (`FREE_FIRST_ATTEMPT` en `false` en los 3 juegos). | Director / Rebalanceo M2 |
| D-36 | 2026-12-11 | **Prototipo de Derby de Jonrones aprobado y paso a producción (Fase 5):** se autoriza construir Derby de Jonrones completo en JS + Canvas 2D sin Phaser (`src/rules/derby-{practice,result}.js`, `src/app/games/derby-de-jonrones/{logic,renderer,sfx,index}.js`, `ddj.css`, 11 SVGs en `src/assets/derby-de-jonrones/`), conectado en `src/platform/games.js` y verificado con `tools/qa/derby-de-jonrones.mjs`. | Director |
| D-35 | 2026-11-27 | **Derby de Jonrones: alcance y simplicidad (D-21):**
- **Primero un prototipo en gris del *timing*** (skill `prototype-fast`) y el veredicto del Director; después, la producción.
- **Motor: JS + Canvas, sin Phaser** (cambia D-09 solo para el Derby). No se descarga nada y no suma peso.
- **Práctica guiada** como en D-22 y D-31: 3 lanzamientos lentos, sin fichas y sin outs, con el aviso "Práctica: lanzamientos lentos y sin fichas". La guía Gumersindo da 3 indicaciones en texto. Sustituye el primer intento gratis del N1.
- **Pantalla con 2 datos:** los outs que quedan (pelotas que se tachan) y "j de meta jonrones". El *timing* se indica con palabra y marca (Temprano, ¡Perfecto!, Tarde). Los milisegundos, el puntaje y la racha van en "Ver detalle".
- **Anillo de *timing* siempre activo** y sin calibración en esta entrega.
- **Resultados con el mismo patrón:** "Siguiente lanzador" o "Revancha". Si hay sobre, primero "Abrir sobre", que se abre de una vez, sin ruleta. |
| D-34 | 2026-11-27 | **Fase 4 aprobada:** Subida al Palco de producción, integrada en la plataforma. La Fase 5 (Derby de Jonrones) empieza solo con una orden expresa del Director. | Director |
| D-33 | 2026-11-27 | **Subida al Palco, ajustes tras la primera prueba del Director:**
- **Lobby:** en la primera visita solo Zona de Strike lleva el botón principal "¡A jugar!"; Subida al Palco, un botón secundario "Jugar" (S-08).
- **Torre completa a la vista, sin desplazarse,** en el juego y en Resultados. El piso activo se ve grande (puestos de 52 px, táctiles) y los demás pisos, que no se tocan, compactos. La miniatura lateral se retira porque la torre ya se ve entera. | Director |
| D-32 | 2026-11-26 | **Subida al Palco: alcance.** Se construye completo, en producción y **sin prototipo en gris** (como D-26): arte final, las 25 torres, práctica, ronda verificable, *juice* y audio sintetizado, integrado en la plataforma. **Desbloqueo:** cada torre superada (1★) abre la siguiente, también la del estadio nuevo. No se exige un total de estrellas para abrir estadio; queda pendiente junto con las estrellas por tramo de Zona de Strike. | Director |
| D-31 | 2026-11-26 | **Simplicidad de Subida al Palco (D-21):**
- **Meta asegurada y estrellas por alcance**, como en D-24 y D-26. La regla es "Llega a la bandera y pasas la torre". Las estrellas se quedan al alcanzar su piso. Las fichas solo se ganan al cobrar (o al llegar al palco).
- **Práctica guiada**, como en D-22: torre Fácil (4 puestos, 1 ujier) con la bandera en el piso 2. Los 2 primeros pisos siempre están libres, con un aviso honesto antes de empezar, y desde el piso 3 el azar es real. Es gratis, sin fichas, sin XP y sin estrellas. Al final se ven los ujieres. Sustituye el primer intento gratis del N1.
- **Gumersindo, con doble papel:** es el ujier y también el guía de la práctica (3 indicaciones en texto).
- **El palco brilla con un trofeo, sin cifra.** Su premio (con el tope por ronda) y su probabilidad van en "ℹ Probabilidades" (S-01, S-05).
- **Botón principal:** "Siguiente torre" al superar la torre y "Siguiente estadio" tras la torre jefe; en los demás casos, "Revancha". | Director |
| D-01 | 2026-11-23 | **Modalidad: SOLO GRATIS con premios promocionales.** No se apuesta saldo real dentro de los mini juegos. | Director |
| D-02 | 2026-11-23 | **Escalada de dificultad: niveles visibles + metajuego** (XP, rachas, misiones y ranking). El reto sube por nivel y el jugador ve las reglas. | Director |
| D-03 | 2026-11-23 | **Juegos de riesgo en cuadrícula: MINES + TOWERS**, con temática de béisbol. | Director |
| D-04 | 2026-11-23 | **Juego deportivo instant-win: DERBY DE JONRONES** (béisbol). | Director (brief inicial) |
| D-05 | 2026-11-23 | Se crea este Plan Maestro y se instalan las skills seleccionadas en `.claude/skills/`. | Director |
| D-06 | 2026-11-23 | **Marca:** mientras no haya Manual de Estilo, la referencia oficial son los logos de `LOGOS/` y la paleta de la sección 4. | Director |
| D-07 | 2026-11-23 | **Nombres** (delegados al Co-Director): **"Zona de Strike"** (Mines), **"Subida al Palco"** (Towers), **"Derby de Jonrones"** y moneda virtual **"Fichas Parley"**. | Co-Director, por delegación |
| D-08 | 2026-11-23 | **Premios inventados** (modo prueba). Todo premio se muestra con la etiqueta "PREMIO DEMO". Las bases legales no aplican en esta etapa. | Director |
| D-09 | 2026-11-23 | **Stack técnico aprobado** (sección 7): Vite + JS (ES Modules) para la plataforma, Mines y Towers; Phaser 4.2 para el Derby. | Director |
| D-10 | 2026-11-23 | **Integración:** micrositio independiente dentro de la web. **No se toca nada de parley.com.ve**; somos un ente aparte. Sin login de Parley por ahora: perfil local. | Director |
| D-11 | 2026-11-23 | **Nada de LVBP:** ni nombres, ni logos, ni colores de equipos. Equipos, peloteros y estadios son 100 % ficticios. | Director |
| D-12 | 2026-11-23 | **Tipografía** (delegada por D-06): títulos en **Lilita One** (Google Fonts, licencia OFL, alojada en el propio micrositio) y textos en **Roboto**, como la web. | Co-Director, se puede vetar |
| D-13 | 2026-11-23 | **Entrada en Fichas Parley por intento** en Zona de Strike y Subida al Palco (y en el Derby), con recarga gratis para que nadie quede sin jugar. Se rechaza DG-01 ("jugar nunca cuesta fichas"). | Director |
| D-14 | 2026-11-23 | **Subida al Palco N1 se queda en 75 %** de superación; no se añade un tramo Novato extra. | Director |
| D-15 | 2026-11-23 | **Derby de Jonrones: rondas de 5 outs** (antes 10), para rondas de unos 25–40 s. | Director |
| D-16 | 2026-11-23 | **Aprobados el universo** "Liga Estelar Parley" (8 equipos de fauna criolla, 5 estadios, 30 lanzadores) **y las reglas de juego limpio DG-02 a DG-06** del GDD: la ronda no cambia al recargar, los rivales del ranking no se adaptan, no hay "¡casi!" en los juegos de azar y la oferta de Parley solo aparece en el lobby. La 3★ de Zona de Strike es "triple de la meta" y no hay ayudas. | Director |
| D-30 | 2026-11-26 | **Fase 3 aprobada:** Zona de Strike de producción, integrado en la plataforma con el desbloqueo progresivo. La Fase 4 (Subida al Palco) empieza solo con una orden expresa del Director. | Director |
| D-29 | 2026-11-26 | **Detalles de Zona de Strike y del primer ingreso:**
- El premio fijo de una estrella nueva se paga aunque la ronda termine en ponche.
- En la práctica se muestran "fichas de práctica" (la cifra del N1, que no se paga).
- El apodo y el avatar se piden después de la 1.ª ronda (se puede saltar) o al aparecer el ranking.
- La oferta de Parley aparece en el lobby tras la 1.ª ronda, nunca dentro de un juego. | Director |
| D-28 | 2026-11-26 | **Ahorro de tokens en los subagentes** (sección 8.2): Sonnet construye y documenta, Haiku hace las comprobaciones mecánicas; menos departamentos y más enfocados; ficha de contexto corta (`docs/CONTEXTO_AGENTES.md`) y encargos con límites. | Director |
| D-27 | 2026-11-26 | **Alcance de la entrega completa de Zona de Strike.** Incluye el desbloqueo progresivo (D-25) en la plataforma. El **modo libre queda para después** porque añadiría números (D-21). **Audio sintetizado por código:** sin archivos descargados, y las frases de Gumersindo van como texto, no como voz. | Director |
| D-26 | 2026-11-26 | **Sin segundo prototipo en gris:** Zona de Strike se construye completo (producción). **Estrellas:** cada estrella que el jugador alcanza es suya; las fichas solo se ganan si cobra. | Director |
| D-25 | 2026-11-26 | **Metajuego con desbloqueo progresivo** (plataforma, todos los juegos). La primera vez solo se ven las fichas, el mapa de niveles y las estrellas. El resto aparece de a una función, con una frase que la explica: misiones al superar el N3, racha al volver un segundo día y ranking al llegar al N5. XP y rango van juntos en una sola barra de "nivel de jugador". | Director |
| D-24 | 2026-11-26 | **Meta asegurada** en Zona de Strike. Regla única: "llega a la meta y pasas el nivel". El nivel queda superado al llegar a la meta. Si el jugador sigue y sale ponche, pierde las fichas de esa ronda, pero no el nivel. No cambia ninguna probabilidad ni pago publicado. | Director |
| D-23 | 2026-11-26 | **Pantalla de juego con solo dos datos:** "Si cobras ahora: X fichas" y la barra de meta ("2 de 3 pelotas"). El multiplicador y la probabilidad pasan al botón "ℹ Probabilidades", siempre a un toque, lo que mantiene publicadas las probabilidades (sección 3). | Director |
| D-22 | 2026-11-26 | **Práctica guiada** como primera ronda de Zona de Strike: gratis, sin fichas, con 3 indicaciones de Gumersindo. Se avisa con claridad que en la práctica los 3 primeros toques siempre son pelota, y al final se muestra dónde estaba el ponche. No hay trampa oculta ni premio en juego. | Director |
| D-21 | 2026-11-26 | **Principio de simplicidad (vale para TODOS los mini juegos y la plataforma).** Hay que ser didácticos y tener un tutorial. Alguien que nunca ha jugado debe sumarse rápido, así que se reducen los números, multiplicadores, rachas y demás elementos a lo digerible. Las medidas concretas se aprueban aparte. | Director (playtest) |
| D-20 | 2026-11-26 | **Arranca la Fase 3 (Zona de Strike).** Primer paso: prototipo en gris (skill `prototype-fast`) en `prototypes/zona-de-strike/` para el veredicto del Director (mantener, ajustar o descartar) antes de la producción. | Director |
| D-19 | 2026-11-23 | **Fase 2 aprobada.** La Fase 3 queda **EN ESPERA** hasta una orden explícita del Director: no se inicia ningún trabajo de Zona de Strike. | Director |
| D-18 | 2026-11-23 | **Fase 1 aprobada. Fase 2 autorizada**, incluida la instalación de Vite por npm y la descarga de las fuentes Lilita One y Roboto. Se mantiene el orden del plan: el primer juego jugable llega en la Fase 3. | Director |
| D-17 | 2026-11-23 | **La única fuente de los números es `docs/balance/BALANCE.md`.** Las tablas de la sección 6 de este plan son el diseño original y no mandan. Las carpetas de features van en español (DG-07). | Co-Director |

---

## 2. Visión del producto

**Qué es:** una plataforma web (mobile-first) dentro del ecosistema Parley donde el usuario juega gratis tres mini juegos de béisbol, sube de nivel, cumple misiones y compite en rankings para ganar **premios promocionales de Parley**.

**Para qué (objetivo de negocio):** aumentar la **retención**, la **recurrencia** (visitas diarias) y el **hábito** de volver a Parley, y servir de puerta de entrada a la oferta principal (apuestas deportivas y casino).

**Pilares de diseño:**
1. **"Una ronda más"**: rondas de 5 a 30 segundos, reintento instantáneo y botón de "Revancha" siempre visible.
2. **Progreso que se ve**: barras de XP, estrellas por nivel, mapa de niveles y ranking.
3. **Béisbol venezolano**: lenguaje, humor y estética de estadio criollo ("¡Se fue, se fue, se fue!").
4. **Marca Parley al 100 %**: colores, logo y tono de la marca en cada pantalla.
5. **Ligero y rápido**: carga inicial menor de 2,5 MB, fluido en Android de gama media y con datos móviles limitados.

**KPIs objetivo** (a validar con el Director):

| KPI | Meta inicial [SUPUESTO] |
|---|---|
| Retención D1 / D7 / D30 | 35 % / 15 % / 6 % |
| Sesiones por usuario al día | ≥ 2 |
| Duración media de sesión | 6 a 10 min |
| % de jugadores que siguen la racha 3+ días | ≥ 25 % |
| Clic de mini juegos a la oferta principal de Parley | ≥ 8 % |

---

## 3. Marco ético y de cumplimiento (línea roja)

Parley opera con Licencia SUNAHIP N° 0001 y autorización de Casino Online CNC-OL-25-007. Proteger esa licencia y la confianza del usuario es requisito del producto.

**SÍ hacemos (retención honesta):**
- Dificultad que sube **por nivel, de forma visible**: más minas, menos casillas seguras, lanzadores más rápidos. El jugador siempre sabe a qué se enfrenta.
- Metajuego: XP, rachas diarias, misiones, colecciones y rankings semanales.
- Probabilidades **fijas y publicadas** por nivel. RNG verificable (*provably fair*) en Mines y Towers.
- Mostrar al final de la ronda dónde estaban las minas (transparencia estándar del género).

**NO hacemos:**
- ❌ Bajar en secreto las probabilidades según el historial, la racha o el tiempo de juego del usuario.
- ❌ "Casi-premios" fabricados (near-miss amañado) ni resultados predeterminados disfrazados de azar.
- ❌ Vender fichas o monedas del juego por dinero real. Si eso ocurre, el producto pasa a ser apuesta y cambia todo el marco legal.
- ❌ Ocultar las reglas de los premios.

**Juego responsable (mínimos):** aviso de entrada +18 (sin login de Parley por ahora, D-10), recordatorio de tiempo de sesión configurable, enlace a ayuda de juego responsable y opción de autoexclusión de rankings y notificaciones.

> ⚠️ Etapa actual: premios inventados con la etiqueta "PREMIO DEMO" (D-08). Antes de lanzar con premios reales, el área legal de Parley debe validar las bases de la promoción.

---

## 4. Identidad de marca (guía basada en los logos, D-06)

**Fuentes revisadas:** logos en `LOGOS/` y la web `https://parley.la/`.
**Instagram:** no accesible (perfil restringido a +18; requiere iniciar sesión).
**Manual de estilo oficial:** no disponible por ahora. La referencia son los logos (D-06).

### 4.1 Paleta (extraída de los logos oficiales y de la web)

| Token | HEX | Uso |
|---|---|---|
| `--parley-rojo` | `#E22426` | Color principal, logo, botones de acción primaria |
| `--parley-rojo-sombra` | `#970A0B` | Degradado inferior del rojo, estados *pressed* |
| `--parley-amarillo` | `#F5E525` | Acentos, ".com.ve", premios, multiplicadores, "¡JONRÓN!" |
| `--parley-azul-noche` | `#00082C` | Fondo base de la app |
| `--parley-azul-profundo` | `#010A30` | Fondos de tarjetas y paneles |
| `--parley-azul-electrico` | `#2954C6` | Brillos, *glow*, focos de estadio |
| `--parley-azul-web` | `#2C5CA2` | Navegación (header de parley.la) |
| `--parley-azul-header` | `#244093` | Degradado del header |
| `--parley-verde-cta` | `#53CC55` | CTA de registro y conversión (como en la web) |
| `--blanco` / `--negro-contorno` | `#FFFFFF` / `#020100` | Contorno grueso estilo logo, textos |

### 4.2 Estilo visual
- **Look:** "estadio de noche". Fondo azul noche con degradado y *glow* azul eléctrico (como el isotipo), letras gruesas rojas con **contorno blanco y negro** (como el logotipo).
- **Tipografía (D-12):** títulos en **Lilita One** (display gruesa y redondeada, cercana al logotipo, licencia OFL) y textos en **Roboto** (como parley.la). Ambas alojadas en el micrositio, sin depender de CDNs externos.
- **Universo ficticio (D-11):** liga, equipos, peloteros y estadios inventados. Cero referencias a la LVBP.
- **Tono de voz:** venezolano, cercano y celebratorio ("¡Épale!", "¡La sacaste del parque!", "¡Te poncharon, pana! ¿Revancha?").

### 4.3 Problemas detectados en los assets
- ✅ `PARLEY LOGO.png` fue reemplazado por una versión con transparencia real (1080×617). El contenido visible ocupa aproximadamente x=96–982 e y=166–426, así que el kit usa una copia recortada; el original no se toca. Sigue siendo deseable un vector (SVG/AI/EPS) para pantallas grandes.
- `PARLEY LOGO ISO.png` (512×512) está bien como ícono o *favicon*, pero para pantallas grandes conviene tener el vector.

---

## 5. Arquitectura de la plataforma

### 5.1 Pantallas
1. **Lobby "Mini Juegos con Grandes Premios"**: perfil (avatar, nivel global, XP), saldo de fichas, racha diaria, misiones del día, acceso a los 3 juegos, ranking semanal y premios.
2. **Mapa de niveles** por juego (estilo "temporada": de Novato a Grandes Ligas).
3. **Pantalla de juego** (HUD común: fichas, nivel, multiplicador, botón Cobrar y botón Revancha).
4. **Resultados** (estrellas, XP ganada, progreso de misiones y CTA a Revancha o al siguiente nivel).
5. **Ranking** semanal por juego y global.
6. **Premios** (catálogo, bases y cómo canjear).
7. **Ajustes** (sonido, reducir animaciones y destellos, recordatorio de tiempo, +18 y juego responsable).

### 5.2 Economía virtual (solo gratis; nombres según D-07)
- **Fichas Parley** (D-07): moneda del juego, **no se compra con dinero**. Se obtienen con el bono diario, las misiones, la racha y la subida de nivel.
- **XP**: sube el nivel global del jugador (de Novato a Leyenda) y desbloquea niveles, avatares y marcos.
- **Estrellas**: de 1 a 3 por nivel superado. Desbloquean el siguiente tramo del mapa.
- **Puntos de ranking**: ganancias de fichas de la semana. El Top N gana premios promocionales.
- **Racha diaria**: días 1 a 7 con recompensa creciente. El día 7 trae un cofre especial. Si se rompe, vuelve al día 1 (con un "comodín de racha" ganable).

### 5.3 Sistemas de retención (comunes a los 3 juegos)

| Sistema | Gancho psicológico | Prioridad |
|---|---|---|
| Bono diario + racha 7 días | Hábito y aversión a perder la racha | P0 |
| Misiones diarias (3) y semanales (1) | Metas cortas y claras | P0 |
| Mapa de niveles con estrellas | Progreso visible y completismo | P0 |
| Botón "Revancha" instantáneo | Sensación de revancha y "una más" | P0 |
| Ranking semanal con premios | Competencia social y estatus | P0 |
| Colección de "cromos" de peloteros genéricos | Coleccionismo | P1 |
| Eventos de temporada (temporada invernal, Navidad, Clásico de fin de año; sin marcas reales, D-11) | Novedad y urgencia | P1 |
| Recompensa de regreso tras 3 días o más sin jugar | Recuperar al que se fue | P1 |

---

## 6. Los tres juegos (diseño inicial)

> ⚠️ **D-17:** los números definitivos viven en [`docs/balance/BALANCE.md`](docs/balance/BALANCE.md) y el diseño detallado en [`docs/GDD.md`](docs/GDD.md). Las tablas de abajo son la propuesta original. Cambios conocidos:
> - Las metas altas de Mines (×15–×100) pasaron a las estrellas, porque en un juego limpio P(meta) = 0,97 ÷ multiplicador.
> - El Derby usa 5 outs (D-15).
> - Hay entrada en fichas por intento (D-13).

### 6.1 JUEGO 1 — MINES de béisbol: **"ZONA DE STRIKE"** (D-07)
- **Mecánica:** cuadrícula de 5×5. Debajo de cada casilla hay una **pelota** (segura, sube el multiplicador) o un **ponche** (pierdes la ronda). Puedes **cobrar** cuando quieras.
- **Multiplicador:** con *n* casillas, *m* ponches y *k* aciertos → `M = factor × C(n,k) / C(n−m,k)`. El `factor` regula la economía de fichas.
- **Progresión por niveles (visible):**

| Tramo | Niveles | Ponches | Meta para superar el nivel |
|---|---|---|---|
| Novato | 1–5 | 1–2 | Destapar 3–5 pelotas y cobrar |
| Doble A | 6–12 | 3–5 | Llegar a un multiplicador ×2 a ×4 |
| Triple A | 13–20 | 6–10 | Llegar a un multiplicador ×5 a ×12 |
| Grandes Ligas | 21–30 | 11–20 | Llegar a un multiplicador ×15 a ×100 |

- **Estrellas:** 1★ por superar el nivel, 2★ por superar el objetivo ×1,5 y 3★ por hacerlo sin usar ayudas.
- **Modo libre** (sin niveles): el jugador elige de 1 a 24 ponches, como en el género clásico.

### 6.2 JUEGO 2 — TOWERS de béisbol: **"SUBIDA AL PALCO"** (D-07)
- **Mecánica:** torre de 8 a 10 pisos (graderías del estadio). En cada piso eliges una casilla. Si es segura, subes y crece el multiplicador; si no, caes. Puedes cobrar en cualquier piso.
- **Dificultad por tramo:**

| Tramo | Casillas por piso | Trampas por piso | Prob. de pasar un piso |
|---|---|---|---|
| Fácil | 4 | 1 | 75 % |
| Medio | 3 | 1 | 66,7 % |
| Difícil | 2 | 1 | 50 % |
| Experto | 3 | 2 | 33,3 % |
| Maestro | 4 | 3 | 25 % |

- **Campaña:** cada "estadio" (ficticio, D-11) es un mundo de 5 torres. Las torres de cada estadio van subiendo de tramo y la última es la "torre jefe" del estadio.
- **Gancho:** la cima siempre se ve con el premio (multiplicador máximo) brillando.

### 6.3 JUEGO 3 — DERBY DE JONRONES (instant-win de habilidad)
- **Mecánica:** llega el lanzamiento y el jugador **toca para batear**. El *timing* y la zona deciden: foul, rolata, elevado, hit o **¡JONRÓN!** (con distancia en pies).
- **Ronda:** 10 *outs* (todo lo que no sea jonrón cuenta como out). El puntaje es la suma de distancias más un bono por racha de jonrones.
- **Progresión por lanzador (visible):**

| Nivel | Lanzador | Velocidad | Lanzamientos | Ventana perfecta |
|---|---|---|---|---|
| 1–5 | Novato | 70–80 mph | Recta | 120 ms |
| 6–12 | Doble A | 80–88 mph | + Cambio de velocidad | 100 ms |
| 13–20 | Triple A | 88–94 mph | + Curva | 80 ms |
| 21–30 | Grandes Ligas | 94–101 mph | + Slider y splitter | 60 ms |

- **Instant-win:** al llegar a umbrales de puntaje se abre un **sobre sorpresa** (fichas, XP, cromos o boletos para el sorteo de premios), con probabilidades publicadas.
- **Por qué funciona:** es **habilidad**, así que la dificultad que sube es puramente deportiva y justa. Es el juego más "compartible" (distancia récord).

---

## 7. Stack técnico (✅ APROBADO — D-09)

| Capa | Propuesta | Motivo |
|---|---|---|
| Lobby, Mines y Towers | HTML + CSS + JavaScript (ES Modules) con **Vite** | Casillas accesibles en DOM, peso mínimo y carga instantánea |
| Derby de Jonrones | **JS + Canvas 2D** (sin Phaser, D-35; cambia D-09 solo para el Derby) | Animación, trayectoria y *timing* preciso sin sumar peso ni dependencias |
| Lógica de reglas | Módulos JS puros (sin motor), probados con `node --test` | Permite hacer simulaciones Monte Carlo y tests sin navegador |
| RNG | PRNG propio con semilla (SplitMix64/xoshiro) + *commit-reveal* | Resultados reproducibles y verificables |
| Persistencia (prototipo) | `localStorage` | Permite probar sin backend |
| Persistencia (producción) | Backend propio del micrositio (futuro, si hay premios reales) | Antifraude y premios reales |
| Audio | Web Audio API, buses Música/SFX/UI | Ver la skill `audio-design` |
| Despliegue | **Micrositio estático independiente** (D-10): build de Vite autocontenido, rutas relativas, sin dependencias ni cambios en parley.com.ve | Somos un ente aparte |

> ⚠️ **Antes de dar premios reales, el RNG y los saldos deben vivir en el servidor.** Un juego 100 % en el cliente se puede trampear.

---

## 8. Organigrama: Departamentos (subagentes)

| Departamento | Responsabilidad | Skills que lo rigen |
|---|---|---|
| **D1 · Diseño de Juego y Balance** | GDD, fichas de cada juego, curvas de dificultad, economía y simulaciones | `game-docs`, `level-design`, `procedural-gen` |
| **D2 · Arte y Marca** | UI kit Parley, íconos, sprites SVG, animaciones y cumplimiento del manual | `game-ui-ux`, `game-feel` |
| **D3 · Front-End Plataforma** | Lobby, metajuego, Mines y Towers | `game-ui-ux`, `game-feel`, `prototype-fast` |
| **D4 · Desarrollo Derby** | Derby de Jonrones en JS + Canvas 2D (sin Phaser, D-35) | `game-ui-ux`, `game-feel`, `prototype-fast` |
| **D5 · Audio** | Música de estadio, SFX, narrador y mezcla | `audio-design` |
| **D6 · QA y Verificación** | Tests, Monte Carlo de probabilidades, pruebas en navegador, responsive, rendimiento y accesibilidad | Todas (sección "Verify" de cada skill) |
| **Co-Dirección (Claude)** | Planifica, reparte, revisa, devuelve tareas y presenta al Director | `find-skills` (buscar skills nuevas si hacen falta) |

### 8.1 Protocolo LOOP por tarea
```
[Co-Dirección asigna tarea + DoD + skills]
        ↓
[Departamento construye]
        ↓
[Co-Dirección revisa: checklist DoD + prueba real en navegador/tests]
        ↓  ¿Pasa?
   NO → devolver con lista concreta de correcciones → (volver a construir)
   SÍ → presentar al Director → ¿Aprueba?
           NO → registrar cambios pedidos → (volver a construir)
           SÍ → marcar ✅ en este plan + registrar en la sección 12
```

### 8.2 Reglas de ahorro de tokens (D-28)
1. **Modelo:** **Sonnet** para construir y documentar (código, arte y documentos) y **Haiku** para las comprobaciones mecánicas (correr pruebas, contar o buscar). Opus solo con el permiso expreso del Director.
2. **Menos departamentos y más enfocados:** solo las tareas grandes van a un subagente, y nunca hay más de uno escribiendo a la vez salvo que haga falta. Lo pequeño (ajustes de documentos, correcciones puntuales, una cifra) lo hace el Co-Director directamente.
3. **Ficha de contexto:** los subagentes leen `docs/CONTEXTO_AGENTES.md` (1 página) en lugar del Plan, el GDD y BALANCE completos. Solo abren las secciones que su encargo nombra.
4. **Encargos con límites:** cada encargo lista los archivos que se pueden leer y escribir, prohíbe recorrer el proyecto entero y pide un informe de 15 líneas como máximo.
5. **Revisión del Co-Director:** se verifica con comandos (tests, simulación, verificadores) y con lecturas parciales, sin releer archivos completos que no hacen falta.

---

## 9. Skills instaladas (en `.claude/skills/`)

| Skill | Origen | Licencia | Uso principal en el proyecto |
|---|---|---|---|
| `game-feel` | gamedev-skills | Apache-2.0 | *Juice*: sacudidas, *pops*, explosión al cobrar, celebración del jonrón |
| `game-ui-ux` | gamedev-skills | Apache-2.0 | HUD, menús, *safe areas*, accesibilidad y pila de pantallas |
| `audio-design` | gamedev-skills | Apache-2.0 | Buses, volumen en dB y variación de SFX |
| `level-design` | gamedev-skills | Apache-2.0 | Curva de tensión en dientes de sierra y "enseñar antes de exigir" |
| `procedural-gen` | gamedev-skills | Apache-2.0 | RNG con semilla, tablas ponderadas y pruebas de semillas |
| `game-docs` | gamedev-skills | Apache-2.0 | GDD de una página + fichas por juego + verificador |
| `prototype-fast` | gamedev-skills | Apache-2.0 | Prototipo en gris de cada juego antes de la producción |
| `phaser-core` | gamedev-skills | Apache-2.0 | Instalada inicialmente para el Derby (en desuso tras D-35: JS + Canvas 2D sin Phaser) |
| `phaser-arcade-physics` | gamedev-skills | Apache-2.0 | Instalada inicialmente para el Derby (en desuso tras D-35: JS + Canvas 2D sin Phaser) |
| `find-skills` | vercel-labs | MIT | Buscar e instalar skills nuevas cuando haga falta (siempre con aprobación) |

- Las licencias y los *commits* de origen están en `.claude/skills/_licenses/`.
- Todas las skills fueron **leídas completas** antes de instalarlas. No se instaló configuración de otros agentes (`openai.yaml`).
- Hueco detectado: ninguna skill cubre la matemática de juegos de probabilidad ni la retención. D1 y D6 lo cubren con simulaciones propias.

---

## 10. Fases, entregables y Definición de Hecho

### FASE 0 — Fundación ✅
- [x] Revisar la marca (web y logos). Instagram bloqueado → resuelto por D-06.
- [x] Investigar el mercado de juegos de cuadrícula → Mines + Towers.
- [x] Descargar, leer e instalar las skills.
- [x] Redactar el Plan Maestro v0.1.
- [x] Respuestas del Director a P-01–P-09 → D-06 a D-12 (Plan v0.2).
- [x] Logo con transparencia (P-02).
- [x] **Luz verde del Director para iniciar la Fase 1** (2026-11-23).

### FASE 1 — Diseño (documentos) ✅ aprobada por el Director (D-18)
Departamentos asignados: **D1-Balance** (`src/rules/`, `tools/sim/`, `docs/balance/BALANCE.md`), **D1-Docs** (`docs/GDD.md`, `docs/features/`) y **D2-Arte** (`design/ui-kit/`, `design/mockups/`).
- [x] `docs/GDD.md` v0.2 + `docs/features/{zona-de-strike,subida-al-palco,derby-de-jonrones,metajuego,universo}/design.md`: 2 rondas, aceptado.
- [x] `docs/balance/BALANCE.md` v1.1 + `src/rules/` + `tools/sim/`: 2 rondas + adenda, aceptado (76/76 tests, 21/21 de la simulación, huella `dff36048…` reproducida por el Co-Director).
- [x] `design/ui-kit/` + `design/mockups/`: 3 rondas, aceptado (65 combinaciones de contraste sin fallos, 167 referencias sin roturas, cifras recalculadas por el Co-Director con `src/rules/`).
- **DoD de la Fase 1:** ✅ verificador de docs con 0 errores · ✅ curvas escalonadas (Mines 87,9 % → 19,9 %; Towers 75 % → 19,8 %; Derby promedio 98,8 % → 20,9 %) · ✅ aprobación del Director (2026-11-23).
- **DoD:** el verificador `check_docs.py` sale sin errores; la simulación confirma que la tasa de superación de cada nivel baja de forma escalonada (≈90 % en Novato → ≈15–25 % en Grandes Ligas [SUPUESTO]); el Director aprueba.

### FASE 2 — Plataforma base (Lobby + metajuego) ✅ aprobada por el Director (D-19)
Departamento asignado: **D3-Front-End**. Usa como base `design/ui-kit/` y `design/mockups/lobby.html`, las reglas de `src/rules/` y las especificaciones de `docs/features/metajuego/design.md`.
- [x] Proyecto Vite, estructura de carpetas y tokens de marca.
- [x] Aviso +18, primera vez, lobby, perfil, XP y rangos, fichas, racha, misiones, ajustes, pausa voluntaria y recordatorio de sesión (con persistencia local).
- [x] Contrato de juegos para las Fases 3–5 (`src/platform/README.md`).
- **DoD:** funciona en 360×740, 768×1024 y 1920×1080; sin errores en consola; texto mínimo de 16 px en móvil; contraste ≥ 4,5:1; tests de reglas del metajuego en verde.

### FASE 3 — Mines (Zona de Strike) ✅ aprobada por el Director (D-30)
Departamento asignado al prototipo: **D3-Proto** (`prototypes/zona-de-strike/`, desechable; la plataforma no lo importa).
- [x] Prototipo en gris (`prototype-fast`) en `prototypes/zona-de-strike/`, verificado por el Co-Director.
- [x] Veredicto del Director: **mantener el núcleo + reajustar la claridad** (RESULT en `prototypes/zona-de-strike/BRIEF.md`; nace D-21).
- [x] Medidas de simplicidad y tutorial aprobadas por el Director (D-22 a D-25).
- [x] Autorización del Director: se construye completo, sin segundo prototipo en gris (D-26, D-27).
- [x] Producción: niveles 1–30, práctica guiada, ronda verificable, *juice* y audio sintetizado, integrado en la plataforma con el desbloqueo progresivo (el modo libre se aplaza, D-27).
- [x] Prueba y veredicto del Director sobre la producción: **aprobado** (D-30).
- **DoD:** tests de multiplicadores exactos; Monte Carlo coincide con la teoría (±0,5 %); se juega con mouse, táctil y teclado; 60 fps en Android de gama media (emulado); revisión de marca aprobada.

### FASE 4 — Towers (Subida al Palco) ✅ aprobada por el Director (D-34)
- [x] Dudas de simplicidad y alcance cerradas por el Director (D-31, D-32): producción completa sin prototipo.
- [x] Ola 1: D1-Balance (`towers-result.js`, `towers-practice.js`, BALANCE v1.3) y D2-Arte (30 SVG y maqueta), verificados por el Co-Director.
- [x] Ola 2: D3-Juego. Las 25 torres, la práctica guiada, la ronda verificable, el *juice* y el audio sintetizado, integrados en la plataforma.
- [x] Ajustes tras la prueba del Director (D-33): la torre completa a la vista y el lobby con un solo botón principal.
- [x] Prueba y veredicto del Director: **aprobado** (D-34).
- **DoD (como la Fase 3):** tests de multiplicadores exactos; Monte Carlo = teoría (±0,5 pp); mouse, táctil y teclado; QA de navegador sin fallos a 360/375/768/1920.

### FASE 5 — Derby de Jonrones ✅ implementada y verificada (D-36)
- [x] Prototipo en gris del *timing* del bateo en `prototypes/derby-de-jonrones/` aprobado por el Director (D-36).
- [x] Reglas puras de práctica y liquidación: `src/rules/derby-practice.js` y `src/rules/derby-result.js` (+ tests).
- [x] Producción modular en JS + Canvas 2D sin Phaser: `src/app/games/derby-de-jonrones/{logic.js,renderer.js,sfx.js,index.js,ddj.css}` y 11 SVGs en `src/assets/derby-de-jonrones/` (6,83 KB), conectados en `src/platform/games.js` (los 3 juegos activos).
- [x] Verificación: `node --test src/` **254/254** en verde, build limpio (`dist/` = **0,54 MB** `< 2,5 MB`), QA CDP `tools/qa/derby-de-jonrones.mjs` **54/54** (`failures: []` en `360×740`, `375×667` y `1280×800`).
- **DoD:** prueba de humo en navegador sin errores; ventanas de *timing* medidas; un jugador nuevo conecta un jonrón en menos de 30 s en el Nivel 1; listo para cierre y paso a **Fase 6**.

### FASE 6 — Integración de premios, ranking y juego responsable ✅ implementada y verificada
- [x] Reglas puras y plataforma: `src/rules/{ranking,rewards,fairness}.js` (+ tests) y extensión en `src/platform/{state,wallet,features,platform}.js` (`ranking.board()`, `rewards.{catalog,redeemed,redeem}()`, `fairness.{recent,record}()`, historial de últimas 10 rondas verificables registrado por los 3 juegos).
- [x] Pantallas UI y assets: `src/app/screens/{ranking,rewards,fairness}.js`, `src/app/screens/fase6.css`, 4 SVGs en `src/assets/fase6/` (3,57 KB), rutas `#/ranking`, `#/premios`, `#/equidad` integradas en lobby y Ajustes (sin placeholders "Muy pronto").
- [x] Documento de requisitos de backend futuro: [`docs/BACKEND_REQUISITOS.md`](docs/BACKEND_REQUISITOS.md) (RNG *commit-reveal* compatible con `xoshiro128**`, ledger autoritativo, API REST, juego responsable en servidor y plan de migración M1–M4).
- [x] Verificación: `node --test src/` **268/268** en verde, build limpio (`dist/` = **0,59 MB** `< 2,5 MB`), QA CDP `tools/qa/fase6.mjs` **58/58** (`failures: []` en `360×740`, `375×667` y `1280×800`) y `tools/qa/run.mjs` sin regresiones.

### FASE 7 — QA final y entrega ✅ completada y verificada (v1.0)
- [x] Scripts de entrega en `package.json` (`verify:assets`, `qa:plataforma`, `qa:zds`, `qa:sap`, `qa:derby`, `qa:fase6`, `qa:release`) y auditoría de release móvil `tools/qa/fase7-release.mjs` (`tools/qa/out/fase7/release-audit.json`).
- [x] Regresión integral con **0 fallos**: `268/268` tests (`node --test src/`), `28/28` simulador de balance (huella `b06ec706…`), `762/762` recursos locales (`0` rotas), los 6 runners CDP (`run.mjs`, `zona-de-strike.mjs` 335/335, `subida-al-palco.mjs` 502/502, `derby-de-jonrones.mjs` 54/54, `fase6.mjs` 58/58, `fase7-release.mjs` 18/18), `dist/` **0,59 MB** (`235,8 KB` gzip, `< 2,50 MB`), rendimiento móvil Slow 4G + 4× CPU (`FCP`/`LCP` 1.060 ms, `CLS` 0,0387), WCAG AA, seguridad DOM y vocabulario S-06 verificados.
- [x] Informe final de entrega y guía de despliegue estático: [`docs/ENTREGA_FINAL.md`](docs/ENTREGA_FINAL.md) (con checklist de 5 bloqueantes pre-premios reales enlazado a [`docs/BACKEND_REQUISITOS.md`](docs/BACKEND_REQUISITOS.md)).
- **DoD del PROYECTO:** ✅ Fases 0–7 completadas y verificadas, preguntas operativas resueltas o registradas como bloqueantes explícitos para etapa de premios reales, listo para sello final del Director.

---

## 11. Preguntas abiertas (bloquean o condicionan fases)

| ID | Pregunta | Bloquea |
|---|---|---|
| P-01 | ✅ Cerrada → D-06 (se trabaja con los logos; el manual llegará más adelante). | — |
| P-02 | ✅ Cerrada. El Director reemplazó `LOGOS/PARLEY LOGO.png` por una versión transparente real (1080×617), verificada sobre azul noche (2026-11-23). | — |
| P-03 | ✅ Cerrada → D-07. | — |
| P-04 | ✅ Cerrada → D-07. | — |
| P-05 | ✅ Cerrada → D-12. | — |
| P-06 | ✅ Cerrada para la etapa de prueba → D-08. Se reabre antes de un lanzamiento real. | — |
| P-07 | ✅ Cerrada → D-09. | — |
| P-08 | ✅ Cerrada → D-10. Si en el futuro hay login de Parley o premios reales, se reabre (RNG en el servidor). | — |
| P-09 | ✅ Cerrada → D-11. | — |

---

## 12. Bitácora

| Fecha | Evento |
|---|---|
| 2026-11-23 | Arranque del proyecto. Revisión de la marca (parley.la + logos). Instagram restringido a +18. |
| 2026-11-23 | Investigación del mercado: Mines y Plinko/Crash dominan los "originals"; Towers aporta progresión visible. |
| 2026-11-23 | Decisiones D-01 a D-05 tomadas por el Director. |
| 2026-11-23 | 10 skills descargadas en una carpeta temporal aislada, leídas completas e instaladas en `.claude/skills/`. |
| 2026-11-23 | Detectado que `PARLEY LOGO.png` no tiene transparencia real. |
| 2026-11-23 | Plan Maestro v0.1 redactado; pendiente de aprobación. |
| 2026-11-23 | El Director responde P-01 a P-09 → decisiones D-06 a D-12. Plan v0.2. |
| 2026-11-23 | Logo transparente recibido (reemplazo de `PARLEY LOGO.png`), verificado sobre azul noche. P-02 cerrada. |
| 2026-11-23 | Luz verde para la Fase 1. Se lanzan en paralelo D1-Balance, D1-Docs y D2-Arte. |
| 2026-11-23 | **Ciclo, ronda 1:** D1-Docs entrega el GDD y 5 notas. D2-Arte entrega el kit y 4 maquetas, y se le devuelve con 4 correcciones (universo, códigos internos, Revancha, guante) que aplica y quedan verificadas. D1-Balance entrega reglas, simulación y BALANCE.md, verificados por el Co-Director. |
| 2026-11-23 | El Director decide D-13 a D-16. Se registra D-17. **Ciclo, ronda 2:** D1-Balance (Derby a 5 outs, abanicada, floor, sobres, rangos, rivales) y D1-Docs (aplicar las decisiones) en paralelo. D2 espera las cifras finales. |
| 2026-11-23 | Un corte por límite de uso detuvo a D1-Balance y D1-Docs; se reanudaron sin perder trabajo. |
| 2026-11-23 | **Ronda 2 aceptada** tras la verificación del Co-Director. D1-Docs: GDD v0.2, 0 errores en el verificador, sin términos retirados. D1-Balance: BALANCE.md v1.1, 76/76 tests, 21/21 de la simulación, huella `dff36048…` reproducida, Derby de 25–39 s por ronda. **Ronda 3:** D2 alinea las cifras con BALANCE.md. |
| 2026-11-23 | **Ronda 3 aceptada:** cifras de las maquetas recalculadas con `src/rules/` y coincidentes, guante redibujado y colores HEX de los 8 equipos. **Fase 1 terminada**, pendiente de la aprobación del Director. |
| 2026-11-23 | **Fase 1 aprobada** por el Director (D-18), que elige mantener el orden del plan (primer juego jugable en la Fase 3). El Co-Director instala Vite 8.3.8 (MIT, fijado, 15 paquetes, 0 vulnerabilidades) y descarga Lilita One y Roboto (woff2 latino, 54 KB, con licencias OFL) en `src/assets/fonts/`. Se lanza **D3-Front-End** para la Fase 2. |
| 2026-11-23 | **Fase 2, ronda 1:** D3 entrega la plataforma (135/135 tests, `dist/` de 616 KB, QA en Chrome con todo en verde, 0 peticiones externas). El Co-Director lo verifica de forma independiente y devuelve 2 correcciones: orden del lobby en móvil (juegos antes que misiones) y peso del logo y el favicon. Aprueba congelar la racha durante la pausa y que borrar el perfil no quite la pausa. |
| 2026-11-23 | **Fase 2, ronda 2 aceptada:** juegos a 1,29 pantallas en móvil, logo + íconos de 407 KB → 43 KB, `dist/` de 252 KB. El Co-Director lo verificó de forma independiente (135/135 tests, QA 76/76, 0 peticiones externas, `LOGOS/` intacto). **Fase 2 terminada**, pendiente de que el Director la pruebe y la apruebe. |
| 2026-11-23 | **Fase 2 aprobada** por el Director (D-19). La Fase 3 queda en espera por instrucción expresa. |
| 2026-11-26 | El Director ordena **arrancar la Fase 3** (D-20). Se lanza D3-Proto para el prototipo en gris de Zona de Strike. |
| 2026-11-26 | **Prototipo en gris aceptado por el Co-Director** tras verificarlo de forma independiente: 135/135 tests, QA de 225 rondas con 2.302 comprobaciones y 0 fallos, multiplicadores y pagos exactos (363/363) y la plataforma intacta (build idéntico). Hallazgo: los pagos deben usar `minesPayout` (BigInt), porque el redondeo en coma flotante pagaría 1 ficha menos en algunos casos. **Esperando el veredicto del Director.** |
| 2026-11-26 | **Veredicto del Director sobre el prototipo:** quiso "una más", pero al principio no supo qué hacer y pide simplicidad y tutorial en todos los juegos (D-21). El Co-Director verifica la sesión (14/14 rondas exactas): 6 de los 10 ponches llegaron con la meta ya cumplida y sin cobrar, y jugó 12 de 14 rondas en el N1 porque, tras superarlo, el botón principal era "Revancha". Propuesta de simplificación presentada. |
| 2026-11-26 | El Director aprueba las 4 medidas: práctica guiada (D-22), pantalla con solo fichas y meta (D-23), meta asegurada (D-24) y desbloqueo progresivo del metajuego (D-25). **Falta la autorización para ejecutarlas.** |
| 2026-11-26 | El Director autoriza la producción completa de Zona de Strike sin segundo prototipo en gris (D-26) y fija el alcance (D-27): estrellas que se quedan al alcanzarlas, desbloqueo progresivo incluido, modo libre aplazado y audio sintetizado. |
| 2026-11-26 | **Producción de Zona de Strike, ola 1, en paralelo y cada departamento en sus propias carpetas:** D1-Balance (estrellas por alcance, práctica guiada, tabla de desbloqueos y economía; BALANCE v1.2), D1-Docs (guía de simplicidad y GDD v0.3) y D2-Arte (arte SVG final y maqueta de producción). La ola 2 (D3-Juego: juego integrado en la plataforma + D-25) empieza cuando el Co-Director haya aceptado la ola 1. |
| 2026-11-26 | **Ola 1, D1-Docs aceptado:** guía de simplicidad S-01 a S-15 y GDD v0.3; verificador con 0 errores y 0 avisos. **D1-Balance aceptado** tras la verificación del Co-Director: 159/159 tests, simulación 24/24 con huella `55f2f09b…` idéntica en 2 ejecuciones, y P(pelota en el 4.º toque de la práctica) medida en 0,954 frente a 21/22 = 0,955 teórico. La práctica sustituye el intento gratis del N1 de Zona de Strike. Se corrige a D2, que trataba la práctica como intento gratis. |
| 2026-11-26 | D2-Arte se detuvo por el límite de uso, con el arte SVG ya guardado y la maqueta a medio reescribir. El Director fija las reglas de ahorro de tokens (D-28, sección 8.2): la entrega de Arte la termina un subagente nuevo en Sonnet sobre los archivos ya guardados. |
| 2026-11-26 | **D2-Arte aceptado** tras la verificación del Co-Director: 17 SVG (23 KB), maqueta de 10 pantallas en 360 y escritorio, contraste 69/69, 0 referencias rotas y capturas revisadas. Lo terminó un subagente en Sonnet con unos 87.000 tokens (antes, unos 300.000 por subagente). Las únicas referencias a Google Fonts están en las maquetas viejas de la Fase 1, no en el código. El Director decide D-29. **Ola 2: D3 construye el juego.** |
| 2026-11-26 | **D3-Juego (Sonnet) entrega Zona de Strike de producción.** El Co-Director lo verifica de forma independiente: 183/183 tests, build sin errores y QA de navegador con 308 comprobaciones y 0 fallos, 0 errores de consola y 0 peticiones externas, en 360/768/1920. La XP por ronda (5 por intento + 15 por superación) coincide con `ECONOMY.xp`. Hallazgos que se pasan a la tarea de plataforma: la cabecera muestra el saldo durante la ronda (choca con D-23), Cobrar tapa la última fila del tablero en la práctica a 360×740, falta `round.resume` y la cabecera del juego ocupa mucho en móvil. Se lanza D3-Plataforma (Sonnet) con D-25, D-29 y esas correcciones. |
| 2026-11-26 | **D3-Plataforma (Sonnet) aceptado** tras la verificación del Co-Director: 209/209 tests, build sin errores, QA de la plataforma en verde y QA de Zona de Strike con 335 comprobaciones y 0 fallos, 0 errores de consola y 0 peticiones externas. A 360×740 se ven sin desplazarse el tablero, los 2 datos y Cobrar. El Co-Director quita del lobby las cifras de "XP" (léxico S-06). **Zona de Strike listo para que el Director lo pruebe.** |
| 2026-11-26 | **Fase 3 aprobada** por el Director (D-30). Quedan para más adelante: cuántas estrellas pide cada tramo (sin definir; hoy cada nivel abre el siguiente), el modo libre (aplazado, D-27), el saldo duplicado en Resultados, un campo `game` en `DAILY_MISSIONS` y la palabra "trampa" en la maqueta vieja de Subida al Palco. |
| 2026-11-26 | El Director ordena **arrancar la Fase 4 (Subida al Palco)**. Línea base verificada por el Co-Director: 209/209 tests y simulación 24/24 con huella `55f2f09b…`. El Director cierra las dudas de simplicidad (D-31) y de alcance (D-32): producción completa sin prototipo, meta asegurada, práctica con 2 pisos seguros guiada por Gumersindo y desbloqueo torre a torre. **El plan de la fase espera su autorización.** |
| 2026-11-26 | El Director **autoriza el plan de la Fase 4**. Ola 1 en paralelo: D1-Balance y D2-Arte (Sonnet). El Co-Director actualiza la nota de diseño a la v0.4 (D-31 y D-32) y cierra la pregunta del universo sobre Gumersindo; el verificador de documentos da 0 errores. |
| 2026-11-26 | **D1-Balance aceptado** tras la verificación del Co-Director: 223/223 tests y simulación 28/28 con huella `b06ec706…`, idéntica en 2 ejecuciones (BALANCE v1.3). Añade `towers-result.js` (meta asegurada y estrellas por alcance) y `towers-practice.js` (2 pisos libres; P(libre en el piso 3) medida en 75,06 %), y quita el intento gratis del N1. El Co-Director hace que `towers.js` rechace las subidas de práctica (+1 test). Efecto que se le comunicará al Director: el jugador Intenso termina la campaña hacia el día 4 (antes el 8); el Típico sigue en el día 15. |
| 2026-11-26 | **D2-Arte aceptado** tras la verificación del Co-Director: 30 SVG (46 KB), maqueta de 14 pantallas a 360 y en escritorio, contraste 76/76, 0 referencias rotas y capturas revisadas. El Co-Director conecta las cifras de la práctica de la maqueta a `towers-practice.js` y deja en la nota de diseño el candado del mapa (D-32) y la mascota de la 5.ª torre jefe (Bombo, de los Cachicamos, el equipo local). Para D3: a 360×740 el botón principal de Resultados debe verse sin desplazarse. **Ola 2: D3-Juego.** |
| 2026-11-27 | **D3-Juego (Sonnet) entrega Subida al Palco de producción**, activada en `games.js`. Se detuvo una vez por el límite de uso y se reanudó sin perder nada. El Co-Director lo verifica de forma independiente: 237/237 tests, build sin errores, QA de Subida al Palco con 363 comprobaciones y 0 fallos en 3 pasadas seguidas (0 errores de consola y 0 peticiones externas, a 360/768/1920) y QA de Zona de Strike con 335 y 0 fallos. Correcciones del Co-Director: el nombre corto del estadio en la cabecera (se truncaba a 360) y dos comprobaciones del QA que dependían del azar (recarga en la práctica y foco del teclado). En el QA de la plataforma, "Muy pronto" queda solo para el Derby. Sigue fallando 1 comprobación: el lobby de la primera visita tiene 2 botones principales "¡A jugar!" (S-08), y la decide el Director. **Subida al Palco, lista para que la pruebe el Director.** |
| 2026-11-27 | **Primera prueba del Director en su móvil (375×667).** Pide la torre completa a la vista y señala que el texto de la pancarta "¡Torre superada!" se salía de la cinta. Aprueba "activo grande, resto compacto" y el lobby con un solo botón principal (D-33). Lo hace el Co-Director directamente:
- la torre completa, con el alto del marco ajustado a la pantalla;
- los pisos compactos no son botones;
- en la bandera, Cobrar y Seguir subiendo van lado a lado;
- el texto de la pancarta escala con la cinta (≥ 16 px);
- en pantallas bajas, la frase va dentro de la tarjeta de Resultados.

El QA de Subida al Palco suma 375×667 y las comprobaciones de la torre completa: 502 comprobaciones y 0 fallos. |
| 2026-11-27 | **Fase 4 aprobada** por el Director (D-34). Estado final: 237/237 tests, simulación 28/28 (huella `b06ec706…`), QA de Subida al Palco 502/502, de Zona de Strike 335/335 y de la plataforma en verde. Quedan para más adelante: el saldo duplicado en Resultados (en los dos juegos), el título del recordatorio de sesión montado sobre la ✕, el ritmo de campaña del jugador Intenso (día 4) y el total de estrellas para abrir estadio o tramo. |
| 2026-11-27 | El Director ordena **arrancar la Fase 5 (Derby de Jonrones)**. El Co-Director lee la nota de diseño del Derby y las firmas de `derby.js` y le consulta las dudas: prototipo o producción, motor (Phaser no está instalado; D-09), práctica, guía, capa de detalle, anillo de *timing* y calibración. |
| 2026-11-27 | El Director cierra las dudas del Derby (D-35) y **autoriza el prototipo en gris del *timing***. Se lanza D5-Proto (Sonnet) en `prototypes/derby-de-jonrones/` (desechable; la plataforma no lo importa). |
| 2026-11-27 | **Prototipo del Derby aceptado por el Co-Director** tras verificarlo de forma independiente: QA con 78 comprobaciones y 0 fallos (el toque ideal da jonrón en N1, N13 y N30; franjas iguales a `swingOutcome`; strike cantado; solo cuenta el primer toque), 0 errores de consola, 0 peticiones externas y 237/237 tests. El Co-Director corrige el orden de las indicaciones de la práctica: "¡Jonrón!…" solo tras un jonrón de verdad. Práctica a 55 mph (constante del prototipo). **Esperando el veredicto del Director.** |
| 2026-12-11 | **Sincronización documental (Etapa A) y saneamiento técnico pre-Fase 5 (Etapa B):** creados `GUIA.MD` y `REGLAS.MD`; extraído `src/app/games/shared/` (`sha256.js`, `utils.js`, `game-shell.css`, 0 imports cruzados entre juegos), unificado `createSynth()` en `src/app/audio/synth.js`, consolidado QA de plataforma en `tools/qa/out/plataforma` (eliminado `qa-out/` duplicado en raíz). Verificado: 240/240 tests, build limpio y `check_docs.py --strict` con 0 errores. |
| 2026-12-11 | **D-36 — Prototipo del Derby aprobado; Fase 5 implementada en producción:** creados `src/rules/derby-{practice,result}.js` (+ tests), `src/app/games/derby-de-jonrones/{logic,renderer,sfx,index}.js`, `ddj.css`, 11 SVGs en `src/assets/derby-de-jonrones/` y runner CDP `tools/qa/derby-de-jonrones.mjs`; activado en `src/platform/games.js` (3/3 juegos activos). Verificado: **254/254 tests**, `dist/` **0,54 MB** (`< 2,5 MB`) y QA CDP **54/54** con 0 fallos. Siguiente etapa: **Fase 6**. |
| 2026-12-11 | **Fase 6 implementada y verificada (Ranking semanal, Premios Demo, Verificador de Equidad y Backend Spec):** creados `src/rules/{ranking,rewards,fairness}.js` (+ tests), pantallas `src/app/screens/{ranking,rewards,fairness}.js` + `fase6.css`, 4 SVGs en `src/assets/fase6/`, rutas `#/ranking`, `#/premios`, `#/equidad` (0 placeholders "Muy pronto"), registro automático de rondas verificables en los 3 juegos, `docs/BACKEND_REQUISITOS.md` y runner CDP `tools/qa/fase6.mjs`. Verificado: **268/268 tests**, `dist/` **0,59 MB**, QA Fase 6 **58/58** y QA Plataforma 0 fallos. Etapa final pendiente: **Fase 7**. |
| 2026-12-11 | **Fase 7 — QA final y entrega v1.0 completada:** añadidos scripts `qa:*`/`verify:assets` en `package.json`, auditoría móvil `tools/qa/fase7-release.mjs` e informe [`docs/ENTREGA_FINAL.md`](docs/ENTREGA_FINAL.md). Regresión integral con **0 fallos**: `268/268` tests, `28/28` simulador (huella `b06ec706…`), `762/762` recursos locales, 6/6 runners CDP (`run.mjs`, `zds` 335/335, `sap` 502/502, `derby` 54/54, `fase6` 58/58, `fase7-release` 18/18), `dist/` **0,59 MB** (`235,8 KB` gzip), `FCP`/`LCP` 1.060 ms, `CLS` 0,0387, auditoría WCAG AA/seguridad/marca/S-06 aprobada y `check_docs.py --strict` con 0 errores. |
| 2026-12-15 | **Hitos M1–M5 (endurecimiento, rebalanceo `D-36..D-40`, pulido UX/móvil `320×568` y sincronización documental v1.1):** (M1) eliminado `zona-de-strike-sesion-20261126-1003.json` (BUG-19), endurecido `tools/qa/page-audit.mjs` (`internalOverflow`, `overlaps`, `collapsedText`, `320×568`, `#/perfil` null) y corregidos BUG-01..08/16/17; (M2) aplicados rebalanceos `D-36` (meta asegurada solo en N1/T1, `goalPicks/goalFloor ≥ 2`, `FREE_FIRST_ATTEMPT` false), `D-37` (Derby 4 outs, tope 2× entrada, ventanas `76→44 ms`, destello guía solo Práctica/N1) y `D-39` (16 rivales, `DEMO_REWARDS` 1.500–20.000, `DERBY_COSMETICS`) con **31/31** checks de simulación y huella `bf166eda…`; (M3–M4) lobby centrado en los juegos con entrada directa + botón *"Mapa"*, cosméticos en `#/perfil`/Canvas 2D, modal de confirmación en `#/premios`, banner/números de piso SAP y tabla Derby `320×568` + `.zs-pancarta__texto` responsiva en `game-shell.css` verificados en 3 rondas de QA en vivo; (M5) sincronizados `PLAN_MAESTRO.md`, `REGLAS.MD`, `GUIA.MD`, `docs/balance/BALANCE.md`, `docs/GDD.md`, `docs/features/*/design.md` y `docs/CONTEXTO_AGENTES.md` y superadas las 6 puertas de verificación de release. |
