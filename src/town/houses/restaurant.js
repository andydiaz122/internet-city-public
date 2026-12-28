// The restaurant is not open yet: red brick with fresh joints, a scaffold with its boards, a window and a door behind sheets of ply, a cement
// mixer that sleeps, and a sheet of paper in a plastic sleeve that says when.
import { linear } from '../../geometry/colour.js';
import { box, tube, turned } from '../../geometry/shapes.js';
import { fitText } from '../../materials/signs.js';
import { cornice } from '../../world/facades/crowns.js';
import { fitWindows, raiseWall } from '../../world/facades/dress.js';
import { lintel, sill } from '../../world/facades/heads.js';
import { chimney } from '../../world/facades/roofs.js';
import { Sculpt } from '../../world/facades/sculpt.js';
import { sash } from '../../world/facades/windows.js';
import { downpipe } from '../../world/facades/clutter.js';
import { random } from '../../geometry/random.js';
import { beside, flanks } from './parts.js';

const TOP = 7.15, POLE = { tint: [0.62, 0.62, 0.6], grime: 0.4 };

export function restaurant(house) {
  const { b, w, d, rng, paint, ctx, fine } = house, half = w / 2, brick = paint('brick', '#94604a', 0.86), stone = paint('stone_trim', '#cfc3aa', 0.85);
  const upper = [-2.35, 0, 2.35].map((x) => ({ x, y: 4.1, w: 1.08, h: 1.75, rise: 0, floor: 1 })), shop = [{ x: -1.0, y: 0.62, w: 3.7, h: 2.15, rise: 0, floor: 0 }, { x: 2.35, y: 0.0, w: 1.15, h: 2.77, rise: 0, floor: 0 }];
  raiseWall(b, upper, { material: 'brick', tint: brick, x0: -half, x1: half, y1: TOP, rng, reveal: 0.2, top: TOP, soot: 0.25, strength: 0.5, foot: 0.16, niches: shop });
  // Behind the boards the openings are shut with dark cloth.
  b.add('wood_painted', new Sculpt().shade(0.4).block(-half + 0.4, half - 0.4, 0, 2.9, -0.21, -0.21, 'f').build(), { tint: linear('#2b2a27'), grime: 0.3 });
  fitWindows(b, upper, { seed: 'restaurant', life: 'empty', lit: 0, span: 1, dirt: 0.75, tint: linear('#cfc6b0'), set: 0.13, unit: (o, i) => sash({ w: o.w, h: o.h, upper: [2, 1], lower: [1, 1], variant: i }) });
  for (const o of upper) {
    b.add('stone_trim', lintel(o.w, { high: 0.26, out: 0.03, ear: 0.14, kind: 'capped' }), { x: o.x, y: o.y + o.h, tint: stone, grime: 0.18 });
    b.add('stone_trim', sill(o.w, { high: 0.12, out: 0.09, ear: 0.12, deep: 0.17 }), { x: o.x, y: o.y, tint: stone, grime: 0.25 });
  }
  b.add('stone_trim', new Sculpt().slab(-half, half, 3.0, 3.34, 0, 0.09, 0.02, 'lrtu').build(), { tint: stone, grime: 0.2 });
  cornice(house, { y: TOP - 0.42, high: 0.62, out: 0.42, kind: 'italianate', material: 'metal_painted', tint: linear('#4d5a52'), brackets: { every: 1.15, high: 0.3, wide: 0.12 }, back: 0.3 });
  boards(b, rng, shop);
  notice(b, fine, ctx);
  scaffold(house);
  mixer(b.at({ x: 2.05, z: 1.16, ry: 0.42 }));
  heap(b, rng);
  flanks(house, { material: 'brick', tint: brick.map((v) => v * 0.95), h: TOP, from: 0.02, sides: 'lb' });
  towardLane(house, brick, stone);
  b.add('roof', new Sculpt().block(-half, half, TOP - 0.3, TOP - 0.3, -d, -0.2, 't').build(), {});
  chimney({ up: b, rng }, 2.7, -5, { high: 1.9, wide: 1.1, deep: 0.6, pots: 3, deck: TOP - 0.3, tint: brick });
}

/** The flank on South Lane: windows, a pipe, and the letters of the bakery that was here before, as far as the rain has left them. */
function towardLane(house, brick, stone) {
  const { d, rng, ctx } = house, c = beside(house, 'r'), a = d / 2, high = [-2.7, 0.4, 3.3].map((x) => ({ x, y: 4.1, w: 0.95, h: 1.7, rise: 0, floor: 1 })), low = { x: -2.7, y: 0.95, w: 1.05, h: 1.6, rise: 0, floor: 0 };
  raiseWall(c, high, { material: 'brick', tint: brick.map((v) => v * 0.95), x0: -a, x1: a, y1: TOP, rng, reveal: 0.18, top: TOP, soot: 0.35, strength: 0.7, foot: 0.3, niches: [low] });
  fitWindows(c, high, { seed: 'restaurant lane', life: 'empty', lit: 0, span: 1, dirt: 0.7, tint: linear('#cfc6b0'), set: 0.12, unit: (o, i) => sash({ w: o.w, h: o.h, upper: [2, 1], lower: [1, 1], variant: i }) });
  boards(c, rng, [low]);
  for (const o of [...high, low]) {
    c.add('stone_trim', lintel(o.w, { high: 0.24, out: 0.03, ear: 0.13 }), { x: o.x, y: o.y + o.h, tint: stone, grime: 0.2 });
    c.add('stone_trim', sill(o.w, { high: 0.1, out: 0.08, ear: 0.1, deep: 0.15 }), { x: o.x, y: o.y, tint: stone, grime: 0.3 });
  }
  ctx.signs.add(house.ctx.fine.at(house.place).at({ x: house.w / 2, z: -d / 2, ry: Math.PI / 2 }), { width: 3.9, height: 0.72, sharpness: 95, x: 1.75, y: 3.36, z: 0.006, tint: [0.6, 0.6, 0.6] }, (g, W, H) => {
    const r = random('bakery');
    g.globalAlpha = 0.5; g.fillStyle = '#e9e0cc';
    fitText(g, 'BAKERY', '700 {}px "Copperplate"', W * 0.9, H * 0.94, 0.3);
    g.fillText('BAKERY', W / 2, H / 2);
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 420; i++) { g.globalAlpha = r.range(0.1, 0.6); g.fillRect(r.range(0, W), r.range(0, H), r.range(1, 14), r.range(0.4, 1.6)); }
    for (let y = 0; y < H; y += 7.5) { g.globalAlpha = 0.55; g.fillRect(0, y, W, 1); }
  });
  downpipe(c, { x: a - 0.35, y0: 0, y1: TOP - 0.5, z: 0.08, tint: linear('#4d5a52'), hopper: true });
}

/** Sheets of ply screwed over the openings, with battens, each from another job. */
function boards(b, rng, openings) {
  for (const o of openings) {
    const n = Math.max(1, Math.round(o.w / 1.22));
    for (let i = 0; i < n; i++) {
      const wide = o.w / n + 0.06, x = o.x - o.w / 2 + (o.w * (i + 0.5)) / n, k = rng.range(0.8, 1.05);
      b.add('plywood', box(wide - 0.008, o.h + 0.12, 0.018, { base: true }), { x, y: o.y + 0.02, z: 0.012 + (i % 2) * 0.004, rz: rng.range(-0.004, 0.004), tint: [0.95 * k, 0.88 * k, 0.76 * k], grime: rng.range(0.12, 0.35) });
      for (const y of [0.18, o.h - 0.14]) for (const s of [-1, 1]) b.add('iron', turned([[0, 0.004], [0.009, 0.002], [0.01, 0]], 6), { x: x + s * (wide / 2 - 0.07), y: o.y + y, z: 0.026, rx: Math.PI / 2, tint: [1.6, 1.6, 1.5] });
    }
    b.add('wood_varnished', box(o.w + 0.1, 0.09, 0.03, { base: true, bevel: 0.004 }), { x: o.x, y: o.y + o.h * 0.52, z: 0.042, tint: [0.9, 0.74, 0.54], grime: 0.2 });
  }
}

/** Two rows of poles, three floors of planks, ladders of cross pieces, a sheet of sailcloth rolled up under the top rail. */
function scaffold({ b, rng }) {
  const xs = [-3.35, -1.2, 0.92, 2.98], near = 1.32, back = 0.34, floors = [2.12, 4.1, 6.1], top = 7.9, m = new Sculpt();
  const pole = (p, q, r = 0.024) => b.add('chrome', tube([p, q], r, { sides: 7, caps: false }), POLE);
  for (const x of xs) for (const z of [back, near]) {
    pole([x, 0.05, z], [x, z === near ? top : top - 0.6, z]);
    b.add('iron', box(0.15, 0.012, 0.15, { base: true }), { x, z, y: 0.035, tint: [1.5, 1.4, 1.3], grime: 0.6 });
    b.add('wood_varnished', box(0.24, 0.036, 0.24, { base: true, bevel: 0.004 }), { x, z, ry: rng.range(-0.2, 0.2), tint: [0.7, 0.58, 0.44], grime: 0.5 });
  }
  for (const y of floors) {
    for (const z of [back, near]) pole([-3.5, y - 0.05, z], [3.16, y - 0.05, z]);
    for (const x of xs) pole([x, y - 0.1, back - 0.24], [x, y - 0.1, near + 0.14]);
    pole([-3.5, y + 1.0, near + 0.03], [3.16, y + 1.0, near + 0.03]); if (y < 6) pole([-3.5, y + 0.5, near + 0.03], [3.16, y + 0.5, near + 0.03], 0.021);
    for (let i = 0; i < 4; i++) { const long = rng.range(6.4, 6.6), k = rng.range(0.7, 1.05); b.add('wood_varnished', box(long, 0.045, 0.215, { bevel: 0.004 }), { x: rng.range(-0.08, 0.08) - 0.16, y, z: back + 0.1 + i * 0.232, ry: rng.range(-0.004, 0.004), tint: [0.78 * k, 0.66 * k, 0.5 * k], grime: rng.range(0.25, 0.5) }); }
  }
  for (const [i, y] of [[0, 0.1], [2, 2.2], [0, 4.2]]) pole([xs[i], y, near + 0.05], [xs[i + 1], y + 1.95, near + 0.05], 0.022);
  for (const x of xs) for (const y of floors) for (const z of [back, near]) b.add('iron', box(0.075, 0.075, 0.075, { bevel: 0.012 }), { x, y: y - 0.06, z, tint: [1.9, 1.7, 1.5], grime: 0.5 });
  // The ladder.
  const at = (t, s) => [-2.6 + s * 0.2, 0.05 + t * 2.75, 1.02 - t * 0.5];
  for (const s of [-1, 1]) m.bar(at(0, s), at(1, s), 0.05, 0.028);
  for (let i = 1; i < 10; i++) m.rod(at(i / 10, -1), at(i / 10, 1), 0.026);
  b.add('wood_varnished', m.build(), { tint: [0.85, 0.7, 0.48], grime: 0.25 });
  sailcloth(b, near);
  // A bucket on a rope, let down half way.
  b.add('rubber', tube([[1.9, 6.95, near + 0.1], [1.9, 3.35, near + 0.12]], 0.006, { sides: 4 }), { tint: linear('#a89a78') });
  b.add('metal_painted', turned([[0, 0], [0.1, 0], [0.105, 0.01], [0.13, 0.24], [0.136, 0.245], [0.124, 0.245], [0.1, 0.02], [0, 0.02]], 14), { x: 1.9, y: 3.0, z: near + 0.12, tint: linear('#3b3c3a'), grime: 0.5 });
  b.add('iron', tube([[1.775, 3.24, near + 0.12], [1.82, 3.33, near + 0.12], [1.9, 3.36, near + 0.12], [1.98, 3.33, near + 0.12], [2.025, 3.24, near + 0.12]], 0.004, { sides: 4 }), { tint: [2, 2, 2] });
}

/** The sheet that keeps the rain off fresh mortar, rolled up and tied to the rail while it is dry. One end has come loose. */
function sailcloth(b, near) {
  const roll = [], loose = new Sculpt(), tint = linear('#cdbf9f').map((v) => v * 0.72);
  for (let i = 0; i <= 20; i++) { const s = i / 20; roll.push([-3.3 + 4.3 * s, 7.02 - 0.05 * Math.abs(Math.sin(s * Math.PI * 5)), near + 0.09]); }
  b.add('fabric', tube(roll, roll.map((_, i) => 0.075 + 0.018 * Math.abs(Math.sin((i / 20) * Math.PI * 5))), { sides: 9 }), { tint, grime: 0.25 });
  for (let i = 1; i < 5; i++) b.add('rubber', turned([[0.078, -0.01], [0.086, 0], [0.078, 0.01]], 9), { x: -3.3 + (4.3 * i) / 5, y: 7.02, z: near + 0.09, rz: Math.PI / 2, tint: linear('#4a4438') });
  const at = (i, k) => { const s = i / 10, t = k / 8, w = 1 - t * 0.35; return [1.0 - 1.0 * s * w, 6.98 - 1.15 * t * (1 - s * 0.45), near + 0.1 + Math.sin(s * 14 + t * 2) * 0.035 * t + 0.02]; };
  for (let i = 0; i < 10; i++) for (let k = 0; k < 8; k++) {
    const [p, q, r, t] = [at(i + 1, k + 1), at(i, k + 1), at(i, k), at(i + 1, k)], e = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], f = [t[0] - p[0], t[1] - p[1], t[2] - p[2]];
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n) || 1, m = n.map((v) => v / l);
    loose.quad(p, q, r, t, m, [p[0], p[1]], [q[0], q[1]], [r[0], r[1]], [t[0], t[1]]); loose.quad(q, p, t, r, m.map((v) => -v), [q[0], q[1]], [p[0], p[1]], [t[0], t[1]], [r[0], r[1]]);
  }
  b.add('fabric', loose.build(), { tint, grime: 0.25 });
}

/** The notice in its sleeve, pinned to the ply with four drawing pins. */
function notice(b, fine, ctx) {
  const at = b.at({ x: -0.42, y: 1.62, z: 0.034, rz: 0.018 });
  ctx.signs.add(at, { width: 0.3, height: 0.42, sharpness: 560, z: 0.001, tint: [0.92, 0.92, 0.92] }, (g, W, H) => {
    g.fillStyle = 'rgba(214,222,226,1)'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#f4f1e8'; g.fillRect(W * 0.045, H * 0.03, W * 0.91, H * 0.93);
    g.fillStyle = '#26231f';
    [['Opens', 0.3], ['when its kitchen', 0.45], ['is written.', 0.6]].forEach(([text, y]) => { g.font = '500 3.9px "American Typewriter", serif'; g.fillText(text, W / 2, H * y); });
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(W * 0.1, H * 0.98); g.lineTo(W * 0.32, H * 0.03); g.stroke();
    g.fillStyle = 'rgba(120,140,150,.25)'; g.fillRect(0, 0, W, H * 0.025); g.fillRect(0, H * 0.965, W, H * 0.035);
  });
  for (const [x, y] of [[-0.13, 0.19], [0.13, 0.19], [-0.13, -0.19], [0.13, -0.19]]) at.add('metal_painted', turned([[0, 0.009], [0.008, 0.007], [0.01, 0]], 8), { x, y, z: 0.002, rx: Math.PI / 2, tint: linear('#a83224') });
}

/** Cement mixer: a drum that hangs open to the ground, on two wheels, with dry cement down its side. */
function mixer(b) {
  const orange = { tint: linear('#b5562a').map((v) => v * 0.85), grime: 0.45 }, grey = { tint: linear('#55585a'), grime: 0.5 };
  const drum = b.at({ y: 0.92, z: 0.05, rx: 2.02 });
  drum.add('metal_painted', turned([[0, -0.36], [0.19, -0.345], [0.29, -0.27], [0.335, -0.1], [0.335, 0.04], [0.3, 0.2], [0.21, 0.38], [0.2, 0.4], [0.185, 0.39], [0.27, 0.19], [0.3, 0.02], [0.2, -0.28], [0, -0.32]], 22), orange);
  drum.add('metal_painted', turned([[0.336, -0.06], [0.36, -0.05], [0.36, -0.01], [0.336, 0]], 26), grey);
  const m = new Sculpt();
  for (const s of [-1, 1]) m.bar([s * 0.4, 0.92, 0], [s * 0.34, 0.12, 0.34], 0.05).bar([s * 0.4, 0.92, 0], [s * 0.34, 0.2, -0.36], 0.05).bar([s * 0.34, 0.16, -0.4], [s * 0.34, 0.16, 0.38], 0.045).slab(s * 0.4 - 0.05, s * 0.4 + 0.05, 0.82, 1.02, -0.06, 0.06, 0.01, 'lrtub');
  m.bar([-0.36, 0.16, 0.34], [0.36, 0.16, 0.34], 0.045).bar([-0.36, 0.2, -0.36], [0.36, 0.2, -0.36], 0.045).slab(-0.62, -0.42, 0.62, 1.02, -0.17, 0.17, 0.03, 'lrtub');
  b.add('metal_painted', m.build(), grey);
  for (const s of [-1, 1]) { b.add('rubber', turned([[0.09, -0.045], [0.15, -0.05], [0.16, -0.03], [0.16, 0.03], [0.15, 0.05], [0.09, 0.045]], 16), { x: s * 0.42, y: 0.16, z: -0.36, rz: Math.PI / 2, tint: [0.7, 0.7, 0.7], grime: 0.6 }); b.add('metal_painted', turned([[0, 0.03], [0.09, 0.03], [0.09, -0.03], [0, -0.03]], 12), { x: s * 0.42, y: 0.16, z: -0.36, rz: Math.PI / 2, ...orange }); }
  b.add('iron', tube([[0.44, 0.92, 0], [0.56, 0.92, 0], [0.56, 1.12, 0.14], [0.56, 1.12, 0.36]], 0.014, { sides: 6 }), { tint: [1.6, 1.5, 1.4], grime: 0.4 });
}

/** Bricks on a pallet, sand with a shovel in it, two sacks under a sheet. */
function heap(b, rng) {
  const p = b.at({ x: -2.85, z: 0.95, ry: 0.06 });
  for (let i = 0; i < 5; i++) p.add('wood_varnished', box(1.0, 0.02, 0.12, { base: true }), { y: 0.1, z: -0.36 + i * 0.18, tint: [0.75, 0.62, 0.45], grime: 0.45 });
  for (const z of [-0.34, 0, 0.34]) p.add('wood_varnished', box(1.0, 0.09, 0.09, { base: true }), { z, tint: [0.66, 0.54, 0.4], grime: 0.5 });
  for (let y = 0; y < 5; y++) for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) {
    if (y === 4 && (i > 1 || k > 3)) continue;
    const c = rng.range(0.75, 1.2), turn = y % 2;
    if (turn && k > 5) continue;
    p.add('brick', box(0.215, 0.066, 0.104, { base: true }), { x: -0.36 + i * 0.236 + rng.range(-0.006, 0.006), y: 0.122 + y * 0.069, z: -0.3 + k * 0.118 + rng.range(-0.005, 0.005), ry: rng.range(-0.03, 0.03), tint: [0.75 * c, 0.55 * c, 0.5 * c], grime: 0.2 });
  }
  b.add('soil', turned([[0.72, 0], [0.55, 0.12], [0.34, 0.27], [0.12, 0.38], [0, 0.4]], 16), { x: 1.15, z: 0.86, sz: 0.62, tint: [2, 1.85, 1.4], grime: 0 });
  b.add('wood_varnished', tube([[1.05, 0.28, 0.84], [0.78, 1.36, 0.6]], 0.017, { sides: 7 }), { tint: [0.95, 0.75, 0.5], grime: 0.25 });
  for (let i = 0; i < 2; i++) b.add('fabric', box(0.62, 0.15, 0.4, { base: true, bevel: 0.05 }), { x: -1.5, z: 0.86, y: i * 0.145, ry: 0.1 + i * 0.12, tint: linear('#c9bfa6').map((v) => v * 0.7), grime: 0.3 });
}
