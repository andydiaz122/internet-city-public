// What every display is made of: rounds and rings, shelves, hooks, price tickets, rows and piles of books.
import { linear } from '../../../geometry/colour.js';
import { tube } from '../../../geometry/shapes.js';
import { lathe, once, post, rod, Shape, slab } from '../kit.js';
import { paintLine } from '../lettering.js';
import { lit } from '../room.js';

export const BRASS = { tint: [0.78, 0.52, 0.17], metal: 0.9, rough: 0.28, day: 0.5 },
  IRON = { tint: [0.03, 0.03, 0.032], rough: 0.5 },
  WOOD = { picture: 'wood' },
  GLASSY = { rough: 0.08, day: 0.7 };

export const CLOTH = ['#7a2f2a', '#2f4d5a', '#c9a24a', '#5d6b3a', '#d8cbb0', '#38485e', '#a8562f', '#6a5a7a', '#3f6b5a'];

export const hex = (list, r) => linear(r.pick(list));

/** Round tin, standing; its underside is left out. */
export const cylinder = (r, h, sides = 10) => lathe('cylinder', [[r, 0], [r, h], [0, h]], sides);

const ARC = {
  3: [[0, -1], [0.87, -0.5], [0.87, 0.5], [0, 1]],
  4: [[0, -1], [0.75, -0.66], [1, 0], [0.75, 0.66], [0, 1]],
  6: [[0, -1], [0.5, -0.87], [0.87, -0.5], [1, 0], [0.87, 0.5], [0.5, 0.87], [0, 1]],
};

export const ball = (r, sides = 10) => lathe('ball', ARC[sides < 7 ? 3 : sides < 12 ? 4 : 6].map(([a, y]) => [a * r, y * r]), sides);

export const hoop = (r, thick, sides = 14, tubeSides = 4) =>
  once('hoop', [r, thick, sides, tubeSides], () =>
    tube(
      Array.from({ length: sides }, (_, i) => {
        const a = (i / sides) * Math.PI * 2;
        return [Math.cos(a) * r, Math.sin(a) * r, 0];
      }),
      thick,
      { sides: tubeSides, closed: true },
    ),
  );

/** Flat ring facing +z, for rims too thin to see their depth. */
export const rim = (r, wide, sides = 10) =>
  once('rim', [r, wide, sides], () => {
    const m = new Shape(),
      at = (i, q) => {
        const a = (i / sides) * Math.PI * 2;
        return [Math.cos(a) * q, Math.sin(a) * q, 0];
      };
    for (let i = 0; i < sides; i++)
      m.face(at(i, r - wide), at(i + 1, r - wide), at(i + 1, r + wide), at(i, r + wide), [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    return m.build();
  });

export const spread = (s, n, margin = 0.2) => Array.from({ length: n }, (_, i) => s.x0 + margin + (s.x1 - s.x0 - 2 * margin) * (n === 1 ? 0.5 : i / (n - 1)));

export const many = (s, pitch, margin = 0.2) => Math.max(1, Math.round((s.x1 - s.x0 - 2 * margin) / pitch) + 1);

export const wide = (s) => s.x1 - s.x0;

/** Shelf of glass or wood across the window at height h over the deck. */
export function shelf(s, h, z, deep, glassy = false, margin = 0.08) {
  const w = wide(s) - margin * 2, x = (s.x0 + s.x1) / 2;
  lit(s.b, slab(w, glassy ? 0.01 : 0.026, deep), { x, y: s.y + h, z, light: 0.75, ...(glassy ? { tint: [0.35, 0.45, 0.42], ...GLASSY } : WOOD) });
  for (const q of [-1, 1]) lit(s.b, post(0.02, h, 0.02), { x: x + q * (w / 2 - 0.05), y: s.y, z, light: 0.5, ...BRASS });
}

/** Board and cords for a picture w x h that hangs in the window, its middle at x, y, its paper at z. */
export function hung(s, x, y, z, w, h) {
  lit(s.b, slab(w + 0.05, h + 0.05, 0.03, 0.005), { x, y, z: z - 0.018, ...IRON, light: 0.6 });
  const top = Math.max(0.2, 3.5 - y - h / 2);
  for (const q of [-1, 1]) lit(s.b, rod(top, 0.0035, 3), { x: x + q * w * 0.4, y: y + h / 2, z: z - 0.018, ...IRON, light: 0.5 });
}

/** Handwritten price or joke card standing among the goods. */
export function ticket(s, x, y, z, lines, { w = 0.2, h = 0.13, paper = '#f6f0df', ink = '#26221d', face = 'painter', rx = -0.12, ry = 0 } = {}) {
  s.ctx.signs.add(s.b, { width: w, height: h, x, y: y + h / 2, z, rx, ry, sharpness: 420 }, (g, W, H) => {
    g.fillStyle = paper;
    g.fillRect(0, 0, W, H);
    lines.forEach((t, i) => paintLine(g, t, { face, ink, x: W / 2, y: (H * (i + 0.5)) / lines.length, w: W * 0.88, h: (H * 0.86) / lines.length, spacing: 0 }));
  });
}

export function bookRow(s, x0, x1, y, z, { h = 0.25, picture = 'spines', light = 0.78 } = {}) {
  const n = Math.max(1, Math.round((x1 - x0) / 0.95)), w = (x1 - x0) / n;
  for (let i = 0; i < n; i++)
    lit(s.b, post(w, h, 0.17), {
      x: x0 + w * (i + 0.5),
      y,
      z,
      picture: i % 2 ? 'spines2' : picture,
      key: 'row',
      fit: (u, v) => [u / w + 0.5, v / h + 0.5],
      light,
      rough: 0.6,
    });
}

export function bookPile(s, x, y, z, n, k = 1) {
  const { b, r } = s;
  let at = y;
  for (let i = 0; i < n; i++) {
    const t = r.range(0.022, 0.05) * k, w = r.range(0.17, 0.25) * k;
    lit(b, slab(w, t, w * 1.3), {
      x: x + r.range(-0.012, 0.012),
      y: at + t / 2,
      z,
      ry: Math.PI / 2 + r.range(-0.25, 0.25),
      tint: hex([...CLOTH, '#b5443a', '#e8dfc8'], r),
      light: 0.8,
      rough: 0.6,
    });
    at += t;
  }
  return at;
}
