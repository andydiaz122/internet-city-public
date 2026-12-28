// The tall video wall on the building of x.com: a steel cabinet that stands off the wall on brackets, with louvred sides, a service
// walk under it and its cables in plain sight. The picture itself is somebody else's; see screenOf.
import { placement } from '../../geometry/batch.js';
import { linear } from '../../geometry/colour.js';
import { tube } from '../../geometry/shapes.js';
import { Sculpt } from './sculpt.js';

/** Outer size of the cabinet and where it hangs, in metres from the paving. */
export const SCREEN = { width: 5.6, height: 8, bottom: 5.6, back: 0.2, front: 0.52, bezel: 0.075, sunk: 0.095 };
const { width: W, height: H, back: Z0, front: Z1, bezel: B, sunk } = SCREEN, PANE = Z1 - sunk;

/** The visible pane of a building's video screen: { matrix (local, middle of the pane, +z toward the street), width, height }; null for
 *  every building without one. The picture belongs on this plane; the dark pane lies 6 mm behind it. */
export function screenOf(spec) {
  if (spec.site !== 'x') return null;
  return { matrix: placement({ x: 0, y: SCREEN.bottom + H / 2, z: PANE + 0.006 }), width: W - 2 * B, height: H - 2 * B };
}

/** `b` has its origin on the paving in the middle of the front. */
export function hangScreen(b) {
  const at = { y: SCREEN.bottom + H / 2 }, dark = linear('#101114'), a = W / 2, h = H / 2;
  b.add('metal_painted', cabinet(a, h), { ...at, tint: dark, grime: 0.12 });
  b.add('screen_off', new Sculpt().block(-a + B, a - B, -h + B, h - B, PANE, PANE, 'f').build(), at);
  b.add('metal_painted', louvres(a, h), { ...at, tint: linear('#1b1c20'), grime: 0.2 });
  b.add('metal_painted', brackets(a, h), { ...at, tint: linear('#2a2c30'), grime: 0.3 });
  b.add('metal_painted', serviceWalk(a, h), { ...at, tint: linear('#22242a'), grime: 0.25 });
  cables(b, at, a, h);
}

function cabinet(a, h) {
  const m = new Sculpt(), i = a - B, j = h - B;
  // Front lip with a small chamfer toward the picture, so its edge catches the sky.
  const c = 0.014, rim = [[-a, -h], [a, -h], [a, h], [-a, h]], hole = [[-i, -j], [i, -j], [i, j], [-i, j]], inner = hole.map(([x, y]) => [x - Math.sign(x) * c, y - Math.sign(y) * c]);
  const n = [[0, 1, 0], [-1, 0, 0], [0, -1, 0], [1, 0, 0]], s = Math.SQRT1_2;
  for (let k = 0; k < 4; k++) {
    const p = rim[k], q = rim[(k + 1) % 4], r = hole[(k + 1) % 4], t = hole[k], u = inner[(k + 1) % 4], v = inner[k];
    m.quad([...p, Z1], [...q, Z1], [...r, Z1], [...t, Z1], [0, 0, 1], p, q, r, t);
    m.quad([...t, Z1], [...r, Z1], [...u, Z1 - c], [...v, Z1 - c], [n[k][0] * s, n[k][1] * s, s], t, r, u, v);
    m.quad([...v, Z1 - c], [...u, Z1 - c], [...u, PANE], [...v, PANE], n[k], [0, 0], [1, 0], [1, 0.1], [0, 0.1]);
  }
  m.block(-a, a, -h, h, Z0, Z1, 'lrub');
  // A sloping cap keeps the rain off the seams.
  m.quad([-a - 0.04, h + 0.02, Z1 + 0.06], [a + 0.04, h + 0.02, Z1 + 0.06], [a + 0.04, h + 0.15, Z0 - 0.19], [-a - 0.04, h + 0.15, Z0 - 0.19], [0, 0.97, 0.22], [0, 0], [W, 0], [W, 0.6], [0, 0.6]);
  m.block(-a - 0.04, a + 0.04, h - 0.015, h + 0.02, Z0, Z1 + 0.06, 'flru');
  m.sheet([[Z0 - 0.19, h], [Z1 + 0.06, h], [Z1 + 0.06, h + 0.02], [Z0 - 0.19, h + 0.15]], [a + 0.04, 0, 0], [0, 0, 1], [0, 1, 0]).sheet([[Z0 - 0.19, h], [Z1 + 0.06, h], [Z1 + 0.06, h + 0.02], [Z0 - 0.19, h + 0.15]], [-a - 0.04, 0, 0], [0, 0, 1], [0, 1, 0]);
  return m.build();
}

/** Ventilation slots along both sides, cabinet by cabinet, with a proud seam between the cabinets. */
function louvres(a, h) {
  const m = new Sculpt(), cells = 8, step = (2 * h) / cells;
  for (const s of [-1, 1]) for (let k = 0; k < cells; k++) {
    const y0 = -h + k * step;
    m.shade(1).block(s < 0 ? -a - 0.012 : a, s < 0 ? -a : a + 0.012, y0 - 0.012, y0 + 0.012, Z0 + 0.02, Z1 - 0.02, `f${s < 0 ? 'l' : 'r'}tu`);
    for (let i = 0; i < 7; i++) {
      const y = y0 + 0.2 + i * 0.088, x = s * (a + 0.001), o = s * (a + 0.022);
      m.shade(0.12);
      m.block(Math.min(x, x), Math.max(x, x), y, y + 0.05, Z0 + 0.06, Z1 - 0.08, s < 0 ? 'l' : 'r');
      m.shade(1.15);
      const p = [[x, y + 0.062, Z1 - 0.08], [x, y + 0.062, Z0 + 0.06], [o, y + 0.03, Z0 + 0.06], [o, y + 0.03, Z1 - 0.08]];
      m.quad(...(s > 0 ? [p[3], p[2], p[1], p[0]] : [p[2], p[3], p[0], p[1]]), [s * 0.8, 0.6, 0], [0, 0], [0.2, 0], [0.2, 0.04], [0, 0.04]);
    }
  }
  return m.build();
}

/** Steel arms from plates on the wall to the back of the cabinet. */
function brackets(a, h) {
  const m = new Sculpt();
  for (const y of [-h + 0.5, -h * 0.34, h * 0.34, h - 0.5]) for (const x of [-a + 0.35, a - 0.35]) {
    m.block(x - 0.13, x + 0.13, y - 0.17, y + 0.17, 0, 0.025, 'flrtu');
    m.block(x - 0.05, x + 0.05, y - 0.05, y + 0.05, 0.02, Z0, 'lrtu');
    for (const [dx, dy] of [[-0.09, -0.12], [0.09, -0.12], [-0.09, 0.12], [0.09, 0.12]]) m.block(x + dx - 0.018, x + dx + 0.018, y + dy - 0.018, y + dy + 0.018, 0.025, 0.045, 'flrtu');
  }
  for (const s of [-1, 1]) m.block(s * (a - 0.18) - 0.05, s * (a - 0.18) + 0.05, -h + 0.1, h - 0.1, Z0 - 0.05, Z0, 'flrb');
  return m.build();
}

/** Grating under the screen for whoever changes the modules, with a rail and a ladder up from the shop roof line. */
function serviceWalk(a, h) {
  const m = new Sculpt(), y = -h - 0.3, deep = 0.78;
  for (let z = 0.06; z < deep; z += 0.09) m.block(-a, a, y - 0.03, y, z, z + 0.03, 'ftu');
  for (const x of [-a, -a / 3, a / 3, a]) {
    m.bar([x, y - 0.05, 0], [x, y - 0.05, deep], 0.05, 0.05).bar([x, y - 0.55, 0.02], [x, y - 0.06, deep - 0.1], 0.04, 0.04);
    m.block(x - 0.07, x + 0.07, y - 0.68, y - 0.46, 0, 0.02, 'flrtu');
  }
  m.bar([-a, y - 0.03, deep], [a, y - 0.03, deep], 0.015, 0.09, [0, 1, 0]);
  // The rail stays under the picture.
  for (const x of [-a, -a / 2, 0, a / 2, a]) m.bar([x, y, deep - 0.01], [x, y + 0.26, deep - 0.01], 0.022);
  m.bar([-a, y + 0.26, deep - 0.01], [a, y + 0.26, deep - 0.01], 0.03);
  for (const x of [-a, a]) m.bar([x, y + 0.26, 0.05], [x, y + 0.26, deep - 0.01], 0.022);
  return m.build();
}

/** Power and data: a trunk up from the shop, a cabinet on the wall, loops into the lowest and the middle module. */
function cables(b, at, a, h) {
  const black = linear('#0e0f10'), grey = linear('#4c5056'), box = new Sculpt(), x = a + 0.34;
  box.slab(x - 0.17, x + 0.17, -h + 0.55, -h + 1.15, 0, 0.17, 0.015).slab(x - 0.12, x + 0.12, -h + 1.5, -h + 1.78, 0, 0.12, 0.012).block(x + 0.1, x + 0.13, -h + 0.8, -h + 0.88, 0.17, 0.19, 'flrtu');
  b.add('metal_painted', box.build(), { ...at, tint: grey, grime: 0.3 });
  const run = (points, r, tint) => b.add('metal_painted', tube(points, r, { sides: 6, caps: false }), { ...at, tint, grime: 0.2 });
  for (const [dx, r] of [[-0.09, 0.026], [-0.02, 0.02], [0.05, 0.026]]) run([[x + dx, -h - 1.32, 0.04], [x + dx, -h - 0.4, 0.04], [x + dx, -h + 0.56, 0.05]], r, grey);
  run([[x, -h + 1.14, 0.06], [x, -h + 1.5, 0.05]], 0.022, grey);
  run([[x, -h + 1.77, 0.05], [x, 0.7, 0.045], [x, h + 0.9, 0.045]], 0.022, grey);
  // Each loop hangs a little, bends in four places and enters the cabinet from the side.
  for (const [y0, y1] of [[-h + 0.95, -h + 0.42], [-h + 1.7, -0.6], [-0.2, 0.55], [1.7, 2.4]]) {
    const p = [x - 0.02, y0, 0.06], q = [a - 0.02, y1, Z0 + 0.06], n = 7;
    run(Array.from({ length: n + 1 }, (_, i) => { const t = i / n, s = Math.sin(Math.PI * t); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - 0.1 * s, p[2] + (q[2] - p[2]) * t + 0.05 * s]; }), 0.013, black);
  }
}
