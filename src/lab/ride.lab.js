// Somebody on the bicycle: one turn of the pedals, getting on, a curve, waiting, a sprint.
//   node tools/lab.mjs src/lab/ride.lab.js --sheet          ... --query body=b
import { createHero } from '../people/hero.js';
import { DEFAULT_LOOK } from '../people/outfit.js';
import { createBicycle } from '../player/bicycle.js';

const GAP = 2.1;
export const views = {
  pedalsA: { cam: [1 * GAP, 1.3, 5.6], look: [1 * GAP, 0.88, 0], fov: 38 },
  pedalsB: { cam: [4.6 * GAP, 1.3, 5.6], look: [4.6 * GAP, 0.88, 0], fov: 38 },
  mountingA: { cam: [1.1 * GAP, 1.6, -13.4], look: [1.1 * GAP, 0.9, -20], fov: 38 },
  mountingB: { cam: [4.9 * GAP, 1.6, -13.4], look: [4.9 * GAP, 0.9, -20], fov: 38 },
  mountingBack: { cam: [3 * GAP, 2.2, -27.5], look: [3 * GAP, 0.9, -20], fov: 60 },
  back: { cam: [30.4, 2.1, -3.7], look: [30, 1.25, 0.4], fov: 47 },
  front: { cam: [31.1, 1.6, 2.9], look: [30, 0.95, 0.1], fov: 42 },
  side: { cam: [33.1, 1.35, 0], look: [30, 0.95, 0], fov: 38 },
  hands: { cam: [30.75, 1.62, 0.95], look: [30.2, 1.08, 0.05], fov: 36 },
  handOut: { cam: [31.05, 1.2, 0.2], look: [30.28, 1.05, 0.06], fov: 26 },
  handOver: { cam: [30.62, 1.75, 0.12], look: [30.28, 1.05, 0.06], fov: 26 },
  handIn: { cam: [29.75, 1.35, 0.62], look: [30.28, 1.04, 0.06], fov: 26 },
  handRight: { cam: [29.3, 1.45, 0.75], look: [29.72, 1.05, 0.06], fov: 26 },
  waiting: { cam: [43.0, 1.5, 2.0], look: [40, 0.9, 0], fov: 38 },
  waitingBack: { cam: [40.5, 2.0, -3.6], look: [40, 1.1, 0.3], fov: 45 },
  curve: { cam: [50.2, 1.6, 4.4], look: [50, 0.9, 0], fov: 38 },
  sprint: { cam: [63.0, 1.35, 1.2], look: [60, 0.95, 0.1], fov: 40 },
};

const STILL = { x: 0, y: 0, z: 0, heading: 0, here: true, seat: 1, side: 0.42, along: 0, coming: 0, lean: 0, steer: 0, tilt: 0, crank: 0, rolled: 0, foot: 0, effort: 0.2, speed: 6 };

export default async function lab({ scene, materials, query }) {
  const riders = [], look = { ...DEFAULT_LOOK, body: query.get('body') || DEFAULT_LOOK.body };
  const add = async (x, z, turn, state) => {
    const bicycle = createBicycle({ materials }), hero = await createHero({ look, materials, seed: `r${x}${z}` });
    scene.add(bicycle.group, hero.group);
    riders.push({ bicycle, hero, bike: { ...STILL, x, z, heading: turn, ...state } });
  };
  for (let i = 0; i < 7; i++) await add(i * GAP, 0, Math.PI / 2, { crank: (i / 7) * 2 * Math.PI });
  for (let i = 0; i < 7; i++) await add(i * GAP, -20, i > 6 ? 0 : -0.5, { seat: [0, 0.18, 0.34, 0.5, 0.66, 0.82, 1][i], foot: 1, speed: 0, effort: 0, crank: Math.PI - 0.7, lean: -0.12 * [0, 0.18, 0.34, 0.5, 0.66, 0.82, 1][i] });
  await add(30, 0, 0, { crank: 0.9, spinning: true });
  await add(40, 0, 0, { foot: 1, speed: 0, effort: 0, crank: Math.PI - 0.7, lean: -0.12, steer: 0.12 });
  await add(50, 0, 0, { lean: 0.5, steer: -0.16, crank: Math.PI / 2 });
  await add(60, 0, 0, { effort: 1, crank: 1.2, speed: 8 });
  return {
    update(dt) {
      for (const { bicycle, hero, bike } of riders) {
        const contacts = bicycle.show(bike);
        hero.group.position.set(bike.x, 0, bike.z);
        hero.group.rotation.set(0, bike.heading, bike.lean, 'YXZ');
        hero.move({ speed: bike.speed, turn: 0, ride: { bike, contacts } });
        hero.update(dt);
      }
    },
  };
}
