// Manhole covers: the utilities under this city carry protocols.
import { LID } from './shaders/atlas.js';
import { covers, seeded } from './layout.js';

const SIDES = 40;

/** @param heightAt (a, b) => height of the ground there */
export function layCovers(decals, where, heightAt) {
  const r = seeded('covers-' + where);
  for (const { name, a, b } of covers(where)) {
    const i = LID.names.indexOf(name), turn = r.range(-0.6, 0.6), R = LID.frame, column = i % LID.columns, row = Math.floor(i / LID.columns);
    const at = (radius, angle, lift) => {
      const x = Math.cos(angle) * radius, y = Math.sin(angle) * radius, k = Math.min(1, R / Math.max(radius, 1e-6)), c = Math.cos(turn), s = Math.sin(turn);
      const u = ((x * k * c + y * k * s) / R) * 0.499 + 0.5, v = ((y * k * c - x * k * s) / R) * 0.499 + 0.5;
      return decals.vertex([a + x, heightAt(a + x, b + y) + lift, b + y], radius > R ? [Math.cos(angle) * 0.7, 0.7, Math.sin(angle) * 0.7] : [0, 1, 0], (column + u) / LID.columns, (LID.rows - 1 - row + v) / LID.rows);
    };
    const middle = at(0, 0, 0.006);
    for (let k = 0; k < SIDES; k++) {
      const p = (k / SIDES) * Math.PI * 2, q = ((k + 1) / SIDES) * Math.PI * 2, i0 = at(R, p, 0.006), i1 = at(R, q, 0.006), o0 = at(R + 0.006, p, -0.004), o1 = at(R + 0.006, q, -0.004);
      decals.index.push(middle, i0, i1, i0, o0, o1, i0, o1, i1);
    }
  }
}
