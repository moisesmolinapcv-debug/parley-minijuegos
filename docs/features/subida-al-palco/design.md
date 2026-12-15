# Subida al Palco (Towers)

**Status:** implemented · **Updated:** 2026-12-15 (v0.6, D-36 M2, D-40) · [Implementation](implementation.md) · [Testing](testing.md) · [GDD](../../GDD.md) · [Niveles en Balance](../../balance/BALANCE.md#3-subida-al-palco--niveles) · [Guía de simplicidad](../simplicidad/design.md)

El jugador entra al estadio por la tribuna popular y quiere llegar al palco. Cada piso de la gradería es una fila de **puestos**: casi todos están libres, pero en algunos está el **ujier**, que te pide el boleto y te manda de vuelta abajo. Cada intento cuesta una **entrada en Fichas Parley**; cada piso superado sube el multiplicador de esa entrada y en cualquier piso se puede **cobrar**. Arriba, el palco brilla con el premio máximo de la torre. Frente a Zona de Strike aporta una progresión vertical clara y una campaña por estadios. Sirve a los pilares *Progreso que se ve* y *Las reglas se ven*.

## Fantasía y verbo central
- **Fantasía:** "me colé desde la popular hasta el palco VIP, puesto a puesto, sin que me agarraran".
- **Verbo central:** **elegir puesto** (uno por piso). **Verbo secundario:** **cobrar**.

## Bucle segundo a segundo
1. **Antes de la torre (unos segundos):** la tarjeta de la torre muestra el estadio, el esquema de la torre con su bandera, cuántos ujieres hay por piso, el piso de la bandera y la **entrada**. El tramo, el multiplicador de la cima, las probabilidades y los pisos de las estrellas están en "ℹ Probabilidades" ([Simplicidad](#simplicidad)). Al tocar "¡Pa' arriba! · {entrada} fichas" se descuenta la entrada.
2. **Piso activo:** solo la fila del piso actual está encendida; los pisos de arriba se ven tenues y el palco brilla en la cima.
3. **Toque (menos de 1 s):** el jugador elige un puesto y el asiento se baja.
4. **Puesto libre:** el personaje se sienta, la cámara sube un piso, "Si cobras ahora" sube con un *pop* y la barra de altura avanza. La probabilidad de pasar el piso siguiente y de llegar a la cima desde ahí se recalcula en "ℹ Probabilidades".
5. **Decisión:** seguir subiendo o cobrar. No hay temporizador.
6. **Ujier:** suena el silbato, el personaje "baja" con un deslizamiento, la ronda termina sin premio (la entrada ya pagada no se devuelve) y se revela dónde estaban los ujieres de todos los pisos.
7. **Cima (palco):** cobro automático del multiplicador máximo y celebración.
8. **Resultados (2 a 4 s):** la frase del resultado, fichas, estrellas y el botón principal según el momento ([Simplicidad](#simplicidad)); el resto, en "Ver detalle".

## Reglas
1. Cada torre tiene la altura de su estadio y **un solo tramo** para todos sus pisos; el tramo fija cuántos puestos y cuántos ujieres tiene cada piso ([Balance §3](../../balance/BALANCE.md#3-subida-al-palco--niveles)). El tramo **se ve antes de empezar** y durante toda la ronda.
2. Al empezar, se fijan los ujieres de **todos** los pisos a partir de una semilla comprometida ([Balance §1](../../balance/BALANCE.md#1-rng-y-juego-limpio)). La torre no cambia durante la ronda ni depende de qué puesto elijas ni de tu historial.
3. Solo se puede elegir en el piso activo, un puesto por piso. Durante la animación se ignoran los toques extra.
4. Un puesto libre sube un piso. El multiplicador vigente es el producto, piso por piso, de los multiplicadores publicados en [Balance §3](../../balance/BALANCE.md#3-subida-al-palco--niveles).
5. **Entrada (D-13):** cada intento, incluida la Revancha, cuesta la entrada del estadio, publicada en [Balance §5](../../balance/BALANCE.md#5-economía-de-fichas-parley). Se descuenta al empezar y el botón de inicio siempre dice cuánto cuesta.
6. Cobrar se puede desde el primer piso superado y paga `entrada × multiplicador vigente`, **redondeado hacia abajo** a fichas enteras, con el tope por ronda de [Balance §5](../../balance/BALANCE.md#5-economía-de-fichas-parley). Un ujier termina la ronda: se pierden la entrada y lo acumulado en esa ronda, y nada más. Si el saldo no alcanza, existe la **recarga gratis** del [Metajuego](../metajuego/design.md#fichas-parley).
7. Llegar a la cima cobra automáticamente el multiplicador máximo.
8. **Superar la torre (`hasSecuredTarget`, D-36 M2, acota D-31):** únicamente en la **Torre 1** (`hasSecuredTarget(1) === true`), llegar al piso meta (la bandera) asegura la torre aunque después salga el ujier. Desde la **Torre 2 hasta la 25**, el jugador **debe cobrar** en o por encima de la bandera (o llegar a la cima) para superar la torre y conservar sus estrellas. Todas las torres tienen meta `goalFloor ≥ 2` (D-36 M2).
9. **Estrellas por alcance (D-31, D-32, acotadas por D-36 M2)** (se guarda la mejor marca): 1★ al llegar a la bandera (`goalFloor ≥ 2`); 2★ y 3★ al llegar a pisos más altos, cada una al menos un piso más arriba. En Torre 1 las estrellas alcanzadas se quedan y pagan su premio fijo (D-29) aunque luego salga el ujier; en Torre 2–25 se consolidan al cobrar o llegar al palco. Las fichas de la ronda solo se ganan al cobrar o al llegar al palco. El piso de cada estrella está en [Balance §3](../../balance/BALANCE.md#3-subida-al-palco--niveles) y se marca en la torre con una bandera.
10. **Campaña:** 5 estadios del [Universo](../universo/design.md#estadios-mundos-de-subida-al-palco), cada uno con 5 torres. La torre siguiente se abre con 1★ en la anterior. La quinta torre de cada estadio es la **torre jefe**, el clímax del estadio, con la mascota del equipo local cuidando el palco. Superarla abre la primera torre del estadio siguiente; no se pide un total de estrellas (D-32).
11. **Ritmo dentro de cada estadio** (skill `level-design`, dientes de sierra):

    | Torre | Papel | Intención |
    |---|---|---|
    | Primera | Respiro (enseñanza en el primer estadio) | Arranca el estadio con una torre amable |
    | Segunda | Subida | La exigencia sube |
    | Tercera | Subida | Sube un poco más |
    | Cuarta | Calentamiento | Prepara el pico del estadio |
    | Quinta | Jefe | El clímax del estadio |

    El rol, el tramo y el piso meta de cada torre están en [Balance §3](../../balance/BALANCE.md#3-subida-al-palco--niveles); la forma de la curva, en [Balance §7](../../balance/BALANCE.md#7-resultados-de-simulación).
12. Un tramo nuevo se anuncia en la tarjeta de la torre con la etiqueta "¡Nuevo tramo!" y una frase ("Ahora hay {ujieres} ujieres por piso"), aunque aparezca en una torre jefe; su probabilidad por piso está en "ℹ Probabilidades".

## Números
| Dato | Hogar |
|---|---|
| Puestos y ujieres por tramo, y probabilidad de pasar cada piso | [Balance §3](../../balance/BALANCE.md#3-subida-al-palco--niveles) |
| Pisos por estadio, rol, tramo, piso meta y metas de estrellas por torre | [Balance §3](../../balance/BALANCE.md#3-subida-al-palco--niveles) |
| Multiplicador por piso y de la cima | [Balance §3](../../balance/BALANCE.md#3-subida-al-palco--niveles) |
| Estrellas para abrir cada estadio | [Balance §3](../../balance/BALANCE.md#3-subida-al-palco--niveles) |
| Tasa de superación esperada por torre | [Balance §7](../../balance/BALANCE.md#7-resultados-de-simulación) |
| Entrada por estadio, tope por ronda, recompensa de estrellas y XP por intento | [Balance §5](../../balance/BALANCE.md#5-economía-de-fichas-parley) y [§6](../../balance/BALANCE.md#6-curva-de-xp-y-racha) |

## Controles
| Acción | Táctil | Mouse | Teclado |
|---|---|---|---|
| Elegir puesto | Tocar el puesto del piso activo | Clic | Flechas izquierda y derecha para mover el foco, y Enter o Espacio para elegir; o las teclas numéricas para elegir directo |
| Cobrar | Botón Cobrar (abajo, separado de la gradería) | Clic | C |
| Revancha (en Resultados; cobra la entrada) | Botón Revancha | Clic | R o Enter |
| ℹ Probabilidades | Botón "ℹ Probabilidades" | Clic | I |
| Pausa o salir | Botón atrás | Clic | Esc |

- El foco del teclado salta solo al piso nuevo después de subir.
- Mirar la torre (deslizar) nunca elige un puesto: elegir exige un toque sin arrastre.

## Pantallas y HUD
- **Mapa de estadios:** los 5 estadios en fila, cada uno con sus 5 torres, las estrellas ganadas y un candado con "Supera la torre anterior" (D-32, sin total de estrellas). El emblema de cada torre jefe es la mascota del equipo local (en el quinto estadio, Bombo, de los Cachicamos).
- **Tarjeta de la torre** (≤ 3 datos, D-31): estadio y torre en el título · esquema de la torre con la bandera y el palco (dibujo, sin cifras) · "{ujieres} ujier(es) por piso" · "Bandera: piso {meta}" · tres estrellas (íconos) · "¡Pa' arriba! · {entrada} fichas" · "ℹ Probabilidades".
- **HUD en juego** (2 datos, D-31; ver [Simplicidad](#simplicidad)):
  - **Arriba:** atrás · estadio y torre · "ℹ Probabilidades".
  - **Centro:** la torre **completa a la vista, sin desplazarse** (D-33). El piso activo va encendido y grande (puestos táctiles de 52 px) y los demás pisos, compactos, con la bandera, las marcas de estrella y el palco con su trofeo, sin cifras. Los puestos se ven, no se cuentan.
  - **Abajo:** barra de altura "Piso {p} de {meta}" (dato 2) · "Si cobras ahora: {fichas} fichas" (dato 1) · botón **Cobrar**.
- **Resultados** (≤ 3 datos): torre revelada piso por piso · frase del resultado · fichas · estrellas (íconos) · botón principal según el momento · "Ver detalle" (multiplicador, XP, misiones y "Verificar ronda").

## Feedback por evento
Tiers según la skill [game-feel](../../../.claude/skills/game-feel/SKILL.md#tiers); buses según el [GDD](../../GDD.md#dirección).

| Evento | Tier | Visual | Sonido (bus) |
|---|---|---|---|
| Foco en un puesto | small | El asiento se ilumina | Tic (UI) |
| Puesto libre | small | El asiento baja con *squash*, el personaje se sienta y la cámara sube un piso con *ease-out* | Asiento de plástico que cruje, tomado de un grupo de tomas variado (SFX) |
| Pasar pisos seguidos | small, que crece | Cada piso suma una línea al coro del público y "Si cobras ahora" crece de tamaño | Capa de música más intensa por cada tercio de la torre (Música, por capas verticales) |
| Llegar al piso meta | medium | Bandera que se despliega; Cobrar pasa a ser el botón principal (amarillo) | Corneta del estadio y "¡Ya estás en zona de premio!" del narrador (SFX + Voz) |
| Ujier | medium | El ujier aparece con su linterna y el personaje se desliza hacia abajo; sacudida corta | Silbato y "¡Boleto, por favor!" (SFX + Voz) |
| Revelado de la torre | small | Los ujieres de cada piso aparecen de abajo hacia arriba en un barrido rápido | Barrido suave (UI) |
| Cobrar | medium | Fichas que suben al contador | Monedas y aplauso (SFX + Ambiente) |
| Llegar al palco | large | Fuegos artificiales sobre el estadio, *zoom* al palco, número grande del premio y estrellas | Fanfarria, ovación y "¡Llegaste al palco, mi hermano!" (Música + Ambiente + Voz) |
| Torre jefe superada o estadio nuevo | large | La mascota local entrega la llave del siguiente estadio y el mapa se abre | Himno corto de la liga (Música, *stinger*) |

- La capa de música sube con la altura alcanzada, nunca con la cercanía de un ujier.

## Ganchos de retención honestos
- **Revancha instantánea:** misma torre, semilla y huella nuevas, sin carga. El botón siempre muestra la entrada que cobra.
- **El palco siempre a la vista:** la cima se ve brillando con un trofeo, sin cifra. Su premio verdadero (con el tope por ronda) y su probabilidad verdadera están a un toque, en "ℹ Probabilidades" (D-31).
- **Estrellas y mapa por estadios:** se ve qué falta para abrir el próximo estadio.
- **Torre jefe:** cierre claro de cada estadio, con la mascota y una recompensa cosmética ([Metajuego](../metajuego/design.md#perfil-local)).
- **Misiones:** por ejemplo, "Llega al piso meta N veces" o "Supera una torre jefe" ([Metajuego](../metajuego/design.md#misiones)).
- **Lo que no se hace:** no hay "segunda oportunidad" pagada con fichas tras el ujier, no se mueve el ujier, no se esconde el tramo y no se venden fichas.

## Transparencia y juego limpio
- **Probabilidades a un toque:** "ℹ Probabilidades" muestra la de pasar el piso activo, la de llegar al palco desde el piso actual y la de superar la torre ([Balance §7](../../balance/BALANCE.md#7-resultados-de-simulación)), desde la tarjeta, el juego y Resultados ([Guía de simplicidad](../simplicidad/design.md#reglas), S-12).
- **Dónde estaban los ujieres:** al terminar, ganes o pierdas, se revelan todos los pisos, incluidos los que no llegaste a jugar.
- **Sin casi-premios (DG-05):** al caer no se dice "¡estabas a un piso!" ni se hace *zoom* al palco perdido. Se muestra la torre revelada, sin comentario.
- **Verificable:** la huella antes de empezar y la semilla en Resultados ([Balance §1](../../balance/BALANCE.md#1-rng-y-juego-limpio)).

## Accesibilidad
- **Reducir movimiento:** la cámara cambia de piso con un corte o un fundido en lugar de un desplazamiento, sin sacudida ni *zoom*; los fuegos artificiales se quedan quietos.
- **Reducir destellos:** los fuegos y los destellos se cambian por un tinte cálido sostenido.
- **Sin depender del color:** el puesto libre muestra un asiento con un visto (✓) y el ujier, una silueta con linterna y la palabra "Ujier". Cada tramo tiene su propio ícono además de su color.
- **Objetivos táctiles:** cada puesto mide 44 px o más, también en el tramo con más puestos a 360 px de ancho.
- **Lector de pantalla:** "Piso {p} de {meta}, {puestos} puestos, {ujieres} ujier". Tras elegir: "Puesto libre. Subes al piso {p}. Si cobras ahora: {fichas} fichas" o "Ujier. Ronda terminada". La probabilidad se lee en "ℹ Probabilidades".
- **Sin sonido:** subtítulos para el narrador y el ujier.

## Textos de ejemplo
- Entrada: "¡Pa' arriba! El palco te está esperando."
- Botón de inicio: "¡Pa' arriba! · {entrada} fichas"
- Puesto libre: "¡Libre! Siéntate un momentico y sigue subiendo."
- Piso meta: "¡Ya estás en zona de premio! ¿Cobras o le sigues?"
- Ujier: "¡Epa, el ujier te pidió el boleto! ¿Revancha?"
- Cobro: "Te bajaste a tiempo: {fichas} Fichas Parley pa'l bolsillo."
- Cima: "¡Llegaste al palco, mi hermano! Ahora sí, a ver el juego como VIP."
- Torre jefe: "¡Le ganaste la torre a la mascota! Se abre un estadio nuevo."
- Revelado: "Aquí estaban los ujieres."

## Simplicidad
Aplicación de la [Guía de simplicidad](../simplicidad/design.md) **aprobada por el Director (D-31)**, sin cambiar ninguna probabilidad ni ningún pago publicado.

### Qué se ve y qué va al panel
| Dato | Dónde se ve |
|---|---|
| "Si cobras ahora: {fichas} fichas" | **Pantalla de juego (dato 1)**. Antes del primer piso: "Elige un puesto para subir" |
| Barra de altura "Piso {p} de {meta}"; pasada la bandera, "Siguiente estrella: piso {p} de {piso}" | **Pantalla de juego (dato 2)** |
| Puestos por piso | Se ven en la gradería (dibujo); el número, en "ℹ Probabilidades" |
| Ujieres por piso y piso de la bandera | Tarjeta de la torre y "ℹ Probabilidades" |
| Tramo de la torre | Ícono en la tarjeta; su nombre y su detalle, en "ℹ Probabilidades" |
| Multiplicador actual, del piso siguiente y de la cima | "ℹ Probabilidades" |
| Probabilidad de pasar el piso, de llegar al palco desde aquí y de superar la torre | "ℹ Probabilidades" |
| Premio del palco | "ℹ Probabilidades", con el tope por ronda; en pantalla, el palco brilla con un trofeo, sin cifra (D-31) |
| Pisos de las estrellas | Banderas en el dibujo de la torre; la barra los nombra cuando ya hacen falta |
| Saldo, huella y semilla | Como en [Zona de Strike](../zona-de-strike/design.md#qué-se-ve-y-qué-va-al-panel): saldo fuera de la ronda; huella en "ℹ Probabilidades" → "Ronda verificable" |

### Primera torre guiada
**Práctica guiada (D-31, como D-22):** antes de la Torre 1 hay una práctica gratis (sin fichas, sin XP y sin estrellas) que sustituye el primer intento gratis del N1. Es una torre Fácil de 8 pisos (4 puestos, 1 ujier) con la bandera en el piso 2. Aviso fijo antes de empezar: "En la práctica, tus 2 primeros pisos siempre están libres." Desde el piso 3 el azar es real, y al final se ven los ujieres de todos los pisos. Se muestran "fichas de práctica" (la cifra del N1), que no se pagan (D-29). API: `src/rules/towers-practice.js`. **Gumersindo** hace doble papel: es el ujier y el guía, y da tres indicaciones en texto con su retrato:

| Paso | Cuándo | Texto |
|---|---|---|
| 1 | Al empezar | "Elige un puesto. En cada piso me escondo yo." |
| 2 | Tras el primer puesto libre | "¡Libre! Cada piso que subes sube tu premio." |
| 3 | Al llegar a la bandera | "¡Bandera! Ya pasaste la torre. ¿Cobras o sigues?" |

Al terminar la práctica, el botón principal es "¡A la Torre 1!" y el secundario, "Repetir práctica".

### Botón principal por momento
| Momento | Botón principal | Secundarios |
|---|---|---|
| Tarjeta de la torre | "¡Pa' arriba! · {entrada} fichas" (o "Recarga gratis") | ℹ Probabilidades · Mapa |
| Torre, antes de la bandera | Ninguno: el paso obvio es elegir puesto | Cobrar (con contorno, desde el primer piso) · ℹ |
| Torre, en la bandera o más arriba | **Cobrar** (amarillo) | Seguir subiendo · ℹ |
| Resultados, torre superada | **"Siguiente torre"** (lleva a su tarjeta; no cobra nada) | Revancha · {entrada} fichas · Mapa |
| Resultados, torre no superada | **"Revancha · {entrada} fichas"** | Mapa |
| Resultados, torre jefe superada | **"Siguiente estadio"** (si tiene las estrellas; si no, "Revancha", con "Te faltan {n} estrellas") | Mapa |

- **Léxico:** en la interfaz se dice "ujier", nunca "trampa" ([léxico](../simplicidad/design.md#léxico)).
- **Una regla en una frase** (S-11, D-31): "Llega a la bandera y pasas la torre."

## Casos límite
- **Recargar o cerrar a mitad de torre:** se reanuda en el mismo piso con la misma torre (DG-02); la entrada no se cobra dos veces.
- **Saldo menor que la entrada:** el botón de inicio ofrece la recarga gratis en lugar de bloquear.
- **Deslizar para mirar y tocar a la vez:** si hubo arrastre, no se elige nada.
- **Toques en un piso que no es el activo:** se ignoran, con un leve rebote del piso activo como pista.
- **Cobrar justo cuando se elige un puesto:** gana la acción que llegó primero.
- **Torres con un solo puesto libre por piso:** se muestra un aviso con su probabilidad antes de empezar.
- **Recordatorio de sesión a mitad de torre:** espera a que termine la ronda ([Metajuego](../metajuego/design.md#juego-responsable)).

## Interacciones
| Feature | Relación |
|---|---|
| [Universo](../universo/design.md#estadios-mundos-de-subida-al-palco) | Los 5 estadios, sus mascotas y las torres jefe |
| [Metajuego](../metajuego/design.md) | Fichas, XP, misiones, ranking y HUD común |

## Fuera de alcance
- Modo libre (el Plan solo lo pide para Zona de Strike), ayudas (D-16), compra de fichas, torres con tramos mezclados y elegir varios puestos por piso.

## Preguntas abiertas
- Ninguna abierta. D-31 cerró la meta asegurada, las estrellas por alcance, la práctica, el guía, el gancho del palco y el botón principal. D-32 cerró el alcance y la apertura de estadios.
- Pendiente común con Zona de Strike: si algún día se pide un total de estrellas para abrir estadio o tramo (D-32).

## Historial
- 2026-11-23: diseñado (primer borrador de D1-Docs).
- 2026-11-23 (v0.2): entrada en fichas por intento (D-13); un tramo por torre, estrellas, roles de torre y pagos redondeados hacia abajo alineados con Balance.
- 2026-11-26 (v0.3): propuesta de simplicidad (D-21) sin cambiar reglas ni números: dos datos en pantalla, multiplicadores y probabilidades en "ℹ Probabilidades", primera torre guiada y "Siguiente torre" como botón principal tras superar la torre (antes, Revancha). Preguntas abiertas sobre la meta asegurada, las estrellas por alcance, el gancho del palco y quién guía la práctica.
- 2026-11-26 (v0.4): D-31 y D-32 aplicadas: meta asegurada, estrellas por alcance, práctica con 2 pisos libres guiada por Gumersindo, palco sin cifra, desbloqueo torre a torre y producción completa sin prototipo.
- 2026-11-27 (v0.5): D-33 aplicada: la torre completa a la vista en el juego y en Resultados (piso activo grande y resto compacto), sin miniatura lateral; en la bandera, Cobrar y Seguir subiendo van lado a lado.
- 2026-12-15 (v0.6): estado `implemented` y sincronización D-36 (M2) / D-38 / D-40: meta asegurada acotada a Torre 1 (`hasSecuredTarget(1)`), cero torres con meta en piso 1 (`goalFloor ≥ 2`), entrada directa desde lobby + botón "Mapa" y ajuste visual `320×568` / `375×667` (pancarta no superpuesta, números de piso ≥ 16 px y estrellas dentro de Resultados).
