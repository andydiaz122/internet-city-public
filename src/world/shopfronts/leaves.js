// Autumn gets onto everything: a few leaves the wind has carried up from the gutter, on steps, in doorways and on the awnings.
import { linear } from '../../geometry/colour.js';
import { once, Shape, triangle } from './kit.js';

const COLOURS = ['#fbd42a', '#f4c21c', '#f4c21c', '#e3a812', '#d3900f', '#b87420', '#8a5526', '#b9b13c'].map(linear);

const LIFT = 0.004;

/** A ginkgo leaf like those on the pavement: a notched fan with its rim curled up, its foot at the origin, facing +z. */
const fan = () =>
  once('fallen-leaf', [], () => {
    const m = new Shape(), reach = [0.043, 0.051, 0.054, 0.04, 0.054, 0.051, 0.043];
    const rim = reach.map((q, i) => {
      const a = (i / 3 - 1) * 1.15;
      return [Math.sin(a) * q, Math.cos(a) * q, q * q * (i % 2 ? 2 : 5)];
    });
    const lean = ([x, y]) => [-x * 6, -y * 3, 1];
    rim.slice(1).forEach((p, i) => triangle(m, [0, 0, 0], rim[i], p, lean([(p[0] + rim[i][0]) / 2, (p[1] + rim[i][1]) / 2]), [[0, 0], rim[i], p]));
    return m.build();
  });

/** @param spots [{x, y, z, slope}]: where they lie; slope: how far the ground there leans toward the street, in radians */
export function leaves(b, r, spots) {
  for (const { x, y, z, slope = 0 } of spots)
    b.add('stucco', fan(), {
      x,
      y: y + LIFT,
      z,
      rx: slope - Math.PI / 2,
      rz: r.range(0, 6.28),
      s: r.range(0.95, 1.45),
      tint: r.pick(COLOURS),
      grime: r.range(0, 0.25),
    });
}
