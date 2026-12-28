// Fronts from the joiner and the iron founder: Victorian timber, and slender iron columns with panes from floor to ceiling.
import { linear } from '../../../geometry/colour.js';
import { lathe, post, weathered } from '../kit.js';
import { consoleBracket, cornice, dentils, ironColumn, pilaster, stallRiser } from '../parts.js';
import { fascia, header } from './shared.js';

export const TIMBER = {
  face: 0.08,
  material: 'wood_painted',
  frame: 'timber',
  pier(s, p) {
    pilaster(s.b, {
      x: p.x,
      w: p.w,
      y1: s.L.bands.fascia[0],
      proj: 0.08,
      paint: s.paint,
      trim: s.trim,
      face: s.look.small ? 'flute' : 'panel',
      grime: 0.06 + s.look.worn * 0.5,
    });
    if (p.end) {
      const [y0, y1] = s.L.bands.fascia;
      consoleBracket(s.b, { x: p.x, y: y0, w: Math.min(0.26, p.w - 0.05), h: y1 - y0 - 0.02, out: 0.2, paint: s.paint, trim: s.trim });
    }
  },
  under(s, bay) {
    stallRiser(s.b, { x: bay.x, w: bay.w, y1: s.L.bands.sill - 0.06, paint: s.paint, trim: s.trim, back: 0.4, grime: s.look.worn });
  },
  over(s, bay) {
    header(s, bay, 'wood_painted');
  },
  window(s, bay) {
    const n = Math.max(1, Math.round(bay.w / (s.look.small ? 0.72 : 1.35)));
    return s.look.small ? { cols: n, rows: 3, transom: 0, bar: 0.032 } : { cols: n, transom: 0.62, small: n * 3, stain: s.r.chance(0.5) ? s.trim : null };
  },
  top(s) {
    fascia(s, 'wood_painted', { tint: linear(s.look.board) });
    cornice(s.b, s.spec, 'timber', ...s.L.bands.cornice, { paint: s.paint });
    if (s.L.bands.cornice[1] - s.L.bands.cornice[0] > 0.25)
      dentils(s.b, 'wood_painted', s.spec, { y: s.L.bands.cornice[0] + 0.155, z: 0.03, h: 0.055, d: 0.05, tint: s.trim });
  },
  corner(s, x) {
    s.b.add(
      'wood_painted',
      lathe(
        'corner-post',
        [
          [0.14, 0], [0.14, 0.32], [0.115, 0.34], [0.09, 0.4], [0.075, 0.46], [0.095, 0.52], [0.075, 0.58], [0.082, 1.6], [0.07, s.L.bands.fascia[0] - 0.42],
          [0.09, s.L.bands.fascia[0] - 0.36], [0.075, s.L.bands.fascia[0] - 0.3], [0.13, s.L.bands.fascia[0] - 0.12], [0.14, s.L.bands.fascia[0] - 0.1],
          [0.14, s.L.bands.fascia[0]],
        ],
        14,
      ),
      { x, z: 0, tint: s.paint, grime: 0.1 },
    );
  },
};

export const CAST_IRON = {
  face: 0.09,
  material: 'metal_painted',
  frame: 'timber',
  pier(s, p) {
    const y1 = s.L.bands.fascia[0];
    if (p.end) pilaster(s.b, { x: p.x, w: p.w, y1, proj: 0.09, material: 'metal_painted', paint: s.paint, trim: s.trim, face: 'panel' });
    else {
      s.b.add('granite', post(p.w - 0.004, 0.035, 0.4, 0.008), { x: p.x, z: -0.03, tint: [0.8, 0.8, 0.8], grime: 0.4 });
      s.b.add('metal_painted', weathered(p.w, y1, 0.34), { x: p.x, z: -0.27, tint: s.paint, grime: 0.08 });
      ironColumn(s.b, { x: p.x, z: 0.0, y1, paint: s.paint, trim: s.trim });
    }
  },
  under(s, bay) {
    stallRiser(s.b, {
      x: bay.x,
      w: bay.w,
      y1: s.L.bands.sill - 0.05,
      material: 'metal_painted',
      paint: s.paint,
      trim: s.trim,
      back: 0.42,
      foot: 0.1,
      vent: true,
      grime: s.look.worn,
    });
  },
  over(s, bay) {
    header(s, bay, 'metal_painted');
  },
  window(s, bay) {
    return { cols: Math.max(1, Math.round(bay.w / 1.6)), transom: 0.5, small: Math.max(2, Math.round(bay.w / 0.55)), bar: 0.036 };
  },
  top(s) {
    fascia(s, 'metal_painted', { tint: linear(s.look.board), lean: 0.0, proud: 0.07 });
    cornice(s.b, s.spec, 'iron', ...s.L.bands.cornice, { material: 'metal_painted', paint: s.paint });
    const [y0, y1] = s.L.bands.cornice, h = y1 - y0;
    if (h > 0.25) {
      // brackets at the ends only: between the bays they would hang into the name
      for (const p of s.L.piers)
        if (p.end)
          consoleBracket(s.b, {
            x: p.x,
            y: y0 - 0.02,
            z: 0.03,
            w: 0.13,
            h: h * 0.42 + 0.02,
            out: 0.17,
            material: 'metal_painted',
            paint: s.trim,
            trim: s.paint,
          });
      dentils(s.b, 'metal_painted', s.spec, { y: y0 + h * 0.4, z: 0.05, w: 0.07, h: 0.05, d: 0.09, pitch: 0.2, tint: s.paint });
    }
  },
  corner(s, x) {
    ironColumn(s.b, { x, z: 0, y1: s.L.bands.fascia[0], paint: s.paint, trim: s.trim, thick: 1.25 });
  },
};
