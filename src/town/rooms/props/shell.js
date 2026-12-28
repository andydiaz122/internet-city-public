// What the walls of a room carry: doors, windows, floors, ceilings, radiators, switches. A thing on a wall has the wall at z = 0 and the room before it.
import { Quaternion } from 'three/webgpu';
import { Mesher, box } from '../../../geometry/shapes.js';
import { casing } from '../../../world/shopfronts/kit.js';
import { BRASS, CHROME, WHITE, bent, lathe, linear, once, post, shade, sheet, slab } from './parts.js';

const TURN = new Quaternion();
const ARCHITRAVE = [[0.085, 0], [0.085, 0.016], [0.07, 0.022], [0.02, 0.022], [0.012, 0.014], [0, 0.014], [0, -0.02]];

/** A flat plane w x h facing +z with coordinates in metres from its middle. */
const plane = (w, h) => once('plane', [w, h], () => { const m = new Mesher(), x = w / 2, y = h / 2; m.quad([-x, -y, 0], [x, -y, 0], [x, y, 0], [-x, y, 0], [0, 0, 1], [-x, -y], [x, -y], [x, y], [-x, y]); return m.build(); });

/** The four sides of a hole, `deep` back from the wall. */
const reveal = (w, h, deep, sides = 'lrtb') => once('reveal', [w, h, deep, sides], () => {
  const m = new Mesher(), x = w / 2;
  if (sides.includes('l')) m.quad([-x, 0, 0], [-x, 0, -deep], [-x, h, -deep], [-x, h, 0], [1, 0, 0], [0, 0], [deep, 0], [deep, h], [0, h]);
  if (sides.includes('r')) m.quad([x, 0, -deep], [x, 0, 0], [x, h, 0], [x, h, -deep], [-1, 0, 0], [deep, 0], [0, 0], [0, h], [deep, h]);
  if (sides.includes('b')) m.quad([-x, 0, 0], [x, 0, 0], [x, 0, -deep], [-x, 0, -deep], [0, 1, 0], [-x, 0], [x, 0], [x, deep], [-x, deep]);
  if (sides.includes('t')) m.quad([-x, h, -deep], [x, h, -deep], [x, h, 0], [-x, h, 0], [0, -1, 0], [-x, deep], [x, deep], [x, 0], [-x, 0]);
  return m.build();
});

/** Swings a leaf about its edge toward what `state.door` wants: 1 open, 0 shut. */
const swing = (sign, wide) => (group, dt, t, state) => {
  const now = group.userData.now ?? state.door, to = state.door, step = Math.min(1, dt * 2.6);
  group.userData.now = Math.abs(to - now) < 0.002 ? to : now + (to - now) * step;
  const eased = group.userData.now, a = sign * wide * eased;
  group.quaternion.copy(group.userData.rest).multiply(TURN.set(0, Math.sin(a / 2), 0, Math.cos(a / 2)));
};

function lever(kit, side, tint = CHROME) {
  kit.add('polish', slab(0.036, 0.2, 0.007, 0.003), { z: side * 0.024, tint, grime: 0.3 });
  kit.add('polish', bent('lever', [[0, 0, 0], [0, 0, 0.045], [0.115, -0.004, 0.047]], 0.0085, { corner: 0.02 }), { y: 0.05, z: side * 0.026, sz: side, tint, grime: 0.2 });
  kit.add('polish', slab(0.007, 0.018, 0.004), { y: -0.055, z: side * 0.028, tint: [0.03, 0.03, 0.03], grime: 0.9 });
}

/** A door one comes in by. o: w, h, tint, leaf {tint, pane}, hinge 'l' | 'r' seen from inside, glow: colour of the light behind it */
function door(kit, o) {
  const { w, h } = o, frame = linear(o.tint), leaf = linear(o.leaf.tint), hinge = o.hinge === 'r' ? 1 : -1, deep = 0.11;
  kit.add('wood_painted', casing('door architrave', ARCHITRAVE, w, h), { tint: frame, grime: 0.16 });
  kit.add('wood_painted', reveal(w, h, deep, 'lrt'), { tint: frame, grime: 0.14 });
  kit.add('metal_painted', slab(w, 0.012, 0.14), { y: 0.004, z: -0.05, tint: shade('#8b8578', 0.7), grime: 0.4 });
  const wide = w - 0.012, high = h - 0.014;
  kit.at({ x: hinge * (w / 2 - 0.004), z: -0.022 }).moving('door', (leafKit) => {
    const at = leafKit.at({ x: -hinge * wide / 2 }), pane = o.leaf.pane, bottom = pane ? high - pane.h - 0.16 : high;
    if (pane) {
      const side = (wide - pane.w) / 2;
      at.add('wood_painted', post(wide, bottom, 0.04, 0.003), { y: 0.009, tint: leaf, grime: 0.12 });
      for (const s of [-1, 1]) at.add('wood_painted', post(side, high - bottom, 0.04, 0.003), { x: s * (wide - side) / 2, y: bottom, tint: leaf, grime: 0.12 });
      at.add('wood_painted', post(pane.w, high - bottom - pane.h, 0.04, 0.003), { y: bottom + pane.h, tint: leaf, grime: 0.1 });
      for (const s of [-1, 1]) for (const [x, y, a, b] of [[0, bottom + 0.006, pane.w, 0.012], [0, bottom + pane.h - 0.006, pane.w, 0.012], [-pane.w / 2 + 0.006, bottom + pane.h / 2, 0.012, pane.h], [pane.w / 2 - 0.006, bottom + pane.h / 2, 0.012, pane.h]]) at.add('wood_painted', slab(a, b, 0.012, 0.003), { x, y, z: s * 0.014, tint: leaf, grime: 0.2 });
      // Ribbed glass with the light of the corridor in it, brighter toward the lamp above.
      const ribs = Math.round(pane.w / 0.018), glow = linear(o.glow ?? '#ffd9a0');
      for (let i = 0; i < ribs; i++) for (const s of [1, -1]) { const k = 0.8 + 0.2 * Math.cos(i * 2.1); at.add('glow', plane(pane.w / ribs, pane.h * 0.5), { x: (i + 0.5) * (pane.w / ribs) - pane.w / 2, y: bottom + pane.h * 0.25, z: s * 0.003, ry: s > 0 ? 0 : Math.PI, tint: glow.map((v) => v * k * 0.8), grime: 0.17 }); at.add('glow', plane(pane.w / ribs, pane.h * 0.5), { x: (i + 0.5) * (pane.w / ribs) - pane.w / 2, y: bottom + pane.h * 0.75, z: s * 0.003, ry: s > 0 ? 0 : Math.PI, tint: glow.map((v) => v * k), grime: 0.185 }); }
    } else at.add('wood_painted', post(wide, high, 0.04, 0.003), { y: 0.009, tint: leaf, grime: 0.12 });
    const grip = at.at({ x: -hinge * (wide / 2 - 0.065), y: 1.03 });
    for (const s of [1, -1]) lever(hinge > 0 ? grip : grip.at({ sx: -1 }), s, o.brass ? BRASS : CHROME);
    at.add('polish', slab(wide - 0.06, 0.13, 0.002), { y: 0.1, z: 0.022, tint: [0.62, 0.62, 0.6], grime: 0.45 });
    at.add('glow', plane(wide, 0.012), { y: 0.007, z: -0.03, tint: linear(o.glow ?? '#ffd9a0'), grime: 0.42 }); // what the corridor sends in below the leaf
  }, swing(hinge, 1.66));
}

/** A window in two halves, set back, with a board before it. o: w, h, deep, tint, light {colour, strength}, bright, far */
function window(kit, o, room) {
  const { w, h, deep = 0.2 } = o, paint = linear(o.tint ?? '#e8e4d8'), wall = linear(room.walls.tint), look = room.view;
  kit.add('stucco', reveal(w, h, deep, 'lrt'), { tint: wall, grime: 0.06 });
  kit.add('wood_painted', slab(w + 0.12, 0.032, deep + 0.045, 0.008), { y: 0.004, z: 0.0225 - deep / 2, tint: paint, grime: 0.14 });
  const at = kit.at({ z: -deep + 0.045 }), thin = 0.05, glass = (w - 3 * thin) / 2;
  const bar = (x, y, a, b, z = 0.03, p = 0) => at.add('wood_painted', slab(a, b, z, 0.004), { x, y, z: p, tint: paint, grime: 0.12, clear: true });
  bar(0, 0.045, w, 0.05); bar(0, h - 0.025, w, 0.05); for (const s of [-1, 1]) bar(s * (w / 2 - 0.02), h / 2, 0.04, h);
  for (const s of [-1, 1]) { const x = s * (glass / 2 + thin / 2 + 0.005), a = glass + 0.02; bar(x, 0.095, a, 0.05, 0.04, 0.012); bar(x, h - 0.075, a, 0.05, 0.04, 0.012); for (const e of [-1, 1]) bar(x + e * (a / 2 - 0.02), h / 2 + 0.01, 0.042, h - 0.13, 0.04, 0.012); if (o.bars) bar(x, h * o.bars, a - 0.07, 0.022, 0.024, 0.008); }
  at.add('polish', bent('window handle', [[0, 0, 0], [0, 0, 0.04], [0, -0.1, 0.045]], 0.007, { corner: 0.015 }), { x: 0.03, y: h * 0.47, z: 0.03, tint: CHROME, grime: 0.3 });
  at.add('polish', slab(0.026, 0.06, 0.006, 0.002), { x: 0.03, y: h * 0.47, z: 0.034, tint: CHROME, grime: 0.3 });
  at.add('clear', plane(w - 0.08, h - 0.1), { y: h / 2 + 0.01, z: 0.002, tint: [1, 1, 1], grime: 0.03 });
  at.add('outside', plane(w, h), { y: h / 2, z: -0.03, tint: look.bright ?? [1, 1, 1], grime: look.far / 20 });
  kit.shine({ at: [0, h / 2 + 0.02, -0.03], w: w - 0.14, h: h - 0.16, colour: linear(o.light.colour), strength: o.light.strength, shows: o.light.shows });
}

const floor_lino = (kit, o, { size: [w, d] }) => {
  kit.add('lino', once('lino', [w, d], () => box(w, 0.02, d)), { y: -0.01, tint: linear(o.tint), grime: 0.1 });
  for (let x = -w / 2 + (o.seam ?? 2); x < w / 2; x += o.seam ?? 2) kit.add('glaze', slab(0.004, 0.0006, d), { x, y: 0.0002, tint: shade(o.tint, 0.4), grime: 0.8, clear: true });
};

const ceiling_plain = (kit, o, { size: [w, d] }) => {
  kit.add('stucco', once('ceiling', [w, d], () => plane(w, d)), { rx: Math.PI / 2, tint: linear(o.tint ?? '#e9e6dc'), grime: 0.05 });
  if (kit.site.hall) kit.add('plywood', plane(w, d), { y: 0.05, rx: -Math.PI / 2, tint: linear('#e4e6ea'), back: true });
};

/** A ribbed radiator under a window, with its valve and pipes. */
function radiator(kit, { w = 1.2, h = 0.58, tint = '#e2ddcf', from = 0.12 }) {
  const paint = { tint: linear(tint), grime: 0.18 }, n = Math.round(w / 0.055), step = w / n;
  for (let i = 0; i < n; i++) kit.add('metal_painted', slab(step * 0.72, h, 0.07, 0.016), { x: (i + 0.5) * step - w / 2, y: from + h / 2, z: 0.085, ...paint });
  for (const y of [from + 0.05, from + h - 0.05]) kit.add('metal_painted', slab(w - 0.02, 0.05, 0.035, 0.01), { y, z: 0.085, ...paint });
  kit.add('metal_painted', bent('radiator pipe', [[0, 0, 0], [0.09, 0, 0], [0.09, -0.35, 0]], 0.011, { corner: 0.04 }), { x: w / 2 - 0.02, y: from + h - 0.05 - 0.35 + 0.35, z: 0.085, ...paint });
  kit.add('metal_painted', bent('radiator foot pipe', [[0, 0, 0], [0.05, 0, 0], [0.05, -0.18, 0]], 0.011, { corner: 0.03 }), { x: w / 2 - 0.02, y: from + 0.05, z: 0.085, ...paint });
  kit.add('glaze', lathe('valve', [[0.0001, 0], [0.019, 0], [0.021, 0.03], [0.017, 0.055], [0.0001, 0.058]], 12), { x: w / 2 + 0.07, y: from + h - 0.05, z: 0.1, rx: Math.PI / 2, tint: linear('#e8e6df'), grime: 0.4 });
}

/** A blind of thin slats, half drawn up, one of them bent since somebody looked for the cat. o.down: how far it hangs */
function blind(kit, { w = 1.6, down = 0.5, tint = '#d9d6cb' }) {
  const look = { tint: linear(tint), grime: 0.24, clear: true }, n = Math.round(down / 0.021), slat = once('slat', [w], () => sheet([-1, 0, 1].map((u) => [-w / 2, 0, w / 2].map((x) => [x, 0.0022 * (1 - u * u), -u * 0.0125]))));
  kit.add('metal_painted', slab(w + 0.02, 0.026, 0.03, 0.003), { y: 0, ...look });
  for (let i = 0; i < n; i++) { const y = -0.03 - i * 0.021; if (i === n - 7) { for (const s of [-1, 1]) kit.add('metal_painted', slat, { x: s * w * 0.255 - 0.02, y: y - 0.012, rx: 0.5, rz: -s * 0.055, sx: 0.49, ...look }); continue; } kit.add('metal_painted', slat, { y, rx: 0.42, ...look }); }
  for (let i = 0; i < 9; i++) kit.add('metal_painted', slat, { y: -0.03 - n * 0.021 - i * 0.0032, ...look });
  kit.add('metal_painted', slab(w, 0.012, 0.024, 0.003), { y: -0.04 - n * 0.021 - 9 * 0.0032, ...look });
  for (const x of [-w * 0.34, w * 0.34]) kit.add('glaze', slab(0.0014, down + 0.05, 0.0014), { x, y: -down / 2 - 0.02, z: 0.013, tint: linear('#c9c5b6'), grime: 0.3, clear: true });
  kit.add('glaze', slab(0.002, 0.75, 0.002), { x: w / 2 - 0.07, y: -0.4, z: 0.02, tint: linear('#c9c5b6'), grime: 0.3, clear: true });
}

const lightswitch = (kit) => { kit.add('glaze', slab(0.08, 0.08, 0.009, 0.003), { z: 0.0045, tint: linear('#ddd6c2'), grime: 0.35 }); kit.add('glaze', slab(0.055, 0.055, 0.006, 0.002), { z: 0.011, rx: 0.06, tint: linear('#e2dcc9'), grime: 0.3 }); };
const socket = (kit) => { kit.add('glaze', slab(0.08, 0.08, 0.009, 0.003), { z: 0.0045, tint: linear('#ddd6c2'), grime: 0.35 }); kit.add('glaze', lathe('socket', [[0.021, 0], [0.02, -0.001], [0.0001, -0.001]].reverse(), 14), { z: 0.0105, rx: Math.PI / 2, tint: linear('#8f897a'), grime: 0.6 }); };

/** A flat round opal lamp on the ceiling. o.on: how strongly it shines; o.colour */
function ceiling_lamp(kit, { bright = 1, colour = '#ffecd0', r = 0.19, strength = 2.2 }) {
  kit.add('metal_painted', lathe('lamp plate', [[0.0001, 0], [0.12, 0], [0.12, -0.025], [0.0001, -0.025]].reverse(), 24), { tint: WHITE, grime: 0.1, clear: true });
  kit.add('glow', lathe('opal', [[0.0001, -0.115], [r * 0.5, -0.108], [r * 0.85, -0.085], [r, -0.05], [r * 0.93, -0.022], [0.1, -0.018]], 28), { tint: linear(colour), grime: bright ? Math.sqrt((bright * 1.6) / 14) : 0.05 });
  if (bright) kit.shine({ at: [0, -0.1, 0], colour: linear(colour), strength: strength * bright, size: r, inner: 0.35, outer: -0.35, leak: 0.35 });
}

export default { door, window, floor_lino, ceiling_plain, radiator, blind, lightswitch, socket, ceiling_lamp };
