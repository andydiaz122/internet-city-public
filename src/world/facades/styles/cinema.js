// The picture house on the square, 1937: red render with cream fins that climb to the middle, a lit board of movable letters, stripes
// that run to a fluted tower on the street corner, and a blade sign with running bulbs.
import { random } from '../../../geometry/random.js';
import { linear } from '../../../geometry/colour.js';
import { COVER, ROOM } from '../../../materials/recipes/windows.js';
import { turned } from '../../../geometry/shapes.js';
import { fitText } from '../../../materials/signs.js';
import { cable } from '../clutter.js';
import { fitWindows, raiseWall } from '../dress.js';
import { n3, once } from '../once.js';
import { closeRoof, roofClutter } from '../roofs.js';
import { Sculpt, surround } from '../sculpt.js';
import { closeSides } from '../sides.js';
import { fixed, steel } from '../windows.js';

const TOP = 6.95, TOWER = 1.75, PROUD = 0.26; // parapet, width of the corner tower, how far it stands out
const MIDDLE = -1.3, GAP = 0.98, CLIMB = [7.35, 7.95, 8.55, 9.15, 8.55, 7.95, 7.35]; // the fins over the board and how high they go

export function cinema(house) {
  const { spec, up, w, h, sx, ctx } = house, c = spec.colours;
  house.party = { material: 'brick', tint: linear('#7d5546') };
  const look = { wall: house.wall, cream: { tint: linear('#efdcae'), grime: 0.14 }, dark: linear(c.sash), wallHex: c.wall };
  for (const front of house.fronts) (front.main ? square : street)(house, front, look);
  if (sx) tower(up.at({ x: (sx * w) / 2 }), sx, look, ctx.signs);
  closeSides(house, { side: h + 0.2, ads: 0.6 });
  closeRoof(house, { top: TOP, side: h + 0.2, deck: h - 0.06, wall: house.wall });
  roofClutter(house, h - 0.06);
}

/** Main front: board, fins with tall lights between them, a porthole and stripes left and right. */
function square(house, front, look) {
  const { rng, spec, sx, ctx } = house, b = front.batch, L = front.length, from = MIDDLE - 3 * GAP, to = MIDDLE + 3 * GAP;
  const tall = CLIMB.slice(1).map((_, i) => ({ x: from + GAP * (i + 0.5), y: 1.95, w: 0.62, h: Math.min(CLIMB[i], CLIMB[i + 1]) - 2.95, rise: 0, floor: 0, tall: true }));
  const r = 0.5, ends = [[-L / 2, from], [to, L / 2 - (sx > 0 ? TOWER - 0.1 : 0)]], rounds = ends.map(([p, q]) => ({ x: (p + q) / 2, y: 2.35, w: 2 * r, h: 2 * r, rise: 0, floor: 1.4, round: true }));
  raiseWall(b, [...tall.map((o) => ({ ...o, h: Math.min(o.h, TOP - o.y - 0.3) })), ...rounds], { material: look.wall.material, tint: look.wall.tint, x0: -L / 2, x1: L / 2, y1: TOP, rng, reveal: 0.24, soot: 0.5, strength: 0.7, foot: 0.12, lay: house.lay });
  steps(b, look);
  const lights = tall.map((o) => ({ ...o, h: Math.min(o.h, TOP - o.y - 0.3) }));
  fitWindows(b, lights, { seed: `${spec.seed}tall`, life: 'office', lit: 0.5, span: 3, material: 'metal_painted', tint: look.dark, set: 0.16, unit: (o, i) => steel({ w: o.w, h: o.h, grid: [2, 9], bar: 0.03, variant: i % 3 }) });
  for (const o of rounds) porthole(b, o, r, look);
  fitWindows(b, rounds, { seed: `${spec.seed}round`, life: 'home', lit: 0.6, span: 1, material: 'metal_painted', tint: look.dark, set: 0.17, unit: (o) => fixed({ w: o.w, h: o.h, bars: [o.w / 2], rails: [o.h / 2], bar: 0.04 }) });
  for (const [p, q] of ends) stripes(b, p, q, look);
  board(b, ctx, look);
}

/** Fins and, behind them, a wall that climbs with them in steps. */
function steps(b, look) {
  const from = MIDDLE - 3 * GAP, wall = new Sculpt(), cap = new Sculpt();
  for (let i = 0; i < 6; i++) {
    const x0 = from + GAP * i, x1 = x0 + GAP, y = Math.min(CLIMB[i], CLIMB[i + 1]) - 0.32;
    wall.block(x0, x1, TOP - 0.02, y, -0.42, 0, 'fblr');
    cap.slab(x0, x1, y, y + 0.09, -0.45, 0.05, 0.015, 'btu');
  }
  b.add(look.wall.material, wall.build(), { tint: look.wall.tint, grime: 0.22 });
  b.add('stucco', cap.build(), look.cream);
  CLIMB.forEach((y, i) => b.add('stucco', fin(y - 1.62, i === 3 ? 0.1 : 0), { ...look.cream, x: from + GAP * i, y: 1.62 }));
  // Reeds over the lights, where a plain frieze would be.
  const reeds = new Sculpt();
  for (let i = 0; i < 6; i++) { const x = from + GAP * (i + 0.5), y = Math.min(CLIMB[i], CLIMB[i + 1]) - 1.0; for (let k = -2; k <= 2; k++) reeds.slab(x + k * 0.125 - 0.045, x + k * 0.125 + 0.045, Math.min(y, TOP + 0.02), y + 0.58, 0, 0.06, 0.025, 'lrtu'); }
  b.add('stucco', reeds.build(), look.cream);
}

/** Upright blade in three layers, each narrower, taller and further out than the one behind it. */
const fin = (high, more) => once(`cinema fin ${n3(high)} ${n3(more)}`, () => {
  const m = new Sculpt();
  for (const [wide, out, drop, foot] of [[0.36, 0.13, 0.34, 0], [0.24, 0.26, 0.16, 0.12], [0.11, 0.4, 0, 0.3]]) { m.slab(-wide / 2, wide / 2, foot, high - drop, 0, out + more, 0.02, 'lrtu'); m.block(-wide / 2, wide / 2, Math.max(foot, high - drop - 1.6), high - drop, -0.42, 0, 'blrt'); }
  return m.build();
});

/** Fills the corners of a square opening so that a round one is left, and puts a cream ring around it. */
function porthole(b, o, r, look) {
  const m = new Sculpt(), n = 24, cy = o.y + r, at = (i) => { const a = (i / n) * 2 * Math.PI; return [Math.cos(a), Math.sin(a)]; };
  const edge = ([c, s]) => { const k = (r + 0.004) / Math.max(Math.abs(c), Math.abs(s)); return [o.x + c * k, cy + s * k]; }, z = 0.002;
  for (let i = 0; i < n; i++) {
    const p = at(i), q = at(i + 1), a = [o.x + p[0] * r, cy + p[1] * r], c = [o.x + q[0] * r, cy + q[1] * r], e = edge(p), f = edge(q);
    m.quad([...a, z], [...e, z], [...f, z], [...c, z], [0, 0, 1], a, e, f, c);
    m.quad([...c, z], [...c, -0.17], [...a, -0.17], [...a, z], [-(p[0] + q[0]) / 2, -(p[1] + q[1]) / 2, 0], [0, i * 0.13 + 0.13], [0.17, i * 0.13 + 0.13], [0.17, i * 0.13], [0, i * 0.13]);
  }
  b.add(look.wall.material, m.build(), { tint: look.wall.tint, grime: 0.1 });
  const path = Array.from({ length: n }, (_, i) => { const a = Math.PI / 2 - (i / n) * 2 * Math.PI; return [o.x + Math.cos(a) * r, cy + Math.sin(a) * r]; });
  b.add('stucco', surround([[0, -0.05], [0, 0.07], [0.05, 0.09], [0.1, 0.09], [0.11, 0.05], [0.16, 0.05], [0.17, 0]], path, { closed: true, round: true, soft: 0.7 }).build(), look.cream);
}

/** Speed lines: three cream bands under the parapet, three at the foot, and a coping. */
function stripes(b, x0, x1, look) {
  const m = new Sculpt(), a = x0 + 0.02, c = x1 - 0.2;
  for (const y of [5.35, 5.62, 5.89, 1.0, 1.27, 1.54]) m.slab(Math.min(a, c), Math.max(a, c), y, y + 0.1, 0, 0.055, 0.02);
  m.slab(x0, x1, TOP - 0.02, TOP + 0.1, -0.34, 0.07, 0.03, 'lrtub');
  b.add('stucco', m.build(), look.cream);
}

const bulb = () => once('running bulb', () => turned([[0.034, 0], [0.04, 0.03], [0.026, 0.06], [0, 0.07]], 6));
/** Bulbs in brass cups along a line from p to q, facing +z. */
function chase(b, p, q, z, step = 0.2) {
  const l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(l / step));
  const dead = random(`${p}-bulbs`); // one in sixteen has burnt out, and the ladder is at another cinema
  for (let i = 0; i <= n; i++) b.add('bulb', bulb(), { tint: dead.chance(1 / 16) ? [0.02, 0.02, 0.02] : undefined, x: p[0] + ((q[0] - p[0]) * i) / n, y: p[1] + ((q[1] - p[1]) * i) / n, z, rx: Math.PI / 2 });
}

/** Lit board with rails for movable letters, bulbs all round. */
function board(b, ctx, look) {
  const wide = 6.9, y0 = 0.2, y1 = 1.52, z = 0.58, m = new Sculpt(), a = wide / 2;
  m.slab(-a, a, y0, y1, 0.02, z, 0.03, 'lrtub').slab(-a - 0.07, a + 0.07, y1, y1 + 0.09, 0, z + 0.05, 0.02, 'lrtub').slab(-a - 0.07, a + 0.07, y0 - 0.09, y0, 0, z + 0.05, 0.02, 'lrtub');
  b.add('metal_painted', m.build(), { x: MIDDLE, tint: look.dark, grime: 0.12 });
  const face = { width: wide - 0.44, height: y1 - y0 - 0.4 };
  ctx.signs?.add(b, { ...face, sharpness: 130, lit: 0.9, x: MIDDLE, y: (y0 + y1) / 2, z: z + 0.012 }, (g, W, H) => {
    g.fillStyle = '#f3e8c8'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#d8c9a0'; for (const y of [0.08, 0.49, 0.53, 0.94]) g.fillRect(0, H * y - 0.7, W, 1.4);
    movable(g, 'TONIGHT  EVERYTHING EVER FILMED', W, H * 0.29, H * 0.4, '#1b1a18');
    movable(g, 'FOLLOWED BY ONE MORE', W, H * 0.735, H * 0.4, '#a3261c');
  });
  const e = 0.105;
  chase(b, [MIDDLE - a + e, y1 - e], [MIDDLE + a - e, y1 - e], z);
  chase(b, [MIDDLE - a + e, y0 + e], [MIDDLE + a - e, y0 + e], z);
  for (const s of [-1, 1]) chase(b, [MIDDLE + s * (a - e), y0 + e + 0.2], [MIDDLE + s * (a - e), y1 - e - 0.2], z);
}

/** Letters of a kit: each sits on its own plate, a little off, and a few have been put in from another set. */
function movable(g, text, W, y, size, ink) {
  g.font = `bold ${size}px "DIN Condensed", "Futura"`;
  const step = Math.min(size * 0.52, (W * 0.94) / text.length), x0 = W / 2 - (step * (text.length - 1)) / 2;
  [...text].forEach((ch, i) => { const k = (i * 7919 + text.length * 31) % 11; g.fillStyle = ink; g.save(); g.translate(x0 + i * step, y + (k - 5) * size * 0.006); g.rotate(((k % 5) - 2) * 0.006); g.scale(Math.min(1, (step * 0.94) / g.measureText(ch).width || 1), 1); g.fillText(ch, 0, size * 0.04); g.restore(); });
}

/** Second street: three sets of lights between lower fins, the same stripes, and a cable somebody ran to the roof. */
function street(house, front, look) {
  const { rng, spec } = house, b = front.batch, L = front.length, t = front.turn, lo = t < 0 ? -L / 2 + TOWER - 0.1 : -L / 2, hi = t < 0 ? L / 2 : L / 2 - TOWER + 0.1, n = 3, span = (hi - lo) / n;
  const groups = Array.from({ length: n }, (_, i) => lo + span * (i + 0.5)), openings = groups.flatMap((x) => [-1, 0, 1].map((k) => ({ x: x + k * 0.72, y: 1.95, w: 0.48, h: 3.0, rise: 0, floor: 0 })));
  raiseWall(b, openings, { material: look.wall.material, tint: look.wall.tint, x0: -L / 2, x1: L / 2, y1: TOP, rng, reveal: 0.22, soot: 0.5, strength: 0.7, foot: 0.12, lay: house.lay });
  fitWindows(b, openings, { seed: `${spec.seed}street`, life: 'office', lit: 0.4, span: 3, material: 'metal_painted', tint: look.dark, set: 0.15, unit: (o, i) => steel({ w: o.w, h: o.h, grid: [2, 8], bar: 0.028, variant: i % 3, vent: i % 4 === 1 ? [0, 5, 2, 2] : null, tilt: 0.3 }) });
  for (const x of groups) {
    for (const k of [-1.5, 1.5]) b.add('stucco', fin(4.9, 0), { ...look.cream, x: x + k * 0.72, y: 1.62, sz: 0.55 });
    const slim = new Sculpt().slab(-1.32, 1.32, 1.72, 1.86, -0.18, 0.12, 0.02).slab(-0.98, 0.98, 4.98, 5.1, -0.02, 0.1, 0.02);
    for (const k of [-0.5, 0.5]) slim.slab(k * 0.72 - 0.07, k * 0.72 + 0.07, 1.86, 4.98, 0, 0.055, 0.015, 'lr');
    b.add('stucco', slim.build(), { ...look.cream, x, grime: 0.24 });
  }
  const m = new Sculpt(), edges = [lo, ...groups.flatMap((x) => [x - 1.32, x + 1.32]), hi];
  for (let i = 0; i < edges.length; i += 2) for (const y of [5.35, 5.62, 5.89]) m.slab(edges[i] + 0.02, edges[i + 1] - 0.02, y, y + 0.1, 0, 0.055, 0.02);
  m.slab(lo, hi, TOP - 0.02, TOP + 0.1, -0.34, 0.07, 0.03, 'lrtub').slab(lo, hi, 1.27, 1.37, 0, 0.055, 0.02);
  b.add('stucco', m.build(), look.cream);
  cable(b, [[hi - 0.4, 0.2], [hi - 0.4, TOP]], {});
}

/** Fluted tower on the street corner. b has its origin on the corner itself; s is the side of the second street. */
function tower(b, s, look, signs) {
  const m = new Sculpt(), box = (inset, y0, y1, faces = 'fblr') => { const near = PROUD - inset, far = TOWER - 0.1 - inset; m.block(s > 0 ? -far : -near, s > 0 ? near : far, y0, y1, -far, near, faces); };
  box(-0.05, 0, 0.24, 'fblrt'); box(0, 0.24, 8.1); box(-0.05, 8.1, 8.26, 'fblrtu'); box(0.2, 8.26, 8.8); box(0.15, 8.8, 8.92, 'fblrtu'); box(0.42, 8.92, 9.4, 'fblrt');
  b.add('stucco', m.build(), look.cream);
  // Glass bricks up the middle of both faces, with a lamp behind them, between raised reeds.
  const mid = -(TOWER - 0.1 - PROUD) / 2, long = 5.6;
  for (const face of [b.at({ x: s * mid, z: PROUD }), b.at({ x: s * PROUD, z: mid, ry: (s * Math.PI) / 2 })]) {
    const milky = { tint: linear('#dfe6d8'), grime: 0.2, extra: { room: [0, 1, 1.2, 0.5], look: [77, COVER.net + 0.97, ROOM.home + 0.95, 50 * 1000 + long * 100] } };
    fitWindows(face, [{ x: 0, y: 1.3, w: 0.5, h: long, z: 0.07, floor: 0, glass: milky }], { material: 'metal_painted', tint: look.cream.tint, set: 0.02, unit: (o) => steel({ w: o.w, h: o.h, grid: [3, 32], bar: 0.022 }) });
    const reeds = new Sculpt();
    for (const k of [-1, 1]) for (const [x, out] of [[0.33, 0.12], [0.5, 0.085], [0.67, 0.05]]) reeds.slab(k * x - 0.055, k * x + 0.055, 0.9, 1.3 + long + 0.6 - x * 0.9, 0, out, 0.02, 'lrtu');
    face.add('stucco', reeds.build(), look.cream);
  }
  blade(b.at({ x: s * PROUD, z: PROUD, ry: (-s * Math.PI) / 4 }), s, look, signs);
}

/** Blade sign, seen from both streets. In its own frame it reaches out along x (times s) and shows its faces to +z and -z. */
function blade(b, s, look, signs) {
  const y0 = 1.35, y1 = 8.0, near = -0.1, far = 1.18, half = 0.16, m = new Sculpt(), x = (a) => (s > 0 ? a : -a), block = (p, q, lo, hi, d, f = 'fblrtu') => m.block(Math.min(x(p), x(q)), Math.max(x(p), x(q)), lo, hi, -d, d, f);
  block(near, far, y0, y1, half); block(near, far + 0.05, y0 - 0.07, y0, half + 0.04); block(near, far + 0.05, y1, y1 + 0.07, half + 0.04);
  block(near, far - 0.3, y1 + 0.07, y1 + 0.42, half * 0.8); block(near, far - 0.6, y1 + 0.42, y1 + 0.8, half * 0.6); block(near, far - 0.34, y0 - 0.32, y0 - 0.07, half * 0.8);
  b.add('metal_painted', m.build(), { tint: look.dark, grime: 0.12 });
  const wide = 0.86, high = y1 - y0 - 0.44, cx = x((near + far) / 2 + 0.05);
  for (const f of [0, Math.PI]) {
    const face = b.at({ x: cx, ry: f });
    signFace(face, signs, look, { wide, high, y: (y0 + y1) / 2, z: half + 0.012 });
    const e = wide / 2 + 0.085, lo = y0 + 0.1, hi = y1 - 0.1;
    chase(face, [-e, lo], [-e, hi], half); chase(face, [e, lo], [e, hi], half); chase(face, [-e + 0.2, hi], [e - 0.2, hi], half); chase(face, [-e + 0.2, lo], [e - 0.2, lo], half);
  }
  b.add('bulb', turned([[0, 0], [0.13, 0.05], [0.18, 0.18], [0.13, 0.31], [0, 0.36]], 14), { x: x(near + 0.32), y: y1 + 0.8 });
}

function signFace(face, signs, look, { wide, high, y, z }) {
  signs?.add(face, { width: wide, height: high, sharpness: 150, lit: 1.15, y, z }, (g, W, H) => {
    g.fillStyle = look.wallHex; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#f6dfa6'; g.lineWidth = 2.4; g.strokeRect(5, 5, W - 10, H - 10);
    // The widest letter sets the size; the others follow it.
    const word = 'CINEMA', step = (H - 34) / word.length;
    fitText(g, 'M', 'bold {}px "Futura"', W * 0.62, step * 0.92, 0);
    g.fillStyle = '#fff3cf';
    [...word].forEach((ch, i) => g.fillText(ch, W / 2, 17 + step * (i + 0.53)));
  });
}
