// Sidewalks. Every owner looks after the pavement in front of his own house, so it changes from house to house:
// old bluestone, cast concrete of several decades, a stretch of sawn granite in front of somebody with money.
import { linear } from '../../geometry/colour.js';
import { LOTS, STREET } from '../plan.js';
import { CORNER, KERB, PAVING, RAMP, ROAD, YEAR, isBare, laidTo, on, seeded, sidewalkHeight, years } from './layout.js';
import { remember } from './laid.js';
import { KIND } from './paver.js';
import { rectangle } from './plan2d.js';

const INNER = ROAD + KERB, OUTER = STREET.half + 0.06; // a finger's width under the house fronts
const WALK = OUTER - INNER;
// One delivery for one house: its flags hardly differ. All of them are cooler than they will look, because the low sun turns grey
// into beige and a neutral stone brown, and none is far from its neighbour's: the street has one floor, not a chequerboard.
const CONCRETE = ['#a1a2a4', '#979899', '#a7a6a3', '#9c9ea0', '#919293', '#a4a29e'].map(linear); // by decade
const BLUESTONE = ['#7c8693', '#858d97', '#7f8791', '#8b9198', '#868482'].map(linear);
const GRANITE = ['#a3a5a8', '#9c9fa4', '#a8a6a3'].map(linear);
const PLATE = linear('#6f4a3e'), TACTILE = 0.62;
const MENDED = linear('#82817e'); // mortar over a stone that had gone
const PAVINGS = {
  timeline: ['bluestone', 'bluestone', 'bluestone', 'mixed', 'mixed', 'concrete'],
  localhost: ['bluestone', 'bluestone', 'mixed', 'concrete', 'bluestone'],
  com: ['concrete', 'concrete', 'concrete', 'granite'],
  org: ['concrete', 'concrete', 'concrete', 'concrete', 'granite'],
};

const vary = (tint, r, by) => { const k = r.range(1 - by, 1 + by), warm = r.range(-0.016, 0.016); return [tint[0] * k * (1 + warm), tint[1] * k, tint[2] * k * (1 - warm)]; };

/** Lines of flags between two marks on the street: [{ s0, s1, joints across }]. */
function courses(style, from, to, r) {
  const span = to - from, rows = [];
  if (style === 'concrete') {
    const n = Math.max(1, Math.round(span / 1.45));
    for (let i = 0; i < n; i++) rows.push({ s0: from + (span * i) / n, s1: from + (span * (i + 1)) / n, joints: [0, 1 / 3, 2 / 3, 1] });
    return rows;
  }
  let s = from;
  const [low, high] = style === 'granite' ? [0.86, 0.94] : [0.85, 1.55];
  while (s < to - 0.01) {
    let l = r.range(low, high);
    if (to - s - l < low * 0.7) l = to - s;
    const n = style === 'granite' ? 3 : r.pick([2, 3, 3, 4]), joints = [0];
    for (let i = 1; i < n; i++) joints.push(i / n + (style === 'granite' ? (rows.length % 2 ? 0.09 : -0.09) : r.range(-0.08, 0.08)));
    rows.push({ s0: s, s1: s + l, joints: [...joints, 1] });
    s += l;
  }
  return rows;
}

/** What one owner has bought for the pavement before his house. */
function delivery(style, r) {
  const kind = style === 'granite' ? 'granite' : style === 'concrete' ? 'concrete' : 'bluestone', tint = vary(r.pick({ granite: GRANITE, concrete: CONCRETE, bluestone: BLUESTONE }[kind]), r, 0.03);
  return { kind, tint, mixed: style === 'mixed', age: r.range(0.03, 0.12), rim: r.range(0.46, 0.62) };
}

/** Colour, age and dirt of one flag: like the others before this house, but for one in twelve that came later or from elsewhere. */
function flag(bought, r) {
  const seed = r(), odd = r.chance(1 / 12), other = odd && r.chance(bought.mixed ? 0.8 : 0.4), kind = other ? (bought.kind === 'bluestone' ? 'concrete' : 'bluestone') : bought.kind;
  if (odd && !other && r.chance(0.35)) return { kind: KIND.concrete, seed, tint: vary(MENDED, r, 0.05), grime: 0.1, rim: 0.4, polish: 0, mended: true };
  const tint = other ? r.pick(kind === 'concrete' ? CONCRETE : BLUESTONE) : bought.tint, k = odd ? r.pick([0.8, 0.86, 1.14]) : 1;
  return { kind: KIND[kind], seed, tint: vary(tint.map((v) => v * k), r, 0.035), grime: bought.age + r.range(-0.02, 0.03), rim: bought.rim, polish: kind === 'granite' ? r.range(0.3, 0.6) : kind === 'bluestone' ? r.range(0.1, 0.45) : 0, turn: kind !== 'granite' && r.chance(0.5) ? Math.PI / 2 : 0 };
}

/** Where a stone gives way: a jagged line from one side to the other. */
function crack(r, from, to) {
  const n = 7, l = Math.hypot(to[0] - from[0], to[1] - from[1]), across = [-(to[1] - from[1]) / l, (to[0] - from[0]) / l], bend = r.range(-0.12, 0.12);
  return Array.from({ length: n + 1 }, (_, i) => { const u = i / n, off = i && i < n ? bend * Math.sin(u * Math.PI) + r.range(-0.035, 0.035) : 0; return [from[0] + (to[0] - from[0]) * u + across[0] * off, from[1] + (to[1] - from[1]) * u + across[1] * off]; });
}
const nudge = (line, d) => line.map((p, i) => { const q = line[Math.min(line.length - 1, i + 1)], o = line[Math.max(0, i - 1)], l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1; return [p[0] - ((q[1] - o[1]) / l) * d, p[1] + ((q[0] - o[0]) / l) * d]; });

function broken([a0, b0, a1, b1], r) {
  const g = 0.004, x0 = a0 + g, x1 = a1 - g, y0 = b0 + g, y1 = b1 - g, w = r.range(0.0012, 0.0035);
  if (r.chance(0.45)) { // a corner has gone
    const line = crack(r, [x0, r.range(y0 + 0.35, y1 - 0.1)], [r.range(x0 + 0.35, x1 - 0.1), y0]);
    return [[[x0, y0], ...nudge(line, w).reverse()], [...nudge(line, -w), [x1, y0], [x1, y1], [x0, y1]]];
  }
  const line = crack(r, [x0, r.range(y0 + 0.3, y1 - 0.3)], [x1, r.range(y0 + 0.3, y1 - 0.3)]);
  return [[[x0, y0], [x1, y0], ...nudge(line, -w).reverse()], [...nudge(line, w), [x1, y1], [x0, y1]]];
}

export function laySidewalk(paver, armId) {
  remember(paver, armId);
  const trees = on(armId, 'tree');
  for (const side of [1, -1]) {
    const r = seeded(`flags-${armId}${side}`);
    const lots = LOTS.filter((l) => l.arm === armId && l.side === side).sort((x, y) => x.s - y.s);
    const dated = armId === 'timeline' ? years().map((y) => y.s) : [];
    const fronts = [13, ...lots.map((l) => l.s + l.width / 2)].filter((s) => !dated.some((d) => Math.abs(d - s) < 1));
    const ends = [0, RAMP.from - RAMP.flare, RAMP.to + RAMP.flare, ...fronts, laidTo(armId)];
    let style = r.pick(PAVINGS[armId]), bought = delivery(style, r);
    for (let i = 0; i < ends.length - 1; i++) {
      const from = ends[i], to = ends[i + 1], ramp = i === 1;
      if (to - from < 0.05) continue;
      if (i > 2) { if (r.chance(0.75)) style = r.pick(PAVINGS[armId]); bought = delivery(style, r); }
      // A year interrupts the paving with a course of its own.
      const marks = dated.filter((s) => s > from && s < to), stretches = [];
      let start = from;
      for (const s of marks) { stretches.push([start, s - YEAR.width / 2]); layYearCourse(paver, side, s, r); start = s + YEAR.width / 2; }
      stretches.push([start, to]);
      for (const row of stretches.flatMap(([p, q]) => (q - p > 0.05 ? courses(style, p, q, r) : []))) for (let k = 0; k < row.joints.length - 1; k++) {
        let near = INNER + WALK * row.joints[k];
        const far = INNER + WALK * row.joints[k + 1];
        if (ramp) { if (far < INNER + RAMP.depth + 0.15) continue; near = Math.max(near, INNER + RAMP.depth); }
        const [a0, a1] = side > 0 ? [near, far] : [-far, -near];
        lay(paver, [a0, row.s0, a1, row.s1], flag(bought, r), trees, side, r, isBare(armId, side, (row.s0 + row.s1) / 2) ? null : UNDER_THE_EAVES);
      }
      if (ramp) layRamp(paver, side, from, to, r);
    }
  }
}

/** Dark sawn granite, dead level, for the brass figures to lie in. */
function layYearCourse(paver, side, s, r) {
  const joints = [INNER, 7.55, 9.25, OUTER];
  for (let k = 0; k < 3; k++) {
    const [a0, a1] = side > 0 ? [joints[k], joints[k + 1]] : [-joints[k + 1], -joints[k]];
    paver.slab(rectangle(a0, s - YEAR.width / 2, a1, s + YEAR.width / 2), { y: PAVING, kind: KIND.granite, seed: r(), polish: 0.6, tint: vary(linear('#4b4e54'), r, 0.08), grime: 0.04, rim: 0.2, margin: 0.03, gap: 0.0025 });
  }
}

/** The corner stone behind the curve of the kerb, where street and square meet. */
export function layCorners(paver, armId) {
  const r = seeded('corner-' + armId), back = CORNER + KERB, flat = ROAD - CORNER;
  for (const side of [1, -1]) {
    const arc = Array.from({ length: 9 }, (_, i) => { const w = (Math.PI / 2) * (i / 8); return [side * (flat + Math.sin(w) * back), CORNER - Math.cos(w) * back]; });
    const outline = [...arc, [side * (flat + back), -KERB]];
    paver.shard(side > 0 ? outline.reverse() : outline, { y: PAVING, kind: KIND.granite, seed: r(), tint: vary(GRANITE[0], r, 0.05), grime: 0.1, rim: 0.5, polish: 0.2 });
  }
}

/** Rain drips from the cornices and awnings, and whoever washes a shop window pours the bucket out before it. */
const UNDER_THE_EAVES = (a) => 1.08 - (OUTER - Math.abs(a)) / 1.7;

function lay(paver, rect, look, trees, side, r, soiled) {
  const [a0, b0, a1, b1] = rect, a = (a0 + a1) / 2, b = (b0 + b1) / 2;
  // Roots push up the flags beside a tree.
  const tree = trees.find((t) => t.side === side && Math.abs(t.s - b) < 1.7 && Math.abs(t.t - a) < 1.6);
  const root = tree && r.chance(0.6) ? r.range(0.25, 0.74) : 0, away = tree ? [Math.sign(tree.t - a) * 0.006, Math.sign(tree.s - b) * 0.009] : [0, 0];
  const o = {
    ...look, y: PAVING + r.range(-0.0035, 0.0035) + root * 0.006, gap: look.mended ? 0.0015 : r.range(0.0036, 0.0046), margin: 0.045, soiled,
    tilt: [r.range(-0.0028, 0.0028) + away[0] * root, r.range(-0.0028, 0.0028) + away[1] * root],
  };
  if (look.mended || !r.chance(root ? 0.4 : 0.06) || a1 - a0 < 0.9 || b1 - b0 < 0.9) return paver.slab(rectangle(...rect), o);
  for (const outline of broken(rect, r)) paver.shard(outline, { ...o, y: o.y + r.range(-0.004, 0.002), tilt: [o.tilt[0] + r.range(-0.004, 0.004), o.tilt[1] + r.range(-0.004, 0.004)], grime: look.grime + 0.06, rim: 0.7 });
}

/** The lowered kerb's ramp: one cast piece in the middle and a flare on either side. */
function layRamp(paver, side, from, to, r) {
  const marks = [from, RAMP.from, RAMP.to, to], tint = vary(linear('#aaaeaf'), r, 0.06);
  for (let k = 0; k < 3; k++) {
    // The middle piece starts behind the warning plate that tells a blind walker where the road begins.
    const g = 0.004, plate = k === 1 ? TACTILE : 0, b0 = marks[k] + g, b1 = marks[k + 1] - g, across = 5, along = k === 1 ? 6 : 5;
    const rows = Array.from({ length: along + 1 }, (_, i) => {
      const s = b0 + ((b1 - b0) * i) / along;
      return Array.from({ length: across + 1 }, (_, j) => { const near = INNER + (plate ? g + plate : -0.006), t = near + ((INNER + RAMP.depth - g - near) * (side > 0 ? j : across - j)) / across; return [side * t, sidewalkHeight(t, s), s]; });
    });
    if (plate) for (let i = 0; i < 4; i++) { // cast-iron plates in a row, each with its field of domes
      const s0 = b0 + ((b1 - b0) * i) / 4 + 0.002, s1 = b0 + ((b1 - b0) * (i + 1)) / 4 - 0.002, h = r.range(-0.001, 0.001), wear = r.range(0.85, 1.1);
      const edge = [INNER - 0.004, INNER + TACTILE - 0.002], grid = [s0, s1].map((s) => (side > 0 ? edge : [...edge].reverse()).map((t) => [side * t, sidewalkHeight(t, s) + 0.002 + h, s]));
      paver.sheet(grid, { tint: PLATE.map((v) => v * wear), grime: 0.18, stone: [KIND.tactile, r(), 0.2, 0], uv: ([a, , b]) => [Math.abs(a) - INNER, b - s0], twice: true });
    }
    paver.sheet(rows, { tint: tint.map((v) => v * (k === 1 ? 1.04 : 0.95)), grime: 0.12, stone: [KIND.concrete, r(), 0, 0], twice: true });
  }
}

/** The sand the flags lie in; seen only through the joints. */
export function layBed(paver, armId, tint) {
  const length = laidTo(armId), y = PAVING - 0.011, from = RAMP.from - RAMP.flare, to = RAMP.to + RAMP.flare, behind = INNER + RAMP.depth;
  const slope = [0, 1, 2, 3, 4, 5].map((i) => (RAMP.flare * i) / 5), stations = [...slope.map((d) => from + d), ...slope.map((d) => RAMP.to + d)];
  for (const side of [1, -1]) {
    for (const [s0, s1, inner] of [[0, from, INNER - 0.02], [from, to, behind], [to, length, INNER - 0.02]]) {
      const [a0, a1] = side > 0 ? [inner, OUTER] : [-OUTER, -inner], steps = Math.max(1, Math.round((s1 - s0) / 12));
      paver.sheet(Array.from({ length: steps + 1 }, (_, i) => { const s = s0 + ((s1 - s0) * i) / steps; return [[a0, y, s], [a1, y, s]]; }), { tint });
    }
    const across = [INNER - 0.02, behind + 0.02]; // under the ramp it slopes with the stones
    paver.sheet(stations.map((s) => (side > 0 ? across : [...across].reverse()).map((t) => [side * t, sidewalkHeight(t, s) - 0.013, s])), { tint });
  }
}
