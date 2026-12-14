# CONTRASTE WCAG — Zona de Strike (maqueta de producción y arte)

Generado por `node design/zona-de-strike/contraste-zds.mjs` (misma fórmula que `design/ui-kit/contraste.mjs`).
Mínimos: **4,5:1** texto · **3:1** texto grande y elementos gráficos clave (WCAG 1.4.3 y 1.4.11).
Los paneles usan `--grad-panel`; se mide siempre contra su parte más clara (#0D1F63), que es el peor caso para texto claro.

| # | Tipo | Uso | Color | Fondo | Contraste | Exigido | Estado |
|---|---|---|---|---|---|---|---|
| 1 | texto | Globo: paso "Práctica · 1 de 3" (azul header) / blanco | `#244093` | `#FFFFFF` | **9,42:1** | 4.5:1 | OK |
| 2 | texto | Globo: indicación (azul noche) / blanco | `#00082C` | `#FFFFFF` | **19,61:1** | 4.5:1 | OK |
| 3 | texto | Globo: nota #2A3358 / blanco | `#2A3358` | `#FFFFFF` | **12,26:1** | 4.5:1 | OK |
| 4 | texto | "Si cobras ahora" texto suave / panel | `#B9C6EE` | `#0D1F63` | **8,88:1** | 4.5:1 | OK |
| 5 | texto | Cifra de fichas amarillo / panel | `#F5E525` | `#0D1F63` | **11,57:1** | 4.5:1 | OK |
| 6 | texto | "fichas", "Meta", "2 de 4" blanco / panel | `#FFFFFF` | `#0D1F63` | **15,07:1** | 4.5:1 | OK |
| 7 | texto | "✓ ¡Meta!" / "¡Tuya!" verde texto / panel | `#6FE071` | `#0D1F63` | **9,03:1** | 4.5:1 | OK |
| 8 | texto | "2.ª estrella: 11 pelotas" (suave y amarillo) / panel | `#B9C6EE` | `#0D1F63` | **8,88:1** | 4.5:1 | OK |
| 9 | texto | Botón "Probabilidades": blanco / fantasma sobre panel | `#FFFFFF` | `#05103F` | **18,22:1** | 4.5:1 | OK |
| 10 | texto | Botón "Probabilidades": "i" azul noche / círculo blanco | `#00082C` | `#FFFFFF` | **19,61:1** | 4.5:1 | OK |
| 11 | texto | Cobrar: azul noche / amarillo | `#00082C` | `#F5E525` | **15,05:1** | 4.5:1 | OK |
| 12 | texto | Cobrar: azul noche / amarillo oscuro del degradado | `#00082C` | `#D9C70E` | **11,32:1** | 4.5:1 | OK |
| 13 | texto | Cobrar deshabilitado (exento, se mide igual) | `#AEB6D0` | `#2A3358` | **6,07:1** | 4.5:1 | OK |
| 14 | grande | Pancarta: blanco (con contorno negro) / rojo | `#FFFFFF` | `#E22426` | **4,65:1** | 3:1 | OK |
| 15 | grande | Pancarta: blanco / rojo oscuro del degradado #B3141A | `#FFFFFF` | `#B3141A` | **6,93:1** | 3:1 | OK |
| 16 | texto | Subpancarta "Cobra o sigue…": blanco / azul profundo | `#FFFFFF` | `#010A30` | **19,31:1** | 4.5:1 | OK |
| 17 | texto | Resumen: "Nivel 2 superado" verde texto / panel | `#6FE071` | `#0D1F63` | **9,03:1** | 4.5:1 | OK |
| 18 | texto | Resumen: "+10" amarillo / panel | `#F5E525` | `#0D1F63` | **11,57:1** | 4.5:1 | OK |
| 19 | texto | "Así estaba la zona." texto suave / píldora azul noche | `#B9C6EE` | `#00082C` | **11,55:1** | 4.5:1 | OK |
| 20 | texto | Botón "Siguiente nivel": blanco / rojo sombra (parte baja) | `#FFFFFF` | `#970A0B` | **8,88:1** | 4.5:1 | OK |
| 21 | texto | Botón "Revancha": blanco / azul claro del degradado #3D6BE0 | `#FFFFFF` | `#3D6BE0` | **4,80:1** | 4.5:1 | OK |
| 22 | texto | Resultados: "38" amarillo / panel | `#F5E525` | `#0D1F63` | **11,57:1** | 4.5:1 | OK |
| 23 | texto | Resultados: "La 3.ª estrella…" texto suave / panel | `#B9C6EE` | `#0D1F63` | **8,88:1** | 4.5:1 | OK |
| 24 | texto | Probabilidades: "95,65 %" amarillo / recuadro azul noche | `#F5E525` | `#00082C` | **15,05:1** | 4.5:1 | OK |
| 25 | texto | Probabilidades: detalle texto suave / recuadro azul noche | `#B9C6EE` | `#00082C` | **11,55:1** | 4.5:1 | OK |
| 26 | texto | Probabilidades: tabla, fila actual blanco / azul noche | `#FFFFFF` | `#00082C` | **19,61:1** | 4.5:1 | OK |
| 27 | texto | Probabilidades: encabezados y fórmula texto suave / panel | `#B9C6EE` | `#0D1F63` | **8,88:1** | 4.5:1 | OK |
| 28 | texto | Mapa: número negro / nivel superado (verde oscuro) | `#020100` | `#2C8A2E` | **4,75:1** | 4.5:1 | OK |
| 29 | texto | Mapa: número negro / nivel superado (verde claro) | `#020100` | `#7FE081` | **12,79:1** | 4.5:1 | OK |
| 30 | texto | Mapa: número azul noche / nivel abierto (amarillo oscuro) | `#00082C` | `#D9C70E` | **11,32:1** | 4.5:1 | OK |
| 31 | texto | Mapa: "¡Juega!" amarillo / panel | `#F5E525` | `#0D1F63` | **11,57:1** | 4.5:1 | OK |
| 32 | texto | Mapa: número de nivel con candado, texto suave / panel | `#B9C6EE` | `#0D1F63` | **8,88:1** | 4.5:1 | OK |
| 33 | texto | Mapa: leyenda texto suave / azul profundo | `#B9C6EE` | `#010A30` | **11,38:1** | 4.5:1 | OK |
| 34 | texto | Lobby: "¡Nuevo!" blanco / rojo | `#FFFFFF` | `#E22426` | **4,65:1** | 4.5:1 | OK |
| 35 | texto | Lobby: tarjeta ¡Nuevo! blanco / rojo sombra | `#FFFFFF` | `#970A0B` | **8,88:1** | 4.5:1 | OK |
| 36 | texto | Lobby: tarjeta ¡Nuevo! blanco / morado #3A0A3E | `#FFFFFF` | `#3A0A3E` | **16,24:1** | 4.5:1 | OK |
| 37 | texto | Lobby: tarjeta ¡Nuevo! blanco / azul header | `#FFFFFF` | `#244093` | **9,42:1** | 4.5:1 | OK |
| 38 | texto | Lobby: "0 estrellas" amarillo / azul noche | `#F5E525` | `#00082C` | **15,05:1** | 4.5:1 | OK |
| 39 | texto | Lobby: "Muy pronto" texto suave / panel | `#B9C6EE` | `#0D1F63` | **8,88:1** | 4.5:1 | OK |
| 40 | grande | Lobby: "Elige tu juego" blanco / su contorno negro (sobre el fondo ilustrado) | `#FFFFFF` | `#020100` | **20,86:1** | 3:1 | OK |
| 41 | texto | Pie: texto suave / azul noche 92 % | `#B9C6EE` | `#010C2C` | **11,35:1** | 4.5:1 | OK |
| 42 | texto | Barra de la maqueta: actual negro / amarillo | `#020100` | `#F5E525` | **16,01:1** | 4.5:1 | OK |
| 43 | grafico | Casilla tapada: borde de luz #9DB8FF / fondo del tablero | `#9DB8FF` | `#020B36` | **9,73:1** | 3:1 | OK |
| 44 | grafico | Casilla tapada: cuerpo (#3D6BE0, centro del degradado) / fondo del tablero (parte alta) | `#3D6BE0` | `#071552` | **3,54:1** | 3:1 | OK |
| 45 | grafico | Casilla activa: borde amarillo / contorno negro | `#F5E525` | `#020100` | **16,01:1** | 3:1 | OK |
| 46 | grafico | Casilla activa: cuerpo #5A86F5 / fondo del tablero | `#5A86F5` | `#071552` | **4,98:1** | 3:1 | OK |
| 47 | grafico | Anillo de foco amarillo / fondo del tablero | `#F5E525` | `#071552` | **13,02:1** | 3:1 | OK |
| 48 | grafico | Casilla pelota: pelota blanca / fondo #06213A | `#FFFFFF` | `#06213A` | **16,32:1** | 3:1 | OK |
| 49 | grafico | Casilla pelota: anillo verde / fondo del tablero | `#53CC55` | `#020B36` | **9,18:1** | 3:1 | OK |
| 50 | grafico | Casilla pelota: insignia ✓ azul noche / verde | `#00082C` | `#53CC55` | **9,46:1** | 3:1 | OK |
| 51 | grafico | Casilla ponche: K blanca / rombo rojo sombra | `#FFFFFF` | `#970A0B` | **8,88:1** | 3:1 | OK |
| 52 | grafico | Casilla ponche: cuerpo rojo / fondo del tablero | `#E22426` | `#020B36` | **4,09:1** | 3:1 | OK |
| 53 | grafico | Revelado: pelota gris #AEB6D0 / #010A30 | `#AEB6D0` | `#010A30` | **9,57:1** | 3:1 | OK |
| 54 | grafico | Revelado: K y rombo en contorno #FF6B6D / #010A30 | `#FF6B6D` | `#010A30` | **6,97:1** | 3:1 | OK |
| 55 | grafico | Revelado: borde punteado #6E7BAA / fondo del tablero | `#6E7BAA` | `#020B36` | **4,60:1** | 3:1 | OK |
| 56 | grafico | Meta: pelota vacía, contorno #8FA2D9 / relleno azul noche | `#8FA2D9` | `#00082C` | **7,78:1** | 3:1 | OK |
| 57 | grafico | Meta: pelota vacía, contorno #8FA2D9 / panel | `#8FA2D9` | `#0D1F63` | **5,98:1** | 3:1 | OK |
| 58 | grafico | Meta: pelota llena, aro amarillo / panel | `#F5E525` | `#0D1F63` | **11,57:1** | 3:1 | OK |
| 59 | grafico | Sello: estrellas amarillas / centro azul noche | `#F5E525` | `#00082C` | **15,05:1** | 3:1 | OK |
| 60 | grafico | Sello: dentado rojo / panel | `#E22426` | `#0D1F63` | **3,24:1** | 3:1 | OK |
| 61 | grafico | Ficha (partícula): centro amarillo / borde rojo | `#F5E525` | `#E22426` | **3,57:1** | 3:1 | OK |
| 62 | grafico | Ficha (partícula): rojo / fondo azul noche | `#E22426` | `#00082C` | **4,21:1** | 3:1 | OK |
| 63 | grafico | Gumersindo: cara #C68A5E / insignia azul oscuro #14287A | `#C68A5E` | `#14287A` | **4,46:1** | 3:1 | OK |
| 64 | grafico | Gumersindo: bigote #E8ECF5 / su contorno negro (separa bigote y piel) | `#E8ECF5` | `#020100` | **17,63:1** | 3:1 | OK |
| 65 | grafico | Mapa: estrella llena / panel | `#F5E525` | `#0D1F63` | **11,57:1** | 3:1 | OK |
| 66 | grafico | Mapa: estrella vacía (gris apagado) / panel | `#A4A4A4` | `#0D1F63` | **6,05:1** | 3:1 | OK |
| 67 | grafico | Mapa: candado blanco / nivel cerrado #2A3358 | `#FFFFFF` | `#2A3358` | **12,26:1** | 3:1 | OK |
| 68 | grafico | Mapa: nivel superado (verde claro) / panel | `#7FE081` | `#0D1F63` | **9,25:1** | 3:1 | OK |
| 69 | grafico | Mapa: nivel abierto amarillo / panel | `#F5E525` | `#0D1F63` | **11,57:1** | 3:1 | OK |

**Resultado:** 69 combinaciones (42 de texto, 27 gráficas), 0 fallos.

### Notas
- Ningún texto va directamente sobre el fondo ilustrado (diamante): todo texto está en un panel, una píldora o lleva contorno negro (como el título "Elige tu juego").
- Los estados de las casillas no dependen solo del color: tapada (home plate), pelota (pelota + ✓), ponche (K en rombo), revelado (borde punteado + figura en contorno o gris).
- El fondo del diamante es decorativo (exento de 1.4.11).
