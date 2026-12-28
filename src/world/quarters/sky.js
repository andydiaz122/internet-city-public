// A painted horizon behind the goal, as studios put up when the real one is not good enough: canvas on a frame, higher than the wall.
import { linear } from '../../geometry/colour.js';
import { box, tube } from '../../geometry/shapes.js';
import { BATTEN, TIMBER } from './lot.js';

const LEAVES = ['#d98a2b', '#c4651f', '#e0a63c', '#a8431f', '#8a7a2e', '#e8bb58', '#6f7a34'];

/** Where the way of the hundred would go on: between autumn trees, over a hill, toward an evening that never moves. */
function horizon(g, w, h, r) {
  const sky = g.createLinearGradient(0, 0, 0, h * 0.72);
  for (const [at, colour] of [[0, '#4f86b8'], [0.45, '#8db6d2'], [0.78, '#e6d9b6'], [1, '#f6d58e']]) sky.addColorStop(at, colour);
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  const dab = (x, y, a, b, colour, alpha, turn = 0) => { g.globalAlpha = alpha; g.fillStyle = colour; g.beginPath(); g.ellipse(x, y, a, b, turn, 0, 7); g.fill(); };
  const sun = g.createRadialGradient(w * 0.5, h * 0.6, 4, w * 0.5, h * 0.6, h * 0.5);
  sun.addColorStop(0, 'rgba(255,248,214,1)'); sun.addColorStop(0.12, 'rgba(255,236,170,.9)'); sun.addColorStop(1, 'rgba(255,220,140,0)');
  g.fillStyle = sun; g.fillRect(0, 0, w, h);
  for (let c = 0; c < 9; c++) { // clouds, laid in with a wide brush: light on the side of the painted sun, blue below
    const cx = r() * w, cy = h * r.range(0.06, 0.4), size = r.range(0.5, 1.3) * h * 0.16;
    for (let i = 0; i < 26; i++) { const a = r() * 6.3, d = Math.sqrt(r()); dab(cx + Math.cos(a) * d * size * 2.6, cy + Math.sin(a) * d * size * 0.55, size * r.range(0.24, 0.6), size * r.range(0.12, 0.3), i < 11 ? '#a9bccb' : i < 20 ? '#f4ead6' : '#fffaf0', 0.5, r.range(-0.2, 0.2)); }
  }
  g.globalAlpha = 1;
  for (const [y, colour, a, f] of [[0.62, '#8fa6b0', 0.05, 2.1], [0.67, '#7f8f7c', 0.035, 3.4], [0.72, '#8f7a45', 0.025, 5]]) { g.fillStyle = colour; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += w / 60) g.lineTo(x, h * (y - a * Math.sin((x / w) * f * 3 + f))); g.lineTo(w, h); g.fill(); }
  g.fillStyle = '#a58a4a'; g.fillRect(0, h * 0.8, w, h * 0.2);
  g.fillStyle = '#c9b08a'; g.beginPath(); g.moveTo(w * 0.495, h * 0.7); g.lineTo(w * 0.505, h * 0.7); g.lineTo(w * 0.7, h); g.lineTo(w * 0.3, h); g.fill(); // the way
  g.strokeStyle = 'rgba(96,74,50,.55)'; g.lineWidth = 1.6;
  for (let i = 0; i <= 9; i++) { g.beginPath(); g.moveTo(w * (0.495 + 0.001 * i), h * 0.7); g.lineTo(w * (0.3 + (0.4 * i) / 9), h); g.stroke(); }
  for (const side of [-1, 1]) for (let i = 0; i < 13; i++) { // two rows of trees, smaller toward the hill
    const t = i / 12, near = (1 - t) ** 1.9, x = w * (0.5 + side * (0.035 + 0.5 * (1 - t) ** 1.3)), foot = h * (0.715 + 0.24 * near), tall = h * (0.06 + 0.62 * near);
    g.globalAlpha = 1; g.fillStyle = '#4a3625'; g.fillRect(x - tall * 0.022, foot - tall * 0.5, tall * 0.044, tall * 0.5);
    for (let k = 0; k < 90; k++) { const a = r() * 6.3, d = Math.sqrt(r()), px = x + Math.cos(a) * d * tall * 0.36, py = foot - tall * 0.66 + Math.sin(a) * d * tall * 0.34, light = (py < foot - tall * 0.68 ? 0.5 : 0) + (side * (x - px) > 0 ? 0.35 : 0); dab(px, py, tall * r.range(0.03, 0.075), tall * r.range(0.02, 0.05), k < 26 ? '#6b4a22' : r() < light ? '#f0c766' : LEAVES[Math.floor(r() * LEAVES.length)], 0.85, r() * 3); }
  }
  g.globalAlpha = 1;
  g.fillStyle = '#d9d0bc'; g.beginPath(); g.moveTo(w, 0); g.lineTo(w * 0.86, 0); g.bezierCurveTo(w * 0.9, h * 0.1, w * 0.93, h * 0.12, w * 0.955, h * 0.34); g.lineTo(w, h * 0.4); g.fill(); // not finished yet
  g.strokeStyle = 'rgba(70,80,110,.5)'; g.lineWidth = 0.8;
  for (let x = w * 0.87; x < w; x += 42) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h * 0.4); g.stroke(); }
  for (let y = 40; y < h * 0.38; y += 42) { g.beginPath(); g.moveTo(w * 0.93, y); g.lineTo(w, y); g.stroke(); }
  g.fillStyle = 'rgba(40,34,26,.16)';
  for (let x = w / 6; x < w - 10; x += w / 6) g.fillRect(x - 0.8, 0, 1.6, h); // seams of the canvas
}

export function paintedSky(batch, signs, { x, y, z, w, h }, r) {
  const at = batch.at({ x, y, z, ry: Math.PI }), wood = { tint: BATTEN, grime: 0.24 };
  at.add('fabric', box(w, h, 0.05, { base: true }), { tint: linear('#cfc6b2'), grime: 0.14 });
  // The sun stands behind the canvas, so some of the paint shines.
  signs.add(at, { width: w - 0.1, height: h - 0.1, y: h / 2, z: 0.03, sharpness: 56, lit: 0.4 }, (g, a, b) => horizon(g, a, b, r));
  for (const [bw, bh, bx, by] of [[w + 0.3, 0.16, 0, h], [0.16, h, -w / 2 - 0.05, h / 2], [0.16, h, w / 2 + 0.05, h / 2]]) at.add(TIMBER, box(bw, bh, 0.14), { x: bx, y: by, z: 0.02, ...wood });
  for (let i = 0; i <= 5; i++) {
    const px = -w / 2 + 0.2 + (i * (w - 0.4)) / 5;
    at.add(TIMBER, box(0.16, h + y, 0.16), { x: px, y: (h - y) / 2, z: -0.14, ...wood });
    at.add(TIMBER, tube([[px, h * 0.8, -0.2], [px, -y, -4.2]], 0.07, { sides: 6 }), wood);
  }
}
