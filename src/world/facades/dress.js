// Joins walls and windows: a wall gets its holes and its stains, and every hole gets a window with somebody behind it.
import { random } from '../../geometry/random.js';
import { furnish, openAir } from './rooms.js';
import { piercedWall, weathering } from './walls.js';

/** Wall in the plane z = 0 of `b` with the given openings. top: height where the cornice throws its soot. niches: openings without a sill. */
export function raiseWall(b, openings, { material, tint, x0, x1, y0 = 0, y1, reveal = 0.2, rng, top = y1, soot = 0.4, strength = 0.8, foot = 0, ground = 0, grime = 0, sill = 0.1, z = 0, lay, niches = [] }) {
  const stains = weathering(openings, { top, rng, strength, soot, foot, ground, sill });
  b.add(material, piercedWall({ x0, x1, y0, y1, openings: [...openings, ...niches], reveal, stains, z, lay }), { tint, grime });
}

/** Windows into openings. unit(o, i) makes the frame; set: how far it stands back from the wall. */
export function fitWindows(b, openings, { unit, tint, material = 'wood_painted', set = 0.14, life = 'flats', lit = 0.18, span = 2, dirt = 0.2, seed = null, grime = 0.1 }) {
  if (!openings.length) return;
  if (!openings[0].glass) furnish(openings, random(seed || openings.map((o) => o.x + o.y * 7).join()), { life, lit, span, dirt });
  openings.forEach((o, i) => {
    const u = unit(o, i), at = { x: o.x, y: o.y, z: (o.z || 0) - set };
    b.add(material, u.wood, { ...at, tint: o.paint || tint, grime });
    b.add('window_glass', u.glass, { ...at, ...o.glass });
    if (u.gap) b.add('window_glass', u.gap, { ...at, ...openAir(o.glass) });
  });
}
