// What stands behind the glass of a shop: its room, a deck of goods under every window, or curtains and boards where nobody trades.
import { linear, mixTint, scaleTint } from '../../geometry/colour.js';
import { random } from '../../geometry/random.js';
import { PAGES } from './atlas.js';
import { letterPile, notice } from './fixtures.js';
import { GOODS } from './goods.js';
import { fillMiddle } from './goods/middle.js';
import { once, post, Shape, slab } from './kit.js';
import { DESIGNS, TOP } from './layout.js';
import { card, lit, room } from './room.js';

const TILED = ['laundry', 'deli', 'bakery', 'bar'];

const LAMP = [1, 0.88, 0.66];

/** The front wall seen from indoors. Only at a corner can one look into a room by one window and out by another, and there the
 *  piers and the wall around the glass need a back. from..to: the stretch of the front that belongs to the room. */
function innerFace(s, { from, to, ceiling, light }) {
  const { b, L, look } = s, m = DESIGNS[L.design], z = ['stone', 'landmark'].includes(L.design) ? -0.3 : -0.61;
  const low = L.bands.sill - m.frame, high = L.bands.top + m.frame, parts = L.piers.map((p) => [p.x - p.w / 2, p.x + p.w / 2, 0, ceiling]);
  for (const { kind, x, w } of L.bays) {
    const a = x - w / 2, c = x + w / 2;
    if (kind === 'page') parts.push([a, c, 0, ceiling]);
    else if (kind === 'window') parts.push([a, c, 0, low], [a, c, high, ceiling]);
    else parts.push([a, c, high, ceiling]);
  }
  const shown = parts.map(([a, c, y0, y1]) => [Math.max(a, from), Math.min(c, to), y0, y1]).filter(([a, c, y0, y1]) => c - a > 0.01 && y1 - y0 > 0.005);
  const back = once('inner-face', shown.flat(), () => {
    const m = new Shape();
    for (const [a, c, y0, y1] of shown) m.quad([c, y0, 0], [a, y0, 0], [a, y1, 0], [c, y1, 0], [0, 0, -1], [c, y0], [a, y0], [a, y1], [c, y1]);
    return m.build();
  });
  lit(b, back, { z, tint: mixTint([0.8, 0.74, 0.62], linear(look.paint), 0.2), light: light * 0.4, day: 0.12, rough: 0.9 });
}

/** One lit room behind the whole front, with a deck of goods behind every window. seen: the stretch of its front wall that somebody
 *  can see from behind, at a corner. */
export function roomBehind(s, { open = null, depth = s.side ? 2.6 : 3, seen = null } = {}) {
  const { b, ctx, L, look } = s, m = DESIGNS[L.design], z = -m.pane - 0.05, half = L.length / 2, [picture, light, shade] = look.room;
  const inner = (side) => half - (s.spec[side] < TOP && !s.side ? 0.27 : 0.16); // inside the outer wall where there is no neighbour
  const x0 = s.from ?? -inner('left'), x1 = s.to ?? inner('right'), arched = L.design === 'arch' ? 0.52 : 0.1;
  const ceiling = Math.max(3.55, L.bands.top + arched), lamps = Math.max(1, Math.round((x1 - x0) / 2.6));
  room(b, {
    x0,
    x1,
    z,
    depth,
    picture,
    light,
    ceiling,
    open,
    lamps,
    bare: shade === 'none',
    shade: shade === 'none' ? 'dome' : shade,
    ground: TILED.includes(picture) ? 'chequer' : 'boards',
    lampTint: linear(look.paint),
  });
  // The ceiling hangs lower than the beam over the glass; its edge closes the gap between them.
  card(b, 'plain', L.length - 0.1, TOP - 0.03 - ceiling, { y: ceiling, z, tint: [0.7, 0.64, 0.54], light: light * 0.35, day: 0.2 });
  if (seen) innerFace(s, { from: seen[0], to: seen[1], ceiling, light });
  for (const bay of L.bays) {
    if (bay.kind !== 'window') continue;
    const y = L.bands.sill - 0.01, w = bay.w - 0.02, spots = Math.max(1, Math.round(bay.w / 1.1));
    lit(b, slab(w, 0.04, 0.95), {
      x: bay.x,
      y: y - 0.02,
      z: z - 0.475,
      picture: 'wood',
      light: light * 0.62,
      rough: 0.35,
      tint: mixTint([1, 1, 1], linear(look.paint), 0.25),
    });
    lit(b, slab(w, 0.5, 0.025), { x: bay.x, y: y - 0.256, z: z - 0.95, picture: 'wood', light: light * 0.4 });
    for (let i = 0; i < spots; i++)
      lit(b, post(0.09, 0.05, 0.09), { x: bay.x - bay.w / 2 + (bay.w * (i + 0.5)) / spots, y: L.bands.top - 0.045, z: z - 0.18, tint: LAMP, glow: 3 });
    if (look.closed) {
      closed(s, bay, look.closed, z);
      continue;
    }
    const edges = { x0: bay.x - bay.w / 2 + 0.05, x1: bay.x + bay.w / 2 - 0.05 };
    GOODS[look.goods]?.({ b, ctx, r: s.r, side: s.side, ...edges, y, z: z - 0.05, d: 0.86 });
    fillMiddle({ b, r: random(`${s.spec.seed}-middle${bay.x}`), ...edges, z0: z - 1.3, z1: z - Math.min(2.2, depth - 0.4), ceiling }, picture);
  }
}

const TORN = [[0, 0], [1, 0], [1, 0.68], [0.95, 0.73], [0.9, 0.84], [0.8, 0.86], [0.74, 0.95], [0.66, 1], [0, 1]]; // s, t of a page that has lost a corner

const pageShape = (i, torn) =>
  once('old-page', [i, torn ? 1 : 0], () => {
    const m = new Shape(), at = torn ? TORN : [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (const [s, t] of at) m.vertex([s - 0.5, t, 0], [0, 0, 1], [(i + 0.012 + s * 0.976) / PAGES, t]);
    for (let k = 1; k < at.length - 1; k++) m.index.push(0, k, k + 1);
    return m.build();
  });

/** Old newspapers taped to the inside of the glass by somebody who had a whole evening for it: rows that drift, pages that overlap, some
 *  of them upside down, two with a corner gone, and one that has come down altogether. */
function papered(b, r, { x0, w, y0, h, z }) {
  const pages = [], rows = Math.max(2, Math.round(h / 0.46)), tall = h / rows;
  for (let k = 0; k < rows; k++)
    for (let x = x0 - r.range(0, 0.18), i = r.int(0, PAGES - 1); x < x0 + w - 0.08; i += r.int(1, PAGES - 1)) {
      const wide = Math.min(r.range(0.4, 0.52), x0 + w + 0.03 - x);
      pages.push({ i: i % PAGES, x: x + wide / 2, y: y0 + k * tall + r.range(-0.03, 0.02), w: wide, h: tall + r.range(0.05, 0.1), k });
      x += wide - r.range(0.03, 0.1);
    }
  const inner = pages.filter((p) => p.k > 0 && p.k < rows - 1 && p.x > x0 + 0.4 && p.x < x0 + w - 0.4), gone = r.pick(inner.length ? inner : pages), torn = new Set([r.pick(pages), r.pick(pages)]);
  pages.forEach((p, n) => {
    if (p === gone) return;
    const over = r.chance(0.12), rz = r.range(-0.07, 0.07), depth = z - ((n * 3) % 7) * 0.0025, light = { light: 0.13, day: 0.75, rough: 0.95 };
    const old = r.chance(1 / 6) ? [1, 0.82, 0.52] : [1, 0.94, 0.81];
    const v = b.at({ x: p.x, y: p.y + p.h / 2, z: depth, rz: rz + (over ? Math.PI : 0) });
    lit(v, pageShape(p.i, torn.has(p)), { y: -p.h / 2, sx: p.w, sy: p.h, ...light, tint: scaleTint(old, r.range(0.6, 0.98)), picture: 'papers', key: 'page', fit: (s, t) => [s, t] });
    for (const q of [-1, 1])
      if (torn.has(p) || r.chance(0.35)) lit(v, tape(), { x: q * (p.w / 2 - 0.03), y: p.h / 2 - 0.03, z: 0.0008, rz: q * -0.7 + r.range(-0.2, 0.2), ...light, tint: [0.86, 0.76, 0.5], rough: 0.35 });
  });
}

const tape = () =>
  once('tape', [], () => {
    const m = new Shape();
    m.quad([-0.055, -0.012, 0], [0.055, -0.012, 0], [0.055, 0.012, 0], [-0.055, 0.012, 0], [0, 0, 1], [0, 0], [1, 0], [1, 1], [0, 1]);
    return m.build();
  });

/** Windows of shops that are not open: curtains, blinds, old newspapers, boards. */
function closed(s, bay, how, z) {
  const { b, r, L, spec } = s, y0 = L.bands.sill, h = L.bands.top - y0, x0 = bay.x - bay.w / 2 + 0.06, w = bay.w - 0.12;
  if (how === 'curtain') {
    const n = Math.max(2, Math.round(w / 0.8)), step = w / n, half = r.chance(0.5);
    for (let i = 0; i < n; i++)
      card(b, 'net', step + 0.01, half ? h * 0.55 : h, {
        x: x0 + step * (i + 0.5),
        y: y0,
        z: z - 0.03,
        light: 0.42,
        day: 0.55,
        part: i % 2 ? [1, 0, 0, 1] : [0, 0, 1, 1],
      });
    if (half) lit(b, slab(w, 0.014, 0.014), { x: bay.x, y: y0 + h * 0.55, z: z - 0.03, tint: [0.7, 0.5, 0.2], metal: 0.8, rough: 0.3 });
  } else if (how === 'blind') {
    const n = Math.max(1, Math.round(w / 1.4)), step = w / n;
    for (let i = 0; i < n; i++) {
      const drop = r.pick([1, 1, 0.8, 0.55]);
      card(b, 'blind', step - 0.03, h * drop, { x: x0 + step * (i + 0.5), y: y0 + h * (1 - drop), z: z - 0.03, light: 0.32, day: 0.6 });
    }
  } else if (how === 'papered') {
    papered(b, random(`${spec.seed}-papers${bay.x}`), { x0, w, y0, h, z: z - 0.02 });
  } else if (how === 'hoarding') {
    const v = b.at({ x: bay.x, z: -0.06 }), n = Math.max(1, Math.round(bay.w / 1.22)), step = bay.w / n, high = h + 0.1;
    for (let i = 0; i < n; i++) {
      v.add('plywood', post(step - 0.012, high, 0.018), {
        x: -bay.w / 2 + step * (i + 0.5),
        y: y0 - 0.05,
        z: (i % 2) * 0.002,
        rz: r.range(-0.004, 0.004),
        grime: r.range(0.1, 0.35),
        tint: scaleTint([1, 1, 1], r.range(0.8, 1.1)),
      });
    }
    for (const t of [0.045, 0.82]) v.add('plywood', slab(bay.w, 0.09, 0.03), { y: y0 + high * t, z: 0.022, tint: [0.9, 0.85, 0.8], grime: 0.2 });
    posters(s, bay, y0 + 0.5, -0.06 + 0.0105);
  }
  if (spec.name === 'This domain is for sale' || how === 'papered') letterPile(b, r, { x: bay.x, z: z - 0.4, y: y0 });
}

const BILLS = [
  // paper, then lines
  [
    '#f3c9b6', ['SITE UNDER', 'impact', 0.2, '#b5342a'], ['CONSTRUCTION', 'impact', 0.2, '#b5342a'], ['since 1998', 'marker', 0.18],
    ['thank you for your patience', 'gill', 0.1],
  ],
  ['#f6d23a', ['BEST VIEWED IN', 'impact', 0.18], ['800 x 600', 'impact', 0.3], ['Netscape or similar', 'times', 0.14]],
  ['#e9e2d2', ['YOU ARE VISITOR', 'typewriter', 0.16], ['0 0 0 4 0 4', 'menlo', 0.3, '#2f6f4a'], ['please wipe your feet', 'typewriter', 0.12]],
  ['#d6e2dc', ['WEB RING', 'phosphate', 0.26, '#5a2a6a'], ['next  ·  random  ·  prev', 'comic', 0.14], ['every second Tuesday', 'comic', 0.12]],
];

function posters(s, bay, y, z) {
  const n = Math.max(1, Math.floor(bay.w / 0.85));
  for (let i = 0; i < n; i++) {
    const [paper, ...lines] = BILLS[(i + s.r.int(0, 3)) % BILLS.length];
    for (let k = 0; k < s.r.int(1, 3); k++)
      notice(s.b, s.ctx, {
        w: 0.46,
        h: 0.62,
        paper,
        lines,
        tape: false,
        x: bay.x - bay.w / 2 + 0.45 + i * 0.85 + k * 0.012,
        y: y + 0.36 + (i % 2) * 0.1 - k * 0.64,
        z,
        rz: s.r.range(-0.03, 0.03),
        seed: `bill${i}${k}`,
        grime: 0.15,
      });
  }
}
