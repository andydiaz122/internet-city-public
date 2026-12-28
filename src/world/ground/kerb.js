// Kerbs of single granite blocks: dressed by hand, set by eye, chipped by a century of wheels, lowered at the crossing.
import { linear } from '../../geometry/colour.js';
import { DRAIN } from './drain.js';
import { CORNER, KERB, PAVING, RAMP, ROAD, drains, lowered, roadHeight, seeded } from './layout.js';
import { KIND } from './paver.js';
import { kerbLine } from './road.js';

const GREYS = ['#bec1c5', '#b5babf', '#c5c6c7', '#acb1b9', '#c7c4c0', '#b9bbbc'].map(linear);
const LENGTH = 2.4; // metres of one stone
// [out from the face, below the top, dirt]; the face leans back a little and its upper edge has been worn round.
const PROFILE = [[0, 0.215, 0.8], [0.004, 0.13, 0.5], [0.011, 0.034, 0.2], [0.016, 0.014, 0.08], [0.028, 0.003, 0.03], [0.046, 0, 0.03], [0.17, -0.001, 0.05], [0.288, 0, 0.14], [0.296, 0.005, 0.4], [KERB, 0.04, 0.85]];

/** Point on the kerb line `u` metres along: [t, s, outward t, outward s]. */
function walker(line) {
  let i = 0;
  return (u) => {
    while (i < line.length - 2 && line[i + 1].u < u) i++;
    while (i > 0 && line[i].u > u) i--;
    const a = line[i], b = line[i + 1], k = Math.max(0, Math.min(1, (u - a.u) / (b.u - a.u))), mix = (x, y) => x + (y - x) * k;
    const n = [mix(a.n[0], b.n[0]), mix(a.n[1], b.n[1])], l = Math.hypot(...n) || 1;
    return [mix(a.p[0], b.p[0]), mix(a.p[1], b.p[1]), n[0] / l, n[1] / l];
  };
}

export function layKerb(paver, armId) {
  const line = kerbLine(armId, 6), at = walker(line), end = line.at(-1).u, r = seeded('kerb-' + armId);
  const straight = line.filter((p) => p.p[1] >= CORNER - 1e-6), ending = line.filter((p) => p.p[1] <= 1e-6);
  const right = straight.filter((p) => p.p[0] > 0).at(-1).u, left = straight.find((p) => p.p[0] < 0).u; // where the straight kerbs end and the corners begin
  const toU = (side, s) => (side > 0 ? right + CORNER - s : left + s - CORNER);
  // Joints that must exist: the corners, both ends of each lowered stretch, the drains.
  const fixed = [0, right, ending[0].u, ending.at(-1).u, left, end], holes = [];
  for (const side of [1, -1]) for (const s of [RAMP.from - RAMP.flare, RAMP.from, RAMP.to, RAMP.to + RAMP.flare]) fixed.push(toU(side, s));
  for (const d of drains(armId)) { const c = toU(d.side, d.s); fixed.push(c - DRAIN.hood / 2, c + DRAIN.hood / 2); holes.push(c); }
  fixed.sort((a, b) => a - b);
  for (let i = 0; i < fixed.length - 1; i++) {
    const from = fixed[i], to = fixed[i + 1], span = to - from;
    if (span < 0.02 || holes.some((c) => c > from && c < to)) continue;
    const n = Math.max(1, Math.round(span / LENGTH)), marks = Array.from({ length: n + 1 }, (_, k) => from + (span * k) / n + (k && k < n ? r.range(-0.22, 0.22) * Math.min(1, span / n) : 0));
    const beside = (u) => holes.some((c) => Math.abs(Math.abs(c - u) - DRAIN.hood / 2) < 0.02); // an end that stays visible
    for (let k = 0; k < n; k++) block(paver, at, marks[k], marks[k + 1], r, [k === 0 && beside(from), k === n - 1 && beside(to)]);
  }
}

function block(paver, at, from, to, r, closed) {
  const gap = r.range(0.002, 0.0055), a = from + gap, b = to - gap, length = b - a, lift = r.range(-0.0035, 0.0035), lean = r.range(-0.003, 0.003), shift = r.range(-0.004, 0.004);
  const chips = Array.from({ length: r.chance(0.8) ? r.int(1, 4) : 0 }, () => ({ u: r.chance(0.35) ? r.pick([a + 0.02, b - 0.02]) : r.range(a + 0.05, b - 0.05), r: r.range(0.025, 0.09), d: r.range(0.006, 0.022) }));
  const rubbed = r.chance(0.42) ? { u: r.range(a, b), half: r.range(0.35, 1.3), much: r.range(0.9, 1.25) } : null; // somebody has parked by ear
  const stations = [a, a + 0.007, b - 0.007, b];
  const pieces = Math.max(2, Math.round(length / 0.3));
  for (let i = 1; i < pieces; i++) stations.push(a + (length * i) / pieces);
  for (const c of chips) for (const k of [-1, -0.45, 0, 0.5, 1]) stations.push(c.u + c.r * k);
  if (rubbed) stations.push(rubbed.u - rubbed.half, rubbed.u + rubbed.half);
  const us = [...new Set(stations.filter((u) => u >= a && u <= b).map((u) => +u.toFixed(4)))].sort((x, y) => x - y);
  const shade = r.range(0.79, 0.92), tint = r.pick(GREYS).map((v) => v * shade), stone = [KIND.granite, r(), r.range(0, 0.35), 0];
  const rows = us.map((u) => {
    const [t, s, nt, ns] = at(u), tip = u < a + 0.004 || u > b - 0.004 ? 0.0045 : 0; // the arris at both ends
    const top = PAVING + (RAMP.lip - PAVING) * lowered(s) + lift + lean * ((u - a) / length - 0.5) * 2;
    const rub = rubbed ? rubbed.much * Math.max(0, 1 - Math.abs(u - rubbed.u) / rubbed.half) ** 0.5 : 0;
    const chip = chips.reduce((m, c) => Math.max(m, c.d * Math.max(0, 1 - Math.abs(u - c.u) / c.r) ** 0.6), 0);
    return PROFILE.map(([out, drop, dirt], j) => {
      const hewn = j === 0 || j > 6 ? 0 : r.range(-0.0016, 0.0016), hurt = j > 1 && j < 6 ? chip * [0, 0, 0.7, 1, 1, 0.45][j] : 0;
      const foot = roadHeight(ROAD) - 0.03, y = Math.max(foot, top - drop - hurt - tip * (j > 1 && j < 9 ? 1 : 0));
      const o = Math.min(KERB, out + shift * (j < 7 ? 1 : 0) + hurt * 0.9 + hewn + (j < 5 ? tip : 0));
      return { p: [t + nt * o, y + (j > 3 && j < 8 ? hewn * 0.6 : 0), s + ns * o], uv: [u, out + (j < 5 ? 0.16 - drop : 0.16)], dirt: Math.min(1, dirt + (hurt ? -0.05 : 0) + (tip ? 0.3 : 0)), soiled: j < 5 ? rub * [0.5, 0.9, 1, 1, 0.7][j] : 0 };
    });
  });
  const middle = at((a + b) / 2)[1], plain = lowered(at(a)[1]) === lowered(at(b)[1]) ? [0, rows.length - 1] : [0, rows.length >> 2, rows.length >> 1, (rows.length * 3) >> 2, rows.length - 1];
  paver.select(middle, true);
  weld(paver, plain.map((i) => [1, 2, 5, 9].map((j) => rows[i][j])), tint, stone);
  paver.select(middle);
  weld(paver, rows, tint, stone);
  closed.forEach((shut, end) => { // the sawn end of a stone that has no neighbour
    if (!shut) return;
    const row = rows[end ? rows.length - 1 : 0], [, , nt, ns] = at(end ? b : a), way = end ? 1 : -1, n = [ns * -way, 0, nt * way];
    const ids = row.map((v) => paver.vertex(v.p, n, v.uv, [...tint, 0.5], stone));
    for (let j = 1; j < ids.length - 1; j++) paver.index.push(ids[0], ids[end ? j + 1 : j], ids[end ? j : j + 1]);
  });
}

/** Turns a grid of points into stone with rounded shading: big faces decide the direction of the normals they share. */
function weld(paver, rows, tint, stone) {
  const w = rows[0].length, normals = rows.map((row) => row.map(() => [0, 0, 0]));
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < w - 1; j++) {
    const a = rows[i][j].p, b = rows[i + 1][j].p, c = rows[i + 1][j + 1].p, d = rows[i][j + 1].p;
    const p = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], q = [d[0] - b[0], d[1] - b[1], d[2] - b[2]];
    const n = [p[2] * q[1] - p[1] * q[2], p[0] * q[2] - p[2] * q[0], p[1] * q[0] - p[0] * q[1]];
    for (const v of [normals[i][j], normals[i + 1][j], normals[i + 1][j + 1], normals[i][j + 1]]) for (let k = 0; k < 3; k++) v[k] += n[k];
  }
  const ids = rows.map((row, i) => row.map((v, j) => { const n = normals[i][j], l = Math.hypot(...n) || 1; return paver.vertex(v.p, [n[0] / l, n[1] / l, n[2] / l], v.uv, [...tint, v.dirt], [stone[0], stone[1], stone[2], v.soiled]); }));
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < w - 1; j++) paver.index.push(ids[i][j], ids[i + 1][j], ids[i + 1][j + 1], ids[i][j], ids[i + 1][j + 1], ids[i][j + 1]);
}
