// The body of a pigeon: a skin round a bent spine, two wings that know how they lie folded and how they lie spread, tail, legs, and on one
// leg the capsule with the packet (RFC 1149). Metres; it looks to +z and stands on y = 0. What bends where: materials/recipes/furniture.js.
import { BufferAttribute, BufferGeometry, Vector3 } from 'three/webgpu';
import { linear } from '../../geometry/colour.js';

export const BIRDS = 26;
/** Joints, for the shader as well. */
export const JOINT = { shoulder: 0.034, elbow: 0.13, back: 0.148, neck: [0.132, 0.05], hip: 0.082 };

const GREY = linear('#7d858f'), PALE = linear('#8d959d'), DARK = linear('#4c525c'), NECK = linear('#5b6270'), BAND = linear('#2e3138'), WHITE = linear('#d5d8da');
const FEET = linear('#c0554c'), BEAK = linear('#4a4644'), CERE = linear('#d9d2c8'), TIN = linear('#e8e4d8'), SEAL = linear('#c4281c');
const SIDES = 7;
// Along the spine: y, z, half width, half height, colour, how much it belongs to the neck
const SPINE = [
  [0.092, -0.108, 0.017, 0.009, PALE, 0], [0.1, -0.072, 0.04, 0.031, WHITE, 0], [0.105, -0.012, 0.054, 0.049, GREY, 0], [0.12, 0.042, 0.05, 0.05, GREY, 0.12],
  [0.15, 0.066, 0.034, 0.034, NECK, 0.5], [0.181, 0.076, 0.0215, 0.021, NECK, 0.85], [0.206, 0.086, 0.0205, 0.0205, DARK, 1], [0.207, 0.103, 0.0125, 0.0125, DARK, 1], [0.202, 0.112, 0.0055, 0.005, CERE, 1],
];
// Four stations from the shoulder to the tip. folded: x, y, z of the upper and of the lower edge; spread: x from the middle, z of the leading and of the trailing edge
const WING = [
  { folded: [[0.036, 0.158, 0.046], [0.05, 0.112, 0.05]], spread: [0.034, 0.066, -0.06] },
  { folded: [[0.03, 0.156, -0.02], [0.06, 0.092, -0.012]], spread: [0.164, 0.088, -0.062] },
  { folded: [[0.018, 0.132, -0.085], [0.043, 0.09, -0.078]], spread: [0.268, 0.058, -0.052] },
  { folded: [[0.008, 0.11, -0.142], [0.014, 0.1, -0.146]], spread: [0.345, -0.012, -0.05] },
];

/** Attributes: position, normal, uv, color as everywhere (color's fourth number is not dirt but how much a spot shimmers), spread (a wing
 *  vertex when the wing is open), part (wing, leg, tail, neck: how much it belongs to each; the sign of wing and leg is the side). */
export function pigeonShape() {
  const at = { position: [], normal: [], uv: [], color: [], spread: [], part: [] }, index = [];
  const point = (p, n, { uv = [0, -1], tint, shimmer = 0, spread = p, part = [0, 0, 0, 0] }) => {
    at.position.push(...p); at.normal.push(...n); at.uv.push(...uv); at.color.push(...tint.map((c) => Math.sqrt(c / 2)), shimmer); at.spread.push(...spread); at.part.push(...part);
    return at.position.length / 3 - 1;
  };
  // ---- skin ----
  const rings = SPINE.map(([y, z, wide, high, tint, neck], i) => {
    const [y0, z0] = SPINE[Math.max(0, i - 1)], [y1, z1] = SPINE[Math.min(SPINE.length - 1, i + 1)], l = Math.hypot(y1 - y0, z1 - z0), up = [(z1 - z0) / l, -(y1 - y0) / l];
    return Array.from({ length: SIDES }, (_, k) => {
      const a = (k / SIDES) * 2 * Math.PI + Math.PI / 2, c = Math.cos(a), s = Math.sin(a), belly = s < -0.3 && neck < 0.2 ? PALE : tint;
      return point([c * wide, y + up[0] * s * high, z + up[1] * s * high], [c, up[0] * s, up[1] * s], { tint: belly, shimmer: neck > 0.4 && neck < 0.9 ? 1 : 0, part: [0, 0, 0, neck] });
    });
  });
  for (let i = 1; i < rings.length; i++) for (let k = 0; k < SIDES; k++) { const a = rings[i - 1], b = rings[i], n = (k + 1) % SIDES; index.push(a[k], b[k], a[n], a[n], b[k], b[n]); }
  const tip = point([0, 0.197, 0.131], [0, -0.3, 1], { tint: BEAK, part: [0, 0, 0, 1] }), beak = rings.at(-1);
  for (let k = 0; k < SIDES; k++) index.push(beak[k], tip, beak[(k + 1) % SIDES]);
  // ---- wings ----
  for (const side of [-1, 1]) {
    const rows = WING.map(({ folded, spread: [x, lead, trail] }, i) => folded.map(([fx, fy, fz], edge) => point([fx * side, fy, fz], [side * 0.85, 0.5, 0], {
      uv: [i / 3, edge ? 1 : 0], tint: i === 3 ? BAND : i === 2 ? GREY : PALE, spread: [x * side, JOINT.back, edge ? trail : lead], part: [side, 0, 0, 0],
    })));
    for (let i = 1; i < rows.length; i++) index.push(rows[i - 1][0], rows[i - 1][1], rows[i][0], rows[i][0], rows[i - 1][1], rows[i][1]);
  }
  // ---- tail: grey with a dark band at its end ----
  const fan = [[-0.1, 0.012, GREY], [-0.155, 0.021, GREY], [-0.156, 0.021, BAND], [-0.178, 0.022, BAND]].map(([z, wide, tint]) => [-1, 1].map((s) => point([s * wide, 0.094 + z * 0.02, z], [0, 1, 0], { tint, part: [0, 0, 1, 0] })));
  for (let i = 1; i < fan.length; i++) index.push(fan[i - 1][0], fan[i - 1][1], fan[i][0], fan[i][0], fan[i - 1][1], fan[i][1]);
  // ---- legs, and the capsule on the right one ----
  const post = (x, z, r, y0, y1, sides, tint, part) => { const ends = [y0, y1].map((y) => Array.from({ length: sides }, (_, k) => { const a = (k / sides) * 2 * Math.PI; return point([x + Math.cos(a) * r, y, z + Math.sin(a) * r], [Math.cos(a), 0, Math.sin(a)], { tint, part }); })); for (let k = 0; k < sides; k++) index.push(ends[0][k], ends[1][k], ends[0][(k + 1) % sides], ends[0][(k + 1) % sides], ends[1][k], ends[1][(k + 1) % sides]); };
  for (const side of [-1, 1]) {
    const x = side * 0.021, part = [0, side, 0, 0], toe = (dx, dz) => point([x + dx, 0.003, 0.004 + dz], [0, 1, 0], { tint: FEET, part });
    post(x, 0.004, 0.0042, 0, 0.078, 3, FEET, part);
    index.push(toe(-0.004, 0), toe(0.004, 0), toe(0, 0.036), toe(0, -0.004), toe(0.003, 0.004), toe(0.022, 0.026), toe(0, -0.004), toe(-0.022, 0.026), toe(-0.003, 0.004));
  }
  post(0.021, 0.004, 0.0098, 0.026, 0.056, 6, TIN, [0, 1, 0, 0]);
  post(0.021, 0.004, 0.0103, 0.037, 0.045, 6, SEAL, [0, 1, 0, 0]);
  const g = new BufferGeometry(), size = { position: 3, normal: 3, uv: 2, color: 4, spread: 3, part: 4 };
  for (const [name, list] of Object.entries(at)) g.setAttribute(name, new BufferAttribute(new Float32Array(list), size[name]));
  g.setIndex(index);
  const n = g.attributes.normal, v = new Vector3();
  for (let i = 0; i < n.count; i++) { v.fromBufferAttribute(n, i).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
