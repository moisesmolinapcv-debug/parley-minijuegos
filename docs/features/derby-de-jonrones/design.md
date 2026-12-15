# Derby de Jonrones

**Status:** implemented · **Updated:** 2026-12-15 (v0.6, D-37, D-39) · [Implementation](implementation.md) · [Testing](testing.md) · [GDD](../../GDD.md) · [Niveles en Balance](../../balance/BALANCE.md#4-derby-de-jonrones--niveles) · [Guía de simplicidad](../simplicidad/design.md)

El jugador es el toletero invitado al Derby de la Liga Estelar Parley. Está implementado en producción en **JS + Canvas 2D sin Phaser** (D-35, D-36) en `src/app/games/derby-de-jonrones/` (con `src/rules/derby-{practice,result}.js` y 11 SVGs en `src/assets/derby-de-jonrones/`), conectado en `src/platform/games.js` junto a Zona de Strike y Subida al Palco. Paga la entrada del nivel en Fichas Parley, llega el lanzamiento, **toca para batear** y el *timing* decide si es abanicada, foul, rolata, elevado, hit o **¡JONRÓN!**, con su distancia en pies. Cada nivel es un lanzador rival distinto ([Universo](../universo/design.md#lanzadores-del-derby-niveles-1-a-30)), más rápido y con más lanzamientos que el anterior. Es el único juego de **habilidad pura**: el azar solo ordena los lanzamientos y nunca decide el batazo (DG-04). Es el más "compartible", porque una distancia récord es un orgullo. Sirve a los pilares *Una ronda más, sin trampa* y *Estadio criollo, universo inventado*.

## Fantasía y verbo central
- **Fantasía:** "la saqué del parque y el estadio entero gritó mi nombre".
- **Verbo central:** **batear a tiempo** (un toque). **Verbo secundario:** **leer el lanzamiento** por su estela y su trayectoria.

## Bucle segundo a segundo
1. **Presentación (2 a 3 s, se puede saltar):** el lanzador sale con su apodo y su frase. La tarjeta muestra el repertorio (íconos con su nombre: recta, cambio, curva, slider o splitter), la meta de jonrones, los outs de la ronda y la **entrada**; las metas de las estrellas y los umbrales de sobre están en "ℹ Probabilidades" ([Simplicidad](#simplicidad)). Al tocar "¡A batear! · {entrada} fichas" se descuenta la entrada.
2. **Preparación (alrededor de 1 s):** el lanzador hace el movimiento. La pelota sale de la mano con un sonido de suelta siempre igual, que marca el ritmo.
3. **Vuelo de la pelota:** la pelota viaja hacia el plato y su trayectoria delata el tipo de lanzamiento (la curva cae, el cambio llega lento). Un anillo de contacto se cierra sobre el plato como guía de *timing* (ver Reglas).
4. **Toque:** el jugador batea. El juego calcula la diferencia entre el toque y el instante ideal de contacto.
5. **Resultado (alrededor de 1 s):** abanicada, foul, rolata, elevado, hit, jonrón o, si no bateó, strike cantado. En el jonrón, la cámara sigue la pelota y aparece la distancia en pies. Debajo, una barra de *timing* muestra dónde cayó el toque con una marca y una palabra ("Temprano", "¡Perfecto!" o "Tarde"); los milisegundos exactos, el puntaje y la racha van en Resultados → "Ver detalle" (D-35).
6. **Siguiente lanzamiento:** tras una pausa corta, vuelve al paso 2 hasta agotar los outs o hasta la "¡Barrida!" (3★).
7. **Resultados:** en la vista inicial, jonrones, premio en fichas, distancia máxima, estrellas y sobres; el botón principal según el momento ([Simplicidad](#simplicidad)). Puntaje, mejor racha, XP y la lista de lanzamientos, en "Ver detalle".

## Reglas
1. Una ronda dura un número fijo de **4 outs** (`OUTS_PER_ROUND = 4`, **D-37** sustituye a D-15; la cifra y tiempos viven en [Balance §4](../../balance/BALANCE.md#4-derby-de-jonrones--niveles)). **Todo lo que no sea jonrón cuenta como out**: hit, elevado, rolata, foul, abanicada o strike cantado. La ronda también termina antes, con la celebración "¡Barrida!", si el jugador llega a la meta de 3★.
2. Todos los lanzamientos del Derby se pueden batear (es un derby, no un juego): no hay bolas ni boletos.
3. **Calidad del contacto:** la diferencia entre el toque y el instante ideal cae en una de varias franjas centradas en el contacto. De la más cercana a la más lejana: **perfecta** (jonrón), **línea** (hit), **contacto** (rolata si te adelantaste, elevado si llegaste tarde), **foul** y, más lejos que todas, **abanicada** (el bate no toca la pelota). Si no bateas, es **strike cantado**. El ancho de cada franja por nivel está en [Balance §4](../../balance/BALANCE.md#4-derby-de-jonrones--niveles).
4. **Solo cuenta el *timing*.** Todos los lanzamientos llegan a la zona de bateo y se batea tocando en cualquier parte. La elección de zona (alta, media o baja) del Plan §6.3 queda fuera de esta versión porque el modelo de [Balance §4](../../balance/BALANCE.md#4-derby-de-jonrones--niveles) no la incluye.
5. **Distancia del jonrón:** es una función determinista de lo centrado que fue el toque dentro de la ventana perfecta y de la velocidad del lanzamiento, publicada en [Balance §4](../../balance/BALANCE.md#4-derby-de-jonrones--niveles). **El mismo toque contra el mismo lanzamiento da siempre la misma distancia** (DG-04).
6. **Puntaje:** suma de las distancias de los jonrones más un bono por cada jonrón seguido de la racha ([Balance §4](../../balance/BALANCE.md#4-derby-de-jonrones--niveles)). Un out corta la racha. El puntaje cuenta para el récord personal y los sobres.
   - **Entrada y premio (D-13):** cada intento, incluida la Revancha, cuesta la entrada del tramo del lanzador ([Balance §5](../../balance/BALANCE.md#5-economía-de-fichas-parley)). El premio de la ronda depende de los jonrones, del valor del jonrón que publica cada nivel y de la entrada; se **redondea hacia abajo** y tiene tope ([Balance §4](../../balance/BALANCE.md#4-derby-de-jonrones--niveles) y [Balance §5](../../balance/BALANCE.md#5-economía-de-fichas-parley)). Si el saldo no alcanza, existe la **recarga gratis** del [Metajuego](../metajuego/design.md#fichas-parley).
7. **Secuencia de lanzamientos:** sale de una semilla y solo usa el repertorio que anuncia la tarjeta del lanzador. La secuencia no reacciona a cómo bateas ni a tu historial.
8. **Superar el nivel:** conectar la meta de jonrones del nivel antes de agotar los outs. **Estrellas:** 1★ con la meta, y 2★ y 3★ con dos metas de jonrones más altas ([Balance §4](../../balance/BALANCE.md#4-derby-de-jonrones--niveles)).
9. **Progresión:** 30 lanzadores en 4 tramos, cada uno con su repertorio:

   | Tramo | Lanzadores | Repertorio (D-37) |
   |---|---|---|
   | Novato | del primero al quinto | Recta; cambio de velocidad entra desde el 3.º |
   | Doble A | del sexto al duodécimo | Recta, cambio y curva (desde el 8.º) |
   | Triple A | del decimotercero al vigésimo | Lo anterior y el slider (desde el 15.º); el splitter entra desde el 18.º |
   | Grandes Ligas | del vigesimoprimero al trigésimo | Los 5 lanzamientos según la tabla publicada por lanzador |

   La velocidad, pesos y ventanas (`76→44 ms`) de cada lanzador están en [Balance §4](../../balance/BALANCE.md#4-derby-de-jonrones--niveles). El siguiente lanzador se abre con 1★ en el anterior.
10. **Enseñar antes de exigir** (skill `level-design`): cada lanzamiento nuevo se presenta con una tarjeta "¡Ojo con el cambio!" y entra con poca frecuencia, que crece en los lanzadores siguientes. Cada lanzador tiene un rol (enseñanza, respiro, subida, calentamiento o jefe) y la exigencia sube en dientes de sierra; los roles y frecuencias están en [Balance §4](../../balance/BALANCE.md#4-derby-de-jonrones--niveles). El destello guía verde en el anillo (`showSweetSpotFlash`) se muestra **solo en la Práctica y en el Nivel 1** (D-37).
11. **Práctica guiada (D-35, como D-22 y D-31):** antes del Nivel 1 hay una práctica gratis de **3 lanzamientos lentos**, sin fichas y sin outs, con el aviso fijo *"Práctica: lanzamientos lentos y sin fichas"* y **3 indicaciones en texto de Gumersindo**. Sustituye el primer intento gratis del N1 (`FREE_FIRST_ATTEMPT.derby = false`) y pone el primer jonrón al alcance en pocos segundos.
12. **Guía de timing (anillo de contacto, D-35):** **siempre activa** en esta entrega, sin opción de desactivarla y sin afectar estrellas ni puntaje.
13. **Sin calibración en esta entrega (D-35):** no se incluye calibración de *timing* en Ajustes en esta entrega; la necesidad de calibración se reevalúa según el playtest real.
14. **Cosméticos del Derby (D-39):** efectos de swing (*Chispas* N6, *Fuego* N13), celebración (*Fuegos artificiales* N21) y *Bate Estelar de Leyenda* (N30) en `DERBY_COSMETICS`, desbloqueables por hito o sobres, equipados desde `#/perfil` y pintados en Canvas 2D sin alterar ventanas ni física.

### Sobres sorpresa (instant-win)
14. Durante la ronda, al cruzar cada umbral de puntaje del nivel ([Balance §4](../../balance/BALANCE.md#4-derby-de-jonrones--niveles)), se gana un sobre que se abre en Resultados.
15. Un sobre trae **solo fichas, XP o cosméticos**, según una tabla con probabilidades publicadas en [Balance §4](../../balance/BALANCE.md#4-derby-de-jonrones--niveles) que se ve en "ℹ Probabilidades". No hay sorteos ni boletos.
16. Al abrir un sobre se muestra directamente lo que salió: **no hay ruleta ni carrusel** que pase por premios mejores antes de detenerse (sin casi-premios, Plan §3).
17. El sorteo del contenido usa la semilla de la ronda y se puede verificar como en los otros juegos ([Balance §1](../../balance/BALANCE.md#1-rng-y-juego-limpio)).

## Números
| Dato | Hogar |
|---|---|
| Outs por ronda (D-37), velocidad por lanzador, franjas de *timing*, rol y frecuencia de cada lanzamiento | [Balance §4](../../balance/BALANCE.md#4-derby-de-jonrones--niveles) |
| Función de distancia, bono de racha, metas de jonrones de cada estrella y valor del jonrón | [Balance §4](../../balance/BALANCE.md#4-derby-de-jonrones--niveles) |
| Umbrales de sobre y tabla de contenido de los sobres | [Balance §4](../../balance/BALANCE.md#4-derby-de-jonrones--niveles) |
| Entrada por tramo, fórmula del premio y tope | [Balance §5](../../balance/BALANCE.md#5-economía-de-fichas-parley) |
| Tasa de superación esperada por lanzador (con bots de distinta precisión) | [Balance §7](../../balance/BALANCE.md#7-resultados-de-simulación) |
| XP por ronda | [Balance §6](../../balance/BALANCE.md#6-curva-de-xp-y-racha) |

## Controles
| Acción | Táctil | Mouse | Teclado |
|---|---|---|---|
| Batear | Tocar en cualquier parte del campo | Clic | Espacio o Enter |
| ℹ Probabilidades (fuera del lanzamiento) | Botón "ℹ Probabilidades" | Clic | I |
| Saltar la presentación | Tocar | Clic | Espacio |
| Revancha (en Resultados; cobra la entrada) | Botón Revancha | Clic | R o Enter |
| Pausa | Botón de pausa (esquina, fuera de la zona de bateo) | Clic | Esc o P |

- El toque se juzga con la marca de tiempo del evento de entrada, no con el cuadro en que se procesa, para que un tropiezo de rendimiento no robe un jonrón.
- El botón de pausa queda fuera de la zona de bateo para que batear no lo active.
- Al volver de una pausa, el lanzamiento en curso se repite desde la preparación.

## Pantallas y HUD
- **Mapa del Derby:** los 30 lanzadores en un camino con su retrato, apodo, equipo, estrellas y récord personal contra cada uno.
- **Tarjeta del lanzador** (≤ 3 datos, propuesta): retrato, apodo y equipo · repertorio con íconos y nombres · "Meta: {jonrones} jonrones" · "{outs} outs" · tres estrellas (íconos) · una nota de lo nuevo ("Nuevo: la curva") · "¡A batear! · {entrada} fichas" · "ℹ Probabilidades".
- **HUD en juego** (aprobado por D-35, 2 datos; ver [Simplicidad](#simplicidad)):
  - **Arriba:** outs restantes como pelotas que se tachan (dato 1) · "{j} de {meta} jonrones" (dato 2) · "ℹ Probabilidades".
  - **Abajo:** nombre del lanzador, ícono del lanzamiento que acaba de pasar y la barra de *timing* del último toque, con marca y palabra, sin cifras.
  - **Al jonrón** (mensaje de evento): distancia en pies, grande y en amarillo Parley.
  - **Sobre ganado:** un ícono de sobre aparece en la esquina, sin cifra; se abre en Resultados.
- **Resultados** (≤ 3 datos): jonrones sobre la meta, premio en fichas y distancia máxima · estrellas (íconos) · sobres para abrir · botón principal según el momento · "Ver detalle" (puntaje, mejor racha, XP, misiones, lanzamientos con su error de *timing* y "Compartir mi jonrón", una imagen con la distancia, sin datos personales). [ASSUMPTION]

## Feedback por evento
Tiers según la skill [game-feel](../../../.claude/skills/game-feel/SKILL.md#tiers); buses según el [GDD](../../GDD.md#dirección). El *hit-stop* se usa solo en el contacto y como mucho una vez por lanzamiento.

| Evento | Tier | Visual | Sonido (bus) |
|---|---|---|---|
| Suelta del lanzamiento | small | Destello mínimo en la mano del lanzador | "Fuip" de suelta, siempre la misma toma para que sirva de referencia de ritmo (SFX) |
| Abanicada o strike cantado | small | El bate cruza o la pelota pega en el guante del receptor; se tacha un out | Guante del receptor y "¡Te la cantaron!" (SFX + Voz) |
| Foul | small | La pelota sale de lado y se tacha un out | "Toc" seco, tomado de un grupo de tomas (SFX) |
| Rolata o elevado | small | La pelota rueda o sube y la atrapa un fildeador | Golpe apagado y murmullo del público (SFX + Ambiente) |
| Hit | medium | Línea al jardín, *hit-stop* corto y el *pop* del número | "Crack" medio y aplauso (SFX + Ambiente) |
| Jonrón | large | *Hit-stop* en el contacto, destello, *zoom* que sigue la pelota, la distancia hace *pop* con rebote y fuegos en el jardín | "Crack" fuerte con capas, ovación y el narrador: "¡Se fue, se fue, se fue!" (SFX + Ambiente + Voz, con *ducking* de música) |
| Jonrones seguidos (cada nuevo seguido) | large, que crece | El público ondea pancartas y aparece "¡Dos seguidos!", "¡Tres al hilo!"…, sin contador en pantalla | El narrador escala sus frases y suma una capa de música por cada jonrón seguido (Voz + Música) |
| Récord personal de distancia | large | Banner "¡RÉCORD!" y la cinta métrica del jardín | *Stinger* de récord (Música) |
| Sobre ganado | medium | El sobre vuela a la esquina de la pantalla | Campanita (UI) |
| Abrir un sobre | medium | El sobre se rasga y muestra el contenido de una vez | Papel y "¡Mira lo que te salió!" (SFX + Voz) |
| "¡Barrida!" (3★ antes de agotar los outs) | large | El estadio entero de pie y una escoba gigante en la pizarra | Ovación y "¡Barrida, pana! ¡No dejaste ni una!" (Ambiente + Voz) |
| Fin de la ronda | medium | El lanzador se quita la gorra | Silbato del umpire (SFX) |

- Variación de audio: los "crack" de hit y jonrón usan grupos de tomas con variación leve de tono y sin repetir toma seguida. El sonido de la suelta **no** varía, porque es la referencia de ritmo.

## Ganchos de retención honestos
- **Revancha instantánea:** el mismo lanzador, con una secuencia nueva, arranca en menos de un segundo desde Resultados.
- **Estrellas y récord por lanzador:** cada retrato del mapa muestra tu mejor distancia contra ese lanzador.
- **Progreso visible:** el mapa de lanzadores, la barra de jonrones durante la ronda y la barra de nivel de jugador.
- **Misiones:** por ejemplo, "Batea N jonrones", "Saca una de más de N pies" o "Logra una racha de N" ([Metajuego](../metajuego/design.md#misiones)).
- **Aprender sí sirve:** la barra de *timing* dice si te adelantaste o llegaste tarde, y "Ver detalle" dice por cuántos milisegundos; en un juego de habilidad, eso es información útil y no un casi-premio (DG-05).
- **Lo que no se hace:** la velocidad del lanzador no sube ni baja según tus resultados, los sobres no se compran ni se "aceleran" y no se venden fichas.

## Transparencia y juego limpio
- **Reglas visibles:** la tarjeta del lanzador muestra su repertorio y su meta. "ℹ Probabilidades" muestra las metas de las estrellas, la velocidad, el ancho de cada ventana de *timing* del nivel, la función de distancia, el bono de jonrones seguidos, los umbrales de sobre y la tabla de los sobres ([Balance §4](../../balance/BALANCE.md#4-derby-de-jonrones--niveles)).
- **Qué te lanzaron:** al terminar la ronda, la lista de lanzamientos (tipo y velocidad) con tu resultado y tu error de *timing* en cada uno.
- **Sobres:** tabla de probabilidades publicada y apertura directa, sin carrusel.
- **Sin dificultad oculta:** la secuencia de lanzamientos sale de una semilla y nunca de cómo vas.

## Accesibilidad
- **Reducir movimiento:** sin *zoom* ni seguimiento de cámara; el jonrón se muestra con una toma fija del jardín y la distancia en grande. Sin sacudida.
- **Reducir destellos:** sin destello en el contacto (se cambia por un aro de color fijo) ni fuegos; tres destellos por segundo como máximo en todo caso.
- **Sin depender del color:** cada tipo de lanzamiento tiene su ícono y su nombre; la barra de *timing* usa posición y texto ("Temprano", "¡Perfecto!", "Tarde").
- **Pistas por sonido y por vista:** el ritmo se puede seguir con el sonido de la suelta o con el anillo de contacto; ninguno de los dos es imprescindible.
- **Objetivos táctiles:** la zona de bateo ocupa casi toda la pantalla, muy por encima de 44 px. Los botones de Resultados miden 44 px o más.
- **Lector de pantalla:** anuncia el lanzador, cada resultado ("Jonrón, {distancia} pies") y los outs restantes. El bateo en tiempo real no es accesible con lector de pantalla; se documenta como limitación conocida.
- **Sin calibración en esta entrega (D-35):** el anillo de *timing* permanece siempre activo como referencia visual unificada junto con el sonido sintetizado de la suelta.

## Textos de ejemplo
- Presentación: "Te enfrentas a Cheo 'El Pelaíto' Ventolera, de los Morrocoyes de Playa Serena."
- Tutorial: "Toca cuando la pelota llegue al anillo. ¡Ahora!"
- Jonrón: "¡Se fue, se fue, se fue!" · "¡La sacaste del parque!" · "¡Esa todavía va subiendo, pana!"
- Racha: "¡Dos seguidos! ¡Esto está prendío!" · "¡Tres al hilo! ¡Que alguien llame a los bomberos!"
- Récord: "¡Récord personal! {distancia} pies, y que lo anoten."
- Out: "¡Te la cantaron!" (strike cantado) · "¡Abanicaste la brisa!" (abanicada) · "Foul, pa' las gradas."
- Barrida: "¡Barrida, pana! ¡No dejaste ni una!"
- *Timing* (en pantalla): "Temprano. ¡Espérala un poquito más!" · en "Ver detalle": "Temprano por {ms} ms"
- Fin de ronda perdida: "¡Te poncharon, pana! ¿Revancha?"
- Nivel superado: "¡Le ganaste el duelo a 'Cotufa' Brisamar! Viene el siguiente."
- Sobre: "¡Mira lo que te salió!"

## Simplicidad
Aplicación de la [Guía de simplicidad](../simplicidad/design.md) **aprobada por el Director (D-35)**, sin cambiar ninguna regla matemática ni ningún número de Balance.

### Qué se ve y qué va al panel
| Dato | Dónde se ve |
|---|---|
| Outs restantes (pelotas que se tachan) | **Pantalla de juego (dato 1)** |
| "{j} de {meta} jonrones"; con la meta cumplida, "Siguiente estrella: {j} de {jonrones} jonrones" | **Pantalla de juego (dato 2)** |
| Distancia del jonrón | Mensaje de evento (una cifra) y distancia máxima en Resultados |
| Resultado de cada toque ("Temprano", "¡Perfecto!", "Tarde") | Barra de *timing*, con palabra y marca |
| Error de *timing* en milisegundos | Resultados → "Ver detalle", en la lista de lanzamientos |
| Puntaje y bono de jonrones seguidos | Resultados → "Ver detalle"; la regla, en "ℹ Probabilidades" |
| Progreso hacia el próximo sobre | No se ve durante la ronda; el sobre ganado aparece como ícono y los umbrales están en "ℹ Probabilidades" |
| Metas de 2★ y 3★ | La barra, cuando ya hacen falta; tabla en "ℹ Probabilidades" |
| Velocidad del lanzador, ventanas de *timing* y tabla de sobres | "ℹ Probabilidades" |

### Primera ronda guiada
Es la práctica guiada aprobada en **D-35** (como D-22 y D-31): **3 lanzamientos lentos**, gratis, sin fichas y sin outs (sustituye el primer intento gratis del N1), con el aviso fijo honesto *"Práctica: lanzamientos lentos y sin fichas"* y **3 indicaciones en texto de Gumersindo**:

| Paso | Cuándo | Texto |
|---|---|---|
| 1 | Al empezar | "Toca cuando la pelota llegue al anillo." |
| 2 | Tras el primer toque | "¡Eso! El momento del toque decide el batazo." (o "Temprano: espérala un poquito más" si se adelantó; en un juego de habilidad es información útil, DG-05) |
| 3 | Tras el primer jonrón de verdad | "¡Jonrón! Batea los de la meta y pasas al lanzador." |

### Botón principal por momento
| Momento | Botón principal | Secundarios |
|---|---|---|
| Tarjeta del lanzador | "¡A batear! · {entrada} fichas" (o "Recarga gratis") | ℹ Probabilidades · Mapa |
| Durante la ronda | Ninguno: el paso obvio es batear | Pausa |
| Resultados, lanzador superado | **"Siguiente lanzador"** (lleva a su tarjeta; no cobra nada) | Revancha · {entrada} fichas · Mapa |
| Resultados, lanzador no superado | **"Revancha · {entrada} fichas"** | Mapa |
| Resultados con sobres sin abrir | **"Abrir sobre"**; después, el botón del momento | — |
| Final de la primera ronda guiada | "¡Ahora, de verdad!" | Repetir práctica |

- **Léxico:** en la interfaz no se dice "racha" ni "puntaje": se celebra "¡Dos seguidos!" y el puntaje vive en "Ver detalle" ([léxico](../simplicidad/design.md#léxico)).
- **Una regla en una frase** (S-11), con la regla de hoy: "Batea {meta} jonrones antes de los {outs} outs y pasas al lanzador."

## Casos límite
- **Pausa o cambio de pestaña durante un lanzamiento:** el lanzamiento se anula y se repite al volver; no cuenta como out.
- **Toques repetidos en un mismo lanzamiento:** solo cuenta el primero.
- **Rendimiento bajo (caídas de cuadros):** el juicio usa la marca de tiempo del toque y la posición calculada de la pelota, no la que se pintó.
- **Recargar a mitad de ronda:** la ronda se guarda (outs, jonrones y semilla) y se reanuda en el lanzamiento siguiente, como en DG-02; la entrada no se cobra dos veces.
- **Saldo menor que la entrada:** el botón de inicio ofrece la recarga gratis en lugar de bloquear.
- **Sin calibración en esta entrega (D-35):** si en el futuro se añade calibración en Ajustes, el desfase se limitará a un rango razonable para evitar abusos.
- **Recordatorio de sesión:** aparece al terminar la ronda ([Metajuego](../metajuego/design.md#juego-responsable)).

## Interacciones
| Feature | Relación |
|---|---|
| [Universo](../universo/design.md#lanzadores-del-derby-niveles-1-a-30) | Los 30 lanzadores, sus equipos y el narrador |
| [Metajuego](../metajuego/design.md) | Fichas, XP, misiones, ranking, sobres y calibración en Ajustes |

## Fuera de alcance
- **Motor y audio (D-27, D-35):** JS + Canvas 2D sin Phaser; audio 100 % sintetizado por código (Web Audio API), sin archivos descargados ni voz; frases de Gumersindo y del narrador en texto.
- Correr las bases, fildear, multijugador en vivo, física de bate controlada por el dedo (deslizar), elección de zona (hasta que Balance la modele), calibración de *timing* (excluida en esta entrega por D-35) y compra de fichas. El juego es de un solo toque.

## Preguntas abiertas
- ✅ Cerradas en **D-35 y D-36**: prototipo aprobado y producción completa implementada en **JS + Canvas 2D sin Phaser** (`src/app/games/derby-de-jonrones/`, `src/rules/derby-{practice,result}.js`, 11 SVGs en `src/assets/derby-de-jonrones/`, activado en `src/platform/games.js`, QA CDP 54/54 en `tools/qa/derby-de-jonrones.mjs`); simplicidad aprobada (2 datos en pantalla, *timing* en palabra y detalle en "Ver detalle", práctica con Gumersindo, anillo siempre activo, sin calibración, sobres directos sin ruleta).
- La zona (alta, media o baja) del Plan §6.3 queda fuera mientras el modelo de Balance solo use el *timing*. Si el Director la quiere, Balance debe recalibrar las metas y las probabilidades.
- [ASSUMPTION] Compartir el jonrón genera una imagen local, sin redes sociales integradas.

## Historial
- 2026-11-23: diseñado (primer borrador de D1-Docs).
- 2026-11-23 (v0.2): entrada y premio en fichas (D-13), ronda más corta (D-15), abanicada y strike cantado, estrellas por jonrones, "¡Barrida!", sobres solo con fichas, XP y cosméticos, sin elección de zona y pagos redondeados hacia abajo, alineado con Balance.
- 2026-11-26 (v0.3): propuesta de simplicidad (D-21) sin cambiar reglas ni números: en pantalla solo outs y jonrones; puntaje, racha y sobres fuera de la ronda; *timing* con palabra; tutorial del Nivel 1 como primera ronda guiada y "Siguiente lanzador" como botón principal tras superar el nivel (antes, Revancha). Preguntas abiertas sobre los milisegundos (DG-05), el puntaje y quién guía.
- 2026-11-27 (v0.4): D-35 aplicada: motor JS + Canvas 2D sin Phaser, práctica guiada de 3 lanzamientos lentos con Gumersindo (sustituye intento gratis N1), 2 datos en pantalla, milisegundos/puntaje/racha en "Ver detalle", anillo de *timing* siempre activo, sin calibración en esta entrega y sobres sin ruleta. Prototipo en gris listo en `prototypes/derby-de-jonrones/`.
- 2026-12-11 (v0.5): D-36 aplicada: prototipo aprobado y producción completa implementada (`src/rules/derby-{practice,result}.js`, `src/app/games/derby-de-jonrones/`, `src/assets/derby-de-jonrones/`, `tools/qa/derby-de-jonrones.mjs`), conectada en `src/platform/games.js` (3/3 juegos activos; listo para cierre de Fase 5).
- 2026-12-15 (v0.6): estado `implemented` y sincronización D-37 / D-39 / D-40: rondas de **4 outs**, tope **2,0 × entrada**, ventanas `76→44 ms`, variedad temprana (N3/N8/N15/N18), destello guía verde solo en Práctica/N1 (`showSweetSpotFlash`), `FREE_FIRST_ATTEMPT.derby = false`, cosméticos propios del Derby (`DERBY_COSMETICS`) en Canvas 2D y tabla `Repertorio publicado` ajustada para `320×568` sin recorte ni scroll (QA 70/70).
