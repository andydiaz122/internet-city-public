// The strip between a row house and the sidewalk: fence, pots, ash cans and the leaves that gather there.
import { random } from '../../../geometry/random.js';
import { tube } from '../../../geometry/shapes.js';
import { totalHeight } from '../../plan.js';
import { addPlants } from '../../plants.js';
import { fence, fencePost } from '../ironwork.js';
import { lathe, once, post, Shape } from '../kit.js';
import { TOP } from '../layout.js';
import { leaves } from '../leaves.js';
import { PROUD } from './windows.js';

/** A strip of front garden behind an iron fence, or pots straight on the flags. Returns what is in the way. */
export function area(s, b, from, to, { open = false } = {}) {
  const { r, iron, spec, stone } = s, w = to - from, mid = (from + to) / 2, taken = [];
  if (w < 0.8) return taken;
  const deep = 0.62;
  if (!open) {
    b.add(stone.material === 'brownstone' ? 'bluestone' : 'granite', post(w, 0.075, 0.12, 0.01), { x: mid, z: deep - 0.02, grime: 0.35 });
    b.add('metal_painted', fence(+(w - 0.06).toFixed(2)), { x: mid, y: 0.07, z: deep - 0.02, tint: iron, grime: 0.12 });
    for (const x of [from + 0.03, to - 0.03]) fencePost(b, { x, z: deep - 0.02, tint: iron });
    const end = s.L.side > 0 ? from + 0.03 : to - 0.03;
    b.add('metal_painted', fence(+(deep - 0.1).toFixed(2)), { x: end, y: 0.07, z: (deep - 0.06) / 2, ry: Math.PI / 2, tint: iron, grime: 0.12 });
    taken.push({ x: mid, z: deep / 2, w, d: deep });
  }
  // Pots of all sizes, never two alike side by side.
  let x = from + r.range(0.2, 0.4);
  const last = to - 0.25;
  const gap = w > 5 ? 3 : 1; // a long garden does not have more pots, only more room between them
  for (let i = 0; x < last && i < 3; i++) {
    const size = r.range(0.45, 0.85), z = open ? 0.3 : r.range(0.24, 0.34);
    if (r.chance(open ? 0.62 : 0.72)) {
      addPlants(b, { kind: 'pot', size, seed: `${spec.seed}-area${i}`, x, z });
      if (open) taken.push({ x, z, w: size * 0.6, d: size * 0.6 });
    } else if (r.chance(0.35)) {
      can(b, { x, z, r });
      if (open) taken.push({ x, z, w: 0.5, d: 0.5 });
    }
    x += size * 0.55 + r.range(0.2, 0.85) * gap;
  }
  return taken;
}

/** Galvanised side of an ash can: upright ribs between two hoops. */
function corrugated() {
  const m = new Shape();
  const wrap = (n, [r0, y0], [r1, y1], { rib = 0, dirt = 0 } = {}) => {
    for (let i = 0; i < n; i++) {
      const at = (j) => (j / n) * Math.PI * 2,
        p = (j, r, y) => {
          const q = r * (j % 2 ? 1 - rib * 0.08 : 1);
          return [Math.cos(at(j)) * q, y, Math.sin(at(j)) * q];
        },
        lean = at(i + 0.5) + rib * (i % 2 ? 0.55 : -0.55);
      m.paint(1, 1, 1, dirt);
      m.face(
        p(i, r0, y0),
        p(i + 1, r0, y0),
        p(i + 1, r1, y1),
        p(i, r1, y1),
        [Math.cos(lean), 0, Math.sin(lean)],
        [[0, 0], [0.05, 0], [0.05, y1 - y0], [0, y1 - y0]],
      );
    }
  };
  wrap(18, [0.182, 0], [0.197, 0.04], { dirt: 0.3 });
  wrap(18, [0.197, 0.04], [0.197, 0.07], { dirt: 0.15 });
  wrap(36, [0.19, 0.06], [0.212, 0.5], { rib: 1 });
  wrap(18, [0.226, 0.49], [0.226, 0.55]);
  return m.build();
}

function can(b, { x, z, r }) {
  const v = b.at({ x, z, ry: r.range(0, 6), rz: 0.01 }), o = { tint: [0.5, 0.51, 0.52], grime: 0.45 };
  v.add('steel', once('ash-can', [], corrugated), o);
  v.add(
    'steel',
    lathe('ash-lid', [[0.232, 0], [0.234, 0.03], [0.2, 0.048], [0.06, 0.085], [0, 0.088]], 18),
    { y: 0.545, rx: r.range(-0.05, 0.1), ...o, grime: 0.35 },
  );
  const grip = once('can-grip', [], () => tube([[-0.062, -0.012, 0], [-0.05, 0.036, 0], [0.05, 0.036, 0], [0.062, -0.012, 0]], 0.007, { sides: 4 }));
  v.add('steel', grip, { y: 0.63, ...o });
  for (const q of [0, 1]) v.at({ ry: q * Math.PI }).add('steel', grip, { y: 0.4, z: 0.205, rx: 2.3, ...o });
}

/** On one house in fifteen a creeper has come up at the corner away from the steps, and nobody has had the heart to cut it. It keeps to the
 *  edge of the house, where the wall is bare, and has found the ledge between two storeys. */
export function creeper({ b, L, spec }) {
  const r = random(spec.seed + '-creeper');
  if (spec.site || L.page || !r.chance(0.24)) return;
  const out = -L.side, edge = (out * L.length) / 2, w = r.range(1.2, 1.75);
  addPlants(b, { kind: 'ivy', width: w, height: totalHeight(spec) * r.range(0.6, 0.86), seed: spec.seed, x: edge - out * (w / 2 - 0.04), z: PROUD + 0.01 });
  addPlants(b, { kind: 'ivy', width: 2.8, height: 1, seed: `${spec.seed}-ledge`, x: edge - out * 1.4, y: TOP - 0.42, z: 0.05 });
}

/** Leaves in the corners of the steps and along the foot of the wall, where nobody walks. */
export function autumn({ b, L, spec }, stoopW, from, to) {
  const wind = random(spec.seed + '-leaves'), rise = L.floor / L.risers, spots = [];
  for (let k = 1; k < L.risers; k++)
    for (let i = wind.int(0, 3); i > 0; i--) {
      spots.push({
        x: L.door.x + wind.pick([-1, 1]) * (stoopW / 2 - 0.08 - wind() ** 2 * 0.3),
        y: rise * k,
        z: L.reach - k * L.tread + wind.range(0.04, 0.17),
      });
    }
  const foot = (x) => spots.push({ x, y: 0, z: 0.07 + wind() ** 2 * 0.42 }), corner = L.door.x - L.side * (stoopW / 2 + 0.06);
  for (let i = Math.round((to - from) * 2); i > 0; i--) foot(wind.range(from + 0.1, to - 0.1));
  for (let i = wind.int(5, 12); i > 0; i--) foot(corner - L.side * wind() ** 2 * 0.9); // heaped up where the wall meets the steps
  leaves(b, wind, spots);
}
