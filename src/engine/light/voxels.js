// The city as blocks of 1 m. Each block holds 4 x 4 x 4 voxels of 25 cm as 64 bits and one average colour.
// Next to it lies a depth map seen from the sun. The light bake sends its rays through this instead of through
// millions of triangles. Plain arrays only, so it also runs in node.

export const FLOOR = 0.2; // metres; everything lower is paving and counts as one flat floor
const SPACING = 0.21; // between the points scattered over a triangle: a little less than one voxel
const SUN_TEXEL = 0.25;
const VOXEL_SIDE = 0.0625; // square metres

export class Voxels {
  /** @param {{min:{x,y,z}, max:{x,y,z}, sun:{x,y,z}}} o the box to cover and the direction toward the sun */
  constructor({ min, max, sun }) {
    this.x0 = Math.floor(min.x);
    this.y0 = FLOOR - 1; // block layer 0 is the paving
    this.z0 = Math.floor(min.z);
    this.nx = Math.max(1, Math.ceil(max.x) - this.x0);
    this.ny = Math.max(2, Math.ceil(max.y - this.y0));
    this.nz = Math.max(1, Math.ceil(max.z) - this.z0);
    const blocks = this.nx * this.ny * this.nz;
    this.bits = new Uint32Array(blocks * 2);
    this.paint = new Float32Array(blocks * 4); // colour times area, area
    this.triangles = 0;
    this.points = 0;
    this.setSun(sun);
  }

  setSun({ x, y, z }) {
    const flat = Math.hypot(x, z) || 1;
    // u lies level, v completes the frame; both are perpendicular to the sun's direction
    const u = { x: z / flat, z: -x / flat };
    const v = { x: y * u.z, y: z * u.x - x * u.z, z: -y * u.x };
    this.sun = { x, y, z, u, v };
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (let i = 0; i < 8; i++) {
      const cx = this.x0 + (i & 1 ? this.nx : 0), cy = this.y0 + (i & 2 ? this.ny : 0), cz = this.z0 + (i & 4 ? this.nz : 0);
      const a = cx * u.x + cz * u.z, b = cx * v.x + cy * v.y + cz * v.z;
      u0 = Math.min(u0, a); u1 = Math.max(u1, a); v0 = Math.min(v0, b); v1 = Math.max(v1, b);
    }
    this.u0 = u0; this.v0 = v0;
    this.nu = Math.ceil((u1 - u0) / SUN_TEXEL) + 1;
    this.nv = Math.ceil((v1 - v0) / SUN_TEXEL) + 1;
    this.depth = new Float32Array(this.nu * this.nv).fill(-1e9);
  }

  /** Scatter points over triangles.
   *  @param {ArrayLike<number>} P positions, three per vertex
   *  @param {ArrayLike<number>|null} I index
   *  @param {number[]|null} m column-major 4 x 4 matrix, null when the positions are in world space already
   *  @param {number[]} colour linear rgb
   *  @param {ArrayLike<number>|null} tints Batch's vertex colours: sqrt(tint / 2) in bytes, four per vertex
   *  @param {number} leafy 0 for solid things; for foliage the share of each triangle that is leaf and not gap */
  add(P, I, m, colour, tints = null, leafy = 0) {
    const count = I ? I.length : P.length / 3;
    const { x0, z0 } = this, x1 = x0 + this.nx, z1 = z0 + this.nz;
    let seed = (this.triangles * 2654435761) >>> 0;
    for (let i = 0; i + 2 < count; i += 3) {
      const ia = I ? I[i] : i, ib = I ? I[i + 1] : i + 1, ic = I ? I[i + 2] : i + 2;
      let ax = P[ia * 3], ay = P[ia * 3 + 1], az = P[ia * 3 + 2];
      let bx = P[ib * 3], by = P[ib * 3 + 1], bz = P[ib * 3 + 2];
      let cx = P[ic * 3], cy = P[ic * 3 + 1], cz = P[ic * 3 + 2];
      if (m) {
        let x = ax, y = ay, z = az;
        ax = m[0] * x + m[4] * y + m[8] * z + m[12]; ay = m[1] * x + m[5] * y + m[9] * z + m[13]; az = m[2] * x + m[6] * y + m[10] * z + m[14];
        x = bx; y = by; z = bz;
        bx = m[0] * x + m[4] * y + m[8] * z + m[12]; by = m[1] * x + m[5] * y + m[9] * z + m[13]; bz = m[2] * x + m[6] * y + m[10] * z + m[14];
        x = cx; y = cy; z = cz;
        cx = m[0] * x + m[4] * y + m[8] * z + m[12]; cy = m[1] * x + m[5] * y + m[9] * z + m[13]; cz = m[2] * x + m[6] * y + m[10] * z + m[14];
      }
      // The horizon is made of walls a hundred metres high: do not fill them with points only to find that none of them counts.
      if (Math.max(ax, bx, cx) < x0 || Math.min(ax, bx, cx) > x1 || Math.max(az, bz, cz) < z0 || Math.min(az, bz, cz) > z1) continue;
      // Turn the triangle so that its longest side lies opposite the first corner: the points then fill it evenly.
      const ab = (bx - ax) ** 2 + (by - ay) ** 2 + (bz - az) ** 2, bc = (cx - bx) ** 2 + (cy - by) ** 2 + (cz - bz) ** 2, ca = (ax - cx) ** 2 + (ay - cy) ** 2 + (az - cz) ** 2;
      let one = ab, two = ca;
      if (ab > bc && ab >= ca) {
        const x = ax, y = ay, z = az;
        ax = cx; ay = cy; az = cz; cx = bx; cy = by; cz = bz; bx = x; by = y; bz = z; one = ca; two = bc;
      } else if (ca > bc) {
        const x = ax, y = ay, z = az;
        ax = bx; ay = by; az = bz; bx = cx; by = cy; bz = cz; cx = x; cy = y; cz = z; one = bc; two = ab;
      }
      bx -= ax; by -= ay; bz -= az; cx -= ax; cy -= ay; cz -= az;
      const nx = by * cz - bz * cy, ny = bz * cx - bx * cz, nz = bx * cy - by * cx;
      const area = Math.sqrt(nx * nx + ny * ny + nz * nz) * 0.5;
      if (!(area > 1e-7)) continue;
      let r = colour[0], g = colour[1], b = colour[2];
      if (tints) {
        const k = ia * 4, s = 2 / 65025;
        r *= tints[k] * tints[k] * s; g *= tints[k + 1] * tints[k + 1] * s; b *= tints[k + 2] * tints[k + 2] * s;
      }
      const n = Math.ceil(Math.sqrt(one) / SPACING), q = Math.ceil(Math.sqrt(two) / SPACING);
      const small = n * q < 3, share = small ? area : (area * 2) / (n * q);
      const chance = leafy ? (share * leafy * 0.5) / VOXEL_SIDE : 1;
      for (let row = 0; row < (small ? 1 : q); row++) {
        const t = small ? 1 / 3 : (row + 0.5) / q;
        for (let k = 0; k < (small ? 1 : n); k++) {
          const s = small ? 1 / 3 : (k + 0.5) / n;
          if (s + t > 1) break;
          if (chance < 1) {
            // A leaf fills a voxel only partly: chance decides whether a ray would be stopped there.
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            if (seed > chance * 4294967296) continue;
          }
          this.point(ax + bx * s + cx * t, ay + by * s + cy * t, az + bz * s + cz * t, share, r, g, b);
        }
      }
    }
    this.triangles += count / 3;
  }

  point(x, y, z, area, r, g, b) {
    const gx = x - this.x0, gz = z - this.z0;
    let gy = y - this.y0;
    if (gx < 0 || gz < 0 || gx >= this.nx || gz >= this.nz || gy >= this.ny || y < -0.5) return;
    this.points++;
    const paving = y < FLOOR;
    if (paving) gy = 0;
    const bx = gx | 0, by = gy | 0, bz = gz | 0, block = bx + this.nx * (bz + this.nz * by);
    const at = block * 4, paint = this.paint;
    paint[at] += r * area; paint[at + 1] += g * area; paint[at + 2] += b * area; paint[at + 3] += area;
    if (paving) return;
    const fx = ((gx - bx) * 4) | 0, fy = ((gy - by) * 4) | 0, fz = ((gz - bz) * 4) | 0;
    this.bits[block * 2 + (fy >> 1)] |= 1 << (fx + fz * 4 + (fy & 1) * 16);
    const { sun } = this;
    const u = ((x * sun.u.x + z * sun.u.z - this.u0) / SUN_TEXEL) | 0, v = ((x * sun.v.x + y * sun.v.y + z * sun.v.z - this.v0) / SUN_TEXEL) | 0;
    const toward = x * sun.x + y * sun.y + z * sun.z, k = u + this.nu * v;
    if (toward > this.depth[k]) this.depth[k] = toward;
  }

  /** Does the sun reach this point? */
  sunlit(x, y, z) {
    const { sun } = this;
    const u = ((x * sun.u.x + z * sun.u.z - this.u0) / SUN_TEXEL) | 0, v = ((x * sun.v.x + y * sun.v.y + z * sun.v.z - this.v0) / SUN_TEXEL) | 0;
    if (u < 0 || v < 0 || u >= this.nu || v >= this.nv) return true;
    return x * sun.x + y * sun.y + z * sun.z + 0.35 >= this.depth[u + this.nu * v];
  }

  /** Is this point inside a voxel that holds something? */
  solid(x, y, z) {
    const gx = x - this.x0, gy = y - this.y0, gz = z - this.z0;
    if (gx < 0 || gz < 0 || gy < 1 || gx >= this.nx || gz >= this.nz || gy >= this.ny) return false;
    const bx = gx | 0, by = gy | 0, bz = gz | 0, fy = ((gy - by) * 4) | 0;
    return (this.bits[(bx + this.nx * (bz + this.nz * by)) * 2 + (fy >> 1)] >>> ((((gx - bx) * 4) | 0) + (((gz - bz) * 4) | 0) * 4 + (fy & 1) * 16) & 1) === 1;
  }
}
