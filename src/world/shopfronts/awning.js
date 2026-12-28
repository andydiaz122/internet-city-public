// Canvas awnings: striped cloth that sags between its ribs, a scalloped valance with the shop's name, ends that are open or closed,
// and the iron arms that hold it.
import { linear, mixTint, scaleTint } from '../../geometry/colour.js';
import { random } from '../../geometry/random.js';
import { tube } from '../../geometry/shapes.js';
import { once, post, rod, Shape, slab, triangle } from './kit.js';
import { leaves } from './leaves.js';
import { age, paintLine } from './lettering.js';
import { lit } from './room.js';

const VALANCE = 0.22, SLOPE = 3, TONGUE = 4;

/** Cloth hangs a little between wall and front bar; t runs from 0 at the wall to 1 at the bar. */
const fall = (t, out, drop) => -drop * t - 0.055 * Math.sin(Math.PI * t) * out;

/** The cloth, hanging from a line at the origin, reaching `out` and falling `drop`. Stripe k is painted in colour 1 when k is odd.
 *  face 1 = upper side, -1 = the side you see from below. A valance with words on it is one colour all along. */
const cloth = (w, out, drop, stripes, colours, { scallop, face, plain, closed }) =>
  once('cloth', [w, out, drop, stripes, scallop ? 1 : 0, face, plain ? 1 : 0, closed ? 1 : 0, ...colours], () => {
    const m = new Shape(), step = w / stripes, l = Math.hypot(out, drop), n = [0, out / l, drop / l].map((v) => v * face);
    const at = (x, t) => [x, fall(t, out, drop), out * t];
    const flat = (a, b, c, d, normal, uv) => (face > 0 ? m.quad(a, b, c, d, normal, ...uv) : m.quad(b, a, d, c, normal, uv[1], uv[0], uv[3], uv[2]));
    for (let k = 0; k < stripes; k++) {
      const x0 = -w / 2 + k * step, x1 = x0 + step, [r, g, b] = colours[k % colours.length];
      for (let i = 0; i < SLOPE; i++) {
        const t0 = i / SLOPE, t1 = (i + 1) / SLOPE;
        m.paint(r, g, b, 0.12 + 0.22 * t0 * t0); // rain carries the dirt down to the edge
        flat(at(x0, t1), at(x1, t1), at(x1, t0), at(x0, t0), n, [[x0, t1 * l], [x1, t1 * l], [x1, t0 * l], [x0, t0 * l]]);
      }
      // Valance: hangs straight down, each stripe ending in a round tongue, slightly out of line with its neighbours.
      m.paint(...(plain ? colours[0] : [r, g, b]), 0.18);
      const lean = Math.sin(k * 2.4) * 0.012, y = -drop, z = out, f = [0, 0, face], low = scallop ? VALANCE * 0.7 : VALANCE;
      const p = (s, d) => [x0 + s * step, y - d, z + lean * (d / VALANCE) + 0.002 * face];
      flat(p(0, low), p(1, low), p(1, 0), p(0, 0), f, [[x0, 0], [x1, 0], [x1, low], [x0, low]]);
      if (scallop)
        for (let i = 0; i < TONGUE; i++) {
          const a = (i / TONGUE) * Math.PI, c = ((i + 1) / TONGUE) * Math.PI, q = (t) => p(0.5 - Math.cos(t) * 0.5, low + Math.sin(t) * VALANCE * 0.3);
          triangle(m, p(0.5, low), q(a), q(c), f, [[0, 0], [0.1, 0], [0.1, 0.1]]);
        }
    }
    // The ends. Who walks along the wall has his eyes at the height of the slope and would see nothing but the arms without them.
    m.paint(...colours[0], 0.2);
    for (const s of [-1, 1])
      for (let i = 0; i < SLOPE; i++) {
        const x = (s * w) / 2, t0 = i / SLOPE, t1 = (i + 1) / SLOPE, hem = (t) => (closed ? -drop - VALANCE * 0.6 : fall(t, out, drop) - 0.07 - 0.1 * t);
        const [a, c, d, e] = [[fall(t0, out, drop), t0], [fall(t1, out, drop), t1], [hem(t1), t1], [hem(t0), t0]].map(([y, t]) => [x, y, out * t]);
        m.face(a, c, d, e, [s * face, 0, 0], [a, c, d, e].map((q) => [q[2], q[1]]));
      }
    return m.build();
  });

/** @param o x, w: middle and width; y: height of the line it hangs from; out, drop: reach and fall; colour, stripe: hex or null for plain;
 *           glow: how much daylight comes through the cloth, 0..1; text: words on the valance; piers: where the wall behind is solid, from x */
export function awning(
  b,
  ctx,
  {
    x,
    y,
    w,
    out = 1.15,
    drop = 0.72,
    z = 0.09,
    colour,
    stripe = null,
    scallop = true,
    glow = 0.3,
    text = '',
    face = 'gill',
    ink = '#f6f0e0',
    closed = false,
    metal = [0.03, 0.03, 0.032],
    piers = [],
    seed = 'awning',
  },
) {
  const v = b.at({ x, y, z }), main = linear(colour), second = stripe ? linear(stripe) : scaleTint(main, 0.93);
  const stripes = Math.max(4, Math.round(w / (stripe ? 0.24 : 0.36)) | 1), colours = [main, second];
  v.add('fabric', cloth(w, out, drop, stripes, colours, { scallop, face: 1, plain: text, closed }), {});
  const below = colours.map((c) => mixTint(c, [1, 0.8, 0.5], 0.12));
  lit(v, cloth(w, out, drop, stripes, below, { scallop, face: -1, plain: text, closed }), { light: glow, day: 0.45, rough: 0.95 });
  // Box on the wall, front bar, folding arms.
  v.add('metal_painted', slab(w + 0.06, 0.12, 0.13, 0.03), { y: 0.03, z: -0.01, tint: metal, grime: 0.15 });
  v.add('metal_painted', rod(w, 0.014, 6), { x: -w / 2, y: -drop, z: out - 0.012, rz: -Math.PI / 2, tint: metal });
  const end = w / 2 - 0.06, middle = w > 5 ? piers.filter((p) => Math.abs(p) < end - 0.8).sort((p, q) => Math.abs(p) - Math.abs(q)).slice(0, 1) : [];
  for (const at of [-end, ...middle, end]) {
    const bend = Math.abs(at) === end ? Math.sign(at) * -0.16 : 0;
    v.add(
      'metal_painted',
      once('awning-arm', [out, drop, bend], () =>
        tube([[0, -drop - 0.34, -0.06], [bend, -drop - 0.13, out * 0.5], [0, -drop, out - 0.02]], 0.011, { sides: 5 }),
      ),
      { x: at, tint: metal },
    );
    v.add('metal_painted', post(0.05, 0.16, 0.03), { x: at, y: -drop - 0.42, z: -0.07, tint: metal });
  }
  const wind = random(seed + '-leaves'),
    spots = Array.from({ length: wind.int(1, 3) + Math.round(w) }, () => {
      const t = wind.range(0.2, 0.96),
        k = Math.floor(t * SLOPE) / SLOPE,
        y0 = fall(k, out, drop),
        y1 = fall(k + 1 / SLOPE, out, drop); // on the flat piece of cloth it lies on, not on the curve
      return { x: wind.range(-w / 2 + 0.1, w / 2 - 0.1), y: y0 + (y1 - y0) * (t - k) * SLOPE, z: out * t, slope: Math.atan2(y0 - y1, out / SLOPE) };
    });
  leaves(v, wind, spots);
  if (!text) return;
  ctx.signs.add(v, { width: Math.min(w * 0.94, 5.6), height: VALANCE * 0.68, y: -drop - VALANCE * 0.35, z: out + 0.016, sharpness: 210 }, (g, W, H) => {
    paintLine(g, text, { face, ink, x: W / 2, y: H * 0.52, w: W * 0.97, h: H * 0.94, spacing: 0.1 });
    age(g, W, H, 0.4, seed);
  });
}
