// Bicycle stand: three steel hoops set at an angle to the kerb, with whatever people have locked to them.
import { tube, turned } from '../../geometry/shapes.js';
import { linear } from '../../geometry/colour.js';
import { buildFrame, buildSteering, steered } from './bicycle.js';
import { Prefab, remember } from './prefab.js';
import { arc, spread } from './sheet.js';
import { fallenLeaves, stickers } from './smallthings.js';
import { buildSpokedWheel } from './wheels.js';

const PAINTS = ['#1e2a2b', '#5a1f1b', '#cbbf9f', '#2c4a3b', '#46525c', '#8c6a2a', '#1b1b1c', '#7c8f86'];
const GALVANISED = { tint: [0.62, 0.62, 0.6], grime: 0.55 };

function hoop(b) {
  const h = 0.8, r = 0.13, half = 0.36;
  const path = [[0, 0, -half], ...arc(-half + r, h - r, r, Math.PI, Math.PI / 2, 5).map(([z, y]) => [0, y, z]),
    ...arc(half - r, h - r, r, Math.PI / 2, 0, 5).map(([z, y]) => [0, y, z]), [0, 0, half]];
  b.add('chrome', tube(path, 0.024, { sides: 6, caps: false }), GALVANISED);
  for (const z of [-half, half]) b.add('chrome', turned([[0.075, 0], [0.075, 0.008], [0.03, 0.01]], 12), { z, ...GALVANISED, grime: 0.75 });
}

const loop = (rx, ry, r, n = 10) => tube(
  spread(0, Math.PI * 2, n).slice(0, -1).map((t) => [Math.cos(t) * rx, Math.sin(t) * ry, Math.sin(2 * t) * 0.02]), r, { sides: 4, closed: true });

export function buildBikes(b, item, ctx, rng) {
  const angle = (rng.chance(0.5) ? 1 : -1) * 0.76, stand = remember(ctx, 'bike hoop', () => new Prefab(hoop));
  const frame = (step) => remember(ctx, `bike frame ${step}`, () => new Prefab((p) => buildFrame(p, { step, plain: true, stand: false }))); // locked to a hoop it needs no stand
  const steering = (load) => remember(ctx, `bike steering ${load}`, () => new Prefab((p) => buildSteering(p, { load, plain: true })));
  const lonely = rng.chance(0.4) ? rng.int(0, 2) : -1, loads = rng.chance(0.5) ? ['crate', null, 'basket'] : ['basket', 'crate', null],
    paints = [...PAINTS].sort(() => rng() - 0.5);

  [-1.02, 0, 1.02].forEach((x, i) => {
    const place = b.at({ x, z: 0.16, ry: angle }), side = rng.chance(0.5) ? 1 : -1, back = rng.chance(0.4);
    stand.place(place);
    if (i === lonely) { // only the front wheel was locked
      buildSpokedWheel(place.at({ x: side * 0.055, y: 0.338, z: 0.2, rz: side * 0.06 }), { radius: 0.34, plain: true });
      place.add('rubber', loop(0.06, 0.075, 0.007), { x: side * 0.02, y: 0.62, z: 0.32, ry: 0.3, tint: linear('#a8501c') });
      return;
    }
    const bike = place.at({ x: side * 0.105, z: rng.range(-0.05, 0.08), ry: back ? Math.PI : 0,
      rz: (back ? -1 : 1) * side * rng.range(0.045, 0.075) });
    const body = { body: linear(paints[i]) };
    frame(rng.chance(0.45)).place(bike, {}, body);
    steering(loads[i]).place(bike.at(steered(rng.range(0.12, 0.42) * (rng.chance(0.5) ? 1 : -1))), {}, body);
    place.add('rubber', loop(0.075, 0.1, 0.0085),
      { x: side * 0.055, y: 0.56, z: back ? 0.06 : -0.06, rx: 0.3, ry: 0.4, tint: linear(rng.pick(['#1c1b1a', '#7a1f17', '#2d5a4a'])) });
  });
  stickers(b.at({ x: -1.02, z: 0.16, ry: angle }).at({ z: 0.36 }), ctx, rng, { radius: 0.0245, low: 0.35, high: 0.55, chance: 0.8 });
  fallenLeaves(b, rng, 9, (u, v) => ({ x: (u - 0.5) * 3.2, y: 0.006, z: (v - 0.5) * 1.4 + 0.16 }));
  return { obstacle: { w: 3.3, d: 1.55, z: 0.16 } };
}
