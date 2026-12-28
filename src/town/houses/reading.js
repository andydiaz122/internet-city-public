// The reading room: a small public library in pale stone. Tall arched windows, three flat steps, and a door in the blue that means one can follow it.
import { linear, scaleTint } from '../../geometry/colour.js';
import { box, turned } from '../../geometry/shapes.js';
import { fitText } from '../../materials/signs.js';
import { cornice, course, PROFILES } from '../../world/facades/crowns.js';
import { fitWindows, raiseWall } from '../../world/facades/dress.js';
import { architrave, console_, keystone, sill } from '../../world/facades/heads.js';
import { chimney } from '../../world/facades/roofs.js';
import { Sculpt } from '../../world/facades/sculpt.js';
import { slateSlope } from '../../world/facades/slates.js';
import { panel, quoins } from '../../world/facades/walls.js';
import { sash, steel } from '../../world/facades/windows.js';
import { raisedWord } from '../../world/shopfronts/letters3d.js';
import { HOUSES, STEPS } from '../plan.js';
import { flanks, gutter, ridge, wornStep } from './parts.js';
import { hangingLantern } from './things.js';
import { bookHall, bookLobby } from './lobby.js';
import { wildVine } from './vine.js';

const FOOT = STEPS.count * STEPS.rise, BAND = 5.1, EAVES = 7.55, WIDE = 1.3, HIGH = 3.45, BAYS = [-4.9, -2.45, 2.45, 4.9];

export function reading(house) {
  const { b, w, d, paint, rng } = house, half = w / 2, door = HOUSES.reading.door, stone = paint('limestone', '#dccdb0', 0.66), trim = paint('stone_trim', '#e6dac0', 0.66), dark = paint('stone_trim', '#a99b83', 0.6);
  const tall = BAYS.map((x) => ({ x, y: FOOT + 0.72, w: WIDE, h: HIGH, rise: WIDE / 2, floor: 0 })), upper = [-4.9, -2.45, 0, 2.45, 4.9].map((x) => ({ x, y: BAND + 0.5, w: 1.06, h: 1.28, rise: 0, floor: 1 }));
  const way = { x: 0, y: FOOT, w: door.w, h: door.h + 0.78, rise: door.w / 2, floor: 0 };
  raiseWall(b, [...tall, ...upper], { material: 'limestone', tint: stone, x0: -half, x1: half, y1: EAVES, rng, reveal: 0.3, top: EAVES, soot: 0.5, strength: 0.8, foot: 0.2, sill: 0.13, niches: [way] });
  // The plinth stands a hand's breadth out and is left open where the steps go up.
  const plinth = new Sculpt(), gap = STEPS.w / 2 - 0.12;
  for (const [p, q] of [[-half, -gap], [gap, half]]) plinth.slab(p, q, 0, FOOT + 0.02, 0, 0.1, 0.03, 'lrt');
  b.add('stone_trim', plinth.build(), { tint: dark, grime: 0.32 });
  course(house, 'stone_trim', PROFILES.band(0.09, 0.05), FOOT + 0.02, { tint: trim, grime: 0.25 });
  course(house, 'stone_trim', PROFILES.shelf(0.2, 0.13), BAND, { tint: trim, grime: 0.14 });
  cornice(house, { y: EAVES - 0.5, high: 0.62, out: 0.42, kind: 'classical', material: 'stone_trim', tint: trim, grime: 0.14, dentil: { size: 0.075, gap: 0.06, high: 0.08, out: 0.07 }, back: 0.3 });
  for (const side of [-1, 1]) b.add('stone_trim', quoins({ x: (side * w) / 2, y0: FOOT + 0.12, y1: BAND, side, course: 0.41, long: 0.5, short: 0.32, proud: 0.028 }).build(), { tint: trim, grime: 0.16 });
  windows(house, tall, upper, trim);
  entrance(house, way, trim, dark);
  steps(house, dark);
  flanks(house, { material: 'limestone', tint: stone, h: EAVES + 0.05, from: 0.02 });
  roof(house);
  vine(house, [...tall, ...upper]);
}

/** It came up in the corner by the cinema, found the ledge above the windows and has been following it toward the door ever since. */
function vine({ b, fine }, openings) {
  const proud = (x, y) => (y < FOOT + 0.1 ? 0.1 : y > BAND - 0.03 && y < BAND + 0.2 ? 0.14 : y > EAVES - 0.5 ? 0.12 : 0.03);
  wildVine(b, fine, {
    seed: 'reading', high: 2.6, openings, proud, to: 6.44,
    shoots: [
      { line: [[6.28, 0], [6.26, 1.6], [6.2, 3.2], [6.1, 4.6], [6.06, 5.9], [5.95, 7.0]], wide: [0.55, 0.5] },
      { line: [[6.05, 4.3], [5.5, 4.8], [4.7, 5.0], [3.9, 5.0], [3.2, 4.94], [2.6, 4.9]], wide: [0.8, 0.14] },
      { line: [[4.1, 5.0], [3.76, 4.3], [3.68, 3.4], [3.7, 2.5]], wide: [0.42, 0.1] },
      { line: [[4.3, 5.1], [3.95, 5.7], [3.7, 6.3]], wide: [0.42, 0.12] },
    ],
  });
}

function windows({ b, fine }, tall, upper, trim) {
  const stone = { tint: trim, grime: 0.12 }, bronze = linear('#4b5a50');
  for (const o of tall) { // real glass: the hall with its books stands behind it
    const u = steel({ w: o.w, h: o.h, rise: o.rise, grid: [3, 7], bar: 0.032 }), at = { x: o.x, y: o.y, z: -0.22 };
    b.add('metal_painted', u.wood, { ...at, tint: bronze, grime: 0.12 });
    fine.add('shop_glass', u.glass, { ...at, grime: 0 });
  }
  fitWindows(b, upper, { seed: 'reading upper', life: 'office', lit: 0.45, span: 1, dirt: 0.2, tint: linear('#e7dfcc').map((v) => v * 0.6), set: 0.16, unit: (o, i) => sash({ w: o.w, h: o.h, upper: [2, 2], lower: [2, 2], variant: i }) });
  for (const o of tall) {
    b.add('stone_trim', architrave(o.w, o.h, { rise: o.rise, wide: 0.17, out: 0.055, foot: 0 }), { ...stone, x: o.x, y: o.y });
    b.add('stone_trim', keystone(0.42, 0.26, 0.17, 0.1), { ...stone, x: o.x, y: o.y + o.h - 0.03 });
    b.add('stone_trim', sill(o.w, { high: 0.13, out: 0.13, ear: 0.2, deep: 0.24, feet: true }), { ...stone, x: o.x, y: o.y, grime: 0.22 });
    b.add('stone_trim', panel(o.w + 0.1, 0.42, { rim: 0.045, depth: 0.026, sunk: false }).build(), { ...stone, x: o.x, y: FOOT + 0.36 });
  }
  for (const o of upper) {
    b.add('stone_trim', architrave(o.w, o.h, { wide: 0.12, out: 0.04, foot: 0 }), { ...stone, x: o.x, y: o.y });
    b.add('stone_trim', sill(o.w, { high: 0.1, out: 0.1, ear: 0.14, deep: 0.17 }), { ...stone, x: o.x, y: o.y, grime: 0.22 });
  }
}

/** Portal: pilasters, a frieze with the name, a flat hood on consoles; in it the opening with a fan of glass over the door. The leaves hang in town.js. */
function entrance(house, way, trim, dark) {
  const { b, fine, ctx } = house, stone = { tint: trim, grime: 0.1 }, a = way.w / 2, spring = FOOT + HOUSES.reading.door.h, m = new Sculpt();
  for (const s of [-1, 1]) {
    const at = (p, q, ...rest) => m.slab(s < 0 ? -q : p, s < 0 ? -p : q, ...rest);
    at(a + 0.2, a + 0.62, FOOT, FOOT + 0.36, 0, 0.27, 0.02, 'lrt'); at(a + 0.24, a + 0.58, FOOT + 0.36, 4.02, 0, 0.2, 0.014, 'lr');
    at(a + 0.2, a + 0.62, 4.02, 4.08, 0, 0.23, 0.012); at(a + 0.22, a + 0.6, 4.08, 4.2, 0, 0.215, 0.01); at(a + 0.17, a + 0.65, 4.2, 4.3, 0, 0.26, 0.016);
    for (const k of [-1, 0, 1]) m.shade(0.66).block(s * (a + 0.41) + k * 0.085 - 0.015, s * (a + 0.41) + k * 0.085 + 0.015, FOOT + 0.52, 3.86, 0.2015, 0.2015, 'f').shade(1);
  }
  const wide = a + 0.68;
  m.slab(-wide + 0.04, wide - 0.04, 4.3, 4.78, 0, 0.21, 0.012, 'lrtu');
  m.slab(-wide - 0.02, wide + 0.02, 4.78, 4.84, 0, 0.27, 0.012).slab(-wide - 0.1, wide + 0.1, 4.84, 4.92, 0, 0.36, 0.014).slab(-wide - 0.17, wide + 0.17, 4.92, 5.04, 0, 0.44, 0.02);
  b.add('stone_trim', m.build(), stone);
  for (const s of [-1, 1]) b.add('stone_trim', console_(0.36, 0.2, 0.16), { ...stone, x: s * (a + 0.41), y: 4.84, z: 0.16 });
  b.add('stone_trim', architrave(way.w, way.h, { rise: way.rise, wide: 0.15, out: 0.06, foot: 0.24 }), { ...stone, x: 0, y: FOOT });
  b.add('stone_trim', keystone(0.34, 0.24, 0.16, 0.13), { ...stone, x: 0, y: FOOT + way.h - 0.02 });
  // Letters of bronze on the frieze, and below them the small print on its own plate.
  const name = raisedWord('READING ROOM', { face: 'copperplate', height: 0.3, depth: 0.022, spacing: 0.12, maxWidth: 1.8 });
  b.add('brass', name.geometry, { y: 4.62, z: 0.212, tint: [0.36, 0.28, 0.18], grime: 0.15 });
  ctx.signs.add(fine, { width: 1.76, height: 0.13, sharpness: 330, y: 4.4, z: 0.2125, tint: [0.56, 0.56, 0.56] }, (g, W, H) => {
    g.fillStyle = '#d8c9a4'; g.fillRect(0, 0, W, H); // a plate, not bare letters: from afar thin strokes alone fall into dots
    g.strokeStyle = '#4a3d26'; g.lineWidth = 0.5; g.strokeRect(0.8, 0.8, W - 1.6, H - 1.6);
    g.fillStyle = '#2f2718';
    fitText(g, 'the whole Internet, by the door at the back', '600 {}px "Baskerville", serif', W * 0.93, H * 0.72, 0.03);
    g.fillText('the whole Internet, by the door at the back', W / 2, H / 2);
  });
  // Under the arch: transom, fan of glass, frame, all in the shade of the reveal.
  const wood = { tint: linear('#e2dcc8').map((v) => v * 0.62), grime: 0.15 }, r = a - 0.05, z = -0.2, fan = new Sculpt();
  fan.slab(-a, a, spring - 0.01, spring + 0.09, z - 0.04, z + 0.07, 0.012, 'tu').block(-a, a, spring - 0.024, spring + 0.09, z - 0.04, z - 0.04, 'b'); // its back ends inside the closed leaves: no light comes in over them
  for (const s of [-1, 1]) fan.slab(s < 0 ? -a : a - 0.05, s < 0 ? -a + 0.05 : a, FOOT, spring, z - 0.04, z + 0.03, 0.008, 'lrb');
  const c = spring + 0.09, n = 12, at = (q, i) => [Math.cos((Math.PI * i) / n) * q, c + Math.sin((Math.PI * i) / n) * q];
  for (let i = 0; i < n; i++) { const p = at(r + 0.06, i), q = at(r + 0.06, i + 1), s = at(r - 0.04, i + 1), t = at(r - 0.04, i); fan.quad([...t, z + 0.02], [...p, z + 0.02], [...q, z + 0.02], [...s, z + 0.02], [0, 0, 1], t, p, q, s).quad([...s, z - 0.02], [...q, z - 0.02], [...p, z - 0.02], [...t, z - 0.02], [0, 0, -1], s, q, p, t); }
  for (const i of [2, 4, 6, 8, 10]) fan.bar([0, c, z], [...at(r - 0.02, i), z], 0.024, 0.03);
  fan.sheet(Array.from({ length: 9 }, (_, i) => { const t = (Math.PI * i) / 8; return [Math.cos(t) * 0.17, c + Math.sin(t) * 0.17]; }), [0, 0, z + 0.016], [1, 0, 0], [0, 1, 0]);
  b.add('wood_painted', fan.build(), wood);
  const pane = new Sculpt().sheet(Array.from({ length: n + 1 }, (_, i) => at(r, i)), [0, 0, z - 0.006], [1, 0, 0], [0, 1, 0]).build();
  fine.add('shop_glass', pane, { grime: 0 });
  for (const s of [-1, 1]) hangingLantern(b, fine, { x: s * (a + 0.93), y: 3.42, z: 0.24, drop: 0.02, s: 1.25 });
  for (const s of [-1, 1]) b.add('iron', new Sculpt().bar([0, 0.02, 0], [0, 0.02, 0.26], 0.022).bar([0, -0.2, 0], [0, 0.02, 0.2], 0.014).slab(-0.04, 0.04, -0.26, 0.08, 0, 0.016, 0.006).build(), { x: s * (a + 0.93), y: 3.42, tint: [1, 1, 1] });
  bookLobby(house, FOOT);
  bookHall(house, FOOT);
}

/** Three flat steps, worn hollow in the middle, between two low cheeks of stone. */
function steps({ b, rng }, dark) {
  for (let k = 0; k < STEPS.count; k++) {
    const depth = STEPS.tread * (STEPS.count - k), z = 0;
    b.add('limestone', wornStep(STEPS.w - 0.02, depth, STEPS.rise, 0.022, `reading ${k}`), { y: k * STEPS.rise, z, tint: scaleTint(dark, rng.range(1.18, 1.3)), grime: 0.12 });
  }
}

/** A low hipped roof of slate behind the cornice, with a lantern of glass on its ridge that lights the reading desks. */
function roof(house) {
  const { b, w, d, rng, paint } = house, a = w / 2 + 0.3, y0 = EAVES + 0.1, y1 = 10.3, grey = paint('stucco', '#6d7176', 0.72), m = d / 2, front = 0.34;
  b.at({}).add('stucco', slateSlope(w + 0.6, y0, front, y1, -m, { row: 0.27, slate: 0.33, seed: 'reading front' }), { tint: grey, grime: 0.15 });
  b.add('stucco', new Sculpt().quad([a, y0, -d], [-a, y0, -d], [-a, y1, -m], [a, y1, -m], [0, 0.9, -0.42], [0, 0], [w, 0], [w, 6], [0, 6]).build(), { tint: grey, grime: 0.2 });
  for (const s of [-1, 1]) b.add('limestone', new Sculpt().sheet([[-front * s, y0], [d * s, y0], [m * s, y1]], [s * a, 0, 0], [0, 0, -s], [0, 1, 0]).build(), { tint: paint('limestone', '#cbbd9f', 0.6), grime: 0.3 });
  ridge(b, [-a, y1 + 0.02, -m], [a, y1 + 0.02, -m], { tint: grey, rng });
  const glass = b.at({ x: 0, y: y1 - 0.5, z: -m }), cream = { tint: linear('#d8d0bb').map((v) => v * 0.62), grime: 0.2 };
  glass.add('wood_painted', box(2.7, 0.24, 1.7, { base: true, bevel: 0.02 }), cream);
  const o = Array.from({ length: 4 }, (_, i) => ({ x: -0.96 + i * 0.64, y: 0.26, w: 0.56, h: 0.8, rise: 0, floor: 2 }));
  raiseWall(glass.at({ z: 0.75 }), o, { material: 'wood_painted', tint: cream.tint, x0: -1.3, x1: 1.3, y0: 0.22, y1: 1.16, reveal: 0.05, rng, strength: 0.3 });
  fitWindows(glass.at({ z: 0.75 }), o, { seed: 'reading lantern', life: 'empty', lit: 1, dirt: 0.3, tint: cream.tint, set: 0.04, unit: (q) => steel({ w: q.w, h: q.h, grid: [2, 3], bar: 0.025 }) });
  glass.add('wood_painted', new Sculpt().block(-1.3, 1.3, 0.2, 1.16, -0.75, 0.74, 'lrb').build(), cream);
  glass.add('metal_painted', new Sculpt().quad([-1.5, 1.14, 0.98], [1.5, 1.14, 0.98], [1.2, 1.62, 0], [-1.2, 1.62, 0], [0, 0.9, 0.43], [0, 0], [3, 0], [2.7, 1], [0.3, 1]).quad([1.5, 1.14, -0.98], [-1.5, 1.14, -0.98], [-1.2, 1.62, 0], [1.2, 1.62, 0], [0, 0.9, -0.43], [0, 0], [3, 0], [2.7, 1], [0.3, 1])
    .quad([1.5, 1.14, 0.98], [1.5, 1.14, -0.98], [1.2, 1.62, 0], [1.2, 1.62, 0], [0.85, 0.53, 0], [0, 0], [2, 0], [1, 1], [1, 1]).quad([-1.5, 1.14, -0.98], [-1.5, 1.14, 0.98], [-1.2, 1.62, 0], [-1.2, 1.62, 0], [-0.85, 0.53, 0], [0, 0], [2, 0], [1, 1], [1, 1]).block(-1.5, 1.5, 1.08, 1.145, -0.98, 0.98, 'flrbu').build(), { tint: linear('#5f7f70').map((v) => v * 0.9), grime: 0.2 });
  glass.add('metal_painted', turned([[0, 0], [0.06, 0.02], [0.03, 0.09], [0.08, 0.18], [0.02, 0.3], [0, 0.42]], 8), { y: 1.6, tint: linear('#5f7f70'), grime: 0.2 });
  chimney({ up: b, rng }, -4.6, -4.4, { high: 2.0, wide: 1.1, deep: 0.6, pots: 3, deck: 9.1, tint: paint('brick', '#9a6a50', 0.8) });
  chimney({ up: b, rng }, 5.1, -4.8, { high: 2.0, wide: 1.1, deep: 0.6, pots: 3, deck: 9.1, tint: paint('brick', '#9a6a50', 0.8) });
  gutter(b, { x0: -a + 0.02, x1: a - 0.02, y: EAVES + 0.2, z: front - 0.02, tint: linear('#4d5a55'), pipes: [-6.28], wall: 0.1 });
}
