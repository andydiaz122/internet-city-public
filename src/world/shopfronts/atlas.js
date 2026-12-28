// The one picture sheet behind every shop window: painted back walls and the small textures that goods are wrapped in.
// Only the places on the sheet are decided here, so geometry can be built (and tested) without a canvas.
import { BufferAttribute, BufferGeometry } from 'three/webgpu';

export const SHEET = { w: 4096, h: 2048 };

export const WALL = { w: 800, h: 424 }; // 6.4 x 3.4 m of back wall at 125 pixels per metre

export const WALLS = [
  'bakery', 'keys', 'laundry', 'law', 'stationery', 'phones', 'deli', 'optician', 'bar', 'tailor', 'books', 'gallery', 'workshop', 'records', 'empty',
  'parlour', 'maps', 'news', 'hall', 'toys',
];

const SMALL = {
  // name: [width, height] in pixels, packed from left to right under the walls
  plain: [24, 24],
  boards: [250, 250],
  chequer: [250, 250],
  machine: [250, 250],
  net: [250, 250],
  drape: [190, 250],
  blind: [190, 250],
  spines: [500, 120],
  spines2: [500, 120],
  tins: [500, 120],
  sleeves: [500, 120],
  crust: [160, 120],
  paper: [160, 120],
  wood: [250, 120],
  newspaper: [160, 210],
  box: [120, 120],
  phone: [90, 200],
  sheets: [120, 120],
  screen: [160, 120],
  rug: [250, 160],
  marble: [160, 120],
  papers: [680, 160], // five old pages side by side, for windows that are papered over
};

export const PAGES = 5;

export const REGIONS = {};

WALLS.forEach((name, i) => {
  REGIONS[name] = { x: (i % 5) * (WALL.w + 18) + 4, y: Math.floor(i / 5) * (WALL.h + 4) + 4, ...WALL };
});

{
  // Two shelves: tall pieces on one, flat ones on the other.
  const start = 4 * (WALL.h + 4) + 8, tall = Object.entries(SMALL).filter(([, s]) => s[1] > 160), flat = Object.entries(SMALL).filter(([, s]) => s[1] <= 160);
  let x = 6;
  for (const [name, [w, h]] of tall) {
    REGIONS[name] = { x, y: start, w, h };
    x += w + 6;
  }
  let low = x, y = start, row = 0;
  for (const [name, [w, h]] of flat) {
    if (low + w > SHEET.w - 6) {
      low = x;
      y += row + 6;
      row = 0;
    }
    REGIONS[name] = { x: low, y, w, h };
    low += w + 6;
    row = Math.max(row, h);
  }
}

const PAD = 1.5; // stay clear of the neighbours when the picture is minified

/** uv of a point s, t (0..1, from bottom left) in a region. */
export function uvOf(name, s, t) {
  const r = REGIONS[name];
  return [(r.x + PAD + s * (r.w - 2 * PAD)) / SHEET.w, 1 - (r.y + PAD + (1 - t) * (r.h - 2 * PAD)) / SHEET.h];
}

const wrapped = new WeakMap();

/** The same shape with its uv pointing at one region. `fit` maps metre uv (u, v) to 0..1 inside it; by default the middle is used,
 *  which is right for plain painted things. */
export function wrap(geometry, name = 'plain', fit = null, key = '') {
  if (!wrapped.has(geometry)) wrapped.set(geometry, new Map());
  const known = wrapped.get(geometry), id = name + key;
  if (fit && !key) throw new Error('wrap: a fitted region needs a key for the cache');
  if (!known.has(id)) {
    const g = new BufferGeometry(), old = geometry.attributes.uv, uv = new Float32Array(old.count * 2);
    for (let i = 0; i < old.count; i++)
      uv.set(fit ? uvOf(name, ...fit(old.getX(i), old.getY(i)).map((v) => Math.min(1, Math.max(0, v)))) : uvOf(name, 0.5, 0.5), i * 2);
    for (const k of Object.keys(geometry.attributes)) if (k !== 'uv') g.setAttribute(k, geometry.attributes[k]);
    g.setAttribute('uv', new BufferAttribute(uv, 2));
    g.setIndex(geometry.index);
    g.name = geometry.name;
    known.set(id, g);
  }
  return known.get(id);
}
