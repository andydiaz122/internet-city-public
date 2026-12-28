// Two quarters behind the ends of two streets: the studio lot where a step is tried before it is taken, and the gardens of the clubs.
// World metres seen from above, x east and z south; a box is [x0, z0, x1, z1]. Nothing in here needs anything else, so the server reads it as well.

export const WALL = 0.45; // thickness of the walls around the gardens
const PASSAGE = 7; // metres of street in front of a gate that count as the way in

/** The lot. You come through the gate from the north. On your right the stage, open toward you; on your left the way that a hundred people walk who start where you start. */
export const REHEARSAL = {
  id: 'rehearsal', name: 'The Rehearsal', line: 'Try the next step before you take it', arm: 'localhost',
  box: [-22, 119, 22, 188],
  gate: { x: 0, z: 119, half: 4.2 },
  arrive: { stand: [0, 122.5], look: [0, 150] },
  rooms: [[-4.2, 119 - PASSAGE, 4.2, 126], [-21.6, 119.5, 21.6, 187.6]],
  stage: [-19, 130, -5, 141], // its open side is z = 130
  audience: [-18, 123.5, -6, 128],
  way: { x: 9.5, half: 4.5, from: 128, to: 180 }, // walked toward the south
  goal: [4, 181, 15, 186.6], // where those who made it stand
  desk: { x: 21.55, z: 125.5, faces: [-1, 0], width: 4.8, height: 3 }, // the page on the wall where a goal is written down
  branches: { x: -12, z: 141.6, faces: [0, 1], width: 6.4, height: 3.6 }, // on the back of the stage: every way the scene could go
};

const PITCH = 16, DEEP = 17, FIRST = -138; // metres of alley per garden, depth of a garden, where the first begins
const garden = (row, side) => {
  const east = FIRST - row * PITCH, west = east - PITCH + 0.8, near = side * 4.6, far = side * (4.6 + DEEP), middle = (east + west) / 2;
  return {
    id: `garden-${row * 2 + (side > 0 ? 2 : 1)}`, side,
    box: [west, Math.min(near, far), east, Math.max(near, far)],
    gate: { x: middle, z: side * (4.6 - WALL / 2), half: 0.95, faces: [0, -side] }, // faces: from the garden out to the alley
    keeper: [middle + 1.75, side * 3.2], // beside the gate, on the alley
    table: [middle, side * (4.6 + DEEP * 0.5)],
    board: { x: middle, z: side * (4.6 + DEEP - 0.12), faces: [0, -side], width: 3.6, height: 2.25 }, // on the back wall: what the members say
  };
};

/** The clubs. An alley between walls, three gardens on either side, and at its end the Registry, where a qualification is proved once. */
export const GARDENS = {
  id: 'gardens', name: 'The Walled Gardens', line: 'Clubs with a door, and somebody at it', arm: 'org',
  box: [-212, -24, -135, 24],
  arrive: { stand: [-137.5, 0], look: [-190, 0] },
  alley: [-191, -4, -135 + PASSAGE, 4],
  court: [-191.4, -13, -186.4, 13],
  plots: [0, 1, 2].flatMap((row) => [garden(row, -1), garden(row, 1)]),
};
GARDENS.rooms = [GARDENS.alley, GARDENS.court, ...GARDENS.plots.flatMap((p) => [p.box, [p.gate.x - p.gate.half, Math.min(p.side * 3, p.side * 6.2), p.gate.x + p.gate.half, Math.max(p.side * 3, p.side * 6.2)]])];

export const REGISTRY = {
  id: 'registry', name: 'The Registry', line: 'Prove something once, and every door knows', arm: 'org',
  middle: [-201, 0], radius: 9,
  arrive: { stand: [-187.4, 0], look: [-200, 0] },
  desk: { x: -191.7, z: 0, faces: [1, 0], width: 3.4, height: 2.2 },
};

export const QUARTERS = { rehearsal: REHEARSAL, gardens: GARDENS };
/** Everything a visitor can ask for by name. */
export const NAMED = { ...QUARTERS, registry: REGISTRY };

const ALL = Object.values(QUARTERS); // asked for half a million places when the city starts
const within = ([x0, z0, x1, z1], x, z, margin = 0) => x >= x0 + margin && x <= x1 - margin && z >= z0 + margin && z <= z1 - margin;

/** The quarter at this place, walls included, or null. */
export const quarterAt = (x, z) => ALL.find((q) => within(q.box, x, z)) || null;

/** Can a person stand here, as far as the walls of the quarters are concerned? The passage from the street begins before the quarter does. */
export const openQuarter = (x, z, margin = 0) => ALL.some((q) => within(q.box, x, z, -PASSAGE) && q.rooms.some((room) => within(room, x, z, margin)));

/** The garden somebody stands in, or null in the alley. */
export const gardenAt = (x, z) => GARDENS.plots.find((p) => within(p.box, x, z)) || null;

/** What one walks on here, or null outside the quarters: boards on the stage and on the way, gravel in the gardens beside the path and the terrace. */
export function floorAt(x, z) {
  const quarter = quarterAt(x, z);
  if (!quarter) return null;
  if (quarter === REHEARSAL) { const { way } = REHEARSAL; return within(REHEARSAL.stage, x, z) || (Math.abs(x - way.x) < way.half && z > way.from && z < way.to) ? 'wood' : 'stone'; }
  const plot = gardenAt(x, z);
  if (!plot) return 'stone';
  const [tx, tz] = plot.table;
  return Math.abs(x - tx) < 0.95 && Math.abs(z) < Math.abs(tz) || (Math.abs(x - tx) < 4.2 && Math.abs(z - tz) < 2.6) ? 'stone' : 'gravel';
}
