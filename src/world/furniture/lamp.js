// The city lamp: fluted iron post, a crook with a scroll, and a six-sided lantern that is already lit in the late sun.
import { tube, turned } from '../../geometry/shapes.js';
import { Prefab, remember, stamp } from './prefab.js';
import { facets, join, lerp, sheet, spread } from './sheet.js';
import { CREAM, enamel, line } from './lettering.js';
import { stickers, tangledCable } from './smallthings.js';

const LIGHT = [1.0, 0.74, 0.42];
const PAINT_IRON = [1.25, 1.7, 1.45]; // the iron surface is nearly black; this leaves a breath of green in it
const FLUTES = 12;

/** Post with hollow flutes that meet in sharp edges. */
function fluted(radius, y0, y1, deep = 0.13) {
  const parts = [];
  for (let k = 0; k < FLUTES; k++) {
    const a = (k / FLUTES) * Math.PI * 2, step = (Math.PI * 2) / FLUTES;
    parts.push([sheet((f, y) => {
      const r = lerp(radius[0], radius[1], (y - y0) / (y1 - y0)) * (1 - deep * (1 - (2 * f - 1) ** 2)), t = a + f * step;
      return [Math.sin(t) * r, y, Math.cos(t) * r];
    }, [0, 0.25, 0.5, 0.75, 1], [y0, y1])]);
  }
  return join(parts);
}

/** The crook in its own plane: [forward, up]. Straight up, over in a half circle, down to the lantern. */
const TOP = 4.5, REACH = 0.86;
function crook() {
  const r = REACH / 2, path = [[0, 3.86], [0, 4.1], [0, 4.3]];
  for (const t of spread(Math.PI, 0, 14)) path.push([r + Math.cos(t) * r, TOP + Math.sin(t) * r * 1.04]);
  path.push([REACH, TOP - 0.09]);
  return path;
}
function scroll() {
  const path = [];
  // It leaves the post as a tangent, so it reads as forged onto it.
  for (const t of spread(0, 1, 26)) {
    const a = -Math.PI + t * 3.7 * Math.PI, r = lerp(0.225, 0.02, t ** 0.85); path.push([0.252 + Math.cos(a) * r, 4.37 + Math.sin(a) * r]);
  }
  return path;
}

function lantern(b) {
  const sides = 6, top = 0.165, low = 0.105, y0 = 0, y1 = 0.36, step = (Math.PI * 2) / sides;
  const corner = (k, y, out = 0) => {
    const r = lerp(low, top, (y - y0) / (y1 - y0)) + out, a = (k + 0.5) * step; return [Math.sin(a) * r, y, Math.cos(a) * r];
  };
  const pane = sheet((u, v) => { const a = corner(-1, v, -0.006), c = corner(0, v, -0.006); return [lerp(a[0], c[0], u), v, lerp(a[2], c[2], u)]; },
    [0, 0.5, 1], [y0, y1 / 2, y1]);
  const uv = pane.attributes.uv; // metres from the middle, which is where the shader puts the flame
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) - 0.075, uv.getY(i) - 0.16);
  for (let k = 0; k < sides; k++) {
    b.add('lamp_glass', pane, { ry: k * step, tint: LIGHT });
    b.add('iron', tube([corner(k, y0 - 0.01), corner(k, y1 + 0.01)], 0.0085, { sides: 4, caps: false }), { tint: PAINT_IRON });
  }
  b.add('iron', facets([[0.03, -0.16], [0.012, -0.145], [0.026, -0.12], [0.04, -0.085], [0.075, -0.05], [0.112, -0.03], [0.122, -0.012],
    [0.112, 0.006], [0.1, 0.006]], sides), { ry: step / 2, tint: PAINT_IRON });
  b.add('iron', facets([[0.15, 0.352], [0.198, 0.352], [0.204, 0.372], [0.182, 0.392], [0.13, 0.452], [0.078, 0.5], [0.056, 0.512], [0.056, 0.555],
    [0.082, 0.562], [0.07, 0.59], [0.03, 0.625], [0.026, 0.66]], sides), { ry: step / 2, tint: PAINT_IRON });
  b.add('iron', turned([[0, -0.2], [0.013, -0.187], [0.016, -0.172], [0.006, -0.158]], 8), { tint: PAINT_IRON });
}
function arm(b, ry) {
  const a = b.at({ ry });
  const lift = (path) => path.map(([z, y]) => [0, y, z]);
  a.add('iron', tube(lift(crook()), crook().map((_, i, all) => lerp(0.034, 0.021, i / all.length)), { sides: 8 }), { tint: PAINT_IRON });
  a.add('iron', tube(lift(scroll()), scroll().map((_, i, all) => lerp(0.017, 0.012, i / all.length)), { sides: 6 }), { tint: PAINT_IRON });
  a.add('iron', turned([[0, 0], [0.026, 0.008], [0.03, 0.026], [0.018, 0.046], [0, 0.052]], 8), { y: 4.37 - 0.026, z: 0.252, tint: PAINT_IRON });
  // Leaf where scroll and crook touch, and a small spike on the crown.
  a.add('iron', turned([[0, -0.05], [0.028, -0.02], [0.034, 0.012], [0.02, 0.04], [0, 0.06]], 8), { y: 4.29, z: 0.03, tint: PAINT_IRON });
  a.add('iron', turned([[0.03, 0], [0.034, 0.016], [0.016, 0.03], [0.026, 0.055], [0.006, 0.1], [0, 0.125]], 8),
    { y: TOP + REACH * 0.52 + 0.006, z: REACH / 2, tint: PAINT_IRON });
  a.add('iron', turned([[0, 0], [0.036, 0.001], [0.044, 0.018], [0.036, 0.04], [0.027, 0.07], [0.022, 0.115]], 12),
    { y: TOP - 0.172, z: REACH, tint: PAINT_IRON }); // sits on the lantern's neck
  lantern(a.at({ y: TOP - 0.79, z: REACH }));
}

/** Outer radius of the tapering shaft, measured over the edges of its flutes. */
const shaft = (y) => lerp(0.08, 0.052, (y - 0.9) / 2.76);

function post(b) {
  const iron = (g, o = {}) => b.add('iron', g, { tint: PAINT_IRON, ...o });
  iron(facets([[0.262, 0], [0.262, 0.055], [0.238, 0.08], [0.238, 0.105], [0.18, 0.128]], 8), { ry: Math.PI / 8, grime: 0.35 });
  iron(turned([[0.19, 0.122], [0.184, 0.15], [0.186, 0.175], [0.186, 0.196], [0.168, 0.212], [0.128, 0.216], [0.12, 0.59], [0.142, 0.6],
    [0.152, 0.625], [0.17, 0.645], [0.17, 0.665], [0.148, 0.69], [0.115, 0.73], [0.098, 0.79], [0.092, 0.86], [0.104, 0.875], [0.104, 0.9],
    [0.088, 0.915]], 16), { grime: 0.1 });
  iron(fluted([0.15, 0.139], 0.205, 0.604, 0.16), { grime: 0.12 });
  iron(fluted([shaft(0.9), shaft(3.66)], 0.9, 3.66));
  iron(turned([[0.088, 0], [0.092, 0.015], [0.088, 0.03], [0.079, 0.04]], 14), { y: 1.98 });
  iron(turned([[0.054, 3.64], [0.07, 3.655], [0.07, 3.675], [0.054, 3.69], [0.05, 3.73], [0.062, 3.77], [0.078, 3.8], [0.08, 3.82], [0.058, 3.84],
    [0.044, 3.87], [0.04, 3.9]], 14));
}

export function buildLamp(b, item, ctx, rng) {
  const twin = item.arm === 'square';
  remember(ctx, `lamp ${twin}`, () => new Prefab((p) => { post(p); arm(p, 0); if (twin) arm(p, Math.PI); })).place(b);
  const number = 1 + (Math.abs(Math.round((item.s ?? 0) * 7 + (item.side ?? 0) * 3)) + (item.arm || '').length * 11) % 96;
  stamp(ctx, `lamp number ${number}`, { width: 0.09, height: 0.06, sharpness: 700 }, (g, w, h) => {
    enamel(g, w, h, { radius: 0.8, border: 0.2, gap: 0.45 }); line(g, String(number), w / 2, h / 2 + 0.15, 4.2, { colour: CREAM, weight: '600' });
  }).wrap(b, shaft(1.69) + 0.001, { y: 1.72 });
  stickers(b, ctx, rng, { radius: shaft, low: 1.05, high: 1.6 });
  if (!twin && rng.chance(0.08)) tangledCable(b, ctx, rng,
    { x: rng.range(-0.1, 0.1), z: -0.5, ry: rng.range(0, 6) }); // somebody ran a line and went home
  return { obstacle: { w: 0.5, d: 0.5 } };
}
