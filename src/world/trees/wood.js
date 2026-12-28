// Turns a grown skeleton into bark-covered tubes, in several levels of detail that share the same centre lines.
import { BufferAttribute, BufferGeometry, Vector3 } from 'three/webgpu';
import { random } from '../../geometry/random.js';
import { WOOD } from './thinning.js';

const FOREVER = 1e4, NEAR = WOOD[2];

// One line per start in WOOD, one number per kind of wood: stems, limbs, side branches, twigs.
const DETAIL = [
  { sides: [26, 9, 4, 3], every: [1, 1, 1, 1], keep: [1, 1, 1, 1] },
  { sides: [16, 7, 3, 3], every: [1, 1, 1, 2], keep: [1, 1, 1, 0.95] },
  { sides: [10, 4, 3, 3], every: [2, 2, 2, 3], keep: [1, 1, 1, 0.2] },
  { sides: [6, 3, 3, 0], every: [4, 4, 5, 9], keep: [1, 1, 0.4, 0] },
];

/** Thin wood narrows to nothing just before the geometry that no longer has it takes over. */
function vanishing(level, rank) {
  if (level < 2) return FOREVER;
  if (level === 2) return rank < DETAIL[3].keep[2] ? FOREVER : NEAR + 10 + (1 - rank) * 34;
  return rank < DETAIL[2].keep[3] ? NEAR + 4 + (DETAIL[2].keep[3] - rank) * 70 : 8 + (1 - rank) * 16; // few of them last: many lines thinner than a pixel blink while one walks
}

// Nothing outlasts what it grows from, or it would hang in the air.
const lasting = (b) => Math.min(vanishing(b.level, b.rank), b.parent ? lasting(b.parent) : FOREVER);
const kept = (b, keep) => b.rank < keep[b.level] && (!b.parent || kept(b.parent, keep));

const BARK = { round: 0.55, up: 0.9 }; // metres after which the picture of the bark repeats

/** Where the roots leave the foot of a trunk, uneven as they are: (angle round the trunk) => 0..1. */
function rootsOf(name) {
  const r = random(`${name}-roots`), n = r.int(4, 5), start = r() * 6.283;
  const roots = Array.from({ length: n }, (_, i) => ({ at: start + ((i + r.range(-0.2, 0.2)) / n) * 6.283, strong: r.range(0.55, 1), wide: r.range(0.34, 0.5) }));
  return (t) => roots.reduce((sum, { at, strong, wide }) => sum + strong * Math.exp(-((Math.atan2(Math.sin(t - at), Math.cos(t - at)) / wide) ** 2)), 0);
}

const byte = (x) => Math.round(Math.max(0, Math.min(1, x)) * 255);

/** Moves a point of a limb onto the round stem it grows from and gives it the stem's normal there, so that no edge shows. */
const from = new Vector3(), beside = new Vector3();
function wrap({ at, out, stem }, k, spot, normal) {
  if (k < 0.02) return;
  from.subVectors(spot, at).setY(0);
  const l = Math.min(stem * 0.98, beside.copy(from).addScaledVector(out, -from.dot(out)).length());
  spot.addScaledVector(out, -(stem - Math.sqrt(stem * stem - l * l)) * k);
  normal.lerp(from.subVectors(spot, at).setY(0).normalize(), k ** 1.5).normalize();
}

export function woodGeometry(tree, detail) {
  const { sides, every, keep } = DETAIL[detail];
  const P = [], N = [], U = [], W = [], S = [], I = [];
  const d = new Vector3(), side = new Vector3(), up = new Vector3(), normal = new Vector3(), spot = new Vector3(), roots = rootsOf(tree.habit.name);
  for (const b of tree.branches) {
    if (!sides[b.level] || !kept(b, keep)) continue;
    const n = b.points.length, count = b.level === 0 && b.rank === 0 && b.points[0].y > 0.1 ? Math.max(5, Math.ceil(sides[0] * 0.7)) : sides[b.level];
    const picks = [];
    for (let i = 0; i < n; i += every[b.level]) picks.push(i);
    if (picks.at(-1) !== n - 1) picks.push(n - 1);
    const girth = Math.PI * 2 * b.radii[Math.min(n - 1, b.level ? (b.tall ? 8 : 0) : 6)], times = Math.max(1, Math.round(girth / BARK.round)); // the bark meets itself behind the trunk
    const upward = (Math.max(0.3, girth / times) * BARK.up) / BARK.round, gone = lasting(b), foot = b.level === 0 && b.rank === 0 && b.points[0].y < 0.1;
    let previous = -1;
    picks.forEach((i, ring) => {
      d.subVectors(b.points[Math.min(n - 1, i + 1)], b.points[Math.max(0, i - 1)]).normalize();
      if (ring === 0) side.set(1, 0, 0).addScaledVector(d, -d.x).normalize(); else side.addScaledVector(d, -side.dot(d)).normalize();
      up.crossVectors(side, d).normalize();
      const p = b.points[i], base = P.length / 3, before = picks[Math.max(0, ring - 1)], after = picks[Math.min(picks.length - 1, ring + 1)];
      const slope = (b.radii[after] - b.radii[before]) / Math.max(1e-4, b.run[after] - b.run[before]), tall = b.tall ? b.tall[i] : 1;
      for (let s = 0; s <= count; s++) {
        const t = (s / count) * Math.PI * 2, c = Math.cos(t), k = Math.sin(t);
        // Never quite round; at the ground the roots leave it in ridges that go on up the trunk for a while.
        const swell = b.level === 0 ? 1 + 0.035 * Math.sin(3 * t + p.y * 0.5) + 0.022 * Math.sin(5 * t + 1.3 - p.y * 0.8) + (foot ? roots(t) * (0.72 * Math.exp(-p.y / 0.17) + 0.22 * Math.exp(-p.y / 0.6)) : 0) : 1;
        const x = side.x * c + up.x * k, y = side.y * c + up.y * k, z = side.z * c + up.z * k, radius = b.radii[i] * swell;
        spot.set(p.x + x * radius, p.y + y * radius * tall, p.z + z * radius);
        normal.set(x, y / tall, z).normalize().addScaledVector(d, -slope).normalize();
        if (b.saddle) wrap(b.saddle, b.saddle.k[i], spot, normal);
        P.push(spot.x, spot.y, spot.z);
        N.push(normal.x, normal.y, normal.z);
        U.push((s / count) * times, b.run[i] / upward);
        W.push(radius, gone, b.level, b.rank);
        S.push(byte(b.limb[i]), byte(b.twig[i]), byte(b.phase), byte(p.y / tree.habit.height));
      }
      if (previous >= 0) for (let s = 0; s < count; s++) {
        const a = previous + s, e = base + s;
        I.push(a, e + 1, a + 1, a, e, e + 1);
      }
      previous = base;
    });
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2));
  g.setAttribute('wood', new BufferAttribute(new Float32Array(W), 4)); // radius, distance at which it is gone, level, rank
  g.setAttribute('sway', new BufferAttribute(new Uint8Array(S), 4, true)); // limb, twig, phase, height
  g.setIndex(I);
  return g;
}
