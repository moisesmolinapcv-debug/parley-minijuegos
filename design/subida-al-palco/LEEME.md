# Subida al Palco · paquete de arte y maqueta (D2-Arte)

Maqueta: `index.html` + `subida-al-palco.css` + `subida-al-palco.js` (abrir con servidor estático; navegación por `#t1`, `#r`... en la barra superior).
`index.html` y `hoja-de-arte.html` son archivos **generados** por `construir.mjs` con las cifras de `cifras.mjs` (que importa `src/rules/`): no se editan a mano.
Arte: `src/assets/subida-al-palco/` (30 SVG, unos 46 KB en total, meta < 80 KB), dibujado por `generar-arte.mjs`.
Regenerar: `node design/subida-al-palco/generar-arte.mjs && node design/subida-al-palco/construir.mjs`.
Comprobaciones: `node design/subida-al-palco/contraste-sp.mjs` (76 combinaciones, 0 fallos), `node design/verificar-recursos.mjs`, `node design/subida-al-palco/capturar.mjs` (31 capturas en `capturas/`), `node design/subida-al-palco/cifras.mjs` (tabla de cifras por pantalla).

## Pantallas de la maqueta
| Id | Pantalla |
|---|---|
| t1 | Tarjeta de la Torre 1 (N1, Fácil) |
| t2 | Tarjeta de una torre jefe con "¡Nuevo tramo!" (N10, Experto, Don Pausa) |
| p1, p2, p3 | Práctica, pasos 1, 2 y 3 (3 con la bandera: Cobrar amarillo y "Seguir subiendo") |
| pf | Fin de la práctica: "¡A la Torre 1!" principal, "Repetir práctica" secundario |
| r | Ronda normal (Torre 3, piso 1 superado): 2 datos, sin saldo |
| i | Panel "ℹ Probabilidades" (único lugar con "×", "%" y decimales, y con el premio del palco y su tope) |
| b | Bandera alcanzada: "¡Torre superada!", Cobrar principal, "Siguiente estrella: piso p de q" |
| u | Ujier después de la bandera: torre conservada, fichas de la ronda perdidas, "Siguiente torre" principal |
| pa | Palco alcanzado (trofeo brillando, cobro automático) |
| rs | Resultados con "Siguiente torre" |
| rj | Torre jefe superada con "Siguiente estadio" (Chispita) |
| m | Mapa de 5 estadios × 5 torres |

A 360×740 las pantallas de juego (p1 a p3, r, b) muestran sin desplazarse el piso activo, los 2 datos y Cobrar; la torre (8 a 10 pisos) se desliza dentro de su marco y el palco queda siempre en miniatura (columna derecha). `capturar.mjs` lo comprueba.

## Arte por estado
| Archivo (`src/assets/subida-al-palco/`) | Tamaño (viewBox) | Estado donde va |
|---|---|---|
| `puesto-tapado.svg` | 64×64 (44–56 px en pantalla) | Puesto sin elegir |
| `puesto-activo.svg` | 64×64 | Foco de teclado, hover, puesto sugerido |
| `puesto-libre-elegido.svg` | 64×64 | Puesto libre que elegiste (asiento con el personaje sentado y ✓) |
| `puesto-libre-revelado.svg` | 64×64 | Fin de ronda: puestos libres que no elegiste |
| `ujier-bajo.svg` | 64×64 | El puesto del ujier que te bajó (Gumersindo con linterna y la palabra "Ujier") |
| `ujier-revelado.svg` | 64×64 | Fin de ronda: dónde estaban los ujieres |
| `piso-encendido.svg` / `piso-tenue.svg` | 288×72 (fondo de la fila) | Piso activo y revelado / pisos pasados y futuros |
| `bandera-meta.svg` | 48×64 (28–32 px) | Piso meta (torre y miniatura) y tarjeta |
| `marca-estrella-2.svg` / `-3.svg` | 48×48 (28 px) | Pisos de la 2.ª y la 3.ª estrella |
| `palco-trofeo.svg` | 288×120 | Cima de la torre, sin cifra; palco alcanzado |
| `gumersindo-ujier.svg` | 120×120 (68 px móvil, 96 escritorio) | Ujier (resultado tras un ujier) |
| `gumersindo-neutral.svg` / `-contento.svg` | 120×120 | Guía de la práctica (paso 1 / pasos 2 y 3), resultados. Copias exactas de Zona de Strike |
| `pancarta-torre-superada.svg` | 320×104 | Bandera, Resultados, palco, torre jefe (el texto va en HTML) |
| `sello-estrella-1/2/3.svg` | 96×96 | Resultados según estrellas |
| `tramo-facil/medio/dificil/experto/maestro.svg` | 48×48 (44 px; 24 en el mapa) | Tarjeta y mapa. Forma propia (círculo, cuadrado, triángulo, rombo, estrella de 8 puntas) y puntos: puestos, con los ujieres en negro |
| `emblema-jefe-1..5.svg` | 96×96 | Torre jefe: Chispita, Don Pausa, Lola, Terco y Bombo |
| `fondo-estadio-noche.svg` | 1200×800 (cover) | Fondo decorativo |

Íconos sueltos reutilizados de `design/ui-kit/icons/`: ficha, estrella, candado, check, cerrar.

## Animaciones (duración · con reducir movimiento)
| Animación | Dónde | Duración | Reducir movimiento |
|---|---|---|---|
| `sp-sentar` | Puesto libre recién elegido | 220 ms | Fundido 120 ms |
| `sp-ujier` | Puesto del ujier (sacudida corta) | 320 ms | Sin animación |
| `sp-foco` | Puesto con foco | 1600 ms en bucle | Sin animación |
| `sp-globo-entra` | Globo de Gumersindo | 480 ms | Fundido 120 ms |
| `sp-pancarta` / `sp-sello` | Pancarta y sello de estrellas | 480 ms (sello con retraso 150 ms) | Fundido 120 ms |
| `pop` | Cifra "Si cobras ahora" | 220 ms | Fundido 120 ms |
| `sp-brilla` / `sp-chispa` | Palco y chispas al llegar | 1600 ms en bucle (< 3 destellos/s) | Sin animación; `reducir-destellos` también las quita |
| `latido` | Cobrar en la bandera y torre abierta del mapa | 1600 ms en bucle | Sin animación |
| `sp-hoja-entra` | Panel ℹ Probabilidades | 220 ms | Fundido 120 ms |

Se respeta `prefers-reduced-motion` y las clases `html.reducir-movimiento` y `html.reducir-destellos` (ajustes de la app).

## Decisiones reflejadas (D-31 y D-32)
Gumersindo es ujier y guía de la práctica (frases en primera persona, como texto); aviso fijo "En la práctica, tus 2 primeros pisos siempre están libres."; práctica con "fichas de práctica" que no se pagan; meta asegurada y estrellas que se quedan; 2 datos en juego y sin saldo durante la ronda; palco con trofeo sin cifra (cifra y tope solo en ℹ); léxico "ujier" y "ronda"; desbloqueo por torre superada (el candado del mapa dice "Supera la torre anterior", sin total de estrellas).

## Pendiente de decisión del Director
- **Práctica sin módulo:** `towers-practice.js` aún no existe; `cifras.mjs` define la práctica (8 pisos, 4 puestos, 1 ujier, bandera en el piso 2) como constante y usa `towersPayout(20, piso, 4, 1)`.
- **Palco alcanzado:** muestra las fichas cobradas (193 en el ejemplo) porque es el resultado de la ronda; el palco dibujado en la torre no lleva cifra.
- **Mapa y estadios:** la maqueta sigue D-32 (sin total de estrellas para abrir estadio). La nota de diseño todavía menciona un candado con estrellas faltantes.
- **Torre jefe 5 (Cachicamos):** la mascota Bombo ocupa el emblema de "El Palco de las Estrellas"; el universo no dice qué mascota cuida esa torre.
