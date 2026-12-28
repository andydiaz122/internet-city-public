// What stands on the paving keeps light away from it: darkness under cars, around benches and along walls, in steps of
// 25 cm. Stored as a factor on the light of gather.js, whose points are too far apart to know about a car's belly.
import { cast, hit } from './cast.js';
import { FLOOR } from './voxels.js';
import { LOWEST } from './gather.js';

const FINE = 4; // texels per metre
const REACH = 3; // metres; farther things are already in the light above the ground
const RAYS = 24, SETS = 4;
const GIVEN_BACK = 0.35; // light that something a whole REACH away sends back instead of what it hides

/** Directions over the upper half, denser towards the top the way a floor receives light; four sets that fill each other's gaps. */
const FANS = Array.from({ length: SETS }, (_, set) => Array.from({ length: RAYS }, (_, i) => {
  const level = Math.sqrt((i + (set + 0.5) / SETS) / RAYS), turn = i * Math.PI * (3 - Math.sqrt(5)) + (set * Math.PI * 2) / SETS / 1.618;
  return [Math.cos(turn) * level, Math.sqrt(1 - level * level), Math.sin(turn) * level];
}));

function openness(voxels, x, y, z, fan) {
  let sum = 0;
  for (const [dx, dy, dz] of fan) sum += cast(voxels, x, y, z, dx, Math.max(dy, 0.02), dz, REACH) ? (hit.distance / REACH) * GIVEN_BACK : 1;
  return sum / fan.length;
}

/** Columns of blocks with something standing in them up to 3 m, widened by the reach of the rays. */
function busyColumns({ bits, nx, ny, nz }) {
  const busy = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    let found = false;
    for (let k = 1; k <= Math.min(3, ny - 1) && !found; k++) { const b = (i + nx * (j + nz * k)) * 2; found = (bits[b] | bits[b + 1]) !== 0; }
    if (!found) continue;
    for (let z = Math.max(0, j - REACH); z <= Math.min(nz - 1, j + REACH); z++) busy.fill(1, z * nx + Math.max(0, i - REACH), z * nx + Math.min(nx - 1, i + REACH) + 1);
  }
  return busy;
}

/** The same openness where gather.js measured, one value per column; columns inside something take their neighbours'. */
function above(voxels, inside, busy) {
  const { nx, nz, x0, z0 } = voxels, value = new Float32Array(nx * nz).fill(1), hidden = [];
  for (let c = 0; c < nx * nz; c++) {
    if (!inside[c] || !busy[c]) continue;
    const x = x0 + (c % nx) + 0.5, z = z0 + Math.floor(c / nx) + 0.5;
    if (voxels.solid(x, LOWEST, z)) hidden.push(c); else value[c] = openness(voxels, x, LOWEST, z, FANS[0]);
  }
  const closed = new Set(hidden);
  for (const c of hidden) {
    let sum = 0, n = 0;
    for (const o of [c - 1, c + 1, c - nx, c + nx, c - nx - 1, c - nx + 1, c + nx - 1, c + nx + 1]) if (o >= 0 && o < value.length && !closed.has(o)) { sum += value[o]; n++; }
    value[c] = n ? sum / n : 1;
  }
  return value;
}

/** @returns {{width:number, height:number, data:Uint8Array, texels:number}} 255 = nothing in the way */
export function shadeGround({ voxels, areas }) {
  const { nx, nz, x0, z0 } = voxels, width = nx * FINE, height = nz * FINE;
  const inside = new Uint8Array(nx * nz);
  for (const a of areas) {
    for (let j = Math.max(0, Math.floor(a.z0 - z0)); j < Math.min(nz, Math.ceil(a.z1 - z0)); j++) {
      inside.fill(1, j * nx + Math.max(0, Math.floor(a.x0 - x0)), j * nx + Math.max(0, Math.min(nx, Math.ceil(a.x1 - x0))));
    }
  }
  const busy = busyColumns(voxels), reference = above(voxels, inside, busy);
  const raw = new Float32Array(width * height).fill(1);
  let texels = 0;
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
    const c = (i >> 2) + nx * (j >> 2);
    if (!inside[c] || !busy[c]) continue;
    texels++;
    const x = (i + 0.5) / FINE, z = (j + 0.5) / FINE;
    // the reference, blended between columns as the texture on the graphics chip will be
    const u = Math.max(0, x - 0.5), v = Math.max(0, z - 0.5), a = Math.floor(u), b = Math.floor(v), s = u - a, t = v - b;
    const a1 = Math.min(nx - 1, a + 1), b1 = Math.min(nz - 1, b + 1);
    const over = (reference[a + nx * b] * (1 - s) + reference[a1 + nx * b] * s) * (1 - t) + (reference[a + nx * b1] * (1 - s) + reference[a1 + nx * b1] * s) * t;
    raw[i + width * j] = Math.min(1, openness(voxels, x0 + x, FLOOR + 0.001, z0 + z, FANS[(i & 1) + (j & 1) * 2]) / Math.max(0.15, over));
  }
  const data = new Uint8Array(width * height);
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
    const at = i + width * j, l = i ? 1 : 0, r = i < width - 1 ? 1 : 0, n = j ? width : 0, m = j < height - 1 ? width : 0;
    data[at] = 255 * (raw[at] * 0.25 + (raw[at - l] + raw[at + r] + raw[at - n] + raw[at + m]) * 0.125 + (raw[at - l - n] + raw[at + r - n] + raw[at - l + m] + raw[at + r + m]) * 0.0625);
  }
  return { width, height, data, texels };
}
