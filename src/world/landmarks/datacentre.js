// What .com runs towards: the computer all of it runs on, as large as a house. It has the proportions of a rack, twenty inches wide and as high as a man,
// at a scale of about fifty to one, and what is screwed into it is what one finds in such a rack.
// Frame: x to the right for somebody who comes along .com, y up, z towards them; z = 0 is the front of the posts.
import { linear, scaleTint } from '../../geometry/colour.js';
import { WALL } from '../../materials/recipes/skyline.js';
import { ARMS, SQUARE } from '../plan.js';
import { inShade } from '../skyline/far.js';

const PAST = 150; // metres from the end of the street
const WIDE = 34, DEEP = 24, U = 3.2, POST = 2.1, REACH = 1.7; // the posts stand this much in front of what hangs between them
export const FOOTPRINT = [SQUARE.half + ARMS.com.length + PAST, -WIDE / 2, SQUARE.half + ARMS.com.length + PAST + DEEP, WIDE / 2];
const APART = 0.16; // plates that lie on each other: any closer, and from 260 metres away they flicker into each other
const W = WIDE / 2, IN = W - POST, SLANT = 1.186; // the sun moves this much down the front, and one to the left, for each metre outwards

const BLACK = linear('#1d1f22'), COAL = linear('#2b2e32'), STEEL = linear('#63686d'), SILVER = linear('#a3a7a8'), PUTTY = linear('#b9ac8a'), RED = linear('#b02a20');
const trays = (across, rows, u, seed) => [WALL.trays, (u * U - 0.24) / rows, (2 * IN) / across, seed];
/** What hangs in the rack from the top down: [units high, metres it stands out, colour, the pattern on it]. Below the last one are the roofs of the next street. */
const HANGS = [
  [1, 0.5, COAL, [WALL.plain, 1, 1, 0]], // the name plate
  [1, 0.95, STEEL, [WALL.holes, 1.48, (2 * IN) / 24, 0.31], 'patch'],
  [2, 0.35, SILVER, trays(22, 1, 2, 0.12)],
  [1, 0.8, STEEL, trays(8, 1, 1, 0.77)],
  [4, 1.25, SILVER, trays(4, 4, 4, 0.43)],
  [1, 0.1, BLACK, [WALL.holes, 0.74, 0.74, 0]],
  [1, 0.95, COAL, [WALL.holes, 1.48, (2 * IN) / 24, 0.63], 'patch'],
  [2, 0.4, PUTTY, trays(22, 1, 2, 0.58)],
  [1, 0.75, STEEL, trays(6, 1, 1, 0.21)],
  [1, 0.6, SILVER, trays(8, 1, 1, 0.86)],
  [2, 0.3, COAL, [WALL.plain, 1, 1, 0], 'fans'],
  [4, 1.25, STEEL, trays(4, 4, 4, 0.94)],
  [2, 0.4, SILVER, trays(22, 1, 2, 0.35)],
  [1, 0.95, STEEL, [WALL.holes, 1.48, (2 * IN) / 24, 0.18], 'patch'],
  [1, 0.7, PUTTY, trays(8, 1, 1, 0.66)],
  [3, 1, STEEL, trays(10, 1, 3, 0.5)],
];
const HIGH = 34 * U;

/** @param far collects the walls, see skyline/far.js */
export function raiseDatacentre(far) {
  const [front, , back] = FOOTPRINT, place = ([x, y, z]) => [front - z, y, x], turn = ([x, y, z]) => [-z, y, x];
  const quad = (points, normal, uvs, tint, kind) => far.quad(points.map(place), turn(normal), uvs, tint, kind);
  /** Upright plate towards the street, uv from its own corner (u, v). */
  const plate = (x0, x1, y0, y1, z, tint, kind, u = x0, v = y0) => { if (x1 - x0 > 0.01 && y1 - y0 > 0.01) quad([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, 1], [[x0 - u, y0 - v], [x1 - u, y0 - v], [x1 - u, y1 - v], [x0 - u, y1 - v]], tint, kind); };
  const under = (x0, x1, y, z0, z1, tint) => quad([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [0, -1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], tint);
  const flank = (x, y0, y1, z0, z1, s, tint) => quad(s > 0 ? [[x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1]] : [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], [s, 0, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], tint);
  /** Lit plate with the shadows that `above` and `right` metres of overhang throw on it. */
  const shadowed = (x0, x1, y0, y1, z, tint, kind, above, right) => {
    const y = Math.max(y0, y1 - Math.max(0, above) * SLANT), x = x1 - Math.max(0, right);
    plate(x0, x, y0, y, z, tint, kind, x0, y0); plate(x0, x1, y, y1, z, inShade(tint), kind, x0, y0); plate(x, x1, y0, y, z, inShade(tint), kind, x0, y0);
  };
  const box = (x0, x1, y0, y1, z0, z1, tint) => { plate(x0, x1, y0, y1, z1, tint); under(x0, x1, y0, z0, z1, scaleTint(tint, 0.4)); flank(x0, y0, y1, z0, z1, -1, inShade(tint)); flank(x1, y0, y1, z0, z1, 1, tint); };

  // The cabinet: sheet metal at the sides, posts with their square holes, a lid.
  far.wall([front, W], [back, W], -0.4, HIGH, COAL, [WALL.holes, U, 2.4, 0]);
  far.wall([back, -W], [front, -W], -0.4, HIGH, COAL, [WALL.holes, U, 2.4, 0]);
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -W : IN, x1 = x0 + POST;
    shadowed(x0, x1, 0, HIGH, 0, SILVER, [WALL.holes, U / 3, POST, 0], 1.1, 0);
    if (s < 0) flank(x1, 0, HIGH, -REACH, 0, 1, scaleTint(SILVER, 0.7));
  }
  box(-W - 0.5, W + 0.5, HIGH, HIGH + 2.4, -DEEP, 1.1, COAL);
  far.quad([[front - 1.1, HIGH + 2.4, W + 0.5], [back, HIGH + 2.4, W + 0.5], [back, HIGH + 2.4, -W - 0.5], [front - 1.1, HIGH + 2.4, -W - 0.5]], [0, 1, 0], [[0, 0], [DEEP, 0], [DEEP, WIDE], [0, WIDE]], scaleTint(COAL, 0.8));

  let y = HIGH, above = 1.1 + REACH;
  const patches = [];
  for (const [u, out, tint, kind, extra] of HANGS) {
    const y1 = y - 0.12, y0 = y - u * U + 0.12, z = out - REACH;
    plate(-IN, IN, y0 - 0.24, y0, -REACH, scaleTint(BLACK, 0.4)); // the slit between two of them
    shadowed(-IN, IN, y0, y1, z, tint, kind, above - out, REACH - out);
    if (out > 0.5) under(-IN, IN, y0, -REACH, z, scaleTint(tint, 0.25));
    if (kind[0] === WALL.trays && u > 1) for (const s of [-1, 1]) box(s * (IN - 0.75) - 0.22, s * (IN - 0.75) + 0.22, y0 + u * 0.7, y1 - u * 0.7, z, z + 0.9, SILVER); // to pull it out by
    if (extra === 'patch') patches.push([(y0 + y1) / 2, z]);
    if (extra === 'fans') for (let i = 0; i < 5; i++) fan((i - 2) * 5.7, (y0 + y1) / 2, z + APART, 2.5);
    above = out; y -= u * U;
  }
  plate(-IN, IN, 0, y, -REACH, BLACK);

  // Cables: out of the sockets, over to the side, and down all the way to the cellar. Somebody was in a hurry.
  const COLOURS = ['#d9a21b', '#b3261e', '#d8d5cc', '#3d8a47', '#d9a21b', '#e07b1a', '#7a7d80'].map((c) => linear(c));
  patches.forEach(([top, z], p) => COLOURS.forEach((tint, i) => {
    const s = (i + p) % 2 ? 1 : -1, from = s * (3.5 + ((i * 5 + p * 3) % 9)), lane = s * (IN + 0.25 + (i % 4) * 0.42 + p * 0.1), sag = 1.6 + ((i * 7) % 5) * 0.35, line = [];
    for (let k = 0; k <= 7; k++) { const t = k / 7; line.push([from + (lane - from) * t, top + (i % 2 ? 0.75 : -0.75) - sag * 4 * t * (1 - t) * 0.55 - t * 1.2]); }
    line.push([lane, 0]);
    for (let k = 1; k < line.length; k++) {
      const [[ax, ay], [bx, by]] = [line[k - 1], line[k]], l = Math.hypot(bx - ax, by - ay), dx = (-(by - ay) / l) * 0.17, dy = ((bx - ax) / l) * 0.17, hang = 0.35 + i * APART, at = k === line.length - 1 ? hang : Math.max(z + 0.5 + i * APART, hang);
      quad([[ax - dx, ay - dy, at], [bx - dx, by - dy, at], [bx + dx, by + dy, at], [ax + dx, ay + dy, at]], [0, 0, 1], [[0, 0], [l, 0], [l, 1], [0, 1]], tint);
    }
  }));

  // On the roof six coolers, and above them what people call this house when they would rather not think about it.
  const roof = HIGH + 2.4;
  for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 5.7; box(x - 2.5, x + 2.5, roof, roof + 3.6, -6, -2.6, SILVER); fan(x, roof + 1.8, -2.6 + APART, 1.45); }
  const RUST = linear('#4a4440'), foot = roof + 4.6;
  for (const h of [foot - 0.35, foot + 6.7]) plate(-W + 0.6, W - 0.6, h, h + 0.22, -1.6, RUST);
  for (let i = 0; i <= 12; i++) {
    const x = (i / 12 - 0.5) * (WIDE - 1.4), next = ((i + 1) / 12 - 0.5) * (WIDE - 1.4);
    plate(x - 0.11, x + 0.11, roof, foot + 6.9, -1.62, RUST);
    if (i < 12) { const [a, b] = i % 2 ? [foot - 0.3, roof] : [roof, foot - 0.3]; quad([[x, a - 0.1, -1.64], [next, b - 0.1, -1.64], [next, b + 0.1, -1.64], [x, a + 0.1, -1.64]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], RUST); }
  }
  [...'THE CLOUD'].forEach((letter, i) => (LETTERS[letter] || []).forEach(([a, b, c, d]) => box((i - 4) * 3.72 - 1.5 + a, (i - 4) * 3.72 - 1.5 + b, foot + c, foot + d, -1.5, -0.9, RED)));

  /** Twelve corners, a rim, and four blades in front of the dark. */
  function fan(cx, cy, z, r) {
    const on = (k, q) => [cx + Math.sin((k * Math.PI) / 6) * q, cy + Math.cos((k * Math.PI) / 6) * q];
    for (let k = 0; k < 12; k++) {
      const [a, b, c, d, e, f] = [on(k, r), on(k + 1, r), on(k + 1, r * 0.84), on(k, r * 0.84), on(k + 1, r * 0.2), on(k, r * 0.2)];
      quad([a, d, c, b].map(([x, h]) => [x, h, z + 2 * APART]), [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], SILVER);
      quad([d, f, e, c].map(([x, h]) => [x, h, z]), [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], k % 3 ? scaleTint(BLACK, 0.5) : scaleTint(STEEL, 0.8));
    }
    plate(cx - r * 0.2, cx + r * 0.2, cy - r * 0.2, cy + r * 0.2, z + APART, STEEL);
  }
}

/** Strokes of letters three metres wide and six and a half high: [left, right, bottom, top]. */
const LETTERS = {
  T: [[0, 3, 5.6, 6.5], [1.05, 1.95, 0, 5.6]],
  H: [[0, 0.9, 0, 6.5], [2.1, 3, 0, 6.5], [0.9, 2.1, 2.8, 3.7]],
  E: [[0, 0.9, 0, 6.5], [0.9, 3, 5.6, 6.5], [0.9, 2.6, 2.8, 3.7], [0.9, 3, 0, 0.9]],
  C: [[0, 0.9, 0.6, 5.9], [0.5, 2.6, 5.6, 6.5], [0.5, 2.6, 0, 0.9], [2.1, 3, 4.5, 5.9], [2.1, 3, 0.6, 2]],
  L: [[0, 0.9, 0, 6.5], [0.9, 3, 0, 0.9]],
  O: [[0, 0.9, 0.6, 5.9], [2.1, 3, 0.6, 5.9], [0.5, 2.5, 5.6, 6.5], [0.5, 2.5, 0, 0.9]],
  U: [[0, 0.9, 0.6, 6.5], [2.1, 3, 0.6, 6.5], [0.5, 2.5, 0, 0.9]],
  D: [[0, 0.9, 0, 6.5], [0.9, 2.5, 5.6, 6.5], [0.9, 2.5, 0, 0.9], [2.1, 3, 0.6, 5.9]],
};
