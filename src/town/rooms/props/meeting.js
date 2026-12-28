// The room for meetings: a long table, a screen, a whiteboard that nobody wipes properly, glass toward a corridor.
import { CHROME, INK, WHITE, bent, cushion, fine, lathe, linear, once, post, rod, scrawl, shade, slab, textLines, toned } from './parts.js';
import { Mesher, tube } from '../../../geometry/shapes.js';
import { random } from '../../../geometry/random.js';

const ALU = { tint: linear('#a9adaf'), grime: 0.24 };
const flat = (w, h) => once('sheet of glass', [w, h], () => { const m = new Mesher(), x = w / 2; m.quad([-x, 0, 0], [x, 0, 0], [x, h, 0], [-x, h, 0], [0, 0, 1], [-x, 0], [x, 0], [x, h], [-x, h]); return m.build(); });

/** A long table on two feet of steel, its edge of dark rubber. */
function conference_table(kit, { w = 2.8, d = 1.2, top = 0.74, tint = '#dccaa8' }) {
  kit.add('plywood', fine(slab(w, 0.026, d, 0.006)), { y: top - 0.013, tint: shade(tint, 1.5), grime: 0.03 });
  for (const s of [-1, 1]) {
    kit.add('glaze', slab(w + 0.004, 0.02, 0.006, 0.002), { y: top - 0.014, z: s * (d / 2), tint: linear('#2a2623'), grime: 0.5, clear: true });
    kit.add('glaze', slab(0.006, 0.02, d + 0.004, 0.002), { x: s * (w / 2), y: top - 0.014, tint: linear('#2a2623'), grime: 0.5, clear: true });
    kit.add('metal_painted', post(0.08, top - 0.06, 0.36, 0.01), { x: s * (w / 2 - 0.45), y: 0.03, ...ALU, tint: linear('#5a5e61') });
    kit.add('metal_painted', slab(0.09, 0.03, 0.95, 0.012), { x: s * (w / 2 - 0.45), y: 0.016, ...ALU, tint: linear('#5a5e61') });
  }
  kit.add('metal_painted', slab(w - 0.9, 0.08, 0.05, 0.004), { y: top - 0.09, tint: linear('#4a4d50'), grime: 0.3 });
  kit.add('glaze', slab(0.26, 0.003, 0.12, 0.001), { y: top + 0.0005, tint: linear('#2c2e30'), grime: 0.4, clear: true }); // the flap over the sockets
}

/** A large screen on the wall with one plain slide on it. */
function wall_screen(kit, { w = 1.66, h = 0.94, bright = 0.62, title = 'Where we are', lines = ['Three things are done', 'One is late', 'One we decide today'] }) {
  kit.add('glaze', slab(w + 0.03, h + 0.03, 0.05, 0.006), { z: 0.045, tint: linear('#141516'), grime: 0.3 });
  kit.print({ width: w, height: h, z: 0.0712, sharpness: 900, lit: bright }, (g, W, H) => {
    g.fillStyle = '#f2f3f1'; g.fillRect(0, 0, W, H); g.textAlign = 'left';
    g.fillStyle = '#23313c'; g.font = '700 9px "Helvetica Neue", Arial, sans-serif'; g.fillText(title, W * 0.08, H * 0.2);
    g.fillStyle = '#c4552d'; g.fillRect(W * 0.08, H * 0.29, 14, 0.9);
    g.font = '400 6px "Helvetica Neue", Arial, sans-serif'; lines.forEach((l, i) => { const y = H * (0.46 + i * 0.155); g.fillStyle = i === 2 ? '#c4552d' : '#23313c'; g.fillText(l, W * 0.13, y); g.beginPath(); g.arc(W * 0.095, y, 1.1, 0, 7); g.fill(); });
    g.fillStyle = '#8a949b'; g.font = '400 2.6px "Helvetica Neue", Arial, sans-serif'; g.fillText('4 / 9', W * 0.9, H * 0.94);
  });
  kit.add('glow', slab(0.006, 0.003, 0.002), { x: w * 0.47, y: -h / 2 - 0.007, z: 0.071, tint: linear('#ff5040'), grime: 0.45 });
}

/** A whiteboard: yesterday's drawing, half of it wiped away with a sleeve. */
function whiteboard(kit, { w = 1.9, h = 1.15, seed = 'board' }) {
  const r = random(seed);
  kit.add('glaze', slab(w, h, 0.014, 0.002), { z: 0.012, tint: linear('#eceeec'), grime: 0.12 });
  for (const [x, y, a, b] of [[0, h / 2, w + 0.02, 0.022], [0, -h / 2, w + 0.02, 0.022], [-w / 2, 0, 0.022, h], [w / 2, 0, 0.022, h]]) kit.add('metal_painted', slab(a, b, 0.022, 0.003), { x, y, z: 0.012, ...ALU });
  kit.add('metal_painted', slab(w * 0.5, 0.012, 0.07, 0.003), { y: -h / 2 - 0.012, z: 0.045, ...ALU });
  for (const [x, c] of [[-0.3, '#1f3f8f'], [-0.12, '#b3302a'], [0.2, '#2b2d30']]) kit.add('glaze', rod(0.125, 0.0085, 10), { x, y: -h / 2 + 0.003, z: 0.05 + x * 0.02, rz: Math.PI / 2, ry: x * 0.3, tint: linear(c), grime: 0.3 });
  kit.add('fabric', cushion(0.13, 0.035, 0.05, { round: 0.008 }), { x: 0.38, y: -h / 2 + 0.013, z: 0.045, tint: linear('#3c4654'), grime: 0.3 });
  kit.print({ width: w - 0.03, height: h - 0.03, z: 0.0195, sharpness: 460 }, (g, W, H) => {
    g.fillStyle = '#eff1ef'; g.fillRect(0, 0, W, H);
    g.lineCap = g.lineJoin = 'round'; g.lineWidth = 0.55;
    const pen = (c, a = 0.92) => { g.strokeStyle = g.fillStyle = c; g.globalAlpha = a; };
    const line = (...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.quadraticCurveTo((p[i - 2] + p[i]) / 2 + r.range(-0.8, 0.8), (p[i - 1] + p[i + 1]) / 2 + r.range(-0.8, 0.8), p[i], p[i + 1]); g.stroke(); };
    const box = (x, y, a, b) => line(x, y, x + a, y + r.range(-0.6, 0.6), x + a, y + b, x, y + b + r.range(-0.6, 0.6), x, y);
    const word = (t, x, y, s = 5) => { g.font = `400 ${s}px "Bradley Hand", "Segoe Print", cursive`; g.textAlign = 'left'; g.fillText(t, x, y); };
    pen('#24459a'); box(12, 16, 34, 17); word('orders', 17, 25); box(66, 13, 34, 17); word('kitchen', 71, 22); line(47, 24, 65, 21); line(61, 18, 65, 21, 61, 25);
    box(67, 52, 34, 16); word('van?', 76, 60); line(83, 31, 84, 51); line(80.5, 47, 84, 51, 87, 47);
    pen('#b3302a'); word('Tue + Fri', 106, 60, 5.5); line(104, 66, 134, 64.6); line(62, 10, 58, 40, 66, 74, 106, 73, 108, 36, 104, 9, 62, 10);
    pen('#2b2d30'); word('who calls them back?', 12, 92, 6); line(12, 97.5, 66, 96.6); word('1. Ines   2. ask Tobin', 14, 104, 4.6);
    pen('#24459a'); for (let i = 0; i < 5; i++) { word(`wk ${41 + i}`, 124, 18 + i * 6.6, 4); line(138, 18 + i * 6.6, 138 + r.range(6, 32), 18 + i * 6.6); }
    // The sleeve: long sweeps that take most of the ink with them and leave a grey veil.
    g.globalAlpha = 1; g.lineWidth = 11;
    for (let i = 0; i < 15; i++) { const y = 8 + i * 5.2; g.strokeStyle = `rgba(236,239,238,${r.range(0.55, 0.92)})`; g.beginPath(); g.moveTo(122 + r.range(-6, 6), y); g.quadraticCurveTo(150, y + r.range(-10, 10), W + 4, y + r.range(-7, 7)); g.stroke(); }
    g.lineWidth = 6; for (let i = 0; i < 12; i++) { g.strokeStyle = `rgba(150,164,190,${r.range(0.05, 0.13)})`; const y = r.range(10, 88); g.beginPath(); g.moveTo(118, y); g.quadraticCurveTo(145, y + r.range(-9, 9), W, y + r.range(-9, 9)); g.stroke(); }
    g.globalAlpha = 1;
  });
}

/** A wall of glass in a frame, with a milky band where people would walk into it. A hole in a wall: 0 is its lower edge. */
function glass_wall(kit, { w, h, parts = 4 }) {
  const each = w / parts, thick = 0.05;
  for (let i = 0; i <= parts; i++) kit.add('metal_painted', post(thick, h, 0.07, 0.003), { x: -w / 2 + i * each + (i === 0 ? thick / 2 : i === parts ? -thick / 2 : 0), z: -0.045, ...ALU });
  for (const y of [0.03, h - 0.025]) kit.add('metal_painted', slab(w, 0.055, 0.07, 0.003), { y, z: -0.045, ...ALU });
  for (let i = 0; i < parts; i++) {
    const x = -w / 2 + (i + 0.5) * each;
    kit.add('clear', flat(each - thick, h - 0.08), { x, y: 0.04, z: -0.04, tint: [0.36, 0.38, 0.4], grime: 0.02 }); // a dark tint takes from what it mirrors: a whole window in it looks like a panel in mid-air
    for (let k = 0; k < 9; k++) kit.add('clear', flat(each - thick, 0.04), { x, y: 0.96 + k * 0.058, z: -0.037, tint: [0.95, 0.97, 0.98], grime: 0.66 });
  }
}

/** The corridor behind the glass: seen, never walked. Its middle is the middle of the glass, its floor at 0. The room has it at its side. o.long, o.wide, o.high */
function corridor(kit, { long = 7, wide = 1.5, high = 2.7, tint = '#dfe3df', light = 1 }) {
  const wall = { tint: linear(tint), grime: 0.08 }, z = -wide - 0.12;
  const panel = (w, h, o, m = 'stucco', look = wall) => kit.add(m, once('corridor panel', [w, h], () => { const s = new Mesher(), x = w / 2, y = h / 2; s.quad([-x, -y, 0], [x, -y, 0], [x, y, 0], [-x, y, 0], [0, 0, 1], [-x, -y], [x, -y], [x, y], [-x, y]); return s.build(); }), { ...look, ...o });
  panel(long, high, { y: high / 2, z });
  panel(long, wide, { y: 0.002, z: z / 2 - 0.06, rx: -Math.PI / 2 }, 'lino', { tint: linear('#8b9390'), grime: 0.1 });
  panel(long, wide, { y: high, z: z / 2 - 0.06, rx: Math.PI / 2 }, 'stucco', { tint: WHITE, grime: 0.05 });
  for (const s of [-1, 1]) panel(wide + 0.1, high, { x: s * long / 2, y: high / 2, z: z / 2 - 0.06, ry: -s * Math.PI / 2 });
  kit.add('wood_painted', post(long, 0.09, 0.016, 0.004), { z: z + 0.008, tint: linear('#7d8482'), grime: 0.3 });
  kit.add('wood_varnished', slab(long, 0.11, 0.022, 0.006), { y: 0.92, z: z + 0.012, tint: shade('#e8d8b8', 1.7), grime: 0.14 });
  // On its far wall: a door, a board with what everybody should know, a plant, two chairs for whoever waits.
  const far = kit.at({ z });
  far.add('wood_painted', post(1.06, 2.14, 0.03, 0.004), { x: 1.55, tint: linear('#9aa3a3'), grime: 0.14 }); far.add('wood_painted', post(0.9, 2.05, 0.024, 0.003), { x: 1.55, z: 0.014, tint: linear('#5f7f8c'), grime: 0.1 }); far.add('polish', slab(0.12, 0.018, 0.018, 0.006), { x: 1.2, y: 1.04, z: 0.05, tint: CHROME, grime: 0.2, clear: true });
  far.print({ width: 0.2, height: 0.1, x: 2.24, y: 1.55, z: 0.012, sharpness: 420 }, (g, W, H) => { g.fillStyle = '#e8eae6'; g.fillRect(0, 0, W, H); g.fillStyle = '#23313c'; g.font = '700 4px "Helvetica Neue", Arial, sans-serif'; g.fillText('3.14', W / 2, H / 2); });
  far.add('fabric', slab(1.3, 0.9, 0.02, 0.004), { x: -0.7, y: 1.62, z: 0.014, tint: linear('#7c8f7a'), grime: 0.1 });
  const pins = random('corridor'); for (let i = 0; i < 8; i++) far.print({ width: 0.21, height: 0.28, x: -1.16 + (i % 4) * 0.3 + pins.range(-0.02, 0.02), y: 1.82 - Math.floor(i / 4) * 0.4 + pins.range(-0.02, 0.02), z: 0.027, rz: pins.range(-0.04, 0.04), sharpness: 260 }, (g, W, H) => { g.fillStyle = pins.pick(['#f6f4ec', '#f2e9c8', '#dfeaf0', '#f6f4ec']); g.fillRect(0, 0, W, H); g.fillStyle = pins.pick(['#b3402e', '#2d5d86', '#3a3a3c']); g.fillRect(2, 2.4, W * pins.range(0.4, 0.75), 1.6); textLines(g, pins, 2, 6.4, W - 4, 11, { step: 1.7, height: 0.6 }); });
  for (const x of [-2.1, 0.2, 2.5]) kit.add('glow', slab(1.2, 0.012, 0.16, 0.003), { x, y: high - 0.012, z: z / 2 - 0.05, tint: linear('#f2f6ff'), grime: 0.38 * Math.sqrt(light) });
  kit.at({ y: high - 0.05, z: z / 2 - 0.05 }).at({ rx: Math.PI / 2 }).shine({ at: [0, 0, 0.01], w: long * 0.8, h: 0.25, colour: linear('#eef3ff'), strength: 5.2 * light });
}

/** Tiles of carpet; one of them was laid the wrong way. */
function floor_carpet(kit, { tint, wrong = 37 }, { size: [w, d] }) {
  const r = random('carpet'), nx = Math.round(w / 0.5), nz = Math.round(d / 0.5), a = w / nx, b = d / nz;
  const tile = once('carpet tile', [a, b], () => { const m = new Mesher(), x = a / 2 - 0.0006, z = b / 2 - 0.0006; m.quad([-x, 0, z], [x, 0, z], [x, 0, -z], [-x, 0, -z], [0, 1, 0], [0, 0], [a, 0], [a, b], [0, b]); return m.build(); });
  const turned = once('carpet tile turned', [a, b], () => { const m = new Mesher(), x = a / 2 - 0.0006, z = b / 2 - 0.0006; m.quad([-x, 0, z], [x, 0, z], [x, 0, -z], [-x, 0, -z], [0, 1, 0], [0, 0], [0, a], [b, a], [b, 0]); return m.build(); });
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const n = i * nz + k, k1 = n === wrong ? 1.22 : r.range(0.94, 1.05); kit.add('fabric', n === wrong ? turned : tile, { x: -w / 2 + (i + 0.5) * a, z: -d / 2 + (k + 0.5) * b, tint: linear(r.chance(0.13) ? '#5f8394' : tint).map((v) => v * k1), grime: r.range(0.05, 0.16) }); }
  kit.add('wood_painted', slab(w, 0.01, d), { y: -0.012, tint: shade(tint, 0.4), grime: 0.4 });
}

/** A ceiling of panels in a grid, some of them lamps. o.lamps: [[column, row], …] of 0.6 m panels, o.stain: a panel that got wet */
function ceiling_grid(kit, o, { size: [w, d] }) {
  const step = 0.6, nx = Math.ceil(w / step), nz = Math.ceil(d / step), r = random('grid'), white = linear(o.tint ?? '#e4e4de');
  const panels = [0, 1, 2, 3, 4].map((v) => once('ceiling panel', [v], () => { const m = new Mesher(), x = step / 2, u = v * 1.37, w0 = v * 0.83; m.quad([-x, 0, -x], [x, 0, -x], [x, 0, x], [-x, 0, x], [0, -1, 0], [u, w0], [u + step, w0], [u + step, w0 + step], [u, w0 + step]); return m.build(); })); // cut from different places, so that no stain comes twice in a row
  const lit = new Set((o.lamps ?? []).map(([i, k]) => i * 100 + k)), x0 = (-nx * step) / 2, z0 = (-nz * step) / 2;
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const x = x0 + (i + 0.5) * step, z = z0 + (k + 0.5) * step, lamp = lit.has(i * 100 + k);
    if (lamp) kit.add('glow', panels[0], { x, z, y: 0.004, tint: linear(o.colour ?? '#f4f6ff'), grime: 0.36 * Math.sqrt(o.bright ?? 1) }); else kit.add('stucco', panels[(i * 2 + k * 3) % 5], { x, z, y: 0.004, tint: toned(white, r.range(0.95, 1.02)), grime: 0.05 });
  }
  for (let i = 0; i <= nx; i++) kit.add('metal_painted', slab(0.022, 0.006, nz * step), { x: x0 + i * step, y: 0.001, tint: WHITE, grime: 0.12, clear: true });
  for (let k = 0; k <= nz; k++) kit.add('metal_painted', slab(nx * step, 0.006, 0.022), { z: z0 + k * step, y: 0.001, tint: WHITE, grime: 0.12, clear: true });
  if (kit.site.hall) kit.add('plywood', slab(w, 0.01, d), { y: 0.06, tint: linear('#e4e6ea'), back: true });
  for (const [x, z, a, b] of o.fields ?? []) kit.at({ x, z, y: -0.01, rx: Math.PI / 2 }).shine({ w: a, h: b, colour: linear(o.colour ?? '#f4f6ff'), strength: 6.4 * (o.bright ?? 1) });
}

/** A telephone for many, a star with three arms. */
function conference_phone(kit) {
  const black = { tint: linear('#1e2022'), grime: 0.34 };
  for (let i = 0; i < 3; i++) kit.add('glaze', cushion(0.09, 0.034, 0.17, { round: 0.016 }), { y: 0.02, x: Math.sin((i * 2 * Math.PI) / 3) * 0.07, z: Math.cos((i * 2 * Math.PI) / 3) * 0.07, ry: (i * 2 * Math.PI) / 3, ...black });
  kit.add('glaze', lathe('phone dome', [[0.0001, 0.05], [0.04, 0.048], [0.062, 0.036], [0.066, 0.01]].reverse(), 24), black);
  kit.print({ width: 0.05, height: 0.028, y: 0.0415, z: 0.095, rx: -Math.PI / 2 + 0.05, sharpness: 900, lit: 0.35 }, (g, W, H) => { g.fillStyle = '#9fc4a4'; g.fillRect(0, 0, W, H); g.fillStyle = '#22352a'; g.font = '600 1.1px Menlo, Consolas, monospace'; g.fillText('READY', W / 2, H / 2); });
}

/** A notebook of the paper kind, open, with a pen in the fold. */
function notebook(kit, { seed = 'notes', tint = '#2e3f52' }) {
  const r = random(seed);
  kit.add('fabric', slab(0.31, 0.008, 0.215, 0.002), { y: 0.004, tint: linear(tint), grime: 0.1, clear: true });
  for (const s of [-1, 1]) { kit.add('wood_painted', slab(0.148, 0.007, 0.205, 0.002), { x: s * 0.0755, y: 0.0115, tint: linear('#f3efe2'), grime: 0.02, clear: true }); kit.print({ width: 0.144, height: 0.2, x: s * 0.0755, y: 0.0157, rx: -Math.PI / 2, sharpness: 800 }, (g, W, H) => { g.fillStyle = '#f5f1e5'; g.fillRect(0, 0, W, H); g.strokeStyle = '#b9c6cf'; g.lineWidth = 0.03; for (let i = 0; i < 22; i++) { g.beginPath(); g.moveTo(0.6, 1.6 + i * 0.8); g.lineTo(W - 0.6, 1.6 + i * 0.8); g.stroke(); } if (s < 0 || seed === 'full') for (let i = 0; i < 13; i++) scrawl(g, r, 1.1, 1.5 + i * 1.18, (W - 2.4) * r.range(0.5, 1), { size: 0.42 }); }); }
  kit.add('glaze', lathe('ball pen', [[0.0001, 0], [0.0012, 0.004], [0.0045, 0.02], [0.0048, 0.13], [0.003, 0.14], [0.0001, 0.141]], 10), { x: 0.05, y: 0.0205, z: 0.07, rx: Math.PI / 2, ry: -2.5, tint: linear('#23385c'), grime: 0.15 });
}

function laptop(kit, { bright = 0.45, tint = '#9da1a4' }) {
  kit.add('metal_painted', slab(0.31, 0.012, 0.215, 0.004), { y: 0.008, tint: linear(tint), grime: 0.05 });
  kit.add('glaze', slab(0.27, 0.001, 0.105), { y: 0.0145, z: -0.03, tint: INK, grime: 0.6, clear: true });
  const lid = kit.at({ y: 0.012, z: -0.107, rx: -0.32 });
  lid.add('metal_painted', post(0.31, 0.205, 0.006, 0.003), { z: -0.003, tint: linear(tint), grime: 0.05 });
  lid.print({ width: 0.294, height: 0.184, y: 0.107, z: 0.0006, sharpness: 800, lit: bright }, (g, W, H) => { const r = random('laptop'); g.fillStyle = '#f5f6f4'; g.fillRect(0, 0, W, H); g.fillStyle = '#c4552d'; g.fillRect(0, 0, W, 0.9); textLines(g, r, 2, 3, W * 0.55, 18, { step: 0.8, height: 0.26 }); g.fillStyle = '#d5dcde'; g.fillRect(W * 0.68, 2.6, W * 0.27, H * 0.5); });
}

/** A chart on three legs, its first page curled over the top. */
function flipchart(kit) {
  for (const [x, z] of [[-0.34, 0.12], [0.34, 0.12], [0, -0.42]]) kit.add('metal_painted', once('easel leg', [x, z], () => tube([[x, 0.01, z], [x * 0.35, 1.86, 0.0]], 0.013, { sides: 8 })), ALU);
  const at = kit.at({ y: 1.32, z: 0.085, rx: -0.09 });
  at.add('glaze', slab(0.7, 1.0, 0.012, 0.004), { tint: linear('#d5d7d6'), grime: 0.3 });
  at.print({ width: 0.66, height: 0.95, y: -0.01, z: 0.0085, sharpness: 300 }, (g, W, H) => { g.fillStyle = '#f7f6f0'; g.fillRect(0, 0, W, H); g.fillStyle = '#23428f'; g.font = '400 7px "Bradley Hand", "Segoe Print", cursive'; g.textAlign = 'left'; g.fillText('What people said', 5, 11, W - 10); g.font = '400 5px "Bradley Hand", "Segoe Print", cursive'; ['too long on the phone', 'nobody knows who', 'likes: Fridays', 'parking!'].forEach((t, i) => g.fillText(`– ${t}`, 7, 25 + i * 10)); g.strokeStyle = '#b3302a'; g.lineWidth = 0.5; g.beginPath(); g.ellipse(22, 45.4, 18, 4.4, -0.04, 0, 7); g.stroke(); });
  at.add('wood_painted', bent('curled page', [[0, 0.46, 0.012], [0, 0.52, 0.012], [0, 0.55, -0.02], [0, 0.42, -0.05], [0, 0.2, -0.06]], 0.0016, { corner: 0.03, sides: 4 }), { sx: 200, tint: linear('#f4f2ea'), grime: 0.02, clear: true });
  at.add('glaze', slab(0.7, 0.03, 0.02, 0.004), { y: 0.475, z: 0.012, tint: INK, grime: 0.4 });
}

const biscuits = (kit) => { const r = random('biscuits'); kit.add('glaze', lathe('dish', [[0.0001, 0.003], [0.06, 0.003], [0.1, 0.022], [0.098, 0.026], [0.06, 0.008], [0.0001, 0.008]], 30), { tint: WHITE, grime: 0.12 }); for (let i = 0; i < 9; i++) kit.add('wood_painted', lathe('biscuit', [[0.0001, 0], [0.026, 0], [0.028, 0.003], [0.026, 0.0075], [0.0001, 0.0085]], 18), { x: r.range(-0.045, 0.045), y: 0.009 + (i % 3) * 0.007, z: r.range(-0.045, 0.045), rx: r.range(-0.2, 0.2), rz: r.range(-0.2, 0.2), tint: shade('#c58a4a', r.range(0.8, 1.15)), grime: 0.2, clear: true }); };

/** A red cylinder on the wall, and a sign that says what it is. */
function extinguisher(kit) { kit.add('glaze', lathe('extinguisher', [[0.0001, 0], [0.07, 0], [0.078, 0.02], [0.078, 0.4], [0.05, 0.46], [0.025, 0.475], [0.025, 0.5], [0.0001, 0.5]], 24), { z: 0.1, tint: linear('#b0241c'), grime: 0.12 }); kit.add('glaze', bent('nozzle', [[0, 0.5, 0], [0, 0.55, 0], [0.09, 0.53, 0], [0.1, 0.25, 0]], 0.011, { corner: 0.03 }), { z: 0.1, tint: INK, grime: 0.4 }); kit.add('polish', slab(0.02, 0.03, 0.09), { y: 0.38, z: 0.03, tint: CHROME, grime: 0.4 }); }

export default { conference_table, wall_screen, whiteboard, glass_wall, corridor, floor_carpet, ceiling_grid, conference_phone, notebook, laptop, flipchart, biscuits, extinguisher };
