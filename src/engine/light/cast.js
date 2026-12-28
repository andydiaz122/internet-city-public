// Rays through the voxels of voxels.js.

export const FACES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

/** Evenly spread directions over the sphere, as { x, y, z } arrays. */
export function sphere(count) {
  const x = new Float64Array(count), y = new Float64Array(count), z = new Float64Array(count);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const h = 1 - (2 * i + 1) / count, r = Math.sqrt(1 - h * h), a = i * golden + 0.37;
    x[i] = Math.cos(a) * r; y[i] = h; z[i] = Math.sin(a) * r;
  }
  return { count, x, y, z };
}

/** Where the last ray ended: the block it hit, the side of the voxel it came in by, and how far away that is. */
export const hit = { block: -1, face: 0, distance: 0 };

/** Follow one ray from a point in metres. Returns true when it ends on something within `reach`, with the details in `hit`. */
export function cast(voxels, px, py, pz, dx, dy, dz, reach = 1e9) {
  const { bits, nx, ny, nz } = voxels;
  px -= voxels.x0; py -= voxels.y0; pz -= voxels.z0;
  let x = Math.floor(px), y = Math.floor(py), z = Math.floor(pz);
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
  const ix = 1 / (dx || -1e-9), iy = 1 / (dy || -1e-9), iz = 1 / (dz || -1e-9); // a zero counts as slightly negative, like sx, sy, sz
  const ax = Math.abs(ix), ay = Math.abs(iy), az = Math.abs(iz);
  let tx = (x + (sx > 0 ? 1 : 0) - px) * ix, ty = (y + (sy > 0 ? 1 : 0) - py) * iy, tz = (z + (sz > 0 ? 1 : 0) - pz) * iz;
  const faceX = sx > 0 ? 1 : 0, faceY = sy > 0 ? 3 : 2, faceZ = sz > 0 ? 5 : 4;
  let t = 0, face = faceY;
  for (;;) {
    if (x < 0 || z < 0 || x >= nx || z >= nz || y >= ny || t > reach) return false;
    const block = x + nx * (z + nz * y);
    if (y <= 0) { hit.block = block; hit.face = 2; hit.distance = t; return true; }
    const low = bits[block * 2], high = bits[block * 2 + 1];
    if ((low | high) !== 0) {
      let qx = (px + dx * t - x) * 4, qy = (py + dy * t - y) * 4, qz = (pz + dz * t - z) * 4;
      let vx = qx | 0, vy = qy | 0, vz = qz | 0;
      if (vx > 3) vx = 3; else if (vx < 0) vx = 0;
      if (vy > 3) vy = 3; else if (vy < 0) vy = 0;
      if (vz > 3) vz = 3; else if (vz < 0) vz = 0;
      let ux = t + (vx + (sx > 0 ? 1 : 0) - qx) * 0.25 * ix, uy = t + (vy + (sy > 0 ? 1 : 0) - qy) * 0.25 * iy, uz = t + (vz + (sz > 0 ? 1 : 0) - qz) * 0.25 * iz;
      let at = t;
      for (;;) {
        if (((vy > 1 ? high : low) >>> (vx + vz * 4 + (vy & 1) * 16)) & 1) { hit.block = block; hit.face = face; hit.distance = at; return at <= reach; }
        if (ux < uy && ux < uz) { vx += sx; if (vx < 0 || vx > 3) break; at = ux; ux += 0.25 * ax; face = faceX; }
        else if (uy < uz) { vy += sy; if (vy < 0 || vy > 3) break; at = uy; uy += 0.25 * ay; face = faceY; }
        else { vz += sz; if (vz < 0 || vz > 3) break; at = uz; uz += 0.25 * az; face = faceZ; }
      }
    }
    if (tx < ty && tx < tz) { t = tx; tx += ax; x += sx; face = faceX; }
    else if (ty < tz) { t = ty; ty += ay; y += sy; face = faceY; }
    else { t = tz; tz += az; z += sz; face = faceZ; }
  }
}
