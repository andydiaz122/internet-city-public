// What a street tree stands in: soil on top of the paving, held by granite setts, sometimes behind a low iron guard,
// with ivy, periwinkle or mums and the leaves that came down today. And the round granite beds on the square.
import { linear } from '../../geometry/colour.js';
import { Mesher, tube, turned } from '../../geometry/shapes.js';
import { Cards, SHADE, below, v3 } from './cards.js';
import { dressOf } from './dress.js';

export const PIT = { length: 1.5, depth: 1.2 }; // along the street, across the sidewalk
export const BED = { radius: 1.62, seat: 0.46, soil: 0.4 };
const EARTH = [2, 1.75, 1.5]; // as dark as its picture is, it would be a black hole in the shade of a crown
const MUMS = ['#eeb41c', '#c9681a', '#8c2430', '#efe7d2', '#b9668c'].map(linear);

/** A squared stone with a chamfered top, standing on y = 0. */
function sett(w, h, d, r) {
  const m = new Mesher(), x = w / 2, z = d / 2, c = 0.012, tilt = r.range(-0.006, 0.006);
  const low = [[-x, 0, z], [x, 0, z], [x, 0, -z], [-x, 0, -z]], shoulder = low.map(([a, , b]) => [a * r.range(0.96, 1), h - c, b * r.range(0.96, 1)]);
  const top = shoulder.map(([a, , b]) => [a - Math.sign(a) * c, h + a * tilt * 8, b - Math.sign(b) * c]);
  const s = Math.SQRT1_2, sides = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, n = sides[i], l = i % 2 ? d : w;
    m.quad(low[i], low[j], shoulder[j], shoulder[i], n, [0, 0], [l, 0], [l, h], [0, h]);
    m.quad(shoulder[i], shoulder[j], top[j], top[i], [n[0] * s, s, n[2] * s], [0, h], [l, h], [l, h + c], [0, h + c]);
  }
  m.quad(top[0], top[1], top[2], top[3], [0, 1, 0], [0, 0], [w, 0], [w, d], [0, d]);
  return m.build();
}

/** Uneven earth, highest round the trunk. reach(angle) gives its edge. @returns {{geometry, height(x, z)}} */
function earth(r, reach, low, high) {
  const m = new Mesher(), rings = 5, sides = 18, p = [r() * 6, r() * 6];
  const height = (x, z) => {
    const k = Math.min(1, Math.hypot(x, z) / reach(Math.atan2(z, x)));
    return low + (high - low) * (1 - k) ** 1.4 + 0.012 * Math.sin(x * 9 + p[0]) * Math.sin(z * 8 + p[1]) * (1 - k * k);
  };
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= sides; j++) {
    const a = (j / sides) * Math.PI * 2, d = (reach(a) * i) / rings, x = Math.cos(a) * d, z = Math.sin(a) * d;
    m.vertex([x, height(x, z), z], [0, 1, 0], [x, z]);
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) {
    const a = i * (sides + 1) + j, b = a + sides + 1;
    m.index.push(a, a + 1, b + 1, a, b + 1, b);
  }
  const geometry = m.build();
  geometry.computeVertexNormals();
  return { geometry, height };
}

const bar = (points, radius, sides = 4) => tube(points, radius, { sides, caps: false });

/** Low wrought iron on three sides, open toward the kerb so people can get out of cars. */
function pickets(b, r) {
  const x = PIT.length / 2 - 0.03, z = PIT.depth / 2 - 0.03, h = 0.44, iron = { tint: linear('#1b1d1e'), grime: 0.15 };
  const corners = [[-x, z], [-x, -z], [x, -z], [x, z]];
  corners.forEach(([cx, cz]) => {
    b.add('railing', bar([[cx, 0, cz], [cx, h + 0.05, cz]], 0.0145), iron);
    b.add('railing', turned([[0, 0], [0.02, 0.012], [0.022, 0.024], [0.012, 0.042], [0, 0.05]], 6), { x: cx, y: h + 0.045, z: cz, ...iron });
  });
  for (let i = 0; i < 3; i++) {
    const [ax, az] = corners[i], [bx, bz] = corners[i + 1], length = Math.hypot(bx - ax, bz - az), n = Math.round(length / 0.115);
    for (const y of [0.1, h - 0.055, h]) b.add('railing', bar([[ax, y, az], [bx, y, bz]], y === 0.1 ? 0.009 : 0.0115), iron);
    for (let j = 1; j < n; j++) {
      const k = j / n, bent = r.chance(0.04) ? r.range(-0.03, 0.03) : 0, px = ax + (bx - ax) * k, pz = az + (bz - az) * k;
      b.add('railing', bar([[px, 0.1, pz], [px + bent, 0.25, pz + bent], [px, h, pz]], 0.0068, 3), iron);
    }
  }
}

/** Overlapping wire hoops pushed into the soil. */
function hoops(b, r) {
  const x = PIT.length / 2 - 0.12, z = PIT.depth / 2 - 0.12, corners = [[-x, z], [-x, -z], [x, -z], [x, z], [-x, z]], wire = { tint: linear('#22252a'), grime: 0.2 };
  for (let i = 0; i < 4; i++) {
    const [ax, az] = corners[i], [bx, bz] = corners[i + 1], length = Math.hypot(bx - ax, bz - az), n = Math.round(length / 0.17);
    for (let j = 0; j < n; j++) {
      const from = (j - 0.18) / n, to = (j + 1.18) / n, h = r.range(0.25, 0.29), lean = r.range(-0.015, 0.015);
      const arc = [0, 0.12, 0.34, 0.66, 0.88, 1].map((t, k) => { const s = from + (to - from) * t; return [ax + (bx - ax) * s + lean * (k % 5 ? 1 : 0), 0.03 + h * [0, 0.62, 0.98, 0.98, 0.62, 0][k], az + (bz - az) * s + lean * (k % 5 ? 1 : 0)]; });
      b.add('railing', bar(arc, 0.0052, 3), wire);
    }
  }
}

const onSquare = (r, hx, hz, clear) => {
  for (;;) { const x = r.range(-hx, hx), z = r.range(-hz, hz); if (Math.hypot(x, z) > clear) return [x, z]; }
};
const outward = (r, x, z, up) => v3(x * 0.8 + r.range(-0.6, 0.6), up, z * 0.8 + r.range(-0.6, 0.6)).normalize();

/** Flat rosettes of ground cover plus a few that stand up. */
function cover(c, r, name, count, place, size, y) {
  for (let i = 0; i < count; i++) {
    const [x, z] = place(), flat = r.chance(0.7), turn = r() * 6.28;
    const up = flat ? v3(Math.cos(turn), r.range(-0.12, 0.3), Math.sin(turn)) : v3(r.range(-0.3, 0.3), 1, r.range(-0.3, 0.3));
    c.add(name, { at: v3(x, y + r.range(0.015, 0.075), z), up, face: flat ? v3(r.range(-0.3, 0.3), 1, r.range(-0.3, 0.3)) : outward(r, x, z, 0.2), size: size * r.range(0.75, 1.2), free: [0.35, 0.75], bend: v3(x * 0.4, 1, z * 0.4).normalize(), fold: 0.25, mirror: r.chance(0.5) });
  }
}

/** Cards laid over a dome like shingles, so that from every side some of them are seen flat on.
 *  radial: 0 = they lie on the surface, 1 = they stand out from it; flat: how much less they do so on top, else a cushion gets a peak.
 *  lowest, highest: the part of the dome they cover, 1 = its top. */
export function shell(c, r, name, { at, radius, height, size, count, tint, radial = 0.45, flat = 0, lowest = -0.05, highest = 1, fold = 0.2, free = [0.1, 1] }) {
  const hold = 0.62 - below(name); // cells attached in their middle stay where they are
  for (let i = 0; i < count; i++) {
    const s = lowest + (highest - lowest) * ((i + 0.5) / count), k = Math.sqrt(Math.max(0, 1 - s * s)), a = i * 2.39996 + r.range(-0.2, 0.2), ca = Math.cos(a), sa = Math.sin(a);
    const out = v3(ca * k, s, sa * k), over = v3(-ca * s, k, -sa * s); // away from the middle, and up along the surface
    // Every third shoot stands out: those in front are seen edge-on and vanish, those at the side draw the outline.
    const stand = flat ? radial * (1 - flat * Math.max(0, s) ** 2) : Math.min(1, radial * (i % 3 ? 0.75 : 1.6)), up = over.multiplyScalar(1 - stand * 0.6).addScaledVector(out, stand + r.range(-0.12, 0.12)).add(v3(r.range(-0.22, 0.22), 0, r.range(-0.22, 0.22))).normalize();
    const z = size * r.range(0.86, 1.14), foot = v3(out.x * radius, Math.max(0, out.y) * height, out.z * radius).add(at).addScaledVector(up, -z * hold);
    c.add(name, { at: foot, up, face: out, size: z, tint, free, bend: v3(out.x, out.y + 0.3, out.z).normalize(), fold, mirror: r.chance(0.5) });
  }
}

/** A cushion of mums or asters about `size` wide. */
export function cushion(c, r, name, at, size, tint) {
  shell(c, r, name, { at, radius: size * 0.42, height: size * 0.62, size: size * 0.6, count: 11, tint, flat: 0.8, highest: name === 'mums' ? 0.8 : 1 });
  if (name === 'mums') c.add('mumstop', { at: at.clone().add(v3(0, size * 0.62, 0)), up: v3(Math.cos(r() * 6), 0.05, Math.sin(r() * 6)), face: v3(0, 1, 0), size: size * 0.6, tint, free: [0.8, 0.9], bend: v3(0, 1, 0), fold: 0.35 });
}

/** The same for places where people sit down next to it: dense, over a dark core. */
function bush(c, high, r, name, at, size, tint) {
  const core = { x: at.x, y: at.y, z: at.z, tint: SHADE }, scaled = (profile) => turned(profile.map(([d, y]) => [d * size, y * size]), 9);
  if (name === 'mums') {
    shell(c, r, 'mums', { at, radius: size * 0.44, height: size * 0.52, size: size * 0.44, count: 24, tint, radial: 0.3, flat: 0.5, highest: 0.6 });
    shell(c, r, 'mumstop', { at, radius: size * 0.45, height: size * 0.54, size: size * 0.34, count: 20, tint, radial: 0, flat: 1, lowest: 0.3 });
    high.add('soil', scaled([[0.3, 0], [0.35, 0.14], [0.28, 0.34], [0.12, 0.45], [0, 0.47]]), core);
  } else {
    shell(c, r, name, { at: at.clone().add(v3(0, size * 0.4, 0)), radius: size * 0.42, height: size * 0.42, size: size * 0.5, count: 60, radial: 0.75, lowest: -0.75 });
    high.add('soil', scaled([[0.06, 0], [0.22, 0.12], [0.3, 0.36], [0.24, 0.6], [0, 0.7]]), core);
  }
}

/** Leaves of the tree that stands here, in its colours: [how far they have turned, how much they differ]. */
export function fallen(c, r, count, place, height, [ripe, spread]) {
  for (let i = 0; i < count; i++) {
    const [x, z] = place();
    c.leaf({ at: v3(x, height(x, z) + r.range(0.004, 0.016), z), heading: r() * 6.283, size: r.range(0.075, 0.105), dry: r.chance(0.3) ? r.range(0.45, 1) : r.range(0, 0.25), kind: r(), green: Math.max(0, Math.min(1, ripe + r.range(-0.7, 0.7) * spread)), curl: r.chance(0.55) ? r.range(0.12, 0.6) * r.pick([1, 1, -0.4]) : 0, slope: r.range(-0.12, 0.16), pick: r.int(0, 3) });
  }
}

/** low: batch for things without a shadow of their own, high: for iron and plants. Both already stand at the tree. */
export function addPit(low, high, r, { trunk, shed = 1 }) {
  const dress = dressOf(low.origin), hx = PIT.length / 2, hz = PIT.depth / 2, plants = new Cards(), leaves = new Cards();
  const guard = r.chance(0.42) ? 'pickets' : r.chance(0.4) ? 'hoops' : 'none';
  const stone = r.pick([[1, 1, 1], [0.86, 0.86, 0.9], [1.05, 0.98, 0.9]]);
  for (const [n, length, along] of [[8, PIT.length, true], [6, PIT.depth - 0.2, false]]) for (const side of [-1, 1]) for (let i = 0; i < n; i++) {
    const w = length / n, p = -length / 2 + w * (i + 0.5), h = r.range(0.075, 0.1), shade = r.range(0.72, 1.12);
    if (i && i < n - 1 && r.chance(0.02)) continue; // somebody needed a stone
    low.add('granite', sett(w - r.range(0.006, 0.014), h, r.range(0.09, 0.105), r), {
      x: along ? p : side * (hx - 0.05), z: along ? side * (hz - 0.05) : p, ry: (along ? 0 : Math.PI / 2) + r.range(-0.03, 0.03), rx: r.range(-0.03, 0.03), tint: stone.map((s) => s * shade), grime: r.range(0.1, 0.35),
    });
  }
  const edge = (a) => Math.min((hx - 0.08) / Math.max(1e-6, Math.abs(Math.cos(a))), (hz - 0.08) / Math.max(1e-6, Math.abs(Math.sin(a))));
  const ground = earth(r, edge, 0.05, 0.1);
  low.add('soil', ground.geometry, { tint: EARTH });
  if (guard === 'pickets') pickets(high, r); else if (guard === 'hoops') hoops(high, r);

  const spot = () => onSquare(r, hx - 0.16, hz - 0.16, trunk + 0.1);
  const planting = r.pick(['ivy', 'ivy', 'cover', 'cover', 'mums', 'bare', 'grass']);
  if (planting === 'ivy') cover(plants, r, 'ivy', 26, spot, 0.42, 0.06);
  if (planting === 'cover') cover(plants, r, 'cover', 24, spot, 0.36, 0.06);
  if (planting === 'mums') {
    const tint = MUMS[r.int(0, 2)];
    for (const [x, z] of [[-0.5, 0.3], [0.5, 0.28], [-0.48, -0.32], [0.5, -0.3], [0, 0.42]]) if (r.chance(0.85)) cushion(plants, r, 'mums', v3(x + r.range(-0.05, 0.05), 0.05, z + r.range(-0.04, 0.04)), r.range(0.26, 0.36), tint);
    cover(plants, r, 'ivy', 8, spot, 0.34, 0.05);
  }
  if (planting === 'grass') {
    for (let i = 0; i < 9; i++) { const [x, z] = spot(); for (let k = 0; k < 3; k++) plants.add('grass', { at: v3(x, 0.05, z), up: outward(r, x, z, 1.6), face: v3(Math.cos(k * 2.1), 0.2, Math.sin(k * 2.1)), size: r.range(0.26, 0.42), bend: v3(0, 1, 0) }); }
    cover(plants, r, 'cover', 7, spot, 0.3, 0.05);
  }
  if (planting === 'bare' && r.chance(0.6)) cover(plants, r, 'ivy', 5, spot, 0.3, 0.05);
  if (plants.triangles) high.add('foliage', plants.build(), {});

  const inside = Math.round((planting === 'bare' ? 70 : 34) * Math.min(shed, 2));
  fallen(leaves, r, inside, () => onSquare(r, hx - 0.1, hz - 0.1, trunk + 0.03), (x, z) => ground.height(x, z) + (planting !== 'bare' && r.chance(0.6) ? 0.05 : 0), dress); // some lie on the plants
  // Beyond the stones they thin out; none hang over the kerb, which is 1.05 m from the trunk.
  fallen(leaves, r, Math.round(46 * shed), () => { for (;;) { const a = r() * 6.283, d = 0.75 + r() ** 1.6 * 2.3, x = Math.cos(a) * d * 1.15, z = Math.sin(a) * d; if (z < 0.98 && z > -3 && (Math.abs(x) > hx + 0.04 || Math.abs(z) > hz + 0.04)) return [x, z]; } }, () => 0, dress);
  low.add('leaf_litter', leaves.build(), {});
}

/** Stone cut to the curve of the bed: a profile [[radius, height]...] from the foot up, swept from angle a to b. */
function curvedStone(profile, a, b, steps) {
  const m = new Mesher();
  for (let i = 0; i < steps; i++) for (let k = 0; k < profile.length - 1; k++) {
    const t0 = a + ((b - a) * i) / steps, t1 = a + ((b - a) * (i + 1)) / steps, [r0, y0] = profile[k], [r1, y1] = profile[k + 1];
    const p = (t, r, y) => [Math.cos(t) * r, y, Math.sin(t) * r], dr = r1 - r0, dy = y1 - y0, l = Math.hypot(dr, dy), mid = (t0 + t1) / 2, n = [(Math.cos(mid) * dy) / l, -dr / l, (Math.sin(mid) * dy) / l];
    m.quad(p(t1, r0, y0), p(t0, r0, y0), p(t0, r1, y1), p(t1, r1, y1), n, [t1 * r0, k * 0.1], [t0 * r0, k * 0.1], [t0 * r0, k * 0.1 + l], [t1 * r0, k * 0.1 + l]);
  }
  for (const [t, s] of [[a, 1], [b, -1]]) {
    const at = profile.map(([r, y]) => m.vertex([Math.cos(t) * r, y, Math.sin(t) * r], [Math.sin(t) * s, 0, -Math.cos(t) * s], [r, y]));
    for (let i = 1; i < at.length - 1; i++) if (s > 0) m.index.push(at[0], at[i], at[i + 1]); else m.index.push(at[0], at[i + 1], at[i]);
  }
  return m.build();
}

/** A round granite bed whose coping is a bench. */
export function addBed(low, high, r, { trunk }) {
  const dress = dressOf(low.origin), { radius: R, seat, soil } = BED, plants = new Cards(), leaves = new Cards();
  const course = (count, start, gap, profile, tone) => {
    for (let i = 0; i < count; i++) {
      const shade = r.range(0.88, 1.08);
      high.add('granite', curvedStone(profile, start + (i / count) * 6.283 + gap, start + ((i + 1) / count) * 6.283 - gap, Math.ceil(72 / count)), { tint: tone.map((s) => s * shade), grime: r.range(0.05, 0.25) });
    }
  };
  high.add('granite', turned([[R - 0.13, 0], [R - 0.13, seat - 0.08]], 40), { tint: [0.25, 0.25, 0.25] }); // the dark in the joints
  course(9, 0.2, 0.003, [[R - 0.13, 0], [R - 0.03, 0], [R - 0.03, 0.085], [R - 0.045, 0.1], [R - 0.13, 0.1]], [0.78, 0.78, 0.8]);
  course(12, 0, 0.0035, [[R - 0.13, 0.1], [R - 0.098, 0.1], [R - 0.09, 0.11], [R - 0.09, seat - 0.1], [R - 0.098, seat - 0.088], [R - 0.13, seat - 0.088]], [0.9, 0.9, 0.92]);
  course(10, 0.35, 0.003, [[R - 0.13, seat - 0.085], [R - 0.02, seat - 0.085], [R, seat - 0.07], [R, seat - 0.02], [R - 0.02, seat], [R - 0.4, seat], [R - 0.4, seat - 0.14]], [1.04, 1.03, 1]);
  const ground = earth(r, () => R - 0.38, soil, soil + 0.09);
  low.add('soil', ground.geometry, { tint: EARTH });
  const ring = (a, d, y = soil) => v3(Math.cos(a) * d, y, Math.sin(a) * d), start = r() * 6, two = r.pick([[0, 2], [1, 0], [4, 2], [2, 3]]).map((i) => MUMS[i]);
  for (let i = 0; i < 12; i++) {
    const a = start + (i / 12) * 6.283 + r.range(-0.06, 0.06);
    if (i % 3 === 0) bush(plants, high, r, 'box', ring(a, 0.8), r.range(0.4, 0.5)); else bush(plants, high, r, 'mums', ring(a, 0.95), r.range(0.4, 0.5), two[(i % 3) - 1]);
  }
  const place = () => { const a = r() * 6.283, d = Math.min(1.12, Math.sqrt(r()) * 0.8 + trunk + 0.08); return [Math.cos(a) * d, Math.sin(a) * d]; };
  cover(plants, r, 'ivy', 46, place, 0.44, soil + 0.04);
  // Ivy creeps out over the stone, a loose bunch at the edge and a runner beyond it.
  for (let i = 0; i < 6; i++) {
    const a = start + r() * 6.283, out = ring(a, 1, 0), aslant = r.range(-0.5, 0.5);
    plants.add('ivy', { at: ring(a, R - 0.4, seat + 0.05), up: v3(out.x, 0.35, out.z), face: v3(-out.x * 0.3, 1, -out.z * 0.3), size: r.range(0.3, 0.4), free: [0.2, 0.6], bend: v3(out.x * 0.4, 1, out.z * 0.4).normalize(), fold: 0.35 });
    plants.add('ivytrail', { at: ring(a, R - 0.4, seat + 0.05), up: v3(out.x - out.z * aslant, -0.1, out.z + out.x * aslant), face: v3(0, 1, 0), size: r.range(0.24, 0.34), free: [0.2, 0.1], bend: v3(out.x * 0.3, 1, out.z * 0.3).normalize(), fold: 0.16 });
  }
  high.add('foliage', plants.build(), {});
  fallen(leaves, r, 60, place, (x, z) => ground.height(x, z) + (r.chance(0.5) ? 0.06 : 0), dress);
  fallen(leaves, r, 16, () => { const a = r() * 6.283, d = R - r.range(0.05, 0.36); return [Math.cos(a) * d, Math.sin(a) * d]; }, () => seat, dress);
  fallen(leaves, r, 100, () => { const a = r() * 6.283, d = R + 0.05 + r() ** 1.7 * 2.8; return [Math.cos(a) * d, Math.sin(a) * d]; }, () => 0, dress);
  low.add('leaf_litter', leaves.build(), {});
}
