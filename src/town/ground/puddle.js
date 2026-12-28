// Rain of last night in the hollow beside the drain. A second picture of the whole square would cost too much for a square metre of water, so the
// water works out for itself what it mirrors: the fronts around the square as plain walls with their windows, and the painted sky above them.
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicNodeMaterial } from 'three/webgpu';
import { Fn, abs, attribute, cameraPosition, cubeTexture, float, fract, max, min, mix, mx_noise_float, positionWorld, select, smoothstep, step, vec3, vec4 } from 'three/tsl';
import { linear, LINK } from '../../geometry/colour.js';
import { HOUSES, PAVING, PUDDLE, SQUARE } from '../plan.js';

const SUNLIT = 1.05, SHADE = 0.3; // light on the north and east fronts, and on those that turn away from the sun
const c3 = (hex, k) => vec3(...linear(hex).map((v) => v * k));

/** What a ray from the water meets: a wall, or the sky over its eaves. Far from the eye the ray is taken steeper than it is, so that the line of the eaves
 *  always lies somewhere in the water. Seen flat, a true mirror would show only the foot of the wall, and nobody would know it for water. */
function mirrored(sky) {
  const [x0, z0, x1, z1] = SQUARE, { door } = HOUSES.reading;
  return Fn(() => {
    const view = positionWorld.sub(cameraPosition).toVar(), far = view.length().toVar(), ripple = mx_noise_float(positionWorld.xz.mul(5)).mul(0.012);
    const d = view.div(far).toVar(), r = vec3(d.x.add(ripple), abs(d.y).mul(far.mul(0.75).clamp(1, 8)), d.z.sub(ripple)).toVar(), at = positionWorld;
    const tx = select(r.x.greaterThan(0), float(x1), float(x0)).sub(at.x).div(select(abs(r.x).lessThan(1e-4), float(1e-4), r.x)), tz = select(r.z.greaterThan(0), float(z1), float(z0)).sub(at.z).div(select(abs(r.z).lessThan(1e-4), float(1e-4), r.z));
    const t = min(tx, tz).toVar(), hit = at.add(r.mul(t)).toVar(), h = hit.y.sub(PAVING).toVar(), sideways = tx.lessThan(tz), soft = float(0.06);
    const north = r.z.lessThan(0), east = r.x.greaterThan(0);
    // The reading room and the bar in the north, the set house in the east, the south in its own shade, Main Street open in the west.
    const bay = abs(fract(hit.x.sub(door.x).div(2.45).add(0.5)).sub(0.5)).mul(2.45), library = hit.x.greaterThan(-2.5);
    const pane = smoothstep(0.7, 0.62, bay).mul(max(step(1.1, h).mul(step(h, 4.5)), step(5.6, h).mul(step(h, 6.9)))), blue = step(abs(hit.x.sub(door.x)), 0.65).mul(step(h, 2.9));
    const stone = mix(mix(c3('#d9c8a4', 0.5 * SUNLIT), vec3(0.11, 0.075, 0.04), pane), c3(LINK, 0.75), blue);
    const timber = mix(c3('#1f2d28', 0.6), c3('#d8ccb0', 0.45 * SUNLIT), step(3.3, h));
    const rose = mix(c3('#c49f88', 0.55 * SUNLIT), vec3(0.09, 0.1, 0.11), step(abs(fract(hit.z.div(2.2).add(0.5)).sub(0.5)), 0.2).mul(step(4.3, h)).mul(step(h, 7.4)).mul(step(abs(hit.z), 3.3)));
    const south = select(hit.x.greaterThan(3), c3('#94604a', SHADE), select(hit.x.lessThan(-3), c3('#e2dccb', SHADE), vec3(0)));
    const wall = select(sideways, select(east, rose, c3('#c9a26a', SHADE)), select(north, select(library, stone, timber), south));
    const eaves = select(sideways, select(east, float(9.0), select(abs(hit.z).lessThan(4), float(0), float(8))), select(north, select(library, float(7.7), float(9.4)), select(abs(hit.x).lessThan(3), float(0), float(6.6))));
    const above = (sky ? cubeTexture(sky, vec3(r.x, r.y.mul(0.42), r.z).normalize()).rgb : vec3(0.3, 0.42, 0.62)).toVar(), dull = mix(vec3(above.dot(vec3(0.3, 0.55, 0.15))), above, 0.45); // dirty water keeps little of the blue
    return mix(dull, wall, smoothstep(eaves.add(soft), eaves.sub(soft), h));
  })();
}

/** @param y height of the water @param scene its background is the painted sky */
export function puddle(y, scene) {
  const g = new BufferGeometry(), n = 64, rows = [0, 0.55, 0.85, 1.1, 1.35], p = [], rim = [], index = [], c = Math.cos(PUDDLE.turn), s = Math.sin(PUDDLE.turn);
  for (const q of rows) for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI, bay = 1 + 0.12 * Math.sin(a * 3 + 1) + 0.08 * Math.sin(a * 5 + 2.2) + 0.04 * Math.sin(a * 11), u = Math.cos(a) * PUDDLE.rx * bay * q, v = Math.sin(a) * PUDDLE.rz * bay * q;
    p.push(PUDDLE.x + u * c - v * s, y, PUDDLE.z + u * s + v * c); rim.push(q);
  }
  for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + ((i + 1) % n); index.push(a, b + n, b, a, a + n, b + n); }
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(p.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('rim', new BufferAttribute(new Float32Array(rim), 1));
  g.setIndex(index);
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide });
  m.colorNode = Fn(() => {
    const down = abs(positionWorld.sub(cameraPosition).normalize().y), shine = float(1).sub(down).pow(3).mul(0.9).add(0.05).toVar(); // from above one sees the wet stones, from afar the houses and the sky
    const wet = smoothstep(1.06, 0.94, attribute('rim', 'float').add(mx_noise_float(positionWorld.xz.mul(7)).mul(0.13))).toVar(); // it reaches farther into the joints than over the stones
    const cover = float(1).sub(shine.oneMinus().mul(0.4)).toVar(); // most of what lies below gets lost in dirty water
    return vec4(mirrored(scene?.background?.isTexture ? scene.background : null).mul(shine).div(cover), cover.mul(wet));
  })();
  const mesh = new Mesh(g, m);
  Object.assign(mesh, { name: 'town puddle', castShadow: false, receiveShadow: false, renderOrder: 2 });
  mesh.userData.bake = false;
  return mesh;
}
