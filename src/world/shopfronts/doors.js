// Doors with everything a hand touches: handle, letterbox, lock, kicking plate, number, and the blue plate you step on.
import { linear, LINK } from '../../geometry/colour.js';
import { tube } from '../../geometry/shapes.js';
import { casing, frame, lathe, once, panelled, post, rod, Shape, slab, weathered } from './kit.js';
import { paintLine } from './lettering.js';
import { glass } from './room.js';

const BEAD = [[0.022, 0], [0.018, 0.012], [0.006, 0.014], [0, 0.002]];

const JAMB = [[0.05, -0.06], [0.05, 0.03], [0.034, 0.042], [0.012, 0.036], [0, 0.018], [0, -0.06]];

const pull = (length) =>
  once('pull', [length], () =>
    tube(
      [[0, 0, 0], [0, 0.012, 0.045], [0, length * 0.25, 0.062], [0, length * 0.75, 0.062], [0, length - 0.012, 0.045], [0, length, 0]],
      0.0095,
      { sides: 7 },
    ),
  );

const KNOB = [[0.03, 0], [0.03, 0.006], [0.011, 0.012], [0.011, 0.034], [0.026, 0.042], [0.031, 0.056], [0.024, 0.07], [0, 0.075]];

/** Three faces around a recess w x h that runs back `depth` from z = 0, plus its floor if asked. */
export const recess = (w, h, depth, floor = false) =>
  once('recess', [w, h, depth, floor ? 1 : 0], () => {
    const m = new Shape(), x = w / 2, d = -depth;
    m.quad([-x, 0, 0], [-x, 0, d], [-x, h, d], [-x, h, 0], [1, 0, 0], [0, 0], [depth, 0], [depth, h], [0, h]);
    m.quad([x, 0, d], [x, 0, 0], [x, h, 0], [x, h, d], [-1, 0, 0], [0, 0], [depth, 0], [depth, h], [0, h]);
    m.quad([-x, h, d], [x, h, d], [x, h, 0], [-x, h, 0], [0, -1, 0], [0, 0], [w, 0], [w, depth], [0, depth]);
    if (floor) m.quad([-x, 0, 0], [x, 0, 0], [x, 0, d], [-x, 0, d], [0, 1, 0], [0, 0], [w, 0], [w, depth], [0, depth]);
    return m.build();
  });

/** A door leaf standing on y = 0 with its front on z = 0. kinds: 'half' (glass over panels), 'full' (steel and glass), 'panel' (wood, for flats
 *  and houses), 'arched' (house door with a tall glass light). hand: +1 = handle on the right. */
export function leaf(
  b,
  { w, h, kind = 'half', paint, material = 'wood_painted', metal = 'brass', hand = 1, letterbox = true, kick = true, handle = 'pull', wear = 0.15, metalTint },
) {
  const stile = kind === 'full' ? 0.055 : Math.min(0.115, w * 0.15), tint = paint, opt = { tint, grime: wear }, hw = { tint: metalTint };
  if (kind === 'full') {
    b.add(material, once('steel-leaf', [w, h], () => panelled(w, h, [], { holes: [{ x: 0, y: 0.2, w: w - 2 * stile, h: h - 0.27 }] })), opt);
    b.add(material, slab(w - 2 * stile, 0.02, 0.05), { y: 0.21, z: -0.025, ...opt });
    glass(b, 'shop_glass', w - 2 * stile, h - 0.27, { y: 0.2 + (h - 0.27) / 2, z: -0.02 });
  } else {
    const mid = kind === 'half' ? 0.86 : 0, top = h - 0.13, holes = [], panels = [], pw = (w - 3 * stile) / 2;
    if (kind === 'half') {
      holes.push({ x: 0, y: mid + 0.13, w: w - 2 * stile, h: top - mid - 0.13 });
      panels.push({ x: 0, y: 0.23, w: w - 2 * stile, h: mid - 0.23 });
    } else if (kind === 'arched') {
      holes.push({ x: 0, y: 1.02, w: w - 2 * stile, h: top - 1.02 });
      panels.push({ x: 0, y: 0.24, w: w - 2 * stile, h: 0.34 }, { x: 0, y: 0.68, w: w - 2 * stile, h: 0.24 });
    } else
      for (const [y, ph] of [[0.24, 0.52], [0.98, 0.62], [1.7, h - 1.83]])
        for (const s of [-1, 1]) panels.push({ x: (s * (pw + stile)) / 2, y, w: pw, h: ph });
    b.add(material, once('leaf-' + kind, [w, h], () => panelled(w, h, panels, { holes })), opt);
    for (const o of holes) {
      glass(b, 'shop_glass', o.w, o.h, { y: o.y + o.h / 2, z: -0.018 });
      b.add(material, frame('bead', BEAD, o.w - 0.03, o.h - 0.03), { y: o.y + o.h / 2, z: -0.012, ...opt });
    }
  }
  const x = hand * (w / 2 - stile / 2), lockY = kind === 'full' ? 0.86 : 1.02;
  if (handle === 'bar') b.add(metal, pull(1.1), { x: hand * (w / 2 - 0.1), y: 0.55, ...hw });
  else if (handle === 'pull') {
    b.add(metal, post(0.05, 0.34, 0.005), { x, y: lockY - 0.07, z: 0.003, ...hw });
    b.add(metal, pull(0.24), { x, y: lockY - 0.02, z: 0.004, ...hw });
  } else b.add(metal, lathe('knob', KNOB, 10), { x, y: lockY - 0.04, rx: Math.PI / 2, ...hw });
  if (kind !== 'full')
    b.add(metal, lathe('lock', [[0.017, 0], [0.017, 0.005], [0.011, 0.008], [0, 0.008]], 8), { x, y: lockY + 0.33, rx: Math.PI / 2, ...hw });
  if (letterbox) {
    const y = kind === 'full' ? 0.16 : kind === 'half' ? 0.925 : 0.87;
    b.add(metal, slab(0.27, 0.066, 0.008, 0.003), { y, z: 0.004, ...hw });
    b.add(metal, post(0.215, 0.036, 0.007), { y: y - 0.02, z: 0.011, rx: 0.1, ...hw });
  }
  // nobody polishes this one
  if (kick) b.add(metal, weathered(w - 0.05, 0.15, 0.004, { foot: 0.85, head: 0.3 }), { y: 0.02, z: 0.002, grime: 0.12, tint: metalTint || [0.62, 0.6, 0.56] });
  for (const y of [0.28, h - 0.3]) b.add(metal, rod(0.09, 0.009, 6), { x: -hand * (w / 2 - 0.002), y, z: 0.006, ...hw });
}

/** The frame around a door, standing on the ground; opening w x h, the frame's middle on z = 0. */
export const jamb = (w, h) => casing('jamb', JAMB, w, h);

/** Small window over a door, with the house number in gold leaf on the glass. */
export function transomLight(b, ctx, { w, h, y, paint, material = 'wood_painted', number = '', bars = 0, stain = null, ...place }) {
  const v = b.at(place), f = 0.035;
  v.add(material, frame('transom', JAMB.map(([a, z]) => [a * 0.7, z * 0.7]), w - 2 * f, h - 2 * f), { y: y + h / 2, tint: paint });
  glass(v, 'shop_glass', w - 2 * f, h - 2 * f, { y: y + h / 2, z: -0.012, tint: stain || undefined, grime: stain ? 0.6 : 0 });
  for (let i = 1; i <= bars; i++) v.add(material, post(0.018, h - 2 * f, 0.02), { x: -w / 2 + (w * i) / (bars + 1), y: y + f, tint: paint });
  if (number)
    ctx.signs.add(v, { width: 0.42, height: Math.min(0.2, h - 0.09), sharpness: 420, y: y + h / 2, z: -0.006 }, (g, W, H) =>
      paintLine(g, number, { face: 'clarendon', style: 'gilt', x: W / 2, y: H / 2, w: W * 0.94, h: H * 0.95, spacing: 0.05 }),
    );
}

/** Blue enamelled step plate: the sign that this door can be used. Lies on the ground, its back edge at z = 0. */
export function threshold(b, w, depth = 0.4, o = {}) {
  const v = b.at(o), blue = linear(LINK);
  v.add('metal_painted', slab(w, 0.024, depth, 0.006), { y: 0.012, z: depth / 2, tint: blue });
  // broad treads: thin ones shimmer from across the street
  for (const t of [0.25, 0.5, 0.75]) v.add('metal_painted', slab(w - 0.1, 0.006, 0.045, 0.002), { y: 0.026, z: depth * t, tint: blue, grime: 0.1 });
}
