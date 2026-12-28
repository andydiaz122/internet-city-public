// The set house: it was a cinema once. A tall plain front, a flat canopy with a frame for changing letters, two poster cases that only show a time
// and a chair, and three high windows behind which nothing seems to go on.
import { linear } from '../../geometry/colour.js';
import { box } from '../../geometry/shapes.js';
import { random } from '../../geometry/random.js';
import { fitText } from '../../materials/signs.js';
import { PROFILES } from '../../world/facades/crowns.js';
import { fitWindows, raiseWall } from '../../world/facades/dress.js';
import { sill } from '../../world/facades/heads.js';
import { arc, Sculpt, sweep, surround } from '../../world/facades/sculpt.js';
import { steel } from '../../world/facades/windows.js';
import { downpipe, vent } from '../../world/facades/clutter.js';
import { HOUSES } from '../plan.js';
import { flanks, gable, wornStep } from './parts.js';
import { IRON } from './things.js';
import { wildVine } from './vine.js';

export const CANOPY = { y: 3.02, high: 0.62, out: 1.75, wide: 5.9 };
const PARAPET = 8.9, CROWN = 10.5, SHOULDER = 3.3; // height of the straight part, of the raised middle, half the width of the middle

export function set(house) {
  const { b, w, d, rng, paint, fine, ctx } = house, half = w / 2, door = HOUSES.set.door, wall = paint('stucco', '#c49f88', 0.6), cream = paint('stucco', '#e6dcc4', 0.62), look = { wall, cream, iron: linear('#23282a') };
  const tall = [-1.55, 0, 1.55].map((x) => ({ x, y: 4.55, w: 0.86, h: x ? 3.1 : 3.5, rise: 0, floor: 0 })), way = { x: 0, y: 0, w: door.w, h: door.h, rise: 0, floor: 0 };
  raiseWall(b, tall, { material: 'stucco', tint: wall, x0: -half, x1: half, y1: PARAPET, rng, reveal: 0.26, top: PARAPET, soot: 0.5, strength: 0.75, foot: 0.12, sill: 0.1, niches: [way] });
  // The raised middle of the parapet, with a round window that has been bricked up.
  gable(b, 'stucco', [[-SHOULDER, PARAPET], [SHOULDER, PARAPET], [SHOULDER, 9.5], ...arc(SHOULDER - 0.5, CROWN - 9.7, 14, { y: 9.7 }).reverse(), [-SHOULDER, 9.5]], { tint: wall, grime: 0.14 });
  const cap = new Sculpt(), profile = [[-0.32, 0], [0.05, 0], [0.09, 0.03], [0.09, 0.11], [0.03, 0.14], [-0.32, 0.15]];
  for (const s of [-1, 1]) sweep(profile, s < 0 ? [[-half, 0], [-SHOULDER, 0]] : [[SHOULDER, 0], [half, 0]], { y: PARAPET - 0.02, into: cap });
  surround([[-0.02, 0], [-0.02, 0.09], [0.03, 0.1], [0.12, 0.1], [0.14, 0.06], [0.14, -0.3]], [[-SHOULDER, PARAPET], [-SHOULDER, 9.5], [-SHOULDER + 0.5, 9.52], ...arc(SHOULDER - 0.5, CROWN - 9.7, 14, { y: 9.7 }), [SHOULDER - 0.5, 9.52], [SHOULDER, 9.5], [SHOULDER, PARAPET]], { into: cap });
  b.add('stucco', cap.build(), { tint: cream, grime: 0.28 });
  b.add('stucco', new Sculpt().block(-SHOULDER, SHOULDER, PARAPET, 9.6, -0.32, -0.3, 'b').block(-half, half, PARAPET - 0.6, PARAPET, -0.32, -0.3, 'b').build(), { tint: wall, grime: 0.3 });
  b.add('stucco', surround([[0, -0.02], [0, 0.05], [0.05, 0.07], [0.1, 0.07], [0.12, 0.03], [0.14, 0]], Array.from({ length: 24 }, (_, i) => { const a = Math.PI / 2 - (i / 24) * 2 * Math.PI; return [Math.cos(a) * 0.4, 9.42 + Math.sin(a) * 0.4]; }), { closed: true, round: true, soft: 0.7 }).build(), { tint: cream, grime: 0.2 });
  strips(house, look);
  // High windows in one cream frame.
  fitWindows(b, tall, { seed: 'set tall', life: 'empty', lit: 0.2, span: 3, dirt: 0.6, material: 'metal_painted', tint: look.iron, set: 0.16, unit: (o, i) => steel({ w: o.w, h: o.h, grid: [3, 9], bar: 0.026, variant: i }) });
  for (const o of tall) b.add('stucco', sill(o.w, { high: 0.12, out: 0.1, ear: 0.12, deep: 0.2 }), { x: o.x, y: o.y, tint: cream, grime: 0.3 });
  // Where the letters of the old name were, the render has kept its first colour.
  ctx.signs.add(fine, { width: 4.5, height: 0.6, sharpness: 90, y: 8.56, z: 0.006, tint: [0.62, 0.62, 0.62] }, (g, W, H) => {
    g.globalAlpha = 0.62; g.fillStyle = '#e6c6b6';
    fitText(g, 'PALACE', '700 {}px "Futura"', W * 0.94, H * 1.05, 0.42);
    g.fillText('PALACE', W / 2 + H * 0.2, H / 2);
    g.globalAlpha = 0.9; g.fillStyle = '#5b3a2c';
    const r = random('holes');
    for (let i = 0; i < 22; i++) { g.beginPath(); g.arc(W * (0.05 + (0.9 * i) / 21) + r.range(-3, 3), H * r.pick([0.24, 0.76]), 0.7, 0, 7); g.fill(); }
  });
  // The dark foot of the wall, on both sides of the way in.
  const foot = new Sculpt(), beside = door.w / 2 + 0.35;
  for (const run of [[[-half, 0], [-beside, 0]], [[beside, 0], [half, 0]]]) sweep(PROFILES.band(0.5, 0.05), run, { y: 0.02, into: foot });
  b.add('stucco', foot.build(), { tint: paint('stucco', '#6f5a50', 0.55), grime: 0.4 });
  courses(house, wall, beside);
  portal(house, look, way);
  canopy(house, look);
  for (const s of [-1, 1]) posterCase(house, s * 4.05, s < 0 ? '4:30' : '7:00', look);
  downpipe(b, { x: 6.55, y0: 0, y1: PARAPET - 0.7, z: 0.08, tint: linear('#7a5a4b'), hopper: true });
  b.add('metal_painted', vent(0.5, 0.36), { x: -5.6, y: 7.4, tint: linear('#8a6a5a'), grime: 0.4 });
  // The vine of the reading room has come round the corner.
  wildVine(b, fine, {
    seed: 'set', high: 2.8, from: -6.95, proud: (x, y) => (y < 0.55 ? 0.055 : Math.abs(x + 5.9) < 0.19 ? 0.085 : y < 3.05 ? 0.032 : 0.005),
    shoots: [{ line: [[-6.78, 0], [-6.74, 1.5], [-6.7, 3.2], [-6.62, 4.8], [-6.5, 6.2]], wide: [0.62, 0.26] }, { line: [[-6.7, 1.9], [-6.2, 2.8], [-5.6, 3.35], [-5.0, 3.6]], wide: [0.55, 0.12] }],
  });
  flanks(house, { material: 'brick', tint: paint('brick', '#8a5f4c', 0.72), h: PARAPET, from: 0.02 });
  b.add('roof', new Sculpt().block(-half, half, PARAPET - 0.55, PARAPET - 0.55, -d, -0.3, 't').build(), {});
}

/** The ground floor lies in long flat courses, as cinemas of that time have it: a low sun finds every joint. */
function courses({ b, w }, wall, beside) {
  const m = new Sculpt(), half = w / 2;
  for (let i = 0; i < 5; i++) for (const run of [[-half, -beside], [beside, half]]) m.slab(...run, 0.53 + i * 0.498, 0.53 + i * 0.498 + 0.464, 0, 0.026, 0.01);
  b.add('stucco', m.build(), { tint: wall, grime: 0.2 });
}

/** Flat upright strips that lead the eye up to the middle, and a frame round the high windows. */
function strips({ b }, { cream }) {
  const m = new Sculpt();
  for (const x of [-5.9, -3.15, 3.15, 5.9]) m.slab(x - 0.17, x + 0.17, 0.52, Math.abs(x) > 4 ? 8.2 : 8.86, 0, 0.06, 0.02, 'lrt').slab(x - 0.09, x + 0.09, 0.7, Math.abs(x) > 4 ? 8.0 : 8.6, 0.05, 0.085, 0.012, 'lrt');
  m.slab(-2.3, 2.3, 4.2, 4.38, 0, 0.09, 0.02).slab(-2.3, 2.3, 8.12, 8.24, 0, 0.09, 0.02);
  for (const x of [-2.17, -0.775, 0.775, 2.17]) m.slab(x - 0.13, x + 0.13, 4.38, 8.12, 0, 0.055, 0.015, 'lr');
  b.add('stucco', m.build(), { tint: cream, grime: 0.24 });
}

/** The way in: a wide frame of dark wood, a step, brass at the foot. The two leaves hang in town.js. */
function portal({ b, paint, rng }, look, way) {
  const a = way.w / 2, l = a - 0.01, m = new Sculpt(), wood = { tint: linear('#3a221a'), grime: 0.12 };
  m.block(-l, -l, 0, way.h, -0.3, 0, 'r').block(l, l, 0, way.h, -0.3, 0, 'l').block(-l, l, way.h - 0.01, way.h - 0.01, -0.3, 0, 'u'); // boards on the stucco of the opening: a centimetre before it, two faces in one plane flicker
  m.block(-a - 0.4, -a, 0, 3.3, -0.3, -0.3, 'b').block(a, a + 0.4, 0, 3.3, -0.3, -0.3, 'b').block(-a, a, way.h, 3.3, -0.3, -0.3, 'b'); // the inner side of the wall round the door: the room behind it is a little wider
  for (const s of [-1, 1]) { const p = s < 0 ? [-a - 0.34, -a - 0.01] : [a + 0.01, a + 0.34]; m.slab(...p, 0, way.h + 0.2, 0, 0.07, 0.014, 'lrt').slab(p[0] + 0.07, p[1] - 0.07, 0.24, way.h - 0.1, 0.06, 0.085, 0.014, 'lrtu').slab(p[0] - 0.02, p[1] + 0.02, 0, 0.18, 0.02, 0.1, 0.012, 'lrt'); }
  m.slab(-a - 0.34, a + 0.34, way.h + 0.01, way.h + 0.3, 0, 0.08, 0.014);
  b.add('wood_painted', m.build(), wood);
  b.add('brass', new Sculpt().block(-a - 0.34, -a - 0.01, 0.18, 0.2, 0.03, 0.104, 'ftu').block(a + 0.01, a + 0.34, 0.18, 0.2, 0.03, 0.104, 'ftu').build(), { tint: [1.1, 0.95, 0.65], grime: 0.2 });
  b.add('granite', wornStep(way.w + 0.7, 0.5, 0.022, 0.014, 'set'), { z: -0.2, tint: [0.8, 0.78, 0.74], grime: 0.12 });
}

/** The flat canopy: a slab with a lip, hung from two rods, its underside set with small lamps. The letters themselves are town.board(). */
function canopy({ b, fine }, look) {
  const { y, high, out, wide } = CANOPY, a = wide / 2, m = new Sculpt(), rim = new Sculpt();
  m.block(-a, a, y + 0.05, y + high - 0.05, 0, out, 'flr').block(-a, a, y + 0.05, y + 0.05, 0, out, 'u').block(-a, a, y + high - 0.05, y + high - 0.05, 0, out, 't');
  b.add('metal_painted', m.build(), { tint: linear('#2a2f31'), grime: 0.2 });
  for (const e of [y, y + high - 0.07]) sweep([[0, 0], [0.05, 0], [0.065, 0.015], [0.065, 0.055], [0.05, 0.07], [0, 0.07]], [[-a, 0], [-a, out], [a, out], [a, 0]], { into: rim, y: e });
  rim.block(-a, a, y, y + 0.05, out, out, 'b').block(-a, -a, y, y + 0.05, 0, out, 'r').block(a, a, y, y + 0.05, 0, out, 'l'); // the inner side of the lip, for whoever comes out
  b.add('stucco', rim.build(), { tint: look.cream, grime: 0.2 });
  for (const s of [-1, 1]) {
    b.add('iron', new Sculpt().bar([s * (a - 0.5), y + high, out - 0.3], [s * (a - 0.5), 5.3, 0.03], 0.024).slab(s * (a - 0.5) - 0.07, s * (a - 0.5) + 0.07, 5.2, 5.42, 0, 0.04, 0.01).build(), { tint: IRON, grime: 0.2 });
  }
  // Lamps under it, on in the shade of the canopy.
  for (let i = 0; i < 7; i++) for (const z of [0.5, 1.25]) fine.add('bulb', box(0.085, 0.03, 0.085, { bevel: 0.012 }), { x: -a + 0.5 + (i * (wide - 1)) / 6, y: y + 0.035, z, tint: (i * 2 + (z > 1 ? 1 : 0)) === 9 ? [0.02, 0.02, 0.02] : [0.95, 0.85, 0.68] });
}

/** A case of oak and glass with one sheet in it: the time it begins, and a chair. */
function posterCase({ b, fine, ctx }, x, time, look) {
  const w = 1.02, h = 1.5, y = 0.98, wood = { tint: linear('#3a221a'), grime: 0.14 }, c = b.at({ x, y, z: 0 });
  c.add('wood_painted', surround([[-0.012, 0.02], [0, 0.1], [0.03, 0.115], [0.07, 0.115], [0.085, 0.09], [0.085, 0]], [[-w / 2, 0], [-w / 2, h], [w / 2, h], [w / 2, 0]], { closed: true }).build(), wood);
  c.add('wood_painted', new Sculpt().slab(-w / 2 - 0.13, w / 2 + 0.13, h + 0.08, h + 0.14, 0, 0.18, 0.012).build(), wood);
  ctx.signs.add(fine.at({ x, y, z: 0 }), { width: w, height: h, sharpness: 230, y: h / 2, z: 0.036, tint: [0.72, 0.72, 0.72] }, (g, W, H) => {
    const r = random(`poster ${time}`);
    g.fillStyle = '#e9dfc6'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(120,90,50,${r.range(0.01, 0.05)})`; g.fillRect(r.range(0, W), r.range(0, H), r.range(0.4, 5), r.range(0.3, 3)); }
    g.fillStyle = '#27211b';
    fitText(g, time, '500 {}px "Futura"', W * 0.62, H * 0.2, 0.05);
    g.fillText(time, W / 2, H * 0.17);
    chair(g, W / 2, H * 0.63, H * 0.3, r);
  });
  fine.add('shop_glass', new Sculpt().block(x - w / 2, x + w / 2, y, y + h, 0.085, 0.085, 'f').build(), { grime: 0 });
}

/** One wooden chair, drawn with a pen, seen a little from the side. */
export function chair(g, cx, cy, s, r) {
  const line = (points, wide = 0.05) => {
    for (let k = 0; k < 2; k++) {
      g.lineWidth = s * wide * r.range(0.7, 1); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = `rgba(39,33,27,${k ? 0.45 : 0.95})`;
      g.beginPath(); points.forEach(([x, y], i) => { const p = [cx + x * s + r.range(-0.012, 0.012) * s, cy + y * s + r.range(-0.012, 0.012) * s]; if (i) g.lineTo(...p); else g.moveTo(...p); }); g.stroke();
    }
  };
  line([[-0.42, 0.16], [0.24, 0.24], [0.5, 0.04], [-0.12, -0.03], [-0.42, 0.16]]);
  line([[-0.42, 0.16], [-0.44, 0.86]]); line([[0.24, 0.24], [0.27, 0.98]]); line([[0.5, 0.04], [0.55, 0.72]], 0.042); line([[-0.12, 0.06], [-0.11, 0.66]], 0.036);
  line([[-0.13, -0.03], [-0.17, -0.92]]); line([[0.5, 0.04], [0.48, -0.84]]);
  line([[-0.17, -0.9], [0.48, -0.82]], 0.07); line([[-0.16, -0.66], [0.48, -0.58]], 0.05);
  for (const t of [0.25, 0.5, 0.75]) line([[-0.16 + 0.64 * t, -0.64 + 0.08 * t], [-0.13 + 0.63 * t, -0.02 + 0.06 * t]], 0.03);
  line([[-0.43, 0.56], [0.26, 0.66]], 0.034); line([[0.26, 0.6], [0.54, 0.42]], 0.03);
  g.fillStyle = 'rgba(39,33,27,.13)'; g.beginPath(); g.ellipse(cx + 0.32 * s, cy + 0.93 * s, 0.75 * s, 0.09 * s, 0.05, 0, 7); g.fill();
}
