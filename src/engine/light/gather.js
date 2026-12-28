// Light that has bounced: for points of air 1 m apart, the light arriving on each of six sides (east, west, up, down,
// south, north), from the sky, from sunlit surfaces and from surfaces those light in turn.
import { FACES, cast, hit, sphere } from './cast.js';
import { FLOOR } from './voxels.js';

// Layers of points: 1 m apart up to the height of a shop front, then 2.5 m.
export const LOWEST = FLOOR + 0.5, KNEE = 3, WIDE = 2.5;
export const layerHeight = (k) => LOWEST + (k <= KNEE ? k : KNEE + (k - KNEE) * WIDE);
export const layerAt = (y) => { const h = y - LOWEST; return Math.min(h, KNEE) + Math.max(h - KNEE, 0) / WIDE; };

const UNKNOWN = 0, MEASURED = 1, FILLED = 2;
const LOOKED_AT = 24; // places on a square metre of wall that are tested for sun

/** @param {object} o
 *  @param {import('./voxels.js').Voxels} o.voxels
 *  @param {{x0,z0,x1,z1}[]} o.areas where people walk; everywhere else counts as open ground
 *  @param {(x,y,z)=>number[]} o.sky light from a direction of the sky (rgb radiance)
 *  @param {number[]} o.sun light of the sun on a surface facing it (rgb irradiance)
 *  @param {number} o.rays 72 are on average within 6 % of 384, and 48 within 7 %
 *  @returns {{nx,nz,layers,x0,z0,light:Float32Array,sight:Float32Array,index:Int32Array,open:number[][],stats:object}}
 *    light = per point 6 x rgb irradiance, sight = per point 6 x share of open sky, index = point number per grid place or -1 */
export function gatherLight({ voxels, areas, sky, sun, rays = 72, bounces = 2 }) {
  const { nx, ny, nz, x0, y0, z0 } = voxels;
  const top = y0 + ny;
  const layers = Math.max(2, Math.ceil(layerAt(top)) + 1);
  const dirs = sphere(rays);
  const skyLight = Array.from({ length: rays }, (_, r) => (dirs.y[r] > 0 ? sky(dirs.x[r], dirs.y[r], dirs.z[r]) : [0, 0, 0]));
  const lobes = weights(dirs);

  // --- the points
  const index = new Int32Array(nx * layers * nz).fill(-1);
  const X = [], Y = [], Z = [];
  for (const a of areas) {
    for (let j = Math.max(0, Math.floor(a.z0 - z0)); j < Math.min(nz, Math.ceil(a.z1 - z0)); j++) {
      for (let i = Math.max(0, Math.floor(a.x0 - x0)); i < Math.min(nx, Math.ceil(a.x1 - x0)); i++) {
        for (let k = 0; k < layers; k++) {
          const at = i + nx * (j + nz * k);
          if (index[at] >= 0) continue;
          index[at] = X.length;
          X.push(i); Y.push(k); Z.push(j);
        }
      }
    }
  }
  const count = X.length, state = new Uint8Array(count);
  const outside = streetAir({ voxels, X, Y, Z, index, layers });
  let measured = 0;
  for (let p = 0; p < count; p++) {
    if (outside[p] && worthMeasuring(voxels, X[p], layerHeight(Y[p]), Z[p], Y[p])) { state[p] = MEASURED; measured++; }
  }

  // --- every ray once; what it hits becomes a numbered patch
  const patchOf = new Int32Array(nx * ny * nz * 6).fill(-1);
  const patchKey = [], patchSeen = [], patchSunny = [];
  const hits = new Int32Array(measured * rays);
  let at = 0;
  for (let p = 0; p < count; p++) {
    if (state[p] !== MEASURED) continue;
    const px = x0 + X[p] + 0.5, py = layerHeight(Y[p]), pz = z0 + Z[p] + 0.5;
    for (let r = 0; r < rays; r++) {
      const dx = dirs.x[r], dy = dirs.y[r], dz = dirs.z[r];
      if (!cast(voxels, px, py, pz, dx, dy, dz)) { hits[at++] = -1; continue; }
      const key = hit.block * 6 + hit.face;
      let id = patchOf[key];
      if (id < 0) { id = patchOf[key] = patchKey.length; patchKey.push(key); patchSeen.push(0); patchSunny.push(0); }
      const n = FACES[hit.face], t = hit.distance;
      if (patchSeen[id] < LOOKED_AT) {
        patchSeen[id]++;
        if (n[0] * voxels.sun.x + n[1] * voxels.sun.y + n[2] * voxels.sun.z > 0
          && voxels.sunlit(px + dx * t + n[0] * 0.15, py + dy * t + n[1] * 0.15, pz + dz * t + n[2] * 0.15)) patchSunny[id]++;
      }
      hits[at++] = id;
    }
  }

  // --- light travels from patch to point to patch
  const patches = patchKey.length;
  const own = new Float32Array(patches * 3), colour = new Float32Array(patches * 3), glow = new Float32Array(patches * 3), sees = new Int32Array(patches);
  const open = openGround(dirs, skyLight, lobes, sun, voxels.sun);
  for (let id = 0; id < patches; id++) {
    const block = Math.floor(patchKey[id] / 6), face = patchKey[id] % 6, n = FACES[face];
    const area = voxels.paint[block * 4 + 3];
    const bx = block % nx, by = Math.floor(block / (nx * nz)), bz = Math.floor(block / nx) % nz;
    const facing = Math.max(0, n[0] * voxels.sun.x + n[1] * voxels.sun.y + n[2] * voxels.sun.z) * (patchSunny[id] / patchSeen[id]);
    for (let c = 0; c < 3; c++) {
      colour[id * 3 + c] = area > 0 ? Math.min(0.9, voxels.paint[block * 4 + c] / area) / Math.PI : 0.08;
      own[id * 3 + c] = facing * sun[c];
    }
    // the point of air in front of this patch
    const k = Math.max(0, Math.min(layers - 1, Math.round(layerAt(y0 + by + 0.5 + n[1]))));
    const ax = bx + n[0], az = bz + n[2];
    sees[id] = ax < 0 || az < 0 || ax >= nx || az >= nz ? -1 : index[ax + nx * (az + nz * k)];
  }
  let light = new Float32Array(count * 18);
  const sight = new Float32Array(count * 6);
  for (let pass = 0; pass <= bounces; pass++) {
    for (let id = 0; id < patches; id++) {
      const face = patchKey[id] % 6, from = sees[id];
      for (let c = 0; c < 3; c++) {
        const second = pass === 0 ? 0 : from >= 0 ? light[from * 18 + face * 3 + c] : open[face][c] * 0.7;
        glow[id * 3 + c] = colour[id * 3 + c] * (own[id * 3 + c] + second);
      }
    }
    const next = new Float32Array(count * 18);
    at = 0;
    for (let p = 0; p < count; p++) {
      if (state[p] !== MEASURED) continue;
      const o = p * 18;
      for (let r = 0; r < rays; r++) {
        const id = hits[at++];
        let red, green, blue;
        if (id < 0) { const s = skyLight[r]; red = s[0]; green = s[1]; blue = s[2]; } else { red = glow[id * 3]; green = glow[id * 3 + 1]; blue = glow[id * 3 + 2]; }
        for (let q = r * 6, end = q + 6; q < end; q += 2) {
          const face = lobes.face[q >> 1], w = lobes.weight[q >> 1], f = o + face * 3;
          next[f] += red * w; next[f + 1] += green * w; next[f + 2] += blue * w;
          if (pass === 0 && id < 0 && dirs.y[r] > 0) sight[p * 6 + face] += w / Math.PI;
        }
      }
    }
    light = next;
    // Air inside walls and air that was not measured takes the light of its neighbours, so blending never picks up black.
    fill({ X, Y, Z, index, nx, nz, layers, state, light, sight, last: pass === bounces });
  }
  return { nx, nz, layers, x0, z0, light, sight, index, open, stats: { points: count, measured, patches } };
}

/** For each direction the three sides it falls on, and how much of its light each gets. */
function weights(dirs) {
  const face = new Uint8Array(dirs.count * 3), weight = new Float32Array(dirs.count * 3), sum = new Float64Array(6);
  for (let r = 0; r < dirs.count; r++) {
    [dirs.x[r], dirs.y[r], dirs.z[r]].forEach((d, axis) => {
      face[r * 3 + axis] = axis * 2 + (d > 0 ? 0 : 1);
      weight[r * 3 + axis] = Math.abs(d);
      sum[face[r * 3 + axis]] += Math.abs(d);
    });
  }
  for (let q = 0; q < weight.length; q++) weight[q] *= Math.PI / sum[face[q]];
  return { face, weight };
}

/** The light on something that stands in the open, on its six sides (rgb irradiance). */
export function openLight({ sky, sun, toSun, rays = 96 }) {
  const dirs = sphere(rays), skyLight = Array.from({ length: rays }, (_, r) => (dirs.y[r] > 0 ? sky(dirs.x[r], dirs.y[r], dirs.z[r]) : [0, 0, 0]));
  return openGround(dirs, skyLight, weights(dirs), sun, toSun);
}

/** Light on the six sides of something that stands alone on a sunlit field: the answer wherever nothing was measured. */
function openGround(dirs, skyLight, lobes, sun, toSun) {
  const sides = Array.from({ length: 6 }, () => [0, 0, 0]);
  const pour = (down) => {
    for (let r = 0; r < dirs.count; r++) {
      for (let axis = 0; axis < 3; axis++) {
        const q = r * 3 + axis;
        for (let c = 0; c < 3; c++) sides[lobes.face[q]][c] += lobes.weight[q] * (dirs.y[r] > 0 ? skyLight[r][c] : down[c]);
      }
    }
  };
  pour([0, 0, 0]);
  const ground = [0, 1, 2].map((c) => (0.22 / Math.PI) * (sides[2][c] + sun[c] * Math.max(0, toSun.y) * 0.6));
  for (const s of sides) s.fill(0);
  pour(ground);
  return sides;
}

/** Which points lie in air that is connected to open sky, and not inside a building. */
function streetAir({ voxels, X, Y, Z, index, layers }) {
  const { nx, ny, nz, bits, y0 } = voxels, count = X.length;
  const outside = new Uint8Array(count), queue = [];
  const empty = (i, by, j) => { const b = (i + nx * (j + nz * by)) * 2; return (bits[b] | bits[b + 1]) === 0; };
  const layerFree = (p) => empty(X[p], Math.min(ny - 1, Math.floor(layerHeight(Y[p]) - y0)), Z[p]);
  for (let p = 0; p < count; p++) {
    if (Y[p] === layers - 1 && layerFree(p)) { outside[p] = 1; queue.push(p); }
  }
  for (let q = 0; q < queue.length; q++) {
    const p = queue[q];
    for (const n of FACES) {
      const i = X[p] + n[0], k = Y[p] + n[1], j = Z[p] + n[2];
      if (i < 0 || j < 0 || k < 0 || i >= nx || j >= nz || k >= layers) continue;
      const o = index[i + nx * (j + nz * k)];
      if (o < 0 || outside[o]) continue;
      if (layerFree(o)) { outside[o] = 1; queue.push(o); } else if (
        !voxels.solid(voxels.x0 + i + 0.5, layerHeight(k), voxels.z0 + j + 0.5) && clear(voxels, X[p], layerHeight(Y[p]), Z[p], n, k)) outside[o] = 2;
    }
  }
  return outside;
}

const clear = (voxels, i, y, j, n, k) => {
  const reach = n[1] ? Math.abs(layerHeight(k) - y) : 1;
  return !cast(voxels, voxels.x0 + i + 0.5, y, voxels.z0 + j + 0.5, n[0], n[1], n[2], reach);
};

/** Only air near something solid is ever looked up; the rest is filled in from its neighbours. */
function worthMeasuring({ bits, nx, ny, nz, y0 }, i, y, j, layer) {
  if (layer < 2) return true;
  const by = Math.floor(y - y0);
  for (let b = Math.max(1, by - 1); b <= Math.min(ny - 1, by + 1); b++) {
    for (let z = Math.max(0, j - 1); z <= Math.min(nz - 1, j + 1); z++) {
      for (let x = Math.max(0, i - 1); x <= Math.min(nx - 1, i + 1); x++) {
        const at = (x + nx * (z + nz * b)) * 2;
        if ((bits[at] | bits[at + 1]) !== 0) return true;
      }
    }
  }
  return false;
}

function fill({ X, Y, Z, index, nx, nz, layers, state, light, sight, last }) {
  const count = X.length;
  for (let p = 0; p < count; p++) if (state[p] === FILLED) state[p] = UNKNOWN;
  let todo = [];
  for (let p = 0; p < count; p++) if (state[p] === UNKNOWN) todo.push(p);
  for (let sweep = 0; sweep < (last ? 14 : 2) && todo.length; sweep++) {
    const done = [], left = [];
    for (const p of todo) {
      let n = 0;
      const o = p * 18;
      for (const [dx, dy, dz] of FACES) {
        const i = X[p] + dx, k = Y[p] + dy, j = Z[p] + dz;
        if (i < 0 || j < 0 || k < 0 || i >= nx || j >= nz || k >= layers) continue;
        const from = index[i + nx * (j + nz * k)];
        if (from < 0 || state[from] === UNKNOWN) continue;
        if (n === 0) { light.fill(0, o, o + 18); if (last) sight.fill(0, p * 6, p * 6 + 6); }
        n++;
        for (let c = 0; c < 18; c++) light[o + c] += light[from * 18 + c];
        if (last) for (let c = 0; c < 6; c++) sight[p * 6 + c] += sight[from * 6 + c];
      }
      if (!n) { left.push(p); continue; }
      for (let c = 0; c < 18; c++) light[o + c] /= n;
      if (last) for (let c = 0; c < 6; c++) sight[p * 6 + c] /= n;
      done.push(p);
    }
    for (const p of done) state[p] = FILLED;
    if (!done.length) break;
    todo = left;
  }
}
