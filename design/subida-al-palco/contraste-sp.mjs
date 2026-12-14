// contraste-sp.mjs — Contraste WCAG 2.x de la maqueta y el arte de Subida al Palco (D2-Arte).
// Uso: node design/subida-al-palco/contraste-sp.mjs  → imprime la tabla y escribe CONTRASTE.md. Sale con 1 si hay fallos.
// Mínimos: texto 4,5:1 · elementos gráficos clave 3:1 (WCAG 1.4.11). Fondos semitransparentes compuestos. Misma fórmula que Zona de Strike.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const P = {
  rojo: '#E22426', rojoSombra: '#970A0B', amarillo: '#F5E525', noche: '#00082C', profundo: '#010A30', electrico: '#2954C6', header: '#244093',
  verde: '#53CC55', blanco: '#FFFFFF', negro: '#020100', panelAlto: '#0D1F63', suave: '#B9C6EE', rojoTexto: '#FF6B6D', verdeTexto: '#6FE071',
  desFondo: '#2A3358', desTexto: '#AEB6D0',
};
const h2r = (h) => h.replace('#', '').match(/../g).map((x) => parseInt(x, 16));
const r2h = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
const mezcla = (fg, a, bg) => { const f = h2r(fg), b = h2r(bg); return r2h(f.map((v, i) => v * a + b[i] * (1 - a))); };
const lum = (h) => { const c = h2r(h).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// filter: grayscale(1) brightness(b) de la estrella amarilla (estrellas vacías)
const grisApagado = (hex, b) => { const l = h2r(hex); const g = (0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]) * b; return r2h([g, g, g]); };
const F = { infoBtn: mezcla(P.profundo, 0.7, P.panelAlto), torre: '#071552', torreBaja: '#020B36', amarilloOscuro: '#D9C70E', verdeClaro: '#7FE081', cobrarSec: mezcla('#010A30', 0.85, '#031247') };

// [tipo, uso, color, fondo]
const filas = [
  ['texto', 'Barra de la maqueta: actual negro / amarillo', P.negro, P.amarillo],
  ['texto', 'HUD: subtítulo texto suave / azul noche', P.suave, '#031247'],
  ['texto', 'HUD: "Probabilidades" blanco / fantasma', P.blanco, F.infoBtn],
  ['texto', 'HUD: "i" azul noche / círculo blanco', P.noche, P.blanco],
  ['texto', 'Saldo (chip) amarillo / azul profundo', P.amarillo, P.profundo],
  ['texto', 'Globo: paso azul header / blanco', P.header, P.blanco],
  ['texto', 'Globo: frase azul noche / blanco', P.noche, P.blanco],
  ['texto', 'Aviso fijo de la práctica blanco / azul noche', P.blanco, P.noche],
  ['texto', 'Aviso de bandera: "¡Torre superada!" verde texto / azul profundo', P.verdeTexto, P.profundo],
  ['texto', 'Aviso de bandera: frase blanco / azul profundo', P.blanco, P.profundo],
  ['texto', 'Número de piso blanco / piso tenue', P.blanco, '#030C38'],
  ['texto', 'Número de piso blanco / piso encendido', P.blanco, '#0D1F63'],
  ['texto', '"Si cobras ahora" texto suave / panel', P.suave, P.panelAlto],
  ['texto', 'Cifra de fichas amarillo / panel', P.amarillo, P.panelAlto],
  ['texto', '"fichas", "Piso 1 de 2" blanco / panel', P.blanco, P.panelAlto],
  ['texto', '"Siguiente estrella:" texto suave / panel', P.suave, P.panelAlto],
  ['texto', 'Nota de práctica texto suave / panel', P.suave, P.panelAlto],
  ['texto', 'Elige un puesto (vacío) texto suave / panel', P.suave, P.panelAlto],
  ['texto', 'Cobrar (principal): azul noche / amarillo', P.noche, P.amarillo],
  ['texto', 'Cobrar (principal): azul noche / amarillo oscuro del degradado', P.noche, F.amarilloOscuro],
  ['texto', 'Cobrar (secundario): blanco / azul profundo', P.blanco, F.cobrarSec],
  ['texto', 'Cobrar deshabilitado (exento, se mide igual)', P.desTexto, P.desFondo],
  ['texto', 'Seguir subiendo: blanco / fantasma', P.blanco, F.infoBtn],
  ['texto', "Siguiente torre / ¡Pa' arriba!: blanco / rojo sombra (parte baja)", P.blanco, P.rojoSombra],
  ['texto', 'Revancha: blanco / azul claro del degradado #3D6BE0', P.blanco, '#3D6BE0'],
  ['grande', 'Pancarta: blanco (contorno negro) / rojo', P.blanco, P.rojo],
  ['grande', 'Pancarta: blanco / rojo oscuro del degradado #B3141A', P.blanco, '#B3141A'],
  ['texto', 'Resumen: "Torre superada" verde texto / panel', P.verdeTexto, P.panelAlto],
  ['texto', 'Resumen: fichas perdidas rojo texto / panel', P.rojoTexto, P.panelAlto],
  ['texto', 'Resultados: "Estrellas nuevas" texto suave / panel', P.suave, P.panelAlto],
  ['texto', 'Tarjeta: estadio texto suave / panel', P.suave, P.panelAlto],
  ['texto', 'Tarjeta: "Torre jefe:" amarillo / panel', P.amarillo, P.panelAlto],
  ['texto', 'Tarjeta: "¡Nuevo tramo!" blanco / rojo', P.blanco, P.rojo],
  ['texto', 'Panel ℹ: etiqueta texto suave / recuadro azul noche', P.suave, P.noche],
  ['texto', 'Panel ℹ: cifra amarillo / recuadro azul noche', P.amarillo, P.noche],
  ['texto', 'Panel ℹ: tabla encabezado texto suave / panel', P.suave, P.panelAlto],
  ['texto', 'Panel ℹ: fila actual blanco / azul noche', P.blanco, P.noche],
  ['texto', 'Mapa: número negro / torre superada (verde claro)', P.negro, F.verdeClaro],
  ['texto', 'Mapa: número negro / torre abierta (amarillo)', P.negro, P.amarillo],
  ['texto', 'Mapa: "¡Juega!" amarillo / panel', P.amarillo, P.panelAlto],
  ['texto', 'Mapa: número de torre con candado, texto suave / panel', P.suave, P.panelAlto],
  ['texto', 'Mapa: insignia del jefe blanco / negro', P.blanco, P.negro],
  ['texto', 'Mapa: leyenda texto suave / azul profundo', P.suave, P.profundo],
  ['texto', 'Mapa: aviso de estadio cerrado texto suave / panel', P.suave, P.panelAlto],
  // ---- Arte: elementos gráficos clave (≥ 3:1)
  ['grafico', 'Puesto tapado: borde de luz #9DB8FF / fondo de la torre', '#9DB8FF', F.torreBaja],
  ['grafico', 'Puesto tapado: cuerpo #3D6BE0 / fondo de la torre', '#3D6BE0', F.torre],
  ['grafico', 'Puesto tapado: asiento blanco / cuerpo #3D6BE0', P.blanco, '#3D6BE0'],
  ['grafico', 'Puesto activo: anillo amarillo / fondo de la torre', P.amarillo, F.torre],
  ['grafico', 'Puesto libre elegido: anillo verde / fondo #06213A', P.verde, '#06213A'],
  ['grafico', 'Puesto libre elegido: ✓ azul noche / verde', P.noche, P.verde],
  ['grafico', 'Puesto libre elegido: gorra roja / respaldo azul #0D1F63', P.rojo, '#0D1F63'],
  ['grafico', 'Ujier: palabra blanca / rojo oscuro #B3141A', P.blanco, '#B3141A'],
  ['grafico', 'Ujier: cuerpo rojo / fondo de la torre', P.rojo, F.torre],
  ['grafico', 'Revelado libre: asiento gris #AEB6D0 / #010A30', P.desTexto, P.profundo],
  ['grafico', 'Revelado ujier: contorno #FF6B6D / #010A30', P.rojoTexto, P.profundo],
  ['grafico', 'Revelado: borde punteado #6E7BAA / fondo de la torre', '#6E7BAA', F.torreBaja],
  ['grafico', 'Piso encendido: luz amarilla / base #0D1F63', P.amarillo, P.panelAlto],
  ['grafico', 'Bandera: blanco / fondo de la torre', P.blanco, F.torreBaja],
  ['grafico', 'Marca de estrella: estrellas azul noche / amarillo', P.noche, P.amarillo],
  ['grafico', 'Palco: trofeo amarillo / interior #1B3AA0', P.amarillo, '#1B3AA0'],
  ['grafico', 'Palco: toldo rojo / fondo de la torre', P.rojo, F.torre],
  ['grafico', 'Sello: estrellas amarillas / centro azul noche', P.amarillo, P.noche],
  ['grafico', 'Sello: dentado rojo / panel', P.rojo, P.panelAlto],
  ['grafico', 'Tramo Fácil: círculo verde / panel', P.verde, P.panelAlto],
  ['grafico', 'Tramo Medio: cuadrado azul #5A86F5 / panel', '#5A86F5', P.panelAlto],
  ['grafico', 'Tramo Difícil: triángulo amarillo / panel', P.amarillo, P.panelAlto],
  ['grafico', 'Tramo Experto: rombo rojo / panel', P.rojo, P.panelAlto],
  ['grafico', 'Tramo Maestro: estrella lila #B497E0 / panel', '#B497E0', P.panelAlto],
  ['grafico', 'Tramo: contorno negro de los puntos / círculo verde', P.negro, P.verde],
  ['grafico', 'Gumersindo: cara #C68A5E / insignia azul oscuro #14287A', '#C68A5E', '#14287A'],
  ['grafico', 'Emblema: aro amarillo / panel', P.amarillo, P.panelAlto],
  ['grafico', 'Miniatura: piso superado verde / panel', P.verde, P.panelAlto],
  ['grafico', 'Miniatura: piso actual amarillo / panel', P.amarillo, P.panelAlto],
  ['grafico', 'Miniatura: piso futuro, borde #8FA2D9 / panel', '#8FA2D9', P.panelAlto],
  ['grafico', 'Barra de altura: borde interior #8FA2D9 / azul noche', '#8FA2D9', P.noche],
  ['grafico', 'Estrella vacía (gris apagado) / panel', grisApagado(P.amarillo, 0.75), P.panelAlto],
];
const exigido = (t) => (t === 'texto' ? 4.5 : 3);
const fmt = (r) => r.toFixed(2).replace('.', ',');
let fallos = 0;
const lineas = filas.map(([tipo, uso, fg, bg]) => { const r = ratio(fg, bg); const ok = r >= exigido(tipo); if (!ok) fallos++; return { tipo, uso, fg, bg, r, estado: ok ? 'OK' : 'FALLA' }; });
const md = [
  '# CONTRASTE WCAG — Subida al Palco (maqueta de producción y arte)', '',
  'Generado por `node design/subida-al-palco/contraste-sp.mjs`. Mínimos: **4,5:1** texto · **3:1** texto grande y elementos gráficos clave (WCAG 1.4.3 y 1.4.11).',
  'Los paneles usan `--grad-panel`; se mide siempre contra su parte más clara (#0D1F63).', '',
  '| # | Tipo | Uso | Color | Fondo | Contraste | Exigido | Estado |', '|---|---|---|---|---|---|---|---|',
  ...lineas.map((l, i) => `| ${i + 1} | ${l.tipo} | ${l.uso} | \`${l.fg}\` | \`${l.bg}\` | **${fmt(l.r)}:1** | ${exigido(l.tipo)}:1 | ${l.estado} |`), '',
  `**Resultado:** ${lineas.length} combinaciones (${lineas.filter((l) => l.tipo !== 'grafico').length} de texto, ${lineas.filter((l) => l.tipo === 'grafico').length} gráficas), ${fallos} fallos.`, '',
  '### Notas',
  '- Ningún texto va sobre el fondo ilustrado: todo está en un panel, un botón, una píldora o lleva contorno negro.',
  '- Los puestos no dependen del color: tapado (asiento plegado), libre (personaje sentado y ✓), ujier (figura con linterna y la palabra UJIER), revelados (borde punteado y figura en contorno).',
  '- Los tramos se distinguen por forma (círculo, cuadrado, triángulo, rombo, estrella de 8 puntas) y por sus puntos (puestos y ujieres).',
].join('\n');
writeFileSync(join(dirname(fileURLToPath(import.meta.url)), 'CONTRASTE.md'), md + '\n', 'utf8');
console.table(lineas.filter((l) => l.estado !== 'OK').map((l) => ({ tipo: l.tipo, uso: l.uso.slice(0, 62), ratio: fmt(l.r), estado: l.estado })));
console.log(`\n${lineas.length} combinaciones · ${fallos} fallos`);
process.exit(fallos ? 1 : 0);
