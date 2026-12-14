// contraste-zds.mjs — Contraste WCAG 2.x de la maqueta y el arte de Zona de Strike (D2-Arte/UX).
// Uso: node design/zona-de-strike/contraste-zds.mjs  → imprime la tabla y escribe design/zona-de-strike/CONTRASTE.md
// Mínimos: texto 4,5:1 (grande 3:1) · elementos gráficos clave e íconos 3:1 (WCAG 1.4.11).
// Misma fórmula que design/ui-kit/contraste.mjs (que no se toca). Los fondos semitransparentes se componen.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const P = {
  rojo: '#E22426', rojoSombra: '#970A0B', amarillo: '#F5E525', noche: '#00082C', profundo: '#010A30',
  electrico: '#2954C6', header: '#244093', verde: '#53CC55', blanco: '#FFFFFF', negro: '#020100',
  panelAlto: '#0D1F63', suave: '#B9C6EE', rojoTexto: '#FF6B6D', verdeTexto: '#6FE071', desFondo: '#2A3358', desTexto: '#AEB6D0',
};
const hex2rgb = (h) => h.replace('#', '').match(/../g).map((x) => parseInt(x, 16));
const rgb2hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
const mezcla = (fg, a, bg) => { const f = hex2rgb(fg), b = hex2rgb(bg); return rgb2hex(f.map((v, i) => v * a + b[i] * (1 - a))); };
const lum = (h) => { const c = hex2rgb(h).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// filter: grayscale(1) brightness(b) + opacity o (estrellas vacías del kit)
const grisApagado = (hex, b, o, bg) => { const l = hex2rgb(hex); const g = 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; return mezcla(rgb2hex([g * b, g * b, g * b]), o, bg); };

const F = {
  infoBtn: mezcla(P.profundo, 0.7, P.panelAlto), // .btn--fantasma sobre el panel (peor caso: parte alta)
  marco: '#020B36', marcoAlto: '#071552',
  verdeNodoOscuro: '#2C8A2E', verdeNodoClaro: '#7FE081',
  amarilloOscuro: '#D9C70E',
};

// [tipo ('texto'|'grande'|'grafico'), uso, color, fondo]
const filas = [
  // --- Globo de Gumersindo (burbuja blanca)
  ['texto', 'Globo: paso "Práctica · 1 de 3" (azul header) / blanco', P.header, P.blanco],
  ['texto', 'Globo: indicación (azul noche) / blanco', P.noche, P.blanco],
  ['texto', 'Globo: nota #2A3358 / blanco', '#2A3358', P.blanco],
  // --- Los dos datos (panel: parte alta #0D1F63, parte baja #010A30 → se mide la alta, la peor)
  ['texto', '"Si cobras ahora" texto suave / panel', P.suave, P.panelAlto],
  ['texto', 'Cifra de fichas amarillo / panel', P.amarillo, P.panelAlto],
  ['texto', '"fichas", "Meta", "2 de 4" blanco / panel', P.blanco, P.panelAlto],
  ['texto', '"✓ ¡Meta!" / "¡Tuya!" verde texto / panel', P.verdeTexto, P.panelAlto],
  ['texto', '"2.ª estrella: 11 pelotas" (suave y amarillo) / panel', P.suave, P.panelAlto],
  ['texto', 'Botón "Probabilidades": blanco / fantasma sobre panel', P.blanco, F.infoBtn],
  ['texto', 'Botón "Probabilidades": "i" azul noche / círculo blanco', P.noche, P.blanco],
  ['texto', 'Cobrar: azul noche / amarillo', P.noche, P.amarillo],
  ['texto', 'Cobrar: azul noche / amarillo oscuro del degradado', P.noche, F.amarilloOscuro],
  ['texto', 'Cobrar deshabilitado (exento, se mide igual)', P.desTexto, P.desFondo],
  // --- Meta alcanzada / pancarta
  ['grande', 'Pancarta: blanco (con contorno negro) / rojo', P.blanco, P.rojo],
  ['grande', 'Pancarta: blanco / rojo oscuro del degradado #B3141A', P.blanco, '#B3141A'],
  ['texto', 'Subpancarta "Cobra o sigue…": blanco / azul profundo', P.blanco, P.profundo],
  // --- Ponche tras la meta y resultados
  ['texto', 'Resumen: "Nivel 2 superado" verde texto / panel', P.verdeTexto, P.panelAlto],
  ['texto', 'Resumen: "+10" amarillo / panel', P.amarillo, P.panelAlto],
  ['texto', '"Así estaba la zona." texto suave / píldora azul noche', P.suave, P.noche],
  ['texto', 'Botón "Siguiente nivel": blanco / rojo sombra (parte baja)', P.blanco, P.rojoSombra],
  ['texto', 'Botón "Revancha": blanco / azul claro del degradado #3D6BE0', P.blanco, '#3D6BE0'],
  ['texto', 'Resultados: "38" amarillo / panel', P.amarillo, P.panelAlto],
  ['texto', 'Resultados: "La 3.ª estrella…" texto suave / panel', P.suave, P.panelAlto],
  // --- Panel de probabilidades
  ['texto', 'Probabilidades: "95,65 %" amarillo / recuadro azul noche', P.amarillo, P.noche],
  ['texto', 'Probabilidades: detalle texto suave / recuadro azul noche', P.suave, P.noche],
  ['texto', 'Probabilidades: tabla, fila actual blanco / azul noche', P.blanco, P.noche],
  ['texto', 'Probabilidades: encabezados y fórmula texto suave / panel', P.suave, P.panelAlto],
  // --- Mapa
  ['texto', 'Mapa: número negro / nivel superado (verde oscuro)', P.negro, F.verdeNodoOscuro],
  ['texto', 'Mapa: número negro / nivel superado (verde claro)', P.negro, F.verdeNodoClaro],
  ['texto', 'Mapa: número azul noche / nivel abierto (amarillo oscuro)', P.noche, F.amarilloOscuro],
  ['texto', 'Mapa: "¡Juega!" amarillo / panel', P.amarillo, P.panelAlto],
  ['texto', 'Mapa: número de nivel con candado, texto suave / panel', P.suave, P.panelAlto],
  ['texto', 'Mapa: leyenda texto suave / azul profundo', P.suave, P.profundo],
  // --- Lobby
  ['texto', 'Lobby: "¡Nuevo!" blanco / rojo', P.blanco, P.rojo],
  ['texto', 'Lobby: tarjeta ¡Nuevo! blanco / rojo sombra', P.blanco, P.rojoSombra],
  ['texto', 'Lobby: tarjeta ¡Nuevo! blanco / morado #3A0A3E', P.blanco, '#3A0A3E'],
  ['texto', 'Lobby: tarjeta ¡Nuevo! blanco / azul header', P.blanco, P.header],
  ['texto', 'Lobby: "0 estrellas" amarillo / azul noche', P.amarillo, P.noche],
  ['texto', 'Lobby: "Muy pronto" texto suave / panel', P.suave, P.panelAlto],
  ['grande', 'Lobby: "Elige tu juego" blanco / su contorno negro (sobre el fondo ilustrado)', P.blanco, P.negro],
  ['texto', 'Pie: texto suave / azul noche 92 %', P.suave, mezcla(P.noche, 0.92, '#0E3B2C')],
  ['texto', 'Barra de la maqueta: actual negro / amarillo', P.negro, P.amarillo],
  // --- ARTE: elementos gráficos clave (≥ 3:1)
  ['grafico', 'Casilla tapada: borde de luz #9DB8FF / fondo del tablero', '#9DB8FF', F.marco],
  ['grafico', 'Casilla tapada: cuerpo (#3D6BE0, centro del degradado) / fondo del tablero (parte alta)', '#3D6BE0', F.marcoAlto],
  ['grafico', 'Casilla activa: borde amarillo / contorno negro', P.amarillo, P.negro],
  ['grafico', 'Casilla activa: cuerpo #5A86F5 / fondo del tablero', '#5A86F5', F.marcoAlto],
  ['grafico', 'Anillo de foco amarillo / fondo del tablero', P.amarillo, F.marcoAlto],
  ['grafico', 'Casilla pelota: pelota blanca / fondo #06213A', P.blanco, '#06213A'],
  ['grafico', 'Casilla pelota: anillo verde / fondo del tablero', P.verde, F.marco],
  ['grafico', 'Casilla pelota: insignia ✓ azul noche / verde', P.noche, P.verde],
  ['grafico', 'Casilla ponche: K blanca / rombo rojo sombra', P.blanco, P.rojoSombra],
  ['grafico', 'Casilla ponche: cuerpo rojo / fondo del tablero', P.rojo, F.marco],
  ['grafico', 'Revelado: pelota gris #AEB6D0 / #010A30', P.desTexto, P.profundo],
  ['grafico', 'Revelado: K y rombo en contorno #FF6B6D / #010A30', P.rojoTexto, P.profundo],
  ['grafico', 'Revelado: borde punteado #6E7BAA / fondo del tablero', '#6E7BAA', F.marco],
  ['grafico', 'Meta: pelota vacía, contorno #8FA2D9 / relleno azul noche', '#8FA2D9', P.noche],
  ['grafico', 'Meta: pelota vacía, contorno #8FA2D9 / panel', '#8FA2D9', P.panelAlto],
  ['grafico', 'Meta: pelota llena, aro amarillo / panel', P.amarillo, P.panelAlto],
  ['grafico', 'Sello: estrellas amarillas / centro azul noche', P.amarillo, P.noche],
  ['grafico', 'Sello: dentado rojo / panel', P.rojo, P.panelAlto],
  ['grafico', 'Ficha (partícula): centro amarillo / borde rojo', P.amarillo, P.rojo],
  ['grafico', 'Ficha (partícula): rojo / fondo azul noche', P.rojo, P.noche],
  ['grafico', 'Gumersindo: cara #C68A5E / insignia azul oscuro #14287A', '#C68A5E', '#14287A'],
  ['grafico', 'Gumersindo: bigote #E8ECF5 / su contorno negro (separa bigote y piel)', '#E8ECF5', P.negro],
  ['grafico', 'Mapa: estrella llena / panel', P.amarillo, P.panelAlto],
  ['grafico', 'Mapa: estrella vacía (gris apagado) / panel', grisApagado(P.amarillo, 0.75, 1, P.panelAlto), P.panelAlto],
  ['grafico', 'Mapa: candado blanco / nivel cerrado #2A3358', P.blanco, P.desFondo],
  ['grafico', 'Mapa: nivel superado (verde claro) / panel', F.verdeNodoClaro, P.panelAlto],
  ['grafico', 'Mapa: nivel abierto amarillo / panel', P.amarillo, P.panelAlto],
];

const exigido = (t) => (t === 'texto' ? 4.5 : 3);
const fmt = (r) => r.toFixed(2).replace('.', ',');
let fallos = 0;
const lineas = filas.map(([tipo, uso, fg, bg]) => {
  const r = ratio(fg, bg);
  const ok = r >= exigido(tipo);
  if (!ok) fallos++;
  return { tipo, uso, fg, bg, r, estado: ok ? 'OK' : 'FALLA' };
});

const md = [
  '# CONTRASTE WCAG — Zona de Strike (maqueta de producción y arte)',
  '',
  'Generado por `node design/zona-de-strike/contraste-zds.mjs` (misma fórmula que `design/ui-kit/contraste.mjs`).',
  'Mínimos: **4,5:1** texto · **3:1** texto grande y elementos gráficos clave (WCAG 1.4.3 y 1.4.11).',
  'Los paneles usan `--grad-panel`; se mide siempre contra su parte más clara (#0D1F63), que es el peor caso para texto claro.',
  '',
  '| # | Tipo | Uso | Color | Fondo | Contraste | Exigido | Estado |',
  '|---|---|---|---|---|---|---|---|',
  ...lineas.map((l, i) => `| ${i + 1} | ${l.tipo} | ${l.uso} | \`${l.fg}\` | \`${l.bg}\` | **${fmt(l.r)}:1** | ${exigido(l.tipo)}:1 | ${l.estado} |`),
  '',
  `**Resultado:** ${lineas.length} combinaciones (${lineas.filter((l) => l.tipo !== 'grafico').length} de texto, ${lineas.filter((l) => l.tipo === 'grafico').length} gráficas), ${fallos} fallos.`,
  '',
  '### Notas',
  '- Ningún texto va directamente sobre el fondo ilustrado (diamante): todo texto está en un panel, una píldora o lleva contorno negro (como el título "Elige tu juego").',
  '- Los estados de las casillas no dependen solo del color: tapada (home plate), pelota (pelota + ✓), ponche (K en rombo), revelado (borde punteado + figura en contorno o gris).',
  '- El fondo del diamante es decorativo (exento de 1.4.11).',
].join('\n');

writeFileSync(join(dirname(fileURLToPath(import.meta.url)), 'CONTRASTE.md'), md + '\n', 'utf8');
console.table(lineas.map((l) => ({ tipo: l.tipo, uso: l.uso.slice(0, 62), ratio: fmt(l.r), estado: l.estado })));
console.log(`\n${lineas.length} combinaciones · ${fallos} fallos`);
process.exit(fallos ? 1 : 0);
