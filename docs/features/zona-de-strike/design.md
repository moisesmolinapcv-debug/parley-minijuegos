# Zona de Strike (Mines)

**Status:** implemented · **Updated:** 2026-12-15 (v0.4, D-36 M2, D-38) · [Implementation](implementation.md) · [Testing](testing.md) · [GDD](../../GDD.md) · [Niveles en Balance](../../balance/BALANCE.md#2-zona-de-strike--niveles) · [Guía de simplicidad](../simplicidad/design.md)

El jugador es el bateador que "lee la zona": una cuadrícula de 5×5 casillas esconde **pelotas** (seguras) y **ponches** (pierdes la ronda). Cada ronda cuesta una **entrada en Fichas Parley**; cada pelota destapada sube lo que se lleva si cobra, y en cualquier momento puede **cobrar**. La regla para ganar cabe en una frase: **"Llega a la meta y pasas el nivel"** (D-24). La primera vez se juega una **práctica guiada** con Gumersindo (D-22), y en pantalla solo hay dos datos (D-23). Es el juego de riesgo puro del proyecto: la tensión está en "¿una más o cobro?". Sirve a los pilares *Simple para quien nunca ha jugado*, *Una ronda más, sin trampa* y *Las reglas se ven*. Es el primer juego que se construye completo, sin segundo prototipo en gris (D-26).

## Fantasía y verbo central
- **Fantasía:** "tengo ojo de bateador: sé cuándo esperar y cuándo soltar el bate".
- **Verbo central:** **destapar** (una casilla por toque). **Verbo secundario:** **cobrar**.

## Flujo
1. **Primera vez (práctica guiada, D-22):** desde el lobby, el primer toque en Zona de Strike abre directamente la práctica, sin tarjeta de nivel. Es gratis y no se juega ninguna ficha ni premio. Ver [Práctica guiada](#práctica-guiada).
2. **Tarjeta del nivel (unos segundos):** nivel, cuántos ponches hay escondidos, la meta en pelotas, las tres estrellas del nivel (íconos) y el botón **"¡A batear! · {entrada} fichas"**. Al tocarlo se descuenta la entrada.
3. **Toque (menos de 1 s):** el jugador toca una casilla y se voltea con una animación corta.
4. **Pelota:** suena el golpe en el guante, sube "Si cobras ahora: {fichas} fichas" y la barra de meta avanza una pelota.
5. **Decisión (el jugador marca el ritmo):** seguir destapando o cobrar. No hay temporizador. Antes de la meta, Cobrar se ve como botón secundario.
6. **Meta alcanzada:** en el **Nivel 1** (`hasSecuredTarget(1) === true`, D-36 M2) el nivel queda superado en ese mismo toque y la primera estrella es suya aunque luego salga ponche; desde el **Nivel 2 hasta el 30**, el jugador **debe cobrar** en o por encima de la meta para superar el nivel y conservar estrellas. Al llegar a la meta aparece **"¡Nivel superado! Cobra tus fichas o sigue por la estrella."** (o aviso de meta alcanzada), Cobrar pasa a ser el botón principal y la barra apunta a la siguiente estrella. Ver [La ronda de la meta](#la-ronda-de-la-meta).
7. **Ponche:** el ponche se marca con la "K", la ronda termina y se revelan todas las casillas. Se pierden la entrada y las fichas de esa ronda. Solo en el **Nivel 1** (meta asegurada, D-36 M2), si ya había llegado a la meta se conservan el nivel y las estrellas alcanzadas; desde el N2, un ponche antes de cobrar pierde la ronda sin otorgar nivel ni estrellas.
8. **Cobro:** las fichas vuelan al saldo, se revelan todas las casillas y aparece Resultados.
9. **Resultados (2 a 4 s):** si superó el nivel, el botón principal es **"Siguiente nivel"** y Revancha queda como secundario; si no lo superó, el principal es **"Revancha · {entrada} fichas"**. Ver [Botón principal por momento](#botón-principal-por-momento).

## Práctica guiada
Es la primera ronda de Zona de Strike (D-22). Busca que el jugador destape, vea subir el premio, llegue a la meta y decida, todo en su primer minuto.

1. **Gratis y sin premio:** no cobra entrada, no paga fichas y no da estrellas, XP ni puntos de ranking. La configuración del tablero de práctica es de Balance ([§2](../../balance/BALANCE.md#2-zona-de-strike--niveles)) y ya está en `src/rules/mines-practice.js`.
2. **Aviso honesto, fijo arriba del tablero durante toda la práctica:** "Práctica sin fichas: tus 3 primeros toques siempre son pelota." Es literalmente cierto: el ponche de la práctica se coloca, con la semilla de la práctica, entre las casillas que siguen tapadas después del tercer toque (si el jugador cobra antes, se coloca igual al cobrar, para mostrar dónde quedó).
3. **La meta de la práctica coincide con los 3 toques garantizados**, así que todo jugador vive la meta y la decisión.
4. **Las 3 indicaciones de Gumersindo** (texto en un globo con su retrato, sin voz, D-27). Cada una presenta un solo concepto y aparece cuando hace falta:

   | Paso | Cuándo aparece | Texto | Concepto |
   |---|---|---|---|
   | 1 | Al abrir la práctica | "Debajo hay pelotas y un ponche. Toca una casilla." | destapar y ponche |
   | 2 | Tras la primera pelota | "¡Pelota! Cada pelota sube lo que te llevas si cobras." | premio y cobrar |
   | 3 | Al llegar a la meta (tercera pelota) | "¡Meta! Así se pasa el nivel. Ahora tú decides: cobrar o seguir." | meta y decisión |

5. **Los dos datos de la práctica** son los mismos que en el juego: "Si cobras ahora: {fichas} fichas de práctica" (calculadas con la entrada del Nivel 1, D-29, pero no se pagan) y la barra "{k} de 3 pelotas".
6. **Fin de la práctica:** al cobrar o con un ponche se revela el tablero y se ve **dónde estaba el ponche**. El texto es "Así estaba la zona. En el Nivel 1, el ponche puede estar en cualquier casilla." Si fue ponche después de la meta, se añade "En la práctica no pierdes nada." El botón principal es **"¡Al Nivel 1!"** y el secundario, "Repetir práctica".
7. La práctica es obligatoria en la primera visita y se puede repetir cuando se quiera desde "ℹ Probabilidades". Si se borra el progreso, vuelve a salir.

## Reglas
1. El tablero tiene 25 casillas. Al empezar la ronda se fija cuántas son ponches (según el nivel) y su posición, a partir de una semilla comprometida antes del primer toque ([Balance §1](../../balance/BALANCE.md#1-rng-y-juego-limpio)). La práctica es la única excepción, y la anuncia su aviso ([Práctica guiada](#práctica-guiada)).
2. **El tablero no cambia nunca durante la ronda.** Las posiciones no dependen de qué casilla toques, en qué orden ni de tu historial.
3. Cada toque destapa una sola casilla. Mientras dura la animación, se ignoran los toques extra (no hay cola de toques).
4. Una pelota suma un acierto. El premio sale de la fórmula y el `factor` del nivel publicados en [Balance §2](../../balance/BALANCE.md#2-zona-de-strike--niveles); el jugador lo ve como "Si cobras ahora: {fichas} fichas" y la fórmula está en "ℹ Probabilidades".
5. **Entrada (D-13):** cada ronda, incluida la Revancha, cuesta la entrada del tramo del nivel ([Balance §5](../../balance/BALANCE.md#5-economía-de-fichas-parley)). Se descuenta al empezar la ronda y el botón de inicio siempre dice cuánto cuesta.
6. **Cobrar** se puede desde la primera pelota y paga `entrada × multiplicador vigente`, **redondeado hacia abajo** a fichas enteras, con el tope por ronda de [Balance §5](../../balance/BALANCE.md#5-economía-de-fichas-parley). Si el saldo no alcanza para jugar, existe la **recarga gratis** del [Metajuego](../metajuego/design.md#fichas-parley).
7. Si el jugador destapa todas las pelotas, el cobro es automático.
8. **Superar el nivel (`hasSecuredTarget`, D-36 M2, acota D-24):** en el **Nivel 1**, el nivel queda superado en el toque que alcanza la meta; desde el **Nivel 2 hasta el 30**, el jugador debe **cobrar** en o por encima de la meta para superar el nivel (si sale ponche antes de cobrar, pierde la ronda y no avanza). Esto no cambia ninguna probabilidad ni pago publicado.
9. **La meta se muestra en pelotas en el tablero** ("k de meta pelotas", solo enteros por D-21/D-23); desde Doble A, Balance y "ℹ Probabilidades" publican el multiplicador objetivo equivalente ([Balance §2](../../balance/BALANCE.md#2-zona-de-strike--niveles)). Todos los niveles exigen `goalPicks ≥ 2` (D-36 M2).
10. **Estrellas (D-26, acotado por D-36 M2):** en N1 cada estrella alcanzada queda asegurada; en N2–N30 se consolidan al cobrar; las fichas de la ronda solo se ganan si cobra.
    - 1★: llegar a la meta (`goalPicks ≥ 2`).
    - 2★: llegar a la meta de 2★ del nivel.
    - 3★: llegar a la meta de 3★, que es el triple del multiplicador de la meta (D-16).
    - Cada estrella exige al menos una pelota más que la anterior. Las pelotas de cada estrella están en [Balance §2](../../balance/BALANCE.md#2-zona-de-strike--niveles); la recompensa por estrella nueva, en [Balance §5](../../balance/BALANCE.md#5-economía-de-fichas-parley). Se guarda la mejor marca del nivel.
11. **No hay ayudas** (D-16): ningún botón revela casillas ni cambia el tablero.
12. **Progresión:** 30 niveles en 4 tramos (Novato, Doble A, Triple A y Grandes Ligas). Superar un nivel (1★) abre el siguiente sin requisito de total de estrellas por tramo (D-32).
13. **Ritmo del mapa** (skill `level-design`): los niveles van en bloques de cinco con roles fijos (respiro o enseñanza, subida, subida, calentamiento y **jefe**), así que la dificultad sube en dientes de sierra. Una situación nueva se presenta primero en un nivel de respiro, donde fallar sale barato. Los roles están en [Balance §2](../../balance/BALANCE.md#2-zona-de-strike--niveles).

### La ronda de la meta
Es el momento que el playtest mostró como crítico: 6 de los 10 ponches del Director llegaron con la meta ya cumplida y sin cobrar.
1. El toque que destapa la pelota de la meta marca el nivel como superado y lo **guarda en ese instante** (si se recarga la página, ya está superado).
2. La primera estrella se llena y se queda encendida. El sello "¡Nivel superado!" aparece sobre el tablero y se va solo.
3. Debajo de la barra aparece, y se queda hasta el siguiente toque o hasta cobrar: **"¡Nivel superado! Cobra tus fichas o sigue por la estrella."** Si en esa ronda ya alcanzó la 3★, dice "¡Tres estrellas! Ya puedes cobrar tus fichas."
4. **Cobrar** pasa de secundario a principal (amarillo) y su dato sigue siendo "Si cobras ahora: {fichas} fichas".
5. La barra de meta se convierte en la barra de la siguiente estrella: "Siguiente estrella: {k} de {pelotas} pelotas". Las estrellas que el jugador ya tenía de antes en ese nivel se ven con un ✓.
6. **Nunca** se dice "¡casi!", "estás a una" ni nada que mida lo cerca que está un ponche (DG-05). Si después sale ponche, el texto es neutral (ver [Textos de ejemplo](#textos-de-ejemplo)).

## Simplicidad
Aplica la [Guía de simplicidad](../simplicidad/design.md) con D-23.

### Qué se ve y qué va al panel
| Dato | Dónde se ve |
|---|---|
| "Si cobras ahora: {fichas} fichas" | **Pantalla de juego (dato 1)**, encima del botón Cobrar. Antes de la primera pelota dice "Destapa una casilla para empezar" |
| Barra de meta "{k} de {meta} pelotas" (y después, de la siguiente estrella) | **Pantalla de juego (dato 2)**, debajo del tablero |
| Número de ponches del nivel | Tarjeta del nivel y "ℹ Probabilidades" |
| Pelotas de cada estrella | La barra, cuando ya hacen falta (tras la meta); tabla completa en "ℹ Probabilidades" |
| Multiplicador actual y tabla de multiplicadores | "ℹ Probabilidades" |
| Probabilidad del próximo toque y de superar el nivel | "ℹ Probabilidades" |
| Saldo de fichas | Cabecera del lobby, del mapa, de la tarjeta y de Resultados; **no** durante la ronda |
| Huella de la ronda, semilla y verificación | "ℹ Probabilidades" → "Ronda verificable", disponible antes del primer toque; la semilla, en Resultados → "Verificar ronda" |
| Nivel de jugador ganado | Barra de nivel de jugador en Resultados (cuando ya está desbloqueada, [Metajuego](../metajuego/design.md#desbloqueo-progresivo)); las cifras, en Perfil |

### Panel "ℹ Probabilidades"
Se abre con un toque desde la tarjeta, la pantalla de juego (también en la práctica) y Resultados. No pausa nada porque no hay tiempo que corra, y al cerrarlo se vuelve exactamente al mismo punto.
1. La regla en una frase: "Llega a la meta y pasas el nivel."
2. **Ahora mismo:** "Quedan {tapadas} casillas tapadas; {ponches} esconden un ponche. Próximo toque: {p} % de pelota."
3. Probabilidad de superar el nivel jugando hasta la meta y de alcanzar cada estrella ([Balance §2](../../balance/BALANCE.md#2-zona-de-strike--niveles), [§7](../../balance/BALANCE.md#7-resultados-de-simulación)).
4. Tabla por pelotas: fichas que te llevarías, multiplicador y probabilidad de llegar.
5. "Cómo se calcula": la fórmula y el `factor` ([Balance §2](../../balance/BALANCE.md#2-zona-de-strike--niveles)).
6. "Ronda verificable": la huella de la ronda y qué significa ([Balance §1](../../balance/BALANCE.md#1-rng-y-juego-limpio)).
7. "Repetir la práctica".

### Botón principal por momento
| Momento | Botón principal | Secundarios |
|---|---|---|
| Tarjeta del nivel | "¡A batear! · {entrada} fichas" | ℹ Probabilidades · Mapa |
| Tarjeta, con saldo menor que la entrada | "Recarga gratis" ([Metajuego](../metajuego/design.md#fichas-parley)) | Mapa |
| Ronda, antes de la meta | Ninguno: el paso obvio es tocar el tablero | Cobrar (con contorno, desde la primera pelota) · ℹ |
| Ronda, con la meta alcanzada | **Cobrar** (amarillo) | Seguir tocando el tablero · ℹ |
| Práctica: tablero | Como en la ronda | ℹ |
| Práctica: final | "¡Al Nivel 1!" | Repetir práctica |
| Resultados, **nivel superado** (cobró o salió ponche después de la meta) | **"Siguiente nivel"**: lleva a la tarjeta del nivel siguiente y no cobra nada hasta "¡A batear!" | Revancha · {entrada} fichas · Mapa · ℹ |
| Resultados, nivel **no** superado (ponche o cobro antes de la meta) | **"Revancha · {entrada} fichas"** | Mapa · ℹ |
| Resultados, nivel superado pero el siguiente pide más estrellas del tramo | "Revancha · {entrada} fichas", con la línea "Para abrir {tramo} te faltan {n} estrellas" | Mapa · ℹ |
| Resultados del Nivel 30 superado | "Ver el mapa" | Revancha · {entrada} fichas |

## Números
Todos los valores viven en Balance o en la guía; aquí solo está su dirección.

| Dato | Hogar |
|---|---|
| Ponches, rol, meta (y sus pelotas) y metas de 2★ y 3★ por nivel | [Balance §2](../../balance/BALANCE.md#2-zona-de-strike--niveles) |
| `factor` del multiplicador y tabla de multiplicadores | [Balance §2](../../balance/BALANCE.md#2-zona-de-strike--niveles) |
| Tablero de la práctica guiada | [Balance §2](../../balance/BALANCE.md#2-zona-de-strike--niveles) |
| Estrellas que pide cada tramo | [Balance §2](../../balance/BALANCE.md#2-zona-de-strike--niveles) |
| Tasa de superación esperada por nivel | [Balance §7](../../balance/BALANCE.md#7-resultados-de-simulación) |
| Entrada por tramo, tope por ronda, recompensa por estrella nueva y XP por ronda | [Balance §5](../../balance/BALANCE.md#5-economía-de-fichas-parley) y [§6](../../balance/BALANCE.md#6-curva-de-xp-y-racha) |
| Semilla, *commit-reveal* y verificación | [Balance §1](../../balance/BALANCE.md#1-rng-y-juego-limpio) |
| Límite de datos en pantalla, de palabras por frase y de segundos hasta el primer toque | [Guía de simplicidad](../simplicidad/design.md#reglas) |

## Controles
| Acción | Táctil | Mouse | Teclado |
|---|---|---|---|
| Destapar | Tocar la casilla | Clic en la casilla | Flechas o WASD para mover el foco; Enter o Espacio para destapar |
| Cobrar | Botón Cobrar (abajo, separado de la cuadrícula) | Clic en Cobrar | C |
| Botón principal de Resultados (Siguiente nivel o Revancha) | Botón grande | Clic | Enter |
| Revancha (cuando es secundario; cobra la entrada) | Botón Revancha | Clic | R |
| ℹ Probabilidades | Botón "ℹ Probabilidades" | Clic | I |
| Pausa o salir | Botón atrás | Clic | Esc |

- La cuadrícula es un solo grupo de foco con tabulación itinerante (*roving tabindex*): Tab entra y sale del tablero, y las flechas se mueven dentro de él.
- El botón Cobrar queda separado de la última fila por un espacio amplio, para que un doble toque en el tablero no cobre por error.
- Enter en Resultados activa siempre el botón principal; nunca cobra una entrada sin que el texto del botón lo diga.

## Pantallas y HUD
- **Mapa de Zona de Strike:** los 30 niveles en un camino que atraviesa los 4 tramos, con las estrellas de cada nivel y el nivel actual resaltado.
- **Tarjeta del nivel** (≤ 3 datos): "Nivel {n} · {tramo}" · "{ponches} ponche(s) escondido(s)" · "Meta: {pelotas} pelotas" · tres estrellas (íconos) · "¡A batear! · {entrada} fichas" · "ℹ Probabilidades".
- **Pantalla de juego:**
  - **Arriba:** atrás · "Nivel {n}" · botón "ℹ Probabilidades".
  - **Centro:** el tablero. En la práctica, encima, el aviso fijo y el globo de Gumersindo.
  - **Debajo:** la barra de meta (dato 2) · "Si cobras ahora: {fichas} fichas" (dato 1) · botón **Cobrar**.
- **Resultados** (≤ 3 datos en la vista inicial): tablero revelado · frase del resultado · fichas ganadas · estrellas (íconos) · barra de nivel de jugador, si ya está desbloqueada · botón principal según la tabla · "Ver detalle" (entrada, multiplicador, XP, misiones y "Verificar ronda").

## Feedback por evento
Los tiers usan los valores de la skill [game-feel](../../../.claude/skills/game-feel/SKILL.md#tiers). **Audio (D-27):** todo se sintetiza por código con Web Audio (osciladores, ruido y filtros), sin archivos descargados, en los buses SFX, UI y Ambiente del [GDD](../../GDD.md#dirección). No hay voces grabadas ni sintetizadas: lo que dicen Gumersindo, el umpire y el narrador aparece como texto. Los valores finos del sonido los fija D5 con la skill `audio-design`.

| Evento | Tier | Visual | Sonido sintetizado (bus) |
|---|---|---|---|
| Foco o *hover* en una casilla | small | La casilla se eleva un poco y gana un borde de luz | Tic corto y suave (UI) |
| Indicación de Gumersindo (práctica) | small | El globo entra con un deslizamiento corto, sin tapar el tablero | Tic doble (UI) |
| Destapar una pelota | small | La casilla se voltea con *squash and stretch*; "Si cobras ahora" cuenta hacia arriba con un *pop* y la barra avanza | "Toc" de guante: ráfaga corta de ruido filtrado sobre un tono grave; sube un poco de tono con cada pelota seguida, con un tope (SFX) |
| Llegar a la meta (nivel superado) | medium | Sello "¡Nivel superado!" que se va solo, la primera estrella se llena y se queda, Cobrar pasa a amarillo y aparece el mensaje de la meta. No frena el siguiente toque | Campana: dos o tres tonos puros con caída larga (SFX) |
| Alcanzar la 2★ o la 3★ en la ronda | medium | La estrella se llena y se queda; mensaje "¡Estrella! Es tuya." | Arpegio ascendente de tres notas (SFX) |
| Ponche antes de la meta | medium | La casilla muestra la "K" con una sacudida corta; el resto del tablero se oscurece antes de revelarse | Golpe grave con un barrido de ruido descendente, a volumen moderado (SFX) |
| Ponche después de la meta | medium | Igual que el anterior; las estrellas alcanzadas **siguen encendidas** y no se anima ninguna pérdida | Igual que el anterior |
| Revelado final del tablero | small | Todas las casillas se voltean a la vez en un barrido rápido, sin suspenso | Barrido suave de ruido (UI) |
| Cobrar antes de la meta | medium | Las fichas vuelan al saldo con un conteo rápido | Cascada corta de tonos agudos tipo moneda (SFX) |
| Cobrar con el nivel superado | large | En Resultados: explosión de fichas, conteo grande, *zoom* leve al saldo y las estrellas ganadas que caen una por una | Cascada de monedas más larga y público sintetizado: ruido filtrado que sube y baja como una ovación (SFX + Ambiente) |
| Abrir "ℹ Probabilidades" | small | El panel sube desde abajo; el tablero queda quieto detrás | Tic (UI) |
| Tres estrellas o tramo nuevo desbloqueado | large | En el mapa: confeti y una pancarta del tramo nuevo | Acorde ascendente corto (SFX) |

- El *pop* y el sonido de la pelota escalan con las pelotas seguidas, pero **no** con lo "cerca" que esté un ponche: el juego no sabe ni insinúa dónde están.
- Perder nunca pasa de `medium` (GDD). Ninguna animación bloquea el siguiente toque más allá del volteo de la casilla.
- **Sin música** en esta entrega. [ASSUMPTION]

## Ganchos de retención honestos
- **El siguiente paso, a la vista:** tras superar el nivel, "Siguiente nivel" es el botón grande; la Revancha sigue a un toque como secundario.
- **Revancha instantánea:** un toque en Resultados arranca el mismo nivel con una semilla nueva y una huella nueva, sin pantalla de carga. El botón siempre muestra la entrada que cobra.
- **Estrellas que se quedan (D-26):** lo que alcanzas es tuyo; arriesgarse por la estrella nunca te quita el nivel (D-24).
- **Progreso visible:** el mapa por tramos y, cuando se desbloquea, la barra de nivel de jugador.
- **Misiones** (cuando se desbloquean, [Metajuego](../metajuego/design.md#desbloqueo-progresivo)): por ejemplo, "Cobra N veces en Zona de Strike" ([Balance §5](../../balance/BALANCE.md#5-economía-de-fichas-parley)).
- **Lo que no se hace:** no hay temporizador por toque, no hay "doble o nada" tras cobrar, no se ofrece "recuperar" la entrada perdida, no se venden fichas y no se cambia la dificultad según tus resultados.

## Transparencia y juego limpio
- **Probabilidades a un toque (D-23):** "ℹ Probabilidades" está en la tarjeta, en el juego (también en la práctica) y en Resultados, con la probabilidad exacta del próximo toque, la de superar el nivel y la tabla completa.
- **Práctica honesta (D-22):** el aviso dice desde el primer segundo que los 3 primeros toques son pelota, y al final se ve dónde estaba el ponche. No hay trampa oculta ni premio en juego.
- **Dónde estaban los ponches:** al terminar la ronda, ganes o pierdas, se revelan todas las casillas. Los ponches no destapados se marcan con la "K" en contorno y las pelotas no destapadas, en gris.
- **Sin casi-premios (DG-05):** tras un ponche no hay mensajes de "¡estabas a una!" ni se resalta una casilla "que te hubiera salvado". El texto de derrota es siempre neutral.
- **Verificable:** antes del primer toque, la huella de la semilla está en "ℹ Probabilidades" → "Ronda verificable"; en Resultados se publica la semilla y cualquiera puede recalcular el tablero ([Balance §1](../../balance/BALANCE.md#1-rng-y-juego-limpio)).
- **La meta asegurada no toca el azar:** D-24 solo cambia cuándo cuenta el nivel como superado; probabilidades y pagos siguen siendo los publicados.

## Accesibilidad
- **Reducir movimiento:** sin sacudida, *zoom* ni confeti; el volteo se cambia por un fundido corto.
- **Reducir destellos:** los destellos se cambian por un tinte fijo, con tres destellos por segundo como máximo en todo caso.
- **Sin depender del color:** la pelota (círculo con costuras), el ponche (letra "K" en un rombo) y las casillas tapadas tienen formas distintas; Cobrar dice su estado con texto, no solo con el amarillo.
- **Objetivos táctiles:** cada casilla mide 44 px o más por lado, con separación entre casillas, también a 360 px de ancho.
- **Lector de pantalla:** cada casilla se anuncia como "Fila 2, columna 3, tapada". Tras destapar, una región *aria-live* dice "Pelota. Si cobras ahora: {fichas} fichas. {k} de {meta} pelotas", "Nivel superado. Cobra tus fichas o sigue por la estrella" o "Ponche. Ronda terminada". Las indicaciones de Gumersindo y el aviso de la práctica también se leen.
- **Sin sonido:** cada evento sonoro tiene su equivalente visual; todas las frases ya son texto (D-27).

## Textos de ejemplo
- Aviso de la práctica: "Práctica sin fichas: tus 3 primeros toques siempre son pelota."
- Tarjeta del nivel: "Nivel {n} · Doble A. {ponches} ponches escondidos. Meta: {pelotas} pelotas."
- Botón de inicio: "¡A batear! · {entrada} fichas"
- Primera pelota: "¡Pelota! Sigue leyendo la zona."
- Pelotas seguidas: "¡Qué ojo tienes, chamo!" · "¡Esa zona es tuya!"
- Meta: "¡Nivel superado! Cobra tus fichas o sigue por la estrella."
- Estrella: "¡Estrella! Es tuya."
- Ponche antes de la meta: "¡Te poncharon, pana! ¿Revancha?"
- Ponche después de la meta: "¡Ponche! El nivel ya es tuyo; las fichas de esta ronda, no."
- Cobro antes de la meta: "Te llevas {fichas} fichas. Para pasar el nivel, llega a la meta."
- Cobro con el nivel superado: "¡Cobraste, mi pana! Te llevas {fichas} Fichas Parley."
- Tres estrellas: "¡Tres estrellas! Eso fue de Grandes Ligas."
- Revelado: "Así estaba la zona."

*Lo que va entre llaves se rellena con el valor real de la ronda o de Balance.*

## Casos límite
- **Ponche después de la meta:** el nivel y las estrellas alcanzadas quedan guardados; se pierden la entrada y las fichas de la ronda. Resultados lo trata como nivel superado ("Siguiente nivel" principal).
- **Recargar justo después de alcanzar la meta:** el nivel ya está superado, porque se guarda en ese toque. La ronda se reanuda igual (DG-02), con la meta cumplida y Cobrar como principal.
- **Recargar, cerrar la pestaña o perder la conexión a mitad de ronda o de práctica:** la ronda se guarda con su semilla y se reanuda igual al volver (DG-02). Recargar no da un tablero nuevo.
- **Salir tras pagar la entrada y antes del primer toque:** la ronda queda guardada y se reanuda (DG-02); la entrada no se cobra dos veces.
- **Toques repetidos o multitáctil:** solo cuenta el primer toque; durante el volteo no se acepta otro.
- **Cobrar y destapar a la vez:** gana la acción que llegó primero; la otra se descarta.
- **Destapar todas las pelotas:** cobro automático con las estrellas alcanzadas.
- **Abrir "ℹ Probabilidades" en mitad de la ronda:** no cambia nada; al cerrar, todo sigue igual.
- **Pausa:** no hay tiempo que corra, así que la pausa solo tapa el tablero.
- **Saldo menor que la entrada:** el botón de inicio ofrece la recarga gratis ([Metajuego](../metajuego/design.md#fichas-parley)) en lugar de bloquear.
- **Ronda a medias cuando aparece el recordatorio de sesión:** el aviso espera a que termine la ronda ([Metajuego](../metajuego/design.md#juego-responsable)).
- **Borrar el progreso:** la práctica vuelve a salir la próxima vez.

## Interacciones
| Feature | Relación |
|---|---|
| [Guía de simplicidad](../simplicidad/design.md) | Límites de datos, léxico, botón principal y práctica |
| [Metajuego](../metajuego/design.md) | Fichas, desbloqueo progresivo, nivel de jugador, misiones, ranking y HUD común |
| [Universo](../universo/design.md) | Gumersindo como guía de la práctica, el umpire y el narrador (como texto) |

## Fuera de alcance
- **Modo libre** (el jugador elige cuántos ponches): **aplazado** porque añadiría números (D-27). Queda como `idea` en el [GDD](../../GDD.md#índice-de-features).
- Voces grabadas o sintetizadas y música en archivo (D-27).
- Ayudas de cualquier tipo (D-16), compra de fichas, multijugador en vivo, autojuego (*autoplay*) y tableros de otro tamaño.

## Preguntas abiertas
- ✅ Cerradas en **D-27, D-29, D-32, D-36 (M2)**: cada nivel superado (1★) abre el siguiente sin total de estrellas (D-32); la práctica muestra "fichas de práctica" del N1 sin pagarlas (D-29); el premio fijo de estrella nueva se paga incluso con ponche en el N1 (D-29), mientras que desde N2–N30 exige cobrar (D-36 M2); sin música en esta entrega (D-27); saldo oculto durante la ronda (D-23).

## Historial
- 2026-11-23: diseñado (primer borrador de D1-Docs).
- 2026-11-23 (v0.2): entrada en fichas por intento (D-13), 3★ como triple de la meta y sin ayudas (D-16), pagos redondeados hacia abajo y roles de nivel alineados con Balance.
- 2026-11-26 (v0.3): tras el playtest del prototipo (D-21): práctica guiada con Gumersindo (D-22); pantalla con solo "Si cobras ahora" y la barra de meta, y el resto en "ℹ Probabilidades" (D-23); meta asegurada (D-24); estrellas por alcance (D-26); Resultados con "Siguiente nivel" como principal tras superar el nivel (antes, Revancha); modo libre aplazado, audio sintetizado y frases como texto (D-27). Se quitan los supuestos del modo libre.
- 2026-12-15 (v0.4): estado `implemented` y sincronización D-36 (M2) / D-38 / D-40: meta asegurada acotada al N1 (`hasSecuredTarget(1)`), cero metas de 1 toque (`goalPicks ≥ 2`), entrada directa desde lobby + botón "Mapa" y pancarta responsiva compartida en `game-shell.css`.
