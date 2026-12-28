// Walls for buildings nobody walks up to. All of them end up in one mesh and one draw, and only the sides that can be seen from our streets are built.
import { BufferAttribute, BufferGeometry } from 'three/webgpu';
import { SUN_DIRECTION as SUN } from '../../engine/sky.js';
import { scaleTint } from '../../geometry/colour.js';
import { SHADE, WALL } from '../../materials/recipes/skyline.js';

/** Corners of everything that can be walked on, with some air around them. */
const EYES = [[-216, -30], [-216, 30], [0, -156], [140, 0], [-26, 192], [26, 192], [60, -110], [-90, -110]];
const seen = (x, z, nx, nz) => EYES.some(([a, b]) => (a - x) * nx + (b - z) * nz > 0);
export const inShade = (tint) => tint.map((v, i) => v * SHADE[i]);
/** How far a ledge throws its shadow down a wall that looks towards (nx, nz), per metre it stands out. 0 where the sun does not come. */
const drop = (nx, nz) => { const facing = nx * SUN.x + nz * SUN.z; return facing > 0.1 ? SUN.y / facing : 0; };

export class Far {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.f = []; this.i = []; }

  get triangles() { return this.i.length / 3; }

  /** Four points, or three, against the clock. far: [kind, storey, bay, seed], see the recipe. */
  quad(points, normal, uvs, tint, far = [WALL.plain, 1, 1, 0]) {
    const at = this.p.length / 3;
    points.forEach((p, k) => {
      this.p.push(...p); this.n.push(...normal); this.u.push(...uvs[k]); this.f.push(...far);
      this.c.push(...tint.map((v) => Math.round(255 * Math.min(1, Math.sqrt(Math.max(0, v) / 2)))), 0);
    });
    this.i.push(at, at + 1, at + 2);
    if (points.length > 3) this.i.push(at, at + 2, at + 3);
  }

  /** An upright wall from a to b, [x, z] each, left to right as seen from outside. */
  wall([ax, az], [bx, bz], y0, y1, tint, far, from = 0) {
    const long = Math.hypot(bx - ax, bz - az), n = [-(bz - az) / long, 0, (bx - ax) / long];
    this.quad([[ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]], n, [[0, y0 - from], [long, y0 - from], [long, y1 - from], [0, y1 - from]], tint, far);
  }

  /** A block standing at (x, z), its walls crowned by a ledge that throws a shadow on them.
   *  crown: {out, high, tint}. The windows end a frieze below it, `high` metres and a hand. */
  block({ x, z, w, d, y0 = -0.4, y1, tint, kind = WALL.plain, storey = 3, bay = 3, seed = 0, crown = null, roof = scaleTint(tint, 0.4) }) {
    const hw = w / 2, hd = d / 2, top = crown ? y1 + crown.high * 0.7 : y1, out = crown?.out || 0;
    const corners = (o) => [[x - hw - o, z + hd + o], [x + hw + o, z + hd + o], [x + hw + o, z - hd - o], [x - hw - o, z - hd - o]], c = corners(0), e = corners(out);
    [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach(([nx, nz], k) => {
      if (!seen(x + nx * hw, z + nz * hd, nx, nz)) return;
      const a = c[k], b = c[(k + 1) % 4], long = k % 2 ? d : w, far = [kind, storey, long / Math.max(1, Math.round(long / bay)), seed];
      if (!crown) { this.wall(a, b, y0, y1, tint, far); return; }
      const ledge = y1 - crown.high * 0.3, frieze = ledge - Math.max(0.9, out * drop(nx, nz)), p = e[k], q = e[(k + 1) % 4];
      this.wall(a, b, y0, frieze, tint, far);
      this.wall(a, b, frieze, ledge, tint, [WALL.frieze, ledge - frieze, long / Math.max(1, Math.round(long / (crown.high * 0.95))), out], frieze);
      this.wall(p, q, ledge, top, crown.tint);
      this.quad([[a[0], ledge, a[1]], [b[0], ledge, b[1]], [q[0], ledge, q[1]], [p[0], ledge, p[1]]], [0, -1, 0], [[0, 0], [long, 0], [long, out], [0, out]], scaleTint(crown.tint, 0.5));
    });
    this.quad(e.map(([a, b]) => [a, top, b]), [0, 1, 0], [[0, 0], [w, 0], [w, d], [0, d]], roof);
  }

  /** Four slopes from a rectangle at y0 to a smaller one at y1 (0: a point). dormers: {bay, tint, seed} of the windows that stand in them. */
  hip({ x, z, w, d, y0, y1, w1 = 0, d1 = 0, tint, dormers = null }) {
    const ring = (a, b, y) => [[x - a / 2, y, z + b / 2], [x + a / 2, y, z + b / 2], [x + a / 2, y, z - b / 2], [x - a / 2, y, z - b / 2]], low = ring(w, d, y0), high = ring(w1, d1, y1);
    [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach(([nx, nz], k) => {
      const visible = seen(x + (nx * w) / 2, z + (nz * d) / 2, nx, nz);
      if (!visible && y0 > 40) return; // low roofs are closed all around: from above one sees them
      const run = ((k % 2 ? w : d) - (k % 2 ? w1 : d1)) / 2, l = Math.hypot(run, y1 - y0), j = (k + 1) % 4, long = k % 2 ? d : w;
      this.quad([low[k], low[j], high[j], high[k]], [(nx * (y1 - y0)) / l, run / l, (nz * (y1 - y0)) / l], [[0, 0], [long, 0], [long, l], [0, l]], tint);
      if (!dormers || !visible) return;
      const top = k % 2 ? d1 : w1, many = Math.max(1, Math.floor(top / dormers.bay)), half = (k % 2 ? w : d) / 2, slope = run / (y1 - y0);
      for (let i = 0; i < many; i++) this.dormer((s, inset, y) => [x + nx * (half - inset) + nz * s, y, z + nz * (half - inset) - nx * s], [nx, nz], ((i + 0.5) / many - 0.5) * top, y0, slope, tint, dormers);
    });
    if (w1 && d1) this.quad(high, [0, 1, 0], [[0, 0], [w1, 0], [w1, d1], [0, d1]], scaleTint(tint, 0.6));
  }

  /** A window that stands upright in a slope, under a lid of its own. on(s, inset, y): a point `s` to the right of the middle and `inset` behind the eaves. */
  dormer(on, [nx, nz], s, y0, slope, slate, { tint, seed }) {
    const a = s - 0.72, b = s + 0.72, low = y0 + 0.3, high = y0 + 2.15, front = 0.3 * slope, back = 2.15 * slope, lid = high + 0.2, out = front - 0.14;
    this.quad([on(a, front, low), on(b, front, low), on(b, front, high), on(a, front, high)], [nx, 0, nz], [[0, 0], [1.44, 0], [1.44, 1.85], [0, 1.85]], tint, [WALL.masonry, 1.85, 1.44, seed]);
    this.quad([on(a, back, high), on(a, front, low), on(a, front, high)], [-nz, 0, nx], [[0, 0], [0, 0], [0, 0]], slate);
    this.quad([on(b, front, high), on(b, front, low), on(b, back, high)], [nz, 0, -nx], [[0, 0], [0, 0], [0, 0]], slate);
    this.quad([on(a - 0.16, out, high), on(b + 0.16, out, high), on(b + 0.16, out, lid), on(a - 0.16, out, lid)], [nx, 0, nz], [[0, 0], [1, 0], [1, 1], [0, 1]], tint);
    this.quad([on(a - 0.16, out, lid), on(b + 0.16, out, lid), on(b + 0.16, lid * slope - y0 * slope, lid), on(a - 0.16, lid * slope - y0 * slope, lid)], [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], slate);
  }

  build() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.u), 2));
    g.setAttribute('color', new BufferAttribute(new Uint8Array(this.c), 4, true));
    g.setAttribute('far', new BufferAttribute(new Float32Array(this.f), 4));
    g.setIndex(this.i);
    g.computeBoundingSphere();
    return g;
  }
}
