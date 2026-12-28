// The buildings of the city seen from above: where each one stands, where its door is and where its name goes.
const EMPTY_DEPTH = 12;

export function footprints({ lots, square }) {
  const edge = square.half - 0.01;
  return lots.map((lot) => {
    const m = lot.matrix.elements, half = (lot.spec?.width ?? lot.width) / 2, depth = lot.spec?.depth ?? EMPTY_DEPTH;
    const at = (a, b) => [m[0] * a + m[8] * b + m[12], m[2] * a + m[10] * b + m[14]];
    const corners = [at(-half, 0), at(half, 0), at(half, -depth), at(-half, -depth)];
    const xs = corners.map((c) => c[0]), zs = corners.map((c) => c[1]);
    const box = { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...zs), bottom: Math.max(...zs) };
    const sides = [at(half, -depth / 2), at(-half, -depth / 2), at(0, -depth)];
    // Names stand in the four quarters between the streets, all of them at 45 degrees: inside a quarter they are parallel, so no name can cross another.
    const name = sides.find(([x, z]) => Math.abs(x) >= edge && Math.abs(z) >= edge) || sides[2];
    const east = name[0] > 0, north = name[1] < 0;
    return { lot, corners, box, middle: at(0, -depth / 2), step: [at(-1.3, 0.7), at(1.3, 0.7)], stand: at(0, 1.6), name: { at: name, east, turn: east === north ? -45 : 45 } };
  });
}
export const outline = (corners) => `M${corners.map((c) => c.map((n) => +n.toFixed(2)).join(' ')).join('L')}Z`;

/** The city's own size, with the quarters behind its streets. */
export function extent({ arms, square, quarters = {} }) {
  const reach = { left: 0, right: 0, top: 0, bottom: 0 };
  for (const a of Object.values(arms)) {
    const end = square.half + a.length;
    if (a.dir.x > 0.5) reach.right = end; else if (a.dir.x < -0.5) reach.left = -end; else if (a.dir.z > 0.5) reach.bottom = end; else reach.top = -end;
  }
  for (const { box } of Object.values(quarters)) if (box) { reach.left = Math.min(reach.left, box[0]); reach.top = Math.min(reach.top, box[1]); reach.right = Math.max(reach.right, box[2]); reach.bottom = Math.max(reach.bottom, box[3]); }
  return reach;
}

/** The next door in the direction of an arrow key: near ones first, but one that lies straight ahead beats a nearer one to the side. */
export function nextDoor(from, doors, [dx, dz]) {
  let best = null, least = Infinity;
  for (const d of doors) {
    if (d === from) continue;
    const x = d.middle[0] - from.middle[0], z = d.middle[1] - from.middle[1], ahead = x * dx + z * dz, aside = Math.abs(x * dz - z * dx);
    if (ahead < 1) continue;
    const cost = ahead + aside * 2.5;
    if (cost < least) { least = cost; best = d; }
  }
  return best;
}
