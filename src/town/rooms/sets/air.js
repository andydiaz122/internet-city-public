// How light spreads in one closed room, worked out on the computer's own processor while the room is put up.
// Three steps: the room as blocks of a hand's width; for points of air 0.2 m apart how much of every lamp and window they see; and for
// points 0.5 m apart the light that comes back from walls, floor and table. Everything is in the world's own directions, in metres.
// Plain arrays only, so it also runs in node. `pause` is awaited often: whoever calls decides how long one stretch of work may take.

export const RECTS = 4, LAMPS = 4; // how many of each a room can have: windows and lit panels, and lamps
const GRAIN = 0.1; // metres: one block
const FINE = 0.2, COARSE = 0.5; // metres between the points of air
const SMALL = 0.045; // metres: what is smaller throws no shadow anybody would miss
const RAYS = 72, BOUNCES = 3;
const EDGE = 0.57735; // where the four samples of a square lamp lie, as a share of its half side
const ROUND = [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]]; // and those of a round one
const nothing = async () => {};

/** Evenly spread directions. */
const WAYS = Array.from({ length: RAYS }, (_, i) => { const y = 1 - (2 * i + 1) / RAYS, r = Math.sqrt(1 - y * y), a = i * Math.PI * (3 - Math.sqrt(5)) + 0.4; return [Math.cos(a) * r, y, Math.sin(a) * r]; });

/** @param {{lo:number[], hi:number[]}} box  the space that is lit, in the world */
export function createAir({ lo, hi }) {
  const count = (step) => [0, 1, 2].map((k) => Math.max(2, Math.ceil((hi[k] - lo[k]) / step - 1e-6)));
  const grid = (step) => { const n = count(step); return { n, step: n.map((m, k) => (hi[k] - lo[k]) / m), all: n[0] * n[1] * n[2] }; };
  const blocks = grid(GRAIN), fine = grid(FINE), coarse = grid(COARSE);
  const full = new Uint8Array(blocks.all), paint = new Float32Array(blocks.all * 3);
  const seen = [new Uint8Array(fine.all * 4), new Uint8Array(fine.all * 4)]; // of the first four and of the last four lights
  const light = new Float32Array(coarse.all * 18); // per point six sides (+x -x +y -y +z -z), each r g b
  let lights = [], inside = () => true;

  const blockAt = (x, y, z) => {
    const i = Math.floor((x - lo[0]) / blocks.step[0]), j = Math.floor((y - lo[1]) / blocks.step[1]), k = Math.floor((z - lo[2]) / blocks.step[2]);
    return i < 0 || j < 0 || k < 0 || i >= blocks.n[0] || j >= blocks.n[1] || k >= blocks.n[2] ? -1 : i + blocks.n[0] * (j + blocks.n[1] * k);
  };

  function mark(x, y, z, colour) { const at = blockAt(x, y, z); if (at < 0) return; full[at] = 1; paint[at * 3] = colour[0]; paint[at * 3 + 1] = colour[1]; paint[at * 3 + 2] = colour[2]; }

  /** Fills the blocks that the things of a room touch.  @param {{geometry, matrix, colour:number[]}[]} parts */
  async function pour(parts, pause = nothing) {
    full.fill(0);
    let n = 0;
    for (const { geometry: g, matrix, colour } of parts) {
      if ((n++ & 31) === 0) await pause();
      if (!g.boundingSphere) g.computeBoundingSphere();
      const m = matrix.elements, size = Math.hypot(m[0], m[1], m[2]);
      if (g.boundingSphere.radius * size < SMALL) continue;
      const P = g.attributes.position.array, I = g.index?.array, all = I ? I.length : P.length / 3;
      const X = (v) => m[0] * P[v] + m[4] * P[v + 1] + m[8] * P[v + 2] + m[12], Y = (v) => m[1] * P[v] + m[5] * P[v + 1] + m[9] * P[v + 2] + m[13], Z = (v) => m[2] * P[v] + m[6] * P[v + 1] + m[10] * P[v + 2] + m[14];
      for (let i = 0; i < all; i += 3) {
        if (i % 3000 === 2997) await pause();
        const a = (I ? I[i] : i) * 3, b = (I ? I[i + 1] : i + 1) * 3, c = (I ? I[i + 2] : i + 2) * 3;
        const ax = X(a), ay = Y(a), az = Z(a), bx = X(b) - ax, by = Y(b) - ay, bz = Z(b) - az, cx = X(c) - ax, cy = Y(c) - ay, cz = Z(c) - az;
        // The block that is filled lies behind the surface and not before it, or every wall would throw a shadow on itself.
        let ox = bz * cy - by * cz, oy = bx * cz - bz * cx, oz = by * cx - bx * cy; const l = (Math.hypot(ox, oy, oz) || 1) / (GRAIN * 0.5); ox = ax + ox / l; oy = ay + oy / l; oz = az + oz / l;
        const s = Math.ceil(Math.hypot(bx, by, bz) / (GRAIN * 0.8)), t = Math.ceil(Math.hypot(cx, cy, cz) / (GRAIN * 0.8));
        if (s <= 1 && t <= 1) { mark(ox + (bx + cx) / 3, oy + (by + cy) / 3, oz + (bz + cz) / 3, colour); continue; }
        for (let u = 0; u < s; u++) for (let v = 0; v < t; v++) {
          const p = (u + 0.5) / s, q = (v + 0.5) / t;
          if (p + q <= 1) mark(ox + bx * p + cx * q, oy + by * p + cy * q, oz + bz * p + cz * q, colour);
        }
        mark(ox + (bx + cx) * 0.02, oy + (by + cy) * 0.02, oz + (bz + cz) * 0.02, colour);
      }
    }
  }

  /** Follows a line until it meets a block or has gone `far`. @returns the block, or -1; `met` says where */
  const met = { far: 0, axis: 0, sign: 1 };
  function follow(px, py, pz, dx, dy, dz, far) {
    const [nx, ny, nz] = blocks.n, [hx, hy, hz] = blocks.step;
    let x = Math.floor((px - lo[0]) / hx), y = Math.floor((py - lo[1]) / hy), z = Math.floor((pz - lo[2]) / hz);
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const ax = hx / Math.max(Math.abs(dx), 1e-9), ay = hy / Math.max(Math.abs(dy), 1e-9), az = hz / Math.max(Math.abs(dz), 1e-9);
    const fx = (px - lo[0]) / hx - x, fy = (py - lo[1]) / hy - y, fz = (pz - lo[2]) / hz - z;
    let tx = (sx > 0 ? 1 - fx : fx) * ax, ty = (sy > 0 ? 1 - fy : fy) * ay, tz = (sz > 0 ? 1 - fz : fz) * az, t = 0, axis = 1;
    for (;;) {
      if (tx < ty && tx < tz) { t = tx; tx += ax; x += sx; axis = 0; } else if (ty < tz) { t = ty; ty += ay; y += sy; axis = 1; } else { t = tz; tz += az; z += sz; axis = 2; }
      if (t >= far || x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) return -1;
      const at = x + nx * (y + ny * z);
      if (full[at]) { met.far = t; met.axis = axis; met.sign = axis === 0 ? -sx : axis === 1 ? -sy : -sz; return at; }
    }
  }

  const centre = ({ n, step }, at) => { const i = at % n[0], j = Math.floor(at / n[0]) % n[1], k = Math.floor(at / (n[0] * n[1])); return [lo[0] + (i + 0.5) * step[0], lo[1] + (j + 0.5) * step[1], lo[2] + (k + 0.5) * step[2]]; };
  const near = ({ n, step }, x, y, z) => { const c = (v, k) => Math.max(0, Math.min(n[k] - 1, Math.floor((v - lo[k]) / step[k]))); return c(x, 0) + n[0] * (c(y, 1) + n[1] * c(z, 2)); };

  /** The points of a lamp that are tried: four of a window, five of a round shade. */
  const spotsOf = (l) => (l.u ? [[-EDGE, -EDGE], [EDGE, -EDGE], [EDGE, EDGE], [-EDGE, EDGE], [0, 0]].map(([a, b]) => l.at.map((v, k) => v + l.u[k] * a + l.v[k] * b + l.n[k] * 0.08))
    : ROUND.map(([a, b]) => [l.at[0] + a * l.size, l.at[1], l.at[2] + b * l.size]));

  /** How much of every light each point of air sees. What lies inside a thing takes the mean of the air beside it, so that nothing dark bleeds out of it. */
  async function look(pause) {
    seen.forEach((s) => s.fill(0));
    const free = new Uint8Array(fine.all);
    for (let at = 0; at < fine.all; at++) { const [x, y, z] = centre(fine, at); free[at] = full[blockAt(x, y, z)] ? 0 : 1; }
    for (const [slot, l] of lights) {
      const map = seen[slot >> 2], channel = slot & 3, spots = spotsOf(l), reach = Math.sqrt(Math.max(...l.colour) / 0.012);
      for (let at = 0; at < fine.all; at++) {
        if ((at & 255) === 0) await pause();
        if (!free[at]) continue;
        const [x, y, z] = centre(fine, at);
        if (Math.hypot(l.at[0] - x, l.at[1] - y, l.at[2] - z) > reach) continue;
        let open = 0;
        for (const s of spots) {
          const dx = s[0] - x, dy = s[1] - y, dz = s[2] - z, far = Math.hypot(dx, dy, dz) || 1e-6;
          if (follow(x, y, z, dx / far, dy / far, dz / far, far - 0.02) < 0) open++;
        }
        map[at * 4 + channel] = Math.round((255 * open) / spots.length);
      }
    }
    const [nx, ny] = fine.n, steps = [1, -1, nx, -nx, nx * ny, -nx * ny];
    for (let round = 0; round < 2; round++) {
      await pause();
      const next = [];
      for (let at = 0; at < fine.all; at++) {
        if (free[at]) continue;
        const beside = steps.map((s) => at + s).filter((b) => b >= 0 && b < fine.all && free[b] === 1);
        if (beside.length) next.push([at, beside]);
      }
      for (const [at, beside] of next) for (const map of seen) for (let c = 0; c < 4; c++) map[at * 4 + c] = beside.reduce((sum, b) => sum + map[b * 4 + c], 0) / beside.length;
      for (const [at] of next) free[at] = 1;
    }
    for (const step of [1, nx, nx * ny]) { await pause(); for (const map of seen) soften(map, free, step); }
  }

  /** The edge of a shadow gets as wide as a hand: a point of air takes a quarter of either neighbour along one direction. Neighbours inside things do not count. */
  function soften(map, free, step) {
    const from = map.slice();
    for (let at = step; at < fine.all - step; at++) {
      if (!free[at]) continue;
      const a = free[at - step] ? at - step : at, b = free[at + step] ? at + step : at;
      for (let c = 0; c < 4; c++) map[at * 4 + c] = (from[a * 4 + c] + 2 * from[at * 4 + c] + from[b * 4 + c] + 2) >> 2;
    }
  }

  /** Light that comes straight from the lamps to a point that faces (nx, ny, nz). */
  const sum = [0, 0, 0];
  function straight(x, y, z, nx, ny, nz, wide = 0) {
    sum[0] = sum[1] = sum[2] = 0;
    const cell = near(fine, x + nx * 0.14, y + ny * 0.14, z + nz * 0.14);
    for (const [slot, l] of lights) {
      const open = seen[slot >> 2][cell * 4 + (slot & 3)] / 255;
      if (!open) continue;
      const dx = l.at[0] - x, dy = l.at[1] - y, dz = l.at[2] - z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2) || 1e-6, facing = (dx * nx + dy * ny + dz * nz) / d;
      if (facing <= 0) continue;
      const k = (open * facing * profile(l, -dx / d, -dy / d, -dz / d)) / (d2 + Math.max(l.soft, wide));
      sum[0] += l.colour[0] * k; sum[1] += l.colour[1] * k; sum[2] += l.colour[2] * k;
    }
    return sum;
  }

  /** What falls on something at this point from one of the six sides, reflected light and all.  @param {number} wide  how large the thing is, squared: next to a lamp a whole body does not get what a hand gets  @returns {number[]} rgb */
  const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  function at([x, y, z], side, wide = 0) {
    const n = SIDES[side], from = near(coarse, x, y, z) * 18 + side * 3, direct = straight(x, y, z, ...n, wide);
    return [0, 1, 2].map((c) => light[from + c] + direct[c]);
  }

  async function gather(pause) {
    light.fill(0);
    const points = [], hits = new Int32Array(coarse.all * RAYS).fill(-1), given = new Float32Array(coarse.all * RAYS * 3);
    const faces = new Uint8Array(coarse.all * RAYS), places = new Float32Array(coarse.all * RAYS * 3);
    for (let p = 0; p < coarse.all; p++) { const [x, y, z] = centre(coarse, p), block = blockAt(x, y, z); if (block >= 0 && !full[block]) points.push(p); }
    for (const p of points) {
      if ((p & 7) === 0) await pause();
      const [x, y, z] = centre(coarse, p);
      for (let r = 0; r < RAYS; r++) {
        const [dx, dy, dz] = WAYS[r], block = follow(x, y, z, dx, dy, dz, 20), k = p * RAYS + r;
        hits[k] = block;
        if (block < 0) continue;
        const n = [0, 0, 0]; n[met.axis] = met.sign;
        const hx = x + dx * met.far, hy = y + dy * met.far, hz = z + dz * met.far, direct = straight(hx, hy, hz, ...n);
        faces[k] = met.axis * 2 + (met.sign > 0 ? 0 : 1);
        places.set([hx + n[0] * 0.25, hy + n[1] * 0.25, hz + n[2] * 0.25], k * 3);
        for (let c = 0; c < 3; c++) given[k * 3 + c] = direct[c];
      }
    }
    const share = new Float32Array(6);
    for (const [x, y, z] of WAYS) [x, y, z].forEach((v, a) => { share[a * 2 + (v > 0 ? 0 : 1)] += Math.abs(v); });
    for (let round = 0; round < BOUNCES; round++) {
      const next = new Float32Array(light.length);
      for (const p of points) {
        if ((p & 15) === 0) await pause();
        for (let r = 0; r < RAYS; r++) {
          const k = p * RAYS + r, block = hits[k];
          if (block < 0) continue;
          const back = near(coarse, places[k * 3], places[k * 3 + 1], places[k * 3 + 2]) * 18 + faces[k] * 3;
          for (let c = 0; c < 3; c++) {
            const glow = (paint[block * 3 + c] / Math.PI) * (given[k * 3 + c] + light[back + c]);
            for (let a = 0; a < 3; a++) { const v = WAYS[r][a], side = a * 2 + (v > 0 ? 0 : 1); next[p * 18 + side * 3 + c] += (glow * Math.abs(v) * Math.PI) / share[side]; }
          }
        }
      }
      light.set(next);
      fill(points);
    }
  }
  /** Air inside things and behind walls takes the light of the air beside it. */
  function fill(points) {
    const [nx, ny, nz] = coarse.n, known = new Uint8Array(coarse.all);
    for (const p of points) known[p] = 1;
    for (let round = 0; round < 4; round++) {
      const done = [];
      for (let p = 0; p < coarse.all; p++) {
        if (known[p]) continue;
        const i = p % nx, j = Math.floor(p / nx) % ny, k = Math.floor(p / (nx * ny)), beside = [];
        for (const [a, b, c] of SIDES) { const x = i + a, y = j + b, z = k + c, q = x + nx * (y + ny * z); if (x >= 0 && y >= 0 && z >= 0 && x < nx && y < ny && z < nz && known[q]) beside.push(q); }
        if (!beside.length) continue;
        for (let c = 0; c < 18; c++) light[p * 18 + c] = beside.reduce((s, q) => s + light[q * 18 + c], 0) / beside.length;
        done.push(p);
      }
      if (!done.length) break;
      for (const p of done) known[p] = 1;
    }
  }

  /** What lies beyond the walls takes the light of the nearest air inside, or the dark behind a wall would creep into its corners. */
  function inward({ n, step }, { lo: a, hi: b }, copy) {
    const first = a.map((v, k) => Math.max(0, Math.ceil((v - lo[k]) / step[k] - 0.48))), last = b.map((v, k) => Math.min(n[k] - 1, Math.floor((v - lo[k]) / step[k] - 0.52)));
    const into = (v, k) => Math.max(first[k], Math.min(last[k], v));
    for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) {
      const x = into(i, 0), y = into(j, 1), z = into(k, 2);
      if (x !== i || y !== j || z !== k) copy(x + n[0] * (y + n[1] * z), i + n[0] * (j + n[1] * k));
    }
  }

  return {
    blocks, fine, coarse, seen, light, at, full,
    /** @param {{parts:object[], lights:Array, inner?:{lo, hi}}} room  lights: at most RECTS with u, v, n and LAMPS with axis; see light.js. inner: the space between the walls */
    async work({ parts, lights: list, inner = null, pause = nothing }) {
      lights = list;
      await pour(parts, pause);
      await look(pause);
      await gather(pause);
      if (!inner) return;
      inward(fine, inner, (from, to) => { for (const map of seen) for (let c = 0; c < 4; c++) map[to * 4 + c] = map[from * 4 + c]; });
      inward(coarse, inner, (from, to) => { for (let c = 0; c < 18; c++) light[to * 18 + c] = light[from * 18 + c]; });
    },
  };
}

/** How much of its light a lamp sends in a direction: a window as a matt surface does, a lamp in its shade mostly down. */
export function profile(l, dx, dy, dz) {
  if (l.u) return Math.max(0, dx * l.n[0] + dy * l.n[1] + dz * l.n[2]);
  const t = Math.max(0, Math.min(1, (dx * l.axis[0] + dy * l.axis[1] + dz * l.axis[2] - l.outer) / (l.inner - l.outer)));
  return l.leak + (1 - l.leak) * t * t * (3 - 2 * t);
}
