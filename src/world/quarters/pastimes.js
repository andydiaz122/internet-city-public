// One thing on the lawn of every club that tells what its people like to do when nobody talks, and a bed of flowers along its hedge. Through the
// gate one sees a piece of it, never the whole.
import { linear } from '../../geometry/colour.js';
import { Mesher, box, tube, turned } from '../../geometry/shapes.js';
import { addPlants } from '../plants.js';
import { shade } from './kit.js';

const WOOD = { tint: linear('#8a6b48'), grime: 0.2 }, STONE = { tint: [0.74, 0.7, 0.62], grime: 0.3 }, IRON = { tint: linear('#22292b'), grime: 0.14 }, BRASS = [1.1, 1.02, 0.86];
const rod = (at, points, r, o = WOOD, material = 'plywood') => at.add(material, tube(points, r, { sides: 6 }), o);

/** A deck chair: two crossed frames and a cloth that sags between them. */
function deckChair(at, stripes) {
  for (const x of [-0.27, 0.27]) { rod(at, [[x, 0, 0.5], [x, 0.98, -0.52]], 0.018); rod(at, [[x * 0.9, 0, -0.34], [x * 0.9, 0.5, 0.42]], 0.018); }
  for (const [y, z] of [[0.96, -0.5], [0.48, 0.4]]) rod(at, [[-0.28, y, z], [0.28, y, z]], 0.018);
  const line = Array.from({ length: 11 }, (_, i) => { const t = i / 10; return [0.96 + (0.48 - 0.96) * t - Math.sin(Math.PI * Math.min(1, t * 1.08)) * 0.34, -0.5 + 0.9 * t]; });
  for (const [k, colour] of [...stripes, stripes[0]].entries()) {
    const m = new Mesher(), a = -0.25 + k * 0.1, b = a + 0.1;
    for (let i = 1; i < line.length; i++) {
      const [y0, z0] = line[i - 1], [y1, z1] = line[i], l = Math.hypot(y1 - y0, z1 - z0), n = [0, (z1 - z0) / l, (y0 - y1) / l], back = n.map((v) => -v);
      m.quad([a, y1, z1], [b, y1, z1], [b, y0, z0], [a, y0, z0], n, [0, i], [1, i], [1, i - 1], [0, i - 1]);
      m.quad([a, y0, z0], [b, y0, z0], [b, y1, z1], [a, y1, z1], back, [0, i - 1], [1, i - 1], [1, i], [0, i]);
    }
    at.add('fabric', m.build(), { tint: linear(colour), grime: 0.08 });
  }
}
const boulder = (at, size, o) => at.add('granite', turned([[0.0001, -0.1], [0.42, -0.06], [0.52, 0.12], [0.44, 0.36], [0.24, 0.5], [0.0001, 0.54]], 9), { s: size, tint: [0.5, 0.52, 0.52], grime: 0.3, ...o });

const THINGS = {
  /** The sky: two deck chairs that look up, and the small telescope beside them. */
  1(at) {
    deckChair(at.at({ x: -0.85, ry: 0.3 }), ['#d8cfb8', '#3f5a6b', '#d8cfb8', '#3f5a6b']); deckChair(at.at({ x: 0.85, ry: -0.24 }), ['#d8cfb8', '#a8563a', '#d8cfb8', '#a8563a']);
    const tripod = at.at({ z: -0.5 });
    for (const a of [0.4, 2.5, 4.6]) rod(tripod, [[Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34], [Math.cos(a) * 0.04, 1.1, Math.sin(a) * 0.04]], 0.016);
    const eye = tripod.at({ y: 1.16, ry: 0.5, rx: 0.8 });
    eye.add('brass', turned([[0.0001, -0.34], [0.028, -0.34], [0.034, -0.1], [0.045, -0.1], [0.045, 0.42], [0.06, 0.44], [0.06, 0.56], [0.05, 0.56]], 14), { tint: BRASS, grime: 0.1 });
  },
  /** Water and stones: a basin that a cane of bamboo fills, gravel that somebody rakes every morning. */
  2(at) {
    at.add('stucco', box(4, 0.03, 3), { y: 0.012, tint: linear('#c9c1ab'), grime: 0.16 });
    for (const s of [-1, 1]) { at.add('granite', box(4.1, 0.08, 0.1, { bevel: 0.02 }), { y: 0.02, z: s * 1.5, tint: [0.5, 0.52, 0.52], grime: 0.3 }); at.add('granite', box(0.1, 0.08, 3.1, { bevel: 0.02 }), { x: s * 2, y: 0.02, tint: [0.5, 0.52, 0.52], grime: 0.3 }); }
    for (const [x, z, size, ry] of [[-0.85, 0.2, 0.74, 0.4], [-0.1, -0.86, 0.4, 1.7], [0.75, 0.7, 0.46, 2.8]]) {
      boulder(at.at({ x, z, ry }), size, { sx: size * 1.2, sz: size * 0.86 });
      for (let i = 1; i < 5; i++) at.add('stucco', tube(Array.from({ length: 26 }, (_, k) => { const a = (k / 26) * Math.PI * 2, q = size * 0.62 + i * 0.09; return [Math.cos(a) * q, 0.026, Math.sin(a) * q * 0.86]; }), 0.016, { sides: 4, closed: true }), { x, z, ry, tint: linear('#d3ccb8'), grime: 0.06 });
    }
    const basin = at.at({ x: 1.3, z: -0.75 });
    basin.add('granite', turned([[0.0001, 0], [0.3, 0], [0.36, 0.3], [0.38, 0.55], [0.29, 0.55], [0.24, 0.44], [0.0001, 0.42]], 16), { tint: [0.56, 0.58, 0.57], grime: 0.3 });
    basin.add('metal_painted', turned([[0.0001, 0.5], [0.275, 0.5]], 16), { tint: linear('#24312f'), grime: 0 });
    rod(basin, [[0.5, 0, -0.16], [0.5, 0.98, -0.16]], 0.035, { tint: linear('#a3945a'), grime: 0.2 }); rod(basin, [[0.56, 0.9, -0.17], [0.06, 0.72, -0.04]], 0.026, { tint: linear('#b0a062'), grime: 0.2 });
  },
  /** Books for whoever comes by: a cabinet on a post, and a stool with one that somebody has laid down open. */
  3(lawn) {
    const at = lawn.at({ ry: 2.5 }); // its open side toward the table
    at.add('wood_painted', box(0.12, 1.1, 0.12, { base: true }), { ...IRON });
    const chest = at.at({ y: 1.1 }), paint = { tint: linear('#2f5148'), grime: 0.14 };
    for (const [w, h, d, x, y, z] of [[0.78, 0.04, 0.36, 0, 0, 0], [0.78, 0.04, 0.36, 0, 0.36, 0], [0.04, 0.76, 0.36, -0.39, 0, 0], [0.04, 0.76, 0.36, 0.39, 0, 0], [0.78, 0.76, 0.03, 0, 0, -0.17]]) chest.add('wood_painted', box(w, h, d, { base: true }), { x, y, z, ...paint });
    for (const e of [-1, 1]) chest.add('roof', box(0.56, 0.03, 0.5), { x: e * 0.23, y: 0.86, rz: -e * 0.5, tint: linear('#5a5f63'), grime: 0.2 });
    chest.add('wood_painted', box(0.62, 0.2, 0.32, { base: true }), { y: 0.74, ...paint });
    const spines = ['#8d3f33', '#d6c7a0', '#33516b', '#6f7d4a', '#b9863c', '#4a3a55', '#d9d2c2', '#2f3c3a'];
    for (const row of [0, 1]) for (let i = 0, x = -0.34; x < 0.3; i++) { const w = 0.035 + ((i * 7 + row * 3) % 5) * 0.009, h = 0.22 + ((i * 5 + row) % 4) * 0.02; chest.add('metal_painted', box(w - 0.004, h, 0.2, { base: true }), { x: x + w / 2, y: 0.04 + row * 0.36, z: 0.03, tint: linear(spines[(i * 3 + row) % 8]), grime: 0.12 }); x += w; }
    const stool = at.at({ x: 0.95, z: 0.3, ry: 0.4 });
    stool.add('plywood', box(0.42, 0.04, 0.34, { bevel: 0.01 }), { y: 0.44, ...WOOD }); for (const x of [-0.16, 0.16]) for (const z of [-0.12, 0.12]) rod(stool, [[x * 1.2, 0, z * 1.2], [x, 0.43, z]], 0.018);
    for (const e of [-1, 1]) { stool.add('metal_painted', box(0.15, 0.012, 0.21), { x: e * 0.075, y: 0.472, rz: e * 0.06, tint: linear('#8d3f33') }); stool.add('limestone', box(0.14, 0.018, 0.2), { x: e * 0.072, y: 0.486, rz: e * 0.08, tint: linear('#e9e2d0') }); }
  },
  /** The hours: a sundial. The sun really stands where the shadow says. */
  4(at) {
    at.add('limestone', box(0.7, 0.12, 0.7, { base: true, bevel: 0.03 }), STONE); at.add('limestone', box(0.5, 0.1, 0.5, { base: true, bevel: 0.03 }), { y: 0.12, ...STONE });
    at.add('limestone', turned([[0.16, 0.22], [0.19, 0.27], [0.12, 0.34], [0.2, 0.56], [0.17, 0.74], [0.11, 0.86], [0.2, 0.94], [0.32, 0.98], [0.32, 1.04], [0.0001, 1.04]], 20), STONE);
    at.add('brass', turned([[0.0001, 1.04], [0.29, 1.04], [0.29, 1.056], [0.0001, 1.056]], 28), { tint: BRASS, grime: 0.16 });
    for (let i = 0; i < 13; i++) { const a = ((i - 6) / 12) * Math.PI * 1.1; at.add('metal_painted', box(0.008, 0.004, 0.07), { x: Math.sin(a) * 0.23, y: 1.058, z: Math.cos(a) * 0.23, ry: a, ...IRON }); }
    const m = new Mesher(); for (const s of [-1, 1]) { const x = s * 0.006, p = [[x, 1.056, 0.14], [x, 1.056, -0.16], [x, 1.27, -0.16]]; m.quad(...(s > 0 ? [p[0], p[1], p[2], p[2]] : [p[1], p[0], p[2], p[2]]), [s, 0, 0], [0, 0], [1, 0], [1, 1], [1, 1]); } at.add('brass', m.build(), { tint: BRASS });
  },
  /** The birds: a bath on a baluster and a house on a pole. */
  5(at) {
    at.add('limestone', turned([[0.26, 0], [0.26, 0.08], [0.12, 0.16], [0.16, 0.42], [0.1, 0.62], [0.14, 0.7], [0.46, 0.8], [0.5, 0.88], [0.45, 0.88], [0.3, 0.82], [0.0001, 0.8]], 22), STONE);
    at.add('metal_painted', turned([[0.0001, 0.845], [0.38, 0.845]], 20), { tint: linear('#39504f'), grime: 0 });
    const pole = at.at({ x: 1.2, z: -0.5 }), house = pole.at({ y: 2.0, ry: 0.3 });
    pole.add('wood_painted', box(0.08, 2, 0.08, { base: true }), { tint: linear('#5f5140'), grime: 0.3 });
    house.add('wood_painted', box(0.34, 0.32, 0.3, { base: true }), { tint: linear('#d7ccb4'), grime: 0.2 }); house.add('wood_painted', box(0.46, 0.03, 0.42), { tint: linear('#7a3f32') });
    for (const e of [-1, 1]) house.add('wood_painted', box(0.33, 0.03, 0.44), { x: e * 0.12, y: 0.4, rz: -e * 0.62, tint: linear('#7a3f32'), grime: 0.2 });
    house.add('metal_painted', turned([[0.0001, 0], [0.045, 0]], 14), { y: 0.2, z: 0.153, rx: Math.PI / 2, tint: linear('#15110d'), grime: 0 }); rod(house, [[0, 0.1, 0.14], [0, 0.1, 0.24]], 0.01);
  },
  /** The bees: two hives, painted when somebody had time. */
  6(at) {
    for (const [x, ry, floors, colour] of [[-0.55, 0.16, 3, '#d9d3c0'], [0.45, -0.12, 2, '#93a7a0']]) {
      const hive = at.at({ x, ry }), paint = { tint: linear(colour), grime: 0.24 };
      for (const lx of [-0.2, 0.2]) for (const z of [-0.17, 0.17]) hive.add('wood_painted', box(0.05, 0.32, 0.05, { base: true }), { x: lx, z, ...WOOD });
      hive.add('wood_painted', box(0.54, 0.04, 0.58, { base: true }), { y: 0.32, z: 0.04, ...WOOD });
      for (let i = 0; i < floors; i++) { hive.add('wood_painted', box(0.48, 0.225, 0.42, { base: true, bevel: 0.008 }), { y: 0.36 + i * 0.235, ...paint, tint: shade(linear(colour), 1 - i * 0.08) }); hive.add('wood_painted', box(0.14, 0.03, 0.02), { y: 0.48 + i * 0.235, z: 0.217, tint: linear('#3a332a') }); }
      hive.add('wood_painted', box(0.3, 0.02, 0.012), { y: 0.375, z: 0.212, tint: linear('#14100c'), grime: 0 });
      hive.add('steel', box(0.53, 0.06, 0.47, { base: true, bevel: 0.01 }), { y: 0.36 + floors * 0.235, tint: [0.8, 0.82, 0.82], grime: 0.2 }); boulder(hive.at({ y: 0.42 + floors * 0.235, x: 0.05 }), 0.13, {});
    }
  },
};
/** How much of the lawn each of them takes: metres along x and z. */
const ROOM = { 1: [2.6, 1.4], 2: [3.6, 2.2], 3: [2, 0.8], 4: [0.8, 0.8], 5: [1.9, 1.3], 6: [1.8, 0.8] }, FLOWERS = { 1: 'asters', 2: 'heather', 3: 'mums', 4: 'kale', 5: 'heather', 6: 'mums' };

/** Puts it on the lawn, its front toward the alley. */
export function pastime({ batch, block }, n, { x, y, z, ry }) {
  THINGS[n](batch.at({ x, y, z, ry }));
  block(x, z, ...ROOM[n], { top: 1.2 });
}
/** Flowers along a hedge: the city's window boxes sunk into the lawn, so that only what grows in them shows, behind an edge of stone. */
export function flowerBed(batch, n, { x, y, z, length, side }) {
  const pieces = Math.max(1, Math.round(length / 1.5)), one = length / pieces;
  for (let i = 0; i < pieces; i++) addPlants(batch, { kind: 'windowbox', plant: FLOWERS[n], length: one, height: 0.5, seed: `bed ${n} ${i} ${side}`, x, y: y - 0.19, z: z + (i - (pieces - 1) / 2) * one, ry: side * (Math.PI / 2) });
  batch.add('limestone', box(0.08, 0.1, length + 0.2, { base: true, bevel: 0.015 }), { x: x + side * 0.2, y: y - 0.02, z, tint: [0.6, 0.57, 0.5], grime: 0.3 });
}
