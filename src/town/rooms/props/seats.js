// Things to sit on. Each stands at the middle of the seat with its front to +z; the seat is 0.46 m high, as the figures expect it.
import { CHROME, INK, bent, cushion, lathe, linear, once, post, shade, sheet, slab } from './parts.js';
import { tube } from '../../../geometry/shapes.js';

const SEAT = 0.46;

/** A tube frame that springs, with a seat and a back of cloth: what stands in front of every desk. */
function visitor_chair(kit, { tint = '#5b6a5e', frame = CHROME }) {
  const x = 0.225, cloth = { tint: linear(tint), grime: 0.22 };
  for (const s of [-1, 1]) {
    kit.add('polish', bent('spring frame', [[0, 0.013, -0.22], [0, 0.013, 0.24], [0, 0.435, 0.215], [0, 0.42, -0.2], [0, 0.86, -0.3]], 0.0125, { corner: 0.075, sides: 10 }), { x: s * x, tint: frame, grime: 0.25 });
    kit.add('glaze', slab(0.034, 0.012, 0.05, 0.004), { x: s * x, y: 0.006, z: 0.12, tint: INK, grime: 0.8 });
    kit.add('wood_varnished', bent('arm', [[0, 0, -0.2], [0, 0.012, 0], [0, 0, 0.17]], 0.016, { corner: 0.1 }), { x: s * (x + 0.01), y: 0.655, z: -0.02, sx: 1.25, tint: linear('#ffffff').map((v) => v * 1.5), grime: 0.2 });
    kit.add('polish', bent('arm post', [[0, 0, 0.17], [0, 0.2, 0.15], [0, 0.215, -0.24]], 0.0095, { corner: 0.05 }), { x: s * (x + 0.01), y: 0.43, tint: frame, grime: 0.25 });
  }
  kit.add('polish', slab(0.44, 0.022, 0.022, 0.008), { y: 0.013, z: -0.22, tint: frame, grime: 0.3 });
  kit.add('fabric', cushion(0.45, 0.06, 0.45, { round: 0.026, puff: 0.35 }), { y: SEAT - 0.03, z: 0, rx: -0.03, ...cloth });
  kit.add('fabric', cushion(0.45, 0.34, 0.045, { round: 0.02, fine: 2 }), { y: 0.71, z: -0.262, rx: -0.225, ...cloth });
}

/** The chair of somebody who sits here every day: five castors, a column, arms, a seat that has taken a shape. o.cardigan: tint */
function desk_chair(kit, { tint = '#30363c', cardigan = null }) {
  const cloth = { tint: linear(tint), grime: 0.2 }, black = { tint: linear('#1f2123'), grime: 0.55 };
  for (let i = 0; i < 5; i++) {
    const at = kit.at({ ry: 0.4 + (i * 2 * Math.PI) / 5 });
    at.add('glaze', once('star leg', [], () => tube([[0, 0.1, 0.02], [0, 0.092, 0.16], [0, 0.068, 0.3]], [0.024, 0.019, 0.013], { sides: 8 })), black);
    at.add('glaze', lathe('castor', [[0.0001, -0.011], [0.022, -0.011], [0.026, -0.006], [0.026, 0.006], [0.022, 0.011], [0.0001, 0.011]], 14), { y: 0.026, z: 0.3, x: -0.013, rz: Math.PI / 2, ry: 0.7, ...black });
    at.add('glaze', lathe('castor', [[0.0001, -0.011], [0.022, -0.011], [0.026, -0.006], [0.026, 0.006], [0.022, 0.011], [0.0001, 0.011]], 14), { y: 0.026, z: 0.3, x: 0.013, rz: Math.PI / 2, ry: 0.7, ...black });
    at.add('polish', post(0.01, 0.03, 0.01), { y: 0.045, z: 0.298, tint: CHROME, grime: 0.3 });
  }
  kit.add('glaze', lathe('column', [[0.03, 0.08], [0.028, 0.24], [0.02, 0.24], [0.02, 0.36], [0.0001, 0.36]], 16), black);
  kit.add('glaze', slab(0.22, 0.035, 0.26, 0.01), { y: 0.375, ...black });
  kit.add('fabric', cushion(0.5, 0.085, 0.49, { round: 0.038, puff: 0.22 }), { y: SEAT - 0.04, z: 0.01, rx: -0.03, ...cloth });
  kit.add('glaze', bent('back stay', [[0, 0, 0], [0, 0, -0.21], [0, 0.42, -0.27]], 0.017, { corner: 0.09 }), { y: 0.375, z: -0.06, sx: 1.9, ...black });
  kit.add('fabric', cushion(0.44, 0.5, 0.075, { round: 0.035, fine: 3 }), { y: 0.8, z: -0.285, rx: -0.13, ...cloth });
  for (const s of [-1, 1]) {
    kit.add('glaze', bent('chair arm', [[0, 0, 0], [0.055, 0.02, 0], [0.07, 0.24, 0]], 0.012, { corner: 0.04 }), { x: s * 0.2, y: 0.4, z: -0.03, sx: s, ...black });
    kit.add('glaze', cushion(0.055, 0.026, 0.25, { round: 0.012 }), { x: s * 0.272, y: 0.655, z: -0.02, ...black });
  }
  if (cardigan) jacket(kit.at({ y: 0.8, z: -0.285, rx: -0.13 }), { tint: cardigan });
}

/** Knitwear or a jacket over the back of a chair: over the top edge, long behind, folds that grow toward the hem, the sleeves hanging. The back is 0.44 wide. */
const OVER = [[0.03, 0.05, 1], [0.1, 0.049, 0.8], [0.19, 0.047, 0.5], [0.245, 0.034, 0.2], [0.268, 0.0, 0.1], [0.252, -0.038, 0.15], [0.19, -0.052, 0.35], [0.08, -0.058, 0.6], [-0.05, -0.062, 0.8], [-0.18, -0.066, 1], [-0.32, -0.066, 1.2], [-0.4, -0.063, 1.3]];
function jacket(kit, { tint, wide = 0.45 }) {
  const cloth = { tint: linear(tint), grime: 0.1 }, across = 30;
  const point = ([y, z, loose], u) => { const a = u * 9 + y * 3; return [u * (wide / 2 + 0.012 + 0.02 * Math.max(0, 0.15 - y)), y + 0.012 * Math.sin(u * 5) * loose, z + Math.sign(z || 1) * (0.006 + loose * (0.011 * Math.sin(a) + 0.006 * Math.sin(a * 2.3 + 1)))]; };
  const uv = (j, i) => [(i / across) * wide * 2.2, j * 0.16];
  kit.add('fabric', once('jacket', [wide], () => sheet(OVER.map((row) => Array.from({ length: across + 1 }, (_, i) => point(row, (i / across) * 2 - 1))), { uv })), cloth);
  for (const row of [OVER[0], OVER.at(-1)]) kit.add('fabric', once('jacket hem', [row[0], wide], () => tube(Array.from({ length: across + 1 }, (_, i) => point(row, (i / across) * 2 - 1)), 0.008, { sides: 6 })), { ...cloth, grime: 0.2 });
  const sleeve = (k) => once('sleeve', [k], () => tube(Array.from({ length: 12 }, (_, i) => { const t = i / 11; return [0.012 * Math.sin(t * 4 + k), -0.53 * t, 0.012 * Math.sin(t * 6 + k * 2)]; }), Array.from({ length: 12 }, (_, i) => 0.047 - 0.0012 * i + 0.0045 * Math.sin(i * 2.1 + k)), { sides: 14 }));
  kit.add('fabric', sleeve(0), { x: -wide / 2 + 0.01, y: 0.19, z: -0.075, rz: -0.06, sz: 0.6, ...cloth });
  kit.add('fabric', sleeve(2), { x: wide / 2 - 0.02, y: 0.19, z: -0.078, rz: 0.13, sz: 0.6, ...cloth });
}

/** A plain wooden chair for a kitchen. o.tint, o.paint: painted instead of oiled */
function wooden_chair(kit, { tint = '#ffffff', paint = null }) {
  const surface = paint ? 'wood_painted' : 'wood_varnished', look = paint ? { tint: linear(paint), grime: 0.24 } : { tint: shade(tint, 1.5), grime: 0.14 };
  kit.add(surface, cushion(0.42, 0.028, 0.41, { round: 0.012 }), { y: SEAT - 0.014, ...look });
  for (const s of [-1, 1]) {
    kit.add(surface, once('front leg', [], () => tube([[0, 0, 0.012], [0, 0.44, 0]], [0.014, 0.019], { sides: 8 })), { x: s * 0.175, z: 0.165, ...look });
    kit.add(surface, bent('back leg', [[0, 0, -0.045], [0, 0.44, 0], [0, 0.9, -0.085]], 0.0165, { corner: 0.2 }), { x: s * 0.175, z: -0.175, ...look });
    kit.add(surface, slab(0.02, 0.02, 0.34, 0.006), { x: s * 0.175, y: 0.2, ...look });
  }
  for (const [y, h] of [[0.66, 0.035], [0.84, 0.075]]) kit.add(surface, slab(0.35, h, 0.016, 0.006), { y, z: -0.175 - (y - 0.44) * 0.185, rx: -0.18, ...look });
  for (const z of [0.165, -0.18]) kit.add(surface, slab(0.35, 0.05, 0.016, 0.004), { y: 0.41, z, ...look });
}

/** A moulded shell on four thin legs. */
function shell_chair(kit, { tint = '#d9682a' }) {
  const look = { tint: linear(tint), grime: 0.42 };
  kit.add('glaze', cushion(0.45, 0.03, 0.42, { round: 0.014, squash: null }), { y: SEAT - 0.012, z: 0.01, rx: -0.04, ...look });
  kit.add('glaze', bent('shell fold', [[0, 0.445, -0.16], [0, 0.445, -0.215], [0, 0.6, -0.245], [0, 0.82, -0.28]], 0.016, { corner: 0.08 }), { sx: 12.6, ...look });
  for (const x of [-1, 1]) for (const z of [-1, 1]) kit.add('polish', once('shell leg', [z], () => tube([[0, 0, z * 0.04], [0, 0.44, 0]], 0.0095, { sides: 8 })), { x: x * 0.18, z: z * 0.165, rz: x * -0.06, tint: CHROME, grime: 0.3 });
}

export default { visitor_chair, desk_chair, wooden_chair, shell_chair };
