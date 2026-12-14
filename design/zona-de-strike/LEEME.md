# Zona de Strike · paquete de arte y maqueta (D2-Arte)

Maqueta: `index.html` + `zona-de-strike.css` (abrir con servidor estático; navegación por `#a`, `#b`... en la barra superior).
Cifras: `cifras.mjs` (importa `src/rules/`, nada escrito a mano). Arte: `arte/` (17 SVG, 23 KB en total, meta < 80 KB).
Comprobaciones: `node design/zona-de-strike/contraste-zds.mjs` (69 combinaciones, 0 fallos), `node design/verificar-recursos.mjs`, `node design/zona-de-strike/capturar.mjs` (27 capturas en `capturas/`).

## Pantallas de la maqueta
| Id | Pantalla |
|---|---|
| a, a2 | Práctica, pasos 1 y 2 |
| b | Práctica, paso 3 (meta, COBRAR). "fichas de práctica" (aprobado, D-29) |
| b2 | Fin de la práctica: "¡Al Nivel 1!" principal, "Repetir práctica" secundario |
| c | Ronda normal: 2 datos, sin saldo |
| g | Panel "ℹ Probabilidades" (único lugar con "×", "%" y decimales) |
| d | Meta alcanzada: "¡Nivel superado! Cobra tus fichas o sigue por la estrella." |
| e | Ponche tras la meta: nivel y estrellas conservados, fichas perdidas |
| f | Resultados: "Siguiente nivel" principal |
| h | Mapa de 30 niveles por tramos |
| i1, i2 | Lobby de primera visita y "¡Nuevo! Misiones" |

(Las letras de la maqueta no siguen el orden del encargo; la tabla da la equivalencia.)

## Arte por estado
| Archivo (`arte/`) | Tamaño (viewBox) | Estado donde va |
|---|---|---|
| `casilla-tapada.svg` | 64×64 (casilla 56–64 px en pantalla) | Casilla sin tocar |
| `casilla-tapada-activa.svg` | 64×64 | Hover, foco de teclado, casilla sugerida |
| `casilla-pelota.svg` | 64×64 | Pelota recién destapada |
| `casilla-ponche.svg` | 64×64 | Ponche que terminó la ronda |
| `casilla-pelota-revelada.svg` | 64×64 | Fin de ronda: pelotas que no se tocaron |
| `casilla-ponche-revelado.svg` | 64×64 | Fin de ronda: dónde estaban los ponches |
| `meta-pelota-vacia.svg` / `meta-pelota-llena.svg` | 40×40 (28–38 px) | Barra de meta ("2 de 3") |
| `gumersindo-neutral.svg` | 120×120 (68 px móvil, 96 escritorio) | Indicación inicial (práctica paso 1) |
| `gumersindo-contento.svg` | 120×120 | Pasos 2 y 3, meta, resultados |
| `gumersindo-ay.svg` | 120×120 | Ponche (sin dramatismo) |
| `pancarta-nivel-superado.svg` | 320×104 | Meta alcanzada y Resultados con nivel superado |
| `sello-estrella-1/2/3.svg` | 96×96 (96 px) | Resultados, según estrellas ganadas |
| `ficha-particula.svg` | 24×24 (26 px) | Fichas que vuelan al saldo al cobrar |
| `fondo-diamante.svg` | 1200×800 (cover) | Fondo de las pantallas de juego |

## Animaciones (duración · con reducir movimiento)
| Animación | Dónde | Duración | Reducir movimiento |
|---|---|---|---|
| `zs-voltear` | Casilla recién destapada | 260 ms | Fundido 120 ms |
| `sacudir` | Casilla de ponche | 320 ms | Fundido 120 ms |
| `zs-revelar` | Fin de ronda, casillas reveladas | 220 ms | Sin cambio (solo opacidad) |
| `zs-llenar` | Pelota nueva de la barra de meta | 220 ms | Fundido 120 ms |
| `zs-globo-entra` | Globo de Gumersindo | 480 ms | Fundido 120 ms |
| `zs-pancarta-entra` | Pancarta "¡Nivel superado!" | 480 ms | Fundido 120 ms |
| `zs-sello` | Sello de estrellas | 480 ms, retraso 150 ms | Fundido 120 ms |
| `pop` | Cifra "Si cobras ahora" y saldo | 220 ms | Fundido 120 ms |
| `zs-hoja-entra` | Panel Probabilidades | 220 ms | Fundido 120 ms |
| Vuelo de fichas | Cobrar (JS, 10 partículas) | 650 ms por ficha, desfase 35 ms | Sin vuelo: el saldo solo cambia |
| `latido` | Botón COBRAR | 1600 ms en bucle (< 3 destellos/s) | Sin animación |

Se respeta `prefers-reduced-motion` y la clase `html.reducir-movimiento` (ajuste de la app).

## Tokens de color (`design/ui-kit/tokens.css`)
Rojo `#E22426` / sombra `#970A0B` · amarillo `#F5E525` · azul noche `#00082C` · azul profundo `#010A30` · azul eléctrico `#2954C6` · azul header `#244093` · verde CTA `#53CC55` · verde texto `#6FE071` · texto suave `#B9C6EE` · contorno `#020100`.
Botón principal de cobro: `--grad-amarillo`; "Siguiente nivel": `--grad-rojo`; "Revancha": `--grad-azul`; paneles: `--grad-panel`.

## Provisional / pendiente de decisión
- **"fichas de práctica"** (nombre de la cifra en práctica): aprobado por el Director (D-29).
- **"trampa"** aparece en `design/mockups/subida-al-palco.html` y el léxico la prohíbe. No se tocó; pendiente de decisión.
