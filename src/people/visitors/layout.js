// Finds a place in the picture for the slips above people's heads, so that no two lie on top of each other. The nearest
// person comes first; others move up until there is room, and when there is none they stay away. Pixels, y goes down.
//
// Cameras breathe and people sway, so every answer has inertia: the place a slip has now is judged leniently, any other strictly.
const GAP = 6; // between a slip and the one below it
const LENIENT = 1, STRICT = 10; // room beside another slip, so that one may stay, and that one may come
const SAME = 8; // a place this close to the one it had is the same place
const RETURN = 16; // a slip that found no room comes back only when it fits with this much to spare
const REST = 0.5; // seconds until it is tried again
const NEARER = 0.8; // metres somebody must move before their distance counts anew
const LOYAL = 2; // metres somebody must be nearer to take a place from another who has one
const EDGE = 8, TOP = 56; // margins of the picture; the address line is at the top

export function createLayout() {
  const known = new Map(); // key -> { distance, raised: pixels or null for no place, lostAt }

  /** @param {{key:any, x:number, y:number, width:number, height:number, distance:number, reach:number}[]} slips x: middle, y: where the
   *  lower edge wants to be, reach: how far above that it may end up  @param {number} t seconds
   *  @returns {Map<any, {left:number, top:number}>} without those that found no room */
  return function arrange(slips, { width, height }, t) {
    const present = new Set(slips.map((s) => s.key));
    for (const key of known.keys()) if (!present.has(key)) known.delete(key);
    const waiting = slips.map((slip) => {
      const memory = known.get(slip.key) || { distance: slip.distance, raised: null, lostAt: null };
      if (Math.abs(memory.distance - slip.distance) > NEARER) memory.distance = slip.distance;
      known.set(slip.key, memory);
      return { ...slip, memory };
    }).sort((a, b) => rank(a) - rank(b) || (a.key < b.key ? -1 : 1));

    const placed = [], result = new Map();
    for (const { key, x, y, width: w, height: h, reach, memory } of waiting) {
      if (memory.lostAt !== null && t - memory.lostAt < REST) continue;
      const left = Math.min(Math.max(x - w / 2, EDGE), Math.max(EDGE, width - EDGE - w)), lowest = Math.min(Math.max(y, TOP + h), height - EDGE);
      const free = (bottom, beside, above) => placed.every((p) => left - beside >= p.right || left + w + beside <= p.left || bottom + above <= p.top || bottom - h - above >= p.bottom);
      const bottom = [lowest, ...placed.flatMap((p) => [p.top - GAP, p.top - STRICT]).filter((b) => b < lowest)].sort((a, b) => b - a)
        .find((b) => (memory.raised !== null && Math.abs(lowest - b - memory.raised) < SAME ? free(b, LENIENT, LENIENT) : free(b, STRICT, b === lowest ? STRICT : GAP)));
      const raised = lowest - bottom;
      if (raised > reach - (memory.lostAt !== null ? RETURN : 0) || bottom - h < TOP - 1) {
        memory.lostAt ??= t;
        memory.raised = null;
        continue;
      }
      memory.raised = raised;
      memory.lostAt = null;
      placed.push({ left, right: left + w, top: bottom - h, bottom });
      result.set(key, { left, top: bottom - h });
    }
    return result;
  };
}

const rank = ({ memory }) => memory.distance - (memory.raised !== null ? LOYAL : 0);
