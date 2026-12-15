// page-audit.mjs — Auditoría que se ejecuta DENTRO de la página (se envía como texto por CDP).
// Mide: scroll horizontal, overflow horizontal interno, colisiones de cajas, columnas de texto
// colapsadas, tamaño mínimo de texto, objetivos táctiles y contraste WCAG 2.x.
// Contraste: el fondo efectivo se compone capa a capa desde <html> hasta el elemento, usando
// background-color y TODOS los colores de los degradados (peor caso), y la opacidad acumulada.

export const MOBILE_VIEWPORTS = [[320, 568], [360, 740], [375, 667]];
export const QA_VIEWPORTS = [[320, 568], [360, 740], [768, 1024], [1920, 1080]];

export function collectAuditIssues(a) {
  const issues = [];
  if (a.horizontalScroll) issues.push(`scroll horizontal (${a.scrollWidth}px)`);
  if (a.internalOverflow?.length) issues.push(`overflow interno: ${a.internalOverflow.slice(0, 3).join(' | ')}`);
  if (a.overlaps?.length) issues.push(`colisiones: ${a.overlaps.slice(0, 3).join(' | ')}`);
  if (a.collapsedText?.length) issues.push(`texto colapsado: ${a.collapsedText.slice(0, 3).join(' | ')}`);
  if (a.smallText?.length) issues.push(`texto < 16px: ${a.smallText.slice(0, 3).join(' | ')}`);
  if (a.smallTargets?.length) issues.push(`objetivos < 44px: ${a.smallTargets.slice(0, 4).join(' | ')}`);
  if (a.lowContrast?.length) issues.push(`contraste: ${a.lowContrast.slice(0, 3).join(' | ')}`);
  return issues;
}

export function pageAudit({ minFont = 16, minTarget = 44, minContrast = 4.5 } = {}) {
  const parse = (s) => {
    const m = s.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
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
    // .sr-only / ocultos visualmente
    if (r.width <= 1 && r.height <= 1) return false;
    if (cs.clip === 'rect(0px, 0px, 0px, 0px)') return false;
    if (cs.clipPath === 'inset(50%)') return false;
    return true;
  };
  const inSrOnly = (el) => Boolean(el.closest('.sr-only'));
  const inertOrHidden = (el) => Boolean(el.closest('[inert], [aria-hidden="true"], [hidden]'));
  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'TITLE', 'OPTION']);
  const isSvgOrMeta = (el) => el instanceof SVGElement || SKIP_TAGS.has(el.tagName);
  const elLabel = (el, textOverride) => {
    const cls = el.className && typeof el.className === 'string' && el.className.trim()
      ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.')
      : '';
    const txt = (textOverride ?? el.getAttribute('aria-label') ?? el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 35);
    return `${el.tagName.toLowerCase()}${cls}${txt ? ` "${txt}"` : ''}`;
  };
  const modalLayer = (el) => el.closest('[role="dialog"], .zs-modal, .modal');
  const clippedRect = (el) => {
    const r0 = el.getBoundingClientRect();
    let left = r0.left, top = r0.top, right = r0.right, bottom = r0.bottom;
    const cs0 = getComputedStyle(el);
    if (cs0.position !== 'fixed') {
      const stopAt = modalLayer(el) || document.body;
      for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
        const pcs = getComputedStyle(p);
        if (pcs.overflowX !== 'visible' || pcs.overflowY !== 'visible') {
          const pr = p.getBoundingClientRect();
          if (pcs.overflowX !== 'visible') {
            left = Math.max(left, pr.left);
            right = Math.min(right, pr.right);
          }
          if (pcs.overflowY !== 'visible') {
            top = Math.max(top, pr.top);
            bottom = Math.min(bottom, pr.bottom);
          }
        }
        if (p === stopAt || pcs.position === 'fixed') break;
      }
    }
    return { left, top, right, bottom, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
  };
  const rectOverlap = (a, b, pad = 2) => {
    const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    return ox > pad && oy > pad;
  };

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
    internalOverflow: [],
    overlaps: [],
    collapsedText: [],
    smallText: [],
    smallTargets: [],
    lowContrast: [],
    minFontSeen: Infinity,
    minContrastSeen: Infinity,
    textElements: 0,
    targets: 0,
  };

  const all = [...document.body.querySelectorAll('*')];

  // Overflow horizontal interno (incluye elementos dentro de overflow: hidden/clip; excluye wrappers marcados e inputs)
  for (const el of [document.body, ...all]) {
    if (!el || isSvgOrMeta(el)) continue;
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') continue;
    if (!isVisible(el) || inSrOnly(el) || inertOrHidden(el)) continue;
    if (el.closest('[data-qa-scrollable], [data-scrollable], .qa-scrollable')) continue;
    if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2) {
      const cs = getComputedStyle(el);
      if (cs.overflowX === 'visible') {
        const er = el.getBoundingClientRect();
        const hasOwnText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
        const inFlowOverflow = [...el.children].some((c) => {
          if (!isVisible(c)) return false;
          const ccs = getComputedStyle(c);
          if (ccs.position === 'absolute' || ccs.position === 'fixed') return false;
          if (ccs.transform !== 'none' && c.offsetWidth <= el.clientWidth + 2) return false;
          return c.getBoundingClientRect().right > er.right + 2;
        });
        const exceedsParent = el !== document.body && el.parentElement
          && er.right > el.parentElement.getBoundingClientRect().right + 2;
        if (!hasOwnText && !inFlowOverflow && !exceedsParent) continue;
      }
      result.internalOverflow.push(`${elLabel(el)} (${el.scrollWidth}>${el.clientWidth})`);
    }
  }

  // Columnas de texto verticales colapsadas (width < 40 && height > 120 con texto multipalabra)
  const collapsedCandidates = [];
  for (const el of all) {
    if (isSvgOrMeta(el) || !isVisible(el) || inSrOnly(el) || inertOrHidden(el)) continue;
    const cs = getComputedStyle(el);
    if ((cs.writingMode || '').startsWith('vertical')) continue;
    const r = el.getBoundingClientRect();
    if (!(r.width > 0 && r.width < 40 && r.height > 120)) continue;
    const words = (el.innerText || el.textContent || '').trim().split(/\s+/).filter(Boolean);
    if (words.length >= 2) collapsedCandidates.push({ el, r });
  }
  for (const item of collapsedCandidates) {
    if (collapsedCandidates.some((other) => other.el !== item.el && item.el.contains(other.el))) continue;
    result.collapsedText.push(`${elLabel(item.el)} (${Math.round(item.r.width)}×${Math.round(item.r.height)})`);
  }

  // Texto: elementos con texto propio visible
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
  const targets = [...document.querySelectorAll('a[href], button, input:not([type="hidden"]), select, textarea, [role="switch"], [role="button"], summary')];
  const interactiveBoxes = [];
  for (const el of targets) {
    if (inertOrHidden(el) || inSrOnly(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    if (getComputedStyle(el).visibility === 'hidden') continue;
    result.targets++;
    if (r.width < minTarget - 0.5 || r.height < minTarget - 0.5) {
      result.smallTargets.push(`${el.tagName.toLowerCase()}.${String(el.className).trim().split(/\s+/).join('.')} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30)}" ${Math.round(r.width)}×${Math.round(r.height)}`);
    }
    if (isVisible(el)) {
      const cr = clippedRect(el);
      if (cr.width > 2 && cr.height > 2) {
        interactiveBoxes.push({ el, rect: cr, layer: modalLayer(el), label: elLabel(el) });
      }
    }
  }

  // Colisiones entre controles interactivos
  for (let i = 0; i < interactiveBoxes.length; i++) {
    const a = interactiveBoxes[i];
    for (let j = i + 1; j < interactiveBoxes.length; j++) {
      const b = interactiveBoxes[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      if (a.layer !== b.layer) continue;
      if (rectOverlap(a.rect, b.rect, 2)) {
        result.overlaps.push(`[control] ${a.label} ↔ ${b.label}`);
      }
    }
  }

  // Colisiones entre toasts y encabezados (h1, h2)
  const toastBoxes = [...document.querySelectorAll('#toasts .toast, .toasts > *, [role="status"].toast')]
    .filter((el) => isVisible(el) && !inertOrHidden(el) && Number(getComputedStyle(el).opacity) > 0.05)
    .map((el) => ({ el, rect: clippedRect(el), label: elLabel(el) }))
    .filter((x) => x.rect.width > 2 && x.rect.height > 2);
  const headingBoxes = [...document.querySelectorAll('h1, h2')]
    .filter((el) => isVisible(el) && !inSrOnly(el) && !inertOrHidden(el))
    .map((el) => ({ el, rect: clippedRect(el), label: elLabel(el) }))
    .filter((x) => x.rect.width > 2 && x.rect.height > 2);
  for (const t of toastBoxes) {
    for (const h of headingBoxes) {
      if (t.el.contains(h.el) || h.el.contains(t.el)) continue;
      if (rectOverlap(t.rect, h.rect, 2)) {
        result.overlaps.push(`[toast-heading] ${t.label} ↔ ${h.label}`);
      }
    }
  }

  // Colisiones entre pancartas/overlays de juego y casillas/puestos interactivos
  const bannerBoxes = [...document.querySelectorAll('.zs-pancarta, .zs-pancarta--sobre, .ddj-evento, [class*="pancarta"], [class*="banner"], [data-qa-overlay]')]
    .filter((el) => isVisible(el) && !inSrOnly(el) && !inertOrHidden(el) && Number(getComputedStyle(el).opacity) > 0.05 && (el.textContent.trim() || el.querySelector('img')))
    .map((el) => ({ el, rect: clippedRect(el), layer: modalLayer(el), label: elLabel(el) }))
    .filter((x) => x.rect.width > 2 && x.rect.height > 2);
  const cellBoxes = [...document.querySelectorAll('.zs-casilla:not([disabled]):not([aria-disabled="true"]), .sp-puesto:not([disabled]):not([aria-disabled="true"]), .sp-puesto--tapado')]
    .filter((el) => isVisible(el) && !inSrOnly(el) && !inertOrHidden(el))
    .map((el) => ({ el, rect: clippedRect(el), layer: modalLayer(el), label: elLabel(el) }))
    .filter((x) => x.rect.width > 2 && x.rect.height > 2);
  for (const b of bannerBoxes) {
    for (const c of cellBoxes) {
      if (b.el.contains(c.el) || c.el.contains(b.el)) continue;
      if (b.layer !== c.layer) continue;
      if (rectOverlap(b.rect, c.rect, 2)) {
        result.overlaps.push(`[banner-cell] ${b.label} ↔ ${c.label}`);
      }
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
