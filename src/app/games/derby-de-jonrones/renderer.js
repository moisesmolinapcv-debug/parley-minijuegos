// renderer.js — Renderizador Canvas 2D autocontenido de "Derby de Jonrones" (D-35, sin Phaser).
// Estilo "estadio de noche" de la Liga Estelar Parley. Sin dependencias externas; 100 % determinista.
// Contrato público:
//   createDerbyRenderer(canvas, { getPrefs }) -> { resize(), render(view), destroy() }
//   PITCH_VISUALS, TIER_THEMES, resolveTier(tier), pitchTrajectoryPoint(t, type, geom, flightMs)
import { PITCH_TYPES, showSweetSpotFlash } from '../../../rules/derby.js';

const PALETTE = Object.freeze({
  navyDeep: '#00082C',
  navyDark: '#010A30',
  panelHigh: '#0D1F63',
  blueElec: '#2954C6',
  blueGlow: '#3A63D8',
  yellow: '#F5E525',
  red: '#E22426',
  redText: '#FF6B6D',
  green: '#53CC55',
  greenText: '#6FE071',
  white: '#FFFFFF',
  ink: '#020100',
  softText: '#B9C6EE',
  grassDark: '#0E3B2C',
  grassLight: '#134A37',
  dirt: '#574334',
  dirtLight: '#6F5642',
  wood: '#E9B872',
  woodLight: '#FFF1D6',
});

/** Temas visuales por tramo (1..4) para reflectores, barda y uniforme del lanzador. */
export const TIER_THEMES = Object.freeze({
  1: Object.freeze({
    tier: 1,
    id: 'novato',
    name: 'Novato',
    accent: '#4FA3FF',
    accentStrong: '#2954C6',
    skyTop: '#081854',
    skyMid: '#031040',
    beamAlpha: 0.13,
    wallTrim: '#F5E525',
  }),
  2: Object.freeze({
    tier: 2,
    id: 'doble-a',
    name: 'Doble A',
    accent: '#53CC55',
    accentStrong: '#2954C6',
    skyTop: '#091E5A',
    skyMid: '#021242',
    beamAlpha: 0.15,
    wallTrim: '#6FE071',
  }),
  3: Object.freeze({
    tier: 3,
    id: 'triple-a',
    name: 'Triple A',
    accent: '#F5E525',
    accentStrong: '#3A63D8',
    skyTop: '#0B1D64',
    skyMid: '#031047',
    beamAlpha: 0.17,
    wallTrim: '#F5E525',
  }),
  4: Object.freeze({
    tier: 4,
    id: 'grandes-ligas',
    name: 'Grandes Ligas',
    accent: '#FF6B6D',
    accentStrong: '#E22426',
    skyTop: '#101B6B',
    skyMid: '#050E44',
    beamAlpha: 0.2,
    wallTrim: '#F5E525',
  }),
});

const TIER_BY_SLUG = Object.freeze({
  novato: 1,
  'doble-a': 2,
  'triple-a': 3,
  'grandes-ligas': 4,
});

/** Normaliza un tramo numérico (1..4) o slug ('novato'..'grandes-ligas') a su tema visual. */
export function resolveTier(tier) {
  if (typeof tier === 'string') {
    const idx = TIER_BY_SLUG[tier.toLowerCase()] ?? 1;
    return TIER_THEMES[idx];
  }
  const n = Math.min(4, Math.max(1, Math.round(Number(tier) || 1)));
  return TIER_THEMES[n];
}

/**
 * Codificación visual diferenciada (forma + patrón + color) para todos los PITCH_TYPES
 * definidos en src/rules/derby.js (nunca depende solo del color).
 */
export const PITCH_VISUALS = Object.freeze({
  [PITCH_TYPES.recta.id]: Object.freeze({
    id: 'recta',
    color: '#FFFFFF',
    core: '#FFFFFF',
    pattern: 'solid',
  }),
  [PITCH_TYPES.cambio.id]: Object.freeze({
    id: 'cambio',
    color: '#7CC0FF',
    core: '#2954C6',
    pattern: 'rings',
  }),
  [PITCH_TYPES.curva.id]: Object.freeze({
    id: 'curva',
    color: '#F5E525',
    core: '#FFF59A',
    pattern: 'dots',
  }),
  [PITCH_TYPES.slider.id]: Object.freeze({
    id: 'slider',
    color: '#53CC55',
    core: '#6FE071',
    pattern: 'chevrons',
  }),
  [PITCH_TYPES.splitter.id]: Object.freeze({
    id: 'splitter',
    color: '#FF6B6D',
    core: '#E22426',
    pattern: 'drop',
  }),
});

const OUTCOME_ANIMS = Object.freeze({
  jonron: Object.freeze({ ex: 0.16, ey: 0.11, arc: 0.26, endR: 0.009, bounce: false }),
  hit: Object.freeze({ ex: 0.29, ey: 0.44, arc: 0.07, endR: 0.015, bounce: false }),
  elevado: Object.freeze({ ex: 0.12, ey: 0.39, arc: 0.34, endR: 0.014, bounce: false }),
  rolata: Object.freeze({ ex: 0.31, ey: 0.56, arc: 0.0, endR: 0.019, bounce: true }),
  foul: Object.freeze({ ex: 0.56, ey: 0.58, arc: 0.11, endR: 0.015, bounce: false }),
});

const CATCH_MS = 120;

const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const easeOutCubic = (x) => 1 - (1 - clamp(x, 0, 1)) ** 3;

/** Hash determinista en [0, 1) a partir de entero (sin aleatoriedad no determinista). */
function hash01(n) {
  let x = (n | 0) * 374761393 + 668265263;
  x = (x ^ (x >>> 13)) * 1274126177;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

/** Dibuja una ruta rectangular con esquinas redondeadas compatible con cualquier Canvas 2D. */
function roundedRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/** Calcula geometría responsiva clara para móvil (360×740, 375×667) y escritorio. */
function computeGeom(W, H) {
  const U = Math.min(W * 0.92, H * 1.16);
  const cx = W * 0.5;
  const wallTopY = H * 0.27;
  const wallBotY = H * 0.345;
  const moundY = H * 0.445;
  const ballY1 = H * 0.715;
  const plateY = H * 0.835;
  const catchY = H * 0.965;
  return {
    W,
    H,
    U,
    cx,
    wallTopY,
    wallBotY,
    moundY,
    ballY1,
    plateY,
    catchY,
    targetR: Math.max(10, 0.048 * U),
    outerRingR: Math.max(38, 0.205 * U),
    ballR0: Math.max(2.2, 0.0085 * U),
    ballR1: Math.max(9.5, 0.044 * U),
  };
}

function pitcherShoulder(g) {
  return { x: g.cx + 0.032 * g.U, y: g.moundY - 0.088 * g.U };
}

function pitcherArmAngle(p) {
  const k = clamp(p, 0, 1);
  if (k < 0.68) return lerp(Math.PI * 0.48, -1.95, k / 0.68);
  return lerp(-1.95, 1.02, (k - 0.68) / 0.32);
}

function pitcherHand(g, p) {
  const s = pitcherShoulder(g);
  const a = pitcherArmAngle(p);
  const len = 0.068 * g.U;
  return { x: s.x + len * Math.cos(a), y: s.y + len * Math.sin(a) };
}

/**
 * Posición proyectada y altura virtual de la pelota durante el lanzamiento.
 * `t = 0` en la suelta, `t = 1` en el instante ideal sobre el plato, `t > 1` hacia el receptor.
 */
export function pitchTrajectoryPoint(t, type, g, flightMs = 520) {
  const hand = pitcherHand(g, 1);
  if (t > 1) {
    const extraMs = Math.max(1, flightMs);
    const k = clamp(((t - 1) * extraMs) / CATCH_MS, 0, 1);
    const y = lerp(g.ballY1, g.catchY, k);
    return {
      x: g.cx,
      y,
      groundY: lerp(g.plateY, g.catchY + 0.02 * g.U, k),
      r: g.ballR1 * (1 + 0.32 * k),
    };
  }
  const tc = clamp(t, 0, 1);
  const a = 1.22;
  const f = (1 / (a + (1 - tc)) - 1 / (a + 1)) / (1 / a - 1 / (a + 1));
  let x = lerp(hand.x, g.cx, f);
  let y = lerp(hand.y, g.ballY1, f);
  const groundY = lerp(g.moundY + 0.01 * g.U, g.plateY, f);

  if (type === 'cambio') {
    // Flotación suave al medio y caída tenue al final: delata menor velocidad
    y -= 0.055 * g.U * Math.sin(Math.PI * tc) * (1 - 0.35 * f);
  } else if (type === 'curva') {
    // Arco alto parabólico que cae sobre el plato
    y -= 0.245 * g.U * Math.sin(Math.PI * tc) * (0.42 + 0.58 * f);
  } else if (type === 'slider') {
    // Deslizamiento lateral marcado con ligera caída
    x += 0.185 * g.U * Math.sin(Math.PI * tc) * f;
    y += 0.025 * g.U * Math.sin(Math.PI * tc) * f;
  } else if (type === 'splitter') {
    // Mantiene línea alta y se desploma bruscamente al final
    y -= 0.205 * g.U * (tc * (1 - tc ** 5)) * 1.85;
  }

  return {
    x,
    y,
    groundY,
    r: lerp(g.ballR0, g.ballR1, f),
  };
}

function outcomeBallPoint(outcome, g, pitchType, reduceMotion) {
  const def = OUTCOME_ANIMS[outcome.result];
  if (!def) return null;
  const rawS = clamp(outcome.progress ?? 0, 0, 1);
  const s = reduceMotion ? Math.min(1, rawS * 1.15) : rawS;
  const contactAt = clamp(outcome.contactAt ?? 1, 0.35, 1);
  const start = pitchTrajectoryPoint(contactAt, pitchType || 'recta', g);
  const dir = outcome.dir !== undefined
    ? outcome.dir
    : outcome.timingErrorMs === null || outcome.timingErrorMs === undefined
      ? 0
      : outcome.timingErrorMs < -12
        ? -1
        : outcome.timingErrorMs > 12
          ? 1
          : 0;
  const spreadDir = dir === 0 && outcome.result === 'foul' ? 1 : dir;
  const ex = g.cx + spreadDir * def.ex * g.W;
  const ey = def.ey * g.H;
  const baseY = lerp(start.y, ey, s);
  const arcOffset = def.arc * g.H * 4 * s * (1 - s);
  const bounceOffset = def.bounce ? Math.abs(Math.sin(s * Math.PI * 3)) * 0.042 * g.H * (1 - s) : 0;
  const x = lerp(start.x, ex, s);
  const y = baseY - arcOffset - bounceOffset;
  const groundY = lerp(g.plateY, Math.max(g.wallBotY + 4, ey), s);
  const r = lerp(start.r, Math.max(2.2, def.endR * g.U), s);
  return { x, y, groundY, r, s, start, ex, ey, def };
}

/** Dibuja el fondo estático del estadio nocturno (cacheado por tamaño y tramo). */
function paintStadiumBackdrop(ctx, g, theme) {
  const { W, H, U, cx, wallTopY, wallBotY, moundY, plateY } = g;

  // 1. Cielo nocturno degradado
  const sky = ctx.createLinearGradient(0, 0, 0, wallBotY);
  sky.addColorStop(0, theme.skyTop);
  sky.addColorStop(0.65, theme.skyMid);
  sky.addColorStop(1, PALETTE.navyDeep);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, wallBotY + 2);

  // Resplandor azul eléctrico central del estadio
  const glow = ctx.createRadialGradient(cx, wallTopY * 0.55, U * 0.04, cx, wallTopY * 0.7, W * 0.65);
  glow.addColorStop(0, 'rgba(41, 84, 198, 0.36)');
  glow.addColorStop(1, 'rgba(0, 8, 44, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, wallBotY);

  // Estrellas sutiles deterministas en el cielo
  ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
  for (let i = 0; i < 24; i++) {
    const sx = hash01(i * 17 + 3) * W;
    const sy = hash01(i * 29 + 11) * (wallTopY * 0.72);
    const sr = 0.7 + hash01(i * 43 + 5) * 1.1;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Silueta de gradas nocturnas (dos niveles curvos)
  ctx.fillStyle = '#071346';
  ctx.beginPath();
  ctx.moveTo(0, wallTopY);
  ctx.quadraticCurveTo(cx, wallTopY - H * 0.13, W, wallTopY);
  ctx.lineTo(W, wallBotY);
  ctx.lineTo(0, wallBotY);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(58, 99, 216, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, wallTopY - H * 0.02);
  ctx.quadraticCurveTo(cx, wallTopY - H * 0.11, W, wallTopY - H * 0.02);
  ctx.stroke();

  // Puntos sutiles de público/luces en gradas
  for (let i = 0; i < 38; i++) {
    const frac = (i + 0.5) / 38;
    const gx = frac * W;
    const arch = Math.sin(frac * Math.PI);
    const gy = wallTopY - arch * H * 0.068 + (hash01(i * 13 + 7) - 0.5) * (H * 0.025);
    ctx.fillStyle = i % 7 === 0 ? theme.accent : 'rgba(185, 198, 238, 0.32)';
    ctx.beginPath();
    ctx.arc(gx, gy, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Torres de reflectores simétricas + haces cónicos suaves
  const towerXs = [W * 0.11, W * 0.89];
  const towerTopY = H * 0.06;
  const bankW = Math.max(22, U * 0.095);
  const bankH = Math.max(10, U * 0.042);

  for (let idx = 0; idx < towerXs.length; idx++) {
    const tx = towerXs[idx];
    const dir = idx === 0 ? 1 : -1;

    // Haz de luz cónico hacia el diamante
    const beam = ctx.createLinearGradient(tx, towerTopY, cx, moundY + H * 0.18);
    beam.addColorStop(0, `rgba(210, 228, 255, ${theme.beamAlpha})`);
    beam.addColorStop(0.65, `rgba(41, 84, 198, ${theme.beamAlpha * 0.45})`);
    beam.addColorStop(1, 'rgba(0, 8, 44, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(tx - bankW * 0.3, towerTopY + bankH);
    ctx.lineTo(tx + bankW * 0.3, towerTopY + bankH);
    ctx.lineTo(cx + dir * W * 0.28, plateY);
    ctx.lineTo(cx - dir * W * 0.22, plateY);
    ctx.closePath();
    ctx.fill();

    // Poste de torre
    ctx.strokeStyle = '#33488C';
    ctx.lineWidth = Math.max(2.5, U * 0.009);
    ctx.beginPath();
    ctx.moveTo(tx, towerTopY + bankH);
    ctx.lineTo(tx, wallTopY + 4);
    ctx.stroke();

    // Panel de focos
    ctx.fillStyle = PALETTE.panelHigh;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    roundedRectPath(ctx, tx - bankW / 2, towerTopY, bankW, bankH, 3);
    ctx.fill();
    ctx.stroke();

    // Bombillos encendidos (2 filas de 4)
    ctx.fillStyle = '#FFFCE0';
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        const bx = tx - bankW * 0.36 + (c / 3) * bankW * 0.72;
        const by = towerTopY + bankH * (0.3 + r * 0.4);
        ctx.beginPath();
        ctx.arc(bx, by, Math.max(1.2, bankH * 0.13), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // 4. Barda del jardín (outfield wall) + postes de foul
  const wallGrad = ctx.createLinearGradient(0, wallTopY, 0, wallBotY);
  wallGrad.addColorStop(0, '#0E2672');
  wallGrad.addColorStop(1, '#071444');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, wallTopY, W, wallBotY - wallTopY);

  // Riel superior amarillo de jonrón (símbolo icónico del límite del parque)
  ctx.fillStyle = theme.wallTrim;
  ctx.fillRect(0, wallTopY, W, Math.max(2.5, H * 0.011));
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(0, wallBotY - 1.5, W, 2);

  // Paneles discretos en la barda (sin texto diminuto)
  ctx.strokeStyle = 'rgba(185, 198, 238, 0.22)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    const px = (W / 6) * i;
    ctx.beginPath();
    ctx.moveTo(px, wallTopY + 3);
    ctx.lineTo(px, wallBotY - 2);
    ctx.stroke();
  }

  // Postes de foul en los extremos
  ctx.strokeStyle = PALETTE.yellow;
  ctx.lineWidth = Math.max(2.5, U * 0.009);
  for (const fx of [W * 0.055, W * 0.945]) {
    ctx.beginPath();
    ctx.moveTo(fx, wallTopY - H * 0.14);
    ctx.lineTo(fx, wallBotY);
    ctx.stroke();
  }

  // 5. Césped nocturno con franjas de corte en perspectiva
  const fieldH = H - wallBotY;
  const grassGrad = ctx.createLinearGradient(0, wallBotY, 0, H);
  grassGrad.addColorStop(0, '#0A2E23');
  grassGrad.addColorStop(0.55, PALETTE.grassDark);
  grassGrad.addColorStop(1, '#092A20');
  ctx.fillStyle = grassGrad;
  ctx.fillRect(0, wallBotY, W, fieldH);

  // Franjas de corte radiales desde home
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, wallBotY, W, fieldH);
  ctx.clip();
  ctx.fillStyle = 'rgba(25, 92, 68, 0.34)';
  for (let s = -4; s <= 4; s += 2) {
    ctx.beginPath();
    ctx.moveTo(cx, plateY + 12);
    ctx.lineTo(cx + s * W * 0.14, wallBotY);
    ctx.lineTo(cx + (s + 1) * W * 0.14, wallBotY);
    ctx.closePath();
    ctx.fill();
  }

  // Arco de tierra del infield
  ctx.fillStyle = 'rgba(87, 67, 52, 0.42)';
  ctx.beginPath();
  ctx.ellipse(cx, plateY + U * 0.02, U * 0.62, H * 0.27, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  // Líneas de foul blancas en perspectiva
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = Math.max(1.8, U * 0.0065);
  ctx.beginPath();
  ctx.moveTo(cx, plateY + 4);
  ctx.lineTo(W * 0.055, wallBotY);
  ctx.moveTo(cx, plateY + 4);
  ctx.lineTo(W * 0.945, wallBotY);
  ctx.stroke();

  // Montículo del lanzador
  const moundGrad = ctx.createRadialGradient(cx, moundY, U * 0.015, cx, moundY + U * 0.01, U * 0.145);
  moundGrad.addColorStop(0, PALETTE.dirtLight);
  moundGrad.addColorStop(1, PALETTE.dirt);
  ctx.fillStyle = moundGrad;
  ctx.beginPath();
  ctx.ellipse(cx, moundY + U * 0.012, U * 0.135, U * 0.036, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(2, 1, 0, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Goma de lanzar (pitcher's rubber)
  ctx.fillStyle = PALETTE.white;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.2;
  ctx.fillRect(cx - U * 0.032, moundY + U * 0.004, U * 0.064, Math.max(3, U * 0.011));
  ctx.strokeRect(cx - U * 0.032, moundY + U * 0.004, U * 0.064, Math.max(3, U * 0.011));

  // Círculo de tierra de home
  const homeDirt = ctx.createRadialGradient(cx, plateY, U * 0.04, cx, plateY, U * 0.34);
  homeDirt.addColorStop(0, PALETTE.dirtLight);
  homeDirt.addColorStop(1, PALETTE.dirt);
  ctx.fillStyle = homeDirt;
  ctx.beginPath();
  ctx.ellipse(cx, plateY + U * 0.01, U * 0.36, U * 0.125, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cajas de bateo (sutiles líneas de cal)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 1.6;
  const boxW = U * 0.11;
  const boxH = U * 0.13;
  const boxGap = U * 0.115;
  ctx.strokeRect(cx - boxGap - boxW, plateY - boxH * 0.48, boxW, boxH);
  ctx.strokeRect(cx + boxGap, plateY - boxH * 0.48, boxW, boxH);
  ctx.restore();
}

function drawHomePlate(ctx, g) {
  const { cx, plateY, U } = g;
  const pw = 0.072 * U;
  const topY = plateY - 0.022 * U;
  const midY = plateY + 0.018 * U;
  const tipY = plateY + 0.056 * U;

  ctx.save();
  ctx.fillStyle = PALETTE.white;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = Math.max(2, 0.007 * U);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - pw, topY);
  ctx.lineTo(cx + pw, topY);
  ctx.lineTo(cx + pw, midY);
  ctx.lineTo(cx, tipY);
  ctx.lineTo(cx - pw, midY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawPitcher(ctx, g, view, theme, prefs) {
  const { cx, moundY, U } = g;
  const phase = view.phase || 'idle';
  const p = phase === 'windup'
    ? clamp(view.windupProgress ?? 0, 0, 1)
    : phase === 'idle' || phase === 'paused'
      ? 0
      : 1;
  const accent = view.pitcherAccent || theme.accent;
  const legLift = phase === 'windup' && !prefs.reduceMotion ? Math.sin(clamp(p / 0.72, 0, 1) * Math.PI) : 0;
  const stride = phase === 'windup' ? clamp((p - 0.65) / 0.35, 0, 1) : (phase === 'idle' ? 0 : 1);
  const leanY = stride * 0.008 * U;

  ctx.save();
  // Sombra sobre el montículo
  ctx.fillStyle = 'rgba(0, 8, 44, 0.45)';
  ctx.beginPath();
  ctx.ellipse(cx, moundY + 0.01 * U, 0.052 * U, 0.014 * U, 0, 0, Math.PI * 2);
  ctx.fill();

  const lw = Math.max(2.2, 0.009 * U);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Piernas (pantalón blanco + medias con acento del tramo)
  const hipY = moundY - 0.048 * U + leanY;
  // Pierna de apoyo (derecha)
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = Math.max(6, 0.023 * U);
  ctx.beginPath();
  ctx.moveTo(cx + 0.012 * U, hipY);
  ctx.lineTo(cx + 0.022 * U, moundY + 0.006 * U);
  ctx.stroke();
  ctx.strokeStyle = '#E6ECF8';
  ctx.lineWidth = Math.max(3.5, 0.015 * U);
  ctx.stroke();

  // Pierna delantera (se levanta en windup y avanza al soltar)
  const footX = cx - 0.018 * U - stride * 0.016 * U;
  const footY = moundY + 0.008 * U - legLift * 0.036 * U + stride * 0.008 * U;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = Math.max(6, 0.023 * U);
  ctx.beginPath();
  ctx.moveTo(cx - 0.012 * U, hipY);
  ctx.lineTo(footX, footY);
  ctx.stroke();
  ctx.strokeStyle = '#E6ECF8';
  ctx.lineWidth = Math.max(3.5, 0.015 * U);
  ctx.stroke();

  // Torso (camiseta Parley + franja del tramo)
  const torsoX = cx - 0.028 * U;
  const torsoY = moundY - 0.104 * U + leanY;
  const torsoW = 0.058 * U;
  const torsoH = 0.062 * U;
  ctx.fillStyle = PALETTE.panelHigh;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = lw;
  roundedRectPath(ctx, torsoX, torsoY, torsoW, torsoH, 0.014 * U);
  ctx.fill();
  ctx.stroke();

  // Franja de acento del tramo en el pecho
  ctx.fillStyle = accent;
  ctx.fillRect(torsoX + 2, torsoY + torsoH * 0.34, torsoW - 4, torsoH * 0.24);

  // Brazo del guante (izquierdo)
  const gx = cx - 0.036 * U - stride * 0.012 * U;
  const gy = moundY - 0.062 * U + leanY;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = Math.max(5, 0.018 * U);
  ctx.beginPath();
  ctx.moveTo(cx - 0.022 * U, moundY - 0.088 * U + leanY);
  ctx.lineTo(gx, gy);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.panelHigh;
  ctx.lineWidth = Math.max(2.8, 0.011 * U);
  ctx.stroke();
  // Guante de cuero
  ctx.fillStyle = '#9C5C2E';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(gx, gy, Math.max(3.5, 0.014 * U), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Brazo de lanzar (derecho articulado)
  const sh = pitcherShoulder(g);
  const hp = pitcherHand(g, p);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = Math.max(5.5, 0.02 * U);
  ctx.beginPath();
  ctx.moveTo(sh.x, sh.y + leanY);
  ctx.lineTo(hp.x, hp.y + leanY);
  ctx.stroke();
  ctx.strokeStyle = accent;
  ctx.lineWidth = Math.max(3, 0.012 * U);
  ctx.stroke();

  // Cabeza + gorra con acento del tramo
  const headX = cx + 0.001 * U;
  const headY = moundY - 0.128 * U + leanY;
  const headR = Math.max(5.5, 0.024 * U);
  ctx.fillStyle = '#D19A6E';
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.arc(headX, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Gorra
  const capLift = view.outcome?.isRoundEnd ? -0.01 * U : 0;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(headX, headY - headR * 0.18 + capLift, headR * 1.05, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Visera
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(headX - headR * 0.9, headY - headR * 0.25 + capLift, headR * 1.85, Math.max(2, headR * 0.25));

  // Destello mínimo en la mano al soltar el lanzamiento (pista visual de ritmo)
  if (phase === 'flight' && !prefs.reduceFlashes) {
    const t = view.flightProgress ?? 0;
    if (t >= 0 && t < 0.14) {
      const k = 1 - t / 0.14;
      ctx.globalAlpha = k * 0.85;
      ctx.strokeStyle = PALETTE.yellow;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(hp.x, hp.y, lerp(0.014 * U, 0.044 * U, 1 - k), 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Anillo de timing SIEMPRE ACTIVO (D-35).
 * Diferencia lejanía / acercamiento / punto dulce mediante:
 *   - retículo fijo con 4 muescas cardinales en el radio objetivo,
 *   - estilo de trazo (discontinuo → sólido → doble aro grueso),
 *   - expansión de diamantes en las muescas cuando entra en la ventana perfecta,
 *   - además de color de alto contraste.
 */
function drawTimingRing(ctx, g, view) {
  const { cx, ballY1, targetR, outerRingR, U } = g;
  const phase = view.phase || 'idle';
  const showFixed = phase === 'windup' || phase === 'flight' || phase === 'result' || phase === 'paused';
  if (!showFixed) return;

  const flightMs = Math.max(120, view.pitch?.flightMs ?? 520);
  const perfectMs = Math.max(30, view.perfectWindowMs ?? 120);
  const sweetHalfNorm = (perfectMs * 0.5) / flightMs;
  const t = view.flightProgress ?? 0;

  const isOutcomeNoContact = phase === 'result' && view.outcome
    && (view.outcome.result === 'abanicada' || view.outcome.result === 'strike');
  const showClosing = (phase === 'flight' || isOutcomeNoContact) && t >= 0 && t <= 1.16;
  const allowSweetFlash = view.showSweetSpotFlash !== undefined
    ? Boolean(view.showSweetSpotFlash)
    : showSweetSpotFlash(view.level ?? 1, view.isPractice);
  const inSweet = allowSweetFlash && showClosing && Math.abs(t - 1) <= sweetHalfNorm;

  ctx.save();
  // 1. Retículo fijo del punto dulce (siempre visible durante el turno)
  const baseAlpha = phase === 'windup' || phase === 'paused' ? 0.58 : (phase === 'result' && !isOutcomeNoContact ? 0.25 : 0.92);
  ctx.globalAlpha = baseAlpha;

  // Fondo semitransparente para contrastar el anillo sobre césped/tierra
  ctx.fillStyle = inSweet ? 'rgba(83, 204, 85, 0.22)' : 'rgba(0, 8, 44, 0.3)';
  ctx.beginPath();
  ctx.arc(cx, ballY1, targetR, 0, Math.PI * 2);
  ctx.fill();

  // Borde oscuro + círculo blanco fijo
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = Math.max(4.5, 0.017 * U);
  ctx.beginPath();
  ctx.arc(cx, ballY1, targetR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = inSweet ? PALETTE.green : PALETTE.white;
  ctx.lineWidth = Math.max(2.2, 0.0085 * U);
  ctx.beginPath();
  ctx.arc(cx, ballY1, targetR, 0, Math.PI * 2);
  ctx.stroke();

  // 4 muescas cardinales (forma geométrica independiente del color)
  const tickSize = inSweet ? Math.max(5.5, 0.022 * U) : Math.max(3.5, 0.014 * U);
  ctx.fillStyle = inSweet ? PALETTE.yellow : PALETTE.white;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const tx = cx + Math.cos(ang) * (targetR + tickSize * 0.55);
    const ty = ballY1 + Math.sin(ang) * (targetR + tickSize * 0.55);
    ctx.beginPath();
    ctx.moveTo(tx, ty - tickSize * 0.65);
    ctx.lineTo(tx + tickSize * 0.65, ty);
    ctx.lineTo(tx, ty + tickSize * 0.65);
    ctx.lineTo(tx - tickSize * 0.65, ty);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 2. Anillo móvil que se cierra al compás exacto del vuelo
  if (showClosing) {
    const tc = clamp(t, 0, 1);
    const r = lerp(outerRingR, targetR, tc);
    const fade = t > 1 ? clamp(1 - (t - 1) / 0.16, 0, 1) : clamp(t / 0.14, 0, 1);
    const nearSweet = !inSweet && t >= Math.max(0.58, 1 - sweetHalfNorm - 0.18) && t <= 1 + sweetHalfNorm;

    ctx.globalAlpha = fade;
    ctx.beginPath();
    ctx.arc(cx, ballY1, r, 0, Math.PI * 2);

    if (inSweet) {
      // Punto dulce: doble trazo grueso sólido (inconfundible sin color)
      ctx.setLineDash([]);
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = Math.max(8, 0.028 * U);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.green;
      ctx.lineWidth = Math.max(5.2, 0.018 * U);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.yellow;
      ctx.lineWidth = Math.max(2.2, 0.008 * U);
      ctx.stroke();
    } else if (nearSweet) {
      // Acercándose: trazo sólido amarillo grueso con contorno oscuro
      ctx.setLineDash([]);
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = Math.max(6, 0.021 * U);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.yellow;
      ctx.lineWidth = Math.max(3.6, 0.013 * U);
      ctx.stroke();
    } else {
      // Lejos: trazo discontinuo fino (cambio de forma + grosor al acercarse)
      ctx.setLineDash([Math.max(7, 0.026 * U), Math.max(5, 0.019 * U)]);
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = Math.max(4, 0.014 * U);
      ctx.stroke();
      ctx.strokeStyle = view.isPractice ? PALETTE.yellow : PALETTE.softText;
      ctx.lineWidth = Math.max(2.2, 0.008 * U);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  ctx.restore();
}

function drawPitchTrail(ctx, g, t, type, flightMs, reduceMotion) {
  const vis = PITCH_VISUALS[type] || PITCH_VISUALS.recta;
  const steps = reduceMotion ? 4 : 7;
  const dt = 24 / Math.max(150, flightMs);

  ctx.save();
  for (let i = steps; i >= 1; i--) {
    const tp = t - i * dt;
    if (tp <= 0.01) continue;
    const pt = pitchTrajectoryPoint(tp, type, g, flightMs);
    const alpha = (1 - i / (steps + 1)) * 0.62;
    ctx.globalAlpha = alpha;

    if (vis.pattern === 'rings') {
      // Cambio: aros huecos transversales (delatan velocidad más baja)
      ctx.strokeStyle = vis.color;
      ctx.lineWidth = Math.max(1.8, pt.r * 0.22);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r * 1.1, 0, Math.PI * 2);
      ctx.stroke();
    } else if (vis.pattern === 'dots') {
      // Curva: perlas sólidas con borde oscuro siguiendo el arco alto
      ctx.fillStyle = vis.color;
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(2, pt.r * 0.72), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (vis.pattern === 'chevrons') {
      // Slider: marcas diagonales laterales
      const sz = Math.max(3, pt.r * 0.95);
      ctx.strokeStyle = vis.color;
      ctx.lineWidth = Math.max(2, pt.r * 0.26);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pt.x - sz * 0.6, pt.y - sz * 0.5);
      ctx.lineTo(pt.x + sz * 0.4, pt.y);
      ctx.lineTo(pt.x - sz * 0.6, pt.y + sz * 0.5);
      ctx.stroke();
    } else if (vis.pattern === 'drop') {
      // Splitter: marcas en "V" hacia abajo (caída brusca)
      const sz = Math.max(3, pt.r * 0.9);
      ctx.strokeStyle = vis.color;
      ctx.lineWidth = Math.max(2.2, pt.r * 0.28);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pt.x - sz * 0.65, pt.y - sz * 0.3);
      ctx.lineTo(pt.x, pt.y + sz * 0.55);
      ctx.lineTo(pt.x + sz * 0.65, pt.y - sz * 0.3);
      ctx.stroke();
    } else {
      // Recta: estela blanca limpia y firme
      ctx.fillStyle = vis.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(1.8, pt.r * 0.85), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawBaseball(ctx, x, y, r, spinAngle) {
  const rad = Math.max(2, r);
  ctx.save();
  ctx.translate(x, y);

  // Cuerpo de la pelota
  ctx.fillStyle = PALETTE.white;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = Math.max(1.4, rad * 0.14);
  ctx.beginPath();
  ctx.arc(0, 0, rad, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Costuras rojas (cuando es lo suficientemente grande para verse clara)
  if (rad >= 5.5) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, rad - 1, 0, Math.PI * 2);
    ctx.clip();
    ctx.rotate(spinAngle);
    ctx.strokeStyle = PALETTE.red;
    ctx.lineWidth = Math.max(1.2, rad * 0.13);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-rad * 0.72, 0, rad * 0.72, -0.85, 0.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rad * 0.72, 0, rad * 0.72, Math.PI - 0.85, Math.PI + 0.85);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawBat(ctx, g, view, reduceMotion) {
  if (view.phase === 'idle') return;
  const { cx, plateY, U } = g;
  const rawS = clamp(view.swingProgress ?? 0, 0, 1);
  const s = reduceMotion ? (rawS > 0 ? 1 : 0) : easeOutCubic(rawS);
  const ang = lerp(-1.02, -3.28, s);
  const px = cx + 0.31 * U;
  const py = plateY + 0.075 * U;
  const len = 0.48 * U;

  const swingFx = view.cosmetics?.['efecto-swing'] ?? null;
  const isStarBat = view.cosmetics?.bate === 'bate-estelar';

  ctx.save();
  // Estela del swing (personalizada según cosmético equipado, D-39; omitida con reduceMotion)
  if (!reduceMotion && rawS > 0.04 && rawS < 0.92) {
    if (swingFx === 'swing-fuego') {
      ctx.strokeStyle = 'rgba(255, 107, 109, 0.44)';
      ctx.lineWidth = Math.max(13, 0.056 * U);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(px, py, len * 0.76, ang, Math.min(-1.02, ang + 0.72), false);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(245, 229, 37, 0.5)';
      ctx.lineWidth = Math.max(6, 0.024 * U);
      ctx.beginPath();
      ctx.arc(px, py, len * 0.76, ang, Math.min(-1.02, ang + 0.56), false);
      ctx.stroke();
    } else if (swingFx === 'swing-chispas') {
      ctx.strokeStyle = 'rgba(124, 192, 255, 0.36)';
      ctx.lineWidth = Math.max(10, 0.045 * U);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(px, py, len * 0.76, ang, Math.min(-1.02, ang + 0.65), false);
      ctx.stroke();
      ctx.fillStyle = PALETTE.yellow;
      for (let sp = 0; sp < 4; sp++) {
        const sa = ang + 0.14 * sp;
        if (sa > -1.02) break;
        const sr = len * (0.68 + (sp % 2) * 0.14);
        ctx.beginPath();
        ctx.arc(px + Math.cos(sa) * sr, py + Math.sin(sa) * sr, Math.max(2, 0.009 * U), 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = 'rgba(245, 229, 37, 0.28)';
      ctx.lineWidth = Math.max(10, 0.045 * U);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(px, py, len * 0.76, ang, Math.min(-1.02, ang + 0.65), false);
      ctx.stroke();
    }
  }

  ctx.translate(px, py);
  ctx.rotate(ang);

  const gripLen = len * 0.28;
  const knobR = Math.max(3.5, 0.015 * U);
  const handleW = Math.max(4.5, 0.016 * U);
  const barrelW = Math.max(10, 0.036 * U);

  // Silueta de bate con contorno negro
  ctx.fillStyle = isStarBat ? PALETTE.yellow : PALETTE.wood;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = Math.max(2, 0.008 * U);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -handleW * 0.5);
  ctx.lineTo(gripLen, -handleW * 0.6);
  ctx.lineTo(len - barrelW * 0.5, -barrelW * 0.5);
  ctx.arc(len - barrelW * 0.5, 0, barrelW * 0.5, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(gripLen, handleW * 0.6);
  ctx.lineTo(0, handleW * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Brillo superior del barril
  ctx.strokeStyle = isStarBat ? '#FFFCE0' : PALETTE.woodLight;
  ctx.lineWidth = Math.max(1.5, 0.005 * U);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(len * 0.42, -barrelW * 0.16);
  ctx.lineTo(len * 0.88, -barrelW * 0.18);
  ctx.stroke();

  if (isStarBat) {
    ctx.fillStyle = PALETTE.blueElec;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1;
    drawStar5(ctx, len * 0.68, 0, Math.max(3, barrelW * 0.3));
  }

  // Cinta del mango
  ctx.fillStyle = isStarBat ? PALETTE.blueElec : PALETTE.red;
  ctx.fillRect(knobR * 0.8, -handleW * 0.52, gripLen * 0.8, handleW * 1.04);

  // Pomo del bate
  ctx.fillStyle = isStarBat ? PALETTE.yellow : PALETTE.wood;
  ctx.beginPath();
  ctx.arc(0, 0, knobR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawContactEffects(ctx, g, outcome, pitchType, prefs, cosmetics = null) {
  const s = clamp(outcome.progress ?? 0, 0, 1);
  const { cx, ballY1, wallTopY, U, W, H } = g;
  const res = outcome.result;

  ctx.save();
  // 1. Anillo de impacto en el punto de contacto
  if (res === 'jonron' || res === 'hit' || res === 'foul' || res === 'rolata' || res === 'elevado') {
    const ringLife = clamp(s / 0.35, 0, 1);
    if (ringLife < 1) {
      const contactPt = pitchTrajectoryPoint(clamp(outcome.contactAt ?? 1, 0.4, 1), pitchType || 'recta', g);
      const isHr = res === 'jonron';
      const maxR = isHr ? 0.18 * U : 0.105 * U;
      const r = prefs.reduceFlashes ? maxR * 0.65 : lerp(0.03 * U, maxR, easeOutCubic(ringLife));
      ctx.globalAlpha = (1 - ringLife) * (isHr ? 0.9 : 0.65);
      ctx.strokeStyle = isHr ? PALETTE.yellow : res === 'hit' ? PALETTE.green : PALETTE.white;
      ctx.lineWidth = isHr ? Math.max(4, 0.015 * U) : Math.max(2.5, 0.009 * U);
      ctx.beginPath();
      ctx.arc(contactPt.x, contactPt.y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (res === 'strike' || res === 'abanicada') {
    // Impacto sutil en el guante del receptor
    const mittK = clamp((s - 0.05) / 0.35, 0, 1);
    if (mittK > 0 && mittK < 1) {
      ctx.globalAlpha = (1 - mittK) * 0.55;
      ctx.strokeStyle = PALETTE.redText;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, g.catchY - 0.02 * U, lerp(0.02 * U, 0.08 * U, mittK), 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 2. Celebración detrás de la barda en JONRÓN (respeta reduceMotion y reduceFlashes)
  if (res === 'jonron') {
    const hasFireworks = cosmetics?.celebracion === 'jonron-fuegos';
    if (prefs.reduceMotion || prefs.reduceFlashes) {
      // Estrellas estáticas doradas sobre la barda (sin parpadeo ni explosión)
      ctx.globalAlpha = 0.85 * (1 - clamp((s - 0.78) / 0.22, 0, 1));
      ctx.fillStyle = PALETTE.yellow;
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.5;
      const starPositions = [
        [W * 0.28, wallTopY - H * 0.08],
        [W * 0.5, wallTopY - H * 0.13],
        [W * 0.72, wallTopY - H * 0.08],
      ];
      if (hasFireworks) {
        starPositions.push([W * 0.16, wallTopY - H * 0.12], [W * 0.84, wallTopY - H * 0.12]);
      }
      for (const [sx, sy] of starPositions) {
        drawStar5(ctx, sx, sy, Math.max(6, 0.024 * U));
      }
    } else {
      // Fuegos suaves (una sola floración continua por explosión, sin estroboscópico)
      const bursts = [
        { x: W * 0.26, y: wallTopY - H * 0.11, start: 0.18, color: PALETTE.yellow },
        { x: W * 0.74, y: wallTopY - H * 0.12, start: 0.28, color: PALETTE.green },
      ];
      if ((outcome.streak ?? 0) >= 2 || outcome.isSweep || hasFireworks) {
        bursts.push({ x: W * 0.5, y: wallTopY - H * 0.16, start: 0.22, color: PALETTE.redText });
      }
      if (hasFireworks) {
        bursts.push(
          { x: W * 0.14, y: wallTopY - H * 0.14, start: 0.34, color: '#7CC0FF' },
          { x: W * 0.86, y: wallTopY - H * 0.15, start: 0.4, color: PALETTE.yellow },
        );
      }
      for (let bIdx = 0; bIdx < bursts.length; bIdx++) {
        const b = bursts[bIdx];
        const bk = clamp((s - b.start) / 0.58, 0, 1);
        if (bk <= 0 || bk >= 1) continue;
        const spread = easeOutCubic(bk) * Math.max(26, 0.115 * U);
        const alpha = (1 - bk) * 0.92;
        ctx.globalAlpha = alpha;
        const rays = 10;
        for (let r = 0; r < rays; r++) {
          const ang = (r / rays) * Math.PI * 2 + bIdx * 0.3;
          const px = b.x + Math.cos(ang) * spread;
          const py = b.y + Math.sin(ang) * spread + bk * bk * 10;
          ctx.fillStyle = r % 2 === 0 ? b.color : PALETTE.white;
          ctx.beginPath();
          ctx.arc(px, py, Math.max(1.8, (1 - bk * 0.5) * 3.2), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  ctx.restore();
}

function drawStar5(ctx, cx, cy, outerR) {
  const innerR = outerR * 0.46;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/**
 * Crea el renderizador Canvas 2D del Derby de Jonrones.
 * @param {HTMLCanvasElement} canvas
 * @param {{ getPrefs?: () => { reduceMotion?: boolean, reduceFlashes?: boolean } }} [options]
 */
export function createDerbyRenderer(canvas, { getPrefs } = {}) {
  if (!canvas || typeof canvas.getContext !== 'function') {
    throw new TypeError('createDerbyRenderer requiere un elemento <canvas> válido');
  }
  const ctx = canvas.getContext('2d');
  let destroyed = false;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let geom = computeGeom(360, 280);

  // Cache del fondo estático del estadio por (width, height, dpr, tier)
  let backdropCanvas = null;
  let backdropKey = '';

  function readPrefs() {
    const raw = typeof getPrefs === 'function' ? getPrefs() : null;
    return {
      reduceMotion: Boolean(raw?.reduceMotion),
      reduceFlashes: Boolean(raw?.reduceFlashes),
    };
  }

  function resize() {
    if (destroyed) return { width, height, dpr };
    const rect = typeof canvas.getBoundingClientRect === 'function'
      ? canvas.getBoundingClientRect()
      : null;
    const nextW = Math.round(rect?.width || canvas.clientWidth || canvas.width || 360);
    const nextH = Math.round(rect?.height || canvas.clientHeight || canvas.height || 280);
    const nextDpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;

    width = Math.max(1, nextW);
    height = Math.max(1, nextH);
    dpr = nextDpr;

    const targetW = Math.round(width * dpr);
    const targetH = Math.round(height * dpr);
    if (canvas.width !== targetW) canvas.width = targetW;
    if (canvas.height !== targetH) canvas.height = targetH;

    geom = computeGeom(width, height);
    backdropKey = '';
    return { width, height, dpr };
  }

  function drawBackdrop(theme) {
    const key = `${width}x${height}@${dpr}:${theme.tier}`;
    if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
      if (backdropKey !== key) {
        if (!backdropCanvas) backdropCanvas = document.createElement('canvas');
        backdropCanvas.width = Math.round(width * dpr);
        backdropCanvas.height = Math.round(height * dpr);
        const bctx = backdropCanvas.getContext('2d');
        if (bctx) {
          bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          bctx.clearRect(0, 0, width, height);
          paintStadiumBackdrop(bctx, geom, theme);
          backdropKey = key;
        }
      }
      if (backdropCanvas && backdropKey === key) {
        ctx.drawImage(backdropCanvas, 0, 0, width, height);
        return;
      }
    }
    paintStadiumBackdrop(ctx, geom, theme);
  }

  function render(view = {}) {
    if (destroyed || !ctx) return;

    // Auto-sincronizar si cambió el contenedor sin llamar resize() explícito
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    if (cw > 0 && ch > 0 && (Math.abs(cw - width) > 1 || Math.abs(ch - height) > 1)) {
      resize();
    }

    const prefs = readPrefs();
    const v = view || {};
    const theme = resolveTier(v.tier);
    const phase = v.phase || 'idle';
    const pitchType = v.pitch?.type || 'recta';
    const flightMs = v.pitch?.flightMs ?? 520;
    const outcome = v.outcome || null;
    const isHrResult = phase === 'result' && outcome?.result === 'jonron';

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // Cámara: seguimiento suave en jonrón y micro-sacudida al impacto (0 con reduceMotion)
    if (isHrResult && !prefs.reduceMotion) {
      const s = clamp(outcome.progress ?? 0, 0, 1);
      const zoom = 1 + 0.12 * Math.sin(clamp(s, 0, 0.85) * Math.PI * 0.9);
      const panY = 0.055 * height * Math.sin(clamp(s, 0, 0.9) * Math.PI);
      const shakeAmp = s < 0.16 ? (1 - s / 0.16) * 3.5 : 0;
      const sx = shakeAmp * Math.sin(s * 95);
      const sy = shakeAmp * Math.cos(s * 110);
      ctx.translate(geom.cx + sx, geom.wallBotY + sy + panY);
      ctx.scale(zoom, zoom);
      ctx.translate(-geom.cx, -geom.wallBotY);
    }

    // 1. Fondo del estadio nocturno
    drawBackdrop(theme);

    // 2. Lanzador en el montículo
    drawPitcher(ctx, geom, v, theme, prefs);

    // 3. Plato de home
    drawHomePlate(ctx, geom);

    // 4. Anillo de timing siempre activo (D-35)
    drawTimingRing(ctx, geom, v);

    // 5. Efectos de contacto / fuegos detrás de la barda (antes de la pelota de HR para que resalte)
    if (phase === 'result' && outcome) {
      drawContactEffects(ctx, geom, outcome, pitchType, prefs, v.cosmetics);
    }

    // 6. Pelota y estela diferenciada
    const spinBase = prefs.reduceMotion ? 0 : ((v.now ?? 0) * 0.012);
    if (phase === 'windup') {
      const hp = pitcherHand(geom, clamp(v.windupProgress ?? 0, 0, 1));
      drawBaseball(ctx, hp.x, hp.y, geom.ballR0 * 1.15, 0);
    } else if (phase === 'flight') {
      const t = v.flightProgress ?? 0;
      const pt = pitchTrajectoryPoint(t, pitchType, geom, flightMs);
      // Sombra proyectada en el campo
      ctx.fillStyle = 'rgba(0, 8, 44, 0.36)';
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.groundY, pt.r * 0.95, Math.max(1.5, pt.r * 0.34), 0, 0, Math.PI * 2);
      ctx.fill();
      drawPitchTrail(ctx, geom, t, pitchType, flightMs, prefs.reduceMotion);
      drawBaseball(ctx, pt.x, pt.y, pt.r, spinBase);
    } else if (phase === 'result' && outcome) {
      if (outcome.result === 'abanicada' || outcome.result === 'strike') {
        const t = v.flightProgress ?? 1.15;
        const pt = pitchTrajectoryPoint(t, pitchType, geom, flightMs);
        drawPitchTrail(ctx, geom, Math.min(t, 1.05), pitchType, flightMs, prefs.reduceMotion);
        drawBaseball(ctx, pt.x, pt.y, pt.r, spinBase);
      } else {
        const hitPt = outcomeBallPoint(outcome, geom, pitchType, prefs.reduceMotion);
        if (hitPt) {
          // Sombra en el césped
          if (hitPt.y < geom.wallBotY || outcome.result !== 'jonron') {
            ctx.fillStyle = 'rgba(0, 8, 44, 0.3)';
            ctx.beginPath();
            ctx.ellipse(hitPt.x, hitPt.groundY, Math.max(2, hitPt.r * 0.9), Math.max(1.4, hitPt.r * 0.32), 0, 0, Math.PI * 2);
            ctx.fill();
          }
          // Estela del batazo
          const trailColor = outcome.result === 'jonron'
            ? PALETTE.yellow
            : outcome.result === 'hit'
              ? PALETTE.greenText
              : PALETTE.white;
          const steps = prefs.reduceMotion ? 3 : 6;
          ctx.save();
          for (let i = steps; i >= 1; i--) {
            const sp = Math.max(0, hitPt.s - i * 0.032);
            const gx = lerp(hitPt.start.x, hitPt.ex, sp);
            const gy = lerp(hitPt.start.y, hitPt.ey, sp) - hitPt.def.arc * geom.H * 4 * sp * (1 - sp);
            ctx.globalAlpha = (1 - i / (steps + 1)) * 0.52;
            ctx.fillStyle = trailColor;
            ctx.beginPath();
            ctx.arc(gx, gy, Math.max(1.6, hitPt.r * 0.8), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
          drawBaseball(ctx, hitPt.x, hitPt.y, hitPt.r, spinBase * 1.4);
        }
      }
    }

    // 7. Bate (sobre la escena del plato)
    drawBat(ctx, geom, v, prefs.reduceMotion);
    ctx.restore();

    // 8. Destello único muy suave en jonrón (≤ 1 destello por jonrón; omitido con reduceFlashes)
    if (isHrResult && !prefs.reduceFlashes && !prefs.reduceMotion) {
      const k = clamp((outcome.progress ?? 0) / 0.14, 0, 1);
      if (k < 1) {
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = `rgba(245, 229, 37, ${(1 - k) * 0.18})`;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
    }
  }

  function destroy() {
    destroyed = true;
    backdropCanvas = null;
    backdropKey = '';
  }

  resize();
  return { resize, render, destroy };
}
