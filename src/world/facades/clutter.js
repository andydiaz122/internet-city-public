// Things people have fixed to old walls: air conditioners, downpipes, cables, vents, lamps, dishes.
import { linear } from '../../geometry/colour.js';
import { tube, turned } from '../../geometry/shapes.js';
import { Sculpt } from './sculpt.js';
import { n3, once } from './once.js';

const machine = () => once('air conditioner', () => {
  const m = new Sculpt(), w = 0.31, h = 0.4, z = 0.36;
  m.slab(-w, w, 0, h, -0.12, z, 0.02);
  m.shade(0.13);
  m.block(-w + 0.045, w - 0.045, 0.045, h - 0.045, z + 0.002, z + 0.002, 'f');
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) m.block(s * (w + 0.002), s * (w + 0.002), 0.07 + i * 0.075, 0.105 + i * 0.075, 0.03, z - 0.06, s < 0 ? 'l' : 'r');
  m.shade(0.9);
  for (let i = 0; i < 8; i++) m.block(-w + 0.045, w - 0.045, 0.055 + i * 0.038, 0.071 + i * 0.038, z - 0.004, z + 0.012, 'ftu');
  m.shade(0.5);
  for (const s of [-1, 1]) m.bar([s * 0.22, -0.3, -0.03], [s * 0.22, -0.01, 0.3], 0.025);
  return m.build();
});

/** Window air conditioner standing in the slot of a raised sash; x, y = middle of the sill. */
export function airConditioner(b, { x, y, z = 0, rng, side = null }) {
  b.add('metal_painted', machine(), { x, y: y + 0.03, z: z - 0.02, tint: linear(rng.pick(['#d9d4c6', '#cfc8b4', '#c4c3bd', '#e4e1d8'])), grime: rng.range(0.15, 0.45) });
  // Boards or concertina panels fill what is left of the slot.
  if (side) b.add('metal_painted', new Sculpt().block(x - side / 2, x + side / 2, y + 0.02, y + 0.46, z - 0.1, z - 0.1, 'f').build(), { tint: linear('#cdc7b8'), grime: 0.3 });
}

/** Rain pipe with collars, from y1 down to y0. A hopper at the top collects from the gutter. */
export function downpipe(b, { x, y0, y1, z = 0.09, tint, hopper = true, bend = 0 }) {
  const r = 0.048, points = bend ? [[x, y0, z], [x, y1 - 0.9, z], [x + bend, y1 - 0.35, z], [x + bend, y1, z]] : [[x, y0, z], [x, y1, z]];
  b.add('metal_painted', tube(points, r, { sides: 7, caps: false }), { tint, grime: 0.25 });
  const collar = once('collar', () => new Sculpt().block(-0.066, 0.066, -0.025, 0.025, -0.11, 0.066, 'flrtu').build());
  for (let y = y0 + 0.9; y < y1 - 1; y += 1.9) b.add('metal_painted', collar, { x, y, z, tint, grime: 0.35 });
  if (hopper) b.add('metal_painted', once('hopper', () => {
    const m = new Sculpt();
    m.block(-0.15, 0.15, 0.12, 0.34, -0.09, 0.15, 'flrt').block(-0.17, 0.17, 0.32, 0.37, -0.09, 0.17, 'flrtu');
    m.quad([-0.05, -0.05, 0.06], [0.05, -0.05, 0.06], [0.15, 0.12, 0.15], [-0.15, 0.12, 0.15], [0, -0.45, 0.89], [0, 0], [0.1, 0], [0.3, 0.2], [0, 0.2]);
    m.quad([-0.05, -0.05, -0.09], [-0.05, -0.05, 0.06], [-0.15, 0.12, 0.15], [-0.15, 0.12, -0.09], [-0.86, -0.5, 0], [0, 0], [0.1, 0], [0.2, 0.2], [0, 0.2]);
    m.quad([0.05, -0.05, 0.06], [0.05, -0.05, -0.09], [0.15, 0.12, -0.09], [0.15, 0.12, 0.15], [0.86, -0.5, 0], [0, 0], [0.1, 0], [0.2, 0.2], [0, 0.2]);
    return m.build();
  }), { x: x + bend, y: y1, z, tint, grime: 0.3 });
}

/** Cable clipped to the wall along [x, y] points, sagging a little between the clips. */
export function cable(b, points, { r = 0.011, tint = linear('#1a1a1a'), z = 0.018 } = {}) {
  const path = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, ay] = points[i], [bx, by] = points[i + 1], l = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(l / 1.1)), flat = Math.abs(bx - ax) / l;
    for (let k = 0; k < n; k++) { const t = k / n; path.push([ax + (bx - ax) * t, ay + (by - ay) * t, z]); if (flat > 0.7 && l > 0.8) path.push([ax + (bx - ax) * (t + 0.5 / n), ay + (by - ay) * (t + 0.5 / n) - 0.035, z + 0.008]); }
  }
  path.push([...points.at(-1), z]);
  b.add('metal_painted', tube(path, r, { sides: 4, caps: false }), { tint });
}

/** Louvred outlet, set flush in the wall. */
export const vent = (w = 0.32, h = 0.24) => once(`vent ${n3(w)} ${n3(h)}`, () => {
  const m = new Sculpt(), a = w / 2, b = h / 2;
  m.block(-a, a, -b, b, 0, 0.018, 'lrtu').block(-a, a, b - 0.025, b, 0.018, 0.018, 'f').block(-a, a, -b, -b + 0.025, 0.018, 0.018, 'f').block(-a, -a + 0.025, -b, b, 0.018, 0.018, 'f').block(a - 0.025, a, -b, b, 0.018, 0.018, 'f');
  m.shade(0.1).block(-a, a, -b, b, 0.004, 0.004, 'f').shade(0.85);
  const n = Math.round((h - 0.05) / 0.045);
  for (let i = 0; i < n; i++) { const y = -b + 0.03 + (i * (h - 0.05)) / n; m.quad([-a + 0.025, y, 0.026], [a - 0.025, y, 0.026], [a - 0.025, y + 0.03, 0.006], [-a + 0.025, y + 0.03, 0.006], [0, 0.55, 0.83], [0, 0], [w, 0], [w, 0.03], [0, 0.03]); }
  return m.build();
});

/** Lamp under a tin shade on a bent arm. The bulb shows from below. */
export function wallLamp(b, { x, y, tint, reach = 0.55, s = 1 }) {
  const arm = once(`lamp arm ${n3(reach)}`, () => tube([[0, -0.1, 0.02], [0, 0.12, 0.08], [0, 0.28, 0.22], [0, 0.3, reach * 0.6], [0, 0.2, reach], [0, 0.08, reach]], 0.014, { sides: 6 }));
  const shade = once('lamp shade', () => turned([[0.17, -0.1], [0.168, -0.09], [0.1, 0.01], [0.045, 0.05], [0.04, 0.1], [0.0, 0.11]], 14));
  const inside = once('lamp inside', () => turned([[0.0, 0.05], [0.09, 0.0], [0.166, -0.1]], 14));
  const plate = once('lamp plate', () => new Sculpt().slab(-0.05, 0.05, -0.16, 0.0, 0, 0.03, 0.01).build());
  b.add('metal_painted', arm, { x, y, tint, s });
  b.add('metal_painted', plate, { x, y, tint, s });
  b.add('metal_painted', shade, { x, y, z: reach * s, tint, s });
  b.add('metal_painted', inside, { x, y, z: reach * s, tint: linear('#e8e2d2'), s });
  b.add('bulb', once('bulb', () => turned([[0, -0.075], [0.035, -0.06], [0.05, -0.02], [0.03, 0.03], [0, 0.04]], 8)), { x, y, z: reach * s, s });
}

/** Satellite dish on a short arm. */
export function dish(b, { x, y, z = 0, ry = 0.5 }) {
  const bowl = once('dish', () => turned([[0, 0], [0.12, 0.012], [0.22, 0.045], [0.29, 0.085]], 16)), back = once('dish back', () => turned([[0.29, 0.085], [0.22, 0.036], [0.12, 0.002], [0, -0.01]], 16));
  const place = { x, y, z: z + 0.24, ry, rx: 1.15 };
  b.add('metal_painted', bowl, { ...place, tint: linear('#c9c9c4'), grime: 0.25 });
  b.add('metal_painted', back, { ...place, tint: linear('#a9a9a4'), grime: 0.35 });
  const m = new Sculpt().bar([0, -0.12, 0], [0, -0.02, 0.22], 0.03).bar([0, -0.05, 0.22], [Math.sin(ry) * 0.34, 0.1, 0.22 + Math.cos(ry) * 0.34], 0.015);
  b.add('metal_painted', m.block(Math.sin(ry) * 0.34 - 0.03, Math.sin(ry) * 0.34 + 0.03, 0.07, 0.13, 0.2 + Math.cos(ry) * 0.34, 0.27 + Math.cos(ry) * 0.34, 'fblrtu').build(), { x, y, z, tint: linear('#6f7070') });
}
