# BALANCE — Mini Juegos con Grandes Premios (Parley)

> **Fuente única de los números del proyecto.** El GDD, las fichas de cada juego y el código enlazan aquí.
> Los números salen del código de producción (`src/rules/`) y de la simulación (`tools/sim/`). Si este
> documento y el código no coinciden, manda el código y este documento se regenera (sección 8).

| Campo | Valor |
|---|---|
| Departamento | D1 · Diseño de Juego y Balance |
| Versión | v1.3 (Fase 4, ola 1) — Subida al Palco con meta asegurada (D-31), estrellas por alcance (D-32) y práctica guiada (D-32); antes, v1.2: D-22, D-24, D-25, D-26 |
| Fecha | 2026-11-26 |
| Simulación | semilla `parley-balance-v1`, 100.000 rondas por nivel, 1.000 jugadores × 30 días por perfil |
| Huella SHA-256 de los resultados | `b06ec70625631cdf94f4c4bc9d896f5463bdda0ff5f31f0e84b7768e9be4d334` |
| Estado de las verificaciones | 28/28 verificaciones OK |

**Marco fijo (no negociable, PLAN_MAESTRO §1 y §3):** todo es gratis, los premios llevan la etiqueta "PREMIO DEMO"
y las Fichas Parley no se compran con dinero. La dificultad sube **por nivel y de forma visible**, y las
probabilidades de cada nivel son fijas y publicadas. **Ningún módulo lee el historial, la racha, el saldo ni el
tiempo de juego para decidir un resultado.** Las únicas fuentes de azar son la semilla de la ronda y la tabla
publicada del nivel.

### Decisiones del Director que aplican aquí

| ID | Decisión | Dónde se aplica |
|---|---|---|
| D-13 | Se mantiene la **entrada en fichas por intento** en los tres juegos, incluida la Revancha. | §5 |
| D-14 | El nivel 1 de Subida al Palco se queda en **75 %**, sin tramo nuevo. | §3 |
| D-15 | Derby con **rondas de 5 outs**. | §4 |
| D-16 | La 3★ de Zona de Strike es **"triple de la meta"**. No hay ayudas ni "Seña del coach". | §2 |
| D-22 | **Práctica guiada** como primera ronda de Zona de Strike: gratis y sin premio; se anuncia que los 3 primeros toques siempre son pelota. | §2, §5 |
| D-24 | **Meta asegurada** en Zona de Strike: al llegar a la meta el nivel queda superado, aunque después salga ponche. | §2, §7 |
| D-25 | **Desbloqueo progresivo** del metajuego: misiones al superar el N3, racha al volver otro día, ranking al llegar al N5; XP y rango en una sola barra. | §5, §6, §7 |
| D-26 | Cada estrella que se **alcanza** se queda; las fichas solo se ganan cobrando. | §2, §5, §7 |
| D-27 | El **modo libre** de Zona de Strike queda aplazado. | §2, §5 |
| D-31 | **Meta asegurada** en Subida al Palco: al llegar al piso meta la torre queda superada, aunque después salga el ujier. | §3, §7 |
| D-32 | Subida al Palco adopta lo de Zona de Strike: **estrellas por alcance** (1★ en la meta, 2★ y 3★ en sus pisos; se quedan aunque salga el ujier) y **práctica guiada** (torre Fácil del N1, bandera en el piso 2, los 2 primeros pisos siempre libres, gratis y sin premio) que sustituye al intento gratis del N1. | §3, §5 |

### Resumen de decisiones de balance (y desviaciones del plan)

| # | Decisión | Por qué |
|---|---|---|
| B-01 | RNG **xoshiro128\*\*** (32 bits) sembrado con **SplitMix64** (BigInt). | Es exacto en cualquier motor de JS y rápido en los bucles calientes. SplitMix64 solo convierte la semilla en estado. §1. |
| B-02 | Zona de Strike: las metas de multiplicador del plan (×2–×4, ×5–×12, ×15–×100) **se sustituyen** por metas de ×1,10 a ×4,85. | En un juego limpio, P(superar) = 0,97 / M: una meta de ×15 da un 6,5 % y una de ×100 un 0,97 %. Eso es incompatible con la DoD (≈ 90 % → 15–25 %). Los multiplicadores grandes quedan en las estrellas (hasta ×223) y en el máximo del tablero. §2. |
| B-03 | Estrellas: 2★ = 1,5 × el multiplicador de la meta (regla del plan) y 3★ = **triple de la meta** (D-16). | Es una regla única y visible. Cada estrella exige al menos un paso más. |
| B-04 | Subida al Palco: la meta es un piso F; la torre (8–10 pisos) y su cima siguen a la vista. N1 = 75 % (D-14). | Una meta en la cima daría entre 10 % y 0,0001 %. Con la tabla 6.2, 75 % es el máximo posible en el N1. §3. |
| B-05 | Derby a 5 outs (D-15): metas de 2 a 5 jonrones, 2★ = N + ⌈N/2⌉ y 3★ fijado por nivel para que la ronda del jugador promedio dure **25–40 s**. | Con 5 outs la meta queda muy gruesa (cada jonrón de más mueve ±15–20 pp). El dientes de sierra se consigue combinando la meta con una ventana perfecta que **nunca se agranda**. §4. |
| B-06 | Derby: ventana perfecta de 120→116 ms (Novato), 104→96 (Doble A), 88→78 (Triple A) y 70→54 (Grandes Ligas). | Las medias por tramo son 118 / 100 / 83 / 61 ms (plan: 120 / 100 / 80 / 60). Triple A queda algo más ancha para que el promedio siga superando ~50 % con 5 outs. |
| B-07 | Derby: la curva se calibra con el perfil **promedio**. El novato gana el N1 el 90 % de las veces y el experto supera el N30 el 65 %. | El recién llegado tiene una primera victoria fácil y la habilidad se premia. |
| B-08 | Derby: resultado **"abanicada"** cuando el error de timing queda fuera de toda ventana de contacto. Cuenta como out. | Lo usa D1-Docs ("abanicas"). No cambia ninguna probabilidad de jonrón. |
| B-09 | **Todos los pagos se truncan** a fichas enteras (floor) con aritmética entera exacta. | El pago nunca supera la fórmula publicada (test exhaustivo). |
| B-10 | Derby: el **valor del jonrón** y el **umbral del sobre** se publican por nivel; el premio por jonrones tiene un tope de 1,5 × la entrada. | El jugador promedio recupera entre 0,967 y 0,976 de la entrada contando jonrones y sobres, como en Mines y Towers. El experto recupera más (hasta ≈ 1,7 ×). §4–§5. |
| B-11 | Economía: entradas de 20/40/60/100 fichas, estrellas a 0,5/0,5/1 × la entrada y bonos moderados. El primer intento del N1 es gratis en Subida al Palco y el Derby (en Zona de Strike lo sustituye la práctica, B-15). | El único sumidero de las rondas es el 3 % de la ventaja de la casa. Con estos valores, al día 30 la mediana del saldo cubre 6–9 días de juego y crece de forma lineal. §5. |
| B-12 | XP: `XP(L) = round(100 × L^1,5)` y **rangos criollos propios** (Fanático → Leyenda), sin los nombres de los tramos. | Así "Nivel 8 · Titular" no se confunde con "tramo Doble A". §6. |
| B-13 | Zona de Strike: **estrellas por alcance** (`minesStarsReached`, `minesRoundResult`). El nivel se supera al llegar a la meta y cada estrella alcanzada se queda, también si la ronda termina en ponche; el pago sigue siendo `minesPayout` y solo se cobra si el jugador cobra o limpia el tablero. | D-24 y D-26. No cambia ninguna probabilidad, multiplicador ni pago publicado. La recompensa total de estrellas de cada nivel sigue siendo 2 × la entrada: solo se paga antes. §2. |
| B-14 | **Práctica guiada** con una API propia (`mines-practice.js`): tablero del N1 (1 ponche, meta 3) y el ponche se coloca con la semilla entre las casillas tapadas en el 3.er acierto. | D-22. Cumple la regla anunciada de forma reproducible y es imposible usarla en una ronda con fichas. §2. |
| B-15 | La práctica **sustituye** al intento gratis del N1 de Zona de Strike (`FREE_FIRST_ATTEMPT`): ese N1 cobra 20 fichas desde el primer intento. | Un solo primer contacto gratis por juego. El ahorro del tutorial baja de 60 a 40 fichas por jugador. §5. |
| B-16 | **Desbloqueo progresivo** como datos (`FEATURE_UNLOCKS`, `unlockedFeatures`). Antes de desbloquearse, una función **no corre**: no se pierde ni se acumula nada. La barra de nivel de jugador aparece tras la 1.ª ronda con fichas. | D-25. La economía baja un poco (sin el bono del primer día ni las misiones previas) y todos los criterios se siguen cumpliendo. §5 y §7. |
| B-17 | Subida al Palco: **estrellas por alcance** (`towersStarsReached`, `towersRoundResult` en `towers-result.js`). La torre se supera al llegar al piso meta y cada estrella alcanzada se queda, también si termina en ujier; el pago sigue siendo `towersPayout` y solo se cobra si el jugador cobra o llega a la cima. | D-31, D-32. Misma regla que Zona de Strike; no cambia ninguna probabilidad, multiplicador ni pago. §3, §7. |
| B-18 | **Práctica guiada de Subida al Palco** con API propia (`towers-practice.js`): torre del N1 (Fácil, 4 puestos, 1 ujier, 8 pisos), bandera en el piso 2 y los 2 primeros pisos siempre libres; el ujier de esos pisos se coloca con la semilla entre los puestos NO elegidos. Desde el piso 3, P(libre) = 3/4 exacta. | D-32. Regla anunciada y reproducible; imposible usarla en una subida con fichas. §3. |
| B-19 | La práctica **sustituye** al intento gratis del N1 de Subida al Palco (`FREE_FIRST_ATTEMPT.towers = false`): ese N1 cobra 20 fichas desde el primer intento. | D-32. En la simulación v1.3 solo el Derby conserva el intento gratis (ahorro de 20 fichas/jugador). **Nota D-35:** la práctica guiada del Derby también sustituirá `FREE_FIRST_ATTEMPT.derby` cuando se regenere la simulación en producción (Fase 5, v1.4). §5. |

---

## 1. RNG y juego limpio

**Archivo:** [`src/rules/rng.js`](../../src/rules/rng.js) · tests: [`src/rules/rng.test.js`](../../src/rules/rng.test.js)

| Pieza | Implementación | Garantía |
|---|---|---|
| Generador | **xoshiro128\*\*** con enteros de 32 bits (`Math.imul`, `>>> 0`). Periodo 2^128 − 1. | La misma semilla da la misma secuencia en cualquier navegador y en Node. No usa `Math.random`. |
| Siembra | **SplitMix64** (BigInt) convierte la semilla en 4 palabras de 32 bits; el estado nulo se corrige. | Semillas parecidas dan estados sin correlación. |
| `seedFromString(texto)` | FNV-1a de 64 bits (UTF-8). | Vectores conocidos fijados en el test (`""`, `"a"`, `"foobar"`). |
| `childSeed(semilla, etiqueta)` | `mix64(semilla ⊕ mix64(FNV(etiqueta) + γ))`. | Flujos independientes por sistema (`mines:N7:tablero`, `derby:N3:promedio:sobre`, `misiones:2026-12-01`, `ranking:2026-W49`…). Consumir tiradas en uno no altera los demás. |
| `nextFloat()` | 53 bits a partir de dos salidas. | Uniforme en [0, 1). |
| `below(n)` | Muestreo por **rechazo**: se descartan los valores ≥ 2^32 − (2^32 mod n). | **Sin sesgo de módulo**. Probado con chi-cuadrado y con n = 3·2^30, donde el módulo ingenuo daría el doble de peso a la mitad baja. |
| `shuffle` / `sampleIndices` | Fisher-Yates completo y parcial. | Todas las permutaciones son equiprobables (test chi-cuadrado). |
| `weightedPick` | Tabla ponderada con **pesos enteros** y `below(total)`. | Exacta. La usan los lanzamientos, los sobres y las misiones. |
| `normal(μ, σ)` | Box-Muller. | Solo para simular jugadores y para generar las curvas fijas de los rivales del ranking. |

**Salidas fijadas en tests** (si un refactor las cambia, el test falla):
- SplitMix64(0) → `0xE220A8397B1DCDAF, 0x6E789E6AA1B965F4, 0x06C45D188009454F` (las mismas que la skill `procedural-gen`).
- xoshiro128\*\* desde el estado {1,2,3,4} → `11520, 0, 5927040, 70819200, 2031721883, 1637235492` (vector de referencia del algoritmo).
- `createRng("parley")` → `3842336299, 3159005029, 3102579974, …`.
- `generateBoard(createRng("parley"), 3)` → ponches en `[13, 14, 24]`.

**Juego limpio por construcción.**
- Zona de Strike: `M(k, m) × P(k, m) = factor = 0,97` para **todo** k y m (test de los 300 pares).
- Subida al Palco: `factor × (1/p)^f × p^f = 0,97` en cada piso de cada tramo.
- Derby: el resultado es una función **determinista** del error de timing. El azar solo elige el lanzamiento (tabla
  publicada) y el premio del sobre (tabla publicada, con un flujo de azar propio).
- Al final de la ronda se muestran todas las posiciones de ponches y trampas.
- **Pagos truncados (floor):** el pago es `⌊entrada × fórmula⌋`, calculado con fracciones enteras exactas (BigInt), así
  que **nunca supera la fórmula** (test exhaustivo con todas las entradas, k, m y pisos). Los topes publicados son
  10.000 fichas por ronda y, en el Derby, ⌊1,5 × entrada⌋ por los jonrones.

**Pendiente para D3/D6:** `seedFromString` (FNV-1a) **no es criptográfico**. Para el *provably fair*, la semilla de
cada ronda debe salir de un *commit-reveal*: el servidor publica `SHA-256(semilla_servidor)` antes de la ronda y la
semilla es `HMAC-SHA256(semilla_servidor, semilla_cliente:nonce)`. Esos 64 bits se pasan a `createRng`. Antes de dar
premios reales debe vivir en el servidor (plan §7).

---

## 2. Zona de Strike — niveles

**Archivos:** [`src/rules/mines.js`](../../src/rules/mines.js) · resultado de la ronda: [`src/rules/mines-result.js`](../../src/rules/mines-result.js) · práctica: [`src/rules/mines-practice.js`](../../src/rules/mines-practice.js) · tabla: `MINES_LEVELS` en [`src/rules/levels.js`](../../src/rules/levels.js)

**Reglas publicadas**
- Tablero 5 × 5 = 25 casillas; m ponches colocados con `generateBoard` (Fisher-Yates parcial con semilla).
- Probabilidad de destapar k pelotas seguidas: **P(k, m) = C(25−m, k) / C(25, k)**.
- Multiplicador al cobrar: **M(k, m) = factor × C(25, k) / C(25−m, k)**, con `factor = 0,97`.
- Cobro: **⌊entrada × M(k, m)⌋** fichas.
- **Meta asegurada (D-24):** el nivel queda superado **al llegar a la meta**, cobres o no. Si sigues destapando y sale un
  ponche, pierdes las fichas de esa ronda, pero no el nivel.
- Meta: en Novato (N1–N5) se expresa en **pelotas** ("Destapa 3 pelotas"); desde Doble A, como **multiplicador
  objetivo** = M(k, m) truncado a 2 decimales ("Cobra con ×1,95"), que se alcanza exactamente con k pelotas.
- Estrellas **por alcance (D-26):** 1★ = llegar a la meta; 2★ = llegar a ≥ 1,5 × el multiplicador de la meta; **3★ = llegar
  a ≥ el triple del multiplicador de la meta** (D-16). Cada estrella que alcanzas se queda aunque después salga ponche,
  y cada una exige al menos una pelota más. **Las fichas solo se ganan cobrando** (o limpiando el tablero).
- Ponches por tramo, como en el plan: Novato 1–2, Doble A 3–5, Triple A 6–10 y Grandes Ligas 11–20.
- Ritmo: bloques de 5 niveles con roles fijos (Respiro → Subida → Subida → Calentamiento → **Jefe**).
- **Modo libre:** aplazado (D-27). `freeModeEntryOptions` sigue en `economy.js`, pero no se usa.
- **Práctica guiada (D-22):** antes del N1, con su propia API y sin premio (ver más abajo).

**Tabla de niveles** (configuración, entrada, meta, cobro en la meta, probabilidades analíticas y simuladas con
100.000 rondas jugando hasta la meta; "2★ sim" y "3★ sim" = probabilidad de alcanzar esa estrella). **v1.2 no cambia
ningún número de esta tabla.**

| N | Tramo | Rol | Entrada | Ponches | Meta | Mult. meta | Cobro en la meta | 2★ (pelotas · mult.) | 3★ (pelotas · mult.) | Mult. máx. tablero | P analítica | P simulada | Dif (pp) | 2★ sim | 3★ sim |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Novato | Enseñanza | 20 | 1 | Destapa 3 pelotas | ×1,10 | 22 fichas | 11 · ×1,73 | 18 · ×3,46 | ×24,25 | 88,00 % | 87,85 % | -0,15 | 56,05 % | 27,95 % |
| 2 | Novato | Subida | 20 | 1 | Destapa 4 pelotas | ×1,15 | 23 fichas | 11 · ×1,73 | 18 · ×3,46 | ×24,25 | 84,00 % | 84,03 % | +0,03 | 56,25 % | 28,12 % |
| 3 | Novato | Subida | 20 | 2 | Destapa 3 pelotas | ×1,25 | 25 fichas | 7 · ×1,90 | 13 · ×4,40 | ×291,00 | 77,00 % | 77,26 % | +0,26 | 51,24 % | 22,14 % |
| 4 | Novato | Calentamiento | 20 | 1 | Destapa 5 pelotas | ×1,21 | 24 fichas | 12 · ×1,86 | 19 · ×4,04 | ×24,25 | 80,00 % | 80,19 % | +0,19 | 52,22 % | 24,15 % |
| 5 | Novato | Jefe | 20 | 2 | Destapa 4 pelotas | ×1,38 | 27 fichas | 8 · ×2,13 | 13 · ×4,40 | ×291,00 | 70,00 % | 70,06 % | +0,06 | 45,19 % | 21,99 % |
| 6 | Doble A | Respiro | 40 | 3 | Cobra con ×1,25 (2 pelotas) | ×1,25 | 50 fichas | 5 · ×1,95 | 9 · ×3,98 | ×2.231 | 77,00 % | 76,91 % | -0,09 | 49,63 % | 24,44 % |
| 7 | Doble A | Subida | 40 | 3 | Cobra con ×1,44 (3 pelotas) | ×1,44 | 57 fichas | 6 · ×2,30 | 10 · ×4,90 | ×2.231 | 66,96 % | 67,05 % | +0,09 | 42,43 % | 19,76 % |
| 8 | Doble A | Subida | 40 | 3 | Cobra con ×1,67 (4 pelotas) | ×1,67 | 67 fichas | 7 · ×2,73 | 11 · ×6,12 | ×2.231 | 57,83 % | 57,79 % | -0,04 | 35,48 % | 15,83 % |
| 9 | Doble A | Calentamiento | 40 | 4 | Cobra con ×1,38 (2 pelotas) | ×1,38 | 55 fichas | 5 · ×2,53 | 8 · ×5,15 | ×12.270 | 70,00 % | 70,18 % | +0,18 | 38,28 % | 18,60 % |
| 10 | Doble A | Jefe | 40 | 5 | Cobra con ×1,95 (3 pelotas) | ×1,95 | 78 fichas | 5 · ×3,32 | 7 · ×6,01 | ×51.536 | 49,57 % | 49,80 % | +0,23 | 29,24 % | 16,21 % |
| 11 | Doble A | Respiro | 40 | 5 | Cobra con ×1,53 (2 pelotas) | ×1,53 | 61 fichas | 4 · ×2,53 | 7 · ×6,01 | ×51.536 | 63,33 % | 63,28 % | -0,06 | 38,25 % | 16,02 % |
| 12 | Doble A | Subida | 40 | 4 | Cobra con ×1,67 (3 pelotas) | ×1,67 | 67 fichas | 5 · ×2,53 | 8 · ×5,15 | ×12.270 | 57,83 % | 58,10 % | +0,27 | 38,51 % | 19,02 % |
| 13 | Triple A | Subida | 60 | 7 | Cobra con ×1,90 (2 pelotas) | ×1,90 | 114 fichas | 4 · ×4,00 | 5 · ×6,01 | ×466.279 | 51,00 % | 51,24 % | +0,24 | 24,21 % | 16,08 % |
| 14 | Triple A | Calentamiento | 60 | 6 | Cobra con ×1,70 (2 pelotas) | ×1,70 | 102 fichas | 4 · ×3,16 | 6 · ×6,33 | ×171.787 | 57,00 % | 56,71 % | -0,29 | 30,53 % | 15,34 % |
| 15 | Triple A | Jefe | 60 | 6 | Cobra con ×2,30 (3 pelotas) | ×2,30 | 138 fichas | 5 · ×4,43 | 7 · ×9,25 | ×171.787 | 42,13 % | 41,97 % | -0,16 | 21,75 % | 10,49 % |
| 16 | Triple A | Respiro | 60 | 10 | Cobra con ×1,61 (1 pelota) | ×1,61 | 97 fichas | 2 · ×2,77 | 3 · ×4,90 | ×3.170.697 | 60,00 % | 60,37 % | +0,37 | 35,13 % | 19,79 % |
| 17 | Triple A | Subida | 60 | 9 | Cobra con ×2,42 (2 pelotas) | ×2,42 | 145 fichas | 3 · ×3,98 | 5 · ×11,79 | ×1.981.685 | 40,00 % | 39,95 % | -0,05 | 24,36 % | 8,25 % |
| 18 | Triple A | Subida | 60 | 10 | Cobra con ×2,77 (2 pelotas) | ×2,77 | 166 fichas | 3 · ×4,90 | 4 · ×8,98 | ×3.170.697 | 35,00 % | 34,94 % | -0,06 | 19,74 % | 10,85 % |
| 19 | Triple A | Calentamiento | 60 | 8 | Cobra con ×2,13 (2 pelotas) | ×2,13 | 128 fichas | 3 · ×3,28 | 5 · ×8,32 | ×1.049.127 | 45,33 % | 45,24 % | -0,09 | 29,41 % | 11,50 % |
| 20 | Triple A | Jefe | 60 | 8 | Cobra con ×3,28 (3 pelotas) | ×3,28 | 196 fichas | 4 · ×5,15 | 6 · ×13,88 | ×1.049.127 | 29,57 % | 29,65 % | +0,09 | 18,96 % | 7,03 % |
| 21 | Grandes Ligas | Respiro | 100 | 15 | Cobra con ×2,42 (1 pelota) | ×2,42 | 242 fichas | 2 · ×6,46 | 3 · ×18,59 | ×3.170.697 | 40,00 % | 39,81 % | -0,19 | 15,03 % | 5,33 % |
| 22 | Grandes Ligas | Subida | 100 | 16 | Cobra con ×2,69 (1 pelota) | ×2,69 | 269 fichas | 2 · ×8,08 | 3 · ×26,55 | ×1.981.685 | 36,00 % | 35,94 % | -0,06 | 11,92 % | 3,64 % |
| 23 | Grandes Ligas | Subida | 100 | 12 | Cobra con ×3,73 (2 pelotas) | ×3,73 | 373 fichas | 3 · ×7,80 | 4 · ×17,16 | ×5.044.291 | 26,00 % | 26,07 % | +0,07 | 12,62 % | 5,71 % |
| 24 | Grandes Ligas | Calentamiento | 100 | 17 | Cobra con ×3,03 (1 pelota) | ×3,03 | 303 fichas | 2 · ×10,39 | 3 · ×39,83 | ×1.049.127 | 32,00 % | 32,05 % | +0,05 | 9,40 % | 2,45 % |
| 25 | Grandes Ligas | Jefe | 100 | 13 | Cobra con ×4,40 (2 pelotas) | ×4,40 | 440 fichas | 3 · ×10,14 | 4 · ×24,78 | ×5.044.291 | 22,00 % | 22,09 % | +0,09 | 9,51 % | 3,93 % |
| 26 | Grandes Ligas | Respiro | 100 | 11 | Cobra con ×3,19 (2 pelotas) | ×3,19 | 319 fichas | 3 · ×6,12 | 4 · ×12,25 | ×4.323.678 | 30,33 % | 30,45 % | +0,11 | 15,92 % | 8,02 % |
| 27 | Grandes Ligas | Subida | 100 | 18 | Cobra con ×3,46 (1 pelota) | ×3,46 | 346 fichas | 2 · ×13,85 | 3 · ×63,74 | ×466.279 | 28,00 % | 27,92 % | -0,08 | 6,95 % | 1,53 % |
| 28 | Grandes Ligas | Subida | 100 | 19 | Cobra con ×4,04 (1 pelota) | ×4,04 | 404 fichas | 2 · ×19,40 | 3 · ×111,55 | ×171.787 | 24,00 % | 24,13 % | +0,13 | 5,04 % | 0,89 % |
| 29 | Grandes Ligas | Calentamiento | 100 | 17 | Cobra con ×3,03 (1 pelota) | ×3,03 | 303 fichas | 2 · ×10,39 | 3 · ×39,83 | ×1.049.127 | 32,00 % | 31,86 % | -0,14 | 9,20 % | 2,37 % |
| 30 | Grandes Ligas | Jefe | 100 | 20 | Cobra con ×4,85 (1 pelota) | ×4,85 | 485 fichas | 2 · ×29,10 | 3 · ×223,10 | ×51.536 | 20,00 % | 19,89 % | -0,11 | 3,33 % | 0,45 % |

### Resultado de la ronda: estrellas por alcance (D-24, D-26)

API pura en [`src/rules/mines-result.js`](../../src/rules/mines-result.js):

- `minesStarsReached(levelCfg, picks)` → 0–3: 1★ si `picks ≥ goalPicks`, 2★ si `≥ star2Picks` y 3★ si `≥ star3Picks`.
- `minesRoundResult(levelCfg, round, entry)` → `{ stars, passed, payout }` (congelado), para una ronda **terminada** de
  `startRound`. `stars` son las alcanzadas, `passed = stars ≥ 1` y `payout = minesPayout(entry, picks, m)` si el estado es
  `'cashed'` o `'cleared'`, o 0 si es `'busted'`. Rechaza rondas sin terminar, de otro nivel (otro número de ponches) y
  rondas de práctica.
- Para la plataforma: si `passed`, se llama a `ctx.progress.completeLevel({ level, stars })` **también cuando la ronda
  terminó en ponche**. Así se paga la recompensa de las estrellas **nuevas** (`newStarRewards`, §5), que desde v1.2 también
  se cobra con ponche. Las fichas de la ronda (`payout`) solo existen si cobró.

Ejemplo con el N1 (entrada 20; meta 3 pelotas, 2★ con 11 y 3★ con 18):

| Cómo termina la ronda | Estrellas | ¿Nivel superado? | Fichas de la ronda |
|---|---|---|---|
| Ponche con 2 pelotas (antes de la meta) | 0 | No | 0 |
| Ponche con 3 pelotas (justo después de la meta) | 1★ | Sí | 0 |
| Ponche con 11 a 17 pelotas (después de la 2★) | 2★ | Sí | 0 |
| Cobra con 3 pelotas | 1★ | Sí | 22 |
| Cobra con 11 pelotas | 2★ | Sí | 34 |
| Cobra con 18 pelotas | 3★ | Sí | 69 |
| Tablero limpio (24 pelotas) | 3★ | Sí | 485 |

**Qué cambia en los números:** nada de lo publicado. P(superar) sigue siendo P(llegar a la meta) = C(25−m, k)/C(25, k),
porque ya era la probabilidad de alcanzar la meta. Lo que cambia es **para quien sigue destapando**: antes de D-24, quien
apuntaba a la 3★ solo superaba el nivel con P(3★); ahora lo supera con P(meta) (columna "antes → ahora" de la tabla del
retorno efectivo).

### Práctica guiada (D-22)

API pura y **separada** en [`src/rules/mines-practice.js`](../../src/rules/mines-practice.js):

- `MINES_PRACTICE`: tablero 5 × 5 con **1 ponche** y **meta de 3 pelotas** (el mismo del N1), `entry` = 0, `payout` = 0,
  `rankingPoints` = 0, `xp` = 0, `stars` = 0 y la regla `"En la práctica, tus 3 primeros toques siempre son pelota."`, que
  se muestra al jugador **antes** de empezar.
- `startPracticeRound(rng)`: solo recibe el RNG con semilla. Rechaza cualquier otro argumento (entrada, nivel u
  opciones). Consume del RNG **una** mezcla Fisher-Yates de las 25 casillas (`order`).
- `revealPracticeCell(round, cell)`: los 3 primeros aciertos son pelota. **En el 3.er acierto** el ponche se coloca en la
  primera casilla de `order` que sigue tapada. Como `order` es una permutación uniforme, el ponche queda uniforme entre
  las 22 tapadas: desde el 4.º toque el tablero es exactamente un tablero de 1 ponche condicionado a 3 aciertos
  (P(pelota en el 4.º toque) = 21/22, igual que en el N1). El resultado se reproduce con la semilla y los toques.
- `cashOutPractice(round)` y `practiceResult(round)`: al terminar se sabe dónde quedó el ponche (`strikeCell`, que también
  se fija si el jugador cobra antes del 3.er acierto), para mostrarlo. El resultado siempre da 0 fichas, 0 puntos de
  ranking, 0 XP y 0 estrellas.
- **Imposible con fichas:** `startRound` no tiene ningún modo práctica (un *flag* se ignora). `revealCell`, `cashOut` y
  `minesRoundResult` rechazan las rondas de práctica, y las funciones de la práctica rechazan las rondas con fichas
  (tests en `mines-practice.test.js`).

**Por qué no viola la sección 3 del Plan Maestro** (juego limpio):
1. **Está anunciada:** la regla se dice antes del primer toque. No es una probabilidad oculta, sino una regla publicada
   de un modo de práctica.
2. **No hay premio:** la práctica no paga fichas, XP, estrellas ni puntos de ranking, y no cuenta para misiones. Nadie
   gana nada con ella, así que no puede ser un "casi-premio" fabricado ni un incentivo.
3. **No se disfraza de azar:** lo garantizado (3 pelotas) se dice tal cual. El resto del tablero sí es azar real con
   semilla, y al final se muestra dónde estaba el ponche, como en cualquier ronda.
4. **No toca las rondas con fichas:** es otra API. Ninguna ronda con fichas puede tener toques garantizados, y las
   probabilidades de los 30 niveles no cambian.

### Retorno efectivo con la recompensa de estrellas

"Retorno efectivo hasta la estrella t": un jugador nuevo repite el nivel apuntando a la estrella t (cobra al llegar)
hasta conseguirla. Retorno = (premios de ronda + recompensa de las estrellas nuevas) / entradas pagadas. Valor analítico
(teoría de renovación) = P_t × ⌊entrada × M_t⌋ / entrada + P_t × S_t / entrada, donde S_t es la recompensa de las
estrellas 1 a t (§5). "Intentos" = 1 / P_t. La columna "Simulado" sale de 100.000 rondas por nivel jugadas con
`minesRoundResult` y `newStarRewards`.

- Con una estrategia fija, **este retorno es el mismo con la regla anterior**: el jugador necesita los mismos intentos y
  cobra la misma recompensa total (2 × la entrada como máximo por nivel). Con D-26 cambia **cuándo** se paga la estrella
  (antes, si sale ponche después de alcanzarla), no cuánto suma.
- Es mayor que 1 solo porque las estrellas son un **stock** que se paga una vez por nivel. Al repetir un nivel ya
  dominado, el retorno vuelve a ser el de las rondas (≈ 0,97).
- En el N28 y el N30, hasta la 3★ el retorno baja (0,887 y 0,443) por el **tope de 10.000 fichas por ronda**: 100 × ×111,55
  = 11.155 y 100 × ×223,10 = 22.310 fichas se truncan a 10.000.

| N | Tramo | Entrada | Estrellas del nivel (fichas) | Superar apuntando a la 3★: antes → ahora | Hasta la meta (intentos · retorno) | Hasta 2★ (intentos · retorno) | Hasta 3★ (intentos · retorno) | Simulado (meta · 2★ · 3★) | Estrellas por intento sim (meta · 2★ · 3★) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Novato | 20 | 40 | 27,95 % → 87,85 % | 1,1 · 1,408 | 1,8 · 1,512 | 3,6 · 1,526 | 1,406 · 1,513 · 1,523 | 0,439 · 0,560 · 0,559 |
| 2 | Novato | 20 | 40 | 28,12 % → 84,03 % | 1,2 · 1,386 | 1,8 · 1,512 | 3,6 · 1,526 | 1,387 · 1,519 · 1,533 | 0,420 · 0,563 · 0,562 |
| 3 | Novato | 20 | 40 | 22,14 % → 77,26 % | 1,3 · 1,348 | 2,0 · 1,479 | 4,5 · 1,408 | 1,352 · 1,486 · 1,417 | 0,386 · 0,512 · 0,443 |
| 4 | Novato | 20 | 40 | 24,15 % → 80,19 % | 1,3 · 1,360 | 1,9 · 1,482 | 4,2 · 1,440 | 1,363 · 1,488 · 1,449 | 0,401 · 0,522 · 0,483 |
| 5 | Novato | 20 | 40 | 21,99 % → 70,06 % | 1,4 · 1,295 | 2,2 · 1,405 | 4,5 · 1,408 | 1,296 · 1,401 · 1,407 | 0,350 · 0,452 · 0,440 |
| 6 | Doble A | 40 | 80 | 24,44 % → 76,91 % | 1,3 · 1,348 | 2,0 · 1,462 | 4,1 · 1,455 | 1,346 · 1,464 · 1,460 | 0,385 · 0,496 · 0,489 |
| 7 | Doble A | 40 | 80 | 19,76 % → 67,05 % | 1,5 · 1,289 | 2,4 · 1,390 | 5,1 · 1,365 | 1,291 · 1,400 · 1,364 | 0,335 · 0,424 · 0,395 |
| 8 | Doble A | 40 | 80 | 15,83 % → 57,79 % | 1,7 · 1,258 | 2,8 · 1,322 | 6,3 · 1,286 | 1,257 · 1,322 · 1,286 | 0,289 · 0,355 · 0,317 |
| 9 | Doble A | 40 | 80 | 18,60 % → 70,18 % | 1,4 · 1,313 | 2,6 · 1,350 | 5,3 · 1,345 | 1,316 · 1,349 · 1,330 | 0,351 · 0,383 · 0,372 |
| 10 | Doble A | 40 | 80 | 16,21 % → 49,80 % | 2,0 · 1,214 | 3,4 · 1,255 | 6,2 · 1,290 | 1,220 · 1,257 · 1,297 | 0,249 · 0,292 · 0,324 |
| 11 | Doble A | 40 | 80 | 16,02 % → 63,28 % | 1,6 · 1,282 | 2,6 · 1,350 | 6,2 · 1,290 | 1,281 · 1,348 · 1,282 | 0,316 · 0,382 · 0,320 |
| 12 | Doble A | 40 | 80 | 19,02 % → 58,10 % | 1,7 · 1,258 | 2,6 · 1,350 | 5,3 · 1,345 | 1,264 · 1,357 · 1,360 | 0,290 · 0,385 · 0,380 |
| 13 | Triple A | 60 | 120 | 16,08 % → 51,24 % | 2,0 · 1,224 | 4,1 · 1,209 | 6,2 · 1,290 | 1,230 · 1,210 · 1,286 | 0,256 · 0,242 · 0,322 |
| 14 | Triple A | 60 | 120 | 15,34 % → 56,71 % | 1,8 · 1,254 | 3,3 · 1,272 | 6,5 · 1,274 | 1,248 · 1,267 · 1,276 | 0,284 · 0,305 · 0,307 |
| 15 | Triple A | 60 | 120 | 10,49 % → 41,97 % | 2,4 · 1,180 | 4,6 · 1,185 | 9,5 · 1,179 | 1,175 · 1,178 · 1,180 | 0,210 · 0,217 · 0,210 |
| 16 | Triple A | 60 | 120 | 19,79 % → 60,37 % | 1,7 · 1,270 | 2,9 · 1,318 | 5,1 · 1,365 | 1,278 · 1,323 · 1,365 | 0,302 · 0,351 · 0,396 |
| 17 | Triple A | 60 | 120 | 8,25 % → 39,95 % | 2,5 · 1,167 | 4,1 · 1,213 | 12,2 · 1,133 | 1,165 · 1,214 · 1,138 | 0,200 · 0,244 · 0,165 |
| 18 | Triple A | 60 | 120 | 10,85 % → 34,94 % | 2,9 · 1,143 | 5,1 · 1,167 | 9,3 · 1,185 | 1,141 · 1,165 · 1,192 | 0,175 · 0,197 · 0,217 |
| 19 | Triple A | 60 | 120 | 11,50 % → 45,24 % | 2,2 · 1,194 | 3,4 · 1,261 | 8,6 · 1,202 | 1,191 · 1,255 · 1,186 | 0,226 · 0,294 · 0,230 |
| 20 | Triple A | 60 | 120 | 7,03 % → 29,65 % | 3,4 · 1,114 | 5,3 · 1,157 | 14,3 · 1,109 | 1,117 · 1,166 · 1,115 | 0,148 · 0,190 · 0,141 |
| 21 | Grandes Ligas | 100 | 200 | 5,33 % → 39,81 % | 2,5 · 1,168 | 6,7 · 1,119 | 19,2 · 1,074 | 1,163 · 1,121 · 1,098 | 0,199 · 0,150 · 0,107 |
| 22 | Grandes Ligas | 100 | 200 | 3,64 % → 35,94 % | 2,8 · 1,148 | 8,3 · 1,090 | 27,4 · 1,043 | 1,147 · 1,083 · 1,038 | 0,180 · 0,119 · 0,073 |
| 23 | Grandes Ligas | 100 | 200 | 5,71 % → 26,07 % | 3,8 · 1,100 | 8,0 · 1,094 | 17,7 · 1,083 | 1,103 · 1,111 · 1,093 | 0,130 · 0,126 · 0,114 |
| 24 | Grandes Ligas | 100 | 200 | 2,45 % → 32,05 % | 3,1 · 1,130 | 10,7 · 1,063 | 41,1 · 1,018 | 1,131 · 1,070 · 1,024 | 0,160 · 0,094 · 0,049 |
| 25 | Grandes Ligas | 100 | 200 | 3,93 % → 22,09 % | 4,5 · 1,078 | 10,5 · 1,066 | 25,6 · 1,048 | 1,083 · 1,059 · 1,052 | 0,110 · 0,095 · 0,079 |
| 26 | Grandes Ligas | 100 | 200 | 8,02 % → 30,45 % | 3,3 · 1,119 | 6,3 · 1,127 | 12,6 · 1,128 | 1,123 · 1,134 · 1,143 | 0,152 · 0,159 · 0,160 |
| 27 | Grandes Ligas | 100 | 200 | 1,53 % → 27,92 % | 3,6 · 1,109 | 14,3 · 1,040 | 65,7 · 1,000 | 1,106 · 1,032 · 1,006 | 0,140 · 0,070 · 0,031 |
| 28 | Grandes Ligas | 100 | 200 | 0,89 % → 24,13 % | 4,2 · 1,090 | 20,0 · 1,020 | 115,0 · 0,887 | 1,096 · 1,028 · 0,904 | 0,121 · 0,050 · 0,018 |
| 29 | Grandes Ligas | 100 | 200 | 2,37 % → 31,86 % | 3,1 · 1,130 | 10,7 · 1,063 | 41,1 · 1,018 | 1,125 · 1,048 · 0,992 | 0,159 · 0,092 · 0,047 |
| 30 | Grandes Ligas | 100 | 200 | 0,45 % → 19,89 % | 5,0 · 1,070 | 30,0 · 1,003 | 230,0 · 0,443 | 1,064 · 1,002 · 0,454 | 0,099 · 0,033 · 0,009 |

**Por tramo** (media de los niveles del tramo; entre paréntesis, el mínimo y el máximo):

| Tramo | Niveles | Entrada | Retorno de las rondas (hasta la meta) | Efectivo hasta la meta | Efectivo hasta 2★ | Efectivo hasta 3★ |
| --- | --- | --- | --- | --- | --- | --- |
| Novato | 1–5 | 20 | 0,960 (0,945–0,968) | 1,359 (1,295–1,408) | 1,478 (1,405–1,512) | 1,462 (1,408–1,526) |
| Doble A | 6–12 | 40 | 0,964 (0,954–0,969) | 1,280 (1,214–1,348) | 1,354 (1,255–1,462) | 1,339 (1,286–1,455) |
| Triple A | 13–20 | 60 | 0,968 (0,966–0,970) | 1,193 (1,114–1,270) | 1,223 (1,157–1,318) | 1,217 (1,109–1,365) |
| Grandes Ligas | 21–30 | 100 | 0,969 (0,968–0,970) | 1,114 (1,070–1,168) | 1,068 (1,003–1,127) | 0,974 (0,443–1,128) |

---

## 3. Subida al Palco — niveles

**Archivos:** [`src/rules/towers.js`](../../src/rules/towers.js) · [`towers-result.js`](../../src/rules/towers-result.js) · [`towers-practice.js`](../../src/rules/towers-practice.js) · tabla: `TOWERS_LEVELS` en [`src/rules/levels.js`](../../src/rules/levels.js)

**Reglas publicadas**
- Tramos (tabla 6.2 del plan, sin cambios):

| Tramo | Casillas por piso (W) | Trampas por piso (T) | p = (W−T)/W | Multiplicador por piso (0,97 × (1/p)^f) |
|---|---|---|---|---|
| Fácil | 4 | 1 | 75 % | ×1,29 · ×1,72 · ×2,29 · ×3,06 · ×4,08 … |
| Medio | 3 | 1 | 66,7 % | ×1,45 · ×2,18 · ×3,27 · ×4,91 … |
| Difícil | 2 | 1 | 50 % | ×1,94 · ×3,88 · ×7,76 … |
| Experto | 3 | 2 | 33,3 % | ×2,91 · ×8,73 · ×26,19 … |
| Maestro | 4 | 3 | 25 % | ×3,88 · ×15,52 · ×62,08 … |

- La torre se genera con semilla (`generateTower`): en cada piso, T trampas en casillas distintas y equiprobables.
- Se supera el nivel **cobrando en el piso meta F o más arriba**. Probabilidad = **p^F**. Cobro = ⌊entrada × multiplicador⌋.
- Estrellas con la misma regla que Zona de Strike (2★ ≥ 1,5 × el multiplicador de la meta; 3★ ≥ el triple; cada una
  al menos un piso más).
- **Meta asegurada (D-31):** la torre queda superada **al llegar al piso meta**, cobres o no. Si sigues subiendo y sale
  el ujier, pierdes las fichas de la ronda, pero no la torre.
- **Estrellas por alcance (D-32):** 1★ en `goalFloor`, 2★ en `star2Floor` y 3★ en `star3Floor`; se quedan aunque luego
  salga el ujier. Las fichas solo se ganan cobrando, o llegando a la cima, que cobra sola. La probabilidad de alcanzar
  cada estrella sigue siendo **p^piso** (verificada en §7.1). `towersRoundResult(nivel, subida, entrada)` devuelve
  `{ stars, passed, payout }` para subidas terminadas (`fallen`, `cashed`, `top`); `payout` = `towersPayout` si cobró o llegó
  a la cima y 0 si cayó. Rechaza la práctica y una torre que no coincida con el nivel. No cambia ninguna probabilidad,
  multiplicador ni pago publicado.
- Campaña: **5 estadios × 5 torres**; la 5.ª torre de cada estadio es la **torre jefe**. Estadios y torres jefe del
  universo aprobado (D-11, `docs/features/universo/design.md`):

| Estadio | Nombre | Torre jefe | Altura visible de las torres |
|---|---|---|---|
| 1 | Estadio La Cotufera | La Torre de Chispita | 8 pisos |
| 2 | Parque El Cocal | El Mirador de Don Pausa | 8 pisos |
| 3 | Estadio Brisas del Llano | La Percha de Lola | 9 pisos |
| 4 | Diamante de la Neblina | El Refugio de Terco | 9 pisos |
| 5 | Gran Estadio Constelación | El Palco de las Estrellas | 10 pisos |

**Tabla de niveles**

| N | Estadio | Torre | Rol | Entrada | Tramo (W/T) | p piso | Pisos | Meta | Mult. meta | Cobro en la meta | 2★ (piso · mult.) | 3★ (piso · mult.) | Mult. cima | p^F analítica | Simulada | Dif (pp) | 2★ sim | 3★ sim |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 · Estadio La Cotufera | 1 | Enseñanza | 20 | Fácil (4/1) | 75,0 % | 8 | Piso 1 | ×1,29 | 25 fichas | 3 · ×2,29 | 5 · ×4,08 | ×9,68 | 75,00 % | 74,99 % | -0,01 | 42,23 % | 23,91 % |
| 2 | 1 · Estadio La Cotufera | 2 | Subida | 20 | Medio (3/1) | 66,7 % | 8 | Piso 1 | ×1,45 | 29 fichas | 2 · ×2,18 | 4 · ×4,91 | ×24,86 | 66,67 % | 66,80 % | +0,13 | 44,77 % | 19,93 % |
| 3 | 1 · Estadio La Cotufera | 3 | Subida | 20 | Fácil (4/1) | 75,0 % | 8 | Piso 2 | ×1,72 | 34 fichas | 4 · ×3,06 | 6 · ×5,45 | ×9,68 | 56,25 % | 56,15 % | -0,10 | 31,54 % | 17,76 % |
| 4 | 1 · Estadio La Cotufera | 4 | Calentamiento | 20 | Medio (3/1) | 66,7 % | 8 | Piso 1 | ×1,45 | 29 fichas | 2 · ×2,18 | 4 · ×4,91 | ×24,86 | 66,67 % | 66,69 % | +0,03 | 44,50 % | 19,88 % |
| 5 | 1 · Estadio La Cotufera | 5 (jefe: La Torre de Chispita) | Jefe | 20 | Difícil (2/1) | 50,0 % | 8 | Piso 1 | ×1,94 | 38 fichas | 2 · ×3,88 | 3 · ×7,76 | ×248,32 | 50,00 % | 50,33 % | +0,33 | 25,02 % | 12,63 % |
| 6 | 2 · Parque El Cocal | 1 | Respiro | 40 | Fácil (4/1) | 75,0 % | 8 | Piso 2 | ×1,72 | 68 fichas | 4 · ×3,06 | 6 · ×5,45 | ×9,68 | 56,25 % | 56,19 % | -0,06 | 31,67 % | 17,67 % |
| 7 | 2 · Parque El Cocal | 2 | Subida | 40 | Medio (3/1) | 66,7 % | 8 | Piso 2 | ×2,18 | 87 fichas | 3 · ×3,27 | 5 · ×7,36 | ×24,86 | 44,44 % | 44,42 % | -0,03 | 29,68 % | 13,21 % |
| 8 | 2 · Parque El Cocal | 3 | Subida | 40 | Fácil (4/1) | 75,0 % | 8 | Piso 3 | ×2,29 | 91 fichas | 5 · ×4,08 | 7 · ×7,26 | ×9,68 | 42,19 % | 42,24 % | +0,05 | 23,70 % | 13,31 % |
| 9 | 2 · Parque El Cocal | 4 | Calentamiento | 40 | Difícil (2/1) | 50,0 % | 8 | Piso 1 | ×1,94 | 77 fichas | 2 · ×3,88 | 3 · ×7,76 | ×248,32 | 50,00 % | 49,92 % | -0,08 | 25,04 % | 12,43 % |
| 10 | 2 · Parque El Cocal | 5 (jefe: El Mirador de Don Pausa) | Jefe | 40 | Experto (3/2) | 33,3 % | 8 | Piso 1 | ×2,91 | 116 fichas | 2 · ×8,73 | 3 · ×26,19 | ×6.364 | 33,33 % | 33,50 % | +0,16 | 11,14 % | 3,71 % |
| 11 | 3 · Estadio Brisas del Llano | 1 | Respiro | 60 | Medio (3/1) | 66,7 % | 9 | Piso 2 | ×2,18 | 130 fichas | 3 · ×3,27 | 5 · ×7,36 | ×37,29 | 44,44 % | 44,25 % | -0,20 | 29,69 % | 13,20 % |
| 12 | 3 · Estadio Brisas del Llano | 2 | Subida | 60 | Fácil (4/1) | 75,0 % | 9 | Piso 3 | ×2,29 | 137 fichas | 5 · ×4,08 | 7 · ×7,26 | ×12,91 | 42,19 % | 42,24 % | +0,05 | 23,64 % | 13,16 % |
| 13 | 3 · Estadio Brisas del Llano | 3 | Subida | 60 | Fácil (4/1) | 75,0 % | 9 | Piso 4 | ×3,06 | 183 fichas | 6 · ×5,45 | 8 · ×9,68 | ×12,91 | 31,64 % | 31,56 % | -0,08 | 17,70 % | 9,94 % |
| 14 | 3 · Estadio Brisas del Llano | 4 | Calentamiento | 60 | Experto (3/2) | 33,3 % | 9 | Piso 1 | ×2,91 | 174 fichas | 2 · ×8,73 | 3 · ×26,19 | ×19.092 | 33,33 % | 33,51 % | +0,18 | 11,05 % | 3,61 % |
| 15 | 3 · Estadio Brisas del Llano | 5 (jefe: La Percha de Lola) | Jefe | 60 | Medio (3/1) | 66,7 % | 9 | Piso 3 | ×3,27 | 196 fichas | 4 · ×4,91 | 6 · ×11,04 | ×37,29 | 29,63 % | 29,82 % | +0,19 | 19,84 % | 8,92 % |
| 16 | 4 · Diamante de la Neblina | 1 | Respiro | 80 | Fácil (4/1) | 75,0 % | 9 | Piso 4 | ×3,06 | 245 fichas | 6 · ×5,45 | 8 · ×9,68 | ×12,91 | 31,64 % | 31,73 % | +0,09 | 17,79 % | 9,93 % |
| 17 | 4 · Diamante de la Neblina | 2 | Subida | 80 | Medio (3/1) | 66,7 % | 9 | Piso 3 | ×3,27 | 261 fichas | 4 · ×4,91 | 6 · ×11,04 | ×37,29 | 29,63 % | 29,89 % | +0,26 | 19,87 % | 8,71 % |
| 18 | 4 · Diamante de la Neblina | 3 | Subida | 80 | Difícil (2/1) | 50,0 % | 9 | Piso 2 | ×3,88 | 310 fichas | 3 · ×7,76 | 4 · ×15,52 | ×496,64 | 25,00 % | 25,00 % | -0,00 | 12,63 % | 6,28 % |
| 19 | 4 · Diamante de la Neblina | 4 | Calentamiento | 80 | Experto (3/2) | 33,3 % | 9 | Piso 1 | ×2,91 | 232 fichas | 2 · ×8,73 | 3 · ×26,19 | ×19.092 | 33,33 % | 33,20 % | -0,13 | 11,04 % | 3,76 % |
| 20 | 4 · Diamante de la Neblina | 5 (jefe: El Refugio de Terco) | Jefe | 80 | Fácil (4/1) | 75,0 % | 9 | Piso 5 | ×4,08 | 327 fichas | 7 · ×7,26 | 9 · ×12,91 | ×12,91 | 23,73 % | 23,75 % | +0,01 | 13,27 % | 7,51 % |
| 21 | 5 · Gran Estadio Constelación | 1 | Respiro | 100 | Fácil (4/1) | 75,0 % | 10 | Piso 4 | ×3,06 | 306 fichas | 6 · ×5,45 | 8 · ×9,68 | ×17,22 | 31,64 % | 31,52 % | -0,12 | 17,71 % | 10,04 % |
| 22 | 5 · Gran Estadio Constelación | 2 | Subida | 100 | Maestro (4/3) | 25,0 % | 10 | Piso 1 | ×3,88 | 388 fichas | 2 · ×15,52 | 3 · ×62,08 | ×1.017.118 | 25,00 % | 24,99 % | -0,01 | 6,10 % | 1,59 % |
| 23 | 5 · Gran Estadio Constelación | 3 | Subida | 100 | Fácil (4/1) | 75,0 % | 10 | Piso 5 | ×4,08 | 408 fichas | 7 · ×7,26 | 9 · ×12,91 | ×17,22 | 23,73 % | 23,70 % | -0,03 | 13,24 % | 7,36 % |
| 24 | 5 · Gran Estadio Constelación | 4 | Calentamiento | 100 | Experto (3/2) | 33,3 % | 10 | Piso 1 | ×2,91 | 291 fichas | 2 · ×8,73 | 3 · ×26,19 | ×57.277 | 33,33 % | 33,49 % | +0,16 | 11,21 % | 3,76 % |
| 25 | 5 · Gran Estadio Constelación | 5 (jefe: El Palco de las Estrellas) | Jefe | 100 | Medio (3/1) | 66,7 % | 10 | Piso 4 | ×4,91 | 491 fichas | 5 · ×7,36 | 7 · ×16,57 | ×55,93 | 19,75 % | 19,79 % | +0,03 | 13,23 % | 5,91 % |

### Práctica guiada (D-32)

API propia y separada de la subida con fichas (`towers-practice.js`): `startPracticeClimb(rng)`, `pickPracticeCell`,
`cashOutPractice`, `practiceResult` y `practiceDisplayFichas(piso)`. Sus subidas no entran en `pickCell` ni en `towersRoundResult`.

- **Torre:** la del N1 (tramo Fácil: 4 puestos, 1 ujier, 8 pisos), con la bandera en el **piso 2** (la meta del N1 es el piso 1).
- **Regla anunciada antes de empezar:** "En la práctica, tus 2 primeros pisos siempre están libres." Desde el piso 3 el azar es
  real: P(libre) = 3/4 exacta, como en el N1.
- **Gratis y sin premio:** 0 fichas, 0 XP, 0 estrellas y 0 puntos de ranking. Al final se ven los ujieres de **todos** los pisos.
- **Fichas de práctica (D-29):** la cifra que se muestra al subir es la del N1 (`towersPayout` con la entrada del N1); no se paga.
- **Cómo se cumple sin trampa oculta (reproducible con la semilla y los toques):** al empezar se sortean, en orden, dos
  `below(3)` (ujier de los pisos 1 y 2 entre los 3 puestos no elegidos) y dos `below(4)` (solo si se cobra antes de jugar ese piso:
  uniforme entre los 4), y los pisos 3 a 8 se generan como en `generateTower`. El ujier de los pisos 1 y 2 se coloca de forma
  perezosa al elegir el puesto. En 100.000 prácticas simuladas: siempre llega a la bandera, P(libre en el piso 3) = 75,06 % y el ujier
  de los pisos 1 y 2 queda uniforme (≈ 33,3 %) entre los puestos no elegidos (§7.1).

**Nota de variedad:** como solo hay 5 valores posibles de p, varias torres comparten la probabilidad de su meta. Por
ejemplo, Experto con meta de 1 piso aparece en N10, N14, N19 y N24 (33,3 %). Se diferencian por el estadio, la altura
de la torre, las estrellas y el multiplicador de la cima. El N1 al 75 % es una decisión del Director (D-14).

---

## 4. Derby de Jonrones — niveles

**Archivos:** [`src/rules/derby.js`](../../src/rules/derby.js) · tabla: `DERBY_LEVELS` en [`src/rules/levels.js`](../../src/rules/levels.js) · modelo de jugadores: [`src/rules/derby-players.js`](../../src/rules/derby-players.js)

### Modelo del bateo

La función `swingOutcome` es determinista. Recibe el error de timing e en ms (negativo = te adelantaste) y el
lanzamiento; W es la ventana perfecta (total) del nivel:

| Zona | Condición | Resultado | Distancia |
|---|---|---|---|
| Perfecta | \|e\| ≤ W/2 | **¡JONRÓN!** (no es out) | 360 + 100 × (1 − \|e\|/(W/2)) + 1,5 × (mph − 70) → 360–505 ft |
| Buena | ≤ W/2 + 45 ms | Hit de línea (out en el Derby) | 340 → 210 ft |
| Regular | ≤ W/2 + 105 ms | Rolata si e < 0 (adelantado) / Elevado si e > 0 (tarde) | 120 → 50 ft / 290 → 160 ft |
| Mala | ≤ W/2 + 165 ms | Foul | 0 ft |
| Fuera de toda ventana | más lejos | **Abanicada** (swing y fallo) | 0 ft |
| Sin swing | e = null | Strike | 0 ft |

**Lanzamientos.** La velocidad es la base del nivel más el ajuste del tipo. El sesgo perceptivo es el que sufre
quien espera una recta y **se anuncia con una señal visible** al soltar la pelota.

| Tipo | Ajuste de velocidad | Sesgo perceptivo conocido | Señal visible (para D2/D4) | Aparece desde |
|---|---|---|---|---|
| Recta | 0 mph | 0 ms | Estela blanca, trayectoria recta | N1 |
| Cambio de velocidad | −10 mph | −45 ms (te adelantas) | Estela azul y velocímetro más bajo | N6 (10 %) |
| Curva | −15 mph | −35 ms | Estela amarilla que cae en arco | N13 (10 %) |
| Slider | −7 mph | −20 ms | Estela verde que se desliza de lado | N21 (10 %) |
| Splitter | −6 mph | −30 ms | Estela roja que cae al final | N23 (10 %) |

**Ronda (D-15):** **5 outs**; todo lo que no es jonrón es out. La ronda termina antes si llegas a la 3★ ("¡Barrida!").
Puntaje = suma de las distancias de los jonrones + 50 ft por cada jonrón seguido después del primero. Estrellas:
1★ = N jonrones, 2★ = N + ⌈N/2⌉ y 3★ por nivel (≥ 2★ + 1). Premio por jonrones = ⌊jonrones × valor del jonrón ×
entrada⌋, con tope de ⌊1,5 × entrada⌋.

**Duración estimada** (supuesto para D4, que debe medirlo en el prototipo): 3,0 s por lanzamiento que termina en out
(lanzamiento ≈ 1,8 s, vuelo ≈ 0,4 s y resultado ≈ 0,8 s) y 4,5 s por jonrón (≈ 1,5 s más de vuelo y celebración).
Con esto, la ronda del jugador promedio dura **24,9–38,8 s** (6,9–10,1 lanzamientos), la del novato 21–32 s y la del
experto 24–50 s (en los jefes llega más a menudo a 3★).

**Perfiles de jugador simulados** (solo describen a quién simulamos; no tocan el juego). El error sigue una
Normal(sesgo, σ_ef):

| Perfil | σ base | Compensación del sesgo del lanzamiento | Justificación |
|---|---|---|---|
| Novato | 90 ms | 20 % | Valores del encargo; están en el rango de la variabilidad de timing al tocar una pantalla (≈ 30–100 ms). |
| Promedio | 60 ms | 50 % | Es el perfil objetivo de la curva. |
| Experto | 35 ms | 80 % | Lee la señal del lanzamiento y corrige casi todo el sesgo. |

σ_ef = σ × √(t_vuelo(75 mph) / t_vuelo(mph)). Tiempo de vuelo = 54 ft / velocidad (491 ms a 75 mph y 368 ms a 100 mph).
**Modelo analítico (para verificar):** P(superar) = 1 − Σ_{h<N} C(h+4, h) q^h (1−q)^5 (binomial negativa con 5 outs).

| N | Tramo | Rol | Entrada | Ventana perfecta | Velocidad base (mph) | Lanzamientos (pesos) | Meta 1★ | 2★ | 3★ (fin de ronda) | Valor del jonrón (× entrada) | Umbral del sobre |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Novato | Enseñanza | 20 | 120 ms | 70–73 | recta 100 | 2 HR | 3 HR | 5 HR | ×0,175 | 2.300 ft |
| 2 | Novato | Subida | 20 | 120 ms | 71–74 | recta 100 | 3 HR | 5 HR | 6 HR | ×0,130 | 1.900 ft |
| 3 | Novato | Subida | 20 | 118 ms | 72–75 | recta 100 | 3 HR | 5 HR | 6 HR | ×0,125 | 1.400 ft |
| 4 | Novato | Calentamiento | 20 | 118 ms | 72–76 | recta 100 | 2 HR | 3 HR | 5 HR | ×0,150 | 2.050 ft |
| 5 | Novato | Jefe | 20 | 116 ms | 75–80 | recta 100 | 4 HR | 6 HR | 7 HR | ×0,122 | 2.450 ft |
| 6 | Doble A | Respiro | 40 | 104 ms | 80–83 | recta 90, cambio 10 | 2 HR | 3 HR | 5 HR | ×0,163 | 1.250 ft |
| 7 | Doble A | Subida | 40 | 102 ms | 81–84 | recta 85, cambio 15 | 4 HR | 6 HR | 8 HR | ×0,138 | 2.450 ft |
| 8 | Doble A | Subida | 40 | 100 ms | 82–85 | recta 80, cambio 20 | 4 HR | 6 HR | 8 HR | ×0,143 | 2.300 ft |
| 9 | Doble A | Calentamiento | 40 | 100 ms | 82–86 | recta 80, cambio 20 | 3 HR | 5 HR | 6 HR | ×0,157 | 1.500 ft |
| 10 | Doble A | Jefe | 40 | 98 ms | 84–88 | recta 70, cambio 30 | 5 HR | 8 HR | 9 HR | ×0,154 | 3.200 ft |
| 11 | Doble A | Respiro | 40 | 98 ms | 83–86 | recta 75, cambio 25 | 4 HR | 6 HR | 8 HR | ×0,147 | 2.250 ft |
| 12 | Doble A | Subida | 40 | 96 ms | 85–88 | recta 70, cambio 30 | 4 HR | 6 HR | 8 HR | ×0,160 | 2.600 ft |
| 13 | Triple A | Subida | 60 | 88 ms | 88–90 | recta 80, cambio 10, curva 10 | 4 HR | 6 HR | 8 HR | ×0,187 | 2.700 ft |
| 14 | Triple A | Calentamiento | 60 | 88 ms | 88–91 | recta 75, cambio 15, curva 10 | 3 HR | 5 HR | 6 HR | ×0,192 | 1.800 ft |
| 15 | Triple A | Jefe | 60 | 86 ms | 89–92 | recta 60, cambio 20, curva 20 | 5 HR | 8 HR | 10 HR | ×0,210 | 3.300 ft |
| 16 | Triple A | Respiro | 60 | 84 ms | 89–92 | recta 65, cambio 20, curva 15 | 4 HR | 6 HR | 8 HR | ×0,209 | 2.500 ft |
| 17 | Triple A | Subida | 60 | 82 ms | 90–93 | recta 60, cambio 20, curva 20 | 4 HR | 6 HR | 8 HR | ×0,220 | 2.400 ft |
| 18 | Triple A | Subida | 60 | 80 ms | 90–93 | recta 55, cambio 20, curva 25 | 5 HR | 8 HR | 10 HR | ×0,248 | 3.250 ft |
| 19 | Triple A | Calentamiento | 60 | 80 ms | 90–94 | recta 60, cambio 20, curva 20 | 4 HR | 6 HR | 8 HR | ×0,224 | 2.100 ft |
| 20 | Triple A | Jefe | 60 | 78 ms | 91–94 | recta 50, cambio 25, curva 25 | 5 HR | 8 HR | 10 HR | ×0,263 | 3.100 ft |
| 21 | Grandes Ligas | Respiro | 100 | 70 ms | 94–96 | recta 70, cambio 10, curva 10, slider 10 | 4 HR | 6 HR | 8 HR | ×0,324 | 2.450 ft |
| 22 | Grandes Ligas | Subida | 100 | 68 ms | 94–97 | recta 60, cambio 15, curva 10, slider 15 | 4 HR | 6 HR | 8 HR | ×0,335 | 2.250 ft |
| 23 | Grandes Ligas | Subida | 100 | 66 ms | 95–98 | recta 50, cambio 15, curva 15, slider 10, splitter 10 | 4 HR | 6 HR | 8 HR | ×0,355 | 2.200 ft |
| 24 | Grandes Ligas | Calentamiento | 100 | 64 ms | 95–98 | recta 55, cambio 15, curva 10, slider 10, splitter 10 | 3 HR | 5 HR | 6 HR | ×0,374 | 1.950 ft |
| 25 | Grandes Ligas | Jefe | 100 | 62 ms | 96–99 | recta 45, cambio 15, curva 15, slider 10, splitter 15 | 4 HR | 6 HR | 8 HR | ×0,424 | 2.450 ft |
| 26 | Grandes Ligas | Respiro | 100 | 60 ms | 96–99 | recta 50, cambio 15, curva 15, slider 10, splitter 10 | 3 HR | 5 HR | 6 HR | ×0,435 | 1.950 ft |
| 27 | Grandes Ligas | Subida | 100 | 58 ms | 97–100 | recta 45, cambio 15, curva 15, slider 15, splitter 10 | 4 HR | 6 HR | 8 HR | ×0,485 | 2.500 ft |
| 28 | Grandes Ligas | Subida | 100 | 56 ms | 97–100 | recta 40, cambio 15, curva 15, slider 15, splitter 15 | 4 HR | 6 HR | 8 HR | ×0,515 | 2.450 ft |
| 29 | Grandes Ligas | Calentamiento | 100 | 56 ms | 97–100 | recta 45, cambio 15, curva 15, slider 10, splitter 15 | 3 HR | 5 HR | 7 HR | ×0,495 | 1.950 ft |
| 30 | Grandes Ligas | Jefe | 100 | 54 ms | 98–101 | recta 40, cambio 15, curva 15, slider 15, splitter 15 | 4 HR | 6 HR | 8 HR | ×0,560 | 2.350 ft |

| N | Rol | Novato sim | Promedio modelo | Promedio sim | Dif (pp) | Experto sim | Prom. 2★ sim | Prom. 3★ sim | Lanzamientos (nov · prom · exp) | Segundos (nov · prom · exp) | Sobre (nov · prom · exp) | Retorno (nov · prom · exp) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Enseñanza | 89,6 % | 98,81 % | 98,76 % | -0,04 | 100,0 % | 96,9 % | 89,7 % | 7,5 · 6,9 · 5,4 | 28 · 28 · 24 | 20 % · 51 % · 92 % | 0,71 · 0,97 · 1,12 |
| 2 | Subida | 77,7 % | 96,72 % | 96,80 % | +0,08 | 100,0 % | 88,9 % | 83,4 % | 8,3 · 8,1 · 6,5 | 31 · 33 · 29 | 52 % · 89 % · 100 % | 0,67 · 0,97 · 1,05 |
| 3 | Subida | 75,9 % | 96,17 % | 96,29 % | +0,12 | 100,0 % | 87,5 % | 81,4 % | 8,3 · 8,2 · 6,6 | 31 · 33 · 29 | 63 % · 93 % · 100 % | 0,69 · 0,97 · 1,05 |
| 4 | Calentamiento | 88,1 % | 98,48 % | 98,47 % | -0,00 | 100,0 % | 96,2 % | 87,3 % | 7,5 · 7,0 · 5,5 | 28 · 28 · 24 | 47 % · 87 % · 100 % | 0,69 · 0,97 · 1,05 |
| 5 | Jefe | 58,1 % | 90,33 % | 90,34 % | +0,00 | 100,0 % | 77,0 % | 69,1 % | 8,7 · 9,3 · 7,8 | 32 · 37 · 34 | 33 % · 78 % · 100 % | 0,58 · 0,97 · 1,15 |
| 6 | Respiro | 79,6 % | 95,62 % | 95,58 % | -0,04 | 100,0 % | 89,8 % | 71,8 % | 7,4 · 7,4 · 5,9 | 27 · 29 · 25 | 60 % · 89 % · 100 % | 0,68 · 0,97 · 1,10 |
| 7 | Subida | 43,0 % | 79,70 % | 79,56 % | -0,13 | 99,6 % | 58,6 % | 38,9 % | 8,3 · 9,9 · 9,4 | 30 · 38 · 40 | 20 % · 60 % · 99 % | 0,52 · 0,97 · 1,39 |
| 8 | Subida | 40,6 % | 77,60 % | 77,89 % | +0,29 | 99,5 % | 55,8 % | 35,7 % | 8,2 · 9,8 · 9,5 | 29 · 38 · 40 | 22 % · 61 % · 99 % | 0,52 · 0,98 · 1,41 |
| 9 | Calentamiento | 57,7 % | 86,98 % | 86,95 % | -0,03 | 99,7 % | 66,3 % | 55,2 % | 7,8 · 8,4 · 7,2 | 28 · 32 · 31 | 41 % · 78 % · 99 % | 0,60 · 0,97 · 1,22 |
| 10 | Jefe | 24,0 % | 62,96 % | 62,98 % | +0,02 | 98,6 % | 31,3 % | 23,5 % | 8,1 · 10,1 · 10,8 | 29 · 39 · 46 | 8 % · 39 % · 96 % | 0,50 · 0,97 · 1,63 |
| 11 | Respiro | 38,1 % | 75,39 % | 75,38 % | -0,02 | 99,3 % | 52,5 % | 32,3 % | 8,0 · 9,7 · 9,6 | 29 · 37 · 41 | 21 % · 60 % · 98 % | 0,51 · 0,97 · 1,45 |
| 12 | Subida | 36,2 % | 72,57 % | 72,74 % | +0,17 | 99,0 % | 48,7 % | 28,8 % | 7,9 · 9,6 · 9,7 | 28 · 37 · 41 | 14 % · 49 % · 97 % | 0,51 · 0,97 · 1,54 |
| 13 | Subida | 28,8 % | 63,90 % | 64,02 % | +0,12 | 97,5 % | 37,9 % | 19,6 % | 7,6 · 9,2 · 10,0 | 27 · 35 · 42 | 9 % · 37 % · 93 % | 0,51 · 0,97 · 1,69 |
| 14 | Calentamiento | 45,7 % | 77,30 % | 77,42 % | +0,12 | 98,8 % | 50,1 % | 37,6 % | 7,4 · 8,3 · 7,7 | 26 · 31 · 32 | 24 % · 59 % · 97 % | 0,56 · 0,97 · 1,41 |
| 15 | Jefe | 15,4 % | 47,42 % | 47,29 % | -0,12 | 94,7 % | 17,3 % | 7,6 % | 7,5 · 9,5 · 12,1 | 26 · 36 · 50 | 3 % · 22 % · 87 % | 0,53 · 0,97 · 1,69 |
| 16 | Respiro | 25,2 % | 58,90 % | 58,88 % | -0,02 | 96,5 % | 32,5 % | 15,5 % | 7,4 · 9,0 · 10,1 | 26 · 33 · 42 | 8 % · 34 % · 90 % | 0,53 · 0,97 · 1,69 |
| 17 | Subida | 23,5 % | 56,33 % | 56,30 % | -0,02 | 95,7 % | 29,8 % | 13,6 % | 7,3 · 8,9 · 10,2 | 26 · 33 · 42 | 8 % · 33 % · 90 % | 0,53 · 0,97 · 1,68 |
| 18 | Subida | 11,8 % | 39,83 % | 39,73 % | -0,10 | 91,2 % | 12,4 % | 5,0 % | 7,3 · 9,1 · 12,0 | 25 · 33 · 49 | 2 % · 18 % · 80 % | 0,56 · 0,97 · 1,66 |
| 19 | Calentamiento | 22,3 % | 53,75 % | 53,87 % | +0,13 | 94,8 % | 27,6 % | 12,1 % | 7,3 · 8,8 · 10,2 | 25 · 32 · 42 | 12 % · 39 % · 91 % | 0,53 · 0,97 · 1,67 |
| 20 | Jefe | 10,5 % | 36,87 % | 36,59 % | -0,28 | 89,6 % | 10,3 % | 3,9 % | 7,2 · 8,9 · 12,0 | 25 · 33 · 48 | 3 % · 17 % · 79 % | 0,56 · 0,97 · 1,65 |
| 21 | Respiro | 14,7 % | 40,17 % | 40,52 % | +0,34 | 87,0 % | 16,5 % | 5,6 % | 6,9 · 8,2 · 10,2 | 23 · 29 · 40 | 4 % · 19 % · 73 % | 0,59 · 0,97 · 1,60 |
| 22 | Subida | 13,4 % | 37,64 % | 37,82 % | +0,18 | 85,5 % | 14,7 % | 4,7 % | 6,8 · 8,0 · 10,1 | 23 · 29 · 40 | 6 % · 23 % · 76 % | 0,59 · 0,97 · 1,60 |
| 23 | Subida | 12,3 % | 34,96 % | 34,81 % | -0,15 | 83,1 % | 12,7 % | 3,8 % | 6,7 · 7,9 · 10,0 | 23 · 28 · 39 | 5 % · 21 % · 74 % | 0,60 · 0,97 · 1,59 |
| 24 | Calentamiento | 23,9 % | 50,00 % | 50,08 % | +0,08 | 89,0 % | 19,5 % | 11,1 % | 6,6 · 7,5 · 8,4 | 22 · 27 · 33 | 6 % · 22 % · 72 % | 0,60 · 0,97 · 1,58 |
| 25 | Jefe | 9,9 % | 29,93 % | 29,75 % | -0,18 | 78,1 % | 9,7 % | 2,6 % | 6,6 · 7,6 · 9,9 | 22 · 27 · 38 | 2 % · 12 % · 59 % | 0,62 · 0,97 · 1,54 |
| 26 | Respiro | 20,8 % | 44,92 % | 44,76 % | -0,16 | 85,6 % | 15,7 % | 8,5 % | 6,5 · 7,3 · 8,4 | 22 · 26 · 32 | 5 % · 18 % · 66 % | 0,62 · 0,97 · 1,55 |
| 27 | Subida | 8,0 % | 25,19 % | 25,15 % | -0,04 | 71,9 % | 7,4 % | 1,8 % | 6,4 · 7,4 · 9,6 | 21 · 26 · 37 | 1 % · 9 % · 50 % | 0,64 · 0,97 · 1,51 |
| 28 | Subida | 7,1 % | 23,06 % | 23,13 % | +0,06 | 68,6 % | 6,3 % | 1,4 % | 6,4 · 7,3 · 9,4 | 21 · 25 · 36 | 1 % · 8 % · 47 % | 0,64 · 0,97 · 1,49 |
| 29 | Calentamiento | 17,6 % | 39,63 % | 39,67 % | +0,05 | 81,1 % | 12,5 % | 3,0 % | 6,4 · 7,3 · 9,0 | 21 · 25 · 34 | 4 % · 15 % · 59 % | 0,64 · 0,97 · 1,52 |
| 30 | Jefe | 6,3 % | 20,71 % | 20,86 % | +0,15 | 64,7 % | 5,4 % | 1,1 % | 6,3 · 7,2 · 9,3 | 21 · 25 · 35 | 2 % · 9 % · 47 % | 0,65 · 0,97 · 1,48 |

### Sobres del Derby

Los sobres son el *instant-win* del plan (§6.3). Todo es fijo, publicado e **independiente del historial**.
- **Cuándo:** al terminar la ronda se abre **un** sobre si el **puntaje ≥ el umbral del sobre del nivel** (columna
  "Umbral del sobre" de la tabla de configuración). La base es 400 ft × los jonrones de la 2★, ajustada en pasos de
  50 ft junto con el valor del jonrón para que el promedio recupere ≈ 0,97 de la entrada.
- **Qué contiene:** solo fichas, XP y cosméticos, con estas probabilidades fijas por tipo de premio:

| Premio | Probabilidad | Contenido |
|---|---|---|
| Puñado de fichas | 40 % | ⌊0,5 × entrada⌋ fichas |
| Bolsa de fichas | 5 % | 2 × entrada en fichas |
| XP chica | 35 % | +40 XP |
| XP grande | 8 % | +120 XP |
| Cosmético común | 10 % | Uno al azar entre los comunes de la tienda (§5) |
| Cosmético raro | 2 % | Uno al azar entre los raros de la tienda (§5) |

- Fichas esperadas por sobre: **0,30 × la entrada**. Si el cosmético ya es tuyo, se convierte en **50 XP**.
- **Azar:** el premio se elige con un flujo derivado de la semilla de la ronda (etiqueta "sobre"). No depende de los
  sobres anteriores, de la racha, del saldo ni del tiempo de juego. No hay "garantía por mala suerte" oculta.
- Frecuencia simulada para el promedio: del 93 % (N3) al 8 % (N27–N28), en la columna "Sobre" de la tabla de
  superación.

---

## 5. Economía de Fichas Parley

**Archivo:** [`src/rules/economy.js`](../../src/rules/economy.js). Las Fichas Parley **no se compran con dinero** y no
tienen valor en dinero.

### Entrada por intento (visible en la UI)

| Juego | Entrada por intento |
|---|---|
| Zona de Strike | Novato 20 · Doble A 40 · Triple A 60 · Grandes Ligas 100 |
| Subida al Palco | Estadio 1: 20 · 2: 40 · 3: 60 · 4: 80 · 5: 100 |
| Derby de Jonrones | Novato 20 · Doble A 40 · Triple A 60 · Grandes Ligas 100 |

- **D-13:** los tres juegos cobran la entrada en cada intento, **incluida la Revancha**. La UI la muestra siempre antes
  de jugar ("Entrada: 40 fichas" en la tarjeta del nivel y en el botón Revancha). El botón **Cobrar** muestra las
  fichas exactas que te llevarías (⌊entrada × multiplicador⌋).
- **Primer intento gratis (`FREE_FIRST_ATTEMPT`):** solo en el **Derby**, el primer intento del Nivel 1 no cobra entrada y
  su premio se calcula con la entrada nominal (20), así que la primera victoria ya da fichas. En **Zona de Strike lo
  sustituye la práctica guiada** (§2, D-22) y en **Subida al Palco, la suya** (§3, D-32; `FREE_FIRST_ATTEMPT.towers = false`):
  la práctica es gratis y no paga, y el N1 cobra 20 fichas desde el primer intento. Cuando el Derby tenga su propia práctica,
  se propone hacer lo mismo.
- **Modo libre de Zona de Strike:** aplazado (D-27).

### Recarga gratis

"Recarga del bullpen": si el saldo baja de **100** (la entrada más cara), se repone a **300** sin espera y sin límite.
Nadie se queda sin poder jugar. En la simulación la usaron 2 de 3.000 jugadores, los dos intensos (§7.3).

### Premios y recompensas

| Concepto | Valor publicado |
|---|---|
| Saldo inicial | 1.000 fichas |
| Premio Zona de Strike / Subida al Palco | ⌊entrada × multiplicador al cobrar⌋ |
| Premio Derby | ⌊jonrones × valor del jonrón del nivel × entrada⌋, tope ⌊1,5 × entrada⌋ + sobre (§4) |
| Tope general por ronda | 10.000 fichas |
| Estrellas nuevas (solo la 1.ª vez en cada nivel) | 1★: ⌊0,5 × entrada⌋ + 20 XP · 2★: ⌊0,5 × entrada⌋ + 20 XP · 3★: 1 × entrada + 30 XP. En Zona de Strike se pagan al **alcanzar** la estrella, también si la ronda termina en ponche (D-26) |
| Repetir un nivel ya dominado | Sin recompensa de estrellas (solo el premio de la ronda y la XP) |
| XP por intento / por nivel superado | 5 / 15 |
| Subida de nivel global | 10 + 5 × nivel nuevo, en fichas |

**Misiones diarias** (3 distintas por día, elegidas con la semilla `misiones:AAAA-MM-DD`: son iguales para todos):

| Misión | Meta | Fichas | XP | Peso |
|---|---|---|---|---|
| Juega 8 rondas | 8 | 20 | 30 | 3 |
| Supera 2 niveles | 2 | 30 | 50 | 3 |
| Gana 3 estrellas nuevas | 3 | 40 | 60 | 2 |
| Conecta 10 jonrones en el Derby | 10 | 30 | 40 | 2 |
| Cobra 3 veces en Zona de Strike | 3 | 25 | 40 | 2 |
| Sube 10 pisos en Subida al Palco | 10 | 25 | 40 | 2 |
| Juega una ronda de cada juego | 3 | 25 | 40 | 2 |
| **Semanal:** completa 12 misiones diarias (semana ISO) | 12 | 250 | 250 | + 1 comodín de racha |

Las misiones aparecen al superar el N3 de cualquier juego (D-25, ver "Desbloqueo progresivo"). Antes no cuentan eventos.

### Cosméticos (sumidero voluntario)

Son solo estética: **ningún cosmético cambia probabilidades ni resultados**. Los efectos de swing no usan los colores
de las señales de los lanzamientos. Precios orientativos:

| Cosmético | Categoría | Rareza | Precio | ¿Sale en sobres? |
|---|---|---|---|---|
| Avatar: gorra roja | Avatar | Común | 1.500 | Sí |
| Avatar: casco de bateo | Avatar | Común | 2.000 | Sí |
| Avatar: bigote de pelotero | Avatar | Común | 2.500 | Sí |
| Marco azul noche | Marco | Común | 3.000 | Sí |
| Efecto de swing: chispas | Efecto de swing | Común | 3.000 | Sí |
| Marco relámpago | Marco | Raro | 6.000 | Sí |
| Efecto de swing: fuego | Efecto de swing | Raro | 6.000 | Sí |
| Tema de torre: palco VIP | Tema de torre | Raro | 8.000 | Sí |
| Celebración de jonrón: fuegos artificiales | Celebración | Raro | 10.000 | Sí |
| Marco Leyenda | Marco | Leyenda | 20.000 | No |
| Marco campeón semanal | Marco | Leyenda | No se vende | No (solo para el 1.º del ranking) |

### Canje simulado de PREMIOS DEMO

Al canjear se descuentan las fichas y se muestra "¡Listo! Esto es una demostración: no vas a recibir ningún
producto." No se pide ningún dato personal. Todo es demo (D-08) y sin valor en dinero.

| PREMIO DEMO | Costo en fichas |
|---|---|
| Gorra Parley — PREMIO DEMO | 20.000 |
| Camiseta Parley — PREMIO DEMO | 35.000 |
| Visita al palco (simulada) — PREMIO DEMO | 60.000 |
| Kit de bateo — PREMIO DEMO | 90.000 |

### Ranking semanal: rivales simulados

- **Puntos** = suma de los **premios de ronda** de la semana ISO (cobros y jonrones, más las fichas de sobres),
  **sin restar las entradas**. No cuentan el bono diario, la racha, las misiones, las estrellas ni la recarga.
- **Rivales:** 49 ficticios por semana, con apodos genéricos como "Toletero42". Sus curvas son **fijas**: el total
  semanal de cada uno es una log-normal con mediana de 7.000 puntos y σ = 0,9 (mínimo 300), y se reparte entre los
  7 días con pesos uniformes en [0,5; 1,5). Todo se genera con la semilla `ranking:<semana ISO>`, avanza de forma
  lineal dentro de cada día y **no reacciona al jugador** (test).
- El puesto se calcula contra los rivales en ese momento; los empates favorecen al jugador.
- El ranking aparece al tener desbloqueado el N5 de cualquier juego (D-25). Antes no suma puntos, y la recompensa de la
  semana exige al menos una ronda con el ranking ya desbloqueado.

### Recompensas por puesto (cierre de la semana)

| Puesto | Recompensa |
|---|---|
| 1.º | 1.500 fichas + PREMIO DEMO de la semana + Marco campeón semanal |
| 2.º–3.º | 800 fichas |
| 4.º–10.º | 400 fichas |
| 11.º–25.º | 150 fichas |
| 26.º–50.º | 50 fichas (si jugó al menos una ronda) |

### Desbloqueo progresivo del metajuego (D-25)

Tabla congelada `FEATURE_UNLOCKS` en [`src/rules/economy.js`](../../src/rules/economy.js), que lee la plataforma, y
función pura `unlockedFeatures(stateLike)` → `{ fichas, levelMap, stars, playerLevel, missions, streak, ranking }` (booleanos).
`stateLike` = `{ games: { mines: { level, stars }, … }, rounds, firstDay, lastDay, unlocked }`: `games` como en el estado
de la plataforma, `rounds` = rondas con fichas terminadas (sin la práctica), `firstDay` = día local de la primera visita,
`lastDay` = mayor día local visto y `unlocked` = ids ya desbloqueados (una función desbloqueada no vuelve a bloquearse).
`newlyUnlockedFeatures(antes, después)` da las que acaban de aparecer, en el orden de la tabla, para mostrar su frase.

| Función | Aparece | Condición en la tabla |
|---|---|---|
| Fichas, mapa de niveles y estrellas | Desde el inicio | `always` |
| Barra de **nivel de jugador** (XP + rango en una sola barra) | Tras la **1.ª ronda con fichas** | `roundsPlayed: 1` |
| Misiones (diarias y semanal) | Al **superar el N3** de cualquier juego | `levelPassed: 3` |
| Racha (bono diario) | Al **volver un día local posterior** al primero | `returnDay` |
| Ranking semanal | Al tener **desbloqueado el N5** de cualquier juego | `levelUnlocked: 5` |

- **Barra de nivel de jugador tras la 1.ª ronda** (y no desde el inicio): D-25 pide que la primera vez solo se vean las
  fichas, el mapa y las estrellas. Tras la primera ronda la barra ya tiene XP que mostrar (5 por intento, más 15 por
  superar y 20 por la 1★), así que su frase se entiende con un ejemplo real. La práctica no cuenta como ronda.
- **Antes de desbloquearse, la función no corre** (lo más simple y justo: no se pierde nada porque no se acumula nada).
  La racha no se cobra el primer día y el día que vuelves se cobra el día 1. Las misiones no cuentan eventos hasta
  superar el N3. El ranking no suma puntos hasta el N5. La **XP sí corre desde el inicio**, con sus fichas por subir de
  nivel; lo que se desbloquea es la barra que la muestra.
- **Efecto en la economía** (simulación, §7.3): el jugador deja de recibir el bono del primer día y las misiones
  anteriores al N3. Por jugador y en 30 días, el bono diario baja 36 / 58 / 30 fichas (casual / típico / intenso), las
  misiones diarias 36 / 6 / 55 y la semanal 8 / 5 / 41. Todos los criterios de §5 se siguen cumpliendo.
- Las frases (`text`) son un borrador para D1-Docs y no afectan a ningún número.

### Cómo se controla la inflación

1. El sumidero de las rondas es la ventaja de la casa del 3 %. Por eso los bonos recurrentes son moderados y las
   estrellas, que son un stock que se paga una sola vez, valen como mucho 2 × la entrada por nivel. Las estrellas por
   alcance (D-26) no amplían ese stock: solo lo pagan antes (verificación en §7.1).
2. En el Derby, el valor del jonrón y el umbral del sobre se fijan para que el promedio recupere ≈ 0,97. El tope de
   1,5 × la entrada impide que el Derby sea una granja de fichas.
3. Criterios verificados (§7): (a) nadie queda bloqueado; (b) la mediana del saldo del día 30 ≤ 15 días de su
   propio gasto; (c) el crecimiento mediano de los últimos 10 días jugados ≤ 50 % del gasto diario.
4. Los cosméticos y el canje DEMO son sumideros voluntarios. La simulación es conservadora: **no** compra nada.

---

## 6. Curva de XP y racha

**Curva:** XP para pasar del nivel L al L+1 = **round(100 × L^1,5)**.

### Rangos del jugador

Es una escala propia y criolla. **No usa los nombres de los tramos de los juegos** (Novato, Doble A, Triple A,
Grandes Ligas).

| Rango | Desde el nivel de XP | XP total acumulada | Lectura |
|---|---|---|---|
| Fanático | 1 | 0 | Recién llegado a la tribuna |
| Bate de Barrio | 3 | 383 | Primer día de juego |
| Prospecto | 5 | 1.703 | Primeros días |
| Titular | 8 | 6.143 | Semana 2 del jugador típico |
| Cuarto Bate | 11 | 14.268 | Mes 1 del jugador típico |
| Estrella | 14 | 26.760 | Mes 1 del intenso |
| Ídolo | 17 | 44.207 | ≈ 5–6 semanas del intenso |
| Leyenda | 20 | 67.135 | Meta de largo plazo |

### Tabla de XP

| Nivel | Rango | XP para el siguiente | XP total para llegar | Fichas al subir a este nivel |
|---|---|---|---|---|
| 1 | Fanático | 100 | 0 | — |
| 2 | Fanático | 283 | 100 | 20 |
| 3 | Bate de Barrio | 520 | 383 | 25 |
| 4 | Bate de Barrio | 800 | 903 | 30 |
| 5 | Prospecto | 1.118 | 1.703 | 35 |
| 6 | Prospecto | 1.470 | 2.821 | 40 |
| 7 | Prospecto | 1.852 | 4.291 | 45 |
| 8 | Titular | 2.263 | 6.143 | 50 |
| 9 | Titular | 2.700 | 8.406 | 55 |
| 10 | Titular | 3.162 | 11.106 | 60 |
| 11 | Cuarto Bate | 3.648 | 14.268 | 65 |
| 12 | Cuarto Bate | 4.157 | 17.916 | 70 |
| 13 | Cuarto Bate | 4.687 | 22.073 | 75 |
| 14 | Estrella | 5.238 | 26.760 | 80 |
| 15 | Estrella | 5.809 | 31.998 | 85 |
| 16 | Estrella | 6.400 | 37.807 | 90 |
| 17 | Ídolo | 7.009 | 44.207 | 95 |
| 18 | Ídolo | 7.637 | 51.216 | 100 |
| 19 | Ídolo | 8.282 | 58.853 | 105 |
| 20 | Leyenda | 8.944 | 67.135 | 110 |

**Por qué esta curva** (comprobado con la simulación, §7): con el exponente 1,5, los primeros niveles caen en
minutos (el típico llega al nivel 4 el primer día) y después cada nivel cuesta más que el anterior. El típico llega
al nivel 7 (Prospecto) el día 7 y al 11 (Cuarto Bate) el día 30; el intenso, al 15 (Estrella). Leyenda es una meta de
largo plazo: ≈ 4–5 meses para el típico (≈ 480–600 XP/día) y ≈ 2 meses para el intenso. Calculé dos alternativas sin
simularlas: con exponente 1,4 el típico llegaría a Leyenda en ≈ 3–3,5 meses y con 1,3 en ≈ 2–3. Me quedo con 1,5
porque deja más recorrido a los rangos altos.

### Racha diaria (bono diario)

| Día de la racha | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|
| Fichas | 25 | 30 | 40 | 50 | 60 | 75 | 100 + **cofre** (75 fichas, 100 XP y 1 comodín) |
| XP | 10 | 15 | 20 | 25 | 30 | 40 | 60 (+ 100 del cofre) |

- Tras el día 7 el ciclo vuelve a empezar (el día 8 da la recompensa del día 1), pero el contador de la racha sigue.
- **Comodín de racha:** cubre **un** día perdido (si faltaste exactamente 1 día). Máximo 1 guardado. Se gana en el
  cofre del día 7 y en la misión semanal.
- Si faltas 2 días o más (o 1 sin comodín), la racha vuelve al día 1.
- **Desbloqueo (D-25):** la racha aparece al volver un día local posterior al primero, y ese día se cobra el día 1. El
  primer día no hay bono: no corre y no se acumula (§5).
- La barra de **nivel de jugador** (XP y rango juntos) aparece tras la primera ronda con fichas (§5). La XP corre desde
  el inicio.

---

## 7. Resultados de simulación

Salida real de `npm run sim` (semilla `parley-balance-v1`; huella `b06ec70625631cdf94f4c4bc9d896f5463bdda0ff5f31f0e84b7768e9be4d334`). Cada nivel se simula con 100.000
rondas: el error estándar máximo de un porcentaje es 0,158 pp y la tolerancia exigida es ±0,5 pp.

### 7.1 Verificaciones

- [x] Zona de Strike: simulado = analítico C(25−m,k)/C(25,k) (±0,5 pp) en los 30 niveles — máx. |dif| = 0,367 pp
- [x] Subida al Palco: simulado = p^F (±0,5 pp) en los 25 niveles — máx. |dif| = 0,328 pp
- [x] Derby: simulado = modelo de binomial negativa (±0,5 pp) en 30 niveles × 3 perfiles — máx. |dif| = 0,432 pp
- [x] Ritmo en dientes de sierra — Zona de Strike
- [x] Ritmo en dientes de sierra — Subida al Palco (N1 ≥ 75 %, máximo posible con la tabla 6.2)
- [x] Ritmo en dientes de sierra — Derby, perfil promedio
- [x] Derby: experto > promedio > novato en todos los niveles (la habilidad se premia)
- [x] Derby: el novato supera el N1 con ≥ 85 % — 89,6 %
- [x] Zona de Strike (D-24): apuntando a la 3★, el nivel se supera con P(meta) (±0,5 pp) en los 30 niveles — máx. |dif| = 0,367 pp (antes de D-24: P(3★))
- [x] Zona de Strike (D-26): recompensa de estrellas por intento = P(estrella) × recompensa publicada (±0,01 × entrada) en 30 niveles × 3 objetivos — máx. |dif| = 0,0044 × entrada
- [x] Zona de Strike: la recompensa total de estrellas de cada nivel sigue siendo 2 × la entrada (no se infla con D-26) — 2 × entrada en los 30 niveles
- [x] Subida al Palco (D-32): estrellas por alcance — P(2★) y P(3★) simuladas = p^piso (±0,5 pp) en los 25 niveles — máx. |dif| = 0,330 pp
- [x] Subida al Palco (D-32): la práctica siempre llega a la bandera (piso 2) — 100.000 prácticas; ujier en el puesto elegido: 0
- [x] Subida al Palco (D-32): práctica, P(libre en el piso 3) = 0,75 (±0,5 pp) — 75,06 % (+0,06 pp)
- [x] Subida al Palco (D-32): práctica, el ujier de los pisos 1 y 2 es uniforme entre los puestos no elegidos (1/3 ± 0,5 pp) — piso 1: 33,40 % / 33,32 % / 33,28 %; piso 2: 33,25 % / 33,32 % / 33,43 %
- [x] Retorno jugando hasta la meta (fórmula) = 0,97 ± 0,03 (Mines y Towers) — Mines 0,965–0,976; Towers 0,966–0,978
- [x] Pago truncado: el retorno en fichas nunca supera al de la fórmula (Mines y Towers) — retorno en fichas: Mines 0,946–0,976; Towers 0,937–0,975
- [x] Derby: retorno del perfil promedio (jonrones + sobres) entre 0,96 y 0,98 — 0,967–0,976
- [x] Derby: ronda del perfil promedio ≈ 25–40 s (tolerancia ±1 s) — 24,9–38,8 s con 3,0 s por out y 4,5 s por jonrón
- [x] Economía Casual: ningún jugador bloqueado sin poder jugar (1000 jugadores) — jugadores que usaron la recarga gratis: 0; máx. recargas de uno: 0
- [x] Economía Casual: saldo mediano del día 30 ≤ 15 días de su propio gasto — 5,7 días
- [x] Economía Casual: crecimiento mediano de los últimos 10 días jugados ≤ 50 % del gasto diario — 115 vs 510 fichas/día
- [x] Economía Típico: ningún jugador bloqueado sin poder jugar (1000 jugadores) — jugadores que usaron la recarga gratis: 0; máx. recargas de uno: 0
- [x] Economía Típico: saldo mediano del día 30 ≤ 15 días de su propio gasto — 9,0 días
- [x] Economía Típico: crecimiento mediano de los últimos 10 días jugados ≤ 50 % del gasto diario — 247 vs 1064 fichas/día
- [x] Economía Intenso: ningún jugador bloqueado sin poder jugar (1000 jugadores) — jugadores que usaron la recarga gratis: 9; máx. recargas de uno: 33
- [x] Economía Intenso: saldo mediano del día 30 ≤ 15 días de su propio gasto — 6,6 días
- [x] Economía Intenso: crecimiento mediano de los últimos 10 días jugados ≤ 50 % del gasto diario — 746 vs 6000 fichas/día

Recarga gratis: con saldo < 100 se repone a 300. Fichas esperadas por sobre: 0,30 × la entrada.

Recarga gratis: con saldo < 100 se repone a 300. Fichas esperadas por sobre: 0,30 × la entrada.

### 7.2 Curva de dificultad (dientes de sierra)

Roles por bloque de 5: **Respiro → Subida → Subida → Calentamiento → Jefe**. El verificador `pacingProblems`
(`src/rules/levels.js`) exige que:
- el nivel 1 sea fácil;
- cada jefe sea el nivel más difícil de su bloque y más difícil que el jefe anterior;
- el nivel siguiente al jefe sea más fácil (respiro);
- el calentamiento no sea más difícil que el nivel previo;
- no haya **nunca más de 2 niveles "muy difíciles" (≤ 30 %) seguidos**;
- el último nivel quede entre el 15 % y el 25 %;
- la media de cada bloque baje.

Las tres curvas cumplen, tanto en el modelo analítico (tests) como en la simulación.

| N | Rol | Zona de Strike | Subida al Palco | Derby novato | Derby promedio | Derby experto |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Enseñanza | 87,9 % | 75,0 % | 89,6 % | 98,8 % | 100,0 % |
| 2 | Subida | 84,0 % | 66,8 % | 77,7 % | 96,8 % | 100,0 % |
| 3 | Subida | 77,3 % | 56,2 % | 75,9 % | 96,3 % | 100,0 % |
| 4 | Calentamiento | 80,2 % | 66,7 % | 88,1 % | 98,5 % | 100,0 % |
| 5 | Jefe | 70,1 % | 50,3 % | 58,1 % | 90,3 % | 100,0 % |
| 6 | Respiro | 76,9 % | 56,2 % | 79,6 % | 95,6 % | 100,0 % |
| 7 | Subida | 67,0 % | 44,4 % | 43,0 % | 79,6 % | 99,6 % |
| 8 | Subida | 57,8 % | 42,2 % | 40,6 % | 77,9 % | 99,5 % |
| 9 | Calentamiento | 70,2 % | 49,9 % | 57,7 % | 87,0 % | 99,7 % |
| 10 | Jefe | 49,8 % | 33,5 % | 24,0 % | 63,0 % | 98,6 % |
| 11 | Respiro | 63,3 % | 44,2 % | 38,1 % | 75,4 % | 99,3 % |
| 12 | Subida | 58,1 % | 42,2 % | 36,2 % | 72,7 % | 99,0 % |
| 13 | Subida | 51,2 % | 31,6 % | 28,8 % | 64,0 % | 97,5 % |
| 14 | Calentamiento | 56,7 % | 33,5 % | 45,7 % | 77,4 % | 98,8 % |
| 15 | Jefe | 42,0 % | 29,8 % | 15,4 % | 47,3 % | 94,7 % |
| 16 | Respiro | 60,4 % | 31,7 % | 25,2 % | 58,9 % | 96,5 % |
| 17 | Subida | 40,0 % | 29,9 % | 23,5 % | 56,3 % | 95,7 % |
| 18 | Subida | 34,9 % | 25,0 % | 11,8 % | 39,7 % | 91,2 % |
| 19 | Calentamiento | 45,2 % | 33,2 % | 22,3 % | 53,9 % | 94,8 % |
| 20 | Jefe | 29,7 % | 23,7 % | 10,5 % | 36,6 % | 89,6 % |
| 21 | Respiro | 39,8 % | 31,5 % | 14,7 % | 40,5 % | 87,0 % |
| 22 | Subida | 35,9 % | 25,0 % | 13,4 % | 37,8 % | 85,5 % |
| 23 | Subida | 26,1 % | 23,7 % | 12,3 % | 34,8 % | 83,1 % |
| 24 | Calentamiento | 32,0 % | 33,5 % | 23,9 % | 50,1 % | 89,0 % |
| 25 | Jefe | 22,1 % | 19,8 % | 9,9 % | 29,8 % | 78,1 % |
| 26 | Respiro | 30,4 % | — | 20,8 % | 44,8 % | 85,6 % |
| 27 | Subida | 27,9 % | — | 8,0 % | 25,1 % | 71,9 % |
| 28 | Subida | 24,1 % | — | 7,1 % | 23,1 % | 68,6 % |
| 29 | Calentamiento | 31,9 % | — | 17,6 % | 39,7 % | 81,1 % |
| 30 | Jefe | 19,9 % | — | 6,3 % | 20,9 % | 64,7 % |

### 7.3 Economía (30 días)

Jugadores tipo (`tools/sim/sim-economy.mjs`):
- **Casual:** 1 sesión de 8 rondas, juega el 55 % de los días, habilidad de novato en el Derby, busca 1★.
- **Típico:** 2 × 10 rondas, juega el 85 % de los días, habilidad promedio, busca 1★ en un nivel nuevo y 2★ al repetir.
- **Intenso:** 4 × 15 rondas, juega todos los días, habilidad de experto, busca 2★ y luego 3★.

v1.2: en Zona de Strike las estrellas son por alcance (D-24, D-26) y su N1 cobra entrada desde el primer intento (la
práctica, D-22, no da ni quita fichas y no se simula). v1.3: lo mismo en Subida al Palco (D-31, D-32: `towersRoundResult`; la
recompensa de una estrella nueva se paga aunque salga el ujier; su N1 cobra entrada y la práctica no se simula). El desbloqueo progresivo (D-25) se aplica con `unlockedFeatures`:
el primer día jugado es el de la primera visita. Los perfiles no cambian para que la comparación con v1.1 sea directa.

Cada ronda elige un juego al azar y el primer nivel sin superar; con todo superado, repite el primer nivel sin 3★. Las
rondas se juegan de verdad con las reglas de producción: intento gratis del N1 (solo Derby), estrellas por
alcance (Zona de Strike y Subida al Palco), pagos truncados, sobres, desbloqueos y ranking contra los rivales. El periodo empieza el lunes 2026-11-30, así que hay 4 semanas ISO completas.

| Jugador | Comportamiento | Días jugados | Saldo día 30 | Días de gasto en saldo | Crec. últimos 10 días jugados | Gasto por día jugado | Nivel día 30 | Estrellas | Recarga usada | Bloqueos | Campaña completa |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Casual | 1 ses. × 8 rondas; juega el 55 % de los días; Derby novato; busca 1★ en nivel nuevo y 2★ al repetir | 13 / 16 / 20 | 1975 / 3012 / 4609 | 3,8 / 5,7 / 7,8 | 1 / 115 / 243 | 410 / 510 / 608 | 6 / 7 / 7 | 58 / 68 / 79 | 0 de 1000 (máx. 0) | 0 | 0 % |
| Típico | 2 ses. × 10 rondas; juega el 85 % de los días; Derby promedio; busca 1★ en nivel nuevo y 2★ al repetir | 23 / 26 / 28 | 7114 / 9886 / 13074 | 6,6 / 9,0 / 11,0 | 80 / 247 / 439 | 888 / 1064 / 1244 | 10 / 11 / 11 | 166 / 177 / 187 | 0 de 1000 (máx. 0) | 0 | 100 % (día mediano 15) |
| Intenso | 4 ses. × 15 rondas; juega el 100 % de los días; Derby experto; busca 2★ en nivel nuevo y 3★ al repetir | 30 / 30 / 30 | 20826 / 39578 / 59753 | 3,5 / 6,6 / 10,0 | -695 / 746 / 2340 | 6000 / 6000 / 6000 | 16 / 16 / 16 | 250 / 254 / 255 | 9 de 1000 (máx. 33) | 0 | 100 % (día mediano 4) |

| Jugador | Entradas pagadas | Premios de rondas | Fichas de sobres | Retorno de rondas (+ sobres) | Bono diario + racha | Misiones diarias | Misión semanal | Estrellas nuevas | Subidas de nivel | Ranking semanal | Recargas gratis | Ahorro del tutorial |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Casual | 6867 | 5678 | 88 | 0,840 | 526 | 778 | 48 | 1551 | 180 | 198 | 0 | 20 |
| Típico | 29134 | 27385 | 859 | 0,969 | 1319 | 1543 | 778 | 5476 | 415 | 361 | 0 | 20 |
| Intenso | 157943 | 170088 | 8511 | 1,131 | 1845 | 1557 | 869 | 10256 | 822 | 2836 | 42 | 20 |

| Jugador | Puntos por semana (P10 / mediana / P90) | Puesto final (P10 / mediana / P90) | Semanas en el 1.er puesto | Semanas en el top 10 | Fichas de ranking (media, 30 días) |
| --- | --- | --- | --- | --- | --- |
| Casual | 354 / 1113 / 2376 | 44 / 50 / 50 | 0,0 % | 0 % | 198 |
| Típico | 4017 / 6353 / 9249 | 20 / 28 / 40 | 0,0 % | 0 % | 361 |
| Intenso | 31105 / 39712 / 55074 | 1 / 4 / 4 | 16,8 % | 100 % | 2836 |

| Día | Casual | Típico | Intenso |
| --- | --- | --- | --- |
| 1 | 2 | 4 | 6 |
| 2 | 2 | 5 | 7 |
| 3 | 3 | 5 | 8 |
| 7 | 4 | 7 | 10 |
| 14 | 5 | 8 | 13 |
| 21 | 6 | 10 | 14 |
| 30 | 7 | 11 | 16 |

**Zona de Strike con meta asegurada (D-24, D-26)**

| Jugador | Campaña de Zona de Strike completa (día P10 / mediana / P90) | Rondas que superan el nivel y terminan en ponche (media por jugador) | Fichas de estrellas pagadas en rondas con ponche (media) | Fichas de estrellas nuevas (todas, media) |
| --- | --- | --- | --- | --- |
| Casual | 25 / 30 / 30 (2 %) | 0,0 | 0 | 1551 |
| Típico | 10 / 13 / 17 (100 %) | 38,2 | 0 | 5476 |
| Intenso | 3 / 4 / 5 (100 %) | 163,3 | 818 | 10256 |

**Desbloqueo progresivo (D-25):** día del periodo (1–30) y ronda con fichas en que aparece cada función (mediana, P90 del día y % de jugadores que la desbloquean en 30 días)

| Jugador | Nivel de jugador | Misiones | Racha | Ranking |
| --- | --- | --- | --- | --- |
| Casual | día 1 · ronda 1 (P90: día 4) · 100 % | día 2 · ronda 6 (P90: día 5) · 100 % | día 3 · ronda 8 (P90: día 6) · 100 % | día 3 · ronda 10 (P90: día 6) · 100 % |
| Típico | día 1 · ronda 1 (P90: día 2) · 100 % | día 1 · ronda 6 (P90: día 2) · 100 % | día 2 · ronda 20 (P90: día 3) · 100 % | día 1 · ronda 9 (P90: día 2) · 100 % |
| Intenso | día 1 · ronda 1 (P90: día 1) · 100 % | día 1 · ronda 6 (P90: día 1) · 100 % | día 2 · ronda 60 (P90: día 2) · 100 % | día 1 · ronda 9 (P90: día 1) · 100 % |

<details>
<summary>Saldo mediano por día (P10–P90)</summary>

| Día | Casual | Típico | Intenso |
| --- | --- | --- | --- |
| 1 | 1035 (1000–1181) | 1435 (1000–1635) | 3818 (2931–4742) |
| 2 | 1127 (1000–1315) | 1836 (1405–2229) | 7248 (5643–9176) |
| 3 | 1216 (1000–1452) | 2203 (1657–2834) | 9308 (6821–12361) |
| 4 | 1285 (1069–1553) | 2601 (1905–3390) | 10956 (7786–14625) |
| 5 | 1380 (1140–1671) | 2977 (2155–4054) | 12526 (9020–16161) |
| 6 | 1467 (1199–1819) | 3489 (2453–4753) | 13953 (10327–17593) |
| 7 | 1565 (1272–1954) | 3937 (2730–5409) | 15187 (11301–19190) |
| 8 | 1669 (1361–2086) | 4301 (3016–6155) | 17155 (12933–21713) |
| 9 | 1742 (1399–2206) | 4720 (3129–6655) | 18127 (13738–23194) |
| 10 | 1800 (1448–2327) | 4989 (3274–7064) | 19318 (14315–25525) |
| 11 | 1882 (1479–2444) | 5335 (3396–7480) | 20131 (15032–27091) |
| 12 | 1948 (1522–2520) | 5639 (3534–7880) | 21064 (15435–29631) |
| 13 | 2019 (1561–2643) | 6020 (3829–8221) | 22559 (15882–31990) |
| 14 | 2075 (1614–2718) | 6343 (4057–8616) | 23602 (16344–34623) |
| 15 | 2202 (1691–2906) | 6759 (4395–8953) | 25539 (17549–37185) |
| 16 | 2234 (1715–2969) | 7031 (4593–9160) | 26803 (17125–40772) |
| 17 | 2315 (1748–3106) | 7185 (4840–9496) | 27882 (17053–42918) |
| 18 | 2369 (1798–3183) | 7441 (5023–9764) | 29053 (17799–43563) |
| 19 | 2425 (1826–3282) | 7685 (5241–9983) | 29911 (17624–45790) |
| 20 | 2490 (1841–3357) | 8013 (5530–10273) | 31217 (17604–47578) |
| 21 | 2541 (1856–3487) | 8241 (5734–10562) | 32501 (18081–48940) |
| 22 | 2627 (1931–3689) | 8463 (5983–10749) | 34089 (18655–51768) |
| 23 | 2668 (1937–3748) | 8594 (6123–10996) | 34779 (18866–52189) |
| 24 | 2682 (1955–3826) | 8763 (6213–11221) | 35714 (18648–53582) |
| 25 | 2759 (1944–3938) | 8934 (6343–11464) | 36165 (19691–54648) |
| 26 | 2783 (1969–4036) | 9085 (6617–11789) | 36588 (19642–56286) |
| 27 | 2828 (1967–4153) | 9308 (6690–12137) | 37253 (20342–56341) |
| 28 | 2915 (1969–4378) | 9462 (6900–12485) | 37696 (20396–57410) |
| 29 | 2975 (1988–4489) | 9728 (7106–12786) | 39372 (21193–59225) |
| 30 | 3012 (1975–4609) | 9886 (7114–13074) | 39578 (20826–59753) |

</details>

**Lectura v1.2 → v1.3 (Subida al Palco con meta asegurada y sin intento gratis).**
- **Bloqueos:** nadie queda bloqueado. La recarga gratis la usaron 9 de 1.000 intensos (antes 2 de 3.000 jugadores; máx. 33 recargas de uno, antes 23): con la
  meta asegurada el intenso supera más rápido los niveles y llega antes a los difíciles, donde pierde saldo persiguiendo la 3★. Sigue siendo
  varianza con retorno esperado 0,97, no un sumidero.
- **Casual y típico:** sus rondas no cambian (premios de rondas 5.678 y 27.385); solo baja 20 fichas el ahorro del tutorial (40 → 20) por el N1
  de Subida al Palco con entrada. El saldo mediano del día 30 baja unas 20 fichas (casual 3.012; típico 9.886).
- **Intenso:** apunta a la 2★ en cada nivel nuevo; con ujier después de la meta la torre queda superada. Termina toda la campaña hacia el
  **día 4 (antes el 8)**; su retorno de rondas pasa de 1,129 a 1,131 y el saldo mediano del día 30 sube a 39.578 (antes 38.722).
- **Contenido:** el típico mantiene el día 15 para toda la campaña.

**Lectura** (v1.1 → v1.2).
- **Bloqueos:** nadie queda bloqueado. La recarga gratis la usaron 2 de 3.000 jugadores (antes 1), los dos intensos: uno
  9 veces y otro 23. Este último pierde casi todo su saldo entre los días 15 y 27 persiguiendo la 3★ de Grandes Ligas
  (en el N28 y el N30 la 3★ paga 10.000 fichas con una probabilidad menor del 1 %) y la recarga lo mantiene jugando. Es varianza, no un sumidero:
  su retorno esperado sigue siendo 0,97.
- **Saldo:** crece de forma **lineal y acotada**. Al día 30 la mediana cubre 5,8 días de juego (casual, antes 6,0), 9,0
  (típico, igual) y 6,5 (intenso, antes 7,0).
- **Casual y típico:** sus rondas son idénticas a v1.1 (premios de rondas 5.678 y 27.385), porque cobran al llegar a la
  meta y suben de estrella en estrella. Solo cambian los bonos: −20 del N1 de Zona de Strike, sin bono el primer día y
  sin misiones antes del N3.
- **Intenso:** apunta a la 2★ en cada nivel nuevo. Con la meta asegurada, cuando le sale ponche después de la meta, el
  nivel ya queda superado: 164 rondas por jugador terminan en ponche con el nivel superado, y cobran 807 fichas de
  estrellas. Termina Zona de Strike hacia el día 4 y toda la campaña hacia el **día 8 (antes el 10)**. Su retorno de
  rondas baja de 1,154 a 1,129 porque pasa más días repitiendo niveles difíciles a por la 3★.
- **Ranking:** el típico termina hacia el puesto 28 de 50 (P10–P90: 20–40). El intenso queda en el top 10 todas las
  semanas y es 1.º en el 15,4 % de ellas (antes 16,5 %). El casual queda abajo (puestos 44–50) y cobra la recompensa de
  participación.
- **Contenido:** el típico supera los 85 niveles hacia el **día 15** (igual que en v1.1) y Zona de Strike hacia el día 13.
- **Desbloqueos:** el típico ve la barra de nivel tras su 1.ª ronda, las misiones en su ronda 6, el ranking en la 9
  (todo el día 1) y la racha el día 2. El casual tarda más en días porque juega menos: misiones el día 2 y racha y
  ranking el día 3 (P90: día 6). Todos los perfiles desbloquean todo dentro de los 30 días.

---

## 8. Cómo reproducir

```bash
npm test          # node --test src/  → tests de reglas, tablas, ritmo y economía
npm run sim       # node tools/sim/run-all.mjs → ≈ 1 min; escribe tools/sim/out/results.json y tables.md
node tools/sim/run-all.mjs --rounds=20000 --players=200 --no-write   # prueba rápida (no escribe nada)
```

- **Determinista:** con la misma semilla (`MASTER_SEED` en `tools/sim/lib.mjs`) y las mismas tablas se obtiene el
  mismo `results.json`, byte a byte, y la misma **huella SHA-256**, que se imprime al final. Dos ejecuciones seguidas
  dieron `b06ec70625631cdf94f4c4bc9d896f5463bdda0ff5f31f0e84b7768e9be4d334`.
- Cada nivel usa su propio flujo de azar (`childSeed(MASTER_SEED, "mines:N7:tablero")`, etc.), así que cambiar un
  nivel no altera los resultados de los demás.
- `run-all` sale con código 1 si falla alguna verificación e indica si este documento tiene la huella actual
  ("BALANCE.md documenta esta huella: sí/no").

**Para cambiar un número:** edita la tabla en `src/rules/levels.js` o `src/rules/economy.js` → `npm test` →
`npm run sim` → copia las tablas de `tools/sim/out/tables.md` a las secciones 2–7 y actualiza la huella. Ningún otro
documento debe repetir los números: todos enlazan aquí.

| Archivo | Contenido |
|---|---|
| `src/rules/rng.js` | PRNG, semillas, `below`, `shuffle` y tablas ponderadas |
| `src/rules/mines.js` | Tablero, P(k, m), M(k, m) y ronda (destapar y cobrar); rechaza las rondas de práctica |
| `src/rules/mines-result.js` | Estrellas por alcance y resultado de la ronda (`minesStarsReached`, `minesRoundResult`) |
| `src/rules/mines-practice.js` | Práctica guiada (`MINES_PRACTICE`, `startPracticeRound`, `revealPracticeCell`, `cashOutPractice`, `practiceResult`) |
| `src/rules/towers.js` | Tramos, p^F, multiplicador por piso, torre y subida |
| `src/rules/towers-result.js` | Estrellas por alcance y resultado de la subida (D-31, D-32) |
| `src/rules/towers-practice.js` | Práctica guiada de Subida al Palco, separada de la subida con fichas (D-32) |
| `src/rules/derby.js` | Lanzamientos, modelo del bateo (incluida la abanicada), ronda de 5 outs y modelo analítico |
| `src/rules/derby-players.js` | Modelo de jugadores para simular y calibrar (el juego no lo usa) |
| `src/rules/levels.js` | Tablas de niveles de los 3 juegos (DATOS), regla de estrellas y verificador de ritmo |
| `src/rules/economy.js` | Entradas, pagos truncados, estrellas, recarga, XP, rangos, racha, misiones, sobres, cosméticos, canje DEMO, ranking, intento gratis (`FREE_FIRST_ATTEMPT`) y desbloqueos (`FEATURE_UNLOCKS`, `unlockedFeatures`) |
| `tools/sim/*.mjs` | Simulaciones Monte Carlo |
| `tools/sim/out/` | Resultados generados (no editar a mano) |

### Riesgos y decisiones pendientes para el Co-Director

1. **Tiempos por lanzamiento del Derby** (3,0 s por out y 4,5 s por jonrón): son un supuesto. Si D4 mide otros, la
   duración se recalcula con el mismo `run-all`.
2. **Contenido:** la campaña completa dura ≈ 2 semanas para el típico (día 15) y ≈ 8 días para el intenso. Recomiendo
   temporadas o eventos con niveles nuevos (P1 del plan) a partir de la semana 3.
3. **Provably fair:** falta el *commit-reveal* criptográfico en el servidor (§1).
4. **Perfiles del Derby** (σ de 90/60/35 ms): son supuestos. Hay que medirlos en el prototipo de la Fase 5 y
   recalibrar con el agregado de todos los jugadores (**nunca** por jugador), publicando una nueva versión de la tabla.
5. **Ranking:** la mediana de los rivales (7.000 puntos) deja al típico a mitad de tabla. Si cambian las entradas o los
   pagos, hay que recalibrarla.
6. **Meta asegurada en Subida al Palco: DECIDIDA (D-31, D-32)** y aplicada en v1.3 (`towers-result.js`, §3). Queda anotado: la
   campaña completa del jugador intenso baja de ≈ 8 a ≈ 4 días; si el contenido preocupa, es un tema de amplitud, no de reglas.
7. **Práctica: DECIDIDA (D-29, D-31, D-35).** La pantalla de práctica muestra `"fichas de práctica"` con la cifra del N1 (que no se paga, D-29), y la práctica guiada sustituye al primer intento gratis del N1 en los tres juegos (en Zona de Strike y Subida al Palco ya aplicado en v1.2–v1.3; en el Derby se reflejará en `FREE_FIRST_ATTEMPT.derby = false` al regenerar v1.4 en producción de Fase 5).

### Registro de cambios

| Versión | Fecha | Cambios |
|---|---|---|
| v1.1 | 2026-11-23 | Incorpora D-13 a D-16 (entrada por intento, N1 de Subida al Palco al 75 %, Derby a 5 outs y 3★ = triple de la meta) y la revisión cruzada con D1-Docs. Huella `dff36048…`, 21/21 verificaciones. |
| v1.2 | 2026-11-26 | Zona de Strike con **estrellas por alcance y meta asegurada** (D-24, D-26; `mines-result.js`); **práctica guiada** con API separada (D-22; `mines-practice.js`), que sustituye al intento gratis del N1 de Zona de Strike (`FREE_FIRST_ATTEMPT`); **desbloqueo progresivo** como datos (D-25; `FEATURE_UNLOCKS`, `unlockedFeatures`); modo libre aplazado (D-27). Nuevas tablas de retorno efectivo con estrellas (§2) y de desbloqueos (§5 y §7.3). Ningún número publicado de §2–§4 cambia. Huella `55f2f09b…`, 24/24 verificaciones. |
| v1.3 | 2026-11-26 | Subida al Palco con **meta asegurada** (D-31) y **estrellas por alcance** (D-32; `towers-result.js`); **práctica guiada** con API separada (D-32; `towers-practice.js`), que sustituye al intento gratis del N1 (`FREE_FIRST_ATTEMPT.towers = false`; solo el Derby lo conserva). 4 verificaciones nuevas (estrellas p^piso, práctica siempre a la bandera, P(libre piso 3) = 0,75, ujier uniforme en los pisos 1 y 2). Ningún número publicado de §2–§4 cambia. Huella `b06ec706…`, 28/28 verificaciones. |
