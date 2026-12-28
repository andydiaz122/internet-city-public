// What stands in the visitor's home: few things, and all of them used. On a wall the wall is z = 0; what stands has its foot at y = 0.
import { BRASS, CHROME, bent, cushion, lathe, linear, once, post, rod, scrawl, shade, sheet, slab, written } from './parts.js';
import { pine } from './kitchen.js';
import { tube } from '../../../geometry/shapes.js';
import { random } from '../../../geometry/random.js';
import { casing } from '../../../world/shopfronts/kit.js';

const { PI } = Math, HAND = '"Bradley Hand", "Segoe Print", cursive';
const TRIM = [[0.085, 0], [0.085, 0.016], [0.07, 0.022], [0.02, 0.022], [0.012, 0.014], [0, 0.014], [0, -0.02]];

/** The way in and the window of the house: holes that somebody else has filled from outside. Here only what one sees of them in the room. */
function way_in(kit, { w, h, tint = '#e9e2d0' }) {
  kit.add('wood_painted', casing('home door trim', TRIM, w, h), { tint: linear(tint), grime: 0.18 });
  kit.add('wood_painted', slab(w + 0.02, 0.014, 0.09, 0.004), { y: 0.005, z: 0.02, tint: shade('#a08a66', 0.8), grime: 0.4 });
}
function window_in(kit, { w, h, tint = '#e9e2d0', light }) {
  const paint = { tint: linear(tint), grime: 0.14 };
  kit.add('wood_painted', slab(w + 0.2, 0.034, 0.17, 0.01), { y: -0.017, z: 0.075, ...paint });
  for (const s of [-1, 1]) kit.add('wood_painted', slab(0.075, h + 0.075, 0.02, 0.005), { x: s * (w / 2 + 0.0375), y: h / 2 + 0.03, z: 0.01, ...paint });
  kit.add('wood_painted', slab(w + 0.15, 0.075, 0.02, 0.005), { y: h + 0.0375, z: 0.01, ...paint });
  kit.shine({ at: [0, h / 2, 0.01], w: w - 0.1, h: h - 0.1, colour: linear(light.colour), strength: light.strength });
}

/** Two halves of thin linen on a rod, drawn aside. */
function linen(kit, { w = 1.9, h = 1.75, tint = '#d8cfba' }) {
  kit.add('metal_painted', once('curtain rod', [w], () => tube([[-w / 2 - 0.08, 0, 0], [w / 2 + 0.08, 0, 0]], 0.009, { sides: 10 })), { y: 0, z: 0.075, tint: linear('#3a332c'), grime: 0.3, clear: true });
  for (const s of [-1, 1]) { kit.add('glaze', lathe('rod end', [[0.0001, -0.018], [0.016, -0.008], [0.016, 0.008], [0.0001, 0.018]], 12), { x: s * (w / 2 + 0.09), z: 0.075, rz: PI / 2, tint: linear('#3a332c'), grime: 0.3, clear: true }); kit.add('fabric', once('linen', [w, h, s], () => sheet(Array.from({ length: 9 }, (_, j) => { const t = 1 - j / 8; return Array.from({ length: 41 }, (_, i) => { const u = i / 40; const fold = Math.sin(u * 17 + 1.1 * Math.sin(u * 6.3 + s) + t * 0.6) + 0.35 * Math.sin(u * 37 + t * 1.7 + s); return [s * (w / 2 - 0.01) - s * u * (0.25 + 0.06 * t) + 0.006 * Math.sin(u * 17 + 1.6), -t * h - 0.012, 0.075 + fold * (0.013 + 0.016 * t)]; }); }), { uv: (j, i) => [i * 0.03, j * 0.2] })), { tint: linear(tint), grime: 0.08, clear: true }); }
}

const SHEET = 13; // lines on it, written large enough to be read from the chair
/** One sheet and the pencil beside it: here one says what lies ahead, and what one says stands on it. */
function blank_sheet(kit) {
  kit.print({ width: 0.21, height: 0.297, y: 0.003, rx: -PI / 2, sharpness: 1100, name: 'sheet' }, (g, W, H, words = '') => {
    g.fillStyle = '#ebe7db'; g.fillRect(0, 0, W, H); g.fillStyle = g.strokeStyle = '#0c0e14'; g.textAlign = 'left'; g.font = `700 1.7px ${HAND}`; g.lineWidth = 0.05; g.fillText('What lies ahead', 1.9, 2.6); g.strokeText('What lies ahead', 1.9, 2.6);
    g.strokeStyle = 'rgba(110,130,150,.35)'; g.lineWidth = 0.025; for (let i = 0; i < SHEET; i++) { g.beginPath(); g.moveTo(1.7, 5.9 + i * 1.75); g.lineTo(W - 1.7, 5.9 + i * 1.75); g.stroke(); }
    g.fillStyle = g.strokeStyle = '#0c0e14'; g.lineWidth = 0.05; g.font = `700 1.42px ${HAND}`; // a stroke as well: a soft pencil, pressed
    written(g, words, W - 3.8, SHEET).forEach((line, i) => { g.fillText(line, 1.9, 5.3 + i * 1.75); g.strokeText(line, 1.9, 5.3 + i * 1.75); });
  });
}
const envelopes = (kit) => { const r = random('post'); for (let i = 0; i < 4; i++) kit.add('wood_painted', slab(0.22, 0.0026, 0.11, 0.0008), { y: 0.0015 + i * 0.0028, x: r.range(-0.008, 0.008), z: r.range(-0.006, 0.006), ry: r.range(-0.12, 0.12), tint: linear(['#d9c7a2', '#eceadf', '#e8e4d6', '#eceadf'][i]), grime: 0.04, clear: true }); kit.print({ width: 0.19, height: 0.085, y: 0.0118, rx: -PI / 2, sharpness: 700 }, (g, W, H) => { g.fillStyle = '#eceadf'; g.fillRect(0, 0, W, H); g.fillStyle = '#7e3a2c'; g.fillRect(W - 2.8, 0.8, 1.9, 2.3); scrawl(g, r, 8, 4.6, 6.4, { size: 0.45 }); scrawl(g, r, 8, 5.8, 4.8, { size: 0.45 }); }); };

/** A tall mirror in a plain frame, by the door, where one looks before going out. What it shows is a photograph of the room, see light.js. */
function hall_mirror(kit, { w = 0.62, h = 1.62, tint = '#7b5c3c' }) {
  kit.add('looking_glass', slab(w, h, 0.004), { y: h / 2, z: 0.012, tint: [0.9, 0.93, 0.91], grime: 0 }); kit.site.mirrors?.push({ matrix: kit.at({ y: h / 2, z: 0.014 }).matrix, w, h });
  const wood = { tint: shade(tint, 1.5), grime: 0.12 };
  for (const [x, y, a, b] of [[0, h, w + 0.09, 0.05], [0, 0, w + 0.09, 0.05], [-w / 2 - 0.02, h / 2, 0.05, h], [w / 2 + 0.02, h / 2, 0.05, h]]) kit.add('plywood', slab(a, b, 0.034, 0.008), { x, y, z: 0.016, ...wood });
}

/** A narrow shelf below hooks: keys in a dish, a letter that has to go to the post. */
function key_shelf(kit, { w = 0.55 }) {
  kit.add('plywood', slab(w, 0.024, 0.17, 0.005), { z: 0.085, ...pine(0.72) });
  for (const s of [-1, 1]) kit.add('plywood', slab(0.02, 0.1, 0.12, 0.004), { x: s * (w / 2 - 0.05), y: -0.06, z: 0.065, ...pine(0.68) });
  kit.add('glaze', lathe('key dish', [[0.0001, 0.003], [0.04, 0.002], [0.065, 0.02], [0.063, 0.022], [0.038, 0.007], [0.0001, 0.007]], 26), { x: -0.12, y: 0.012, z: 0.085, tint: linear('#6f8a94'), grime: 0.12 });
  kit.add('polish', bent('key ring', [[0.014, 0, 0], [0.01, 0, 0.012], [-0.01, 0, 0.012], [-0.014, 0, 0], [-0.01, 0, -0.012], [0.01, 0, -0.012]], 0.0014, { corner: 0.008, sides: 5, closed: true }), { x: -0.12, y: 0.022, z: 0.085, tint: CHROME, grime: 0.2, clear: true });
  for (const [a, l] of [[0.4, 0.042], [1.3, 0.036], [2.2, 0.03]]) { kit.add('polish', slab(l, 0.002, 0.007, 0.0006), { x: -0.12 + Math.cos(a) * 0.03, y: 0.022, z: 0.085 + Math.sin(a) * 0.03, ry: -a, tint: a > 1 ? BRASS : CHROME, grime: 0.24, clear: true }); }
  kit.add('wood_painted', slab(0.2, 0.0022, 0.1, 0.0006), { x: 0.13, y: 0.0135, z: 0.09, ry: 0.2, tint: linear('#efece0'), grime: 0.04, clear: true });
}

/** A row of hooks on a board. */
function hook_board(kit, { w = 0.62, n = 4 }) {
  kit.add('plywood', slab(w, 0.09, 0.02, 0.005), { z: 0.01, ...pine(0.72) });
  for (let i = 0; i < n; i++) kit.add('polish', bent('hook', [[0, 0.015, 0], [0, 0.005, 0.05], [0, 0.04, 0.062]], 0.0055, { corner: 0.02 }), { x: -w / 2 + ((i + 0.5) * w) / n, z: 0.02, tint: BRASS, grime: 0.35, clear: true });
}

const LEDGER = 10; // entries that find room on one pair of pages
/** The ledger: a big book, open on a stand one reads at standing. What one did in the rooms is written in it; it begins empty. */
function ledger_stand(kit, { high = 1.02 }) {
  const wood = pine(0.6, 0.16), lean = 0.38;
  kit.add('plywood', slab(0.46, 0.045, 0.4, 0.014), { y: 0.0225, ...wood }); kit.add('plywood', slab(0.34, 0.04, 0.28, 0.012), { y: 0.062, ...wood });
  kit.add('plywood', post(0.1, high - 0.12, 0.1, 0.012), { y: 0.08, ...wood });
  for (const s of [-1, 1]) kit.add('plywood', slab(0.05, 0.2, 0.026, 0.008), { x: s * 0.08, y: high - 0.12, z: 0, rz: s * 0.62, ...wood });
  const desk = kit.at({ y: high, rx: lean });
  desk.add('plywood', slab(0.76, 0.028, 0.52, 0.006), { ...pine(0.68) });
  desk.add('plywood', slab(0.76, 0.045, 0.024, 0.006), { y: 0.03, z: 0.262, ...wood });
  const book = desk.at({ y: 0.015, z: -0.005 }), r = random('ledger');
  book.add('fabric', slab(0.7, 0.012, 0.47, 0.004), { y: 0.006, tint: linear('#5a2a24'), grime: 0.14 });
  for (const s of [-1, 1]) {
    // The pages lie in a bow toward the spine, and are thicker on the left, where there is something in them already.
    const thick = s < 0 ? 0.03 : 0.038, bow = (u) => 0.012 + thick * (0.35 + 0.65 * Math.sin(Math.min(1, u * 1.25 + 0.12) * PI * 0.5)) * (1 - 0.35 * u * u);
    book.add('wood_painted', once('pages', [s], () => sheet(Array.from({ length: 2 }, (_, j) => Array.from({ length: 13 }, (_, i) => { const u = s > 0 ? i / 12 : 1 - i / 12; return [s * u * 0.335, bow(u), j ? -0.223 : 0.223]; })))), { tint: linear('#efe8d3'), grime: 0.03 });
    for (const z of [-1, 1]) book.add('wood_painted', once('page edge', [s, z], () => sheet(Array.from({ length: 2 }, (_, j) => Array.from({ length: 13 }, (_, i) => { const u = i / 12; return [s * u * 0.335, j ? bow(u) : 0.012, z * 0.2235]; })))), { tint: linear('#d9cfb4'), grime: 0.1 });
    book.add('wood_painted', slab(0.004, bow(1) - 0.012, 0.446), { x: s * 0.335, y: 0.012 + (bow(1) - 0.012) / 2, tint: linear('#d9cfb4'), grime: 0.12 });
    book.print({ width: 0.29, height: 0.42, x: s * 0.178, y: bow(0.53) + 0.0035, rx: -PI / 2, sharpness: 900, name: s < 0 ? 'ledger left' : 'ledger right' }, (g, W, H, entries = []) => {
      g.fillStyle = '#f0e9d5'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(120,140,160,.5)'; g.lineWidth = 0.035;
      for (let y = 4.6; y < H - 1; y += 1.12) { g.beginPath(); g.moveTo(0.4, y); g.lineTo(W - 0.4, y); g.stroke(); }
      g.strokeStyle = 'rgba(178,60,48,.55)'; for (const x of [4.6, W - 5]) { g.beginPath(); g.moveTo(x, 1); g.lineTo(x, H - 1); g.stroke(); }
      g.fillStyle = '#2c3346'; g.textAlign = 'left'; g.font = `700 1.8px ${HAND}`; g.fillText(s < 0 ? 'Which room' : 'What I did there', 5.2, 2.4);
      entries.slice(-LEDGER).forEach(({ day, room, did }, i) => { // an entry takes three lines
        const y = 5.4 + i * 3.36;
        if (s < 0) { g.font = `700 1.35px ${HAND}`; g.fillText(day, 1.2, y); written(g, room, W - 10.6, 2).forEach((line, k) => g.fillText(line, 5.2, y + k * 1.12)); }
        else { g.font = `700 1.08px ${HAND}`; written(g, did, W - 6, 3).forEach((line, k) => g.fillText(line, 5.2, y + k * 1.12)); }
      });
    });
  }
  book.add('fabric', once('ribbon', [], () => tube([[0.01, 0.046, -0.2], [0.015, 0.03, 0.1], [0.02, 0.05, 0.236], [0.024, -0.03, 0.29], [0.02, -0.14, 0.29]], 0.006, { sides: 6 })), { sx: 1.2, tint: linear('#a5321f'), grime: 0.1, clear: true });
  desk.add('glaze', lathe('fountain pen', [[0.0001, 0], [0.0014, 0.006], [0.005, 0.03], [0.0062, 0.08], [0.0058, 0.13], [0.0001, 0.136]], 12), { x: 0.2, y: 0.05, z: 0.238, rz: PI / 2, tint: linear('#1f2d3d'), grime: 0.08, clear: true });
}

/** A deep chair with a blanket over its arm. Its seat is where the seat of a chair is. */
function armchair(kit, { tint = '#6f7f63', blanket = '#c98f4a' }) {
  const cloth = { tint: linear(tint), grime: 0.1 }, foot = pine(0.5, 0.2);
  kit.add('fabric', cushion(0.72, 0.2, 0.68, { round: 0.05 }), { y: 0.25, z: 0.0, ...cloth });
  kit.add('fabric', cushion(0.54, 0.15, 0.58, { round: 0.06, puff: 0.22 }), { y: 0.405, z: 0.06, ...cloth, grime: 0.05 });
  kit.add('fabric', cushion(0.72, 0.62, 0.17, { round: 0.075 }), { y: 0.66, z: -0.32, rx: -0.2, ...cloth });
  kit.add('fabric', cushion(0.5, 0.46, 0.13, { round: 0.06, puff: 0.12 }), { y: 0.68, z: -0.22, rx: -0.2, ...cloth, grime: 0.05 });
  for (const s of [-1, 1]) { kit.add('fabric', cushion(0.14, 0.34, 0.7, { round: 0.06 }), { x: s * 0.36, y: 0.42, z: 0.0, ...cloth }); for (const z of [-0.28, 0.28]) kit.add('plywood', once('arm chair foot', [], () => tube([[0, 0, 0], [0, 0.16, 0]], [0.015, 0.024], { sides: 8 })), { x: s * 0.29, z, ...foot }); }
  const wool = Array.from({ length: 15 }, (_, j) => { const t = j / 14, side = t < 0.42 ? [0.448, 0.2 + t * 0.9] : t < 0.58 ? [0.448 - ((t - 0.42) / 0.16) * 0.17, 0.603 + 0.012 * Math.sin(((t - 0.42) / 0.16) * PI)] : [0.278, 0.6 - (t - 0.58) * 0.36]; return Array.from({ length: 15 }, (_, i) => { const u = i / 14 - 0.5; return [side[0] + 0.007 * Math.sin(u * 21 + t * 4) * (t < 0.42 ? 1 : 0.3), side[1] + (t < 0.05 ? 0.012 * Math.sin(u * 9) : 0), 0.05 - u * 0.38]; }); });
  kit.add('fabric', once('blanket', [], () => sheet(wool)), { tint: linear(blanket), grime: 0.05, clear: true });
  for (let i = 0; i < 24; i++) kit.add('fabric', slab(0.004, 0.035, 0.004), { x: 0.449, y: 0.19, z: 0.05 - (i / 23 - 0.5) * 0.37, tint: linear(blanket), grime: 0.1, clear: true });
}

/** A lamp on a tall foot, its shade of linen. */
function floor_lamp(kit, { high = 1.52, tint = '#efe0c2', colour = '#ffc284', strength = 2.6 }) {
  kit.add('metal_painted', lathe('lamp foot', [[0.0001, 0.022], [0.12, 0.018], [0.13, 0.006], [0.128, 0]].reverse(), 30), { tint: linear('#2f2b27'), grime: 0.3 });
  kit.add('metal_painted', rod(high - 0.1, 0.0095, 10), { y: 0.015, tint: linear('#2f2b27'), grime: 0.3, clear: true });
  const at = kit.at({ y: high });
  at.add('glow', lathe('linen shade', [[0.19, -0.13], [0.13, 0.13]], 36), { tint: linear(tint).map((v, i) => v * linear(colour)[i]), grime: 0.42, clear: true });
  at.add('glow', lathe('linen shade inside', [[0.128, 0.13], [0.188, -0.13]], 36), { tint: linear('#ffe0b4'), grime: 0.62, clear: true });
  for (const [r, y] of [[0.19, -0.13], [0.13, 0.13]]) at.add('fabric', lathe('shade rim', [[r - 0.002, -0.004], [r + 0.003, -0.004], [r + 0.003, 0.004], [r - 0.002, 0.004]], 36), { y, tint: linear('#c9ae82'), grime: 0.1, clear: true });
  at.shine({ at: [0, -0.02, 0], colour: linear(colour), strength, size: 0.13, inner: 0.35, outer: -0.2, leak: 0.42 });
}

/** One tongue of a fire, flat, with its foot at y = 0. */
const tongue = (w, h, bend) => once('tongue', [w, h, bend], () => sheet(Array.from({ length: 12 }, (_, j) => {
  const u = j / 11, half = (w / 2) * Math.sin(PI * (0.12 + 0.88 * u) ** 0.62), x = bend * w * Math.sin(u * 3) * u;
  return [[x - half, u * h, 0], [x, u * h, 0.0006], [x + half, u * h, 0]];
})));
const FLAMES = [[-0.092, 0.056, 0.085, 0.5], [-0.056, 0.07, 0.132, -0.4], [-0.014, 0.08, 0.172, -0.45], [0.032, 0.074, 0.146, 0.4], [0.07, 0.062, 0.108, -0.4], [0.098, 0.05, 0.074, 0.5]]; // x, width, height, bend

/** A small stove of cast iron with a fire behind its glass, and its pipe up to the ceiling at `top`. Its front is +z. */
function wood_stove(kit, { top = 2.7 }) {
  const iron = { tint: linear('#26272a'), grime: 0.5 };
  kit.add('lino', slab(0.92, 0.014, 0.86, 0.003), { y: 0.007, z: 0.06, tint: linear('#5a5a5a'), grime: 0.3 });
  for (const x of [-0.17, 0.17]) for (const z of [-0.13, 0.13]) kit.add('metal_painted', once('stove foot', [], () => tube([[0, 0, 0], [0, 0.16, 0]], [0.014, 0.024], { sides: 8 })), { x, y: 0.014, z, ...iron });
  kit.add('metal_painted', slab(0.46, 0.5, 0.38, 0.016), { y: 0.42, ...iron });
  kit.add('metal_painted', slab(0.52, 0.03, 0.44, 0.01), { y: 0.685, ...iron });
  kit.add('metal_painted', slab(0.36, 0.38, 0.022, 0.008), { y: 0.43, z: 0.198, ...iron });
  kit.print({ width: 0.26, height: 0.24, y: 0.46, z: 0.2115, sharpness: 520, lit: 0.95 }, (g, W, H) => { const r = random('fire'); const back = g.createLinearGradient(0, 0, 0, H); back.addColorStop(0, '#140502'); back.addColorStop(0.5, '#4a1204'); back.addColorStop(1, '#a93a08'); g.fillStyle = back; g.fillRect(0, 0, W, H); for (let i = 0; i < 16; i++) { const x = W * r.range(0.2, 0.8), h = H * r.range(0.25, 0.68), wide = W * r.range(0.05, 0.12), f = g.createLinearGradient(0, H * 0.88, 0, H * 0.88 - h); f.addColorStop(0, 'rgba(255,226,140,.9)'); f.addColorStop(0.4, 'rgba(255,150,46,.75)'); f.addColorStop(1, 'rgba(200,50,8,0)'); g.fillStyle = f; g.beginPath(); g.moveTo(x - wide, H * 0.88); g.quadraticCurveTo(x - wide * 1.1, H * 0.88 - h * 0.45, x + r.range(-1, 1) * wide, H * 0.88 - h); g.quadraticCurveTo(x + wide * 1.1, H * 0.88 - h * 0.45, x + wide, H * 0.88); g.fill(); } for (const [x, y, a] of [[0.36, 0.88, 0.12], [0.62, 0.86, -0.16], [0.5, 0.95, 0.02]]) { g.save(); g.translate(W * x, H * y); g.rotate(a); g.fillStyle = '#1c0c06'; g.fillRect(-W * 0.3, -H * 0.045, W * 0.6, H * 0.09); g.fillStyle = 'rgba(255,110,30,.8)'; g.fillRect(-W * 0.28, -H * 0.045, W * 0.56, H * 0.014); g.restore(); } });
  for (const begins of [0, 1]) kit.at({ y: 0.342, z: 0.2122 }).moving('fire', (k) => { // every other tongue dances to its own time
    for (const [x, w, h, bend] of FLAMES.filter((_, i) => i % 2 === begins)) for (const [share, tint, bright, z] of [[1, '#e2560f', 0.28, 0], [0.64, '#ff9428', 0.44, 0.0012], [0.34, '#ffcf72', 0.58, 0.0024]]) {
      k.add('glow', tongue(w * share, h * (0.35 + 0.65 * share), bend), { x, z: z + begins * 0.0005, tint: linear(tint), grime: bright, clear: true });
    }
  }, (group, dt, t) => {
    const at = begins * 2.1, leaps = 0.5 * Math.sin(t * 7.1 + at) + 0.3 * Math.sin(t * 11.7 + at * 2.3) + 0.35 * Math.sin(t * 3.3 + at);
    group.scale.set(1 - 0.06 * leaps, 1 + 0.24 * leaps, 1);
    group.quaternion.copy(group.userData.rest); group.rotateZ(0.05 * Math.sin(t * 2.7 + at * 1.7));
  });
  for (const [x, y, a, b] of [[0, 0.585, 0.29, 0.016], [0, 0.335, 0.29, 0.016], [-0.138, 0.46, 0.016, 0.26], [0.138, 0.46, 0.016, 0.26]]) kit.add('metal_painted', slab(a, b, 0.012, 0.003), { x, y, z: 0.213, ...iron });
  kit.add('polish', rod(0.1, 0.0065, 8), { x: 0.165, y: 0.41, z: 0.232, tint: BRASS, grime: 0.3, clear: true });
  kit.add('metal_painted', rod(top - 0.7, 0.062, 20), { y: 0.7, z: -0.07, ...iron });
  for (const y of [0.76, 1.55]) kit.add('metal_painted', lathe('pipe ring', [[0.062, -0.014], [0.069, -0.012], [0.069, 0.012], [0.062, 0.014]], 22), { y, z: -0.07, ...iron });
  kit.add('metal_painted', lathe('pipe plate', [[0.062, -0.012], [0.13, -0.008], [0.13, 0]], 24), { y: top - 0.001, z: -0.07, tint: linear('#3a3b3d'), grime: 0.4 });
  kit.shine({ at: [0, 0.46, 0.225], w: 0.3, h: 0.28, colour: linear('#ff8a3a'), strength: 11, shows: 0.2 });
}

/** Split logs in a basket of willow. */
function log_basket(kit) {
  const r = random('logs');
  for (let i = 0; i < 9; i++) kit.add('plywood', once('basket ring', [i], () => tube(Array.from({ length: 21 }, (_, k) => { const a = (k / 20) * PI * 2, q = 0.19 + i * 0.006 + 0.004 * Math.sin(a * 10 + i * PI); return [Math.cos(a) * q, 0.02 + i * 0.026, Math.sin(a) * q * 0.82]; }), 0.0125, { sides: 6 })), { tint: shade('#a07a48', 1.1), grime: 0.24 });
  for (let i = 0; i < 9; i++) kit.add('wood_painted', once('log', [i % 3], () => tube([[-0.16, 0, 0], [0.16, 0, 0]], 0.045 + (i % 3) * 0.006, { sides: 5 + (i % 3) })), { x: r.range(-0.05, 0.05), y: 0.1 + Math.floor(i / 3) * 0.075, z: -0.085 + (i % 3) * 0.085, ry: r.range(-0.2, 0.2), rx: r() * 3, tint: linear(r.pick(['#8a6b4a', '#a38763', '#77593c'])), grime: 0.3 });
}

/** A woven rug with a border. */
function rug(kit, { w = 2.0, d = 1.35 }) {
  kit.add('fabric', slab(w, 0.009, d, 0.003), { y: 0.005, tint: linear('#8d3f30'), grime: 0.08 });
  // One on top of the other, almost a millimetre apart: from across the room the picture cannot tell less.
  [[0.16, '#cbb58c'], [0.22, '#7a3529'], [0.6, '#cbb58c'], [0.64, '#8d3f30']].forEach(([less, colour], i) => kit.add('fabric', slab(w - less, 0.0012, d - less), { y: 0.0098 + i * 0.0009, tint: linear(colour), grime: 0.06, clear: true }));
  for (const s of [-1, 1]) for (let i = 0; i < 44; i++) kit.add('fabric', slab(0.045, 0.003, 0.006), { x: s * (w / 2 + 0.018), y: 0.004, z: -d / 2 + ((i + 0.5) * d) / 44, ry: Math.sin(i * 7.3) * 0.25, tint: linear('#cbb58c'), grime: 0.1, clear: true });
}

/** Three beams across the ceiling at which this is placed. */
function beams(kit, { n = 3, long = 6.6, deep = 6 }) { for (let i = 0; i < n; i++) kit.add('plywood', slab(long, 0.15, 0.13, 0.008), { y: -0.075, z: -deep / 2 + ((i + 0.5) * deep) / n, ...pine(0.52, 0.2) }); }

/** The door to the stairs, ajar or shut, and behind it the stairs to where one sleeps. A hole in a wall: 0 is the floor. */
function stair_door(kit, { w = 0.8, h = 2.0, ajar = 0.95, tint = '#dcd3bd', leaf = '#8fa39a', stucco = '#dfd3ba' }) {
  const paint = { tint: linear(tint), grime: 0.18 }, plaster = { tint: linear(stucco), grime: 0.1 }, deep = 2.6, wide = 0.96;
  kit.add('wood_painted', casing('stair door trim', TRIM, w, h), paint);
  const at = kit.at({ x: -w / 2 + 0.005, z: -0.015, ry: -ajar }), door = (g, o) => at.add('wood_painted', g, { tint: linear(leaf), grime: 0.14, ...o });
  door(post(w - 0.014, h - 0.014, 0.034, 0.003), { x: w / 2, y: 0.008 });
  for (const s of [-1, 1]) for (const [y, a] of [[0.5, 0.72], [1.42, 0.82]]) door(slab(w - 0.24, a, 0.006, 0.004), { x: w / 2, y, z: s * 0.018, grime: 0.24 });
  for (const s of [-1, 1]) at.add('polish', lathe('door knob', [[0.0001, 0.055], [0.02, 0.05], [0.026, 0.038], [0.018, 0.024], [0.009, 0.018], [0.009, 0.004], [0.026, 0.002], [0.026, 0]].reverse(), 18), { x: w - 0.075, y: 1.0, z: s * 0.018, rx: (s * PI) / 2, tint: BRASS, grime: 0.24, clear: true });
  // The stairs go up away from the door between two walls; a lamp at the top is on.
  for (let i = 0; i < 9; i++) { kit.add('plywood', slab(wide, 0.032, 0.27, 0.006), { y: 0.19 * (i + 1) - 0.016, z: -0.28 - i * 0.24, ...pine(0.66, 0.22) }); kit.add('wood_painted', slab(wide, 0.165, 0.016), { y: 0.19 * i + 0.08, z: -0.16 - i * 0.24, tint: linear('#e4dcc8'), grime: 0.24 }); }
  kit.add('fabric', once('stair runner', [], () => sheet(Array.from({ length: 19 }, (_, j) => { const i = Math.floor(j / 2), up = j % 2; return [[-0.27, 0.19 * (i + up) + 0.004, -0.148 - i * 0.24], [0.27, 0.19 * (i + up) + 0.004, -0.148 - i * 0.24]]; }))), { tint: linear('#7d3a2e'), grime: 0.12, clear: true });
  for (const s of [-1, 1]) kit.add('stucco', slab(0.04, 3.4, deep), { x: s * (wide / 2 + 0.02), y: 1.7, z: -0.08 - deep / 2, ...plaster });
  kit.add('stucco', slab(wide, 3.4, 0.04), { y: 1.7, z: -0.1 - deep, ...plaster }); kit.add('stucco', slab(wide + 0.1, 0.04, deep), { y: 3.42, z: -0.08 - deep / 2, ...plaster });
  kit.add('plywood', slab(wide, 0.02, 0.2), { y: -0.012, z: -0.08, ...pine(0.6) }); // a little below the floor of the room, under which it reaches
  if (ajar > 0) kit.at({ y: 2.7, z: -1.9 }).shine({ colour: linear('#ffca90'), strength: 1.5, size: 0.12, inner: -1.4, outer: -1.8, leak: 0.95 });
}

/** A picture that has not been hung yet: it stands on the floor and leans at the wall. */
const leaning_picture = (kit, { w = 0.62, h = 0.8 }) => { const at = kit.at({ y: 0.01, z: 0.17, rx: -0.16 }); at.add('plywood', slab(w + 0.05, h + 0.05, 0.026, 0.005), { y: h / 2 + 0.025, z: -0.012, ...pine(0.5) }); at.print({ width: w, height: h, y: h / 2 + 0.025, z: 0.0035, sharpness: 420 }, (g, W, H) => { g.fillStyle = '#efe8d8'; g.fillRect(0, 0, W, H); const sky = g.createLinearGradient(0, 8, 0, H - 8); sky.addColorStop(0, '#4d7288'); sky.addColorStop(0.42, '#e3b98a'); sky.addColorStop(0.5, '#d98f5e'); sky.addColorStop(0.51, '#2f4f5c'); sky.addColorStop(1, '#56808a'); g.fillStyle = sky; g.fillRect(7, 8, W - 14, H - 16); g.fillStyle = '#f6dfae'; g.beginPath(); g.arc(W * 0.6, H * 0.44, 4.5, 0, 7); g.fill(); g.fillStyle = 'rgba(246,223,174,.55)'; for (let i = 0; i < 9; i++) g.fillRect(W * 0.6 - 5 + (i % 3), H * 0.53 + i * 3.2, 10 - i * 0.6, 0.8); g.fillStyle = '#23323a'; g.beginPath(); g.moveTo(13, H * 0.56); g.lineTo(29, H * 0.56); g.lineTo(26, H * 0.6); g.lineTo(16, H * 0.6); g.fill(); g.fillRect(20.6, H * 0.42, 0.7, H * 0.14); g.beginPath(); g.moveTo(21.5, H * 0.425); g.lineTo(28, H * 0.545); g.lineTo(21.5, H * 0.545); g.fill(); }); };

/** Books on the floor beside the chair, the top one open and face down. */
function book_pile(kit, { n = 5 }) { const r = random('pile'); let y = 0; for (let i = 0; i < n; i++) { const h = r.range(0.022, 0.042); kit.add('wood_painted', slab(r.range(0.15, 0.18), h, r.range(0.21, 0.25), 0.003), { y: y + h / 2, ry: r.range(-0.3, 0.3), tint: linear(['#2f4a5c', '#b38a45', '#7a3b2e', '#d9cfb8', '#4d5d48'][i % 5]), grime: 0.2 }); y += h; } for (const s of [-1, 1]) kit.add('wood_painted', slab(0.135, 0.008, 0.2, 0.002), { x: s * 0.062, y: y + 0.024, rz: -s * 0.3, ry: 0, tint: linear('#a5482f'), grime: 0.16 }); }

export default { way_in, window_in, linen, blank_sheet, envelopes, hall_mirror, key_shelf, hook_board, ledger_stand, armchair, floor_lamp, wood_stove, log_basket, rug, beams, stair_door, leaning_picture, book_pile, ink: (kit) => kit.add('glaze', cushion(0.05, 0.045, 0.05, { round: 0.008 }), { y: 0.0225, tint: INK, grime: 0.1 }) };
