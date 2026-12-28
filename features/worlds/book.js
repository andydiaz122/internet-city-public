// The visitors' book: it lies open on a stand before the visitor's own house, where somebody who comes from another city would look for it.
import { Vector3 } from 'three/webgpu';
import { Batch, placement } from '../../src/geometry/batch.js';
import { linear } from '../../src/geometry/colour.js';
import { box, tube, turned } from '../../src/geometry/shapes.js';

const AT = { x: -14.9, z: 21.75, ry: Math.PI + 0.12 }, GROUND = 0.15; // beside the window of the house, facing the square
const LEAN = -0.62, HIGH = 1.17; // radians the desk leans back, metres to the middle of the page
const PAGE = { width: 0.86, height: 0.62 };
const IRON = [1.25, 1.7, 1.45], OAK = linear('#8a6238'), LEATHER = linear('#6d2420'), PAPER = linear('#f1ead9'), RIBBON = linear('#0000ee'), BRASS = [1.25, 0.86, 0.42];

/** @returns {{still:object[], pane:object, stand:()=>Vector3, footprint:object}} */
export function buildBook({ materials }) {
  const batch = new Batch(), whole = placement({ x: AT.x, y: GROUND, z: AT.z, ry: AT.ry }), b = batch.at(whole);
  b.add('iron', turned([[0.27, 0], [0.275, 0.025], [0.25, 0.045], [0.17, 0.06], [0.085, 0.1], [0.05, 0.17], [0.042, 0.3], [0.055, 0.34], [0.042, 0.38], [0.036, 0.8], [0.05, 0.86], [0.075, 0.93], [0.05, 0.99], [0.03, 1.02]], 24), { tint: IRON });
  for (const side of [-1, 1]) b.add('iron', tube([[0, 0.78, 0], [side * 0.1, 0.84, 0.0], [side * 0.22, 0.98, -0.02], [side * 0.3, 1.08, -0.05]], 0.013, { sides: 8 }), { tint: IRON });
  const desk = b.at({ y: HIGH - 0.045, z: -0.02, rx: LEAN });
  desk.add('wood_varnished', box(1.04, 0.8, 0.034, { bevel: 0.006 }), { z: -0.03, tint: OAK });
  desk.add('wood_varnished', box(1.04, 0.035, 0.075, { bevel: 0.006 }), { y: -0.4, z: 0.006, tint: OAK });
  desk.add('chrome', tube([[-0.5, -0.4, 0.046], [0.5, -0.4, 0.046]], 0.004, { sides: 6 }), { tint: BRASS });
  desk.add('fabric', box(PAGE.width + 0.05, PAGE.height + 0.05, 0.012, { bevel: 0.004 }), { y: -0.03, z: -0.006, tint: LEATHER });
  desk.add('wood_painted', box(PAGE.width + 0.012, PAGE.height + 0.012, 0.022, { bevel: 0.004 }), { y: -0.03, z: 0.008, tint: PAPER });
  desk.add('fabric', box(0.022, 0.2, 0.003), { x: 0.16, y: -0.44, z: 0.05, rx: 0.5, tint: RIBBON });
  const pane = whole.clone().multiply(placement({ y: HIGH - 0.045, z: -0.02, rx: LEAN })).multiply(placement({ y: -0.03, z: 0.021 }));
  return {
    still: [batch.build(materials, { name: 'visitors-book' })],
    pane: { kind: 'post', near: 5, far: 40, pageWidth: 980, matrix: pane, ...PAGE },
    stand: () => new Vector3(0, 0, 0.78).applyMatrix4(whole).setY(GROUND),
    footprint: { matrix: whole, w: 0.62, d: 0.5 },
  };
}
