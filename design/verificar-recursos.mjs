// Verifica que cada src/href local de los HTML de design/ (y cada url() de los CSS) apunte a un archivo existente.
// Uso: node design/verificar-recursos.mjs   (sale con código 1 si hay algún recurso roto)
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname, resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = dirname(fileURLToPath(import.meta.url));
const archivos = [];
(function recorrer(d) {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) recorrer(p);
    else if (['.html', '.css'].includes(extname(p))) archivos.push(p);
  }
})(raiz);

let total = 0, rotos = 0;
const externos = new Set();
for (const f of archivos) {
  const txt = readFileSync(f, 'utf8');
  const refs = extname(f) === '.html'
    ? [...txt.matchAll(/\s(?:src|href)="([^"]+)"/g)].map((m) => m[1])
    : [...txt.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)].map((m) => m[1]);
  for (const r of refs) {
    if (r.startsWith('#') || r.startsWith('data:') || r.startsWith('mailto:')) continue;
    if (/^https?:/.test(r)) { externos.add(new URL(r).host); continue; }
    total++;
    const destino = resolve(dirname(f), decodeURI(r.split('#')[0].split('?')[0]));
    if (!existsSync(destino)) { rotos++; console.log(`ROTO  ${f.slice(raiz.length + 1)} → ${r}`); }
  }
}
console.log(`${archivos.length} archivos revisados · ${total} referencias locales · ${rotos} rotas`);
console.log(`Hosts externos referenciados: ${[...externos].join(', ') || 'ninguno'}`);
process.exit(rotos ? 1 : 0);
