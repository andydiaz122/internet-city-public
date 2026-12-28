// The ground of the square: small worn setts laid in rings around the tree, flat stones where people walk from door to door, a drain in the middle and
// a puddle beside it. Like the city's ground it is laid in plan: a = east, b = north, so b = -z. The setts run through below as one bed, the flat
// stones lie on it.
import { Group, Mesh } from 'three/webgpu';
import { Batch } from '../geometry/batch.js';
import { linear } from '../geometry/colour.js';
import { hash, random } from '../geometry/random.js';
import { box } from '../geometry/shapes.js';
import { KIND, Paver } from '../world/ground/paver.js';
import { area, common, without } from '../world/ground/plan2d.js';
import { paintSheets, SETTS } from '../world/ground/shaders/sheets.js';
import { Cards, v3 } from '../world/trees/cards.js';
import { puddle } from './ground/puddle.js';
import { DRAIN, GARDEN, hollow, HOUSES, PAVING, PUDDLE, relief, SQUARE, STEPS, TREE } from './plan.js';

const FLAG = ['#857d6f', '#797265', '#8c8475', '#6f695f', '#81796b', '#928a7a'].map(linear), BED = [1.0, 0.93, 0.83], UNDER = 0.012, SMALL = 1.3; // the setts of the square are this much smaller than those of the city

const lie = (a, b) => PAVING + relief(a, -b);

/** Soft hills over the plan, 0..1, for dirt, moss and colour that nobody could have painted. */
function hills(seed, size) {
  const at = (i, j) => (hash(`${seed}${i},${j}`) % 1000) / 1000, ease = (t) => t * t * (3 - 2 * t);
  return (x, z) => {
    const u = x / size, v = z / size, i = Math.floor(u), j = Math.floor(v), f = ease(u - i), g = ease(v - j);
    return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
  };
}

const NORTH = HOUSES.post.box[3]; // here Main Street is wider: the post office stands back

/** The foot of every wall and fence one can walk along: [x0, z0, x1, z1]. Grass, moss and leaves gather there. */
export const FEET = [
  [-10.5, -7, -4.75, -7], [-3.25, -7, STEPS.x - STEPS.w / 2, -7], [STEPS.x + STEPS.w / 2, -7, 10.5, -7], [10.5, -7, 10.5, -1.3], [10.5, 1.3, 10.5, 7], [3, 7, 10.5, 7], [3, 7, 3, 17], [-3, 7, -3, 17],
  [-10.5, GARDEN.box[1], GARDEN.gate.x - GARDEN.gate.w / 2, GARDEN.box[1]], [GARDEN.gate.x + GARDEN.gate.w / 2, GARDEN.box[1], -3, GARDEN.box[1]], [-10.5, 4, -10.5, 6], [-10.5, -7, -10.5, NORTH], [-16.5, NORTH, -10.5, NORTH], [-20.5, 4, -10.5, 4],
];
/** How far it is from there to the nearest foot of a wall. */
export const toWall = (x, z) => FEET.reduce((near, [x0, z0, x1, z1]) => {
  const dx = x1 - x0, dz = z1 - z0, t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)));
  return Math.min(near, Math.hypot(x - x0 - dx * t, z - z0 - dz * t));
}, 9);

// The ways people take. Points in x, z; the first ones are laid through, later ones end where they meet them.
const WAYS = [
  { wide: 1.42, line: [[0.4, 12.4], [0.3, 8.5], [0.1, 6], [-0.4, 3.4], [-1.3, 0.6], [-2.4, -2.2], [-3.4, -4.6], [-3.95, -6.94]] }, // from the lane to the bar
  { wide: 1.15, line: [[-0.2, 4.1], [1.1, 1.9], [2.35, -0.7], [3.4, -3.4], [3.95, -5.9]] }, // to the reading room
  { wide: 1.2, line: [[0.9, 2.3], [3.4, 1.25], [6.2, 0.45], [8.6, 0.06], [10.46, 0]] }, // to the set house
  { wide: 1.05, line: [[-6.7, 5.95], [-5.9, 4.6], [-4.0, 3.55], [-1.9, 3.1], [-0.4, 3.3]] }, // from the garden gate
  { wide: 1.1, line: [[-15.6, 1.5], [-12, 1.7], [-9.0, 2.6], [-6.3, 4.1]] }, // from Main Street
];

/** Smooth points along a line every `step` metres, each with the direction to its right. */
function along(line, step) {
  const at = (i) => line[Math.max(0, Math.min(line.length - 1, i))], fine = [];
  for (let i = 0; i < line.length - 1; i++) for (let k = 0; k < 16; k++) {
    const t = k / 16, [p, q, r, s] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    fine.push([0, 1].map((c) => 0.5 * (2 * q[c] + (r[c] - p[c]) * t + (2 * p[c] - 5 * q[c] + 4 * r[c] - s[c]) * t * t + (3 * q[c] - p[c] - 3 * r[c] + s[c]) * t ** 3)));
  }
  fine.push(line.at(-1));
  const out = [];
  let next = 0, gone = 0;
  for (let i = 0; i < fine.length; i++) {
    const p = fine[i], q = fine[Math.min(i + 1, fine.length - 1)], o = fine[Math.max(0, i - 1)], l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1;
    if (i) gone += Math.hypot(p[0] - o[0], p[1] - o[1]);
    if (gone < next && i < fine.length - 1) continue;
    out.push({ p, right: [-(q[1] - o[1]) / l, (q[0] - o[0]) / l] });
    next = gone + step();
  }
  return out;
}

/** 1 in the middle of a way, 0 beside it. */
const TRODDEN = WAYS.map(({ wide, line }) => ({ wide, points: along(line, () => 0.25).map(({ p }) => p) }));
export const trodden = (x, z) => TRODDEN.reduce((most, { wide, points }) => Math.max(most, Math.min(1, Math.max(0, 1.25 - Math.min(...points.map(([px, pz]) => Math.hypot(px - x, pz - z))) / (wide / 2)) * 4)), 0);

export function buildGround({ materials, engine, scene }) {
  if (engine.renderer) paintSheets(engine.renderer);
  const r = random('town ground'), setts = new Paver(), stones = new Paver(), dirt = hills('dirt', 1.7), tone = hills('tone', 3.1), moss = hills('moss', 0.9);
  const colour = (x, z) => {
    const near = Math.min(1, Math.exp(-Math.max(0, toWall(x, z)) / 0.42) * (0.4 + 0.9 * moss(x, z)) + 0.5 * Math.exp(-Math.max(0, Math.hypot(x - TREE.x, z - TREE.z) - TREE.bed) / 0.4)), wet = 1 - 0.82 * Math.max(0, Math.min(1, (2.3 - hollow(x, z)) / 0.8));
    const k = (0.9 + 0.26 * tone(x, z)) * wet, green = Math.min(0.75, near);
    return [BED[0] * k * (1 - 0.42 * green), BED[1] * k * (1 - 0.18 * green), BED[2] * k * (1 - 0.55 * green), 0.08 + 0.26 * dirt(x, z) + 0.35 * near];
  };
  const corner = (x, z, uv) => setts.vertex([x, lie(x, -z) - UNDER, -z], normal(x, z), uv, colour(x, z), [KIND.granite, 0.5, 0.3, 0]);
  rings(setts, corner);
  // The two streets have straight courses, laid across the way one walks.
  const courses = (x0, x1, z0, z1, turn) => {
    const nx = Math.round((x1 - x0) / 0.8), nz = Math.round((z1 - z0) / 0.8);
    for (let i = 0; i < nz; i++) for (let j = 0; j < nx; j++) {
      const at = (s, t) => { const x = x0 + ((x1 - x0) * (j + s)) / nx, z = z1 - ((z1 - z0) * (i + t)) / nz; return corner(x, z, turn ? [-z * SMALL, x * SMALL] : [x * SMALL, -z * SMALL]); };
      const [a, b, c, d] = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)];
      setts.index.push(a, b, c, a, c, d);
    }
  };
  courses(-3.1, 3.1, 7.2, 40, true);
  courses(-52, -10.7, -4.1, 4.1, false);
  courses(-16.6, -10.7, NORTH - 0.1, -4.1, false);
  // Flat stones along the ways.
  const crossed = [], lay = (outline, o = {}) => {
    let pieces = [area(outline) < 0 ? [...outline].reverse() : outline];
    for (const quad of crossed) pieces = pieces.flatMap((piece) => without(piece, quad));
    for (const piece of pieces) {
      if (piece.length < 3 || Math.abs(area(piece)) < 0.02) continue;
      const k = r.range(0.86, 1.12), lift = r.range(-0.0015, 0.0025), c = piece.reduce(([x, y], [a, b]) => [x + a / piece.length, y + b / piece.length], [0, 0]), wet = hollow(c[0], -c[1]) < 1.9 ? 0.4 : 1;
      stones.slab(piece, { kind: r.chance(0.7) ? KIND.limestone : KIND.granite, seed: r(), polish: r.range(0.3, 0.65), grime: r.range(0.04, 0.24), rim: r.range(0.42, 0.7), margin: 0.065, gap: 0.007, edge: 0.008, turn: r.range(0, 3), ...o, tint: r.pick(FLAG).map((v) => v * k * wet), heightAt: (a, b) => lie(a, b) + lift });
    }
  };
  for (const { wide, line } of WAYS) {
    const rows = along(line, () => r.range(0.52, 0.86)), mine = [];
    for (let i = 0; i < rows.length - 1; i++) {
      const [m, n] = [rows[i], rows[i + 1]], at = ({ p, right }, s) => [p[0] + right[0] * s, -(p[1] + right[1] * s)], half = wide / 2, split = r.range(-0.16, 0.16) * wide, out = [r.range(-0.07, 0.09), r.range(-0.07, 0.09)];
      const cuts = r.chance(0.82) ? [-half - out[0], split, half + out[1]] : [-half - out[0], half + out[1]];
      for (let c = 0; c < cuts.length - 1; c++) lay([at(m, cuts[c]), at(m, cuts[c + 1]), at(n, cuts[c + 1]), at(n, cuts[c])]);
      const hull = [at(m, -half - 0.04), at(m, half + 0.04), at(n, half + 0.04), at(n, -half - 0.04)];
      mine.push(area(hull) < 0 ? hull.reverse() : hull);
    }
    crossed.push(...mine);
  }
  // A row of flags along the fronts that get the sun, and one across the mouth of each street.
  const band = (x0, x1, z0, z1) => { for (let x = x0; x < x1 - 0.05;) { const l = Math.min(x1 - x, r.range(0.7, 1.15)), next = x1 - x - l < 0.35 ? x1 : x + l; lay([[x, -z1], [next, -z1], [next, -z0], [x, -z0]]); x = next; } };
  const across = (z0, z1, x0, x1) => { for (let z = z0; z < z1 - 0.05;) { const l = Math.min(z1 - z, r.range(0.6, 1.0)), next = z1 - z - l < 0.35 ? z1 : z + l; lay([[x0, -next], [x1, -next], [x1, -z], [x0, -z]]); z = next; } };
  band(-10.46, STEPS.x - STEPS.w / 2, -6.98, -6.36); band(STEPS.x + STEPS.w / 2, 10.46, -6.98, -6.36);
  band(-2.98, 2.98, 7.0, 7.42); across(-3.98, 3.98, -10.94, -10.5);
  const group = new Group();
  group.name = 'town ground';
  for (const [paver, material] of [[setts, 'ground_setts'], [stones, 'ground_slab']]) for (const { near } of paver.meshes(materials, material)) { near.name = `town ${material}`; group.add(near); }
  group.add(drain(materials), puddle(PAVING + relief(PUDDLE.x + 0.2, PUDDLE.z) - UNDER + 0.0085, scene), grass(materials));
  let triangles = 0;
  group.traverse((o) => { if (o.isMesh) triangles += o.geometry.index.count / 3; });
  return { group, triangles };
}

/** Courses in rings around the tree. Every few rings the stones begin to count anew, or they would grow longer and longer on the way out. */
function rings(setts, corner) {
  const course = SETTS.size / SETTS.rows / SMALL, [x0, z0, x1, z1] = SQUARE, edge = [[x0 - 0.2, -z1 - 0.2], [x1 + 0.2, -z1 - 0.2], [x1 + 0.2, -z0 + 0.2], [x0 - 0.2, -z0 + 0.2]], n = 144;
  for (let k = Math.ceil((TREE.bed - 0.15) / course); k * course < 18.4;) {
    const wide = Math.max(4, Math.round(k * 0.3)), middle = (k + wide / 2) * course, count = Math.round((2 * Math.PI * middle * SMALL) / SETTS.size) * SETTS.size; // whole pictures, so that the ring closes
    for (let part = 0; part < Math.ceil(wide / 5); part++) {
      const r0 = (k + part * 5) * course, r1 = (k + Math.min(wide, part * 5 + 5)) * course;
      for (let j = 0; j < n; j++) {
        const t = [j / n, (j + 1) / n], at = (r, s) => [TREE.x + r * Math.cos(s * 2 * Math.PI), -TREE.z + r * Math.sin(s * 2 * Math.PI)];
        const piece = common([at(r0, t[0]), at(r1, t[0]), at(r1, t[1]), at(r0, t[1])], edge);
        if (piece.length < 3) continue;
        const ids = piece.map(([a, b]) => {
          let turn = Math.atan2(b + TREE.z, a - TREE.x) / (2 * Math.PI);
          turn += Math.round((t[0] + t[1]) / 2 - turn);
          return corner(a, -b, [Math.hypot(a - TREE.x, b + TREE.z) * SMALL, turn * count]);
        });
        for (let i = 1; i < ids.length - 1; i++) setts.index.push(ids[0], ids[i], ids[i + 1]);
      }
    }
    k += wide;
  }
}

/** Which way the ground looks, from the relief. In plan: east, up, north. */
function normal(x, z) {
  const e = 0.05, dx = (relief(x + e, z) - relief(x - e, z)) / (2 * e), dz = (relief(x, z + e) - relief(x, z - e)) / (2 * e), l = Math.hypot(dx, 1, dz);
  return [-dx / l, 1 / l, dz / l];
}

/** A square grate of cast iron over a dark shaft, in a frame of granite. */
function drain(materials) {
  const b = new Batch(), y = PAVING + relief(DRAIN.x, DRAIN.z), c = b.at({ x: DRAIN.x, y, z: DRAIN.z, ry: 0.5 }), iron = { tint: [1.7, 1.5, 1.35], grime: 0.45 };
  for (const [x, z, w, d] of [[0, 0.27, 0.72, 0.15], [0, -0.27, 0.72, 0.15], [0.285, 0, 0.15, 0.39], [-0.285, 0, 0.15, 0.39]]) c.add('granite', box(w, 0.05, d, { base: true, bevel: 0.008 }), { x, y: -0.045, z, tint: [0.72, 0.7, 0.66], grime: 0.4 });
  c.add('iron', box(0.42, 0.006, 0.42), { y: -0.008, tint: [0.03, 0.03, 0.03], grime: 1 });
  for (let i = 0; i < 9; i++) c.add('iron', box(0.022, 0.03, 0.4, { bevel: 0.004 }), { x: -0.176 + i * 0.044, y: -0.008, ...iron });
  for (const z of [-0.19, 0, 0.19]) c.add('iron', box(0.4, 0.028, 0.026, { bevel: 0.004 }), { y: -0.009, z, ...iron });
  return b.build(materials, { name: 'town drain', castShadow: false });
}

/** Grass and small green in the joints where nobody walks: along the feet of the walls, round the tree, and in a corner or two. */
function grass(materials) {
  const r = random('town grass'), cards = new Cards(), grow = hills('tufts', 0.7);
  const tuft = (x, z, size) => {
    const at = v3(x, PAVING + relief(x, z) - UNDER - 0.004, z), turn = r.range(0, 6.28);
    for (let k = 0; k < 2; k++) cards.add(r.chance(0.8) ? 'grass' : 'fern', { at, up: v3(r.range(-0.4, 0.4), 1, r.range(-0.4, 0.4)), face: v3(Math.cos(turn + k * 1.5), 0.3, Math.sin(turn + k * 1.5)), size: size * r.range(0.8, 1.2), tint: [1, 1, 1], free: [0, 0.35], bend: v3(0, 1, 0), mirror: r.chance(0.5) });
  };
  for (const [x0, z0, x1, z1] of FEET) {
    const l = Math.hypot(x1 - x0, z1 - z0);
    for (let s = 0; s < l; s += 0.09) {
      const x = x0 + ((x1 - x0) * s) / l, z = z0 + ((z1 - z0) * s) / l, nx = -(z1 - z0) / l, nz = (x1 - x0) / l, side = outside(x + nx * 0.2, z + nz * 0.2) ? 1 : -1, off = 0.02 + r() ** 2 * 0.14;
      if (r.chance(Math.max(0, grow(x * 1.3, z * 1.3) - 0.5) * 1.5) && trodden(x, z) < 0.2) tuft(x + nx * side * off, z + nz * side * off, r.range(0.09, 0.2));
    }
  }
  for (let i = 0; i < 26; i++) { const a = r.range(0, 6.28), q = TREE.bed + r.range(0.0, 0.12); tuft(TREE.x + Math.cos(a) * q, TREE.z + Math.sin(a) * q, r.range(0.1, 0.2)); }
  const mesh = new Mesh(cards.build(), materials.get('foliage'));
  Object.assign(mesh, { name: 'town grass', castShadow: false, receiveShadow: true });
  return mesh;
}
/** Open ground, not a house. */
export const outside = (x, z) => (Math.abs(x) < 10.5 && Math.abs(z) < 7 && !(x < -3 && z > GARDEN.box[1])) || (Math.abs(x) < 3 && z > 0) || (Math.abs(z) < 4 && x < 0);
