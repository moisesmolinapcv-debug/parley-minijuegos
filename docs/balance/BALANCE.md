# BALANCE — Mini Juegos con Grandes Premios (Parley)

> **Fuente única de los números del proyecto.** El GDD, las fichas de cada juego y el código enlazan aquí.
> Los números salen del código de producción (`src/rules/`) y de la simulación (`tools/sim/`). Si este
> documento y el código no coinciden, manda el código y este documento se regenera (sección 8).

| Campo | Valor |
|---|---|
| Departamento | D1 · Diseño de Juego y Balance |
| Versión | v1.4 (Post-v1.0, M2/M5) — Rebalanceo `D-36` (meta asegurada solo en N1/T1 y sin metas de 1 paso), `D-37` (Derby 4 outs, tope 2× entrada, ventanas 76→44 ms) y `D-39` (16 rivales, `FREE_FIRST_ATTEMPT.derby = false`, `DEMO_REWARDS`, `DERBY_COSMETICS`) |
| Fecha | 2026-12-15 |
| Simulación | semilla `parley-balance-v1`, 100.000 rondas por nivel, 1.000 jugadores × 30 días por perfil |
| Huella SHA-256 de los resultados | `bf166edaf9ceb0fd036926752f19b9a077e176a020533ca9e4213468bf372f56` |
| Estado de las verificaciones | 31/31 verificaciones OK |

**Marco fijo (no negociable, PLAN_MAESTRO §1 y §3):** todo es gratis, los premios llevan la etiqueta "PREMIO DEMO"
y las Fichas Parley no se compran con dinero. La dificultad sube **por nivel y de forma visible**, y las
probabilidades de cada nivel son fijas y publicadas. **Ningún módulo lee el historial, la racha, el saldo ni el
tiempo de juego para decidir un resultado.** Las únicas fuentes de azar son la semilla de la ronda y la tabla
publicada del nivel.

### Decisiones del Director que aplican aquí

| ID | Decisión | Dónde se aplica |
|---|---|---|
| D-13 | Se mantiene la **entrada en fichas por intento** en los tres juegos, incluida la Revancha. | §5 |
| D-14 | El nivel 1 de Subida al Palco se queda en el tramo **Fácil** (75 %/piso), sin tramo nuevo (meta subida a Piso 2 = 56,25 % en D-36 M2). | §3 |
| D-15 | Derby con **rondas de 5 outs** → *sustituida por D-37 (4 outs)*. | §4 |
| D-16 | La 3★ de Zona de Strike es **"triple de la meta"**. No hay ayudas ni "Seña del coach". | §2 |
| D-22 | **Práctica guiada** como primera ronda de Zona de Strike: gratis y sin premio; se anuncia que los 3 primeros toques siempre son pelota. | §2, §5 |
| D-24 | **Meta asegurada** en Zona de Strike → *acotada a N1 por D-36 (M2)* (N2–N30 exigen cobrar). | §2, §7 |
| D-25 | **Desbloqueo progresivo** del metajuego: misiones al superar el N3, racha al volver otro día, ranking al llegar al N5; XP y rango en una sola barra. | §5, §6, §7 |
| D-26 | Cada estrella que se **alcanza** en N1 se queda; desde N2 exige cobrar (D-36 M2); las fichas solo se ganan cobrando. | §2, §5, §7 |
| D-27 | El **modo libre** de Zona de Strike queda aplazado. | §2, §5 |
| D-31 | **Meta asegurada** en Subida al Palco → *acotada a Torre 1 por D-36 (M2)* (T2–T25 exigen cobrar o cima). | §3, §7 |
| D-32 | Subida al Palco adopta **estrellas por alcance** (1★ en la meta, 2★ y 3★ en sus pisos) y **práctica guiada** (torre Fácil del N1, bandera en el piso 2, los 2 primeros pisos siempre libres, gratis y sin premio) que sustituye al intento gratis del N1. | §3, §5 |
| D-36 (M2) | **Meta asegurada solo en N1/T1** (`hasSecuredTarget(1)`): N2+ exige cobrar para superar el nivel y conservar estrellas. Eliminadas metas de 1 toque/piso (`goalPicks ≥ 2`, `goalFloor ≥ 2`), N1 en 55–65 % (63,33 % / 56,25 %) y entradas Novato/Estadio 1 a **30 fichas**. | §2, §3, §5, §7 |
| D-37 | **Derby rebalanceado (cambia D-15):** **4 outs** por ronda (`OUTS_PER_ROUND = 4`), tope de premio **2,0 × entrada**, ventanas `76→44 ms`, variedad temprana (cambio N3, curva N8, slider N15, splitter N18), destello guía verde solo en Práctica/N1 y tasa promedio N1 ≈ 62,5 %. | §4, §5, §7 |
| D-39 | **Metajuego unificado:** `FREE_FIRST_ATTEMPT.derby = false`, **16 rivales** en ranking semanal (`RANKING.rivals = 16`, `RANKING_REWARDS` + `WEEKLY_PODIUM_DEMO_PRIZES`), cosméticos propios del Derby (`DERBY_COSMETICS`) y `DEMO_REWARDS` (`1.500–20.000` fichas) en `#/premios`. | §5, §7 |

### Resumen de decisiones de balance (y desviaciones del plan)

| # | Decisión | Por qué |
|---|---|---|
| B-01 | RNG **xoshiro128\*\*** (32 bits) sembrado con **SplitMix64** (BigInt). | Es exacto en cualquier motor de JS y rápido en los bucles calientes. SplitMix64 solo convierte la semilla en estado. §1. |
| B-02 | Zona de Strike: las metas de multiplicador del plan (×2–×4, ×5–×12, ×15–×100) **se sustituyen** por metas de **×1,53 a ×6,12** (y sin metas de 1 toque en D-36 M2). | En un juego limpio, P(superar) = 0,97 / M: una meta de ×15 da un 6,5 % y una de ×100 un 0,97 %. Eso es incompatible con la DoD. Los multiplicadores grandes quedan en las estrellas (hasta ×37,18) y en el máximo del tablero. §2. |
| B-03 | Estrellas: 2★ = 1,5 × el multiplicador de la meta (regla del plan) y 3★ = **triple de la meta** (D-16). | Es una regla única y visible. Cada estrella exige al menos un paso más. |
| B-04 | Subida al Palco: la meta es un piso F ≥ 2 (D-36 M2); la torre (8–10 pisos) y su cima siguen a la vista. | Una meta en la cima daría entre 10 % y 0,0001 %. Con `F ≥ 2`, el N1 queda en 56,25 % dentro de la banda 55–65 % (tramo Fácil al 75 %/piso, D-14). §3. |
| B-05 | Derby a **4 outs (D-37, cambia D-15)**: metas de 2–4 jonrones (1★), 3–6 (2★) y 5–8 (3★), con duración del perfil promedio de **17,9–25,9 s** (5,3–7,0 lanzamientos). | Rondas más ágiles que con 5 outs; el dientes de sierra combina meta con ventana perfecta (76→44 ms) y variedad de lanzamientos temprana. §4. |
| B-06 | Derby (D-37): ventana perfecta de 76→72 ms (Novato), 70→64 (Doble A), 64→48 (Triple A) y 48→44 (Grandes Ligas). | Acompaña la ronda de 4 outs y evita que el experto domine al 100 % en N1–N6 (máx. 97,3 % en N4). |
| B-07 | Derby (D-37): la curva se calibra con el perfil **promedio** en N1 ≈ **62,7 %** (novato 32,2 %, experto 95,3 %) y en N30 promedio 17,5 % / experto 49,9 %. | El N1 cae dentro de 55–65 % para el jugador promedio y la habilidad sigue marcando diferencia en los 30 niveles. |
| B-08 | Derby: resultado **"abanicada"** cuando el error de timing queda fuera de toda ventana de contacto. Cuenta como out. | Lo usa D1-Docs ("abanicas"). No cambia ninguna probabilidad de jonrón. |
| B-09 | **Todos los pagos se truncan** a fichas enteras (floor) con aritmética entera exacta. | El pago nunca supera la fórmula publicada (test exhaustivo). |
| B-10 | Derby (D-37): el **valor del jonrón** (×0,234 a ×0,790) y el **umbral del sobre** (800–1.400 ft) se publican por nivel; el premio por jonrones tiene un tope de **2,0 × la entrada** (`derbyMaxPayoutMultiple: 2`). | El jugador promedio recupera entre 0,966 y 0,977 de la entrada contando jonrones y sobres, como en Mines y Towers. El experto recupera más (hasta ≈ 1,92 ×). §4–§5. |
| B-11 | Economía: entradas de **30/50/80/100** fichas (Towers: 30/50/70/90/100), estrellas a 0,5/0,5/1 × la entrada y bonos moderados. La práctica guiada sustituye al primer intento gratis en los 3 juegos (`FREE_FIRST_ATTEMPT` = `false`). | El único sumidero de las rondas es el 3 % de la ventaja de la casa. Con estos valores, al día 30 la mediana del saldo cubre 4,9–10,0 días de gasto. §5. |
| B-12 | XP: `XP(L) = round(100 × L^1,5)` y **rangos criollos propios** (Fanático → Leyenda), sin los nombres de los tramos. | Así "Nivel 8 · Titular" no se confunde con "tramo Doble A". §6. |
| B-13 | Zona de Strike (`hasSecuredTarget` en D-36 M2): en **N1** la meta es asegurada y las estrellas alcanzadas se quedan incluso con ponche; desde **N2–N30** hay que cobrar en o sobre la meta para superar el nivel y conservar estrellas. | Acota D-24/D-26 a la enseñanza del N1 sin regalar el avance ni inflar estrellas en niveles de riesgo alto. §2, §7. |
| B-14 | **Práctica guiada** con una API propia (`mines-practice.js`): tablero de 5×5 (1 ponche, meta 3) y el ponche se coloca con la semilla entre las casillas tapadas en el 3.er acierto. | D-22. Cumple la regla anunciada de forma reproducible y es imposible usarla en una ronda con fichas. §2. |
| B-15 | La práctica **sustituye** al intento gratis del N1 en los **3 juegos** (`FREE_FIRST_ATTEMPT` = `{ mines: false, towers: false, derby: false }`): el N1 cobra 30 fichas desde el primer intento. | Unificado en v1.4 (ahorro del tutorial = 0 fichas; la práctica es separada y gratuita). §5. |
| B-16 | **Desbloqueo progresivo** como datos (`FEATURE_UNLOCKS`, `unlockedFeatures`). Antes de desbloquearse, una función **no corre**: no se pierde ni se acumula nada. La barra de nivel de jugador aparece tras la 1.ª ronda con fichas. | D-25. §5 y §7. |
| B-17 | Subida al Palco (`hasSecuredTarget` en D-36 M2): en **Torre 1** la meta es asegurada; desde **Torre 2–25** hay que cobrar (o llegar a la cima) para superar la torre y conservar sus estrellas. | D-31, D-32, acotada por D-36 (M2). `towersRoundResult` aplica la misma regla que `minesRoundResult`. §3, §7. |
| B-18 | **Práctica guiada de Subida al Palco** con API propia (`towers-practice.js`): torre del N1 (Fácil, 4 puestos, 1 ujier, 8 pisos), bandera en el piso 2 y los 2 primeros pisos siempre libres; el ujier de esos pisos se coloca con la semilla entre los puestos NO elegidos. Desde el piso 3, P(libre) = 3/4 exacta. | D-32. Regla anunciada y reproducible; imposible usarla en una subida con fichas. §3. |
| B-19 | **Ranking semanal y Premios Demo unificados (D-39):** 16 rivales semanales (`RANKING.rivals = 16`, `SIMULATED_RIVALS`), recompensas de podio `PREMIO DEMO` (`RANKING_REWARDS`), cosméticos propios del Derby (`DERBY_COSMETICS`) y `DEMO_REWARDS` (`1.500–20.000` fichas). | Elimina desfase entre `economy.js` (49 rivales) y `ranking.js` (16 rivales) y hace alcanzables los premios demo desde la primera semana. §5, §7. |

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
  10.000 fichas por ronda y, en el Derby, **⌊2 × entrada⌋** (`derbyMaxPayoutMultiple: 2`, D-37) por los jonrones.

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
- **Meta asegurada solo en N1 (D-36 M2, modifica D-24):** únicamente en el **Nivel 1** (`hasSecuredTarget(1) === true`), el nivel queda superado al llegar a la meta cobres o no; si sale ponche después, pierdes las fichas de la ronda, pero no el nivel ni las estrellas alcanzadas. Desde el **Nivel 2 hasta el 30** (`hasSecuredTarget(n) === false`), es obligatorio cobrar en o por encima de la meta para superar el nivel y conservar sus estrellas.
- Meta: en Novato (N1–N5) se expresa en **pelotas** ("Destapa 5 pelotas"); desde Doble A, como **multiplicador
  objetivo** = M(k, m) truncado a 2 decimales ("Cobra con ×1,67"), que se alcanza exactamente con k pelotas. Todos los niveles exigen al menos 2 pelotas (`goalPicks ≥ 2`, D-36 M2).
- Estrellas **por alcance (D-26, acotado por D-36 M2):** 1★ = llegar a la meta; 2★ = llegar a ≥ 1,5 × el multiplicador de la meta; **3★ = llegar
  a ≥ el triple del multiplicador de la meta** (D-16). En el N1 cada estrella que alcanzas se queda aunque después salga ponche; desde el N2 las estrellas solo se consolidan al cobrar. Cada estrella exige al menos una pelota más. **Las fichas solo se ganan cobrando** (o limpiando el tablero).
- Ponches por tramo, como en el plan: Novato 2, Doble A 3–5, Triple A 6–8 y Grandes Ligas 11–14.
- Ritmo: bloques de 5 niveles con roles fijos (Respiro → Subida → Subida → Calentamiento → **Jefe**).
- **Modo libre:** aplazado (D-27). `freeModeEntryOptions` sigue en `economy.js`, pero no se usa.
- **Práctica guiada (D-22):** antes del N1, con su propia API y sin premio (ver más abajo).

**Tabla de niveles** (configuración, entrada, meta, cobro en la meta, probabilidades analíticas y simuladas con
100.000 rondas jugando hasta la meta; "2★ sim" y "3★ sim" = probabilidad de alcanzar esa estrella).

| N | Tramo | Rol | Entrada | Ponches | Meta | Mult. meta | Cobro en la meta | 2★ (pelotas · mult.) | 3★ (pelotas · mult.) | Mult. máx. tablero | P analítica | P simulada | Dif (pp) | 2★ sim | 3★ sim |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Novato | Enseñanza | 30 | 2 | Destapa 5 pelotas | ×1,53 | 45 fichas | 9 · ×2,42 | 14 · ×5,29 | ×291,00 | 63,33 % | 63,23 % | -0,10 | 40,16 % | 18,45 % |
| 2 | Novato | Subida | 30 | 2 | Destapa 6 pelotas | ×1,70 | 51 fichas | 10 · ×2,77 | 14 · ×5,29 | ×291,00 | 57,00 % | 57,21 % | +0,21 | 35,24 % | 18,44 % |
| 3 | Novato | Subida | 30 | 2 | Destapa 7 pelotas | ×1,90 | 57 fichas | 11 · ×3,19 | 15 · ×6,46 | ×291,00 | 51,00 % | 51,01 % | +0,01 | 30,60 % | 15,02 % |
| 4 | Novato | Calentamiento | 30 | 2 | Destapa 5 pelotas | ×1,53 | 45 fichas | 9 · ×2,42 | 14 · ×5,29 | ×291,00 | 63,33 % | 63,48 % | +0,14 | 39,90 % | 18,20 % |
| 5 | Novato | Jefe | 30 | 2 | Destapa 8 pelotas | ×2,13 | 64 fichas | 12 · ×3,73 | 15 · ×6,46 | ×291,00 | 45,33 % | 45,07 % | -0,26 | 25,76 % | 15,03 % |
| 6 | Doble A | Respiro | 50 | 3 | Cobra con ×1,67 (4 pelotas) | ×1,67 | 83 fichas | 7 · ×2,73 | 11 · ×6,12 | ×2.231 | 57,83 % | 57,52 % | -0,31 | 35,13 % | 15,78 % |
| 7 | Doble A | Subida | 50 | 4 | Cobra con ×2,05 (4 pelotas) | ×2,05 | 102 fichas | 6 · ×3,16 | 9 · ×6,74 | ×12.270 | 47,31 % | 47,37 % | +0,05 | 30,49 % | 14,44 % |
| 8 | Doble A | Subida | 50 | 4 | Cobra con ×2,53 (5 pelotas) | ×2,53 | 126 fichas | 7 · ×4,00 | 10 · ×8,98 | ×12.270 | 38,30 % | 38,41 % | +0,11 | 24,28 % | 10,84 % |
| 9 | Doble A | Calentamiento | 50 | 5 | Cobra con ×1,95 (3 pelotas) | ×1,95 | 97 fichas | 5 · ×3,32 | 7 · ×6,01 | ×51.536 | 49,57 % | 49,38 % | -0,18 | 29,10 % | 16,05 % |
| 10 | Doble A | Jefe | 50 | 3 | Cobra con ×2,73 (7 pelotas) | ×2,73 | 136 fichas | 10 · ×4,90 | 13 · ×10,14 | ×2.231 | 35,48 % | 35,34 % | -0,13 | 19,84 % | 9,58 % |
| 11 | Doble A | Respiro | 50 | 5 | Cobra con ×1,95 (3 pelotas) | ×1,95 | 97 fichas | 5 · ×3,32 | 7 · ×6,01 | ×51.536 | 49,57 % | 49,43 % | -0,14 | 29,11 % | 16,02 % |
| 12 | Doble A | Subida | 50 | 4 | Cobra con ×2,53 (5 pelotas) | ×2,53 | 126 fichas | 7 · ×4,00 | 10 · ×8,98 | ×12.270 | 38,30 % | 38,48 % | +0,18 | 24,43 % | 10,81 % |
| 13 | Triple A | Subida | 80 | 7 | Cobra con ×2,73 (3 pelotas) | ×2,73 | 218 fichas | 5 · ×6,01 | 6 · ×9,25 | ×466.279 | 35,48 % | 35,56 % | +0,08 | 16,04 % | 10,57 % |
| 14 | Triple A | Calentamiento | 80 | 6 | Cobra con ×2,30 (3 pelotas) | ×2,30 | 184 fichas | 5 · ×4,43 | 7 · ×9,25 | ×171.787 | 42,13 % | 42,38 % | +0,25 | 22,05 % | 10,38 % |
| 15 | Triple A | Jefe | 80 | 6 | Cobra con ×3,16 (4 pelotas) | ×3,16 | 253 fichas | 6 · ×6,33 | 8 · ×13,88 | ×171.787 | 30,64 % | 30,43 % | -0,21 | 15,31 % | 6,93 % |
| 16 | Triple A | Respiro | 80 | 6 | Cobra con ×2,30 (3 pelotas) | ×2,30 | 184 fichas | 5 · ×4,43 | 7 · ×9,25 | ×171.787 | 42,13 % | 42,16 % | +0,02 | 21,94 % | 10,49 % |
| 17 | Triple A | Subida | 80 | 6 | Cobra con ×3,16 (4 pelotas) | ×3,16 | 253 fichas | 6 · ×6,33 | 8 · ×13,88 | ×171.787 | 30,64 % | 30,89 % | +0,25 | 15,45 % | 6,97 % |
| 18 | Triple A | Subida | 80 | 8 | Cobra con ×3,28 (3 pelotas) | ×3,28 | 262 fichas | 4 · ×5,15 | 6 · ×13,88 | ×1.049.127 | 29,57 % | 29,45 % | -0,11 | 18,77 % | 6,94 % |
| 19 | Triple A | Calentamiento | 80 | 7 | Cobra con ×2,73 (3 pelotas) | ×2,73 | 218 fichas | 5 · ×6,01 | 6 · ×9,25 | ×466.279 | 35,48 % | 35,81 % | +0,33 | 16,23 % | 10,59 % |
| 20 | Triple A | Jefe | 80 | 7 | Cobra con ×4,00 (4 pelotas) | ×4,00 | 320 fichas | 5 · ×6,01 | 7 · ×14,65 | ×466.279 | 24,19 % | 24,03 % | -0,16 | 15,92 % | 6,59 % |
| 21 | Grandes Ligas | Respiro | 100 | 11 | Cobra con ×3,19 (2 pelotas) | ×3,19 | 319 fichas | 3 · ×6,12 | 4 · ×12,25 | ×4.323.678 | 30,33 % | 30,50 % | +0,17 | 15,79 % | 7,89 % |
| 22 | Grandes Ligas | Subida | 100 | 12 | Cobra con ×3,73 (2 pelotas) | ×3,73 | 373 fichas | 3 · ×7,80 | 4 · ×17,16 | ×5.044.291 | 26,00 % | 26,18 % | +0,18 | 12,59 % | 5,76 % |
| 23 | Grandes Ligas | Subida | 100 | 13 | Cobra con ×4,40 (2 pelotas) | ×4,40 | 440 fichas | 3 · ×10,14 | 4 · ×24,78 | ×5.044.291 | 22,00 % | 21,98 % | -0,02 | 9,46 % | 3,86 % |
| 24 | Grandes Ligas | Calentamiento | 100 | 11 | Cobra con ×3,19 (2 pelotas) | ×3,19 | 319 fichas | 3 · ×6,12 | 4 · ×12,25 | ×4.323.678 | 30,33 % | 30,50 % | +0,17 | 15,95 % | 8,07 % |
| 25 | Grandes Ligas | Jefe | 100 | 14 | Cobra con ×5,29 (2 pelotas) | ×5,29 | 529 fichas | 3 · ×13,52 | 4 · ×37,18 | ×4.323.678 | 18,33 % | 18,54 % | +0,21 | 7,26 % | 2,60 % |
| 26 | Grandes Ligas | Respiro | 100 | 11 | Cobra con ×3,19 (2 pelotas) | ×3,19 | 319 fichas | 3 · ×6,12 | 4 · ×12,25 | ×4.323.678 | 30,33 % | 30,45 % | +0,11 | 15,92 % | 8,02 % |
| 27 | Grandes Ligas | Subida | 100 | 13 | Cobra con ×4,40 (2 pelotas) | ×4,40 | 440 fichas | 3 · ×10,14 | 4 · ×24,78 | ×5.044.291 | 22,00 % | 21,68 % | -0,32 | 9,49 % | 3,89 % |
| 28 | Grandes Ligas | Subida | 100 | 14 | Cobra con ×5,29 (2 pelotas) | ×5,29 | 529 fichas | 3 · ×13,52 | 4 · ×37,18 | ×4.323.678 | 18,33 % | 18,42 % | +0,08 | 7,20 % | 2,64 % |
| 29 | Grandes Ligas | Calentamiento | 100 | 11 | Cobra con ×3,19 (2 pelotas) | ×3,19 | 319 fichas | 3 · ×6,12 | 4 · ×12,25 | ×4.323.678 | 30,33 % | 30,39 % | +0,06 | 15,96 % | 8,00 % |
| 30 | Grandes Ligas | Jefe | 100 | 11 | Cobra con ×6,12 (3 pelotas) | ×6,12 | 612 fichas | 4 · ×12,25 | 5 · ×25,74 | ×4.323.678 | 15,83 % | 15,93 % | +0,10 | 7,94 % | 3,73 % |

### Resultado de la ronda: estrellas por alcance (D-24, D-26, acotada por D-36 M2)

API pura en [`src/rules/mines-result.js`](../../src/rules/mines-result.js):

- `minesStarsReached(levelCfg, picks)` → 0–3: 1★ si `picks ≥ goalPicks`, 2★ si `≥ star2Picks` y 3★ si `≥ star3Picks`.
- `minesRoundResult(levelCfg, round, entry)` → `{ stars, passed, payout }` (congelado), para una ronda **terminada** de
  `startRound`. Por `hasSecuredTarget(levelCfg.level)` (D-36 M2), en el **N1** (`true`), `stars` conserva las alcanzadas y `passed = stars ≥ 1` aunque salga ponche; desde **N2–N30** (`false`), si termina en `'busted'` devuelve `{ stars: 0, passed: false, payout: 0 }`. `payout = minesPayout(entry, picks, m)` si el estado es `'cashed'` o `'cleared'`. Rechaza rondas sin terminar, de otro nivel y rondas de práctica.
- Para la plataforma: `ctx.progress.completeLevel({ level, stars })` solo se llama si `passed === true`. En el N1 las estrellas nuevas también se pagan con ponche; desde el N2 exigen cobrar.

Ejemplo con el N1 (entrada 30; meta 5 pelotas, 2★ con 9 y 3★ con 14 — meta asegurada):

| Cómo termina la ronda | Estrellas | ¿Nivel superado? | Fichas de la ronda |
|---|---|---|---|
| Ponche con 4 pelotas (antes de la meta) | 0 | No | 0 |
| Ponche con 5 pelotas (justo después de la meta, N1) | 1★ | Sí (solo N1) | 0 |
| Ponche con 9 a 13 pelotas (después de la 2★, N1) | 2★ | Sí (solo N1) | 0 |
| Cobra con 5 pelotas | 1★ | Sí | 45 |
| Cobra con 9 pelotas | 2★ | Sí | 72 |
| Cobra con 14 pelotas | 3★ | Sí | 158 |
| Tablero limpio (23 pelotas) | 3★ | Sí | 8.730 |

**Qué cambia con D-36 (M2):** en N1 (`18,45 % → 63,23 %`), apuntando a la 3★ el nivel se supera con P(meta). Desde N2 hasta N30, apuntar a la 3★ sin cobrar implica superar solo con P(3★).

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
- En la tabla v1.4 ninguna meta de 3★ supera el **tope de 10.000 fichas por ronda** (el máximo de 3★ es N25/N28: 100 × ×37,18 = 3.718 fichas); el tope aplica solo en tableros casi limpios o limpios en Doble A–Grandes Ligas.

| N | Tramo | Entrada | Estrellas del nivel (fichas) | Superar apuntando a la 3★: antes → ahora | Hasta la meta (intentos · retorno) | Hasta 2★ (intentos · retorno) | Hasta 3★ (intentos · retorno) | Simulado (meta · 2★ · 3★) | Estrellas por intento sim (meta · 2★ · 3★) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Novato | 30 | 60 | 18,45 % → 63,23 % | 1,6 · 1,267 | 2,5 · 1,360 | 5,5 · 1,332 | 1,265 · 1,365 · 1,341 | 0,316 · 0,402 · 0,369 |
| 2 | Novato | 30 | 60 | 18,44 % → 18,44 % | 1,8 · 1,254 | 2,9 · 1,318 | 5,5 · 1,332 | 1,259 · 1,328 · 1,340 | 0,286 · 0,352 · 0,369 |
| 3 | Novato | 30 | 60 | 15,02 % → 15,02 % | 2,0 · 1,224 | 3,3 · 1,264 | 6,7 · 1,270 | 1,224 · 1,275 · 1,272 | 0,255 · 0,306 · 0,300 |
| 4 | Novato | 30 | 60 | 18,20 % → 18,20 % | 1,6 · 1,267 | 2,5 · 1,360 | 5,5 · 1,332 | 1,270 · 1,357 · 1,322 | 0,317 · 0,399 · 0,364 |
| 5 | Novato | 30 | 60 | 15,03 % → 15,03 % | 2,2 · 1,194 | 3,8 · 1,222 | 6,7 · 1,270 | 1,187 · 1,211 · 1,272 | 0,225 · 0,258 · 0,301 |
| 6 | Doble A | 50 | 100 | 15,78 % → 15,78 % | 1,7 · 1,249 | 2,8 · 1,320 | 6,3 · 1,285 | 1,242 · 1,307 · 1,281 | 0,288 · 0,351 · 0,316 |
| 7 | Doble A | 50 | 100 | 14,44 % → 14,44 % | 2,1 · 1,202 | 3,3 · 1,275 | 7,0 · 1,257 | 1,203 · 1,268 · 1,262 | 0,237 · 0,305 · 0,289 |
| 8 | Doble A | 50 | 100 | 10,84 % → 10,84 % | 2,6 · 1,157 | 4,1 · 1,209 | 9,3 · 1,185 | 1,160 · 1,214 · 1,190 | 0,192 · 0,243 · 0,217 |
| 9 | Doble A | 50 | 100 | 16,05 % → 16,05 % | 2,0 · 1,209 | 3,4 · 1,261 | 6,2 · 1,290 | 1,205 · 1,257 · 1,284 | 0,247 · 0,291 · 0,321 |
| 10 | Doble A | 50 | 100 | 9,58 % → 9,58 % | 2,8 · 1,142 | 5,1 · 1,167 | 10,5 · 1,161 | 1,138 · 1,171 · 1,163 | 0,177 · 0,198 · 0,192 |
| 11 | Doble A | 50 | 100 | 16,02 % → 16,02 % | 2,0 · 1,209 | 3,4 · 1,261 | 6,2 · 1,290 | 1,206 · 1,258 · 1,282 | 0,247 · 0,291 · 0,320 |
| 12 | Doble A | 50 | 100 | 10,81 % → 10,81 % | 2,6 · 1,157 | 4,1 · 1,209 | 9,3 · 1,185 | 1,162 · 1,222 · 1,186 | 0,192 · 0,244 · 0,216 |
| 13 | Triple A | 80 | 160 | 10,57 % → 10,57 % | 2,8 · 1,144 | 6,2 · 1,131 | 9,5 · 1,179 | 1,147 · 1,124 · 1,189 | 0,178 · 0,160 · 0,211 |
| 14 | Triple A | 80 | 160 | 10,38 % → 10,38 % | 2,4 · 1,180 | 4,6 · 1,187 | 9,5 · 1,179 | 1,187 · 1,196 · 1,168 | 0,212 · 0,221 · 0,208 |
| 15 | Triple A | 80 | 160 | 6,93 % → 6,93 % | 3,3 · 1,122 | 6,5 · 1,122 | 14,3 · 1,109 | 1,115 · 1,121 · 1,100 | 0,152 · 0,153 · 0,139 |
| 16 | Triple A | 80 | 160 | 10,49 % → 10,49 % | 2,4 · 1,180 | 4,6 · 1,187 | 9,5 · 1,179 | 1,180 · 1,190 · 1,180 | 0,211 · 0,219 · 0,210 |
| 17 | Triple A | 80 | 160 | 6,97 % → 6,97 % | 3,3 · 1,122 | 6,5 · 1,122 | 14,3 · 1,109 | 1,131 · 1,132 · 1,106 | 0,154 · 0,155 · 0,139 |
| 18 | Triple A | 80 | 160 | 6,94 % → 6,94 % | 3,4 · 1,116 | 5,3 · 1,157 | 14,3 · 1,109 | 1,112 · 1,154 · 1,102 | 0,147 · 0,188 · 0,139 |
| 19 | Triple A | 80 | 160 | 10,59 % → 10,59 % | 2,8 · 1,144 | 6,2 · 1,131 | 9,5 · 1,179 | 1,155 · 1,138 · 1,191 | 0,179 · 0,162 · 0,212 |
| 20 | Triple A | 80 | 160 | 6,59 % → 6,59 % | 4,1 · 1,089 | 6,2 · 1,131 | 15,1 · 1,102 | 1,082 · 1,116 · 1,096 | 0,120 · 0,159 · 0,132 |
| 21 | Grandes Ligas | 100 | 200 | 7,89 % → 7,89 % | 3,3 · 1,119 | 6,3 · 1,127 | 12,6 · 1,128 | 1,125 · 1,124 · 1,124 | 0,152 · 0,158 · 0,158 |
| 22 | Grandes Ligas | 100 | 200 | 5,76 % → 5,76 % | 3,8 · 1,100 | 8,0 · 1,094 | 17,7 · 1,083 | 1,107 · 1,108 · 1,104 | 0,131 · 0,126 · 0,115 |
| 23 | Grandes Ligas | 100 | 200 | 3,86 % → 3,86 % | 4,5 · 1,078 | 10,5 · 1,066 | 25,6 · 1,048 | 1,077 · 1,054 · 1,033 | 0,110 · 0,095 · 0,077 |
| 24 | Grandes Ligas | 100 | 200 | 8,07 % → 8,07 % | 3,3 · 1,119 | 6,3 · 1,127 | 12,6 · 1,128 | 1,125 · 1,136 · 1,150 | 0,152 · 0,160 · 0,161 |
| 25 | Grandes Ligas | 100 | 200 | 2,60 % → 2,60 % | 5,5 · 1,061 | 13,9 · 1,042 | 38,3 · 1,022 | 1,073 · 1,055 · 1,018 | 0,093 · 0,073 · 0,052 |
| 26 | Grandes Ligas | 100 | 200 | 8,02 % → 8,02 % | 3,3 · 1,119 | 6,3 · 1,127 | 12,6 · 1,128 | 1,123 · 1,134 · 1,143 | 0,152 · 0,159 · 0,160 |
| 27 | Grandes Ligas | 100 | 200 | 3,89 % → 3,89 % | 4,5 · 1,078 | 10,5 · 1,066 | 25,6 · 1,048 | 1,062 · 1,057 · 1,041 | 0,108 · 0,095 · 0,078 |
| 28 | Grandes Ligas | 100 | 200 | 2,64 % → 2,64 % | 5,5 · 1,061 | 13,9 · 1,042 | 38,3 · 1,022 | 1,066 · 1,046 · 1,033 | 0,092 · 0,072 · 0,053 |
| 29 | Grandes Ligas | 100 | 200 | 8,00 % → 8,00 % | 3,3 · 1,119 | 6,3 · 1,127 | 12,6 · 1,128 | 1,121 · 1,137 · 1,140 | 0,152 · 0,160 · 0,160 |
| 30 | Grandes Ligas | 100 | 200 | 3,73 % → 3,73 % | 6,3 · 1,048 | 12,6 · 1,048 | 26,5 · 1,045 | 1,054 · 1,052 · 1,036 | 0,080 · 0,079 · 0,075 |

**Por tramo** (media de los niveles del tramo; entre paréntesis, el mínimo y el máximo):

| Tramo | Niveles | Entrada | Retorno de las rondas (hasta la meta) | Efectivo hasta la meta | Efectivo hasta 2★ | Efectivo hasta 3★ |
| --- | --- | --- | --- | --- | --- | --- |
| Novato | 1–5 | 30 | 0,961 (0,950–0,969) | 1,241 (1,194–1,267) | 1,305 (1,222–1,360) | 1,307 (1,270–1,332) |
| Doble A | 6–12 | 50 | 0,963 (0,960–0,965) | 1,189 (1,142–1,249) | 1,243 (1,167–1,320) | 1,236 (1,161–1,290) |
| Triple A | 13–20 | 80 | 0,968 (0,967–0,969) | 1,137 (1,089–1,180) | 1,146 (1,122–1,187) | 1,143 (1,102–1,179) |
| Grandes Ligas | 21–30 | 100 | 0,968 (0,968–0,970) | 1,090 (1,048–1,119) | 1,086 (1,042–1,127) | 1,078 (1,022–1,128) |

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
- **Meta asegurada solo en Torre 1 (D-36 M2, modifica D-31):** únicamente en la **Torre 1** (`hasSecuredTarget(1) === true`), la torre queda superada al llegar al piso meta, cobres o no. Desde la **Torre 2 hasta la 25** (`hasSecuredTarget(n) === false`), es obligatorio cobrar en o por encima del piso meta (o llegar a la cima) para superar la torre y conservar sus estrellas. Todas las torres tienen meta `goalFloor ≥ 2` (D-36 M2).
- **Estrellas por alcance (D-32, acotada por D-36 M2):** 1★ en `goalFloor`, 2★ en `star2Floor` y 3★ en `star3Floor`. En Torre 1 se quedan aunque luego salga el ujier; en Torre 2–25 se consolidan al cobrar o llegar a la cima. `towersRoundResult(nivel, subida, entrada)` devuelve `{ stars, passed, payout }` para subidas terminadas (`fallen`, `cashed`, `top`); si `hasSecuredTarget(nivel)` es `false` y terminó `'fallen'`, devuelve `{ stars: 0, passed: false, payout: 0 }`. Rechaza la práctica y una torre que no coincida con el nivel.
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
| 1 | 1 · Estadio La Cotufera | 1 | Enseñanza | 30 | Fácil (4/1) | 75,0 % | 8 | Piso 2 | ×1,72 | 51 fichas | 4 · ×3,06 | 6 · ×5,45 | ×9,68 | 56,25 % | 56,18 % | -0,07 | 31,46 % | 17,69 % |
| 2 | 1 · Estadio La Cotufera | 2 | Subida | 30 | Medio (3/1) | 66,7 % | 8 | Piso 2 | ×2,18 | 65 fichas | 3 · ×3,27 | 5 · ×7,36 | ×24,86 | 44,44 % | 44,28 % | -0,17 | 29,66 % | 13,21 % |
| 3 | 1 · Estadio La Cotufera | 3 | Subida | 30 | Fácil (4/1) | 75,0 % | 8 | Piso 3 | ×2,29 | 68 fichas | 5 · ×4,08 | 7 · ×7,26 | ×9,68 | 42,19 % | 42,28 % | +0,09 | 23,85 % | 13,50 % |
| 4 | 1 · Estadio La Cotufera | 4 | Calentamiento | 30 | Medio (3/1) | 66,7 % | 8 | Piso 2 | ×2,18 | 65 fichas | 3 · ×3,27 | 5 · ×7,36 | ×24,86 | 44,44 % | 44,31 % | -0,13 | 29,55 % | 13,14 % |
| 5 | 1 · Estadio La Cotufera | 5 (jefe: La Torre de Chispita) | Jefe | 30 | Fácil (4/1) | 75,0 % | 8 | Piso 4 | ×3,06 | 91 fichas | 6 · ×5,45 | 8 · ×9,68 | ×9,68 | 31,64 % | 31,48 % | -0,16 | 17,51 % | 9,80 % |
| 6 | 2 · Parque El Cocal | 1 | Respiro | 50 | Medio (3/1) | 66,7 % | 8 | Piso 2 | ×2,18 | 109 fichas | 3 · ×3,27 | 5 · ×7,36 | ×24,86 | 44,44 % | 44,43 % | -0,02 | 29,67 % | 13,11 % |
| 7 | 2 · Parque El Cocal | 2 | Subida | 50 | Fácil (4/1) | 75,0 % | 8 | Piso 3 | ×2,29 | 114 fichas | 5 · ×4,08 | 7 · ×7,26 | ×9,68 | 42,19 % | 42,25 % | +0,06 | 23,85 % | 13,29 % |
| 8 | 2 · Parque El Cocal | 3 | Subida | 50 | Fácil (4/1) | 75,0 % | 8 | Piso 4 | ×3,06 | 153 fichas | 6 · ×5,45 | 8 · ×9,68 | ×9,68 | 31,64 % | 31,41 % | -0,24 | 17,72 % | 9,94 % |
| 9 | 2 · Parque El Cocal | 4 | Calentamiento | 50 | Fácil (4/1) | 75,0 % | 8 | Piso 3 | ×2,29 | 114 fichas | 5 · ×4,08 | 7 · ×7,26 | ×9,68 | 42,19 % | 42,28 % | +0,09 | 23,75 % | 13,33 % |
| 10 | 2 · Parque El Cocal | 5 (jefe: El Mirador de Don Pausa) | Jefe | 50 | Medio (3/1) | 66,7 % | 8 | Piso 3 | ×3,27 | 163 fichas | 4 · ×4,91 | 6 · ×11,04 | ×24,86 | 29,63 % | 29,76 % | +0,13 | 19,88 % | 8,79 % |
| 11 | 3 · Estadio Brisas del Llano | 1 | Respiro | 70 | Fácil (4/1) | 75,0 % | 9 | Piso 3 | ×2,29 | 160 fichas | 5 · ×4,08 | 7 · ×7,26 | ×12,91 | 42,19 % | 42,26 % | +0,07 | 23,77 % | 13,50 % |
| 12 | 3 · Estadio Brisas del Llano | 2 | Subida | 70 | Fácil (4/1) | 75,0 % | 9 | Piso 4 | ×3,06 | 214 fichas | 6 · ×5,45 | 8 · ×9,68 | ×12,91 | 31,64 % | 31,65 % | +0,01 | 17,76 % | 9,99 % |
| 13 | 3 · Estadio Brisas del Llano | 3 | Subida | 70 | Medio (3/1) | 66,7 % | 9 | Piso 3 | ×3,27 | 229 fichas | 4 · ×4,91 | 6 · ×11,04 | ×37,29 | 29,63 % | 29,58 % | -0,05 | 19,54 % | 8,69 % |
| 14 | 3 · Estadio Brisas del Llano | 4 | Calentamiento | 70 | Fácil (4/1) | 75,0 % | 9 | Piso 4 | ×3,06 | 214 fichas | 6 · ×5,45 | 8 · ×9,68 | ×12,91 | 31,64 % | 31,55 % | -0,09 | 17,75 % | 9,97 % |
| 15 | 3 · Estadio Brisas del Llano | 5 (jefe: La Percha de Lola) | Jefe | 70 | Fácil (4/1) | 75,0 % | 9 | Piso 5 | ×4,08 | 286 fichas | 7 · ×7,26 | 9 · ×12,91 | ×12,91 | 23,73 % | 23,52 % | -0,22 | 13,19 % | 7,43 % |
| 16 | 4 · Diamante de la Neblina | 1 | Respiro | 90 | Fácil (4/1) | 75,0 % | 9 | Piso 4 | ×3,06 | 275 fichas | 6 · ×5,45 | 8 · ×9,68 | ×12,91 | 31,64 % | 31,73 % | +0,09 | 17,79 % | 9,93 % |
| 17 | 4 · Diamante de la Neblina | 2 | Subida | 90 | Medio (3/1) | 66,7 % | 9 | Piso 3 | ×3,27 | 294 fichas | 4 · ×4,91 | 6 · ×11,04 | ×37,29 | 29,63 % | 29,89 % | +0,26 | 19,87 % | 8,71 % |
| 18 | 4 · Diamante de la Neblina | 3 | Subida | 90 | Fácil (4/1) | 75,0 % | 9 | Piso 5 | ×4,08 | 367 fichas | 7 · ×7,26 | 9 · ×12,91 | ×12,91 | 23,73 % | 23,71 % | -0,02 | 13,40 % | 7,55 % |
| 19 | 4 · Diamante de la Neblina | 4 | Calentamiento | 90 | Fácil (4/1) | 75,0 % | 9 | Piso 4 | ×3,06 | 275 fichas | 6 · ×5,45 | 8 · ×9,68 | ×12,91 | 31,64 % | 31,36 % | -0,28 | 17,67 % | 10,04 % |
| 20 | 4 · Diamante de la Neblina | 5 (jefe: El Refugio de Terco) | Jefe | 90 | Medio (3/1) | 66,7 % | 9 | Piso 4 | ×4,91 | 441 fichas | 5 · ×7,36 | 7 · ×16,57 | ×37,29 | 19,75 % | 19,95 % | +0,19 | 13,22 % | 5,93 % |
| 21 | 5 · Gran Estadio Constelación | 1 | Respiro | 100 | Fácil (4/1) | 75,0 % | 10 | Piso 4 | ×3,06 | 306 fichas | 6 · ×5,45 | 8 · ×9,68 | ×17,22 | 31,64 % | 31,52 % | -0,12 | 17,71 % | 10,04 % |
| 22 | 5 · Gran Estadio Constelación | 2 | Subida | 100 | Fácil (4/1) | 75,0 % | 10 | Piso 5 | ×4,08 | 408 fichas | 7 · ×7,26 | 9 · ×12,91 | ×17,22 | 23,73 % | 23,73 % | -0,00 | 13,40 % | 7,57 % |
| 23 | 5 · Gran Estadio Constelación | 3 | Subida | 100 | Medio (3/1) | 66,7 % | 10 | Piso 4 | ×4,91 | 491 fichas | 5 · ×7,36 | 7 · ×16,57 | ×55,93 | 19,75 % | 19,59 % | -0,17 | 13,02 % | 5,72 % |
| 24 | 5 · Gran Estadio Constelación | 4 | Calentamiento | 100 | Fácil (4/1) | 75,0 % | 10 | Piso 4 | ×3,06 | 306 fichas | 6 · ×5,45 | 8 · ×9,68 | ×17,22 | 31,64 % | 31,86 % | +0,22 | 17,89 % | 10,12 % |
| 25 | 5 · Gran Estadio Constelación | 5 (jefe: El Palco de las Estrellas) | Jefe | 100 | Fácil (4/1) | 75,0 % | 10 | Piso 6 | ×5,45 | 545 fichas | 8 · ×9,68 | 10 · ×17,22 | ×17,22 | 17,80 % | 17,82 % | +0,02 | 9,98 % | 5,65 % |

### Práctica guiada (D-32)

API propia y separada de la subida con fichas (`towers-practice.js`): `startPracticeClimb(rng)`, `pickPracticeCell`,
`cashOutPractice`, `practiceResult` y `practiceDisplayFichas(piso)`. Sus subidas no entran en `pickCell` ni en `towersRoundResult`.

- **Torre:** la de práctica (tramo Fácil: 4 puestos, 1 ujier, 8 pisos), con la bandera en el **piso 2** (igual que la meta del N1 desde D-36 M2).
- **Regla anunciada antes de empezar:** "En la práctica, tus 2 primeros pisos siempre están libres." Desde el piso 3 el azar es
  real: P(libre) = 3/4 exacta, como en el N1.
- **Gratis y sin premio:** 0 fichas, 0 XP, 0 estrellas y 0 puntos de ranking. Al final se ven los ujieres de **todos** los pisos.
- **Fichas de práctica (D-29):** la cifra que se muestra al subir es la del N1 (`towersPayout` con la entrada de 30 del N1); no se paga.
- **Cómo se cumple sin trampa oculta (reproducible con la semilla y los toques):** al empezar se sortean, en orden, dos
  `below(3)` (ujier de los pisos 1 y 2 entre los 3 puestos no elegidos) y dos `below(4)` (solo si se cobra antes de jugar ese piso:
  uniforme entre los 4), y los pisos 3 a 8 se generan como en `generateTower`. El ujier de los pisos 1 y 2 se coloca de forma
  perezosa al elegir el puesto. En 100.000 prácticas simuladas: siempre llega a la bandera, P(libre en el piso 3) = 75,06 % y el ujier
  de los pisos 1 y 2 queda uniforme (≈ 33,3 %) entre los puestos no elegidos (§7.1).

**Nota de variedad:** las 25 torres alternan los tramos **Fácil** (4/1, 75 %) y **Medio** (3/1, 66,7 %) con metas `F ≥ 2` (de Piso 2 a Piso 6, entre 56,25 % en T1 y 17,80 % en T25). Se diferencian por el estadio, la altura (8–10 pisos), la entrada (30–100 fichas) y el multiplicador de la cima.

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
| Cambio de velocidad | −10 mph | −45 ms (te adelantas) | Estela azul y velocímetro más bajo | N3 (10 %) |
| Curva | −15 mph | −35 ms | Estela amarilla que cae en arco | N8 (10 %) |
| Slider | −7 mph | −20 ms | Estela verde que se desliza de lado | N15 (10 %) |
| Splitter | −6 mph | −30 ms | Estela roja que cae al final | N18 (5 %) |

**Ronda (D-37, sustituye D-15):** **4 outs** (`OUTS_PER_ROUND = 4`); todo lo que no es jonrón es out. La ronda termina antes si llegas a la 3★ ("¡Barrida!"). El destello guía verde en el anillo (`showSweetSpotFlash`) solo se muestra en la Práctica y en el Nivel 1.
Puntaje = suma de las distancias de los jonrones + 50 ft por cada jonrón seguido después del primero. Estrellas:
1★ = meta del nivel, 2★ y 3★ según la tabla publicada. Premio por jonrones = ⌊jonrones × valor del jonrón ×
entrada⌋, con tope de **⌊2 × entrada⌋** (`derbyMaxPayoutMultiple: 2`, D-37).

**Duración estimada** (3,0 s por lanzamiento que termina en out y 4,5 s por jonrón): con 4 outs, la ronda del jugador promedio dura **17,9–25,9 s** (5,3–7,0 lanzamientos), la del novato 16–21 s y la del experto 18–37 s.

**Perfiles de jugador simulados** (solo describen a quién simulamos; no tocan el juego). El error sigue una
Normal(sesgo, σ_ef):

| Perfil | σ base | Compensación del sesgo del lanzamiento | Justificación |
|---|---|---|---|
| Novato | 90 ms | 20 % | Valores del encargo; están en el rango de la variabilidad de timing al tocar una pantalla (≈ 30–100 ms). |
| Promedio | 60 ms | 50 % | Es el perfil objetivo de la curva. |
| Experto | 35 ms | 80 % | Lee la señal del lanzamiento y corrige casi todo el sesgo. |

σ_ef = σ × √(t_vuelo(75 mph) / t_vuelo(mph)). Tiempo de vuelo = 54 ft / velocidad (491 ms a 75 mph y 368 ms a 100 mph).
**Modelo analítico (para verificar):** P(superar) = 1 − Σ_{h<M} C(h+3, h) q^h (1−q)^4 (binomial negativa con 4 outs).

| N | Tramo | Rol | Entrada | Ventana perfecta | Velocidad base (mph) | Lanzamientos (pesos) | Meta 1★ | 2★ | 3★ (fin de ronda) | Valor del jonrón (× entrada) | Umbral del sobre |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Novato | Enseñanza | 30 | 76 ms | 70–73 | recta 100 | 3 HR | 5 HR | 6 HR | ×0,234 | 1.000 ft |
| 2 | Novato | Subida | 30 | 74 ms | 71–74 | recta 100 | 3 HR | 5 HR | 6 HR | ×0,254 | 1.250 ft |
| 3 | Novato | Subida | 30 | 74 ms | 72–75 | recta 90, cambio 10 | 3 HR | 5 HR | 6 HR | ×0,250 | 1.000 ft |
| 4 | Novato | Calentamiento | 30 | 74 ms | 72–76 | recta 95, cambio 5 | 2 HR | 3 HR | 5 HR | ×0,267 | 1.150 ft |
| 5 | Novato | Jefe | 30 | 72 ms | 75–80 | recta 85, cambio 15 | 4 HR | 6 HR | 8 HR | ×0,281 | 1.400 ft |
| 6 | Doble A | Respiro | 50 | 70 ms | 80–83 | recta 85, cambio 15 | 3 HR | 5 HR | 6 HR | ×0,300 | 1.250 ft |
| 7 | Doble A | Subida | 50 | 68 ms | 81–84 | recta 80, cambio 20 | 3 HR | 5 HR | 6 HR | ×0,316 | 1.000 ft |
| 8 | Doble A | Subida | 50 | 68 ms | 82–85 | recta 75, cambio 15, curva 10 | 3 HR | 5 HR | 6 HR | ×0,314 | 1.000 ft |
| 9 | Doble A | Calentamiento | 50 | 68 ms | 82–86 | recta 80, cambio 10, curva 10 | 2 HR | 3 HR | 5 HR | ×0,308 | 800 ft |
| 10 | Doble A | Jefe | 50 | 68 ms | 84–88 | recta 65, cambio 20, curva 15 | 4 HR | 6 HR | 8 HR | ×0,336 | 1.400 ft |
| 11 | Doble A | Respiro | 50 | 66 ms | 83–86 | recta 75, cambio 15, curva 10 | 3 HR | 5 HR | 6 HR | ×0,334 | 1.000 ft |
| 12 | Doble A | Subida | 50 | 64 ms | 85–88 | recta 70, cambio 15, curva 15 | 3 HR | 5 HR | 6 HR | ×0,360 | 1.000 ft |
| 13 | Triple A | Subida | 80 | 64 ms | 88–90 | recta 65, cambio 20, curva 15 | 3 HR | 5 HR | 6 HR | ×0,369 | 1.000 ft |
| 14 | Triple A | Calentamiento | 80 | 64 ms | 88–91 | recta 75, cambio 15, curva 10 | 2 HR | 3 HR | 5 HR | ×0,348 | 800 ft |
| 15 | Triple A | Jefe | 80 | 64 ms | 89–92 | recta 60, cambio 15, curva 15, slider 10 | 4 HR | 6 HR | 8 HR | ×0,392 | 1.400 ft |
| 16 | Triple A | Respiro | 80 | 60 ms | 89–92 | recta 65, cambio 15, curva 10, slider 10 | 3 HR | 5 HR | 6 HR | ×0,425 | 1.000 ft |
| 17 | Triple A | Subida | 80 | 58 ms | 90–93 | recta 60, cambio 15, curva 15, slider 10 | 3 HR | 5 HR | 6 HR | ×0,455 | 1.000 ft |
| 18 | Triple A | Subida | 80 | 56 ms | 90–93 | recta 55, cambio 15, curva 15, slider 10, splitter 5 | 3 HR | 5 HR | 6 HR | ×0,480 | 1.000 ft |
| 19 | Triple A | Calentamiento | 80 | 56 ms | 90–94 | recta 65, cambio 15, curva 10, slider 10 | 2 HR | 3 HR | 5 HR | ×0,441 | 800 ft |
| 20 | Triple A | Jefe | 80 | 48 ms | 91–94 | recta 50, cambio 15, curva 15, slider 10, splitter 10 | 3 HR | 5 HR | 6 HR | ×0,638 | 1.050 ft |
| 21 | Grandes Ligas | Respiro | 100 | 48 ms | 94–96 | recta 70, cambio 10, curva 10, slider 10 | 2 HR | 3 HR | 5 HR | ×0,597 | 800 ft |
| 22 | Grandes Ligas | Subida | 100 | 48 ms | 94–97 | recta 60, cambio 15, curva 10, slider 15 | 3 HR | 5 HR | 6 HR | ×0,655 | 1.000 ft |
| 23 | Grandes Ligas | Subida | 100 | 48 ms | 95–98 | recta 50, cambio 15, curva 15, slider 10, splitter 10 | 3 HR | 5 HR | 6 HR | ×0,657 | 1.000 ft |
| 24 | Grandes Ligas | Calentamiento | 100 | 48 ms | 95–98 | recta 60, cambio 15, curva 10, slider 10, splitter 5 | 2 HR | 3 HR | 5 HR | ×0,607 | 800 ft |
| 25 | Grandes Ligas | Jefe | 100 | 46 ms | 96–99 | recta 45, cambio 15, curva 15, slider 10, splitter 15 | 3 HR | 5 HR | 6 HR | ×0,725 | 1.000 ft |
| 26 | Grandes Ligas | Respiro | 100 | 46 ms | 96–99 | recta 60, cambio 15, curva 10, slider 10, splitter 5 | 2 HR | 3 HR | 5 HR | ×0,654 | 800 ft |
| 27 | Grandes Ligas | Subida | 100 | 46 ms | 97–100 | recta 50, cambio 15, curva 15, slider 10, splitter 10 | 3 HR | 5 HR | 6 HR | ×0,735 | 1.000 ft |
| 28 | Grandes Ligas | Subida | 100 | 46 ms | 97–100 | recta 40, cambio 15, curva 15, slider 15, splitter 15 | 3 HR | 5 HR | 6 HR | ×0,720 | 1.000 ft |
| 29 | Grandes Ligas | Calentamiento | 100 | 44 ms | 97–100 | recta 55, cambio 15, curva 10, slider 10, splitter 10 | 2 HR | 3 HR | 5 HR | ×0,715 | 800 ft |
| 30 | Grandes Ligas | Jefe | 100 | 44 ms | 98–101 | recta 40, cambio 15, curva 15, slider 15, splitter 15 | 3 HR | 5 HR | 6 HR | ×0,790 | 1.000 ft |

| N | Rol | Novato sim | Promedio modelo | Promedio sim | Dif (pp) | Experto sim | Prom. 2★ sim | Prom. 3★ sim | Lanzamientos (nov · prom · exp) | Segundos (nov · prom · exp) | Sobre (nov · prom · exp) | Retorno (nov · prom · exp) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Enseñanza | 32,2 % | 62,47 % | 62,65 % | +0,18 | 95,3 % | 32,9 % | 22,4 % | 5,9 · 6,9 · 7,5 | 21 · 26 · 31 | 32 % · 63 % · 95 % | 0,56 · 0,97 · 1,57 |
| 2 | Subida | 30,0 % | 59,75 % | 59,46 % | -0,28 | 94,1 % | 29,7 % | 19,5 % | 5,8 · 6,9 · 7,5 | 20 · 25 · 31 | 27 % · 56 % · 93 % | 0,54 · 0,97 · 1,63 |
| 3 | Subida | 29,3 % | 59,12 % | 59,16 % | +0,04 | 94,1 % | 29,3 % | 19,3 % | 5,8 · 6,8 · 7,5 | 20 · 25 · 31 | 29 % · 59 % · 94 % | 0,54 · 0,97 · 1,63 |
| 4 | Calentamiento | 51,6 % | 76,59 % | 76,73 % | +0,14 | 97,3 % | 58,9 % | 29,1 % | 5,7 · 6,4 · 6,5 | 20 · 24 · 26 | 30 % · 59 % · 94 % | 0,58 · 0,97 · 1,51 |
| 5 | Jefe | 13,2 % | 38,01 % | 37,78 % | -0,24 | 86,1 % | 15,7 % | 5,7 % | 5,7 · 7,0 · 9,3 | 20 · 26 · 37 | 15 % · 40 % · 87 % | 0,52 · 0,97 · 1,92 |
| 6 | Respiro | 24,0 % | 50,50 % | 50,30 % | -0,20 | 89,9 % | 21,0 % | 12,7 % | 5,6 · 6,5 · 7,6 | 19 · 24 · 30 | 23 % · 49 % · 89 % | 0,55 · 0,98 · 1,78 |
| 7 | Subida | 22,0 % | 47,74 % | 47,75 % | +0,01 | 88,3 % | 19,0 % | 11,1 % | 5,5 · 6,4 · 7,6 | 19 · 23 · 30 | 22 % · 48 % · 88 % | 0,55 · 0,97 · 1,81 |
| 8 | Subida | 22,0 % | 47,72 % | 47,88 % | +0,16 | 88,2 % | 19,0 % | 11,2 % | 5,5 · 6,5 · 7,6 | 19 · 23 · 30 | 22 % · 48 % · 88 % | 0,55 · 0,97 · 1,81 |
| 9 | Calentamiento | 42,8 % | 67,91 % | 67,79 % | -0,11 | 94,4 % | 47,5 % | 18,7 % | 5,4 · 6,2 · 6,7 | 19 · 22 · 26 | 42 % · 67 % · 94 % | 0,59 · 0,97 · 1,61 |
| 10 | Jefe | 9,7 % | 30,09 % | 30,07 % | -0,02 | 78,8 % | 10,6 % | 3,2 % | 5,5 · 6,7 · 9,0 | 19 · 24 · 36 | 12 % · 34 % · 81 % | 0,54 · 0,97 · 1,87 |
| 11 | Respiro | 20,2 % | 44,99 % | 45,02 % | +0,03 | 86,3 % | 17,0 % | 9,6 % | 5,4 · 6,4 · 7,6 | 19 · 23 · 30 | 20 % · 45 % · 86 % | 0,54 · 0,97 · 1,85 |
| 12 | Subida | 18,7 % | 42,03 % | 41,99 % | -0,04 | 83,7 % | 14,9 % | 8,3 % | 5,4 · 6,3 · 7,5 | 18 · 22 · 29 | 19 % · 42 % · 84 % | 0,56 · 0,98 · 1,83 |
| 13 | Subida | 17,9 % | 40,96 % | 41,01 % | +0,05 | 83,0 % | 14,1 % | 7,6 % | 5,4 · 6,2 · 7,5 | 18 · 22 · 29 | 18 % · 41 % · 83 % | 0,55 · 0,97 · 1,82 |
| 14 | Calentamiento | 37,6 % | 62,04 % | 62,33 % | +0,29 | 91,5 % | 40,6 % | 13,6 % | 5,3 · 6,0 · 6,7 | 18 · 21 · 26 | 37 % · 62 % · 91 % | 0,57 · 0,97 · 1,67 |
| 15 | Jefe | 7,7 % | 24,46 % | 24,36 % | -0,10 | 71,5 % | 7,3 % | 1,9 % | 5,4 · 6,4 · 8,6 | 18 · 23 · 34 | 11 % · 29 % · 75 % | 0,56 · 0,97 · 1,82 |
| 16 | Respiro | 15,4 % | 35,95 % | 35,51 % | -0,43 | 77,9 % | 10,9 % | 5,6 % | 5,2 · 6,0 · 7,4 | 18 · 21 · 29 | 16 % · 36 % · 78 % | 0,58 · 0,97 · 1,79 |
| 17 | Subida | 14,0 % | 33,53 % | 33,49 % | -0,04 | 75,3 % | 9,5 % | 4,8 % | 5,2 · 5,9 · 7,3 | 17 · 21 · 28 | 14 % · 34 % · 75 % | 0,57 · 0,97 · 1,77 |
| 18 | Subida | 12,8 % | 31,36 % | 31,32 % | -0,04 | 72,7 % | 8,6 % | 4,1 % | 5,1 · 5,9 · 7,3 | 17 · 21 · 28 | 13 % · 32 % · 73 % | 0,58 · 0,97 · 1,75 |
| 19 | Calentamiento | 31,3 % | 52,96 % | 53,04 % | +0,08 | 85,3 % | 31,1 % | 8,3 % | 5,1 · 5,7 · 6,6 | 17 · 20 · 25 | 31 % · 53 % · 85 % | 0,59 · 0,97 · 1,72 |
| 20 | Jefe | 8,7 % | 22,65 % | 22,50 % | -0,15 | 59,9 % | 4,6 % | 1,9 % | 4,9 · 5,5 · 6,9 | 16 · 19 · 25 | 9 % · 22 % · 60 % | 0,60 · 0,97 · 1,68 |
| 21 | Respiro | 23,9 % | 42,93 % | 43,06 % | +0,14 | 76,2 % | 21,9 % | 4,3 % | 4,9 · 5,4 · 6,4 | 16 · 19 · 24 | 24 % · 43 % · 76 % | 0,61 · 0,97 · 1,66 |
| 22 | Subida | 8,4 % | 21,80 % | 21,88 % | +0,08 | 58,4 % | 4,3 % | 1,8 % | 4,9 · 5,5 · 6,8 | 16 · 19 · 25 | 9 % · 22 % · 59 % | 0,61 · 0,97 · 1,67 |
| 23 | Subida | 8,5 % | 21,63 % | 21,61 % | -0,01 | 58,3 % | 4,2 % | 1,7 % | 4,9 · 5,5 · 6,8 | 16 · 19 · 25 | 9 % · 22 % · 59 % | 0,61 · 0,97 · 1,67 |
| 24 | Calentamiento | 23,4 % | 42,49 % | 42,27 % | -0,21 | 75,6 % | 21,3 % | 4,2 % | 4,9 · 5,4 · 6,4 | 16 · 19 · 24 | 23 % · 42 % · 75 % | 0,61 · 0,97 · 1,66 |
| 25 | Jefe | 7,4 % | 19,50 % | 19,35 % | -0,15 | 54,3 % | 3,4 % | 1,3 % | 4,9 · 5,4 · 6,7 | 16 · 18 · 24 | 8 % · 20 % · 55 % | 0,62 · 0,97 · 1,65 |
| 26 | Respiro | 21,9 % | 39,87 % | 39,74 % | -0,13 | 73,4 % | 19,4 % | 3,6 % | 4,9 · 5,4 · 6,3 | 16 · 18 · 23 | 22 % · 40 % · 73 % | 0,61 · 0,97 · 1,66 |
| 27 | Subida | 7,3 % | 19,27 % | 19,10 % | -0,17 | 53,8 % | 3,5 % | 1,4 % | 4,9 · 5,4 · 6,7 | 16 · 18 · 24 | 8 % · 20 % · 55 % | 0,62 · 0,97 · 1,65 |
| 28 | Subida | 7,3 % | 19,34 % | 19,46 % | +0,13 | 54,0 % | 3,5 % | 1,3 % | 4,9 · 5,4 · 6,7 | 16 · 18 · 24 | 8 % · 20 % · 55 % | 0,61 · 0,97 · 1,64 |
| 29 | Calentamiento | 20,2 % | 37,28 % | 37,31 % | +0,03 | 70,2 % | 17,4 % | 2,9 % | 4,8 · 5,3 · 6,2 | 16 · 18 · 23 | 20 % · 37 % · 70 % | 0,62 · 0,97 · 1,63 |
| 30 | Jefe | 6,4 % | 17,32 % | 17,55 % | +0,23 | 49,9 % | 2,8 % | 1,0 % | 4,8 · 5,3 · 6,5 | 16 · 18 · 24 | 7 % · 18 % · 51 % | 0,62 · 0,97 · 1,62 |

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
- Frecuencia simulada para el promedio: del 67 % (N9) al 20 % (N25/N27/N28), en la columna "Sobre" de la tabla de
  superación.

---

## 5. Economía de Fichas Parley

**Archivo:** [`src/rules/economy.js`](../../src/rules/economy.js). Las Fichas Parley **no se compran con dinero** y no
tienen valor en dinero.

### Entrada por intento (visible en la UI)

| Juego | Entrada por intento |
|---|---|
| Zona de Strike | Novato 30 · Doble A 50 · Triple A 80 · Grandes Ligas 100 |
| Subida al Palco | Estadio 1: 30 · 2: 50 · 3: 70 · 4: 90 · 5: 100 |
| Derby de Jonrones | Novato 30 · Doble A 50 · Triple A 80 · Grandes Ligas 100 |

- **D-13:** los tres juegos cobran la entrada en cada intento, **incluida la Revancha**. La UI la muestra siempre antes
  de jugar ("Entrada: 50 fichas" en la tarjeta del nivel y en el botón Revancha). El botón **Cobrar** muestra las
  fichas exactas que te llevarías (⌊entrada × multiplicador⌋).
- **Primer intento gratis (`FREE_FIRST_ATTEMPT`):** en los **3 juegos** (`{ mines: false, towers: false, derby: false }`)
  la práctica guiada gratuita sustituye al intento gratis del N1 (**D-22, D-32, D-35, D-36 M2**): la práctica no cobra
  ni paga, y el Nivel 1 cobra 30 fichas desde el primer intento.
- **Modo libre de Zona de Strike:** aplazado (D-27).

### Recarga gratis

"Recarga del bullpen": si el saldo baja de **100** (la entrada más cara), se repone a **300** sin espera y sin límite.
Nadie se queda sin poder jugar. En la simulación v1.4 la usaron 6 de 3.000 jugadores (1 casual, 5 típicos, 0 intensos, §7.3).

### Premios y recompensas

| Concepto | Valor publicado |
|---|---|
| Saldo inicial | 1.000 fichas |
| Premio Zona de Strike / Subida al Palco | ⌊entrada × multiplicador al cobrar⌋ |
| Premio Derby | ⌊jonrones × valor del jonrón del nivel × entrada⌋, tope ⌊2 × entrada⌋ (D-37) + sobre (§4) |
| Tope general por ronda | 10.000 fichas |
| Estrellas nuevas (solo la 1.ª vez en cada nivel) | 1★: ⌊0,5 × entrada⌋ + 20 XP · 2★: ⌊0,5 × entrada⌋ + 20 XP · 3★: 1 × entrada + 30 XP. En N1/T1 se pagan al **alcanzar** la estrella aunque salga ponche/ujier; desde N2/T2 exigen cobrar (D-26, D-36 M2) |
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
| Efecto de swing: chispas | Efecto de swing (Derby N6, D-39) | Común | 3.000 | Sí |
| Marco relámpago | Marco | Raro | 6.000 | Sí |
| Efecto de swing: fuego | Efecto de swing (Derby N13, D-39) | Raro | 6.000 | Sí |
| Tema de torre: palco VIP | Tema de torre | Raro | 8.000 | Sí |
| Celebración de jonrón: fuegos artificiales | Celebración (Derby N21, D-39) | Raro | 10.000 | Sí |
| Bate Estelar de Leyenda | Bate (Derby N30, D-39) | Leyenda | No se vende | No (desbloqueo N30) |
| Marco Leyenda | Marco | Leyenda | 20.000 | No |
| Marco campeón semanal | Marco | Leyenda | No se vende | No (solo para el 1.º del ranking) |

### Canje simulado de PREMIOS DEMO

Al canjear se descuentan las fichas y se muestra "¡Listo! Esto es una demostración: no vas a recibir ningún
producto." No se pide ningún dato personal. Todo es demo (D-08) y sin valor en dinero. El catálogo activo en `#/premios` (`DEMO_REWARDS` en [`src/rules/rewards.js`](../../src/rules/rewards.js), reescalado en **D-39**) con modal de confirmación es:

| PREMIO DEMO (`DEMO_REWARDS`, `#/premios`) | Costo en fichas |
|---|---|
| Gorra Liga Estelar — PREMIO DEMO | 1.500 |
| Combo Cotufas + Papelón — PREMIO DEMO | 2.500 |
| Franela Oficial de la Estelar — PREMIO DEMO | 4.500 |
| Pase Doble al Palco VIP — PREMIO DEMO | 7.500 |
| Bate Conmemorativo del Derby — PREMIO DEMO | 12.000 |
| Trofeo Leyenda Parley — PREMIO DEMO | 20.000 |

*(El legado `DEMO_PRIZES` en `economy.js` mantiene valores de 20.000–90.000 fichas para compatibilidad de tests internos.)*

### Ranking semanal: rivales simulados

- **Puntos** = suma de los **premios de ronda** de la semana ISO (cobros y jonrones, más las fichas de sobres),
  **sin restar las entradas**. No cuentan el bono diario, la racha, las misiones, las estrellas ni la recarga.
- **Rivales (D-39):** unificados a **16 rivales ficticios** por semana (`RANKING.rivals = 16` en `economy.js` y `SIMULATED_RIVALS` en [`src/rules/ranking.js`](../../src/rules/ranking.js)). En simulación de balance (`economy.js`), sus totales semanales siguen una log-normal fija con mediana de 4.500 puntos y σ = 0,9 (mínimo 250), repartida en 7 días con pesos uniformes en `[0,5; 1,5)` y semilla `ranking:<semana ISO>`. En UI (`#/ranking`), los 16 rivales nominales usan sus bases publicadas con variación determinista por semana. En ningún caso reaccionan al jugador (test).
- El puesto se calcula contra los rivales en ese momento; los empates favorecen al jugador.
- El ranking aparece al tener desbloqueado el N5 de cualquier juego (D-25). Antes no suma puntos, y la recompensa de la
  semana exige al menos una ronda con el ranking ya desbloqueado.

### Recompensas por puesto (cierre de la semana, `RANKING_REWARDS` · D-39)

| Puesto | Recompensa |
|---|---|
| 1.º | 600 fichas + Trofeo Estelar Semanal (PREMIO DEMO) + Marco campeón semanal |
| 2.º | 350 fichas + Medalla de Plata del Palco (PREMIO DEMO) |
| 3.º | 200 fichas + Medalla de Bronce de la Grada (PREMIO DEMO) |
| 4.º–7.º | 120 fichas |
| 8.º–12.º | 75 fichas |
| 13.º–17.º | 40 fichas |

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
   **2,0 × la entrada** (`derbyMaxPayoutMultiple: 2`, D-37) impide que el Derby sea una granja de fichas.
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

Salida real de `npm run sim` (semilla `parley-balance-v1`; huella `bf166edaf9ceb0fd036926752f19b9a077e176a020533ca9e4213468bf372f56`). Cada nivel se simula con 100.000
rondas: el error estándar máximo de un porcentaje es 0,158 pp y la tolerancia exigida es ±0,5 pp.

### 7.1 Verificaciones

- [x] Zona de Strike: simulado = analítico C(25−m,k)/C(25,k) (±0,5 pp) en los 30 niveles — máx. |dif| = 0,328 pp
- [x] Subida al Palco: simulado = p^F (±0,5 pp) en los 25 niveles — máx. |dif| = 0,281 pp
- [x] Derby: simulado = modelo de binomial negativa (±0,5 pp) en 30 niveles × 3 perfiles — máx. |dif| = 0,433 pp
- [x] Ritmo en dientes de sierra — Zona de Strike
- [x] Ritmo en dientes de sierra — Subida al Palco
- [x] Ritmo en dientes de sierra — Derby, perfil promedio
- [x] Zona de Strike (D-36): sin metas de 1 toque (goalPicks ≥ 2 en los 30 niveles) — mín. goalPicks = 2
- [x] Subida al Palco (D-36): sin torres Meta = Piso 1 (goalFloor ≥ 2 en los 25 niveles) — mín. goalFloor = 2
- [x] Derby: experto > promedio > novato en todos los niveles (la habilidad se premia)
- [x] Derby (D-37): el perfil promedio supera el N1 en ~55–65 % y el experto no domina al 100 % en N1–N6 — N1 prom 62,7 %; N1–N6 exp máx 97,3 %
- [x] Zona de Strike (D-36): apuntando a 3★, N1 pasa con P(meta) y N2–N30 exigen cobro P(3★) (±0,5 pp) — máx. |dif| = 0,159 pp
- [x] Zona de Strike (D-26): recompensa de estrellas por intento = P(estrella) × recompensa publicada (±0,01 × entrada) en 30 niveles × 3 objetivos — máx. |dif| = 0,0035 × entrada
- [x] Zona de Strike: la recompensa total de estrellas de cada nivel sigue siendo 2 × la entrada (no se infla con D-26) — 2 × entrada en los 30 niveles
- [x] Subida al Palco (D-32): estrellas por alcance — P(2★) y P(3★) simuladas = p^piso (±0,5 pp) en los 25 niveles — máx. |dif| = 0,289 pp
- [x] Subida al Palco (D-32): la práctica siempre llega a la bandera (piso 2) — 100.000 prácticas; ujier en el puesto elegido: 0
- [x] Subida al Palco (D-32): práctica, P(libre en el piso 3) = 0,75 (±0,5 pp) — 75,06 % (+0,06 pp)
- [x] Subida al Palco (D-32): práctica, el ujier de los pisos 1 y 2 es uniforme entre los puestos no elegidos (1/3 ± 0,5 pp) — piso 1: 33,40 % / 33,32 % / 33,28 %; piso 2: 33,25 % / 33,32 % / 33,43 %
- [x] Retorno jugando hasta la meta (fórmula) = 0,97 ± 0,03 (Mines y Towers) — Mines 0,956–0,981; Towers 0,961–0,979
- [x] Pago truncado: el retorno en fichas nunca supera al de la fórmula (Mines y Towers) — retorno en fichas: Mines 0,948–0,981; Towers 0,955–0,977
- [x] Derby: retorno del perfil promedio (jonrones + sobres) entre 0,96 y 0,98 — 0,966–0,977
- [x] Derby (D-37): ronda de 4 outs del perfil promedio ≈ 17–27 s — 17,9–25,9 s con 3,0 s por out y 4,5 s por jonrón
- [x] Ranking (D-39): unificado a 16 rivales semanales — 16 rivales
- [x] Economía Casual: ningún jugador bloqueado sin poder jugar (1000 jugadores) — jugadores que usaron la recarga gratis: 1; máx. recargas de uno: 1
- [x] Economía Casual: saldo mediano del día 30 ≤ 15 días de su propio gasto — 4,9 días
- [x] Economía Casual: crecimiento mediano de los últimos 10 días jugados ≤ 50 % del gasto diario — 100 vs 501 fichas/día
- [x] Economía Típico: ningún jugador bloqueado sin poder jugar (1000 jugadores) — jugadores que usaron la recarga gratis: 5; máx. recargas de uno: 3
- [x] Economía Típico: saldo mediano del día 30 ≤ 15 días de su propio gasto — 10,0 días
- [x] Economía Típico: crecimiento mediano de los últimos 10 días jugados ≤ 50 % del gasto diario — 246 vs 925 fichas/día
- [x] Economía Intenso: ningún jugador bloqueado sin poder jugar (1000 jugadores) — jugadores que usaron la recarga gratis: 0; máx. recargas de uno: 0
- [x] Economía Intenso: saldo mediano del día 30 ≤ 15 días de su propio gasto — 8,9 días
- [x] Economía Intenso: crecimiento mediano de los últimos 10 días jugados ≤ 50 % del gasto diario — 1484 vs 6000 fichas/día

Recarga gratis: con saldo < 100 se repone a 300. Fichas esperadas por sobre: 0,30 × la entrada.

### 7.2 Curva de dificultad (dientes de sierra)

Roles por bloque de 5: **Respiro → Subida → Subida → Calentamiento → Jefe**. El verificador `pacingProblems`
(`src/rules/levels.js`) exige que:
- el nivel 1 esté entre 55 % y 65 % (`D-36` / `D-37`);
- cada jefe sea el nivel más difícil de su bloque y más difícil que el jefe anterior;
- el nivel siguiente al jefe sea más fácil (respiro);
- el calentamiento no sea más difícil que el nivel previo;
- no haya **nunca más de 2 niveles "muy difíciles" (≤ 30 %) seguidos**;
- el último nivel quede entre el 15 % y el 25 %;
- la media de cada bloque baje.

Las tres curvas cumplen, tanto en el modelo analítico (tests) como en la simulación.

| N | Rol | Zona de Strike | Subida al Palco | Derby novato | Derby promedio | Derby experto |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Enseñanza | 63,2 % | 56,2 % | 32,2 % | 62,7 % | 95,3 % |
| 2 | Subida | 57,2 % | 44,3 % | 30,0 % | 59,5 % | 94,1 % |
| 3 | Subida | 51,0 % | 42,3 % | 29,3 % | 59,2 % | 94,1 % |
| 4 | Calentamiento | 63,5 % | 44,3 % | 51,6 % | 76,7 % | 97,3 % |
| 5 | Jefe | 45,1 % | 31,5 % | 13,2 % | 37,8 % | 86,1 % |
| 6 | Respiro | 57,5 % | 44,4 % | 24,0 % | 50,3 % | 89,9 % |
| 7 | Subida | 47,4 % | 42,2 % | 22,0 % | 47,7 % | 88,3 % |
| 8 | Subida | 38,4 % | 31,4 % | 22,0 % | 47,9 % | 88,2 % |
| 9 | Calentamiento | 49,4 % | 42,3 % | 42,8 % | 67,8 % | 94,4 % |
| 10 | Jefe | 35,3 % | 29,8 % | 9,7 % | 30,1 % | 78,8 % |
| 11 | Respiro | 49,4 % | 42,3 % | 20,2 % | 45,0 % | 86,3 % |
| 12 | Subida | 38,5 % | 31,7 % | 18,7 % | 42,0 % | 83,7 % |
| 13 | Subida | 35,6 % | 29,6 % | 17,9 % | 41,0 % | 83,0 % |
| 14 | Calentamiento | 42,4 % | 31,6 % | 37,6 % | 62,3 % | 91,5 % |
| 15 | Jefe | 30,4 % | 23,5 % | 7,7 % | 24,4 % | 71,5 % |
| 16 | Respiro | 42,2 % | 31,7 % | 15,4 % | 35,5 % | 77,9 % |
| 17 | Subida | 30,9 % | 29,9 % | 14,0 % | 33,5 % | 75,3 % |
| 18 | Subida | 29,5 % | 23,7 % | 12,8 % | 31,3 % | 72,7 % |
| 19 | Calentamiento | 35,8 % | 31,4 % | 31,3 % | 53,0 % | 85,3 % |
| 20 | Jefe | 24,0 % | 19,9 % | 8,7 % | 22,5 % | 59,9 % |
| 21 | Respiro | 30,5 % | 31,5 % | 23,9 % | 43,1 % | 76,2 % |
| 22 | Subida | 26,2 % | 23,7 % | 8,4 % | 21,9 % | 58,4 % |
| 23 | Subida | 22,0 % | 19,6 % | 8,5 % | 21,6 % | 58,3 % |
| 24 | Calentamiento | 30,5 % | 31,9 % | 23,4 % | 42,3 % | 75,6 % |
| 25 | Jefe | 18,5 % | 17,8 % | 7,4 % | 19,3 % | 54,3 % |
| 26 | Respiro | 30,4 % | — | 21,9 % | 39,7 % | 73,4 % |
| 27 | Subida | 21,7 % | — | 7,3 % | 19,1 % | 53,8 % |
| 28 | Subida | 18,4 % | — | 7,3 % | 19,5 % | 54,0 % |
| 29 | Calentamiento | 30,4 % | — | 20,2 % | 37,3 % | 70,2 % |
| 30 | Jefe | 15,9 % | — | 6,4 % | 17,5 % | 49,9 % |

### 7.3 Economía (30 días)

Jugadores tipo (`tools/sim/sim-economy.mjs`):
- **Casual:** 1 sesión de 8 rondas, juega el 55 % de los días, habilidad de novato en el Derby, busca 1★.
- **Típico:** 2 × 10 rondas, juega el 85 % de los días, habilidad promedio, busca 1★ en un nivel nuevo y 2★ al repetir.
- **Intenso:** 4 × 15 rondas, juega todos los días, habilidad de experto, busca 2★ y luego 3★.

v1.4: en Zona de Strike y Subida al Palco, la meta asegurada y las estrellas con ponche/ujier aplican **solo en N1/T1** (`D-36` M2; N2+ exige cobrar). Ninguno de los 3 juegos tiene intento gratis del N1 (`FREE_FIRST_ATTEMPT` = `false` en los 3; ahorro del tutorial = 0). El Derby usa **4 outs** (`D-37`), tope **2× entrada** y ranking semanal de **16 rivales** (`D-39`). Los perfiles no cambian para comparar directamente contra v1.3.

| Jugador | Comportamiento | Días jugados | Saldo día 30 | Días de gasto en saldo | Crec. últimos 10 días jugados | Gasto por día jugado | Nivel día 30 | Estrellas | Recarga usada | Bloqueos | Campaña completa |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Casual | 1 ses. × 8 rondas; juega el 55 % de los días; Derby novato; busca 1★ en nivel nuevo y 2★ al repetir | 13 / 17 / 20 | 1376 / 2589 / 4035 | 2,8 / 4,9 / 7,2 | -12 / 100 / 230 | 407 / 501 / 591 | 6 / 6 / 7 | 38 / 47 / 58 | 1 de 1000 (máx. 1) | 0 | 0 % |
| Típico | 2 ses. × 10 rondas; juega el 85 % de los días; Derby promedio; busca 1★ en nivel nuevo y 2★ al repetir | 23 / 26 / 28 | 5781 / 9244 / 12762 | 6,6 / 10,0 / 12,6 | 64 / 246 / 438 | 800 / 925 / 1082 | 10 / 10 / 11 | 134 / 147 / 159 | 5 de 1000 (máx. 3) | 0 | 100 % (día mediano 18) |
| Intenso | 4 ses. × 15 rondas; juega el 100 % de los días; Derby experto; busca 2★ en nivel nuevo y 3★ al repetir | 30 / 30 / 30 | 39418 / 53151 / 70388 | 6,6 / 8,9 / 11,7 | 358 / 1484 / 2699 | 5928 / 6000 / 6000 | 15 / 15 / 15 | 251 / 255 / 255 | 0 de 1000 (máx. 0) | 0 | 100 % (día mediano 10) |

| Jugador | Entradas pagadas | Premios de rondas | Fichas de sobres | Retorno de rondas (+ sobres) | Bono diario + racha | Misiones diarias | Misión semanal | Estrellas nuevas | Subidas de nivel | Ranking semanal | Recargas gratis | Ahorro del tutorial |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Casual | 7025 | 5834 | 125 | 0,848 | 526 | 641 | 28 | 1220 | 157 | 170 | 0 | 0 |
| Típico | 30656 | 28425 | 1156 | 0,965 | 1320 | 1546 | 767 | 5024 | 383 | 369 | 2 | 0 |
| Intenso | 157867 | 182592 | 9355 | 1,216 | 1845 | 1704 | 982 | 11841 | 736 | 2146 | 0 | 0 |

| Jugador | Puntos por semana (P10 / mediana / P90) | Puesto final (P10 / mediana / P90) | Semanas en el 1.er puesto | Semanas en el top 10 | Fichas de ranking (media, 30 días) |
| --- | --- | --- | --- | --- | --- |
| Casual | 322 / 1146 / 2437 | 12 / 16 / 17 | 0,0 % | 2 % | 170 |
| Típico | 3882 / 6450 / 10773 | 5 / 8 / 12 | 0,0 % | 76 % | 369 |
| Intenso | 36514 / 42815 / 54532 | 1 / 1 / 2 | 74,6 % | 100 % | 2146 |

| Día | Casual | Típico | Intenso |
| --- | --- | --- | --- |
| 1 | 2 | 3 | 5 |
| 2 | 2 | 4 | 7 |
| 3 | 2 | 5 | 8 |
| 7 | 4 | 6 | 10 |
| 14 | 5 | 8 | 12 |
| 21 | 5 | 9 | 14 |
| 30 | 6 | 10 | 15 |

**Zona de Strike con meta asegurada en N1 (D-36 M2, D-24, D-26)**

| Jugador | Campaña de Zona de Strike completa (día P10 / mediana / P90) | Rondas que superan el nivel y terminan en ponche (media por jugador) | Fichas de estrellas pagadas en rondas con ponche (media) | Fichas de estrellas nuevas (todas, media) |
| --- | --- | --- | --- | --- |
| Casual | 30 / 30 / 30 (0 %) | 0,0 | 0 | 1220 |
| Típico | 13 / 16 / 22 (100 %) | 3,2 | 0 | 5024 |
| Intenso | 7 / 9 / 12 (100 %) | 2,9 | 9 | 11841 |

**Desbloqueo progresivo (D-25):** día del periodo (1–30) y ronda con fichas en que aparece cada función (mediana, P90 del día y % de jugadores que la desbloquean en 30 días)

| Jugador | Nivel de jugador | Misiones | Racha | Ranking |
| --- | --- | --- | --- | --- |
| Casual | día 1 · ronda 1 (P90: día 4) · 100 % | día 3 · ronda 11 (P90: día 6) · 100 % | día 3 · ronda 8 (P90: día 6) · 100 % | día 4 · ronda 15 (P90: día 7) · 100 % |
| Típico | día 1 · ronda 1 (P90: día 2) · 100 % | día 1 · ronda 9 (P90: día 2) · 100 % | día 2 · ronda 20 (P90: día 3) · 100 % | día 1 · ronda 12 (P90: día 2) · 100 % |
| Intenso | día 1 · ronda 1 (P90: día 1) · 100 % | día 1 · ronda 8 (P90: día 1) · 100 % | día 2 · ronda 60 (P90: día 2) · 100 % | día 1 · ronda 11 (P90: día 1) · 100 % |

<details>
<summary>Saldo mediano por día (P10–P90)</summary>

| Día | Casual | Típico | Intenso |
| --- | --- | --- | --- |
| 1 | 1000 (963–1125) | 1248 (1000–1540) | 3718 (2722–4760) |
| 2 | 1008 (927–1200) | 1483 (1110–1982) | 6899 (5293–8457) |
| 3 | 1066 (931–1317) | 1776 (1293–2459) | 9214 (7043–11736) |
| 4 | 1103 (932–1394) | 2088 (1401–2887) | 11659 (8999–14822) |
| 5 | 1165 (944–1498) | 2480 (1566–3573) | 13928 (10605–17597) |
| 6 | 1215 (967–1614) | 2837 (1821–4245) | 15798 (11767–20245) |
| 7 | 1268 (988–1699) | 3224 (2019–4774) | 17680 (13090–22423) |
| 8 | 1349 (1011–1812) | 3617 (2249–5453) | 19888 (14726–25104) |
| 9 | 1420 (1046–1918) | 3908 (2443–5920) | 21779 (16100–27034) |
| 10 | 1451 (1057–2010) | 4266 (2517–6433) | 23285 (17227–28660) |
| 11 | 1501 (1091–2102) | 4556 (2633–6812) | 24762 (18826–30463) |
| 12 | 1567 (1106–2202) | 4937 (2758–7430) | 26447 (19915–32432) |
| 13 | 1605 (1121–2289) | 5310 (3022–7874) | 28041 (21682–34324) |
| 14 | 1673 (1141–2448) | 5578 (3244–8357) | 29477 (22857–36552) |
| 15 | 1750 (1189–2570) | 6031 (3428–8798) | 31337 (24937–39120) |
| 16 | 1779 (1200–2696) | 6297 (3651–9139) | 32836 (25828–41007) |
| 17 | 1829 (1200–2803) | 6602 (3695–9308) | 34376 (26562–42880) |
| 18 | 1890 (1249–2877) | 6783 (3829–9547) | 36019 (27878–44920) |
| 19 | 1920 (1228–3016) | 7086 (4082–9806) | 37415 (28583–47024) |
| 20 | 1967 (1238–3092) | 7338 (4286–10049) | 38741 (29859–49419) |
| 21 | 1999 (1238–3125) | 7558 (4378–10343) | 40187 (30712–51832) |
| 22 | 2079 (1317–3236) | 7752 (4618–10599) | 42609 (32727–54926) |
| 23 | 2162 (1305–3325) | 7957 (4733–10776) | 43918 (33101–56984) |
| 24 | 2224 (1305–3396) | 8203 (4932–11035) | 45339 (33924–59218) |
| 25 | 2296 (1346–3468) | 8287 (5005–11204) | 46541 (34465–61004) |
| 26 | 2290 (1346–3584) | 8518 (5214–11656) | 48025 (35350–62615) |
| 27 | 2371 (1314–3686) | 8774 (5303–12004) | 49438 (36080–64517) |
| 28 | 2439 (1381–3865) | 9044 (5626–12141) | 50435 (36849–66314) |
| 29 | 2546 (1394–3959) | 9162 (5783–12521) | 52408 (38720–68955) |
| 30 | 2589 (1376–4035) | 9244 (5781–12762) | 53151 (39418–70388) |

</details>

**Lectura v1.3 → v1.4 (D-36 M2, D-37, D-39).**
- **Bloqueos:** 0 en los 3.000 jugadores. La recarga gratis la usaron 1 de 1.000 casuales (máx. 1), 5 de 1.000 típicos (máx. 3) y 0 de 1.000 intensos.
- **Campaña y ritmo:** con `D-36` (sin metas de 1 paso y cobro obligatorio desde N2/T2) y `D-37` (4 outs y ventanas 76→44 ms), la campaña completa vuelve a un ritmo más saludable: el **Típico** la completa en el **día mediano 18** (antes 15) y el **Intenso** en el **día mediano 10** (antes 4). En Zona de Strike, el Intenso registra 2,9 rondas/jugador que superan el N1 y terminan en ponche (9 fichas de estrellas pagadas en ponches), en lugar de 163,3.
- **Saldo y retorno:** al día 30, la mediana cubre **4,9 días** de gasto (casual: 2.589), **10,0 días** (típico: 9.244) y **8,9 días** (intenso: 53.151). El crecimiento mediano de los últimos 10 días jugados queda por debajo del 50 % del gasto diario en los 3 perfiles.
- **Ranking (16 rivales):** el Casual queda en puesto mediano 16 de 17 (2 % semanas en top 10), el Típico en puesto mediano 8 (76 % en top 10) y el Intenso en puesto mediano 1 (74,6 % en 1.er puesto, 100 % en top 10).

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
  dieron `bf166edaf9ceb0fd036926752f19b9a077e176a020533ca9e4213468bf372f56`.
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
| `src/rules/derby.js` | Lanzamientos, modelo del bateo (incluida la abanicada), ronda de 4 outs (D-37), destello guía (`showSweetSpotFlash`) y modelo analítico |
| `src/rules/derby-players.js` | Modelo de jugadores para simular y calibrar (el juego no lo usa) |
| `src/rules/levels.js` | Tablas de niveles de los 3 juegos (DATOS), regla de estrellas y verificador de ritmo |
| `src/rules/economy.js` | Entradas, pagos truncados, estrellas, recarga, XP, rangos, racha, misiones, sobres, cosméticos, canje DEMO, ranking, intento gratis (`FREE_FIRST_ATTEMPT`) y desbloqueos (`FEATURE_UNLOCKS`, `unlockedFeatures`) |
| `tools/sim/*.mjs` | Simulaciones Monte Carlo |
| `tools/sim/out/` | Resultados generados (no editar a mano) |

### Riesgos y decisiones pendientes para el Co-Director

1. **Tiempos por lanzamiento del Derby** (3,0 s por out y 4,5 s por jonrón): son un supuesto. Si D4 mide otros, la
   duración se recalcula con el mismo `run-all`.
2. **Contenido:** la campaña completa dura ≈ 18 días para el típico y ≈ 10 días para el intenso (v1.4). Recomiendo
   temporadas o eventos con niveles nuevos (P1 del plan) a partir de la semana 3.
3. **Provably fair:** falta el *commit-reveal* criptográfico en el servidor (§1).
4. **Perfiles del Derby** (σ de 90/60/35 ms): son supuestos. Calibrar con el agregado real de jugadores (**nunca** por jugador).
5. **Ranking:** la mediana simulada de los 16 rivales (4.500 puntos) deja al típico en puesto mediano 8 de 17 (76 % en top 10).
6. **Meta asegurada acotada (D-36 M2):** aplicada solo al N1/T1 (`hasSecuredTarget(1)` en `levels.js`), restaurando el ritmo de campaña (típico día 18, intenso día 10).
7. **Práctica y reglas cerradas (D-29, D-31, D-35, D-37, D-39):** la práctica sustituye al primer intento gratis en los 3 juegos (`FREE_FIRST_ATTEMPT` = `false`); Derby a 4 outs con tope 2× entrada; ranking unificado a 16 rivales y `DEMO_REWARDS` en `rewards.js` (`#/premios`).

### Registro de cambios

| Versión | Fecha | Cambios |
|---|---|---|
| v1.1 | 2026-11-23 | Incorpora D-13 a D-16 (entrada por intento, N1 de Subida al Palco al 75 %, Derby a 5 outs y 3★ = triple de la meta) y la revisión cruzada con D1-Docs. Huella `dff36048…`, 21/21 verificaciones. |
| v1.2 | 2026-11-26 | Zona de Strike con **estrellas por alcance y meta asegurada** (D-24, D-26; `mines-result.js`); **práctica guiada** con API separada (D-22; `mines-practice.js`), que sustituye al intento gratis del N1 de Zona de Strike (`FREE_FIRST_ATTEMPT`); **desbloqueo progresivo** como datos (D-25; `FEATURE_UNLOCKS`, `unlockedFeatures`); modo libre aplazado (D-27). Nuevas tablas de retorno efectivo con estrellas (§2) y de desbloqueos (§5 y §7.3). Ningún número publicado de §2–§4 cambia. Huella `55f2f09b…`, 24/24 verificaciones. |
| v1.3 | 2026-11-26 | Subida al Palco con **meta asegurada** (D-31) y **estrellas por alcance** (D-32; `towers-result.js`); **práctica guiada** con API separada (D-32; `towers-practice.js`), que sustituye al intento gratis del N1 (`FREE_FIRST_ATTEMPT.towers = false`; solo el Derby lo conserva). 4 verificaciones nuevas (estrellas p^piso, práctica siempre a la bandera, P(libre piso 3) = 0,75, ujier uniforme en los pisos 1 y 2). Ningún número publicado de §2–§4 cambia. Huella `b06ec706…`, 28/28 verificaciones. |
| v1.4 | 2026-12-15 | Rebalanceo post-v1.0 (**D-36 M2, D-37, D-39**): `hasSecuredTarget(1)` acota la meta asegurada al N1/T1; eliminadas metas de 1 paso (`goalPicks ≥ 2`, `goalFloor ≥ 2`); entradas Novato/Estadio 1 a 30 fichas y `FREE_FIRST_ATTEMPT.derby = false` en los 3 juegos; Derby de Jonrones a **4 outs** con tope **2,0 × entrada**, ventanas `76→44 ms`, variedad temprana (N3/N8/N15/N18) y `showSweetSpotFlash` solo en Práctica/N1; ranking unificado a **16 rivales** (`RANKING.rivals = 16`, `RANKING_REWARDS`), `DERBY_COSMETICS` y `DEMO_REWARDS` (`1.500–20.000`). Huella `bf166eda…`, **31/31** verificaciones OK. |
