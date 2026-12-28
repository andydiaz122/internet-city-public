// Can the camera see a point, or is a building in the way? The answer has inertia: at the corner of a house it does not
// change its mind with every step.
const SURE = 0.15; // metres that a line of sight must pass or cut a corner before the answer changes
const DWELL = 0.18; // seconds between two answers

/** Does the way from `a` to `b` lead through a box that is `more` metres larger on every side? Being inside the box does not count. */
export function crosses(a, b, { min, max }, more = 0) {
  let enter = 0, leave = 1, within = true;
  for (const k of ['x', 'y', 'z']) {
    const low = min[k] - more, high = max[k] + more, d = b[k] - a[k];
    if (a[k] < low || a[k] > high) within = false;
    if (Math.abs(d) < 1e-9) { if (a[k] < low || a[k] > high) return false; continue; }
    const one = (low - a[k]) / d, two = (high - a[k]) / d;
    enter = Math.max(enter, Math.min(one, two));
    leave = Math.min(leave, Math.max(one, two));
    if (enter >= leave) return false;
  }
  return !within;
}

/** @param {()=>{min:object, max:object}[]} boxes the buildings as they stand now */
export function createSight(boxes) {
  const answers = new WeakMap(); // who -> { seen, at }
  /** @param {object} who the answer is remembered for this object  @param {number} t seconds */
  return function sees(who, eye, point, t) {
    const last = answers.get(who), more = last ? (last.seen ? -SURE : SURE) : 0;
    if (last && t - last.at < DWELL) return last.seen;
    const seen = !boxes().some((box) => crosses(eye, point, box, more));
    if (!last || seen !== last.seen) answers.set(who, { seen, at: t });
    return seen;
  };
}
