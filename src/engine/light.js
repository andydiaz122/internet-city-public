// Bounce light. Baked once, after the city stands: sun and sky fall on the houses, and the houses light each other.
//   await bakeLight({ renderer, scene, engine });                 the whole city, streets taken from the plan
//   await bakeLight({ renderer, scene, engine, bounds, areas });  any other scene: a Box3 and the places people walk
// Until then every surface gets the same even light (StreetLight.even).
import { Box3, Color, Vector3 } from 'three/webgpu';
import { ARMS, SQUARE, STREET } from '../world/plan.js';
import { QUARTERS } from '../world/quarters/plan.js';
import { collect } from './light/collect.js';
import { gatherLight } from './light/gather.js';
import { shadeGround } from './light/ground.js';
import { Voxels } from './light/voxels.js';
import { SUN_COLOUR, SUN_DIRECTION, SUN_STRENGTH } from './sky.js';

const BESIDE = 2; // metres of house measured along with the street
const TALLEST = 24;
const breathe = () => new Promise((ok) => { setTimeout(ok); }); // lets the page answer between the stages

/** The square, the streets and the quarters as rectangles on the ground. */
function streetAreas() {
  const s = SQUARE.half + BESIDE, w = STREET.half + BESIDE;
  const areas = [{ x0: -s, z0: -s, x1: s, z1: s }];
  for (const arm of Object.values(ARMS)) {
    const { x: dx, z: dz } = arm.dir;
    const from = SQUARE.half, to = SQUARE.half + arm.length + BESIDE;
    const x = [dx * from, dx * to], z = [dz * from, dz * to];
    areas.push({
      x0: Math.min(...x) - Math.abs(dz) * w, x1: Math.max(...x) + Math.abs(dz) * w,
      z0: Math.min(...z) - Math.abs(dx) * w, z1: Math.max(...z) + Math.abs(dx) * w,
    });
  }
  for (const { box: [x0, z0, x1, z1] } of Object.values(QUARTERS)) areas.push({ x0, z0, x1, z1 });
  return areas;
}

/** @param {{renderer, scene, engine, bounds?:Box3, areas?:{x0,z0,x1,z1}[], rays?:number, bounces?:number}} o
 *  @returns {Promise<{ms:number, collecting:number, gathering:number, paving:number, triangles:number, points:number, measured:number}>} */
export async function bakeLight({ scene, engine, bounds, areas, rays, bounces }) {
  const started = performance.now();
  const places = areas || (bounds ? [{ x0: bounds.min.x, z0: bounds.min.z, x1: bounds.max.x, z1: bounds.max.z }] : streetAreas());
  const box = bounds || new Box3(
    new Vector3(Math.min(...places.map((a) => a.x0)) - 1, 0, Math.min(...places.map((a) => a.z0)) - 1),
    new Vector3(Math.max(...places.map((a) => a.x1)) + 1, TALLEST, Math.max(...places.map((a) => a.z1)) + 1),
  );
  const voxels = new Voxels({ min: box.min, max: box.max, sun: SUN_DIRECTION });
  const looks = collect(scene, voxels);
  const collected = performance.now();
  await breathe();
  const sun = new Color(SUN_COLOUR).multiplyScalar(SUN_STRENGTH).toArray();
  const baked = gatherLight({ voxels, areas: places, sky: engine.sky.look, sun, rays, bounces });
  const gathered = performance.now();
  await breathe();
  const ground = shadeGround({ voxels, areas: places });
  engine.sky.bounce.load(baked, ground);
  const done = performance.now(), took = (from, to) => Math.round(to - from);
  return { ms: took(started, done), collecting: took(started, collected), gathering: took(collected, gathered), paving: took(gathered, done), texels: ground.texels, triangles: Math.round(voxels.triangles), ...baked.stats, looks };
}
