// A family's kitchen in the evening, and the back room of a bakery. What hangs on a wall has the wall at z = 0; what stands has its foot at y = 0.
import { BRASS, CHROME, INK, WHITE, bent, cushion, fine, lathe, linear, once, post, rod, scrawl, shade, sheet, slab } from './parts.js';
import { tube } from '../../../geometry/shapes.js';
import { random } from '../../../geometry/random.js';

const { PI } = Math, HAND = '"Bradley Hand", "Segoe Print", cursive';
const pine = (k = 1, grime = 0.12) => ({ tint: shade('#e6d8c4', 1.12 * k), grime });
const knob = (kit, o, tint = BRASS) => kit.add('polish', lathe('knob', [[0.0001, 0.026], [0.012, 0.024], [0.015, 0.016], [0.007, 0.008], [0.008, 0]].reverse(), 14), { rx: PI / 2, tint, grime: 0.35, clear: true, ...o });

/** Boards along the longer side, no two of the same tone. */
function floor_boards(kit, { tint = '#c2ab8c', wide = 0.14 }, { size: [w, d] }) {
  const r = random('boards'), n = Math.round(d / wide), b = d / n;
  for (let i = 0; i < n; i++) for (let x = -w / 2; x < w / 2 - 0.01;) { const long = Math.min(w / 2 - x, r.range(1.3, 2.9)), k = r.range(0.82, 1.14); kit.add('plywood', slab(long - 0.002, 0.02, b - 0.002, 0.0006), { x: x + long / 2, y: -0.01, z: -d / 2 + (i + 0.5) * b, tint: shade(tint, 1.05 * k), grime: r.range(0.06, 0.2) }); x += long; }
  kit.add('wood_painted', slab(w, 0.008, d), { y: -0.026, tint: linear('#1d1510'), grime: 0.3 });
}

/** Square tiles in two tones, a few of them replaced. */
function floor_tiles(kit, { tint = '#8b5a45', other = '#7b4c3a', step = 0.3 }, { size: [w, d] }) {
  const r = random('tiles'), nx = Math.round(w / step), nz = Math.round(d / step), a = w / nx, b = d / nz;
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const old = r.chance(0.03); kit.add('lino', slab(a - 0.006, 0.016, b - 0.006, 0.002), { x: -w / 2 + (i + 0.5) * a, y: -0.008, z: -d / 2 + (k + 0.5) * b, tint: shade(old ? '#a87660' : r.chance(0.5) ? tint : other, r.range(0.88, 1.12)), grime: r.range(0.08, 0.26) }); }
  kit.add('wood_painted', slab(w, 0.008, d), { y: -0.014, tint: linear('#6d655b'), grime: 0.5 });
}

/** A lamp over a table, with an enamel shade on a cloth cord. It hangs `drop` below the ceiling it is placed at. */
function pendant(kit, { drop = 1.2, r = 0.21, tint = '#2f4b45', colour = '#ffd9b0', strength = 6, bright = 1 }) {
  kit.add('glaze', lathe('rose', [[0.0001, 0], [0.05, 0], [0.045, -0.03], [0.0001, -0.036]].reverse(), 20), { tint: linear(tint), grime: 0.2, clear: true });
  kit.add('fabric', once('cord', [drop], () => tube([[0, -0.03, 0], [0.002, -drop * 0.5, 0.002], [0, -drop + 0.13, 0]], 0.0038, { sides: 6 })), { tint: linear('#2a2522'), grime: 0.2, clear: true });
  const at = kit.at({ y: -drop }), out = [[r, 0], [r * 0.97, 0.022], [r * 0.72, 0.07], [r * 0.36, 0.105], [0.04, 0.125], [0.032, 0.165], [0.0001, 0.17]];
  at.add('glaze', lathe('shade', out, 40), { tint: linear(tint), grime: 0.14, clear: true });
  // Inside it is enamel, brighter the nearer it is to the bulb, in rings so narrow that nobody sees them.
  const line = [[0.985, 0.001 / r], [0.93, 0.023 / r], [0.7, 0.064 / r], [0.34, 0.098 / r], [0.0001, 0.112 / r]], RINGS = 16;
  const point = (t) => { const i = Math.min(line.length - 2, Math.floor(t * (line.length - 1))), f = t * (line.length - 1) - i; return [0, 1].map((k) => r * (line[i][k] + (line[i + 1][k] - line[i][k]) * f)); };
  for (let i = 0; i < RINGS; i++) at.add('glow', lathe(`shade inside ${i}`, [point((i + 1) / RINGS), point(i / RINGS)], 40), { tint: linear('#ffe3bf'), grime: (0.17 + 0.23 * ((i + 0.5) / RINGS) ** 1.7) * Math.sqrt(bright), clear: true });
  at.add('glaze', lathe('shade edge', [[r * 0.985, 0.001], [r * 0.995, -0.0025], [r, 0.001]].reverse(), 40), { tint: linear('#1f2f2c'), grime: 0.2, clear: true });
  at.add('glow', lathe('pear bulb', [[0.0001, -0.002], [0.02, 0.004], [0.03, 0.024], [0.024, 0.05], [0.013, 0.07], [0.013, 0.09]], 18), { tint: linear(colour), grime: 0.72 * bright });
  at.shine({ at: [0, 0.012, 0], colour: linear(colour), strength: strength * bright, size: 0.16, inner: 0.66, outer: 0.05, leak: 0.2 });
}

/** A table that has been scrubbed for thirty years. o.flour: somebody works dough on it */
function family_table(kit, { w = 1.6, d = 0.9, top = 0.742, flour = false, seed = 'table', boards = 5 }) {
  const r = random(seed), n = boards, b = d / n;
  for (let i = 0; i < n; i++) kit.add('plywood', fine(slab(w, 0.032, b - 0.001, 0.0022)), { y: top - 0.016, z: -d / 2 + (i + 0.5) * b, ...pine(r.range(0.86, 1.1), r.range(0.05, 0.14)) });
  for (const s of [-1, 1]) {
    kit.add('plywood', slab(w - 0.16, 0.095, 0.022, 0.003), { y: top - 0.08, z: s * (d / 2 - 0.085), ...pine(0.8, 0.2) });
    kit.add('plywood', slab(0.022, 0.095, d - 0.16, 0.003), { x: s * (w / 2 - 0.085), y: top - 0.08, ...pine(0.8, 0.2) });
    for (const q of [-1, 1]) kit.add('plywood', once('table leg', [top], () => tube([[0, 0, 0], [0, 0.5, 0], [0, top - 0.032, 0]], [0.024, 0.032, 0.036], { sides: 4 })), { x: s * (w / 2 - 0.085), z: q * (d / 2 - 0.085), ry: PI / 4, ...pine(0.82, 0.24) });
  }
  knob(kit.at({ y: top - 0.08, z: d / 2 - 0.074 }), {}, [0.35, 0.3, 0.24]);
  if (flour) kit.print({ width: w * 0.62, height: d * 0.8, y: top + 0.0012, x: 0.14, rx: -PI / 2, sharpness: 760 }, (g, W, H) => { // dust, thick where the dough was worked and thinner outward; two strokes of a hand through it
    g.fillStyle = '#efe9dc';
    for (const [cx, cy, wide, n] of [[0.44, 0.55, 0.33, 15000], [0.66, 0.36, 0.2, 4200], [0.2, 0.32, 0.13, 1300]]) for (let i = 0; i < n; i++) {
      const a = r() * 6.3, e = r() ** 0.62 * (0.82 + 0.18 * Math.sin(a * 3 + n)), x = cx + Math.cos(a) * e * wide, y = cy + (Math.sin(a) * e * wide * W * 0.62) / H, swept = Math.abs(y - 0.5 - 0.09 * Math.sin(x * 7)) < 0.035 && x > 0.3 && x < 0.62;
      if (swept && r.chance(0.85)) continue;
      const s = r.range(0.07, 0.3) * (1.25 - e * 0.8); g.fillRect(x * W, y * H, s, s * r.range(0.6, 1));
    }
  });
}

/** Cupboards with a worktop and, if wanted, a white sink. o.sink: where along it; o.odd: the door that has another colour; o.drawers: which units are drawers */
function kitchen_counter(kit, { w = 2.6, d = 0.6, h = 0.9, units = 5, tint = '#7f9187', oddTint = '#c9a24a', odd = -1, sink = null, drawers = [0], seed = 'counter' }) {
  const paint = (i) => ({ tint: linear(i === odd ? oddTint : tint), grime: 0.14 }), u = w / units, z = d - 0.02;
  kit.add('wood_painted', slab(w - 0.02, h - 0.13, d - 0.05), { y: 0.09 + (h - 0.13) / 2, z: (d - 0.05) / 2, tint: shade(tint, 0.5), grime: 0.2 });
  kit.add('wood_painted', slab(w - 0.02, 0.09, d - 0.1), { y: 0.045, z: (d - 0.1) / 2, tint: linear('#25211d'), grime: 0.4 });
  for (let i = 0; i < units; i++) {
    const x = -w / 2 + (i + 0.5) * u, under = sink !== null && Math.abs(x - sink) < u * 0.75, high = under ? h - 0.36 : h - 0.14;
    if (drawers.includes(i)) for (let k = 0; k < 4; k++) { const e = (h - 0.14) / 4; kit.add('wood_painted', slab(u - 0.008, e - 0.006, 0.02, 0.003), { x, y: 0.096 + (k + 0.5) * e, z, ...paint(i) }); knob(kit, { x, y: 0.096 + (k + 0.5) * e, z: z + 0.01 }); }
    else { kit.add('wood_painted', slab(u - 0.008, high, 0.02, 0.003), { x, y: 0.095 + high / 2, z, ...paint(i) }); kit.add('wood_painted', slab(u - 0.11, high - 0.11, 0.006, 0.004), { x, y: 0.095 + high / 2, z: z + 0.008, ...paint(i), grime: 0.22 }); knob(kit, { x: x + (i % 2 ? -1 : 1) * (u / 2 - 0.045), y: 0.06 + high, z: z + 0.012 }); }
  }
  const top = (a, b, z0, z1) => kit.add('plywood', slab(b - a, 0.036, z1 - z0, 0.004), { x: (a + b) / 2, y: h - 0.018, z: (z0 + z1) / 2, ...pine(0.86, 0.1) }), wide = 0.62;
  if (sink === null) top(-w / 2 - 0.01, w / 2 + 0.01, 0, d + 0.02);
  else {
    top(-w / 2 - 0.01, sink - wide / 2, 0, d + 0.02); top(sink + wide / 2, w / 2 + 0.01, 0, d + 0.02); top(sink - wide / 2, sink + wide / 2, 0, 0.12);
    const china = { tint: linear('#f0ede4'), grime: 0.08 }, deep = 0.23, front = d + 0.035, mid = (0.12 + front) / 2, long = front - 0.12;
    kit.add('glaze', slab(wide - 0.004, 0.025, long), { x: sink, y: h - deep, z: mid, ...china });
    for (const [x, zz, a, b] of [[sink, front - 0.014, wide - 0.004, 0.028], [sink, 0.132, wide - 0.004, 0.024], [sink - wide / 2 + 0.015, mid, 0.026, long], [sink + wide / 2 - 0.015, mid, 0.026, long]]) kit.add('glaze', slab(a, deep + 0.01, b, 0.008), { x, y: h - deep / 2 - 0.002, z: zz, ...china });
    for (const s of [-1, 1]) { kit.add('polish', rod(0.05, 0.012, 12), { x: sink + s * 0.08, y: h, z: 0.07, tint: CHROME, grime: 0.12, clear: true }); kit.add('polish', slab(0.052, 0.009, 0.009, 0.003), { x: sink + s * 0.08, y: h + 0.052, z: 0.07, ry: s * 0.5, tint: CHROME, grime: 0.12, clear: true }); }
    kit.add('polish', bent('swan tap', [[0, 0, 0], [0, 0.27, 0], [0, 0.27, 0.17], [0, 0.19, 0.17]], 0.0105, { corner: 0.075, sides: 12, steps: 7 }), { x: sink, y: h, z: 0.07, tint: CHROME, grime: 0.1, clear: true });
  }
}

/** Cupboards on the wall, with plates one cannot see. o.glow: a lamp under them that shows the worktop */
function wall_cupboard(kit, { w = 1.1, h = 0.68, d = 0.32, units = 2, tint = '#7f9187', odd = -1, oddTint = '#c9a24a', lamp = null }) {
  const u = w / units;
  kit.add('wood_painted', slab(w, h, d - 0.02, 0.002), { z: (d - 0.02) / 2, tint: shade(tint, 0.9), grime: 0.14 });
  for (let i = 0; i < units; i++) { const x = -w / 2 + (i + 0.5) * u, look = { tint: linear(i === odd ? oddTint : tint), grime: 0.13 }; kit.add('wood_painted', slab(u - 0.006, h - 0.006, 0.02, 0.003), { x, z: d - 0.01, ...look }); kit.add('wood_painted', slab(u - 0.11, h - 0.11, 0.006, 0.004), { x, z: d + 0.001, ...look, grime: 0.2 }); knob(kit, { x: x + (i % 2 ? -1 : 1) * (u / 2 - 0.045), y: -h / 2 + 0.07, z: d }); }
  if (lamp) { kit.add('glow', slab(w * 0.7, 0.012, 0.03), { y: -h / 2 - 0.007, z: 0.1, tint: linear(lamp), grime: 0.42, clear: true }); kit.shine({ at: [0, -h / 2 - 0.04, 0.12], colour: linear(lamp), strength: 1.1, size: 0.2, inner: 0.5, outer: -0.1, leak: 0.05 }); }
}

const wall_tiles = (kit, { w, h, tint = '#e4e0d2' }) => kit.add('glazed_tile', slab(w, h, 0.008, 0.001), { y: h / 2, z: 0.004, tint: linear(tint), grime: 0.1, clear: true });

/** A stove with four rings, a kettle and a pan, a towel over its rail. */
function stove(kit, { w = 0.6, d = 0.6, h = 0.9, towel = '#b9503d' }) {
  const enamel = { tint: linear('#e9e6dc'), grime: 0.1 }, front = d - 0.01;
  kit.add('glaze', slab(w - 0.01, h - 0.08, d - 0.03, 0.006), { y: 0.08 + (h - 0.08) / 2, z: (d - 0.03) / 2, ...enamel });
  kit.add('glaze', slab(w - 0.04, 0.42, 0.024, 0.006), { y: 0.47, z: front, ...enamel });
  kit.add('glaze', slab(w - 0.2, 0.22, 0.004, 0.002), { y: 0.47, z: front + 0.0125, tint: linear('#17140f'), grime: 0.05 });
  kit.add('glaze', slab(w - 0.04, 0.12, 0.022, 0.006), { y: 0.17, z: front, ...enamel });
  for (let i = 0; i < 5; i++) kit.add('glaze', lathe('stove knob', [[0.0001, 0.024], [0.017, 0.023], [0.019, 0]].reverse(), 16), { x: -0.2 + i * 0.1, y: 0.78, z: front - 0.018, rx: PI / 2, tint: linear('#2a2826'), grime: 0.3, clear: true });
  kit.add('polish', bent('oven rail', [[-0.23, 0, 0], [-0.23, 0, 0.042], [0.23, 0, 0.042], [0.23, 0, 0]], 0.0075, { corner: 0.02 }), { y: 0.655, z: front + 0.01, tint: CHROME, grime: 0.18, clear: true });
  for (const [x, z, s] of [[-0.14, 0.16, 0.078], [0.14, 0.16, 0.092], [-0.14, 0.42, 0.092], [0.14, 0.42, 0.078]]) kit.add('glaze', lathe('ring', [[0.0001, 0.012], [s * 0.9, 0.012], [s, 0.008], [s, 0]].reverse(), 26), { x, y: h, z, tint: linear('#1c1b1a'), grime: 0.6 });
  // The towel: hung in a hurry, one end longer.
  const cloth = (y0, y1, z, bow) => Array.from({ length: 7 }, (_, j) => { const y = y0 + ((y1 - y0) * j) / 6; return Array.from({ length: 13 }, (_, i) => { const u = i / 12; return [(u - 0.5) * 0.2, y, z + 0.004 * Math.sin(u * 9 + j * 0.4) * (j / 6) + bow]; }); });
  kit.add('fabric', once('towel', [], () => sheet([...cloth(0.33, 0.655, 0.064, 0), ...cloth(0.665, 0.665, 0.05, 0).slice(0, 1), ...cloth(0.65, 0.45, 0.034, 0)])), { x: 0.05, z: front, tint: linear(towel), grime: 0.1, clear: true });
  const kettle = kit.at({ x: 0.14, y: h + 0.012, z: 0.17, ry: -0.7 }), red = { tint: linear('#9c2f25'), grime: 0.06 };
  kettle.add('glaze', lathe('kettle', [[0.0001, 0], [0.088, 0], [0.1, 0.012], [0.098, 0.06], [0.075, 0.115], [0.04, 0.135], [0.0001, 0.14]], 34), red);
  kettle.add('glaze', once('spout', [], () => tube([[0.07, 0.06, 0], [0.12, 0.095, 0], [0.145, 0.135, 0]], [0.02, 0.014, 0.011], { sides: 10 })), red);
  kettle.add('polish', bent('kettle handle', [[-0.07, 0.11, 0], [-0.07, 0.215, 0], [0.07, 0.215, 0], [0.07, 0.11, 0]], 0.006, { corner: 0.05 }), { tint: CHROME, grime: 0.2, clear: true });
  kettle.add('glaze', lathe('kettle grip', [[0.009, -0.045], [0.0115, 0], [0.009, 0.045]], 10), { y: 0.215, rz: PI / 2, tint: INK, grime: 0.4, clear: true });
  kettle.add('glaze', lathe('kettle knob', [[0.0001, 0.17], [0.012, 0.165], [0.008, 0.148], [0.014, 0.138]].reverse(), 12), { tint: INK, grime: 0.4, clear: true });
  const pan = kit.at({ x: -0.14, y: h + 0.012, z: 0.42, ry: 2.5 });
  pan.add('metal_painted', lathe('pan', [[0.0001, 0], [0.095, 0], [0.105, 0.012], [0.105, 0.105], [0.11, 0.108], [0.1, 0.108], [0.099, 0.014], [0.0001, 0.012]], 34), { tint: linear('#5c6e7c'), grime: 0.2 });
  pan.add('glaze', rod(0.17, 0.011, 10), { x: 0.1, y: 0.085, rz: -PI / 2 + 0.06, tint: INK, grime: 0.4, clear: true });
}

/** A round-shouldered fridge with everything a family sticks on it. */
function fridge(kit, { w = 0.62, h = 1.56, d = 0.62, tint = '#dfd9c4' }) {
  const skin = { tint: linear(tint), grime: 0.09 }, r = random('fridge');
  kit.add('glaze', cushion(w, h, d - 0.07, { round: 0.045 }), { y: 0.05 + h / 2, z: (d - 0.07) / 2, ...skin });
  for (const [y, a] of [[0.05 + h * 0.36, h * 0.7], [0.05 + h * 0.865, h * 0.26]]) kit.add('glaze', cushion(w, a, 0.07, { round: 0.032 }), { y, z: d - 0.035, ...skin });
  for (const [y, long] of [[0.05 + h * 0.58, 0.2], [0.05 + h * 0.82, 0.12]]) kit.add('polish', bent('fridge handle', [[0, 0, 0], [0, 0, 0.035], [0, long, 0.035], [0, long, 0]], 0.0085, { corner: 0.02 }), { x: -w / 2 + 0.06, y: y - long / 2, z: d, tint: CHROME, grime: 0.12, clear: true });
  const on = (o, draw) => { kit.print({ sharpness: 640, z: d + 0.0025, ...o }, draw); kit.add('glaze', lathe('magnet', [[0.0001, 0.008], [0.011, 0.007], [0.012, 0]].reverse(), 14), { x: o.x, y: o.y + o.height / 2 - 0.018, z: d + 0.001, rx: PI / 2, tint: linear(r.pick(['#c23b2e', '#2f6aa8', '#e0b030', '#3b7d4f'])), grime: 0.2, clear: true }); };
  on({ width: 0.24, height: 0.17, x: 0.06, y: 0.98, rz: -0.03 }, (g, W, H) => { g.fillStyle = '#fbfaf4'; g.fillRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round'; g.lineWidth = 0.32; g.strokeStyle = '#c0392b'; g.strokeRect(7, 7.5, 7, 6); g.beginPath(); g.moveTo(6.2, 7.7); g.lineTo(10.4, 3.6); g.lineTo(14.8, 7.5); g.stroke(); g.strokeStyle = '#2d6ea3'; g.strokeRect(8.2, 9, 1.8, 1.8); g.strokeRect(11.4, 10, 1.7, 3.4); g.strokeStyle = '#e2a21b'; g.beginPath(); g.arc(19.5, 3.4, 1.7, 0, 7); for (let i = 0; i < 9; i++) { const a = i * 0.7; g.moveTo(19.5 + Math.cos(a) * 2.2, 3.4 + Math.sin(a) * 2.2); g.lineTo(19.5 + Math.cos(a) * 3, 3.4 + Math.sin(a) * 3); } g.stroke(); g.strokeStyle = '#3f8a4a'; g.beginPath(); for (let x = 1; x < 23; x += 0.8) { g.moveTo(x, 15.4); g.lineTo(x + 0.3, 14.1 + (x % 3) * 0.2); } g.stroke(); g.strokeStyle = '#333'; for (const [x, s] of [[3.6, 1], [17.6, 0.8], [20, 0.55]]) { g.beginPath(); g.arc(x, 14 - 4.6 * s, 0.9 * s, 0, 7); g.moveTo(x, 14 - 3.7 * s); g.lineTo(x, 14 - 1.6 * s); g.lineTo(x - 0.9 * s, 14); g.moveTo(x, 14 - 1.6 * s); g.lineTo(x + 0.9 * s, 14); g.moveTo(x - 1.3 * s, 14 - 3 * s); g.lineTo(x + 1.3 * s, 14 - 3 * s); g.stroke(); } });
  on({ width: 0.085, height: 0.19, x: -0.13, y: 0.92, rz: 0.02 }, (g, W, H) => { g.fillStyle = '#f4efd9'; g.fillRect(0, 0, W, H); g.fillStyle = '#2b3f7a'; g.textAlign = 'left'; g.font = `400 1.5px ${HAND}`; ['milk', 'yeast', 'eggs 10', 'light bulb', 'stamps', 'cheese'].forEach((t, i) => g.fillText(t, 0.8, 2.6 + i * 2.5)); g.strokeStyle = '#2b3f7a'; g.lineWidth = 0.12; for (const i of [0, 2]) { g.beginPath(); g.moveTo(0.6, 2.7 + i * 2.5); g.lineTo(6, 2.4 + i * 2.5); g.stroke(); } });
  on({ width: 0.14, height: 0.095, x: 0.13, y: 1.44, rz: 0.05 }, (g, W, H) => { const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#6da3c9'); sky.addColorStop(0.55, '#e9dcc0'); sky.addColorStop(0.56, '#2f6f86'); sky.addColorStop(1, '#5aa0a8'); g.fillStyle = sky; g.fillRect(0, 0, W, H); g.fillStyle = '#5b4a3a'; g.beginPath(); g.moveTo(8, 5.3); g.lineTo(10.5, 3.2); g.lineTo(14, 5.3); g.fill(); });
}

/** A dresser: cupboards below, plates standing on two shelves above, cups on hooks. */
function dresser(kit, { w = 1.25, h = 1.98, d = 0.42, tint = '#d8ceb4', seed = 'dresser' }) {
  const r = random(seed), paint = { tint: linear(tint), grime: 0.17 }, low = 0.88;
  kit.add('wood_painted', slab(w, low - 0.08, d - 0.02), { y: 0.06 + (low - 0.08) / 2, z: (d - 0.02) / 2, ...paint });
  kit.add('plywood', slab(w + 0.04, 0.03, d + 0.03, 0.006), { y: low, z: d / 2, ...pine(0.75) });
  for (let i = 0; i < 3; i++) { const u = w / 3, x = -w / 2 + (i + 0.5) * u; kit.add('wood_painted', slab(u - 0.03, 0.14, 0.018, 0.004), { x, y: low - 0.11, z: d - 0.012, ...paint }); kit.add('wood_painted', slab(u - 0.03, low - 0.32, 0.018, 0.004), { x, y: 0.09 + (low - 0.32) / 2, z: d - 0.012, ...paint }); kit.add('wood_painted', slab(u - 0.13, low - 0.43, 0.006, 0.003), { x, y: 0.09 + (low - 0.32) / 2, z: d - 0.002, ...paint, grime: 0.26 }); knob(kit, { x, y: low - 0.11, z: d - 0.004 }); knob(kit, { x: x + 0.13, y: 0.5, z: d - 0.004 }); }
  for (const s of [-1, 1]) kit.add('wood_painted', slab(0.026, h - low, 0.2, 0.004), { x: s * (w / 2 - 0.02), y: low + (h - low) / 2, z: 0.1, ...paint });
  kit.add('wood_painted', slab(w - 0.04, h - low, 0.012), { y: low + (h - low) / 2, z: 0.006, tint: shade(tint, 0.72), grime: 0.2 });
  kit.add('wood_painted', slab(w + 0.06, 0.045, 0.25, 0.012), { y: h, z: 0.115, ...paint });
  const china = ['#e8e4d6', '#e8e4d6', '#d5dcd8', '#e3d9bf', '#a9bccb'];
  for (const y of [low + 0.4, low + 0.74]) {
    kit.add('wood_painted', slab(w - 0.05, 0.02, 0.19, 0.003), { y, z: 0.1, ...paint });
    for (let x = -w / 2 + 0.15; x < w / 2 - 0.1; x += 0.205) { if (r.chance(0.1)) continue; const s = r.range(0.085, 0.1); kit.add('glaze', lathe('standing plate', [[0.0001, 0.002], [s * 0.55, 0.002], [s * 0.7, 0.007], [s, 0.017], [s * 0.985, 0.02], [s * 0.68, 0.0105], [s * 0.5, 0.0055], [0.0001, 0.0055]], 28), { x, y: y + 0.012 + s * 0.98, z: 0.052, rx: PI / 2 - 0.2, tint: linear(r.pick(china)), grime: 0.08 }); }
  }
  for (let i = 0; i < 5; i++) { const x = -w / 2 + 0.17 + i * 0.22; kit.add('glaze', lathe('cup', [[0.0001, 0.002], [0.022, 0], [0.036, 0.03], [0.041, 0.065], [0.0385, 0.065], [0.033, 0.03], [0.0001, 0.008]], 22), { x, y: low + 0.31, z: 0.15, rx: 0.5, rz: 0.2, tint: linear(r.pick(['#d9d4c4', '#a9bccb', '#c98b52'])), grime: 0.1 }); }
  const jar = (x, colour, tall) => { kit.add('glaze', lathe('store jar', [[0.0001, 0], [0.048, 0], [0.052, 0.01], [0.052, tall], [0.044, tall + 0.012], [0.0001, tall + 0.012]], 24), { x, y: low + 0.015, z: 0.14, tint: linear(colour), grime: 0.14 }); kit.add('plywood', lathe('jar lid', [[0.0001, 0.024], [0.046, 0.024], [0.048, 0]].reverse(), 20), { x, y: low + 0.027 + tall, z: 0.14, ...pine(0.7) }); };
  jar(-0.46, '#e4ddc9', 0.15); jar(-0.33, '#e4ddc9', 0.12); jar(-0.21, '#7c8f92', 0.1);
}

/** Bread as a baker makes it: a long loaf with three cuts. o.kind: loaf | round | roll */
/** Blisters and scorched spots of a crust, and flour that stuck to it. */
function crust(g, r, W, H, { spots = 900, flour = 500, where = () => 1 }) {
  for (let i = 0; i < spots; i++) { const s = r.range(0.03, 0.2); g.fillStyle = r.chance(0.45) ? `rgba(70,30,8,${r.range(0.1, 0.4)})` : `rgba(226,160,92,${r.range(0.08, 0.3)})`; g.beginPath(); g.ellipse(r() * W, r() * H, s, s * r.range(0.4, 0.9), r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < flour; i++) { const x = r(), y = r(); if (r() > where(x, y)) continue; const s = r.range(0.03, 0.16); g.fillStyle = `rgba(244,232,210,${r.range(0.12, 0.5)})`; g.fillRect(x * W, y * H, s, s); }
}
/** A cut that opened in the oven: pale crumb between two edges, the upper of them dark and lifted. from, to in centimetres */
function torn(g, r, [x0, y0], [x1, y1], wide) {
  const n = 14, dx = (x1 - x0) / n, dy = (y1 - y0) / n, l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l, side = (s) => Array.from({ length: n + 1 }, (_, i) => { const w = Math.sin((Math.PI * i) / n) ** 0.7 * wide * s * r.range(0.82, 1.1); return [x0 + dx * i + nx * w, y0 + dy * i + ny * w]; });
  const a = side(1), b = side(-1), path = (line) => line.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.save(); g.beginPath(); path([...a, ...b.slice().reverse()]); g.closePath(); g.fillStyle = '#d9ab6c'; g.fill(); g.clip();
  for (let i = 0; i < 260; i++) { const t = r() * n, q = r.range(-1, 1) * wide; g.fillStyle = r.chance(0.5) ? `rgba(246,218,168,${r.range(0.2, 0.7)})` : `rgba(150,92,38,${r.range(0.15, 0.5)})`; g.beginPath(); g.ellipse(x0 + dx * t + nx * q, y0 + dy * t + ny * q, r.range(0.05, 0.28), r.range(0.03, 0.1), Math.atan2(dy, dx) + r.range(-0.4, 0.4), 0, 7); g.fill(); }
  g.restore(); g.lineCap = 'round'; g.strokeStyle = 'rgba(48,20,6,.85)'; g.lineWidth = 0.17; g.beginPath(); path(b); g.stroke(); g.strokeStyle = 'rgba(110,58,20,.6)'; g.lineWidth = 0.08; g.beginPath(); path(a); g.stroke();
}
const batard = (kit, long) => kit.print({ width: long, height: 0.23, sharpness: 1000, steps: [26, 18], over: (u, v) => {
  const t = Math.abs(2 * u - 1), r = 0.0585 * (1 - t ** 2.7) ** 0.62 + 0.0015, a = (-0.28 + 1.56 * v) * PI; let up = 0; // where it was cut it has risen
  for (const c of [-1, 0, 1]) { const off = (u - 0.5 - c * 0.2 - (v - 0.5) * 0.2) / 0.05; up += 0.0055 * Math.exp(-off * off) * Math.max(0, Math.sin(v * PI * 1.4 - 0.62)); }
  return [(u - 0.5) * long, 0.044 + Math.sin(a) * (r + up) * 0.84, Math.cos(a) * (r + up)];
} }, (g, W, H) => {
  const r = random('batard'), base = g.createLinearGradient(0, 0, 0, H); for (const [t, c] of [[0, '#c08a4c'], [0.25, '#a3642a'], [0.42, '#7d4418'], [0.58, '#7d4418'], [0.75, '#a3642a'], [1, '#c08a4c']]) base.addColorStop(t, c); g.fillStyle = base; g.fillRect(0, 0, W, H);
  const ends = g.createLinearGradient(0, 0, W, 0); for (const [t, c] of [[0, 'rgba(60,26,8,.75)'], [0.14, 'rgba(60,26,8,0)'], [0.86, 'rgba(60,26,8,0)'], [1, 'rgba(60,26,8,.75)']]) ends.addColorStop(t, c); g.fillStyle = ends; g.fillRect(0, 0, W, H);
  crust(g, r, W, H, { spots: 1300, flour: 2600, where: (x, y) => Math.max(0, 1 - Math.abs(y - 0.5) * 3.2) });
  for (const c of [-1, 0, 1]) torn(g, r, [W * (0.44 + c * 0.2), H * 0.66], [W * (0.56 + c * 0.2), H * 0.34], 0.62);
});
/** A round loaf that rose in a basket: the rings of the basket are still on it in flour. */
const sourdough = (kit) => kit.print({ width: 0.22, height: 0.22, sharpness: 1300, steps: [22, 22], over: (u, v) => {
  const a = 2 * u - 1, b = 2 * v - 1, x = a * Math.sqrt(1 - (b * b) / 2), z = b * Math.sqrt(1 - (a * a) / 2), q = Math.min(1, Math.hypot(x, z)), cut = Math.exp(-((Math.min(Math.abs(x + z), Math.abs(x - z)) / 0.13) ** 2)) * Math.max(0, 1 - q * 1.35);
  return [x * (0.112 - 0.012 * q ** 8), 0.012 + 0.082 * Math.sqrt(Math.max(0, 1 - q ** 2.6)) + 0.006 * cut, -z * (0.112 - 0.012 * q ** 8)];
} }, (g, W, H) => {
  const r = random('sourdough'), c = W / 2, base = g.createRadialGradient(c, c, 0, c, c, c * 1.1); for (const [t, k] of [[0, '#7a4218'], [0.55, '#8c5122'], [0.85, '#a96c33'], [1, '#b98247']]) base.addColorStop(t, k); g.fillStyle = base; g.fillRect(0, 0, W, H);
  crust(g, r, W, H, { spots: 1700, flour: 900 });
  for (let k = 1; k < 9; k++) for (let i = 0; i < 520; i++) { const a = r() * 6.3, q = (k / 9.4) * c * 1.12 + r.range(-0.17, 0.17), s = r.range(0.05, 0.17); g.fillStyle = `rgba(245,234,213,${r.range(0.15, 0.62)})`; g.fillRect(c + Math.cos(a) * q, c + Math.sin(a) * q, s, s); }
  torn(g, r, [W * 0.27, H * 0.27], [W * 0.73, H * 0.73], 0.55); torn(g, r, [W * 0.73, H * 0.27], [W * 0.27, H * 0.73], 0.5);
});

/** Bread. `near`: it lies where one looks at it, so its crust is painted: dark where the oven was hottest, floured, and torn open along the cuts */
function loaf(kit, { kind = 'loaf', long = 0.3, tint = '#8f5a24', near = false }) {
  if (near) return kind === 'round' ? sourdough(kit) : batard(kit, long);
  const crust = { tint: shade(tint, 1.35), grime: 0.16 }, light = { tint: shade('#dcb27a', 1.5), grime: 0.06, clear: true };
  if (kind === 'loaf') {
    kit.add('stucco', once('loaf', [long], () => tube(Array.from({ length: 11 }, (_, i) => [((i / 10) - 0.5) * long, 0.044, 0]), [0.016, 0.036, 0.048, 0.054, 0.057, 0.058, 0.057, 0.054, 0.048, 0.036, 0.016], { sides: 16 })), { sy: 0.8, ...crust });
    for (let i = -1; i <= 1; i++) kit.add('stucco', once('cut', [], () => tube([[-0.034, -0.0135, 0.006], [-0.016, -0.003, 0.003], [0, 0, 0], [0.016, -0.003, -0.003], [0.034, -0.0135, -0.006]], [0.002, 0.007, 0.0085, 0.007, 0.002], { sides: 8 })), { x: i * long * 0.21, y: 0.0785, ry: 1.0, sy: 0.75, ...light });
  } else if (kind === 'round') {
    kit.add('stucco', lathe('round loaf', [[0.0001, 0.002], [0.08, 0.004], [0.105, 0.03], [0.1, 0.062], [0.07, 0.088], [0.03, 0.1], [0.0001, 0.102]], 26), crust);
    for (let i = 0; i < 2; i++) kit.add('stucco', once('long cut', [], () => tube([[-0.07, -0.018, 0], [-0.035, -0.003, 0], [0, 0, 0], [0.035, -0.003, 0], [0.07, -0.018, 0]], [0.002, 0.006, 0.007, 0.006, 0.002], { sides: 6 })), { y: 0.0985, ry: 0.4 + (i * PI) / 2, sy: 0.7, ...light });
  } else kit.add('stucco', lathe('roll', [[0.0001, 0], [0.03, 0.002], [0.04, 0.016], [0.034, 0.034], [0.018, 0.042], [0.0001, 0.044]], 12), crust);
}

/** A board with the loaf that is being eaten, a knife, crumbs. */
function bread_board(kit) {
  kit.add('plywood', slab(0.4, 0.02, 0.24, 0.008), { y: 0.01, ...pine(0.62) });
  loaf(kit.at({ x: -0.07, y: 0.019, ry: 0.12 }), { long: 0.24, near: true });
  kit.add('glaze', lathe('slice', [[0.0001, 0], [0.05, 0], [0.052, 0.006], [0.05, 0.012], [0.0001, 0.012]], 20), { x: 0.115, y: 0.0205, z: 0.02, sx: 0.85, rz: 0.03, tint: linear('#e8cfa0'), grime: 0.85 });
  kit.add('glaze', lathe('slice', [[0.0001, 0], [0.05, 0], [0.052, 0.006], [0.05, 0.012], [0.0001, 0.012]], 20), { x: 0.13, y: 0.034, z: 0.0, sx: 0.85, rz: 0.16, tint: linear('#e8cfa0'), grime: 0.85 });
  kit.add('polish', slab(0.2, 0.0016, 0.026, 0.0005), { x: 0.03, y: 0.0215, z: 0.098, ry: 0.05, tint: CHROME, grime: 0.12, clear: true });
  kit.add('plywood', slab(0.11, 0.016, 0.02, 0.006), { x: 0.185, y: 0.026, z: 0.09, ry: 0.05, ...pine(0.35) });
  const r = random('crumbs'); for (let i = 0; i < 26; i++) kit.add('glaze', slab(0.004, 0.003, 0.0035, 0.001), { x: r.range(-0.02, 0.19), y: 0.0215, z: r.range(-0.09, 0.09), ry: r() * 3, s: r.range(0.5, 1.4), tint: linear('#c99655'), grime: 0.8, clear: true });
}

const butter = (kit) => { kit.add('glaze', slab(0.17, 0.012, 0.11, 0.005), { y: 0.007, tint: linear('#e9e6da'), grime: 0.08 }); kit.add('glaze', cushion(0.1, 0.038, 0.06, { round: 0.007 }), { x: -0.015, y: 0.032, tint: linear('#efd888'), grime: 0.4 }); kit.add('polish', slab(0.13, 0.0016, 0.016, 0.0006), { x: 0.03, y: 0.0145, z: 0.043, ry: 0.2, tint: CHROME, grime: 0.12, clear: true }); };

function teapot(kit, { tint = '#5c7a86' }) {
  const glaze = { tint: linear(tint), grime: 0.08 };
  kit.add('glaze', lathe('teapot', [[0.0001, 0.002], [0.045, 0], [0.05, 0.006], [0.078, 0.045], [0.08, 0.075], [0.062, 0.112], [0.036, 0.124], [0.034, 0.129], [0.03, 0.137], [0.0001, 0.145]], 34), glaze);
  kit.add('glaze', lathe('teapot knob', [[0.0001, 0.17], [0.01, 0.166], [0.012, 0.158], [0.006, 0.146], [0.008, 0.143]].reverse(), 12), glaze);
  kit.add('glaze', once('tea spout', [], () => tube([[0.065, 0.05, 0], [0.105, 0.075, 0], [0.128, 0.122, 0]], [0.019, 0.013, 0.0085], { sides: 10 })), glaze);
  kit.add('glaze', bent('teapot ear', [[-0.062, 0.105, 0], [-0.12, 0.105, 0], [-0.115, 0.04, 0], [-0.068, 0.035, 0]], 0.0075, { corner: 0.03 }), glaze);
}

function fruit_bowl(kit) {
  kit.add('glaze', lathe('fruit bowl', [[0.0001, 0.004], [0.05, 0], [0.055, 0.008], [0.1, 0.04], [0.135, 0.078], [0.131, 0.08], [0.095, 0.045], [0.05, 0.016], [0.0001, 0.014]], 36), { tint: linear('#d3c8ae'), grime: 0.14 });
  const fruit = (r) => lathe('apple', [[0.0001, r * 0.12], [r * 0.5, 0], [r * 0.92, r * 0.5], [r, r], [r * 0.82, r * 1.55], [r * 0.4, r * 1.78], [0.0001, r * 1.58]], 18);
  for (const [x, y, z, c, a] of [[-0.05, 0.03, 0.02, '#b3372a', 0.3], [0.045, 0.03, 0.035, '#c98f2f', -0.2], [0.0, 0.03, -0.05, '#a63a2c', 0.5], [0.0, 0.082, 0.005, '#8d9c3a', 0.2]]) { kit.add('glaze', fruit(0.037), { x, y, z, rx: a, rz: a * 0.7, tint: linear(c), grime: 0.18 }); kit.add('wood_painted', rod(0.014, 0.0012, 5), { x, y: y + 0.057, z, rx: a, tint: linear('#4a3420'), grime: 0.3, clear: true }); }
}

/** A newspaper, folded once and read. */
function newspaper(kit, { seed = 'news' }) {
  for (let i = 0; i < 4; i++) kit.add('wood_painted', slab(0.29, 0.0024, 0.2, 0.0008), { x: i * 0.0014, y: 0.0014 + i * 0.0026, ry: i * 0.012, tint: linear('#d9d4c4').map((v) => v * (0.9 + i * 0.03)), grime: 0.05, clear: true });
  kit.print({ width: 0.284, height: 0.194, x: 0.004, y: 0.0112, rx: -PI / 2, ry: 0, sharpness: 900 }, (g, W, H) => { const r = random(seed); g.fillStyle = '#dedacb'; g.fillRect(0, 0, W, H); g.fillStyle = '#1e1e1f'; g.font = '700 2.3px Didot, "Bodoni MT", serif'; g.fillText('The Evening Post', W / 2, 1.9); g.fillRect(1, 3.4, W - 2, 0.06); g.font = '700 1.35px Didot, "Bodoni MT", serif'; g.textAlign = 'left'; g.fillText('Market hall to stay open', 1.2, 4.9); g.fillStyle = '#8d8a80'; g.fillRect(1.2, 6, 11, 7.4); g.fillStyle = '#5d5b55'; g.fillRect(1.2, 10.2, 11, 3.2); for (let c = 0; c < 3; c++) for (let i = 0; i < 24; i++) { g.fillStyle = `rgba(40,40,40,${r.range(0.4, 0.65)})`; g.fillRect(13.4 + c * 4.9, 6.1 + i * 0.52, r.range(3.7, 4.4), 0.2); } for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(40,40,40,.5)'; g.fillRect(1.2, 14.1 + i * 0.52, r.range(9.4, 11), 0.2); } });
}

function radio(kit, { tint = '#c07f3f' }) {
  kit.add('wood_varnished', cushion(0.27, 0.16, 0.09, { round: 0.02 }), { y: 0.085, z: 0.05, tint: shade(tint, 1.4), grime: 0.1 });
  kit.print({ width: 0.24, height: 0.13, y: 0.085, z: 0.0965, sharpness: 900 }, (g, W, H) => { g.fillStyle = '#d9cfb4'; g.fillRect(0, 0, W, H); g.fillStyle = '#6b6353'; for (let i = 0; i < 26; i++) for (let j = 0; j < 15; j++) { g.beginPath(); g.arc(1 + i * 0.5, 1.4 + j * 0.72, 0.15, 0, 7); g.fill(); } g.fillStyle = '#efe6c8'; g.fillRect(15, 1.6, 8, 4.4); g.strokeStyle = '#50483a'; g.lineWidth = 0.07; for (let i = 0; i < 15; i++) { g.beginPath(); g.moveTo(15.5 + i * 0.5, 2.4); g.lineTo(15.5 + i * 0.5, i % 5 ? 3.1 : 3.8); g.stroke(); } g.fillStyle = '#b4321f'; g.fillRect(19.2, 2, 0.13, 3.6); });
  for (const x of [0.047, 0.095]) kit.add('glaze', lathe('dial', [[0.0001, 0.014], [0.015, 0.013], [0.017, 0]].reverse(), 18), { x, y: 0.052, z: 0.097, rx: PI / 2, tint: linear('#39322a'), grime: 0.3, clear: true });
  kit.add('polish', rod(0.32, 0.0018, 6), { x: 0.115, y: 0.16, z: 0.03, rz: -0.5, tint: CHROME, grime: 0.1, clear: true });
}

/** A calendar from the savings bank with a month somebody has filled. */
function calendar(kit, { w = 0.24, h = 0.38, seed = 'calendar', lines = ['dentist', 'Oma', 'market', 'bins'] }) {
  const r = random(seed);
  kit.print({ width: w, height: h, z: 0.004, sharpness: 760 }, (g, W, H) => {
    g.fillStyle = '#f6f3ea'; g.fillRect(0, 0, W, H);
    const sky = g.createLinearGradient(0, 0, 0, H * 0.42); sky.addColorStop(0, '#8fb0c4'); sky.addColorStop(0.5, '#e6d9b8'); sky.addColorStop(0.52, '#a9843a'); sky.addColorStop(1, '#6f6a34'); g.fillStyle = sky; g.fillRect(0, 0, W, H * 0.42); g.fillStyle = '#4e5230'; g.beginPath(); g.moveTo(0, H * 0.3); g.quadraticCurveTo(W * 0.3, H * 0.16, W * 0.6, H * 0.25); g.quadraticCurveTo(W * 0.8, H * 0.3, W, H * 0.2); g.lineTo(W, H * 0.42); g.lineTo(0, H * 0.42); g.fill();
    g.fillStyle = '#a5341f'; g.font = '600 1.9px "Helvetica Neue", Arial, sans-serif'; g.fillText('OCTOBER', W / 2, H * 0.47);
    const cw = (W - 2) / 7, ch = H * 0.09; let day = -3; g.lineWidth = 0.05;
    for (let k = 0; k < 5; k++) for (let i = 0; i < 7; i++) { day++; const x = 1 + i * cw, y = H * 0.51 + k * ch; g.strokeStyle = '#b9b3a4'; g.strokeRect(x, y, cw, ch); if (day < 1 || day > 31) continue; g.fillStyle = i > 5 ? '#a5341f' : '#2b2b2d'; g.font = '500 0.95px "Helvetica Neue", Arial, sans-serif'; g.fillText(String(day), x + 0.75, y + 0.75); if (r.chance(0.2)) { g.fillStyle = '#2b3f7a'; g.font = `400 0.95px ${HAND}`; g.fillText(r.pick(lines), x + cw / 2, y + ch * 0.68, cw - 0.2); } if (day < 24 && r.chance(0.9)) { g.strokeStyle = 'rgba(60,60,60,.55)'; g.beginPath(); g.moveTo(x + 0.3, y + ch - 0.3); g.lineTo(x + cw - 0.3, y + 0.3); g.stroke(); } }
  });
  kit.add('polish', lathe('nail', [[0.0001, 0.006], [0.004, 0.005], [0.004, 0]].reverse(), 8), { y: h / 2 - 0.008, z: 0.004, rx: PI / 2, tint: [0.4, 0.38, 0.35], grime: 0.4, clear: true });
}

/** A shelf on two brackets with what stands on it. o.what: names of `ON_SHELF`, from left to right */
function wall_shelf(kit, { w = 0.9, d = 0.2, what = ['jar', 'jar', 'books', 'tin'], seed = 'shelf' }) {
  const r = random(seed);
  kit.add('plywood', slab(w, 0.022, d, 0.004), { z: d / 2, ...pine(0.7) });
  for (const s of [-1, 1]) kit.add('metal_painted', bent('bracket', [[0, -0.13, 0.006], [0, -0.012, 0.006], [0, -0.012, 0.16]], 0.006, { corner: 0.02 }), { x: s * (w / 2 - 0.1), tint: INK, grime: 0.4, clear: true });
  let x = -w / 2 + 0.07;
  for (const name of what) {
    const at = (o) => ({ x, y: 0.012, z: d / 2, ...o });
    if (name === 'jar') { const h = r.range(0.11, 0.17); kit.add('glaze', lathe('shelf jar', [[0.0001, 0], [0.042, 0], [0.046, 0.008], [0.046, h], [0.038, h + 0.014], [0.0001, h + 0.016]], 22), at({ tint: linear(r.pick(['#d9b978', '#8a4a2c', '#e6ddc6', '#5f6f3e'])), grime: 0.16 })); kit.add('metal_painted', lathe('shelf lid', [[0.0001, 0.018], [0.042, 0.018], [0.043, 0]].reverse(), 20), at({ y: 0.026 + h, tint: linear(r.pick(['#a83a2a', '#c9c3b2', '#c79a3a'])), grime: 0.2 })); x += 0.11; }
    if (name === 'tin') { const h = r.range(0.14, 0.2); kit.add('glaze', slab(0.12, h, 0.11, 0.006), at({ x: x + 0.02, y: 0.012 + h / 2, tint: linear(r.pick(['#33566b', '#8c2f28', '#b98a34', '#49604a'])), grime: 0.24 })); x += 0.16; }
    if (name === 'books') for (let i = 0; i < 6; i++) { const b = r.range(0.018, 0.036), h = r.range(0.17, 0.235); kit.add('wood_painted', slab(b, h, 0.14, 0.003), at({ x: x + b / 2 - 0.03, y: 0.012 + h / 2, rz: i === 5 ? -0.12 : 0, tint: linear(r.pick(['#7a3b2e', '#2f4a5c', '#c9b98f', '#4d5d48', '#b7a58c', '#8b6a34'])), grime: 0.2 })); x += b + 0.002 + (i === 4 ? 0.014 : 0); }
    if (name === 'gap') x += 0.12;
    x += 0.015;
  }
}

/** The oven of a small bakery: three decks, light behind the glass of the one that is on. */
function deck_oven(kit, { w = 1.45, d = 0.95, h = 1.92 }) {
  const steel = { tint: linear('#a9aba8'), grime: 0.2 };
  kit.add('metal_painted', slab(w, h - 0.12, d, 0.012), { y: 0.12 + (h - 0.12) / 2, z: d / 2, ...steel });
  for (const x of [-1, 1]) for (const z of [0.1, d - 0.1]) kit.add('metal_painted', rod(0.13, 0.03, 10), { x: x * (w / 2 - 0.1), z, ...steel });
  kit.add('metal_painted', slab(w + 0.06, 0.2, d * 0.5, 0.02), { y: h + 0.1, z: d - 0.12, tint: linear('#8d8f8c'), grime: 0.3 });
  for (let i = 0; i < 3; i++) {
    const y = 0.5 + i * 0.42, on = i > 0, wide = w - 0.36;
    kit.add('metal_painted', slab(wide, 0.3, 0.03, 0.006), { x: -0.13, y, z: d + 0.012, tint: linear('#c3c4bf'), grime: 0.16 });
    kit.add('glaze', slab(wide - 0.14, 0.17, 0.004, 0.002), { x: -0.13, y: y + 0.02, z: d + 0.0275, tint: linear('#15110d'), grime: 0.04 });
    if (on) kit.print({ width: wide - 0.17, height: 0.14, x: -0.13, y: y + 0.02, z: d + 0.0302, sharpness: 420, lit: 0.45 + i * 0.1 }, (g, W, H) => { // seen through the glass: the glowing back, bread on the stone, the dark edge of the hole
      const r = random(`deck ${i}`), back = g.createLinearGradient(0, 0, 0, H); back.addColorStop(0, '#5e2208'); back.addColorStop(0.45, '#c9641c'); back.addColorStop(0.72, '#8a3a0e'); back.addColorStop(1, '#2a0f04'); g.fillStyle = back; g.fillRect(0, 0, W, H);
      const lamp = g.createRadialGradient(W * 0.86, H * 0.18, 0, W * 0.86, H * 0.18, W * 0.5); lamp.addColorStop(0, 'rgba(255,226,150,.95)'); lamp.addColorStop(0.12, 'rgba(255,180,90,.55)'); lamp.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = lamp; g.fillRect(0, 0, W, H);
      for (const [far, n] of [[0.62, 9], [0.78, 7]]) for (let k = 0; k < n; k++) { const s = far * H * 0.27, x = W * ((k + 0.5) / n) + r.range(-1, 1), yy = H * far; const crust = g.createRadialGradient(x + s * 0.5, yy - s * 0.9, 0, x, yy - s * 0.3, s * 2.1); crust.addColorStop(0, '#f2ae58'); crust.addColorStop(0.45, '#a55a20'); crust.addColorStop(1, '#3b1806'); g.fillStyle = 'rgba(20,6,0,.6)'; g.beginPath(); g.ellipse(x, yy + s * 0.25, s * 1.9, s * 0.3, 0, 0, 7); g.fill(); g.fillStyle = crust; g.beginPath(); g.ellipse(x, yy - s * 0.35, s * 1.65, s * 0.85, 0, 0, 7); g.fill(); }
      const edge = g.createLinearGradient(0, 0, W, 0); edge.addColorStop(0, 'rgba(10,3,0,.85)'); edge.addColorStop(0.08, 'rgba(10,3,0,0)'); edge.addColorStop(0.92, 'rgba(10,3,0,0)'); edge.addColorStop(1, 'rgba(10,3,0,.85)'); g.fillStyle = edge; g.fillRect(0, 0, W, H);
    });
    kit.add('polish', bent('deck handle', [[-0.4, 0, 0], [-0.4, 0, 0.05], [0.4, 0, 0.05], [0.4, 0, 0]], 0.011, { corner: 0.02 }), { x: -0.13, y: y - 0.115, z: d + 0.026, tint: CHROME, grime: 0.2, clear: true });
    kit.add('glaze', slab(0.15, 0.3, 0.012, 0.003), { x: w / 2 - 0.12, y, z: d + 0.004, tint: linear('#26282a'), grime: 0.3 });
    kit.print({ width: 0.09, height: 0.04, x: w / 2 - 0.12, y: y + 0.08, z: d + 0.0115, sharpness: 700, lit: on ? 0.9 : 0.05 }, (g, W, H) => { g.fillStyle = '#170604'; g.fillRect(0, 0, W, H); g.fillStyle = '#ff4a26'; g.font = '700 3px Menlo, Consolas, monospace'; g.fillText(on ? ['', '220', '235'][i] : '- -', W / 2, H / 2 + 0.1); });
    for (const k of [0, 1]) kit.add('glaze', lathe('oven knob', [[0.0001, 0.022], [0.016, 0.021], [0.018, 0]].reverse(), 14), { x: w / 2 - 0.15 + k * 0.06, y: y - 0.05, z: d + 0.01, rx: PI / 2, tint: linear('#c9c7be'), grime: 0.3, clear: true });
  }
  kit.shine({ at: [-0.13, 1.15, d + 0.12], w: w - 0.5, h: 0.5, colour: linear('#ff9a48'), strength: 0.75, shows: 0.25 });
}

/** A rack on wheels: trays with what came out of the oven. o.full: how many of the levels from above */
function bread_rack(kit, { w = 0.62, d = 0.82, h = 1.78, levels = 8, seed = 'rack', empty = [2, 6] }) {
  const r = random(seed), steel = { tint: linear('#b4b6b3'), grime: 0.2 };
  for (const x of [-1, 1]) for (const z of [-1, 1]) { kit.add('metal_painted', post(0.026, h - 0.1, 0.026, 0.003), { x: x * w / 2, y: 0.1, z: z * d / 2, ...steel }); kit.add('glaze', lathe('caster', [[0.0001, -0.013], [0.04, -0.013], [0.045, 0], [0.04, 0.013], [0.0001, 0.013]], 18), { x: x * w / 2, y: 0.045, z: z * d / 2, rz: PI / 2, tint: INK, grime: 0.5 }); }
  for (const y of [0.13, h - 0.014]) { for (const s of [-1, 1]) { kit.add('metal_painted', slab(w, 0.026, 0.026, 0.003), { y, z: s * d / 2, ...steel }); kit.add('metal_painted', slab(0.026, 0.026, d, 0.003), { x: s * w / 2, y, ...steel }); } }
  for (let i = 0; i < levels; i++) {
    const y = 0.22 + i * ((h - 0.32) / levels);
    for (const s of [-1, 1]) kit.add('metal_painted', slab(0.02, 0.014, d), { x: s * (w / 2 - 0.016), y: y - 0.012, ...steel });
    if (empty.includes(i)) continue;
    const tray = kit.at({ y, z: r.range(-0.012, 0.03) });
    tray.add('metal_painted', slab(w - 0.05, 0.005, d - 0.04), { tint: linear('#6a6763'), grime: 0.34 });
    for (const s of [-1, 1]) { tray.add('metal_painted', slab(w - 0.05, 0.02, 0.005), { y: 0.01, z: s * (d / 2 - 0.02), tint: linear('#7d7a75'), grime: 0.3 }); tray.add('metal_painted', slab(0.005, 0.02, d - 0.04), { x: s * (w / 2 - 0.026), y: 0.01, tint: linear('#7d7a75'), grime: 0.3 }); }
    const what = ['roll', 'loaf', 'round', 'roll', 'loaf'][i % 5], tone = (k) => linear('#8f5a24').map((v) => v * k).map((v) => Math.min(1, v));
    const put = (kind, x, z, o = {}) => { const k = r.range(0.8, 1.2), hex = `#${tone(k).map((v) => Math.round(255 * v ** (1 / 2.2)).toString(16).padStart(2, '0')).join('')}`; loaf(tray.at({ x: x + r.range(-0.006, 0.006), y: 0.003, z: z + r.range(-0.006, 0.006), ry: (o.ry ?? 0) + r.range(-0.12, 0.12) }), { kind, tint: hex, ...o }); };
    if (what === 'roll') for (let a = 0; a < 5; a++) for (let b = 0; b < 7; b++) { if (!r.chance(0.06)) put('roll', -0.21 + a * 0.105, -0.32 + b * 0.107); }
    if (what === 'loaf') for (let b = 0; b < 5; b++) put('loaf', 0, -0.3 + b * 0.15, { long: 0.44 });
    if (what === 'round') for (let a = 0; a < 2; a++) for (let b = 0; b < 3; b++) put('round', -0.13 + a * 0.26, -0.26 + b * 0.26);
  }
}

/** Sacks of flour, one on the other, the top one open. o.n */
function flour_sacks(kit, { n = 5, seed = 'sacks' }) {
  const r = random(seed);
  for (let i = 0; i < n; i++) {
    const layer = Math.floor(i / 2), x = (i % 2 ? 1 : -1) * 0.2 + r.range(-0.02, 0.02), last = i === n - 1 && n % 2, at = kit.at({ x: last ? 0.02 : x, y: 0.085 + layer * 0.155, z: r.range(-0.02, 0.02), ry: PI / 2 + r.range(-0.1, 0.1) });
    at.add('fabric', cushion(0.62, 0.15, 0.37, { round: 0.07, puff: 0.24 }), { tint: shade('#d8cbb0', r.range(0.9, 1.06)), grime: 0.12 });
    for (const s of [-1, 1]) at.add('fabric', slab(0.05, 0.012, 0.33, 0.005), { x: s * 0.325, y: 0.012 * s, tint: linear('#c9bb9d'), grime: 0.16, clear: true });
    at.print({ width: 0.3, height: 0.2, y: 0.0945, rx: -PI / 2, rz: PI / 2 * 0, sharpness: 520 }, (g, W, H) => { g.fillStyle = '#7f2e23'; g.font = '700 5.4px Didot, "Bodoni MT", serif'; g.fillText('FLOUR', W / 2, H * 0.36); g.font = '600 2.1px "Helvetica Neue", Arial, sans-serif'; g.fillText('TYPE 550   25 KG', W / 2, H * 0.68); g.strokeStyle = '#7f2e23'; g.lineWidth = 0.35; g.strokeRect(1.5, 1.5, W - 3, H - 3); });
  }
}

/** A pair of scales with a dial, a steel dish on top. */
function scales(kit) {
  kit.add('glaze', cushion(0.24, 0.2, 0.2, { round: 0.03 }), { y: 0.11, tint: linear('#b9c4bd'), grime: 0.16 });
  kit.add('glaze', lathe('scale dish', [[0.0001, 0], [0.1, 0.002], [0.155, 0.03], [0.157, 0.034], [0.15, 0.032], [0.098, 0.007], [0.0001, 0.005]], 34), { y: 0.232, tint: linear('#b9bcbb'), grime: 0.14 });
  kit.add('metal_painted', rod(0.03, 0.03, 14), { y: 0.205, tint: linear('#77807b'), grime: 0.2 });
  kit.print({ width: 0.16, height: 0.16, y: 0.108, z: 0.1005, sharpness: 800 }, (g, W) => { const c = W / 2; g.fillStyle = '#f5f2e8'; g.beginPath(); g.arc(c, c, c - 0.2, 0, 7); g.fill(); g.strokeStyle = '#26282a'; g.lineWidth = 0.1; for (let i = 0; i < 50; i++) { const a = (i / 50) * PI * 2, l = i % 5 ? 0.5 : 1.1; g.beginPath(); g.moveTo(c + Math.cos(a) * (c - 0.9), c + Math.sin(a) * (c - 0.9)); g.lineTo(c + Math.cos(a) * (c - 0.9 - l), c + Math.sin(a) * (c - 0.9 - l)); g.stroke(); } g.fillStyle = '#26282a'; g.font = '600 1.5px "Helvetica Neue", Arial, sans-serif'; for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2 - PI / 2; g.fillText(String(i), c + Math.cos(a) * 4.7, c + Math.sin(a) * 4.7); } g.strokeStyle = '#b4321f'; g.lineWidth = 0.28; g.beginPath(); g.moveTo(c, c + 1.3); g.lineTo(c + 0.4, c - 5.6); g.stroke(); });
}

/** Dough under a cloth in a wide bowl. */
function dough_bowl(kit) {
  kit.add('glaze', lathe('mixing bowl', [[0.0001, 0.004], [0.08, 0], [0.09, 0.01], [0.15, 0.08], [0.19, 0.15], [0.196, 0.152], [0.186, 0.156], [0.14, 0.09], [0.0001, 0.02]], 40), { tint: linear('#d6c3a0'), grime: 0.14 });
  kit.add('fabric', lathe('dough', [[0.0001, 0.185], [0.08, 0.178], [0.14, 0.158], [0.18, 0.13]].reverse(), 30), { tint: linear('#e9ddc4'), grime: 0.02 });
  // The cloth: taut over the dough, and beyond the rim it falls in folds, longer at its four corners.
  kit.add('fabric', once('bowl cloth', [], () => sheet(Array.from({ length: 12 }, (_, j) => Array.from({ length: 49 }, (_, i) => {
    const t = 1 - j / 11, a = -(i / 48) * PI * 2, long = 0.235 + 0.035 * Math.cos(4 * a) ** 2, l = t * long, fall = Math.max(0, l - 0.192), out = Math.min(l, 0.192) * 1.03 + fall * 0.18 + 0.011 * Math.sin(a * 11) * Math.min(1, fall / 0.03);
    return [Math.cos(a) * out, 0.193 - 0.02 * Math.min(1, l / 0.192) ** 2 * (1 - Math.min(1, fall / 0.02)) - fall * 0.95 + 0.0025 * Math.sin(a * 5 + l * 60), Math.sin(a) * out];
  })), { uv: (j, i) => [i * 0.028, j * 0.024] })), { ry: 0.4, tint: linear('#c3d0d6'), grime: 0.06, clear: true });
}

const rolling_pin = (kit) => kit.add('plywood', lathe('rolling pin', [[0.0001, -0.2], [0.012, -0.198], [0.015, -0.165], [0.01, -0.135], [0.027, -0.13], [0.028, 0], [0.027, 0.13], [0.01, 0.135], [0.015, 0.165], [0.012, 0.198], [0.0001, 0.2]], 18), { y: 0.028, rz: PI / 2, ...pine(0.66) });

/** The long shovel for loaves, leaning. */
const peel = (kit) => { const at = kit.at({ rx: -0.12, rz: 0.05 }); at.add('plywood', rod(1.45, 0.014, 10), { ...pine(0.6), clear: true }); at.add('plywood', slab(0.28, 0.42, 0.012, 0.005), { y: 1.62, ...pine(0.7) }); };

/** An apron on a nail, with the shape of whoever wore it all day. o.tint */
function apron_on_nail(kit, { tint = '#e4ded0' }) {
  const cloth = { tint: linear(tint), grime: 0.2 };
  kit.add('polish', rod(0.05, 0.003, 6), { rx: PI / 2 - 0.2, tint: [0.4, 0.38, 0.35], grime: 0.4, clear: true });
  const rows = Array.from({ length: 14 }, (_, j) => { const t = 1 - j / 13, wide = t < 0.3 ? 0.075 + t * 0.3 : 0.165 + (t - 0.3) * 0.1; return Array.from({ length: 21 }, (_, i) => { const u = (i / 20) * 2 - 1, fold = Math.sin(u * 7 + t * 2) * 0.016 + Math.sin(u * 13 + 1) * 0.007; return [u * wide + 0.012 * Math.sin(t * 5), -0.16 - t * 0.78 + 0.02 * u * u * (1 - t), 0.035 + 0.03 * t + fold * (0.4 + t)]; }); });
  kit.add('fabric', once('apron', [], () => sheet(rows)), cloth);
  kit.add('fabric', bent('apron strap', [[-0.072, -0.17, 0.035], [-0.02, -0.005, 0.03], [0.02, -0.005, 0.03], [0.075, -0.17, 0.035]], 0.0055, { corner: 0.03, sides: 6 }), cloth);
  for (const s of [-1, 1]) kit.add('fabric', once('apron tie', [], () => tube([[0, 0, 0], [0.018, -0.2, 0.012], [0.004, -0.46, 0.006]], 0.0055, { sides: 6 })), { x: s * 0.17, y: -0.42, z: 0.045, sx: s, ...cloth });
}

/** Slips of paper on a rail: what is ordered for tomorrow. */
function order_slips(kit, { w = 0.8, seed = 'orders' }) {
  const r = random(seed), what = [['Sat', '40 rolls', 'Bergmann'], ['Mon', '6 rye', 'school'], ['Sat', '1 cake', '"60"'], ['daily', '12 loaves', 'Cafe Nord'], ['Fri', '20 rolls', 'parish']];
  kit.add('metal_painted', slab(w, 0.03, 0.012, 0.003), { z: 0.008, tint: linear('#9a9d99'), grime: 0.24 });
  what.forEach(([day, thing, who], i) => kit.print({ width: 0.12, height: 0.17, x: -w / 2 + 0.1 + i * 0.152, y: -0.085, z: 0.016 + i * 0.0003, rz: r.range(-0.05, 0.05), sharpness: 720 }, (g, W, H) => { g.fillStyle = r.pick(['#f6f0dc', '#f3ead0', '#eef0e4']); g.fillRect(0, 0, W, H); g.fillStyle = '#a5341f'; g.font = `400 2.6px ${HAND}`; g.fillText(day, W / 2, 3); g.fillStyle = '#26304f'; g.font = `400 2.3px ${HAND}`; g.fillText(thing, W / 2, 7.6, W - 1); g.font = `400 1.8px ${HAND}`; g.fillText(who, W / 2, 11.4, W - 1); scrawl(g, r, 1.6, 14.4, 8, { size: 0.7, width: 0.09 }); }));
}

export default { floor_boards, floor_tiles, pendant, family_table, kitchen_counter, wall_cupboard, wall_tiles, stove, fridge, dresser, loaf, bread_board, butter, teapot, fruit_bowl, newspaper, radio, calendar, wall_shelf, deck_oven, bread_rack, flour_sacks, scales, dough_bowl, rolling_pin, peel, apron_on_nail, order_slips };
export { pine, knob, WHITE };
