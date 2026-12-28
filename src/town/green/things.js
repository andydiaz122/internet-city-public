// What stands about on the square: the round bench under the tree, a pump that runs into a trough, eight chairs that everybody carries to where the sun
// is, a lamp, a letter box, and a bicycle somebody has leaned against the wall. Each thing that one can walk into has a footprint.
import { Matrix4 } from 'three/webgpu';
import { linear } from '../../geometry/colour.js';
import { random } from '../../geometry/random.js';
import { box, tube, turned } from '../../geometry/shapes.js';
import { fitText } from '../../materials/signs.js';
import { once } from '../../world/facades/once.js';
import { Sculpt } from '../../world/facades/sculpt.js';
import { buildFrame, buildSteering, steered } from '../../world/furniture/bicycle.js';
import { sleepingCat } from '../../world/furniture/cat.js';
import { Prefab } from '../../world/furniture/prefab.js';
import { addPlants } from '../../world/plants.js';
import { Cards, v3 } from '../../world/trees/cards.js';
import { HOUSES, PAVING, relief, TREE } from '../plan.js';
import { hangingLantern } from '../houses/things.js';

const IRON = { tint: [0.75, 0.8, 0.76], grime: 0.2 }, SILVER = [0.5, 0.57, 0.6];

/** The small table in the sun, and the chairs: where each stands and which way whoever sits on it looks (0 = south, positive = toward the east). */
const TABLE = { x: 0.75, z: -4.25 };
const CHAIRS = [
  { x: 0.12, z: -4.72, ry: 0.85, coat: 0 }, { x: 1.52, z: -4.5, ry: -0.72, coat: 1 }, { x: 0.35, z: -3.32, ry: 2.6, coat: 2 }, // round the table; the second one has been turned to the sun
  { x: -1.05, z: -3.75, ry: -0.6, coat: 3 }, // somebody wanted to be alone with the sun
  { x: 7.45, z: -4.55, ry: 0.55, coat: 2 }, { x: 8.15, z: -3.6, ry: -2.2, coat: 0 }, // two that had a longer conversation
  { x: -4.0, z: -0.25, ry: -1.85, coat: 1 }, // drawn up to the bench
  { x: -9.2, z: -5.75, ry: 0.75, coat: 3 },
];
const COATS = [['wood_painted', '#3f5a4c'], ['wood_painted', '#b9a06a'], ['wood_painted', '#8c4a36'], ['wood_painted', '#c8c0aa']];
const LAMP = { x: -2.15, z: -5.95 }, LETTERS = { x: -10.02, z: -4.72 }, TROUGH = { x: 6.05, z: -3.0, ry: -0.42 }, BICYCLE = { x: 0.3, z: -6.62 };

/** The chair of the drawing in the poster cases: four legs, two posts, a rail with three slats. Its front looks to +z. */
const chair = () => once('town chair', () => {
  const m = new Sculpt(), leg = 0.034, b = 0.012;
  m.slab(-0.205, 0.205, 0.44, 0.465, -0.19, 0.2, b, 'lrbtu');
  for (const s of [-1, 1]) {
    m.bar([s * 0.185, 0, 0.19], [s * 0.172, 0.44, 0.165], leg, leg).bar([s * 0.185, 0, -0.215], [s * 0.175, 0.45, -0.17], leg, leg).bar([s * 0.175, 0.45, -0.17], [s * 0.168, 0.92, -0.255], leg, 0.028);
    m.bar([s * 0.181, 0.2, 0.175], [s * 0.181, 0.2, -0.195], 0.018, 0.024).bar([s * 0.176, 0.41, 0.165], [s * 0.176, 0.41, -0.17], 0.018, 0.05);
  }
  m.bar([-0.175, 0.41, 0.165], [0.175, 0.41, 0.165], 0.05, 0.018).bar([-0.175, 0.41, -0.17], [0.175, 0.41, -0.17], 0.05, 0.018).bar([-0.18, 0.26, 0.18], [0.18, 0.26, 0.18], 0.024, 0.018);
  m.bar([-0.172, 0.88, -0.248], [0.172, 0.88, -0.248], 0.075, 0.02).bar([-0.174, 0.6, -0.197], [0.174, 0.6, -0.197], 0.035, 0.018);
  for (const x of [-0.085, 0, 0.085]) m.bar([x, 0.61, -0.199], [x, 0.86, -0.244], 0.03, 0.012);
  return m.build();
});

/** A ring of planks on iron feet around the bed of the tree, its back toward the trunk. */
function roundBench(b, r) {
  const parts = 10, seat = [1.22, 1.33, 1.44, 1.55], back = [[1.13, 0.62], [1.105, 0.73], [1.08, 0.84]], c = b.at({ x: TREE.x, y: PAVING, z: TREE.z, ry: 0.2 }), wood = new Sculpt(), iron = new Sculpt(), at = (q, a, y) => [Math.sin(a) * q, y, Math.cos(a) * q];
  const plank = (q0, q1, a0, a1, y0, y1) => { // one board of the ring, cut to its angle, with its edges broken
    const [p, q, s, t] = [at(q0, a0, y1), at(q1, a0, y1), at(q1, a1, y1), at(q0, a1, y1)], under = [p, q, s, t].map(([x, , z]) => [x, y0, z]), k = r.range(0.84, 1.14), long = q1 * (a1 - a0);
    wood.shade(k, k, k, r.range(0, 0.12)).quad(p, q, s, t, [0, 1, 0], [0, 0], [q1 - q0, 0], [q1 - q0, long], [0, long]);
    const out = [Math.sin((a0 + a1) / 2), 0, Math.cos((a0 + a1) / 2)];
    wood.quad(under[1], under[2], s, q, out, [0, 0], [0, long], [y1 - y0, long], [y1 - y0, 0]); wood.quad(under[3], under[0], p, t, out.map((v) => -v), [0, 0], [0, long], [y1 - y0, long], [y1 - y0, 0]);
    wood.quad(under[0], under[3], under[2], under[1], [0, -1, 0], [0, 0], [0, long], [q1 - q0, long], [q1 - q0, 0]);
    for (const [i, j, e, f, a] of [[0, 1, p, q, a0], [2, 3, s, t, a1]]) wood.quad(under[j], under[i], e, f, [(-Math.cos(a)) * (i ? -1 : 1), 0, Math.sin(a) * (i ? -1 : 1)], [0, 0], [0.1, 0], [0.1, 0.05], [0, 0.05]);
  };
  for (let i = 0; i < parts; i++) {
    const a0 = (i / parts) * 2 * Math.PI, a1 = ((i + 1) / parts) * 2 * Math.PI, gap = 0.0035;
    for (const q of seat) plank(q, q + 0.098, a0 + gap / q, a1 - gap / q, 0.425 + r.range(-0.002, 0.002), 0.462 + r.range(-0.002, 0.002));
    for (const [q, y] of back) plank(q, q + 0.028, a0 + gap / q, a1 - gap / q, y, y + 0.088);
    // Feet and backs of flat iron where two parts meet.
    const foot = (q0, y0, q1, y1, w, d) => iron.bar(at(q0, a0, y0), at(q1, a0, y1), w, d);
    foot(1.24, 0, 1.2, 0.42, 0.045, 0.014); foot(1.6, 0, 1.6, 0.42, 0.045, 0.014); foot(1.18, 0.41, 1.65, 0.41, 0.03, 0.045); foot(1.24, 0.12, 1.6, 0.12, 0.02, 0.03); foot(1.2, 0.42, 1.09, 0.95, 0.04, 0.014);
  }
  c.add('wood_varnished', wood.build(), { tint: SILVER, grime: 0.22 });
  c.add('iron', iron.build(), IRON);
}

/** The bed itself: a low ring of cut stone, dark earth, what has grown there, and roots that lift one of the stones. */
function treeBed(b, fine, r) {
  const c = b.at({ x: TREE.x, y: PAVING, z: TREE.z }), n = 11, ring = new Sculpt(), earth = new Sculpt(), rows = 5, m = 24;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * 2 * Math.PI + 0.004, a1 = ((i + 1) / n) * 2 * Math.PI - 0.004, high = 0.09 + r.range(-0.006, 0.008) + (i === 3 ? 0.03 : 0), k = r.range(0.86, 1.14), steps = 3;
    ring.shade(k, k, k, r.range(0, 0.2));
    for (let j = 0; j < steps; j++) {
      const s = [a0 + ((a1 - a0) * j) / steps, a0 + ((a1 - a0) * (j + 1)) / steps], at = (q, a, y) => [Math.sin(a) * q, y, Math.cos(a) * q], mid = (s[0] + s[1]) / 2, out = [Math.sin(mid), 0, Math.cos(mid)], l = 1.05 * (s[1] - s[0]);
      ring.quad(at(0.91, s[0], high), at(1.035, s[0], high), at(1.035, s[1], high), at(0.91, s[1], high), [0, 1, 0], [0, j * l], [0.13, j * l], [0.13, j * l + l], [0, j * l + l]);
      ring.quad(at(1.035, s[0], high), at(1.05, s[0], high - 0.015), at(1.05, s[1], high - 0.015), at(1.035, s[1], high), [out[0] * 0.7, 0.7, out[2] * 0.7], [0, 0], [0.02, 0], [0.02, l], [0, l]);
      ring.quad(at(1.05, s[0], -0.08), at(1.05, s[1], -0.08), at(1.05, s[1], high - 0.015), at(1.05, s[0], high - 0.015), out, [0, 0], [l, 0], [l, 0.15], [0, 0.15]);
      ring.quad(at(0.91, s[1], 0), at(0.91, s[0], 0), at(0.91, s[0], high), at(0.91, s[1], high), out.map((v) => -v), [0, 0], [l, 0], [l, 0.1], [0, 0.1]);
    }
  }
  c.add('granite', ring.build(), { tint: [0.92, 0.88, 0.8], grime: 0.3 });
  const ids = [], hump = Array.from({ length: (rows + 1) * m }, () => r.range(-0.014, 0.014));
  for (let k = 0; k <= rows; k++) for (let i = 0; i < m; i++) { const q = 0.95 * (k / rows), a = (i / m) * 2 * Math.PI, y = 0.055 + 0.075 * (1 - k / rows) + (k ? hump[k * m + i] : 0); ids.push(earth.vertex([Math.sin(a) * q, y, Math.cos(a) * q], [0, 1, 0], [Math.sin(a) * q, Math.cos(a) * q])); }
  for (let k = 0; k < rows; k++) for (let i = 0; i < m; i++) { const a = ids[k * m + i], d = ids[k * m + ((i + 1) % m)], e = ids[(k + 1) * m + i], f = ids[(k + 1) * m + ((i + 1) % m)]; earth.index.push(a, e, f, a, f, d); }
  c.add('soil', earth.build(), { tint: [0.95, 0.86, 0.74], grime: 0.35 });
  // Ground ivy, ferns in the shade, some asters toward the sun.
  const cards = new Cards();
  for (let i = 0; i < 95; i++) {
    const a = r.range(0, 6.283), q = 0.42 + 0.46 * Math.sqrt(r()), sunny = Math.cos(a + 0.8) > 0.35, kind = sunny && r.chance(0.42) ? 'asters' : r.chance(0.7) ? 'cover' : r.chance(0.5) ? 'fern' : 'ivy';
    const at = v3(TREE.x + Math.sin(a) * q, PAVING + 0.075, TREE.z + Math.cos(a) * q), lean = kind === 'cover' || kind === 'ivy' ? 1.1 : 0.45, turn = r.range(0, 6.283);
    for (let k = 0; k < 2; k++) cards.add(kind, { at, up: v3(Math.sin(a) * lean + r.range(-0.3, 0.3), 1, Math.cos(a) * lean + r.range(-0.3, 0.3)), face: v3(Math.sin(turn + k * 1.6), 0.5, Math.cos(turn + k * 1.6)), size: r.range(0.2, 0.32) * (kind === 'fern' ? 1.25 : 1), tint: kind === 'asters' ? [0.75, 0.5, 0.85] : [1, 1, 1], free: [0, 0.5], bend: v3(Math.sin(a) * 0.4, 0.9, Math.cos(a) * 0.4), mirror: r.chance(0.5) });
  }
  fine.add('foliage', cards.build(), {});
}

/** The outside of a stone that has stood in the wet for a hundred years: moss from the ground up, dark runs below the rim, the rim itself rubbed
 *  bare. A thin skin over the block, w x h x d half and whole as in pump(), fine enough for the stains to have an edge. */
function agedSkin(w, h, d, r) {
  const m = new Sculpt(), soft = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, e = 0.003;
  for (const [long, at, n] of [[w - 0.02, (u, y) => [u, y, d + e], [0, 0, 1]], [w, (u, y) => [-u, y, -d - e], [0, 0, -1]], [d - 0.01, (u, y) => [w + e, y, -u], [1, 0, 0]], [d - 0.01, (u, y) => [-w - e, y, u], [-1, 0, 0]]]) {
    const cols = Math.round((2 * long) / 0.05), rows = 9, moss = Array.from({ length: cols + 1 }, () => r.range(0.05, 0.17)), runs = Array.from({ length: Math.round(long * 7) }, () => [r.range(-long, long), r.range(0.018, 0.05), r.range(0.12, 0.42), r.range(0.25, 0.6)]);
    const corner = (i, j) => {
      const u = -long + (2 * long * i) / cols, y = 0.02 + ((h - 0.045) * j) / rows, green = soft(moss[i] + 0.05, moss[i] - 0.05, y) * 0.85, wet = runs.reduce((k, [x, wide, down, dark]) => k * (1 - dark * Math.exp(-(((u - x) / wide) ** 2)) * soft(h - down - 0.08, h - down + 0.05, y)), 1), rim = 1 + 0.14 * soft(h - 0.08, h - 0.03, y);
      m.shade(...[0.4, 0.5, 0.27].map((v) => (1 + (v - 1) * green) * wet * rim), 0.25 + 0.5 * green + 0.4 * (1 - wet));
      return m.vertex(at(u, y), n, [u, y]);
    };
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const q = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)]; m.index.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
  }
  return m.build();
}

/** A pump of cast iron at the head of a trough that has been cut from one stone. */
function pump(b, fine, r) {
  const c = b.at({ x: TROUGH.x, y: PAVING + relief(TROUGH.x, TROUGH.z) - 0.012, z: TROUGH.z, ry: TROUGH.ry }), m = new Sculpt(), w = 0.78, d = 0.3, h = 0.46, t = 0.085, stone = { tint: [0.62, 0.58, 0.5], grime: 0.35 };
  m.slab(-w, w, 0, h, -d, d, 0.025, 'lrb');
  for (const [x0, x1, z0, z1] of [[-w, w, d - t, d], [-w, w, -d, -d + t], [-w, -w + t, -d + t, d - t], [w - t, w, -d + t, d - t]]) m.slab(x0, x1, h - 0.02, h, z0, z1, 0.006, 't');
  m.shade(0.7).block(-w + t, w - t, h - 0.2, h - 0.01, d - t, d - t, 'b').block(-w + t, w - t, h - 0.2, h - 0.01, -d + t, -d + t, 'f').block(-w + t, -w + t, h - 0.2, h - 0.01, -d + t, d - t, 'r').block(w - t, w - t, h - 0.2, h - 0.01, -d + t, d - t, 'l');
  c.add('limestone', m.build(), stone);
  c.add('limestone', agedSkin(w, h, d, r), { ...stone, grime: 0 });
  c.add('limestone', box(0.52, 0.12, 0.6, { base: true, bevel: 0.02 }), { x: -w - 0.32, tint: [0.44, 0.43, 0.36], grime: 0.6 });
  const iron = { tint: linear('#2f4a40').map((v) => v * 0.9), grime: 0.18 }, p = c.at({ x: -w - 0.3, y: 0.12 });
  p.add('metal_painted', turned([[0.13, 0], [0.13, 0.03], [0.1, 0.05], [0.085, 0.1], [0.075, 0.14], [0.072, 0.5], [0.09, 0.52], [0.09, 0.56], [0.072, 0.58], [0.07, 0.92], [0.1, 0.94], [0.105, 0.99], [0.085, 1.03], [0.07, 1.1], [0.02, 1.15], [0.024, 1.19], [0.032, 1.22], [0.02, 1.25], [0, 1.255]], 18), iron);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI; p.add('metal_painted', box(0.012, 0.3, 0.012, { base: true }), { x: Math.sin(a) * 0.074, z: Math.cos(a) * 0.074, y: 0.17, ry: a, ...iron }); }
  p.add('metal_painted', tube([[0.05, 0.76, 0], [0.16, 0.775, 0], [0.28, 0.76, 0], [0.345, 0.7, 0], [0.35, 0.64, 0]], [0.036, 0.034, 0.031, 0.029, 0.031], { sides: 10 }), iron);
  p.add('metal_painted', new Sculpt().slab(-0.13, -0.05, 0.93, 1.06, -0.03, 0.03, 0.008, 'lrbtu').build(), iron);
  p.add('metal_painted', tube([[-0.02, 1.08, 0.03], [-0.13, 1.06, 0.03], [-0.3, 0.94, 0.03], [-0.42, 0.7, 0.03], [-0.47, 0.42, 0.03], [-0.45, 0.32, 0.03]], [0.014, 0.017, 0.015, 0.014, 0.016, 0.022], { sides: 7 }), iron);
  // Water almost to the brim, two leaves on it.
  fine.at({ x: TROUGH.x, y: PAVING + relief(TROUGH.x, TROUGH.z) - 0.012, z: TROUGH.z, ry: TROUGH.ry }).add('glazed_tile', new Sculpt().block(-w + t, w - t, h - 0.055, h - 0.055, -d + t, d - t, 't').build(), { tint: [0.014, 0.02, 0.018], grime: 0 });
  c.add('metal_painted', turned([[0, 0], [0.105, 0.002], [0.11, 0.012], [0.135, 0.25], [0.142, 0.255], [0.13, 0.255], [0.105, 0.03], [0, 0.03]], 16), { x: 0.98, z: 0.36, tint: linear('#6f7776').map((v) => v * 0.8), grime: 0.4 });
  c.add('iron', tube([[0.84, 0.25, 0.36], [0.85, 0.12, 0.45], [0.98, 0.06, 0.52], [1.11, 0.12, 0.45], [1.12, 0.25, 0.36]], 0.004, { sides: 5 }), { tint: [2, 2, 2] });
}

/** The one lamp of the square: a slender post with a lantern of four panes, high enough to light it all. */
function lamp(b, fine) {
  const c = b.at({ x: LAMP.x, y: PAVING + relief(LAMP.x, LAMP.z) - 0.015, z: LAMP.z }), iron = { tint: linear('#27332f'), grime: 0.15 };
  c.add('metal_painted', turned([[0.17, 0], [0.17, 0.05], [0.14, 0.07], [0.125, 0.12], [0.12, 0.42], [0.135, 0.44], [0.135, 0.48], [0.1, 0.52], [0.075, 0.62], [0.058, 0.8], [0.05, 0.86], [0.062, 0.88], [0.062, 0.92], [0.046, 0.95], [0.036, 3.1], [0.05, 3.12], [0.052, 3.16], [0.034, 3.2], [0.03, 3.36], [0.052, 3.4], [0.058, 3.44], [0, 3.45]], 16), iron);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI; c.add('metal_painted', box(0.018, 0.26, 0.012, { base: true, bevel: 0.004 }), { x: Math.sin(a) * 0.12, z: Math.cos(a) * 0.12, y: 0.14, ry: a, ...iron }); }
  c.add('metal_painted', tube([[-0.34, 3.02, 0], [0.34, 3.02, 0]], 0.014, { sides: 7 }), iron); // for the ladder of whoever cleans it
  for (const s of [-1, 1]) c.add('metal_painted', turned([[0, -0.02], [0.02, -0.012], [0.024, 0], [0.02, 0.012], [0, 0.02]], 8), { x: s * 0.35, y: 3.02, rz: Math.PI / 2, ...iron });
  hangingLantern(c, fine.at({ x: LAMP.x, y: PAVING + relief(LAMP.x, LAMP.z) - 0.015, z: LAMP.z }), { x: 0, y: 4.18, z: 0, drop: 0, s: 2.1, tint: [0.55, 0.6, 0.58] });
}

/** A pillar for letters, red once, faded where the sun reaches it. */
function letterBox(b, fine, ctx) {
  const c = b.at({ x: LETTERS.x, y: PAVING + relief(LETTERS.x, LETTERS.z) - 0.01, z: LETTERS.z, ry: Math.PI / 2 - 0.25 }), red = { tint: linear('#8e2f22').map((v) => v * 0.95), grime: 0.16 };
  c.add('metal_painted', turned([[0.23, 0], [0.23, 0.1], [0.205, 0.13], [0.2, 0.15], [0.2, 1.12], [0.215, 1.135], [0.215, 1.16], [0.2, 1.175], [0.2, 1.24], [0.25, 1.26], [0.255, 1.3], [0.23, 1.34], [0.14, 1.4], [0.05, 1.43], [0, 1.435]], 26), red);
  c.add('metal_painted', new Sculpt().slab(-0.12, 0.12, 1.02, 1.1, 0.17, 0.215, 0.01, 'lrtu').build(), red);
  c.add('rubber', box(0.19, 0.022, 0.01), { y: 1.055, z: 0.215, tint: [0.12, 0.12, 0.12] });
  c.add('metal_painted', new Sculpt().slab(-0.11, 0.11, 0.3, 0.86, 0.16, 0.2045, 0.012, 'lrtu').build(), red);
  c.add('brass', turned([[0, 0.01], [0.012, 0.006], [0.014, 0]], 9), { x: 0.08, y: 0.6, z: 0.205, rx: Math.PI / 2, tint: [1, 0.85, 0.5] });
  ctx.signs.add(c, { width: 0.19, height: 0.13, sharpness: 520, y: 0.93, z: 0.206, tint: [0.72, 0.72, 0.72] }, (g, W, H) => {
    g.fillStyle = '#efe6d0'; g.fillRect(0, 0, W, H); g.fillStyle = '#4a1a14';
    fitText(g, 'LETTERS', '700 {}px "Futura"', W * 0.84, H * 0.42, 0.12); g.fillText('LETTERS', W / 2, H * 0.34);
    fitText(g, 'emptied when it is quiet', '500 {}px "Futura"', W * 0.86, H * 0.2, 0.04); g.fillText('emptied when it is quiet', W / 2, H * 0.72);
  });
}

/** A round table for two cups, with one cup on it and yesterday's paper. */
function table(b) {
  const c = b.at({ x: TABLE.x, y: PAVING + relief(TABLE.x, TABLE.z) - 0.01, z: TABLE.z }), iron = { tint: linear('#2f3b37'), grime: 0.2 };
  c.add('metal_painted', turned([[0, 0.725], [0.3, 0.725], [0.31, 0.715], [0.31, 0.7], [0.3, 0.698], [0, 0.698]].reverse(), 26), { tint: linear('#5b7266').map((v) => v * 0.95), grime: 0.2 });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * 2 * Math.PI + 0.4; c.add('metal_painted', tube([[Math.sin(a) * 0.24, 0, Math.cos(a) * 0.24], [Math.sin(a) * 0.05, 0.36, Math.cos(a) * 0.05], [Math.sin(a) * 0.17, 0.7, Math.cos(a) * 0.17]], 0.011, { sides: 6 }), iron); }
  c.add('metal_painted', turned([[0.052, 0.34], [0.06, 0.352], [0.052, 0.364]], 12), iron);
  const cup = once('town cup', () => turned([[0, 0.012], [0.024, 0.012], [0.026, 0.02], [0.038, 0.05], [0.041, 0.072], [0.038, 0.072], [0.034, 0.05], [0.02, 0.02], [0, 0.018]], 14)), saucer = once('town saucer', () => turned([[0, 0.004], [0.04, 0.004], [0.07, 0.014], [0.072, 0.017], [0.04, 0.008], [0, 0.008]], 16));
  for (const [x, z] of [[-0.13, -0.05]]) {
    c.add('glazed_tile', saucer, { x, y: 0.724, z, tint: [0.62, 0.6, 0.55], grime: 0.02 }); c.add('glazed_tile', cup, { x, y: 0.728, z, tint: [0.62, 0.6, 0.55], grime: 0.02 });
    c.add('glazed_tile', turned([[0, 0.058], [0.036, 0.058]].reverse(), 12), { x, y: 0.728, z, tint: [0.05, 0.026, 0.014] });
    c.add('glazed_tile', tube([[0.038, 0.06, 0], [0.058, 0.056, 0], [0.056, 0.034, 0], [0.034, 0.032, 0]], 0.0045, { sides: 5 }), { x, y: 0.728, z, ry: 0.9, tint: [0.62, 0.6, 0.55] });
  }
  return c;
}

function newspaper(c, ctx) {
  c.add('fabric', box(0.29, 0.012, 0.21, { bevel: 0.004 }), { x: 0.1, y: 0.73, z: 0.06, ry: 0.5, tint: [0.62, 0.6, 0.54], grime: 0.05 });
  ctx.signs.add(c, { width: 0.285, height: 0.205, sharpness: 330, x: 0.1, y: 0.7375, z: 0.06, rx: -Math.PI / 2, ry: 0.5, tint: [0.66, 0.66, 0.66] }, (g, W, H) => {
    const r = random('paper');
    g.fillStyle = '#ece5d3'; g.fillRect(0, 0, W, H); g.fillStyle = '#2a2622';
    fitText(g, 'YESTERDAY', '700 {}px "Baskerville"', W * 0.86, H * 0.2, 0.06); g.fillText('YESTERDAY', W / 2, H * 0.14);
    for (let k = 0; k < 4; k++) for (let y = 0.3; y < 0.94; y += 0.045) { g.globalAlpha = 0.55; g.fillRect(W * (0.05 + k * 0.235), H * y, W * r.range(0.15, 0.2), H * 0.014); }
  });
}

function bicycle(b) {
  const c = b.at({ x: BICYCLE.x, y: PAVING + relief(BICYCLE.x, BICYCLE.z) - 0.008, z: BICYCLE.z, ry: Math.PI / 2 }).at({ rz: 0.13 }), paint = { body: linear('#6d2a22') };
  new Prefab((p) => buildFrame(p, { step: true, stand: false })).place(c, {}, paint);
  new Prefab((p) => buildSteering(p, { load: 'basket' })).place(c.at(steered(0.34)), {}, paint);
}

/** Small lamps on a wire between two points. By day they only glimmer, but they make a ceiling. */
function lampString(b, fine, [x0, y0, z0], [x1, y1, z1], sag, many) {
  const at = (t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - sag * 4 * t * (1 - t), z0 + (z1 - z0) * t], black = { tint: [0.35, 0.35, 0.35] };
  b.add('rubber', tube(Array.from({ length: 17 }, (_, i) => at(i / 16)), 0.0055, { sides: 4 }), black);
  const socket = once('town socket', () => turned([[0, -0.062], [0.014, -0.06], [0.016, -0.02], [0.006, 0], [0, 0.002]], 7)), flame = once('town bulb', () => turned([[0, -0.128], [0.016, -0.122], [0.0265, -0.1], [0.022, -0.074], [0.012, -0.058]], 8));
  for (let i = 0; i < many; i++) { const [x, y, z] = at((i + 0.5) / many); b.add('rubber', socket, { x, y, z, ...black }); fine.add('bulb', flame, { x, y, z, tint: [0.95, 0.72, 0.4] }); }
}

export function furnish(ctx) {
  const { batch: b, fine } = ctx, r = random('town things'), obstacles = [], tall = [], seats = [];
  const print = (x, z, w, d, ry = 0, top = 0) => { const p = { matrix: new Matrix4().makeRotationY(ry).setPosition(x, PAVING, z), w, d, top }; obstacles.push(p); if (top > 1.7) tall.push(p); };
  treeBed(b, fine, r);
  roundBench(b, r);
  for (let i = 0; i < 4; i++) print(TREE.x, TREE.z, 3.3, 1.38, (i * Math.PI) / 4, 0.95);
  pump(b, fine, r);
  { const c = Math.cos(TROUGH.ry), s = Math.sin(TROUGH.ry), at = (u, v) => [TROUGH.x + u * c + v * s, TROUGH.z - u * s + v * c]; print(...at(-0.28, 0), 2.15, 0.64, TROUGH.ry, 1.4); print(...at(0.98, 0.36), 0.3, 0.3, TROUGH.ry, 0.3); }
  lamp(b, fine);
  print(LAMP.x, LAMP.z, 0.34, 0.34, 0, 4.6);
  letterBox(b, fine, ctx);
  print(LETTERS.x, LETTERS.z, 0.5, 0.5, 0, 1.45);
  bicycle(b);
  print(BICYCLE.x, BICYCLE.z, 1.75, 0.56, 0, 1.05);
  newspaper(table(b), ctx);
  print(TABLE.x, TABLE.z, 0.6, 0.6, 0, 0.74);
  CHAIRS.forEach(({ x, z, ry, coat }, i) => {
    const y = PAVING + relief(x, z) - 0.008, [material, hex] = COATS[coat], k = r.range(0.85, 1.1);
    b.add(material, chair(), { x, y, z, ry, tint: linear(hex).map((v) => v * k), grime: r.range(0.12, 0.3) });
    print(x, z, 0.44, 0.48, ry, 0.93);
    seats.push({ id: `square-${i}`, table: null, kind: 'chair', x, y: y + 0.465, z, ry });
  });
  // Eight places on the round bench, looking outward.
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI + 0.3; seats.push({ id: `tree-${i}`, table: null, kind: 'bench', x: TREE.x + Math.sin(a) * 1.42, y: PAVING + 0.46, z: TREE.z + Math.cos(a) * 1.42, ry: a }); }
  // The cat of the bar has the warm end of the bench under the window.
  sleepingCat(b, ctx, r, { coat: 'ginger', x: -8.35, y: PAVING + 0.463, z: -6.64, ry: 0.2 });
  // From the corner of the bar and from the post office to the tree. (Seen from where a visitor starts, a string from the bar's other end would hang
  // exactly behind the trunk.)
  const trunk = [TREE.x, PAVING + 3.7, TREE.z - 0.42];
  lampString(b, fine, [-2.66, PAVING + 3.24, -6.86], trunk, 0.42, 11); lampString(b, fine, [-10.42, PAVING + 3.62, HOUSES.post.box[3] - 0.75], trunk, 0.34, 8);
  for (const x of [1.98, 7.68]) { addPlants(fine, { kind: 'pot', size: 0.86, plant: 'laurel', seed: `reading pot ${x < 4 ? -1 : 1}`, x, y: PAVING - 0.02, z: -6.5 }); print(x, -6.5, 0.6, 0.6, 0, 1.4); }
  addPlants(fine, { kind: 'pot', size: 0.5, plant: 'box', seed: 'bar pot 1', x: -5.24, y: PAVING + 0.33, z: -6.61 }); // it stands in the empty crate
  addPlants(fine, { kind: 'pot', size: 0.5, plant: 'mums', seed: 'bar pot 2', x: -10.05, y: PAVING - 0.02, z: -6.55 });
  for (const s of [-1, 1]) addPlants(fine, { kind: 'pot', size: 0.7, plant: 'laurel', seed: `set pot ${s}`, x: 10.12, y: PAVING - 0.02, z: s * 1.72 });
  print(-10.05, -6.55, 0.4, 0.4, 0, 0.6); for (const s of [-1, 1]) print(10.12, s * 1.72, 0.5, 0.5, 0, 1);
  return { obstacles, tall, seats };
}
