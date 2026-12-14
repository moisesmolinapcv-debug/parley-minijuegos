// generar-arte.mjs — Fuente del arte SVG de Zona de Strike (D2-Arte/UX). Todo dibujado a mano en código, sin descargas.
// Uso: node design/zona-de-strike/generar-arte.mjs   → reescribe design/zona-de-strike/arte/*.svg
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), 'arte');
mkdirSync(OUT, { recursive: true });
const r1 = (x) => Math.round(x * 10) / 10;
const svg = (vb, title, body, extra = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"${extra}><title>${title}</title>${body}</svg>\n`;
const write = (name, s) => writeFileSync(join(OUT, name), s.replace(/\n\s*/g, ''), 'utf8');

// Estrella de 5 puntas centrada en (cx, cy) con radio exterior R
function star(cx, cy, R, ri = R * 0.47) {
  const p = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? ri : R;
    p.push(`${r1(cx + r * Math.cos(a))},${r1(cy + r * Math.sin(a))}`);
  }
  return p.join(' ');
}
// Sello dentado de n picos
function burst(cx, cy, R, r, n) {
  const p = [];
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    const rr = i % 2 ? r : R;
    p.push(`${r1(cx + rr * Math.cos(a))},${r1(cy + rr * Math.sin(a))}`);
  }
  return p.join(' ');
}

// Pelota (del ícono del kit, 48×48) para reusar escalada
const PELOTA = `<circle cx="24" cy="24" r="20" fill="#FFFFFF" stroke="#020100" stroke-width="3"/>
<path d="M12.5 8.8Q21.5 24 12.5 39.2M35.5 8.8Q26.5 24 35.5 39.2" fill="none" stroke="#E22426" stroke-width="2.2" stroke-linecap="round"/>
<path d="M17.3 13.2l-2.6-.1-1.8 2M18.8 18l-2.6-.5-2.1 1.7M19.4 22.7l-2.5-.9-2.3 1.3M19.2 27.5l-2.3-1.3-2.5.9M18.2 32.2l-2-1.7-2.6.5M16.5 36.8l-1.8-1.9-2.6.1M35.1 15.1l-1.8-2-2.6.1M33.9 19.1l-2.1-1.7-2.6.5M33.4 23.1l-2.3-1.3-2.5.9M33.6 27.1l-2.5-.9-2.3 1.3M34.4 31l-2.6-.5-2 1.7M35.9 34.9l-2.6-.1-1.8 1.9" fill="none" stroke="#E22426" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M15 13a13 13 0 0 1 6-4" fill="none" stroke="#DCE3F5" stroke-width="2" stroke-linecap="round"/>`;
const K = 'M14.5 11h6.5v10.2L29 11h7.6l-9.3 11.6L37 37h-7.7l-6.6-10.1L21 29v8h-6.5z';

// ---------- Casillas (64×64) ----------
write('casilla-tapada.svg', svg('0 0 64 64', 'Casilla tapada', `
<defs><linearGradient id="zt-a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5A86F5"/><stop offset=".55" stop-color="#3D6BE0"/><stop offset="1" stop-color="#2954C6"/></linearGradient></defs>
<rect x="3" y="8" width="58" height="54" rx="12" fill="#020100"/>
<rect x="3" y="2.5" width="58" height="54" rx="12" fill="url(#zt-a)" stroke="#020100" stroke-width="3"/>
<rect x="6.5" y="6" width="51" height="47" rx="9" fill="none" stroke="#9DB8FF" stroke-width="2"/>
<path d="M11 18q0-8 9-8h12" fill="none" stroke="#FFFFFF" stroke-opacity=".6" stroke-width="3" stroke-linecap="round"/>
<path d="M22 21h20v11l-10 9-10-9z" fill="#FFFFFF" fill-opacity=".3" stroke="#00082C" stroke-opacity=".5" stroke-width="2" stroke-linejoin="round"/>`));

write('casilla-tapada-activa.svg', svg('0 0 64 64', 'Casilla tapada (hover o foco)', `
<defs><linearGradient id="zh-a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8CABFF"/><stop offset=".55" stop-color="#5A86F5"/><stop offset="1" stop-color="#3D6BE0"/></linearGradient></defs>
<rect x="3" y="8" width="58" height="54" rx="12" fill="#020100"/>
<rect x="3" y="1" width="58" height="54" rx="12" fill="url(#zh-a)" stroke="#020100" stroke-width="3"/>
<rect x="6.5" y="4.5" width="51" height="47" rx="9" fill="none" stroke="#F5E525" stroke-width="2.5"/>
<path d="M11 16.5q0-8 9-8h12" fill="none" stroke="#FFFFFF" stroke-opacity=".8" stroke-width="3" stroke-linecap="round"/>
<path d="M22 19.5h20v11l-10 9-10-9z" fill="#FFFFFF" fill-opacity=".6" stroke="#00082C" stroke-opacity=".6" stroke-width="2" stroke-linejoin="round"/>`));

write('casilla-pelota.svg', svg('0 0 64 64', 'Pelota', `
<defs><radialGradient id="zp-a" cx=".5" cy=".5" r=".62"><stop offset="0" stop-color="#1E6A3B"/><stop offset=".7" stop-color="#06213A"/><stop offset="1" stop-color="#010A30"/></radialGradient></defs>
<rect x="3" y="5" width="58" height="56" rx="12" fill="url(#zp-a)" stroke="#020100" stroke-width="3"/>
<rect x="6.5" y="8.5" width="51" height="49" rx="9" fill="none" stroke="#53CC55" stroke-width="2.5"/>
<path d="M9 17q0-6 7-6h32" fill="none" stroke="#000000" stroke-opacity=".45" stroke-width="4" stroke-linecap="round"/>
<g transform="translate(16.4 17.4) scale(.65)">${PELOTA}</g>
<circle cx="50" cy="49" r="8" fill="#53CC55" stroke="#020100" stroke-width="2"/>
<path d="M46.2 49.2l2.8 2.8 5-5.4" fill="none" stroke="#00082C" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`));

write('casilla-ponche.svg', svg('0 0 64 64', 'Ponche', `
<defs><radialGradient id="zk-a" cx=".5" cy=".42" r=".66"><stop offset="0" stop-color="#FF5254"/><stop offset=".6" stop-color="#E22426"/><stop offset="1" stop-color="#970A0B"/></radialGradient></defs>
<rect x="3" y="5" width="58" height="56" rx="12" fill="url(#zk-a)" stroke="#020100" stroke-width="3"/>
<path d="M32 10.5l22.5 22.5L32 55.5 9.5 33z" fill="#970A0B" stroke="#020100" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M32 14.5l18.5 18.5L32 51.5 13.5 33z" fill="none" stroke="#FFB3B4" stroke-opacity=".7" stroke-width="1.5" stroke-linejoin="round"/>
<path transform="translate(11.4 13.6) scale(.8)" d="${K}" fill="#FFFFFF" stroke="#020100" stroke-width="3" stroke-linejoin="round" paint-order="stroke"/>`));

write('casilla-pelota-revelada.svg', svg('0 0 64 64', 'Pelota sin destapar (revelado final)', `
<rect x="3.5" y="5" width="57" height="55.5" rx="12" fill="#010A30" stroke="#6E7BAA" stroke-width="2.5" stroke-dasharray="6 4"/>
<circle cx="32" cy="33" r="12.5" fill="#AEB6D0" stroke="#020100" stroke-width="2.5"/>
<path d="M25 23.5q5.5 9.5 0 19M39 23.5q-5.5 9.5 0 19" fill="none" stroke="#5E6A94" stroke-width="2" stroke-linecap="round"/>`));

write('casilla-ponche-revelado.svg', svg('0 0 64 64', 'Ponche sin destapar (revelado final)', `
<rect x="3.5" y="5" width="57" height="55.5" rx="12" fill="#010A30" stroke="#6E7BAA" stroke-width="2.5" stroke-dasharray="6 4"/>
<path d="M32 13l20 20-20 20-20-20z" fill="none" stroke="#FF6B6D" stroke-width="2.5" stroke-linejoin="round"/>
<path transform="translate(14.6 16.4) scale(.68)" d="${K}" fill="none" stroke="#FF6B6D" stroke-width="3.4" stroke-linejoin="round"/>`));

// ---------- Barra de meta (40×40) ----------
write('meta-pelota-vacia.svg', svg('0 0 40 40', 'Pelota de la meta (pendiente)', `
<circle cx="20" cy="20" r="16" fill="#00082C" stroke="#8FA2D9" stroke-width="2.5" stroke-dasharray="4.2 3.2"/>
<path d="M11.5 9.5q6 10.5 0 21M28.5 9.5q-6 10.5 0 21" fill="none" stroke="#3A4C8C" stroke-width="2" stroke-linecap="round"/>`));
write('meta-pelota-llena.svg', svg('0 0 40 40', 'Pelota de la meta (conseguida)', `
<circle cx="20" cy="20" r="18.2" fill="none" stroke="#F5E525" stroke-width="2.6"/>
<g transform="translate(5.6 5.6) scale(.6)">${PELOTA}</g>`));

// ---------- Sellos de estrella (96×96) ----------
const sello = (stars) => svg('0 0 96 96', `Sello de ${stars} estrella${stars > 1 ? 's' : ''}`, `
<polygon points="${burst(48, 48, 46, 40, 18)}" fill="#E22426" stroke="#020100" stroke-width="3" stroke-linejoin="round"/>
<circle cx="48" cy="48" r="34" fill="#00082C" stroke="#020100" stroke-width="3"/>
<circle cx="48" cy="48" r="29.5" fill="none" stroke="#F5E525" stroke-width="2.5"/>
<circle cx="48" cy="48" r="25.5" fill="none" stroke="#FFFFFF" stroke-opacity=".35" stroke-width="1.5" stroke-dasharray="3 3"/>
${({
  1: [[48, 50, 19]],
  2: [[36, 50, 13.5], [60, 50, 13.5]],
  3: [[29, 55, 11.5], [48, 44, 14.5], [67, 55, 11.5]],
})[stars].map(([x, y, R]) => `<polygon points="${star(x, y, R)}" fill="#F5E525" stroke="#020100" stroke-width="2.6" stroke-linejoin="round"/>`).join('')}`);
for (const n of [1, 2, 3]) write(`sello-estrella-${n}.svg`, sello(n));

// ---------- Partícula de ficha (24×24) ----------
write('ficha-particula.svg', svg('0 0 24 24', 'Ficha', `
<circle cx="12" cy="12" r="10.5" fill="#E22426" stroke="#020100" stroke-width="2"/>
<path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" stroke="#FFFFFF" stroke-width="2.6"/>
<circle cx="12" cy="12" r="5.6" fill="#F5E525" stroke="#020100" stroke-width="1.6"/>`));

// ---------- Pancarta "¡Nivel superado!" (sin texto: el texto va en HTML encima) ----------
write('pancarta-nivel-superado.svg', svg('0 0 320 104', 'Pancarta de nivel superado', `
<defs><linearGradient id="zb-a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E22426"/><stop offset=".65" stop-color="#E22426"/><stop offset="1" stop-color="#B3141A"/></linearGradient></defs>
<path d="M4 40h42v50H4l14-25z" fill="#970A0B" stroke="#020100" stroke-width="3.5" stroke-linejoin="round"/>
<path d="M316 40h-42v50h42l-14-25z" fill="#970A0B" stroke="#020100" stroke-width="3.5" stroke-linejoin="round"/>
<path d="M30 80l16 10V76zM290 80l-16 10V76z" fill="#020100"/>
<path d="M30 26q130-16 260 0v54q-130-16-260 0z" fill="url(#zb-a)" stroke="#020100" stroke-width="4" stroke-linejoin="round"/>
<path d="M37 32q123-14 246 0M37 74q123-14 246 0" fill="none" stroke="#FFFFFF" stroke-opacity=".85" stroke-width="2"/>
<polygon points="${star(160, 13, 11)}" fill="#F5E525" stroke="#020100" stroke-width="2.4" stroke-linejoin="round"/>
<polygon points="${star(132, 17, 6.5)}" fill="#F5E525" stroke="#020100" stroke-width="2" stroke-linejoin="round"/>
<polygon points="${star(188, 17, 6.5)}" fill="#F5E525" stroke="#020100" stroke-width="2" stroke-linejoin="round"/>`));

// ---------- Gumersindo, el acomodador (120×120) ----------
// Base común: insignia redonda, chaqueta roja de acomodador, gorra azul con franja amarilla, linterna.
const gumer = (titulo, cara) => svg('0 0 120 120', titulo, `
<defs><radialGradient id="zg-a" cx=".5" cy=".35" r=".7"><stop offset="0" stop-color="#4F7DF2"/><stop offset="1" stop-color="#14287A"/></radialGradient><clipPath id="zg-c"><circle cx="60" cy="60" r="55"/></clipPath></defs>
<circle cx="60" cy="60" r="56.5" fill="url(#zg-a)" stroke="#020100" stroke-width="3"/>
<g clip-path="url(#zg-c)">
<path d="M90 96L126 38v58z" fill="#F5E525" fill-opacity=".42"/>
<path d="M12 124q2-28 30-32h36q28 4 30 32z" fill="#970A0B" stroke="#020100" stroke-width="3"/>
<path d="M48 92l12 16 12-16" fill="#FFFFFF" stroke="#020100" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M53 99l7 4-7 4zM67 99l-7 4 7 4z" fill="#020100"/>
<path d="M42 92l-4 30M78 92l4 30" stroke="#F5E525" stroke-width="3"/>
<circle cx="45" cy="108" r="2.6" fill="#F5E525" stroke="#020100" stroke-width="1.2"/><circle cx="75" cy="108" r="2.6" fill="#F5E525" stroke="#020100" stroke-width="1.2"/>
<rect x="53" y="80" width="14" height="14" fill="#B97E52" stroke="#020100" stroke-width="2.5"/>
<g transform="rotate(-38 96 98)"><rect x="90" y="84" width="12" height="26" rx="3" fill="#5E6A94" stroke="#020100" stroke-width="2.5"/><rect x="88" y="80" width="16" height="8" rx="2" fill="#D9E1F2" stroke="#020100" stroke-width="2.5"/></g>
<circle cx="93" cy="106" r="7" fill="#C68A5E" stroke="#020100" stroke-width="2.5"/>
</g>
<circle cx="37" cy="64" r="5.5" fill="#C68A5E" stroke="#020100" stroke-width="2.5"/><circle cx="83" cy="64" r="5.5" fill="#C68A5E" stroke="#020100" stroke-width="2.5"/>
<ellipse cx="60" cy="62" rx="22.5" ry="24.5" fill="#C68A5E" stroke="#020100" stroke-width="3"/>
<path d="M35 47q0-26 25-26t25 26z" fill="#0D1F63" stroke="#020100" stroke-width="3" stroke-linejoin="round"/>
<rect x="35.5" y="39" width="49" height="8" fill="#F5E525" stroke="#020100" stroke-width="2.2"/>
<polygon points="${star(60, 30.5, 5.2)}" fill="#F5E525" stroke="#020100" stroke-width="1.6" stroke-linejoin="round"/>
<path d="M32 47.5q28 9 56 0v3.5q-28 11-56 0z" fill="#020100"/>
${cara}
<ellipse cx="60" cy="68" rx="5.5" ry="4.5" fill="#A86A41" stroke="#020100" stroke-width="1.8"/>`);

const BIGOTE = '<path d="M42.5 77q8.5-8 17.5-3.5 9-4.5 17.5 3.5-8 5.5-17.5 1.5-9.5 4-17.5-1.5z" fill="#E8ECF5" stroke="#020100" stroke-width="2.2" stroke-linejoin="round"/>';
write('gumersindo-neutral.svg', gumer('Gumersindo, el acomodador (neutral)', `
<path d="M45.5 55.5h10M64.5 55.5h10" stroke="#E8ECF5" stroke-width="4" stroke-linecap="round"/>
<path d="M45.5 55.5h10M64.5 55.5h10" stroke="#020100" stroke-width="1" stroke-opacity=".5" stroke-linecap="round"/>
<circle cx="51" cy="62" r="3" fill="#020100"/><circle cx="69" cy="62" r="3" fill="#020100"/>
<circle cx="52" cy="61" r="1" fill="#FFFFFF"/><circle cx="70" cy="61" r="1" fill="#FFFFFF"/>
${BIGOTE}
<path d="M55 83.5q5 2 10 0" fill="none" stroke="#020100" stroke-width="2" stroke-linecap="round"/>`));

write('gumersindo-contento.svg', gumer('Gumersindo, el acomodador (contento)', `
<path d="M45 53q5-4.5 10-1M65 52q5-3.5 10 1" fill="none" stroke="#E8ECF5" stroke-width="4" stroke-linecap="round"/>
<path d="M46.5 63q4.5-5.5 9 0M64.5 63q4.5-5.5 9 0" fill="none" stroke="#020100" stroke-width="2.6" stroke-linecap="round"/>
<circle cx="45" cy="70" r="4" fill="#E8735E" fill-opacity=".7"/><circle cx="75" cy="70" r="4" fill="#E8735E" fill-opacity=".7"/>
<path d="M52 80.5q8 11 16 0z" fill="#7A1F1F" stroke="#020100" stroke-width="2" stroke-linejoin="round"/>
${BIGOTE}`));

write('gumersindo-ay.svg', gumer('Gumersindo, el acomodador (¡ay!)', `
<path d="M45.5 57.5l10-4M74.5 57.5l-10-4" stroke="#E8ECF5" stroke-width="4" stroke-linecap="round"/>
<circle cx="51" cy="63" r="4" fill="#FFFFFF" stroke="#020100" stroke-width="1.8"/><circle cx="69" cy="63" r="4" fill="#FFFFFF" stroke="#020100" stroke-width="1.8"/>
<circle cx="51" cy="63.5" r="1.9" fill="#020100"/><circle cx="69" cy="63.5" r="1.9" fill="#020100"/>
${BIGOTE}
<ellipse cx="60" cy="84" rx="3.2" ry="3.6" fill="#7A1F1F" stroke="#020100" stroke-width="1.8"/>
<path d="M86 44q4 6 0 8.5-4-2.5 0-8.5z" fill="#8FD3FF" stroke="#020100" stroke-width="1.6" stroke-linejoin="round"/>`));

// ---------- Fondo: diamante de noche (1200×800, se usa con background-size: cover) ----------
const torre = (x) => `<g transform="translate(${x} 0)"><path d="M-3 188h6v130h-6z" fill="#020B36"/><rect x="-34" y="150" width="68" height="40" rx="5" fill="#0A1A5C" stroke="#020100" stroke-width="3"/><rect x="-30" y="154" width="60" height="32" fill="url(#zf-l)"/><ellipse cx="0" cy="170" rx="70" ry="44" fill="url(#zf-g)"/></g>`;
write('fondo-diamante.svg', svg('0 0 1200 800', 'Estadio de noche', `
<defs>
<linearGradient id="zf-s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0A1A5C"/><stop offset=".45" stop-color="#031247"/><stop offset="1" stop-color="#00082C"/></linearGradient>
<radialGradient id="zf-g"><stop offset="0" stop-color="#DCE6FF" stop-opacity=".55"/><stop offset="1" stop-color="#2954C6" stop-opacity="0"/></radialGradient>
<pattern id="zf-l" width="7.5" height="8" patternUnits="userSpaceOnUse"><circle cx="3.75" cy="4" r="2.2" fill="#FFFFFF"/></pattern>
<pattern id="zf-p" width="14" height="12" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="2.4" fill="#132A75"/><circle cx="11" cy="10" r="2.4" fill="#0F2264"/></pattern>
<pattern id="zf-c" width="80" height="800" patternUnits="userSpaceOnUse"><rect width="40" height="800" fill="#0E3B2C"/><rect x="40" width="40" height="800" fill="#103F30"/></pattern>
</defs>
<rect width="1200" height="800" fill="url(#zf-s)"/>
<path d="M0 300q600-90 1200 0v120H0z" fill="#020B36"/>
<path d="M0 318q600-90 1200 0v90q-600-80-1200 0z" fill="url(#zf-p)"/>
${[120, 420, 780, 1080].map(torre).join('')}
<path d="M0 470q600-150 1200 0v330H0z" fill="url(#zf-c)"/>
<path d="M0 470q600-150 1200 0" fill="none" stroke="#F5E525" stroke-opacity=".5" stroke-width="4"/>
<path d="M600 800L330 600 600 470 870 600z" fill="#3A2A2E"/>
<path d="M600 735L420 605 600 520 780 605z" fill="#0E3B2C"/>
<path d="M600 760L110 470M600 760L1090 470" stroke="#FFFFFF" stroke-opacity=".45" stroke-width="3"/>
<ellipse cx="600" cy="610" rx="34" ry="16" fill="#3A2A2E"/>
<path d="M330 600l14-7 14 7-14 7zM842 600l14-7 14 7-14 7zM586 470l14-7 14 7-14 7z" fill="#FFFFFF" fill-opacity=".8"/>
<path d="M590 752h20v6l-10 7-10-7z" fill="#FFFFFF" fill-opacity=".85"/>`, ' preserveAspectRatio="xMidYMax slice"'));

console.log('ok');
