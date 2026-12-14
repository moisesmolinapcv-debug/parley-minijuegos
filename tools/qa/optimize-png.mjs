// optimize-png.mjs — Recompresión de PNG RGBA de 8 bits (los que genera System.Drawing) sin
// dependencias: limpia el color de los píxeles 100 % transparentes, elige el mejor filtro por fila
// y comprime con deflate nivel 9. Opcional: --q=N redondea los canales a múltiplos de N (con
// pérdida mínima, invisible a N ≤ 4) para bajar la entropía.
// Uso: node tools/qa/optimize-png.mjs [--q=4] archivo.png [...]
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync, deflateSync, crc32 } from 'node:zlib';

const args = process.argv.slice(2);
const q = Number((args.find((a) => a.startsWith('--q=')) ?? '--q=1').slice(4));
const files = args.filter((a) => !a.startsWith('--'));

function readPng(buf) {
  let off = 8;
  let ihdr;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') ihdr = { w: data.readUInt32BE(0), h: data.readUInt32BE(4), depth: data[8], color: data[9], interlace: data[12] };
    if (type === 'IDAT') idat.push(data);
    off += 12 + len;
  }
  if (ihdr.depth !== 8 || ![6, 2].includes(ihdr.color) || ihdr.interlace) throw new Error('Solo PNG RGB/RGBA de 8 bits sin entrelazar');
  const bpp = ihdr.color === 6 ? 4 : 3;
  const raw = inflateSync(Buffer.concat(idat));
  const stride = ihdr.w * bpp;
  const px = Buffer.alloc(ihdr.w * ihdr.h * 4);
  const prev = Buffer.alloc(stride);
  const cur = Buffer.alloc(stride);
  for (let y = 0; y < ihdr.h; y++) {
    const f = raw[y * (stride + 1)];
    raw.copy(cur, 0, y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0;
      const b = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      let v = cur[i];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c; const pa = Math.abs(p - a); const pb = Math.abs(p - b); const pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      cur[i] = v & 255;
    }
    for (let x = 0; x < ihdr.w; x++) {
      for (let k = 0; k < 3; k++) px[(y * ihdr.w + x) * 4 + k] = cur[x * bpp + k];
      px[(y * ihdr.w + x) * 4 + 3] = bpp === 4 ? cur[x * bpp + 3] : 255;
    }
    cur.copy(prev);
  }
  return { w: ihdr.w, h: ihdr.h, px };
}

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td) >>> 0);
  return Buffer.concat([len, td, crc]);
}

function writePng({ w, h, px }) {
  const opaque = px.every((v, i) => i % 4 !== 3 || v === 255);
  const bpp = opaque ? 3 : 4;
  const stride = w * bpp;
  const rows = [];
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const cur = Buffer.alloc(stride);
    for (let x = 0; x < w; x++) for (let k = 0; k < bpp; k++) cur[x * bpp + k] = px[(y * w + x) * 4 + k];
    let best = null;
    for (let f = 0; f <= 4; f++) {
      const out = Buffer.alloc(stride + 1); out[0] = f;
      let score = 0;
      for (let i = 0; i < stride; i++) {
        const a = i >= bpp ? cur[i - bpp] : 0; const b = prev[i]; const c = i >= bpp ? prev[i - bpp] : 0;
        let pred = 0;
        if (f === 1) pred = a; else if (f === 2) pred = b; else if (f === 3) pred = (a + b) >> 1;
        else if (f === 4) { const p = a + b - c; const pa = Math.abs(p - a); const pb = Math.abs(p - b); const pc = Math.abs(p - c); pred = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
        const v = (cur[i] - pred) & 255;
        out[i + 1] = v;
        score += v < 128 ? v : 256 - v;
      }
      if (!best || score < best.score) best = { score, out };
    }
    rows.push(best.out);
    prev = cur;
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = opaque ? 2 : 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(Buffer.concat(rows), { level: 9, memLevel: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const file of files) {
  const before = readFileSync(file).length;
  const img = readPng(readFileSync(file));
  for (let i = 0; i < img.px.length; i += 4) {
    if (img.px[i + 3] === 0) { img.px[i] = img.px[i + 1] = img.px[i + 2] = 0; continue; }
    if (q > 1) for (let k = 0; k < 4; k++) {
      const v = img.px[i + k];
      if (k === 3 && v === 255) continue; // la opacidad total se conserva exacta
      img.px[i + k] = Math.min(255, Math.round(v / q) * q);
    }
  }
  const out = writePng(img);
  if (out.length < before) writeFileSync(file, out);
  console.log(`${file.split(/[\\/]/).pop().padEnd(28)} ${String(before).padStart(7)} → ${String(Math.min(out.length, before)).padStart(7)} bytes`);
}
