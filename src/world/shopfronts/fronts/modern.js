// Fronts of the twentieth century: slim steel, and rounded deco.
import { linear, scaleTint } from '../../../geometry/colour.js';
import { lathe, post, slab, weathered } from '../kit.js';
import { band, cornice } from '../parts.js';
import { header } from './shared.js';

export const STEEL = {
  face: 0.045,
  material: 'metal_painted',
  frame: 'steel',
  pier(s, p) {
    const y1 = s.L.bands.fascia[0];
    s.b.add('metal_painted', weathered(p.w - 0.012, y1, 0.6), { x: p.x, z: -0.255, tint: s.paint, grime: 0.06 });
    if (p.w > 0.2)
      for (const q of [-1, 1]) s.b.add('steel', post(0.012, y1 - 0.12, 0.012), { x: p.x + q * (p.w / 2 - 0.05), y: 0.1, z: 0.05, tint: [0.8, 0.8, 0.8] });
    s.b.add('steel', post(p.w, 0.1, 0.62, 0.003), { x: p.x, z: -0.255, tint: [0.6, 0.6, 0.6], grime: 0.5 });
  },
  under(s, bay) {
    const y1 = s.L.bands.sill - 0.045;
    s.b.add('granite', weathered(bay.w, y1 - 0.02, 0.42, { foot: 0.5, head: 0.3 }), { x: bay.x, z: -0.23, tint: [0.55, 0.55, 0.57], grime: 0.08 });
    s.b.add('steel', slab(bay.w, 0.022, 0.46, 0.003), { x: bay.x, y: y1 - 0.01, z: -0.21, tint: [0.9, 0.9, 0.9] });
  },
  over(s, bay) {
    header(s, bay, 'metal_painted', { trim: false, z: 0.02 });
  },
  window(s, bay) {
    return { cols: Math.max(1, Math.round(bay.w / 1.55)), transom: 0, bar: 0.03 };
  },
  top(s) {
    const [y0, y1] = s.L.bands.fascia, h = y1 - y0;
    band(s.b, 'metal_painted', 'steel-fascia', [[0, 0], [0.05, 0], [0.05, h], [0, h]], s.spec, { y: y0, tint: linear(s.look.board), grime: 0.05 });
    // Thin plate over the glass, hung on rods: the one gesture of a front like this.
    band(
      s.b,
      'metal_painted',
      'canopy',
      [[0, 0], [0.62, 0.015], [0.62, 0.075], [0, 0.085]],
      s.spec,
      { y: y0 - 0.02, short: 0.004, tint: scaleTint(s.paint, 0.9), grime: 0.25 },
    );
    band(s.b, 'steel', 'canopy-edge', [[0.622, 0.01], [0.626, 0.01], [0.626, 0.08], [0.622, 0.08]], s.spec, { y: y0 - 0.02 });
    cornice(s.b, s.spec, 'steel', ...s.L.bands.cornice, { material: 'metal_painted', paint: s.paint, lead: false });
  },
  corner(s, x) {
    s.b.add('steel', post(0.09, s.L.bands.fascia[0], 0.09, 0.012), { x: x - Math.sign(x) * 0.006, z: 0.006, tint: [0.7, 0.7, 0.7] });
  },
};

export const DECO = {
  face: 0.09,
  material: 'metal_painted',
  frame: 'steel',
  pier(s, p) {
    const y1 = s.L.bands.fascia[0], tint = linear(s.look.tile), w = p.w;
    s.b.add('glazed_tile', weathered(w, y1, 0.6, { foot: 0.56, head: 0.24 }), { x: p.x, z: -0.27, tint, grime: 0.05 });
    // Three steps, each narrower and further out, with a round nose: the skyline of 1934 on a pilaster.
    for (const [k, out] of [[0.72, 0.055], [0.44, 0.085]])
      s.b.add('stucco', weathered(w * k, y1 - 0.05 - out, out + 0.05, { foot: 0.6, head: 0.2 }), {
        x: p.x,
        z: out / 2 - 0.005,
        tint: k > 0.5 ? tint : linear(s.look.board),
        grime: 0.08,
      });
    s.b.add('stucco', lathe('nose', [[0.045, 0], [0.045, y1 - 0.25], [0.03, y1 - 0.2], [0, y1 - 0.18]], 12), { x: p.x, z: 0.085, tint: s.paint });
    s.b.add('metal_painted', post(w + 0.02, 0.24, 0.72, 0.01), { x: p.x, z: -0.26, tint: [0.03, 0.03, 0.035], grime: 0.4 });
  },
  under(s, bay) {
    const y1 = s.L.bands.sill - 0.055;
    s.b.add('glazed_tile', weathered(bay.w, y1, 0.36, { foot: 0.58, head: 0.3 }), { x: bay.x, z: -0.2, tint: linear(s.look.tile), grime: 0.05 });
    for (const y of [0.17, 0.24, 0.31]) s.b.add('steel', post(bay.w, 0.022, 0.02), { x: bay.x, y, z: -0.014, tint: [0.95, 0.93, 0.9] });
    s.b.add('metal_painted', slab(bay.w, 0.05, 0.42, 0.02), { x: bay.x, y: y1 - 0.02, z: -0.17, tint: s.paint });
  },
  over(s, bay) {
    header(s, bay, 'metal_painted', { trim: false });
  },
  window(s, bay) {
    return { cols: Math.max(1, Math.round(bay.w / 1.8)), transom: 0, bar: 0.028 };
  },
  top(s) {
    const [y0, y1] = s.L.bands.fascia, h = y1 - y0;
    band(
      s.b,
      'stucco',
      'deco-fascia',
      [[0, 0], [0.07, 0], [0.1, 0.03], [0.1, h - 0.03], [0.07, h], [0, h]],
      s.spec,
      { y: y0, tint: linear(s.look.board), grime: 0.05 },
    );
    for (const t of [0.06, h - 0.075])
      band(s.b, 'steel', 'speed-line', [[0.1, 0], [0.112, 0], [0.112, 0.016], [0.1, 0.016]], s.spec, { y: y0 + t, short: 0.003, tint: [0.95, 0.93, 0.9] });
    cornice(s.b, s.spec, 'deco', ...s.L.bands.cornice, { material: 'stucco', paint: s.paint, lead: false });
  },
  corner(s, x) {
    s.b.add(
      'stucco',
      lathe('deco-corner', [[0.13, 0], [0.13, s.L.bands.fascia[0]]], 18),
      { x: x - Math.sign(x) * 0.06, z: -0.06, tint: linear(s.look.board), grime: 0.1 },
    );
  },
};
