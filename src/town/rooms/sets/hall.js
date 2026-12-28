// The hall of the set house: once a cinema, now bare brick, a pipe with lamps that are off, one lamp on a stand, tape on the floor.
// It stays as it is while the rooms in it come and go. World coordinates; the way in comes from the west (−x).
import { Euler, Group, Vector3 } from 'three/webgpu';
import { Batch, placement } from '../../../geometry/batch.js';
import { box, tube } from '../../../geometry/shapes.js';
import { random } from '../../../geometry/random.js';
import { bent, cushion, lathe, linear, once, post, rod, shade, sheet, slab } from '../props/parts.js';
import { placeLight } from './light.js';

export const FLOOR = 0.15;
export const HALL = { x0: 12.9, x1: 21.9, z0: -4, z1: 4, y0: FLOOR, y1: FLOOR + 4 };
export const ENTRANCE = { x0: 10.8, x1: 12.9, z0: -0.95, z1: 0.95, y0: FLOOR, y1: FLOOR + 2.4 };
/** Where the slate hangs that says what stands behind the curtain. */
export const SLATE = [12.05, FLOOR + 1.5, ENTRANCE.z0 + 0.012];
const LAMP = { x: 13.32, z: -2.55 }, WAY = { w: 1.5, h: 2.14 };

/** @param light the hall's own light, see light.js  @returns {{still:Group, parts, lights}} */
export function buildHall({ materials, light }) {
  const batch = new Batch(), parts = [], lights = [], r = random('hall');
  const add = (surface, geometry, o = {}) => {
    const matrix = o.matrix ?? placement(o);
    batch.add(light.get(surface), geometry, { ...o, matrix });
    if (!['glow', 'clear'].includes(surface) && !o.clear) parts.push({ geometry, matrix, colour: (materials.kit.surfaces[surface]?.average ?? [1, 1, 1]).map((v, i) => Math.min(0.9, v * (o.tint?.[i] ?? 1))) });
  };
  const { x0, x1, z0, z1, y0, y1 } = HALL, long = x1 - x0, wide = z1 - z0, mx = (x0 + x1) / 2, high = y1 - y0;
  // Floor: old boards painted black, worn grey where people walk; walls: brick under one coat of dark paint; the ceiling is lost in the dark.
  for (let i = 0; i < 40; i++) add('wood_painted', slab(long, 0.02, wide / 40 - 0.004), { x: mx, y: FLOOR - 0.0125, z: z0 + (i + 0.5) * (wide / 40), tint: shade('#3a3836', r.range(0.8, 1.25)), grime: r.range(0.2, 0.45) });
  add('wood_painted', slab(long, 0.01, wide), { x: mx, y: FLOOR - 0.03, tint: [0.01, 0.01, 0.01] });
  const brick = { tint: linear('#8f8378'), grime: 0.2 };
  add('brick_painted', slab(long + 0.2, high + 0.2, 0.1), { x: mx, y: y0 + high / 2, z: z0 - 0.05, ...brick });
  add('brick_painted', slab(long + 0.2, high + 0.2, 0.1), { x: mx, y: y0 + high / 2, z: z1 + 0.05, ...brick });
  add('brick_painted', slab(0.1, high + 0.2, wide), { x: x1 + 0.05, y: y0 + high / 2, ...brick });
  for (const s of [-1, 1]) add('brick_painted', slab(0.1, high + 0.2, wide / 2 - WAY.w / 2), { x: x0 - 0.05, y: y0 + high / 2, z: s * (WAY.w / 2 + (wide / 2 - WAY.w / 2) / 2), ...brick });
  add('brick_painted', slab(0.1, high - WAY.h, WAY.w), { x: x0 - 0.05, y: y0 + WAY.h + (high - WAY.h) / 2, ...brick });
  add('wood_painted', slab(long, 0.1, wide), { x: mx, y: y1 + 0.05, tint: linear('#2a2826'), grime: 0.2 });
  for (let i = 0; i < 4; i++) add('metal_painted', slab(0.09, 0.2, wide), { x: x0 + 1.6 + i * 2.1, y: y1 - 0.1, tint: linear('#34312e'), grime: 0.4 });
  rig(add);
  entrance(add, lights);
  standLamp(add, lights);
  clutter(add);
  const still = batch.build(materials, { castShadow: false, receiveShadow: false, name: 'set house' });
  // What has to make room when a wide room is put up: flats that lean at the wall, and the lamp for work.
  const loose = new Batch(), put = (surface, geometry, o = {}) => loose.add(light.get(surface), geometry, { ...o, matrix: o.matrix ?? placement(o) });
  workLamp(put, lights); flats(put, r);
  return { still, spare: loose.build(materials, { castShadow: false, receiveShadow: false, name: 'what leans at the wall' }), parts, lights, obstacles: feet() };
}

/** What nobody can walk through: the walls of the passage and of the hall, the lamp on its stand, the sand bags. */
function feet() {
  const { x0, x1, z0, z1, y1 } = HALL, e = ENTRANCE, block = (x, z, w, d, top = y1) => ({ matrix: placement({ x, y: FLOOR, z }), w, d, top });
  const side = (z1 - z0) / 2 - WAY.w / 2;
  return [
    ...[-1, 1].map((s) => block((e.x0 + e.x1) / 2, s * (e.z1 + 0.05), e.x1 - e.x0, 0.1)), ...[-1, 1].map((s) => block(x0 - 0.05, s * (WAY.w / 2 + side / 2), 0.1, side)),
    ...[-1, 1].map((s) => block((x0 + x1) / 2, s * (z1 + 0.05), x1 - x0, 0.1)), block(x1 + 0.05, 0, 0.1, z1 - z0),
    block(LAMP.x, LAMP.z, 0.7, 0.7, FLOOR + 2.2), block(13.53, -1.68, 0.6, 0.5, FLOOR + 0.2),
  ];
}

/** Two pipes under the roof with lamps that are not needed today. The front one hangs where whoever comes in looks up. */
function rig(add) {
  const iron = { tint: linear('#4a4744'), grime: 0.3 };
  for (const x of [13.55, 17.8]) {
    add('metal_painted', once('pipe', [], () => tube([[0, 0, -3.9], [0, 0, 3.9]], 0.024, { sides: 10 })), { x, y: HALL.y1 - 0.3, ...iron });
    for (const z of [-3, 0, 3]) add('metal_painted', rod(0.28, 0.008), { x, y: HALL.y1 - 0.28, z, ...iron });
    [-2.6, -1.3, 0.4, 1.7, 3.1].forEach((z, i) => {
      const at = placement({ x, y: HALL.y1 - 0.4, z, ry: Math.PI / 2 + [0.5, -0.3, 0.2, 0.7, -0.5][i], rx: 0.6 });
      const put = (geometry, o) => add('metal_painted', geometry, { matrix: at.clone().multiply(placement(o)), tint: linear('#1b1c1d'), grime: 0.35 });
      put(lathe('spot', [[0.0001, -0.16], [0.075, -0.15], [0.085, -0.1], [0.085, 0.1], [0.1, 0.13], [0.1, 0.17], [0.09, 0.17], [0.09, 0.13], [0.0001, 0.12]], 20), { rx: Math.PI / 2, y: -0.16 });
      put(bent('yoke', [[-0.105, -0.16, 0], [-0.105, 0.08, 0], [0.105, 0.08, 0], [0.105, -0.16, 0]], 0.007, { corner: 0.03 }), {});
      for (const a of [0, 1, 2, 3]) put(slab(0.15, 0.1, 0.002), { y: -0.16 + Math.cos((a * Math.PI) / 2) * 0.13, x: Math.sin((a * Math.PI) / 2) * 0.13, z: 0.21, rz: (-a * Math.PI) / 2, rx: 0 });
    });
  }
}

/** Between the street door and the curtain: a passage with a mat, a hook for a clipboard, one bulb in a cage. */
function entrance(add, lights) {
  const { x0, x1, z0, z1, y0, y1 } = ENTRANCE, long = x1 - 0.1 - x0, mx = x0 + long / 2, paint = { tint: linear('#56636a'), grime: 0.14 }; // it ends at the brick, which is 0.1 thick: two faces in one plane flicker
  for (const [z, s] of [[z0, -1], [z1, 1]]) {
    add('stucco', slab(long, y1 - y0, 0.1), { x: mx, y: (y0 + y1) / 2, z: z + s * 0.05, ...paint });
    add('wood_painted', slab(long, 1.05, 0.02, 0.004), { x: mx, y: y0 + 0.525, z: z - s * 0.01, tint: linear('#2f3a40'), grime: 0.14 });
    add('wood_painted', slab(long, 0.05, 0.04, 0.012), { x: mx, y: y0 + 1.06, z: z - s * 0.02, tint: linear('#242c31'), grime: 0.16 });
  }
  add('stucco', slab(long, 0.1, z1 - z0), { x: mx, y: y1 + 0.05, tint: linear('#4a433b'), grime: 0.2 });
  add('concrete', slab(x1 - x0, 0.02, z1 - z0), { x: (x0 + x1) / 2, y: FLOOR - 0.012, tint: [0.7, 0.66, 0.6], grime: 0.3 });
  add('fabric', slab(1.2, 0.012, 1.3, 0.003), { x: x0 + 0.75, y: FLOOR + 0.004, tint: linear('#2b2724'), grime: 0.4 });
  const lamp = { x: mx + 0.25, y: y1 - 0.02 };
  add('glaze', lathe('cage foot', [[0.0001, 0], [0.055, 0], [0.055, -0.03], [0.03, -0.045], [0.0001, -0.045]].reverse(), 20), { ...lamp, tint: linear('#2b2926'), grime: 0.4, clear: true });
  add('glow', lathe('bulb', [[0.0001, -0.045], [0.016, -0.038], [0.024, -0.02], [0.018, 0.004], [0.012, 0.02]], 14), { ...lamp, y: lamp.y - 0.08, s: 1.4, tint: linear('#ffc98a'), grime: 0.62 });
  for (let i = 0; i < 6; i++) add('metal_painted', bent('cage', [[0.045, -0.03, 0], [0.052, -0.1, 0], [0.03, -0.15, 0], [0, -0.155, 0]], 0.0022, { corner: 0.03, sides: 5 }), { ...lamp, ry: (i * Math.PI) / 3, tint: linear('#2b2926'), grime: 0.3, clear: true });
  lights.push(placeLight(placement(lamp), { at: [0, -0.1, 0], colour: linear('#ffe2c2'), strength: 2.6, size: 0.05, inner: 0.2, outer: -0.6, leak: 0.35 }));
}

/** The lamp that is left on for whoever comes last. */
function standLamp(add, lights) {
  const at = { x: LAMP.x, z: LAMP.z, y: FLOOR }, iron = { tint: linear('#8a8580'), grime: 0.35, clear: true };
  for (let i = 0; i < 3; i++) { const a = 0.4 + (i * 2 * Math.PI) / 3; add('metal_painted', once('stand leg', [], () => tube([[0, 0.62, 0], [0.42, 0.012, 0]], 0.012, { sides: 8 })), { ...at, ry: a, ...iron }); add('metal_painted', once('stand brace', [], () => tube([[0, 0.28, 0], [0.24, 0.27, 0]], 0.007, { sides: 6 })), { ...at, ry: a, ...iron }); }
  add('glaze', rod(1.7, 0.013, 10), { ...at, y: FLOOR + 0.25, ...iron });
  add('glaze', lathe('stand collar', [[0.013, 0], [0.03, 0.004], [0.03, 0.05], [0.013, 0.055]], 14), { ...at, y: FLOOR + 1.1, ...iron });
  const y = FLOOR + 2.02;
  add('glow', lathe('bare bulb', [[0.0001, 0], [0.03, 0.008], [0.055, 0.04], [0.06, 0.075], [0.045, 0.115], [0.022, 0.14], [0.018, 0.16]], 20), { x: LAMP.x, z: LAMP.z, y: y - 0.09, tint: linear('#ffe9cf'), grime: 0.86 });
  for (let i = 0; i < 6; i++) add('metal_painted', bent('ghost cage', [[0.03, 0.2, 0], [0.095, 0.14, 0], [0.095, 0.02, 0], [0.04, -0.045, 0], [0, -0.05, 0]], 0.0025, { corner: 0.04, sides: 5 }), { x: LAMP.x, z: LAMP.z, y: y - 0.09, ry: (i * Math.PI) / 3, ...iron });
  lights.push(placeLight(placement({ x: LAMP.x, y, z: LAMP.z }), { colour: linear('#ffe0bb'), strength: 8.5, size: 0.07, inner: -1.4, outer: -1.8, leak: 0.95 }));
}

/** A lamp for work, clamped low at the side: it shows the raw backs of whatever stands here, and that there is nothing behind them. */
function workLamp(add, lights) {
  const at = placement({ x: 18.6, y: FLOOR + 0.62, z: HALL.z0 + 0.42, ry: -0.5, rx: -0.42 }), black = { tint: linear('#c98a1f'), grime: 0.3, clear: true };
  add('glaze', slab(0.26, 0.18, 0.07, 0.012), { matrix: at, ...black });
  add('glow', slab(0.21, 0.13, 0.004), { matrix: at.clone().multiply(placement({ z: 0.037 })), tint: linear('#ffe2b4'), grime: 0.75 });
  for (const s of [-1, 1]) add('glaze', bent('work lamp foot', [[0, 0, 0.16], [0, 0, -0.16], [0, 0.5, 0]], 0.011, { corner: 0.05 }), { x: 18.6 + s * 0.15, y: FLOOR + 0.02, z: HALL.z0 + 0.42, ry: -0.5, tint: linear('#2a2b2c'), grime: 0.5 });
  lights.push(placeLight(at.clone().multiply(placement({ z: 0.06 })), { colour: linear('#ffe8cc'), strength: 7, size: 0.1, axis: [0, 0, 1], inner: 0.7, outer: 0, leak: 0.02 }));
}

/** What lies about where rooms are built: flats that lean, sand bags, a coil of cable, marks of tape. */
function clutter(add) {
  const { z1 } = HALL;
  for (const [x, z, a] of [[13.4, -1.75, 0.3], [13.66, -1.62, 1.2]]) add('fabric', cushion(0.42, 0.13, 0.24, { round: 0.06, puff: 0.3 }), { x, y: FLOOR + 0.06, z, ry: a, tint: linear('#4b4a3c'), grime: 0.3 });
  add('glaze', once('cable coil', [], () => tube(Array.from({ length: 150 }, (_, i) => { const t = i / 149, a = i * 0.36; return [Math.cos(a) * (0.17 + 0.02 * Math.sin(i * 1.7)), 0.012 + 0.07 * t, Math.sin(a) * (0.17 + 0.02 * Math.cos(i * 1.3))]; }), 0.0065, { sides: 6 })), { x: 13.38, y: FLOOR, z: z1 - 0.5, tint: linear('#1d1d1e'), grime: 0.5 });
  add('glaze', bent('cable', [[13.32, FLOOR + 0.03, LAMP.z], [13.5, FLOOR + 0.006, -2.9], [13.7, FLOOR + 0.006, -3.6], [13.2, FLOOR + 0.006, -3.9]], 0.005, { corner: 0.3, sides: 6 }), { tint: linear('#1d1d1e'), grime: 0.5 });
  for (const [x, z, w, d] of [[13.62, 1.6, 0.05, 0.3], [13.62, 1.6, 0.3, 0.05], [13.5, -0.62, 0.3, 0.05], [13.5, 0.62, 0.3, 0.05]]) add('wood_painted', slab(w, 0.001, d), { x, y: FLOOR - 0.0015, z, tint: linear('#d8d2b8'), grime: 0.35, clear: true });
}

/** Walls of rooms that were here before, leaning where there is space. */
function flats(add, r) {
  for (let i = 0; i < 4; i++) add('plywood', slab(1.22, 2.44, 0.02), { x: 14.9 + i * 0.05, y: FLOOR + 1.2, z: HALL.z0 + 0.42 + i * 0.03, rx: -0.13, tint: shade('#e4e6ea', r.range(0.75, 1)), grime: r.range(0.05, 0.25) });
  add('wood_painted', slab(1.22, 2.44, 0.012), { x: 15.16, y: FLOOR + 1.21, z: HALL.z0 + 0.6, rx: -0.13, tint: linear('#8fa7a0'), grime: 0.2 });
}

/** The curtain in the way in: two halves of heavy cloth that gather at the sides. @returns {{group:Group, set(open:number):void}} */
export function buildCurtain({ materials, light }) {
  const group = new Group(), halves = [], h = WAY.h - 0.03, half = WAY.w / 2 + 0.06;
  const cloth = once('curtain', [], () => {
    const across = 46, rows = Array.from({ length: 9 }, (_, j) => { const y = (h * (8 - j)) / 8, full = 0.75 + 0.45 * (1 - y / h); return Array.from({ length: across + 1 }, (_, i) => { const u = i / across, a = u * Math.PI * 2 * 5.5 + 0.35 * Math.sin(j * 0.55 + u * 9); return [u * half, y, Math.sin(a) * 0.042 * full + Math.sin(a * 2.1 + 1) * 0.008]; }); }).reverse();
    return sheet(rows, { uv: (j, i) => [i * 0.028, (j / 8) * h] });
  });
  for (const s of [-1, 1]) {
    const batch = new Batch();
    batch.add(light.get('glaze'), cloth, { tint: linear('#571a1c'), grime: 1 }); // heavy plain cloth: a weave would be too fine to be seen
    batch.add(light.get('glaze'), once('hem', [half], () => box(half, 0.05, 0.05, { bevel: 0.01 })), { x: half / 2, y: 0.03, tint: linear('#431316'), grime: 1 });
    const g = batch.build(materials, { castShadow: false, receiveShadow: false, name: 'curtain' });
    for (const m of g.children) { m.matrixAutoUpdate = true; m.frustumCulled = false; }
    // Hangs across the way in; its outer edge stays at the side and the folds draw together toward it.
    g.position.set(HALL.x0 + 0.1, FLOOR + 0.012, s * half); g.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    halves.push(g); group.add(g);
  }
  const rail = new Batch();
  rail.add(light.get('metal_painted'), once('curtain rail', [], () => tube([[0, 0, -1.05], [0, 0, 1.05]], 0.014, { sides: 10 })), { x: HALL.x0 + 0.1, y: FLOOR + WAY.h - 0.005, tint: linear('#6b6660'), grime: 0.3 });
  group.add(rail.build(materials, { castShadow: false, name: 'curtain rail' }));
  group.name = 'curtain';
  return { group, set(open) { for (const g of halves) g.scale.set(1.03 - open * 0.83, 1, 1 + open * 0.9); } };
}

/** The slate in the passage: which room stands behind the curtain. It is written anew while the curtain is shut. */
export function slate(kit, { title, line }) {
  const p = new Vector3(...SLATE).applyMatrix4(kit.matrix.clone().invert()), at = kit.at({ x: p.x, y: p.y, z: p.z, ry: -new Euler().setFromRotationMatrix(kit.matrix, 'YXZ').y });
  at.add('plywood', slab(0.62, 0.44, 0.02, 0.005), { z: 0.01, tint: shade('#d3cdc4', 0.42), grime: 0.2, back: true });
  at.print({ width: 0.56, height: 0.38, z: 0.0206, sharpness: 900, back: true }, (g, W, H) => {
    const r = random(title), chalk = (k) => `rgba(240,238,228,${k})`;
    g.fillStyle = '#262c2d'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) { g.strokeStyle = chalk(r.range(0.01, 0.05)); g.lineWidth = r.range(0.5, 2.6); const x = r() * W, y = r() * H; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r.range(-9, 9), y + r.range(-2, 2)); g.stroke(); } // what was wiped off before
    g.fillStyle = chalk(0.62); g.font = '400 2.6px "Bradley Hand", "Segoe Print", cursive'; g.fillText('behind the curtain', W / 2, H * 0.2);
    g.fillStyle = chalk(0.95); g.font = '700 7.6px "Bradley Hand", "Segoe Print", cursive'; g.fillText(title, W / 2, H * 0.5);
    g.fillStyle = chalk(0.75); g.font = '400 3.3px "Bradley Hand", "Segoe Print", cursive'; g.fillText(line, W / 2, H * 0.78);
  });
  at.add('plywood', slab(0.4, 0.014, 0.05, 0.003), { y: -0.227, z: 0.03, tint: shade('#d3cdc4', 0.38), grime: 0.2, back: true });
  at.add('stucco', rod(0.05, 0.005, 8), { x: 0.09, y: -0.214, z: 0.035, rz: Math.PI / 2, tint: linear('#f2f0e8'), grime: 0, back: true });
}

/** Braces that keep the walls of a room upright; they come and go with it. `add` as in Kit. */
export function braces(kit, { size: [w, d, h], openings }) {
  const wood = { tint: shade('#e2dccf', 0.92), grime: 0.16, back: true }, back = 0.09;
  const crosses = (wall, at) => openings.some((o) => o.wall === wall && Math.abs(at - o.at) < o.w / 2 + 0.05); // nothing stands before a window
  const upright = (wall, at, x, z, ry) => { if (!crosses(wall, at)) kit.add('plywood', post(0.045, h + 0.02, 0.07), { x, z, ry, ...wood }); };
  for (let x = -w / 2; x <= w / 2 + 0.01; x += w / Math.round(w / 0.9)) upright('n', x, x, -d / 2 - back - 0.035, 0);
  for (let z = -d / 2; z <= d / 2 + 0.01; z += d / Math.round(d / 0.9)) for (const s of [-1, 1]) upright(s < 0 ? 'w' : 'e', z, s * (w / 2 + back + 0.035), z, Math.PI / 2);
  // Rails along the top and at knee height hold the posts together; the lower one stops where something reaches down to the floor.
  const rail = (wall, y, long, x, z, ry) => { if (!openings.some((o) => o.wall === wall && (o.y ?? 0) < y + 0.05 && (o.y ?? 0) + o.h > y - 0.05)) kit.add('plywood', slab(long, 0.07, 0.045), { x, y, z, ry, ...wood }); };
  for (const y of [0.42, h - 0.1]) { rail('n', y, w, 0, -d / 2 - back - 0.03, 0); for (const s of [-1, 1]) rail(s < 0 ? 'w' : 'e', y, d, s * (w / 2 + back + 0.03), 0, Math.PI / 2); }
}
