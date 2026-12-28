// What a roller door is made of: slats with grooves between them, rust that climbs from the paving, and the number of the port.
// The number is paint, not a picture: it lies on the bulge of every slat and stops at the groove, as it does when somebody holds a
// stencil against a door that is not flat. All of it is one shape in one material, for a door that moves is a mesh of its own.
import { Batch, mergeParts } from '../geometry/batch.js';
import { linear, mixTint, scaleTint } from '../geometry/colour.js';
import { random } from '../geometry/random.js';
import { Shape, slab } from './shopfronts/kit.js';
import { DESIGNS } from './shopfronts/layout.js';

const SLAT = 0.1, SILL = DESIGNS.arch.sill - 0.02; // the arch of a garage has a low wall, and its door comes down behind that
const CURVE = [[0, 0], [0.013, 0.014], [0.02, 0.05], [0.013, 0.086], [0, 0.1]]; // out, up: one slat from groove to groove
const NORMALS = CURVE.map((_, i) => {
  const [a, b] = [CURVE[Math.max(0, i - 1)], CURVE[Math.min(CURVE.length - 1, i + 1)]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [0, -(b[0] - a[0]) / l, (b[1] - a[1]) / l];
});
const COATS = ['#8d938f', '#6f8078', '#a39a86', '#66788a', '#96805a', '#7b6a66'], RUST = linear('#6e3517'), COLUMN = 0.17;
const NUMBERS = ['#ece6d6', '#e2b33a', '#ece6d6', '#1f1e1c'];

const HALF = 0.3, STROKE = 0.17, CUT = 0.13, BRIDGE = 0.028; // of a digit one unit tall
const lerp = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));

/** A ring with cut corners between two heights, at height t: how far its paint reaches out, and how wide its hole is there. */
const ring = (t, lo, hi) => {
  const edge = Math.max(0, Math.min(t - lo, hi - t)), deep = edge - STROKE;
  return [HALF - Math.max(0, CUT - edge), deep <= 0 ? 0 : HALF - STROKE - Math.max(0, CUT / 2 - deep)];
};
const whole = ([out, hole]) => (hole ? [[-out, -hole], [hole, out]] : [[-out, -BRIDGE], [BRIDGE, out]]); // a stencil needs its bridges
const right = ([out, hole]) => [hole || -0.06, out];
const hook = (t) => t < STROKE + 0.09 || t > 1 - STROKE - 0.09;
const slant = (t, t0, x0, t1, x1, w = 0.105) => { const x = lerp(x0, x1, (t - t0) / (t1 - t0)); return [x - w, x + w]; };

/** Where the paint of a digit lies at height t, from 0 at its foot to 1 at its head: pairs of x. */
export const DIGITS = {
  0: (t) => whole(ring(t, 0, 1)),
  1: (t) => (t < 0.14 ? [[-0.24, 0.24]] : [[t > 0.74 ? -0.24 + Math.max(0, t - 0.84) : -0.085, 0.085]]),
  2: (t) => (t <= STROKE ? [[-HALF, HALF]] : t < 0.52 ? [slant(t, STROKE, -0.18, 0.52, 0.17)] : hook(t) ? whole(ring(t, 0.42, 1)) : [right(ring(t, 0.42, 1))]),
  3: (t) => { const at = t < 0.5 ? ring(t, 0, 0.54) : ring(t, 0.46, 1); return hook(t) ? whole(at) : [right(at)]; },
  4: (t) => (t < 0.2 ? [[0.04, 0.21]] : t < 0.36 ? [[-HALF, HALF]] : t < 0.66 ? [slant(t, 0.36, -0.19, 1, 0.1), [0.04, 0.21]] : [[slant(t, 0.36, -0.19, 1, 0.1)[0], 0.21]]),
  5: (t) => (t > 1 - STROKE ? [[-HALF, HALF]] : t > 0.6 ? [[-HALF, -HALF + STROKE]] : t > 0.6 - STROKE ? [[-HALF, ring(t, 0, 0.6)[0]]] : hook(t) ? whole(ring(t, 0, 0.6)) : [right(ring(t, 0, 0.6))]),
  6: (t) => {
    if (t < 0.4) return whole(ring(t, 0, 0.58));
    if (t < 0.58) return [[-HALF, ring(t, 0, 0.58)[0]]];
    return hook(t) ? whole(ring(t, 0, 1)) : [[-ring(t, 0, 1)[0], -ring(t, 0, 1)[1]]];
  },
  7: (t) => (t > 1 - STROKE ? [[-HALF, HALF]] : [slant(t, 0, -0.09, 1 - STROKE, 0.19)]),
  8: (t) => whole(t < 0.5 ? ring(t, 0, 0.54) : ring(t, 0.46, 1)),
  9: (t) => DIGITS[6](1 - t).map(([a, b]) => [-b, -a]).reverse(),
};

/** @returns {BufferGeometry} a door `width` x `height` with its middle in the origin, front toward +z, for the material `metal_painted`
 *  @param {string} text its last number is painted on it */
export function rollerDoor({ width, height, text = '', seed = text }) {
  const r = random(`${seed}-door`), tall = height - SILL, n = Math.round(tall / SLAT), step = tall / n, x = width / 2, foot = SILL - height / 2;
  const coat = scaleTint(linear(r.pick(COATS)), r.range(0.85, 1.05)), columns = Math.round(width / COLUMN), climbs = Array.from({ length: columns + 1 }, () => 0.08 + 0.42 * r() ** 2);
  const faded = Array.from({ length: n }, () => r.range(0.93, 1.05)); // no two slats have had the same sun
  const m = new Shape();
  const tone = (i, column, up) => {
    const rust = column === null ? 0 : Math.min(1, Math.max(0, (climbs[column] + 0.06 * Math.sin(column * 2.7 + i * 1.9) - up) / 0.16)) * 0.85;
    return [...mixTint(scaleTint(coat, faded[i]), RUST, rust).slice(0, 3), 0.16 + 0.24 * Math.max(0, 1 - up / 1.2)];
  };
  const patch = (corners, tones, uv) => {
    const k = m.position.length / 3;
    corners.forEach(([px, py, pz, normal], c) => { m.paint(...tones[c]); m.vertex([px, py, pz], normal, uv ? uv[c] : [px, py]); });
    m.index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  const onSlat = (i, k, px, lift = 0) => [px, foot + (i + CURVE[k][1] / SLAT) * step, CURVE[k][0] + lift, NORMALS[k]];
  for (let i = 0; i < n; i++) {
    const low = i * step < 0.75, cols = low ? columns : 1;
    for (let c = 0; c < cols; c++)
      for (let k = 0; k < CURVE.length - 1; k++) {
        const xa = -x + (width * c) / cols, xb = -x + (width * (c + 1)) / cols, ya = (i + CURVE[k][1] / SLAT) * step, yb = (i + CURVE[k + 1][1] / SLAT) * step;
        patch([onSlat(i, k, xa), onSlat(i, k, xb), onSlat(i, k + 1, xb), onSlat(i, k + 1, xa)], [[c, ya], [c + 1, ya], [c + 1, yb], [c, yb]].map(([at, up]) => tone(i, low ? at : null, up)));
      }
  }

  const digits = (String(text).match(/\d+/g)?.at(-1) ?? '').split(''), size = Math.min(1.15, (width - 0.6) / (digits.length * 0.74)), ink = linear(r.pick(NUMBERS));
  const y0 = tall * 0.54 - size / 2; // above the foot
  digits.forEach((digit, d) => {
    const middle = (d - (digits.length - 1) / 2) * 0.74 * size;
    for (let i = Math.floor(y0 / step); i * step < y0 + size; i++)
      for (let k = 1; k < CURVE.length - 2; k++) {
        const at = [k, k + 1].map((q) => ((i + CURVE[q][1] / SLAT) * step - y0) / size);
        if (at[0] < 0 || at[1] > 1) continue;
        let [a, b] = at.map(DIGITS[digit]);
        if (a.length !== b.length) a = b = DIGITS[digit]((at[0] + at[1]) / 2);
        const worn = mixTint(ink, coat, r.range(0, 0.22) + (r.chance(0.1) ? 0.3 : 0)).slice(0, 3), t = [...worn, 0.12];
        a.forEach(([p, q], j) => {
          const [u, v] = b[j];
          patch([onSlat(i, k, middle + p * size, 0.004), onSlat(i, k, middle + q * size, 0.004), onSlat(i, k + 1, middle + v * size, 0.004), onSlat(i, k + 1, middle + u * size, 0.004)], [t, t, t, t]);
        });
      }
  });

  const b = new Batch(), dark = scaleTint(coat, 0.55);
  b.add('metal_painted', m.build(), {});
  b.add('metal_painted', slab(width, tall, 0.02), { y: SILL / 2, z: -0.012, tint: dark, grime: 0.4 }); // the back, and what throws the shadow
  b.add('metal_painted', slab(width, 0.1, 0.05, 0.008), { y: foot + 0.05, z: 0.008, tint: mixTint(dark, RUST, 0.55), grime: 0.5 });
  for (const q of [-1, 1]) {
    b.add('metal_painted', slab(0.16, 0.022, 0.02, 0.006), { x: q * width * 0.3, y: foot + 0.32, z: 0.06, tint: linear('#2a2826'), grime: 0.2 });
    for (const p of [-1, 1]) b.add('metal_painted', slab(0.022, 0.03, 0.05, 0.004), { x: q * width * 0.3 + p * 0.07, y: foot + 0.32, z: 0.035, tint: linear('#2a2826'), grime: 0.2 });
  }
  b.add('metal_painted', slab(0.09, 0.12, 0.03, 0.01), { y: foot + 0.34, z: 0.03, tint: linear('#4a4742'), grime: 0.2 });
  return mergeParts(b.parts.get('metal_painted'));
}
