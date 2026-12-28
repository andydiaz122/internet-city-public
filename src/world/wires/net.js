// Which way the wires take over the roofs. Nothing is drawn here.
//
// Every wire is a real link: it begins on the roof of the page that links and ends on the roof of the page it leads to. In between it
// hops from house to house like a telephone wire, over the street where that is shorter. Where one hangs already the next one joins it,
// so a few strong bundles come about and not a haze.
import { Vector3 } from 'three/webgpu';
import { random } from '../../geometry/random.js';
import { LOTS, SQUARE, totalHeight } from '../plan.js';

export const SAG = 0.03; // of the length of a span
export const MOST = 400; // spans there can be; whoever comes later hangs no more
const FAR = { row: 27, street: 42, square: 60 }; // metres of the longest span along a row, over a street, and over the square
const HOP = 7; // metres of detour that are better than one more pole
const TOGETHER = 0.7; // what a metre costs where a wire hangs already
const OVER = 0.62; // and what it costs over a street, where it can be seen
const YARDS = 2.2; // and behind the houses, where nobody sees it
const FREE = 0.45, DEEP = 2.6; // metres between a wire and the houses below it: along the fronts, and further back among tanks and chimneys

/** Metres by which parapets, gables and crests of a style rise above totalHeight() on the street side. */
const CREST = { castiron: 1.6, modern: 1.4, cinema: 3, tenement: 1.4, library: 1.1, temple: 3.6, painted: 0.5, brownstone: 0.5, warehouse: 0.9, limestone: 1.1 };
export const crestOf = (spec) => SQUARE.paving + totalHeight(spec) + (CREST[spec.style] ?? 1.6);

// Insulators on the arms of a pole. A wire that crosses the street hangs on an arm along the front, one that follows the row on an arm
// across it, and the two kinds take turns up the pole. A place keeps its height however many wires are added later.
const PLACES = [-0.26, 0.26, -0.56, 0.56, -0.86, 0.86], COMMON = { places: PLACES, low: 0.95, storey: 0.5, mast: false };
/** The house that gave the square its name is the exchange: most links lead there. */
const EXCHANGE = { places: [...PLACES, -1.16, 1.16, -1.46, 1.46], low: 2.1, storey: 0.62, mast: true };
export const armOf = (pole, lane) => Math.floor(lane / pole.places.length);
export const heightOf = (pole, kind, arm) => pole.low + (arm * 2 + (kind === 'over' ? 1 : 0)) * pole.storey;

/** The pole of a house: on the street side of its roof; on a corner house right at the corner. */
function poleOf(lot) {
  const { width, spec, matrix } = lot, r = random(`pole-${lot.id}`), e = matrix.elements;
  const x = spec.corner ? (spec.corner === 'left' ? 1 - width / 2 : width / 2 - 1) : r.pick([-1, 1]) * width * r.range(0.14, 0.3);
  // Arms point the same way on both sides of a street, or the wires between them would cross over each other.
  const axis = (i) => { const v = new Vector3(e[i], 0, e[i + 2]); return v.x + v.z < 0 ? v.negate() : v; };
  return { ...(spec.site === 'x' ? EXCHANGE : COMMON), lot, spec, at: new Vector3(x, 0, -0.85).applyMatrix4(matrix).setY(crestOf(spec)), axes: { over: axis(0), along: axis(8) }, back: matrix.clone().invert(), used: { over: new Set(), along: new Set() } };
}

/** Does a span hang free of every house below it? */
function clear(a, b, poles) {
  const from = new Vector3(), to = new Vector3(), length = Math.hypot(b.at.x - a.at.x, b.at.z - a.at.z);
  for (const house of poles) {
    if (house === a || house === b) continue;
    from.copy(a.at).applyMatrix4(house.back); to.copy(b.at).applyMatrix4(house.back);
    const half = house.lot.width / 2, dx = to.x - from.x, dz = to.z - from.z;
    let t0 = 0, t1 = 1;
    for (const [p, d, lo, hi] of [[from.x, dx, -half, half], [from.z, dz, -house.spec.depth, 0.6]]) {
      if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) t0 = 2; continue; }
      const u = (lo - p) / d, v = (hi - p) / d;
      t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
    }
    if (t0 >= t1) continue;
    const deep = Math.min(from.z + dz * t0, from.z + dz * t1) < -2.4 ? DEEP : FREE;
    const y = (t) => (a.at.y + a.low) * (1 - t) + (b.at.y + b.low) * t - 4 * SAG * length * t * (1 - t);
    if (Math.min(y(t0), y(t1), y((t0 + t1) / 2)) < house.at.y + deep) return false;
  }
  return true;
}

/** The arm a wire hangs on at `pole` when it leaves towards `other`. */
function kindAt(pole, other) {
  const e = pole.lot.matrix.elements, dx = other.at.x - pole.at.x, dz = other.at.z - pole.at.z;
  return Math.abs(dx * e[0] + dz * e[2]) > Math.abs(dx * e[8] + dz * e[10]) ? 'along' : 'over';
}

export function createNet(lots = LOTS) {
  let town = '', poles = new Map(), near = new Map();
  const wires = new Map(); // key -> { key, from, to, path: pole[], ends: [{pole, kind, lane}] two for every span }

  /** Poles and free spans for the houses that stand; true if a house has come or gone. */
  function survey() {
    const built = lots.filter((l) => l.spec), now = built.map((l) => l.spec.id).join(' ');
    if (now === town) return false;
    town = now;
    poles = new Map(built.map((lot) => [lot, poles.get(lot)?.spec === lot.spec ? poles.get(lot) : poleOf(lot)]));
    near = new Map([...poles.values()].map((p) => [p, []]));
    const list = [...poles.values()];
    list.forEach((a, i) => {
      for (const b of list.slice(i + 1)) {
        const long = a.at.distanceTo(b.at), corner = a.lot.side * b.lot.side === 0, across = a.lot.arm === b.lot.arm && a.lot.side !== b.lot.side && !corner;
        if (long < 5 || long > (corner ? FAR.square : across ? FAR.street : FAR.row) || !clear(a, b, list)) continue;
        const cost = long * (across ? OVER : corner || a.lot.arm === b.lot.arm ? 1 : YARDS);
        near.get(a).push({ to: b, cost }); near.get(b).push({ to: a, cost });
      }
    });
    return true;
  }

  const spans = new Map(), name = (a, b) => (a.lot.id < b.lot.id ? `${a.lot.id} ${b.lot.id}` : `${b.lot.id} ${a.lot.id}`);
  const count = (path, by) => { for (let i = 1; i < path.length; i++) spans.set(name(path[i - 1], path[i]), (spans.get(name(path[i - 1], path[i])) || 0) + by); };

  /** The cheapest way over the roofs, as poles from one end to the other. */
  function route(a, b) {
    const best = new Map([[a, { cost: 0, by: null }]]), open = new Set([a]);
    while (open.size) {
      let here = null;
      for (const p of open) if (!here || best.get(p).cost < best.get(here).cost) here = p;
      open.delete(here);
      if (here === b) { const path = []; for (let p = b; p; p = best.get(p).by) path.unshift(p); return path; }
      for (const { to, cost } of near.get(here)) {
        const total = best.get(here).cost + HOP + cost * (spans.get(name(here, to)) ? TOGETHER : 1);
        if (total < (best.get(to)?.cost ?? Infinity)) { best.set(to, { cost: total, by: here }); open.add(to); }
      }
    }
    return null;
  }

  /** An insulator at both ends of every span. As long as a wire goes straight on it keeps its place on all arms, so bundles stay in order. */
  function fasten(path) {
    const ends = [];
    for (let i = 1; i < path.length; i++) ends.push({ pole: path[i - 1], kind: kindAt(path[i - 1], path[i]) }, { pole: path[i], kind: kindAt(path[i], path[i - 1]) });
    for (let i = 0; i < ends.length;) {
      let k = i + 1;
      while (k < ends.length && (k % 2 || ends[k].kind === ends[k - 1].kind)) k++;
      const run = ends.slice(i, k);
      let lane = 0;
      while (run.some(({ pole, kind }) => pole.used[kind].has(lane))) lane++;
      for (const end of run) { end.lane = lane; end.pole.used[end.kind].add(lane); }
      i = k;
    }
    return ends;
  }
  function take(wire) { for (const { pole, kind, lane } of wire.ends) pole.used[kind].delete(lane); count(wire.path, -1); wires.delete(wire.key); }

  return {
    /** @param {[object, object][]} pairs lots of plan.js, from the page that links to the page it leads to
     *  @returns {null | {wires:Map, poles:Set}} null: everything hangs as it did */
    hang(pairs) {
      const moved = survey(), wanted = new Map(pairs.filter(([a, b]) => a !== b && a.spec && b.spec).map(([a, b]) => [`${a.id} ${b.id}`, [a, b]]));
      let changed = false, total = 0;
      for (const wire of [...wires.values()]) {
        const stands = !moved || wire.path.every((p, i) => poles.get(p.lot) === p && (!i || near.get(p).some(({ to }) => to === wire.path[i - 1])));
        if (wanted.has(wire.key) && stands) { total += wire.path.length - 1; continue; }
        take(wire);
        changed = true;
      }
      for (const [key, [from, to]] of wanted) {
        if (wires.has(key)) continue;
        const path = route(poles.get(from), poles.get(to));
        if (!path || total + path.length - 1 > MOST) continue;
        total += path.length - 1;
        count(path, 1);
        wires.set(key, { key, from, to, path, ends: fasten(path) });
        changed = true;
      }
      return changed ? { wires, poles: new Set([...wires.values()].flatMap((w) => w.path)) } : null;
    },
  };
}

/** Where a wire is tied: the groove of its insulator. */
export const tiedAt = ({ pole, kind, lane }) => pole.at.clone().addScaledVector(pole.axes[kind], pole.places[lane % pole.places.length]).add(new Vector3(0, heightOf(pole, kind, armOf(pole, lane)) + 0.17, 0));

/** The whole line of a wire: out of its house, over the insulators with a loop where it turns, and down into the other house.
 *  @returns {{points:Vector3[], spans:{from:number, to:number}[]}} spans: which of the points hang between two poles */
export function lineOf({ ends }) {
  const points = [], spans = [], roof = (end) => [end.pole.at.clone().add(new Vector3(0, -0.7, 0)), end.pole.at.clone().add(new Vector3(0, heightOf(end.pole, end.kind, armOf(end.pole, end.lane)) - 0.3, 0))].map((p) => p.addScaledVector(end.pole.axes[end.kind], 0.13));
  points.push(...roof(ends[0]));
  for (let i = 0; i < ends.length; i += 2) {
    const a = tiedAt(ends[i]), b = tiedAt(ends[i + 1]), long = a.distanceTo(b), n = Math.max(6, Math.ceil(long / 2.6));
    if (i && points.at(-1).distanceTo(a) > 0.05) points.push(points.at(-1).clone().lerp(a, 0.5).add(new Vector3(0, -0.14, 0))); // a loop from one arm to the other
    else if (i) points.pop();
    const from = points.length;
    for (let k = 0; k <= n; k++) { const t = k / n; points.push(a.clone().lerp(b, t).add(new Vector3(0, -4 * SAG * long * t * (1 - t), 0))); }
    spans.push({ from, to: points.length - 1 });
  }
  points.push(...roof(ends.at(-1)).reverse());
  return { points, spans };
}
