// Wild vine on a wall that has windows. Its shoots follow lines drawn by hand and its leaves keep clear of the openings, as they do where somebody
// cuts them back once a year. In autumn the sun turns them red from the top down.
import { linear, mixTint } from '../../geometry/colour.js';
import { random } from '../../geometry/random.js';
import { tube } from '../../geometry/shapes.js';
import { Cards, below, v3 } from '../../world/trees/cards.js';

const RED = ['#7c2622', '#8e3520', '#64202a', '#9c4a28', '#6c2a24'].map(linear), LATE = ['#6c7236', '#96803a', '#b87a30'].map(linear), RIM = ['#b85a28', '#c4782e', '#a03c22'].map(linear), BARK = linear('#6a5642'), CELL = 0.15;

/** How far (x, y) is from an opening {x, y, w, h, rise}: less than nothing inside it. The part above h - rise is round. */
function gapTo({ x: cx, y: y0, w, h, rise = 0 }, x, y) {
  const dx = Math.abs(x - cx), round = y0 + h - rise;
  if (rise && y > round) return Math.hypot(dx, ((y - round) * w) / 2 / rise) - w / 2;
  return Math.max(dx - w / 2, y0 - y, y - (y0 + h));
}

/** The nearest point of a line [[x, y], …]: how far it is, and how much of the line lies before it, 0..1. */
function along(line, x, y) {
  let best = { far: Infinity, t: 0 };
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1], [bx, by] = line[i], dx = bx - ax, dy = by - ay, s = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))), far = Math.hypot(x - ax - dx * s, y - ay - dy * s);
    if (far < best.far) best = { far, t: (i - 1 + s) / (line.length - 1) };
  }
  return best;
}

/** Every main shoot sends out side shoots, most of them upward; they fray its edge. */
function branched(r, shoots) {
  const side = shoots.flatMap(({ line, wide }) => {
    const more = [];
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1], [bx, by] = line[i], l = Math.hypot(bx - ax, by - ay);
      for (let s = r.range(0.1, 0.4); s < l; s += r.range(0.24, 0.5)) {
        const t = (i - 1 + s / l) / (line.length - 1), w = wide[0] + (wide[1] - wide[0]) * t, x = ax + ((bx - ax) * s) / l, y = ay + ((by - ay) * s) / l, a = Math.atan2(bx - ax, by - ay) * 0.4 + r.pick([-1, 1]) * r.range(0.5, 1.5), long = w * r.range(1.2, 2.5);
        more.push({ line: [[x, y], [x + Math.sin(a) * long * 0.55, y + Math.cos(a) * long * 0.55], [x + Math.sin(a * 0.75) * long, y + Math.cos(a * 0.75) * long]], wide: [Math.min(0.3, w * 0.6), 0.09], thin: true });
      }
    }
    return more;
  });
  return [...shoots, ...side];
}

/** shoots: [{ line: [[x, y], …], wide: [at its foot, at its tip] }], half widths in metres. openings as in raiseWall. proud(x, y): how far the
 *  stone stands out there. from, to: the ends of the wall. high: from there on it is all red. b takes the wood, fine the leaves. */
export function wildVine(b, fine, { shoots: main, openings = [], proud = () => 0, seed, high = 5, clear = 0.16, from = -Infinity, to = Infinity }) {
  const r = random(`vine ${seed}`), cards = new Cards(), p = [r() * 6, r() * 6, r() * 6], shoots = branched(r, main);
  const ragged = (x, y) => 0.72 + 0.26 * Math.sin(x * 3.1 + y * 1.7 + p[0]) + 0.2 * Math.sin(y * 4.3 - x * 2.2 + p[1]) + 0.14 * Math.sin(x * 9.1 + y * 7.3 + p[2]);
  const thick = (x, y) => shoots.reduce((most, { line, wide }) => { const { far, t } = along(line, x, y); return Math.max(most, 1 - far / Math.max(0.05, (wide[0] + (wide[1] - wide[0]) * t) * ragged(x, y))); }, 0);
  const points = shoots.flatMap(({ line }) => line), reach = Math.max(...shoots.flatMap(({ wide }) => wide)), least = (k) => Math.min(...points.map((q) => q[k])), most = (k) => Math.max(...points.map((q) => q[k]));
  for (let y = 0.05; y < most(1) + reach; y += CELL) for (let x = Math.max(from, least(0) - reach); x < Math.min(to, most(0) + reach); x += CELL) {
    const px = x + r() * CELL, py = y + r() * CELL, k = thick(px, py);
    if (k <= 0 || r.chance(0.42 - k) || openings.some((o) => gapTo(o, px, py) < clear)) continue;
    if (py < 0.5 && r.chance(0.55 - py * 0.6)) continue; // near the ground the wood shows
    const name = k > 0.34 ? 'boston' : 'bostonthin', size = r.range(0.29, 0.43), sun = Math.min(1, py / high + 0.3 * Math.sin(px * 2.1 + p[0]) * Math.sin(py * 1.3 + p[1]) + r.range(-0.15, 0.15));
    const patch = 0.5 + 0.5 * Math.sin(px * 1.9 + p[2]) * Math.sin(py * 2.3 + p[0]), red = Math.max(0, Math.min(1, sun * 2.6 - 0.15 - 0.55 * Math.max(0, patch - 0.55) * 2 + r.range(-0.2, 0.2)));
    const tint = mixTint(r.pick(LATE), k < 0.42 && r.chance(0.62) ? r.pick(RIM) : r.pick(RED), red), shade = r.range(0.62, 1.3) * (0.7 + 0.3 * Math.min(1, k * 2));
    cards.add(name, {
      at: v3(px, Math.max(py, below(name) * size + r.range(0.02, 0.14)), proud(px, py) + 0.03 + 0.09 * Math.min(1, k * 1.6) * r()), up: v3(r.range(-0.3, 0.3), 1, r.range(0.05, 0.32)), face: v3(r.range(-0.55, 0.55), r.range(0.05, 0.55), 1),
      size, tint: tint.map((v) => v * shade), free: [0.35 + 0.4 * r(), 0.75], bend: v3(r.range(-0.25, 0.25), 0.25, 1).normalize(), fold: 0.14, mirror: r.chance(0.5),
    });
  }
  fine.add('foliage', cards.build());
  for (const { line, wide, thin } of shoots) {
    if (thin && r.chance(0.6)) continue;
    const path = [];
    for (let i = 1; i < line.length; i++) { const n = Math.max(2, Math.round(Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]) / 0.3)); for (let j = i > 1 ? 1 : 0; j <= n; j++) { const t = j / n, x = line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t + r.range(-0.05, 0.05), y = line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t; path.push([x, y, proud(x, y) + 0.016]); } }
    b.add('wood_painted', tube(path, path.map((_, i) => (thin ? 0.007 : 0.026) * (1 - (0.75 * i) / path.length)), { sides: thin ? 3 : 5, caps: false }), { tint: BARK, grime: 0.3 });
  }
}
