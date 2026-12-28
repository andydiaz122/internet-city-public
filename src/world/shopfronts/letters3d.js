// Raised letters. A browser will not hand out the outlines of its fonts, so the word is drawn once, its edge is traced at
// sub-pixel precision and the shape is given thickness. Real edges throw real shadows, which paint cannot.
import { BufferAttribute, BufferGeometry } from 'three/webgpu';
import { box, tube } from '../../geometry/shapes.js';
import { once, sawn } from './kit.js';
import { FACES } from './lettering.js';

const PX = 72; // pixels for the letter height while tracing

/** Closed outlines of everything darker than half in an alpha picture (marching squares). */
function trace(alpha, w, h) {
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : alpha[y * w + x]);
  const links = new Map(), half = 127.5, id = (p) => p[0].toFixed(3) + ',' + p[1].toFixed(3);
  const mix = (a, b) => (half - a) / (b - a);
  for (let y = -1; y < h; y++)
    for (let x = -1; x < w; x++) {
      const a = at(x, y), b = at(x + 1, y), c = at(x + 1, y + 1), d = at(x, y + 1);
      const code = (a > half ? 8 : 0) | (b > half ? 4 : 0) | (c > half ? 2 : 0) | (d > half ? 1 : 0);
      if (code === 0 || code === 15) continue;
      const top = () => [x + mix(a, b), y], right = () => [x + 1, y + mix(b, c)], bottom = () => [x + mix(d, c), y + 1], left = () => [x, y + mix(a, d)];
      const segments = {
        1: [[left, bottom]],
        2: [[bottom, right]],
        3: [[left, right]],
        4: [[right, top]],
        5: [[left, top], [right, bottom]],
        6: [[bottom, top]],
        7: [[left, top]],
        8: [[top, left]],
        9: [[top, bottom]],
        10: [[top, right], [bottom, left]],
        11: [[top, right]],
        12: [[right, left]],
        13: [[right, bottom]],
        14: [[bottom, left]],
      }[code];
      for (const [from, to] of segments) {
        const p = from(), q = to();
        links.set(id(p), { p, next: id(q) });
      }
    }
  const rings = [];
  while (links.size) {
    const [first] = links.keys(), ring = [];
    for (let k = first; links.has(k); ) {
      const { p, next } = links.get(k);
      links.delete(k);
      ring.push(p);
      k = next;
    }
    if (ring.length > 8) rings.push(ring);
  }
  return rings;
}

/** Drop points that lie within `slack` of the line between their neighbours (Douglas-Peucker on a closed ring). */
function simplify(ring, slack) {
  const far = (list, a, b) => {
    const [ax, ay] = list[a], [bx, by] = list[b], dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1;
    let best = 0, where = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((list[i][0] - ax) * dy - (list[i][1] - ay) * dx) / l;
      if (d > best) {
        best = d;
        where = i;
      }
    }
    return best > slack ? [...far(list, a, where), where, ...far(list, where, b)] : [];
  };
  let opposite = 0, d = 0;
  ring.forEach((p, i) => {
    const q = Math.hypot(p[0] - ring[0][0], p[1] - ring[0][1]);
    if (q > d) {
      d = q;
      opposite = i;
    }
  });
  const open = [...ring, ring[0]];
  return [0, ...far(open, 0, opposite), opposite, ...far(open, opposite, ring.length)].map((i) => ring[i]);
}

const area = (ring) =>
  ring.reduce((s, p, i) => {
    const q = ring[(i + 1) % ring.length];
    return s + p[0] * q[1] - q[0] * p[1];
  }, 0) / 2;

const inside = ([x, y], ring) =>
  ring.reduce((odd, p, i) => {
    const q = ring[(i + 1) % ring.length];
    return p[1] > y !== q[1] > y && x < ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]) + p[0] ? !odd : odd;
  }, false);

/** Outlines of a word in metres, its middle at the origin: [{ring, holes}], or null where there is no canvas to draw on. */
const outlines = (text, { face, height, spacing, maxWidth, slack }) =>
  once('outlines', [text, face, height, spacing, maxWidth, slack], () => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas'), g = canvas.getContext('2d', { willReadFrequently: true });
    const font = (FACES[face] || FACES.gill).replace('{}', String(PX));
    const setup = () => {
      g.font = font;
      g.letterSpacing = `${spacing * PX}px`;
      g.textBaseline = 'alphabetic';
      g.textAlign = 'left';
      g.fillStyle = '#000';
    };
    const line = Math.round(PX * 1.25);
    setup();
    canvas.width = Math.ceil(g.measureText(text).width + 24);
    canvas.height = Math.ceil(PX * 1.8);
    setup();
    g.fillText(text, 8, line);
    const { data } = g.getImageData(0, 0, canvas.width, canvas.height), alpha = new Uint8ClampedArray(canvas.width * canvas.height);
    for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3];
    const rings = trace(alpha, canvas.width, canvas.height).map((r) => simplify(r, slack)).filter((r) => r.length > 2);
    const xs = rings.flat().map((p) => p[0]), ys = rings.flat().map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs);
    const k = Math.min(height / PX, maxWidth / (x1 - x0)), cx = (x0 + x1) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const placed = rings.map((r) => r.map(([x, y]) => [(x - cx) * k, (cy - y) * k])).sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
    const letters = [];
    for (const ring of placed) {
      const depthOf = placed.filter((o) => o !== ring && Math.abs(area(o)) > Math.abs(area(ring)) && inside(ring[0], o)).length;
      if (depthOf % 2 === 0) letters.push({ ring, holes: [] });
      else
        letters.filter((s) => inside(ring[0], s.ring)).at(-1)?.holes.push(ring);
    }
    return { letters, width: (x1 - x0) * k, em: PX * k, base: (cy - line) * k };
  });

/** A plain block of about the right size, for tests without a browser. */
const standIn = (text, height, maxWidth, depth) => {
  const width = Math.min(maxWidth, text.length * height * 0.55);
  return { geometry: box(width, height * 0.7, depth).translate(0, 0, depth / 2), width, em: height, base: -height * 0.35 };
};

/** The word in solid letters for a type size of `height` metres (capitals are about 0.7 of it), its middle at the origin, back at z = 0.
 *  @returns {{geometry: BufferGeometry, width: number, em: number, base: number}} em: the type size it got; base: where its line lies */
export function raisedWord(text, { face = 'gill', height = 0.3, depth = 0.04, spacing = 0.06, maxWidth = 99 } = {}) {
  return once('word', [text, face, height, depth, spacing, maxWidth], () => {
    const long = text.length > 14; // many small letters: nobody will count their corners
    const word = outlines(text, { face, height, spacing, maxWidth, slack: long ? 0.6 : 0.32 });
    if (!word) return standIn(text, height, maxWidth, depth);
    return {
      geometry: join(
        word.letters.map((l) => sawn(l.ring, depth, { holes: l.holes, back: false, chamfer: long ? 0 : Math.min(0.006, height * 0.018) })),
      ).translate(0, 0, depth / 2),
      width: word.width,
      em: word.em,
      base: word.base,
    };
  });
}

/** The same word bent from glass tube along the edge of its letters. */
export function neonWord(text, { face = 'futura', height = 0.4, radius = 0.009, spacing = 0.12, maxWidth = 99 } = {}) {
  return once('neon', [text, face, height, radius, spacing, maxWidth], () => {
    const word = outlines(text, { face, height, spacing, maxWidth, slack: 0.7 });
    if (!word) return standIn(text, height, maxWidth, radius * 2);
    const tubes = word.letters.flatMap((l) => [l.ring, ...l.holes])
      .map((ring) => tube(ring.map(([x, y]) => [x, y, 0]), radius * 1.12, { sides: 3, closed: true }),
      );
    return { geometry: join(tubes), width: word.width, em: word.em, base: word.base };
  });
}

/** Several shapes as one, so a word is one part. */
export function join(list) {
  const out = new BufferGeometry(), index = [];
  let base = 0;
  for (const g of list) {
    for (const i of g.index.array) index.push(i + base);
    base += g.attributes.position.count;
  }
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const all = new Float32Array(base * size);
    let at = 0;
    for (const g of list) {
      all.set(g.attributes[name].array, at);
      at += g.attributes[name].array.length;
    }
    out.setAttribute(name, new BufferAttribute(all, size));
  }
  out.setIndex(index);
  return out;
}
