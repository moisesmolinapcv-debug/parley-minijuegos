// page-audit.mjs — Auditoría que se ejecuta DENTRO de la página (se envía como texto por CDP).
// Mide: scroll horizontal, tamaño mínimo de texto, objetivos táctiles y contraste WCAG 2.x.
// Contraste: el fondo efectivo se compone capa a capa desde <html> hasta el elemento, usando
// background-color y TODOS los colores de los degradados (peor caso), y la opacidad acumulada.

export function pageAudit({ minFont = 16, minTarget = 44, minContrast = 4.5 } = {}) {
  const parse = (s) => {
    const m = s.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number);
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  };
  const colorsIn = (img) => (img.match(/rgba?\([^)]+\)/g) ?? []).map(parse);
  // Capas de background-image separadas por comas de primer nivel (no dentro de paréntesis).
  const splitLayers = (v) => {
    const out = []; let depth = 0; let cur = '';
    for (const ch of v) {
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  };
  // El texto se pinta dentro del borde: si hay capas recortadas al relleno (padding-box), las
  // capas que solo cubren el borde (border-box, p. ej. la cinta rayada de PREMIO DEMO) no cuentan.
  const textLayers = (cs) => {
    const layers = splitLayers(cs.backgroundImage);
    const clips = cs.backgroundClip.split(',').map((x) => x.trim());
    const clipOf = (i) => clips[i % clips.length];
    const hasInner = layers.some((_, i) => clipOf(i) !== 'border-box');
    const bordered = parseFloat(cs.borderTopWidth) > 0;
    return layers.filter((_, i) => !(hasInner && bordered && clipOf(i) === 'border-box')).join(', ');
  };
  const over = (fg, bg) => [0, 1, 2].map((i) => fg[i] * fg[3] + bg[i] * (1 - fg[3])).concat(1);
  const lum = (c) => {
    const [r, g, b] = c.slice(0, 3).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const hex = (c) => '#' + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const isVisible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') return false;
    // .sr-only (1×1 recortado)
    if (r.width <= 1 && r.height <= 1) return false;
    if (cs.clip === 'rect(0px, 0px, 0px, 0px)') return false;
    return true;
  };
  const inSrOnly = (el) => Boolean(el.closest('.sr-only'));
  const inertOrHidden = (el) => Boolean(el.closest('[inert], [aria-hidden="true"], [hidden]'));

  const backgrounds = (el) => {
    const chain = [];
    for (let n = el; n; n = n.parentElement) chain.unshift(n);
    let set = [[0, 8, 44, 1]]; // color de base de la app (#00082C)
    let opacity = 1;
    for (const n of chain) {
      const cs = getComputedStyle(n);
      opacity *= Number(cs.opacity);
      const bc = parse(cs.backgroundColor);
      if (bc && bc[3] > 0) set = set.map((b) => over(bc, b));
      if (cs.backgroundImage && cs.backgroundImage !== 'none') {
        const stops = colorsIn(textLayers(cs)).filter(Boolean);
        if (stops.length) {
          const next = [];
          for (const b of set) for (const s of stops) next.push(over(s, b));
          const seen = new Map();
          for (const c of next) seen.set(hex(c), c);
          set = [...seen.values()];
          if (set.length > 48) set = set.filter((_, i) => i % Math.ceil(set.length / 48) === 0);
        }
      }
    }
    return { set, opacity };
  };

  const doc = document.documentElement;
  const result = {
    viewport: [innerWidth, innerHeight],
    scrollWidth: doc.scrollWidth,
    horizontalScroll: doc.scrollWidth > doc.clientWidth + 1,
    smallText: [],
    smallTargets: [],
    lowContrast: [],
    minFontSeen: Infinity,
    minContrastSeen: Infinity,
    textElements: 0,
    targets: 0,
  };

  // Texto: elementos con texto propio visible
  const all = [...document.body.querySelectorAll('*')];
  for (const el of all) {
    if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'svg', 'SVG', 'TITLE'].includes(el.tagName)) continue;
    const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(' ');
    if (!own) continue;
    if (!isVisible(el) || inSrOnly(el) || inertOrHidden(el)) continue;
    const cs = getComputedStyle(el);
    const fs = parseFloat(cs.fontSize);
    result.textElements++;
    result.minFontSeen = Math.min(result.minFontSeen, fs);
    const label = `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : ''} "${own.slice(0, 40)}"`;
    if (fs < minFont - 0.01) result.smallText.push(`${label} → ${fs}px`);
    // Contraste (el texto con contorno estilo logo se mide relleno ↔ contorno en el kit)
    if (cs.webkitTextStrokeWidth && parseFloat(cs.webkitTextStrokeWidth) > 0) continue;
    const fg = parse(cs.color);
    if (!fg) continue;
    const { set, opacity } = backgrounds(el);
    let worst = Infinity;
    let worstBg = null;
    for (const bg of set) {
      const text = over([fg[0], fg[1], fg[2], fg[3] * opacity], bg);
      const r = ratio(text, bg);
      if (r < worst) { worst = r; worstBg = bg; }
    }
    result.minContrastSeen = Math.min(result.minContrastSeen, worst);
    if (worst < minContrast) result.lowContrast.push(`${label} ${hex(fg)} sobre ${hex(worstBg)} → ${worst.toFixed(2)}:1`);
  }

  // Objetivos táctiles
  const targets = document.querySelectorAll('a[href], button, input:not([type="hidden"]), select, textarea, [role="switch"], [role="button"], summary');
  for (const el of targets) {
    if (inertOrHidden(el) || inSrOnly(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    if (getComputedStyle(el).visibility === 'hidden') continue;
    result.targets++;
    if (r.width < minTarget - 0.5 || r.height < minTarget - 0.5) {
      result.smallTargets.push(`${el.tagName.toLowerCase()}.${String(el.className).trim().split(/\s+/).join('.')} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30)}" ${Math.round(r.width)}×${Math.round(r.height)}`);
    }
  }
  if (result.minFontSeen === Infinity) result.minFontSeen = null;
  result.minContrastSeen = result.minContrastSeen === Infinity ? null : Number(result.minContrastSeen.toFixed(2));
  return result;
}

/** ¿El elemento enfocado muestra un indicador de foco? (anillo amarillo del kit u outline) */
export function focusProbe() {
  const el = document.activeElement;
  if (!el || el === document.body) return { tag: 'body', visible: false };
  const ring = (n) => {
    if (!n) return false;
    const cs = getComputedStyle(n);
    const hasOutline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2;
    const hasRing = /rgb\(245, 229, 37\)/.test(cs.boxShadow);
    return hasOutline || hasRing;
  };
  const visible = ring(el) || ring(el.parentElement) || ring(el.nextElementSibling);
  const r = el.getBoundingClientRect();
  return {
    tag: el.tagName.toLowerCase(),
    name: (el.getAttribute('aria-label') || el.textContent || el.value || '').trim().replace(/\s+/g, ' ').slice(0, 40),
    visible,
    rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
  };
}
