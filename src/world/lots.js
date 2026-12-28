// Ground nobody has built on yet. A fence keeps it, a sign says what every missing page says, and when somebody types an
// address the fence goes down and a building comes up. Everything here is one group per lot, so it can leave alone.
import { BufferAttribute, BufferGeometry, Group, TorusGeometry } from 'three/webgpu';
import { Batch } from '../geometry/batch.js';
import { linear, scaleTint } from '../geometry/colour.js';
import { random } from '../geometry/random.js';
import { Mesher, box, tube } from '../geometry/shapes.js';
import { createSigns } from '../materials/signs.js';
import { LOTS } from './plan.js';

const ZINC = linear('#b9bdbf'), STEEL = linear('#8f9496'), HOARDING = ['#2f4a3a', '#31465a', '#54524a'].map(linear), PLY = linear('#c9a878');
const WEEDS = ['#7d7a3a', '#94884a', '#5f6b32', '#a8955c', '#6f7038'].map(linear);
const BRICKS = ['#8b4a35', '#7d4030', '#a9654a'].map(linear);
const BACK = -12.6; // the yard wall of the next street
const SERIF = '"Times New Roman", Times, serif';

/** A flat sheet of fence between two points at the front, uv in metres. */
function sheet(x0, x1, y0, y1) {
  const m = new Mesher();
  m.quad([x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0], [0, 0, 1], [x0, y0], [x1, y0], [x1, y1], [x0, y1]);
  return m.build();
}

// ---- weeds ----
const tufts = Array.from({ length: 5 }, (_, n) => {
  const r = random(`tuft-${n}`), p = [], normal = [], uv = [], index = [];
  for (let i = 0; i < 15; i++) {
    const a = r.range(0, 6.28), lean = r.range(0.12, 0.6), tall = r.range(0.35, 1), w = r.range(0.006, 0.014), out = r.range(0, 0.07);
    const dx = Math.cos(a), dz = Math.sin(a), at = p.length / 3;
    for (const [t, k] of [[0, 1], [0.55, 0.8], [1, 0]]) {
      const reach = out + lean * tall * t * t * 0.6, y = tall * (t - lean * 0.22 * t * t);
      for (const side of k ? [-1, 1] : [0]) {
        p.push(dx * reach - dz * w * k * side, y, dz * reach + dx * w * k * side);
        normal.push(dx * 0.35, 0.9, dz * 0.35);
        uv.push(side, y);
      }
    }
    index.push(at, at + 1, at + 3, at, at + 3, at + 2, at + 2, at + 3, at + 4);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  return g;
});

function weeds(batch, width, r) {
  const put = (x, z, s) => batch.add('weeds', r.pick(tufts), { x, y: -0.03, z, ry: r.range(0, 6.28), sx: s * r.range(0.8, 1.3), sz: s * r.range(0.8, 1.3), sy: s * r.range(0.6, 1.15), tint: scaleTint(r.pick(WEEDS), r.range(0.75, 1.15)) });
  const half = width / 2 - 0.25;
  for (let i = 0; i < 46; i++) put(r.range(-half, half), -r.range(0.12, 0.5), r.range(0.3, 0.62)); // nobody cuts along the fence
  for (let i = 0; i < 44; i++) put(r.chance(0.5) ? -half + r() ** 2 * 1.6 : half - r() ** 2 * 1.6, r.range(BACK + 0.4, -0.5), r.range(0.5, 1.1));
  const patches = Array.from({ length: 5 }, () => [r.range(-half, half), r.range(BACK + 1, -1.4)]);
  for (let i = 0; i < 70; i++) { const [x, z] = r.pick(patches); put(Math.max(-half, Math.min(half, x + r.range(-1, 1) * r.range(0, 1.3))), Math.min(-0.3, z + r.range(-1, 1) * r.range(0, 1.3)), r.range(0.45, 1)); }
}

// ---- what people leave ----
const brick = box(0.205, 0.06, 0.098, { bevel: 0.006 });
function rubble(batch, width, r) {
  const x0 = r.range(-width * 0.3, width * 0.3), z0 = r.range(-9, -3);
  for (let i = 0; i < 26; i++) {
    const k = r() ** 0.6, a = r.range(0, 6.28), high = Math.max(0, 0.16 - k * 0.2);
    batch.add('brick_painted', brick, { x: x0 + Math.cos(a) * k * 1.2, y: 0.02 + high * r(), z: z0 + Math.sin(a) * k * 0.9, ry: r.range(0, 6.28), rx: r.range(-0.35, 0.35), rz: r.range(-0.3, 0.3), tint: r.pick(BRICKS), grime: r.range(0.2, 0.7) });
  }
}
const tyre = new TorusGeometry(0.24, 0.095, 10, 26);

const wheel = new TorusGeometry(0.045, 0.018, 8, 16);
/** Everybody has one of these somewhere on the internet. */
function cart(batch, signs, at, r) {
  const b = batch.at(at), rod = (points, radius = 0.006, tint = ZINC) => b.add('metal_painted', tube(points, radius, { sides: 6 }), { tint, grime: 0.25 });
  // The basket is wider and higher at the handle. Corners: [half width, height, along]
  const top = { back: [0.285, 1.0, -0.42], front: [0.215, 0.93, 0.45] }, bottom = { back: [0.255, 0.55, -0.36], front: [0.2, 0.62, 0.41] };
  const corner = ([w, y, z], side) => [w * side, y, z];
  for (const side of [1, -1]) {
    rod([corner(top.back, side), corner(top.front, side)], 0.008);
    rod([corner(bottom.back, side), corner(bottom.front, side)]);
    for (const end of ['back', 'front']) rod([corner(bottom[end], side), corner(top[end], side)], 0.008);
    const f = side * 0.24;
    rod([[f, 0.13, 0.44], [f, 0.2, 0.42], [f, 0.24, -0.38], [f, 0.55, -0.45], [f * 1.18, 1.03, -0.5]], 0.0125, STEEL);
  }
  for (const [a, y] of [[top, 1], [bottom, 1]]) for (const end of ['back', 'front']) rod([corner(a[end], -1), corner(a[end], 1)], 0.007 * y);
  b.add('metal_painted', tube([[-0.29, 1.035, -0.51], [0.29, 1.035, -0.51]], 0.017, { sides: 10 }), { tint: linear('#b3261e'), grime: 0.2 });
  rod([[-0.24, 0.24, -0.36], [0.24, 0.24, -0.36]], 0.01, STEEL);
  rod([[-0.24, 0.215, 0.3], [0.24, 0.215, 0.3]], 0.01, STEEL);
  const wall = (p, q, s, t) => {
    const m = new Mesher(), len = (a, c) => Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]);
    const u = q.map((v, i) => v - p[i]), v = t.map((k, i) => k - p[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n);
    m.quad(p, q, s, t, n.map((k) => k / l), [0, 0], [len(p, q), 0], [len(t, s), len(p, t)], [0, len(p, t)]);
    b.add('cart_wire', m.build(), { tint: ZINC, grime: 0.12 });
  };
  for (const side of [1, -1]) wall(corner(bottom.back, side), corner(bottom.front, side), corner(top.front, side), corner(top.back, side));
  wall(corner(bottom.front, -1), corner(bottom.front, 1), corner(top.front, 1), corner(top.front, -1));
  wall(corner(bottom.back, 1), corner(bottom.back, -1), corner(top.back, -1), corner(top.back, 1));
  wall(corner(bottom.back, -1), corner(bottom.back, 1), corner(bottom.front, 1), corner(bottom.front, -1));
  for (const [x, z] of [[0.24, 0.44], [-0.24, 0.44], [0.24, -0.36], [-0.24, -0.36]]) b.add('metal_painted', wheel, { x, y: 0.063, z, ry: Math.PI / 2 + r.range(-0.5, 0.5), tint: [0.03, 0.03, 0.03], grime: 0.4 });
  b.add('plywood', box(0.24, 0.15, 0.3, { bevel: 0.004 }), { x: 0.02, y: 0.68, z: 0.1, ry: 0.3, tint: [0.95, 0.74, 0.5] }); // the one item in it
  signs.add(b, { width: 0.2, height: 0.12, x: 0, y: 0.965, z: -0.55, rx: 0.1, ry: Math.PI, sharpness: 900 }, (g, w, h) => {
    g.fillStyle = '#f6f3ea'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#111'; g.font = `bold 2.5px ${SERIF}`; g.fillText('Your cart', w / 2, 3.4);
    g.font = `1.9px ${SERIF}`; g.fillText('You left 1 item behind.', w / 2, 7.2);
  });
}

// ---- the signs ----
function notFound(signs, batch, o) {
  batch.add('metal_painted', box(1.3, 0.86, 0.012, { bevel: 0.004 }), { x: o.x, y: o.y, z: o.z - 0.009, tint: linear('#eeece6'), grime: 0.12 });
  signs.add(batch, { width: 1.28, height: 0.84, sharpness: 420, ...o }, (g, w, h) => {
    g.fillStyle = '#f8f7f3'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#000'; g.lineWidth = 0.5; g.strokeRect(3, 3, w - 6, h - 6);
    g.fillStyle = '#000'; g.font = `bold 38px ${SERIF}`; g.fillText('404', w / 2, 27);
    g.font = `11px ${SERIF}`; g.fillText('There is nothing here yet.', w / 2, 53);
    g.font = `7.2px ${SERIF}`; g.fillStyle = '#222'; g.fillText('Type any address and it will be built.', w / 2, 68);
    g.fillStyle = '#77736a'; for (const [x, y] of [[6, 6], [w - 6, 6], [6, h - 6], [w - 6, h - 6]]) { g.beginPath(); g.arc(x, y, 0.9, 0, 7); g.fill(); }
  });
}

// ---- three ways to keep people out ----
const FENCES = {
  /** Chain link on steel posts, with a gate nobody has the key to. */
  link(batch, signs, width, r) {
    const half = width / 2 - 0.06, high = 2.15, spans = Math.round(width / 2.3), z = -0.12, f = batch.at({ z });
    const xs = Array.from({ length: spans + 1 }, (_, i) => -half + (2 * half * i) / spans);
    for (const x of xs) {
      f.add('metal_painted', tube([[x, -0.1, 0], [x, high + 0.05, 0]], 0.03, { sides: 10 }), { tint: ZINC, grime: 0.3 });
      f.add('metal_painted', tube([[x, high + 0.05, 0], [x, high + 0.09, 0]], [0.036, 0.012], { sides: 10 }), { tint: ZINC, grime: 0.2 });
    }
    f.add('metal_painted', tube([[-half, high, 0], [half, high, 0]], 0.021, { sides: 8 }), { tint: ZINC, grime: 0.25 });
    f.add('metal_painted', tube([[-half, 0.05, 0.004], [half, 0.045, 0.004]], 0.004, { sides: 4 }), { tint: ZINC, grime: 0.5 });
    f.add('chain_link', sheet(-half, half, 0.03, high), { z: 0.03, tint: ZINC, grime: r.range(0.05, 0.3) });
    notFound(signs, f, { x: r.range(-0.7, 0.7), y: 1.38, z: 0.052, rz: r.range(-0.012, 0.012) });
  },
  /** Painted plywood, the kind that hides whatever is not ready. */
  boards(batch, signs, width, r) {
    const paint = r.pick(HOARDING), n = Math.round(width / 1.22), w = width / n, z = -0.14, high = 2.44;
    for (let i = 0; i < n; i++) {
      const x = -width / 2 + w * (i + 0.5), old = r.chance(0.22);
      batch.add(old ? 'plywood' : 'wood_painted', box(w - 0.012, high, 0.019, { bevel: 0.003 }), { x, y: high / 2 + r.range(-0.012, 0.012), z: z + r.range(-0.006, 0.006), rz: r.range(-0.003, 0.003), tint: old ? PLY : scaleTint(paint, r.range(0.88, 1.12)), grime: r.range(0.15, 0.4) });
      batch.add('wood_varnished', box(0.09, high, 0.045), { x: x - w / 2, y: high / 2, z: z - 0.035, tint: [0.8, 0.7, 0.55], grime: 0.3 });
    }
    batch.add('wood_painted', box(width, 0.045, 0.14, { bevel: 0.006 }), { y: high + 0.024, z: z - 0.02, tint: scaleTint(paint, 0.8), grime: 0.35 });
    const at = r.int(1, n - 2), x = -width / 2 + w * (at + 0.5) + w / 2;
    notFound(signs, batch, { x, y: 1.5, z: z + 0.036, rz: r.range(-0.01, 0.01) });
    for (const i of [0, n - 1]) signs.add(batch, { width: 1.0, height: 0.62, sharpness: 220, x: -width / 2 + w * (i + 0.5), y: 1.5, z: z + 0.018 }, (g, W, H) => {
      g.fillStyle = 'rgba(236,232,220,.92)'; g.font = 'bold 17px "DIN Condensed", "Arial Narrow", sans-serif'; g.letterSpacing = '1.6px';
      g.fillText('POST NO', W / 2, H * 0.3); g.fillText('SPOILERS', W / 2, H * 0.68);
    });
  },
  /** A knee-high rail round a sheet of nothing. */
  blank(batch, signs, width, r) {
    const half = width / 2 - 0.1, wood = scaleTint(linear('#8a7a63'), r.range(0.85, 1.1)), n = Math.round(width / 1.7), post = box(0.1, 0.62, 0.1, { bevel: 0.012 });
    for (let i = 0; i <= n; i++) batch.add('wood_painted', post, { x: -half + (2 * half * i) / n, y: 0.27, z: -0.16, ry: r.range(-0.05, 0.05), tint: wood, grime: 0.4 });
    batch.add('wood_painted', box(2 * half + 0.1, 0.1, 0.05, { bevel: 0.01 }), { y: 0.47, z: -0.09, tint: wood, grime: 0.35 });
    for (const x of [-0.95, 0.95]) batch.add('wood_painted', box(0.09, 2.5, 0.09, { bevel: 0.008 }), { x, y: 1.2, z: -2.3, tint: wood, grime: 0.35 });
    batch.add('wood_painted', box(2.3, 1.55, 0.03, { bevel: 0.006 }), { y: 1.62, z: -2.24, tint: linear('#efece4'), grime: 0.12 });
    signs.add(batch, { width: 2.26, height: 1.5, sharpness: 300, y: 1.62, z: -2.222 }, (g, w, h) => {
      g.fillStyle = '#f7f5ef'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#111'; g.font = `15px ${SERIF}`; g.fillText('This page intentionally left blank.', w / 2, h * 0.44);
      g.font = `8.4px ${SERIF}`; g.fillStyle = '#444'; g.fillText('404. Type any address and it will be built here.', w / 2, h * 0.6);
    });
  },
};
const KINDS = ['link', 'boards', 'link', 'blank'];

/** @param {{materials:object, replay?:object}} o replay: records the lots while they stand still, see engine/replay.js
 *  @returns {{group:Group, show(lotId:string, on:boolean):void, update(dt:number):void}} */
export function buildLots({ materials, replay = null }) {
  const signs = createSigns(materials, { size: 2048 }), group = new Group(), plots = new Map();
  group.name = 'empty-lots';
  LOTS.filter((l) => l.empty).forEach((lot, i) => {
    const r = random(`lot-${lot.id}`), batch = new Batch(), b = batch.at(lot.matrix), kind = KINDS[i % KINDS.length];
    FENCES[kind](b, signs, lot.width, r);
    weeds(b, lot.width, r);
    if (r.chance(0.7)) rubble(b, lot.width, r);
    if (r.chance(0.5)) b.add('metal_painted', tyre, { x: r.range(-3, 3), y: 0.085, z: r.range(-6, -2), rx: Math.PI / 2 + r.range(-0.1, 0.1), tint: [0.022, 0.021, 0.02], grime: 0.45 });
    if (kind !== 'boards' && i % 3 !== 1) cart(b, signs, { x: r.range(-2.4, 2.4), y: 0, z: r.range(-3.4, -1.7), ry: r.range(-2.4, -0.6) }, r);
    const plot = batch.build(materials, { name: `lot-${lot.id}` });
    plot.children.forEach((m) => { if (m.name.endsWith('weeds')) m.castShadow = false; });
    group.add(plot);
    replay?.add(plot);
    plots.set(lot.id, { plot, at: 1, goal: 1 });
  });
  signs.finish();
  return {
    group,
    /** Clears the lot, or fences it again. */
    show(id, on, { quick = false } = {}) { const p = plots.get(id); if (!p) return; p.goal = on ? 1 : 0; if (quick) { p.at = p.goal; settle(p); } },
    update(dt) {
      for (const p of plots.values()) {
        if (p.at === p.goal) continue;
        p.at = p.goal > p.at ? Math.min(1, p.at + dt / 0.9) : Math.max(0, p.at - dt / 0.7);
        settle(p);
      }
    },
  };
  function settle({ plot, at, goal }) {
    replay?.drop(plot);
    plot.visible = at > 0;
    plot.position.y = -2.8 * (1 - at * at * (3 - 2 * at));
    plot.updateMatrixWorld(true);
    if (at === goal) replay?.add(plot);
  }
}
