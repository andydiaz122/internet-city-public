// Plants that belong to buildings and street furniture: window boxes, pots, planters, hedges and creepers.
import { Matrix4 } from 'three/webgpu';
import { linear } from '../geometry/colour.js';
import { hash, random } from '../geometry/random.js';
import { SHADE } from './trees/cards.js';
import { hedgeShape, shrub, creeper, boxFilling } from './trees/shrubs.js';
import { brackets as bracketPair, crate, potShape, stems } from './trees/vessels.js';

const VARIANTS = 6; // different fillings per size; the same geometry is used again and again
const kept = new Map();
const keep = (key, make) => { if (!kept.has(key)) kept.set(key, make()); return kept.get(key); };
const colour = (list, r) => linear(r.pick(list));

/** Add greenery to a batch.
 *  kind: 'windowbox' (length m along x, sits on y = 0, box included), 'pot' (one potted shrub, size m),
 *        'planter' (street planter with shrubs, length m), 'hedge' (length, height), 'ivy' (climbs the plane z = 0 over width x height from y = 0)
 *  plant: optional; for boxes 'greens', 'mums', 'asters', 'kale' or 'heather', for pots 'box', 'mums', 'laurel', 'conifer',
 *         'grass', 'burgundy', 'asters' or 'fern'
 *  brackets: window boxes only, iron brackets below y = 0, for walls without a sill to stand on
 *  place: x, y, z, ry as in batch.add */
export function addPlants(batch, { kind, seed = 'plant', length = 1, height = 0.4, width = 1, size = 0.7, plant = null, brackets = false, ...place }) {
  const b = batch.at(place), r = random(`${kind}-${seed}`), variant = hash(String(seed)) % VARIANTS;
  if (kind === 'ivy') {
    const w = Math.round(width * 4) / 4, h = Math.round(height * 2) / 2, english = r.chance(0.25), key = `ivy ${w} ${h} ${variant % 3} ${english}`;
    const { leaves, wood } = keep(key, () => creeper(random(key), w, h, english));
    b.add('foliage', leaves, { sx: width / w, sy: height / h });
    b.add('wood_painted', keep(`${key} wood`, () => stems(wood)), { sx: width / w, sy: height / h, tint: linear('#6a5642'), grime: 0.3 });
    return;
  }
  if (kind === 'hedge') {
    const l = Math.round(length * 5) / 5, h = Math.round(height * 10) / 10, key = `hedge ${l} ${h} ${variant % 3}`, { leaves, core } = keep(key, () => hedgeShape(random(key), l, h));
    b.add('soil', core, { sx: length / l, sy: height / h, tint: SHADE });
    b.add('foliage', leaves, { sx: length / l, sy: height / h });
    return;
  }
  if (kind === 'pot') {
    const vessel = r.pick(['clay', 'clay', 'glazed', 'cube', 'tub']), name = plant || r.pick(['box', 'box', 'mums', 'mums', 'laurel', 'conifer', 'grass', 'burgundy', 'asters', 'fern']);
    const { parts, top, across } = keep(`pot ${vessel}`, () => potShape(vessel));
    const paint = { clay: ['#b5673f', '#a55a38', '#c07a50'], glazed: ['#2d4a52', '#3a3f45', '#5b2f2c', '#d8d0bd'], cube: ['#26292b', '#4a4d4c', '#ddd8cc'], tub: ['#8b8f8e', '#6f7675'] }[vessel];
    const tint = colour(paint, r), turn = new Matrix4().makeRotationY(r() * 6.28);
    for (const { material, geometry, soil } of parts) b.add(material, geometry, { s: size, ry: vessel === 'cube' ? 0 : r() * 6, tint: soil ? undefined : tint, grime: soil ? 0 : r.range(0.12, 0.4) });
    const { leaves, core, tints } = keep(`shrub ${name} ${variant % 4}`, () => shrub(random(`${name} ${variant % 4}`), name));
    const matrix = turn.setPosition(0, top * size, 0).scale({ x: size * across, y: size, z: size * across });
    b.add('foliage', leaves, { matrix, tint: tints ? colour(tints, r) : undefined });
    if (core) b.add('soil', core, { matrix, tint: SHADE });
    return;
  }
  const street = kind === 'planter', l = Math.max(0.4, Math.round(length * 10) / 10), style = plant || r.pick(street ? ['greens', 'mums', 'heather', 'asters'] : ['greens', 'greens', 'mums', 'mums', 'asters', 'kale', 'heather']);
  const look = street ? r.pick([['concrete', null], ['wood_painted', '#3a4238'], ['metal_painted', '#4b3428'], ['wood_varnished', null]]) : r.pick([['wood_painted', '#e9e5da'], ['wood_painted', '#e9e5da'], ['wood_painted', '#26302b'], ['metal_painted', '#1f2224'], ['wood_painted', '#5d6b62'], ['wood_varnished', null]]);
  const vessel = keep(`${kind} ${l}`, () => crate(l, street));
  b.add(look[0], vessel.box, { sx: length / l, tint: look[1] ? linear(look[1]) : undefined, grime: r.range(0.08, 0.3) });
  b.add('soil', vessel.soil, { sx: length / l });
  if (brackets && !street) b.add('iron', keep(`brackets ${l}`, () => bracketPair(l)), { sx: length / l, tint: linear('#1c1e20'), grime: 0.2 });
  const { leaves, tints } = keep(`${kind} ${l} ${style} ${variant}`, () => boxFilling(random(`${kind} ${style} ${variant}`), l, vessel, style));
  b.add('foliage', leaves, { sx: length / l, sy: street ? 1 : Math.min(1.35, Math.max(0.6, height / 0.4)), tint: tints ? colour(tints, r) : undefined });
}
