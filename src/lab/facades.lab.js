// Facades on a street of their own, 20 m wide like the real ones: a row in the sun (north side) and a row in the shade.
//   node tools/lab.mjs src/lab/facades.lab.js --sheet
//   --query style=tenement        only buildings of one style
//   --query lot=corner-n-w        one building alone, with the street and its neighbours' heights as in the city
//   --query sun=0.001             without sunlight, to tell a reflection from a hole in the shadow
import { Matrix4 } from 'three/webgpu';
import { Batch } from '../geometry/batch.js';
import { box } from '../geometry/shapes.js';
import { random } from '../geometry/random.js';
import { createSigns } from '../materials/signs.js';
import { raise } from '../world/facades/build.js';
import { buildGroundFloor } from '../world/shopfronts.js';
import { LOTS, totalHeight } from '../world/plan.js';

const X = 80; // the lab stands where .com Street would be, so that the glass reflects a street and not the square
const SUN = ['timeline-right-01', 'org-right-02', 'timeline-left-03', 'timeline-left-06', 'org-left-02', 'com-right-02', 'localhost-right-04'];
const SHADE = ['com-left-04', 'localhost-left-02', 'timeline-right-04', 'org-left-08', 'com-left-10', 'org-right-05', 'com-right-04'];

export const ground = true;
const view = (cam, look, fov) => ({ cam: [cam[0] + X, cam[1], cam[2]], look: [look[0] + X, look[1], look[2]], fov });
const alone = new URLSearchParams(location.search).get('lot');
const single = {
  front: view([0, 1.7, 14], [0, 8.2, -10], 58),
  corner: view([17, 1.7, 5], [3, 8, -12], 56),
  other: view([-15, 1.7, 6], [-1, 8, -12], 56),
  below: view([3.5, 1.7, -6.2], [0.5, 10, -10.4], 66),
  close: view([2.4, 7.4, -6.6], [0.6, 7.2, -10], 56),
  top: view([5, 13.5, 4], [1, 11.5, -10], 44),
  side: view([22, 1.7, -14], [6.5, 8, -17], 62),
  far: view([9, 1.7, 30], [0, 7.5, -10], 34),
};
export const views = alone ? single : {
  across: view([1, 1.7, 8.4], [-2.5, 9, -10], 62),
  shade: view([-1, 1.7, -8.4], [3, 9, 10], 62),
  street: view([-29, 1.7, 5.5], [4, 7.5, -8], 46),
  below: view([2.2, 1.7, -7.7], [-1.8, 11, -10.4], 62),
  close: view([-3.4, 6.2, -7.9], [-4.6, 6.4, -10], 58),
  cornice: view([6, 1.7, 7], [-1, 15, -10], 26),
  far: view([38, 1.7, 3.5], [0, 6.5, -6], 34),
  roofs: view([-20, 27, 14], [2, 10, -14], 46),
};

export default async function lab({ scene, materials, engine, query }) {
  const batch = new Batch(), signs = createSigns(materials), ctx = { materials, signs, engine };
  const style = query.get('style'), all = LOTS.filter((l) => l.spec);
  const pick = (ids, seed) => (style ? all.filter((l) => l.spec.style === style && l.width < 10).filter((_, i) => i % 2 === seed).slice(0, 7) : ids.map((id) => all.find((l) => l.id === id)).filter(Boolean));
  const report = [];
  const row = (lots, z, ry) => {
    let x = -lots.reduce((s, l) => s + l.width, 0) / 2;
    lots.forEach((lot, i) => {
      const height = (l) => (l ? totalHeight(l.spec) : 0), spec = { ...lot.spec, left: height(lots[i - 1]), right: height(lots[i + 1]) };
      const place = new Matrix4().makeRotationY(ry).setPosition(X + (ry ? -1 : 1) * (x + lot.width / 2), 0, z);
      x += lot.width;
      const own = batch.at(place);
      buildGroundFloor(own, spec, { ...ctx, rng: random(spec.seed) });
      const before = batch.triangles, t = performance.now();
      raise(own, spec, { ...ctx, rng: random(`${spec.seed}-upper`) });
      report.push(`${spec.style} ${lot.id} ${lot.width} m x ${spec.floors}: ${Math.round(batch.triangles - before)} tris, ${Math.round(performance.now() - t)} ms`);
    });
  };
  if (alone) {
    const { spec } = all.find((l) => l.id === alone), own = batch.at(new Matrix4().setPosition(X, 0, -10));
    buildGroundFloor(own, spec, { ...ctx, rng: random(spec.seed) });
    const before = batch.triangles, t = performance.now();
    raise(own, spec, { ...ctx, rng: random(`${spec.seed}-upper`) });
    report.push(`${spec.style} ${alone}: ${Math.round(batch.triangles - before)} tris, ${Math.round(performance.now() - t)} ms`);
  } else {
    row(pick(SUN, 0), -10, 0);
    row(pick(SHADE, 1), 10, Math.PI);
  }
  scene.add(batch.build(materials, { name: 'facades' }));
  const bare = new Batch(); // glass without any window data, as other builders may use it
  bare.add('window_glass', box(1.4, 1.2, 0.04), { x: X, y: 1, z: -4, ry: 0.4 });
  if (query.get('bare')) scene.add(bare.build(materials, { name: 'bare' }));
  signs.finish();
  if (query.get('sun')) engine.sky.sun.intensity = Number(query.get('sun')); // 0.001 shows what the sky alone does
  console.log(report.join(' | '));
}
