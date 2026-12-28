// Links between things, painted on the pavement. A link is a word with a line under it; here the line does not stop at the
// end of the word but runs on, across the square and down the street, to the door the link leads to.
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, LinearMipmapLinearFilter, Mesh, MeshStandardNodeMaterial, Vector3 } from 'three/webgpu';
import { Discard, Fn, fwidth, mix, texture, uniform, uv, vec3 } from 'three/tsl';
import { LINK } from '../geometry/colour.js';
import { onStones } from './ground/laid.js';
import { GUTTER, KERB, ROAD, asphaltHeight, roadAt, sidewalkHeight, whereabouts } from './ground/layout.js';
import { oldPaint } from './ground/shaders/paint.js';

export const STEP = 0.3; // from one point of a painted line to the next
const WIDTH = 0.19;
const LIFT = 0.003; // leaves lie higher
const BED = 0.012; // the setts of the square lie so much lower than its cut stones
const SPAN = 3; // metres of paint in one piece: the road has waves
const EM = 0.74; // size of painted letters in metres
const STRETCH = 2.2; // painted words are drawn long, like on a road, because they are read at a shallow angle

/** Rounds the corners of a path so that it looks painted by a person walking backwards with a machine. */
export function rounded(points, radius = 1.6) {
  const line = [points[0].clone()];
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1], b = points[i], c = points[i + 1];
    const ab = b.clone().sub(a), bc = c.clone().sub(b), r = Math.min(radius, ab.length() / 2, bc.length() / 2);
    const from = b.clone().addScaledVector(ab.normalize(), -r), to = b.clone().addScaledVector(bc.normalize(), r);
    for (let k = 0; k <= 6; k++) { const t = k / 6; line.push(from.clone().lerp(b, t).lerp(b.clone().lerp(to, t), t)); }
  }
  line.push(points.at(-1).clone());
  return line;
}

export function evenly(points, step = STEP) {
  const out = [points[0].clone()];
  let left = step;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], d = a.distanceTo(b);
    let at = left;
    for (; at < d; at += step) out.push(a.clone().lerp(b, at / d));
    left = at - d;
  }
  out.push(points.at(-1).clone());
  return out;
}

/** The line somebody points at, or null: by its paint, or by a word that stands on it.
 *  @param {{points:Vector3[], painted?:Vector3[], words?:{at:Vector3, right:Vector3, up:Vector3, width:number, height:number}[]}[]} lines */
export function nearestLine(lines, x, z, within = 0.16) {
  let best = null, least = within;
  for (const line of lines) {
    for (const { at, right, up, width, height } of line.words || []) {
      const u = (x - at.x) * right.x + (z - at.z) * right.z, v = (x - at.x) * up.x + (z - at.z) * up.z;
      if (u > 0 && u < width && v > 0 && v < height) return line;
    }
    const points = line.painted || line.points;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      if (Math.abs(a.x - x) > 1 || Math.abs(a.z - z) > 1) continue;
      const dx = b.x - a.x, dz = b.z - a.z, k = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      const d = Math.hypot(x - a.x - k * dx, z - a.z - k * dz);
      if (d < least) { least = d; best = line; }
    }
  }
  return best;
}

/** Flat pieces of paint, cut wherever the ground below them is: along the joints of the stones, and at the kerb, whose face they
 *  climb. A corner is { x, z, uv: [u, v], more: numbers for `names`, and where it does not lie on the ground y and normal }. */
export function flatPaint(ways, names = []) {
  const position = [], normal = [], uvs = [], more = names.map(() => []), index = [];
  function corner(x, y, z, [nx, ny, nz], values) {
    position.push(x, y, z); normal.push(nx, ny, nz); uvs.push(values[0], values[1]);
    more.forEach((list, i) => list.push(values[2 + i]));
    return position.length / 3 - 1;
  }
  const UP = [0, 1, 0], put = (c) => corner(c.x, c.y ?? paved(c.x, c.z) + LIFT, c.z, c.normal || UP, [...c.uv, ...c.more]);
  /** The height of the ground itself: for feet the step up a kerb is spread over its width, and the waves of the road do not count. */
  function paved(x, z) {
    const { arm, s, t } = whereabouts(x, z), out = Math.abs(t) - ROAD;
    if (arm === 'square' || out > KERB + 0.1) return ways.height(x, z) - (arm === 'square' && Math.hypot(x, z) > 10.47 ? BED : 0);
    return out > 0.012 ? sidewalkHeight(t, s) : out < -GUTTER ? asphaltHeight(t, s, arm) : roadAt(t, s, arm);
  }
  /** Four corners: left and right where it begins, left and right where it ends. */
  function piece(corners) {
    const flat = corners.map((c) => [c.x, c.z, ...c.uv, ...c.more]), lies = corners.every((c) => c.y === undefined);
    const cut = lies ? [[0, 1, 2], [1, 3, 2]].map((three) => onStones(three.map((i) => flat[i]))) : [], share = lies ? (cut[0].share + cut[1].share) / 2 : 0;
    // On the square the bed of setts runs through below the stones, so what no stone takes lies there.
    if (share < 0.5 || (share < 0.97 && whereabouts(corners[0].x, corners[0].z).arm === 'square')) { const [a, b, c, d] = corners.map(put); index.push(a, b, c, b, d, c); }
    for (const { corners: three, height } of share < 0.02 ? [] : cut.flatMap((c) => c.pieces)) for (const [x, z, ...values] of three) index.push(corner(x, height(x, z) + LIFT, z, UP, values));
  }
  return {
    get size() { return position.length / 3; },
    piece,
    /** A stripe along a path.  @param {{x:number, z:number, u:number, more:number[]}[]} path */
    stripe(path, width) {
      const sides = overKerbs(path, paved).map((p, i, all) => {
        const next = all.slice(i + 1).find((q) => q.x !== p.x || q.z !== p.z), last = all.slice(0, i).reverse().find((q) => q.x !== p.x || q.z !== p.z), a = last || p, b = next || p, l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        return [-1, 1].map((side) => ({ ...p, x: p.x - ((b.z - a.z) / l) * side * (width / 2), z: p.z + ((b.x - a.x) / l) * side * (width / 2), uv: [p.u, (side + 1) / 2] }));
      });
      for (let i = 1; i < sides.length; i++) piece([...sides[i - 1], ...sides[i]]);
    },
    mesh(material, name, order) {
      const geometry = new BufferGeometry(), set = (key, values, n) => geometry.setAttribute(key, new BufferAttribute(Float32Array.from(values), n));
      set('position', position, 3); set('normal', normal, 3); set('uv', uvs, 2);
      names.forEach((key, i) => set(key, more[i], 1));
      geometry.setIndex(index);
      return Object.assign(new Mesh(geometry, material), { name, receiveShadow: true, renderOrder: order });
    },
  };
}

/** The same path with the points it needs to follow the waves of the road and to go up or down a kerb: the foot of the stone, its
 *  worn edge, and where the flags begin. */
function overKerbs(path, paved) {
  const out = [path[0]], between = (p, q, k) => { const mid = (u, v) => u + (v - u) * k; return { x: mid(p.x, q.x), z: mid(p.z, q.z), u: mid(p.u, q.u), more: p.more.map((v, n) => mid(v, q.more[n])) }; };
  for (let i = 1; i < path.length; i++) {
    const p = path[i - 1], q = path[i], spans = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / SPAN), from = whereabouts(p.x, p.z), to = whereabouts(q.x, q.z), a = Math.abs(from.t), b = Math.abs(to.t);
    if (from.arm !== 'square' && from.arm === to.arm && Math.sign(from.t) === Math.sign(to.t) && (a - ROAD) * (b - ROAD) < 0) {
      const at = (t) => between(p, q, Math.max(0, Math.min(1, (t - a) / (b - a))));
      const [foot, face, edge, flags] = [-0.004, 0.004, 0.036, KERB].map((d) => at(ROAD + d)), low = paved(foot.x, foot.z) + LIFT, high = paved(edge.x, edge.z) + LIFT;
      const away = Math.hypot(edge.x - foot.x, edge.z - foot.z) || 1, normal = [(foot.x - edge.x) / away, 0, (foot.z - edge.z) / away];
      const climb = [{ ...foot, y: low }, { ...foot, y: low, normal }, { ...face, y: Math.max(low, high - 0.038), normal }, { ...edge, y: high, normal }, { ...edge, y: high }, { ...flags, y: high }];
      out.push(...(b > a ? climb : climb.reverse()));
    } else for (let k = 1; k < spans; k++) out.push(between(p, q, k / spans));
    out.push(q);
  }
  return out;
}

/** The edge of painted letters: soft where the picture of them is enlarged would look like a photograph out of focus. */
export const letters = (map, wide, ragged) => { const at = uv(), ink = texture(map, at).r.toVar(), near = fwidth(at.x).mul(wide).oneMinus().clamp(0, 1); return mix(ink, ink.add(ragged.mul(9)).sub(0.5).mul(3.2).add(0.5).clamp(0, 1), near); };

/** The word as white letters on black, and how wide it is in letter heights. */
function drawWord(text) {
  const size = 128, canvas = document.createElement('canvas'), g = canvas.getContext('2d');
  const font = `${size}px "Times New Roman", Times, serif`;
  g.font = font;
  const wide = g.measureText(text).width / size, tall = 1.16;
  canvas.width = Math.ceil(wide * size) + 8;
  canvas.height = Math.ceil(tall * size);
  g.fillStyle = '#000'; g.fillRect(0, 0, canvas.width, canvas.height);
  Object.assign(g, { font, fillStyle: '#fff', strokeStyle: '#fff', lineWidth: size * 0.035, lineJoin: 'round' });
  g.fillText(text, 4, size * 0.86);
  g.strokeText(text, 4, size * 0.86); // thin strokes would vanish at a distance
  const map = new CanvasTexture(canvas);
  map.minFilter = LinearMipmapLinearFilter;
  map.anisotropy = 16;
  return { map, wide: canvas.width / size, tall };
}

export function createLines({ scene, ways, materials }) {
  const lines = new Set();

  function paint(colour, seconds) {
    const c = new Color(colour), painted = uniform(0), old = oldPaint(materials.kit, { colour: vec3(c.r, c.g, c.b) });
    const make = (cover, at) => {
      const material = new MeshStandardNodeMaterial({ roughness: 0.75, transparent: true, depthWrite: false });
      material.colorNode = old.colour;
      material.opacityNode = Fn(() => { Discard(at.greaterThan(painted)); return cover(old.ragged).mul(old.cover); })();
      material.polygonOffset = true; material.polygonOffsetFactor = -3; material.polygonOffsetUnits = -3;
      return material;
    };
    return { painted, seconds, make };
  }

  /** Paints the way from `from` to `to`. With `text` the line starts as the underline of that word, written for somebody looking north.
   *  `on`: a line that lies there already and leads to `to` (web.js); the new one goes to its beginning and then lies on top of it.
   *  `thing`: what stands at its end (app/things.js), for whoever clicks on it.
   *  @returns {null|{points:Vector3[], length:number, remove():void}} */
  function draw(from, to, { seconds = 2.6, colour = LINK, text = '', on = null, thing = null } = {}) {
    const word = text && drawWord(text), start = from.clone(), lead = [];
    if (word) { lead.push(from.clone()); start.x += word.wide * EM + 0.5; }
    const way = on ? [...(ways.path(start, on[0]) || [start]), ...on] : ways.path(start, to);
    if (!way || way.length < 2) { word?.map.dispose(); return null; }
    const points = evenly(rounded([...lead, ...way].map((p) => new Vector3(p.x, 0, p.z))));
    const n = points.length, { painted, make } = paint(colour, seconds), at = uv(), stripe = flatPaint(ways);
    stripe.stripe(points.map((p, i) => ({ x: p.x, z: p.z, u: i * STEP, more: [] })), WIDTH);
    const edge = (ragged) => { const aside = at.y.sub(0.5).abs().mul(WIDTH), pixel = fwidth(aside).max(1e-4); return aside.add(ragged).sub(WIDTH / 2 - 0.012).negate().div(pixel).add(0.5).clamp(0, 1); };
    const meshes = [stripe.mesh(make(edge, at.x), 'link-line', 2)];
    if (word) {
      const w = word.wide * EM, d = word.tall * EM * STRETCH, bottom = from.z - WIDTH * 0.1 + 0.14 * EM * STRETCH, sheet = flatPaint(ways);
      sheet.piece([[0, 0], [1, 0], [0, 1], [1, 1]].map(([u, v]) => ({ x: from.x + u * w, z: bottom - v * d, uv: [u, v], more: [] })));
      meshes.push(sheet.mesh(make((ragged) => letters(word.map, word.map.image.width, ragged), at.x.mul(w)), 'link-line', 2));
    }
    scene.add(...meshes);
    const line = {
      points, length: (n - 1) * STEP, seconds, painted, thing,
      words: word ? [{ at: from.clone(), right: new Vector3(1, 0, 0), up: new Vector3(0, 0, -1), width: word.wide * EM, height: EM * STRETCH }] : [],
      remove() { lines.delete(line); word?.map.dispose(); for (const m of meshes) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } },
    };
    lines.add(line);
    return line;
  }

  return {
    draw,
    /** @returns what stands at the end of the line painted here, or null */
    at: (x, z) => nearestLine([...lines].filter((l) => l.thing), x, z, WIDTH)?.thing || null,
    clear() { for (const line of [...lines]) line.remove(); },
    update(dt) { for (const l of lines) if (l.painted.value < l.length + 1) l.painted.value += (dt * (l.length + 1)) / l.seconds; },
  };
}
