// The plan of the town: one square, five houses around it, two streets that are seen and not walked. Metres; x east, z south, y up.
// Only numbers and two questions: may somebody stand here, and how high is the ground there.

export const PAVING = 0.15;

/** [x0, z0, x1, z1] throughout. */
export const SQUARE = [-10.5, -7, 10.5, 7];

/** front: middle of the front on the paving and which way it looks (0 = south). door, window: middle and size of the opening in that front, `y` above
 *  the floor it belongs to. room: the floor behind the door, as far as somebody may walk. */
export const HOUSES = {
  bar: {
    box: [-10.5, -19, -2.5, -7], front: { x: -6.5, z: -7, ry: 0, w: 8, d: 12 }, enter: true,
    door: { x: -4, z: -7, ry: 0, w: 1, h: 2.2 }, window: { x: -7.3, z: -7, w: 3.8, h: 1.75, y: 0.8 }, room: [-10.2, -13.6, -2.8, -7.3],
  },
  reading: {
    box: [-2.5, -19, 10.5, -7], front: { x: 4, z: -7, ry: 0, w: 13, d: 12 }, enter: true,
    door: { x: 4, z: -7, ry: 0, w: 1.3, h: 2.5 }, room: [2.7, -9.6, 5.3, -7.4],
  },
  set: {
    box: [10.5, -7, 26.5, 7], front: { x: 10.5, z: 0, ry: -Math.PI / 2, w: 14, d: 16 }, enter: true,
    door: { x: 10.5, z: 0, ry: -Math.PI / 2, w: 1.8, h: 2.4 }, room: [10.8, -0.95, 12.9, 0.95], hall: [12.9, -4, 21.9, 4],
  },
  home: {
    box: [-10.5, 7, -3, 17], front: { x: -6.75, z: 7, ry: Math.PI, w: 7.5, d: 10 }, enter: true,
    door: { x: -6.7, z: 7, ry: Math.PI, w: 0.95, h: 2.1 }, window: { x: -9, z: 7, w: 1.5, h: 1.4, y: 0.9 }, room: [-10.05, 7.3, -3.45, 13.3],
  },
  restaurant: { box: [3, 7, 10.5, 17], front: { x: 6.75, z: 7, ry: Math.PI, w: 7.5, d: 10 }, enter: false },
  // Their flanks close the corners of the square. No doors here. The post office stands back from Main Street: 1.2 m further out it would keep the
  // afternoon sun off the big window of the bar and off the table behind it.
  post: { box: [-16.5, -13, -10.5, -5.2], enter: false },
  club: { box: [-20.5, 4, -10.5, 13], enter: false },
};

/** The two streets, from the square to where something ordinary closes them. */
export const STREETS = { lane: [-3, 7, 3, 12], main: [-15.5, HOUSES.post.box[3], -10.5, HOUSES.club.box[1]] };

/** The front garden of the home, between its fence and its wall, and the path through it. */
export const GARDEN = { box: [-10.5, 6, -3, 7], gate: { x: -6.7, w: 1.1 } };

/** Steps of the reading room, from the square up to its door. */
export const STEPS = { x: 4, w: 3.3, count: 3, tread: 0.36, rise: 0.13, front: -7 };
const FLOOR_UP = STEPS.count * STEPS.rise;

/** Where the water goes: the grate, and the hollow with the puddle a step to the side of it. */
export const DRAIN = { x: 1.55, z: -1.15 }, PUDDLE = { x: 3.7, z: -1.75, rx: 1.0, rz: 0.52, turn: 0.45 };

/** Where the big tree stands: from behind the visitor its trunk leaves the name of the bar free. */
export const TREE = { x: -6.2, z: -1.5, bed: 1.05 };

/** Where a visitor stands first: on the path at the mouth of South Lane, the bar and its gable ahead. The camera hangs behind the right shoulder, so the
 *  first picture is not what these eyes see: turned like this the people in the window of the bar and its door stand free beside the visitor's head, the
 *  trunk of the tree stays on the other side of it, and the corner of the restaurant is out of the picture. yaw 0 looks north, more turns left. */
export const START = { x: -0.3, z: 5.6, yaw: 0.46 };

const within = ([x0, z0, x1, z1], x, z, mx, mz = mx) => x >= x0 + mx && x <= x1 - mx && z >= z0 + mz && z <= z1 - mz;
const NARROW = 0.2; // whoever goes through a door turns a shoulder
const SILL = 0.6; // how far a way through a door reaches on both sides of the wall

const inDoor = ({ door, room, enter }, x, z, margin) => {
  if (!enter) return false;
  const across = door.ry % Math.PI === 0 ? x - door.x : z - door.z, along = door.ry % Math.PI === 0 ? z - door.z : x - door.x;
  return Math.abs(across) <= door.w / 2 - Math.min(margin, NARROW) && Math.abs(along) <= SILL + margin + (room ? 0 : SILL);
};

/** May somebody whose half width is `margin` stand here? Things that stand about are not in here, those are the footprints of town.js. */
export function open(x, z, margin = 0) {
  if (within(SQUARE, x, z, margin)) return true;
  for (const house of Object.values(HOUSES)) {
    if (!house.enter) continue;
    if (inDoor(house, x, z, margin) || within(house.room, x, z, margin)) return true;
    if (house.hall && (within(house.hall, x, z, margin) || (Math.abs(z) < 0.95 - margin && Math.abs(x - house.hall[0]) < margin + 0.1))) return true;
  }
  // Both streets can be entered as far as the rope: whoever wants to look into them may.
  const [lane, main] = [STREETS.lane, STREETS.main];
  return (x > lane[0] + margin && x < lane[2] - margin && z > 6 && z < lane[3] - margin) || (z > main[1] + margin && z < main[3] - margin && x < -9.5 && x > main[0] + margin);
}

/** 0 in the middle of the puddle's hollow, 1 at the water's edge, more outside. */
export function hollow(x, z) {
  const c = Math.cos(PUDDLE.turn), s = Math.sin(PUDDLE.turn), dx = x - PUDDLE.x, dz = z - PUDDLE.z;
  return Math.hypot((dx * c + dz * s) / PUDDLE.rx, (dz * c - dx * s) / PUDDLE.rz);
}

/** How high the ground lies above PAVING, in metres and never more than nothing: it falls gently to the drain and has settled here and there. */
export function relief(x, z) {
  const fall = 0.03 * Math.min(1, Math.hypot(x - DRAIN.x, z - DRAIN.z) / 7) - 0.041, wave = 0.006 * Math.sin(x * 0.9 + z * 0.5) + 0.005 * Math.sin(z * 1.3 - x * 0.35 + 1);
  const inside = Math.abs(x) < 10.5 && Math.abs(z) < 7 ? 1 : 0.4;
  return (fall + wave) * inside - 0.024 * Math.exp(-(hollow(x, z) ** 2) * 0.8);
}

const indoors = (x, z) => Object.values(HOUSES).some(({ box }) => x > box[0] && x < box[2] && z > box[1] && z < box[3]);

/** Height of what one stands on. */
export function height(x, z) {
  if (Math.abs(x - STEPS.x) > STEPS.w / 2 || z > STEPS.front + STEPS.count * STEPS.tread) return indoors(x, z) ? PAVING : PAVING + relief(x, z);
  if (z < STEPS.front) return z > HOUSES.reading.room[1] - 1 ? PAVING + FLOOR_UP : PAVING;
  const up = Math.ceil((STEPS.front + STEPS.count * STEPS.tread - z) / STEPS.tread);
  return PAVING + Math.max(0, Math.min(STEPS.count, up)) * STEPS.rise;
}
