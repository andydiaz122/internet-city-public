// Thin things that lie on the ground without being part of it: brass, iron lids, litter.
import { BufferAttribute, BufferGeometry, Matrix4, Mesh } from 'three/webgpu';

export class Decals {
  constructor() { this.position = []; this.normal = []; this.uv = []; this.colour = []; this.index = []; }

  /** p = [a, height, b] in plan, n = [a, up, b] */
  vertex(p, n, u, v, amount = 1) {
    this.position.push(p[0], p[1], -p[2]); this.normal.push(n[0], n[1], -n[2]); this.uv.push(u, v); this.colour.push(255, 255, 255, Math.round(Math.max(0, Math.min(1, amount)) * 255));
    return this.position.length / 3 - 1;
  }

  /** A picture lying on the ground: centre (a, b), its up direction turned `angle` counter-clockwise from north. */
  lay(cell, a, b, width, height, { y = 0, angle = 0, heightAt = null } = {}) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const ids = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => {
      const p = (x * width) / 2, q = (z * height) / 2, pa = a + p * c - q * s, pb = b + p * s + q * c;
      return this.vertex([pa, heightAt ? heightAt(pa, pb) + y : y, pb], [0, 1, 0], x < 0 ? cell.u0 : cell.u1, z < 0 ? cell.v0 : cell.v1);
    });
    this.index.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
  }

  /** A round picture on a shallow dome, so its edge catches the light. */
  dome(cell, a, b, radius, { y = 0, rise = 0.0025, sides = 10 } = {}) {
    const u = (cell.u0 + cell.u1) / 2, v = (cell.v0 + cell.v1) / 2, top = this.vertex([a, y + rise, b], [0, 1, 0], u, v);
    const rim = Array.from({ length: sides }, (_, i) => { const w = (i / sides) * Math.PI * 2, c = Math.cos(w), s = Math.sin(w); return this.vertex([a + c * radius, y, b + s * radius], [c * 0.62, 0.78, s * 0.62], u + (c * (cell.u1 - cell.u0)) / 2, v + (s * (cell.v1 - cell.v0)) / 2); });
    rim.forEach((id, i) => this.index.push(top, id, rim[(i + 1) % sides]));
  }

  /** The same, bent round the origin: its middle at `angle` (0 = north, clockwise), upright for somebody in the centre,
   *  or with `outside` for somebody beyond the ring. */
  bend(cell, radius, angle, width, height, { heightAt, y = 0, steps = 24, outside = false }) {
    const span = width / radius, rows = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps, w = angle - span / 2 + span * u;
      rows.push([0, 1].map((k) => { const r = radius + (k - 0.5) * height, a = Math.sin(w) * r, b = Math.cos(w) * r; return this.vertex([a, heightAt(a, b) + y, b], [0, 1, 0], cell.u0 + (cell.u1 - cell.u0) * (outside ? 1 - u : u), (k === 1) !== outside ? cell.v1 : cell.v0); }));
    }
    for (let i = 0; i < steps; i++) this.index.push(rows[i][0], rows[i + 1][0], rows[i + 1][1], rows[i][0], rows[i + 1][1], rows[i][1]);
  }

  mesh(materials, material, matrix = new Matrix4(), renderOrder = 1) {
    if (!this.index.length) return null;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.normal), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('color', new BufferAttribute(new Uint8Array(this.colour), 4, true));
    g.setIndex(this.index);
    g.applyMatrix4(matrix);
    g.computeBoundingSphere();
    const mesh = new Mesh(g, materials.get(material));
    mesh.name = `ground:${material}`;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.renderOrder = renderOrder;
    return mesh;
  }
}
