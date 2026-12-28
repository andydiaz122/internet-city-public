// Passers-by. They are anonymous: they never carry a real person's name, face or words.
import { Frustum, Group, Matrix4, Sphere, Vector3 } from 'three/webgpu';
import { groundHeight } from '../world/ground/layout.js';
import { placesOf } from '../world/placement.js';
import { open } from '../world/plan.js';
import { BED } from '../world/trees/pits.js';
import { createWays } from '../world/ways.js';
import { Aside } from './crowd/aside.js';
import { dressCrowd } from './crowd/bodies.js';
import { cast } from './crowd/cast.js';
import { Ground } from './crowd/ground.js';
import { Minds } from './crowd/minds.js';
import { Steps } from './crowd/steps.js';
import { findSpots } from './crowd/spots.js';
import { Streets } from './crowd/streets.js';

const NOTICED = 58; // metres: farther away nobody sees that somebody has appeared
const EYES = { a: 1.725, b: 1.63 };
const JUMP = 6; // metres in one frame: the visitor has travelled, not walked

/** @param {{count?:number, obstacles?:{matrix,w:number,d:number}[], region?:(x:number,z:number,margin?:number)=>boolean, materials?:object, ways?:object, seed?:string}} o
 *  ways: from createWays(), if there is one already
 *  @returns {Promise<{group:Group, update(dt:number, t:number, heroPosition:Vector3):void, gather(matrix:Matrix4, count:number, spread?:number):()=>void, people:object[]}>}
 *  gather: `count` people come and stand looking at the front of something (a post, a shop window); returns a function that lets them go */
export async function createCrowd({ count = 48, obstacles = [], region = open, ways = null, seed = 'crowd' } = {}) {
  if (!(count > 0)) return { group: new Group(), update() {}, gather() { return () => {}; }, people: [], guests: [] };
  // The round beds on the square are wider than the trees in them: two squares, one of them turned, are nearly a circle.
  const beds = placesOf('tree').filter((t) => t.bed).flatMap(({ matrix }) => [0, Math.PI / 4].map((a) => ({ matrix: matrix.clone().multiply(new Matrix4().makeRotationY(a)), w: BED.radius * 1.85, d: BED.radius * 1.85 })));
  const solid = [...obstacles, ...beds], ground = new Ground(solid, region), streets = new Streets(ground, ways || createWays(solid)), spots = findSpots(ground);
  const persons = cast(count, seed), drawn = dressCrowd(persons), { group } = drawn;

  // Learned from the first picture: people come and go only where this camera does not look.
  let camera = null;
  group.children[0].onBeforeRender = (renderer, scene, c) => { if (c.isPerspectiveCamera) camera = c; };
  const view = new Frustum(), m = new Matrix4(), body = new Sphere(new Vector3(), 1.4);
  const seen = (x, z) => {
    if (!camera) return false;
    body.center.set(x, 1, z);
    return camera.position.distanceTo(body.center) < NOTICED && view.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem).intersectsSphere(body);
  };

  const minds = new Minds(persons, { streets, ground, spots, seen, seed }), steps = new Steps(minds.people, ground), { people } = minds;
  const { guests } = steps; // others who walk here and whom the passers-by step aside for: { x, z, vx, vz, state }
  const aside = new Aside(), visitor = { x: 0, z: 0, vx: 0, vz: 0 }, want = { phone: 0, sit: null, yaw: 0, pitch: 0, nod: false };
  let started = false, turn = 0;

  /** Everybody at once, when the visitor arrives somewhere. */
  const arrive = () => {
    for (const meeting of minds.meetings) minds.tend(meeting, visitor, true);
    minds.settle(visitor, true);
    for (const meeting of minds.meetings) for (let k = 0; k < meeting.want; k++) minds.tend(meeting, visitor, true);
  };

  function show(i, dt) {
    const p = people[i], { look, height } = persons[i];
    if (p.state === 'away') return drawn.hide(i);
    const y = groundHeight(p.x, p.z);
    p.y = p.jumped ? y : p.y + (y - p.y) * (1 - Math.exp(-dt * 16));
    p.eye = p.y + EYES[look.body] * height * (p.state === 'sit' ? 0.72 : 1);
    want.phone = p.phoning ? 1 : 0; want.sit = p.state === 'sit' ? p.spot.seat : null; want.yaw = p.yaw; want.pitch = p.pitch; want.nod = p.nod && Boolean(p.says);
    p.head = p.eye - p.y;
    const gone = camera ? aside.step(p, dt) : 0;
    drawn.show(i, p, dt, want, gone);
    p.gesture = false;
    p.jumped = false;
  }

  return {
    group, people, guests, streets,
    update(dt, t, hero) {
      dt = Math.min(dt, 0.1);
      if (!(dt > 0)) return;
      const far = Math.hypot(hero.x - visitor.x, hero.z - visitor.z);
      Object.assign(visitor, far > JUMP || !started ? { vx: 0, vz: 0 } : { vx: (hero.x - visitor.x) / dt, vz: (hero.z - visitor.z) / dt }, { x: hero.x, z: hero.z });
      if (!started || far > JUMP) arrive();
      started = true; turn++;
      if (minds.meetings.length) minds.tend(minds.meetings[turn % minds.meetings.length], visitor, false);
      minds.recycle(people[turn % count], visitor);
      if (camera) aside.look(camera, hero);
      minds.makeWay(dt, visitor, camera && aside);
      for (const p of people) { minds.think(p, dt, visitor); if (p.state !== 'away') steps.move(p, dt, visitor); }
      for (let i = 0; i < count; i++) show(i, dt);
      drawn.done();
    },
    gather: (matrix, n, spread) => minds.gather(matrix, n, spread),
  };
}
