// The bar: the oldest house on the square. A dark wooden front, old timber and lime plaster that lean out over it, and the only gable that looks at
// the square. Behind the front plane there is nothing of ours: the room is built by rooms/bar.js.
import { linear, scaleTint } from '../../geometry/colour.js';
import { box, turned } from '../../geometry/shapes.js';
import { fitWindows, raiseWall } from '../../world/facades/dress.js';
import { slateSlope } from '../../world/facades/slates.js';
import { sill } from '../../world/facades/heads.js';
import { Sculpt, sweep } from '../../world/facades/sculpt.js';
import { chimney } from '../../world/facades/roofs.js';
import { casement } from '../../world/facades/windows.js';
import { addPlants } from '../../world/plants.js';
import { raisedWord } from '../../world/shopfronts/letters3d.js';
import { shopWindow } from '../../world/shopfronts/windows.js';
import { HOUSES } from '../plan.js';
import { flanks, gable, ridge, timber, verge, wornStep } from './parts.js';
import { crate, hangingLantern, plankBench } from './things.js';

const OVER = 3.4, EAVES = 6.62, RIDGE = 10.95, LEAN = 0.3; // where the timber begins, the eaves, the ridge, how far the upper floor leans out
const PAINT = linear('#1f2d28'), LIGHT = linear('#2b3d36'), OAK = [0.25, 0.25, 0.235];

export function bar(house) {
  const { b, fine, w, d, rng, paint } = house, plan = HOUSES.bar, half = w / 2;
  const door = { x: plan.door.x - plan.front.x, w: plan.door.w, h: plan.door.h }, window = { x: plan.window.x - plan.front.x, w: plan.window.w, y: plan.window.y, h: plan.window.h };
  const lime = paint('stucco', '#e4ddcc', 0.62);
  front(house, door, window);
  upstairs(house, lime);
  flanks(house, { material: 'stucco', tint: paint('stucco', '#bfae8c', 0.6), h: EAVES, from: 0.3 });
  roof(house);
  chimney({ up: b, rng }, 1.35, -5.2, { high: 2.4, wide: 0.9, deep: 0.62, pots: 2, deck: 9.1, tint: paint('brick', '#8a5a45', 0.8) });
  // What stands in front of it: the bench in the sun, two crates that were not carried in yet, and the step. All of it left of the door: whoever comes
  // along the front from the reading room has nothing in the way.
  plankBench(b, { x: window.x - 0.1, z: 0.36, long: 3.3, rng });
  crate(b.at({ x: 1.28, z: 0.4, ry: 0.1 }), { rng, full: true });
  crate(b.at({ x: 1.25, y: 0.3, z: 0.39, ry: -0.14 }), { rng, full: false });
  b.add('granite', wornStep(1.36, 0.44, 0.024, 0.016, 'bar'), { x: door.x, z: -0.2, tint: [0.9, 0.86, 0.8], grime: 0.1 });
  hangingLantern(b, fine, { x: 1.62, y: OVER - 0.12, z: LEAN * 0.72, drop: 0.36 });
}

/** The wooden front: riser, window, door, fascia. Everything stands before z = 0; the linings reach back to where the room begins. */
function front(house, door, window) {
  const { b, w, rng, paint } = house, a = w / 2, wood = { tint: PAINT, grime: 0.12 }, lift = { tint: LIGHT, grime: 0.08 };
  const left = door.x - door.w / 2, right = door.x + door.w / 2, from = window.x - window.w / 2, to = window.x + window.w / 2, top = window.y + window.h;
  // Foot of dark stone, left out at the door.
  const foot = new Sculpt();
  for (const [p, q] of [[-a, left - 0.09], [right + 0.09, a]]) foot.slab(p, q, 0, 0.24, 0, 0.11, 0.02, 'lrt');
  b.add('granite', foot.build(), { tint: paint('granite', '#6d6a63', 0.8), grime: 0.35 });
  // The boards behind everything, with the two openings left free.
  const back = new Sculpt();
  back.block(-a, from, 0.2, OVER, 0, 0.02, 'f').block(from, to, 0.2, window.y, 0, 0.02, 'f').block(from, to, top, OVER, 0, 0.02, 'f').block(to, left, 0.2, OVER, 0, 0.02, 'f').block(left, right, door.h, OVER, 0, 0.02, 'f').block(right, a, 0.2, OVER, 0, 0.02, 'f');
  // Linings of both openings, as deep as the wall.
  for (const [p, q, y0, y1] of [[from, to, window.y, top], [left, right, 0, door.h]]) {
    back.block(p, p, y0, y1, -0.3, 0.02, 'r').block(q, q, y0, y1, -0.3, 0.02, 'l').block(p, q, y1, y1, -0.3, 0.02, 'u');
    if (y0) back.block(p, q, y0, y0, -0.3, 0.02, 't');
  }
  b.add('wood_painted', back.build(), wood);
  // Raised panels: a riser of four under the window, tall ones beside it and next to the door.
  const panels = new Sculpt(), field = (x0, x1, y0, y1) => {
    const r = 0.075;
    panels.slab(x0, x1, y0, y0 + r, 0.02, 0.055, 0.008, 'tu').slab(x0, x1, y1 - r, y1, 0.02, 0.055, 0.008, 'tu').slab(x0, x0 + r, y0 + r, y1 - r, 0.02, 0.055, 0.008, 'lr').slab(x1 - r, x1, y0 + r, y1 - r, 0.02, 0.055, 0.008, 'lr');
    panels.slab(x0 + r + 0.028, x1 - r - 0.028, y0 + r + 0.028, y1 - r - 0.028, 0.02, 0.042, 0.02, 'lrtu');
  };
  for (let i = 0; i < 4; i++) field(from + (window.w * i) / 4, from + (window.w * (i + 1)) / 4, 0.24, window.y - 0.07);
  for (const [p, q] of [[-a + 0.26, from - 0.2], [right + 0.2, a - 0.2]]) { field(p, q, 0.24, 1.02); field(p, q, 1.05, 2.5); }
  b.add('wood_painted', panels.build(), lift);
  // Pilasters with a foot and a small capital.
  const posts = new Sculpt(), post = (x0, x1) => {
    posts.slab(x0, x1, 0.24, 2.62, 0.02, 0.09, 0.01, 'lr').slab(x0 - 0.02, x1 + 0.02, 0.24, 0.46, 0.02, 0.115, 0.012, 'lrt').slab(x0 - 0.018, x1 + 0.018, 2.42, 2.47, 0.02, 0.112, 0.01).slab(x0 - 0.03, x1 + 0.03, 2.54, 2.62, 0.02, 0.125, 0.012);
    const c = (x0 + x1) / 2, q = (x1 - x0) * 0.22;
    for (const s of [-1, 0, 1]) posts.shade(0.6).block(c + s * q - 0.009, c + s * q + 0.009, 0.54, 2.36, 0.0915, 0.0915, 'f').shade(1);
  };
  post(-a, -a + 0.24); post(from - 0.18, from - 0.012); post(to + 0.012, to + 0.2); post(left - 0.2, left - 0.012); post(right + 0.012, right + 0.18); post(a - 0.18, a);
  b.add('wood_painted', posts.build(), wood);
  // Sill: a thick board with a drip, bleached by the sun.
  b.add('wood_painted', sill(window.w, { high: 0.06, out: 0.17, ear: 0.17, deep: 0.05 }), { x: window.x, y: window.y, tint: LIGHT, grime: 0.3 });
  // Fascia with its mouldings, and the name.
  const fascia = new Sculpt().slab(-a, a, 2.64, 3.13, 0, 0.12, 0.012, 'lrtu');
  sweep([[0, 0], [0.03, 0.004], [0.036, 0.026], [0.016, 0.036], [0, 0.036]], [[-a + 0.1, 0.12], [a - 0.1, 0.12]], { into: fascia, y: 2.7 });
  sweep([[0, 0], [0.02, 0.004], [0.03, 0.03], [0.075, 0.055], [0.1, 0.09], [0.13, 0.1], [0.14, 0.13], [0, 0.17]], [[-a, 0], [-a, 0.12], [a, 0.12], [a, 0]], { into: fascia, y: 3.08 });
  b.add('wood_painted', fascia.build(), wood);
  const name = raisedWord('INES', { face: 'clarendon', height: 0.42, depth: 0.034, spacing: 0.34, maxWidth: 2.6 });
  b.add('brass', name.geometry, { x: window.x, y: 2.915, z: 0.122, tint: [1.45, 1.22, 0.78], grime: 0.05 });
  shopWindow(b, rng, { x: window.x, w: window.w, y0: window.y, y1: top, z: -0.1, f: 0.075, cols: 3, transom: 0.4, small: 12, paint: LIGHT, bar: 0.038 });
  // Whoever sits at the window sees its frame from behind.
  const inner = new Sculpt(), f = 0.075, y1 = top - f, y0 = window.y + f, split = y1 - 0.4 + f, wide = window.w - 2 * f, z0 = -0.175, z1 = -0.128;
  inner.block(from, to, window.y, y0, z0, z1, 'btu').block(from, to, y1, top, z0, z1, 'btu').block(from, from + f, y0, y1, z0, z1, 'blr').block(to - f, to, y0, y1, z0, z1, 'blr').block(from + f, to - f, split - 0.03, split + 0.03, z0, z1, 'btu');
  for (let i = 1; i < 3; i++) { const x = from + f + (wide * i) / 3; inner.block(x - 0.019, x + 0.019, y0, split - 0.03, z0, z1, 'blr'); }
  for (let i = 1; i < 12; i++) { const x = from + f + (wide * i) / 12; inner.block(x - 0.013, x + 0.013, split + 0.03, y1, z0 + 0.015, z1, 'blr'); }
  b.add('wood_painted', inner.build(), lift);
}

/** Upper floor and gable: oak frame, lime plaster between, five windows with small panes. */
function upstairs(house, lime) {
  const { b, fine, w, rng } = house, a = w / 2, z = LEAN, oak = (p, q, o = {}) => timber(b, p, q, { z, rng, tint: scaleTint(OAK, rng.range(0.86, 1.16)), ...o });
  // Joists that carry it: their sawn ends look out of the wall above the fascia.
  for (let i = 0; i < 14; i++) b.add('wood_varnished', box(0.15, 0.17, LEAN + 0.1, { bevel: 0.012 }), { x: -a + 0.14 + (i * (w - 0.28)) / 13, y: OVER - 0.08 + rng.range(-0.008, 0.008), z: LEAN / 2 + 0.01, tint: scaleTint(OAK, rng.range(0.8, 1.2)), grime: 0.3 });
  b.add('wood_painted', new Sculpt().shade(0.7).block(-a, a, OVER, OVER, 0, LEAN, 'u').build(), { tint: PAINT, grime: 0.3 });
  const openings = [-2.35, 0, 2.35].map((x) => ({ x, y: 4.5, w: 1.0, h: 1.3, rise: 0, floor: 1 })), attic = [{ x: 0, y: 7.12, w: 0.92, h: 1.12, rise: 0, floor: 2 }];
  const plaster = { material: 'stucco', tint: lime, rng, reveal: 0.13, soot: 0.3, strength: 0.8, grime: 0.1 };
  raiseWall(b, openings, { ...plaster, x0: -a, x1: a, y0: OVER, y1: EAVES, z: z - 0.02, top: EAVES, ground: OVER });
  raiseWall(b, attic, { ...plaster, x0: -1.2, x1: 1.2, y0: EAVES, y1: 8.7, z: z - 0.02, top: 8.7, ground: EAVES });
  const at = (y) => (a * (RIDGE - y)) / (RIDGE - EAVES); // half the width of the gable at a height
  for (const s of [-1, 1]) gable(b, 'stucco', [[s * a, EAVES], [s * 1.2, EAVES], [s * 1.2, 8.7], [s * at(8.7), 8.7]], { z: z - 0.02, tint: lime, grime: 0.14 });
  gable(b, 'stucco', [[-at(8.7), 8.7], [at(8.7), 8.7], [0, RIDGE]], { z: z - 0.02, tint: lime, grime: 0.18 });
  b.add('stucco', new Sculpt().block(-a, a, OVER, EAVES, 0, z - 0.02, 'lr').build(), { tint: lime, grime: 0.25 });
  // The frame, floor by floor. The long ones first: sill, rail under the windows, rail over them, plate, collar.
  oak([-a, OVER + 0.13], [a, OVER + 0.13], { w: 0.27, out: 0.05 });
  oak([-a, 4.4], [a, 4.4], { w: 0.17 });
  oak([-a, 5.9], [a, 5.9], { w: 0.15 });
  oak([-a, EAVES - 0.1], [a, EAVES - 0.1], { w: 0.25, out: 0.05 });
  oak([-at(8.72), 8.72], [at(8.72), 8.72], { w: 0.2, out: 0.045 });
  oak([-1.1, 7.03], [1.1, 7.03], { w: 0.13 });
  for (const x of [-a + 0.11, -2.97, -1.73, -0.61, 0.61, 1.73, 2.97, a - 0.11]) oak([x, OVER + 0.26], [x + rng.range(-0.012, 0.012), EAVES - 0.22], { w: Math.abs(x) > 3.5 ? 0.24 : 0.17, out: 0.03 });
  for (const s of [-1, 1]) {
    // Braces: corner to plate, and the pair that leans on the post between two windows.
    oak([s * 3.72, OVER + 0.3], [s * 3.08, 5.82], { w: 0.17, out: 0.022 });
    oak([s * 1.64, OVER + 0.3], [s * 0.74, 4.32], { w: 0.15, out: 0.02 }); oak([s * 0.72, OVER + 0.3], [s * 1.62, 4.32], { w: 0.15, out: 0.024 });
    oak([s * 1.64, 5.8], [s * 0.72, 4.5], { w: 0.15, out: 0.02 });
    for (const [x, top] of [[0.6, 8.62], [1.95, 8.62], [3.02, RIDGE - 3.02 / (a / (RIDGE - EAVES)) - 0.1]]) oak([s * x, EAVES], [s * x, top], { w: 0.17, out: 0.03 });
    oak([s * 1.86, EAVES + 0.05], [s * 0.72, 8.6], { w: 0.15, out: 0.02 }); oak([s * 2.94, EAVES + 0.05], [s * 2.04, 8.35], { w: 0.15, out: 0.02 });
    oak([s * 1.5, 8.82], [s * 0.12, 9.72], { w: 0.13, out: 0.02 });
    oak([s * (a - 0.08), EAVES + 0.02], [s * 0.05, RIDGE - 0.1], { w: 0.2, out: 0.04 });
  }
  oak([0, 8.82], [0, RIDGE - 0.15], { w: 0.17 });
  const look = { life: 'home', lit: 0.4, span: 1, dirt: 0.25, tint: linear('#d9cfb6').map((v) => v * 0.62), set: 0.075, grime: 0.2 };
  const leaning = (list) => list.map((o) => ({ ...o, z: z - 0.02 }));
  fitWindows(b, leaning(openings), { ...look, seed: 'bar upstairs', unit: (o, i) => casement({ w: o.w, h: o.h, lights: [2, 3], variant: i }) });
  fitWindows(b, leaning(attic), { ...look, seed: 'bar attic', unit: (o) => casement({ w: o.w, h: o.h, lights: [2, 3], variant: 1 }) });
  for (const o of openings.slice(1)) addPlants(fine, { kind: 'windowbox', length: 0.98, height: 0.42, seed: `bar box ${o.x}`, plant: o.x ? 'mums' : 'greens', brackets: true, x: o.x, y: o.y - 0.02, z: z + 0.17 });
}

function roof(house) {
  const { b, w, d, rng, paint } = house, a = w / 2, near = LEAN + 0.4, wide = d + near, tint = paint('stucco', '#9a4f33', 0.78);
  for (const s of [-1, 1]) {
    b.at({ z: (near - d) / 2, ry: (s * Math.PI) / 2 }).add('stucco', slateSlope(wide, EAVES - 0.2, a + 0.17, RIDGE + 0.1, 0, { row: 0.3, slate: 0.24, seed: `bar roof ${s}` }), { tint, grime: 0.2 });
    // Under the edge that hangs over the gable one sees boards, and in front of them the verge.
    const soffit = new Sculpt(), p = [s * (a + 0.17), EAVES - 0.22], q = [0, RIDGE + 0.06], n = [(-s * (q[1] - p[1])) / 4, -1, 0], l = Math.hypot(...n);
    soffit.quad(...(s > 0 ? [[p[0], p[1], LEAN], [p[0], p[1], near], [q[0], q[1], near], [q[0], q[1], LEAN]] : [[p[0], p[1], near], [p[0], p[1], LEAN], [q[0], q[1], LEAN], [q[0], q[1], near]]), n.map((v) => v / l), [0, 0], [0.4, 0], [0.4, 6], [0, 6]);
    b.add('wood_painted', soffit.build(), { tint: PAINT, grime: 0.35 });
    const lo = [s * (a + 0.19), EAVES - 0.2], hi = [0, RIDGE + 0.09];
    if (s > 0) verge(b, hi, lo, { z: near, w: 0.26, tint: LIGHT }); else verge(b, lo, hi, { z: near, w: -0.0001, tint: LIGHT });
    if (s < 0) b.add('wood_painted', new Sculpt().slab(0, 0.26, -0.02, Math.hypot(hi[0] - lo[0], hi[1] - lo[1]) + 0.02, near - 0.02, near + 0.05, 0.012, 'lrtub').build(), { x: lo[0], y: lo[1], rz: -Math.atan2(hi[0] - lo[0], hi[1] - lo[1]), tint: LIGHT, grime: 0.2 });
  }
  ridge(b, [0, RIDGE + 0.12, near], [0, RIDGE + 0.12, -d], { tint, rng });
  // A turned drop where the two verges meet.
  b.add('wood_painted', turned([[0, -0.42], [0.03, -0.4], [0.05, -0.34], [0.03, -0.27], [0.055, -0.22], [0.055, 0.2], [0.03, 0.26], [0.05, 0.32], [0, 0.42]], 8), { y: RIDGE - 0.02, z: near + 0.02, tint: LIGHT, grime: 0.15 });
}
