// The studio lot at the end of Localhost Lane. A gate, a stage that is somebody's real room seen from the wrong side, two halls, a street
// that is only its front, and a long wooden way on which a hundred people who start where you start walk toward one goal.
import { CatmullRomCurve3, Float32BufferAttribute, Vector3 } from 'three/webgpu';
import { Batch } from '../../geometry/batch.js';
import { linear } from '../../geometry/colour.js';
import { random } from '../../geometry/random.js';
import { Mesher, box, tube, turned } from '../../geometry/shapes.js';
import { fitText } from '../../materials/signs.js';
import { fallenLeaves } from '../furniture/smallthings.js';
import { Paver, KIND } from '../ground/paver.js';
import { doorStore, goalDesk, hundredNumbers } from './booth.js';
import { hall, kitchenInside } from './halls.js';
import { BATTEN, TIMBER, CONDENSED, SERIF, cable, cableRamp, callSheet, canvasChair, costumeRail, flat, flightCase, lampStand, sandBag, tape } from './lot.js';
import { onlyAFront } from './front.js';
import { paintedSky } from './sky.js';
import { REHEARSAL as R } from './plan.js';
import { FLOOR, createSite, onWall, shade } from './kit.js';

const RENDER = linear('#cfc7b4'), STEEL = linear('#2c3438'), RED = linear('#8e2f24'), PLY = linear('#c9bda4'), BOARDS = linear('#7d6f5e');
const STAGE_PAINT = linear('#4d443b'), CURTAIN = linear('#6a2a2b'), BLACK = linear('#1b1c1f');
const [WEST, NORTH, EAST, SOUTH] = R.box, STAGE = R.stage;
const WALL = 0.4, HIGH = 4.6; // of the wall around the lot
const FLAT = 4.1; // height of the scenery
const HALL2 = { x: EAST - WALL - 0.02, z: 151.5, w: 26 }, HALL3 = { x: -14.1, z: 160, w: 15, deep: 27 };

export function buildRehearsal({ materials, signs }) {
  const batch = new Batch(), low = new Batch(), site = createSite(batch), r = random('the rehearsal');
  ringWall(site);
  gate(site, signs);
  stage(site, signs, r);
  audience(site, r);
  wayAndGoal(low, site, signs, r);
  halls(site, signs, r);
  backstage(site, signs, r);
  onlyAFront(site, { materials, signs }, { x: -0.5, z: 167 });
  paintedSky(batch, signs, { x: 13.2, z: SOUTH + 2.4, y: HIGH - 0.6, w: 23, h: 11.6 }, r);
  rehearsalFloor(site, low, signs, r);
  guidance(low, signs);
  fallenLeaves(low, r, 1100, (u, v) => blownIn(u, v));
  goalDesk(site, signs, { x: EAST - WALL, z: R.desk.z, w: R.desk.width, h: R.desk.height });
  hundredNumbers(site, signs, { x: EAST - WALL, z: 129.72 }, r);
  doorStore(site, signs, { x: 6.6, z: NORTH + WALL + 0.2 }, r);
  waterTower(batch, signs);

  const floor = new Paver();
  yard(floor, r);
  const still = [batch.build(materials, { name: 'rehearsal' }), low.build(materials, { name: 'rehearsal-floor', castShadow: false })];
  for (const { near } of floor.meshes(materials, 'ground_slab')) still[1].add(near);
  const goalWall = { x: (R.goal[0] + R.goal[2]) / 2, z: SOUTH - WALL - 0.14, faces: [0, -1] };
  return {
    still, obstacles: site.obstacles, update() {},
    panes: {
      goal: { kind: 'shop', pageWidth: 860, matrix: onWall({ ...R.desk, x: R.desk.x - 0.07 }, 1 + R.desk.height / 2), width: R.desk.width, height: R.desk.height },
      branches: { kind: 'screen', near: 16, far: 70, pageWidth: 1120, matrix: onWall({ ...R.branches, z: R.branches.z + 0.09 }, 0.75 + R.branches.height / 2), width: R.branches.width, height: R.branches.height },
      sign: { kind: 'post', far: 90, pageWidth: 1440, matrix: onWall(goalWall, 2.95), width: 9, height: 1.9 },
    },
  };
}

/** Rendered walls with piers, as high as walls are that somebody wants to keep a secret behind. */
function ringWall({ wall, batch }) {
  const look = { height: HIGH, thick: WALL, material: 'stucco', tint: RENDER, stone: 'concrete', foot: 0.5, grime: 0.16 }, half = WALL / 2, { half: gap } = R.gate;
  wall([WEST, NORTH + half], [-gap - 0.5, NORTH + half], look);
  wall([gap + 0.5, NORTH + half], [EAST, NORTH + half], look);
  wall([WEST, SOUTH - half], [EAST, SOUTH - half], look);
  wall([WEST + half, NORTH + WALL], [WEST + half, SOUTH - WALL], look);
  const [a, b] = [HALL2.z - HALL2.w / 2, HALL2.z + HALL2.w / 2]; // between them stands the front of a hall
  wall([EAST - half, NORTH + WALL], [EAST - half, a], look);
  wall([EAST - half, b], [EAST - half, SOUTH - WALL], look);
  const rib = box(0.5, HIGH, 0.16, { base: true, bevel: 0.02 });
  for (let z = NORTH + 6; z < SOUTH - 2; z += 6.2) for (const side of [-1, 1]) {
    if (side > 0 && (Math.abs(z - R.desk.z) < R.desk.width / 2 + 0.6 || Math.abs(z - HALL2.z) < HALL2.w / 2 + 0.4)) continue;
    if (side < 0 && z > HALL3.z) continue;
    batch.add('stucco', rib, { x: side * (EAST - WALL - 0.08), y: FLOOR, z, ry: Math.PI / 2, tint: RENDER, grime: 0.22 });
  }
}

/** Two piers and a lattice girder with the name on it. The joke is for those who leave. */
function gate({ pier, batch }, signs) {
  const { half, z } = R.gate, x = half + 0.55, mid = z + WALL / 2;
  for (const side of [-1, 1]) pier(side * x, mid, { height: 5.5, wide: 1.1, material: 'stucco', tint: RENDER, stone: 'concrete' });
  const bar = (y, dz) => batch.add('metal_painted', box(2 * half + 0.2, 0.09, 0.09, { bevel: 0.01 }), { y: FLOOR + y, z: mid + dz, tint: STEEL, grime: 0.2 });
  for (const y of [4.32, 5.36]) for (const dz of [-0.3, 0.3]) bar(y, dz);
  for (let i = 0, n = 10, step = (2 * half) / n; i < n; i++) for (const dz of [-0.3, 0.3]) {
    const a = -half + i * step, up = i % 2 ? [5.36, 4.32] : [4.32, 5.36];
    batch.add('metal_painted', tube([[a, FLOOR + up[0], mid + dz], [a + step, FLOOR + up[1], mid + dz]], 0.026, { sides: 6, caps: false }), { tint: STEEL, grime: 0.2 });
  }
  batch.add('metal_painted', box(6.9, 0.92, 0.08, { bevel: 0.01 }), { y: FLOOR + 4.84, z: mid - 0.38, tint: linear('#efe9dc'), grime: 0.14 });
  signs.add(batch, { width: 6.7, height: 0.8, y: FLOOR + 4.84, z: mid - 0.425, ry: Math.PI, sharpness: 220 }, (g, w, h) => { g.fillStyle = '#16181a'; fitText(g, 'THE REHEARSAL', `400 {}px ${SERIF}`, w * 0.94, h * 0.82, 0.14); g.fillText('THE REHEARSAL', w / 2 + 3, h * 0.54); });
  batch.add('metal_painted', box(5.2, 0.34, 0.05), { y: FLOOR + 4.62, z: mid + 0.36, tint: linear('#efe9dc'), grime: 0.2 });
  signs.add(batch, { width: 5, height: 0.3, y: FLOOR + 4.62, z: mid + 0.39, sharpness: 220 }, (g, w, h) => { g.fillStyle = '#16181a'; const text = 'Nothing that happened here has happened yet.'; fitText(g, text, `italic 400 {}px ${SERIF}`, w * 0.96, h * 0.74); g.fillText(text, w / 2, h * 0.52); });
}

/** A black box with one side open. From inside one sees boards and curtains; from behind what it is: plywood, battens, braces and sand. */
function stage({ batch, block }, signs, r) {
  const [x0, z0, x1, z1] = STAGE, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, thick = 0.12;
  boards(batch, r);
  const sides = [
    { x: cx, z: z1 - thick / 2, long: w, ry: Math.PI }, // the back wall; `ry` turns its good side into the room
    { x: x0 + thick / 2, z: cz, long: d, ry: Math.PI / 2 }, { x: x1 - thick / 2, z: cz, long: d, ry: -Math.PI / 2 },
  ];
  for (const { x, z, long, ry } of sides) {
    const at = batch.at({ x, y: FLOOR, z, ry }), panels = Math.round(long / 1.22), wide = long / panels;
    curtain(at.at({ y: 0.05, z: thick / 2 + 0.17 }), long - 0.1, FLAT - 0.1, r);
    at.add('metal_painted', tube([[-long / 2, FLAT - 0.06, thick / 2 + 0.17], [long / 2, FLAT - 0.06, thick / 2 + 0.17]], 0.025, { sides: 7 }), { tint: STEEL, grime: 0.2 });
    for (let i = 0; i < panels; i++) {
      const px = -long / 2 + (i + 0.5) * wide;
      at.add('plywood', box(wide - 0.008, FLAT, 0.018, { base: true }), { x: px, z: thick / 2 - 0.03, tint: shade(PLY, 0.8 + 0.07 * ((i * 5) % 4)), grime: 0.05 + 0.06 * (i % 3) });
      at.add(TIMBER, box(0.06, FLAT, 0.08, { base: true }), { x: px - wide / 2 + 0.03, z: -0.02, tint: BATTEN, grime: 0.1 });
    }
    for (const y of [0.05, FLAT / 2, FLAT - 0.05]) at.add(TIMBER, box(long, 0.06, 0.08), { y, z: -0.02, tint: BATTEN, grime: 0.1 });
    for (let i = 1; i < panels; i += 3) { // braces with a weight on their foot
      const px = -long / 2 + i * wide;
      at.add(TIMBER, tube([[px, FLAT * 0.72, -0.06], [px, 0.06, -1.25]], 0.028, { sides: 6 }), { tint: BATTEN, grime: 0.12 });
      sandBag(at, { x: px, z: -1.18, y: 0.02, ry: 0.2 * i });
    }
    const m = at.origin.elements;
    block(m[12], m[14], long, thick, { ry, top: FLAT });
  }
  // The lamps hang from a frame on four posts, high enough that nobody in the room sees them.
  const top = 5.6, posts = [[x0 - 0.7, z0 - 0.6], [x1 + 0.7, z0 - 0.6], [x0 - 0.7, z1 + 0.6], [x1 + 0.7, z1 + 0.6]];
  for (const [x, z] of posts) { batch.add('metal_painted', box(0.22, top, 0.22, { base: true, bevel: 0.02 }), { x, y: FLOOR, z, tint: STEEL, grime: 0.2 }); block(x, z, 0.3, 0.3, { top }); }
  for (const z of [z0 - 0.6, cz, z1 + 0.6]) batch.add('metal_painted', box(w + 1.7, 0.2, 0.2, { bevel: 0.02 }), { x: cx, y: FLOOR + top, z, tint: STEEL, grime: 0.2 });
  for (const x of [x0 - 0.7, x1 + 0.7]) batch.add('metal_painted', box(0.2, 0.2, d + 1.4, { bevel: 0.02 }), { x, y: FLOOR + top, z: cz, tint: STEEL, grime: 0.2 });
  const lamp = turned([[0.0001, 0], [0.13, 0.01], [0.17, 0.05], [0.17, 0.3], [0.2, 0.34], [0.2, 0.4]], 14);
  for (let i = 0; i < 7; i++) for (const [z, tip] of [[z0 - 0.6, 0.85], [cz, 0.35]]) {
    batch.add('metal_painted', lamp, { x: x0 + 0.8 + i * ((w - 1.6) / 6), y: FLOOR + top - 0.22, z, rx: Math.PI - tip, tint: linear('#17191b'), grime: 0.1 });
  }
  // Black cloth keeps the afternoon out: over the back half of the frame, and from there down to the walls on the two sides the sun comes from.
  const cloth = { tint: BLACK, grime: 0.12 }, strips = 5, deep = 7.4 / strips;
  for (let i = 0; i < strips; i++) batch.add('fabric', box(w + 1.5, 0.02, deep + 0.05), { x: cx, y: FLOOR + top + 0.16, z: z1 + 0.65 - (i + 0.5) * deep, rx: i % 2 ? 0.09 : -0.09, ...cloth });
  batch.add('fabric', box(w + 1.4, top - FLAT + 0.46, 0.02, { base: true }), { x: cx, y: FLOOR + FLAT - 0.2, z: z1 + 0.5, ...cloth });
  batch.add('fabric', box(0.02, top - FLAT + 0.35, d + 1), { x: x0 - 0.6, y: FLOOR + (top + FLAT) / 2, z: cz, ...cloth });
  const plate = batch.at({ x: x1 + 0.12, y: FLOOR + 3.1, z: cz - 1.3, ry: Math.PI / 2 }); // seen by whoever comes through the gate, past the post of the lamps
  plate.add('wood_painted', box(2.5, 1, 0.04, { bevel: 0.01 }), { tint: linear('#efe9db'), grime: 0.12 });
  signs.add(plate, { width: 2.36, height: 0.86, z: 0.025, sharpness: 120 }, (g, w2, h) => { g.fillStyle = '#23211d'; fitText(g, 'STAGE 1', `700 {}px ${CONDENSED}`, w2 * 0.96, h * 0.95); g.fillText('STAGE 1', w2 / 2, h * 0.56); });
}

/** Painted black before every season and walked grey again in the middle, where most of what is said here gets said. Round the one bulb that is
 *  never turned off the boards are painted as bright and warm as it would make them: it is no light of its own. */
function boards(batch, r) {
  const [x0, z0, x1, z1] = STAGE, wide = 0.16, rows = Math.round((x1 - x0) / wide), cx = (x0 + x1) / 2, cell = 0.45, y = 0.0175;
  for (let row = 0; row < rows; row++) for (let z = z0 - r.range(0, 3.4); z < z1; z += 3.6) {
    const a = Math.max(z0, z), b = Math.min(z1, z + 3.6), x = x0 + (row + 0.5) * wide, long = b - a - 0.006, half = wide / 2 - 0.0035;
    if (long < 0.08) continue;
    const m = new Mesher(), colour = [], n = Math.max(1, Math.round(long / cell));
    for (let i = 0; i <= n; i++) {
      const along = -long / 2 + (i * long) / n, off = Math.hypot(x - cx - 0.1, (a + b) / 2 + along - 134.7), warm = 12 / (1 + (off / 1.05) ** 2) ** 1.3;
      const walked = Math.exp(-(((x - cx) / 4.2) ** 2) - (((a + b) / 2 + along - 134.6) / 3.6) ** 2);
      for (const s of [-1, 1]) { m.vertex([s * half, y, along], [0, 1, 0], [s * half, along]); colour.push(...[1, 0.72, 0.42].map((c) => 0.85 + 0.75 * walked + warm * c)); }
      if (i) { const k = i * 2; m.index.push(k - 2, k, k + 1, k - 2, k + 1, k - 1); }
    }
    const board = m.build();
    board.setAttribute('color', new Float32BufferAttribute(colour, 3));
    batch.add('wood_painted', board, { x, y: FLOOR + 0.012, z: (a + b) / 2, tint: shade(STAGE_PAINT, r.range(0.78, 1.16)), grime: r.range(0.1, 0.3) });
  }
  batch.add('wood_painted', box(x1 - x0, 0.02, z1 - z0), { x: cx, y: FLOOR + 0.004, z: (z0 + z1) / 2, tint: shade(BLACK, 0.4), grime: 0.5 }); // what one sees between two boards
  batch.add('wood_painted', box(x1 - x0, 0.05, 0.09, { bevel: 0.01 }), { x: cx, y: FLOOR + 0.012, z: z0 - 0.045, tint: linear('#d8cfba'), grime: 0.3 }); // nobody is meant to fall off
}

/** Heavy cloth. No two folds are as deep or as far apart as their neighbours, or it is a corrugated sheet. Its frame stands at the middle of the hem. */
function curtain(at, long, high, r) {
  const phase = r() * 6, rows = [0, 0.32, 0.7, 1], m = new Mesher(), colour = [], n = Math.round(long / 0.05);
  const deep = (x) => 0.055 + 0.03 * Math.sin(x * 1.7 + phase * 2) + 0.02 * Math.sin(x * 4.1 + phase), turn = (x, t) => x * 14 + 2.2 * Math.sin(x * 0.9 + phase) + 1.1 * Math.sin(x * 2.7 + phase * 3) + 0.5 * t * Math.sin(x * 1.9 + phase);
  const fold = (x, t) => deep(x) * (1.15 - 0.5 * t) * (Math.sin(turn(x, t)) + 0.28 * Math.sin(turn(x, t) * 2 + 1));
  for (let i = 0; i <= n; i++) {
    const x = -long / 2 + (i * long) / n;
    rows.forEach((t, k) => {
      const slope = (fold(x + 0.008, t) - fold(x - 0.008, t)) / 0.016, l = Math.hypot(slope, 1), lit_ = Math.min(1, Math.max(0, 0.5 + fold(x, t) / (2.4 * deep(x))));
      m.vertex([x, t * high + (t ? 0 : 0.012 * Math.sin(x * 5 + phase)), fold(x, t)], [-slope / l, 0, 1 / l], [x * 1.3, t * high]);
      for (let c = 0; c < 3; c++) colour.push(0.28 + 0.95 * lit_ ** 1.4);
      if (i && k) { const e = i * 4 + k; m.index.push(e - 5, e - 1, e, e - 5, e, e - 4); }
    });
  }
  const cloth = m.build();
  cloth.setAttribute('color', new Float32BufferAttribute(colour, 3));
  at.add('fabric', cloth, { tint: CURTAIN, grime: 0.1 });
}

/** Folding chairs for those who only want to watch. */
function audience({ batch, block }, r) {
  const [x0, z0, x1, z1] = R.audience, seat = box(0.44, 0.03, 0.42, { bevel: 0.012 }), back = box(0.44, 0.24, 0.025, { bevel: 0.01 });
  const legs = tube([[0, 0, 0.2], [0, 0.46, -0.16], [0, 0.86, -0.23]], 0.012, { sides: 6 }), front = tube([[0, 0, -0.2], [0, 0.46, 0.17]], 0.012, { sides: 6 });
  for (let row = 0; row < 4; row++) {
    const z = z0 + 0.5 + row * ((z1 - z0 - 1) / 3), middle = (x0 + x1) / 2;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const at = batch.at({ x: middle + side * (0.95 + i * 0.62), y: FLOOR, z: z + r.range(-0.04, 0.04), ry: r.range(-0.07, 0.07) }), paint = { tint: linear('#3a3f42'), grime: 0.2 };
        at.add('wood_varnished', seat, { y: 0.46, tint: linear('#c79a62'), grime: 0.1 });
        at.add('wood_varnished', back, { y: 0.78, z: -0.21, rx: -0.12, tint: linear('#c79a62'), grime: 0.1 });
        for (const x of [-0.2, 0.2]) { at.add('metal_painted', legs, { x, ...paint }); at.add('metal_painted', front, { x, ...paint }); }
      }
      block(middle + side * 1.88, z, 2.4, 0.5);
    }
  }
}

/** Boards laid on the yard, 9 m wide, worn grey by everybody who has practised on them, with a line where all of them start and three steps
 *  up to the goal. */
function wayAndGoal(low, { batch, block }, signs, r) {
  const { x, half, from, to } = R.way, wide = 0.225, rows = Math.round((2 * half) / wide), piece = 4;
  for (let row = 0; row < rows; row++) {
    const middle = 1 - Math.abs((row + 0.5) / rows - 0.5) * 2, start = -r.range(0, piece); // most feet go down the middle
    for (let z = from + start; z < to; z += piece) {
      const a = Math.max(from, z), b = Math.min(to, z + piece);
      if (b - a < 0.1) continue;
      const tone = r.range(0.8, 1.12) * (0.9 + middle * 0.2);
      low.add('wood_painted', box(wide - 0.012, 0.02, b - a - 0.008), { x: x - half + (row + 0.5) * wide, y: FLOOR + 0.012, z: (a + b) / 2, ry: 0, tint: shade(BOARDS, tone), grime: r.range(0.04, 0.26) });
    }
  }
  // Not "a hundred of you": the figures stand for people who began at the same place, and one visitor is only one of them.
  signs.add(low, { width: 6.2, height: 1.7, x, y: FLOOR + 0.03, z: from - 1.2, rx: -Math.PI / 2, ry: Math.PI, sharpness: 80 }, (g, w, h) => {
    g.fillStyle = 'rgba(245,242,232,.92)';
    for (const [words, size, y] of [['A HUNDRED PEOPLE', 0.56, 0.32], ['WHO START WHERE YOU START', 0.34, 0.78]]) { fitText(g, words, `700 {}px ${CONDENSED}`, w, h * size); g.fillText(words, w / 2, h * y); }
  });
  const [x0, z0, x1, z1] = R.goal, cx = (x0 + x1) / 2;
  for (let step = 0; step < 3; step++) {
    const depth = z1 - z0 - step * 0.5;
    batch.add('wood_painted', box(x1 - x0 - step * 0.5, 0.17, depth, { base: true, bevel: 0.012 }), { x: cx, y: FLOOR + step * 0.17, z: z1 - depth / 2, tint: linear('#efe9db'), grime: 0.12 });
  }
  batch.add('fabric', box(x1 - x0 - 1.4, 0.02, z1 - z0 - 1.3), { x: cx, y: FLOOR + 0.52, z: z1 - (z1 - z0 - 1.3) / 2, tint: RED, grime: 0.08 });
  block(cx, (z0 + z1) / 2, x1 - x0, z1 - z0);
  for (const px of [x0 + 0.5, x1 - 0.5]) batch.add('metal_painted', box(0.16, 4.4, 0.16, { base: true, bevel: 0.02 }), { x: px, y: FLOOR, z: SOUTH - WALL - 0.2, tint: STEEL, grime: 0.2 });
  batch.add('wood_painted', box(9.4, 2.3, 0.1, { bevel: 0.02 }), { x: cx, y: FLOOR + 2.95, z: SOUTH - WALL - 0.06, tint: linear('#22262a'), grime: 0.1 });
}

/** Hall 2 fills the sunny side; hall 3 stands in the shade at the end of the lot, and its door is open. */
function halls(site, signs, r) {
  const paint = { wall: linear('#c69a63'), foot: linear('#5b2f26'), trim: [0.72, 0.68, 0.6], leaf: linear('#3f5a4c'), ink: '#f3ead6' };
  hall(site, signs, { ...HALL2, ry: -Math.PI / 2, deep: 4.6, eaves: 7.4, crown: 11.4, number: '2', door: { x: 0, w: 9.6, h: 5.7, leaves: [[-2.42, 4.9], [2.42, 4.9]] }, paint, ribs: [-10.6, -5.9, 5.9, 10.6], windows: [[-8.25, 2.3, 3, 3.4], [8.25, 2.9, 3, 2.8]], title: 'WHAT YOU LONG FOR', says: { x: 8.25, text: ['Set for this week:', 'the evening it went well'] }, r });
  const door = { x: -3.6, w: 6, h: 5.2 };
  const at = hall(site, signs, { ...HALL3, ry: Math.PI, eaves: 6.8, crown: 10.9, number: '3', door: { ...door, leaves: [[1.9, 6.1]] }, paint: { ...paint, wall: linear('#bfae93'), leaf: linear('#7a3a2c'), ink: '#5b2f26', words: '#8a6a52' }, title: 'WHAT YOU ARE AFRAID OF', words: ['ONCE', 'MORE,', 'FROM', 'THE', 'BEGIN', 'NING'], says: { x: 5.9, text: ['Set for this week:', 'a kitchen, one evening'] }, r });
  kitchenInside(at, signs, { ...HALL3, eaves: 6.8, door });
  const { x, z, w, deep } = HALL3;
  site.block(x, z + deep / 2, w, deep, { top: 6.8 });
}

/** What a stage looks like from where nobody is meant to stand: scenery that waits with its back to you, crates, weights. */
function backstage({ batch, block }, signs, r) {
  for (const [x, z, ry, wide, tint, label, window] of [
    [-17.6, 147.2, 0.36, 4.9, '#c9a9a0', 'BEDROOM, 1994'], [-18.6, 155.9, 1.0, 3.7, '#8fa3b5', 'WAITING ROOM', { x: 0.3, y: 1.1, w: 1.2, h: 1.3 }], [-19.4, 151.8, 1.35, 3.7, '#d8cda9', 'FRONT DOOR'],
  ]) {
    flat(batch.at({ x, y: FLOOR, z, ry }), signs, { wide, tint, label, window });
    block(x, z, wide, 0.3, { ry, top: 3.6 });
  }
  for (let i = 0; i < 6; i++) { // more of it, leaning against the wall
    const lean = 0.1 + i * 0.012, wide = 2.4 - (i % 3) * 0.3;
    batch.add('plywood', box(wide, 3.5 - (i % 2) * 0.3, 0.03, { base: true }), { x: WEST + WALL + 0.62 + i * 0.09, y: FLOOR, z: 145 + (i % 3) * 0.24, ry: Math.PI / 2, rx: -lean, tint: shade(PLY, 0.62 + (i % 3) * 0.12), grime: 0.2 });
  }
  for (const [x, z, n] of [[-20, 158.4, 2], [-5.6, 158.6, 2]]) {
    for (let i = 0; i < n; i++) {
      const size = r.range(0.7, 1), ox = (i % 2) * 1.1;
      batch.add('plywood', box(size, size * 0.86, size, { base: true, bevel: 0.01 }), { x: x + ox, y: FLOOR, z: z + r.range(-0.1, 0.1), ry: r.range(-0.15, 0.15), tint: shade(PLY, r.range(0.45, 0.7)), grime: 0.3 });
    }
    block(x + 0.55, z, 2.1, 1.1);
  }
}

/** Where rooms are tried on before they are built: their walls in tape on the ground, lamps, a rail of other people's clothes, the call sheet. */
function rehearsalFloor({ batch, block }, low, signs, r) {
  const top = FLOOR + 0.004;
  tape(low, top, {
    lines: [[-3.6, 144, 3, 144], [-3.6, 144, -3.6, 151.6], [-3.6, 151.6, -0.6, 151.6], [0.5, 151.6, 3, 151.6], [3, 144, 3, 151.6], [-0.7, 144, -0.7, 147], [-0.7, 148.1, -0.7, 151.6], [-3.6, 147.9, -1.8, 147.9],
      [-3.3, 144.3, -1.7, 144.3, 'blue'], [-3.3, 144.3, -3.3, 146.4, 'blue'], [-3.3, 146.4, -1.7, 146.4, 'blue'], [-1.7, 144.3, -1.7, 146.4, 'blue'], [0.6, 146.4, 2.1, 146.4, 'yellow'], [0.6, 147.4, 2.1, 147.4, 'yellow'], [0.6, 146.4, 0.6, 147.4, 'yellow'], [2.1, 146.4, 2.1, 147.4, 'yellow'],
      [-0.25, 152.9, 0.15, 153.3, 'pink'], [0.15, 152.9, -0.25, 153.3, 'pink']],
    doors: [[-0.7, 147, 1.1, Math.PI / 2, Math.PI, 'white'], [-0.6, 151.6, 1.1, 0, -Math.PI / 2, 'white']],
  });
  for (const [words, x, z, wide] of [['BED', -2.5, 145.4, 0.9], ['TABLE', 1.35, 146.9, 1.1], ['WINDOW', 1.4, 144.3, 1.2], ['KITCHEN', 1.2, 149.6, 1.7], ['BATH', -2.3, 149.8, 1], ['YOU', 0, 153.75, 0.7]]) {
    signs.add(low, { width: wide, height: 0.34, x, y: top + 0.004, z, rx: -Math.PI / 2, ry: Math.PI, sharpness: 110 }, (g, w, h) => { g.fillStyle = 'rgba(240,234,218,.9)'; fitText(g, words, `700 {}px ${CONDENSED}`, w, h * 1.2, 0.06); g.fillText(words, w / 2, h * 0.56); });
  }
  const put = (x, z, ry) => batch.at({ x, y: FLOOR, z, ry });
  for (const [x, z, ry, o] of [[-3.1, 142.6, 0.3, { high: 3, on: 3 }], [3.3, 142.9, -0.7, { high: 2.6, tip: 0.5 }], [-4.3, 150.4, 1.5, { high: 2.8, on: 3 }], [-7.4, 156.6, -2.9, { high: 3.2, tip: 0.15 }], [-13.9, 157.4, 2.9, { high: 2.7, tip: 0.1 }]]) { lampStand(put(x, z, ry), o); block(x, z, 0.9, 0.9, { ry }); }
  costumeRail(put(-1.9, 134.6, 0.5), r); block(-1.9, 134.6, 2.3, 0.7, { ry: 0.5 });
  callSheet(put(3.3, 130.4, Math.PI + 0.2), signs); block(3.3, 130.6, 1.5, 0.9, { ry: 0.2, top: 2 });
  const cases = [[0.7, 139, 2.9, { label: 'RAIN', tint: '#2b3b48' }], [2, 139.5, 3.3, { label: 'LAST WORDS', h: 0.9, tint: '#1f2326' }], [-2.9, 139.6, 1.9, { label: 'SILENCES, ASSORTED', w: 1.3 }], [-6.1, 146.2, 0.5, { label: 'DOORBELLS', tint: '#54302a' }]];
  for (const [x, z, ry, o] of cases) { flightCase(put(x, z, ry), signs, o); block(x, z, o.w ?? 1.1, 0.7, { ry }); }
  flightCase(batch.at({ x: 0.72, y: FLOOR + 0.86, z: 139.02, ry: 3.05 }), signs, { w: 0.9, h: 0.42, d: 0.56, label: 'SNOW', tint: '#3c4a3b' });
  for (const [x, z, ry, name] of [[-4.6, 145.2, 1.7, 'AGAIN'], [-4.75, 146.3, 1.4, 'ONCE MORE']]) { canvasChair(put(x, z, ry), signs, { name }); block(x, z, 0.6, 0.55, { ry }); }
  cableRamp(put(-0.4, 141.6, 0.03), { long: 5.4 });
  cable(batch, [[-4.6, 141.9], [-3.9, 141.4], [-3.1, 141.65], [2.3, 141.55], [3.1, 142.2], [3.3, 142.9]]);
  cable(batch, [[-4.6, 142], [-4, 142.7], [-3.6, 142.3], [-3.1, 142.6]]);
  cable(batch, [[-4.6, 142.1], [-5.2, 144.6], [-5, 147.8], [-4.8, 149.6], [-4.3, 150.4]], { tint: linear('#7d2418') });
  cable(batch, [[-5.2, 144.6], [-5.8, 149], [-7.6, 153.2], [-7, 155.6], [-7.4, 156.6]]);
}

/** Leaves of the lane come in through the gate and lie down along the walls: most of them near both, none in the middle of the yard. */
function blownIn(u, v) {
  if (v < 0.42) { const a = (u - 0.5) * 2.5, far = 0.6 + 9 * (v / 0.42) ** 1.6; return { x: Math.sin(a) * far, y: FLOOR + 0.004, z: NORTH + WALL + Math.cos(a) * far }; }
  const off = 0.35 + 1.5 * (((v - 0.42) / 0.58 * 7) % 1) ** 2.2;
  if (v < 0.66) return { x: EAST - WALL - off - (u * 34 > 14 ? 0 : 0.3), y: FLOOR + 0.004, z: NORTH + 1 + u * 34 };
  if (v < 0.84) return { x: 5.2 + u * 15.5, y: FLOOR + 0.004, z: NORTH + WALL + 0.35 + off };
  return { x: -20.6 + u * 15.8, y: FLOOR + 0.004, z: NORTH + WALL + off };
}

/** Painted on the ground as on every lot, for whoever stands in the gate: a white line to the stage, a yellow one to the goal desk. */
function guidance(low, signs) {
  stripe(low, [[-1.3, 119.6], [-1.3, 121], [-2.4, 121.9], [-6, 122.05], [-11.2, 122.05], [-12, 122.5], [-12, 123.4]], { tint: linear('#e9e2d0') });
  stripe(low, [[1.3, 119.6], [1.3, 122.6], [2.2, 124.6], [4.4, 125.2], [10, 125.3], [18.6, 125.5]], { tint: linear('#d9a520') });
  signs.add(low, { width: 3.6, height: 1, x: -2.7, y: FLOOR + 0.012, z: 123.1, rx: -Math.PI / 2, ry: Math.PI, sharpness: 110 }, (g, w, h) => {
    g.fillStyle = '#efe8d6'; fitText(g, 'STAGE 1', `700 {}px ${CONDENSED}`, w * 0.66, h * 0.95); g.fillText('STAGE 1', w * 0.35, h * 0.56);
    g.beginPath(); [[0.98, 0.5], [0.87, 0.2], [0.87, 0.41], [0.73, 0.41], [0.73, 0.59], [0.87, 0.59], [0.87, 0.8]].forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * w, y * h)); g.fill();
  });
}

/** A line of road paint along a curve, worn where people cross it. points: [x, z] */
function stripe(low, points, { tint, wide = 0.13 }) {
  const line = new CatmullRomCurve3(points.map(([x, z]) => new Vector3(x, 0, z)), false, 'centripetal').getSpacedPoints(60), m = new Mesher();
  let along = 0, last = null;
  line.forEach((p, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z), nx = (-(b.z - a.z) / l) * (wide / 2), nz = ((b.x - a.x) / l) * (wide / 2);
    if (i) along += p.distanceTo(line[i - 1]);
    const k = m.vertex([p.x + nx, FLOOR + 0.008, p.z + nz], [0, 1, 0], [0, along]);
    m.vertex([p.x - nx, FLOOR + 0.008, p.z - nz], [0, 1, 0], [wide, along]);
    if (last !== null) m.index.push(last, k + 1, last + 1, last, k, k + 1);
    last = k;
  });
  low.add('road_paint', m.build(), { tint, grime: 0.3 });
}

/** It closes the view down the lane, and says whose address this is. */
function waterTower(batch, signs) {
  const at = batch.at({ x: -3, y: 0, z: SOUTH + 13 }), foot = 13.4, r = 3.3, high = 5.2;
  const paint = { tint: linear('#d9d3c4'), grime: 0.26 }, iron = { tint: STEEL, grime: 0.3 };
  at.add('metal_painted', turned([[0.3, foot - 1.5], [r * 0.7, foot - 0.9], [r, foot], [r, foot + high], [r + 0.16, foot + high + 0.05], [0.12, foot + high + 1.9], [0.0001, foot + high + 1.95]], 36), paint);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), b = a + Math.PI / 3;
    at.add('metal_painted', tube([[c * (r + 1.5), 0, s * (r + 1.5)], [c * (r - 0.1), foot + 0.2, s * (r - 0.1)]], 0.13, { sides: 8 }), iron);
    for (const y of [4.4, 9]) { const out = (h) => r + 1.5 - (1.6 * h) / foot; at.add('metal_painted', tube([[c * out(y), y, s * out(y)], [Math.cos(b) * out(y), y, Math.sin(b) * out(y)]], 0.06, { sides: 6 }), iron); }
  }
  at.add('metal_painted', tube(Array.from({ length: 32 }, (_, i) => { const a = (i / 32) * Math.PI * 2; return [Math.cos(a) * (r + 0.75), foot + 0.15, Math.sin(a) * (r + 0.75)]; }), 0.05, { sides: 6, closed: true }), iron);
  // Letter by letter round the tank, on the side of the lane.
  [...'LOCALHOST'].forEach((letter, i) => {
    const a = (i - 4) * 0.235;
    signs.add(at, { width: 0.95, height: 1.7, x: -Math.sin(a) * (r + 0.03), y: foot + 2.7, z: -Math.cos(a) * (r + 0.03), ry: Math.PI + a, sharpness: 60 }, (g, w, h) => { g.fillStyle = '#6f2a1f'; g.font = `700 ${h * 0.98}px ${CONDENSED}`; g.fillText(letter, w / 2, h * 0.56); });
  });
}

/** Poured concrete in fields of three metres, never quite the same grey. */
function yard(paver, r) {
  const SIZE = 3.1, inset = WALL;
  for (let x = WEST + inset; x < EAST - inset - 0.1; x += SIZE) for (let z = NORTH; z < SOUTH - inset - 0.1; z += SIZE) {
    const a = Math.min(EAST - inset, x + SIZE), b = Math.min(SOUTH - inset, z + SIZE), tone = r.range(0.14, 0.19); // oil, tyres and paint of forty years; the light things on it are what one is meant to see
    // A plan point is [a, b] with b running north.
    paver.slab([[x, -b], [a, -b], [a, -z], [x, -z]], { y: FLOOR, kind: KIND.concrete, seed: r() * 9, tint: [tone, tone * 0.965, tone * 0.91], grime: r.range(0.02, 0.16), rim: 0.34, margin: 0.07, gap: 0.006, tilt: [r.range(-0.0006, 0.0006), r.range(-0.0006, 0.0006)] });
  }
}
