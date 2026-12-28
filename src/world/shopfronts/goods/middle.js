// What hangs and stands in the depth of a shop, between the goods in the window and the painted back wall. It is this layer that slides
// against the wall when somebody walks past, so every room with a window has one, chosen by the wall that is painted behind it.
import { linear, scaleTint } from '../../../geometry/colour.js';
import { tube } from '../../../geometry/shapes.js';
import { lathe, once, post, rod, sawn, Shape, slab, triangle } from '../kit.js';
import { lit } from '../room.js';
import { doorKey } from './crafts.js';
import { loaf } from './food.js';
import { bookRow, ball, BRASS, CLOTH, cylinder, GLASSY, hex, IRON, wide, WOOD } from './parts.js';
import { globe } from './paper.js';
import { bicycle, cover } from './pastimes.js';

const LIGHT = 0.6; // less than on the goods at the glass: the eye takes the darker thing for the farther one

/** s: { b, r, x0, x1, z0, z1, ceiling }   z0: nearest, z1: farthest that anything may stand; y = 0 is the floor of the shop. */
const across = (s, n, margin = 0.3) => Array.from({ length: n }, (_, i) => s.x0 + margin + (wide(s) - 2 * margin) * (n === 1 ? 0.5 : i / (n - 1)));
const between = (s) => s.r.range(s.z1, s.z0);

const cord = (s, x, y, z) => lit(s.b, rod(s.ceiling - y, 0.004, 3), { x, y, z, ...IRON, light: 0.4 });

/** Things on cords from the ceiling, each at a height and a depth of its own. make(x, y, z, i) hangs one with its top at y. */
function strung(s, n, make, { low = 1.95, high = 2.7 } = {}) {
  across(s, n, 0.35).forEach((at, i) => {
    const x = at + s.r.range(-0.12, 0.12), y = s.r.range(low, high), z = between(s);
    cord(s, x, y, z);
    make(x, y, z, i);
  });
}

const JACKET = [
  [-0.055, 0], [0.055, 0], [0.2, -0.06], [0.265, -0.36], [0.285, -0.6], [0.205, -0.61], [0.17, -0.3], [0.185, -0.76], [-0.185, -0.76], [-0.17, -0.3],
  [-0.205, -0.61], [-0.285, -0.6], [-0.265, -0.36], [-0.2, -0.06],
];

/** A rail from the ceiling with clothes on it, turned a little so that one overlaps the next. */
function clothes(s, colours) {
  const { b, r } = s, x = (s.x0 + s.x1) / 2, w = Math.min(2.6, wide(s) - 0.4), z = (s.z0 + s.z1) / 2, y = 2.42;
  lit(b, rod(w, 0.013, 6), { x: x - w / 2, y, z, rz: -Math.PI / 2, ...BRASS, light: LIGHT });
  for (const q of [-1, 1]) cord(s, x + q * (w / 2 - 0.1), y, z);
  const hook = once('hanger', [], () => tube([[0, -0.1, 0], [0, 0.01, 0], [0.022, 0.03, 0], [0.034, 0.01, 0]], 0.004, { sides: 3 })), n = Math.round(w / 0.17);
  for (let i = 0; i < n; i++) {
    if (r.chance(0.14)) continue; // somebody has taken one off
    const v = b.at({ x: x - w / 2 + (w * (i + 0.5)) / n, y: y - 0.01, z, ry: r.range(0.75, 1.15) });
    lit(v, hook, { ...IRON, light: LIGHT });
    lit(v, once('jacket', [], () => sawn(JACKET, 0.05, { soft: 0.5 })), { y: -0.09, sy: r.range(0.88, 1.16), tint: hex(colours, r), light: LIGHT, rough: 0.95 });
  }
}

const LEAF = (() => {
  const tip = [0, 0.05, 0.34], l = [-0.075, 0.075, 0.15], rt = [0.075, 0.075, 0.15], m = [0, 0.06, 0.15], foot = [0, 0, 0];
  return [[foot, m, l], [foot, rt, m], [l, m, tip], [m, rt, tip]];
})();

const leafShape = () =>
  once('shop-leaf', [], () => {
    const m = new Shape(), uv = [[0, 0], [1, 0], [0, 1]];
    for (const [a, c, d] of LEAF) {
      triangle(m, a, c, d, [0, 1, 0], uv);
      triangle(m, a, d, c, [0, -1, 0], uv);
    }
    return m.build();
  });

/** A rubber plant that has lived in this shop for longer than the owner. */
function plant(s, x, z, h = 1.9) {
  const { b, r } = s, n = Math.round(h * 14), green = hex(['#4c7a3c', '#5d8a44', '#3f6d48'], r);
  const most = Math.min(x - s.x0, s.x1 - x, z - s.z1 + 0.38) / 0.35; // a leaf stops at the wall
  lit(b, lathe('shop-pot', [[0.13, 0], [0.18, 0.3], [0.195, 0.3], [0.195, 0.34], [0.16, 0.34], [0.155, 0.3], [0, 0.3]], 14), {
    x,
    z,
    tint: hex(['#b5673f', '#d8d0bd', '#2d4a52'], r),
    light: LIGHT,
  });
  lit(b, rod(h - 0.4, 0.014, 5), { x, y: 0.3, z, tint: linear('#5a4430'), light: LIGHT });
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), y = 0.62 + (h - 0.68) * t, k = Math.min(most, 1.7 - 0.75 * t);
    lit(b, leafShape(), { x, y, z, ry: i * 2.4 + r.range(-0.3, 0.3), rx: r.range(-0.45, 0.35) - 0.5 * t, s: k, tint: scaleTint(green, r.range(0.7, 1.35)), light: LIGHT + 0.1 * t, rough: 0.4 });
  }
}

/** An open rack on the floor; fill(x0, x1, y, z) lays something on each of its shelves. */
function rack(s, x, z, fill, { w = 0.95, h = 1.95, rows = 5 } = {}) {
  for (const q of [-1, 1]) for (const k of [-1, 1]) lit(s.b, post(0.03, h, 0.03), { x: x + q * (w / 2), z: z + k * 0.16, ...IRON, light: LIGHT });
  for (let i = 0; i < rows; i++) {
    const y = 0.35 + ((h - 0.4) * i) / (rows - 1);
    lit(s.b, slab(w, 0.025, 0.36), { x, y, z, ...WOOD, light: LIGHT * 0.9 });
    if (i < rows - 1) fill(x - w / 2 + 0.06, x + w / 2 - 0.06, y + 0.013, z);
  }
}

/** Steps against the shelves. */
function ladder(s, x, z, h = 2.7) {
  const v = s.b.at({ x, z, rx: -0.2 }), o = { ...WOOD, light: LIGHT };
  for (const q of [-1, 1]) lit(v, post(0.03, h, 0.055), { x: q * 0.2, ...o });
  for (let y = 0.3; y < h - 0.1; y += 0.3) lit(v, slab(0.38, 0.025, 0.06), { y, ...o });
}

/** Coloured discs that balance each other on wires. */
function mobile(s, colours) {
  const { b, r } = s;
  let hang = (s.x0 + s.x1) / 2, y = 2.95, z = (s.z0 + s.z1) / 2, reach = Math.min(1.5, wide(s) - 0.7);
  cord(s, hang, y, z);
  for (let i = 0; i < 5 && reach > 0.3; i++) {
    const turn = r.range(-0.5, 0.5), side = i % 2 ? 1 : -1, c = Math.cos(turn), n = Math.sin(turn);
    lit(b, rod(reach, 0.005, 4), { x: hang - (reach / 2) * c, y, z: z + (reach / 2) * n, ry: turn, rz: -Math.PI / 2, ...IRON, light: LIGHT });
    const end = hang + side * (reach / 2) * c, drop = r.range(0.1, 0.2), size = r.range(0.09, 0.15) * (1.15 - i * 0.1), at = z - side * (reach / 2) * n;
    lit(b, rod(drop, 0.006, 3), { x: end, y: y - drop, z: at, ...IRON, light: LIGHT });
    lit(b, cylinder(size, 0.008, 18), { x: end, y: y - drop - size, z: at - 0.004, rx: Math.PI / 2, tint: linear(colours[i % colours.length]), light: LIGHT + 0.15, rough: 0.4 });
    hang -= side * (reach / 2) * c * 0.55;
    z += side * (reach / 2) * n * 0.55;
    const next = r.range(0.18, 0.26);
    lit(b, rod(next, 0.006, 3), { x: hang, y: y - next, z, ...IRON, light: LIGHT });
    y -= next;
    reach *= 0.74;
  }
  lit(b, cylinder(0.11, 0.008, 18), { x: hang, y: y - 0.11, z, rx: Math.PI / 2, tint: linear(colours[2]), light: LIGHT + 0.15, rough: 0.4 });
}

const PRIMARY = ['#d8432e', '#e8b22a', '#2f6f9f', '#1f2326', '#efe7d6'], SOFT = ['#e9e2d2', '#dfe8ea', '#bcd2dc', '#f2ead8', '#d8b8b0', '#c9d6c0'];

const lantern = (s, colours) => (x, y, z) =>
  lit(s.b, ball(s.r.range(0.13, 0.2), 14), { x, y: y - 0.16, z, sy: 0.88, tint: hex(colours, s.r), light: LIGHT + 0.1, glow: 0.25, rough: 0.9 });

const MIDDLE = {
  workshop(s) {
    // Bicycles hang by the front wheel.
    const y = 2.62, x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, n = Math.min(3, Math.max(1, Math.floor(wide(s) / 1.1))), w = wide(s) - 0.3;
    lit(s.b, rod(w, 0.018, 6), { x: x - w / 2, y, z, rz: -Math.PI / 2, ...IRON, light: LIGHT });
    for (const q of [-1, 1]) cord(s, x + q * (w / 2 - 0.12), y, z);
    across(s, n, 0.6).forEach((at, i) => bicycle({ b: s.b.at({ x: at, y: y - 0.86, z, ry: 0.95 - i * 0.18, rz: Math.PI / 2 }) }, 0, -0.34, 0, 0, ['#d9d2c0', '#2f6f6a', '#b5442f'][i % 3], 0.95, LIGHT));
  },
  laundry: (s) => clothes(s, SOFT),
  tailor: (s) => clothes(s, ['#2c3440', '#4a4034', '#5d5a50', '#3a2c28', '#6a3a34', '#38485e', '#8a7a60']),
  bakery: (s) => across(s, wide(s) > 2.2 ? 2 : 1, 0.7).forEach((x) => rack(s, x, between(s), (a, c, y, z) => {
    for (let q = a + 0.12; q < c; q += 0.24) loaf(s, q, y, z, s.r.range(0.95, 1.2), s.r.chance(0.4), LIGHT + 0.05);
  })),
  deli: (s) => strung(s, Math.round(wide(s) / 0.36), (x, y, z, i) => {
    if (i % 3 === 1) for (let k = 0; k < 4; k++) lit(s.b, ball(0.05, 7), { x, y: y - 0.08 - k * 0.14, z, sy: 1.55, tint: linear('#8a3a26'), light: LIGHT, rough: 0.45 });
    else lit(s.b, lathe('ham', [[0, -0.46], [0.09, -0.41], [0.13, -0.29], [0.11, -0.15], [0.045, -0.05], [0.02, 0]], 9), { x, y, z, s: s.r.range(0.8, 1.15), tint: hex(['#a85a38', '#c08a52', '#8f4a30', '#d8c08a'], s.r), light: LIGHT, rough: 0.5 });
  }, { low: 2.2, high: 2.6 }),
  bar: (s) => strung(s, Math.round(wide(s) / 0.3), (x, y, z) =>
    lit(s.b, lathe('wine-glass', [[0.036, 0], [0.034, -0.004], [0.006, -0.012], [0.005, -0.085], [0.03, -0.105], [0.042, -0.15], [0.034, -0.2]], 8), { x, y, z, s: 1.25, tint: [0.62, 0.7, 0.72], ...GLASSY, light: 0.75 }), { low: 2.3, high: 2.45 }),
  keys: (s) => strung(s, Math.round(wide(s) / 0.75), (x, y, z) => {
    const k = s.r.range(1.5, 2.3);
    lit(s.b, once('door-key', [], doorKey), { x, y: y - 0.105 * k, z, s: k, rz: s.r.range(-0.08, 0.08), ry: s.r.range(-0.6, 0.6), ...BRASS, light: LIGHT + 0.1 });
  }),
  news(s) {
    // Postcards on a stand that squeaks when it turns.
    for (const x of across(s, wide(s) > 2.6 ? 2 : 1, 0.8)) {
      const v = s.b.at({ x, z: between(s), ry: s.r.range(0, 1.5) });
      lit(v, rod(2.05, 0.018, 6), { ...IRON, light: LIGHT });
      lit(v, cylinder(0.24, 0.03, 12), { ...IRON, light: LIGHT });
      for (let side = 0; side < 4; side++)
        for (let k = 0; k < 5; k++)
          for (const q of [-1, 1]) {
            const u = v.at({ ry: (side * Math.PI) / 2 }), w = 0.15, h = 0.21;
            lit(u, post(w, h, 0.006), { x: q * 0.085, y: 0.72 + k * 0.26, z: 0.175, rx: -0.12, ...cover(s.r.int(0, 3), w, h), light: LIGHT + 0.12 });
          }
    }
  },
  hall(s) {
    // The rope one queues behind, and a palm that has seen every film.
    const z = (s.z0 + s.z1) / 2, posts = across(s, Math.max(2, Math.round(wide(s) / 1.3)), 0.45);
    for (const x of posts) lit(s.b, lathe('queue-post', [[0.15, 0], [0.15, 0.02], [0.03, 0.05], [0.022, 0.92], [0.045, 0.96], [0.03, 1.02], [0, 1.03]], 12), { x, z, ...BRASS, light: LIGHT + 0.1 });
    for (let i = 1; i < posts.length; i++) {
      const w = posts[i] - posts[i - 1];
      lit(s.b, once('queue-rope', [w], () => tube([[0, 0.9, 0], [w * 0.2, 0.72, 0], [w * 0.5, 0.62, 0], [w * 0.8, 0.72, 0], [w, 0.9, 0]], 0.022, { sides: 6 })), { x: posts[i - 1], z, tint: linear('#8a1f2a'), light: LIGHT, rough: 0.9 });
    }
    plant(s, s.x1 - 0.5, s.z1 + 0.15, 2.3);
  },
  books(s) {
    const [x] = across(s, 1), side = s.r.pick([-1, 1]), away = Math.max(0, wide(s) / 2 - 0.75);
    rack(s, x + side * away, s.z1 + 0.1, (a, c, y, z) => bookRow(s, a, c, y, z, { light: LIGHT }), { w: 1.05, h: 2.15, rows: 6 });
    if (wide(s) > 1.9) ladder(s, x - side * away * 0.7, s.z1 + 0.18);
  },
  law(s) {
    plant(s, s.x0 + 0.45, between(s), 2.15);
    if (wide(s) < 1.8) return;
    const x = s.x1 - 0.55, z = between(s);
    lit(s.b, lathe('coat-stand', [[0.2, 0], [0.19, 0.03], [0.03, 0.06], [0.022, 1.75], [0.035, 1.8], [0, 1.84]], 10), { x, z, tint: linear('#4a2f1c'), light: LIGHT, rough: 0.35 });
    lit(s.b, once('jacket', [], () => sawn(JACKET, 0.05, { soft: 0.5 })), { x: x + 0.05, y: 1.72, z: z + 0.09, sy: 1.35, ry: 0.35, tint: linear('#5a4a34'), light: LIGHT, rough: 0.95 });
    lit(s.b, lathe('hat', [[0.17, 0], [0.17, 0.012], [0.09, 0.02], [0.085, 0.11], [0.05, 0.13], [0, 0.12]], 14), { x: x - 0.06, y: 1.8, z, rz: 0.25, tint: linear('#3a342c'), light: LIGHT, rough: 0.95 });
  },
  gallery(s) {
    mobile(s, PRIMARY);
    if (wide(s) > 2.6) plant(s, s.x0 + 0.45, s.z1 + 0.15, 1.8);
  },
  maps(s) {
    globe(s, (s.x0 + s.x1) / 2, 0.62, between(s), 2.4, [1, 1, 1], LIGHT + 0.1);
    lit(s.b, lathe('globe-table', [[0.3, 0], [0.28, 0.04], [0.05, 0.1], [0.05, 0.56], [0.34, 0.58], [0.34, 0.62], [0, 0.62]], 16), { x: (s.x0 + s.x1) / 2, z: (s.z0 + s.z1) / 2, ...WOOD, light: LIGHT });
  },
  toys(s) {
    strung(s, Math.round(wide(s) / 0.5), lantern(s, ['#d8432e', '#2f7f9f', '#3f8a5a', '#e07a2f', '#e0b83a', '#7a5aa0']), { low: 2.2, high: 2.9 });
  },
  records: (s) => strung(s, Math.round(wide(s) / 0.42), (x, y, z) => {
    const v = s.b.at({ x, y: y - 0.16, z, ry: s.r.range(-0.7, 0.7), rx: Math.PI / 2 });
    lit(v, cylinder(0.16, 0.006, 22), { tint: [0.014, 0.014, 0.016], rough: 0.12, day: 0.6, light: 0.9 });
    lit(v, cylinder(0.052, 0.008, 14), { tint: hex(CLOTH, s.r), light: LIGHT + 0.1 });
  }),
  /** What a telephone shows when it is on: rows of little rounded squares. */
  phones: (s) => strung(s, Math.round(wide(s) / 0.36), (x, y, z) =>
    lit(s.b, slab(0.24, 0.24, 0.03, 0.012), { x, y: y - 0.12, z, ry: s.r.range(-0.4, 0.4), tint: hex(['#d8432e', '#2f7f9f', '#3f8a5a', '#e07a2f', '#e0b83a', '#7a5aa0', '#e9e2d2'], s.r), light: LIGHT + 0.15, rough: 0.25 })),
  stationery: (s) => strung(s, Math.round(wide(s) / 0.55), lantern(s, SOFT), { low: 2.3, high: 2.9 }),
  parlour(s) {
    plant(s, s.x0 + 0.5, s.z1 + 0.15, 2.0);
    const x = s.x1 - 0.6, z = between(s);
    lit(s.b, lathe('floor-lamp', [[0.16, 0], [0.15, 0.03], [0.015, 0.05], [0.012, 1.5]], 10), { x, z, ...BRASS, light: LIGHT });
    lit(s.b, lathe('floor-shade', [[0.23, 1.42], [0.15, 1.72]], 16), { x, z, tint: [1, 0.86, 0.6], glow: 1.1, light: 0.5 });
  },
  optician: (s) => plant(s, s.x1 - 0.5, s.z1 + 0.15, 2.0),
};

/** @param s { b, r, x0, x1, z0, z1, ceiling }   @param picture the painted wall of the room */
export const fillMiddle = (s, picture) => MIDDLE[picture]?.(s);
