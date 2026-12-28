// The end of a street: a painted plywood hoarding with a locked gate, warning lamps and too many posters.
import { Mesher, box, tube, turned } from '../../geometry/shapes.js';
import { linear, scaleTint } from '../../geometry/colour.js';
import { CREAM, enamel, fitted, line } from './lettering.js';
import { BILL, BILL_NAMES, drawBill, drawWorks } from './posters.js';
import { Prefab, pair, remember, stamp } from './prefab.js';
import { roundedRect, slab, spread } from './sheet.js';
import { fallenLeaves } from './smallthings.js';
import { random } from '../../geometry/random.js';

const HIGH = 3.2, GATE = 1.86, ROAD = 5.4, PAVING = 0.15, FACE = 0.012;
const GREEN = linear('#26382f'), PLY = [0.04, 0.142, 0.18], RAIL = linear('#263d34'), RED = linear('#74241a'), WHITE = linear('#bdb296'),
  IRON = linear('#22211f');

/** Bays between the gate and the edge of the street, as [from, to, foot]. */
const run = (from, to, n, foot) => Array.from({ length: n }, (_, i) => [from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n, foot]);

/** Slanting stripes on a board, cut off straight at both ends. */
function stripes(x0, x1, y0, y1, odd) {
  const m = new Mesher(), step = 0.22, h = y1 - y0, clip = (x) => Math.min(x1, Math.max(x0, x));
  for (let i = Math.floor(x0 / step) - 2; i * step < x1; i++) {
    if ((i & 1) !== odd) continue;
    const a = i * step, b = a + step, p = [[a, y0], [b, y0], [b + h, y1], [a + h, y1]];
    if (p[1][0] <= x0 && p[2][0] <= x0) continue;
    const ids = p.map(([x, y]) => m.vertex([clip(x), y, 0], [0, 0, 1], [clip(x), y]));
    m.index.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
  }
  return m.build();
}

function assemble(b) {
  const both = pair(b), r = random('hoarding');
  const bays = [...run(GATE + 0.06, ROAD, 3, 0), ...run(ROAD, 10, 4, PAVING)];
  for (const s of [1, -1]) for (const [a, c, foot] of bays) {
    const w = c - a, x = s * (a + c) / 2, tone = r.range(0.86, 1.14);
    // Every sheet was painted from another tin and hangs a little differently.
    b.add('plywood', box(w - 0.007, HIGH - 0.36 - foot, 0.02),
      { x, y: (HIGH + 0.18 + foot) / 2 + r.range(-0.004, 0.004), z: r.range(-0.004, 0.002), rz: r.range(-0.0012, 0.0012), tint: scaleTint(PLY, tone),
      grime: 0.14 });
    b.add('wood_painted', box(w, 0.3, 0.03, { base: true }), { x, y: foot + 0.02, z: 0.002, tint: WHITE, grime: 0.4 });
    b.add('wood_painted', stripes(Math.min(s * a, s * c), Math.max(s * a, s * c), foot + 0.02, foot + 0.32, 1), { z: 0.0185, tint: RED, grime: 0.4 });
    // Paper runs across the joints where the bills hang, so there is no batten over them.
    if (s < 0 || c > ROAD - 0.1) b.add('wood_painted', box(0.075, HIGH - 0.2 - foot, 0.032, { base: true, bevel: 0.004 }),
      { x: s * c, y: foot + 0.02, z: 0.02, tint: RAIL, grime: 0.15 });
    b.add('wood_painted', box(0.1, HIGH + 0.05, 0.1, { base: true }), { x: s * c, z: -0.07, tint: RAIL, grime: 0.3 });
  }
  // Rails and a sloping cap that keeps the rain off the edges of the ply.
  for (const s of [1, -1]) {
    const mid = s * (GATE + 10) / 2, l = 10 - GATE;
    b.add('wood_painted', box(l, 0.14, 0.045, { bevel: 0.005 }), { x: mid, y: HIGH - 0.075, z: 0.028, tint: RAIL, grime: 0.12 });
    b.add('wood_painted', box(l + 0.04, 0.034, 0.21, { bevel: 0.006 }), { x: mid, y: HIGH, z: 0.0, rx: 0.13, tint: RAIL, grime: 0.3 });
  }
  gate(b, both, r);
  // Warning lamps on top of the posts.
  for (const x of [-9.9, -ROAD, -GATE - 0.06, GATE + 0.06, ROAD, 9.9]) {
    const c = b.at({ x, y: HIGH + (Math.abs(x) < 2 ? 0.17 : 0.02) });
    c.add('rubber', turned([[0.085, 0], [0.085, 0.045], [0.07, 0.055]], 12), { tint: IRON });
    c.add('panel_light', turned([[0.066, 0.05], [0.068, 0.12], [0.05, 0.17], [0.02, 0.19], [0, 0.192]], 12), { tint: [1.5, 0.42, 0.03], grime: 0.3 });
    c.add('rubber', tube([[0, 0.05, 0.083], [0, 0.19, 0.075], [0, 0.212, 0], [0, 0.19, -0.075], [0, 0.05, -0.083]], 0.0045, { sides: 4 }),
      { tint: IRON });
  }
}

function gate(b, both, r) {
  const wood = { tint: RAIL, grime: 0.16 }, top = HIGH - 0.12;
  both('wood_painted', box(0.15, HIGH + 0.14, 0.15, { base: true, bevel: 0.008 }), { x: GATE + 0.06, z: 0.02, tint: RAIL, grime: 0.22 });
  b.add('wood_painted', box(GATE * 2 + 0.3, 0.16, 0.13, { bevel: 0.008 }), { y: HIGH + 0.06, z: 0.02, tint: RAIL, grime: 0.12 });
  for (const s of [1, -1]) {
    const n = 9, w = (GATE - 0.03) / n;
    for (let i = 0; i < n; i++) b.add('wood_painted', box(w - 0.008, top - 0.1, 0.022),
      { x: s * (0.02 + (i + 0.5) * w), y: (top + 0.1) / 2 + 0.02, z: r.range(-0.003, 0.003), tint: scaleTint(GREEN, r.range(0.85, 1.15)),
      grime: r.range(0.08, 0.25) });
    for (const y of [0.42, 1.62, top - 0.2]) b.add('wood_painted', box(GATE - 0.05, 0.13, 0.032, { bevel: 0.004 }),
      { x: s * (GATE / 2 + 0.005), y, z: 0.028, ...wood });
    for (const [y0, y1] of [[0.48, 1.56], [1.68, top - 0.26]]) {
      const dx = GATE - 0.16, dy = y1 - y0;
      b.add('wood_painted', box(Math.hypot(dx, dy) - 0.05, 0.11, 0.028),
        { x: s * (GATE / 2 + 0.005), y: (y0 + y1) / 2, z: 0.026, rz: -s * Math.atan2(dy, dx), ...wood });
    }
    for (const y of [0.42, 1.62, top - 0.2]) b.add('iron',
      slab([[0, -0.03], [0.62, -0.014], [0.66, 0], [0.62, 0.014], [0, 0.03]], { depth: 0.008, back: false }),
      { x: s * (GATE + 0.01), y, z: 0.05, ...(s > 0 ? { rz: Math.PI } : {}), tint: [1, 1, 1], grime: 0.2 });
  }
  b.add('rubber', box(GATE * 2, HIGH, 0.01, { base: true }), { z: -0.03, tint: linear('#0c0c0b') }); // no daylight between the boards
  // Two rings, a chain through them, a padlock.
  const ring = tube(spread(0, Math.PI * 2, 10).slice(0, -1).map((t) => [Math.cos(t) * 0.045, Math.sin(t) * 0.045, 0]), 0.008,
    { sides: 5, closed: true });
  both('iron', ring, { x: 0.1, y: 1.24, z: 0.05, tint: [1.2, 1.2, 1.2] });
  const link = tube(spread(0, Math.PI * 2, 8).slice(0, -1).map((t) => [Math.cos(t) * 0.027, Math.sin(t) * 0.016, 0]), 0.0055,
    { sides: 4, closed: true });
  spread(-0.1, 0.1, 6).forEach((x, i) => b.add('chrome', link,
    { x, y: 1.2 - 0.07 * (1 - (x / 0.1) ** 2), z: 0.07, rz: (x / 0.1) * 0.9, rx: i % 2 ? 1.2 : 0.2, tint: [0.62, 0.6, 0.56], grime: 0.55 }));
  b.add('chrome', box(0.075, 0.065, 0.03, { bevel: 0.008 }), { y: 1.045, z: 0.078, tint: linear('#b9924a'), grime: 0.35 });
  b.add('chrome', tube([[-0.024, 1.07, 0.078], [-0.024, 1.11, 0.078], [0, 1.132, 0.078], [0.024, 1.11, 0.078], [0.024, 1.07, 0.078]], 0.006,
    { sides: 5 }), { tint: [0.7, 0.68, 0.64], grime: 0.4 });
}

function cone(b) {
  b.add('rubber', slab(roundedRect(0.36, 0.36, 0.04, 2), { depth: 0.035, bevel: 0.008, back: false }),
    { y: 0.018, rx: -Math.PI / 2, tint: linear('#26231f'), grime: 0.3 });
  const orange = linear('#b8451a'), skin = (a, c, tint) => b.add('rubber', turned([a, c], 14), { tint, grime: 0.12 });
  skin([0.132, 0.03], [0.094, 0.24], orange); skin([0.0945, 0.24], [0.0675, 0.39], linear('#d8d0bd')); skin([0.067, 0.39], [0.031, 0.6], orange);
  b.add('rubber', turned([[0.031, 0.6], [0.02, 0.612], [0.018, 0.56]], 12), { tint: linear('#5b2410') });
}

/** A small framed hole, so that anybody can supervise. */
function lookout(b, ctx, x, y, text) {
  const R = 0.13;
  b.add('rubber', turned([[R, 0], [0, 0.0005]], 18), { x, y, z: FACE, rx: Math.PI / 2, tint: linear('#080808') });
  b.add('wood_painted', turned([[R - 0.006, 0], [R - 0.006, 0.02], [R + 0.03, 0.02], [R + 0.03, 0]].reverse(), 18),
    { x, y, z: FACE, rx: Math.PI / 2, tint: WHITE, grime: 0.2 });
  stamp(ctx, `lookout ${text}`, { width: 0.1 + text.length * 0.021, height: 0.07, sharpness: 420 }, (g, w, h) => {
    enamel(g, w, h, { field: '#e6dcc0', edge: '#26221c', radius: 0.8, border: 0.22, gap: 0.6 });
    line(g, text, w / 2, h / 2 + 0.1, 3, { weight: '600', spacing: 0.03 });
  }).add(b, { x, y: y - 0.24, z: FACE + 0.002 });
}

export function buildBarrier(b, item, ctx, rng) {
  remember(ctx, 'hoarding', () => new Prefab(assemble)).place(b);
  // The notice, on its own board left of the gate.
  const works = stamp(ctx, 'works notice', { width: 2.56, height: 1.34, sharpness: 260 }, drawWorks), left = -(GATE + ROAD) / 2 - 0.04;
  b.add('wood_painted', box(2.62, 1.4, 0.03, { bevel: 0.006 }), { x: left, y: 1.86, z: 0.052, tint: linear('#4a3b2a') });
  works.add(b, { x: left, y: 1.86, z: 0.0675 });
  // Screwed to the ledges of the gate.
  b.add('metal_painted', box(0.93, 0.43, 0.006), { x: GATE / 2, y: 1.98, z: 0.0475, tint: linear('#5c1c12') });
  stamp(ctx, 'gate sign', { width: 0.94, height: 0.44, sharpness: 300 }, (g, w, h) => {
    enamel(g, w, h, { field: '#8c2a1c', edge: CREAM, radius: 1.6, border: 0.6, gap: 1.6, chips: random('gate chips') });
    fitted(g, '403 FORBIDDEN', w / 2, h * 0.36, w - 12, 15, { weight: '700', colour: CREAM });
    line(g, 'authorised packets only', w / 2, h * 0.72, 6.4, { colour: CREAM });
  }).add(b, { x: GATE / 2, y: 1.98, z: 0.0515 });
  stamp(ctx, 'gate lintel', { width: 2.5, height: 0.145, sharpness: 260 }, (g, w, h) => {
    enamel(g, w, h, { field: '#16241e', radius: 0.8, border: 0.35, gap: 1 });
    fitted(g, 'MAIN ENTRANCE  (SOON)', w / 2, h / 2 + 0.4, w - 14, h - 4.4, { weight: '700', colour: CREAM, spacing: 0.12 });
  }).add(b, { y: HIGH + 0.06, z: 0.0862 });
  const stencil = stamp(ctx, 'post no bills', { width: 1.0, height: 0.16, sharpness: 220 },
    (g, w, h) => fitted(g, 'POST NO BILLS', w / 2, h / 2, w, h,
    { font: 'Stencil, Impact, sans-serif', weight: '400', colour: 'rgba(222,212,188,.95)' }));

  // Bills in rows on the right, a few strays on the left; every sheet hangs its own way.
  const bill = (name, state) => stamp(ctx, `bill ${name} ${state}`, { ...BILL, sharpness: 300 }, (g) => drawBill(g, name, state));
  const paste = (x, y, name, lift = 0) => bill(name, rng.pick([0, 1, 1, 2])).add(b,
    { x: x + rng.range(-0.02, 0.02), y: y + rng.range(-0.03, 0.03), z: 0.0145 + lift, rz: rng.range(-0.028, 0.028), grime: rng.range(0.08, 0.42) });
  const names = [...BILL_NAMES].sort(() => rng() - 0.5), next = () => { names.push(names.shift()); return names.at(-1); };
  for (const y of [1.0, 1.92]) for (const x of [2.36, 3.0, 3.8, 4.44, 5.0]) if (rng.chance(0.86)) paste(x, y, next(), (x * 100 % 3) * 0.0006);
  for (const [x, y] of [[-6.0, 1.86], [-9.42, 1.45], [5.98, 1.55], [7.12, 1.4], [9.42, 1.62]]) if (rng.chance(0.8)) paste(x, y, next());
  stencil.add(b, { x: 3.64, y: 2.66, z: 0.0135, grime: 0.25 }); stencil.add(b, { x: -8.275, y: 2.5, z: 0.0135, grime: 0.25 });
  // Somebody had a wide brush and one idea.
  ['hello,', 'world'].forEach((word, i) => stamp(ctx, `paint ${word}`, { width: 1.0, height: 0.62, sharpness: 170 },
    (g, w, h) => { // one word on each sheet, clear of the battens
    const r = random(word);
    g.save();
    g.translate(w / 2, h * 0.42);
    g.rotate(-0.06 + i * 0.09);
    fitted(g, word, 0, 0, w - 10, 40, { font: '"Marker Felt", "Bradley Hand", cursive', weight: '700', colour: '#cfc6ad' });
    g.restore();
    g.fillStyle = '#cfc6ad';
    for (let k = 0; k < 5; k++) {
      const x = 14 + r() * (w - 28), l = 5 + r() * 14;
      g.fillRect(x, h * 0.52, 0.9, l);
      g.beginPath();
      g.arc(x + 0.45, h * 0.52 + l, 0.85, 0, 7);
      g.fill();
    }
  }).add(b, { x: -7.125 + i * 1.15, y: 1.02 - i * 0.05, z: 0.0138, grime: 0.12 }));
  lookout(b, ctx, 8.275, 1.62, 'SUPERVISORS'); lookout(b, ctx, -8.275, 0.84, 'CATS AND CHILDREN'); // in the middle of a sheet of ply

  // Cones that were straight on Monday.
  const cones = remember(ctx, 'cone', () => new Prefab(cone));
  for (const [x, z] of [[-4.6, 0.95], [-2.5, 0.8], [2.35, 0.92], [4.5, 0.75]]) cones.place(b,
    { x: x + rng.range(-0.25, 0.25), z: z + rng.range(-0.15, 0.2), ry: rng.range(0, 1.5) });
  cones.place(b, { x: rng.range(-1, 1), y: 0.175, z: 1.1, ry: rng.range(-0.7, 0.7), rz: Math.PI / 2 - 0.22 });
  fallenLeaves(b, rng, 26, (u, v) => ({ x: (u - 0.5) * 10.4, y: 0.006, z: 0.06 + v * v * 0.9 }));
  return { obstacles: [{ w: 20.2, d: 0.5 }, { w: 10.4, d: 0.9, z: 0.75 }] };
}
