// Where the six houses of the clubs stand and where their large windows are. Only numbers, so that features/clubs can light a window and a test
// can measure it without loading a single plant.
/** The stone portal round a gate. pier: width of the flat pier on either side of the arch, `beside` its middle is from the middle of the gate, and
 *  `face` how far its front stands before the middle of the wall. The plate with the rule hangs on it, so both are built from these numbers. */
export const PORTAL = { width: 2.9, height: 3.55, deep: 0.62, pier: 0.49, beside: 1.2, face: 0.4 };
export const HOUSE = { off: 4.15, near: 4.74, w: 4.2, d: 4.1 }; // metres: from the middle of the gate, from the middle of the alley

/** Where the house of a garden stands: always beside the path, by turns left and right of it, its front along the wall of the alley. */
export function houseOf({ id, gate, side }) {
  const n = Number(id.slice(7)), x = gate.x + [-1, 1, 1, -1, -1, 1][n - 1] * HOUSE.off;
  return { n, x, z: side * (HOUSE.near + HOUSE.d / 2), ry: side > 0 ? Math.PI : 0 };
}
/** The large window of each house toward the alley: middle and foot in the frame of the house, z just behind its bars. */
export const WINDOWS = { 1: { x: 0, y: 3.35, w: 1.1, h: 1.75, z: 1.712 }, 2: { x: 0, y: 2.87, w: 3.44, h: 1.95, z: 1.7345 }, 3: { x: 0, y: 3.3, w: 1.5, h: 3.1, z: 1.512 }, 4: { x: -0.95, y: 3.25, w: 1, h: 1.6, z: 1.862 }, 5: { x: 0, y: 3.1, w: 1.5, h: 1.1, z: 1.862 }, 6: { x: 0, y: 3.35, w: 1.7, h: 1.5, z: 1.862 } };
