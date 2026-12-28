// Everything above the shop floor of one building.
import { blackout, partyWall } from './sides.js';
import { survey } from './house.js';
import { brownstone } from './styles/brownstone.js';
import { castiron } from './styles/castiron.js';
import { cinema } from './styles/cinema.js';
import { garage } from './styles/garage.js';
import { library } from './styles/library.js';
import { limestone } from './styles/limestone.js';
import { modern } from './styles/modern.js';
import { painted } from './styles/painted.js';
import { temple } from './styles/temple.js';
import { tenement } from './styles/tenement.js';
import { warehouse } from './styles/warehouse.js';

const STYLES = { brownstone, castiron, cinema, library, limestone, modern, painted, temple, tenement, warehouse };

const INSIDE = { modern: 1.4, temple: 2.4, library: 0.85 }; // how far behind the building line the inside of a house begins, where that is unusual

export function raise(batch, spec, ctx) {
  const house = survey(batch, spec, ctx);
  house.party = partyWall(house);
  (spec.floors === 1 ? garage : STYLES[spec.style] || tenement)(house);
  for (const front of house.fronts) blackout(front, { depth: INSIDE[spec.style] || 0.6, top: house.eaves ?? house.h - 0.1, wall: house.wall });
}
