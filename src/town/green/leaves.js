// The leaves that have come down already, in the colours of the tree they belong to: a loose carpet below its crown, drifts along the walls and in the
// corners, a few on the way. Drawn like the city's (world/ground/leaves.js), laid out for this square.
import { Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, Sphere, Vector3 } from 'three/webgpu';
import { linear, mixTint } from '../../geometry/colour.js';
import { random } from '../../geometry/random.js';
import { leafShape, simpleLeafShape } from '../../world/ground/leaves/shape.js';
import { breeze, share } from '../../world/ground/shaders/leaf.js';
import { Cards, v3 } from '../../world/trees/cards.js';
import { turnedTo } from '../../world/trees/dress.js';
import { GARDEN, HOUSES, PAVING, relief, SQUARE, STEPS, TREE } from '../plan.js';
import { FEET, outside, toWall, trodden } from '../ground.js';

const BROWN = ['#a06a22', '#8a5524', '#6d4526', '#7a5a34', '#b08a4a'].map(linear), OCHRE = linear('#b98224'), NEAR = 9, SHADOWS = 20;

/** How many leaves lie on a square metre. */
function density(x, z, r) {
  const d = Math.hypot(x - TREE.x + 1.0, z - TREE.z + 0.8), way = trodden(x, z), clump = 0.35 + 1.5 * r.hills(x, z) ** 2;
  const crown = 46 * Math.exp(-((d / 5.2) ** 2)) + 40 * Math.exp(-((d / 2.1) ** 2));
  return (crown * clump + 3.2 * clump) * (1 - 0.72 * way);
}

const RED = ['#8a2424', '#a03a1f', '#7a2a22', '#b4562a'].map(linear);
/** What the wind stops at besides the walls: the lowest step of the reading room, the trough, the short side of the front garden. */
const MORE = [[STEPS.x - STEPS.w / 2, STEPS.front + STEPS.tread * STEPS.count, STEPS.x + STEPS.w / 2, STEPS.front + STEPS.tread * STEPS.count, 0.5], [5.9, -2.62, 8.2, -3.62, 0.7], [GARDEN.box[2], GARDEN.box[1], GARDEN.box[2], GARDEN.box[3], 1.5]];

/** Drifts along the feet of the walls. The wind comes up South Lane, so most of them lie on the north and the east side. */
function drifts(r, put) {
  for (const [x0, z0, x1, z1, k = z0 === -7 || x0 === 10.5 ? 1 : 0.62] of [...FEET, ...MORE]) {
    const l = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / l, nz = (x1 - x0) / l, s = outside((x0 + x1) / 2 + nx * 0.25, (z0 + z1) / 2 + nz * 0.25) ? 1 : -1;
    for (let at = 0; at < l; at += 0.0058) {
      const x = x0 + ((x1 - x0) * at) / l, z = z0 + ((z1 - z0) * at) / l, deep = Math.max(0, r.hills(x * 1.5 + 7, z * 1.5) - 0.24) * 1.6 * k;
      if (!r.chance(deep) || trodden(x, z) > 0.4) continue;
      const off = 0.02 + Math.abs(r() + r() + r() - 1.5) * (0.1 + 0.34 * deep), px = x + nx * s * off, pz = z + nz * s * off, leaf = leafAt(r, px, pz, [0.66, 0.24]);
      if (px > 7 && pz < -4.5 && r.chance(0.5)) leaf.tint = [...r.pick(RED), leaf.tint[3]]; // below the wild vine
      put(px, pz, leaf);
    }
  }
}

function leafAt(r, x, z, [ripe, spread]) {
  const pile = Math.exp(-toWall(x, z) / 0.2), tilt = r.range(0.02, 0.2) + pile * r.range(0, 0.6), way = r.range(0, Math.PI * 2), pitch = Math.cos(way) * tilt, roll = Math.sin(way) * tilt;
  const size = r.range(0.72, 1.15), curl = r.chance(0.3) ? r.range(1.8, 3) : r.chance(0.2) ? r.range(-1, -0.2) : r.range(0.1, 1.1);
  const lift = 0.002 + (Math.abs(Math.sin(pitch)) * 0.03 + Math.abs(Math.sin(roll)) * 0.026 + Math.max(0, -curl) * 0.013) * size + pile * r() * 0.03, shade = r.range(0.8, 1.1);
  const [red, green, blue] = turnedTo(ripe + r.range(-1, 1) * spread), tint = r.chance(0.24) ? r.pick(BROWN) : mixTint([red * 0.94, green * 0.84, blue * 0.5], OCHRE, r.chance(0.3) ? r.range(0.35, 0.8) : r.range(0, 0.15));
  return { at: [x, PAVING + relief(x, z) + (trodden(x, z) > 0.6 ? 0.001 : -0.009), z, r.range(0, Math.PI * 2)], pose: [pitch, roll, curl, lift], look: [size, 0, r.chance(0.012) ? r.range(-0.7, 0.7) : 0, r.chance(0.012) ? r.range(-0.4, 0.4) : 0], tint: [...tint.map((v) => v * shade), r.chance(0.35) ? r.range(0.3, 1) : r.range(0, 0.25)] };
}

function chunk(leaves, r, materials, name) {
  const n = leaves.length, data = { leafAt: new Float32Array(n * 4), leafPose: new Float32Array(n * 4), leafLook: new Float32Array(n * 4), leafTint: new Uint8Array(n * 4) }, points = new Map();
  leaves.map((leaf) => [r(), leaf]).sort((a, b) => a[0] - b[0]).forEach(([, l], i) => { // shuffled, so that the first part is a thinner version of the whole
    data.leafAt.set(l.at, i * 4); data.leafPose.set(l.pose, i * 4); data.leafLook.set([l.look[0], (i + 0.5) / n, l.look[2], l.look[3]], i * 4);
    data.leafTint.set(l.tint.map((v, k) => Math.round(255 * Math.min(1, k < 3 ? Math.sqrt(Math.max(0, v)) : v))), i * 4);
    points.set(`${Math.floor(l.at[0] / 2)} ${Math.floor(l.at[2] / 2)}`, [l.at[0], l.at[2]]);
  });
  const shared = Object.fromEntries(Object.entries(data).map(([key, list]) => [key, new InstancedBufferAttribute(list, 4, list instanceof Uint8Array)]));
  const mesh = (shape, material, order = 0) => {
    const g = new InstancedBufferGeometry();
    for (const key of ['position', 'normal', 'uv']) g.setAttribute(key, shape.attributes[key]);
    g.setIndex(shape.index);
    for (const [key, a] of Object.entries(shared)) g.setAttribute(key, a);
    g.instanceCount = n;
    const m = new Mesh(g, materials.get(material));
    Object.assign(m, { name: `town ${material} ${name}`, frustumCulled: false, matrixAutoUpdate: false, castShadow: false, receiveShadow: true, renderOrder: order });
    return m;
  };
  return { near: mesh(leafShape, 'ground_leaf'), far: mesh(simpleLeafShape, 'ground_leaf'), shadow: mesh(simpleLeafShape, 'ground_leaf_shadow', 3), n, points: [...points.values()] };
}

/** Smooth random hills, 0..1. */
function hillsOf(r) {
  const v = Array.from({ length: 1024 }, () => r()), at = (i, j) => v[(((i % 32) + 32) % 32) + 32 * (((j % 32) + 32) % 32)], ease = (t) => t * t * (3 - 2 * t);
  return (x, z) => { const u = x / 1.3 + 9, w = z / 1.3 + 9, i = Math.floor(u), j = Math.floor(w), f = ease(u - i), g = ease(w - j); return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g; };
}

/** What has been swept together: `leaves` a square metre over a round heap, highest in its middle. */
function heapOf(r, { x, y, z, rx, rz, h, leaves = 230, ripe = 0.7 }) {
  return Array.from({ length: Math.round(Math.PI * rx * rz * leaves) }, () => {
    const a = r.range(0, Math.PI * 2), q = Math.sqrt(r()), leaf = leafAt(r, x, z, [ripe, 0.24]), slope = Math.atan2(2 * h * q, Math.min(rx, rz)) * 0.8, turn = r.range(0, Math.PI * 2);
    leaf.at = [x + Math.sin(a) * q * rx, y + h * (1 - q * q) + r() * 0.03, z + Math.cos(a) * q * rz, turn];
    leaf.pose = [Math.cos(a - turn) * slope + r.range(-0.4, 0.4), -Math.sin(a - turn) * slope + r.range(-0.4, 0.4), leaf.pose[2], 0.012];
    leaf.look = [leaf.look[0], 0, 0, 0];
    return leaf;
  });
}

/** Some on their way down. Where each one is follows from the time alone, as in the city (world/trees/falling.js). */
function comingDown(materials, r, many = 46) {
  const one = new Cards(), g = new InstancedBufferGeometry(), data = new Float32Array(many * 8);
  one.leaf({ at: v3(0, 0, 0), heading: 0, size: 0.115, dry: 0, kind: 0, curl: 0.35 });
  const leaf = one.build();
  for (const key of ['position', 'normal', 'uv']) g.setAttribute(key, leaf.attributes[key]);
  g.setIndex(leaf.index);
  for (let i = 0; i < many; i++) { const a = r.range(0, Math.PI * 2), q = 3.4 * Math.sqrt(r()), turn = r.range(0, Math.PI * 2); data.set([TREE.x + 0.6 + Math.sin(a) * q, PAVING - 0.02, TREE.z + Math.cos(a) * q, 1, Math.cos(turn), Math.sin(turn), r(), 0.62], i * 8); }
  const shared = new InstancedInterleavedBuffer(data, 8, 1);
  g.setAttribute('place', new InterleavedBufferAttribute(shared, 4, 0)); g.setAttribute('turn', new InterleavedBufferAttribute(shared, 4, 4));
  g.instanceCount = many;
  g.boundingSphere = new Sphere(new Vector3(), 400);
  const mesh = new Mesh(g, materials.get('ginkgo_falling'));
  Object.assign(mesh, { name: 'town falling leaves', frustumCulled: false, matrixAutoUpdate: false, castShadow: false, receiveShadow: true });
  return mesh;
}

export function fallenOnTheSquare({ materials, engine }, heaps = []) {
  const r = random('town leaves'), group = new Group(), bins = new Map(), eye = new Vector3(), step = 0.25;
  r.hills = hillsOf(random('town leaf hills'));
  group.name = 'town fallen leaves';
  group.userData.bake = false;
  const put = (x, z, leaf) => {
    const key = `${Math.floor((x + 10.5) / 10.5)} ${Math.floor((z + 7) / 7)}`;
    if (!bins.has(key)) bins.set(key, []);
    bins.get(key).push(leaf);
  };
  const spread = (x0, x1, z0, z1, thick, dress, skip = () => false) => {
    for (let x = x0; x < x1; x += step) for (let z = z0; z < z1; z += step) for (let n = density(x, z, r) * thick * step * step + r() - 0.5; n > 0.5; n--) {
      const px = x + r() * step, pz = z + r() * step;
      if (!skip(px, pz)) put(px, pz, leafAt(r, px, pz, dress));
    }
  };
  const onSteps = (x, z) => Math.abs(x - STEPS.x) < STEPS.w / 2 + 0.05 && z < STEPS.front + STEPS.tread * STEPS.count + 0.05, garden = (x, z) => x < -3 && z > 6, bed = (x, z) => Math.hypot(x - TREE.x, z - TREE.z) < TREE.bed;
  spread(SQUARE[0], SQUARE[2], SQUARE[1], SQUARE[3], 1, [0.62, 0.2], (x, z) => onSteps(x, z) || garden(x, z) || bed(x, z));
  spread(-3, 3, 7, 24, 0.75, [0.8, 0.22]); spread(-34, -10.5, -4, 4, 0.6, [0.52, 0.2]);
  drifts(r, put);
  spread(-16.4, -10.5, HOUSES.post.box[3], -4, 1.1, [0.62, 0.2]);
  heaps.forEach((heap, i) => bins.set(`heap ${i}`, heapOf(r, heap)));
  const chunks = [...bins].map(([key, leaves]) => chunk(leaves, r, materials, key));
  for (const c of chunks) group.add(c.near, c.far, c.shadow);
  group.add(comingDown(materials, r));
  return {
    group, count: chunks.reduce((n, c) => n + c.n, 0),
    update(t) {
      breeze.before.value = breeze.now.value; breeze.now.value = t;
      engine.camera.getWorldPosition(eye);
      for (const c of chunks) {
        const d = Math.max(0, Math.sqrt(Math.min(...c.points.map(([x, z]) => (x - eye.x) ** 2 + (z - eye.z) ** 2))) - 2.9), n = Math.min(c.n, Math.ceil(c.n * share(d)));
        c.near.visible = d < NEAR; c.far.visible = !c.near.visible; c.shadow.visible = d < SHADOWS;
        c.near.geometry.instanceCount = c.far.geometry.instanceCount = c.shadow.geometry.instanceCount = n;
      }
    },
  };
}
