// Small plants put together from cards of the plant atlas.
import { linear } from '../../geometry/colour.js';
import { box, turned } from '../../geometry/shapes.js';
import { Cards, below, v3 } from './cards.js';
import { cushion, shell } from './pits.js';

const GOLDEN = 2.39996;
const ASTERS = ['#8468c2', '#a586d6', '#c27aa8', '#ece6f2'], HEATHER = ['#a9548c', '#c98aa8', '#eee4ea', '#7d4a92'], KALE = ['#9a4a86', '#c98bb0', '#efe4e6'], VINE = ['#8a2424', '#96331f', '#6d1f2a', '#a34c28', '#742c26'];

/** Shrubs for pots: feet on y = 0, for a plant that is 1 m high with its pot. */
export function shrub(r, name) {
  const c = new Cards();
  let core = null;
  const at = v3(0, 0.02, 0);
  if (name === 'box') {
    shell(c, r, 'box', { at: v3(0, 0.27, 0), radius: 0.29, height: 0.29, size: 0.3, count: 74, radial: 0.75, lowest: -0.8 });
    core = turned([[0.02, 0.03], [0.16, 0.1], [0.21, 0.24], [0.17, 0.4], [0, 0.48]], 9);
  } else if (name === 'laurel' || name === 'burgundy') {
    shell(c, r, name, { at, radius: 0.27, height: 0.42, size: 0.4, count: 34, radial: 0.8, lowest: -0.15, fold: 0.26 });
    shell(c, r, name, { at, radius: 0.13, height: 0.26, size: 0.36, count: 10, radial: 0.9, lowest: 0.1 });
  }
  else if (name === 'conifer') {
    for (let i = 0; i < 60; i++) {
      const k = i / 60, a = i * GOLDEN, reach = 0.27 * (1 - k) ** 0.8, out = v3(Math.cos(a), 0, Math.sin(a));
      c.add('conifer', { at: out.clone().multiplyScalar(reach * 0.35).setY(0.02 + k * 0.62), up: v3(out.x * (0.75 - 0.5 * k), 1, out.z * (0.75 - 0.5 * k)), face: v3(out.x, 0.25, out.z), size: (0.36 - 0.16 * k) * r.range(0.85, 1.12), free: [0.15, 0.9], bend: v3(out.x, 0.45, out.z), fold: 0.25, mirror: r.chance(0.5) });
    }
  } else if (name === 'grass') {
    // One root, blades falling over to all sides: every other card is seen from its flat side as an arc.
    for (let i = 0; i < 34; i++) {
      const a = i * GOLDEN, k = Math.sqrt((i + 0.5) / 34), turn = a + (i % 2 ? 1.57 : 0) + r.range(-0.5, 0.5);
      c.add('grass', { at: v3(Math.cos(a) * 0.06 * k, -0.02, Math.sin(a) * 0.06 * k), up: v3(Math.cos(a) * 0.85 * k, 1, Math.sin(a) * 0.85 * k), face: v3(Math.cos(turn), 0.1, Math.sin(turn)), size: r.range(0.46, 0.74) * (1.05 - 0.2 * k), bend: v3(Math.cos(a) * 0.7, 0.75, Math.sin(a) * 0.7), mirror: r.chance(0.5) });
    }
  } else if (name === 'fern') {
    for (let i = 0; i < 18; i++) { const a = i * GOLDEN, k = 1 - i / 22; c.add('fern', { at: v3(Math.cos(a) * 0.03, 0, Math.sin(a) * 0.03), up: v3(Math.cos(a) * k, 0.75, Math.sin(a) * k), face: v3(-Math.cos(a) * 0.4, 1, -Math.sin(a) * 0.4), size: r.range(0.42, 0.55), bend: v3(Math.cos(a) * 0.5, 0.9, Math.sin(a) * 0.5), fold: 0.3 }); }
  } else {
    const heads = name === 'mums';
    shell(c, r, name, { at, radius: 0.29, height: heads ? 0.36 : 0.38, size: heads ? 0.3 : 0.33, count: heads ? 28 : 42, radial: 0.4, flat: 0.8, lowest: -0.12, highest: heads ? 0.62 : 1 });
    if (heads) shell(c, r, 'mumstop', { at, radius: 0.3, height: 0.37, size: 0.23, count: 22, radial: 0, flat: 1, lowest: 0.2 });
    core = turned([[0.2, 0], [0.23, 0.1], [0.19, 0.23], [0.09, 0.31], [0, 0.32]], 9);
  }
  return { leaves: c.build(), core, tints: name === 'mums' ? HEX.mums : name === 'asters' ? ASTERS : null };
}
const HEX = { mums: ['#eeb41c', '#eeb41c', '#c9681a', '#8c2430', '#efe7d2', '#b9668c'] };

/** Fills a trough: something upright behind, flowers in the middle, ivy over the front. A window box of 1.15 m stays under 700 triangles with its box and brackets. */
export function boxFilling(r, length, { top, depth }, style) {
  const c = new Cards(), big = depth > 0.2, k = big ? 1.75 : 1, w = length - (big ? 0.2 : 0.1), along = (i, n) => ((i + 0.5) / n - 0.5) * w + r.range(-0.02, 0.02);
  const tuft = (name, x, z, size, n, lean = 0.55, tint) => {
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + r.range(-0.4, 0.4); c.add(name, { at: v3(x + Math.cos(a) * 0.02, top, z + Math.sin(a) * 0.02), up: v3(Math.cos(a) * lean, 1, Math.sin(a) * lean + 0.12), face: v3(Math.cos(a), 0.35, Math.sin(a) + 0.6), size: size * r.range(0.82, 1.15), tint, free: [0.05, 1], bend: v3(Math.cos(a) * 0.6, 0.8, Math.sin(a) * 0.6 + 0.35).normalize(), fold: 0.22, mirror: r.chance(0.5) }); }
  };
  const row = (n, z, plant) => { for (let i = 0; i < n; i++) plant(along(i, n), z * depth, i); };
  const back = Math.round((length / 0.2) / Math.sqrt(k)), front = Math.round((length / 0.17) / Math.sqrt(k));
  if (big) row(Math.max(2, Math.round(length / 0.55)), -0.25, (x, z) => tuft(r.pick(['conifer', 'laurel', 'box', 'grass']), x, z, 0.62, 9, 0.45));
  if (style === 'greens') { row(back, -0.3, (x, z, i) => tuft(i % 3 === 1 ? 'fern' : 'box', x, z, 0.3 * k, 5)); row(front, 0.35, (x, z, i) => tuft(i % 2 ? 'cover' : 'laurel', x, z, 0.21 * k, 3)); }
  if (style === 'mums') { row(back - 1, -0.45, (x, z, i) => tuft(i % 2 ? 'grass' : 'box', x, z, 0.3 * k, 4)); row(Math.round(length / 0.24 / Math.sqrt(k)), 0.25, (x, z) => cushion(c, r, 'mums', v3(x, top - 0.01, z), 0.25 * k, [1, 1, 1])); }
  if (style === 'asters') { row(back - 1, -0.45, (x, z) => tuft('box', x, z, 0.25 * k, 3)); row(back, 0.1, (x, z) => tuft('asters', x, z, 0.3 * k, 5)); }
  if (style === 'heather') { row(back, -0.4, (x, z, i) => tuft(i % 2 ? 'conifer' : 'box', x, z, 0.28 * k, 4, 0.4)); row(front, 0.3, (x, z) => tuft('heather', x, z, 0.27 * k, 5, 0.75)); }
  if (style === 'kale') {
    row(back, -0.45, (x, z) => tuft('box', x, z, 0.27 * k, 4));
    row(Math.round(length / 0.21 / Math.sqrt(k)), 0.3, (x, z) => { for (const [size, y, up] of [[0.25, 0.03, 0.05], [0.16, 0.065, 0.1]]) c.add('kale', { at: v3(x, top + y * k, z), up: v3(r.range(-1, 1), up, r.range(-1, 1)), face: v3(r.range(-0.15, 0.15), 1, 0.45), size: size * k, free: [0.6, 0.9], bend: v3(0, 0.9, 0.45), fold: -0.35 }); });
  }
  const trails = Math.round((length / 0.16) / Math.sqrt(k));
  for (let i = 0; i < trails; i++) {
    if (r.chance(0.12)) continue;
    const x = along(i, trails), rim = depth + (big ? 0.022 : 0.016); // it comes over the rim and hangs in front of the board
    c.add('ivytrail', { at: v3(x, top + 0.045, rim), up: v3(r.range(-0.35, 0.35), -1, r.range(0.02, 0.2)), face: v3(r.range(-0.25, 0.25), 0.3, 1), size: r.range(0.18, 0.34) * k, free: [0, 0.9], bend: v3(0, 0.45, 0.9), fold: -0.14, mirror: r.chance(0.5) });
    if (r.chance(0.7)) c.add('ivy', { at: v3(x + r.range(-0.03, 0.03), top + 0.05, rim - 0.055 * k), up: v3(r.range(-1, 1), 0.1, 1), face: v3(0, 1, 0.45), size: r.range(0.17, 0.22) * k, free: [0.1, 0.4], bend: v3(0, 0.8, 0.6), mirror: r.chance(0.5) });
  }
  return { leaves: c.build(), tints: { mums: HEX.mums, asters: ASTERS, heather: HEATHER, kale: KALE }[style] || null };
}

/** A clipped box hedge: shoots lie on it like shingles with their tips lifted, over a dark core. */
export function hedgeShape(r, length, height) {
  const depth = Math.min(0.42, 0.24 + height * 0.18), c = new Cards(), core = box(length - 0.16, height - 0.1, depth - 0.14, { base: true });
  const cover = (w, h, put) => {
    const nu = Math.max(3, Math.round(w / 0.12)), nv = Math.max(3, Math.round(h / 0.13));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) put(((i + r.range(0.2, 0.8)) / nu - 0.5) * w, ((j + r.range(0.2, 0.8)) / nv) * h);
  };
  // Near an edge the shoots lean over it, so that their feet stay inside.
  const lean = (at, half) => (Math.abs(at) > half - 0.16 ? Math.sign(at) * r.range(0.1, 0.55) : r.range(-0.6, 0.6));
  const shoot = (tip, up, out) => {
    const size = r.range(0.25, 0.32), grow = up.normalize(), foot = tip.addScaledVector(grow, -size * 0.74).addScaledVector(out, -0.02);
    foot.y = Math.max(0.01, foot.y);
    c.add('box', { at: foot, up: grow, face: v3(out.x + r.range(-0.25, 0.25), out.y + 0.25, out.z + r.range(-0.25, 0.25)), size, free: [0.15, 0.85], bend: v3(out.x, out.y + 0.25, out.z).normalize(), fold: r.chance(0.35) ? 0.25 : 0, mirror: r.chance(0.5) });
  };
  const x = length / 2, z = depth / 2;
  for (const s of [1, -1]) {
    cover(length, height, (u, v) => shoot(v3(u, Math.max(0.17, v), s * z), v3(lean(u, x), 0.9, s * r.range(0.05, 0.35)), v3(0, 0, s)));
    cover(depth, height, (u, v) => shoot(v3(s * x, Math.max(0.17, v), u), v3(s * r.range(0.05, 0.35), 0.9, lean(u, z)), v3(s, 0, 0)));
  }
  cover(length, depth, (u, v) => shoot(v3(u, height, v - z), v3(lean(u, x), 0.75, lean(v - z, z)), v3(0, 1, 0)));
  return { leaves: c.build(), core };
}

/** Boston ivy in autumn, or evergreen ivy: shoots climb from the ground and fan out, leaves cover them like tiles. */
export function creeper(r, width, height, english) {
  const c = new Cards(), shoots = [], cell = 0.2, nx = Math.ceil(width / cell), ny = Math.ceil(height / cell), full = new Float32Array(nx * ny);
  const mark = (x, y, k) => { const i = Math.floor((x / width + 0.5) * nx), j = Math.floor((y / height) * ny); for (let di = -2; di <= 2; di++) for (let dj = -2; dj <= 2; dj++) if (i + di >= 0 && i + di < nx && j + dj >= 0 && j + dj < ny) full[(j + dj) * nx + i + di] += k / (1 + di * di + dj * dj); };
  const climb = (x, y, angle, length, radius, depth) => {
    const points = [[x, y, 0.012]], steps = Math.max(3, Math.round(length / 0.24));
    for (let i = 0; i < steps; i++) {
      angle += r.range(-0.3, 0.3) - angle * 0.1;
      x = Math.max(-width / 2 + 0.05, Math.min(width / 2 - 0.05, x + Math.sin(angle) * 0.24)); y = Math.min(height - 0.03, y + Math.cos(angle) * 0.24);
      points.push([x, y, 0.012]); mark(x, y, 1 - (0.45 * i) / steps);
      if (depth < 2 && r.chance(0.42)) climb(x, y, angle + r.pick([-1, 1]) * r.range(0.5, 1.1), length * (1 - i / steps) * r.range(0.3, 0.65), radius * 0.55, depth + 1);
      if (y >= height - 0.05) break;
    }
    if (depth < 2) shoots.push({ points, radius: points.map((_, i) => radius * (1 - (0.75 * i) / points.length)) });
  };
  // Only the parts of a shoot that show: near the ground and where the leaves are thin.
  const covered = ([x, y]) => y > 1.1 && (full[Math.min(ny - 1, Math.floor((y / height) * ny)) * nx + Math.min(nx - 1, Math.floor((x / width + 0.5) * nx))] > 1.9);
  const bare = ({ points, radius }) => {
    const runs = [];
    let run = null;
    points.forEach((q, i) => {
      if (covered(q) && (i === 0 || covered(points[i - 1])) && (i === points.length - 1 || covered(points[i + 1]))) { run = null; return; }
      if (!run) runs.push(run = { points: [], radius: [] });
      run.points.push(q); run.radius.push(radius[i]);
    });
    return runs.filter((part) => part.points.length > 1);
  };
  const p = [r() * 6, r() * 6, r() * 6], ragged = (t, k) => 0.5 + 0.28 * Math.sin(t * 2.3 + p[k]) + 0.22 * Math.sin(t * 5.9 + p[k] * 2);
  const feet = Math.max(1, Math.round(width / 0.8));
  for (let i = 0; i < feet; i++) climb(((i + r.range(0.2, 0.8)) / feet - 0.5) * width * 0.85, 0, r.range(-0.2, 0.2), height * r.range(0.8, 1.15), 0.016, 0);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = full[j * nx + i];
    if (k < 0.45 || r.chance(0.55 - k * 0.5)) continue;
    const x = ((i + r.range(0.1, 0.9)) / nx - 0.5) * width, y = ((j + r.range(0.1, 0.9)) / ny) * height, thick = Math.min(1, k / 2.2);
    const side = (width / 2) * (1 - 0.3 * (y / height) ** 2) * (0.74 + 0.26 * ragged(y, x > 0 ? 0 : 1)), top = height * (0.7 + 0.3 * ragged(x * 1.6, 2)), room = Math.min((side - Math.abs(x)) / 0.35, (top - y) / 0.7);
    if (room < r.range(-0.1, 0.55)) continue; // shoots at the edge stand alone
    const warm = y / height + 0.32 * Math.sin(x * 2.1 + p[0]) * Math.sin(y * 1.3 + p[1]) + r.range(-0.12, 0.12); // shade keeps them green, sun turns them
    const tint = english ? [1, 1, 1] : linear(warm < 0.02 ? '#5f6d30' : warm < 0.16 ? '#8d6a2c' : warm < 0.3 ? '#a85a2a' : r.pick(VINE)).map((t) => t * r.range(0.55, 1.15));
    const name = english ? 'ivy' : k > 1.1 && room > 0.8 ? 'boston' : 'bostonthin', size = r.range(0.32, 0.46);
    if (y < 0.45 && r.chance(0.4 - y * 0.5)) continue; // near the ground the stems show
    c.add(name, { at: v3(x, Math.max(y, below(name) * size + r.range(0.02, 0.16)), 0.03 + 0.07 * thick * r()), up: v3(r.range(-0.25, 0.25), 1, r.range(0.05, 0.3)), face: v3(r.range(-0.55, 0.55), r.range(0.05, 0.55), 1), size, tint, free: [0.35 + 0.4 * r(), 0.75], bend: v3(r.range(-0.2, 0.2), 0.25, 1).normalize(), fold: 0.14, mirror: r.chance(0.5) });
  }
  return { leaves: c.build(), wood: shoots.flatMap(bare) };
}
