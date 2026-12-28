// Every surface in sun and in shade, close and far.
//   node tools/lab.mjs src/lab/materials.lab.js --sheet                          the whole collection
//   node tools/lab.mjs src/lab/materials.lab.js --query show=brick,limestone     a few surfaces, down to 0.8 m
//   node tools/lab.mjs src/lab/materials.lab.js --query show=brick&tint=9a4f38   the same under a paint colour
import { Batch } from '../geometry/batch.js';
import { box } from '../geometry/shapes.js';
import { linear } from '../geometry/colour.js';
import { createSigns, fitText } from '../materials/signs.js';

const GROUND = ['paving_stone', 'bluestone', 'sidewalk', 'granite', 'cobble', 'brick_paving', 'asphalt', 'road_paint', 'soil', 'grass', 'roof', 'concrete'];
const WALLS = ['brick', 'brick_red', 'brick_painted', 'limestone', 'brownstone', 'stone_trim', 'stucco', 'glazed_tile'];
const CRAFT = ['wood_painted', 'wood_varnished', 'plywood', 'fabric', 'iron', 'steel', 'brass', 'copper_patina'];
const PAINTS = ['#7c1f1c', '#1f3d2e', '#efe4c8'];
const PAINTED = ['wood_painted', 'metal_painted', 'brick_painted', 'stucco', 'fabric', 'glazed_tile'];
const USUAL = { brick: '#9a4f38' }; // neutral surfaces look like nothing without a colour

const SIZE = 2.4, STEP = SIZE + 0.2, FOOT = 0.45;
const query = new URLSearchParams(location.search);
const chosen = (query.get('show') || '').split(',').filter(Boolean);
const paint = query.get('tint') ? '#' + query.get('tint') : null;
const isGround = (name) => GROUND.includes(name) && name !== 'concrete';

// Walls hang in racks, two or three panels high; racks stand far enough apart that none shades the next.
const RACK = { walls: 0, craft: -30, tinted: -60 }, FLOOR = 40, BIG = -110;
const rackView = (z, columns, rows, step, side) => {
  const x = ((columns - 1) * step) / 2, high = rows * step, y = FOOT + high / 2;
  return { cam: [x, y - 0.4, z + side * (high * 1.06 + 0.4)], look: [x, y - 0.05, z], fov: 54 };
};

export const views = chosen.length ? closeViews() : {
  'walls-sun': rackView(RACK.walls, 4, 2, STEP, 1),
  'walls-shade': rackView(RACK.walls, 4, 2, STEP, -1),
  'craft-sun': rackView(RACK.craft, 4, 2, STEP, 1),
  'craft-shade': rackView(RACK.craft, 4, 2, STEP, -1),
  'tinted-sun': rackView(RACK.tinted, 6, 3, 1.8, 1),
  'tinted-shade': rackView(RACK.tinted, 6, 3, 1.8, -1),
  'ground-sun': { cam: [1.5 * STEP, 5.4, FLOOR + 5.2], look: [1.5 * STEP, 0, FLOOR + 0.4], fov: 56 },
  'ground-shade': { cam: [1.5 * STEP, 5.4, FLOOR - 12.3], look: [1.5 * STEP, 0, FLOOR - 17.1], fov: 56 },
};

function closeViews() {
  const list = {};
  chosen.filter((n) => !isGround(n)).forEach((name, i) => {
    const x = i * STEP;
    list[`${name}-sun`] = { cam: [x + 0.25, 1.75, 0.85], look: [x, 1.72, 0.05], fov: 50 };
    list[`${name}-shade`] = { cam: [x + 0.25, 1.75, -0.95], look: [x, 1.72, -0.05], fov: 50 };
    list[`${name}-panel`] = { cam: [x + 0.6, 1.7, 2.9], look: [x, FOOT + SIZE / 2, 0], fov: 50 };
    list[`${name}-15m`] = { cam: [i * 14 + 5, 1.7, BIG + 15], look: [i * 14, 4, BIG], fov: 50 };
  });
  chosen.filter(isGround).forEach((name, i) => {
    const x = i * STEP, far = i * 14;
    list[`${name}-sun`] = { cam: [x, 1.0, FLOOR + 0.75], look: [x, 0, FLOOR - 0.05], fov: 50 };
    list[`${name}-shade`] = { cam: [x, 1.0, FLOOR - 13.75], look: [x, 0, FLOOR - 14.5], fov: 50 };
    list[`${name}-eye`] = { cam: [far, 1.7, FLOOR + 59], look: [far, 0.4, FLOOR + 49], fov: 50 };
  });
  return list;
}

export default async function lab({ scene, materials }) {
  const batch = new Batch(), signs = createSigns(materials);
  const label = (text, o) => signs.add(batch, { width: 1.5, height: 0.13, sharpness: 220, ...o }, (g, w, h) => {
    g.fillStyle = '#efece4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#26221e'; fitText(g, text, '500 {}px "Avenir Next"', w * 0.9, h * 0.7); g.fillText(text, w / 2, h / 2);
  });
  const colourOf = (name, tint) => linear(tint || paint || USUAL[name] || '#ffffff');
  // The front of a panel faces the sun; its back is the sample in shade.
  const panel = (name, x, y, z, size, tint) => {
    batch.add(name, box(size, size, 0.1, { bevel: 0.012 }), { x, y: y + size / 2, z, tint: colourOf(name, tint) });
    for (const side of [1, -1]) label(tint ? `${name}  ${tint}` : name, { x, y: y - 0.1, z: z + side * 0.04, ry: side > 0 ? 0 : Math.PI, width: size * 0.62 });
  };
  const slab = (name, x, z) => {
    batch.add(name, box(SIZE, 0.12, SIZE), { x, y: 0, z, tint: colourOf(name) });
    label(name, { x, y: 0.066, z: z + SIZE / 2 + 0.1, rx: -Math.PI / 2 });
  };
  const roofOver = (x, z, width, depth) => batch.add('steel', box(width, 0.05, depth), { x, y: 6, z: z + 7.5 }); // the sun comes in low
  if (chosen.length) {
    chosen.filter((n) => !isGround(n)).forEach((name, i) => {
      panel(name, i * STEP, FOOT, RACK.walls, SIZE);
      batch.add(name, box(12, 9, 0.2, { base: true }), { x: i * 14, z: BIG, tint: colourOf(name) });
    });
    const floors = chosen.filter(isGround);
    floors.forEach((name, i) => {
      slab(name, i * STEP, FLOOR); slab(name, i * STEP, FLOOR - 14.5);
      batch.add(name, box(12, 0.1, 40), { x: i * 14, y: 0, z: FLOOR + 40, tint: colourOf(name) });
    });
    if (floors.length) roofOver(floors.length * STEP / 2, FLOOR - 14.5, 30, 9);
  } else {
    const rack = (names, z) => names.forEach((n, i) => panel(n, (i % 4) * STEP, FOOT + (1 - Math.floor(i / 4)) * STEP, z, SIZE));
    rack(WALLS, RACK.walls);
    rack(CRAFT, RACK.craft);
    PAINTED.forEach((n, i) => PAINTS.forEach((tint, k) => panel(n, i * 1.8, FOOT + k * 1.8, RACK.tinted, 1.6, tint)));
    GROUND.forEach((n, i) => {
      const x = (i % 4) * STEP, back = (Math.floor(i / 4) - 1) * (STEP + 0.12);
      slab(n, x, FLOOR + back); slab(n, x, FLOOR - 17.5 + back);
    });
    roofOver(1.5 * STEP, FLOOR - 17.5, 40, 16);
  }
  scene.add(batch.build(materials, { name: 'surfaces' }));
  signs.finish();
  if (query.get('calibrate')) calibrate({ scene, materials });
}

/** One known relief (dome, arrow, the word UP) on a wall and on the paving, to prove which way up maps are and which way bumps go.
 *  The pictures are made by tools/surfaces/calibration.py. */
function calibrate({ scene, materials }) {
  const { load, standard } = materials.kit, dir = '/docs/shots/lab/materials/calibration/';
  materials.define('calibration', standard({ tile: 1, albedo: load(dir + 'albedo.jpg', { srgb: true }), normal: load(dir + 'normal.jpg'), orm: load(dir + 'orm.jpg') }));
  const b = new Batch();
  b.add('calibration', box(1, 1, 0.1), { x: -4, y: 1.5, z: 3 });
  b.add('calibration', box(1, 0.1, 1), { x: -5.5, y: 0.05, z: 3 });
  scene.add(b.build(materials, { name: 'calibration' }));
  views.calibration = { cam: [-4.7, 1.9, 5.2], look: [-4.7, 1.0, 3], fov: 45 };
}
