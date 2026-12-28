// The stage itself: its lamps, what stands there while nobody rehearses, the board at the gate, and the room of a scene, which comes and goes.
import { AdditiveBlending, CircleGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Vector3 } from 'three/webgpu';
import { length, smoothstep, uniform, uv, vec3, vec4 } from 'three/tsl';
import { Batch, placement } from '../../src/geometry/batch.js';
import { box, tube } from '../../src/geometry/shapes.js';
import { linear } from '../../src/geometry/colour.js';
import { FLOOR, onWall } from '../../src/world/quarters/kit.js';
import { REHEARSAL } from '../../src/world/quarters/plan.js';
import { ghostLight } from '../../src/world/quarters/lot.js';
import { CAST } from './cast.js';
import { LIES, OWN, PROPS, SOLID, idleChairs, ladder } from './props.js';

const [X0, Z0, X1, Z1] = REHEARSAL.stage, MIDDLE = (X0 + X1) / 2, BOARDS = FLOOR + 0.03, BACK = Z1 - 0.2; // the painted face of the back wall
const BEHIND = 2.5; // metres between that wall and a scene: there the sun comes over it, and one can walk round the scenery
const FLATS = 2.35; // metres: lower than a room, so that one sees that it is none
const PLY = linear('#c9bda4'), BATTEN = linear('#c39a66'), TAPE = linear('#e9e4d2');
const TURNED = Math.PI / 180;
export const BOARD = { x: -2.95, z: 129.15, faces: [0, -1], width: 2.6, height: 1.95, middle: 1.62 };

/** From the measure of a scene (+z toward the audience, 0 its middle) into the world. */
export function placeOn([, deep]) {
  const middle = BACK - BEHIND - deep / 2;
  return {
    point: ([x, z]) => new Vector3(MIDDLE - x, BOARDS, middle - z),
    turn: (degrees) => Math.PI + degrees * TURNED,
    matrix: ([x, z], face = 0, y = 0) => placement({ x: MIDDLE - x, y: BOARDS + y, z: middle - z, ry: Math.PI + face * TURNED }),
  };
}

/** The board at the gate and what always stands on the stage. Nothing of it ever moves. */
export function buildStill(materials) {
  const batch = new Batch(), { x, z, width: w, height: h, middle } = BOARD, at = batch.at({ x, y: FLOOR, z, ry: Math.PI }), wood = { tint: BATTEN, grime: 0.1 };
  at.add('plywood', box(w + 0.36, h + 0.36, 0.02), { y: middle, z: -0.03, tint: PLY, grime: 0.06 });
  for (const s of [-1, 1]) {
    at.add('wood_painted', box(0.08, middle + h / 2 + 0.22, 0.08, { base: true }), { x: s * (w / 2 + 0.2), z: -0.04, ...wood });
    at.add('wood_painted', tube([[s * (w / 2 + 0.2), 1.9, -0.08], [s * (w / 2 + 0.2), 0.05, -0.95]], 0.026, { sides: 6 }), wood);
    at.add('iron', box(0.2, 0.1, 0.3, { base: true, bevel: 0.03 }), { x: s * (w / 2 + 0.2), z: -0.95, tint: linear('#2c3438'), grime: 0.4 });
  }
  for (const y of [middle - h / 2 - 0.15, middle + h / 2 + 0.15]) at.add('wood_painted', box(w + 0.48, 0.07, 0.05), { y, z: 0, ...wood });
  const tape = (points) => { for (const [px, pz, ry, long] of points) batch.add('wood_painted', box(long, 0.002, 0.05), { x: MIDDLE + px, y: BOARDS + 0.002, z: pz, ry, tint: TAPE, grime: 0.12 }); };
  tape([[0, 135.2, 0.78, 0.5], [0, 135.2, -0.78, 0.5], [0.9, 137.6, 0.78, 0.5], [0.9, 137.6, -0.78, 0.5], [-3.4, 133.1, 0, 0.4], [-3.4, 133.1, Math.PI / 2, 0.4]]);
  ladder(batch.at({ x: X0 + 1.5, y: BOARDS, z: BACK - 1.1, ry: 0.5 }));
  return batch.build(materials, { name: 'stage' });
}
export const footprints = [
  { matrix: placement({ x: BOARD.x, y: FLOOR, z: BOARD.z + 0.45 }), w: BOARD.width + 0.5, d: 1.15, top: FLOOR + 2.8 },
  { matrix: placement({ x: X0 + 1.5, y: FLOOR, z: BACK - 1.1, ry: 0.5 }), w: 0.7, d: 1.3, top: FLOOR + 2.4 },
];
export const boardMatrix = onWall(BOARD, BOARD.middle);

/** The glass of the fourteen lamps. on(true) brings them up in a second; the glow round them is the engine's. */
export function createLamps() {
  const level = uniform(0), material = new MeshBasicNodeMaterial(), glass = new InstancedMesh(new CircleGeometry(0.165, 16), material, 14), m = new Matrix4();
  material.colorNode = vec3(1, 0.8, 0.52).mul(level.mul(9).add(0.05));
  let n = 0, wanted = 0;
  for (let i = 0; i < 7; i++) for (const [z, tip] of [[Z0 - 0.6, 0.85], [(Z0 + Z1) / 2, 0.35]]) {
    const way = new Vector3(0, -Math.cos(tip), Math.sin(tip)), at = new Vector3(X0 + 0.8 + i * ((X1 - X0 - 1.6) / 6), FLOOR + 5.38, z).addScaledVector(way, 0.36);
    glass.setMatrixAt(n++, m.lookAt(way, new Vector3(), new Vector3(1, 0, 0)).setPosition(at));
  }
  glass.name = 'stage lamps';
  glass.frustumCulled = false;
  // The city has only one sun, so the light of the lamps is laid over the floor and the back wall of a scene.
  const pool = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending });
  pool.colorNode = vec4(vec3(1, 0.74, 0.42).mul(level).mul(smoothstep(1, 0.1, length(uv().sub(0.5).mul(2)))).mul(0.2), 1);
  pool.userData.castShadow = false;
  const flat = new PlaneGeometry(1, 1);
  /** @param {(at:number[], face?:number, y?:number)=>Matrix4} matrix  of a scene  @param {number[]} size  of its room */
  function shine(group, matrix, [w, d], high) {
    // On the wall and behind whatever hangs on it: a window is as cool as the day that is painted in it.
    for (const [scale, at] of [[[w * 1.15, d * 1.1, 1], matrix([0, d * 0.05], 0, 0.014).multiply(new Matrix4().makeRotationX(-Math.PI / 2))], [[w, high * 1.3, 1], matrix([0, -d / 2 - 0.012], 0, high * 0.6)]]) {
      const mesh = new Mesh(flat, pool);
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(at).scale(new Vector3(...scale));
      group.add(mesh);
    }
  }
  return { mesh: glass, shine, on(yes, quick = false) { wanted = yes ? 1 : 0; if (quick) level.value = wanted; }, update(dt) { level.value += (wanted - level.value) * (1 - Math.exp(-dt * 3.2)); }, get lit() { return wanted === 1; } };
}

/** Three painted walls and the things of the kit. @returns {{group:Group, solid:object[], tops:(id)=>number}} */
export function buildRoom({ materials, scene, wall }) {
  const { size, props } = scene.place, [w, d] = size, h = FLATS, place = placeOn(size), batch = new Batch(), tint = linear(wall), solid = [], carriers = new Map();
  const flat = (at, long) => {
    at.add('stucco', box(long, h, 0.03, { base: true }), { z: 0.02, tint, grime: 0.05 });
    at.add('plywood', box(long, h, 0.02, { base: true }), { z: -0.01, tint: PLY, grime: 0.12 });
    at.add('wood_painted', box(long, 0.11, 0.02, { base: true }), { z: 0.045, tint: linear('#e9e4d8'), grime: 0.05 });
    for (let i = 0, n = Math.max(1, Math.round(long / 1.22)); i <= n; i++) at.add('wood_painted', box(0.05, h, 0.07, { base: true }), { x: -long / 2 + 0.025 + (i * (long - 0.05)) / n, z: -0.055, tint: BATTEN, grime: 0.12 });
  };
  const side = d * 0.72, { floor: [cloth, colour] = ['wood_varnished', '#ffffff'], own = [] } = CAST[scene.id] ?? {};
  batch.add(cloth, box(w, 0.01, d), { matrix: place.matrix([0, 0], 0, 0.006), tint: linear(colour).map((v) => v * (cloth === 'wood_varnished' ? 1.9 : 1)), grime: 0.1 }); // the room brings its own floor along
  flat(batch.at(place.matrix([0, -d / 2 - 0.06])), w + 0.1);
  flat(batch.at(place.matrix([-w / 2 - 0.04, -d / 2 + side / 2], 90)), side);
  if (!scene.open) flat(batch.at(place.matrix([w / 2 + 0.04, -d / 2 + side / 2], -90)), side);
  for (const { prop, at, face = 0 } of props) if (at) {
    if (!PROPS[prop] || LIES[prop]) continue;
    // What belongs on a wall stands on it, however the scene has measured it.
    const near = Math.abs(at[1] + d / 2) < 0.3 ? [at[0], -d / 2 + 0.02] : Math.abs(Math.abs(at[0]) - w / 2) < 0.3 ? [Math.sign(at[0]) * (w / 2 - 0.04), Math.min(at[1], -d / 2 + side - 0.5)] : at;
    PROPS[prop](batch.at(place.matrix(['window', 'clock', 'door', 'whiteboard'].includes(prop) ? near : at, face)));
    if (SOLID[prop]) { const [pw, pd, top] = SOLID[prop]; solid.push({ matrix: place.matrix(at, face), w: pw, d: pd, top: BOARDS + top }); if (!carriers.has(prop)) carriers.set(prop, { at, face, top }); }
  }
  for (const { prop, on, at } of props) if (LIES[prop]) {
    const under = carriers.get(on) ?? carriers.get('long_table') ?? carriers.get('desk') ?? carriers.get('counter') ?? carriers.get('table');
    if (!under) continue;
    const [x, z] = LIES[prop], turn = under.face * TURNED, c = Math.cos(turn), s = Math.sin(turn), y = under.top - (on === 'lectern' ? 0.02 : 0);
    const k = on === 'lectern' ? 0.3 : 1, there = [under.at[0] + (x * c + z * s) * k, under.at[1] + (z * c - x * s) * k];
    PROPS[prop](batch.at(place.matrix(there, under.face + (at ? 180 : 0), y)));
  }
  for (const [thing, at, face = 0, y = 0] of own) OWN[thing](batch.at(place.matrix(at, face, y)));
  const group = batch.build(materials, { name: `scene ${scene.id}` });
  group.userData.bake = false;
  return { group, solid, place, size: [w, d], high: h };
}

export function buildIdle(materials) {
  const batch = new Batch();
  idleChairs(batch.at({ x: MIDDLE, y: BOARDS, z: 136 }));
  ghostLight(batch.at({ x: MIDDLE + 0.1, y: BOARDS, z: 134.7 }));
  const group = new Group();
  group.add(batch.build(materials, { name: 'stage chairs' }));
  group.userData.bake = false;
  return group;
}
