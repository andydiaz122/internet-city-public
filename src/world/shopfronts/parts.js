// Pieces of architecture that several shopfronts share: pilasters, columns, consoles, fascias, cornices, stall risers.
import { collar, lathe, once, panelled, post, run, sawn, slab, soiled, sweep, teeth, weathered } from './kit.js';
import { cornerSign } from './layout.js';

/** The line of the building seen from above, turned around the corner if there is one; `short` of its free ends. */
function streetLine(spec, short = 0) {
  const w = spec.width / 2, d = spec.depth - short, c = cornerSign(spec);
  if (c > 0)
    return [[-w + short, 0], [w, 0], [w, -d]];
  if (c < 0)
    return [[-w, -d], [-w, 0], [w - short, 0]];
  return [[-w + short, 0], [w - short, 0]];
}

/** A moulding along the whole building, around the corner too. profile [out, up] from bottom to top. One that lies on another
 *  moulding ends a little `short` of it, or their ends would share a plane. */
export function band(b, material, name, profile, spec, { short = 0, ...o } = {}) {
  b.add(material, once('band', [name, spec.width, spec.depth, cornerSign(spec), short, profile], () => sweep(profile, streetLine(spec, short))), o);
}

/** Tooth blocks under a cornice, on every street side. */
export function dentils(b, material, spec, { y, w = 0.055, h = 0.07, d = 0.07, z = 0, pitch = 0.13, ...o }) {
  const put = (v, length) => v.add(material, teeth(length - 0.06, Math.round(length / pitch), w, h, d), { y, z, ...o });
  put(b, spec.width);
  const c = cornerSign(spec);
  if (c) put(sideView(b, spec), spec.depth);
}

/** The same batch seen from the second street: x to the right for somebody standing there, z = 0 on that wall. */
export const sideView = (b, spec) => {
  const c = cornerSign(spec) || 1;
  return b.at({ x: (c * spec.width) / 2, z: -spec.depth / 2, ry: (c * Math.PI) / 2 });
};

const PLINTH = [[0.03, 0], [0.03, 0.2], [0.022, 0.215], [0.012, 0.225], [0, 0.245]];

const CAPITAL = [[0, 0], [0.012, 0.01], [0.012, 0.03], [0.004, 0.035], [0.004, 0.085], [0.02, 0.1], [0.036, 0.125], [0.05, 0.13], [0.05, 0.165], [0, 0.165]];

/** Flat post with a base, a sunk or fluted face and a capital, standing `proj` in front of the wall and running `back` behind it. */
export function pilaster(b, { x, w, y0 = 0, y1, proj = 0.08, back = 0.6, material = 'wood_painted', paint, trim = paint, face = 'panel', grime = 0.08 }) {
  const v = b.at({ x, y: y0 }), h = y1 - y0, o = { tint: paint, grime };
  v.add(material, weathered(w - 0.02, h, back + proj - 0.018), { z: (proj - 0.018 - back) / 2, ...o });
  v.add(material, post(w + 0.012, 0.3, back + proj + 0.012), { z: (proj + 0.012 - back) / 2, ...o, grime: 0.42 });
  v.add(material, collar('pilaster-plinth', PLINTH, w - 0.018, proj), { y: 0.02, ...o, grime: 0.38 });
  const shaft = h - 0.26 - 0.17, wide = w - 0.02;
  if (face === 'flute' && wide > 0.16) {
    const n = Math.max(3, Math.round(wide / 0.06)), step = (wide - 0.05) / n;
    v.add(
      material,
      once('fluted', [wide, shaft], () =>
        panelled(
          wide,
          shaft,
          Array.from({ length: n }, (_, i) => ({ x: (i - (n - 1) / 2) * step, y: 0.07, w: step * 0.7, h: shaft - 0.14 })),
          { sink: 0.014, slope: 0.012, raise: 0, edge: 0.018 },
        ),
      ),
      { y: 0.26, z: proj, ...o },
    );
  } else
    v.add(
      material,
      soiled(
        once('panel-shaft', [wide, shaft], () => panelled(wide, shaft, [{ x: 0, y: 0.07, w: wide - 0.09, h: shaft - 0.14 }], { edge: 0.018 })),
        shaft,
        { foot: 0.32, head: 0.14 },
      ),
      { y: 0.26, z: proj, ...o },
    );
  v.add(material, collar('pilaster-capital', CAPITAL, w - 0.018, proj), { y: h - 0.17, tint: trim, grime });
}

const COLUMN = [
  [0.115, 0], [0.115, 0.05], [0.1, 0.07], [0.108, 0.1], [0.088, 0.125], [0.078, 0.16], [0.074, 0.6], [0.066, 0.86], [0.074, 0.872], [0.066, 0.884],
  [0.07, 0.905], [0.098, 0.95], [0.104, 0.962], [0.104, 1],
];

/** Round cast-iron column on a square foot, with a square block to carry the beam. Radii stay the same at any height. */
export function ironColumn(b, { x, z, y1, paint, trim = paint, thick = 1 }) {
  const foot = 0.42, head = 0.12, h = y1 - foot - head;
  const points = COLUMN.map(([r, t]) => [r * thick, t < 0.2 ? t : t > 0.85 ? h - (1 - t) * 2.4 : 0.2 + ((t - 0.2) / 0.65) * (h - 0.36 - 0.2)]);
  b.add('metal_painted', post(0.29 * thick, foot, 0.29 * thick, 0.012), { x, z, tint: paint, grime: 0.22 });
  b.add('metal_painted', lathe('iron-column', points, 12), { x, y: foot, z, tint: paint, grime: 0.08 });
  b.add('metal_painted', post(0.27 * thick, head, 0.27 * thick, 0.012), { x, y: foot + h, z, tint: trim });
}

const SCROLL = [
  [0, 0], [0.05, 0.0], [0.075, 0.025], [0.075, 0.06], [0.055, 0.085], [0.06, 0.14], [0.085, 0.24], [0.125, 0.33], [0.165, 0.39], [0.19, 0.41], [0.2, 0.44],
  [0.2, 0.5], [0, 0.5],
];

/** Carved bracket: `h` high, reaching `out` at the top, back on z = 0, bottom at y. */
export function consoleBracket(b, { x, y, z = 0, w = 0.2, h = 0.5, out = 0.2, material = 'wood_painted', paint, trim = paint, grime = 0.05 }) {
  const shape = (inset) =>
    once('console', [w, h, out, inset], () => sawn(SCROLL.map(([o, u]) => [Math.max(0, (o / 0.2) * out - inset), (u / 0.5) * h]), w - inset * 5));
  const v = b.at({ x, y, z, ry: -Math.PI / 2 });
  v.add(material, shape(0.008), { tint: paint, grime });
  v.add(
    material,
    once('console-rib', [w, h, out], () => sawn(SCROLL.map(([o, u]) => [(o / 0.2) * out + 0.006, (u / 0.5) * h * 0.985]), w * 0.3)),
    { tint: trim, grime },
  );
  b.add(material, slab(w + 0.05, 0.04, out + 0.05, 0.008), { x, y: y + h + 0.02, z: z + (out + 0.05) / 2, tint: paint, grime });
}

const SILL = [[0, 0], [0.03, 0.006], [0.036, 0.024], [0.052, 0.03], [0.056, 0.05], [0.05, 0.062], [0, 0.07]];

/** The wall under a shop window: panelled board, foot and a rounded sill. Its face stands at z, the window opening begins at y1. */
export function stallRiser(
  b,
  {
    x,
    w,
    y1,
    z = -0.04,
    back = 0.35,
    material = 'wood_painted',
    paint,
    trim = paint,
    panels = Math.max(1, Math.round(w / 0.75)),
    foot = 0.13,
    footMaterial = 'granite',
    footTint,
    vent = false,
    grime = 0.1,
  },
) {
  const v = b.at({ x, z }), h = y1 - 0.07 - foot;
  v.add(footMaterial, post(w, foot, back + 0.02), { z: 0.02 / 2 - back / 2, tint: footTint, grime: 0.5 });
  const step = (w - 0.06) / panels;
  const board = once('riser', [w, h, panels], () =>
    panelled(w, h, Array.from({ length: panels }, (_, i) => ({ x: (i - (panels - 1) / 2) * step, y: 0.055, w: step - 0.075, h: h - 0.11 })), { edge: 0.02 }),
  );
  v.add(material, soiled(board, h, { foot: 0.4, head: 0.22 }), { y: foot, tint: paint, grime: Math.max(0.1, grime * 0.6) });
  v.add(material, post(w, h, back - 0.02), { y: foot, z: -0.02 - (back - 0.02) / 2, tint: paint });
  if (vent) v.add('iron', slab(0.3, 0.1, 0.012, 0.003), { x: (step * (panels - 1)) / 2, y: foot + h / 2, z: 0.006 });
  v.add(material, run('riser-sill', SILL, w), { y: y1 - 0.07, tint: trim, grime: 0.12 });
  v.add(material, slab(w, 0.012, back), { y: y1 - 0.006, z: -back / 2, tint: trim, grime: 0.1 });
}

const CORNICES = {
  // [out, up], from the top of the fascia (0) to the wall above (1); up is a share of the room there is
  timber: [
    [0, 0], [0.03, 0.03], [0.045, 0.12], [0.03, 0.14], [0.03, 0.36], [0.075, 0.4], [0.11, 0.52], [0.24, 0.53], [0.24, 0.66], [0.255, 0.68], [0.3, 0.82],
    [0.3, 0.87], [0, 1],
  ],
  iron: [
    [0, 0], [0.035, 0.02], [0.035, 0.1], [0.05, 0.12], [0.05, 0.36], [0.2, 0.42], [0.22, 0.46], [0.22, 0.6], [0.26, 0.64], [0.33, 0.84], [0.33, 0.9], [0, 1],
  ],
  stone: [[0, 0], [0.05, 0.02], [0.07, 0.14], [0.07, 0.22], [0.16, 0.36], [0.27, 0.4], [0.27, 0.62], [0.29, 0.64], [0.34, 0.84], [0.34, 0.92], [0.02, 1]],
  band: [[0, 0], [0.05, 0.04], [0.05, 0.8], [0.03, 0.86], [0, 1]],
  steel: [[0, 0], [0.06, 0], [0.06, 1], [0, 1]],
  deco: [
    [0, 0], [0.09, 0.02], [0.09, 0.28], [0.06, 0.3], [0.06, 0.36], [0.075, 0.38], [0.075, 0.62], [0.045, 0.64], [0.045, 0.7], [0.06, 0.72], [0.06, 0.96],
    [0, 1],
  ],
};

export function cornice(b, spec, kind, y0, y1, { material = 'wood_painted', paint, grime = 0.1, lead = true } = {}) {
  const profile = CORNICES[kind].map(([o, t]) => [o, t * (y1 - y0)]);
  band(b, material, 'cornice-' + kind, profile, spec, { y: y0, tint: paint, grime });
  if (!lead) return;
  // Sheet lead over the top keeps the rain out; it is also where the soot lies.
  const [out, up] = profile.at(-2);
  band(
    b,
    'stone_trim',
    'lead-' + kind,
    [[out + 0.004, up - 0.035], [out + 0.007, up + 0.002], [0.0, y1 - y0 + 0.004]],
    spec,
    { y: y0, short: 0.004, tint: [0.32, 0.33, 0.35], grime: 0.35 },
  );
}
