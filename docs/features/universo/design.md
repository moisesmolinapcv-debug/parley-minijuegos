# Universo ficticio

**Status:** implemented · **Updated:** 2026-12-15 (v0.4, D-39) · [Implementation](implementation.md) · [Testing](testing.md) · [GDD](../../GDD.md)

Es el mundo inventado donde ocurren los tres juegos: una liga de béisbol criolla, con equipos, ciudades, estadios, mascotas, lanzadores, narrador y rivales del ranking que **no existen**. Le da al proyecto su humor y su identidad venezolana sin tocar ninguna marca, equipo, estadio ni pelotero real (D-11). Es un feature de contenido: los juegos toman de aquí sus nombres y personajes. Sirve al pilar *Estadio criollo, universo inventado*.

## Reglas del universo
1. Todo nombre de este documento es inventado. Las ciudades son ficticias o genéricas (un nombre descriptivo, no un lugar real conocido).
2. Ningún equipo, estadio, color, logo, mascota, pelotero ni narrador puede recordar a uno real de la liga venezolana ni de las Grandes Ligas, ni de otras ligas reales de la región (D-11). Ante la duda, se cambia el nombre.
3. Los colores de los equipos se describen con palabras; los valores HEX los fija D2 (Arte y Marca), evitando combinaciones de equipos reales y sin competir con la paleta Parley del [Plan Maestro §4](../../../PLAN_MAESTRO.md#4-identidad-de-marca-guía-basada-en-los-logos-d-06).
4. Los peloteros usan diminutivos o apodos populares como nombre de pila y apellidos inventados, a propósito imposibles en la vida real ("Ventolera", "Lanzallamas").
5. Humor sí, burla no: nada de chistes sobre regiones reales, política, religión, apariencia física ni grupos de personas.
6. Antes de añadir un nombre nuevo, se busca en `docs/` y se compara con la lista de exclusión del Co-Director. Antes de producción, se hace una búsqueda de marcas. [ASSUMPTION]

## La liga
- **Nombre:** **Liga Estelar Parley**, "la Estelar".
- **Lema:** "Aquí todos juegan de noche y todos brillan."
- **Trofeo:** la **Copa Lucero**, un bate dorado con una estrella en la punta.
- **Narrador:** **Tano "La Voz" Vozarrón**, dueño de los gritos "¡Se fue, se fue, se fue!" y "¡La sacaste del parque!".
- **Umpire:** **Don Severo Chapita**, que canta los ponches con mucho drama.
- **Ujier de Subida al Palco:** **Gumersindo**, con su linterna y su "¡Boleto, por favor!". En Zona de Strike es además **el guía de la práctica guiada** (D-22): sus indicaciones van como texto en un globo con su retrato, sin voz (D-27).

## Equipos
| Equipo | Ciudad (ficticia) | Colores | Mascota | Personalidad |
|---|---|---|---|---|
| Cocuyos de Puerto Lucero | Puerto Lucero, un puerto de noches largas | Verde lima y negro | **Chispita**, un cocuyo con casco de bateo que se ilumina | Los "dueños de la noche"; celebran apagando y prendiendo las luces |
| Cachicamos de Valle Alto | Valle Alto, un valle entre montañas | Marrón y mostaza | **Bombo**, un cachicamo con megáfono que se enrolla como una pelota | La barra más ruidosa de la liga |
| Morrocoyes de Playa Serena | Playa Serena, un pueblo de playa | Verde oliva y crema | **Don Pausa**, un morrocoy con lentes de sol y cholas | Lentos pero seguros; nunca se apuran y casi nunca pierden la calma |
| Guacamayas de Llano Dorado | Llano Dorado, en plena sabana | Turquesa y coral | **Lola**, una guacamaya que canta los strikes | Los más coloridos y fiesteros |
| Toninas de Bahía Clara | Bahía Clara, una bahía de aguas tranquilas | Rosado y gris plata | **Burbuja**, una tonina con gorra al revés | Juguetones; siempre tienen una broma lista |
| Báquiros de Cumbre Azul | Cumbre Azul, un pueblo de páramo | Gris pizarra y verde menta | **Terco**, un báquiro con ruana | Tercos y aguerridos; juegan mejor con frío |
| Paraulatas de Mesa Verde | Mesa Verde, una meseta de cultivos | Lila y blanco | **Silbo**, una paraulata que silba el himno de la liga | Los "musicales"; su estadio canta todo el juego |
| Picures de Costa Mansa | Costa Mansa, un pueblo costero | Morado y mandarina | **Corre-Corre**, un picure velocista | Los más rápidos en las bases |

## Estadios (mundos de Subida al Palco)
El orden de los estadios es el orden de los mundos; su dificultad está en [Balance §3](../../balance/BALANCE.md#3-subida-al-palco--niveles).

| Mundo | Estadio | Ciudad | Equipo local | Ambiente | Torre jefe |
|---|---|---|---|---|---|
| Primero | **Estadio La Cotufera** | Puerto Lucero | Cocuyos | Estadio de barrio con gradas de madera, bombillos de colores y olor a cotufas | **La Torre de Chispita** |
| Segundo | **Parque El Cocal** | Playa Serena | Morrocoyes | Frente al mar, con palmeras detrás del jardín y brisa salada | **El Mirador de Don Pausa** |
| Tercero | **Estadio Brisas del Llano** | Llano Dorado | Guacamayas | Atardecer llanero, con arpa, cuatro y maracas en las tribunas | **La Percha de Lola** |
| Cuarto | **Diamante de la Neblina** | Cumbre Azul | Báquiros | Estadio de montaña, frío, con neblina que baja en el séptimo inning | **El Refugio de Terco** |
| Quinto | **Gran Estadio Constelación** | Valle Alto | Cachicamos (sede de la final) | El coloso de la liga: techo de luces que dibuja constelaciones y el palco más alto del país inventado | **El Palco de las Estrellas** |

## Lanzadores del Derby (niveles 1 a 30)
El número es el nivel del Derby. El repertorio de cada tramo está en la nota del [Derby](../derby-de-jonrones/design.md#reglas); la velocidad y las ventanas, en [Balance §4](../../balance/BALANCE.md#4-derby-de-jonrones--niveles).

| Nivel | Tramo | Lanzador | Equipo | Frase de entrada |
|---|---|---|---|---|
| 1 | Novato | Cheo "El Pelaíto" Ventolera | Morrocoyes | "Tranquilo, chamo, que yo apenas estoy aprendiendo." |
| 2 | Novato | Lucho "Cotufa" Brisamar | Toninas | "Esta la vas a ver venir clarita." |
| 3 | Novato | Nando "Malta" Recoveco | Cachicamos | "¡Batea rápido, que la malta se calienta!" |
| 4 | Novato | Toñito "Papelón" Cañaveral | Picures | "Te la mando dulcita, como papelón con limón." |
| 5 | Novato | Kike "Tequeño" Sabrosón | Cocuyos | "Te la sirvo calentica, recién salida." |
| 6 | Doble A | Wuilmer "Chinchorro" Mecedor | Guacamayas | "Con este cambio te voy a dormir." |
| 7 | Doble A | Moncho "Pitazo" Silbatón | Paraulatas | "Fíjate bien, que no todas vienen igual de rápido." |
| 8 | Doble A | Goyo "Guarapo" Fresquera | Báquiros | "Refréscate, que esto apenas empieza." |
| 9 | Doble A | Fito "Cambur" Platanal | Morrocoyes | "¿Verde o maduro? Adivina cuál te lanzo." |
| 10 | Doble A | Chepe "Ñapa" Regalón | Toninas | "Y de ñapa, un cambio de velocidad." |
| 11 | Doble A | Licho "Chévere" Buenaonda | Cachicamos | "Tranquilo, que aquí todo es chévere… menos tu swing." |
| 12 | Doble A | Beto "Cachapa" Maizal | Picures | "Esta viene con queso de mano." |
| 13 | Triple A | Nacho "Zancudo" Picapica | Cocuyos | "Te voy a picar por donde no la esperas." |
| 14 | Triple A | Tito "Tumbarrancho" Fritanga | Guacamayas | "Mi curva cae más pesada que un tumbarrancho." |
| 15 | Triple A | Memo "Chubasco" Nublado | Paraulatas | "Saca el impermeable, que viene curva." |
| 16 | Triple A | Pipo "Remolino" Ventarrón | Báquiros | "Te voy a dar vueltas como trompo." |
| 17 | Triple A | Mingo "Culebra" Zigzag | Morrocoyes | "Mi pelota no va derechito, pana." |
| 18 | Triple A | Wicho "Mapanare" Colmillo | Toninas | "Esta muerde." |
| 19 | Triple A | Yayo "Melcocha" Caramelero | Cachicamos | "Se te va a pegar en el bate… o no." |
| 20 | Triple A | Polo "Neblina" Paramero | Picures | "A ver si la ves entre la neblina." (el as de Triple A) |
| 21 | Grandes Ligas | Chicho "Ciclón" Torbellino | Cocuyos | "Bienvenido a las grandes, chamo." |
| 22 | Grandes Ligas | Pacho "Centella" Chispazo | Guacamayas | "No parpadees." |
| 23 | Grandes Ligas | Cayito "Cohete" Pólvora | Paraulatas | "Esta sale con despegue incluido." |
| 24 | Grandes Ligas | Neno "Trueno" Retumbo | Báquiros | "Primero la ves, después la oyes." |
| 25 | Grandes Ligas | Lalo "Aguacero" Tormentoso | Morrocoyes | "Hoy llueven strikes." |
| 26 | Grandes Ligas | Tuto "Candelita" Fogón | Toninas | "Cuidado, que esta quema." |
| 27 | Grandes Ligas | Juancho "Ají Picante" Ajicero | Cachicamos | "Te pica la lengua y el swing." |
| 28 | Grandes Ligas | Chucho "Mandarria" Golpetazo | Picures | "Mi splitter cae como mandarria." |
| 29 | Grandes Ligas | Yeyo "Joropo" Arpista | Báquiros | "Baila al ritmo de mi slider, pues." |
| 30 | Grandes Ligas | Eleazar "Míster Ponche" Lanzallamas | Cocuyos | "Dicen que nadie me ha sacado una. ¿Tú vas a ser el primero?" (jefe final) |

## Rivales simulados del ranking
Son apodos de fanáticos inventados y siempre se muestran con la etiqueta **SIMULADO** ([Metajuego](../metajuego/design.md#ranking-semanal-simulado)). No se usan nombres de personas reales ni de *influencers*.

`Cotufa_Master` · `LaTíaDeLaTribuna` · `ElPanaDelPalco` · `DoñaGuarapita` · `ChamoBatazo` · `MorrocoyVeloz` · `LaReinaDelJonrón` · `CompadreBoxScore` · `ElDelBateDeOro` · `GuacamayaFiestera` · `CocuyitoFeliz` · `TerquitoDelPáramo` · `ElCatireDeLaGrada` · `MandarinaPicure` · `SilbadorDeMesaVerde` · `LaSeñoraDelMegáfono`

## Usos en los juegos
| Juego | Qué toma del universo |
|---|---|
| [Zona de Strike](../zona-de-strike/design.md) | Gumersindo como guía de la práctica, el umpire Don Severo Chapita (como texto, D-27) y las mascotas que celebran en Resultados |
| [Subida al Palco](../subida-al-palco/design.md) | Los 5 estadios, Gumersindo el ujier y las mascotas de las torres jefe |
| [Derby de Jonrones](../derby-de-jonrones/design.md) | Los 30 lanzadores, el narrador y los equipos |
| [Metajuego](../metajuego/design.md) | Avatares, equipo favorito, rivales simulados y PREMIOS DEMO de la liga |

## Textos de ejemplo
- Narrador al empezar: "¡Buenas noches, fanaticada de la Estelar! Esto está full."
- Presentación: "Desde Cumbre Azul, con su ruana y su mal genio… ¡los Báquiros!"
- Umpire: "¡Ponche! Y que lo anoten en la pizarra."
- Ujier: "¡Boleto, por favor! ¿No tienes? Pa' abajo, mi pana."
- Mascota en Resultados: "¡Chispita está prendío con tu jugada!"
- Jefe final: "Míster Ponche te está esperando en el montículo."

## Verificación de nombres
- Antes de entregar se buscó en `docs/` (sin `docs/balance/`) la lista de exclusión que dio el Co-Director (nombres de equipos de la liga venezolana) y una lista ampliada de equipos, estadios y ciudades sede de ligas reales. No hubo coincidencias.
- Pendiente antes de producción: una búsqueda de marcas registradas para el nombre de la liga, los 8 equipos y sus mascotas. [ASSUMPTION]

## Preguntas abiertas
- La Liga Estelar Parley y sus 8 equipos, con sus colores y mascotas, están aprobados (D-16).
- [ASSUMPTION] Los apodos y las frases de los lanzadores pasan una revisión de tono por parte de Parley.
- ✅ Cerrada (D-31): Gumersindo mantiene el doble papel. Es el ujier de Subida al Palco y también el guía de su práctica, como en Zona de Strike.

## Historial
- 2026-11-23: diseñado (primer borrador de D1-Docs).
- 2026-11-23 (v0.2): liga y equipos aprobados (D-16); se quita el personaje del coach de Zona de Strike porque el juego no tiene ayudas.
- 2026-11-26 (v0.3): Gumersindo pasa a ser también el guía de la práctica de Zona de Strike (D-22), con sus frases como texto (D-27).
- 2026-12-15 (v0.4): estado `implemented`; los 16 rivales ficticios del ranking (`SIMULATED_RIVALS`) unificados con `RANKING.rivals = 16` (D-39) y todos los textos/frases integrados en producción (`src/platform/universe.js`, `src/rules/ranking.js`, `src/rules/derby-players.js`).
