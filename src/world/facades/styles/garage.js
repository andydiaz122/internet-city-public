// One storey: above the doors only a low brick parapet with a stone cap, and a flat roof behind it.
import { linear } from '../../../geometry/colour.js';
import { coping, course, PROFILES } from '../crowns.js';
import { raiseWall } from '../dress.js';
import { shift } from '../house.js';
import { closeRoof, roofClutter } from '../roofs.js';
import { closeSides } from '../sides.js';
import { wallLamp } from '../clutter.js';

export function garage(house) {
  const { spec, rng, lay, h, w, paint } = house, wall = { material: 'brick', tint: house.wall.tint }, top = h + rng.range(0.95, 1.2), side = h + 0.45, deck = h - 0.06;
  const trim = paint('stone_trim', shift(spec.colours.trim, -0.18));
  for (const { batch, length } of house.fronts) raiseWall(batch, [], { ...wall, x0: -length / 2, x1: length / 2, y1: top, rng, reveal: 0.2, top, strength: 1, soot: 0.5, foot: 0.3, lay });
  course(house, 'stone_trim', PROFILES.band(0.14, 0.1), 0, { tint: trim, grime: 0.25 });
  coping(house, { y: top, path: house.line(top, { back: 0.34 }), deep: 0.32, over: 0.06, high: 0.1, tint: trim });
  closeSides(house, { side, ads: 0, lamp: true });
  closeRoof(house, { top, side, deck, wall });
  roofClutter(house, deck);
  wallLamp(house.up, { x: rng.pick([-1, 1]) * w * 0.3, y: 0.34, tint: linear('#2b2d2c'), reach: 0.62, s: 1.1 });
}
