// The light, looked at in a finished block, on cards of known colour, and overhead.
//   --query part=sky     the sky alone
//   --query part=cards   the light meter alone
//   --query part=city    every street, for the air down a long street and the cost of baking
//   --query bounce=0     without the baked bounce light, for comparison
import { Batch } from '../geometry/batch.js';
import { linear } from '../geometry/colour.js';
import { box } from '../geometry/shapes.js';
import { buildCity } from '../world/city.js';
import { bakeLight } from '../engine/light.js';
import { Box3, Vector3 } from 'three/webgpu';

const part = new URLSearchParams(globalThis.location?.search || '').get('part');
export const ground = false;
const toward = (x, z, up = 0.32) => ({ cam: [0, 1.7, 0], look: [x * 10, 1.7 + up * 10, z * 10], fov: 50 });
const CARDS = ['#7c1f1c', '#1f3a5f', '#2f4b34', '#d8b65a', '#111111', '#777777', '#bbbbbb', '#ffffff'];
export const views = part === 'cards' ? { cards: { cam: [0, 1.7, 7.5], look: [0, 1.4, 0], fov: 50 }, cardstreet: { cam: [0, 1.7, 22], look: [0, 3.5, 0], fov: 50 } } : part === 'sky'
  ? { north: toward(0, -1), east: toward(1, 0), south: toward(0, 1), west: toward(-1, 0), up: toward(0.3, -1, 1.6), sunside: toward(-0.542, 0.542) }
  : part === 'city' ? {
    north: { cam: [2, 1.7, -24], look: [-0.5, 4, -90], fov: 45 },
    south: { cam: [-2, 1.7, 24], look: [0.5, 4, 90], fov: 45 },
    east: { cam: [24, 1.7, 2], look: [90, 4, 0], fov: 45 },
    west: { cam: [-24, 1.7, -2], look: [-90, 4, 0], fov: 45 },
    square: { cam: [16, 1.7, 16], look: [-20, 5, -24], fov: 55 },
    roofs: { cam: [30, 46, 70], look: [0, 0, -30], fov: 50 },
  }
  : {
    timeline: { cam: [2.5, 1.7, -30], look: [-1, 3, -70], fov: 50 },
    shade: { cam: [-7.6, 1.7, -30], look: [-9.4, 2.3, -46], fov: 50 },
    sidewalk: { cam: [8.2, 1.7, -36], look: [7.6, 2.0, -60], fov: 50 },
    across: { cam: [6.5, 1.7, -46], look: [-10, 5, -50], fov: 55 },
    door: { cam: [-8.2, 1.6, -40.5], look: [-10, 1.6, -42], fov: 50 },
    arrival: { cam: [0, 1.75, 15], look: [0, 4.2, -30], fov: 50 },
  };

export default async function lab({ scene, materials, engine, query }) {
  if (part === 'sky') return {};
  if (part === 'cards') {
    scene.add(cards(materials));
    await materials.ready();
    if (query.get('bounce') !== '0') await bakeLight({ scene, engine, bounds: new Box3(new Vector3(-16, 0, -4), new Vector3(16, 16, 26)) });
    return {};
  }
  const inBlock = (o) => { const x = o.matrix.elements[12], z = o.matrix.elements[14]; return Math.abs(x) < 40 && z < 30 && z > -75; };
  const only = part === 'city' ? {} : { lots: inBlock, places: inBlock };
  const city = await buildCity({ scene, materials, engine, ...only });
  await materials.ready();
  if (query.has('haze')) engine.sky.haze.density.value = +query.get('haze');
  const started = performance.now(), prepared = engine.pipeline.prepare().then(() => Math.round(performance.now() - started));
  if (query.get('bounce') !== '0') {
    const { looks, ...numbers } = await bakeLight({ scene, engine });
    console.log('baked ' + JSON.stringify(numbers));
  }
  console.log(`shaders ready after ${await prepared} ms`);
  return { update: city.update };
}

/** One row of cards facing the sun, one in the shadow of a ledge, between two walls. */
function cards(materials) {
  const b = new Batch();
  CARDS.forEach((hex, i) => {
    b.add('wood_painted', box(0.75, 0.75, 0.1, { base: true }), { x: -3 + i * 0.86, y: 0.2, z: 1.5, tint: linear(hex) });
    b.add('wood_painted', box(0.75, 0.75, 0.1, { base: true }), { x: -3 + i * 0.86, y: 1.2, z: -0.95, tint: linear(hex) });
  });
  b.add('concrete', box(16, 0.3, 3, { base: true }), { y: 2.6, z: 0 });
  b.add('brick_red', box(16, 9, 0.5, { base: true }), { z: -1.5 });
  for (const side of [-1, 1]) {
    b.add(side < 0 ? 'brick_red' : 'limestone', box(8, side < 0 ? 7 : 14, 40, { base: true }), { x: side * 14, z: 4 });
    b.add('sidewalk', box(4, 0.15, 40, { base: true }), { x: side * 8, z: 6 });
  }
  b.add('asphalt', box(12, 0.02, 40, { base: true }), { z: 6 });
  return b.build(materials, { name: 'light' });
}
