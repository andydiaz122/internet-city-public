// What lies on tables and desks. Each stands with its foot at y = 0 and its front to +z.
import { BRASS, CHROME, INK, LEAF, PAPER, WHITE, bent, cushion, lathe, linear, once, post, rod, scrawl, shade, sheet, slab, soft, textLines, toned } from './parts.js';
import { tube } from '../../../geometry/shapes.js';
import { random } from '../../../geometry/random.js';

/** A tumbler, full to four fifths. The water has a surface and a foot, the glass an edge that shines. o.drink: tint of what is in it */
function tumbler(kit, { r = 0.034, h = 0.105, full = 0.78, drink = '#e8f0f2', coaster = null }) {
  if (coaster) { kit.add('fabric', lathe('coaster', [[0.0001, 0], [0.046, 0], [0.047, 0.004], [0.0001, 0.004]], 26), { tint: linear(coaster), grime: 0.2, clear: true }); kit = kit.at({ y: 0.004 }); }
  kit.add('clear', lathe('tumbler', [[0.0001, 0.001], [r * 0.86, 0.001], [r * 0.9, 0.006], [r, h]], 30), { tint: [1, 1, 1], grime: 0.03 });
  kit.add('clear', lathe('tumbler inside', [[r * 0.94, h], [r * 0.84, 0.012], [0.0001, 0.01]], 30), { tint: [1, 1, 1], grime: 0.02 });
  kit.add('polish', lathe('tumbler edge', [[r * 0.945, h - 0.0008], [r * 0.97, h + 0.0008], [r, h - 0.0008]].reverse(), 30), { tint: [0.9, 0.93, 0.94], grime: 0.05, clear: true });
  kit.add('clear', lathe('tumbler foot', [[0.0001, 0.0125], [r * 0.82, 0.0125]].reverse(), 24), { tint: [0.9, 0.96, 0.97], grime: 0.08 });
  if (full) kit.add('clear', lathe('water', [[0.0001, 0.012 + (h - 0.02) * full], [r * 0.92, 0.012 + (h - 0.02) * full]].reverse(), 28), { tint: linear(drink), grime: 0.05 });
}

/** A jug of water with a glass turned over beside it. */
function carafe(kit) {
  const profile = [[0.0001, 0.001], [0.05, 0.001], [0.058, 0.02], [0.056, 0.07], [0.034, 0.14], [0.024, 0.18], [0.027, 0.215], [0.033, 0.235]];
  kit.add('clear', lathe('carafe', profile, 32), { tint: [1, 1, 1], grime: 0.03 });
  kit.add('clear', lathe('carafe water', [[0.0001, 0.105], [0.0455, 0.105]].reverse(), 28), { tint: linear('#e8f0f2'), grime: 0.16 });
  kit.add('polish', lathe('carafe lip', [[0.031, 0.2345], [0.033, 0.2365], [0.034, 0.2345]].reverse(), 28), { tint: [0.9, 0.93, 0.94], grime: 0.05, clear: true });
}

/** A mug with what is left of the coffee. */
function mug(kit, { tint = '#c9702f', rest = '#3a2116' }) {
  const glaze = { tint: linear(tint), grime: 0.12 };
  kit.add('glaze', lathe('mug', [[0.0001, 0.002], [0.03, 0], [0.037, 0.004], [0.041, 0.02], [0.041, 0.094], [0.0395, 0.0965], [0.0375, 0.094], [0.037, 0.02], [0.0001, 0.014]], 30), glaze);
  kit.add('glaze', bent('mug ear', [[0.039, 0.078, 0], [0.066, 0.078, 0], [0.066, 0.026, 0], [0.038, 0.02, 0]], 0.0055, { corner: 0.02 }), glaze);
  kit.add('glaze', lathe('coffee', [[0.0001, 0.03], [0.0372, 0.03]].reverse(), 26), { tint: linear(rest), grime: 0.02 });
}

/** A printed sheet somebody has gone through with a pencil: underlined, bracketed, questioned. */
function page_with_notes(kit, { seed = 'page' }) {
  const r = random(seed);
  kit.print({ width: 0.21, height: 0.297, y: 0.0035, rx: -Math.PI / 2, sharpness: 1500 }, (g, W, H) => {
    g.fillStyle = '#f7f5ee'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1f2125'; g.textAlign = 'left'; g.font = '700 0.62px "Helvetica Neue", Arial, sans-serif'; g.fillText('Application', 2.2, 2.3); g.font = '400 0.4px "Helvetica Neue", Arial, sans-serif'; g.fillText('Workshop and dispatch, full time', 2.2, 3.05);
    g.fillStyle = '#9a9a98'; g.fillRect(2.2, 3.55, 13.4, 0.03);
    let y = 4.4;
    for (const [head, lines] of [['Experience', 6], ['Training', 3], ['What I would bring', 5], ['References', 2]]) { g.fillStyle = '#1f2125'; g.font = '600 0.42px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'left'; g.fillText(head, 2.2, y); textLines(g, r, 2.2, y + 0.75, 13.2, lines, { step: 0.56, height: 0.2 }); y += 1.5 + lines * 0.56; }
    const pencil = { colour: '#4c4f58', width: 0.045 };
    g.strokeStyle = '#5a5d66'; g.lineWidth = 0.05; g.beginPath(); g.moveTo(3.1, 6.55); g.quadraticCurveTo(6, 6.7, 9.6, 6.5); g.stroke();
    g.beginPath(); g.moveTo(15.9, 10.2); g.quadraticCurveTo(16.5, 10.3, 16.4, 11.1); g.quadraticCurveTo(16.4, 11.7, 16.9, 11.8); g.quadraticCurveTo(16.4, 12, 16.4, 12.5); g.quadraticCurveTo(16.5, 13.3, 15.9, 13.4); g.stroke();
    g.beginPath(); g.ellipse(6.3, 14.8, 2.1, 0.42, -0.03, 0, 7); g.stroke();
    for (const [x, yy, w, n] of [[16.4, 5.4, 3.6, 3], [17.2, 11.4, 3.0, 3], [16.2, 15.1, 3.8, 2]]) for (let i = 0; i < n; i++) scrawl(g, r, x, yy + i * 0.62, w * r.range(0.7, 1), { size: 0.4, slope: -0.05, ...pencil });
    g.font = '400 1.1px "Bradley Hand", "Segoe Print", cursive'; g.fillStyle = '#4c4f58'; g.fillText('?', 15.9, 8.2); g.fillText('ask!', 11.6, 21.2);
  });
  pencil(kit.at({ x: 0.075, z: 0.05, y: 0.004, ry: 0.55 }), {});
}

const LEAD = [[0.0001, 0], [0.0007, 0.001], [0.0036, 0.017]];
function pencil(kit, { tint = '#d8a427', long = 0.15 }) {
  const at = kit.at({ y: 0.004, z: -long / 2, rx: Math.PI / 2 });
  at.add('glaze', lathe('lead', [[0.0001, 0], [0.0008, 0.003]], 6), { tint: INK, grime: 0.6 });
  at.add('wood_painted', lathe('sharp', LEAD, 6), { tint: linear('#e2c08c'), grime: 0.1 });
  at.add('glaze', lathe('pencil', [[0.0036, 0.017], [0.0037, long - 0.012]], 6), { tint: linear(tint), grime: 0.15 });
  at.add('polish', lathe('pencil end', [[0.0039, long - 0.012], [0.0039, long - 0.002], [0.0001, long]], 8), { tint: BRASS, grime: 0.3 });
}

/** Loose paper: a pile whose sheets have slipped, or a few spread out. o.n, o.spread */
function papers(kit, { n = 7, spread = 0.02, seed = 'papers', folder = null, top = 'text' }) {
  const r = random(seed); let y = 0;
  if (folder) { kit.add('wood_painted', slab(0.24, 0.003, 0.32, 0.001), { y: 0.0018, tint: linear(folder), grime: 0.12, clear: true }); y = 0.0035; }
  for (let i = 0; i < n; i++) {
    const thick = i === n - 1 ? 0.0012 : r.pick([0.0012, 0.003, 0.006, 0.009]);
    kit.add('wood_painted', slab(0.21, thick, 0.297), { x: r.range(-1, 1) * spread, z: r.range(-1, 1) * spread, y: y + thick / 2, ry: r.range(-3, 3) * spread, tint: toned(PAPER, r.range(0.92, 1)), grime: 0.02, clear: true });
    y += thick + 0.0004;
  }
  const lean = r.range(-3, 3) * spread;
  kit.print({ width: 0.21, height: 0.297, y: y + 0.0008, rx: -Math.PI / 2, rz: lean, sharpness: 900 }, (g, W, H) => {
    g.fillStyle = '#f6f3ea'; g.fillRect(0, 0, W, H); g.fillStyle = '#23262b'; g.font = '600 0.6px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'left';
    if (top === 'table') { g.fillText('Shifts, week 43', 2, 2.4); g.strokeStyle = '#8d9094'; g.lineWidth = 0.04; for (let i = 0; i <= 14; i++) { g.beginPath(); g.moveTo(2, 4 + i * 1.5); g.lineTo(19, 4 + i * 1.5); g.stroke(); } for (let i = 0; i <= 6; i++) { g.beginPath(); g.moveTo(2 + i * 2.83, 4); g.lineTo(2 + i * 2.83, 25); g.stroke(); } for (let i = 0; i < 40; i++) scrawl(g, r, 2.4 + r.int(0, 5) * 2.83, 5 + r.int(0, 13) * 1.5, 1.6, { size: 0.42 }); } else { g.fillText('Notes of the meeting', 2, 2.6); textLines(g, r, 2, 4, 16.5, 34, { step: 0.62, height: 0.2 }); }
  });
}

/** A screen turned a little aside, on its foot. What it shows is work and not for the visitor. */
function monitor(kit, { bright = 0.55 }) {
  const black = { tint: linear('#191b1d'), grime: 0.35 };
  kit.add('glaze', cushion(0.24, 0.012, 0.19, { round: 0.006 }), { y: 0.006, ...black });
  kit.add('glaze', post(0.05, 0.16, 0.022, 0.006), { y: 0.01, z: -0.05, ...black });
  const at = kit.at({ y: 0.31, z: -0.03, rx: -0.1 });
  at.add('glaze', slab(0.56, 0.35, 0.032, 0.008), { z: -0.016, ...black });
  at.add('glaze', cushion(0.36, 0.22, 0.03, { round: 0.014 }), { z: -0.04, ...black });
  at.print({ width: 0.532, height: 0.3, y: 0.008, z: 0.0008, sharpness: 1100, lit: bright }, (g, W, H) => {
    g.fillStyle = '#e9ecee'; g.fillRect(0, 0, W, H); g.fillStyle = '#2f4858'; g.fillRect(0, 0, W, 1.6); g.fillStyle = '#d3d9dc'; g.fillRect(0, 1.6, 9.5, H);
    const r = random('screen'); textLines(g, r, 0.8, 3, 7.6, 24, { step: 1.05, height: 0.34, colour: '#46525a' });
    g.fillStyle = '#fff'; g.fillRect(11, 3, 40, 25); g.strokeStyle = '#cdd3d6'; g.lineWidth = 0.06; for (let i = 0; i < 17; i++) { g.beginPath(); g.moveTo(11, 4.5 + i * 1.4); g.lineTo(51, 4.5 + i * 1.4); g.stroke(); }
    for (let i = 0; i < 60; i++) { g.fillStyle = r.chance(0.15) ? '#c8674a' : '#5d6a72'; g.fillRect(11.6 + r.int(0, 7) * 5, 5 + r.int(0, 15) * 1.4, r.range(1.2, 3.8), 0.4); }
  });
}

function keyboard(kit, { tint = '#2a2d30' }) {
  kit.add('glaze', slab(0.43, 0.014, 0.135, 0.005), { y: 0.008, rx: 0.05, tint: linear(tint), grime: 0.5 });
  kit.print({ width: 0.42, height: 0.125, y: 0.0162, rx: -Math.PI / 2 + 0.05, sharpness: 900 }, (g, W, H) => {
    g.fillStyle = '#26292c'; g.fillRect(0, 0, W, H);
    for (let row = 0; row < 6; row++) { let x = 0.3; const r = random(`keys ${row}`); while (x < 28.6) { const w = row === 5 && x > 6 && x < 8 ? 9.6 : r.chance(0.08) ? 2.8 : 1.7; g.fillStyle = '#3a3e42'; g.fillRect(x, 0.35 + row * 2.02, Math.min(w, 28.8 - x), 1.72); g.fillStyle = '#8d9296'; g.fillRect(x + 0.35, 0.75 + row * 2.02, 0.42, 0.42); x += w + 0.24; } for (let k = 0; k < 7; k++) { g.fillStyle = '#3a3e42'; g.fillRect(29.6 + k * 1.76, 0.35 + row * 2.02, 1.55, 1.72); } }
  });
}
const mouse = (kit) => kit.add('glaze', cushion(0.06, 0.034, 0.105, { round: 0.017, puff: 0.2 }), { y: 0.017, tint: linear('#26292c'), grime: 0.4 });

/** A telephone with keys and a coiled cord. */
function telephone(kit, { tint = '#3a3f44' }) {
  const look = { tint: linear(tint), grime: 0.38 };
  kit.add('glaze', soft(0.19, 0.045, 0.21, { round: 0.014, fine: 2, squash: (p) => { if (p[1] > 0) p[1] += (-p[2] / 0.21) * 0.035; } }), { y: 0.022, ...look });
  const hand = kit.at({ x: -0.055, y: 0.062, z: 0.0, rx: 0.16 });
  hand.add('glaze', bent('handset', [[0, -0.012, -0.09], [0, 0.013, -0.075], [0, 0.016, 0.075], [0, -0.012, 0.09]], 0.0165, { corner: 0.03, sides: 12 }), { sx: 1.35, ...look });
  for (const z of [-0.082, 0.082]) hand.add('glaze', lathe('ear piece', [[0.0001, -0.022], [0.024, -0.02], [0.026, -0.006], [0.018, 0.012], [0.0001, 0.014]], 18), { z, ...look });
  kit.print({ width: 0.085, height: 0.1, x: 0.04, y: 0.0512, z: 0.035, rx: -Math.PI / 2 + 0.164, sharpness: 1000 }, (g, W, H) => { g.fillStyle = '#33383c'; g.fillRect(0, 0, W, H); for (let i = 0; i < 12; i++) { g.fillStyle = '#d9d8d0'; g.fillRect(0.5 + (i % 3) * 2.6, 0.5 + Math.floor(i / 3) * 2.4, 2.2, 1.9); g.fillStyle = '#26282b'; g.font = '600 1.1px "Helvetica Neue", Arial, sans-serif'; g.fillText('123456789*0#'[i], 1.6 + (i % 3) * 2.6, 1.5 + Math.floor(i / 3) * 2.4); } });
  kit.add('glaze', once('coil', [], () => tube(Array.from({ length: 190 }, (_, i) => { const t = i / 189, a = i * 0.82; return [-0.055 - 0.07 * Math.sin(t * Math.PI) + Math.cos(a) * 0.0055, 0.008 + Math.sin(a) * 0.0055 + 0.03 * (1 - t) ** 4, 0.1 + 0.03 * Math.sin(t * Math.PI) - t * 0.14 + 0.06 * Math.sin(t * Math.PI)]; }), 0.0015, { sides: 4, caps: false })), look);
}

/** A pot of pens, not one of which was bought for it. */
function pen_pot(kit, { tint = '#6d7f86' }) {
  kit.add('glaze', lathe('pen pot', [[0.0001, 0], [0.036, 0], [0.038, 0.004], [0.038, 0.095], [0.035, 0.095], [0.034, 0.01], [0.0001, 0.008]], 24), { tint: linear(tint), grime: 0.25 });
  const r = random('pens');
  ['#1c3f8a', '#1c3f8a', '#b8322a', '#222427', '#d8a427', '#2f7a4a', '#e7e5dd'].forEach((c, i) => { const a = i * 2.4 + r(), lean = r.range(0.12, 0.26); kit.add('glaze', lathe('pen', [[0.0001, 0], [0.0042, 0.006], [0.0045, 0.135], [0.003, 0.142], [0.0001, 0.143]], 8), { x: Math.cos(a) * 0.012, y: 0.012, z: Math.sin(a) * 0.012, ry: -a, rz: -lean, tint: linear(c), grime: 0.15, clear: true }); });
  kit.add('polish', slab(0.024, 0.15, 0.0012), { x: -0.01, y: 0.09, z: 0.018, rz: 0.13, tint: CHROME, grime: 0.25, clear: true });
}

/** Two people on a beach, in a frame that has been knocked over before. */
function photo_frame(kit, { w = 0.13, h = 0.18, seed = 1 }) {
  const at = kit.at({ y: h / 2 - 0.004, rx: -0.2 });
  for (const [x, y, a, b] of [[0, h / 2, w + 0.014, 0.014], [0, -h / 2, w + 0.014, 0.014], [-w / 2, 0, 0.014, h], [w / 2, 0, 0.014, h]]) at.add('wood_varnished', slab(a, b, 0.012, 0.003), { x, y, tint: shade('#ffffff', 1.3), grime: 0.1 });
  at.add('fabric', slab(w, h, 0.004), { z: -0.0032, tint: linear('#2c2a28'), grime: 0.2 });
  at.print({ width: w, height: h, z: 0.0005, sharpness: 1200 }, (g, W, H) => {
    const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#9fc0d2'); s.addColorStop(0.42, '#e3dcc6'); s.addColorStop(0.43, '#5d8b9a'); s.addColorStop(0.56, '#7fa3a5'); s.addColorStop(0.58, '#d9c39a'); s.addColorStop(1, '#c4a878');
    g.fillStyle = s; g.fillRect(0, 0, W, H);
    for (const [x, tall, coat, hair] of [[W * 0.38, H * 0.55, '#a9432f', '#3a2a20'], [W * 0.62, H * 0.47, '#3d5a7a', '#7a5a38']]) { const foot = H * 0.95; g.fillStyle = '#39404a'; g.fillRect(x - W * 0.07, foot - tall * 0.45, W * 0.14, tall * 0.45); g.fillStyle = coat; g.beginPath(); g.ellipse(x, foot - tall * 0.6, W * 0.115, tall * 0.24, 0, 0, 7); g.fill(); g.fillStyle = '#d9a683'; g.beginPath(); g.arc(x, foot - tall * 0.92, W * 0.06, 0, 7); g.fill(); g.fillStyle = hair; g.beginPath(); g.arc(x, foot - tall * 0.95, W * 0.064, Math.PI, 0); g.fill(); }
    if (seed > 1) { g.fillStyle = 'rgba(255,240,210,.25)'; g.fillRect(0, 0, W, H); }
  });
}

/** A pot plant that lives because somebody waters it on Fridays. o.r, o.leaves, o.tall */
function pot_plant(kit, { r = 0.075, leaves = 26, tall = 0.3, tint = '#a8623e', green = LEAF, seed = 'plant' }) {
  const q = random(seed), h = r * 1.8;
  kit.add('glaze', lathe('pot', [[0.0001, 0], [r * 0.72, 0], [r * 0.95, h * 0.82], [r * 1.06, h * 0.82], [r * 1.06, h], [r * 0.95, h], [r * 0.9, h * 0.86], [0.0001, h * 0.84]], 24), { tint: linear(tint), grime: 0.72 });
  kit.add('glaze', lathe('saucer', [[0.0001, 0], [r * 0.95, 0], [r * 1.15, 0.012], [r * 1.08, 0.012], [0.0001, 0.004]], 24), { tint: linear(tint), grime: 0.72 });
  kit.add('fabric', lathe('earth', [[0.0001, h * 0.88], [r * 0.9, h * 0.86]].reverse(), 14), { tint: linear('#3a2c20'), grime: 0.4 });
  for (let i = 0; i < leaves; i++) {
    const a = i * 2.4 + q.range(-0.4, 0.4), out = q.range(0.04, 0.14) * (tall / 0.3), up = tall * q.range(0.35, 1), long = q.range(0.07, 0.12), wide = long * 0.42, c = Math.cos(a), s = Math.sin(a), droop = q.range(0.2, 0.75);
    const tip = [c * out, h + up, s * out];
    if (i % 2 === 0) kit.add('glaze', tube([[c * 0.01, h * 0.8, s * 0.01], [c * out * 0.5, h + up * 0.7, s * out * 0.5], tip], 0.0022, { sides: 4, caps: false }), { tint: green.map((v) => v * 0.7), grime: 0.5, clear: true });
    const leaf = once('leaf', [Math.round(droop * 4)], () => { const k = Math.round(droop * 4) / 4; return sheet([-1, -0.5, 0, 0.5, 1].map((u) => Array.from({ length: 6 }, (_, j) => { const t = j / 5, half = Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.06)) ** 0.8; return [t, -k * t * t + 0.09 * Math.abs(u) * half, u * half * 0.5]; }))); });
    kit.add('glaze', leaf, { x: tip[0], y: tip[1], z: tip[2], ry: -a, rz: q.range(-0.1, 0.5), sx: long, sy: long, sz: wide * 2, tint: green.map((v) => v * q.range(0.75, 1.3)), grime: 0.45, clear: true });
  }
}

/** A leaf along +x, one long and half wide, folded along its middle and bent down by `droop`. */
const leafShape = (droop, points = 7) => once('broad leaf', [droop, points], () => sheet([-1, -0.55, 0, 0.55, 1].map((u) => Array.from({ length: points }, (_, j) => { const t = j / (points - 1), half = 0.02 + 0.98 * Math.sin(Math.PI * Math.min(1, t * 0.93 + 0.05)) ** 0.75; return [t - droop * 0.25 * t * t, -droop * t * t * 0.6 + 0.13 * Math.abs(u) * half, u * half * 0.25]; })), { uv: (j, i) => [i / 6, j / 4] }));

/** A rubber plant as tall as a child that has stood in the same corner since the first day. */
function rubber_plant(kit, { r = 0.15, tall = 1.45, tint = '#d9d3c4', seed = 'rubber' }) {
  const q = random(seed), h = r * 1.75, green = linear('#31522f');
  kit.add('glaze', lathe('planter', [[0.0001, 0], [r * 0.8, 0], [r * 0.98, h * 0.9], [r, h], [r * 0.92, h], [r * 0.88, h * 0.86], [0.0001, h * 0.84]], 28), { tint: linear(tint), grime: 0.4 });
  kit.add('fabric', lathe('earth', [[0.0001, h * 0.9], [r * 0.9, h * 0.87]].reverse(), 18), { tint: linear('#33261b'), grime: 0.4 });
  [[0.02, 0, 1, 0.13], [-0.05, 0.03, 0.78, -0.2], [0.03, -0.05, 0.55, 0.32]].forEach(([x, z, share, lean], k) => {
    const top = tall * share, at = (t) => [x + lean * 0.5 * t * t, h * 0.8 + (top - h * 0.8) * t, z + 0.06 * Math.sin(t * 3 + k * 2) * t];
    kit.add('wood_painted', tube(Array.from({ length: 9 }, (_, i) => at(i / 8)), Array.from({ length: 9 }, (_, i) => 0.013 - i * 0.0009), { sides: 7 }), { tint: linear('#5b4c3a'), grime: 0.4, clear: true });
    const n = Math.round(15 * share) + 2;
    for (let i = 0; i < n; i++) {
      const t = 0.3 + (0.7 * i) / (n - 1), [px, py, pz] = at(t), a = i * 2.39 + k, long = q.range(0.19, 0.27) * (1 - 0.35 * Math.max(0, t - 0.8) * 5 * 0.6), up = i === n - 1 ? 1.2 : q.range(0.1, 0.55) + (t - 0.6) * 0.7, look = green.map((v) => v * q.range(0.75, 1.35));
      const leaf = kit.at({ x: px, y: py, z: pz, ry: -a }).at({ rz: up });
      leaf.add('glaze', rod(0.05, 0.0028, 5), { rz: -Math.PI / 2, tint: linear('#6b7a45'), grime: 0.4, clear: true });
      leaf.add('glaze', leafShape(q.pick([0.35, 0.6, 0.85])), { x: 0.045, s: long, tint: look, grime: 0.22, clear: true });
    }
  });
}

/** Rings that mugs have left. */
const mug_ring = (kit, { r = 0.04 }) => kit.print({ width: r * 2.4, height: r * 2.4, y: 0.0014, rx: -Math.PI / 2, sharpness: 900 }, (g, W) => { g.strokeStyle = '#2a1a10'; g.lineWidth = 0.16; g.beginPath(); g.arc(W / 2, W / 2, W * 0.4, 0.4, 5.6); g.stroke(); });

function stapler(kit, { tint = '#8d2b25' }) { kit.add('glaze', cushion(0.034, 0.02, 0.13, { round: 0.008 }), { y: 0.01, tint: INK, grime: 0.4 }); kit.add('glaze', cushion(0.032, 0.026, 0.135, { round: 0.011 }), { y: 0.036, rx: 0.09, tint: linear(tint), grime: 0.2 }); }

/** A box that was never unpacked. */
function carton(kit, { w = 0.48, h = 0.32, d = 0.36, text = 'DESK / MISC', open = false }) {
  const look = { tint: linear('#b98d5c').map((v) => v * 1.1), grime: 0.16 };
  kit.add('fabric', post(w, h, d, 0.004), look);
  if (open) for (const s of [-1, 1]) kit.add('fabric', slab(w, 0.005, d * 0.48), { y: h + d * 0.17, z: s * (d * 0.66), rx: s * 0.75, ...look });
  else { kit.add('wood_painted', slab(0.055, 0.002, d + 0.004), { y: h + 0.001, tint: linear('#c9ac74'), grime: 0.1, clear: true }); kit.add('wood_painted', slab(0.055, 0.09, 0.002), { y: h - 0.045, z: d / 2 + 0.001, tint: linear('#c9ac74'), grime: 0.1, clear: true }); }
  kit.print({ width: 0.26, height: 0.09, x: -0.03, y: h * 0.42, z: d / 2 + 0.0015, rz: 0.02, sharpness: 420 }, (g, W, H) => { g.fillStyle = '#23211f'; g.font = '700 3.4px "Marker Felt", "Segoe Print", cursive'; g.fillText(text, W / 2, H / 2, W * 0.94); });
}

const plate = (kit, { r = 0.1, tint = null }) => kit.add('glaze', lathe('plate', [[0.0001, 0.002], [r * 0.55, 0.002], [r * 0.7, 0.007], [r, 0.017], [r * 0.985, 0.02], [r * 0.68, 0.0105], [r * 0.55, 0.0055], [0.0001, 0.0055]], 36), { tint: tint ? linear(tint) : WHITE, grime: 0.12 });

export default { tumbler, carafe, mug, rubber_plant, page_with_notes, pencil, papers, monitor, keyboard, mouse, telephone, pen_pot, photo_frame, pot_plant, mug_ring, stapler, carton, plate };
