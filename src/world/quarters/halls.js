// The halls of the studio lot: a curved gable with a number that can be read from the gate, and doors as high as a house. One of them
// stands open, and in the dark behind it somebody's kitchen has been built once more, with the lamps on.
import { linear } from '../../geometry/colour.js';
import { Mesher, box, tube, turned, wallWithOpenings } from '../../geometry/shapes.js';
import { fitText } from '../../materials/signs.js';
import { card, faceStreet, lit } from '../shopfronts/room.js';
import { FLOOR, shade } from './kit.js';

const IRON = linear('#23282b'), CONDENSED = '"DIN Condensed", "Arial Narrow", sans-serif', SERIF = '"Times New Roman", Times, serif';
const WIDE = 'Futura, "Avenir Next", sans-serif', STEPS = 18; // straight pieces in the curve of a gable

/** The line of a gable from the left eaves over the crown to the right. */
function curve(w, eaves, crown) {
  const rise = crown - eaves, r = (w * w / 4 + rise * rise) / (2 * rise), span = Math.asin(w / 2 / r);
  return Array.from({ length: STEPS + 1 }, (_, i) => { const a = -span + (2 * span * i) / STEPS; return [Math.sin(a) * r, crown - r + Math.cos(a) * r, a]; });
}

/** @param o x, z: the middle of the front on the paving, ry: where it looks; w, deep, eaves, crown: metres; number: painted on the gable;
 *           door {x, w, h, leaves: [[middle, width]…]}; paint {wall, foot, trim, leaf, ink}; ribs: middles of the pilasters; says: what the board beside the door says; title: over the door; words: one for each bay of the left side; windows: [middle, sill, width, height]…
 *  @returns the frame of the front, for what stands inside or before it */
export function hall({ batch, block }, signs, { x, z, ry, w, deep, eaves, crown, number, door, paint, ribs = [], says, title, words = [], windows = [], r }) {
  const at = batch.at({ x, y: FLOOR, z, ry }), line = curve(w, eaves, crown), wall = { tint: paint.wall, grime: 0.12 };
  at.add('brick_painted', wallWithOpenings(w, eaves, [{ x: door.x, y: 0, w: door.w, h: door.h }], { reveal: 0.55 }), wall);
  const gable = new Mesher();
  gable.fan([[0, eaves], ...line.toReversed().map(([a, b]) => [a, b])]);
  at.add('brick_painted', gable.build(), wall);
  line.slice(1).forEach(([bx, by], i) => { // a coping that follows the curve, with a second course under it
    const [ax, ay] = line[i], long = Math.hypot(bx - ax, by - ay), rz = Math.atan2(by - ay, bx - ax), place = (down, out) => ({ x: (ax + bx) / 2 + Math.sin(rz) * down, y: (ay + by) / 2 - Math.cos(rz) * down, z: out, rz });
    at.add('concrete', box(long + 0.05, 0.3, 0.62, { bevel: 0.04 }), { ...place(-0.1, -0.12), tint: paint.trim, grime: 0.24 });
    at.add('brick_painted', box(long + 0.03, 0.2, 0.16), { ...place(0.42, 0.05), tint: paint.wall, grime: 0.2 });
  });
  for (const side of [-1, 1]) {
    const px = side * (w / 2 - 0.42);
    at.add('brick_painted', box(0.84, eaves + 0.5, 0.36, { base: true }), { x: px, z: -0.02, ...wall });
    at.add('concrete', box(1.02, 0.26, 0.56, { base: true, bevel: 0.05 }), { x: px, y: eaves + 0.5, z: -0.02, tint: paint.trim, grime: 0.26 });
  }
  for (const px of ribs) at.add('brick_painted', box(0.6, eaves + 0.25, 0.14, { base: true }), { x: px, z: 0.05, ...wall });
  const left = door.x - door.w / 2, right = door.x + door.w / 2;
  for (const [a, b] of [[-w / 2, left], [right, w / 2]]) if (b - a > 0.1) at.add('brick_painted', box(b - a, 1.25, 0.1, { base: true }), { x: (a + b) / 2, z: 0.05, tint: paint.foot, grime: 0.32 });
  slidingDoor(at, door, paint, r);

  // The body: only as much of it as keeps the sun out and shows from the side.
  const roof = new Mesher();
  line.slice(1).forEach(([bx, by, b], i) => { const [ax, ay, a] = line[i], n = (t) => [Math.sin(t), Math.cos(t), 0], k = roof.vertex([ax, ay, 0], n(a), [ax, 0]); roof.vertex([bx, by, 0], n(b), [bx, 0]); roof.vertex([bx, by, -deep], n(b), [bx, deep]); roof.vertex([ax, ay, -deep], n(a), [ax, deep]); roof.index.push(k, k + 1, k + 2, k, k + 2, k + 3); });
  at.add('roof', roof.build(), { tint: [2, 1.95, 1.85], grime: 0.2 });
  const bays = Math.max(1, Math.round(deep / 4.6));
  for (const side of [-1, 1]) {
    const flank = at.at({ x: side * (w / 2 - 0.18), z: -deep / 2, ry: (side * Math.PI) / 2 });
    flank.add('brick_painted', box(deep, eaves, 0.36, { base: true }), wall);
    flank.add('brick_painted', box(deep, 1.25, 0.46, { base: true }), { tint: paint.foot, grime: 0.32 });
    flank.add('concrete', box(deep, 0.22, 0.62, { bevel: 0.04 }), { y: eaves, tint: paint.trim, grime: 0.26 });
    for (let i = 0; i <= bays; i++) flank.add('brick_painted', box(0.6, eaves, 0.6, { base: true }), { x: -deep / 2 + 0.3 + (i * (deep - 0.6)) / bays, ...wall });
  }
  const end = new Mesher();
  end.fan([[0, 0], [w / 2, 0], ...line.toReversed().map(([a, b]) => [a, b]), [-w / 2, 0]]);
  at.add('brick_painted', end.build(), { z: -deep, ry: Math.PI, ...wall });

  const worn = (g, a, b, n) => { // what thirty summers have taken off
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < n; i++) { g.beginPath(); g.ellipse(r() * a, r() * b, r.range(0.6, 3.6), r.range(0.4, 2), r() * 3, 0, 7); g.fill(); }
  };
  const low = door.h + 1.95, tall = crown - 0.8 - low;
  signs.add(at, { width: tall * 0.8, height: tall, y: low + tall / 2, z: 0.02, sharpness: 90 }, (g, a, b) => { g.fillStyle = paint.ink; g.font = `700 ${b * 1.32}px ${WIDE}`; g.fillText(number, a / 2, b * 0.55); worn(g, a, b, 420); });
  signs.add(at, { width: door.w + 1.6, height: 0.86, x: door.x * 0.55, y: door.h + 1.28, z: 0.02, sharpness: 90 }, (g, a, b) => { g.fillStyle = paint.ink; fitText(g, title, `700 {}px ${CONDENSED}`, a * 0.98, b * 1.3, 0.05); g.fillText(title, a / 2, b * 0.57); worn(g, a, b, 420); });
  words.forEach((word, i) => { // a word for every bay of the long wall
    const step = (deep - 0.6) / bays;
    signs.add(at.at({ x: -w / 2, z: -deep + 0.3 + (i + 0.5) * step, ry: -Math.PI / 2 }), { width: step - 0.9, height: 1.7, y: eaves * 0.62, z: 0.012, sharpness: 60 }, (g, a, b) => { g.fillStyle = paint.words; fitText(g, word, `700 {}px ${CONDENSED}`, a, b * 1.25, 0.02); g.fillText(word, a / 2, b * 0.57); worn(g, a, b, 380); });
  });
  for (const [x0, y0, a, b] of windows) steelWindow(at.at({ x: x0, y: y0 }), a, b);
  if (says) board(at.at({ x: says.x, y: 2.15, z: 0.12 }), signs, number, says.text);
  return at;
}

/** Leaves of planks in a steel frame, hung on wheels from a rail above the opening. */
function slidingDoor(at, { h, leaves }, paint, r) {
  const from = Math.min(...leaves.map(([x, w]) => x - w / 2)) - 0.5, to = Math.max(...leaves.map(([x, w]) => x + w / 2)) + 0.5, steel = { tint: IRON, grime: 0.3 };
  at.add('metal_painted', box(to - from, 0.2, 0.1, { bevel: 0.01 }), { x: (from + to) / 2, y: h + 0.4, z: 0.2, ...steel });
  at.add('metal_painted', box(to - from + 0.1, 0.04, 0.34), { x: (from + to) / 2, y: h + 0.56, z: 0.19, rx: 0.22, ...steel });
  leaves.forEach(([x, w], n) => {
    const leaf = at.at({ x, y: 0.05, z: 0.2 }), high = h + 0.12, planks = Math.round(w / 0.28), wide = w / planks;
    for (let i = 0; i < planks; i++) leaf.add('wood_painted', box(wide - 0.012, high, 0.05, { base: true }), { x: -w / 2 + (i + 0.5) * wide, tint: shade(paint.leaf, r.range(0.86, 1.06)), grime: r.range(0.1, 0.24) });
    const frame = { tint: shade(paint.leaf, 0.8), grime: 0.2 };
    for (const side of [-1, 1]) leaf.add('metal_painted', box(0.16, high, 0.1, { base: true, bevel: 0.012 }), { x: side * (w / 2 - 0.08), z: 0.02, ...frame });
    for (const y of [0.08, high * 0.36, high * 0.68, high - 0.08]) leaf.add('metal_painted', box(w, 0.16, 0.1, { bevel: 0.012 }), { y, z: 0.02, ...frame });
    const [low, up] = [high * 0.36, high * 0.68], slope = Math.atan2(up - low, w);
    leaf.add('metal_painted', box(Math.hypot(up - low, w) - 0.2, 0.12, 0.08), { y: (low + up) / 2, z: 0.03, rz: n % 2 ? -slope : slope, ...frame });
    leaf.add('metal_painted', box(w, 0.42, 0.012, { base: true }), { y: 0.14, z: 0.075, tint: [0.2, 0.2, 0.2], grime: 0.4 });
    for (const px of [-w / 3, w / 3]) {
      leaf.add('metal_painted', box(0.12, 0.5, 0.03), { x: px, y: high + 0.16, z: 0.09, ...steel });
      leaf.add('metal_painted', turned([[0.0001, -0.03], [0.13, -0.03], [0.13, 0.03], [0.0001, 0.03]], 14), { x: px, y: high + 0.3, z: 0.1, rx: Math.PI / 2, ...steel });
    }
    leaf.add('metal_painted', tube([[0, 0, 0], [0, 0.05, 0.07], [0, 0.4, 0.07], [0, 0.45, 0]], 0.014, { sides: 6 }), { x: (n % 2 ? -1 : 1) * (w / 2 - 0.3), y: 1.1, z: 0.05, ...steel });
  });
}

/** Many small panes in thin steel, a sill of stone below. */
function steelWindow(at, w, h) {
  const steel = { tint: IRON, grime: 0.2 }, columns = Math.round(w / 0.5), rows = Math.round(h / 0.62);
  at.add('window_glass', box(w, h, 0.02, { base: true }), { z: 0.02 });
  for (let i = 0; i <= columns; i++) at.add('metal_painted', box(i % columns ? 0.03 : 0.08, h, 0.06, { base: true }), { x: -w / 2 + (i * w) / columns, z: 0.03, ...steel });
  for (let i = 0; i <= rows; i++) at.add('metal_painted', box(w, i % rows ? 0.03 : 0.08, 0.06), { y: (i * h) / rows, z: 0.03, ...steel });
  at.add('concrete', box(w + 0.3, 0.14, 0.2, { bevel: 0.02 }), { y: -0.1, z: 0.06, tint: [0.72, 0.68, 0.6], grime: 0.3 });
  at.add('brick_painted', box(w + 0.5, 0.26, 0.08, { bevel: 0.01 }), { y: h + 0.16, z: 0.03, tint: [0.62, 0.52, 0.4], grime: 0.2 });
}

/** What the hall is for, under a lamp with a tin shade. */
function board(at, signs, number, text) {
  at.add('wood_painted', box(1.5, 1.04, 0.05, { bevel: 0.01 }), { tint: linear('#e9e1cf'), grime: 0.16 });
  signs.add(at, { width: 1.42, height: 0.96, z: 0.03, sharpness: 260 }, (g, w, h) => {
    g.fillStyle = '#1c1a17'; g.font = `700 ${h * 0.42}px ${CONDENSED}`; g.fillText(`HALL ${number}`, w / 2, h * 0.3);
    text.forEach((words, i) => { fitText(g, words, `italic 400 {}px ${SERIF}`, w * 0.92, h * 0.17); g.fillText(words, w / 2, h * (0.62 + i * 0.2)); });
  });
  at.add('metal_painted', tube([[0, 0.5, 0], [0, 0.86, 0.02], [0, 0.98, 0.2], [0, 0.9, 0.36]], 0.014, { sides: 6 }), { tint: IRON, grime: 0.2 });
  at.add('metal_painted', turned([[0.17, 0], [0.08, 0.09], [0.03, 0.14]], 16), { y: 0.77, z: 0.36, tint: linear('#2f4a41'), grime: 0.2 });
  at.add('metal_painted', box(0.34, 0.24, 0.14, { bevel: 0.02 }), { x: 0.52, y: 0.76, z: 0.05, tint: IRON, grime: 0.2 });
  lit(at, box(0.26, 0.16, 0.02), { x: 0.52, y: 0.76, z: 0.125, light: 0, glow: 4, tint: [1, 0.09, 0.05] }); // on: somebody is practising in there
}

const WARM = linear('#d9b878'), CREAM = linear('#efe4cb'), WOOD = linear('#9a6a3c'), DARK = [0.03, 0.03, 0.032];

/** In the dark of an open hall: a kitchen with three walls, as somebody remembers it. `at` is the frame of the hall's front. */
export function kitchenInside(at, signs, { w, deep, eaves, door }) {
  faceStreet(at);
  const half = w / 2 - 0.4, set = { x: door.x - 0.3, z: -7.6, w: 6.6, d: 4.2, h: 2.9 };
  const near = (x, z) => Math.exp(-((x - set.x) ** 2 + (z - set.z - 2.4) ** 2) / 26);
  card(at, 'plain', 2 * half, deep - 0.4, { cols: 14, rows: 18, shadeKey: 'hall-floor', shade: (s, t) => 0.07 + 0.72 * near((s - 0.5) * 2 * half, -t * deep), rx: -Math.PI / 2, y: 0.012, tint: linear('#8d8478'), day: 0.1, rough: 0.6 });
  card(at, 'plain', 2 * half, eaves, { cols: 10, rows: 5, shadeKey: 'hall-back', shade: (s, t) => 0.05 + 0.16 * Math.exp(-(((s - 0.62) * 2.6) ** 2)) * (1 - t * 0.7), z: -deep + 0.5, tint: linear('#6b6d6a'), day: 0.03 });
  for (const side of [-1, 1]) card(at, 'plain', deep, eaves, { cols: 10, rows: 4, shadeKey: `hall-side${side}`, shade: (s, t) => { const z = side > 0 ? s : 1 - s; return 0.04 + 0.26 * Math.exp(-(((z - 0.36) * 5) ** 2)) * (1 - t * 0.6); }, x: side * half, z: -deep / 2, ry: (-side * Math.PI) / 2, tint: linear('#6b6d6a'), day: 0.05 });
  card(at, 'plain', 2 * half, deep, { rx: Math.PI / 2, y: eaves - 0.05, z: -deep, tint: DARK, light: 0.3, day: 0.02 });
  for (let z = -2.6; z > -deep + 2; z -= 3.6) { // beams with lamps on them; only the ones over the set are on
    lit(at, box(2 * half, 0.14, 0.14), { y: eaves - 0.5, z, light: 0.16, day: 0.05, tint: [0.3, 0.3, 0.3] });
    lit(at, box(2 * half, 0.08, 0.08), { y: eaves - 1, z, light: 0.2, day: 0.05, tint: [0.3, 0.3, 0.3] });
  }
  // One row lights the kitchen from the front and shows its back; the other hangs behind and shines toward the door.
  for (const [n, z, tip, glows] of [[5, -2.6, -2.2, false], [4, set.z - set.d / 2 - 1.2, 2.1, true]]) for (let i = 0; i < n; i++) {
    const head = at.at({ x: set.x + (i - (n - 1) / 2) * 1.4, y: eaves - 1.24, z, rx: tip });
    lit(head, turned([[0.0001, 0], [0.13, 0.02], [0.17, 0.3], [0.2, 0.34]], 12), { light: 0.24, tint: [0.2, 0.2, 0.2] });
    if (glows) lit(head, turned([[0.0001, 0], [0.18, 0.001]], 14), { y: 0.33, rx: Math.PI, glow: 3.6, light: 0, tint: [1, 0.96, 0.9] });
  }

  const room = at.at({ x: set.x, z: set.z }), { w: a, d, h } = set, thick = 0.09;
  card(room, 'chequer', a, d, { rx: -Math.PI / 2, y: 0.062, z: d / 2, light: 0.92, part: [0, 0, 1, 1], tint: [1, 0.95, 0.86], rough: 0.4 });
  lit(room, box(a + 0.3, 0.05, d + 0.3, { base: true }), { light: 0.6, tint: WOOD });
  const wall = (long, o, windows = []) => {
    const frame = room.at(o);
    lit(frame, wallWithOpenings(long, h, windows, { reveal: thick }), { light: 0.9, tint: WARM });
    lit(frame, box(long, 0.95, 0.02, { base: true }), { z: 0.012, light: 0.85, tint: linear('#7f9a8b') });
    lit(frame, box(long, 0.06, 0.05), { y: 0.97, z: 0.02, light: 0.95, tint: CREAM });
    lit(frame, box(long, 0.12, 0.12), { y: h, z: -thick / 2, light: 0.7, tint: WOOD });
    for (let i = 0; i <= Math.round(long / 1.1); i++) lit(frame, box(0.06, h, 0.09, { base: true }), { x: -long / 2 + 0.03 + (i * (long - 0.06)) / Math.round(long / 1.1), z: -thick - 0.04, light: 0.35, tint: WOOD });
    return frame;
  };
  const back = wall(a, { z: -d / 2 }, [{ x: -1.3, y: 1.12, w: 1.5, h: 1.2 }]), left = wall(d, { x: -a / 2, ry: Math.PI / 2 }), right = wall(d, { x: a / 2, ry: -Math.PI / 2 });
  // A morning behind the window: a painted board with a lamp on it.
  lit(back, box(2.1, 1.7, 0.02), { x: -1.3, y: 1.72, z: -0.5, glow: 0.85, light: 0, tint: [0.5, 0.86, 1.3] });
  for (const [bw, bh, bx] of [[0.06, 1.2, -1.3], [1.5, 0.05, -1.3], [0.07, 1.34, -2.08], [0.07, 1.34, -0.52]]) lit(back, box(bw, bh, 0.07), { x: bx, y: 1.72, z: -0.02, light: 0.9, tint: CREAM });
  for (const side of [-1, 1]) lit(back, box(0.34, 1.35, 0.05, { bevel: 0.02 }), { x: -1.3 + side * 0.72, y: 1.7, z: 0.06, light: 0.95, tint: linear('#c4553c') });
  // The counter, a tap, a kettle, cups on a shelf; a refrigerator; a calendar on which today is marked.
  lit(back, box(2.7, 0.86, 0.6, { base: true, bevel: 0.01 }), { x: 1.2, z: 0.32, light: 0.86, tint: CREAM });
  for (let i = 0; i < 4; i++) lit(back, box(0.62, 0.66, 0.02), { x: 0.2 + i * 0.67, y: 0.44, z: 0.63, light: 0.95, tint: linear('#e2d3b0') });
  lit(back, box(2.8, 0.05, 0.66), { x: 1.2, y: 0.89, z: 0.33, light: 1, tint: linear('#5c4632'), rough: 0.35 });
  lit(back, turned([[0.0001, 0], [0.12, 0], [0.14, 0.1], [0.05, 0.2], [0.0001, 0.21]], 14), { x: 1.9, y: 0.92, z: 0.3, light: 1, tint: linear('#b23a2a'), rough: 0.25 });
  lit(back, box(1.9, 0.04, 0.24), { x: 1.3, y: 1.66, z: 0.13, light: 1, tint: WOOD });
  for (let i = 0; i < 7; i++) lit(back, turned([[0.04, 0], [0.05, 0.1], [0.045, 0.1]], 10), { x: 0.5 + i * 0.27, y: 1.68, z: 0.13, light: 1, tint: [linear('#e8dcc0'), linear('#7f9a8b'), linear('#c4553c')][i % 3] });
  lit(left, box(0.78, 1.78, 0.68, { base: true, bevel: 0.05 }), { x: 1.2, z: 0.36, light: 0.95, tint: linear('#e9efe9'), rough: 0.3 });
  lit(left, box(0.03, 0.4, 0.04), { x: 0.9, y: 1.25, z: 0.72, light: 1, tint: [0.4, 0.4, 0.4] });
  lit(right, box(0.5, 0.66, 0.012), { x: -0.7, y: 1.7, z: 0.02, light: 1, tint: [0.92, 0.9, 0.84] });
  lit(right, box(0.92, 2.05, 0.05, { base: true, bevel: 0.01 }), { x: 0.9, z: 0.04, light: 0.92, tint: linear('#e8dcc0') });
  lit(right, turned([[0.0001, 0], [0.16, 0.01], [0.17, 0.04]], 20), { x: -0.7, y: 2.35, z: 0.03, rx: Math.PI / 2, light: 1, tint: CREAM });
  // A table with two chairs, one of them pushed back; the lamp over it is what one sees from the gate.
  const table = room.at({ x: 0.3, y: 0.05, z: 0.35, ry: 0.14 });
  lit(table, box(1.5, 0.05, 0.86, { bevel: 0.01 }), { y: 0.75, light: 1, tint: WOOD, rough: 0.4 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) lit(table, box(0.06, 0.73, 0.06, { base: true }), { x: sx * 0.66, z: sz * 0.34, light: 0.6, tint: WOOD });
  for (const [x, z, ry] of [[-0.35, -0.75, 0], [1.25, 0.25, -1.9]]) {
    const chair = table.at({ x, z, ry });
    lit(chair, box(0.42, 0.04, 0.42), { y: 0.45, light: 0.95, tint: WOOD });
    lit(chair, box(0.42, 0.42, 0.03), { y: 0.72, z: -0.2, light: 0.85, tint: WOOD });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) lit(chair, box(0.035, 0.45, 0.035, { base: true }), { x: sx * 0.18, z: sz * 0.18, light: 0.5, tint: WOOD });
  }
  for (const [x, z, tint] of [[-0.3, -0.15, '#e8dcc0'], [0.35, 0.12, '#b23a2a']]) lit(table, turned([[0.0001, 0], [0.035, 0], [0.042, 0.09], [0.036, 0.09]], 12), { x, y: 0.78, z, light: 1, tint: linear(tint) });
  lit(room, tube([[0.3, h + 1.5, 0.35], [0.3, 2.12, 0.35]], 0.008, { sides: 5 }), { light: 0.3, tint: DARK });
  lit(room, turned([[0.27, 0], [0.2, 0.12], [0.05, 0.22], [0.02, 0.26]], 22), { x: 0.3, y: 1.86, z: 0.35, light: 1, glow: 0.35, tint: linear('#e2a23c') });
  lit(room, turned([[0.0001, 0], [0.24, 0.002]], 18), { x: 0.3, y: 1.87, z: 0.35, glow: 3.6, light: 0, tint: [1, 0.95, 0.85] });
}
