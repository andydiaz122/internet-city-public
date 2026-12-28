// A short street of ground floors with real tenants: the right side has the raking afternoon sun, the left side lies in the shade.
//   node tools/lab.mjs src/lab/shopfronts.lab.js --sheet                     the mixed street
//   ... --query set=quiet | stoops | corner | grand | jokes | sites | atlas   other tenants
//   ... --query right=radio,cookies&left=xkcd,flats-3                         your own row: site or filler ids, or ids of lots
//   ... --query set=jokes&portraits=1                                         every front by itself, from the middle of the road
import { Matrix4, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Vector3 } from 'three/webgpu';
import { Batch } from '../geometry/batch.js';
import { random } from '../geometry/random.js';
import { box, wallWithOpenings } from '../geometry/shapes.js';
import { createSigns } from '../materials/signs.js';
import { FILLERS } from '../web/sites.js';
import { LOTS, facing } from '../world/plan.js';
import { buildGround, masonry } from '../world/shopfronts/build.js';

export const ground = false;

const SETS = {
  street: { right: ['songmaker', 'cookies', 'github', 'cafe', 'gutenberg'], left: ['threejs', 'password', 'arena', 'spam', 'poolsuite'] },
  jokes: { right: ['laundry', 'terms', 'guestbook', 'ringtone', 'forsale'], left: ['captcha', 'lorem', 'construction', 'cookies', 'cafe'] },
  sites: { right: ['spotify', 'stackoverflow', 'xkcd', 'reddit', 'slowroads'], left: ['lichess', 'openstreetmap', 'nytimes', 'weather', 'excalidraw'] },
  past: { right: ['win98', 'tumblr12', 'geocities09', 'twitter06', 'slowroads'], left: ['vine13', 'nyan', 'digg08', 'apple07', 'pixels'] },
  quiet: {
    right: ['timeline-right-02', 'timeline-right-10', 'timeline-left-10', 'com-right-02', 'com-left-03'],
    left: ['com-right-11', 'com-left-09', 'localhost-right-05', 'org-left-03', 'localhost-left-03'],
  },
  stoops: {
    right: ['messenger', 'timeline-right-05', 'timeline-right-12', 'com-right-13', 'arxiv'],
    left: ['timeline-left-02', 'localhost-left-12', 'org-left-05', 'org-left-08', 'org-left-10'],
  },
  home: { right: ['home'], left: ['timeline-left-07', 'localhost-left-01'] },
  corner: { right: ['bikenyc'], left: ['hackernews'] },
  corners: { right: ['example'], left: ['x'] },
};
const search = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
const set = search.get('set') || 'street';
const LINE = 10, PAVING = 0.15;

export const views = {
  sunny: { cam: [7.4, 1.7, 1.5], look: [9.4, 2.0, -16], fov: 50 },
  shade: { cam: [-7.2, 1.7, 2.5], look: [-9.5, 2.0, -15], fov: 50 },
  across: { cam: [-6.6, 1.7, -11], look: [10, 2.3, -12.5], fov: 50 },
  opposite: { cam: [6.6, 1.7, -12], look: [-10, 2.3, -11], fov: 50 },
  door: { cam: [7.6, 1.62, -10.2], look: [10, 1.55, -11.9], fov: 45 },
  window: { cam: [-7.7, 1.6, -11.2], look: [-10, 1.5, -12.3], fov: 45 },
  street: { cam: [0.4, 1.75, 9], look: [0, 2.4, -20], fov: 50 },
  far: { cam: [-2, 1.8, 27], look: [2.5, 2.6, -16], fov: 40 },
};

const lotFor = (name) => LOTS.find((l) => l.spec && (l.id === name || l.spec.site === name || (FILLERS[name] && l.spec.name === FILLERS[name].name)));

const rows = { ...SETS.street, ...SETS[set] };
for (const side of ['right', 'left']) if (search.get(side)) rows[side] = search.get(side).split(',');
if (search.get('portraits')) {
  for (const k of Object.keys(views)) delete views[k];
  for (const [side, s] of [['right', 1], ['left', -1]]) {
    let z = 0;
    for (const name of rows[side]) {
      const w = lotFor(name)?.spec.width || 0, far = w > 10 ? 7.6 : 5.2;
      views[name] = { cam: [s * (LINE - far), 1.7, z - w / 2 + 0.6], look: [s * LINE, 2.15, z - w / 2], fov: 56 };
      z -= w;
    }
  }
}

export default async function lab({ scene, materials, engine }) {
  if (set === 'atlas') return showSheet(scene, materials);

  const stage = new Batch(), length = 60;
  stage.add('asphalt', box(11.4, 0.1, length), { y: -0.05, z: -length / 2 + 14 });
  for (const s of [-1, 1]) {
    stage.add('granite', box(0.3, 0.19, length, { bevel: 0.015 }), { x: s * 5.55, y: 0.055, z: -length / 2 + 14 });
    stage.add('sidewalk', box(5.2, 0.15, length), { x: s * 8.3, y: 0.075, z: -length / 2 + 14 });
  }
  const signs = createSigns(materials), ctx = { materials, signs, engine }, t0 = performance.now(), counts = {};
  for (const [side, f] of [['right', new Vector3(-1, 0, 0)], ['left', new Vector3(1, 0, 0)]]) {
    let z = 0;
    for (const [i, name] of rows[side].entries()) {
      const lot = lotFor(name);
      if (!lot) {
        console.warn(`no lot for ${name}`);
        continue;
      }
      const last = i === rows[side].length - 1, outer = side === 'right' ? ['right', 'left'] : ['left', 'right'];
      const spec = { ...lot.spec, left: 20, right: 20, ...(i === 0 ? { [outer[0]]: 0 } : {}), ...(last ? { [outer[1]]: 0 } : {}) };
      const at = facing(new Vector3(side === 'right' ? LINE : -LINE, PAVING, z - spec.width / 2), f), before = stage.triangles, b = stage.at(at);
      buildGround(b, spec, { ...ctx, rng: random(spec.seed) });
      counts[name] = Math.round(stage.triangles - before);
      upstairs(b, spec, ctx);
      z -= spec.width;
    }
  }
  scene.add(stage.build(materials, { name: 'shops' }));
  signs.finish();
  console.log(
    `built in ${Math.round(performance.now() - t0)} ms, ${stage.parts.size} materials, ${signs.sheets.length} sign sheets; triangles ${JSON.stringify(counts)}`,
  );
}

/** A plain wall with windows, so the ground floor stands under something. */
function upstairs(b, spec, ctx) {
  const { material, tint } = masonry(spec, ctx), openings = [], n = Math.max(2, Math.round(spec.width / 2.4)), step = spec.width / n;
  for (let f = 0; f < 2; f++) for (let i = 0; i < n; i++) openings.push({ x: -spec.width / 2 + step * (i + 0.5), y: 0.8 + f * 3.3, w: 1.1, h: 1.8 });
  b.add(material, wallWithOpenings(spec.width, 7, openings, { reveal: 0.2 }), { y: 4.2, tint });
  for (const o of openings) b.add('window_glass', box(o.w, o.h, 0.04), { x: o.x, y: 4.2 + o.y + o.h / 2, z: -0.2, extra: undefined });
  b.add(material, box(spec.width, 7, spec.depth - 0.4), { y: 7.7, z: -spec.depth / 2 - 0.3, tint });
}

async function showSheet(scene, materials) {
  const { paintSheet } = await import('../world/shopfronts/atlasPaint.js');
  const { CanvasTexture, SRGBColorSpace } = await import('three/webgpu');
  const map = new CanvasTexture(paintSheet());
  map.colorSpace = SRGBColorSpace;
  const m = new Mesh(new PlaneGeometry(16, 8), new MeshBasicNodeMaterial({ map }));
  m.applyMatrix4(new Matrix4().makeTranslation(0, 4, 0));
  scene.add(m);
}
if (set === 'atlas') for (const k of Object.keys(views)) delete views[k];
if (set === 'atlas')
  Object.assign(views, {
    all: { cam: [0, 4, 8.8], look: [0, 4, 0], fov: 50 },
    topLeft: { cam: [-4, 6, 4.4], look: [-4, 6, 0], fov: 50 },
    topRight: { cam: [4, 6, 4.4], look: [4, 6, 0], fov: 50 },
    lowLeft: { cam: [-4, 2, 4.4], look: [-4, 2, 0], fov: 50 },
    lowRight: { cam: [4, 2, 4.4], look: [4, 2, 0], fov: 50 },
  });
