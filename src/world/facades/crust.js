// Coats that have crumbled off a wall: plaster and the paint on it. Each is a thin plate with a broken outline, holes, and an edge
// that catches the light.
import { ShapeUtils, Vector2 } from 'three/webgpu';

const blob = (rng, x, y, r, n) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283, k = r * rng.range(0.7, 1.15); return [x + Math.cos(a) * k * 1.25, y + Math.sin(a) * k]; });

function inside([x, y], ring) {
  let odd = false;
  ring.forEach(([ax, ay], i) => { const [bx, by] = ring[(i + 1) % ring.length]; if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd; });
  return odd;
}

/** Is a rectangle completely covered by the coat? */
export const covers = ({ outline, holes }, [x0, y0, x1, y1]) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].every((p) => inside(p, outline))
  && holes.every((h) => h.every(([x, y]) => x < x0 || x > x1 || y < y0 || y > y1));

/** Chunks broken out of the edge: how many metres are gone at the place t (0..1) of the way round. Most sit at the `corners`, the upper ones
 *  above all, because that is where the water gets in. */
function chunks(rng, n, deep, corners) {
  const list = Array.from({ length: n }, () => ({ t: rng.chance(0.7) ? rng.pick(corners) + rng.range(-0.015, 0.015) : rng(), wide: rng.range(0.03, 0.1), deep: deep * rng.range(0.3, 1) }));
  return (t) => list.reduce((most, c) => { const off = Math.abs(((t - c.t + 2.5) % 1) - 0.5) / c.wide; return off < 1 ? Math.max(most, c.deep * Math.min(1, (1 - off) * 1.7) * rng.range(0.62, 1)) : most; }, 0);
}

/** What is left of a rectangular coat of plaster, and of the paint on it. `breaks`: chunks gone from the edge of each; flaws: holes.
 *  Both outlines are stars around one middle: neither can cross itself, and the paint never reaches past the plaster. */
export function crumble(rng, [x0, y0, x1, y1], { step = 0.2, breaks = 2, flakes = 4, flaws = 2, deep = Math.min(x1 - x0, y1 - y0) * 0.4 } = {}) {
  const cx = (x0 + x1) / 2 + rng.range(-0.12, 0.12) * (x1 - x0), cy = (y0 + y1) / 2 + rng.range(-0.12, 0.12) * (y1 - y0), edge = [], turns = [];
  [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]].forEach(([ax, ay, bx, by]) => {
    const n = Math.max(3, Math.round(Math.hypot(bx - ax, by - ay) / step));
    turns.push(edge.length);
    for (let k = 0; k < n; k++) edge.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
  });
  const n = edge.length, corners = [0, 1, 2, 2, 3, 3].map((i) => turns[i] / n), broken = chunks(rng, breaks, deep, corners), flaked = chunks(rng, flakes, deep * 0.8, corners), rough = Math.min(0.055, step * 0.4);
  const lost = edge.map((_, i) => broken(i / n) + rough * rng() ** 2), bare = lost.map((v, i) => v + 0.012 + flaked(i / n) + rough * 1.3 * rng());
  const ring = (gone) => edge.map(([x, y], i) => { const l = Math.hypot(x - cx, y - cy), k = Math.max(0.12, 1 - gone[i] / l); return [cx + (x - cx) * k, cy + (y - cy) * k]; });
  const coat = { outline: ring(bare), holes: [] }, under = { outline: ring(lost), holes: [] };
  for (let i = 0; i < flaws; i++) {
    const r = 0.05 + 0.24 * rng() ** 2, x = cx + rng.range(-0.42, 0.42) * (x1 - x0), y = cy + rng.range(-0.42, 0.42) * (y1 - y0), points = Math.max(6, Math.min(13, Math.round((r * 6.3) / (step * 0.7))));
    const hole = blob(rng, x, y, r, points), core = blob(rng, x, y, r * 0.6, points);
    if (!covers(coat, [x - r * 1.55, y - r * 1.25, x + r * 1.55, y + r * 1.25])) continue;
    coat.holes.push(hole);
    if (rng.chance(0.5)) under.holes.push(core);
  }
  return { under, coat };
}

const v2 = ([x, y]) => new Vector2(x, y);
const area = (ring) => ring.reduce((s, [x, y], i) => { const [a, b] = ring[(i + 1) % ring.length]; return s + x * b - a * y; }, 0);
const wound = (ring, left) => (area(ring) > 0 === left ? ring : [...ring].reverse());

/** Adds such a coat to a Sculpt: its face at depth z, its broken edges going back by `thick`. uv is metres on the wall. */
export function plate(m, { outline, holes = [] }, z, thick = 0) {
  const rings = [wound(outline, true), ...holes.map((h) => wound(h, false))], all = rings.flat();
  const ids = all.map(([x, y]) => m.vertex([x, y, z], [0, 0, 1], [x, y]));
  for (const [a, b, c] of ShapeUtils.triangulateShape(rings[0].map(v2), rings.slice(1).map((r) => r.map(v2)))) {
    const [p, q, r] = [all[a], all[b], all[c]], turn = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]);
    if (Math.abs(turn) > 1e-6) m.index.push(ids[a], ids[turn > 0 ? b : c], ids[turn > 0 ? c : b]);
  }
  if (thick) for (const ring of rings) ring.forEach(([ax, ay], i) => {
    const [bx, by] = ring[(i + 1) % ring.length], l = Math.hypot(bx - ax, by - ay) || 1;
    m.quad([ax, ay, z - thick], [bx, by, z - thick], [bx, by, z], [ax, ay, z], [(by - ay) / l, (ax - bx) / l, 0], [0, 0], [l, 0], [l, thick], [0, thick]);
  });
  return m;
}
