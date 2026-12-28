// Where a person can walk, how high the ground is there, and the way from one place to another.
// One grid serves the visitor's feet, "walk there" and the blue lines on the pavement, so they always agree.
import { Vector3 } from 'three/webgpu';
import { ARMS, SQUARE, STREET, open as onStreets } from './plan.js';
import { GARDENS, QUARTERS, quarterAt } from './quarters/plan.js';
import { groundHeight } from './ground/layout.js';

const CELL = 0.5;
const BODY = 0.32; // half the width of a person
const REACH = Math.max(...Object.values(ARMS).map((a) => SQUARE.half + a.length), ...Object.values(QUARTERS).flatMap((q) => q.box.map(Math.abs))) + 1;
const GATES = GARDENS.plots.map(({ gate }) => gate);
const BLOCKED = 255;
const LANE = 3.1; // half of the road that parked cars leave free
// Metres to the side that people go round something without a thought: more when they follow the street, for whoever turns
// to the houses may want to get to the very thing that stands there.
const ROUND = { street: 2, elsewhere: 0.7 };
const JAMB = 0.75; // whoever walks at the wall this near to a gate meant the gate

/** Distance from the middle of the street you are on, or null on the square and in the quarters. */
function acrossStreet(x, z) {
  if ((Math.abs(x) <= SQUARE.half && Math.abs(z) <= SQUARE.half) || quarterAt(x, z)) return null;
  return Math.abs(z) > SQUARE.half ? Math.abs(x) : Math.abs(z);
}

/** What a step costs in the city: [on foot, on a bicycle]. */
function pavement(x, z) {
  const t = acrossStreet(x, z);
  // People keep to the sidewalk and cross where the street meets the square, but nobody is forbidden to jaywalk.
  const foot = t === null ? 10 : t < STREET.road ? (edgeOfSquare(x, z) < 6 || nearQuarter(x, z) ? 12 : 26) : t > 9.2 || t < 7.2 ? 14 : 10;
  return [foot, t === null || t < LANE ? 10 : t < STREET.road ? 16 : 22]; // a bicycle belongs on the road, between the parked cars
}

/** @param {{matrix:Matrix4, w:number, d:number}[]} obstacles footprints: w along the item's x, d along its z
 *  @param {{open?:(x:number,z:number,margin:number)=>boolean, height?:(x:number,z:number)=>number, cost?:(x:number,z:number)=>[number,number],
 *    gates?:{x:number,z:number,half:number,turned?:boolean}[], half?:number, cell?:number, reach?:number}} [ground] another place than the city.
 *    cost: of a step on foot and on a bicycle, 10 is good ground; gates: openings in walls, `turned` in a wall that runs north; half: of the square from which streets lead, Infinity where there are none;
 *    cell: metres, small enough for the narrowest door; reach: how far the place goes from its middle */
export function createWays(obstacles, { open = onStreets, height = groundHeight, cost: price = pavement, gates = GATES, half = SQUARE.half, cell = CELL, reach = REACH } = {}) {
  const near = new Map(); // 4 m squares -> boxes, for the feet
  const SIDE = Math.ceil((2 * reach) / cell);
  const cost = new Uint8Array(SIDE * SIDE).fill(BLOCKED), wheels = new Uint8Array(SIDE * SIDE).fill(BLOCKED); // the same grid for somebody on a bicycle
  const column = (x) => Math.floor((x + reach) / cell);
  const middle = (i) => (i + 0.5) * cell - reach;

  for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) {
    const x = middle(i), z = middle(j);
    if (open(x, z, BODY)) [cost[j * SIDE + i], wheels[j * SIDE + i]] = price(x, z);
  }

  const bare = cost.slice(), bareWheels = wheels.slice(); // the ground with nothing on it

  /** The 4 m squares a box lies in or near. */
  function squaresOf(b, r) {
    const keys = [];
    for (let gx = Math.floor((b.x - r) / 4); gx <= Math.floor((b.x + r) / 4); gx++) for (let gz = Math.floor((b.z - r) / 4); gz <= Math.floor((b.z + r) / 4); gz++) keys.push(`${gx},${gz}`);
    return keys;
  }
  /** Puts something in everybody's way.  @returns {() => void} takes it out again: a gate that opens. Whatever else stands there stays. */
  function add({ matrix, w, d }) {
    const e = matrix.elements, scale = Math.hypot(e[0], e[2]) || 1;
    const b = { x: e[12], z: e[14], ax: e[0] / scale, az: e[2] / scale, w: w / 2, d: d / 2 };
    const r = Math.hypot(b.w, b.d) + BODY + 0.1, keys = squaresOf(b, r), covered = [];
    const covers = (other, at) => inside(other, middle(at % SIDE), middle(Math.floor(at / SIDE)), BODY + 0.04);
    for (const key of keys) {
      if (!near.has(key)) near.set(key, []);
      near.get(key).push(b);
    }
    for (let i = column(b.x - r); i <= column(b.x + r); i++) for (let j = column(b.z - r); j <= column(b.z + r); j++) {
      if (i < 0 || j < 0 || i >= SIDE || j >= SIDE) continue;
      const at = j * SIDE + i;
      if (!covers(b, at)) continue;
      covered.push(at);
      cost[at] = wheels[at] = BLOCKED;
    }
    return () => {
      for (const key of keys) near.set(key, near.get(key).filter((other) => other !== b));
      const others = new Set(keys.flatMap((key) => near.get(key)));
      for (const at of covered) if (![...others].some((other) => covers(other, at))) { cost[at] = bare[at]; wheels[at] = bareWheels[at]; }
    };
  }
  obstacles.forEach(add);

  const free = (x, z) => {
    const i = column(x), j = column(z);
    return i >= 0 && j >= 0 && i < SIDE && j < SIDE && cost[j * SIDE + i] !== BLOCKED;
  };

  /** Everywhere that somebody at `p` can get to: one flood, asked for as many places as one likes. `lost`: the free ground that is not among them. */
  function within(p) {
    const first = nearestFree(p.x, p.z), seen = new Uint8Array(SIDE * SIDE), cells = first ? [first[1] * SIDE + first[0]] : [];
    if (first) seen[cells[0]] = 1;
    for (const n of cells) for (const m of [n - 1, n + 1, n - SIDE, n + SIDE]) if (m >= 0 && m < seen.length && !seen[m] && cost[m] !== BLOCKED) { seen[m] = 1; cells.push(m); }
    return { reaches: (x, z) => seen[column(z) * SIDE + column(x)] === 1, lost: () => [...cost.keys()].filter((n) => cost[n] !== BLOCKED && !seen[n]).map((n) => new Vector3(middle(n % SIDE), 0, middle((n / SIDE) | 0))) };
  }

  /** Moves a point out of whatever it stands in. Changes and returns `p`. */
  function pushOut(p) {
    for (const b of near.get(`${Math.floor(p.x / 4)},${Math.floor(p.z / 4)}`) || []) {
      const dx = p.x - b.x, dz = p.z - b.z;
      const u = dx * b.ax + dz * b.az, v = -dx * b.az + dz * b.ax; // in the box's own directions
      const overU = b.w + BODY - Math.abs(u), overV = b.d + BODY - Math.abs(v);
      if (overU <= 0 || overV <= 0) continue;
      if (overU < overV) { const m = Math.sign(u || 1) * overU; p.x += m * b.ax; p.z += m * b.az; }
      else { const m = Math.sign(v || 1) * overV; p.x -= m * b.az; p.z += m * b.ax; }
    }
    return p;
  }

  /** What somebody at `p` who goes in the direction (dx, dz), length 1, would walk into within `ahead` metres and can easily walk round.
   *  @returns {{shift:number, before:number}|null} shift: metres to the right, or negative to the left, that lead past it; before: how far away it is */
  function round(p, dx, dz, ahead) {
    const gate = throughGate(gates, p, dx, dz, ahead);
    if (gate) return gate;
    const things = new Set([0, ahead].flatMap((reach) => near.get(`${Math.floor((p.x + dx * reach) / 4)},${Math.floor((p.z + dz * reach) / 4)}`) || []));
    // Seen from here: from where to where, and how far right of the way its middle lies.
    const seen = [...things].map((b) => {
      const x = b.x - p.x, z = b.z - p.z, forward = x * dx + z * dz, along = Math.abs(b.ax * dx + b.az * dz), across = Math.abs(b.az * dx - b.ax * dz);
      const deep = (b.w + BODY) * along + (b.d + BODY) * across;
      return { from: forward - deep, to: forward + deep, right: z * dx - x * dz, wide: (b.w + BODY) * across + (b.d + BODY) * along };
    }).filter((s) => s.to > 0).sort((a, b) => a.from - b.from);
    const first = seen.find((s) => s.from < ahead && Math.abs(s.right) < s.wide);
    if (!first) return null;
    const follows = Math.abs(Math.abs(p.z) > half ? dz : Math.abs(p.x) > half ? dx : 0) > 0.8, most = follows ? ROUND.street : ROUND.elsewhere;
    const before = Math.max(0, first.from);
    const past = (hand) => { // hand: 1 right, -1 left
      let side = 0;
      for (let next = first; next; next = seen.find((s) => s.from < first.to && s.to > before && Math.abs(s.right - side) < s.wide)) side = next.right + hand * (next.wide + 0.01); // what stands beside it as well
      const free = [before, (before + first.to) / 2, first.to].every((on) => open(p.x + dx * on - dz * side, p.z + dz * on + dx * side, BODY));
      return free && Math.abs(side) < most ? side : Infinity;
    };
    const [right, left] = [past(1), past(-1)], shift = Math.abs(right) < Math.abs(left) ? right : left;
    return Number.isFinite(shift) ? { shift, before } : null;
  }

  function nearestFree(x, z, within = 6) {
    if (free(x, z)) return [column(x), column(z)];
    for (let r = 1; r <= within / cell; r++) {
      let best = null, bestD = Infinity;
      for (let a = -r; a <= r; a++) for (const [i, j] of [[a, -r], [a, r], [-r, a], [r, a]]) {
        const ci = column(x) + i, cj = column(z) + j;
        if (ci < 0 || cj < 0 || ci >= SIDE || cj >= SIDE || cost[cj * SIDE + ci] === BLOCKED) continue;
        const d = (middle(ci) - x) ** 2 + (middle(cj) - z) ** 2;
        if (d < bestD) { bestD = d; best = [ci, cj]; }
      }
      if (best) return best;
    }
    return null;
  }

  /** Mean cost of going straight from a to b, or Infinity when something is in the way. */
  function straight(ax, az, bx, bz, grid = cost) {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (cell * 0.5)));
    let sum = 0;
    for (let k = 0; k <= n; k++) {
      const i = column(ax + ((bx - ax) * k) / n), j = column(az + ((bz - az) * k) / n);
      const c = i >= 0 && j >= 0 && i < SIDE && j < SIDE ? grid[j * SIDE + i] : BLOCKED;
      if (c === BLOCKED) return Infinity;
      sum += c;
    }
    return sum / (n + 1);
  }

  /** The way from `from` to `to` as a short list of corners (first = start), or null. */
  function path(from, to, { riding = false } = {}) {
    const grid = riding ? wheels : cost, ground = ([x, z]) => grid[column(z) * SIDE + column(x)];
    const a = nearestFree(from.x, from.z), b = nearestFree(to.x, to.z);
    if (!a || !b) return null;
    const cells = search(grid, SIDE, a, b);
    if (!cells) return null;
    // Pull the string tight wherever the direct way is not worse than the found one.
    const points = cells.map(([i, j]) => [middle(i), middle(j)]);
    const line = [points[0]];
    let at = 0;
    while (at < points.length - 1) {
      let next = at + 1, walked = 0, best = next;
      for (let k = at + 1; k < points.length && k - at < 160; k++) {
        walked += (Math.hypot(points[k][0] - points[k - 1][0], points[k][1] - points[k - 1][1]) * (ground(points[k - 1]) + ground(points[k]))) / 2;
        const direct = Math.hypot(points[k][0] - points[at][0], points[k][1] - points[at][1]) * straight(...points[at], ...points[k], grid);
        if (direct <= walked * 1.03) best = k;
      }
      next = best;
      line.push(points[next]);
      at = next;
    }
    if (free(to.x, to.z)) line[line.length - 1] = [to.x, to.z];
    return line.map(([x, z]) => new Vector3(x, height(x, z), z));
  }
  /** The closest spot to `p` where a person can stand, or null. */
  function nearest(p) {
    if (free(p.x, p.z)) return p;
    const spot = nearestFree(p.x, p.z);
    return spot && new Vector3(middle(spot[0]), height(middle(spot[0]), middle(spot[1])), middle(spot[1]));
  }

  return { path, nearest, free, within, pushOut, round, add, height, open: (x, z) => open(x, z, BODY), clear: (a, b) => straight(a.x, a.z, b.x, b.z) < Infinity };
}

function inside(b, x, z, margin) {
  const dx = x - b.x, dz = z - b.z;
  return Math.abs(dx * b.ax + dz * b.az) < b.w + margin && Math.abs(-dx * b.az + dz * b.ax) < b.d + margin;
}
/** The same answer as `round` for somebody who is about to walk into the wall beside a gate or a door: how far aside the opening is. */
function throughGate(gates, p, dx, dz, ahead) {
  for (const { x, z, half, turned = false } of gates) {
    const [toward, aside] = turned ? [dx, dz] : [dz, dx];
    if (Math.abs(toward) < 0.75) continue;
    const before = (turned ? x - p.x : z - p.z) / toward, off = (turned ? p.z - z : p.x - x) + aside * before, room = half - BODY - 0.08;
    if (before < -0.5 || before > ahead + 0.6 || Math.abs(off) <= room || Math.abs(off) > half + JAMB) continue;
    return { shift: (off - Math.sign(off) * room) * Math.sign(turned ? -toward : toward), before: Math.max(0, before - 1) };
  }
  return null;
}
const edgeOfSquare = (x, z) => Math.max(Math.abs(x), Math.abs(z)) - SQUARE.half;
/** The last metres before a gate, where the roadway belongs to people on foot. */
const nearQuarter = (x, z) => Object.values(ARMS).some((a) => a.quarter && x * a.dir.x + z * a.dir.z > SQUARE.half + a.length - 8);

// What a search remembers about every cell, kept between searches so that none has to be made or wiped: `mark` says whose notes they are.
const notes = new Map(); // cells along one side of a grid -> what is remembered about grids of that size
const notesFor = (SIDE) => { if (!notes.has(SIDE)) notes.set(SIDE, { price: new Float32Array(SIDE * SIDE), came: new Int32Array(SIDE * SIDE), mark: new Uint32Array(SIDE * SIDE) }); return notes.get(SIDE); };
let searches = 0;

/** A* over the grid, eight directions, no squeezing through corners. */
function search(cost, SIDE, [ai, aj], [bi, bj]) {
  const { price, came, mark } = notesFor(SIDE);
  const start = aj * SIDE + ai, goal = bj * SIDE + bi, open = 2 * ++searches, closed = open + 1;
  const heap = { keys: [], cells: [] };
  const guess = (i, j) => { const dx = Math.abs(i - bi), dy = Math.abs(j - bj); return 10 * (Math.max(dx, dy) + 0.414 * Math.min(dx, dy)); };
  price[start] = 0; came[start] = -1; mark[start] = open;
  push(heap, 0, start);
  while (heap.cells.length) {
    const n = pop(heap);
    if (n === goal) {
      const out = [];
      for (let at = goal; at >= 0; at = came[at]) out.push([at % SIDE, (at / SIDE) | 0]);
      return out.reverse();
    }
    if (mark[n] === closed) continue;
    mark[n] = closed;
    const i = n % SIDE, j = (n / SIDE) | 0;
    for (let y = Math.max(0, j - 1); y <= Math.min(SIDE - 1, j + 1); y++) for (let x = Math.max(0, i - 1); x <= Math.min(SIDE - 1, i + 1); x++) {
      const m = y * SIDE + x, askew = x !== i && y !== j;
      if (cost[m] === BLOCKED || mark[m] === closed) continue;
      if (askew && (cost[j * SIDE + x] === BLOCKED || cost[y * SIDE + i] === BLOCKED)) continue;
      const d = price[n] + ((cost[n] + cost[m]) / 2) * (askew ? 1.414 : 1);
      if (mark[m] === open && d >= price[m]) continue;
      price[m] = d; came[m] = n; mark[m] = open;
      push(heap, d + guess(x, y), m);
    }
  }
  return null;
}

/** The smallest key comes out first. */
function push({ keys, cells }, key, cell) {
  let i = keys.length;
  for (; i > 0;) { const p = (i - 1) >> 1; if (keys[p] <= key) break; keys[i] = keys[p]; cells[i] = cells[p]; i = p; }
  keys[i] = key; cells[i] = cell;
}
function pop({ keys, cells }) {
  const top = cells[0], key = keys.pop(), cell = cells.pop(), n = keys.length;
  if (!n) return top;
  let i = 0;
  for (;;) {
    let c = 2 * i + 1;
    if (c >= n) break;
    if (c + 1 < n && keys[c + 1] < keys[c]) c++;
    if (keys[c] >= key) break;
    keys[i] = keys[c]; cells[i] = cells[c]; i = c;
  }
  keys[i] = key; cells[i] = cell;
  return top;
}
