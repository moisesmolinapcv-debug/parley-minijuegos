# Metajuego

**Status:** implemented · **Updated:** 2026-12-15 (v0.5, D-38, D-39) · [Implementation](implementation.md) · [Testing](testing.md) · [GDD](../../GDD.md) · [Economía en Balance](../../balance/BALANCE.md#5-economía-de-fichas-parley) · [XP y racha en Balance](../../balance/BALANCE.md#6-curva-de-xp-y-racha) · [Guía de simplicidad](../simplicidad/design.md) · [Backend futuro](../../BACKEND_REQUISITOS.md)

Es la capa que une los tres juegos y le da al jugador un motivo para volver mañana: el lobby, el perfil local, el **nivel de jugador** (XP y rango en una sola barra), las **Fichas Parley**, la racha de 7 días, las misiones, el ranking semanal simulado, el catálogo de **PREMIOS DEMO**, los ajustes y el juego responsable. Todo vive en el navegador del jugador (`localStorage`, D-10). Para que nadie se abrume, **las funciones aparecen de a una** (D-25): la primera vez solo se ven las fichas, el mapa de niveles y las estrellas, y el resto llega cuando hace falta, con una frase que lo explica ([Desbloqueo progresivo](#desbloqueo-progresivo)). Sirve a los pilares *Progreso que se ve* y *Simple para quien nunca ha jugado*, con la línea roja del [Plan Maestro §3](../../../PLAN_MAESTRO.md#3-marco-ético-y-de-cumplimiento-línea-roja) como límite: el metajuego invita a volver, pero nunca presiona con engaños.

## Fantasía y verbo central
- **Fantasía:** "soy un fanático con carrera propia en la Liga Estelar: subo de recién llegado a Leyenda y mi nombre aparece en el ranking".
- **Verbo central:** **reclamar** (bono, misiones, recompensas). **Verbo secundario:** **elegir** (qué juego, qué misión, qué premio).

## Bucle de una visita
Es la visita de un jugador que ya lo tiene todo desbloqueado. Lo que ve un jugador nuevo está en [Desbloqueo progresivo](#desbloqueo-progresivo).
1. **Entrada (pocos segundos):** el aviso +18 la primera vez y luego el lobby, que abre con la tarjeta de la racha del día lista para reclamar.
2. **Reclamar el bono diario:** un toque, la animación del día en el calendario y las fichas que vuelan al saldo.
3. **Leer las misiones del día:** tres tarjetas cortas y una semanal, con su progreso.
4. **Elegir un juego:** cada tarjeta de juego muestra el nivel actual y las estrellas totales. Se juegan rondas; cada intento paga su entrada en fichas (D-13).
5. **Volver al lobby:** las misiones avanzaron solas. Se reclaman las completas, la barra de nivel de jugador sube y, si toca, aparece la subida de nivel.
6. **Mirar el ranking y los PREMIOS DEMO.** Fin de la visita, o el recordatorio de sesión si se cumplió el tiempo elegido.

## Reglas

### Lobby
1. Con todo desbloqueado se muestra, de arriba abajo (**D-38**): cabecera (logo Parley, saldo de fichas, avatar y la barra de nivel de jugador) · **las tres tarjetas de juego** (foco principal en móvil, con entrada directa al juego activo `#/juego/<id>` y botón secundario *"Mapa"` `#/juego/<id>/mapa`) · tarjeta de días seguidos · misiones del día y la semanal · tu puesto en el ranking semanal · acceso a PREMIOS DEMO · pie (juego responsable, ajustes y el acceso a la oferta principal de Parley). Un jugador nuevo ve solo una parte ([Desbloqueo progresivo](#desbloqueo-progresivo)).
2. El acceso a la oferta principal de Parley vive **solo** en el pie del lobby, después del +18. Nunca aparece en Resultados, tras una derrota ni dentro de un juego (DG-06, aprobada).

### Desbloqueo progresivo
Regla de D-25: la primera vez solo se ven **las fichas, el mapa de niveles y las estrellas**; el resto aparece **de a una función**, con una frase que la explica. Vale para todos los juegos. La tabla de desbloqueos que lee la plataforma, con sus condiciones exactas, y las recompensas de cada función son de Balance ([§5](../../balance/BALANCE.md#5-economía-de-fichas-parley) y [§6](../../balance/BALANCE.md#6-curva-de-xp-y-racha)); aquí está lo que ve el jugador.

- **Antes de desbloquearse, una función no corre:** la racha no se cobra, las misiones no cuentan y el ranking no suma. Nada se pierde porque nada se acumula. La XP sí se gana desde la primera ronda: lo que se desbloquea es la barra que la muestra.

- **Siempre visibles, desde el primer segundo** (mínimos de juego responsable, [Plan Maestro §3](../../../PLAN_MAESTRO.md#3-marco-ético-y-de-cumplimiento-línea-roja)): el aviso +18, el enlace de ayuda de juego responsable y Ajustes (con el recordatorio de sesión y la pausa voluntaria), en el pie del lobby.
- **Cómo se presenta una función nueva:** una tarjeta "Nuevo" con su frase de una línea, sin cifras, que no cambia el botón principal de la pantalla. En el lobby, la sección nueva lleva la etiqueta "Nuevo" hasta el primer toque.
- **Una por pantalla:** si dos funciones se desbloquean en el mismo momento, se presenta una y la otra espera a la siguiente pantalla ([Guía de simplicidad](../simplicidad/design.md#reglas), S-07 y S-14).

**Secuencia de un jugador nuevo**

| Momento | Qué aparece | Frase de una línea | Dónde |
|---|---|---|---|
| **Primera visita**, al entrar | Aviso +18 (desbloquea directo el lobby; apodo y avatar se ofrecen tras la 1.ª ronda, D-29) | Texto del aviso +18 | Pantalla de entrada |
| **Primera visita**, lobby | Solo: logo, **saldo de fichas**, la tarjeta de cada juego con sus **estrellas** y el pie | "Estas son tus Fichas Parley: con ellas juegas. Nunca se compran." | Cabecera del lobby, la primera vez |
| **Primera visita**, primer toque en un juego | Su práctica o primera ronda guiada (por ejemplo, la de [Zona de Strike](../zona-de-strike/design.md#práctica-guiada)) | (las indicaciones de cada juego) | Pantalla de juego |
| **Primera visita**, la primera vez que se ve el **mapa de niveles** | El mapa del juego | "Tu camino: supera un nivel y se abre el siguiente." | Mapa |
| **Primera visita**, primera estrella | La estrella en el mapa y en la tarjeta del juego | La da el juego ("¡Nivel superado! Cobra tus fichas o sigue por la estrella.") | Pantalla de juego |
| **Tras la primera ronda con fichas** (la práctica no cuenta; condición exacta en la tabla de Balance) | La **barra de nivel de jugador** (rango y nivel juntos) y el avatar en la cabecera [ASSUMPTION: el avatar llega con la barra] | "Este es tu nivel de jugador: sube con cada ronda." | Resultados y, desde entonces, cabecera del lobby |
| **Al superar el N3** (de cualquier juego) | **Misiones** del día | "Misiones: retos cortos de cada día que dan fichas extra." | Tarjeta "Nuevo" en Resultados; sección del lobby |
| Al reclamar la primera misión | La **misión semanal** | "La misión de la semana: suma misiones diarias y gana más." [ASSUMPTION] | Sección de misiones |
| **Segunda visita** (volver otro día del calendario) | **Racha** de 7 días, con el calendario y su recompensa del día | "¡Volviste! Cada día seguido que vuelves, te espera un regalo." | Primera tarjeta del lobby |
| Al ganar el primer comodín de racha | El **comodín de racha** | "Tu comodín cuida tus días seguidos si un día faltas." | Tarjeta de la racha |
| **Al llegar al N5** (de cualquier juego; ver Preguntas abiertas) | **Ranking** semanal (con rivales SIMULADO) y **PREMIOS DEMO** [ASSUMPTION: los premios llegan con el ranking] | "Ranking: cada semana compites por PREMIOS DEMO con rivales simulados." | Tarjeta "Nuevo" en Resultados; sección del lobby |

- Volver **el mismo día** no cuenta como segunda visita: el lobby sigue igual hasta que se cumpla otro disparador.
- La racha empieza a contar el día en que aparece: la segunda visita es el día 1 y la primera visita no da bono diario, porque el saldo inicial ya es la bienvenida. [ASSUMPTION]
- Las misiones solo proponen juegos que el jugador ya puede jugar ([Balance §5](../../balance/BALANCE.md#5-economía-de-fichas-parley)). [ASSUMPTION]
- Lo desbloqueado no se vuelve a esconder. "Borrar mi progreso" reinicia la secuencia.

### Perfil local
3. La primera vez se pide solo un **apodo** (con filtro de palabras ofensivas) y un **avatar** de una galería de fanáticos y peloteros inventados del [Universo](../universo/design.md). No se piden nombre real, correo, teléfono ni cédula.
4. Opcional: un **equipo favorito** de los 8 de la liga, que tiñe el marco del perfil y pone a su mascota en el lobby.
5. El perfil muestra el nivel global, el rango, la XP, las estrellas por juego, la mejor distancia del Derby y los cosméticos desbloqueados.
6. **Borrar mi progreso** está en Ajustes, con doble confirmación, y elimina todo lo guardado en el navegador.

### XP y nivel global
7. Se gana XP al terminar rondas, superar niveles, ganar estrellas y completar misiones ([Balance §6](../../balance/BALANCE.md#6-curva-de-xp-y-racha)). La XP nunca se pierde.
8. Los niveles globales se agrupan en **rangos** criollos propios, que no usan los nombres de los tramos de los juegos; los nombres de los rangos y sus umbrales están en [Balance §6](../../balance/BALANCE.md#6-curva-de-xp-y-racha).
9. Subir de nivel da fichas y, en algunos niveles, un avatar o un marco nuevo. La tabla está en [Balance §6](../../balance/BALANCE.md#6-curva-de-xp-y-racha).
10. **Una sola barra de "nivel de jugador"** (D-25): en la interfaz principal, XP y rango se ven juntos en una barra con el nombre del rango y el número de nivel ("{rango} · Nivel {n}"). La palabra "XP" y las cifras de XP no aparecen en la interfaz principal; están en Perfil ([Guía de simplicidad](../simplicidad/design.md#léxico)). La barra aparece con la primera subida de nivel ([Desbloqueo progresivo](#desbloqueo-progresivo)).

### Fichas Parley
11. **Se ganan** con el saldo inicial de bienvenida, el bono diario, la racha, las misiones, la subida de nivel, las estrellas nuevas, los premios de las rondas (cobros de Zona de Strike y Subida al Palco, jonrones del Derby) y los sobres del Derby ([Balance §5](../../balance/BALANCE.md#5-economía-de-fichas-parley)).
12. **Se gastan** en las **entradas por intento** de los tres juegos (D-13), en cosméticos (avatares, marcos, bates y gorras del universo) y en el **canje simulado** de PREMIOS DEMO. Las entradas, los precios de los cosméticos y los del canje están en [Balance §5](../../balance/BALANCE.md#5-economía-de-fichas-parley).
13. **Nunca** se compran con dinero, ni se venden, transfieren, regalan entre jugadores o cambian por dinero o saldo de Parley. No existe ningún botón de "comprar fichas" (Plan §3).
14. **Recarga gratis "del bullpen":** si el saldo no alcanza para la entrada más cara, se repone gratis y sin espera, las veces que haga falta, para que nadie se quede sin jugar. El umbral y la cantidad están en [Balance §5](../../balance/BALANCE.md#5-economía-de-fichas-parley). Es la única recarga que existe.

### Racha de 7 días
15. El bono del día se **reclama con un toque** (no se entrega solo), una vez por día del calendario local del dispositivo. [ASSUMPTION]
16. El calendario muestra los 7 días con su recompensa a la vista; la recompensa crece cada día y el día 7 trae un **cofre especial** ([Balance §6](../../balance/BALANCE.md#6-curva-de-xp-y-racha)). Después del día 7 vuelve a empezar en el día 1.
17. Si pasa un día entero sin reclamar, la racha vuelve al día 1, salvo que se use un **comodín de racha**. Los comodines se ganan en el cofre del día 7 y con la misión semanal, se guardan hasta un tope y nunca se compran ([Balance §6](../../balance/BALANCE.md#6-curva-de-xp-y-racha)).
18. Al volver tras perder un día con un comodín guardado, el juego pregunta "¿Usar tu comodín de racha?". Nunca se gasta solo.
19. El mensaje al romperse la racha es neutral y sin culpa; no hay cuentas regresivas que asusten.

### Misiones
20. Hay **3 misiones diarias** y **1 semanal**. Las diarias se renuevan a medianoche local y la semanal, el lunes. Las del día salen de una semilla de la fecha: son las mismas para todos y no dependen de cómo juega cada uno ([Balance §5](../../balance/BALANCE.md#5-economía-de-fichas-parley)).
21. Cada misión dice su meta con números y su recompensa ([Balance §5](../../balance/BALANCE.md#5-economía-de-fichas-parley)). El progreso cuenta solo y la recompensa se reclama con un toque.
22. Una vez al día se puede **cambiar** una misión diaria por otra. [ASSUMPTION]
23. **Tipos de misión permitidos:**

    | Tipo | Ejemplo |
    |---|---|
    | Jugar un juego | "Juega N rondas de Derby" |
    | Lograr algo | "Cobra N veces en Zona de Strike", "Batea N jonrones" |
    | Progresar | "Saca 3★ en un nivel nuevo", "Supera una torre jefe" |
    | Variedad | "Juega los tres juegos hoy" |
    | Habilidad | "Logra una racha de N jonrones", "Llega al piso meta sin cobrar antes" |

24. **Tipos prohibidos:** misiones de tiempo de juego ("juega N minutos"), las que piden perder, las que solo se cumplen jugando mucho más que una sesión normal y las que empujan al jugador a no cobrar nunca. Toda misión diaria se puede completar en una sesión de duración media (KPI del [Plan Maestro §2](../../../PLAN_MAESTRO.md#2-visión-del-producto)).

### Ranking semanal simulado
25. Hay un ranking por juego y uno global. Va de lunes a domingo, en hora local.
26. Los **puntos** son las fichas ganadas en premios de ronda durante la semana (cobros, jonrones y sobres), sin restar las entradas. No cuentan el bono diario, la racha ni las misiones, para que el ranking premie el juego y no la asistencia. [ASSUMPTION]
27. Los **rivales son simulados** (modo prueba) y llevan la etiqueta "SIMULADO" en su fila. Sus apodos salen del [Universo](../universo/design.md#rivales-simulados-del-ranking).
28. **Los puntajes de los rivales se generan al empezar la semana**, a partir de una semilla y siguiendo una curva fija de avance por día ([Balance §5](../../balance/BALANCE.md#5-economía-de-fichas-parley)). **No reaccionan a lo que haga el jugador** (DG-03): no hay rivales que "se acerquen" ni que se dejen ganar.
29. Al cerrar la semana se muestra el puesto final y los primeros puestos reciben un **PREMIO DEMO** ([Balance §5](../../balance/BALANCE.md#5-economía-de-fichas-parley)). Luego el ranking vuelve a cero.
30. **Autoexclusión del ranking:** en Ajustes, el jugador puede ocultarse. Sigue jugando, pero no aparece en el ranking ni recibe sus premios.

### PREMIOS DEMO
31. El catálogo muestra premios **inventados**, por ejemplo: la gorra oficial de los Cocuyos de Puerto Lucero, la camiseta de la Liga Estelar Parley, un palco VIP en el Gran Estadio Constelación o un bate firmado por "Míster Ponche" Lanzallamas. Ninguno es un producto ni una marca real (D-08, D-11).
32. Cada premio lleva la etiqueta **"PREMIO DEMO"**, visible en la tarjeta, en el detalle y en cualquier confirmación.
33. Los PREMIOS DEMO se obtienen de **dos formas**: por puesto en el ranking semanal y por **canje simulado** con fichas. **No hay sorteos.**
34. Cada premio muestra sus **bases**: cómo se gana (ranking o canje), su precio en fichas si se canjea ([Balance §5](../../balance/BALANCE.md#5-economía-de-fichas-parley)), cuántos hay y el texto fijo "Premio de demostración. No se entrega y no tiene valor comercial".
    - **Canje simulado:** canjear descuenta las fichas y muestra "¡Listo! Esto es una demostración: no vas a recibir ningún producto". No pide dirección ni ningún dato personal.

### Ajustes
35. **Sonido:** un control deslizante por bus (Música, Efectos, Narrador, Interfaz y Público) y un botón para silenciar todo. Cada control empieza a media altura y en cero queda en silencio real (skill `audio-design`).
36. **Movimiento y destellos:** "Reducir movimiento" y "Reducir destellos". Si el sistema pide menos movimiento, ambos arrancan activos.
37. **Vibración:** activada o desactivada (solo donde el navegador la permita).
38. **Guía de timing del Derby (D-35):** el anillo de *timing* permanece siempre activo y **sin calibración** en esta entrega.
39. **Recordatorio de sesión:** desactivado, o cada 15, 30 o 60 minutos, con 30 por defecto.
40. **Juego responsable:** autoexclusión del ranking, pausa voluntaria, enlace de ayuda y borrar mi progreso (ver abajo).
41. **Verificación de rondas (`#/equidad`):** accesible directamente desde Ajustes ("Verificar mis rondas"), muestra el historial automático de las últimas 10 rondas con fichas de los 3 juegos y un formulario manual para validar el compromiso SHA-256 y reconstruir el tablero, la torre o los lanzamientos ([Balance §1](../../balance/BALANCE.md#1-rng-y-juego-limpio), [Backend futuro](../../BACKEND_REQUISITOS.md)).

### Juego responsable
42. **Aviso +18** en la primera entrada: "Este sitio es solo para mayores de 18 años. ¿Tienes 18 años o más?", con los botones "Sí, tengo 18 o más" y "No". Con "No" se muestra una pantalla de salida y no se puede entrar. La respuesta se guarda en el navegador y se vuelve a preguntar si se borran los datos.
43. **Recordatorio de sesión:** al cumplirse el tiempo elegido aparece un aviso **al terminar la ronda en curso** (nunca la interrumpe): "Llevas {minutos} minutos jugando. ¿Te tomas un descanso?". Los dos botones, "Tomar un descanso" (vuelve al lobby) y "Seguir jugando", tienen el mismo tamaño y peso visual.
44. **Pausa voluntaria:** el jugador puede bloquear los juegos en este navegador por 24 horas o 7 días. El lobby muestra hasta cuándo dura y no se puede deshacer antes de tiempo.
45. **Enlace de ayuda** de juego responsable siempre visible en el pie del lobby y en Ajustes. Su destino es un valor configurable, `{URL_JUEGO_RESPONSABLE}`, hasta que Parley entregue la URL.
46. **Sin notificaciones** en esta etapa. Si algún día existen, nacerán desactivadas y tendrán autoexclusión.
47. Ningún texto del juego insinúa que jugar más mejora las probabilidades, ni que las Fichas Parley, sus entradas o los PREMIOS DEMO tengan valor en dinero.

## HUD común de los juegos
Sigue la [Guía de simplicidad](../simplicidad/design.md#reglas).
- **Siempre:** botón atrás (al mapa) · nombre del nivel · botón **"ℹ Probabilidades"** (reglas, probabilidades, tabla de premios y ronda verificable, a un toque).
- **Fuera de la ronda** (mapa, tarjeta del nivel y Resultados): además, el saldo de fichas en la cabecera.
- **Durante la ronda:** solo los datos de cada juego, dos como máximo (S-01); el saldo no se muestra. [ASSUMPTION: es la lectura de D-23]
  - **Zona de Strike** (D-23): "Si cobras ahora: {fichas} fichas" y la barra de meta, con el botón **Cobrar**.
  - **Subida al Palco y Derby:** propuesta en sus notas ([Subida al Palco](../subida-al-palco/design.md#simplicidad), [Derby](../derby-de-jonrones/design.md#simplicidad)).
- **Antes de jugar:** el botón de inicio dice la entrada ("¡A batear! · {entrada} fichas"); si el saldo no alcanza, ofrece la recarga gratis.
- **En Resultados:** el botón principal es el siguiente paso obvio (S-08, DG-09): **"Siguiente nivel"** si el jugador superó el nivel y **"Revancha · {entrada} fichas"** si no. La Revancha siempre está a la vista, como principal o como secundario, con el mismo texto en los tres juegos.
- **Espacio seguro:** respeta las zonas seguras del sistema (*notch* y barra de gestos), y los botones de acción quedan al alcance del pulgar.

## Números
| Dato | Hogar |
|---|---|
| Fichas del bono diario, de la racha y del cofre del día 7, y tope de comodines | [Balance §6](../../balance/BALANCE.md#6-curva-de-xp-y-racha) |
| Curva de XP, nombres y umbrales de los rangos, y recompensas por nivel | [Balance §6](../../balance/BALANCE.md#6-curva-de-xp-y-racha) |
| Saldo inicial, entradas por intento, recarga gratis, tope por ronda y recompensa de estrellas | [Balance §5](../../balance/BALANCE.md#5-economía-de-fichas-parley) |
| Misiones, precios de cosméticos y de canje demo, y premios del ranking | [Balance §5](../../balance/BALANCE.md#5-economía-de-fichas-parley) |
| Curvas de los rivales simulados | [Balance §5](../../balance/BALANCE.md#5-economía-de-fichas-parley) |
| Simulación de la economía (fuentes contra gastos por semana) | [Balance §7](../../balance/BALANCE.md#7-resultados-de-simulación) |

## Controles
- **Táctil:** toques y desplazamiento vertical en el lobby; ningún gesto oculto es imprescindible.
- **Mouse:** clic en todo; los elementos tienen *hover* visible.
- **Teclado:** Tab y Shift+Tab recorren el lobby en orden de lectura, Enter o Espacio activan, Esc cierra diálogos y vuelve atrás. El foco siempre se ve y queda atrapado dentro de los diálogos abiertos.

## Pantallas y HUD
- **Aviso +18** → **Primera vez** (apodo, avatar y equipo opcional) → **Lobby**.
- **Perfil:** datos del jugador, estadísticas por juego y cosméticos.
- **Ranking (`#/ranking`):** tabla semanal simulada determinista por semana con **16 rivales** (`SIMULATED_RIVALS`, **D-39**) + tu fila destacada, podio Top 3 (`PREMIO DEMO`), división, distancia al siguiente puesto, aviso honesto `SIMULADO` y estado amable si está activa la autoexclusión.
- **PREMIOS DEMO (`#/premios`):** banner `PREMIO DEMO` (sin dinero real ni sorteos), catálogo `DEMO_REWARDS` de 6 premios ficticios (`1.500–20.000` fichas, **D-39**) canjeables con modal de confirmación previo (`confirmModal`) y sección de comprobantes demo persistidos.
- **Perfil (`#/perfil`) y cosméticos (`D-39`):** perfil local (también renderizado limpio con `profile === null` sin errores en consola, `D-40`), estadísticas por juego y equipo/desbloqueo de cosméticos del Derby (`DERBY_COSMETICS`) con categoría y nombre deduplicados (`D-38`).
- **Ajustes (`#/ajustes`) y Equidad (`#/equidad`):** secciones de Sonido (`HIDDEN_BUSES` oculta Música/Voz sin uso en D-27), Accesibilidad, Juego responsable, acceso directo al verificador `#/equidad` y Datos.
- **Cierre de semana:** puesto final, premio demo (si toca) y el nuevo ranking vacío.

## Feedback por evento
Tiers según la skill [game-feel](../../../.claude/skills/game-feel/SKILL.md#tiers); buses según el [GDD](../../GDD.md#dirección).

| Evento | Tier | Visual | Sonido (bus) |
|---|---|---|---|
| Botón pulsado | small | Escala breve hacia abajo y rebote | Clic (UI) |
| Reclamar el bono diario | medium | El día del calendario se sella y las fichas vuelan al saldo | Monedas y campanita (UI) |
| Cofre del día 7 | large | El cofre se abre con luz, confeti y el número grande | Fanfarria corta (Música, *stinger*) |
| Misión completada (en juego) | small | Aviso discreto arriba, sin tapar el HUD | Ding (UI) |
| Reclamar una misión | medium | La tarjeta se voltea y la recompensa vuela | Monedas (UI) |
| Subir de nivel de jugador | large | Banner del rango, el avatar con brillo y el desbloqueo | Ovación y "¡Subiste de nivel, pana!" (Ambiente + Voz) |
| Función nueva desbloqueada | medium | Tarjeta "Nuevo" con su frase de una línea; la sección del lobby lleva la etiqueta "Nuevo" hasta el primer toque | Campanita (UI) |
| Recarga gratis | small | Un relevista del bullpen trae un saco de fichas al saldo | "¡Llegó el relevo!" (Voz) |
| Subir de puesto en el ranking | small | La fila sube con *ease-out* | Tic ascendente (UI) |
| Cierre de semana con premio demo | large | Podio con la etiqueta PREMIO DEMO | Himno corto de la liga (Música) |
| Racha rota | small | El calendario vuelve al día 1 con un fundido suave | Ninguno |
| Recordatorio de sesión | ninguno | Diálogo sobrio, sin animación llamativa | Ninguno |

- **En la entrega de Zona de Strike (D-27):** estos sonidos se sintetizan por código, sin archivos descargados, y lo que la tabla pone en el bus Voz se muestra como texto.

## Ganchos de retención honestos
- **Bono diario y racha de 7 días:** la recompensa de cada día está a la vista y el comodín perdona un descuido. No hay cuentas regresivas que asusten ni mensajes de culpa.
- **Misiones cortas y claras,** que se completan jugando con normalidad.
- **Progreso visible:** la barra de nivel de jugador, las estrellas por juego y los cosméticos desbloqueados.
- **Una cosa a la vez (D-25):** cada función llega cuando el jugador ya puede usarla, con una frase; nada aparece de golpe.
- **Ranking semanal:** competencia con rivales simulados a la vista, con reglas fijas.
- **Lo que no se hace:** no hay fichas a la venta, ni entradas "con descuento" por tiempo limitado, ni bonos "solo por hoy" con temporizador, ni recompensas que se pierden si no entras a una hora, ni ofertas de la casa de apuestas en los momentos de frustración.

## Transparencia
- La racha y las misiones muestran su recompensa antes de cumplirse.
- El ranking dice en su propia pantalla que los rivales son simulados y cómo se calculan los puntos.
- Cada premio muestra sus bases y la etiqueta PREMIO DEMO.
- Ajustes guarda el historial de huellas y semillas para verificar cualquier ronda de Zona de Strike y Subida al Palco.

## Accesibilidad
- **Reducir movimiento y destellos:** en el lobby, sin confeti ni brillos; los cambios son fundidos cortos.
- **Sin depender del color:** las misiones completas llevan un visto (✓) y la palabra "Lista"; las etiquetas SIMULADO y PREMIO DEMO son de texto.
- **Objetivos táctiles** de 44 px o más; textos y contraste según la DoD de la Fase 2.
- **Lector de pantalla:** cada tarjeta tiene un nombre accesible ("Misión: batea N jonrones, llevas M"), los diálogos se anuncian y las subidas de nivel van a una región *aria-live*.

## Textos de ejemplo
- Aviso +18: "¡Épale! Este sitio es solo para mayores de 18 años. ¿Tienes 18 o más?"
- Salida: "Vuelve cuando seas mayor de edad. ¡Aquí te esperamos!"
- Bono: "¡Día {n} seguido! Reclama tus fichas."
- Cofre: "¡Siete días seguidos! Ábrelo, que te lo ganaste."
- Racha rota: "Volviste al día 1. ¡Arrancamos de nuevo!"
- Comodín: "Te saltaste un día. ¿Usas tu comodín?"
- Funciones nuevas: las frases de la tabla de [Desbloqueo progresivo](#desbloqueo-progresivo).
- Misión: "¡Misión cumplida! Reclama tu premio."
- Subida de nivel: "¡Subiste a {rango}, pana! Desbloqueaste un marco nuevo."
- Recarga gratis: "¡Llegó el relevo del bullpen! Te repusimos las fichas pa' que sigas jugando."
- Ranking: "Vas de {puesto} esta semana. Rivales: SIMULADO (modo prueba)."
- Premio: "PREMIO DEMO · Gorra oficial de los Cocuyos. Premio de demostración: no se entrega."
- Canje: "¡Listo! Esto es una demostración: no vas a recibir ningún producto."
- Recordatorio: "Llevas {minutos} minutos jugando. ¿Te tomas un descanso?"
- Pausa voluntaria: "Listo. Los juegos vuelven a abrir el {fecha}. ¡Descansa, pana!"

## Casos límite
- **Cambiar la hora del dispositivo** para adelantar la racha: en el prototipo no se puede impedir del todo. Se detecta si la hora retrocede y se bloquea el bono hasta que vuelva a avanzar. Se resuelve de verdad con servidor (Plan §7). [ASSUMPTION]
- **Varias pestañas abiertas:** la última que escribe gana. Al recuperar el foco, cada pestaña relee el estado guardado.
- **`localStorage` lleno o bloqueado** (modo incógnito): se juega con el progreso en memoria y se avisa que no se guardará.
- **Semana sin jugar:** el ranking muestra la semana actual vacía y la anterior en el historial.
- **Pausa voluntaria activa:** los juegos se ven bloqueados con la fecha de fin; el perfil y los ajustes siguen disponibles.
- **Borrar progreso:** también borra la respuesta del +18, que se vuelve a pedir, y devuelve el saldo inicial.
- **Saldo por debajo de la entrada más cara a mitad de sesión:** la recarga gratis aparece al volver al mapa o al pulsar el botón de inicio, nunca en mitad de una ronda. Es parte de las fichas, así que no espera a ningún desbloqueo.
- **Dos desbloqueos en el mismo momento** (por ejemplo, una ronda que abre a la vez la barra de nivel de jugador y otra función): Resultados presenta uno y el otro aparece al volver al lobby.
- **Superar el N3 o llegar al N5 en otro juego antes que en Zona de Strike:** cuenta igual; dispara el primer juego que llegue, como en la tabla de Balance.
- **Un perfil de la versión anterior,** que ya lo veía todo: no se le esconde nada; el desbloqueo progresivo solo se aplica a perfiles nuevos. [ASSUMPTION]
- **Pausa voluntaria activa:** el desbloqueo no avanza porque no se juega.

## Interacciones
| Feature | Relación |
|---|---|
| [Zona de Strike](../zona-de-strike/design.md) | Entradas, premios por cobro, misiones y ranking |
| [Subida al Palco](../subida-al-palco/design.md) | Entradas, premios por cobro, misiones, ranking y cosméticos de torre jefe |
| [Derby de Jonrones](../derby-de-jonrones/design.md) | Entradas, premios por jonrones, sobres, misiones, ranking y calibración |
| [Universo](../universo/design.md) | Avatares, equipos favoritos, rivales simulados y premios demo |

## Fuera de alcance
- Login de Parley, cuentas en servidor, amigos, chat, compras, sorteos, notificaciones *push*, cromos, eventos de temporada y recompensa de regreso (son `idea` en el [GDD](../../GDD.md#índice-de-features)).

## Preguntas abiertas
- [ASSUMPTION] La racha usa el día local del dispositivo y bloquea el bono si la hora retrocede.
- [ASSUMPTION] Se puede cambiar una misión diaria al día (`MISSIONS.rerollsPerDay = 1`).
- ✅ Cerradas en código y decisiones **D-25, D-27, D-29, D-38, D-39**:
  - el ranking aparece al tener **desbloqueado el N5** (`levelUnlocked: 5` en `FEATURE_UNLOCKS`) y está unificado a **16 rivales** (`D-39`);
  - el acceso a la oferta principal de Parley aparece en el pie del lobby tras la 1.ª ronda (`D-29`, `DG-06`);
  - Música y Narrador permanecen ocultos en Ajustes mediante `HIDDEN_BUSES` mientras no haya música ni voz (`D-27`);
  - puntos del ranking = premios de ronda sin restar entradas (`rankingPointsForRound`), misión semanal tras desbloquear misiones y catálogo `DEMO_REWARDS` de `1.500–20.000` fichas con confirmación (`D-39`).

## Historial
- 2026-11-23: diseñado (primer borrador de D1-Docs).
- 2026-11-23 (v0.2): entradas por intento y recarga gratis (D-13); sin ayudas (D-16); rangos, rivales, canje y precios enlazados a Balance; cerrados los supuestos de PREMIOS DEMO (ranking y canje, sin sorteo), pausa voluntaria, recordatorio de sesión, enlace `{URL_JUEGO_RESPONSABLE}` y oferta de Parley solo en el pie del lobby.
- 2026-11-26 (v0.3): desbloqueo progresivo con la secuencia de un jugador nuevo (D-25); XP y rango en una sola barra de nivel de jugador; HUD común con "ℹ Probabilidades", sin saldo durante la ronda y con "Siguiente nivel" como botón principal tras superar un nivel (DG-09; antes, Revancha siempre); audio sintetizado y frases como texto en la entrega de Zona de Strike (D-27). Se corrige "de Novato a Leyenda": los rangos no usan los nombres de los tramos.
- 2026-12-11 (v0.4): cierre de Fase 6: pantallas `#/ranking`, `#/premios` (catálogo y comprobantes `PREMIO DEMO`) y `#/equidad` (verificador SHA-256 + historial automático de las últimas 10 rondas de los 3 juegos) implementadas y conectadas en lobby y Ajustes sin placeholders "Muy pronto"; enlazada la especificación de backend futuro (`docs/BACKEND_REQUISITOS.md`).
- 2026-12-15 (v0.5): estado `implemented` y sincronización D-38 / D-39 / D-40: juegos primero en `#/lobby` con entrada directa y botón *"Mapa"*, cosméticos del Derby (`DERBY_COSMETICS`) en `#/perfil`, ranking unificado a **16 rivales** (`PREMIO DEMO` de podio), `DEMO_REWARDS` reescalado (`1.500–20.000` fichas) con modal de confirmación y `#/perfil` seguro con `profile === null`.
