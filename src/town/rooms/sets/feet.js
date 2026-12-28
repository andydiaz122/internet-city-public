// What the things of a room take of its floor, in metres: [width, depth, height, how far its middle lies before the thing's own origin].
// Plain numbers, for the ways people walk (src/world/ways.js) and for the test that walks through every room.
const FEET = {
  writing_desk: [1.6, 0.8, 0.74], conference_table: [2.8, 1.2, 0.74], family_table: [1.6, 0.9, 0.74],
  kitchen_counter: [2.9, 0.62, 0.9, 0.31], stove: [0.6, 0.62, 0.9, 0.31], fridge: [0.62, 0.64, 1.61, 0.32], dresser: [1.29, 0.45, 1.98, 0.225], deck_oven: [1.45, 1.02, 1.92, 0.51], bread_rack: [0.66, 0.86, 1.78], flour_sacks: [0.82, 0.66, 0.5], binder_shelf: [1.02, 0.34, 1.98, 0.17], filing_cabinet: [0.47, 0.62, 1.32], radiator: [1.35, 0.14, 0.65, 0.07],
  desk_chair: [0.52, 0.56, 1.05, -0.04], visitor_chair: [0.5, 0.54, 0.9, -0.03], wooden_chair: [0.42, 0.46, 0.9, -0.03], shell_chair: [0.46, 0.48, 0.85, -0.03],
  basket: [0.3, 0.3, 0.3], carton: [0.48, 0.36, 0.32], coat_on_hook: [0.4, 0.2, 1.8, 0.1],
};
const CHAIRS = new Set(['desk_chair', 'visitor_chair', 'wooden_chair', 'shell_chair']);
export const THICK = 0.1; // of a wall

/** Where a place on a wall lies in the room: the wall's middle, and which way its right hand points. */
export const WALLS = {
  n: ([, d]) => ({ x: 0, z: -d / 2, ry: 0, along: [1, 0], out: [0, 1] }), s: ([, d]) => ({ x: 0, z: d / 2, ry: Math.PI, along: [1, 0], out: [0, -1] }),
  w: ([w]) => ({ x: -w / 2, z: 0, ry: Math.PI / 2, along: [0, 1], out: [1, 0] }), e: ([w]) => ({ x: w / 2, z: 0, ry: -Math.PI / 2, along: [0, 1], out: [-1, 0] }),
};

/** @returns {{id, x, z, ry, w, d, h, chair:boolean}[]} what stands on the floor of a room, in the room's own frame */
export function feetOf(room) {
  const out = [];
  for (const t of room.things) {
    const foot = t.foot ?? (t.r && t.id === 'pot_plant' ? [t.r * 2.2, t.r * 2.2, 0.8] : FEET[t.id]);
    if (!foot || t.on || (t.wall && (t.y ?? 0) > 0.6 && t.id !== 'coat_on_hook')) continue;
    const [w, d, h, before = 0] = foot, wall = t.wall && WALLS[t.wall](room.size), ry = (wall?.ry ?? 0) + (t.ry ?? 0);
    const x = wall ? wall.x + wall.along[0] * (t.at ?? 0) : t.x, z = wall ? wall.z + wall.along[1] * (t.at ?? 0) : t.z;
    out.push({ id: t.id, x: x + Math.sin(ry) * before, z: z + Math.cos(ry) * before, ry, w: t.w ?? w, d: t.id === 'family_table' ? t.d : d, h, chair: CHAIRS.has(t.id) });
  }
  return out;
}

/** The walls as things in the way, with a gap where a door is, or a way in whose door belongs to the front of the house. */
export function wallFeet({ size, openings }) {
  const [w, d] = size, out = [];
  for (const side of ['n', 'e', 's', 'w']) {
    const at = WALLS[side](size), long = side === 'n' || side === 's' ? w : d, doors = openings.filter((o) => o.wall === side && ['door', 'way_in'].includes(o.kind)).sort((a, b) => a.at - b.at);
    let left = -long / 2 - THICK;
    for (const o of [...doors, { at: long / 2 + THICK + 5, w: 10 }]) {
      const right = Math.min(long / 2 + THICK, o.at - o.w / 2), middle = (left + right) / 2;
      if (right > left) out.push({ id: 'wall', x: at.x + at.along[0] * middle - at.out[0] * THICK / 2, z: at.z + at.along[1] * middle - at.out[1] * THICK / 2, ry: at.ry, w: right - left, d: THICK, h: size[2], chair: false });
      left = o.at + o.w / 2;
    }
  }
  return out;
}
