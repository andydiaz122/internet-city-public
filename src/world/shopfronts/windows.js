// Shop windows: a deep frame, slim bars and glass. One of them per site is the page window: its pane is where the website runs.
import { mixTint } from '../../geometry/colour.js';
import { archPath, frame, once, post, Shape, slab, sweep } from './kit.js';
import { glass, lit, pagePane } from './room.js';

/** Frame profiles for a frame `f` wide: [away from the glass, toward the street] from the outer edge in to the glass, and a hair behind it. */
const FRAMES = {
  timber: (f) => [[f, -0.04], [f, 0.05], [f * 0.8, 0.058], [f * 0.62, 0.044], [f * 0.45, 0.044], [f * 0.3, 0.03], [0, 0.004], [0, -0.008]],
  steel: (f) => [[f, -0.04], [f, 0.045], [0, 0.045], [0, -0.008]],
  bronze: (f) => [[f, -0.04], [f, 0.055], [f * 0.7, 0.07], [f * 0.5, 0.05], [f * 0.25, 0.05], [0, 0.02], [0, -0.008]],
};

const frameAround = (kind, w, h, f) => frame('window-' + kind + Math.round(f * 1000), FRAMES[kind](f), w, h);

/** Lining of a deep window opening w x h (its middle at the origin), from z = 0 back to -depth. Lamps hidden behind the head wash it with light,
 *  strongest at the top; the vertex colours carry that. */
const lining = (w, h, depth, light) =>
  once('lining', [w, h, depth, light], () => {
    const m = new Shape(), x = w / 2, y = h / 2, d = -depth, rows = 4;
    const strip = (a, b, c, e, n, la, lb, lc, le) => {
      const i = m.position.length / 3;
      for (const [p, l] of [[a, la], [b, lb], [c, lc], [e, le]]) {
        m.paint(1, 1, 1, Math.min(1, l * light));
        m.vertex(p, n, [0, 0]);
      }
      m.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
    };
    const fall = (t) => 0.16 + 0.84 * t ** 2.2; // t: 0 at the sill, 1 under the lamps
    for (let k = 0; k < rows; k++) {
      const t0 = k / rows, t1 = (k + 1) / rows, y0 = -y + h * t0, y1 = -y + h * t1, a = fall(t0), b = fall(t1);
      strip([-x, y0, 0], [-x, y0, d], [-x, y1, d], [-x, y1, 0], [1, 0, 0], a * 0.6, a, b, b * 0.6);
      strip([x, y0, d], [x, y0, 0], [x, y1, 0], [x, y1, d], [-1, 0, 0], a, a * 0.6, b * 0.6, b);
    }
    strip([-x, y, d], [x, y, d], [x, y, 0], [-x, y, 0], [0, -1, 0], 1, 1, 0.75, 0.75);
    strip([-x, -y, 0], [x, -y, 0], [x, -y, d], [-x, -y, d], [0, 1, 0], 0.1, 0.1, 0.28, 0.28);
    return m.build();
  });

/** @returns nothing in front of the pane is ever closer than its frame. `page` = { x, y, w, h, z } from the layout; `f` = frame width */
export function pageWindow(
  b,
  page,
  { f, kind = 'timber', material = 'wood_painted', paint, wash = paint, depth = -page.z, light = 0.9, picture, down = page.y, inside = 0.5 },
) {
  const v = b.at({ x: page.x, y: page.y, z: page.z });
  pagePane(v, page.w, page.h, { picture, down, light: inside });
  v.add(material, frameAround(kind, page.w, page.h, f), { tint: paint, grime: 0.05 });
  v.add('wood_painted', slab(page.w + 2 * f, page.h + 2 * f, 0.03), { z: -0.06, tint: [0.02, 0.02, 0.02] });
  const W = page.w + 2 * f - 0.02, H = page.h + 2 * f - 0.02; // a finger's breadth inside the opening, clear of its sides
  if (depth > 0.06) {
    lit(v, lining(W, H, depth - 0.045, light), { z: depth, tint: mixTint(wash, [0.9, 0.75, 0.55], 0.35), light: 0, day: 0.6, rough: 0.5 });
    lit(v, slab(W - 0.08, 0.012, 0.022), { y: H / 2 - 0.007, z: depth - 0.03, tint: [1, 0.88, 0.66], glow: 3.2 });
  }
}

/** A display window with its lower edge at y0 and its head at y1, w wide, its glass at z.
 *  cols: number of panes; transom: height of a row of small panes on top (0 = none), split into `small` lights; stain: colour of those. */
export function shopWindow(
  b,
  r,
  {
    x,
    w,
    y0,
    y1,
    z,
    f,
    kind = 'timber',
    material = 'wood_painted',
    paint,
    cols = 1,
    transom = 0,
    small = cols * 2,
    stain = null,
    rows = 1,
    bar = 0.04,
    name = 'shop_glass',
  },
) {
  const v = b.at({ x, y: y0, z }), W = w - 2 * f, H = y1 - y0 - 2 * f, o = { tint: paint, grime: 0.08 };
  v.add(material, frameAround(kind, W, H, f), { y: f + H / 2, ...o });
  const top = f + H, split = transom ? top - transom : top, deep = 0.06;
  const pane = (cx, cy, pw, ph, extra = {}) =>
    glass(v, name, pw, ph, { x: cx, y: cy, z: -0.004, rx: r.range(-0.0035, 0.0035), ry: r.range(-0.0045, 0.0045), ...extra });
  if (transom) v.add(material, slab(W, bar * 1.5, deep + 0.02, 0.01), { y: split, z: 0.012, ...o });
  const grid = (n, y, h, extra) => {
    const step = W / n;
    for (let i = 0; i < n; i++) pane(-W / 2 + step * (i + 0.5), y + h / 2, step, h, extra);
    for (let i = 1; i < n; i++) v.add(material, post(bar, h, deep, step > 0.5 ? 0.008 : 0), { x: -W / 2 + step * i, y, z: 0.01, ...o });
  };
  const low = split - f;
  for (let k = 0; k < rows; k++) grid(cols, f + (low * k) / rows, low / rows);
  for (let k = 1; k < rows; k++) v.add(material, slab(W, bar, deep, 0.008), { y: f + (low * k) / rows, z: 0.01, ...o });
  if (transom) grid(small, split, transom, stain ? { tint: stain, grime: 0.45 } : {});
}

/** Fills the part of an arched opening above a straight window head: a fan of glass or a painted board. w: clear width, the arch springs at 0. */
export function archLight(b, { x, y, z, w, rise, f, material = 'wood_painted', paint, board = null, spokes = 3 }) {
  const v = b.at({ x, y, z }), path = archPath(w - 2 * f, f, rise - f, { steps: 12 });
  const shape = once('arch-light', [w, rise, f], () => {
    const m = new Shape();
    m.fan([...path].reverse());
    return m.build();
  });
  if (board) v.add('wood_painted', shape, { tint: board, z: 0.005, grime: 0.08 });
  else v.add('shop_glass', shape, {});
  v.add(
    material,
    once('arch-frame', [w, rise, f], () => sweep([[f, -0.04], [f, 0.05], [f * 0.5, 0.055], [0, 0.01]], path, { on: 'wall', round: true })),
    { tint: paint },
  );
  v.add(material, slab(w - 0.02, f * 1.1, 0.09, 0.01), { y: f * 0.45, z: 0.01, tint: paint });
  if (!board)
    for (let i = 1; i <= spokes; i++) {
      const t = i / (spokes + 1), bx = (t - 0.5) * (w - 2 * f), at = path[Math.round(t * 12)];
      v.add(material, post(0.026, at[1] - f, 0.04), { x: bx, y: f, z: 0.01, tint: paint });
    }
}
