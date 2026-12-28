// What the things of the rooms are made of: soft shapes, bent tubes, sheets of paper, colours. Metres.
import { BufferAttribute, BufferGeometry, Vector3 } from 'three/webgpu';
import { linear } from '../../../geometry/colour.js';
import { tube } from '../../../geometry/shapes.js';
import { once } from '../../../world/shopfronts/kit.js';

export { linear };
export { lathe, once, post, rod, slab } from '../../../world/shopfronts/kit.js';

/** The same shape with a finer grain: the pictures of the surfaces are made for a street, a table is seen from half a metre. */
export function fine(geometry, times = 1.9) {
  const own = geometry.clone(), { array } = own.attributes.uv;
  for (let i = 0; i < array.length; i++) array[i] *= times;
  return own;
}
/** Lighter or darker as a whole: one factor for all three, for with three it changes its hue as well. */
export const toned = (tint, k) => tint.map((v) => v * k);
export const shade = (hex, k) => toned(linear(hex), k);
export const INK = linear('#26282b'), CHROME = [0.78, 0.79, 0.8], BRASS = [0.82, 0.62, 0.3], PAPER = linear('#f3efe4'), WHITE = linear('#eeece5'), IVORY = linear('#e6dfcd'), LEAF = linear('#5d7f3f');

/** Rounds the corners of a line of points. */
export function bend(points, radius, steps = 5) {
  const p = points.map((q) => new Vector3(...q)), out = [p[0]];
  for (let i = 1; i < p.length - 1; i++) {
    const a = p[i - 1].clone().sub(p[i]), b = p[i + 1].clone().sub(p[i]), r = Math.min(radius, a.length() * 0.48, b.length() * 0.48), from = p[i].clone().add(a.setLength(r)), to = p[i].clone().add(b.setLength(r));
    for (let s = 0; s <= steps; s++) { const t = s / steps; out.push(from.clone().multiplyScalar((1 - t) ** 2).addScaledVector(p[i], 2 * t * (1 - t)).addScaledVector(to, t * t)); }
  }
  out.push(p.at(-1));
  return out;
}

/** A tube through points whose corners are bent and not broken. */
export const bent = (name, points, radius, { corner = 0.05, sides = 8, steps = 5, closed = false } = {}) =>
  once('bent', [name, radius, corner, sides, points], () => tube(bend(points, corner, steps), radius, { sides, closed }));

/** A box with round edges that may swell: cushions, handsets, loaves. Middle at the origin.
 *  @param {{round?:number, puff?:number, fine?:number, squash?:(p:number[])=>void}} o  puff: how much the top and the bottom swell, as a share of the height; squash: moves each point */
export function soft(w, h, d, { round = Math.min(w, h, d) * 0.45, puff = 0, fine = 3, squash = null } = {}) {
  const half = [w / 2, h / 2, d / 2], r = Math.min(round, ...half), P = [], N = [], U = [], I = [];
  const line = (a) => { const e = Array.from({ length: fine }, (_, i) => (r * i) / fine); return [...e.map((v) => -a + v), -a + r, ...(a - r > 0.012 ? [(-a + r) / 2, 0, (a - r) / 2] : []), a - r, ...e.reverse().map((v) => a - v)].filter((v, i, all) => i === 0 || v - all[i - 1] > 1e-6); };
  for (const [u, v, n, s] of [[0, 1, 2, 1], [0, 1, 2, -1], [2, 1, 0, 1], [2, 1, 0, -1], [0, 2, 1, 1], [0, 2, 1, -1]]) {
    const A = line(half[u]), B = line(half[v]), first = P.length / 3;
    for (const b of B) for (const a of A) {
      const q = [0, 0, 0]; q[u] = a; q[v] = b; q[n] = s * half[n];
      const c = q.map((x, k) => Math.max(-(half[k] - r), Math.min(half[k] - r, x))), out = q.map((x, k) => x - c[k]), l = Math.hypot(...out) || 1, dir = out.map((x) => x / l), p = c.map((x, k) => x + dir[k] * r);
      if (puff) { const g = Math.max(0, 1 - (p[0] / half[0]) ** 2) * Math.max(0, 1 - (p[2] / half[2]) ** 2), y = p[1]; p[1] = y * (1 + puff * g); dir[0] += (2 * puff * p[0] * Math.abs(y)) / half[0] ** 2 * Math.abs(dir[1]); dir[2] += (2 * puff * p[2] * Math.abs(y)) / half[2] ** 2 * Math.abs(dir[1]); }
      if (squash) squash(p, dir);
      const k = Math.hypot(...dir) || 1;
      P.push(...p); N.push(...dir.map((x) => x / k)); U.push(q[u] + (n === 0 ? 0 : 0), q[v]);
    }
    const nu = A.length, flip = (n === 2 && s > 0) || (n === 0 && s < 0) || (n === 1 && s < 0);
    for (let j = 0; j < B.length - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = first + j * nu + i, b = a + 1, c = b + nu, e = a + nu; if (flip) I.push(a, b, c, a, c, e); else I.push(a, c, b, a, e, c); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2));
  g.setIndex(I);
  return g;
}
export const cushion = (w, h, d, o = {}) => once('cushion', [w, h, d, o.round ?? -1, o.puff ?? 0, o.fine ?? 3], () => soft(w, h, d, o));

/** A sheet that is not flat: rows of points [x, y, z] of equal length, seen from the side to which they turn counter-clockwise. Both sides show. */
export function sheet(rows, { uv = null, back = true } = {}) {
  const n = rows[0].length, P = [], N = [], U = [], I = [], a = new Vector3(), b = new Vector3();
  const at = (j, i) => rows[Math.max(0, Math.min(rows.length - 1, j))][Math.max(0, Math.min(n - 1, i))];
  for (const s of back ? [1, -1] : [1]) for (let j = 0; j < rows.length; j++) for (let i = 0; i < n; i++) {
    a.set(...at(j, i + 1)).sub(b.set(...at(j, i - 1))); const e = new Vector3(...at(j + 1, i)).sub(b.set(...at(j - 1, i))); a.cross(e).normalize().multiplyScalar(s);
    P.push(...rows[j][i]); N.push(a.x, a.y, a.z); U.push(...(uv ? uv(j, i) : [rows[j][i][0], rows[j][i][1] + rows[j][i][2]]));
  }
  const all = rows.length * n;
  for (const s of back ? [0, 1] : [0]) for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n - 1; i++) { const k = s * all + j * n + i; if (s) I.push(k, k + n + 1, k + 1, k, k + n, k + n + 1); else I.push(k, k + 1, k + n + 1, k, k + n + 1, k + n); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2));
  g.setIndex(I);
  return g;
}

/** Lines of somebody's handwriting, as a hand moves: no letters one could read, and it looks like words. x, y, wide in cm. */
export function scrawl(g, r, x, y, wide, { size = 0.32, colour = '#2b3f7a', width = 0.035, slope = -0.02 } = {}) {
  g.save(); g.strokeStyle = colour; g.lineWidth = width; g.lineCap = g.lineJoin = 'round'; g.beginPath();
  for (let at = x; at < x + wide;) {
    const word = r.range(0.5, 1.7), end = Math.min(x + wide, at + word);
    g.moveTo(at, y + (at - x) * slope);
    for (; at < end; at += size * r.range(0.22, 0.4)) { const up = r.chance(0.22) ? size * 1.5 : r.chance(0.16) ? -size * 0.7 : size * r.range(0.35, 0.8), base = y + (at - x) * slope; g.quadraticCurveTo(at + size * 0.06, base - up, at + size * 0.2, base + size * r.range(-0.05, 0.1)); }
    at += size * 0.8;
  }
  g.stroke(); g.restore();
}

/** Lines that look like print from where one sits. */
export function textLines(g, r, x, y, wide, lines, { step = 0.42, colour = '#3a3a3c', height = 0.17, last = 0.6 } = {}) {
  g.fillStyle = colour;
  for (let i = 0; i < lines; i++) {
    const end = i === lines - 1 ? wide * last : wide * r.range(0.93, 1);
    for (let at = 0; at < end;) { const word = Math.min(end - at, r.range(0.3, 1.35)); g.globalAlpha = r.range(0.62, 0.86); g.fillRect(x + at, y + i * step - height / 2, word, height); at += word + 0.16; }
  }
  g.globalAlpha = 1;
}

/** Breaks what somebody has written into lines that fit, for the font that is set; what is too long for the paper ends in dots.
 *  A word that is wider than the paper is broken anywhere, so is a script that has no spaces.
 *  @param g  a canvas context, only `measureText` is used  @returns {string[]} at most `most` lines */
export function written(g, text, wide, most) {
  const fits = (line) => g.measureText(line).width <= wide, out = [];
  for (const part of String(text ?? '').split('\n')) {
    let line = '';
    for (let word of part.split(/\s+/)) {
      if (line && !fits(`${line} ${word}`)) { out.push(line); line = ''; }
      while (word && !fits(line ? `${line} ${word}` : word)) {
        const letters = [...word]; let n = letters.length - 1;
        while (n > 1 && !fits(letters.slice(0, n).join(''))) n--;
        if (n < 1) break; // one letter that is wider than the paper stays as it is
        out.push(letters.slice(0, n).join('')); word = letters.slice(n).join('');
      }
      line = line ? `${line} ${word}` : word;
    }
    out.push(line);
  }
  if (out.length <= most) return out;
  let last = out[most - 1];
  while (last && !fits(`${last} …`)) last = [...last].slice(0, -1).join('');
  return [...out.slice(0, most - 1), `${last} …`];
}
