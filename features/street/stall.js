// A market stall for things people have built and show: four posts, a counter of boards, a striped awning, and the sheet that hangs
// from its front beam. It stands on a lot nobody has built on yet, and leaves when a house rises there.
import { Mesher, box, tube, turned } from '../../src/geometry/shapes.js';
import { linear, scaleTint } from '../../src/geometry/colour.js';
import { random } from '../../src/geometry/random.js';
import { STALL } from './places.js';
import { INK } from '../../src/world/furniture/lettering.js';

const WOOD = linear('#8a6a48'), BOARD = linear('#a1815a'), GREEN = linear('#2c4a3c'), CREAM = linear('#e9dfc6'), ROPE = linear('#b79f73');
const HALF = STALL.width / 2, FRONT = STALL.front, BACK = STALL.back, EAVE = 2.42, RIDGE = 2.86, OUT = 0.52; // the awning reaches over the edge of the sidewalk

/** One stripe of the awning: from the back over the ridge to the eave, with a scalloped edge hanging down. */
function stripe(x0, x1, sag) {
  const m = new Mesher(), profile = [[BACK - 0.1, EAVE + 0.1], [(BACK + FRONT) / 2, RIDGE], [(FRONT + OUT) * 0.4 + (BACK + FRONT) * 0.18, RIDGE - 0.17 - sag], [FRONT + OUT, EAVE]];
  for (let i = 1; i < profile.length; i++) {
    const [z0, y0] = profile[i - 1], [z1, y1] = profile[i], l = Math.hypot(z1 - z0, y1 - y0), n = [0, (z1 - z0) / l, -(y1 - y0) / l];
    m.quad([x0, y1, z1], [x1, y1, z1], [x1, y0, z0], [x0, y0, z0], n, [x0, 0], [x1, 0], [x1, l], [x0, l]);
    m.quad([x1, y1, z1], [x0, y1, z1], [x0, y0, z0], [x1, y0, z0], n.map((k) => -k), [x1, 0], [x0, 0], [x0, l], [x1, l]);
  }
  const z = FRONT + OUT, mid = (x0 + x1) / 2, r = (x1 - x0) / 2, round = Array.from({ length: 9 }, (_, i) => { const a = Math.PI + (i / 8) * Math.PI; return [mid + Math.cos(a) * r, EAVE - 0.13 + Math.sin(a) * 0.07]; });
  for (const [turn, nz] of [[1, 1], [-1, -1]]) {
    const edge = [[x1, EAVE], [x0, EAVE], ...round], at = edge.map(([x, y]) => m.vertex([x, y, z + nz * 0.002], [0, 0, nz], [x, y]));
    for (let i = 1; i < at.length - 1; i++) m.index.push(...(turn > 0 ? [at[0], at[i], at[i + 1]] : [at[0], at[i + 1], at[i]]));
  }
  return m.build();
}

/** @param batch seen from the frame of the stall: x along the street, +z towards it */
export function buildStall(batch, seed) {
  const r = random(`stall ${seed}`), wood = (geometry, o) => batch.add('wood_painted', geometry, { tint: scaleTint(WOOD, r.range(0.85, 1.12)), grime: 0.35, ...o });
  const post = (x, z, high) => wood(box(0.075, high, 0.075, { bevel: 0.006 }), { x, y: high / 2, z });
  for (const x of [-HALF, HALF]) { post(x, FRONT, EAVE + 0.02); post(x, BACK, EAVE + 0.06); wood(box(0.06, 0.06, FRONT - BACK, { bevel: 0.005 }), { x, y: EAVE - 0.06, z: (FRONT + BACK) / 2 }); }
  for (const z of [FRONT, BACK]) wood(box(STALL.width + 0.2, 0.075, 0.075, { bevel: 0.006 }), { y: EAVE, z });
  const stripes = 12, wide = (STALL.width + 0.36) / stripes;
  for (let i = 0; i < stripes; i++) { const x = -STALL.width / 2 - 0.18 + i * wide; batch.add('fabric', stripe(x, x + wide, 0.03 + 0.02 * Math.sin(i * 1.3)), { tint: i % 2 ? CREAM : GREEN, grime: 0.18 }); }
  // The counter: boards that do not quite match, and a front of upright ones.
  const depth = 0.72, z = FRONT - 0.34;
  for (let i = 0; i < 5; i++) batch.add('wood_painted', box(STALL.width - 0.12 + r.range(-0.03, 0.03), 0.032, depth / 5 - 0.006, { bevel: 0.004 }), { y: 0.93 + r.range(-0.002, 0.002), z: z - depth / 2 + (i + 0.5) * (depth / 5), tint: scaleTint(BOARD, r.range(0.8, 1.15)), grime: 0.3 });
  for (let i = 0, n = 22; i < n; i++) { const w = (STALL.width - 0.16) / n; batch.add('wood_painted', box(w - 0.007, 0.8 + r.range(-0.012, 0.012), 0.022, { bevel: 0.003 }), { x: -(STALL.width - 0.16) / 2 + (i + 0.5) * w, y: 0.5, z: z + depth / 2 - 0.03, tint: scaleTint(BOARD, r.range(0.72, 1.12)), grime: 0.42 }); }
  for (const x of [-HALF + 0.25, HALF - 0.25]) wood(box(0.06, 0.9, 0.06), { x, y: 0.45, z: z - depth / 2 + 0.06 });
  // The sheet hangs from two cords and rests against a board.
  const { sheet } = STALL, high = sheet.middle + sheet.height / 2;
  batch.add('plywood', box(sheet.width + 0.07, sheet.height + 0.07, 0.016, { bevel: 0.003 }), { y: sheet.middle, z: z + 0.028, tint: linear('#5b4632'), grime: 0.2 });
  for (const x of [-0.6, 0.6]) batch.add('wood_painted', tube([[x, high + 0.02, z + 0.02], [x, EAVE - 0.03, FRONT - 0.02]], 0.006, { sides: 6 }), { tint: ROPE });
  // What stands about: crates, a stool, a lamp.
  const crate = (x, y, at, turn, s = 1) => { for (let i = 0; i < 3; i++) for (const side of [-1, 1]) { batch.add('wood_painted', box(0.5 * s, 0.078, 0.012), { x: x + Math.sin(turn) * side * 0.17 * s, y: y + 0.05 + i * 0.095, z: at + Math.cos(turn) * side * 0.17 * s, ry: turn, tint: scaleTint(BOARD, r.range(0.75, 1.2)), grime: 0.35 }); batch.add('wood_painted', box(0.34 * s, 0.078, 0.012), { x: x + Math.cos(turn) * side * 0.244 * s, y: y + 0.05 + i * 0.095, z: at - Math.sin(turn) * side * 0.244 * s, ry: turn + Math.PI / 2, tint: scaleTint(BOARD, r.range(0.75, 1.2)), grime: 0.35 }); } batch.add('wood_painted', box(0.48 * s, 0.014, 0.33 * s), { x, y: y + 0.014, z: at, ry: turn, tint: BOARD, grime: 0.4 }); };
  crate(-HALF + 0.42, 0.946, z - 0.05, 0.12, 0.86); crate(HALF - 0.44, 0.946, z - 0.02, -0.2, 0.86);
  crate(-HALF - 0.62, 0, FRONT - 0.25, 0.34); crate(-HALF - 0.56, 0.3, FRONT - 0.3, 0.1, 0.92); crate(HALF + 0.7, 0, FRONT - 0.5, -0.5);
  for (const [x, y, zz, c] of [[-HALF + 0.36, 1.06, z - 0.05, '#9b3d2b'], [-HALF + 0.5, 1.05, z + 0.02, '#c4a24a'], [HALF - 0.5, 1.06, z, '#3f6076'], [HALF - 0.38, 1.05, z - 0.08, '#5e6b3a']]) batch.add('metal_painted', turned([[0.05, 0], [0.06, 0.02], [0.06, 0.11], [0.045, 0.13], [0.02, 0.135]], 14), { x, y: y - 0.05, z: zz, tint: linear(c), grime: 0.15 });
  batch.add('wood_varnished', turned([[0.16, 0.62], [0.165, 0.635], [0.16, 0.655], [0, 0.66]], 20), { x: 0.9, y: 0, z: BACK + 0.7, tint: WOOD });
  for (const a of [0.4, 2.5, 4.6]) batch.add('wood_varnished', tube([[0.9 + Math.sin(a) * 0.2, 0, BACK + 0.7 + Math.cos(a) * 0.2], [0.9 + Math.sin(a) * 0.1, 0.63, BACK + 0.7 + Math.cos(a) * 0.1]], 0.014, { sides: 7 }), { tint: WOOD });
}

/** The rest of the lot is as free as it was behind its fence, and a small board says so. */
export function buildBoard(batch, signs) {
  const x = -2 * STALL.aside, z = -0.5, serif = '"Times New Roman", Times, serif';
  for (const side of [-1, 1]) batch.add('wood_painted', box(0.05, 1.42, 0.05, { bevel: 0.004 }), { x: x + side * 0.5, y: 0.71, z: z - 0.035, tint: WOOD, grime: 0.4 });
  batch.add('metal_painted', box(1.14, 0.66, 0.014, { bevel: 0.004 }), { x, y: 1.12, z, tint: linear('#eeece6'), grime: 0.15 });
  signs.add(batch, { width: 1.12, height: 0.64, x, y: 1.12, z: z + 0.009, sharpness: 400 }, (g, w, h) => {
    g.fillStyle = '#f8f7f3'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#000'; g.lineWidth = 0.5; g.strokeRect(3, 3, w - 6, h - 6);
    g.fillStyle = INK; g.font = `bold 12.5px ${serif}`; g.fillText('This lot is free.', w / 2, 20);
    g.font = `7.4px ${serif}`; g.fillText('Type any address and it will be built.', w / 2, 36); g.fillText('Then the stall packs up.', w / 2, 47);
  });
}
