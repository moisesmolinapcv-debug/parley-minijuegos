// Calcula el contraste WCAG 2.x de cada combinación texto/fondo usada en el UI kit y las maquetas.
// Uso: node design/ui-kit/contraste.mjs   → imprime la tabla y escribe design/ui-kit/CONTRASTE.md
// Los fondos semitransparentes se componen (alpha blending) sobre el fondo real que tienen debajo.
// Los elementos con opacity < 1 se componen también (texto y fondo pierden contraste juntos).
import { writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const EQUIPOS = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'equipos.json'), 'utf8'));

const P = {
  rojo: '#E22426', rojoSombra: '#970A0B', amarillo: '#F5E525', noche: '#00082C', profundo: '#010A30',
  electrico: '#2954C6', web: '#2C5CA2', header: '#244093', verde: '#53CC55', blanco: '#FFFFFF', negro: '#020100',
  panelAlto: '#0D1F63', suave: '#B9C6EE', rojoTexto: '#FF6B6D', verdeTexto: '#6FE071',
  desFondo: '#2A3358', desTexto: '#AEB6D0',
};

const hex2rgb = (h) => h.replace('#', '').match(/../g).map((x) => parseInt(x, 16));
const rgb2hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
// fg con alpha a sobre bg (opaco)
const mezcla = (fg, a, bg) => { const f = hex2rgb(fg), b = hex2rgb(bg); return rgb2hex(f.map((v, i) => v * a + b[i] * (1 - a))); };
const lum = (h) => { const c = hex2rgb(h).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// Fondos compuestos reales
const F = {
  tarjetaMision: mezcla('#0D1F63', 0.55, P.panelAlto),
  rachaCobrado: mezcla(P.verde, 0.14, P.panelAlto),
  rachaHoy: mezcla(P.amarillo, 0.22, P.panelAlto),
  rachaCofre: mezcla(P.rojo, 0.3, P.panelAlto),
  rankingTu: mezcla(P.rojo, 0.22, P.panelAlto),
  metaOk: mezcla(P.verde, 0.15, P.panelAlto),
  pisoActual: mezcla(P.amarillo, 0.16, P.panelAlto),
  tablaActual: mezcla(P.amarillo, 0.14, P.panelAlto),
  cimaBajoTexto: mezcla(P.amarillo, 0.10, '#2A2A74'), // el glow radial vale ≈0,04 donde están el n.º y el ×; se toma 0,10 con margen
  chipFichas: '#13277A',
  etiquetaChip: mezcla(P.profundo, 0.8, P.noche),
  muroDistancia: mezcla(P.noche, 0.6, '#0E2A6B'),
  timingLados: '#18306F',
  hud: mezcla(P.noche, 0.97, P.profundo),
};
const conOpacidad = (fg, bg, op) => [mezcla(fg, op, bg), bg]; // texto de un elemento con opacity sobre su fondo

// [uso, texto, fondo, tamaño ('normal' | 'grande'), nota]
const filas = [
  ['Texto base sobre el fondo de la app', P.blanco, P.noche, 'normal'],
  ['Texto en paneles (parte baja del degradado)', P.blanco, P.profundo, 'normal'],
  ['Texto en paneles (parte alta del degradado)', P.blanco, P.panelAlto, 'normal'],
  ['Texto secundario --texto-suave / fondo', P.suave, P.noche, 'normal'],
  ['Texto secundario / panel alto', P.suave, P.panelAlto, 'normal'],
  ['Texto secundario / chip de Fichas', P.suave, F.chipFichas, 'normal'],
  ['Amarillo (premios, ×, XP) / fondo', P.amarillo, P.noche, 'normal'],
  ['Amarillo / panel alto', P.amarillo, P.panelAlto, 'normal'],
  ['Cifra de Fichas (amarillo) / chip', P.amarillo, F.chipFichas, 'normal'],
  ['Misión: texto blanco / tarjeta', P.blanco, F.tarjetaMision, 'normal'],
  ['Racha cobrada: premio --verde-texto / tinte verde', P.verdeTexto, F.rachaCobrado, 'normal'],
  ['Racha hoy: blanco / tinte amarillo', P.blanco, F.rachaHoy, 'normal'],
  ['Racha hoy: amarillo / tinte amarillo', P.amarillo, F.rachaHoy, 'normal'],
  ['Racha futura (opacity .78): texto suave', ...conOpacidad(P.suave, P.panelAlto, 0.78), 'normal'],
  ['Racha día 7 (opacity .78): blanco / tinte rojo', ...conOpacidad(P.blanco, F.rachaCofre, 0.78), 'normal'],
  ['Meta superada: verde texto / tinte verde', P.verdeTexto, F.metaOk, 'normal'],
  ['Ranking, fila "Tú": blanco / tinte rojo', P.blanco, F.rankingTu, 'normal'],
  ['Ranking, fila "Tú": Fichas amarillo / tinte rojo', P.amarillo, F.rankingTu, 'normal'],
  ['Ranking: etiqueta SIMULADO, texto suave / fila', P.suave, mezcla('#0D1F63', 0.65, P.panelAlto), 'normal'],
  ['Derby: frase del lanzador, amarillo / panel alto', P.amarillo, P.panelAlto, 'normal'],
  ['Medalla 1: negro / amarillo', P.negro, P.amarillo, 'normal'],
  ['Medalla 2: negro / plata #D9E1F2', P.negro, '#D9E1F2', 'normal'],
  ['Medalla 3: negro / bronce #F0A35E', P.negro, '#F0A35E', 'normal'],
  ['Etiqueta "Tú", "¡Nuevo!", nivel del avatar: blanco / rojo', P.blanco, P.rojo, 'normal'],
  ['Botón primario: blanco / rojo (parte alta del degradado)', P.blanco, P.rojo, 'normal'],
  ['Botón primario: blanco / rojo sombra (parte baja)', P.blanco, P.rojoSombra, 'normal'],
  ['Botón CTA: azul noche / verde CTA', P.noche, P.verde, 'normal'],
  ['Botón CTA: azul noche / verde oscuro del degradado #3BA83D', P.noche, '#3BA83D', 'normal'],
  ['Botón Cobrar: azul noche / amarillo', P.noche, P.amarillo, 'normal'],
  ['Botón Cobrar: azul noche / amarillo oscuro del degradado #D9C70E', P.noche, '#D9C70E', 'normal'],
  ['Botón Revancha: blanco / azul eléctrico', P.blanco, P.electrico, 'normal'],
  ['Botón Revancha: blanco / azul claro del degradado #3D6BE0', P.blanco, '#3D6BE0', 'normal'],
  ['Botón fantasma / chips: blanco / azul profundo 80 %', P.blanco, F.etiquetaChip, 'normal'],
  ['Botón deshabilitado (exento WCAG 1.4.3, se mide igual)', P.desTexto, P.desFondo, 'normal'],
  ['Etiqueta PREMIO DEMO: negro / amarillo', P.negro, P.amarillo, 'normal'],
  ['HUD: blanco / barra del HUD', P.blanco, F.hud, 'normal'],
  ['HUD: nivel en texto suave / barra del HUD', P.suave, F.hud, 'normal'],
  ['Piso actual: n.º y × amarillo / tinte amarillo', P.amarillo, F.pisoActual, 'normal'],
  ['Piso bloqueado (opacity .8): × amarillo', ...conOpacidad(P.amarillo, P.panelAlto, 0.8), 'normal'],
  ['Piso bloqueado (opacity .8): n.º texto suave', ...conOpacidad(P.suave, P.panelAlto, 0.8), 'normal'],
  ['Cima del palco: amarillo / fondo con glow', P.amarillo, F.cimaBajoTexto, 'normal'],
  ['Tabla de multiplicadores, fila actual: amarillo', P.amarillo, F.tablaActual, 'normal'],
  ['Tabla de multiplicadores, fila actual: blanco', P.blanco, F.tablaActual, 'normal'],
  ['Derby: distancias del muro, blanco', P.blanco, F.muroDistancia, 'normal'],
  ['Derby: medidor "Temprano/Tarde", blanco', P.blanco, F.timingLados, 'normal'],
  ['Derby: medidor "¡Ya!", negro / amarillo', P.negro, P.amarillo, 'normal'],
  ['Enlaces: amarillo / fondo', P.amarillo, P.noche, 'normal'],
  ['Rojo como texto (--rojo-texto) / fondo', P.rojoTexto, P.noche, 'normal'],
  ['Sello +18: blanco / rojo sombra', P.blanco, P.rojoSombra, 'normal'],
  ['Evento: blanco / azul header (extremo más claro del degradado)', P.blanco, P.header, 'normal'],
  ['Navegación: blanco / azul web', P.blanco, P.web, 'normal'],
  ['Texto estilo logo: relleno rojo / contorno blanco', P.rojo, P.blanco, 'grande', 'Títulos ≥ 28 px; el contorno negro lo separa del fondo'],
  ['Texto estilo logo amarillo: relleno / contorno negro', P.amarillo, P.negro, 'grande'],
  ['Contorno blanco / contorno negro (borde exterior del logo)', P.blanco, P.negro, 'grande'],
  // Equipos de la Liga Estelar: nombre escrito sobre el color principal (ver equipos.json / tokens --equipo-*)
  ...EQUIPOS.map((e) => [`Equipo ${e.nombre}: texto sobre ${e.color1[0]}`, e.texto, e.color1[1], 'normal']),
  ['NO USAR: rojo de marca como texto sobre azul noche', P.rojo, P.noche, 'normal', 'Excluido: por eso existe --rojo-texto'],
  ['NO USAR: blanco sobre verde CTA', P.blanco, P.verde, 'normal', 'Excluido: el CTA verde lleva texto azul noche'],
  ['NO USAR: blanco sobre amarillo', P.blanco, P.amarillo, 'normal', 'Excluido'],
];

const exigido = (t) => (t === 'grande' ? 3 : 4.5);
const fmt = (r) => r.toFixed(2).replace('.', ',');
let fallos = 0;
const lineas = filas.map(([uso, fg, bg, tam, nota = '']) => {
  const r = ratio(fg, bg);
  const ok = r >= exigido(tam);
  const prohibida = uso.startsWith('NO USAR');
  if (!ok && !prohibida) fallos++;
  const estado = prohibida ? (ok ? 'OK (no se usa)' : 'NO APTO · excluida') : ok ? 'OK' : 'FALLA';
  return { uso, fg, bg, tam, r, estado, nota };
});

const md = [
  '# CONTRASTE WCAG — UI kit Parley · Mini Juegos (Arte y Marca)',
  '',
  'Generado por `node design/ui-kit/contraste.mjs` (fórmula de luminancia relativa WCAG 2.x).',
  'Mínimos: **4,5:1** texto normal · **3:1** texto grande (≥ 24 px, o ≥ 18,7 px en negrita) y elementos gráficos.',
  'Los fondos semitransparentes y los elementos con `opacity` se componen sobre el fondo real que tienen debajo.',
  '',
  '| # | Uso | Texto | Fondo | Tamaño | Contraste | Exigido | Estado | Nota |',
  '|---|---|---|---|---|---|---|---|---|',
  ...lineas.map((l, i) => `| ${i + 1} | ${l.uso} | \`${l.fg}\` | \`${l.bg}\` | ${l.tam} | **${fmt(l.r)}:1** | ${exigido(l.tam)}:1 | ${l.estado} | ${l.nota} |`),
  '',
  `**Resultado:** ${lineas.length} combinaciones, ${fallos} fallos entre las combinaciones en uso.`,
  '',
  '### Notas',
  '- Íconos: los monocromos son blancos con contorno negro (21:1 entre ambos), así se leen sobre cualquier fondo de la paleta (elementos gráficos ≥ 3:1).',
  '- Los estados nunca dependen solo del color: casillas (forma + ícono + borde), racha (✓ / candado / borde grueso), medallas (sello + número), fila "Tú" (etiqueta), outs del Derby (X dentro del círculo).',
  '- El brillo superior de los botones ocupa solo el 22 % alto (por encima de la línea de texto): con brillo sobre el texto el blanco/rojo bajaría a 4,30:1, por eso se limitó.',
  '- El botón deshabilitado está exento de 1.4.3, pero igualmente supera 4,5:1.',
].join('\n');

const aqui = dirname(fileURLToPath(import.meta.url));
writeFileSync(join(aqui, 'CONTRASTE.md'), md + '\n', 'utf8');
console.table(lineas.map((l) => ({ uso: l.uso.slice(0, 58), texto: l.fg, fondo: l.bg, ratio: fmt(l.r), estado: l.estado })));
console.log(`\n${lineas.length} combinaciones · ${fallos} fallos en uso`);
process.exit(fallos ? 1 : 0);
