// The skin of a car as a function. Two domes: the body tub up to the shoulder, and the glasshouse that stands on it.
// Each is a rounded box. `nose` and `tail` = [across, along] decide how square it is seen from above at either end,
// `m` how tight it bends over at the top.
import { clamp, curve, smooth, spread, unit } from './sheet.js';

const bend = (x, e) => Math.sign(x) * Math.abs(x) ** e;

function dome({ nose, tail, m, half, front, rear, low, high, section = () => 1 }) {
  const end = (k) => (k >= 0 ? nose : tail);
  const ring = (w) => { // w < 0: metres below the start of the bend; w >= 0: angle over the bend
    const phi = Math.max(0, w), p = Math.cos(phi) ** (2 / m), h = Math.sin(phi) ** (2 / m), f = front(h), r = rear(h),
      k = w < 0 ? section(low + w) / section(low) : 1;
    return { h, a: half(h) * p * k, c: ((f - r) / 2) * p * (0.4 + 0.6 * k), zc: (f + r) / 2 };
  };
  const lift = (z, h, w) => (w < 0 ? low + w : low + (high(z) - low) * h);
  const row = (z, y) => (y < low ? y - low : Math.asin(clamp((y - low) / (high(z) - low)) ** (m / 2)));
  return {
    ring, row,
    byZ(z, w) {
      const r = ring(w), k = (z - r.zc) / r.c, [x, l] = end(k); return [r.a * Math.max(0, 1 - Math.abs(k) ** l) ** (1 / x), lift(z, r.h, w), z];
    },
    byX(x, w, side) {
      const r = ring(w), [a, l] = end(side), z = r.zc + side * r.c * Math.max(0, 1 - Math.abs(x / r.a) ** a) ** (1 / l);
      return [x, lift(z, r.h, w), z];
    },
    byAngle(t, w) {
      const r = ring(w), s = Math.sin(t), [x, l] = end(s), z = r.zc + r.c * bend(s, 2 / l);
      return [r.a * bend(Math.cos(t), 2 / x), lift(z, r.h, w), z];
    },
    angleOfZ(z, w) { const r = ring(w), k = (z - r.zc) / r.c; return Math.asin(clamp(bend(k, end(k)[1] / 2), -1, 1)); },
    angleOfX(x, w, side) { return side * Math.acos(clamp(Math.abs(x / ring(w).a) ** (end(side)[0] / 2))); },
    /** Height over a point of the plan, found by closing in on the ring that passes over it. */
    top(x, z) {
      let lo = 0.02, hi = 1;
      const rise = (p) => (1 - p ** m) ** (1 / m);
      for (let i = 0; i < 26; i++) {
        const p = (lo + hi) / 2, h = rise(p), f = front(h), r = rear(h), k = (z - (f + r) / 2) / (((f - r) / 2) * p), [a, l] = end(k);
        if (Math.abs(x / (half(h) * p)) ** a + Math.abs(k) ** l > 1) lo = p; else hi = p;
      }
      return low + (high(z) - low) * rise(hi);
    },
  };
}

/** @param o see MODELS in car.js */
export function carShape(o) {
  const { A, front: F, rear: R, wheel, axles } = o, [fa, ra] = axles, arch = wheel.arch;
  const deck = curve(o.deck), roof = curve(o.roof), low = 0.36;
  const tub = dome({
    nose: o.nose, tail: o.tail, m: o.m, low, high: deck, half: () => A, front: () => F, rear: () => R,
    section: (y) => 1 - 0.05 * smooth(0.46, 0.18, y) ** 2 - 0.006 * smooth(0.4, 0.2, y),
  });
  const crease = (z) => o.crease[0] + o.crease[1] * z;
  /** A sharp line pressed along the flank. It fades out over the wheels; their lips are separate strips (carBody). */
  const press = ([x, y, z]) => {
    const out = 0.01 * (1 - smooth(crease(z) - 0.007, crease(z) + 0.007, y)) * smooth(fa + arch, fa - 0.1, z) * smooth(ra - arch, ra + 0.1, z);
    return [x + Math.sign(x || 1) * out * clamp(Math.abs(x) * 4), y, z];
  };
  // One coordinate u runs round the car: z along the flank, from the outer edge of a wheel arch round the corner (1 unit),
  // then across the nose or the tail.
  const J = { z: { 1: fa + arch, '-1': ra - arch }, x: 0.46 };
  const turnAt = { 1: J.z[1], '-1': -J.z[-1] };
  const cornerAngle = (s, w, end) => { const a = tub.angleOfZ(J.z[end], w), b = tub.angleOfX(J.x, w, end); return a + (b - a) * s; };
  const raw = (c, w) => {
    if (c.kind === 'z') return tub.byZ(c.z, w);
    return c.kind === 'corner' ? tub.byAngle(cornerAngle(c.s, w, c.end), w) : tub.byX(c.x, w, c.end);
  };
  const place = (u) => {
    const end = u < 0 ? -1 : 1, s = Math.abs(u) - turnAt[end];
    return s <= 0 ? { kind: 'z', z: u } : s < 1 ? { kind: 'corner', s, end } : { kind: 'x', x: J.x - (s - 1), end };
  };
  const rowFor = (c, y) => { let w = 0; for (let i = 0; i < (c.kind === 'z' ? 1 : 5); i++) w = tub.row(raw(c, w)[2], y); return w; };

  const body = {
    crease, low, arch,
    /** Point on the skin: u round the car, y height. */
    skin(u, y) { const c = place(u); return press(raw(c, rowFor(c, y))); },
    /** The flank by position along the car, also past the corners. */
    wall: (z, y) => press(tub.byZ(z, tub.row(z, y))),
    /** The same with the bend given directly: p = share of the plan that is left (1 at the wall, 0 at the middle). */
    over(u, p) { return press(raw(place(u), Math.acos(p ** (o.m / 2)))); },
    top: tub.top,
    normal(u, y) {
      const e = 1.5e-3, a = body.skin(u - e, y), b = body.skin(u + e, y), c = body.skin(u, y - e), d = body.skin(u, y + e);
      const p = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
      return unit([q[1] * p[2] - q[2] * p[1], q[2] * p[0] - q[0] * p[2], q[0] * p[1] - q[1] * p[0]]);
    },
    /** Nose (end 1) and tail (end -1) as one sheet: q = distance from the middle, positive on the +x side. d moves the point outward. */
    face: (end) => (q, y, d = 0) => {
      const u = end * (turnAt[end] + 1 + J.x - Math.abs(q)), p = body.skin(u, y);
      if (d) { const n = body.normal(u, y), l = Math.hypot(n[0], n[2]) || 1; p[0] += (n[0] / l) * d; p[2] += (n[2] / l) * d; }
      return [q < 0 ? -p[0] : p[0], p[1], p[2]];
    },
    uOf: (q, end) => end * (turnAt[end] + 1 + J.x - Math.abs(q)),
    reach: 1 + J.x, middle: J.x,
    /** Lower edge of the sheet metal over a wheel: a little higher than the arch itself, whose lip covers it. */
    archAt(z) {
      for (const a of axles) { const d = z - a; if (Math.abs(d) < arch - 1e-6) return wheel.y + Math.sqrt((arch + 0.012) ** 2 - d * d); } return 0;
    },
  };

  return { body, cabin: createShell({ ...o.glass, half: A, high: roof }), o };
}

/** A dome with a rim: walls you can address by position and height, and a roof made of rings. Glasshouse of a car, box and nose of a van.
 *  @param g half width, low, high(z), edge (share of the plan where the roof begins), and pairs [bottom, top] for wide, front, rear */
export function createShell(g) {
  const nose = g.nose || [g.n, g.n], tail = g.tail || [g.n, g.n], mixed = ([a, b]) => (h) => a + (b - a) * h;
  const wide = mixed(g.wide), house = dome({ nose, tail, m: g.m, low: g.low, high: g.high, half: (h) => g.half * wide(h), front: mixed(g.front),
    rear: mixed(g.rear) });
  const edge = Math.acos(g.edge ** (g.m / 2)), rowOf = (h) => Math.asin(h ** (g.m / 2)), edgeRise = Math.sin(edge) ** (2 / g.m);
  return {
    edge, edgeRise, rowOf, m: g.m, byAngle: house.byAngle,
    side: (z, y) => house.byZ(z, house.row(z, y)),
    /** Front (end 1) and back (end -1) as a function of x and height. */
    screen: (end) => (x, y) => {
      let w = house.row(0, y); for (let i = 0; i < 4; i++) w = house.row(house.byX(x, w, end)[2], y); return house.byX(x, w, end);
    },
    /** Angles for given shares of the half length (along) or half width (across), so columns spread evenly over the flat parts. */
    alongAngle: (k) => Math.asin(bend(k, (k < 0 ? tail : nose)[1] / 2)),
      acrossAngle: (k, end = 1) => Math.acos(bend(k, (end < 0 ? tail : nose)[0] / 2)),
    /** A corner post: where it stands at a height. */
    post(t) {
      const pts = spread(0.01, edgeRise, 24).map((h) => house.byAngle(t, rowOf(h)));
      return (y) => {
        const i = clamp(pts.findIndex((q) => q[1] > y), 1, pts.length - 1), a = pts[i - 1], b = pts[i], k = (y - a[1]) / (b[1] - a[1] || 1e-6);
        return { x: a[0] + (b[0] - a[0]) * k, z: a[2] + (b[2] - a[2]) * k };
      };
    },
    baseX: (z) => house.byZ(z, 0)[0], edgeY: (z) => house.byZ(z, edge)[1], top: house.top,
  };
}
