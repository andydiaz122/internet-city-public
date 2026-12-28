// Where the leaves have come to rest. Wind and wheels sort them: thick lines in the gutter and at the drains, heaps round
// the trees, a thin line along the houses, loose patches on the asphalt and hardly any where the tyres run.
import { ARMS, LOTS, SQUARE } from '../../plan.js';
import { placesOf } from '../../placement.js';
import { linear, mixTint } from '../../../geometry/colour.js';
import { dressAt, dressOf, turnedTo } from '../../trees/dress.js';
import { CORNER, GUTTER, PAVING, ROAD, bareHeight, drains, on, roadAt, roadHeight, seeded, settle, sidewalkHeight } from '../layout.js';

const BROWN = ['#a06a22', '#8a5524', '#6d4526', '#7a5a34', '#b08a4a'].map(linear), OCHRE = linear('#b98224');

/** The colour of one leaf that has come down from a tree in this dress: most look as they did up there, only deeper now that no light
 *  comes through them; some have faded, some were still half green, and `old` of them are brown. */
function colourOf(r, old, [ripe, spread]) {
  if (r.chance(old + 0.1)) return r.pick(BROWN);
  const [red, green, blue] = turnedTo(ripe + r.range(-1, 1) * spread - (r.chance(0.1) ? 0.22 : 0));
  return mixTint([red * 0.94, green * 0.84, blue * 0.5], OCHRE, r.chance(0.3) ? r.range(0.35, 0.8) : r.range(0, 0.15));
}

/** Smooth random hills along a line, 0..1. */
function hills(r, every) {
  const v = Array.from({ length: 64 }, () => r());
  return (x) => { const p = x / every, i = Math.floor(p), f = p - i, u = f * f * (3 - 2 * f), at = (k) => v[((k % 64) + 64) % 64]; return at(i) + (at(i + 1) - at(i)) * u; };
}

/** How thick the drift in the gutter is, 0..1, along one side of a street. Shared with the painted litter below it. */
export function drift(armId, side) {
  const r = seeded(`drift-${armId}${side}`), long = hills(r, 7.5), short = hills(r, 1.3);
  const grates = drains(armId).filter((d) => d.side === side), trees = on(armId, 'tree').filter((t) => t.side === side);
  return (s) => {
    const crown = trees.reduce((m, t) => Math.max(m, Math.exp(-(((t.s - s) / 2.6) ** 2))), 0);
    const dam = grates.reduce((m, d) => Math.max(m, Math.exp(-(((Math.abs(d.s - s) - 0.85) / 0.5) ** 2))), 0);
    const grate = grates.some((d) => Math.abs(d.s - s) < 0.5) ? 0.12 : 1;
    return grate * Math.max(0, Math.min(1, 0.1 + 0.62 * long(s) * (0.45 + 0.8 * short(s)) + 0.34 * crown + 0.5 * dam));
  };
}

function leaf(r, x, floor, z, dress, { pile = 0, steep = 0, old = 0, yaw = r.range(0, Math.PI * 2), drift = 0 } = {}) {
  const tilt = steep || r.range(0.02, 0.2) + pile * r.range(0, 0.5), way = r.range(0, Math.PI * 2);
  const pitch = steep ? steep : Math.cos(way) * tilt, roll = steep ? r.range(-0.3, 0.3) : Math.sin(way) * tilt;
  const size = r.range(0.64, 0.98), curl = r.chance(0.3) ? r.range(1.8, 3) : r.chance(0.2) ? r.range(-1, -0.2) : r.range(0.1, 1.1); // six to nine centimetres, every third one dry and rolled up
  const lift = 0.002 + (Math.abs(Math.sin(pitch)) * 0.03 + Math.abs(Math.sin(roll)) * 0.026 + Math.max(0, -curl) * 0.013) * size + pile * r() * 0.022;
  const shade = r.range(0.82, 1.12);
  return { at: [x, floor, z, yaw], pose: [pitch, roll, curl, lift], look: [size, 0, drift, 0], tint: [...colourOf(r, old, dress).map((v) => v * shade), r.chance(0.35) ? r.range(0.3, 1) : r.range(0, 0.2)] };
}

// Ginkgos let go of everything within a day or two: under some of them lies a golden carpet, others have barely begun.
const shedding = (r) => r.pick([2, 4, 6, 9, 14, 30, 62]); // leaves per square metre at the foot of the trunk

/** What the wind has carried round the corner of the kerb and along the end of the roadway: less with every step. */
function roundTheCorner(armId, side, thick) {
  const r = seeded(`leaves-corner-${armId}${side}`), ebb = hills(r, 0.8), arc = (CORNER * Math.PI) / 2, list = [];
  for (let u = 0; u < arc + ROAD - CORNER; u += 0.25) for (let n = thick * 34 * Math.exp(-u / 0.8) + 5 * ebb(u) ** 2 + r() - 0.5; n > 0; n--) {
    const d = 0.012 + (r.chance(0.8) ? Math.abs(r() + r() - 1) * 0.2 : r() * 0.6), v = u + r() * 0.25, turn = Math.min(v, arc) / CORNER;
    const t = side * (ROAD - CORNER + Math.cos(turn) * (CORNER - d) - Math.max(0, v - arc)), s = CORNER - Math.sin(turn) * (CORNER - d);
    const dip = d < GUTTER ? roadHeight(ROAD - d) - roadHeight(ROAD - GUTTER) : 0; // the gutter falls toward the kerb on every side
    list.push([t, s, leaf(r, t, roadHeight(Math.min(Math.abs(t), ROAD - GUTTER)) + dip, s, dressAt(armId, s, side), { old: 0.3, pile: thick * Math.exp(-u) })]);
  }
  return list;
}

/** Leaves of one street in its plan (t, height, s). */
export function streetLeaves(armId) {
  const blown = (s, side) => dressAt(armId, s + r.range(-6, 6), side); // the wind mixes them with those of the next tree
  const { length } = ARMS[armId], r = seeded('leaves-' + armId), list = [], trees = on(armId, 'tree').map((t) => ({ ...t, shed: shedding(r) }));
  for (const side of [1, -1]) {
    const thick = drift(armId, side), grates = drains(armId).filter((d) => d.side === side), floor = (d, s) => roadAt(ROAD - d, s, armId) + (d < 0.38 && grates.some((g) => Math.abs(g.s - s) < 0.5) ? 0.008 : 0);
    // The gutter: most leaves lie within a hand of the kerb, some lean on it, a few have strayed into the road.
    for (let s = CORNER; s < length; s += 0.25) for (let n = thick(s) * 40 + r() - 0.5; n > 0; n--) {
      const deep = thick(s), d = 0.012 + (r.chance(0.8) ? Math.abs(r() + r() - 1) * (0.14 + 0.2 * deep) : r() * 0.75), pile = d < 0.22 ? deep : 0.1, along = s + r() * 0.25;
      const steep = d < 0.045 && r.chance(0.5) ? r.range(-1.35, -0.7) : 0;
      list.push([side * (ROAD - d), along, leaf(r, side * (ROAD - d), floor(d, along), along, blown(along, side), { pile, steep, old: 0.3, yaw: steep ? (side > 0 ? -Math.PI / 2 : Math.PI / 2) + r.range(-0.5, 0.5) : undefined })]);
    }
    list.push(...roundTheCorner(armId, side, thick(CORNER)));
    // Behind the kerb and along the houses.
    for (let s = 0.6; s < length; s += 0.5) {
      for (let n = thick(s + 3) * 3.4 + r() - 0.5; n > 0; n--) { const t = 9.96 - Math.abs(r() + r() - 1) * 0.34, along = s + r() * 0.5; list.push([side * t, along, leaf(r, side * t, PAVING, along, blown(along, side), { pile: 0.25, old: 0.3 })]); }
    }
    // The sidewalk, dense under the crowns.
    const trodden = (t) => t > 7.4 && t < 9.4 && r.chance(0.5); // feet carry them off where everybody walks
    const drop = (t, s, o) => { if (t > ROAD + 0.04 && t < 9.96 && s > 0.2 && s < length && !trodden(t)) list.push([side * t, s, leaf(r, side * t, sidewalkHeight(t, s), s, blown(s, side), { old: 0.12, drift: r.chance(0.03) ? 1 : 0, ...o })]); };
    for (let n = Math.round(length * 1.9); n--;) drop(r.range(ROAD, 10), r.range(0, length));
    for (const tree of trees) if (tree.side === side) for (let n = tree.shed * 5.9; n > 0; n--) {
      const d = 1.37 * Math.sqrt(-Math.log(1 - r() * 0.999)), w = r.range(0, Math.PI * 2);
      drop(tree.t * side + Math.cos(w) * d, tree.s + Math.sin(w) * d, { pile: Math.min(0.5, tree.shed / 90) * Math.exp(-d) });
    }
  }
  // The empty lots, which nobody sweeps.
  for (const lot of LOTS) if (lot.arm === armId && lot.empty) for (let n = lot.width * 26; n > 0; n--) {
    const t = lot.side * (10.1 + 11 * r() ** 2.2), s = lot.s + r.range(-0.5, 0.5) * (lot.width - 0.3);
    list.push([t, s, leaf(r, t, bareHeight(t, s) + 0.005, s, blown(s, lot.side), { old: 0.35, pile: 0.15 })]);
  }
  // The asphalt.
  const patchS = hills(r, 4.2), patchT = hills(r, 1.9);
  for (let n = Math.round(length * 10 * 9); n--;) {
    const t = r.range(-5, 5), s = r.range(0.5, length), a = Math.abs(t);
    const wheels = 1 - 0.9 * Math.exp(-(((a - 0.8) / 0.34) ** 2)), patch = Math.max(0, patchS(s) * 0.7 + patchT(t + s * 0.8 + 40) * 0.6 - 0.62) * 2.6;
    if (r() * 9 > (0.16 + 8.6 * patch * patch + 0.7 * Math.max(0, a - 3.4)) * wheels) continue;
    list.push([t, s, leaf(r, t, roadAt(t, s, armId), s, blown(s, Math.sign(t)), { old: 0.12, drift: r.chance(0.05) ? 1 : 0 })]);
  }
  return list;
}

/** Leaves of the square in its plan (a, height, b). */
export function squareLeaves() {
  const r = seeded('leaves-square'), list = [], half = SQUARE.half - 0.3;
  const trees = placesOf('tree').filter((p) => p.arm === 'square').map((p, i) => [p.matrix.elements[12], -p.matrix.elements[14], [0.4, 1, 0.75, 0.3][i % 4], dressOf(p.matrix)]);
  const nearest = (a, b) => trees.reduce((m, t) => { const d = Math.hypot(t[0] - a, t[1] - b) + r.range(-3, 3); return d < m[0] ? [d, t[3]] : m; }, [Infinity])[1];
  const patch = hills(r, 3.6), across = hills(r, 3.1);
  // Under the trees: thick against the foot of the bed, thinner the further out.
  for (const [ta, tb, shed, dress] of trees) for (let n = 5200 * shed; n > 0; n--) {
    const w = r.range(0, Math.PI * 2), d = 1.52 + Math.abs(r() + r() - 1) ** 1.5 * 3.4, a = ta + Math.cos(w) * d * 1.05, b = tb + Math.sin(w) * d;
    if (Math.max(Math.abs(a), Math.abs(b)) < half) list.push([a, b, leaf(r, a, PAVING + settle(a, b), b, dress, { old: 0.1, pile: Math.exp(-((d - 1.5) / 0.4)) * 0.8, drift: r.chance(0.01) ? 1 : 0 })]);
  }
  for (let n = 30000; n--;) {
    const a = r.range(-half, half), b = r.range(-half, half);
    if (trees.some((t) => Math.hypot(t[0] - a, t[1] - b) < 1.5)) continue; // the bed itself
    const loose = Math.max(0, patch(a + b * 0.4 + 90) * across(b - a * 0.3 + 90) - 0.3) * 1.6, rim = Math.exp(-((half - Math.max(Math.abs(a), Math.abs(b))) / 0.45)), lee = Math.exp(-((Math.abs(Math.hypot(a, b) - 10.55) / 0.3) ** 2)) * Math.max(0, across(Math.atan2(b, a) * 9 + 60) - 0.45);
    if (r() * 12.3 > 0.25 + 11 * loose * loose + 3 * rim + 7 * lee) continue;
    list.push([a, b, leaf(r, a, PAVING + settle(a, b), b, nearest(a, b), { old: 0.14, drift: r.chance(0.03) ? 1 : 0 })]);
  }
  return list;
}
