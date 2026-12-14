// generar-arte.mjs — Fuente del arte SVG de Subida al Palco (D2-Arte). Todo dibujado en código, sin descargas.
// Uso: node design/subida-al-palco/generar-arte.mjs  → reescribe src/assets/subida-al-palco/*.svg
// Los retratos neutral y contento de Gumersindo son copias EXACTAS de los de Zona de Strike (solo lectura).
// El retrato "ujier" parte del neutral y le añade el boleto y un haz de linterna más fuerte.
// Los ícono de tramo salen de TOWER_TIERS (src/rules/towers.js): puestos y ujieres no se escriben a mano.
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOWER_TIERS } from '../../src/rules/towers.js';

const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = resolve(aqui, '..', '..');
const OUT = process.argv[2] ?? join(raiz, 'src', 'assets', 'subida-al-palco');
mkdirSync(OUT, { recursive: true });
const r1 = (x) => Math.round(x * 10) / 10;
const svg = (vb, title, body, defs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"><title>${title}</title>${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>\n`;
const write = (name, s) => writeFileSync(join(OUT, name), s.replace(/\n\s*/g, '').replace(/$/, '\n'), 'utf8');
const K = '#020100';

function star(cx, cy, R, ri = R * 0.47) {
  const p = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? ri : R;
    p.push(`${r1(cx + r * Math.cos(a))},${r1(cy + r * Math.sin(a))}`);
  }
  return p.join(' ');
}
function burst(cx, cy, R, r, n) {
  const p = [];
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    const rr = i % 2 ? r : R;
    p.push(`${r1(cx + rr * Math.cos(a))},${r1(cy + rr * Math.sin(a))}`);
  }
  return p.join(' ');
}
const estrella = (cx, cy, R, sw = 2) => `<polygon points="${star(cx, cy, R)}" fill="#F5E525" stroke="${K}" stroke-width="${sw}" stroke-linejoin="round"/>`;

// Letras en trazo (caja 10×14): para escribir "UJIER" dentro del arte sin depender de fuentes.
const LETRA = {
  U: 'M1 1V9Q1 13 5 13Q9 13 9 9V1', J: 'M8 1V9Q8 13 4 13Q1 13 1 10', I: 'M5 1V13',
  E: 'M9 1H1V13H9M1 7H7', R: 'M1 13V1H5Q9 1 9 4.5Q9 8 5 8H1M5 8L9 13',
};
function palabra(txt, x, y, esc, fill, borde = K, sw = 2.6) {
  let d = '';
  [...txt].forEach((c, i) => { d += `<path transform="translate(${r1(x + i * 11 * esc)} ${y}) scale(${esc})" d="${LETRA[c]}"/>`; });
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="${borde}" stroke-width="${r1(sw * 2.1)}">${d}</g><g stroke="${fill}" stroke-width="${sw}">${d}</g></g>`;
}

// ---------- Asiento (butaca de gradería) ----------
function asiento({ abajo, relleno = '#FFFFFF', op = 0.9, trazo = '#00082C', sw = 2 }) {
  const respaldo = `<rect x="21" y="13" width="22" height="21" rx="6" fill="${relleno}" fill-opacity="${op}" stroke="${trazo}" stroke-width="${sw}"/>`;
  const cojin = abajo
    ? `<rect x="17" y="35" width="30" height="9" rx="4" fill="${relleno}" fill-opacity="${op}" stroke="${trazo}" stroke-width="${sw}"/><path d="M24 44v6M40 44v6" stroke="${trazo}" stroke-width="${sw + 1}" stroke-linecap="round"/>`
    : `<rect x="26" y="36" width="12" height="9" rx="3" fill="${relleno}" fill-opacity=".55" stroke="${trazo}" stroke-width="${sw}"/><path d="M24 45v5M40 45v5" stroke="${trazo}" stroke-opacity=".6" stroke-width="${sw + 1}" stroke-linecap="round"/>`;
  return respaldo + cojin;
}
const baldosa = (cuerpo, borde, luz, extra = '') => `<rect x="3" y="8" width="58" height="54" rx="12" fill="${K}"/>
  <rect x="3" y="2.5" width="58" height="54" rx="12" fill="${cuerpo}" stroke="${borde}" stroke-width="3"/>
  <rect x="6.5" y="6" width="51" height="47" rx="9" fill="none" stroke="${luz}" stroke-width="2"/>${extra}`;
const gradAzul = (id, a, b, c) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;

// 1) Puesto tapado
write('puesto-tapado.svg', svg('0 0 64 64', 'Puesto tapado',
  baldosa('url(#pt-a)', K, '#9DB8FF', `<path d="M11 18q0-8 9-8h12" fill="none" stroke="#FFFFFF" stroke-opacity=".6" stroke-width="3" stroke-linecap="round"/>${asiento({ abajo: false })}`),
  gradAzul('pt-a', '#5A86F5', '#3D6BE0', '#2954C6')));

// 2) Puesto activo (foco / hover): borde amarillo, cuerpo más claro y flechita de "elige"
write('puesto-activo.svg', svg('0 0 64 64', 'Puesto activo',
  baldosa('url(#pa-a)', '#F5E525', '#FFFFFF', `<path d="M11 18q0-8 9-8h12" fill="none" stroke="#FFFFFF" stroke-opacity=".8" stroke-width="3" stroke-linecap="round"/>${asiento({ abajo: false, relleno: '#FFFFFF', op: 1 })}<path d="M26 5l6-5 6 5z" fill="#F5E525" stroke="${K}" stroke-width="1.6" stroke-linejoin="round"/>`)
  .replace('stroke="#F5E525" stroke-width="3"', `stroke="${K}" stroke-width="3"`).replace('<rect x="3" y="2.5" width="58" height="54" rx="12" fill="url(#pa-a)"', '<rect x="1" y="0.5" width="62" height="58" rx="14" fill="none" stroke="#F5E525" stroke-width="3"/><rect x="3" y="2.5" width="58" height="54" rx="12" fill="url(#pa-a)"'),
  gradAzul('pa-a', '#7FA2FF', '#5A86F5', '#3D6BE0')));

// 3) Puesto libre elegido: asiento bajado, aficionado sentado, ✓ de insignia
write('puesto-libre-elegido.svg', svg('0 0 64 64', 'Puesto libre elegido (asiento con el personaje sentado)',
  baldosa('#06213A', '#53CC55', '#53CC55', `<rect x="19" y="14" width="26" height="24" rx="7" fill="#0D1F63" stroke="${K}" stroke-width="2.2"/>
  <rect x="17" y="38" width="30" height="9" rx="4" fill="#FFFFFF" stroke="${K}" stroke-width="2.2"/><path d="M24 47v5M40 47v5" stroke="${K}" stroke-width="3" stroke-linecap="round"/>
  <rect x="24" y="27" width="16" height="12" rx="4" fill="#E22426" stroke="${K}" stroke-width="2.2"/>
  <circle cx="32" cy="22" r="7" fill="#C68A5E" stroke="${K}" stroke-width="2.2"/>
  <path d="M25 21q0-9 7-9t7 9z" fill="#E22426" stroke="${K}" stroke-width="2.2" stroke-linejoin="round"/><path d="M38 20h6" stroke="${K}" stroke-width="2.6" stroke-linecap="round"/>
  <circle cx="53" cy="12" r="9.5" fill="#53CC55" stroke="${K}" stroke-width="2.4"/><path d="M48.5 12.4l3.2 3.4 5.2-6.6" fill="none" stroke="#00082C" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`)));

// 4) Puesto libre revelado (fin de ronda): contorno punteado y asiento gris
write('puesto-libre-revelado.svg', svg('0 0 64 64', 'Puesto libre revelado',
  `<rect x="4" y="4" width="56" height="56" rx="12" fill="#010A30" stroke="#6E7BAA" stroke-width="2.5" stroke-dasharray="5 4"/>${asiento({ abajo: true, relleno: '#AEB6D0', op: 0.2, trazo: '#AEB6D0', sw: 2.4 })}<path d="M45 14l3.2 3.4 5.2-6.6" fill="none" stroke="#AEB6D0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`));

// 5) Ujier que te bajó: Gumersindo con la linterna y la palabra "Ujier" (rombo rojo, como la K de Zona de Strike)
const cabezaMini = (cx, cy) => `<ellipse cx="${cx}" cy="${cy + 2}" rx="9" ry="10" fill="#C68A5E" stroke="${K}" stroke-width="2.2"/>
  <path d="M${cx - 10} ${cy - 3}q0-11 10-11t10 11z" fill="#0D1F63" stroke="${K}" stroke-width="2.2" stroke-linejoin="round"/>
  <rect x="${cx - 10}" y="${cy - 6.5}" width="20" height="3.6" fill="#F5E525" stroke="${K}" stroke-width="1.4"/>
  <circle cx="${cx - 3.6}" cy="${cy + 1.4}" r="1.5" fill="${K}"/><circle cx="${cx + 3.6}" cy="${cy + 1.4}" r="1.5" fill="${K}"/>
  <path d="M${cx - 7} ${cy + 7}q7-5 14 0-7 3-14 0z" fill="#E8ECF5" stroke="${K}" stroke-width="1.6" stroke-linejoin="round"/>`;
write('ujier-bajo.svg', svg('0 0 64 64', 'Ujier: Gumersindo con su linterna te bajó',
  `<rect x="3" y="8" width="58" height="54" rx="12" fill="${K}"/><rect x="3" y="2.5" width="58" height="54" rx="12" fill="url(#ub-a)" stroke="${K}" stroke-width="3"/>
  <path d="M46 24L63 6v28z" fill="#F5E525" fill-opacity=".75"/>
  <g transform="rotate(-35 50 30)"><rect x="46" y="26" width="8" height="15" rx="2" fill="#5E6B94" stroke="${K}" stroke-width="2"/><rect x="44.5" y="22" width="11" height="6" rx="1.5" fill="#D9E1F2" stroke="${K}" stroke-width="2"/></g>
  <circle cx="45.5" cy="38" r="4.6" fill="#C68A5E" stroke="${K}" stroke-width="1.8"/>
  ${cabezaMini(26, 20)}<path d="M13 41q2-8 13-8t13 8z" fill="#970A0B" stroke="${K}" stroke-width="2.2"/>
  ${palabra('UJIER', 6.5, 45, 0.78, '#FFFFFF', K, 2.1)}`,
  '<linearGradient id="ub-a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E22426"/><stop offset=".6" stop-color="#E22426"/><stop offset="1" stop-color="#B3141A"/></linearGradient>'));

// 6) Ujier revelado (fin de ronda): silueta en contorno rosa y la palabra, borde punteado
write('ujier-revelado.svg', svg('0 0 64 64', 'Ujier revelado (aquí estaba el ujier)',
  `<rect x="4" y="4" width="56" height="56" rx="12" fill="#010A30" stroke="#FF6B6D" stroke-width="2.5" stroke-dasharray="5 4"/>
  <path d="M39 22L58 8v30z" fill="#FF6B6D" fill-opacity=".28"/>
  <g fill="none" stroke="#FF6B6D" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><ellipse cx="28" cy="22" rx="9" ry="10"/><path d="M18 17q0-11 10-11t10 11zM14 41q2-8 14-8t14 8z"/><path d="M21 28q7-5 14 0"/></g>
  <g transform="rotate(-35 46 31)" fill="none" stroke="#FF6B6D" stroke-width="2.2" stroke-linejoin="round"><rect x="42" y="27" width="8" height="14" rx="2"/><rect x="40.5" y="23" width="11" height="6" rx="1.5"/></g>
  ${palabra('UJIER', 6.5, 45, 0.78, '#FF6B6D', '#010A30', 2.1)}`));

// 7) Pisos de gradería (banda de fondo de una fila de puestos): encendido y tenue
function piso(encendido) {
  const c = encendido
    ? { base: '#0D1F63', paso: '#1B3AA0', borde: '#3A63D8', luz: '#F5E525', post: '#5A86F5', op: 1 }
    : { base: '#030C38', paso: '#08134A', borde: '#16288A', luz: '#2A3A8A', post: '#16288A', op: 1 };
  let postes = '';
  for (let x = 12; x < 288; x += 24) postes += `<path d="M${x} 6v14"/>`;
  return svg('0 0 288 72', encendido ? 'Piso de la gradería, encendido' : 'Piso de la gradería, tenue',
    `<rect x="0" y="14" width="288" height="58" rx="10" fill="${c.base}" stroke="${K}" stroke-width="3"/>
    <rect x="0" y="58" width="288" height="14" rx="6" fill="${c.paso}" stroke="${K}" stroke-width="3"/>
    <path d="M6 15h276" stroke="${c.borde}" stroke-width="3" stroke-linecap="round"/>
    <g stroke="${c.post}" stroke-width="2.4" stroke-linecap="round" transform="translate(0 0)" opacity=".75">${postes}</g>
    <path d="M8 6h272" stroke="${c.post}" stroke-width="3" stroke-linecap="round"/>
    <path d="M16 66h256" stroke="${c.luz}" stroke-width="3" stroke-linecap="round" stroke-dasharray="${encendido ? '14 8' : '4 14'}"/>
    ${encendido ? `<ellipse cx="144" cy="40" rx="130" ry="26" fill="url(#pi-g)"/>` : ''}`,
    encendido ? '<radialGradient id="pi-g"><stop offset="0" stop-color="#F5E525" stop-opacity=".26"/><stop offset="1" stop-color="#F5E525" stop-opacity="0"/></radialGradient>' : '');
}
write('piso-encendido.svg', piso(true));
write('piso-tenue.svg', piso(false));

// 8) Bandera de meta y marcas de estrella 2 y 3
let cuad = '';
for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) cuad += `<rect x="${12 + i * 7.5}" y="${6 + j * 7.5}" width="7.5" height="7.5" fill="${(i + j) % 2 ? K : '#FFFFFF'}"/>`;
write('bandera-meta.svg', svg('0 0 48 64', 'Bandera de meta',
  `<path d="M9 60V6" stroke="${K}" stroke-width="7" stroke-linecap="round"/><path d="M9 60V6" stroke="#E8ECF5" stroke-width="3" stroke-linecap="round"/>
  <circle cx="9" cy="5" r="4.6" fill="#F5E525" stroke="${K}" stroke-width="2.2"/>
  <path d="M11 5q10-5 19 0t17 0v24q-8 5-17 0t-19 0z" fill="#FFFFFF" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>
  <clipPath id="bm-c"><path d="M11 5q10-5 19 0t17 0v24q-8 5-17 0t-19 0z"/></clipPath><g clip-path="url(#bm-c)">${cuad}</g>
  <path d="M11 5q10-5 19 0t17 0v24q-8 5-17 0t-19 0z" fill="none" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>
  <ellipse cx="9" cy="61" rx="8" ry="2.6" fill="${K}"/>`));
function marca(n) {
  const e = n === 2 ? [[17, 22], [31, 22]] : [[24, 14], [16.5, 27], [31.5, 27]];
  return svg('0 0 48 48', `Marca de la estrella ${n}`,
    `<path d="M6 4h36v26L24 44 6 30z" fill="#F5E525" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="M10 8h28v20L24 39 10 28z" fill="none" stroke="${K}" stroke-opacity=".35" stroke-width="1.6"/>${e.map(([x, y]) => `<polygon points="${star(x, y, 7)}" fill="#00082C" stroke="#00082C" stroke-width="1.4" stroke-linejoin="round"/>`).join('')}`);
}
write('marca-estrella-2.svg', marca(2));
write('marca-estrella-3.svg', marca(3));

// 9) Palco con trofeo brillando (sin cifra)
let rayos = '';
for (let i = 0; i < 9; i++) { const a = (-90 + (i - 4) * 17) * Math.PI / 180; rayos += `<path d="M144 62L${r1(144 + 150 * Math.cos(a - 0.05))} ${r1(62 + 150 * Math.sin(a - 0.05))}L${r1(144 + 150 * Math.cos(a + 0.05))} ${r1(62 + 150 * Math.sin(a + 0.05))}z"/>`; }
write('palco-trofeo.svg', svg('0 0 288 120', 'Palco con trofeo brillando',
  `<g fill="#F5E525" fill-opacity=".14">${rayos}</g><ellipse cx="144" cy="62" rx="70" ry="48" fill="url(#pc-g)"/>
  <rect x="14" y="26" width="260" height="88" rx="10" fill="#010A30" stroke="${K}" stroke-width="3"/>
  <rect x="22" y="38" width="244" height="68" rx="6" fill="#1B3AA0" fill-opacity=".55" stroke="#9DB8FF" stroke-width="2"/>
  <path d="M10 28h268l-12-22H22z" fill="#E22426" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M46 28L52 6M82 28L84 6M118 28L116 6M154 28L152 6M190 28L188 6M226 28L220 6M262 28L252 6" stroke="#FFFFFF" stroke-width="3.4"/>
  <path d="M10 28h268" stroke="#970A0B" stroke-width="5"/><path d="M10 28h268" stroke="${K}" stroke-width="2"/>
  <g stroke="${K}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">
   <path d="M118 56h-10q-4 14 10 18" fill="none" stroke-width="5"/><path d="M118 56h-10q-4 14 10 18" fill="none" stroke="#F5E525" stroke-width="2.4"/>
   <path d="M170 56h10q4 14-10 18" fill="none" stroke-width="5"/><path d="M170 56h10q4 14-10 18" fill="none" stroke="#F5E525" stroke-width="2.4"/>
   <path d="M118 50h52q0 26-14 32l-3 6h-18l-3-6q-14-6-14-32z" fill="url(#pc-t)"/>
   <rect x="128" y="88" width="32" height="8" rx="2" fill="#D9C70E"/><rect x="120" y="96" width="48" height="10" rx="3" fill="#F5E525"/></g>
  <polygon points="${star(144, 66, 11)}" fill="#E22426" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>
  <path d="M124 56q0 14 7 20" fill="none" stroke="#FFFFFF" stroke-opacity=".7" stroke-width="3" stroke-linecap="round"/>
  <polygon points="${star(88, 56, 5)}" fill="#F5E525"/><polygon points="${star(204, 52, 6)}" fill="#F5E525"/><polygon points="${star(226, 80, 4)}" fill="#FFFFFF"/><polygon points="${star(62, 78, 4)}" fill="#FFFFFF"/>`,
  '<radialGradient id="pc-g"><stop offset="0" stop-color="#F5E525" stop-opacity=".6"/><stop offset="1" stop-color="#F5E525" stop-opacity="0"/></radialGradient><linearGradient id="pc-t" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#D9C70E"/><stop offset=".4" stop-color="#FFF59A"/><stop offset="1" stop-color="#D9C70E"/></linearGradient>'));

// 10) Retratos de Gumersindo: neutral y contento = copias exactas; ujier = neutral + boleto + haz más fuerte
const zds = join(raiz, 'src', 'assets', 'zona-de-strike');
const neutral = readFileSync(join(zds, 'gumersindo-neutral.svg'), 'utf8');
writeFileSync(join(OUT, 'gumersindo-neutral.svg'), neutral, 'utf8');
writeFileSync(join(OUT, 'gumersindo-contento.svg'), readFileSync(join(zds, 'gumersindo-contento.svg'), 'utf8'), 'utf8');
let ujier = neutral.replace('Gumersindo, el acomodador (neutral)', 'Gumersindo, el ujier (con su boleto y su linterna)')
  .replace('<path d="M90 96L126 38v58z" fill="#F5E525" fill-opacity=".42"/>', '<path d="M92 98L130 22v76z" fill="#F5E525" fill-opacity=".72"/>');
const boleto = `<g transform="rotate(-12 28 99)"><rect x="12" y="88" width="32" height="20" rx="3" fill="#F5E525" stroke="${K}" stroke-width="2.5"/><path d="M30 88v20" stroke="${K}" stroke-width="2" stroke-dasharray="3 2.5"/><circle cx="21" cy="98" r="2.6" fill="${K}"/></g><circle cx="42" cy="107" r="7" fill="#C68A5E" stroke="${K}" stroke-width="2.5"/>`;
if (!ujier.includes('</g><circle cx="37" cy="64"') || ujier === neutral) throw new Error('El retrato neutral cambió: revisar el retrato del ujier');
ujier = ujier.replace('</g><circle cx="37" cy="64"', `${boleto}</g><circle cx="37" cy="64"`);
writeFileSync(join(OUT, 'gumersindo-ujier.svg'), ujier, 'utf8');

// 11) Pancarta "¡Torre superada!" (el texto va en HTML encima) y sellos de 1, 2 y 3 estrellas
write('pancarta-torre-superada.svg', svg('0 0 320 104', 'Pancarta de torre superada',
  `<path d="M4 40h42v50H4l14-25z" fill="#970A0B" stroke="${K}" stroke-width="3.5" stroke-linejoin="round"/><path d="M316 40h-42v50h42l-14-25z" fill="#970A0B" stroke="${K}" stroke-width="3.5" stroke-linejoin="round"/>
  <path d="M30 80l16 10V76zM290 80l-16 10V76z" fill="${K}"/><path d="M30 26q130-16 260 0v54q-130-16-260 0z" fill="url(#pb-a)" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M37 32q123-14 246 0M37 74q123-14 246 0" fill="none" stroke="#FFFFFF" stroke-opacity=".85" stroke-width="2"/>
  <path d="M160 20V2" stroke="${K}" stroke-width="6" stroke-linecap="round"/><path d="M160 20V2" stroke="#E8ECF5" stroke-width="2.4" stroke-linecap="round"/><path d="M161 3h18l-5 5 5 5h-18z" fill="#F5E525" stroke="${K}" stroke-width="2.2" stroke-linejoin="round"/>
  <polygon points="${star(132, 12, 6)}" fill="#F5E525" stroke="${K}" stroke-width="2" stroke-linejoin="round"/><polygon points="${star(104, 18, 4.6)}" fill="#F5E525" stroke="${K}" stroke-width="1.8" stroke-linejoin="round"/>
  <polygon points="${star(188, 12, 6)}" fill="#F5E525" stroke="${K}" stroke-width="2" stroke-linejoin="round"/><polygon points="${star(216, 18, 4.6)}" fill="#F5E525" stroke="${K}" stroke-width="1.8" stroke-linejoin="round"/>`,
  '<linearGradient id="pb-a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E22426"/><stop offset=".65" stop-color="#E22426"/><stop offset="1" stop-color="#B3141A"/></linearGradient>'));
function sello(n) {
  const pos = { 1: [[48, 52, 15]], 2: [[37, 54, 12], [59, 54, 12]], 3: [[48, 38, 11.5], [35, 59, 11.5], [61, 59, 11.5]] }[n];
  return svg('0 0 96 96', `Sello de ${n} ${n === 1 ? 'estrella' : 'estrellas'}`,
    `<polygon points="${burst(48, 48, 46, 41, 20)}" fill="#E22426" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="48" cy="48" r="34" fill="#00082C" stroke="${K}" stroke-width="3"/><circle cx="48" cy="48" r="29.5" fill="none" stroke="#F5E525" stroke-width="2.5"/>
    <path d="M42 24V13" stroke="#E8ECF5" stroke-width="2.6" stroke-linecap="round"/><path d="M43 13h10l-3 3.2 3 3.2H43z" fill="#F5E525" stroke="${K}" stroke-width="1.4" stroke-linejoin="round"/>
    ${pos.map(([x, y, R]) => estrella(x, y, R, 2.4)).join('')}`);
}
for (const n of [1, 2, 3]) write(`sello-estrella-${n}.svg`, sello(n));

// 12) Íconos de tramo: forma propia + tantos puntos como puestos (ujieres en negro). Datos de TOWER_TIERS.
const FORMA = {
  facil: { color: '#53CC55', dib: (c) => `<circle cx="24" cy="24" r="21" fill="${c}" stroke="${K}" stroke-width="3"/>`, cy: 24 },
  medio: { color: '#5A86F5', dib: (c) => `<rect x="4" y="4" width="40" height="40" rx="8" fill="${c}" stroke="${K}" stroke-width="3"/>`, cy: 24 },
  dificil: { color: '#F5E525', dib: (c) => `<path d="M24 3L46 43H2z" fill="${c}" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>`, cy: 34 },
  experto: { color: '#E22426', dib: (c) => `<path d="M24 2L46 24L24 46L2 24z" fill="${c}" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>`, cy: 24 },
  maestro: { color: '#B497E0', dib: (c) => `<polygon points="${burst(24, 24, 22, 15, 8)}" fill="${c}" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>`, cy: 24 },
};
const NOMBRE_TRAMO = { facil: 'Fácil', medio: 'Medio', dificil: 'Difícil', experto: 'Experto', maestro: 'Maestro' };
for (const [id, t] of Object.entries(TOWER_TIERS)) {
  const f = FORMA[id];
  const sep = id === 'dificil' ? 9 : 7.6;
  const x0 = 24 - ((t.width - 1) * sep) / 2;
  let puntos = '';
  for (let i = 0; i < t.width; i++) {
    const ujier = i >= t.width - t.traps;
    puntos += `<circle cx="${r1(x0 + i * sep)}" cy="${f.cy}" r="${id === 'dificil' ? 3 : 2.9}" fill="${ujier ? K : '#FFFFFF'}" stroke="${K}" stroke-width="1.3"/>`;
  }
  write(`tramo-${id}.svg`, svg('0 0 48 48', `Tramo ${NOMBRE_TRAMO[id]}: ${t.width} puestos, ${t.traps} ${t.traps === 1 ? 'ujier' : 'ujieres'} por piso`, f.dib(f.color) + puntos));
}

// 13) Emblemas de torre jefe: la mascota de cada estadio en un medallón (Universo: docs/features/universo/design.md)
const med = (id, a, b, cuerpo, titulo) => svg('0 0 96 96', titulo,
  `<circle cx="48" cy="48" r="46" fill="url(#${id}-m)" stroke="${K}" stroke-width="3"/><circle cx="48" cy="48" r="41" fill="none" stroke="#F5E525" stroke-width="2.6"/>${cuerpo}
  <polygon points="${star(48, 9, 6.5)}" fill="#F5E525" stroke="${K}" stroke-width="1.8" stroke-linejoin="round"/>`,
  `<radialGradient id="${id}-m" cx=".5" cy=".4" r=".75"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`);
const ojo = (x, y, r = 3.2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#FFFFFF" stroke="${K}" stroke-width="1.6"/><circle cx="${x + 0.6}" cy="${y + 0.4}" r="${r * 0.5}" fill="${K}"/>`;
// 1. Chispita (Cocuyos): cocuyo con casco, panza que se ilumina
write('emblema-jefe-1.svg', med('e1', '#2A3358', '#00082C', `
  <circle cx="48" cy="68" r="22" fill="#B6F03C" fill-opacity=".35"/>
  <ellipse cx="27" cy="52" rx="9" ry="16" transform="rotate(-25 27 52)" fill="#FFFFFF" fill-opacity=".55" stroke="${K}" stroke-width="2"/><ellipse cx="69" cy="52" rx="9" ry="16" transform="rotate(25 69 52)" fill="#FFFFFF" fill-opacity=".55" stroke="${K}" stroke-width="2"/>
  <ellipse cx="48" cy="69" rx="13" ry="12" fill="#F5E525" stroke="${K}" stroke-width="2.6"/><path d="M38 66h20M39 72h18" stroke="#141414" stroke-width="2.4"/>
  <ellipse cx="48" cy="52" rx="13" ry="12" fill="#B6F03C" stroke="${K}" stroke-width="2.6"/><path d="M36 50h24" stroke="#141414" stroke-width="3"/>
  <circle cx="48" cy="34" r="12.5" fill="#B6F03C" stroke="${K}" stroke-width="2.6"/>
  <path d="M35 33q0-14 13-14t13 14z" fill="#141414" stroke="${K}" stroke-width="2.4" stroke-linejoin="round"/><path d="M58 31h8l-2 4h-8z" fill="#141414" stroke="${K}" stroke-width="2" stroke-linejoin="round"/><path d="M42 24q6-4 12 0" stroke="#B6F03C" stroke-width="2.4" fill="none" stroke-linecap="round"/>
  <path d="M44 20q-4-8-9-8M52 20q4-8 9-8" fill="none" stroke="${K}" stroke-width="2.4" stroke-linecap="round"/><circle cx="35" cy="12" r="2.8" fill="#F5E525" stroke="${K}" stroke-width="1.6"/><circle cx="61" cy="12" r="2.8" fill="#F5E525" stroke="${K}" stroke-width="1.6"/>
  ${ojo(43, 38, 3)}${ojo(53, 38, 3)}<path d="M44 44q4 3 8 0" fill="none" stroke="${K}" stroke-width="2" stroke-linecap="round"/>`, 'Emblema de la Torre de Chispita (Cocuyos)'));
// 2. Don Pausa (Morrocoyes): morrocoy con lentes de sol y cholas
write('emblema-jefe-2.svg', med('e2', '#7E8B3A', '#3C4616', `
  <path d="M20 62q0-30 28-30t28 30z" fill="#5E6B26" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M28 62q2-18 20-22 18 4 20 22M48 40v22M34 50l14 6 14-6" fill="none" stroke="#F3EBD0" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="18" y="60" width="60" height="8" rx="4" fill="#F3EBD0" stroke="${K}" stroke-width="2.6"/>
  <ellipse cx="48" cy="69" rx="12" ry="11" fill="#8A9A3A" stroke="${K}" stroke-width="2.6"/>
  <path d="M36 66h24" stroke="${K}" stroke-width="3"/><rect x="36" y="63" width="10" height="7" rx="3" fill="${K}"/><rect x="50" y="63" width="10" height="7" rx="3" fill="${K}"/><path d="M38 65h3M52 65h3" stroke="#9DB8FF" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M44 75q4 2.5 8 0" fill="none" stroke="${K}" stroke-width="2" stroke-linecap="round"/>
  <rect x="26" y="78" width="14" height="6" rx="3" fill="#F3EBD0" stroke="${K}" stroke-width="2.2"/><rect x="56" y="78" width="14" height="6" rx="3" fill="#F3EBD0" stroke="${K}" stroke-width="2.2"/>
  <path d="M68 28l3-5M73 33l5-3" stroke="#F5E525" stroke-width="2.6" stroke-linecap="round"/>`, 'Emblema de El Mirador de Don Pausa (Morrocoyes)'));
// 3. Lola (Guacamayas): guacamaya que canta
write('emblema-jefe-3.svg', med('e3', '#3FD0C8', '#0E6A66', `
  <path d="M30 24q-6-10 2-14 2 9 8 10zM38 20q-2-12 8-14 0 10 4 14z" fill="#FF7A5C" stroke="${K}" stroke-width="2.2" stroke-linejoin="round"/>
  <circle cx="44" cy="46" r="23" fill="#1FB5AD" stroke="${K}" stroke-width="3"/>
  <ellipse cx="46" cy="49" rx="13" ry="11" fill="#F3EBD0" stroke="${K}" stroke-width="2.2"/><path d="M38 46h8M40 52h8" stroke="${K}" stroke-opacity=".5" stroke-width="1.6"/>
  <path d="M58 36q14 0 17 12 1 8-6 13-3-6-11-6l-6-4z" fill="#F3EBD0" stroke="${K}" stroke-width="2.8" stroke-linejoin="round"/><path d="M64 56q5-1 10 0 2-4-2-7z" fill="#E22426" stroke="${K}" stroke-width="2.2" stroke-linejoin="round"/>
  ${ojo(48, 40, 4.4)}
  <ellipse cx="40" cy="44" rx="4.6" ry="3.2" fill="#FF7A5C"/>
  <path d="M82 24v-12l8-2v11" fill="none" stroke="#F5E525" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="80" cy="25" rx="3.6" ry="2.7" fill="#F5E525" stroke="${K}" stroke-width="1.4"/><ellipse cx="88" cy="22" rx="3.6" ry="2.7" fill="#F5E525" stroke="${K}" stroke-width="1.4"/>
  <path d="M30 82q14 8 28 0" fill="#1FB5AD" stroke="${K}" stroke-width="2.6"/>`, 'Emblema de La Percha de Lola (Guacamayas)'));
// 4. Terco (Báquiros): báquiro con ruana
write('emblema-jefe-4.svg', med('e4', '#6B7885', '#2B333B', `
  <path d="M24 64q4-12 24-12t24 12l6 22H18z" fill="#8FE3C0" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M26 72h44M24 80h48" stroke="#4A5560" stroke-width="3"/><path d="M40 58l8 12 8-12" fill="none" stroke="${K}" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M28 30l-4-14 14 6zM68 30l4-14-14 6z" fill="#4A5560" stroke="${K}" stroke-width="2.6" stroke-linejoin="round"/>
  <ellipse cx="48" cy="44" rx="21" ry="19" fill="#4A5560" stroke="${K}" stroke-width="3"/>
  <path d="M30 56q18 8 36 0" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/><path d="M30 56q18 8 36 0" fill="none" stroke="${K}" stroke-opacity=".5" stroke-width="1.2"/>
  <ellipse cx="48" cy="50" rx="11" ry="8" fill="#2B333B" stroke="${K}" stroke-width="2.4"/><circle cx="44" cy="50" r="2" fill="#8FE3C0"/><circle cx="52" cy="50" r="2" fill="#8FE3C0"/>
  <path d="M38 55l-2 6M58 55l2 6" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>${ojo(39, 38, 3.2)}${ojo(57, 38, 3.2)}
  <path d="M34 31l8 2M62 31l-8 2" stroke="${K}" stroke-width="2.6" stroke-linecap="round"/>`, 'Emblema de El Refugio de Terco (Báquiros)'));
// 5. Bombo (Cachicamos): cachicamo con megáfono
write('emblema-jefe-5.svg', med('e5', '#A8703E', '#4A2A12', `
  <path d="M16 66q0-26 28-26t28 26z" fill="#7A4A24" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M20 62q24-6 48 0M24 54q20-6 40 0M30 47q14-5 28 0" fill="none" stroke="#E0A526" stroke-width="3.4" stroke-linecap="round"/>
  <path d="M14 66h60v6q0 8-8 8H22q-8 0-8-8z" fill="#E0A526" stroke="${K}" stroke-width="2.8" stroke-linejoin="round"/>
  <path d="M14 66l-8-10 4-8 12 8" fill="#7A4A24" stroke="${K}" stroke-width="2.6" stroke-linejoin="round"/>
  <ellipse cx="22" cy="60" rx="9" ry="7" fill="#C68A5E" stroke="${K}" stroke-width="2.4"/>${ojo(20, 58, 2.8)}<path d="M13 61h-5" stroke="${K}" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M72 38l10-6v24l-10-6z" fill="#E22426" stroke="${K}" stroke-width="2.6" stroke-linejoin="round"/><rect x="62" y="38" width="12" height="12" rx="2" fill="#F5E525" stroke="${K}" stroke-width="2.6"/>
  <path d="M86 36q4 8 0 16M90 32q7 12 0 24" fill="none" stroke="#F5E525" stroke-width="2.6" stroke-linecap="round"/>`, 'Emblema de El Palco de las Estrellas (Cachicamos)'));

// 14) Fondo "estadio de noche" (decorativo): cielo, gradas en silueta y torres de luces
let luces = '';
for (const x of [140, 1060]) {
  luces += `<path d="M${x} 330V560" stroke="#0D1F63" stroke-width="10"/><rect x="${x - 54}" y="236" width="108" height="94" rx="8" fill="#0D1F63" stroke="#2954C6" stroke-width="3"/>`;
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) luces += `<circle cx="${x - 36 + i * 24}" cy="${262 + j * 26}" r="7" fill="#F5E525" fill-opacity="${0.55 + ((i + j) % 2) * 0.3}"/>`;
}
write('fondo-estadio-noche.svg', svg('0 0 1200 800', 'Fondo: estadio de noche',
  `<rect width="1200" height="800" fill="url(#fn-c)"/><circle cx="140" cy="283" r="190" fill="url(#fn-l)"/><circle cx="1060" cy="283" r="190" fill="url(#fn-l)"/>${luces}
  <path d="M0 560q300-70 600-70t600 70V800H0z" fill="#010A30"/><path d="M0 610q300-60 600-60t600 60" fill="none" stroke="#1B3AA0" stroke-width="3"/><path d="M0 660q300-50 600-50t600 50" fill="none" stroke="#14287A" stroke-width="3"/><path d="M0 710q300-40 600-40t600 40" fill="none" stroke="#0D1F63" stroke-width="3"/>`,
  '<linearGradient id="fn-c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0A1A5C"/><stop offset=".5" stop-color="#031247"/><stop offset="1" stop-color="#00082C"/></linearGradient><radialGradient id="fn-l"><stop offset="0" stop-color="#F5E525" stop-opacity=".28"/><stop offset="1" stop-color="#F5E525" stop-opacity="0"/></radialGradient>'));

console.log('Arte escrito en', OUT);
