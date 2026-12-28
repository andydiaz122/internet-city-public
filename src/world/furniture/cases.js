// The poster cases of The Timeline in the fashion of their years. The one of about 2015 is in panel.js; here are what stands beside the square
// today, steel with a bar of light, and what stood there when it all began: a carpenter's case with a roof and an enamel lamp.
// All have the same opening, and the same flat bands above and below it for what panel.js writes there.
import { linear } from '../../geometry/colour.js';
import { box, tube, turned } from '../../geometry/shapes.js';
import { roundedRect, slab } from './sheet.js';

const LAMP = [1.75, 1.42, 0.98], DARK = linear('#17211d'), DOWN = Math.PI / 2;
const STEEL = [0.5, 0.51, 0.53], OAK = [1.15, 1.02, 0.86], ROOF = linear('#2f3d36'), ENAMEL = linear('#27463b'), IRON = linear('#1c1d1f');

/** @param b a Prefab  @param {{w:number, d:number, low:number, high:number}} size of the case  @param hole outline of its opening */
export function steelCase(b, { w, d, low, high }, hole) {
  const middle = (low + high) / 2, wide = w - 0.05;
  b.add('chrome', slab(roundedRect(wide, high - low, 0.012, 2).map(([x, y]) => [x, y + middle]), { holes: [hole], depth: d, bevel: 0.004 }), { tint: STEEL, grime: 0.12 });
  b.add('metal_painted', slab(hole, { depth: 0.1 }), { tint: DARK });
  // Dark glass over the two bands, front and back: the steel is only a thin line round it.
  for (const ry of [0, Math.PI]) for (const [y, h] of [[high - 0.115, 0.19], [low + 0.045, 0.07]]) b.at({ ry }).add('metal_painted', box(wide - 0.03, h, 0.002), { y, z: d / 2 - 0.0006, tint: DARK });
  for (const x of [-0.43, 0.43]) {
    b.add('chrome', box(0.012, low + 0.02, 0.13, { bevel: 0.002 }), { x, y: low / 2, tint: STEEL, grime: 0.3 });
    b.add('chrome', box(0.012, low + 0.02, 0.13, { bevel: 0.002 }), { x: x * 0.9, y: low / 2, tint: STEEL, grime: 0.3 });
  }
  b.add('chrome', slab(roundedRect(1.06, 0.4, 0.012, 2), { depth: 0.014, bevel: 0.003, back: false }), { y: 0.007, rx: -DOWN, tint: STEEL, grime: 0.6 });
  // A bar of light held out before each side.
  for (const ry of [0, Math.PI]) {
    const v = b.at({ ry });
    for (const x of [-0.46, 0.46]) v.add('chrome', tube([[x, high - 0.01, 0.02], [x, high + 0.1, 0.05], [x, high + 0.13, 0.27]], 0.0085, { sides: 6 }), { tint: STEEL });
    v.add('chrome', box(1.08, 0.022, 0.055, { bevel: 0.005 }), { y: high + 0.135, z: 0.29, tint: STEEL, grime: 0.1 });
    v.add('panel_light', box(1.03, 0.004, 0.036), { y: high + 0.1215, z: 0.29, tint: LAMP });
  }
}

export function timberCase(b, { w, d, low, high }, hole) {
  const post = 0.085, x = w / 2 - post / 2, inner = w - 2 * post, [[, floor], , [, ceiling]] = hole;
  for (const s of [-1, 1]) {
    b.add('wood_varnished', box(post, high + 0.06, d - 0.02, { bevel: 0.008 }), { x: s * x, y: (high + 0.06) / 2, tint: OAK, grime: 0.35 });
    b.add('metal_painted', box(post + 0.016, 0.16, d, { bevel: 0.003 }), { x: s * x, y: 0.08, tint: IRON, grime: 0.6 });
    for (const y of [0.05, 0.11]) b.add('metal_painted', turned([[0.01, 0], [0.008, 0.005], [0, 0.007]], 6), { x: s * x, y, z: d / 2, rx: DOWN, tint: IRON });
  }
  const rail = (from, to, deep) => b.add('wood_varnished', box(inner, to - from, deep, { bevel: 0.005 }), { y: (from + to) / 2, tint: OAK, grime: 0.25 });
  rail(low, floor, d);
  rail(ceiling, high, d);
  b.add('metal_painted', box(inner, ceiling - floor, 0.1), { y: (floor + ceiling) / 2, tint: DARK });
  // Beads that hold the glass, mitred by eye.
  for (const ry of [0, Math.PI]) for (const s of [-1, 1]) b.at({ ry }).add('wood_varnished', box(0.02, ceiling - floor, 0.02, { bevel: 0.006 }), { x: s * (hole[1][0] + 0.004), y: (floor + ceiling) / 2, z: d / 2 - 0.018, tint: OAK });
  // A roof of two painted sheets with a strip of lead on the ridge, and brackets under the eaves. Not of wood: a second kind of wood would
  // be another draw for the whole street.
  for (const s of [-1, 1]) {
    b.add('metal_painted', box(w + 0.24, 0.014, 0.27, { bevel: 0.003 }), { y: high + 0.115, z: s * 0.112, rx: s * 0.52, tint: ROOF, grime: 0.45 });
    for (const side of [-1, 1]) b.add('wood_varnished', box(0.03, 0.17, 0.03, { bevel: 0.004 }), { x: side * x, y: high - 0.02, z: s * 0.125, rx: s * 0.8, tint: OAK });
  }
  b.add('metal_painted', tube([[-w / 2 - 0.12, high + 0.186, 0], [w / 2 + 0.12, high + 0.186, 0]], 0.017, { sides: 6 }), { tint: linear('#6d7275'), grime: 0.2 });
  // The lamp: a swan's neck and an enamelled shade.
  for (const ry of [0, Math.PI]) {
    const v = b.at({ ry });
    v.add('metal_painted', tube([[0, high + 0.18, 0], [0, high + 0.32, 0.03], [0, high + 0.39, 0.16], [0, high + 0.35, 0.3], [0, high + 0.29, 0.335]], 0.0105, { sides: 6 }), { tint: IRON });
    const shade = v.at({ y: high + 0.29, z: 0.335, rx: 0.55 }); // turned to the sheet
    shade.add('metal_painted', turned([[0.125, -0.085], [0.118, -0.07], [0.055, -0.03], [0.026, 0], [0.022, 0.03], [0, 0.034]], 14), { tint: ENAMEL, grime: 0.1 });
    shade.add('panel_light', turned([[0, -0.07], [0.05, -0.068], [0.1, -0.062]], 10), { tint: LAMP });
  }
}
