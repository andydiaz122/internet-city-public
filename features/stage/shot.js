// Where the camera stands during a talk: behind the visitor's shoulder, so that both can be seen in what the card leaves free.
const RAD = Math.PI / 180, EYES = 0.93, UP = 1.66, SITTING = 1.3; // whoever sits is looked at from a little lower
export const NARROW = 700; // pixels: here the card lies below and not beside, see src/ui/style.css

/** @param {{you:number[], them:number[], tall?:number, width:number, height:number, age?:number, calm?:boolean, far?:boolean}} o  places in the world, [x, y, z] of the feet; tall: of the head of the other, above their feet
 *  @returns {{position:number[], target:number[], fov:number}} */
export function shotOf({ you, them, tall = 1.6, width, height, age = 0, calm = false, far = false }) {
  const dx = them[0] - you[0], dz = them[2] - you[2], away = Math.hypot(dx, dz) || 1, u = [dx / away, dz / away], right = [-u[1], u[0]], narrow = width < NARROW;
  const fov = narrow ? 44 : far ? 26 : 40, half = Math.tan((fov / 2) * RAD), wide = half * (width / height);
  const back = narrow ? -0.85 : far ? 2 : 1.2, aside = narrow ? 0.15 : far ? 0.9 : 0.84, sway = calm ? 0 : Math.sin(age * 0.23) * 0.03;
  const at = [you[0] - u[0] * back + right[0] * (aside + sway), you[1] + (tall < SITTING ? UP - 0.2 : UP) + (calm ? 0 : Math.sin(age * 0.17) * 0.012), you[2] - u[1] * back + right[1] * (aside + sway)];
  // The other's face goes to the middle of what is free: beside a card of 440 pixels, or above one that fills the lower half.
  const free = narrow ? [0, 0.3] : [-(440 / width) * 0.95 + 0.06, -0.02];
  const tx = them[0] - at[0], tz = them[2] - at[2], ty = them[1] + tall * EYES - at[1], flat = Math.hypot(tx, tz);
  const yaw = Math.atan2(tx, tz) + Math.atan(free[0] * wide), pitch = Math.atan2(ty, flat) - Math.atan(free[1] * half);
  return { position: at, target: [at[0] + Math.sin(yaw) * Math.cos(pitch), at[1] + Math.sin(pitch), at[2] + Math.cos(yaw) * Math.cos(pitch)], fov };
}
