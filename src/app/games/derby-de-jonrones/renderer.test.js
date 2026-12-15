import test from 'node:test';
import assert from 'node:assert/strict';
import { createDerbyRenderer } from './renderer.js';

function makeMockCanvas() {
  const styles = [];
  const ctx2d = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    save() {},
    restore() {},
    setTransform() {},
    clearRect() {},
    translate() {},
    rotate() {},
    scale() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    arc() {},
    ellipse() {},
    clip() {},
    rect() {},
    setLineDash() {},
    drawImage() {},
    fillRect() {},
    strokeRect() {},
    fill() { styles.push(String(this.fillStyle)); },
    stroke() { styles.push(String(this.strokeStyle)); },
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
  };
  const canvas = {
    width: 360,
    height: 280,
    clientWidth: 360,
    clientHeight: 280,
    getContext: (kind) => (kind === '2d' ? ctx2d : null),
  };
  return { canvas, styles };
}

test('D-37 renderer: destello verde inSweet solo en Práctica y Nivel 1, desactivado en Nivel 2+', () => {
  const renderFor = (opts) => {
    const { canvas, styles } = makeMockCanvas();
    const r = createDerbyRenderer(canvas);
    r.render({
      phase: 'flight',
      tier: 1,
      pitch: { type: 'recta', flightMs: 500 },
      flightProgress: 1,
      perfectWindowMs: 80,
      ...opts,
    });
    r.destroy();
    return styles;
  };

  const n1 = renderFor({ level: 1, isPractice: false });
  assert.ok(n1.includes('#53CC55'), 'N1 muestra destello verde en el punto dulce');

  const prac = renderFor({ level: 2, isPractice: true });
  assert.ok(prac.includes('#53CC55'), 'Práctica muestra destello verde en el punto dulce');

  const n2 = renderFor({ level: 2, isPractice: false });
  assert.ok(!n2.includes('#53CC55'), 'N2+ no muestra destello verde en el punto dulce');
});

test('D-39 renderer: cosméticos equipados de bate, swing y jonrón se dibujan sin error', () => {
  const { canvas, styles } = makeMockCanvas();
  const r = createDerbyRenderer(canvas);
  r.render({
    phase: 'result',
    level: 30,
    tier: 4,
    isPractice: false,
    pitch: { type: 'splitter', flightMs: 420 },
    flightProgress: 1,
    swingProgress: 0.5,
    swung: true,
    cosmetics: {
      bate: 'bate-estelar',
      'efecto-swing': 'swing-fuego',
      celebracion: 'jonron-fuegos',
    },
    outcome: { result: 'jonron', distanceFt: 455, timingErrorMs: 0, progress: 0.45, dir: 0, streak: 1 },
  });
  r.destroy();
  assert.ok(styles.includes('#2954C6'), 'Bate estelar usa cinta azul Parley');
  assert.ok(styles.includes('rgba(255, 107, 109, 0.44)'), 'Swing fuego dibuja estela de fuego');
  assert.ok(styles.includes('#7CC0FF'), 'Celebración fuegos artificiales añade ráfaga azul');
});
