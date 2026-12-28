// The painted lower half of a car: flanks with wheel arches, nose with lamps and grille, tail, bonnet, bumpers.
import { box, tube, turned } from '../../geometry/shapes.js';
import { linear } from '../../geometry/colour.js';
import { pair } from './prefab.js';
import { wheelHouse } from './wheels.js';
import { bead, clamp, dense, lay, lerp, lines, patch, sheet, shutLine, smooth, soften, spread, strip, trace, unit } from './sheet.js';

const WALL = 0.975; // share of the plan at which the wall turns into the shoulder
const LIP = 0.012; // how far the edge of a wheel arch stands out
export const BLACK = linear('#151514');
export const TRIM = linear('#232321');
export const LAMP_RED = linear('#8e1210'), AMBER = linear('#b8560c');

export function buildBody(b, shape) {
  const { body, o } = shape, [fa, ra] = o.axles, r = body.arch, wy = o.wheel.y;
  const paint = (g, place = {}) => b.add('car_paint', g, { slot: 'body', ...place });
  const both = pair(b);
  const T = (u) => body.over(u, WALL)[1];

  // Flanks, wheel to wheel. Three rows sit close together at the crease, so it catches the light as a line.
  const rows = (u) => {
    const c = body.crease(u), low = Math.max(wy, body.archAt(u)), t = T(u);
    return [low, lerp(low, c - 0.009, 0.5), c - 0.009, c, c + 0.009, lerp(c + 0.009, t, 0.5), t];
  };
  const arcs = (a) => spread(0, Math.PI, 10).map((t) => a + Math.cos(t) * r);
  const door = spread(ra + r, fa - r, 5), flank = lines(arcs(fa), arcs(ra), door, [o.cowl]);
  const skinNormal = (row) => (u, v) => body.normal(u, row(u)[v]);
  const side = sheet((u, v) => body.skin(u, rows(u)[v]), [...flank].reverse(), [0, 1, 2, 3, 4, 5, 6], { normal: skinNormal(rows) });
  // The sill, its lower corners rounded off.
  const turn = 0.045, away = (u) => Math.min(turn, u - ra - r, fa - r - u), sill = (u) => {
    const y = 0.185 + turn - Math.sqrt(Math.max(0, turn ** 2 - (turn - away(u)) ** 2)); return [y, y + 0.04, wy];
  };
  const sills = lines(door, [ra + r + 0.012, ra + r + turn, fa - r - turn, fa - r - 0.012]);
  const foot = sheet((u, v) => body.skin(u, sill(u)[v]), [...sills].reverse(), [0, 1, 2], { normal: skinNormal(sill) });

  o.axles.forEach((a, i) => {
    archLip(both, body, { a, r, y: wy, s: i ? -1 : 1 });
    wheelHouse(both, (t) => { const p = body.wall(a + Math.cos(t) * r, wy + Math.sin(t) * r); return [p[0] + LIP, p[1], p[2]]; },
      { a, y: wy, r, steps: 14 });
  });
  // The sill has thickness where it meets the wheels.
  for (const [z, s] of [[fa - r, 1], [ra + r, -1]]) both('car_paint',
    sheet((q, y) => { const p = body.skin(z, y); return [p[0] + LIP * smooth(0.225, wy, y) - q * 0.09, y, p[2] + s * 0.001]; },
    s > 0 ? [1, 0] : [0, 1], [0.231, wy]), { slot: 'body', grime: 0.3 });

  // Bonnet: straight across between the wheels, then forward to the line where the nose turns down.
  const qs = [0, 0.15, 0.3, body.middle, ...spread(0, 1, 5).slice(1).map((s) => body.middle + s)];
  const columns = [...qs.slice(1).reverse().map((q) => -q), ...qs], ids = columns.map((_, i) => i);
  const rim = columns.map((q) => { const p = body.over(body.uOf(q, 1), WALL); return [q < 0 ? -p[0] : p[0], p[1], p[2]]; });
  const zj = fa + r, wide = rim.at(-1)[0], cowl = o.cowl;
  const ridge = (x, z) => o.ridge * smooth(0.52, 0.45, Math.abs(x)) * smooth(cowl, cowl + 0.3, z) * smooth(1.76, 1.35, z);
  const deck = (x, z) => body.top(x, z) + ridge(x, z);
  const deckNormal = (_, __, [x, , z]) => {
    const e = 2e-3; return unit([-(deck(x + e, z) - deck(x - e, z)) / (2 * e), 1, -(deck(x, z + e) - deck(x, z - e)) / (2 * e)]);
  };
  paint(sheet((i, v) => { const [x, y, z] = rim[i], at = lerp(zj, z, v); return [x, v === 1 ? y : deck(x, at), at]; }, ids, [0, 0.3, 0.6, 0.85, 1],
    { flip: true, normal: (i, v, p) => (v === 1 ? unit(deckNormal(0, 0, [p[0] * 0.995, 0, p[2] - 0.006])) : deckNormal(i, v, p)) }));
  const rimX = (z) => body.over(z, WALL)[0];
  paint(sheet((i, z) => { const x = (rim[i][0] / wide) * rimX(z); return [x, deck(x, z), z]; }, ids, flank.filter((z) => z >= cowl).reverse(),
    { normal: deckNormal }));
  const hood = soften([[0.655, cowl + 0.02], [0.66, 1.3], [0.6, 1.735], [-0.6, 1.735], [-0.66, 1.3], [-0.655, cowl + 0.02]],
    [0, 0.3, 0.12, 0.12, 0.3, 0], 5);
  const hoodPath = dense(hood, 0.09, false).map(([x, z]) => [x, deck(x, z), z]);
  b.add('seam', shutLine(hoodPath, hoodPath.map((p) => deckNormal(0, 0, p)), 0.006, { lift: 0.0016 }));

  // Shoulder: the ledge the glasshouse stands on, along the doors and round the tail.
  const inner = (z) => Math.min(rimX(z) * 0.9, shape.cabin.baseX(z) - 0.05);
  const shoulder = sheet((z, v) => { const x = lerp(rimX(z), inner(z), v); return [x, body.top(x, z), z]; },
    flank.filter((z) => z <= cowl).reverse(), [0, 0.3, 0.65, 1]);
  for (const g of [side, foot, shoulder]) both('car_paint', g, { slot: 'body' });
  const tailQ = [0, 0.23, body.middle, ...spread(0, 1, 6).slice(1).map((s) => body.middle + s)];
  const ledge = sheet((q, p) => body.over(body.uOf(q, -1), p), [...tailQ].reverse(), [WALL, 0.955, 0.93, 0.86]);
  both('car_paint', ledge, { slot: 'body' });

  nose(b, shape, qs, rows(zj), T, paint);
  tail(b, shape, tailQ, rows(ra - r), T, paint, ledge);

  // Everything underneath, so nobody looks through the car.
  b.add('rubber', box(1.3, 0.12, o.front - o.rear - 0.62, { base: true }), { y: 0.2, z: (o.front + o.rear) / 2, tint: BLACK });
  b.add('chrome', tube([[0.42, 0.21, o.rear + 0.4], [0.42, 0.205, o.rear + 0.02], [0.42, 0.2, o.rear - 0.03]], 0.021, { sides: 6 }),
    { tint: [0.5, 0.45, 0.4], grime: 0.8 });
  return [side, foot, shoulder];
}

/** Rolled edge of a wheel arch: over the wheel from bumper to sill, where it fades out. It hides the cut edge of the flank. */
function archLip(both, body, { a, r, y, s }) {
  const profile = (v) => (v < 0.4 ? [lerp(0, 0.013, v / 0.4), lerp(LIP, LIP - 0.001, v / 0.4)] : [lerp(0.013, 0.04, (v - 0.4) / 0.6),
    lerp(LIP - 0.001, -0.003, (v - 0.4) / 0.6)]);
  const point = (q, v) => {
    const [d, off] = profile(v), t = Math.min(1, q) * Math.PI, fall = Math.max(0, q - 1) * 4;
    const p = body.wall(a + s * Math.cos(t) * (r + d), y + Math.sin(t) * (r + d) - fall * 0.062);
    return [p[0] + lerp(off, -0.003, fall), p[1], p[2]];
  };
  both('car_paint', sheet(point, [...spread(0, 1, 13), 1.25], [0, 0.4, 1], { flip: s < 0 }), { slot: 'body' });
}

/** Outline of a whole nose or tail between the wheel arches, in distance from the middle and height. */
function apron(qs, border, T, end, body) {
  const Q = qs.at(-1), bottom = 0.29;
  const up = border.filter((y) => y > bottom + 1e-4), top = qs.map((q) => [q, T(body.uOf(q, end))]);
  return [[0, bottom], ...qs.slice(1).map((q) => [q, bottom]), ...up.slice(0, -1).map((y) => [Q, y]), ...[...top].reverse(),
    ...top.slice(1).map(([q, y]) => [-q, y]), ...up.slice(0, -1).reverse().map((y) => [-Q, y]),
    ...[...qs.slice(1)].reverse().map((q) => [-q, bottom])];
}
const mirrored = (outline) => outline.map(([q, y]) => [-q, y]).reverse();

function bumper(b, shape, end, qs) {
  const { body, o } = shape, face = body.face(end), Q = body.reach;
  const section = [[0.225, -0.03], [0.234, 0.014], [0.3, 0.034], [0.45, 0.037], [0.49, 0.028], [0.502, -0.02]];
  // Its ends are rounded off and dive into the wing. full(q) = 1 along the bumper, 0 at the very end.
  const cols = lines(qs.filter((q) => q < Q - 0.1), [Q - 0.088, Q - 0.062, Q - 0.046, Q - 0.038]),
    full = (q) => Math.sqrt(1 - clamp((Math.abs(q) - Q + 0.088) / 0.05) ** 2);
  const both = [...cols.slice(1).reverse().map((q) => -q), ...cols];
  const g = sheet((q, i) => { const [y, d] = section[i], k = full(q); return face(q, lerp(0.37, y, 0.82 + 0.18 * k), lerp(-0.014, d + 0.004, k)); },
    end > 0 ? both : [...both].reverse(), section.map((_, i) => i), { normal: (q, i) => {
    const e = 0.004, at = (j) => section[Math.min(section.length - 1, Math.max(0, j))], p = face(q - e, at(i)[0], 0.02),
      k = face(q + e, at(i)[0], 0.02), dx = k[0] - p[0], dz = k[2] - p[2], l = Math.hypot(dx, dz);
    const [y0, d0] = at(i - 1), [y1, d1] = at(i + 1), s = Math.hypot(y1 - y0, d1 - d0) || 1, out = [(-dz / l) * end, (dx / l) * end];
    const turn = Math.sign(q) * (1 - full(q)) * 1.4;
    return unit([out[0] * ((y1 - y0) / s) + (dx / l) * turn, -(d1 - d0) / s, out[1] * ((y1 - y0) / s) + (dz / l) * turn]);
  } });
  if (o.bumper === 'body') b.add('car_paint', g, { slot: 'body' }); else b.add('rubber', g, { tint: TRIM, grime: 0.14 });
  // The rubbing strip uses the same columns as the bumper, so it lies on every facet.
  const inside = both.filter((q) => Math.abs(q) < Q - 0.07), level = inside.map((q) => {
    const f = face(q, 0.42, 0), k = face(q, 0.42, 0.1); return unit([k[0] - f[0], 0, k[2] - f[2]]);
  });
  b.add('rubber', bead(inside.map((q) => face(q, 0.42, 0.039)), level, 0.034, 0.01, { steps: 2, ends: true }),
    { tint: o.bumper === 'body' ? TRIM : BLACK });
}

function nose(b, shape, qs, border, T, paint) {
  const { body, o } = shape, face = body.face(1), plain = (q, y) => face(q, y);
  const lamp = dense(soften(o.lamp, 0.03, 3), 0.12), grille = dense(soften(o.grille, 0.022, 3), 0.14);
  paint(patch(plain, apron(qs, border, T, 1, body), { holes: [lamp, mirrored(lamp), grille], fine: 0.17 }));
  // Grille: three bars, a plain badge, and a dark that reaches past the opening, or one could look through the empty nose.
  const [narrow, gy0] = o.grille[1], [wide, gy1] = o.grille[2], [hx, lamp0] = o.lamp[0], lamp1 = o.lamp[2][1];
  const lo = gy0 - 0.045, hi = gy1 + 0.045;
  b.add('rubber', patch((q, y) => face(q, y, -0.027), dense([[-hx, lo], [hx, lo], [hx, hi], [-hx, hi]], 0.14), { fine: 0.4 }), { tint: BLACK });
  for (const s of [1, -1]) {
    b.add('rubber', sheet((y, d) => face(s * hx, y, d), [lamp0 + 0.015, lamp1 - 0.006], [-0.027, 0], { flip: s > 0 }), { tint: BLACK });
  }
  for (const k of [0.25, 0.5, 0.75]) {
    const half = lerp(narrow, wide, k), path = spread(-half, half, 8).map((q) => face(q, lerp(gy0, gy1, k), -0.017));
    b.add('rubber', bead(path, path.map(() => [0, 0, 1]), 0.014, 0.012, { steps: 2 }), { tint: TRIM });
  }
  b.add('chrome', turned([[0.034, 0], [0.032, 0.008], [0, 0.011]], 14),
    { y: lerp(gy0, gy1, 0.5), z: face(0, lerp(gy0, gy1, 0.5), 0)[2] - 0.006, rx: Math.PI / 2, tint: [0.85, 0.84, 0.82], grime: 0.25 });
  for (const s of [1, -1]) headlamp(b.at({ sx: s }), face, lamp, o);
  bumper(b, shape, 1, qs);
  // Air slot, between the lower edge of the bumper (0.3) and the plate, following the bumper's slope.
  const slot = soften([[-0.34, 0.304], [0.34, 0.304], [0.36, 0.356], [-0.36, 0.356]], 0.015, 2);
  b.add('rubber', patch((q, y) => face(q, y, 0.041 + (y - 0.3) * 0.02), dense(slot, 0.15), { fine: 0.3 }), { tint: BLACK });
}

/** A lamp you can look into: dark housing, bright bowls, an amber corner, a clear cover flush with the wing. */
function headlamp(b, face, outline, o) {
  const deep = outline.map(([q, y]) => [q, y]);
  b.add('rubber', patch((q, y) => face(q, y, -0.055), deep, { fine: 0.2 }), { tint: BLACK });
  b.add('chrome', strip(deep.map(([q, y]) => face(q, y)), deep.map(([q, y]) => face(q, y, -0.055)), { closed: true }),
    { tint: [0.3, 0.29, 0.28], grime: 0.5 });
  const bowl = (r) => turned([[r, 0.05], [r * 0.7, 0.016], [0.012, 0]], 13);
  const y = (o.lamp[0][1] + o.lamp[2][1]) / 2, high = (o.lamp[2][1] - o.lamp[0][1]) / 2;
  for (const [q, r] of o.bowls) {
    const p = face(q, y, -0.05), n = face(q, y, 0.1), turn = Math.atan2(n[0] - p[0], n[2] - p[2]) * 0.35;
    const c = b.at({ x: p[0], y, z: p[2], ry: turn });
    c.add('chrome', bowl(Math.min(r, high - 0.006)), { rx: Math.PI / 2, tint: [1, 0.99, 0.97] });
    c.add('car_paint', turned([[0.011, 0.004], [0.009, 0.036], [0, 0.038]], 5), { rx: Math.PI / 2, tint: [0.9, 0.88, 0.82] });
  }
  const amber = face(o.blinker, y, -0.03);
  b.add('car_paint', turned([[0.03, 0], [0.028, 0.024], [0, 0.036]], 8), { x: amber[0], y, z: amber[2], rx: Math.PI / 2, tint: AMBER });
  b.add('car_glass', patch((q, v) => face(q, v, 0.002), deep, { fine: 0.16 }), { tint: [0.5, 0.52, 0.52], grime: 0.07 });
  const [path, up] = trace((q, v) => face(q, v), deep);
  b.add('seam', shutLine(path, up, 0.007, { closed: true }));
}

function tail(b, shape, qs, border, T, paint, ledge) {
  const { body, o } = shape, face = body.face(-1), plain = (q, y) => face(q, y);
  const lamp = dense(soften(o.tailLamp, 0.022, 3), 0.1),
    recess = dense(soften([[-0.29, 0.555], [0.29, 0.555], [0.27, 0.705], [-0.27, 0.705]], 0.02, 3), 0.15);
  const skin = patch(plain, apron(qs, border, T, -1, body), { holes: [lamp, mirrored(lamp), recess], fine: 0.17, flip: true });
  paint(skin);
  // The plate sits in a shallow recess under a handle with two small lamps.
  paint(patch((q, y) => face(q, y, -0.02), recess, { fine: 0.3, flip: true }), { grime: 0.12 });
  paint(strip(recess.map(([q, y]) => face(q, y, -0.02)), recess.map(([q, y]) => face(q, y)), { closed: true }));
  b.add('rubber', box(0.36, 0.024, 0.03, { bevel: 0.006 }), { y: 0.718, z: face(0, 0.718, 0)[2] - 0.004, tint: TRIM });
  for (const s of [1, -1]) {
    const c = b.at({ sx: s }), [q0, y0] = o.tailLamp[0], [, y1] = o.tailLamp[2];
    c.add('rubber', patch((q, y) => face(q, y, -0.004), lamp, { fine: 0.2, flip: true }), { tint: BLACK });
    // Three stacked lenses, slightly proud, ribbed by their own shading.
    const parts = [[0.02, 0.4, LAMP_RED], [0.43, 0.68, AMBER], [0.71, 0.98, LAMP_RED]];
    for (const [a, z, tint] of parts) {
      const lo = lerp(y0, y1, a), hi = lerp(y0, y1, z), qa = q0 + 0.008, qb = o.tailLamp[1][0] - 0.008;
      const lens = (q, y, d) => face(q, y, d);
      c.add('car_paint', sheet((q, v) => { const k = Math.sin(v * Math.PI); return lens(q, lerp(lo, hi, v), 0.002 + 0.011 * k ** 0.4); },
        spread(qa, qb, 5), [0, 0.14, 0.86, 1], { flip: true }), { tint });
    }
    const [path, up] = trace((q, v) => face(q, v), lamp, -1);
    c.add('seam', shutLine(path, up, 0.007, { closed: true }));
    // Edge of the tailgate, from the bumper up between lamp and glass and over the ledge to the window. h = share of the
    // height, so the points stay evenly spaced where the wall bends over.
    const edge = trace((q, h) => body.over(body.uOf(q, -1), Math.max(1e-6, 1 - h ** o.m) ** (1 / o.m)),
      [0.25, 0.36, 0.47, 0.58, 0.66, 0.72, 0.77, 0.81, 0.845].map((h) => [o.gate, h]), -1);
    c.add('seam', shutLine(...lay(edge, [skin, ledge]), 0.0065, { lift: 0.0022 }));
  }
  bumper(b, shape, -1, qs);
}
