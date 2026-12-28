// Storm drains: an iron grate over a real pit, and an opening in the kerb behind it.
import { Matrix4 } from 'three/webgpu';
import { box, moulding } from '../../geometry/shapes.js';
import { linear } from '../../geometry/colour.js';
import { GUTTER, KERB, PAVING, ROAD, drains, roadHeight, streetFrame } from './layout.js';

export const DRAIN = { length: 0.94, hood: 1.5 };
const DARK = linear('#0d0c0b'), RUST = [1.6, 1.25, 1];

/** Adds the drains of a street to a Batch. */
export function layDrains(batch, armId) {
  const street = batch.at(streetFrame(armId));
  for (const { s, side } of drains(armId)) {
    // Own frame: z = 0 is the kerb's face, +z points to the middle of the road, x runs along the kerb.
    const at = street.at(new Matrix4().makeRotationY(side > 0 ? -Math.PI / 2 : Math.PI / 2).setPosition(side * ROAD, 0, -s));
    const top = roadHeight(ROAD) + 0.004, L = DRAIN.length, W = GUTTER, bars = 13;
    at.add('iron', box(L, 0.05, 0.045, { bevel: 0.006 }), { y: top - 0.02, z: W - 0.022, tint: RUST, grime: 0.25 });
    at.add('iron', box(L, 0.05, 0.035, { bevel: 0.006 }), { y: top - 0.026, z: 0.018, tint: RUST, grime: 0.4 });
    for (const x of [-1, 1]) at.add('iron', box(0.045, 0.05, W - 0.08, { bevel: 0.006 }), { x: x * (L / 2 - 0.022), y: top - 0.022, z: W / 2, tint: RUST, grime: 0.25 });
    for (let i = 0; i < bars; i++) at.add('iron', box(0.024, 0.045, W - 0.08, { bevel: 0.005 }), { x: (i - (bars - 1) / 2) * ((L - 0.13) / (bars - 1)), y: top - 0.027, z: W / 2, tint: [1.4, 1.15, 0.95], grime: 0.2 });
    at.add('iron', box(L - 0.08, 0.035, 0.03, { bevel: 0.004 }), { y: top - 0.032, z: W / 2, tint: RUST });
    // the pit: four dark walls and mud at the bottom, back under the kerb
    const wall = (w, h, o) => at.add('ground_earth', box(w, h, 0.02), { ...o, tint: DARK });
    wall(L, 0.5, { y: -0.28, z: W + 0.005 });
    wall(L, 0.6, { y: -0.18, z: -KERB + 0.02 });
    for (const x of [-1, 1]) { wall(W, 0.4, { x: x * (L / 2 + 0.004), y: top - 0.24, z: W / 2, ry: Math.PI / 2 }); wall(KERB, 0.5, { x: x * (L / 2 + 0.004), y: -0.16, z: -KERB / 2, ry: Math.PI / 2 }); }
    at.add('ground_earth', box(L, 0.02, W + KERB), { y: -0.32, z: (W - KERB) / 2, tint: linear('#100d0a') }); // above the far ground at -0.35
    // the hood in the line of the kerb
    const H = DRAIN.hood, slot = 0.082, sill = roadHeight(ROAD) + 0.012;
    const under = sill + slot, over = PAVING - 0.001, back = 0.012 - KERB;
    at.add('iron', moulding([[back, under], [-0.01, under], [-0.002, under + 0.008], [-0.002, over - 0.014], [-0.006, over - 0.005], [-0.015, over], [back, over]], H - 0.004, { caps: false }), { tint: RUST, grime: 0.15 });
    for (const x of [-1, 1]) at.add('iron', box((H - L) / 2 + 0.03, slot + 0.05, KERB - 0.02, { bevel: 0.01 }), { x: x * (H / 2 - (H - L) / 4 + 0.012), y: sill + slot / 2 - 0.02, z: -KERB / 2, tint: RUST, grime: 0.35 });
    for (const x of [-0.17, 0.17]) at.add('iron', box(0.03, slot + 0.02, 0.03, { bevel: 0.006 }), { x: x * L, y: sill + slot / 2, z: -0.03, tint: RUST, grime: 0.3 });
  }
}
