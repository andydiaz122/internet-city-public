// Things that lean on the houses: benches, crates, lanterns, doors with everything a hand touches.
import { linear, LINK } from '../../geometry/colour.js';
import { box, tube, turned } from '../../geometry/shapes.js';
import { Batch } from '../../geometry/batch.js';
import { once } from '../../world/facades/once.js';
import { Sculpt } from '../../world/facades/sculpt.js';
import { leaf } from '../../world/shopfronts/doors.js';
import { Group } from 'three/webgpu';

const OLD = [0.46, 0.55, 0.6], BLUE = linear(LINK);
export const IRON = [1.1, 1.15, 1.1];

/** A long bench of two planks on three trestles, silvered by the weather. */
export function plankBench(b, { x, z, long, rng, y = 0 }) {
  const c = b.at({ x, y, z });
  for (const [dz, k] of [[-0.09, 1], [0.1, 0.9]]) c.add('wood_varnished', box(long, 0.042, 0.178, { bevel: 0.007 }), { y: 0.442, z: dz, ry: rng.range(-0.002, 0.002), tint: OLD.map((v) => v * k), grime: 0.22 });
  for (const s of [-1, 0, 1]) {
    const e = c.at({ x: s * (long / 2 - 0.32) });
    e.add('wood_varnished', box(0.05, 0.07, 0.32, { bevel: 0.006 }), { y: 0.385, tint: OLD.map((v) => v * 0.85), grime: 0.3 });
    for (const t of [-1, 1]) e.add('wood_varnished', box(0.052, 0.38, 0.06, { base: true, bevel: 0.006 }), { z: t * 0.14, rx: t * 0.12, tint: OLD.map((v) => v * 0.8), grime: 0.4 });
  }
}

/** A slatted crate, .5 x .3 x .34. full: with bottles in it. */
export function crate(b, { rng, full = false }) {
  const w = 0.5, h = 0.29, d = 0.34, tint = () => { const k = rng.range(0.8, 1.15); return [0.72 * k, 0.76 * k, 0.68 * k]; };
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) b.add('wood_varnished', box(w, 0.078, 0.012), { y: 0.05 + k * 0.096, z: s * (d / 2 - 0.006), tint: tint(), grime: 0.25 });
    for (let k = 0; k < 2; k++) b.add('wood_varnished', box(0.016, 0.125, d - 0.024), { x: s * (w / 2 - 0.008), y: 0.075 + k * 0.142, tint: tint(), grime: 0.25 });
    for (const t of [-1, 1]) b.add('wood_varnished', box(0.03, h, 0.03, { base: true }), { x: s * (w / 2 - 0.03), z: t * (d / 2 - 0.028), tint: tint(), grime: 0.3 });
  }
  b.add('wood_varnished', box(w - 0.02, 0.012, d - 0.02), { y: 0.012, tint: tint(), grime: 0.4 });
  if (!full) return;
  const bottle = once('town bottle', () => turned([[0, 0], [0.036, 0.004], [0.037, 0.02], [0.037, 0.19], [0.03, 0.215], [0.014, 0.245], [0.013, 0.29], [0.016, 0.292], [0.016, 0.305], [0, 0.305]], 9));
  for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) if (rng.chance(0.86)) b.add('glazed_tile', bottle, { x: -0.165 + i * 0.11, y: 0.02, z: -0.095 + k * 0.095, tint: rng.chance(0.7) ? [0.05, 0.12, 0.06] : [0.2, 0.1, 0.03], grime: 0.05 });
}

/** A lantern of four panes with a light in it. Its top is at y, `drop` below what it hangs from. */
export function hangingLantern(b, fine, { x, y, z, drop = 0.3, s = 1, tint = IRON }) {
  const c = b.at({ x, y: y - drop, z });
  if (drop > 0.02) c.add('iron', tube([[0, 0, 0], [0, drop, 0]], 0.007, { sides: 5 }), { tint });
  const cage = once('town lantern', () => {
    const m = new Sculpt(), at = (sx, sz, y, r) => [sx * r, y, sz * r], lo = 0.075, hi = 0.11;
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) m.bar(at(sx, sz, -0.33, lo), at(sx, sz, -0.06, hi), 0.012);
    for (const [y0, y1, r] of [[-0.35, -0.325, lo + 0.012], [-0.07, -0.05, hi + 0.012]]) m.block(-r, r, y0, y1, -r, r, 'flrbtu');
    for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { // a hood of four slopes
      const e = 0.14, p = [dx * e - dz * e, -0.05, dz * e + dx * e], q = [dx * e + dz * e, -0.05, dz * e - dx * e], t = [0, 0.045, 0], n = [dx * 0.56, 0.83, dz * 0.56];
      m.quad(p, q, t, t, n, [0, 0], [0.2, 0], [0.1, 0.1], [0.1, 0.1]); m.quad(q, p, t, t, n.map((v) => -v), [0, 0], [0.2, 0], [0.1, 0.1], [0.1, 0.1]);
    }
    return m.build();
  });
  c.add('iron', cage, { s, tint });
  c.add('iron', turned([[0, 0.02], [0.03, 0.028], [0.03, 0.045], [0.012, 0.055], [0.014, 0.075], [0, 0.085]], 8), { s, tint });
  fine.at({ x, y: y - drop, z }).add('bulb', once('town flame', () => turned([[0, -0.29], [0.03, -0.275], [0.044, -0.22], [0.034, -0.15], [0.014, -0.11], [0, -0.1]], 9)), { s, tint: [0.9, 0.82, 0.66] });
}

const THICK = 0.045; // metres, a door
/** The same place without a pane: the second side of a door must not mirror the sky into the room, and one layer of glass is enough. */
const bare = (b) => ({ at: (o) => bare(b.at(o)), add: (material, ...rest) => { if (material !== 'shop_glass') b.add(material, ...rest); } });

/** What lies between the two sides of a leaf: its edge, and round a pane the lining of the hole that leaf() of the kit leaves for one. */
function between(w, h, pane) {
  const m = new Sculpt().block(-w / 2, w / 2, 0, h, -THICK, 0, 'lrtu');
  if (!pane) return m.build();
  const x = w / 2 - Math.min(0.115, w * 0.15), y = [0.99, h - 0.13];
  return m.block(-x, -x, ...y, -THICK, 0, 'r').block(x, x, ...y, -THICK, 0, 'l').block(-x, x, y[0], y[0], -THICK, 0, 't').block(-x, x, y[1], y[1], -THICK, 0, 'u').build();
}

/** A door that opens: its leaves hang on hinges and turn inward by up to `wide` radians. dress(batch, hand, w, h) puts one side of one leaf with
 *  its middle at x = 0; it is called for both sides, because whoever has gone in sees the door from behind. h, edge: height and colour of the leaf;
 *  pane: it has one. hand: +1 = the handle of a single leaf is on the right. */
export function hang(ctx, name, { x, z, ry, y = 0.15, w, h, edge, pane = false, set = 0.13, leaves = 1, wide = 1.45, hand = 1 }, dress) {
  const group = new Group(), hung = [];
  group.name = `door ${name}`;
  group.position.set(x, y, z);
  group.rotation.y = ry;
  group.userData.bake = false;
  for (let i = 0; i < leaves; i++) {
    const side = leaves === 2 ? (i ? 1 : -1) : -hand, each = w / leaves, across = each - 0.012, batch = new Batch(), at = batch.at({ x: -side * (each / 2) });
    dress(at, -side, across, h);
    dress(bare(at.at({ z: -THICK, ry: Math.PI })), side, across, h);
    at.add('wood_painted', between(across, h, pane), { tint: edge, grime: 0.2 });
    if (leaves === 2 && i) at.add('wood_painted', box(0.044, h, 0.014, { base: true, bevel: 0.004 }), { x: -side * (each / 2), z: 0.004, tint: edge, grime: 0.12 }); // the strip that covers the slit between two leaves
    const pivot = batch.build(ctx.materials, { name: `${name} leaf ${i}` });
    pivot.position.set((side * w) / 2, 0, -set);
    group.add(pivot);
    hung.push({ pivot, side });
  }
  return { group, set: (open) => { for (const { pivot, side } of hung) pivot.rotation.y = -side * open * wide; } };
}

/** A panelled house door in the blue of everything that can be followed. */
export const blueLeaf = (batch, { w, h, hand, kind = 'panel', letterbox = false, handle = 'knob' }) => leaf(batch, { w, h, kind, paint: BLUE, hand, letterbox, handle, wear: 0.1, kick: false });
export { BLUE };
