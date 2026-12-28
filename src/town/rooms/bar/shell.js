// The walls of the bar, its floor and its ceiling. They are as thick as they look: the sun has to stay out except where it is let in.
import { box, moulding } from '../../../geometry/shapes.js';
import { linear } from '../../../geometry/colour.js';
import { random } from '../../../geometry/random.js';
import { DOOR, FLOOR, HIGH, ROOM, WALL, WINDOW } from './plan.js';

const WIDE = ROOM.x1 - ROOM.x0, DEEP = ROOM.z1 - ROOM.z0, X = (ROOM.x0 + ROOM.x1) / 2, Z = (ROOM.z0 + ROOM.z1) / 2;
const PANEL = 1.12; // metres of wood along the foot of the walls
const PLASTER = linear('#b79a6a'), PANELS = [0.7, 0.72, 0.8], PLANKS = [0.95, 1.2, 1.45];
export const CEILING = linear('#b8a888');

/** A wall of `w` x `h` with holes in it, made of blocks. Openings are {x, y, w, h} with x from the middle of the wall and y at their foot. */
export function blocks(add, w, h, d, openings, o) {
  const cuts = [...openings].sort((a, b) => a.x - b.x);
  let from = -w / 2;
  const block = (x0, x1, y0, y1) => { if (x1 - x0 > 0.001 && y1 - y0 > 0.001) add(box(x1 - x0, y1 - y0, d), { x: (x0 + x1) / 2, y: (y0 + y1) / 2, ...o }); };
  for (const c of cuts) {
    block(from, c.x - c.w / 2, 0, h);
    block(c.x - c.w / 2, c.x + c.w / 2, 0, c.y);
    block(c.x - c.w / 2, c.x + c.w / 2, c.y + c.h, h);
    from = c.x + c.w / 2;
  }
  block(from, w / 2, 0, h);
}

export function shell(b) {
  const r = random('floor of the bar'), wide = 0.135, rows = Math.ceil(DEEP / wide);
  for (let j = 0; j < rows; j++) {
    for (let x = ROOM.x0 - r() * 2; x < ROOM.x1;) {
      const long = 1.4 + r() * 1.5, a = Math.max(x, ROOM.x0), e = Math.min(x + long, ROOM.x1), k = 0.72 + r() * 0.5;
      if (e - a > 0.02) b.add('wood_varnished', box(wide - 0.003, 0.02, e - a - 0.003, { bevel: 0.0015 }), { x: (a + e) / 2, y: FLOOR - 0.01, z: ROOM.z0 + (j + 0.5) * wide, ry: Math.PI / 2, tint: PLANKS.map((v) => v * k), grime: 0.18 + r() * 0.14 });
      x += long;
    }
  }
  b.add('concrete', box(WIDE + 0.4, 0.12, DEEP + 0.3), { x: X, y: FLOOR - 0.081, z: Z, tint: [0.03, 0.025, 0.02], grime: 1 });
  b.add('stucco', box(WIDE + 0.6, 0.25, DEEP + 0.6), { x: X, y: FLOOR + HIGH + 0.125, z: Z, tint: CEILING, grime: 0.18 });
  const wall = (at, w, openings) => {
    blocks((g, o) => at.add('stucco', g, o), w, HIGH, WALL - 0.02, openings, { z: -(WALL - 0.02) / 2, tint: PLASTER, grime: 0.12 });
    // wood along the foot, where no opening is in the way
    let from = -w / 2;
    for (const c of [...openings.filter((c) => c.y < PANEL).sort((p, q) => p.x - q.x), { x: w / 2 + 1, w: 2, y: 0 }]) {
      const to = Math.min(c.x - c.w / 2, w / 2), high = Math.min(PANEL, HIGH);
      panels(at, from, to, high);
      if (c.y > 0.1 && c.x < w / 2) panels(at, c.x - c.w / 2, c.x + c.w / 2, c.y);
      from = c.x + c.w / 2;
    }
    at.add('wood_varnished', moulding([[0, 0], [0.012, 0], [0.012, 0.09], [0.028, 0.13], [0.05, 0.17], [0, 0.17]], w), { y: HIGH - 0.17, tint: PANELS, grime: 0.1 });
  };
  const e = 0.004; // the front lines both openings with wood, so the wall stays a hair behind
  wall(b.at({ x: X, y: FLOOR, z: ROOM.z1, ry: Math.PI }), WIDE, [
    { x: X - WINDOW.x, y: WINDOW.sill - e, w: WINDOW.w + 2 * e, h: WINDOW.h + 2 * e }, { x: X - DOOR.x, y: 0, w: DOOR.w + 2 * e, h: DOOR.h + e },
  ]);
  wall(b.at({ x: X, y: FLOOR, z: ROOM.z0 }), WIDE, []);
  wall(b.at({ x: ROOM.x0, y: FLOOR, z: Z, ry: Math.PI / 2 }), DEEP, []);
  wall(b.at({ x: ROOM.x1, y: FLOOR, z: Z, ry: -Math.PI / 2 }), DEEP, []);
}

function panels(at, x0, x1, high) {
  const w = x1 - x0;
  if (w < 0.05) return;
  const x = (x0 + x1) / 2, n = Math.max(1, Math.round(w / 0.62)), step = w / n, o = { tint: PANELS, grime: 0.12 };
  at.add('wood_varnished', box(w, high, 0.018, { base: true }), { x, z: 0.004, ...o });
  at.add('wood_varnished', box(w, 0.13, 0.016, { base: true, bevel: 0.005 }), { x, z: 0.02, ...o });
  at.add('wood_varnished', box(w, 0.05, 0.045, { bevel: 0.012 }), { x, y: high - 0.02, z: 0.02, ...o });
  for (let i = 0; i < n; i++) if (step > 0.2) at.add('wood_varnished', box(step - 0.13, high - 0.34, 0.014, { bevel: 0.006 }), { x: x0 + (i + 0.5) * step, y: 0.13 + (high - 0.18) / 2, z: 0.014, tint: PANELS.map((v) => v * 1.12), grime: 0.08 });
}
