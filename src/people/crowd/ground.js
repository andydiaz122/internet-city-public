// What stands in the way: a quick answer to "can somebody stand here?", exact to the centimetre.
const CELL = 3;

export class Ground {
  /** @param {{matrix, w:number, d:number}[]} obstacles footprints, w along the thing's x and d along its z @param {(x, z, margin) => boolean} region */
  constructor(obstacles, region) {
    this.region = region;
    this.cells = new Map();
    for (const o of obstacles) this.add(o);
  }

  add({ matrix, w, d }) {
    const e = matrix.elements, scale = Math.hypot(e[0], e[2]) || 1, b = { x: e[12], z: e[14], ax: e[0] / scale, az: e[2] / scale, w: w / 2, d: d / 2 }, r = Math.hypot(b.w, b.d) + 0.5;
    for (let i = Math.floor((b.x - r) / CELL); i <= Math.floor((b.x + r) / CELL); i++) for (let j = Math.floor((b.z - r) / CELL); j <= Math.floor((b.z + r) / CELL); j++) {
      const key = i * 4096 + j;
      if (!this.cells.has(key)) this.cells.set(key, []);
      this.cells.get(key).push(b);
    }
  }

  near(x, z) { return this.cells.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)); }

  /** @param body half the width of whoever stands there, up to 0.5 */
  free(x, z, body = 0.3) {
    const list = this.near(x, z);
    if (list) for (const b of list) { const dx = x - b.x, dz = z - b.z; if (Math.abs(dx * b.ax + dz * b.az) < b.w + body && Math.abs(dz * b.ax - dx * b.az) < b.d + body) return false; }
    return this.region(x, z, body);
  }

  /** Somebody was pushed into a thing: the nearest place beside it, written into `p`. */
  out(p, body = 0.26) {
    const list = this.near(p.x, p.z);
    if (list) for (const b of list) {
      const dx = p.x - b.x, dz = p.z - b.z, u = dx * b.ax + dz * b.az, v = dz * b.ax - dx * b.az, ou = b.w + body - Math.abs(u), ov = b.d + body - Math.abs(v);
      if (ou <= 0 || ov <= 0) continue;
      const mu = ou < ov ? ou * (Math.sign(u) || 1) : 0, mv = ou < ov ? 0 : ov * (Math.sign(v) || 1);
      p.x += mu * b.ax - mv * b.az; p.z += mu * b.az + mv * b.ax;
    }
  }
}
