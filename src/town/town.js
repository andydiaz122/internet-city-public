// The town, put together: houses, ground, the green in the middle. The rooms behind the doors come from rooms/, the way through it from main.js.
import { Matrix4 } from 'three/webgpu';
import { buildGreen } from './green.js';
import { buildGround } from './ground.js';
import { buildHouses } from './houses.js';
import { GARDEN, HOUSES, PAVING } from './plan.js';

/** @returns {Promise<{still: object[], moving: object[], obstacles: object[], tall: object[], doors: object[], update: (dt:number, t:number)=>void}>} */
export async function buildTown({ scene, materials, engine }) {
  const houses = buildHouses({ materials, engine }), ground = buildGround({ materials, engine, scene }), green = buildGreen({ materials, engine });
  const still = [...houses.still, ground.group, ...green.still], moving = [...houses.moving, ...green.moving];
  for (const part of [...still, ...moving, green.forLight]) scene.add(part);
  const print = ([x0, z0, x1, z1], top) => ({ matrix: new Matrix4().makeTranslation((x0 + x1) / 2, PAVING, (z0 + z1) / 2), w: x1 - x0, d: z1 - z0, top });
  const { box, gate } = GARDEN, garden = [[box[0], box[1], gate.x - gate.w / 2, box[3]], [gate.x + gate.w / 2, box[1], box[2], box[3]]].map((b) => print(b, 0.8));
  const scaffold = print([3.55, 5.52, 10.4, 7], 8), mixer = print([4.05, 5.05, 5.4, 6.3], 1.6), bench = print([-9.1, -6.9, -5.7, -6.42], 0.62), crates = print([-5.58, -6.98, -4.88, -6.32], 1), pot = print([-2.87, 8.6, -2.37, 9.1], 0.9); // of the home, in South Lane
  return {
    still, moving, doors: houses.doors, obstacles: [...garden, scaffold, mixer, bench, crates, pot, ...green.obstacles], tall: [scaffold, ...green.tall], seats: green.seats,
    triangles: { ...houses.triangles, ground: ground.triangles, ...green.triangles },
    board: houses.board, plate: houses.plate,
    /** Every frame, after the camera has moved. visitor {x, z}: who walks there, so that the pigeons make room. */
    update(dt, t, visitor) { green.update(dt, t, visitor); },
  };
}
