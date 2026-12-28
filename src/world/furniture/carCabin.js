// The upper half of a car: posts and roof, real window openings with glass and seals, and the dark interior behind them.
import { box, tube } from '../../geometry/shapes.js';
import { linear } from '../../geometry/colour.js';
import { BLACK, TRIM } from './carBody.js';
import { pair } from './prefab.js';
import { cutSkins } from './shell.js';
import { along, dense, lay, lerp, patch, pillow, ribbon, sheet, soften, spread, trace, unit } from './sheet.js';

const LINING = linear('#3a362f'), SEAT = linear('#2f3133'), DASH = linear('#232220');
const CORNER = Math.PI / 4;

export function buildCabin(b, shape) {
  const { cabin, o } = shape, skins = cutSkins(cabin);
  const paint = (g, place = {}) => b.add('car_paint', g, { slot: 'body', ...place });
  const both = pair(b);
  const inside = { fine: 0.7, inward: true, lift: -0.022 };

  const windows = o.windows.map((w) => ({ ...w, outline: (margin) => opening(cabin, w, margin) }));
  const holes = windows.map((w) => w.outline(0));
  const side = skins.side({ holes, fine: 0.3 });
  both('car_paint', side, { slot: 'body' });
  both('rubber', skins.side({ holes, ...inside }), { tint: LINING });
  windows.forEach((w, i) => {
    glaze(both, cabin.side, holes[i], w.hide, true);
    if (i) { // black post between two windows
      const a = windows[i - 1].rear, z = w.front, lo = o.sillY - 0.012, hi = (q) => cabin.edgeY(q) - 0.024;
      both('rubber', patch(cabin.side, dense([[z - 0.012, lo], [a + 0.012, lo], [a + 0.012, hi(a)], [z - 0.012, hi(z)]], 0.1),
        { flip: true, lift: 0.005 }), { tint: BLACK }); // clear of the coarser triangles of the painted side
    }
  });

  // Windscreen and rear window, cut out of the front and back of the same dome.
  for (const end of [1, -1]) {
    const at = cabin.screen(end), g = end > 0 ? o.screen : o.rearGlass, skin = end > 0 ? skins.front : skins.back;
    const half = (y) => cabin.post(end * CORNER)(y).x - g.margin, ys = spread(g.low, g.high, 4);
    const pane = [...ys.map((y) => [half(y), y]), ...[...ys].reverse().map((y) => [-half(y), y])];
    const hole = dense(soften(pane, pane.map((_, i) => ([0, 4, 5, 9].includes(i) ? 0.05 : 0)), 3), 0.18);
    paint(skin({ holes: [hole], fine: 0.24 }));
    b.add('rubber', skin({ holes: [hole], ...inside }), { tint: LINING });
    glaze((m, geometry, place) => b.add(m, geometry, place), at, hole, g.hide, end < 0);
    if (end < 0 && o.wiper) wiper(b, at, [0.02, g.low - 0.012], [[0.03, g.low + 0.02], [-0.36, g.low + 0.045]], -1);
    if (end > 0) for (const [pivot, blade] of [[[-0.16, g.low - 0.016], [[-0.1, g.low + 0.012], [-0.6, g.low + 0.03]]],
      [[0.36, g.low - 0.016], [[0.44, g.low + 0.014], [-0.03, g.low + 0.036]]]]) wiper(b, at, pivot, blade, 1);
  }

  const roof = skins.roof([0.82, 0.68, 0.45, 0.2, 0.001]);
  paint(roof);
  b.add('rubber', skins.lining(0.026, [0.68, 0.001]), { tint: linear('#6b6558') });
  roofTrim(b, shape, roof);
  waist(both, shape);
  interior(b, shape);
  return { windows, side };
}

/** The corner where the glasshouse stands on the body. A rubber strip lies in it, from the windscreen round to the tail. */
function waist(both, { body, cabin }) {
  const meet = (t) => {
    let lo = 0, hi = cabin.rowOf(0.5);
    for (let i = 0; i < 20; i++) { const w = (lo + hi) / 2,
      p = cabin.byAngle(t, w); if (p[1] < body.top(p[0], p[2])) lo = w; else hi = w; } return cabin.byAngle(t, lo);
  };
  const back = [0.86, 0.76, 0.6, 0.3, 0], path = [...[0.8, 0.5, 0.2, -0.2, -0.45, -0.64, -0.77, -0.86].map(cabin.alongAngle), -CORNER,
    ...back.map((k) => -cabin.acrossAngle(k, -1))].map(meet);
  const up = path.map((_, i) => {
    const a = path[Math.max(0, i - 1)], c = path[Math.min(path.length - 1, i + 1)], dx = c[0] - a[0], dz = c[2] - a[2], l = Math.hypot(dx, dz);
    return unit([-dz / l, 1, dx / l]);
  });
  both('rubber', ribbon(path, up, 0.023, { lift: 0.0065 }), { tint: BLACK });
}

/** Outline of a side window. front/rear are z positions, or 'post' to follow the slanted post. margin > 0 makes it smaller. */
function opening(cabin, { front, rear, sill }, margin) {
  const lo = sill + margin, hi = (z) => cabin.edgeY(z) - 0.034 - margin;
  const edge = (where, t, s) => (where === 'post' ? (y) => cabin.post(t)(y).z - s * (0.052 + margin) : (y) => where - s * margin);
  const zf = edge(front, CORNER, 1), zr = edge(rear, -CORNER, -1);
  const topF = hi(zf(1.2)), topR = hi(zr(1.2)), F = spread(lo, topF, 4), R = spread(lo, topR, 4);
  const path = [...F.map((y) => [zf(y), y]), ...[...R].reverse().map((y) => [zr(y), y])];
  return dense(soften(path, path.map((_, i) => ([0, 4, 5, 9].includes(i) ? 0.035 : 0)), 3), 0.2);
}

function glaze(add, skin, hole, hide, flip) {
  add('car_glass', patch(skin, hole, { fine: 0.34, flip, lift: -0.007 }), { tint: [0.012, 0.017, 0.015], grime: hide });
  const [path, up] = trace(skin, hole, flip ? -1 : 1);
  add('rubber', ribbon(path, up, 0.019, { closed: true, lift: 0.003 }), { tint: BLACK });
}

function wiper(b, skin, pivot, [from, to], side) {
  const lift = (p, d) => { const [[q], [n]] = trace(skin, [p], side); return along(q, n, d); };
  b.add('rubber', tube([lift(from, 0.009), lift([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], 0.008), lift(to, 0.009)], 0.0055, { sides: 4 }),
    { tint: BLACK });
  b.add('rubber', tube([lift(pivot, 0.016), lift([lerp(pivot[0], (from[0] + to[0]) / 2, 0.5), (pivot[1] + from[1]) / 2 + 0.01], 0.024),
    lift([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], 0.014)], [0.009, 0.007, 0.005], { sides: 4 }), { tint: TRIM });
}

function roofTrim(b, { cabin, o }, roof) {
  const line = (x) => spread(o.glass.front[1] - (o.rails ? 0.07 : 0.015), o.glass.rear[1] + (o.rails ? 0.1 : 0.03),
    o.rails ? 9 : 16).map((z) => roofPoint(cabin, x, z)), above = [0, 1, 0];
  for (const s of [1, -1]) {
    const path = line(s * 0.5);
    if (!o.rails) {
      const [laid] = lay([path, path.map(() => above)], roof);
      b.add('rubber', ribbon(laid, laid.map(() => [s * 0.2, 0.98, 0]), 0.014, { lift: 0.0055 }), { tint: BLACK });
      continue;
    }
    const rail = path.map(([x, y, z], i) => [x, y + (i && i < 9 ? 0.052 : 0.008), z]);
    b.add('chrome', tube(rail, 0.012, { sides: 4 }), { tint: [0.36, 0.35, 0.34], grime: 0.5 });
    for (const i of [3, 6]) b.add('rubber', box(0.024, 0.05, 0.07, { base: true }), { x: path[i][0], y: path[i][1], z: path[i][2], tint: BLACK });
  }
  const foot = roofPoint(cabin, 0, o.antenna);
  b.add('rubber', tube([foot, [0, foot[1] + 0.02, foot[2] - 0.012]], [0.014, 0.008], { sides: 7 }), { tint: BLACK });
  b.add('rubber', tube([[0, foot[1] + 0.018, foot[2] - 0.01], [0, foot[1] + 0.3, foot[2] - 0.17]], 0.0024, { sides: 4 }), { tint: BLACK });
}
/** Height of the roof over x, z: the ring through that point, found by halving. */
function roofPoint(cabin, x, z) {
  let lo = cabin.edge, hi = Math.PI / 2 - 1e-3;
  const outside = (w) => {
    const p = cabin.byAngle(0, w), k = Math.abs(x) / p[0];
    const f = cabin.byAngle(Math.PI / 2, w)[2], r = cabin.byAngle(-Math.PI / 2, w)[2];
    return k ** 5 + Math.abs((z - (f + r) / 2) / ((f - r) / 2)) ** 5 > 1;
  };
  for (let i = 0; i < 22; i++) { const w = (lo + hi) / 2; if (outside(w)) hi = w; else lo = w; }
  const f = cabin.byAngle(Math.PI / 2, lo)[2], r = cabin.byAngle(-Math.PI / 2, lo)[2],
    k = Math.max(-1, Math.min(1, (z - (f + r) / 2) / ((f - r) / 2)));
  return [x, cabin.byAngle(cabin.alongAngle(k), lo)[1], z];
}

function interior(b, { cabin, o }) {
  const dark = (g, place, tint = DASH) => b.add('rubber', g, { ...place, tint });
  const rear = o.rear + 0.22, front = o.cowl + 0.04, middle = (front + rear) / 2, long = front - rear, X = o.A - 0.1;
  dark(box(X * 2, 0.02, long - 0.3), { y: 0.34, z: middle }, linear('#23211f'));
  for (const s of [1, -1]) dark(box(0.03, 0.46, long - 0.36, { base: true }), { x: s * X, y: 0.33, z: middle - 0.03 }, LINING);
  dark(box(1.4, 0.46, 0.03, { base: true }), { y: 0.33, z: front - 0.04 });
  dark(box(1.26, 0.46, 0.03, { base: true }), { y: 0.33, z: rear }, LINING);
  // Dashboard with a hood over the dials, and the wheel on the road side.
  const within = (z) => Math.min(X, cabin.baseX(z) - 0.035); // narrower where the posts come in
  const dash = [[front - 0.3, 0.6], [front - 0.37, 0.72], [front - 0.36, 0.8], [front - 0.27, 0.86], [front - 0.12, 0.872], [front, 0.86]];
  dark(sheet((k, i) => { const [z, y] = dash[i]; return [-k * within(z), y, z]; }, [-1, 0, 1], dash.map((_, i) => i), { normal: (k, i) => {
    const p = dash[Math.max(0, i - 1)], q = dash[Math.min(dash.length - 1, i + 1)]; return unit([0, q[0] - p[0], p[1] - q[1]]);
  } }));
  dark(pillow(0.36, 0.09, 0.2, { e: 0.6, around: 8, plain: true }), { x: -0.36, y: 0.88, z: front - 0.27 });
  const wheel = b.at({ x: -0.36, y: 0.875, z: front - 0.46, rx: -0.42 });
  const rim = spread(0, Math.PI * 2, 12).slice(0, -1).map((t) => [Math.sin(t) * 0.18, Math.cos(t) * 0.18, 0]);
  wheel.add('rubber', tube(rim, 0.0135, { sides: 4, closed: true }), { tint: BLACK });
  wheel.add('rubber', box(0.33, 0.035, 0.02, { bevel: 0.006 }), { tint: BLACK });
  wheel.add('rubber', pillow(0.13, 0.1, 0.05, { around: 8, plain: true }), { tint: DASH });
  // Seats.
  const seat = (x, z, w, recline = 0.24) => {
    const c = b.at({ x, y: 0.36, z });
    c.add('fabric', pillow(w, 0.17, 0.52, { e: 0.4, around: 8, plain: true }), { y: 0.14, tint: SEAT, rx: -0.08 });
    const up = c.at({ y: 0.2, z: -0.24, rx: -recline });
    up.add('fabric', pillow(w * 0.96, 0.62, 0.15, { e: 0.55, around: 10, plain: w > 1 }), { y: 0.3, tint: SEAT });
    return up;
  };
  for (const s of [1, -1]) {
    const up = seat(s * 0.36, o.seats[0], 0.5);
    up.add('fabric', pillow(0.29, 0.175, 0.11, { e: 0.72, around: 10 }), { y: 0.715, z: 0.005, tint: SEAT });
    for (const k of [-0.05, 0.05]) up.add('chrome', box(0.01, 0.12, 0.01), { x: k, y: 0.62, tint: [0.6, 0.6, 0.6], grime: 0.4 });
  }
  const bench = seat(0, o.seats[1], 1.24, 0.3);
  for (const s of [1, -1]) bench.add('fabric', pillow(0.3, 0.15, 0.1, { e: 0.72, around: 10, plain: true }), { x: s * 0.32, y: 0.622, tint: SEAT });
  if (o.shelf) dark(sheet((k, z) => [k * (within(z) - 0.04), 0.872, z], [-1, 0, 1], [o.shelf + 0.2, o.shelf + 0.05, o.shelf - 0.1, o.shelf - 0.18]),
    {}, linear('#2f2c28'));
  dark(box(0.22, 0.05, 0.02, { bevel: 0.008 }), { y: 1.27, z: o.glass.front[1] - 0.06 });
}
