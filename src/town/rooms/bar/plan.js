// Where everything in the bar stands. Plain numbers in world metres, x east, z south, so that tests can read them without a picture.
export const FLOOR = 0.15, HIGH = 3.1;
export const ROOM = { x0: -10.2, z0: -13.6, x1: -2.8, z1: -7.3, y0: FLOOR, y1: FLOOR + HIGH };
export const WALL = 0.3; // of the house, between the room and its front at z = -7
/** Middle, width, height, and the height of the sill above the floor. */
export const WINDOW = { x: -7.3, w: 3.8, h: 1.75, sill: 0.8 };
export const DOOR = { x: -4, w: 1, h: 2.2 };
export const GLASS = -7.18; // the front of the house brings its window, its door and the lining of both openings; its frame begins here, and nothing of the room may reach beyond

export const ROUND = { id: 'round', x: -6.85, z: -8.93, r: 0.68, h: 0.75 };
export const TWO = { id: 'two', x: -9.12, z: -8.02, w: 0.62, d: 0.62, h: 0.75 };
export const COUNTER = { x: -6.95, z: -12.3, w: 5.3, d: 0.62, h: 1.08 }; // its middle; the guests' side is z + d / 2
export const PIANO = { x: -9.88, z: -10.75, w: 1.46, d: 0.62, h: 1.24 }; // against the west wall, the keys to the east

/** From the middle of a table to somebody who sits at it, so that the edge is 0.38 m before them and their hands lie on the wood (features/stage/actor.js). */
const BEFORE = 0.38;
const TURN = Math.PI / 180;

/** Five places round the table. Four lie close together round its far side. The fifth, towards the door, has the width of a free chair on both sides: whoever sits there
 *  has the nearest head almost two metres away and all four before them, and nobody's ear at the edge of the picture. None is quite where a ruler would put it. */
const round = [138, 186, 238, 286, 32].map((degrees, i) => {
  const a = degrees * TURN, far = ROUND.r + BEFORE;
  return { id: `round-${i + 1}`, table: 'round', kind: 'chair', x: ROUND.x + Math.sin(a) * far, y: FLOOR, z: ROUND.z + Math.cos(a) * far, ry: a + Math.PI };
});
const two = [
  { id: 'two-1', table: 'two', kind: 'chair', x: TWO.x - TWO.w / 2 - BEFORE, y: FLOOR, z: TWO.z, ry: Math.PI / 2 }, // its back to the wall, before it the whole room
  { id: 'two-2', table: 'two', kind: 'chair', x: TWO.x, y: FLOOR, z: TWO.z - TWO.d / 2 - BEFORE, ry: 0 }, // looks out of the window
];
export const STOOL = 0.76; // metres above the floor
const stools = [-8.1, -7.15, -6.2].map((x, i) => ({ id: `bar-${i + 1}`, table: 'counter', kind: 'stool', x, y: FLOOR, z: COUNTER.z + COUNTER.d / 2 + 0.3, ry: Math.PI }));

export const CHAIR = 0.46;

/** `y` is the floor under the seat, `h` how high above it one sits, and `ry` where somebody on it looks: 0 is south, a quarter turn is east. */
export const SEATS = [...round, ...two, ...stools].map((seat) => ({ ...seat, h: seat.kind === 'stool' ? STOOL : CHAIR }));
export const TABLES = [ROUND, TWO, { ...COUNTER, id: 'counter' }];
/** What else stands about, as a footprint: middle, size along x and z, height. Nobody walks through any of it. */
export const ABOUT = {
  flap: { x: -9.9, z: -12.3, w: 0.6, d: 0.62, h: 1.08 }, // the counter goes on to the wall; it is lifted by whoever serves
  shelf: { x: -6.95, z: -13.4, w: 4.4, d: 0.42, h: 2.6 },
  crates: { x: -3.36, z: -13.18, w: 0.95, d: 0.75, h: 0.56 },
  bucket: { x: -4.52, z: -10.77, w: 0.32, d: 0.32, h: 0.28 },
  pianoStool: { x: -9.18, z: -10.69, w: 0.36, d: 0.36, h: 0.52 },
  coats: { x: -2.93, z: -9.05, w: 0.26, d: 1.24, h: 1.7 }, // they hang to the knees, and nobody stands in somebody else's coat
};

/** Where the eyes of somebody who sits there are: a little before the middle of the seat. */
export const eyesAt = ({ x, y, z, ry, kind }) => [x + Math.sin(ry) * 0.06, y + (kind === 'stool' ? 1.5 : 1.18), z + Math.cos(ry) * 0.06];
