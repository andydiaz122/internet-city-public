// Fire hydrant. Its outlets are ports, naturally.
import { box, tube, turned } from '../../geometry/shapes.js';
import { linear } from '../../geometry/colour.js';
import { Prefab, remember, stamp } from './prefab.js';
import { line } from './lettering.js';
import { fallenLeaves } from './smallthings.js';

const RED = linear('#8f2a1c'), CAP = linear('#b9b2a2'), BARE = [0.5, 0.45, 0.4];

function build(b) {
  const paint = (g, o = {}) => b.add('metal_painted', g, { tint: RED, ...o });
  paint(turned([[0.17, 0], [0.17, 0.028], [0.125, 0.034], [0.112, 0.06], [0.108, 0.34], [0.118, 0.352], [0.118, 0.375], [0.108, 0.386], [0.108, 0.5],
    [0.135, 0.512], [0.14, 0.528], [0.135, 0.545]], 20), { grime: 0.18 });
  const nut = turned([[0.016, 0], [0.016, 0.014], [0.01, 0.019], [0, 0.02]], 6);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2; b.add('chrome', nut, { x: Math.sin(a) * 0.148, y: 0.026, z: Math.cos(a) * 0.148, tint: BARE, grime: 0.95 });
  }
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI * 2; paint(nut, { x: Math.sin(a) * 0.124, y: 0.54, z: Math.cos(a) * 0.124, s: 0.8 });
  }
  // Bonnet: ribbed dome with a square nut on top.
  const dome = [[0.128, 0.545], [0.126, 0.57], [0.112, 0.62], [0.08, 0.668], [0.045, 0.69], [0.036, 0.7], [0.036, 0.716], [0, 0.72]];
  b.add('metal_painted', turned(dome, 20), { tint: CAP, grime: 0.12 });
  for (let i = 0; i < 6; i++) b.add('metal_painted',
    tube([[0, 0.56, 0.127], [0, 0.62, 0.114], [0, 0.668, 0.082], [0, 0.692, 0.045]], 0.0075, { sides: 5 }), { ry: (i / 6) * Math.PI * 2, tint: CAP });
  b.add('metal_painted', turned([[0.021, 0.71], [0.019, 0.752], [0, 0.756]], 5), { tint: CAP });
  // One big outlet to the street, two hose outlets at the sides, chained caps.
  const outlet = (r, reach) => [
    [turned([[r + 0.018, 0.09], [r + 0.018, 0.105], [r, 0.112], [r, reach]], 14), RED],
    [turned([[r + 0.012, reach], [r + 0.016, reach + 0.008], [r + 0.016, reach + 0.03], [r + 0.004, reach + 0.042], [0.02, reach + 0.046],
      [0.018, reach + 0.075], [0, reach + 0.077]], 14), CAP],
  ];
  for (const [ry, r, y] of [[0, 0.056, 0.36], [Math.PI / 2, 0.036, 0.42], [-Math.PI / 2, 0.036, 0.42]]) {
    for (const [g, tint] of outlet(r, 0.135)) b.at({ y, ry }).add('metal_painted', g, { rx: Math.PI / 2, tint, grime: 0.08 });
  }
  for (const s of [-1, 1]) {
    const links = Array.from({ length: 9 }, (_, i) => {
      const t = i / 8; return [s * (0.17 - 0.085 * t), 0.42 - 0.05 - 0.11 * Math.sin(Math.PI * t) + 0.02 * t, 0.045 + 0.055 * t];
    });
    b.add('chrome', tube(links, 0.0042, { sides: 4 }), { tint: BARE, grime: 0.8 });
  }
  b.add('sidewalk', box(0.46, 0.012, 0.46, { base: true, bevel: 0.004 }), { grime: 0.5 });
}

export function buildHydrant(b, item, ctx, rng) {
  const c = b.at({ ry: rng.range(-0.1, 0.1) });
  remember(ctx, 'hydrant', () => new Prefab(build)).place(c);
  stamp(ctx, 'hydrant port', { width: 0.1, height: 0.045, sharpness: 700 },
    (g, w, h) => { line(g, 'PORT 80', w / 2, h / 2, 2.2, { weight: '700', colour: '#e9dfc6', spacing: 0.05, rim: '#8f2a1c' }); }).wrap(c, 0.1085,
    { y: 0.455 });
  fallenLeaves(b, rng, 6, (u, v) => { const a = u * 6.28, r = 0.18 + v * 0.16; return { x: Math.sin(a) * r, y: 0.016, z: Math.cos(a) * r }; });
  return { obstacle: { w: 0.5, d: 0.5 } };
}
