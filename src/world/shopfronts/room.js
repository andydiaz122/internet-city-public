// What you see through the glass: a real, shallow room with a painted back wall, lit by its own lamps.
import { IcosahedronGeometry } from 'three/webgpu';
import { mixTint } from '../../geometry/colour.js';
import { uvOf, WALLS, wrap } from './atlas.js';
import { lathe, once, rod, Shape } from './kit.js';

const WHITE = [1, 1, 1];

let heading = 0;

/** Tell the lamps which way the shop faces before anything is put into its rooms. */
export function faceStreet(b) {
  const e = b.origin?.elements;
  heading = e ? Math.atan2(e[8], e[10]) : 0;
}

/** Add something that stands indoors. light: lamplight on it, 0..1; day: share of the sky's light that reaches it; glow > 0: it is a
 *  lamp itself; picture: region of the sheet, used whole through `fit` (see atlas.wrap) or as its middle colour. */
export function lit(
  b,
  geometry,
  { light = 0.7, day = 0.22, rough = 0.6, glow = 0, metal = 0, picture = 'plain', fit = null, key = '', tint = WHITE, ...place } = {},
) {
  b.add('shop_lit', wrap(geometry, picture, fit, key), { ...place, tint, grime: light, extra: { shop: [day, rough, glow || -metal, heading] } });
}

/** A flat picture w x h standing at its bottom middle, facing +z. part: [s0, t0, s1, t1] of the region. cols/rows with `shade(s, t)`
 *  let the light on it vary. */
export function card(
  b,
  picture,
  w,
  h,
  { part = [0, 0, 1, 1], cols = 1, rows = 1, shade = null, shadeKey = '', light = 0.8, tint = WHITE, day = 0.15, rough = 0.7, glow = 0, ...place } = {},
) {
  const g = once('card', [picture, w, h, part, cols, rows, shadeKey], () => {
    const m = new Shape(), [s0, t0, s1, t1] = part, n = [0, 0, 1];
    const at = (i, k) => {
      const s = i / cols, t = k / rows;
      return { p: [(s - 0.5) * w, t * h, 0], uv: uvOf(picture, s0 + (s1 - s0) * s, t0 + (t1 - t0) * t), l: shade ? shade(s, t) : 0 };
    };
    for (let i = 0; i < cols; i++)
      for (let k = 0; k < rows; k++) {
        const first = m.position.length / 3;
        for (const v of [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)]) {
          m.paint(1, 1, 1, v.l);
          m.vertex(v.p, n, v.uv);
        }
        m.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
      }
    return m.build();
  });
  b.add('shop_lit', g, { ...place, tint, grime: shade ? 0 : light, extra: { shop: [day, rough, glow, heading] } });
}

/** One sheet of glass, its middle at the origin of its place. */
export function glass(b, name, w, h, o) {
  b.add(
    name,
    once('glass', [w, h], () => {
      const m = new Shape(), x = w / 2, y = h / 2;
      m.quad([-x, -y, 0], [x, -y, 0], [x, y, 0], [-x, y, 0], [0, 0, 1], [-x, -y], [x, -y], [x, y], [-x, y]);
      return m.build();
    }),
    o,
  );
}

/** The opaque pane of a page window. `picture`: what the shop inside looks like while no website runs; down: from its middle to the floor. */
export function pagePane(b, w, h, { picture = 'gallery', light = 0.5, down = 1.9 }) {
  const [u, v] = uvOf(WALLS.includes(picture) ? picture : 'gallery', 0, 0);
  glass(b, 'page_glass', w, h, { extra: { room: [u, v, down, light] } });
}

const SHADES = {
  // pendant lamps, open end down, hanging from y = 0
  dome: [[0.16, -0.02], [0.15, 0.03], [0.1, 0.09], [0.03, 0.12], [0.02, 0.16]],
  cone: [[0.17, 0], [0.04, 0.13], [0.025, 0.19]],
};

function pendant(b, x, y, z, ceiling, { shade = 'dome', tint = [0.05, 0.08, 0.06] } = {}) {
  const globe = shade === 'globe';
  lit(b, rod(ceiling - y - 0.12, 0.006, 4), { x, y: y + 0.12, z, tint: [0.02, 0.02, 0.02], light: 0.3 });
  // A glowing ball is all outline: this one is round from every side, for the price of one with nine corners that is turned on a lathe.
  if (globe) lit(b, rod(0.04, 0.02, 5), { x, y: y + 0.112, z, tint: [0.5, 0.36, 0.16], light: 0.7, metal: 0.6 });
  lit(b, globe ? once('lamp-globe', [], () => new IcosahedronGeometry(0.12, 2)) : lathe('shade-' + shade, SHADES[shade], 12), {
    x,
    y,
    z,
    tint: globe ? [1, 0.93, 0.78] : tint,
    light: 0.6,
    glow: globe ? 1.7 : 0,
    rough: 0.35,
  });
  if (!globe)
    lit(b, once('lamp-light', [], () => lathe('lamp-light', [[0, -0.045], [0.045, -0.035], [0.06, 0.02]], 6)), { x, y, z, tint: [1, 0.9, 0.7], glow: 4 });
}

/** The room behind one front. x0..x1 inside the side walls, from z back to z - depth. `open` leaves out a side wall that is a window itself. */
export function room(
  b,
  {
    x0,
    x1,
    z = -0.4,
    depth = 3,
    ceiling = 3.62,
    picture = 'gallery',
    ground = 'boards',
    walls = [0.8, 0.74, 0.62],
    light = 0.85,
    lamps = 3,
    shade = 'dome',
    lampTint,
    lampY = 2.75,
    bare = false,
    open = null,
  },
) {
  const w = x1 - x0, x = (x0 + x1) / 2, known = WALLS.includes(picture) ? picture : 'gallery';
  // The lamps throw pools of light on the back wall; between them, under the ceiling and in the corners it stays darker.
  const under = Array.from({ length: bare ? 0 : lamps }, (_, i) => (i + 0.5) / lamps), cols = Math.max(3, Math.round(w / 0.9));
  const wall = (s, t) => {
    const pool = Math.max(...under.map((at) => Math.exp(-((((s - at) * w) / 1.1) ** 2) - ((t * ceiling - 1.85) / 1.15) ** 2)));
    return Math.min(1, light * (0.6 + 0.5 * pool) * (1 - 0.3 * Math.max(0, (t - 0.72) / 0.28)) * (1 - 0.2 * (2 * s - 1) ** 6));
  };
  card(b, known, w, ceiling, { x, z: z - depth, light, ...(!bare && { cols, rows: 5, shade: wall, shadeKey: `b${light}/${lamps}` }) });
  const part = [0, 0, Math.min(1, depth / 6.4), 1];
  // Side walls run into the dark toward the glass, the way a deep shop looks from a bright street.
  if (open !== 'left')
    card(b, known, depth, ceiling, {
      x: x0,
      z: z - depth / 2,
      ry: Math.PI / 2,
      part: [part[2], 0, 0, 1],
      cols: 3,
      shade: (s) => light * (0.72 - 0.42 * s),
      shadeKey: 'l' + light,
    });
  if (open !== 'right')
    card(b, known, depth, ceiling, { x: x1, z: z - depth / 2, ry: -Math.PI / 2, part, cols: 3, shade: (s) => light * (0.3 + 0.42 * s), shadeKey: 'r' + light });
  const tiles = Math.max(1, Math.round(w / 2.6)), step = w / tiles;
  for (let i = 0; i < tiles; i++)
    card(b, ground, step, depth, { x: x0 + step * (i + 0.5), y: 0.004, z, rx: -Math.PI / 2, light: light * 0.5, rough: 0.35, day: 0.3 });
  lit(
    b,
    once('ceiling', [w, depth], () => {
      const m = new Shape();
      m.quad([-w / 2, 0, -depth], [w / 2, 0, -depth], [w / 2, 0, 0], [-w / 2, 0, 0], [0, -1, 0], [0, 0], [1, 0], [1, 1], [0, 1]);
      return m.build();
    }),
    { x, y: ceiling, z, tint: mixTint(walls, WHITE, 0.3), light: light * 0.7, day: 0.1 },
  );
  if (!bare) for (let i = 0; i < lamps; i++) pendant(b, x0 + (w * (i + 0.5)) / lamps, lampY, z - depth * 0.42, ceiling, { shade, tint: lampTint });
}
