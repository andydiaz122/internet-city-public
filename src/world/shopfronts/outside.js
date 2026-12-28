// What is carried out onto the sidewalk every morning.
import { linear, scaleTint } from '../../geometry/colour.js';
import { tube } from '../../geometry/shapes.js';
import { addPlants } from '../plants.js';
import { bench, chalkBoard, crate, letterPile, pumpkin } from './fixtures.js';
import { ball, bookRow } from './goods/parts.js';
import { lathe, once, post, sawn, slab } from './kit.js';
import { age } from './lettering.js';
import { lit } from './room.js';

const KEEP_CLEAR = ['door', 'flat', 'side', 'page'];

/** Hands out the free stretches of wall, as near to the door as there is room, and remembers what stands where. */
function sidewalk(L) {
  const taken = [], free = [];
  let at = -L.length / 2 + 0.04;
  const edge = (o) => (o.kind === 'page' ? 0.02 : -0.02);
  const keep = L.bays.filter((o) => KEEP_CLEAR.includes(o.kind)).map((o) => [o.x - o.w / 2 - edge(o), o.x + o.w / 2 + edge(o)]).sort((p, q) => p[0] - q[0]);
  for (const [x0, x1] of [...keep, [L.length / 2 - 0.04, 0]]) {
    if (x0 - at > 0.2) free.push([at, x0]);
    at = x1;
  }
  const doorX = (L.bays.find((o) => o.kind === 'door') || L.bays[0]).x;
  const claim = (w, z, d) => {
    let best = null;
    for (const f of free) {
      if (f[1] - f[0] < w) continue;
      const x = Math.min(f[1] - w / 2, Math.max(f[0] + w / 2, doorX));
      if (!best || Math.abs(x - doorX) < Math.abs(best.x - doorX)) best = { x, f };
    }
    if (!best) return null;
    const { x, f } = best;
    free.splice(free.indexOf(f), 1);
    if (x - w / 2 - f[0] > 0.2) free.push([f[0], x - w / 2]);
    if (f[1] - x - w / 2 > 0.2) free.push([x + w / 2, f[1]]);
    taken.push({ x, z, w, d });
    return x;
  };
  return { taken, claim, doorX, longest: () => Math.max(0, ...free.map((f) => f[1] - f[0])) };
}

const VARNISH = [1.6, 1.5, 1.4];

const PUT = {
  pots(s, { claim }) {
    for (let i = 0; i < 2; i++) {
      const size = s.r.range(0.55, 0.8), x = claim(size * 0.62, 0.3, size * 0.6);
      if (x !== null) addPlants(s.b, { kind: 'pot', size, seed: `${s.spec.seed}-pot${i}`, x, z: s.face + 0.24 });
    }
  },
  topiary(s, { claim }) {
    for (let i = 0; i < 2; i++) {
      const x = claim(0.5, 0.32, 0.5);
      if (x !== null) addPlants(s.b, { kind: 'pot', size: 0.95, seed: `${s.spec.seed}-topiary`, x, z: s.face + 0.27 });
    }
  },
  bench(s, { claim, longest }) {
    const w = [1.6, 1.25, 1.05].find((v) => longest() > v + 0.05);
    if (w) bench(s.b, { x: claim(w, 0.38, 0.6), z: s.face + 0.32, w, paint: s.r.chance(0.5) ? scaleTint(s.paint, 1.1) : null });
  },
  chalk(s, { claim, doorX }) {
    const x = claim(0.7, 0.38, 0.5);
    if (x !== null)
      chalkBoard(s.b, s.ctx, {
        x,
        z: 0.4,
        ry: s.r.range(0.12, 0.3) * (x > doorX ? -1 : 1),
        lines: s.look.chalk || [['open', 'chalk', 0.5]],
        seed: s.spec.seed,
      });
  },
  crates(s, { claim }) {
    const x = claim(0.62, 0.3, 0.44);
    if (x === null) return;
    crate(s.b, { x, z: 0.31, ry: 0.06, fill: (v, w, d) => contents(s, v, w, d) });
    crate(s.b, { x: x + 0.03, y: 0.245, z: 0.3, ry: -0.09, fill: (v, w, d) => contents(s, v, w, d, true) });
  },
  pumpkins(s, { claim }) {
    const x = claim(0.8, 0.32, 0.5);
    if (x === null) return;
    for (const [dx, z, size] of [[-0.22, 0.32, 0.17], [0.12, 0.36, 0.2], [-0.02, 0.56, 0.12], [0.32, 0.52, 0.13], [0, 0.22, 0.13]])
      pumpkin(s.b, s.r, { x: x + dx, z, size });
  },
  papers(s, { claim }) {
    const x = claim(0.72, 0.3, 0.44);
    if (x === null) return;
    crate(s.b, {
      x,
      z: 0.3,
      w: 0.66,
      h: 0.42,
      d: 0.36,
      fill: (v, w) => {
        const wide = w / 2 - 0.03;
        for (const q of [-0.5, 0.5]) {
          for (let k = 0; k < 9; k++)
            v.add('stucco', slab(wide, 0.022, 0.3, 0.004), {
              x: (q * w) / 2,
              y: 0.17 + k * 0.023,
              rx: 0.02,
              ry: s.r.range(-0.03, 0.03),
              tint: [0.78, 0.74, 0.64],
              grime: 0.1,
            });
          lit(v, slab(wide, 0.004, 0.3), {
            x: (q * w) / 2,
            y: 0.383,
            picture: 'newspaper',
            key: 'lying',
            fit: (a, c) => [a / wide + 0.5, c / 0.3 + 0.5],
            light: 0,
            day: 1,
            rough: 0.9,
          });
        }
      },
    });
  },
  books(s, { claim }) {
    const x = claim(0.95, 0.3, 0.4);
    if (x === null) return;
    const v = s.b.at({ x, z: 0.3 });
    for (const y of [0.3, 0.66]) {
      v.add('wood_varnished', slab(0.92, 0.024, 0.3), { y, tint: VARNISH, grime: 0.1 });
      bookRow({ b: v }, -0.43, 0.43, y + 0.012, 0.03, { h: 0.23 });
    }
    for (const q of [-1, 1]) v.add('wood_varnished', post(0.026, 0.95, 0.31), { x: q * 0.46, tint: VARNISH, grime: 0.2 });
  },
  tables(s, { claim }) {
    for (let i = 0; i < 2; i++) {
      const x = claim(1.3, 0.42, 0.62);
      if (x !== null) cafeTable(s, x, 0.42);
    }
  },
  bags(s, { claim }) {
    const x = claim(0.9, 0.3, 0.5), sack = [[0.1, 0], [0.8, 0.05], [1, 0.35], [0.92, 0.8], [0.55, 1.15], [0.16, 1.32], [0.12, 1.42], [0.26, 1.56], [0, 1.58]];
    if (x === null) return;
    for (const [dx, z, k] of [[-0.2, 0.26, 0.24], [0.2, 0.28, 0.27], [0, 0.48, 0.2]])
      s.b.add('metal_painted', lathe('bag', sack, 9), { x: x + dx, z, s: k, ry: dx * 7, tint: [0.02, 0.021, 0.024], grime: 0.1 });
  },
  letters(s, { doorX }) {
    letterPile(s.b, s.r, { x: doorX, z: -0.1, y: 0.02, n: 14 });
  },
  barricade(s, { claim }) {
    const x = claim(1.5, 0.5, 0.3);
    if (x !== null) barricade(s, x, 0.5);
  },
};

/** Things close to the wall, clear of the doors and of the page. Returns what they stand on. */
export function outside(s) {
  const place = sidewalk(s.L);
  for (const what of s.look.out) PUT[what]?.(s, place);
  return place.taken;
}

const SLEEVES = ['#7a2f2a', '#2f4d5a', '#c9a24a', '#e8dfc8', '#1f1f1f', '#a8562f'],
  FRUIT = [['#b5342a', '#a8302a', '#c2562c'], ['#a8b04a', '#bcb552', '#93a53f'], ['#d8902a', '#cf7c1e', '#dba034']];

function contents({ r, look }, v, w, d, top = false) {
  const { goods } = look;
  if (goods === 'records')
    for (let i = 0; i < 22; i++)
      lit(v, slab(0.31, 0.31, 0.007), { y: 0.17, z: -d / 2 + 0.02 + (i * (d - 0.04)) / 22, rx: -0.12, tint: linear(r.pick(SLEEVES)), light: 0, day: 0.9 });
  else if (goods === 'books' || goods === 'overflowing') bookRow({ b: v }, -w / 2 + 0.02, w / 2 - 0.02, 0, 0, { h: 0.22 });
  else {
    // fruit, heaped in the upper crate; of the lower one only the front row shows between the slats
    const sort = r.pick(FRUIT),
      pitch = (w - 0.11) / 3,
      lay = (x, y, z) => v.add('stucco', ball(0.052, 7), { x, y, z, sy: 0.92, ry: r.range(0, 3), tint: linear(r.pick(sort)) });
    for (let i = 0; i < 4; i++) for (const z of top ? [-0.1, 0, 0.1] : [d / 2 - 0.06]) lay((i - 1.5) * pitch, (top ? 0.15 : 0.1) + r.range(-0.01, 0.012), z);
    if (top) for (const q of [-1, 0, 1]) lay(q * pitch * r.range(0.8, 1.1), 0.226, r.range(-0.05, 0.05));
  }
}

/** Round flat top, its middle at the origin, facing up. On a lathe the grain would wind around the middle like the ribs of an umbrella. */
const roundTop = (radius, thick, sides) =>
  once('round-top', [radius, thick, sides], () =>
    sawn(
      Array.from({ length: sides }, (_, i) => {
        const a = (i / sides) * Math.PI * 2;
        return [Math.cos(a) * radius, Math.sin(a) * radius];
      }),
      thick,
      { back: false },
    ).rotateX(-Math.PI / 2),
  );

function cafeTable(s, x, z) {
  const v = s.b.at({ x, z }), iron = { tint: scaleTint(s.paint, 0.9), grime: 0.1 };
  v.add('stone_trim', roundTop(0.29, 0.025, 20), { y: 0.7325, ry: s.r.range(0, 3), tint: [1.4, 1.42, 1.45], grime: 0.1 });
  v.add('steel', lathe('table-rim', [[0.285, 0], [0.297, 0.004], [0.297, 0.024], [0.288, 0.027]], 20), { y: 0.719 });
  v.add('metal_painted', lathe('table-leg', [[0.2, 0], [0.19, 0.02], [0.04, 0.05], [0.022, 0.09], [0.022, 0.7], [0.07, 0.72]], 10), iron);
  for (const q of [-1, 1]) {
    const c = v.at({ x: q * 0.48, ry: q * -1.25 }),
      bend = (name, points, radius, sides) => c.add('metal_painted', once(name, [], () => tube(points, radius, { sides })), iron);
    c.add('wood_varnished', roundTop(0.18, 0.022, 16), { y: 0.451, tint: [1.7, 1.6, 1.5], grime: 0.1 });
    for (const [lx, lz] of [[0.13, 0.13], [-0.13, 0.13], [0.13, -0.13], [-0.13, -0.13]])
      bend(`chair-leg${lx}${lz}`, [[lx * 1.35, 0, lz * 1.35], [lx, 0.44, lz]], 0.011, 5);
    bend(
      'chair-back',
      [[-0.15, 0.44, -0.12], [-0.17, 0.72, -0.17], [-0.1, 0.86, -0.2], [0, 0.89, -0.21], [0.1, 0.86, -0.2], [0.17, 0.72, -0.17], [0.15, 0.44, -0.12]],
      0.012,
      5,
    );
    bend('chair-splat', [[-0.07, 0.46, -0.13], [-0.06, 0.66, -0.17], [0, 0.78, -0.2], [0.06, 0.66, -0.17], [0.07, 0.46, -0.13]], 0.008, 5);
  }
  lit(
    v,
    lathe('cup-out', [[0.022, 0], [0.036, 0.045], [0.034, 0.06], [0, 0.05]], 9),
    { x: 0.09, y: 0.746, z: 0.05, tint: [0.85, 0.83, 0.78], light: 0, day: 1, rough: 0.2 },
  );
}

function barricade(s, x, z) {
  const v = s.b.at({ x, z, ry: 0.06 });
  for (const q of [-1, 1])
    for (const k of [-1, 1])
      v.add(
        'metal_painted',
        once('trestle', [k], () => tube([[0, 0, k * 0.2], [0, 0.98, 0]], 0.018, { sides: 5 })),
        { x: q * 0.55, tint: [0.45, 0.42, 0.36], grime: 0.3 },
      );
  for (const y of [0.86, 0.5]) {
    v.add('wood_painted', slab(1.36, 0.2, 0.024, 0.004), { y, z: 0.03, tint: [0.72, 0.7, 0.64], grime: 0.25 });
    s.ctx.signs.add(v, { width: 1.34, height: 0.185, y, z: 0.0435, sharpness: 120 }, (g, W, H) => {
      g.fillStyle = '#c8451f';
      for (let i = -1; i < 9; i++) {
        const from = i * 17;
        g.beginPath();
        g.moveTo(from, H);
        g.lineTo(from + 8.5, H);
        g.lineTo(from + 8.5 + H, 0);
        g.lineTo(from + H, 0);
        g.fill();
      }
      age(g, W, H, 1.4, 'stripes');
    });
  }
  for (const q of [-0.55, 0.55])
    lit(
      v,
      lathe('beacon', [[0.045, 0], [0.05, 0.02], [0.05, 0.07], [0.03, 0.1], [0, 0.105]], 10),
      { x: q, y: 0.98, tint: [1, 0.5, 0.08], glow: q > 0 ? 2.6 : 0.15, light: 0.3 },
    );
}
