// Leaf sprays: folded cards cut from the ginkgo atlas, shuffled so that any first part of the list is a thinner version
// of the same crown. Distance only shortens the list; the shader shrinks the cards that are about to go and grows the rest.
import { BufferAttribute, BufferGeometry, Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import atlas from '../../../assets/foliage/ginkgo.json';
import { random } from '../../geometry/random.js';

const cellsOf = (kind) => atlas.cells.map((c, i) => ({ ...c, column: i % atlas.columns, row: Math.floor(i / atlas.columns) })).filter((c) => c.kind === kind);
export const CELLS = { rosette: cellsOf('rosette'), shoot: cellsOf('shoot'), spray: cellsOf('spray'), single: cellsOf('single') };

/** Texture coordinates of a point in a cell; the picture's first row is at the top. */
export const cellUv = (cell, x, y) => [(cell.column + x) / atlas.columns, 1 - (cell.row + 1 - y) / atlas.rows];

const right = new Vector3(), normal = new Vector3(), basis = new Matrix4(), q = new Quaternion(), swing = new Quaternion(), Y = new Vector3(0, 1, 0);

/** Outside the sprays are small and many, so that the edge of a crown is lace with sky in it; inside they are big and few. */
const LACE = { from: 0.5, size: 0.74, more: 1.35 };

/** One bough is thick with leaves and the next one nearly bare, so the sky shows through a crown in patches: 0..1, about a metre wide. */
function thick({ x, y, z }) {
  const a = x * 2.7, b = y * 3.3, c = z * 2.9, hills = (Math.sin(a + Math.sin(b)) + Math.sin(b + c * 0.6) + Math.sin(c - a * 0.5)) / 2;
  return Math.max(0, Math.min(1, 0.5 + hills * 0.9));
}

export function leafGeometry(tree, seed, { size = 0.205, cards = 1.4 * (tree.habit.leaves ?? 1) } = {}) {
  const r = random(seed), { habit } = tree;
  const middle = habit.clear + (habit.height - habit.clear) * 0.42, list = [];
  for (const spot of tree.spots) {
    const rim = Math.min(1, Math.max(0, (spot.open - LACE.from) / (1 - LACE.from))), fine = 1 + (LACE.size - 1) * rim;
    const dense = 0.28 + 1.3 * thick(spot.point), n = Math.floor((spot.tip ? Math.min(1, cards * dense) : cards * dense * (0.9 + (LACE.more - 0.9) * rim)) + r());
    for (let i = 0; i < n; i++) {
      const kind = spot.tip ? (r.chance(0.7) ? 'shoot' : 'spray') : r.chance(0.62) ? 'rosette' : r.chance(0.6) ? 'shoot' : 'spray';
      const up = spot.tip ? spot.direction.clone() : spot.out.clone().multiplyScalar(i ? -0.8 : 0.8).addScaledVector(spot.direction, r.range(0.2, 0.9));
      up.x += r.range(-0.35, 0.35); up.y += r.range(-0.55, 0.25); up.z += r.range(-0.35, 0.35);
      list.push({ spot, cell: r.pick(CELLS[kind]), up: up.normalize(), size: size * fine * r.range(0.8, 1.18) * (kind === 'rosette' ? 1.12 : 1), order: r(), pick: r() });
    }
  }
  list.sort((a, b) => a.order - b.order);

  const count = list.length, V = 6;
  const P = new Float32Array(count * V * 3), A = new Float32Array(count * V * 4), F = new Int8Array(count * V * 4), C = new Int8Array(count * V * 4);
  const T = new Uint16Array(count * V * 2), S = new Uint8Array(count * V * 4), I = new Uint32Array(count * 12), flat = new Uint32Array(count * 6);
  list.forEach((card, i) => {
    const { spot, cell, up, size: s } = card, [fx, fy] = cell.foot, [x0, y0, x1, y1] = cell.box, p = spot.point;
    // Blades look for the light: up and out, but never all the same way.
    normal.set(p.x * 0.22 + r.range(-0.75, 0.75), 0.55 + r.range(-0.6, 0.6), p.z * 0.22 + r.range(-0.75, 0.75));
    normal.addScaledVector(up, -normal.dot(up)).normalize();
    right.crossVectors(up, normal);
    q.setFromRotationMatrix(basis.makeBasis(right, up, normal));
    const fold = r.range(0.15, 0.6) * (r.chance(0.75) ? 1 : -1);
    const crown = new Vector3(p.x / 3, (p.y - middle) / 3.6 + 0.3, p.z / 3).normalize();
    for (let v = 0; v < V; v++) {
      const wing = (v % 3) - 1, cx = wing < 0 ? x0 : wing > 0 ? x1 : fx, cy = v < 3 ? y0 : y1, k = i * V + v;
      const across = (cx - fx) * s, along = (cy - fy) * s, back = -Math.abs(across) * Math.tan(fold);
      P[k * 3] = right.x * across + up.x * along + normal.x * back;
      P[k * 3 + 1] = right.y * across + up.y * along + normal.y * back;
      P[k * 3 + 2] = right.z * across + up.z * along + normal.z * back;
      A.set([p.x, p.y, p.z, (i + 0.5) / count], k * 4);
      swing.setFromAxisAngle(Y, wing * fold).premultiply(q);
      F.set([swing.x, swing.y, swing.z, swing.w].map((a) => Math.round(a * 127)), k * 4);
      C.set([crown.x, crown.y, crown.z, spot.open].map((a) => Math.round(a * 127)), k * 4);
      const [tu, tv] = cellUv(cell, cx, cy);
      T[k * 2] = Math.round(tu * 65535); T[k * 2 + 1] = Math.round(tv * 65535);
      S.set([spot.limb, spot.twig, spot.phase, card.pick].map((a) => Math.round(a * 255)), k * 4);
    }
    const o = i * V;
    I.set([o, o + 1, o + 4, o, o + 4, o + 3, o + 1, o + 2, o + 5, o + 1, o + 5, o + 4], i * 12);
    flat.set([o, o + 2, o + 5, o, o + 5, o + 3], i * 6);
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(P, 3)); // from the foot of the card
  g.setAttribute('foot', new BufferAttribute(A, 4)); // where it is attached, and its place in the queue 0..1
  g.setAttribute('frame', new BufferAttribute(F, 4, true)); // turn of the card as a quaternion
  g.setAttribute('crown', new BufferAttribute(C, 4, true)); // way out of the crown, and how close to its surface
  g.setAttribute('uv', new BufferAttribute(T, 2, true));
  g.setAttribute('sway', new BufferAttribute(S, 4, true)); // limb, twig, phase, a number per card
  g.setIndex(new BufferAttribute(I, 1));
  g.userData.cards = count;
  g.userData.flat = new BufferAttribute(flat, 1); // the same sprays without their fold, for the distance
  return g;
}
