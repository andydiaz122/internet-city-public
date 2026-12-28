// The asphalt itself and the strip of setts that carries the rain to the drains.
import { ARM_IDS, CORNER, GUTTER, KERB, PAVING, RAMP, ROAD, asphaltHeight, drains, laidTo, lowered, risen, roadHeight } from './layout.js';
import { DRAIN } from './drain.js';
import { ROAD_MAP } from './roadMap.js';

const COLUMNS = [-1, -0.86, -0.66, -0.34, 0, 0.34, 0.66, 0.86, 1];

export function layAsphalt(paver, armId) {
  const length = laidTo(armId), edge = GUTTER - 0.008, half = ROAD - edge, r = CORNER - edge, street = ARM_IDS.indexOf(armId); // laps over the setts a little
  const width = (s) => (s >= CORNER ? half : half - r + Math.sqrt(Math.max(0, r * r - (CORNER - s) ** 2)));
  const stations = Array.from({ length: 9 }, (_, i) => CORNER - Math.cos((Math.PI / 16) * i) * r); // the same steps as the kerb takes round the corner
  for (let s = CORNER + 3; s < length; s += risen(armId, s + 1) > 0 ? 0.4 : 3) stations.push(s); // short steps where the road comes up to a quarter
  stations.push(length);
  paver.sheet(stations.map((s) => COLUMNS.map((k) => { const t = k * width(s); return [t, asphaltHeight(t, s, armId), s]; })), { uv: ([t, , s]) => [t, s + street * ROAD_MAP.apart] });
}

/** Dark mortar behind and under the kerb: what you see through its joints. The drains have a hollow there instead. */
export function layKerbCore(paver, armId) {
  for (const run of pastDrains(armId, DRAIN.hood / 2)) {
    paver.sheet(run.map(({ p, n }) => {
      const dip = Math.max(...[-0.8, -0.4, 0, 0.4, 0.8].map((d) => lowered(p[1] + d))), top = PAVING + (RAMP.lip - PAVING) * dip - 0.03; // deepest nearby, so no chord cuts through a ramp
      return [[KERB + 0.01, top], [0.024, top], [0.024, -0.08]].map(([out, y]) => [p[0] + n[0] * out, y, p[1] + n[1] * out]);
    }), { tint: [0.03, 0.027, 0.023], grime: 0.6 });
  }
}

/** The line of the kerb's face, once around the end of the roadway, seen from the road:
 *  a list of { p: [t, s], n: outward, u: metres along, s: position on the street or null at the end }. */
export function kerbLine(armId, step = 0.75) {
  const length = laidTo(armId), line = [];
  const add = (t, s, n) => { const last = line.at(-1), u = last ? last.u + Math.hypot(t - last.p[0], s - last.p[1]) : 0; if (!last || u - last.u > 1e-6) line.push({ p: [t, s], n, u }); };
  const straight = Math.round((length - CORNER) / step), flat = ROAD - CORNER;
  for (let i = 0; i <= straight; i++) add(ROAD, length - ((length - CORNER) * i) / straight, [1, 0]);
  for (let i = 1; i <= 8; i++) { const a = (Math.PI / 2) * (i / 8); add(flat + Math.cos(a) * CORNER, CORNER - Math.sin(a) * CORNER, [Math.cos(a), -Math.sin(a)]); }
  for (let i = 1; i <= 10; i++) add(flat - (2 * flat * i) / 10, 0, [0, -1]);
  for (let i = 1; i <= 8; i++) { const a = (Math.PI / 2) * (i / 8); add(-flat - Math.sin(a) * CORNER, CORNER - Math.cos(a) * CORNER, [-Math.sin(a), -Math.cos(a)]); }
  for (let i = 1; i <= straight; i++) add(-ROAD, CORNER + ((length - CORNER) * i) / straight, [-1, 0]);
  return line;
}

/** The same line in pieces, with a gap at every drain that reaches `half` metres to both sides of its middle. */
function pastDrains(armId, half) {
  const line = kerbLine(armId), gaps = drains(armId).map((d) => ({ side: d.side, from: d.s - half, to: d.s + half })), runs = [[]];
  const straight = ({ p }) => Math.abs(p[0]) > ROAD - 1e-6;
  line.forEach((at, i) => {
    const { p, n, u } = at, next = line[i + 1], mine = straight(at) ? gaps.filter((g) => g.side === Math.sign(p[0])) : [];
    if (!mine.some((g) => p[1] > g.from && p[1] < g.to)) runs.at(-1).push(at);
    if (!next || !straight(next)) return;
    const way = Math.sign(next.p[1] - p[1]), edges = mine.flatMap((g) => [{ s: g.from, ends: way > 0 }, { s: g.to, ends: way < 0 }]);
    for (const { s, ends } of edges.filter((e) => (e.s - p[1]) * way > 0 && (next.p[1] - e.s) * way >= 0).sort((a, b) => (a.s - b.s) * way)) {
      const here = { p: [p[0], s], n, u: u + Math.abs(s - p[1]) };
      if (ends) runs.at(-1).push(here); else runs.push([here]);
    }
  });
  return runs.filter((run) => run.length > 1);
}

export function layGutter(paver, armId) {
  for (const run of pastDrains(armId, DRAIN.length / 2)) {
    paver.sheet(run.map(({ p, n, u }) => [-0.03, GUTTER / 2, GUTTER].map((out) => { // from under the kerb, which comes first because the line runs toward the square on the right
      const asphalt = asphaltHeight(p[0] - n[0] * GUTTER, p[1] - n[1] * GUTTER, armId); // follows the crown where the road ends
      return [p[0] - n[0] * out, asphalt - 0.002 + (roadHeight(ROAD - out) - roadHeight(ROAD - GUTTER)) * (1 - risen(armId, p[1])) - 0.001 * Math.sin(u * 0.9), p[1] - n[1] * out, out, u];
    })), { uv: ([, , , x, y]) => [x, y], tint: [0.92, 0.92, 0.92], grimeAt: ([, , , x]) => 0.18 + 0.4 * (1 - x / GUTTER) ** 2 });
  }
}
