// The ways a street tree grows. Metres at size 1. Local +z leans over the street, -z is the house side, where crowns are kept
// short. `outline` is the crown's half width from its foot (0) to its top (1), as a share of `reach`: narrow at the foot, so that vans,
// lamps and the camera pass below, and widest where the limbs of both sides of the street meet, six to nine metres up.
// `arch`: how much steeper and longer the limbs are that go over the road. `leaves` is the share of its leaves a tree still has.
// `rise` is how steeply the lowest and the highest limbs climb, in radians above the horizon.
export const HABITS = [
  { // one straight leader, wide low limbs in tiers
    name: 'spire', height: 12.2, clear: 3.5, trunk: 0.165, lean: 0.22, limbs: 21, rise: [0.1, 0.95], leaders: 1, arch: 0.25,
    reach: { street: 6.5, house: 2.4, along: 3.9 }, outline: [[0, 0.6], [0.24, 1], [0.5, 0.94], [0.76, 0.58], [1, 0.1]], fullness: 0.95,
  },
  { // forks above head height into three rising leaders
    name: 'vase', height: 11.4, clear: 3.6, trunk: 0.18, lean: 0.15, limbs: 21, rise: [0.32, 0.95], leaders: 3, arch: 0.3,
    reach: { street: 7.2, house: 2.4, along: 4.0 }, outline: [[0, 0.44], [0.3, 0.84], [0.58, 1], [0.86, 0.88], [1, 0.4]], fullness: 0.88,
  },
  { // narrow upright sort, planted where the pavement is tight
    name: 'column', height: 12.6, clear: 3.2, trunk: 0.145, lean: 0.1, limbs: 25, rise: [0.5, 1.15], leaders: 1, arch: 0.1,
    reach: { street: 4.0, house: 2.0, along: 2.5 }, outline: [[0, 0.7], [0.2, 0.96], [0.55, 1], [0.85, 0.6], [1, 0.12]], fullness: 0.9,
  },
  { // old, uneven, one side lost to a truck years ago
    name: 'veteran', height: 11.0, clear: 3.7, trunk: 0.205, lean: 0.5, limbs: 19, rise: [0.05, 0.85], leaders: 2, arch: 0.35,
    reach: { street: 7.2, house: 2.4, along: 4.0 }, outline: [[0, 0.56], [0.25, 0.92], [0.56, 1], [0.84, 0.84], [1, 0.4]], fullness: 0.88, gap: [2.2, 0.6],
  },
  { // planted fifteen years ago, thin, lots of sky
    name: 'young', height: 9.2, clear: 3.1, trunk: 0.1, lean: 0.18, limbs: 16, rise: [0.35, 1.0], leaders: 1, arch: 0.15,
    reach: { street: 4.4, house: 2.1, along: 2.7 }, outline: [[0, 0.66], [0.25, 1], [0.55, 0.84], [0.8, 0.5], [1, 0.1]], fullness: 0.8,
  },
  { // broad oval, the fullest of them
    name: 'broad', height: 10.8, clear: 3.5, trunk: 0.18, lean: 0.2, limbs: 22, rise: [0.12, 0.95], leaders: 2, arch: 0.3,
    reach: { street: 7.2, house: 2.4, along: 4.0 }, outline: [[0, 0.56], [0.24, 0.9], [0.54, 1], [0.82, 0.86], [1, 0.4]], fullness: 0.9,
  },
  { // has let go already: all twigs, a last few leaves, the rest lies in the pit
    name: 'bare', height: 10.6, clear: 3.4, trunk: 0.15, lean: 0.25, limbs: 22, rise: [0.25, 1.0], leaders: 2, arch: 0.25,
    reach: { street: 6.6, house: 2.4, along: 3.6 }, outline: [[0, 0.6], [0.3, 0.92], [0.6, 1], [0.85, 0.72], [1, 0.3]], fullness: 0.95, leaves: 0.22,
  },
];

/** The trees in the round beds of the square have light and room on all sides, and somebody on the bench below them looks right into the crown. */
export const FREE = {
  name: 'square', height: 11.4, clear: 3.4, trunk: 0.185, lean: 0.16, limbs: 20, rise: [0.12, 1.0], leaders: 2, arch: 0,
  reach: { street: 4.4, house: 4.4, along: 4.4 }, outline: [[0, 0.6], [0.24, 0.94], [0.5, 1], [0.78, 0.8], [1, 0.32]], fullness: 1,
};

export function crownReach(habit, y, x, z) {
  const t = Math.min(1, Math.max(0, (y - habit.clear) / (habit.height - habit.clear)));
  const o = habit.outline;
  let i = 1;
  while (i < o.length - 1 && t > o[i][0]) i++;
  const k = (t - o[i - 1][0]) / (o[i][0] - o[i - 1][0]);
  const width = o[i - 1][1] + (o[i][1] - o[i - 1][1]) * k * k * (3 - 2 * k);
  const l = Math.hypot(x, z) || 1, depth = z > 0 ? habit.reach.street : habit.reach.house;
  return width / Math.hypot(x / l / habit.reach.along, z / l / depth);
}
