# Guía de simplicidad

**Status:** implemented · **Updated:** 2026-12-15 · [Implementation](implementation.md) · [Testing](testing.md) · [GDD](../../GDD.md) · [Plan Maestro §1 (D-21 a D-40)](../../../PLAN_MAESTRO.md#1-decisiones-aprobadas-registro)

Alguien que nunca ha jugado tiene que entender qué hacer en segundos y sin leer un manual. Tras el prototipo, el Director quiso "una más", pero al principio no supo qué hacer: había "muchos números, multiplicadores, rachas" (D-21). Esta guía convierte ese pedido en reglas **comprobables**: un revisor mira una captura o cronometra a un jugador nuevo y marca cada regla con un sí o un no. Vale para los tres juegos y la plataforma, y sirve al pilar *Simple para quien nunca ha jugado* del [GDD](../../GDD.md#pilares). No esconde nada: lo que sale de la pantalla principal queda a un toque, y las probabilidades siguen publicadas ([Plan Maestro §3](../../../PLAN_MAESTRO.md#3-marco-ético-y-de-cumplimiento-línea-roja)).

> D-21 dice que "las medidas concretas se aprueban aparte". Lo que ya aprobó el Director (D-22 a D-27) se marca con su número. Los demás umbrales son una propuesta de D1 y llevan `[ASSUMPTION]` hasta que el Director los apruebe.

## Palabras de esta guía
- **Interfaz principal:** lobby, mapa de niveles, tarjeta del nivel, pantalla de juego, mensajes de evento y la vista inicial de Resultados.
- **Capa de detalle:** el panel **"ℹ Probabilidades"**, "Ver detalle" en Resultados, "Verificar ronda", Perfil, Ranking y Ajustes. Aquí caben todos los números, los decimales y los términos técnicos.
- **Dato:** una cifra con su etiqueta ("Si cobras ahora: {fichas} fichas"), una pareja "n de m" ("2 de 3 pelotas"), una barra de progreso o un contador hecho con íconos (los outs del Derby). Los íconos de estrella sin cifra, el nombre o número del nivel en el título y el saldo de la cabecera fuera de la ronda **no** cuentan como dato.

## Reglas
| ID | Regla | Umbral | Fuente | Cómo se comprueba |
|---|---|---|---|---|
| S-01 | **Pocos datos en la pantalla de juego.** Durante la ronda solo se ven los datos del juego; el saldo de fichas no se muestra | 2 datos como máximo | D-23 en Zona de Strike; en Subida al Palco y el Derby, `[ASSUMPTION]` | Captura en mitad de una ronda: contar los datos |
| S-02 | **Mensajes de evento cortos.** Una frase que se va sola y no tapa el tablero ni frena el siguiente toque. La excepción es el mensaje de la meta, que se queda hasta el siguiente toque | 1 cifra como máximo; se van en ≤ 2 s `[ASSUMPTION]` | D1 | Grabación de una ronda: contar cifras y medir cuánto dura cada mensaje |
| S-03 | **Tarjeta del nivel breve.** Antes de jugar se ve solo lo necesario para decidir, incluido el costo del botón | ≤ 3 datos y ≤ 3 líneas de texto `[ASSUMPTION]` | D1 | Captura de la tarjeta |
| S-04 | **Resultados breves.** La vista inicial dice qué pasó y cuál es el siguiente paso; el resto va a "Ver detalle" | ≤ 3 datos `[ASSUMPTION]` | D1 | Captura de Resultados |
| S-05 | **Solo números enteros en la interfaz principal.** Sin decimales, sin "%" y sin "×". Los multiplicadores y los porcentajes viven en "ℹ Probabilidades" | 0 decimales, 0 "%" y 0 "×" | Deriva de D-21 y D-23; umbral `[ASSUMPTION]` | Buscar ",", "%" y "×" en los textos de la interfaz principal |
| S-06 | **Léxico sencillo.** Ninguna palabra de la [lista prohibida](#léxico) aparece en la interfaz principal. Única excepción: la etiqueta del botón "ℹ Probabilidades" | 0 palabras prohibidas | D1 `[ASSUMPTION]` | Buscar las palabras de la lista en los textos de la interfaz principal |
| S-07 | **Un concepto, una frase, cuando hace falta.** Cada concepto nuevo (pelota, ponche, cobrar, meta, estrella, misión…) se presenta la primera vez que el jugador lo necesita, no antes, con una sola frase | ≤ 12 palabras por frase `[ASSUMPTION]`; 1 concepto nuevo por pantalla como máximo | D-21, D-25 | Recorrer la primera visita y anotar cada frase de presentación |
| S-08 | **El botón principal es el siguiente paso obvio.** En cada pantalla hay como máximo un botón principal (grande y con el color de acción), y lo que hace se lee en su texto. Cuando el paso obvio es tocar el tablero, no hay botón principal | 1 botón principal como máximo; ≤ 3 palabras más el costo en fichas, si cobra `[ASSUMPTION]` | Playtest (D-21): 12 de 14 rondas en el N1 porque el botón grande era "Revancha" | Comparar cada pantalla con la tabla "Botón principal por momento" de su juego |
| S-09 | **Jugar enseguida.** El primer toque de juego llega rápido desde la primera entrada al micrositio, contando el aviso +18 | ≤ 15 s; ≤ 3 frases que leer antes del primer toque `[ASSUMPTION]` | D-21 | Cronómetro con personas que nunca han jugado; se toma la mediana |
| S-10 | **Primera ronda guiada y honesta.** Cada juego empieza con una práctica o una primera ronda guiada, gratis. Si la práctica ayuda al jugador, lo dice antes de empezar | ≤ 3 indicaciones por práctica | D-22 en Zona de Strike; en los otros juegos, `[ASSUMPTION]` | Jugar la práctica: contar indicaciones y leer el aviso |
| S-11 | **Una regla para ganar, en una frase.** Es la misma frase en la tarjeta, en la práctica y en "ℹ Probabilidades" | 1 frase | D-24 en Zona de Strike ("Llega a la meta y pasas el nivel") | Comparar las tres pantallas |
| S-12 | **Las probabilidades, a un toque.** El botón "ℹ Probabilidades" se ve en la tarjeta del nivel, en la pantalla de juego (también en la práctica) y en Resultados. Abre la probabilidad de superar el nivel, la del siguiente paso, la tabla de premios y las reglas completas | 1 toque, en el 100 % de esas pantallas | D-23 y [Plan Maestro §3](../../../PLAN_MAESTRO.md#3-marco-ético-y-de-cumplimiento-línea-roja) | Captura de cada pantalla y un toque |
| S-13 | **Nada se pierde al esconderlo.** Cada dato que sale de la interfaz principal tiene su sitio en la capa de detalle, anotado en la tabla "Qué se ve y qué va al panel" de su juego | 0 datos sin sitio | D-23 | Revisar esa tabla contra la capa de detalle |
| S-14 | **Una función del metajuego a la vez.** Misiones, racha, ranking y demás aparecen de a una, con una frase ([Metajuego](../metajuego/design.md#desbloqueo-progresivo)) | 1 función nueva por pantalla | D-25 | Recorrer la secuencia de desbloqueo |
| S-15 | **Sin presión.** Ni "¡casi!" en los juegos de azar, ni temporizadores, ni cuentas regresivas, ni "solo hoy" | 0 casos | DG-05 y [Plan Maestro §3](../../../PLAN_MAESTRO.md#3-marco-ético-y-de-cumplimiento-línea-roja) | Buscar esas expresiones (están en el léxico) |

## Léxico
Palabras prohibidas en la interfaz principal y qué decir en su lugar. En la capa de detalle se pueden usar todas, salvo las de presión, que no se usan en ningún sitio.

| No decir | Decir | Nota |
|---|---|---|
| multiplicador, "×1,50" | **premio**: "Si cobras ahora: {fichas} fichas" | El multiplicador vive en "ℹ Probabilidades" |
| probabilidad, porcentaje, chance, "%" | nada en pantalla: el botón **"ℹ Probabilidades"** | Única excepción de S-06 |
| apuesta, apostar, apostador | **jugar**, **entrada** | Las fichas no son dinero (D-01, D-13) |
| ganancia, pago, retorno, RTP, ventaja de la casa | **premio**, **fichas** | |
| intento | **ronda** | |
| XP, experiencia | **nivel de jugador** (la barra) | D-25: XP y rango en una sola barra |
| rango | el nombre del rango ("Bate de Barrio") o **nivel de jugador** | Los nombres están en [Balance §6](../../balance/BALANCE.md#6-curva-de-xp-y-racha) |
| racha de aciertos, racha de jonrones | no se nombra: basta la celebración ("¡Dos seguidos!") | |
| racha (diaria) | **días seguidos** ("Llevas 2 días seguidos") | En UI principal orientada al jugador se usa "días seguidos" (`FEATURE_UNLOCKS.streak`); "racha" se reserva a código interno (`streak`) y capa de detalle |
| tramo | solo su nombre ("Doble A") | |
| mina, trampa | **ponche** (Zona de Strike), **ujier** (Subida al Palco) | |
| semilla, hash, huella, RNG, *commit-reveal*, *provably fair* | **"Ronda verificable"**, **"Verificar ronda"** | El detalle técnico, en "Verificar ronda" |
| factor, fórmula, combinaciones | nada en pantalla; está en "ℹ Probabilidades" | |
| "¡casi!", "estuviste a una", "por poco" | nada (DG-05) | En el Derby, el error de *timing* sí se informa: es habilidad |
| "recupera", "desquite", "última oportunidad", "solo hoy", "apúrate" | nada ([Plan Maestro §3](../../../PLAN_MAESTRO.md#3-marco-ético-y-de-cumplimiento-línea-roja)) | "Revancha" sí está permitida |

## Cómo se aplica en cada juego
Cada nota de juego tiene dos tablas que esta guía exige: **"Qué se ve y qué va al panel"** (S-01, S-13) y **"Botón principal por momento"** (S-08).
- [Zona de Strike](../zona-de-strike/design.md#simplicidad): implementada y verificada (D-22 a D-24, D-26, D-27, D-36 M2).
- [Subida al Palco](../subida-al-palco/design.md#simplicidad) y [Derby de Jonrones](../derby-de-jonrones/design.md#simplicidad): implementadas y verificadas (D-31 a D-37).
- [Metajuego](../metajuego/design.md#desbloqueo-progresivo): desbloqueo progresivo (D-25), lobby centrado en juegos (D-38) y barra única de nivel de jugador.

## Casos límite
- **Un dato que el jugador necesita y no cabe en dos:** se convierte en parte del dibujo (los puestos de cada piso se ven, no se cuentan) o pasa a la tarjeta del nivel. Si no, se lleva al Director como pregunta, no se añade un tercer dato.
- **Dos conceptos nuevos a la vez** (por ejemplo, la primera estrella y la primera subida de nivel de jugador en la misma ronda): se presenta uno y el otro espera a la siguiente pantalla (S-07).
- **Lector de pantalla:** los textos leídos siguen el mismo léxico y el mismo límite de datos que la pantalla.
- **Un número grande** (premio o saldo): con punto de miles ("1.234"), nunca abreviado ("1K").

## Interacciones
| Feature | Relación |
|---|---|
| [Zona de Strike](../zona-de-strike/design.md) | Primer juego con la guía aplicada |
| [Subida al Palco](../subida-al-palco/design.md) | Datos, práctica, torre completa sin scroll y capa de detalle |
| [Derby de Jonrones](../derby-de-jonrones/design.md) | Datos, primera ronda guiada, 4 outs y capa de detalle |
| [Metajuego](../metajuego/design.md) | Desbloqueo progresivo, HUD común y barra de nivel de jugador |

## Preguntas abiertas
- [ASSUMPTION] Los umbrales numéricos que no llevan decisión específica (`S-02` a `S-09`) siguen vigentes como criterios de QA automatizado en `tools/qa/`.
- ✅ Cerrada (M5 / S-06): en textos de interfaz principal orientados al jugador se usa **"días seguidos"** (`FEATURE_UNLOCKS.streak`), reservando `"racha"` para identificadores internos y la capa de detalle del Derby.
- ✅ Cerrada (D-29): el apodo y avatar se piden **después de la 1.ª ronda** (saltable) o al aparecer el ranking, nunca antes del primer juego (cumple `S-09`).

## Historial
- 2026-11-26: diseñada (D1-Docs) tras el veredicto del Director sobre el prototipo de Zona de Strike (D-21).
- 2026-12-15: sincronizada como `implemented` (Fases 3–7 + M1–M5, D-29..D-40) y cerradas las consultas de apodo (D-29) y "días seguidos" (S-06).
