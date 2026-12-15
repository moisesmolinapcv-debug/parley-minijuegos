# Derby de Jonrones: implementation

**Updated:** 2026-12-15 · [Design](design.md) · [Testing](testing.md)

## Approach
Motor puro determinista de timing y distancia en `src/rules/derby.js` combinado con un renderer Canvas 2D ligero sin Phaser (`src/app/games/derby-de-jonrones/renderer.js`), siguiendo la decisión `D-35`/`D-36` y la calibración `D-37`/`D-39`.

## Code map
| File / module | Role in this feature |
|---|---|
| `src/rules/derby.js` | `OUTS_PER_ROUND` (`4`), `PITCH_TYPES`, `swingOutcome`, `showSweetSpotFlash`, `flightTimeMs` |
| `src/rules/derby-practice.js` | Práctica guiada (3 lanzamientos lentos con Gumersindo, sin fichas/outs) |
| `src/rules/derby-result.js` | Liquidación, tope `2,0 × entrada` y apertura directa de sobres |
| `src/rules/derby-players.js` | Catálogo de 30 lanzadores ficticios y frases |
| `src/rules/levels.js` | `DERBY_LEVELS` (`76→44 ms`, mix N3/N8/N15/N18, `envelopeScore`) |
| `src/app/games/derby-de-jonrones/logic.js` | Máquina de estados de ronda, replay y cosméticos equipados |
| `src/app/games/derby-de-jonrones/renderer.js` | Escena Canvas 2D, anillo de timing y render de cosméticos (`DERBY_COSMETICS`) |
| `src/app/games/derby-de-jonrones/sfx.js` | Audio WebAudio vía `src/app/audio/synth.js` (`BUG-17` crowd loop) |
| `src/app/games/derby-de-jonrones/index.js` | HUD, tarjeta de lanzador, modal ℹ Probabilidades (`Repertorio publicado`), mapa y resultados |
| `src/app/games/derby-de-jonrones/ddj.css` | Layout de canvas y ajuste de `.ddj-tabla-mix` en `320×568` (`game-shell.css`) |

## Data and config
- **Config constants:** `OUTS_PER_ROUND = 4` (`src/rules/derby.js`), `DERBY_LEVELS` (`src/rules/levels.js`), `ECONOMY.derbyMaxPayoutMultiple = 2`, `DERBY_COSMETICS` (`src/rules/economy.js`).
- **Persistence:** registro en `safeStorage` con semilla y secuencias de swings; resultados y últimas 10 rondas verificables registrados en plataforma.

## Deviations from design
- Ninguna respecto a la versión vigente de `design.md` (`D-37` y `D-39` aplicados).

## History
- 2026-12-15: documentada la implementación vigente (`D-37`, `D-39`, `D-40`).
