// A cat asleep on a bench, head on its paws, tail wrapped round it. It lies along x with its face toward the street (+z).
import { linear } from '../../geometry/colour.js';
import { Mesher } from '../../geometry/shapes.js';
import { Prefab, remember } from './prefab.js';
import { curve, lerp, pillow, sheet, smooth, spline, spread, swell } from './sheet.js';

const COATS = {
  ginger: { base: '#a9632a', stripe: '#6f3a15', pale: '#d9bd92' },
  grey: { base: '#6d675e', stripe: '#35322e', pale: '#b3aa9a' },
  tuxedo: { base: '#23211f', stripe: '#1a1817', pale: '#ddd6c8' },
};

const TOP = curve([[0, 0.028], [0.05, 0.072], [0.18, 0.118], [0.34, 0.134], [0.52, 0.129], [0.7, 0.127], [0.86, 0.118], [1, 0.085]]);
const HALF = curve([[0, 0.02], [0.05, 0.062], [0.18, 0.103], [0.34, 0.116], [0.52, 0.107], [0.7, 0.096], [0.86, 0.078], [1, 0.045]]);
// Rows along the trunk, close enough to carry a stripe each.
const ROWS = [0, 0.025, 0.08, 0.16, 0.24, 0.31, 0.39, 0.46, 0.54, 0.61, 0.69, 0.77, 0.86, 1];

function build(p, { base, stripe, pale }) {
  const fur = (t, a, k = 1) => {
    const band = smooth(0.1, 0.6, Math.sin(t * 42 + Math.sin(a) * 0.9)) * smooth(-0.75, -0.1, Math.sin(a)) * k,
      belly = smooth(-0.5, -0.9, Math.sin(a));
    return [...base.map((v, i) => lerp(lerp(v, stripe[i], band), pale[i], belly * 0.7)), 0];
  };
  const soft = (g, place, tint = base) => p.add('fur', g, { ...place, tint });

  // Trunk from rump to neck, flat below where it lies on the slats.
  p.add('fur', sheet((a, t) => {
    const h = TOP(t), s = Math.sin(a);
    return [lerp(-0.2, 0.13, t), h * (0.5 + 0.5 * swell(s, 0.85)), -0.015 - 0.035 * Math.sin(t * Math.PI) + HALF(t) * Math.cos(a)];
  }, spread(-Math.PI * 0.62, Math.PI * 1.62, 12), ROWS, { colour: (a, t) => fur(t, a), flip: true }));
  // Folded hind leg with its paw, shoulder, two front paws under the chin.
  soft(pillow(0.17, 0.108, 0.1, { e: 1, around: 12 }), { x: -0.1, y: 0.052, z: 0.058, rz: 0.22 });
  soft(pillow(0.085, 0.036, 0.044, { e: 1, around: 8 }), { x: -0.035, y: 0.018, z: 0.1, ry: 0.15 }, pale);
  soft(pillow(0.13, 0.1, 0.1, { e: 1, around: 10 }), { x: 0.075, y: 0.05, z: 0.034, rz: -0.25 });
  for (const [z, ry] of [[0.088, -0.2], [0.034, 0.05]]) soft(pillow(0.13, 0.04, 0.046, { e: 1, around: 8 }), { x: 0.188, y: 0.019, z, ry }, pale);

  const tail = spline([[-0.185, 0.045, -0.04], [-0.222, 0.026, 0.03], [-0.175, 0.02, 0.105], [-0.08, 0.019, 0.142], [0.02, 0.018, 0.14],
    [0.085, 0.016, 0.115]]);
  const thick = curve([[0, 0.02], [3, 0.017], [4.6, 0.015], [5, 0.004]]);
  p.add('fur', sheet((a, t) => {
    const [x, y, z] = tail(t), [x1, , z1] = tail(Math.min(5, t + 0.05)), [x0, , z0] = tail(Math.max(0, t - 0.05)),
      l = Math.hypot(x1 - x0, z1 - z0) || 1, r = thick(t);
    return [x + ((z1 - z0) / l) * Math.cos(a) * r, y + Math.sin(a) * r, z - ((x1 - x0) / l) * Math.cos(a) * r];
  }, spread(0, Math.PI * 2, 7), [0, 0.7, 1.4, 2.1, 2.8, 3.5, 4.2, 4.7, 5], { colour: (a, t) => (t > 4.3 ? [...stripe, 0] : fur(t * 0.16, 1.2)) }));

  // Head: tilted a little, eyes shut; pale muzzle, stripes on the forehead.
  const face = (u, v) => {
    if (Math.abs(u) < 1.0 && v < -0.05) return [...pale, 0];
    return Math.abs(u) < 0.9 && v > 0.3 ? fur(0.5 + u * 0.32, 1.4) : [...base, 0];
  };
  const head = p.at({ x: 0.176, y: 0.078, z: 0.045, ry: 0.42, rz: -0.12, rx: 0.12, s: 1.24 });
  head.add('fur', sheet((u, v) => {
    const c = Math.cos(v), cheeks = 1 + 0.12 * Math.max(0, -Math.sin(v)) * Math.abs(Math.sin(u));
    return [0.051 * Math.sin(u) * c * cheeks, 0.042 * Math.sin(v), 0.046 * Math.cos(u) * c];
  }, spread(-Math.PI, Math.PI, 12), spread(-Math.PI / 2, Math.PI / 2, 6), { colour: face }));
  const muzzle = pale.map((v, i) => lerp(v, base[i], 0.45));
  for (const s of [-1, 1]) head.add('fur', pillow(0.027, 0.017, 0.022, { e: 1, around: 8 }), { x: s * 0.0075, y: -0.0125, z: 0.0405, tint: muzzle });
  head.add('rubber', pillow(0.009, 0.006, 0.006, { e: 0.8, around: 5, plain: true }), { y: -0.0045, z: 0.0495, tint: linear('#6b4038') });
  for (const s of [-1, 1]) {
    const ear = new Mesher(), [a, b, c, d] = [[-0.017, 0, 0.004], [0.017, 0, 0.004], [0, 0.038, -0.002], [0, 0, -0.012]];
    ear.quad(a, b, c, c, [0, 0.1, 1], [0, 0], [0.03, 0], [0.015, 0.03], [0.015, 0.03]);
    ear.quad(b, d, c, c, [0.7, 0.2, -0.7], [0, 0], [0.03, 0], [0.015, 0.03], [0.015, 0.03]);
    ear.quad(d, a, c, c, [-0.7, 0.2, -0.7], [0, 0], [0.03, 0], [0.015, 0.03], [0.015, 0.03]);
    head.add('fur', ear.build(), { x: s * 0.03, y: 0.026, z: 0.004, rz: -s * 0.32, ry: s * 0.25, tint: base });
    // A closed eye is one dark curved line.
    const lid = spread(-1, 1, 4).map((t) => {
      const x = s * 0.0215 + t * 0.0095, y = 0.007 - 0.0035 * (1 - t * t), u = Math.asin(x / 0.05),
        z = 0.046 * Math.cos(u) * Math.cos(Math.asin(y / 0.042));
      return [x, y, z + 0.0012];
    });
    const slit = (t, v) => {
      const i = Math.min(3, Math.floor(t)), [x, y, z] = lid[i].map((from, k) => lerp(from, lid[i + 1][k], t - i));
      return [x, y + v * 0.0013, z];
    };
    head.add('rubber', sheet(slit, [0, 1, 2, 3, 4], [-1, 1]), { tint: linear('#15120f') });
  }
}

/** Asleep, not interested. */
export function sleepingCat(b, ctx, rng, place) {
  const name = place.coat || rng.pick(Object.keys(COATS)), coat = Object.fromEntries(Object.entries(COATS[name]).map(([k, v]) => [k, linear(v)]));
  remember(ctx, `cat ${name}`, () => new Prefab((p) => build(p, coat))).place(b, place);
}
