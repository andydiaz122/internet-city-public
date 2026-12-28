// A stretch of street with one of everything the furniture builder makes.
//   node tools/lab.mjs src/lab/furniture.lab.js --sheet
//   --query only=lamp,panel   builds just those kinds; any piece can then be seen with --cam and --look
import { Vector3 } from 'three/webgpu';
import { Batch } from '../geometry/batch.js';
import { box } from '../geometry/shapes.js';
import { createSigns } from '../materials/signs.js';
import { buildFurniture } from '../world/furniture.js';
import { facing } from '../world/plan.js';

export const ground = false;
export const views = {
  sidewalk: { cam: [-14.1, 1.7, -3.3], look: [2, 1.35, -1.6], fov: 52 },
  across: { cam: [-1.6, 1.7, 11.6], look: [-2.6, 1.5, 0], fov: 50 },
  panel: { cam: [-4.1, 1.65, 2.5], look: [-4.4, 1.62, -1.05], fov: 45 },
  car: { cam: [-4.1, 1.5, 3.5], look: [-6.2, 0.68, 1.5], fov: 50 },
  van: { cam: [9.2, 1.7, 5.4], look: [5.2, 1.3, 1.3], fov: 50 },
  scooter: { cam: [-16.9, 1.45, 3.3], look: [-18.6, 0.62, 1.4], fov: 48 },
  barrier: { cam: [47.4, 1.7, 12], look: [50.4, 1.9, 0], fov: 55 },
  far: { cam: [-29, 1.7, 3.6], look: [10, 2.2, 0], fov: 40 },
};

const south = new Vector3(0, 0, 1), east = new Vector3(1, 0, 0), west = new Vector3(-1, 0, 0), north = new Vector3(0, 0, -1);
const PAVING = 0.15, LINE = -1.05;
const at = (kind, x, z = LINE, front = south, more = {}) => {
  const y = kind === 'vehicle' || kind === 'barrier' ? 0 : PAVING;
  return { kind, matrix: facing(new Vector3(x, y, z), front), seed: `${kind}-lab-${x}`, arm: 'timeline', side: 1, s: 20 + x, ...more };
};
const parked = (model, x, z, front, more) => at('vehicle', x, z, front, { model, ...more });

const STAGE = [
  at('panel', -4.4), at('panel', -10.4, LINE, north), at('lamp', -7.4, -0.6),
  at('bench', -1.6), at('bench', -1.6, -4.6, south, { arm: 'square', guest: 'cat' }),
  at('bin', 0.2), at('newsbox', 1.8), at('mailbox', 3.4), at('hydrant', 4.7, -0.5),
  at('streetsign', 6, -0.6, south, { text: 'The Timeline' }), at('fingerpost', 9, -2.4),
  at('bikes', -14.6), at('planter', -18.4), at('barrier', 50, 0, south, { width: 20 }),
  parked('car', -7, 1.3, east, { body: 'hatch', paint: '#6b1f1f', rim: 1 }),
  parked('car', -1.6, 1.32, west, { body: 'wagon', paint: '#8d9499', rim: 0 }),
  parked('van', 4.4, 1.36, east, { livery: 'tcp' }), parked('van', 12, 1.36, west, { livery: 'udp' }),
  parked('scooter', -18.6, 1.5, east, { paint: '#8fa08c', cargo: 'case' }),
  parked('scooter', -24.2, 1.5, west, { paint: '#5c1d18', cargo: 'crate' }),
  parked('trike', -21.6, 1.4, east),
];

export default async function lab({ scene, materials, engine, query }) {
  const only = query.get('only')?.split(',');
  const b = new Batch();
  b.add('sidewalk', box(60, 0.15, 6, { base: true }), { z: -3 });
  b.add('granite', box(60, 0.17, 0.3, { base: true, bevel: 0.015 }), { y: -0.018, z: 0.15 });
  b.add('asphalt', box(60, 0.02, 12, { base: true }), { y: -0.02, z: 6.3 });
  b.add('brick_red', box(60, 9, 0.5, { base: true }), { z: -6.2 });
  b.add('limestone', box(60, 0.9, 0.62, { base: true, bevel: 0.02 }), { z: -6.2 });
  // A piece of cross street for the hoarding that closes it.
  if (!only || only.includes('barrier')) {
    b.add('asphalt', box(10.8, 0.02, 60, { base: true }), { x: 50, y: -0.02, z: 24 });
    for (const s of [1, -1]) {
      b.add('sidewalk', box(4.3, 0.15, 60, { base: true }), { x: 50 + s * 7.85, z: 24 });
      b.add('granite', box(0.3, 0.17, 60, { base: true, bevel: 0.015 }), { x: 50 + s * 5.55, y: -0.018, z: 24 });
    }
  }
  scene.add(b.build(materials, { name: 'set' }));

  const signs = createSigns(materials), ctx = { materials, signs, engine };
  const batch = new Batch(), t0 = performance.now(), counts = {};
  const places = STAGE.filter((p) => !only || only.includes(p.kind) || only.includes(p.model));
  let update = null;
  for (const p of places) {
    const before = batch.triangles, made = buildFurniture(batch, [p], ctx);
    const name = p.model ? `${p.kind}:${p.model}` : p.kind;
    counts[name] = Math.max(counts[name] || 0, Math.round(batch.triangles - before));
    update = made.update || update;
  }
  scene.add(batch.build(materials, { name: 'furniture' }));
  signs.finish();
  const time = Math.round(performance.now() - t0);
  console.log(`built in ${time} ms, ${batch.parts.size} materials, ${signs.sheets.length} sign sheets; triangles ${JSON.stringify(counts)}`);
  return { update };
}
