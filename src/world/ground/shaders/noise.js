// Repeating noise for baked textures. `period` is the number of cells after which the pattern starts again.
import { Fn, Loop, dot, float, floor, fract, hash, int, mix, normalize, vec2, vec4 } from 'three/tsl';

/** A repeatable random number per whole-numbered cell. */
export const cellHash = (cell, period, salt = 0) => {
  const c = cell.mod(period);
  return hash(c.x.add(c.y.mul(period.x)).add(salt * 65537 + 3));
};

/** Smooth value noise, 0..1. */
export const smooth = (p, period, salt = 0) => {
  const i = floor(p), f = fract(p), u = f.mul(f).mul(f).mul(f.mul(f.mul(6).sub(15)).add(10));
  const h = (x, y) => cellHash(i.add(vec2(x, y)), period, salt);
  return mix(mix(h(0, 0), h(1, 0), u.x), mix(h(0, 1), h(1, 1), u.x), u.y);
};

/** Several octaves of it, still repeating. `at` is 0..1 over the sheet, `cells` a vec2 of whole numbers. */
export function clouds(at, cells, { octaves = 4, gain = 0.5, salt = 0 } = {}) {
  let sum = float(0), weight = 0, k = 1;
  for (let o = 0; o < octaves; o++) {
    const w = gain ** o, period = vec2(cells.x.mul(k), cells.y.mul(k));
    sum = sum.add(smooth(at.mul(period), period, salt + o * 7).mul(w));
    weight += w;
    k *= 2;
  }
  return sum.div(weight);
}

/** Cells grown from scattered seeds: x = distance to the seed, y = distance to the nearest border, z = random number of the cell. */
export const cells = Fn(([p, period, salt]) => {
  const n = floor(p).toVar(), f = fract(p).toVar();
  const seed = (cell) => vec2(hash(cell.mod(period).x.add(cell.mod(period).y.mul(period.x)).add(salt)), hash(cell.mod(period).x.add(cell.mod(period).y.mul(period.x)).add(salt).add(40009)));
  const nearest = float(9).toVar(), toNearest = vec2(0).toVar(), at = vec2(0).toVar();
  Loop({ start: int(-1), end: int(1), name: 'x', condition: '<=' }, ({ x }) => {
    Loop({ start: int(-1), end: int(1), name: 'y', condition: '<=' }, ({ y }) => {
      const g = vec2(float(x), float(y)).toVar(), r = g.add(seed(n.add(g))).sub(f).toVar(), d = dot(r, r).toVar();
      const closer = d.lessThan(nearest).toVar();
      nearest.assign(closer.select(d, nearest));
      toNearest.assign(closer.select(r, toNearest));
      at.assign(closer.select(g, at));
    });
  });
  const border = float(9).toVar();
  Loop({ start: int(-2), end: int(2), name: 'i', condition: '<=' }, ({ i }) => {
    Loop({ start: int(-2), end: int(2), name: 'j', condition: '<=' }, ({ j }) => {
      const g = at.add(vec2(float(i), float(j))).toVar(), r = g.add(seed(n.add(g))).sub(f).toVar(), apart = r.sub(toNearest).toVar();
      const d = dot(toNearest.add(r).mul(0.5), normalize(apart.add(1e-6)));
      border.assign(dot(apart, apart).greaterThan(1e-5).select(border.min(d), border));
    });
  });
  const own = n.add(at).mod(period);
  return vec4(nearest.sqrt(), border, hash(own.x.add(own.y.mul(period.x)).add(salt).add(90001)), 0);
});

/** Slope of a height function (metres) as the xy of a normal, 0..1 encoded; `step` in 0..1 of the sheet, `metres` the sheet's size. */
export function slope(height, at, step, metres, strength = 1) {
  const here = height(at).toVar(), k = strength / (step * metres);
  return vec2(here.sub(height(at.add(vec2(step, 0)))), here.sub(height(at.add(vec2(0, step))))).mul(k).clamp(-1, 1).mul(0.5).add(0.5);
}
