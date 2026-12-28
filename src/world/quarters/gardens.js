// The clubs behind .org Street: an alley between brick walls, six gardens with one gate each, and the Registry at the end.
import { Batch } from '../../geometry/batch.js';
import { linear } from '../../geometry/colour.js';
import { random } from '../../geometry/random.js';
import { box, moulding, tube, turned, wallWithOpenings } from '../../geometry/shapes.js';
import { fitText } from '../../materials/signs.js';
import { Paver, KIND } from '../ground/paver.js';
import { addPlants } from '../plants.js';
import { fallenLeaves } from '../furniture/smallthings.js';
import { card, faceStreet, lit } from '../shopfronts/room.js';
import { clubHouse } from './clubhouses.js';
import { PORTAL, houseOf } from './houses.js';
import { GARDENS as G, REGISTRY, WALL } from './plan.js';
import { flowerBed, pastime } from './pastimes.js';
import { FLOOR, createSite, onWall, shade } from './kit.js';

const BRICK = linear('#74493c'), OAK = linear('#9a7650'), IRON = linear('#1d2326'), GRAVEL = linear('#8f8069'), LAWN = [0.5, 0.86, 0.34], PATH = linear('#a87a63');
// Every gate is of another stone: whoever comes a second time knows the club by it before the plate can be read.
const STONES = [['limestone', [0.78, 0.74, 0.66]], ['granite', [0.62, 0.64, 0.66]], ['brownstone', [0.9, 0.84, 0.8]], ['limestone', [0.86, 0.72, 0.52]], ['limestone', [0.56, 0.6, 0.55]], ['stone_trim', [0.7, 0.64, 0.56]]];
const [WEST, NORTH, EAST, SOUTH] = G.box, OUTER = G.plots[1].box[3]; // OUTER: how far the gardens reach from the middle of the alley
const HIGH = 2.7, INSIDE = 4.6 - WALL; // height of the walls; from the middle of the alley to its walls
const SERIF = '"Times New Roman", Times, serif';

export function buildGardens({ materials, signs }) {
  const batch = new Batch(), low = new Batch(), site = createSite(batch), floor = new Paver(), earth = new Paver(), r = random('the walled gardens');
  walls(site);
  entrance(site, signs);
  for (const plot of G.plots) garden(site, low, signs, plot, r);
  alley(site, low, r);
  registry(site, signs);
  grounds(floor, earth, low, r);
  const still = [batch.build(materials, { name: 'gardens' }), low.build(materials, { name: 'gardens-floor', castShadow: false })];
  for (const [paver, material] of [[floor, 'ground_slab'], [earth, 'ground_earth']]) for (const { near } of paver.meshes(materials, material)) still[1].add(near);
  const panes = { registry: { kind: 'shop', pageWidth: 960, matrix: onWall({ ...REGISTRY.desk, x: REGISTRY.desk.x + 0.02 }, 1 + REGISTRY.desk.height / 2), width: REGISTRY.desk.width, height: REGISTRY.desk.height } };
  for (const { id, board, side } of G.plots) panes[id] = { kind: 'post', near: 7, pageWidth: 960, matrix: onWall({ ...board, z: board.z - side * 0.13 }, 0.85 + board.height / 2), width: board.width, height: board.height };
  return { still, obstacles: site.obstacles, panes, update() {} };
}

/** Everything of brick. Where two gardens meet, one thick wall stands between them. */
function walls({ wall }) {
  const look = { height: HIGH, thick: WALL, tint: BRICK };
  for (const side of [-1, 1]) {
    const mine = G.plots.filter((p) => p.side === side), z = side * (INSIDE + WALL / 2);
    let from = EAST - WALL;
    for (const { gate } of mine) { wall([gate.x + PORTAL.width / 2, z], [from, z], look); from = gate.x - PORTAL.width / 2; }
    wall([mine.at(-1).box[0] - WALL, z], [from, z], look);
    wall([WEST, side * (OUTER + WALL / 2)], [EAST, side * (OUTER + WALL / 2)], look);
    wall([EAST - WALL / 2, side * INSIDE], [EAST - WALL / 2, side * OUTER], { ...look, height: HIGH + 0.5 });
    for (const [i, { box: [x0, , x1] }] of mine.entries()) {
      const next = mine[i + 1]?.box[2] ?? x0 - WALL, thick = x0 - next, near = side * (INSIDE + WALL), far = side * OUTER;
      wall([x0 - thick / 2, near], [x0 - thick / 2, far], { ...look, thick });
      if (!i) wall([x1 + WALL / 2, near], [x1 + WALL / 2, far], look);
    }
  }
  wall([WEST + WALL / 2, -OUTER], [WEST + WALL / 2, OUTER], look);
}

/** Two piers with stone balls and an iron arch with the name, as wide as the alley. */
function entrance({ pier, batch }, signs) {
  const x = EAST - WALL / 2, half = INSIDE + 0.35, arc = (y0, rise) => Array.from({ length: 21 }, (_, i) => { const t = -1 + i / 10; return [x, FLOOR + y0 + rise * Math.sqrt(1 - t * t * 0.96), t * (half - 0.4)]; });
  for (const side of [-1, 1]) pier(x, side * half, { height: 3.9, wide: 0.8, tint: BRICK, topped: true });
  const lower = arc(3.5, 1.1), upper = arc(3.95, 1.25);
  for (const points of [lower, upper]) batch.add('metal_painted', tube(points, 0.035, { sides: 8 }), { tint: IRON, grime: 0.2 });
  for (let i = 1; i < 20; i++) batch.add('metal_painted', tube([lower[i], upper[i]], 0.013, { sides: 5, caps: false }), { tint: IRON, grime: 0.2 });
  batch.add('metal_painted', box(4.5, 0.62, 0.05, { bevel: 0.012 }), { x: x + 0.05, y: FLOOR + 4.02, ry: Math.PI / 2, tint: linear('#20342b'), grime: 0.12 });
  signs.add(batch, { width: 4.36, height: 0.52, x: x + 0.08, y: FLOOR + 4.02, ry: Math.PI / 2, sharpness: 220 }, (g, w, h) => { g.fillStyle = '#efe4c6'; fitText(g, 'THE WALLED GARDENS', `400 {}px ${SERIF}`, w * 0.95, h * 0.8, 0.12); g.fillText('THE WALLED GARDENS', w / 2 + 2, h * 0.54); });
  signs.add(batch, { width: 4.36, height: 0.4, x: x + 0.02, y: FLOOR + 4.02, ry: -Math.PI / 2, sharpness: 200 }, (g, w, h) => { g.fillStyle = '#efe4c6'; const text = 'Please close the tab behind you'; fitText(g, text, `italic 400 {}px ${SERIF}`, w * 0.9, h * 0.8); g.fillText(text, w / 2, h * 0.52); });
}

const [seat, rail, slat, chairLeg] = [box(0.46, 0.035, 0.44, { bevel: 0.012 }), box(0.46, 0.06, 0.03, { bevel: 0.01 }), box(0.045, 0.36, 0.02), box(0.045, 0.45, 0.045, { base: true, bevel: 0.006 })];
function chair(batch, place, tone) {
  const at = batch.at(place), wood = { tint: shade(OAK, tone), grime: 0.18 };
  at.add('wood_varnished', seat, { y: 0.46, ...wood });
  for (const x of [-0.2, 0.2]) { at.add('wood_varnished', chairLeg, { x, z: 0.19, ...wood }); at.add('wood_varnished', box(0.045, 0.94, 0.045, { base: true, bevel: 0.006 }), { x, z: -0.2, rx: 0.06, ...wood }); }
  for (const y of [0.54, 0.9]) at.add('wood_varnished', rail, { y, z: -0.2 + y * -0.055, ...wood });
  for (let i = -2; i <= 2; i++) at.add('wood_varnished', slat, { x: i * 0.08, y: 0.72, z: -0.24, rx: 0.06, ...wood });
}

/** One club: a stone portal with its number, a path to a table for twelve, a board on the far wall, hedges and climbers. */
function garden({ batch, block }, low, signs, plot, r) {
  const { box: [x0, z0, x1, z1], gate, side, table: [tx, tz], board } = plot, out = Math.PI * (side > 0 ? 1 : 0), number = plot.id.slice(7);
  // The portal. Its front looks to the alley, its back is the same.
  const [stone, tint] = STONES[number - 1], cut = (grime) => ({ tint, grime });
  const at = batch.at({ x: gate.x, y: FLOOR, z: gate.z, ry: out }), { width, height, deep, pier, beside } = PORTAL, face = wallWithOpenings(width, height, [{ x: 0, y: 0, w: gate.half * 2, h: 3.02, rise: gate.half }], { reveal: deep / 2 });
  for (const ry of [0, Math.PI]) {
    const front = at.at({ ry });
    front.add(stone, face, { z: deep / 2, ...cut(0.14) });
    front.add(stone, moulding([[0, 0], [0.05, 0.02], [0.05, 0.08], [0.13, 0.15], [0.13, 0.22], [0.02, 0.27]], width + 0.12), { y: height, z: deep / 2, ...cut(0.22) });
    front.add(stone, box(0.34, 0.42, 0.1, { bevel: 0.03 }), { y: 3.12, z: deep / 2, ...cut(0.1) });
    for (const s of [-1, 1]) { // a flat pilaster on either side of the arch, so that the stone throws a shadow
      front.add(stone, box(pier, height - 0.5, 0.12, { base: true, bevel: 0.02 }), { x: s * beside, y: 0.5, z: PORTAL.face - 0.06, ...cut(0.12) });
      front.add(stone, box(pier + 0.08, 0.5, 0.18, { base: true, bevel: 0.03 }), { x: s * (beside + 0.03), z: PORTAL.face - 0.04, ...cut(0.34) });
      front.add(stone, box(pier + 0.08, 0.14, 0.16, { bevel: 0.03 }), { x: s * beside, y: height - 0.12, z: PORTAL.face - 0.05, ...cut(0.2) });
    }
  }
  for (const x of [-width / 2, width / 2]) at.add(stone, box(0.02, height, deep, { base: true }), { x, ...cut(0.2) });
  at.add(stone, box(width + 0.12, 0.31, deep + 0.02, { base: true }), { y: height - 0.02, ...cut(0.3) });
  at.add(stone, box(0.9, 0.16, 0.5, { base: true, bevel: 0.03 }), { y: height + 0.29, ...cut(0.24) });
  signs.add(at, { width: 0.26, height: 0.3, y: 3.12, z: deep / 2 + 0.053, sharpness: 260 }, (g, w, h) => { g.fillStyle = '#2e2a22'; g.font = `400 ${h * 0.8}px ${SERIF}`; g.fillText(number, w / 2, h * 0.54); });
  clubHouse({ batch, block }, plot, { over: height + 0.45 });

  // A path of old brick from the gate to a terrace of the same, laid across and edged; gravel round it, and as much lawn as the house leaves.
  const near = side * 4.6, far = side * OUTER, mid = (a, b) => (a + b) / 2, terrace = tz - side * 2.6, edge = { tint: [0.5, 0.47, 0.42], grime: 0.3 };
  low.add('brick_paving', box(1.72, 0.03, Math.abs(terrace - near) + 0.6), { x: gate.x, y: FLOOR + 0.012, z: mid(terrace, near), tint: PATH, grime: 0.24 });
  low.add('brick_paving', box(8.2, 0.03, 5), { x: tx, y: FLOOR + 0.014, z: tz, tint: shade(PATH, 0.94), grime: 0.2 });
  for (const s of [-1, 1]) {
    low.add('limestone', box(0.1, 0.05, Math.abs(terrace - near)), { x: gate.x + s * 0.91, y: FLOOR + 0.012, z: mid(terrace, near), ...edge });
    low.add('limestone', box(0.12, 0.05, 5.2), { x: tx + s * 4.16, y: FLOOR + 0.012, z: tz, ...edge });
    low.add('limestone', box(8.3, 0.05, 0.12), { x: tx, y: FLOOR + 0.012, z: tz + s * 2.56, ...edge });
  }
  const house = houseOf(plot), away = Math.sign(house.x - gate.x), [free0, free1] = away < 0 ? [gate.x + 1.2, x1 - 0.9] : [x0 + 0.9, gate.x - 1.2];
  low.add('grass', box(free1 - free0, 0.06, Math.abs(terrace - near) - 0.7), { x: mid(free0, free1), y: FLOOR + 0.02, z: mid(terrace, near), tint: LAWN });
  for (const s of [-1, 1]) low.add('grass', box(1.9, 0.06, 6.4), { x: tx + s * 5.5, y: FLOOR + 0.02, z: tz + side * 1.1, tint: LAWN });
  low.add('grass', box(9.2, 0.06, 1.6), { x: tx, y: FLOOR + 0.02, z: far - side * 2.9, tint: LAWN });

  // Table and chairs.
  batch.add('plywood', box(4.7, 0.06, 1.15, { bevel: 0.012 }), { x: tx, y: FLOOR + 0.74, z: tz, tint: linear('#8d7355'), grime: 0.2 }); // oiled oak that has stood outside for years
  for (const x of [-1.9, 1.9]) { batch.add('wood_varnished', box(0.12, 0.7, 0.8, { base: true, bevel: 0.01 }), { x: tx + x, y: FLOOR, z: tz, tint: OAK, grime: 0.2 }); }
  batch.add('wood_varnished', box(3.8, 0.12, 0.06, { bevel: 0.01 }), { x: tx, y: FLOOR + 0.36, z: tz, tint: OAK, grime: 0.2 });
  block(tx, tz, 4.7, 1.15);
  const seats = [];
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) seats.push({ x: tx - 1.8 + i * 0.9, z: tz + s * 0.92, ry: s > 0 ? Math.PI : 0 });
  for (const s of [-1, 1]) seats.push({ x: tx + s * 2.75, z: tz, ry: s > 0 ? -Math.PI / 2 : Math.PI / 2 });
  for (const s of seats) { chair(batch, { ...s, y: FLOOR, ry: s.ry + r.range(-0.12, 0.12) }, r.range(0.8, 1.05)); block(s.x, s.z, 0.46, 0.46); }

  // The board: an oak frame under a little roof.
  const wall = batch.at(onWall({ ...board, z: board.z - side * 0.05 }, 0)), { width: bw, height: bh } = board;
  wall.add('wood_varnished', box(bw + 0.3, bh + 0.3, 0.1, { bevel: 0.015 }), { y: 0.85 + bh / 2, tint: OAK, grime: 0.12 });
  wall.add('roof', box(bw + 0.8, 0.05, 0.5), { y: 0.85 + bh + 0.3, z: 0.18, rx: 0.32, tint: linear('#5a5f63'), grime: 0.2 });

  // Green along the walls. Toward the alley, where the house does not stand, a hedge grows over the wall: one sees that it is kept, and nothing else.
  for (const [i, x] of [x0 + 0.5, x1 - 0.5].entries()) for (let k = 0; k < 5; k++) { // in lengths, as it was planted: no two are as high or as thick
    const z = near + side * (2.3 + k * 2.75), high = r.pick([1.2, 1.4, 1.6, 1.9]);
    addPlants(batch, { kind: 'hedge', length: 2.9, height: high, seed: `${plot.id}-${i}-${k}`, x: x + (i ? -1 : 1) * r.range(-0.08, 0.1), y: FLOOR, z, ry: Math.PI / 2 });
  }
  const over = gate.x - away * 4.3, back = near + side * 0.42; // piers of yew stand out from the high one, and a seat between two of them
  for (const [dx, long, high, dz] of [[-1.55, 1.7, 3.8, 0], [0, 1.6, 3.4, -0.06], [1.55, 1.7, 3.6, 0.04]]) addPlants(batch, { kind: 'hedge', length: long, height: high + 0.1 * ((number * 3) % 4), seed: `${plot.id}-high-${dx}`, x: over + dx, y: FLOOR, z: back + side * dz, ry: out });
  for (const dx of [-2.1, -0.75, 0.75, 2.1]) addPlants(batch, { kind: 'hedge', length: 1, height: 2.5 + 0.2 * ((number + (dx > 0 ? 1 : 0)) % 2), seed: `${plot.id}-pier-${dx}`, x: over + dx, y: FLOOR, z: back + side * 0.66, ry: Math.PI / 2 });
  const bench = batch.at({ x: over, y: FLOOR, z: back + side * 0.86, ry: side > 0 ? 0 : Math.PI });
  bench.add(stone, box(1.02, 0.08, 0.4, { bevel: 0.02 }), { y: 0.45, ...cut(0.3) });
  for (const dx of [-0.36, 0.36]) bench.add(stone, box(0.14, 0.42, 0.34, { base: true, bevel: 0.03 }), { x: dx, ...cut(0.4) });
  block(over, back + side * 0.3, 4.9, 1.5, { top: 3.4 });
  pastime({ batch, block }, number, { x: over + away * 0.3, y: FLOOR + 0.05, z: side * 8.35, ry: out });
  for (const s of [-1, 1]) flowerBed(batch, number, { x: tx + s * 6.36, y: FLOOR + 0.05, z: tz + side * 1.1, length: 6, side: -s });
  for (const s of [-1, 1]) {
    addPlants(batch, { kind: 'ivy', width: r.range(2.4, 4), height: 2.6, seed: `${plot.id}-ivy-${s}`, x: tx + s * 4.6, y: FLOOR, z: far - side * 0.02, ry: out });
    addPlants(batch, { kind: 'pot', size: r.range(0.7, 0.95), seed: `${plot.id}-pot-${s}`, x: gate.x + s * 1.62, y: FLOOR, z: near + side * 0.42 });
    block(gate.x + s * 1.62, near + side * 0.42, 0.5, 0.5);
  }
  fallenLeaves(low, r, 300, (u, v) => { const x = x0 + 1.1 + u * (x1 - x0 - 2.2), z = near + side * (0.4 + v * 15.8); return Math.abs(x - house.x) < 2.3 && Math.abs(z) < 9.1 ? null : { x, y: FLOOR + (Math.abs(x - gate.x) < 0.85 || (Math.abs(x - tx) < 4.1 && Math.abs(z - tz) < 2.5) ? 0.03 : 0.052), z }; });
  block(x0 + 0.5, mid(z0, z1), 0.7, OUTER - 6); block(x1 - 0.5, mid(z0, z1), 0.7, OUTER - 6);
}

/** The kit draws lots whether a creeper is English ivy or Virginia creeper; here somebody has chosen what was planted where. */
function creeper(batch, { seed, green, ...o }) {
  let k = 0;
  while (random(`ivy-${seed} ${k}`).chance(0.25) !== green) k++;
  addPlants(batch, { kind: 'ivy', seed: `${seed} ${k}`, ...o });
}

/** What the years have put into the alley: creepers that come over the walls, a pot where nobody walks, leaves along the foot of the walls. */
function alley({ batch, block }, low, r) {
  const z = INSIDE - 0.02;
  // [x, side, width, height, evergreen]: two of them together make one that is thick in the middle
  for (const [x, side, width, height, green] of [
    [-139.9, -1, 3.4, 3, true], [-141.4, -1, 2.2, 2.2, false], [-138.4, 1, 1.6, 2, false], [-141.9, 1, 3.8, 3, true], [-149.4, -1, 5.4, 3, true], [-151.6, -1, 2.4, 2.4, false], [-150.4, 1, 3, 3, false], [-152, 1, 2, 1.8, true],
    [-155.6, 1, 4.2, 3, true], [-157.2, -1, 2, 1.8, false], [-165.6, -1, 5.6, 3, true], [-168.2, -1, 2.6, 2.6, true], [-167.6, 1, 3.6, 3, false], [-172.4, 1, 2.8, 2.4, true], [-173.2, -1, 4.2, 3, true], [-182, 1, 5, 3, true], [-184.4, 1, 2.2, 2.2, false], [-183.2, -1, 3.2, 2.8, false],
  ]) creeper(batch, { seed: `alley ${x}`, green, width, height, x, y: FLOOR, z: side * z, ry: side > 0 ? Math.PI : 0 });
  fallenLeaves(low, r, 2600, (u, v) => ({ x: EAST - 1 - u * 52, y: FLOOR + 0.004, z: (v < 0.5 ? -1 : 1) * (z - 0.1 - (Math.abs(v - 0.5) * 2) ** 2.4 * 3.6) })); // the wind sweeps the middle
  for (const plot of G.plots) { // on the side on which no keeper stands
    const x = plot.gate.x - 1.86, at = plot.side * (z - 0.34);
    addPlants(batch, { kind: 'pot', plant: ['box', 'laurel', 'conifer', 'mums', 'grass', 'burgundy'][Number(plot.id.slice(7)) - 1], size: 0.74, seed: `${plot.id} outside`, x, y: FLOOR, z: at });
    block(x, at, 0.5, 0.5);
  }
}

/** A round house of limestone under a copper dome, like the one in which a republic keeps its papers. */
function registry({ batch }, signs) {
  const { middle: [cx, cz], radius: R, desk } = REGISTRY, SIDES = 24, HIGHEST = 7.6, at = batch.at({ x: cx, y: FLOOR, z: cz });
  const wide = 2 * R * Math.tan(Math.PI / SIDES), plain = wallWithOpenings(wide + 0.01, HIGHEST), window = wallWithOpenings(wide + 0.01, HIGHEST, [{ x: 0, y: 1.9, w: 1.15, h: 4.3, rise: 0.575 }], { reveal: 0.42 });
  for (let i = 0; i < SIDES; i++) {
    const a = (i / SIDES) * Math.PI * 2, front = i === 0 || i === 1 || i === SIDES - 1, side = at.at({ x: Math.cos(a) * R, z: Math.sin(a) * R, ry: Math.PI / 2 - a }), open = !front && i % 2 === 0;
    side.add('limestone', open ? window : plain, { grime: 0.08 });
    if (open) {
      const inside = side.at({ y: 1.9, z: -0.42 }); // five shelves of registers, and the lamp that burns over them
      faceStreet(inside);
      for (let row = 0; row < 7; row++) {
        card(inside, row % 2 ? 'spines' : 'spines2', 1.3, 0.54, { y: row * 0.62, light: 1, glow: 0.3 + 0.24 * Math.exp(-(((row - 3) / 2.2) ** 2)), tint: [1, 0.84, 0.62], part: [(i % 5) * 0.08, 0, (i % 5) * 0.08 + 0.6, 1] });
        lit(inside, box(1.3, 0.05, 0.1), { y: row * 0.62 - 0.03, z: 0.05, light: 0.6, tint: [0.3, 0.19, 0.11] });
      }
      for (const x of [-0.19, 0.19]) side.add('metal_painted', box(0.03, 4.3, 0.04, { base: true }), { x, y: 1.9, z: -0.24, tint: IRON, grime: 0.1 });
      for (let row = 1; row < 6; row++) side.add('metal_painted', box(1.15, 0.03, 0.04), { y: 1.9 + row * 0.72, z: -0.24, tint: IRON, grime: 0.1 });
      side.add('limestone', box(1.5, 0.14, 0.22, { bevel: 0.02 }), { y: 1.84, z: 0.06, grime: 0.28 });
    }
    if (front) continue;
    const post = side.at({ x: wide / 2, z: 0.03 });
    post.add('limestone', box(0.46, HIGHEST, 0.2, { base: true, bevel: 0.02 }), { grime: 0.06 });
    post.add('limestone', box(0.6, 0.34, 0.32, { base: true, bevel: 0.04 }), { y: 0.5, grime: 0.2 });
    post.add('limestone', box(0.62, 0.3, 0.34, { base: true, bevel: 0.05 }), { y: HIGHEST - 0.34, grime: 0.14 });
  }
  const ring = (points, o) => at.add('limestone', turned(points, 72), o);
  ring([[R + 0.34, 0], [R + 0.34, 0.42], [R + 0.26, 0.5], [R + 0.1, 0.52]], { grime: 0.36 });
  ring([[R - 0.1, HIGHEST - 0.02], [R + 0.16, HIGHEST], [R + 0.16, HIGHEST + 0.5], [R + 0.3, HIGHEST + 0.56], [R + 0.34, HIGHEST + 0.7], [R + 0.62, HIGHEST + 0.82], [R + 0.62, HIGHEST + 1], [R + 0.1, HIGHEST + 1.06], [R - 0.2, HIGHEST + 1.1]], { grime: 0.16 });
  ring([[R - 0.35, HIGHEST + 1], [R - 0.35, HIGHEST + 2.1], [R - 0.2, HIGHEST + 2.2], [R - 0.2, HIGHEST + 2.36], [R - 0.8, HIGHEST + 2.42], [R - 0.8, HIGHEST + 2.7], [R - 1.2, HIGHEST + 2.74]], { grime: 0.2 });
  const base = HIGHEST + 2.7, dome = R - 1.15, curve = Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * 1.42; return [dome * Math.cos(a), base + dome * 0.86 * Math.sin(a)]; }), top = curve.at(-1)[1];
  at.add('copper_patina', turned(curve, 64), { grime: 0.1 });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; at.add('copper_patina', tube(curve.map(([q, y]) => [Math.cos(a) * (q + 0.02), y, Math.sin(a) * (q + 0.02)]), 0.07, { sides: 6 }), { grime: 0.2 }); }
  at.add('limestone', turned([[1.35, top - 0.1], [1.35, top + 0.3], [1.0, top + 0.34], [1.0, top + 1.7], [1.25, top + 1.8], [1.25, top + 1.95]], 24), { grime: 0.2 });
  at.add('copper_patina', turned([[1.2, top + 1.95], [0.9, top + 2.5], [0.35, top + 2.85], [0.08, top + 2.95], [0.08, top + 3.9], [0.0001, top + 4]], 24), {});

  for (let i = 0; i < 8; i++) { // the lantern on the dome: the last light of .org Street
    const a = (i / 8) * Math.PI * 2, face = at.at({ x: Math.cos(a) * 1.02, y: top + 0.5, z: Math.sin(a) * 1.02, ry: Math.PI / 2 - a });
    lit(face, box(0.42, 1.02, 0.02, { base: true }), { glow: 2.1, light: 0, tint: [1, 0.76, 0.42] });
    face.add('limestone', box(0.16, 1.3, 0.16, { base: true, bevel: 0.02 }), { x: 0.4, y: -0.1, grime: 0.2 });
    face.add('metal_painted', box(0.025, 1.02, 0.03, { base: true }), { z: 0.02, tint: IRON });
  }
  at.add('brass', turned([[0.0001, 0], [0.16, 0.06], [0.2, 0.2], [0.12, 0.36], [0.03, 0.44], [0.02, 1.1], [0.0001, 1.12]], 16), { y: top + 3.8, tint: linear('#c09a4e') });

  // The counter: whoever has a paper to show stands here, between two columns, under a stone roof.
  const front = batch.at({ x: desk.x, y: FLOOR, z: 0, ry: Math.PI / 2 }), column = turned([[0.3, 0], [0.3, 0.12], [0.25, 0.18], [0.27, 0.24], [0.215, 0.34], [0.2, 2.2], [0.185, 3.3], [0.24, 3.36], [0.22, 3.42], [0.3, 3.5], [0.3, 3.62]], 20);
  front.add('limestone', box(5.4, 5.3, 1.5, { base: true }), { z: -0.76, grime: 0.06 }); // deep enough to stand in the round wall and not before it
  front.add('limestone', box(5.2, 0.95, 0.42, { base: true, bevel: 0.02 }), { z: -0.12, grime: 0.18 });
  for (const x of [-2.25, 2.25]) front.add('limestone', column, { x, z: 0.42, grime: 0.12 });
  front.add('limestone', box(5.6, 0.55, 1.05, { base: true, bevel: 0.02 }), { y: 3.62, z: 0.26, grime: 0.1 });
  for (const [y, w] of [[4.17, 5.8], [4.32, 5.95]]) front.add('limestone', box(w, 0.15, 1.2, { base: true, bevel: 0.02 }), { y, z: 0.28, grime: 0.2 });
  front.add('wood_varnished', box(desk.width + 0.24, desk.height + 0.24, 0.06, { bevel: 0.012 }), { y: 1 + desk.height / 2, z: -0.02, tint: OAK, grime: 0.06 });
  signs.add(front, { width: 3.4, height: 0.4, y: 3.9, z: 0.79, sharpness: 200 }, (g, w, h) => { g.fillStyle = '#4a4336'; fitText(g, 'REGISTRY', `400 {}px ${SERIF}`, w * 0.9, h * 0.9, 0.3); g.fillText('REGISTRY', w / 2 + 5, h * 0.54); });
}

/** The alley of brick, the court of stone, gravel in the gardens and grass behind the Registry. */
function grounds(floor, earth, low, r) {
  const alley = [EAST, G.court[2]], long = alley[0] - alley[1];
  low.add('brick_paving', box(long, 0.03, 2 * INSIDE - 0.8), { x: (alley[0] + alley[1]) / 2, y: FLOOR - 0.015, z: 0, grime: 0.14 });
  const edge = (x0, z0, x1, z1, o = {}) => floor.slab([[x0, -z1], [x1, -z1], [x1, -z0], [x0, -z0]], { y: FLOOR + 0.004, kind: KIND.limestone, seed: r() * 9, polish: 0.2, tint: shade([1, 0.96, 0.88], r.range(0.34, 0.46)), grime: r.range(0.06, 0.26), rim: 0.4, margin: 0.05, ...o });
  for (const side of [-1, 1]) for (let x = alley[0]; x > alley[1] + 0.2; x -= 1.1) { const [a, b] = [side * (INSIDE - 0.4), side * INSIDE].sort((p, q) => p - q); edge(Math.max(alley[1], x - 1.1), a, x, b); }
  const [x0, , x1, z1] = G.court, COLUMNS = 5, wide = (x1 - x0 + 0.6) / COLUMNS;
  for (let i = 0; i < COLUMNS; i++) for (let z = -z1; z < z1 - 0.05; z += 1.3) edge(x0 - 0.6 + i * wide, z, x0 - 0.6 + (i + 1) * wide, z + 1.3);
  const sheet = (x2, z2, x3, z3, y, tint, grime) => earth.sheet([[[x2, y, -z3], [x3, y, -z3]], [[x2, y, -z2], [x3, y, -z2]]], { tint, grime });
  for (const { box: [a, b, c, d] } of G.plots) sheet(a, b, c, d, FLOOR + 0.002, GRAVEL, 0.1);
  for (const side of [-1, 1]) { const [a, b] = [side * INSIDE, side * SOUTH].sort((p, q) => p - q); sheet(G.plots[0].box[2], a, EAST, b, FLOOR - 0.03, linear('#6b5a45'), 0.2); }
  low.add('grass', box(G.court[2] - WEST, 0.05, SOUTH - NORTH), { x: (WEST + G.court[2]) / 2, y: FLOOR - 0.05, z: 0 });
}
