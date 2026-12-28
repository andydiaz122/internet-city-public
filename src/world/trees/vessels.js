// What plants stand in. Everything is about one metre in size and scaled by the caller, except boxes, which are made to length.
import { Mesher, box, moulding, tube, turned } from '../../geometry/shapes.js';
import { mergeParts } from '../../geometry/batch.js';
import { Matrix4 } from 'three/webgpu';

export const plain = (list) => {
  const g = mergeParts(list.map(([geometry, matrix = new Matrix4()]) => ({ geometry, matrix, tint: [2, 2, 2], grime: 0, extra: null })));
  g.deleteAttribute('color'); // Batch paints it later
  return g;
};
const turnAround = (g) => [g, new Matrix4().makeRotationY(Math.PI)];
function disc(radius, y, sides = 14) {
  const m = new Mesher(), middle = m.vertex([0, y + 0.012, 0], [0, 1, 0], [0, 0]);
  const rim = Array.from({ length: sides + 1 }, (_, i) => { const a = (i / sides) * Math.PI * 2, x = Math.cos(a) * radius, z = Math.sin(a) * radius; return m.vertex([x, y, z], [0, 1, 0], [x, z]); });
  for (let i = 0; i < sides; i++) m.index.push(middle, rim[i + 1], rim[i]);
  return m.build();
}

/** A trough of a given length: rim, body, feet. Window boxes are 26 cm deep, street planters 52. */
export function crate(length, street) {
  const D = street ? 0.26 : 0.125, H = street ? 0.5 : 0.2, foot = street ? 0.05 : 0.02;
  const side = street
    ? [[D - 0.03, foot], [D - 0.012, foot], [D - 0.004, H - 0.06], [D + 0.012, H - 0.05], [D + 0.012, H], [D - 0.03, H], [D - 0.03, H - 0.07]]
    : [[D - 0.022, foot], [D - 0.014, foot], [D - 0.004, H - 0.045], [D + 0.008, H - 0.036], [D + 0.008, H], [D - 0.016, H], [D - 0.016, H - 0.04]];
  const front = moulding(side, length + (side[4][0] - D) * 2), lip = side[4][0] - 0.004; // the long boards run just past the short ones, which stand upright
  const end = moulding(side.map(([out, up], i) => [i < 3 ? (i ? lip : lip - 0.012) : out, up]), (D - (street ? 0.03 : 0.017)) * 2, { caps: false });
  const shift = length / 2 - D, inside = moulding([side.at(-1), side[0]], length + (side[4][0] - D) * 2, { caps: false }); // else one sees through a long board past the short one
  const parts = [[front], turnAround(front), [inside], turnAround(inside)];
  for (const s of [1, -1]) parts.push([end, new Matrix4().makeRotationY((s * Math.PI) / 2).setPosition(s * shift, 0, 0)]);
  const feet = Math.max(2, Math.round(length / 0.7));
  for (let i = 0; i < feet; i++) parts.push([box(street ? 0.08 : 0.03, foot + 0.01, D * 1.8, { base: true }), new Matrix4().makeTranslation((i / (feet - 1) - 0.5) * (length - 0.16), 0, 0)]);
  const soil = box(length - 0.05, 0.02, D * 2 - 0.05);
  soil.translate(0, H - (street ? 0.05 : 0.035), 0);
  return { box: plain(parts), soil, top: H - 0.03, depth: D };
}

/** Two wrought iron brackets that carry a window box from below: an angle and a brace that rolls up at its foot. */
export function brackets(length) {
  const roll = Array.from({ length: 7 }, (_, i) => { const a = -0.8 - i * 0.9, d = 0.034 - i * 0.003; return [-0.072 + Math.cos(a) * d, -0.168 + Math.sin(a) * d]; });
  const brace = [[0.104, -0.012], [0.09, -0.05], [0.058, -0.093], [0.012, -0.142], ...roll], list = [];
  for (const s of [-1, 1]) {
    const x = s * (length / 2 - 0.16);
    list.push([box(0.016, 0.24, 0.009), new Matrix4().makeTranslation(x, -0.12, -0.118)], [box(0.016, 0.009, 0.23), new Matrix4().makeTranslation(x, -0.0045, 0.0015)]);
    list.push([tube(brace.map(([z, y]) => [x, y, z]), 0.006, { sides: 4, caps: false })]);
  }
  return plain(list);
}

/** Pots for `size` = 1: about half as wide as the whole plant is high. top: height of the soil, across: how far the shrub spreads. */
export function potShape(kind) {
  if (kind === 'clay') return { top: 0.36, across: 1, parts: [
    { material: 'stucco', geometry: turned([[0.17, 0], [0.175, 0.012], [0.232, 0.3], [0.262, 0.302], [0.268, 0.31], [0.268, 0.39], [0.26, 0.4], [0.236, 0.4], [0.23, 0.36]], 22) }, { material: 'soil', geometry: disc(0.235, 0.362), soil: true }] };
  if (kind === 'glazed') return { top: 0.4, across: 1, parts: [
    { material: 'metal_painted', geometry: turned([[0.15, 0], [0.16, 0.01], [0.235, 0.13], [0.255, 0.25], [0.232, 0.36], [0.226, 0.4], [0.246, 0.425], [0.246, 0.44], [0.216, 0.44], [0.21, 0.4]], 22) }, { material: 'soil', geometry: disc(0.215, 0.402), soil: true }] };
  if (kind === 'tub') return { top: 0.33, across: 1.05, parts: [
    { material: 'steel', geometry: turned([[0.215, 0], [0.22, 0.01], [0.245, 0.12], [0.252, 0.13], [0.252, 0.145], [0.246, 0.155], [0.272, 0.35], [0.284, 0.356], [0.284, 0.372], [0.272, 0.376], [0.262, 0.33]], 22) }, { material: 'soil', geometry: disc(0.265, 0.335), soil: true }] };
  const w = 0.44, h = 0.42, wall = moulding([[w / 2 - 0.02, 0.015], [w / 2, 0.02], [w / 2, h], [w / 2 - 0.022, h], [w / 2 - 0.022, h - 0.05]], w, { caps: false });
  const soil = box(w - 0.04, 0.02, w - 0.04);
  soil.translate(0, h - 0.045, 0);
  return { top: h - 0.035, across: 0.95, parts: [{ material: 'metal_painted', geometry: plain([0, 1, 2, 3].map((i) => [wall, new Matrix4().makeRotationY((i * Math.PI) / 2)])) }, { material: 'soil', geometry: soil, soil: true }] };
}

/** The bare wood of a creeper. */
export const stems = (lines) => plain(lines.map(({ points, radius }) => [tube(points, radius, { sides: 3, caps: false })]));
