// Beams, name boards and walls that several shopfronts share.
import { BufferAttribute } from 'three/webgpu';
import { wallWithOpenings } from '../../../geometry/shapes.js';
import { once, post, run, soiled } from '../kit.js';
import { DESIGNS } from '../layout.js';
import { band } from '../parts.js';

const hole = (s, bay, f = DESIGNS[s.L.design].frame) =>
  bay.kind === 'page' || bay.kind === 'window' ? [s.L.bands.sill - f, s.L.bands.top + f] : [0, s.L.bands.top + f];

export const glazed = (bay) => bay.kind === 'page' || bay.kind === 'window';

/** Turn the bricks of an arch on end. */
export const upended = (g) => {
  const { uv } = g.attributes, a = new Float32Array(uv.count * 2);
  for (let i = 0; i < uv.count; i++) {
    a[i * 2] = uv.getY(i);
    a[i * 2 + 1] = uv.getX(i);
  }
  g.setAttribute('uv', new BufferAttribute(a, 2));
  return g;
};

export const BEHIND = 0.12; // beams reach up behind the fascia, or one could look over them from close by

export function header(s, bay, material, { z = -0.03, back = 0.3, trim = true } = {}) {
  const y0 = s.L.bands.top + DESIGNS[s.L.design].frame, y1 = s.L.bands.fascia[0], h = y1 - y0;
  s.b.add(material, post(bay.w, h + BEHIND, back), { x: bay.x, y: y0, z: z - back / 2, tint: s.paint, grime: 0.06 });
  if (trim && h > 0.05)
    s.b.add(
      material,
      run('header-bead', [[0, 0], [0.022, 0.004], [0.026, 0.016], [0.012, 0.03], [0, 0.034]], bay.w),
      { x: bay.x, y: y0 + h * 0.3, z, tint: s.trim },
    );
}

/** Fascia board along the building: leans a little toward the street so it can be read from below. */
export function fascia(s, material, { lean = 0.04, proud = 0.05, tint, edge = true }) {
  const [y0, y1] = s.L.bands.fascia, h = y1 - y0;
  if (h < 0.06) return;
  band(s.b, material, 'fascia', [[0, 0], [proud, 0], [proud + lean, h], [0, h]], s.spec, { y: y0, tint, grime: 0.05 });
  if (edge)
    band(
      s.b,
      material,
      'fascia-lip',
      [[0, -0.05], [proud + 0.012, -0.05], [proud + 0.03, -0.035], [proud + 0.03, -0.012], [proud + 0.008, 0.012], [proud, 0.02]],
      s.spec,
      { y: y0, short: 0.002, tint: s.trim, grime: 0.08 },
    );
}

/** Free wall with holes for every bay: masonry fronts. */
export function wall(s, material, tint, { reveal, rise = 0, y1, name }) {
  const openings = s.L.bays.map((bay) => {
    const [a, b] = hole(s, bay), up = rise ? Math.min(rise, bay.w * 0.3) : 0;
    return { x: bay.x, y: a, w: bay.w, h: b - a + up, rise: up };
  });
  const key = [s.L.length, y1, reveal, ...openings.flatMap((o) => Object.values(o))];
  s.b.add(
    material,
    soiled(once('wall-' + name, key, () => wallWithOpenings(s.L.length, y1, openings, { reveal })), y1, { foot: 0.45, head: 0.1 }),
    { tint, grime: 0.08 },
  );
}
