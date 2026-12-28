// Pigeons on the compass. They carry packets: RFC 1149, "IP over Avian Carriers", asks for a small roll of paper round one leg.
// What they do: pigeons/flock.js. What they are made of: pigeons/shape.js. All of them are one draw; the poses go to the shader as numbers.
import { Group, InstancedBufferGeometry, Mesh, Sphere, Vector3 } from 'three/webgpu';
import { random } from '../geometry/random.js';
import { createFlocks } from './pigeons/flock.js';
import { BIRDS, pigeonShape } from './pigeons/shape.js';

const SEEN = 95; // metres from the middle of the square; from farther away nobody can tell a pigeon
// How many of them look like what: a factor for the grey ones' colours, and how white they are
const COATS = [[[1, 1, 1], 0, 13], [[0.55, 0.56, 0.6], 0, 5], [[1.15, 0.78, 0.6], 0.05, 3], [[1, 1, 1], 0.93, 5]];

/** @returns {{group:Group, update:(dt:number, t:number, visitor:{position:Vector3, speed:number, riding:boolean})=>void, onFly:(fn:(at:Vector3)=>void)=>void}}
 *  fn is called once for every flock that takes off, with the middle of it. */
export function createPigeons({ materials }) {
  const group = new Group(), r = random('pigeons'), flocks = createFlocks(r), material = materials.get('pigeon'), { poses, coats } = material.userData, heard = [];
  group.name = 'pigeons';
  group.userData.bake = false;
  const shape = pigeonShape(), geometry = new InstancedBufferGeometry();
  geometry.index = shape.index;
  for (const [name, attribute] of Object.entries(shape.attributes)) geometry.setAttribute(name, attribute);
  geometry.instanceCount = BIRDS;
  geometry.boundingSphere = new Sphere(new Vector3(0, 5, 0), 24);
  const mesh = new Mesh(geometry, material);
  mesh.name = 'pigeons';
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  const wear = COATS.flatMap(([tint, white, n]) => Array.from({ length: n }, () => [...tint, white])).sort(() => r() - 0.5);
  coats.forEach((c, i) => c.set(...wear[i]));
  write();
  for (let i = 0; i < BIRDS * 4; i++) poses[BIRDS * 4 + i].copy(poses[i]);

  /** The poses of this picture; those of the last one move to the second half. */
  function write() {
    flocks.birds.forEach((b, i) => {
      for (let k = 0; k < 4; k++) poses[(BIRDS + i) * 4 + k].copy(poses[i * 4 + k]);
      poses[i * 4].set(b.x, b.y, b.z, b.yaw);
      poses[i * 4 + 1].set(b.pitch, b.roll, b.open, b.flap);
      poses[i * 4 + 2].set(b.bend, b.peck, b.thrust, b.look);
      poses[i * 4 + 3].set(b.step, b.tuck, 0, 0);
    });
  }

  return {
    group,
    update(dt, t, visitor) {
      mesh.visible = Math.hypot(visitor.position.x, visitor.position.z) < SEEN;
      if (!mesh.visible) return;
      for (const at of flocks.update(dt, visitor)) for (const fn of heard) fn(at);
      write();
    },
    onFly(fn) { heard.push(fn); },
  };
}
