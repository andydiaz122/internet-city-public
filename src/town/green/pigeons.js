// A few pigeons between the chairs. The bird is the city's (world/pigeons/shape.js); here are only its manners on a small square: it pecks and looks,
// steps out of the way of somebody who comes slowly, and flies to the other side when that is not enough.
import { InstancedBufferGeometry, Mesh, Sphere, Vector3 } from 'three/webgpu';
import { random } from '../../geometry/random.js';
import { BIRDS, pigeonShape } from '../../world/pigeons/shape.js';
import { PAVING, relief } from '../plan.js';

/** Where they like to be: x, z, radius. Open setts in the sun, clear of whatever stands about. */
const GROUNDS = [[1.5, 0.75, 1.0], [6.6, 2.9, 1.3], [-7.6, 3.4, 1.0], [8.4, -1.5, 0.8]];
const FLOCK = 8, SHY = 1.25, WARY = 2.6; // metres at which they fly, and at which they walk away
const ROOM = 0.42; // metres from one bird to the next: a little more than one is long
const COATS = [[1, 1, 1, 0], [0.55, 0.56, 0.6, 0], [1, 1, 1, 0], [1.15, 0.78, 0.6, 0.05], [0.9, 0.92, 0.95, 0], [1, 1, 1, 0.93], [0.6, 0.62, 0.66, 0], [1, 1, 1, 0]];

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export function townPigeons({ materials, engine }) {
  const r = random('town pigeons'), material = materials.get('pigeon'), { poses, coats } = material.userData, shape = pigeonShape(), g = new InstancedBufferGeometry();
  g.index = shape.index;
  for (const [name, a] of Object.entries(shape.attributes)) g.setAttribute(name, a);
  g.instanceCount = FLOCK;
  g.boundingSphere = new Sphere(new Vector3(0, 2, 0), 16);
  const mesh = new Mesh(g, material), eye = new Vector3(), ahead = new Vector3();
  Object.assign(mesh, { name: 'town pigeons', castShadow: true, receiveShadow: true });
  const birds = [], near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < ROOM;
  /** A place on this ground where no other bird stands or is on its way to. */
  const spot = (ground, who = null) => {
    const [x, z, wide] = GROUNDS[ground];
    let at;
    for (let tries = 0; tries < 16; tries++) {
      const a = r.range(0, 6.283), q = Math.sqrt(r()) * wide;
      at = { x: x + Math.sin(a) * q, z: z + Math.cos(a) * q };
      if (!birds.some((b) => b !== who && (near(b, at) || (b.goal && near(b.goal, at))))) break;
    }
    return at;
  };
  for (let i = 0; i < FLOCK; i++) {
    const ground = i < 5 ? 0 : 1;
    coats[i].set(...COATS[i % COATS.length]);
    birds.push({ ground, ...spot(ground), y: 0, yaw: r.range(-3, 3), pitch: 0, open: 0, flap: 0, bend: 0, peck: 0, thrust: 0, look: 0, step: 0, tuck: 0, walked: r() * 9, doing: 'stand', left: r.range(0.2, 2), goal: null, brisk: r.range(0.85, 1.2) });
  }

  /** Two that have come too close step aside, each by half of what is missing. */
  function apart(dt) {
    for (let i = 0; i < FLOCK; i++) for (let j = i + 1; j < FLOCK; j++) {
      const a = birds[i], b = birds[j], dx = b.x - a.x, dz = b.z - a.z, far = Math.hypot(dx, dz) || 0.01;
      if (far >= ROOM || a.doing === 'fly' || b.doing === 'fly') continue;
      const by = ((ROOM - far) / far) * 0.5 * Math.min(1, dt * 5);
      a.x -= dx * by; a.z -= dz * by; b.x += dx * by; b.z += dz * by;
    }
  }

  function think(b) {
    const what = r();
    b.left = r.range(0.6, 2.2);
    if (what < 0.45) { b.doing = 'peck'; b.left = r.int(1, 4) * 0.42; } else if (what < 0.8) { b.doing = 'walk'; b.goal = spot(b.ground, b); } else { b.doing = 'look'; b.aim = r.range(-0.9, 0.9); }
  }

  function strut(b, dt, visitor) {
    const dx = b.x - visitor.x, dz = b.z - visitor.z, away = Math.hypot(dx, dz) || 1;
    if (away < WARY && b.doing !== 'flee') { b.doing = 'flee'; b.left = r.range(0.7, 1.4); b.goal = { x: b.x + (dx / away) * 1.2 + r.range(-0.4, 0.4), z: b.z + (dz / away) * 1.2 + r.range(-0.4, 0.4) }; }
    b.left -= dt;
    if (b.left < 0) think(b);
    let speed = 0;
    if ((b.doing === 'walk' || b.doing === 'flee') && b.goal) {
      const gx = b.goal.x - b.x, gz = b.goal.z - b.z, turn = turnTo(b.yaw, Math.atan2(gx, gz));
      if (Math.hypot(gx, gz) < 0.06) b.left = 0; else {
        speed = (b.doing === 'flee' ? 0.7 : 0.3) * b.brisk * smooth(1.6, 0.3, Math.abs(turn));
        b.yaw += Math.sign(turn) * Math.min(Math.abs(turn), dt * 4.5);
        b.x += Math.sin(b.yaw) * speed * dt; b.z += Math.cos(b.yaw) * speed * dt;
      }
    }
    // The head stays where it is while the body goes on, then it is thrust forward.
    b.walked += (speed * dt) / 0.12;
    const beat = b.walked % 1, ease = Math.min(1, dt * 14), moving = speed > 0.02 ? 1 : 0, down = b.doing === 'peck' ? smooth(0, 0.16, b.left % 0.42) * smooth(0.42, 0.26, b.left % 0.42) : 0;
    b.thrust += (moving * (beat < 0.7 ? 0.016 - (0.032 * beat) / 0.7 : -0.016 + (0.032 * (beat - 0.7)) / 0.3) - b.thrust) * ease;
    b.step += (moving * Math.sin(b.walked * Math.PI) - b.step) * ease;
    b.peck += (down - b.peck) * Math.min(1, dt * 26);
    b.look += ((b.doing === 'look' ? b.aim : 0) - b.look) * Math.min(1, dt * 11);
    for (const key of ['pitch', 'open', 'flap', 'bend', 'tuck']) b[key] *= Math.exp(-dt * 11);
    b.y = 0;
  }

  /** The whole flock leaves for the ground that is farthest from whoever has come. */
  function rise(ground, visitor) {
    const taken = new Set(birds.map((b) => b.ground)), [to] = GROUNDS.map(([x, z], i) => [i, Math.hypot(x - visitor.x, z - visitor.z)]).filter(([i]) => !taken.has(i)).sort((a, b) => b[1] - a[1])[0];
    for (const b of birds) if (b.ground === ground) {
      const end = spot(to, b), long = Math.hypot(end.x - b.x, end.z - b.z);
      Object.assign(b, { ground: to, doing: 'fly', from: { x: b.x, z: b.z }, goal: end, time: -r.range(0, 0.3), lasts: 0.9 + long / (5.2 * b.brisk), high: r.range(2.2, 3.4), beat: r.range(0, 6) });
    }
  }

  function fly(b, dt) {
    b.time += dt;
    const k = Math.max(0, Math.min(1, b.time / b.lasts)), s = k * k * (3 - 2 * k), nx = b.goal.x - b.from.x, nz = b.goal.z - b.from.z, bow = Math.sin(Math.PI * k) * 0.12;
    b.x = b.from.x + nx * s + nz * bow; b.z = b.from.z + nz * s - nx * bow;
    b.y = b.high * Math.sin(Math.PI * Math.min(1, k * 1.02)) ** 0.8 * (k < 1 ? 1 : 0);
    if (k === 0) return;
    const swift = Math.min(1, dt * 9), brake = smooth(0.72, 0.97, k), work = Math.max(smooth(0.5, 0.1, k), brake);
    b.yaw += turnTo(b.yaw, Math.atan2(nx, nz)) * swift;
    b.pitch += (-0.45 * smooth(0.4, 0.05, k) - 0.7 * brake - b.pitch) * swift;
    b.open += (1 - b.open) * Math.min(1, dt * 16);
    b.beat += dt * (6.5 + 3 * work) * 2 * Math.PI;
    b.flap = Math.sin(b.beat) * (0.55 + 0.45 * work) + 0.12; b.bend = Math.sin(b.beat - 1.1) * 0.5;
    b.tuck += ((k > 0.85 ? 0 : 1) - b.tuck) * Math.min(1, dt * 6);
    b.peck = b.thrust = b.step = 0;
    if (k >= 1) { b.doing = 'stand'; b.left = r.range(0.2, 1.4); }
  }

  function write(first) {
    birds.forEach((b, i) => {
      for (let k = 0; k < 4; k++) poses[(BIRDS + i) * 4 + k].copy(poses[i * 4 + k]);
      poses[i * 4].set(b.x, PAVING + relief(b.x, b.z) - 0.008 + b.y, b.z, b.yaw); poses[i * 4 + 1].set(b.pitch, 0, b.open, b.flap); poses[i * 4 + 2].set(b.bend, b.peck, b.thrust, b.look); poses[i * 4 + 3].set(b.step, b.tuck, 0, 0);
      if (first) for (let k = 0; k < 4; k++) poses[(BIRDS + i) * 4 + k].copy(poses[i * 4 + k]);
    });
  }
  write(true);

  return {
    mesh, triangles: (shape.index.count / 3) * FLOCK,
    /** @param visitor {x, z}: who is afoot on the square. Without one it is taken to be as far before the camera as a figure walks before it. */
    update(dt, visitor) {
      if (!visitor) { engine.camera.getWorldPosition(eye); engine.camera.getWorldDirection(ahead).setY(0).normalize(); visitor = { x: eye.x + ahead.x * 4.7, z: eye.z + ahead.z * 4.7 }; }
      for (const ground of new Set(birds.filter((b) => b.doing !== 'fly' && Math.hypot(b.x - visitor.x, b.z - visitor.z) < SHY).map((b) => b.ground))) rise(ground, visitor);
      const step = Math.min(dt, 0.05);
      for (const b of birds) if (b.doing === 'fly') fly(b, step); else strut(b, step, visitor);
      apart(step);
      write(false);
    },
  };
}
