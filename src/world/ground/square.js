// X Square: a compass rose of light and dark stone in the middle, a ring with the names of the four streets, an avenue of
// large slabs toward each of them, and between those a field of setts laid in arcs. The setts run through underneath as one
// bed twelve millimetres lower, so no two layers ever share a height.
import { linear } from '../../geometry/colour.js';
import { SQUARE } from '../plan.js';
import { INLAYS } from './shaders/atlas.js';
import { KERB, PAVING, ROAD, seeded, settle } from './layout.js';
import { remember } from './laid.js';
import { KIND } from './paver.js';
import { area, leftOf, polar, rectangle, turned, without } from './plan2d.js';

const HALF = SQUARE.half, QUARTER = Math.PI / 2;
const STAR = { hub: 0.8, notch: 1.9, tip: 8, small: 5.2, waist: 0.3 };
const RINGS = { field: 8.35, dark: 8.72, names: 10, edge: 10.34, slot: 10.46 };
const AVENUE = 2.7, BAND = 0.46, FRAME = 19.6;
const LIGHT = ['#cfd0cd', '#c4c6c5', '#d6d6d1', '#bcbebd'].map(linear), DARK = ['#3a3d42', '#33363c', '#42444a', '#2e3136'].map(linear);
const FIELD = ['#7d8894', '#6f7b88', '#8a929b', '#768089', '#848a90'].map(linear), RED = ['#7d4a40', '#6e4139', '#8a564a'].map(linear), PALE = ['#b9a79b', '#ad9d93', '#c2b1a6'].map(linear);
const SLAB = ['#a7abaf', '#9a9fa6', '#b2b3b3', '#a19f9b'].map(linear), FLAG = ['#8b929a', '#7f8894', '#97999a', '#878683', '#76808c'].map(linear);

const ground = (a, b) => PAVING + settle(a, b);

function layer(paver, r) {
  return (outline, colours, o = {}) => {
    if (outline.length < 3 || Math.abs(area(outline)) < 0.004) return;
    const shade = r.range(0.87, 1.12), lift = r.range(-0.0012, 0.0012), tint = r.pick(colours).map((v) => v * shade), draw = o.shard ? 'shard' : 'slab';
    paver[draw](outline, { kind: KIND.granite, seed: r(), polish: r.range(0.2, 0.6), grime: r.range(0.02, 0.2), rim: r.range(0.36, 0.62), margin: 0.055, gap: 0.0025, edge: 0.003, ...o, tint, heightAt: (a, b) => ground(a, b) + lift });
  };
}

/** Cuts a convex outline into courses across the direction `angle`, `depth` metres each, starting `from` metres out. */
function coursesOf(outline, angle, from, depth) {
  const d = polar(1, angle), n = [-d[1], d[0]], out = [], reach = outline.map((p) => p[0] * d[0] + p[1] * d[1]), end = Math.max(...reach);
  const line = (x) => [[d[0] * x, d[1] * x], [d[0] * x + n[0], d[1] * x + n[1]]];
  for (let x = Math.max(from, Math.min(...reach) - 0.01); x < end; x += depth) {
    const next = end - x - depth < depth * 0.45 ? end + 1 : x + depth, [p, q] = line(x), [s, t] = line(next);
    out.push(leftOf(leftOf(outline, q, p), s, t));
    if (next > end) break;
  }
  return out;
}

function layRose(lay) {
  const { hub, notch, tip, small, waist } = STAR, o = [0, 0];
  lay(Array.from({ length: 8 }, (_, i) => polar(hub, (i * Math.PI) / 4)), DARK, { polish: 0.8, rim: 0.2 });
  for (let k = 0; k < 4; k++) {
    const axis = k * QUARTER;
    for (const hand of [1, -1]) { // each point is cut lengthwise: one half in the light, the other always in the shade
      const T = polar(tip, axis), N = polar(notch, axis + (hand * Math.PI) / 4), S = polar(small, axis + (hand * Math.PI) / 4);
      const E = [N[0] + (T[0] - N[0]) * waist, N[1] + (T[1] - N[1]) * waist], hubEdge = [polar(hub, axis), polar(hub, axis + (hand * Math.PI) / 4)];
      const ccw = (list) => (hand > 0 ? list : [...list].reverse());
      const point = ccw([o, T, N]), minor = ccw([N, E, S]);
      const trimmed = hand > 0 ? leftOf(point, hubEdge[1], hubEdge[0]) : leftOf(point, hubEdge[0], hubEdge[1]);
      for (const piece of coursesOf(trimmed, axis, 0, 0.92)) lay(piece, hand > 0 ? DARK : LIGHT, hand > 0 ? { polish: 0.65 } : { kind: KIND.limestone, polish: 0.35 });
      for (const piece of coursesOf(minor, axis + (hand * Math.PI) / 4, 0, 0.78)) lay(piece, hand > 0 ? RED : PALE, { polish: 0.45 });
      // The field between the points: rings of slabs, trimmed where the star begins.
      const radii = [1.9, 2.9, 3.9, 4.95, 6.05, 7.2, RINGS.field];
      for (let i = 0; i < radii.length - 1; i++) {
        const n = 3, last = i === radii.length - 2; // every ring has its corners at the same angles, so they meet without a gap
        for (let j = 0; j < n; j++) {
          const a0 = axis + (hand * (Math.PI / 4) * j) / n, a1 = axis + (hand * (Math.PI / 4) * (j + 1)) / n;
          const outer = Array.from({ length: last ? 5 : 2 }, (_, k, m = last ? 4 : 1) => polar(radii[i + 1], a0 + ((a1 - a0) * k) / m));
          const slab = ccw([polar(radii[i], a0), ...outer, polar(radii[i], a1)]);
          for (const rest of without(slab, point)) for (const piece of without(rest, minor)) lay(piece, FIELD, { kind: KIND.bluestone, polish: 0.3 });
        }
      }
    }
  }
}

/** A ring of stones between two radii; every stone gets `chords` straight cuts on its long sides. */
function layRing(lay, r0, r1, count, colours, o = {}, chords = 2) {
  for (let i = 0; i < count; i++) {
    const from = (i / count) * Math.PI * 2 + (o.shift || 0), step = (Math.PI * 2) / count, gap = 0.0028;
    const side = (r, pad) => Array.from({ length: chords + 1 }, (_, k) => polar(r, from + pad / r + (step - (2 * pad) / r) * (k / chords)));
    lay([...side(r1 - gap, gap), ...side(r0 + gap, gap).reverse()], colours, { ...o, shard: true });
  }
}

/** Large slabs from the ring to the edge of the square; turned into place for every street. */
function layAvenue(lay, r, quarter) {
  const place = (outline) => turned(outline, quarter * QUARTER), start = (a) => Math.sqrt(RINGS.slot ** 2 - a * a) + 0.004, end = HALF - KERB;
  const column = (a0, a1, colours, length, o) => {
    const arc = Array.from({ length: 5 }, (_, i) => { const a = a0 + 0.0025 + ((a1 - a0 - 0.005) * i) / 4; return [a, start(a)]; });
    const n = Math.round((end - RINGS.slot) / length), first = Math.max(arc[0][1], arc[4][1]) + length * r.range(0.45, 1);
    lay(place([...arc, [a1 - 0.0025, first - 0.0025], [a0 + 0.0025, first - 0.0025]]), colours, { ...o, shard: true });
    for (let b = first, k = 0; b < end - 0.02 && k < n + 2; k++) { const next = end - b - length < length * 0.5 ? end : b + length * r.range(0.86, 1.14); lay(place(rectangle(a0, b, a1, next)), colours, o); b = next; }
  };
  const w = (2 * AVENUE) / 4;
  for (let i = 0; i < 4; i++) column(-AVENUE + i * w, -AVENUE + (i + 1) * w, SLAB, 1.75, { polish: 0.4 });
  for (const s of [1, -1]) { const [a0, a1] = s > 0 ? [AVENUE, AVENUE + BAND] : [-AVENUE - BAND, -AVENUE]; column(a0, a1, LIGHT, 1.15, { kind: KIND.limestone, polish: 0.3 }); }
}

/** Light bands from the ring to the corners, and the frame of flags in front of the houses. */
function layFrame(lay, r, quarter) {
  const place = (outline) => turned(outline, quarter * QUARTER), wide = AVENUE + BAND;
  for (let x = RINGS.slot + 0.01; x < 27.2; x += 0.9) lay(leftOf(leftOf(place(turned(rectangle(x, -0.22, Math.min(x + 0.9, 27.6), 0.22), Math.PI / 4)), ...cornerCut(quarter, 0)), ...cornerCut(quarter, 1)), LIGHT, { kind: KIND.limestone, polish: 0.3 });
  for (const s of [1, -1]) {
    const from = wide, to = FRAME, n = 14;
    for (let i = 0; i < n; i++) { const a0 = from + ((to - from) * i) / n, a1 = from + ((to - from) * (i + 1)) / n; lay(place(s > 0 ? rectangle(a0, FRAME - BAND, a1, FRAME) : rectangle(-a1, FRAME - BAND, -a0, FRAME)), LIGHT, { kind: KIND.limestone, polish: 0.3 }); }
  }
  // Flags in three courses along this side; the corners belong to the next side round.
  const rows = [FRAME, FRAME + 1.08, FRAME + 2.2, HALF];
  for (let k = 0; k < 3; k++) for (const [from, to] of [[-FRAME, -wide], [wide, HALF]]) {
    let a = from;
    while (a < to - 0.01) {
      let l = r.range(0.95, 1.75);
      if (to - a - l < 0.7) l = to - a;
      const last = k === 2 ? HALF : rows[k + 1], street = Math.min(Math.abs(a), Math.abs(a + l)) < ROAD + KERB - 0.05;
      const o = { kind: r.chance(0.68) ? KIND.bluestone : KIND.granite, polish: r.range(0, 0.4), rim: r.range(0.3, 0.5), turn: r.chance(0.5) ? Math.PI / 2 : 0 };
      if (street && k === 2) { // the kerb of the roadway begins 30 cm earlier
        const cut = Math.sign(a + l / 2) * (ROAD + KERB), lo = a, hi = a + l;
        if (cut > lo + 0.05 && cut < hi - 0.05) { lay(place(rectangle(lo, rows[k], cut, cut > 0 ? HALF - KERB : HALF)), FLAG, o); lay(place(rectangle(cut, rows[k], hi, cut > 0 ? HALF : HALF - KERB)), FLAG, o); } else lay(place(rectangle(lo, rows[k], hi, HALF - KERB)), FLAG, o);
      } else lay(place(rectangle(a, rows[k], a + l, last)), FLAG, o);
      a += l;
    }
  }
}
/** The two inner edges of the frame at one corner, as cutting lines with the square on their left. */
function cornerCut(quarter, which) {
  const e = FRAME - BAND;
  return turned(which ? [[e, -30], [e, 30]] : [[30, e], [-30, e]], quarter * QUARTER);
}

/** The drain that runs round the rose: a finger-wide slot between two dark rings, bridged every half metre. */
function laySlot(stones) {
  const { edge, slot: outer } = RINGS, middle = (edge + outer) / 2, n = 112; // the same corners as the ring of stones inside it
  const dark = { tint: DARK[1], stone: [KIND.granite, 0.4, 0.5, 0], grime: 0.12 }, black = { ...dark, tint: [0.004, 0.004, 0.004] };
  const ring = (r0, r1, y, o) => stones.sheet(Array.from({ length: n + 1 }, (_, i) => { const w = (-i / n) * Math.PI * 2; return [r1, r0].map((r) => { const [a, b] = polar(r, w); return [a, ground(a, b) + y, b]; }); }), o);
  ring(middle - 0.022, middle + 0.022, -0.003, black); // hardly wider than the opening: from far away two layers this close would mix
  ring(outer - 0.005, outer + 0.007, -0.005, black);
  ring(edge, middle - 0.011, 0, dark);
  ring(middle + 0.011, outer, 0, dark);
  for (let i = 0; i < 130; i++) { const w = (i / 130) * Math.PI * 2, half = 0.004; stones.slab([polar(middle - 0.012, w - half), polar(middle + 0.012, w - half), polar(middle + 0.012, w + half), polar(middle - 0.012, w + half)], { heightAt: ground, ...dark, kind: KIND.granite, margin: 0, gap: 0, depth: 0 }); }
}

/** Everything of the square into its layers. */
export function laySquare({ stones, setts, brass }) {
  const r = seeded('square'), lay = layer(stones, r), n = 24;
  remember(stones);
  layRose(lay);
  layRing(lay, RINGS.field, RINGS.dark, 48, DARK, { polish: 0.6 });
  layRing(lay, RINGS.dark, RINGS.names, 44, LIGHT, { kind: KIND.limestone, polish: 0.4, shift: Math.PI / 44 });
  layRing(lay, RINGS.names, RINGS.edge, 56, DARK, { polish: 0.6 });
  for (let q = 0; q < 4; q++) { layAvenue(lay, r, q); layFrame(lay, r, q); }
  laySlot(stones);
  const bed = HALF - 0.06; // stops short of the kerbs, whose worn edge leans back
  setts.sheet(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => { const a = -bed + (2 * bed * j) / n, b = -bed + (2 * bed * i) / n; return [a, ground(a, b) - 0.012, b]; })), { uv: ([a, , b]) => [a, b], tint: [1, 1, 1] });
  [0, 1, 2, 3].forEach((i) => { const c = INLAYS.name(i); brass.bend(c, (RINGS.dark + RINGS.names) / 2, i * QUARTER, 0.56 * c.aspect, 0.56, { heightAt: ground, y: 0.0022, outside: i === 2 }); }); // as on a map: the southern name stands with its head to the north
  brass.lay(INLAYS.mark, 0, 0, 1.12, 1.12, { heightAt: ground, y: 0.0022 });
}
