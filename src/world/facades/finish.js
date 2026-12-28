// The unseen three quarters of a building: sides, back, roof and what stands on it.
import { closeSides } from './sides.js';
import { chimney, closeRoof, roofClutter, stairHouse, waterTank } from './roofs.js';

/** top: height of the street wall. chimneys: how many stacks on the party walls; tank: chance of a water tank. */
export function finish(house, { top, side = house.h + 0.25, wall, ads = 0.3, chimneys = 1, tank = 0.3, pots = null, lamp = false }) {
  const { rng, w, h, sx, party } = house, deck = h - 0.06;
  closeSides(house, { side, ads, lamp });
  closeRoof(house, { top, side, deck, wall });
  const far = -sx || rng.pick([-1, 1]);
  for (let i = 0; i < chimneys; i++) {
    const s = i % 2 && !sx ? -far : far;
    chimney(house, s * (w / 2 - 0.62), -rng.range(1.5, 3.4) - (i > 1 ? 5 : 0), { deck, tint: party.tint, high: rng.range(1.2, 2.1), pots: pots ?? rng.int(2, 4) });
  }
  if (rng.chance(tank)) waterTank(house, -far * (w / 2 - 2.1), -rng.range(3.6, 5.5), deck);
  else if (rng.chance(0.7)) stairHouse(house, -far * (w / 2 - 1.8), -rng.range(4, 8), deck, { material: party.material, tint: party.tint });
  roofClutter(house, deck);
}
