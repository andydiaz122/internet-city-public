// What a torn-down house leaves on its neighbour: rooms in faded colours, the pockets of its beams, the black of its flue with the hearths
// in it, the line of its stairs and the tar along its roof. In this city that is the print of a website that is gone.
import { linear } from '../../geometry/colour.js';
import { covers, crumble, plate } from './crust.js';
import { Sculpt } from './sculpt.js';
import { brickArch } from './walls.js';

const PAINTS = ['#a39c82', '#8b9587', '#a08476', '#8d9393', '#a28e66', '#b0a996', '#7b867b', '#a8927f', '#999c8e', '#9d908b'].map(linear);
const PLASTER = ['#8b8174', '#7e776d', '#93866f'].map(linear), UMBER = linear('#4a3526'), CEMENT = ['#8f8b82', '#9b9385', '#857f77'].map(linear);
const STOREY = 3.05, SLAB = 0.3, JOIST = 0.41, HEARTH = { w: 0.76, h: 0.76, rise: 0.1, reveal: 0.3 };
const ink = (m, colour, k = 1, grime = 0.12) => m.shade(colour[0] * k, colour[1] * k, colour[2] * k, grime);

/** Plans the print of a house on a side wall that is open from y0 up to y1, or null. `street`: at which end of the wall (-1, 1) the street is.
 *  `thrift` makes the outlines coarser. The hearths have to be left open in the wall. */
export function planScar(rng, { d, y0, y1, street, thrift = 1 }) {
  const base = y0 + rng.pick([0.04, 0.04, 0.95]), floors = Math.min(4, Math.floor((y1 - base - 0.4) / STOREY));
  if (floors < 2) return null;
  const deep = Math.min(d - 1.6, rng.range(8.6, 11)), hall = rng.range(2.2, 2.7), front = (deep - hall) * rng.range(0.52, 0.6), flue = front * rng.range(0.46, 0.56);
  const at = (t) => street * (d / 2 - 0.22 - t); // metres back from the street
  const hearths = Array.from({ length: floors }, (_, k) => ({ x: at(flue), y: base + k * STOREY + SLAB, ...HEARTH, k })).filter(() => rng.chance(0.8)).map((h) => ({ ...h, shut: h.y < -0.2 || rng.chance(0.25) }));
  return { rng, base, floors, deep, front, hall, flue, at, hearths, thrift, top: base + floors * STOREY + 0.45 };
}

export function scar(b, party, plan) {
  const { rng, base, floors, deep, front, hall, flue, at, hearths, top } = plan, crust = new Sculpt(), bricks = new Sculpt();
  const rooms = [[0.1, flue - 0.66], [flue + 0.66, front], [front + 0.13, front + hall], [front + hall + 0.13, deep]], bath = rng.chance(0.7) ? rng.int(1, floors - 1) : -1;
  for (let k = 0; k < floors; k++) {
    const y = base + k * STOREY, paint = rng.pick(PAINTS);
    rooms.forEach(([t0, t1], i) => { if (rng.chance(k ? 0.88 : 1)) room(crust, plan, [t0, y + SLAB, t1, y + STOREY - 0.02], k === 0 && i < 2, i < 2 ? paint : rng.pick(PAINTS)); });
    if (k) beams(crust, plan, y);
    if (k < floors - 1) stairs(crust, at(front + 0.2), at(front + hall - 0.1), y + SLAB, k % 2 === 0);
  }
  // The smoke went up from hearth to hearth and out at the top.
  const starts = [...hearths.map((h) => h.y + h.h + 0.1), base + 0.4], ends = [...hearths.map((h) => h.y - 0.1), top + 0.9].sort((p, q) => p - q);
  for (const y of starts) { const end = ends.find((e) => e > y); if (end - y > 0.5) soot(bricks, rng, at(flue), y, end, end === ends.at(-1)); }
  roofLine(crust, plan);
  b.add('stucco', crust.build());
  b.add(party.material, bricks.build(), { tint: party.tint });
  for (const h of hearths) hearth(b, party, rng, h);
  if (bath > 0) tiles(b, rng, at(deep - 0.1), at(deep - rng.range(1.7, 2.5)), base + bath * STOREY + SLAB);
}

/** One wall of one room: plaster, paint on it, and pale squares where pictures hung. `near`: a visitor can stand beside it. */
function room(m, { rng, at, thrift }, [t0, y0, t1, y1], near, paint) {
  const [x0, x1] = [at(t0), at(t1)].sort((a, c) => a - c), size = x1 - x0;
  const { under, coat } = crumble(rng, [x0, y0, x1, y1], { step: (near ? 0.13 : 0.3) * thrift, breaks: rng.int(1, 3), flakes: rng.int(2, 5), flaws: Math.round(size * (near ? 3.2 : 1.1)) });
  plate(ink(m, rng.pick(PLASTER), rng.range(0.85, 1.1), 0.25), under, 0.007, near ? 0.007 : 0);
  plate(ink(m, paint, rng.range(0.75, 1), rng.range(0.06, 0.2)), coat, 0.013, near ? 0.006 : 0);
  if (rng.chance(0.55)) return;
  const w = rng.range(0.3, 0.58), h = rng.range(0.34, 0.66), x = rng.range(x0 + 0.2, x1 - w - 0.2), y = y0 + rng.range(1.25, 1.5);
  if (covers(coat, [x, y, x + w, y + h])) ink(m, paint, 1.12, 0.04).block(x, x + w, y, y + h, 0.0142, 0.0142, 'f');
}

/** Where the floor lay: a row of dark pockets, some filled up, some with the stump of the beam still in them. */
function beams(m, { rng, at, deep, flue }, y) {
  for (let t = 0.35; t < deep; t += JOIST) {
    if (Math.abs(t - flue) < 0.55) continue;
    const x = at(t) + rng.range(-0.02, 0.02), a = x - 0.038, c = x + 0.038, y0 = y + 0.04, y1 = y + 0.25;
    if (rng.chance(0.18)) { ink(m, rng.pick(CEMENT), 1, 0.2).block(a - 0.03, c + 0.03, y0 - 0.02, y1 + 0.03, 0.003, 0.003, 'f'); continue; }
    if (rng.chance(0.2)) { const out = rng.range(0.03, 0.11); ink(m, UMBER, 0.8, 0.2).block(a, c, y0, y1, 0, out, 'flrtu'); continue; }
    // Light falls a little way into the pocket and reaches only its floor.
    const i = m.shade(0.055, 0.042, 0.034).vertex([a, y0, 0.004], [0, 0, 1], [a, y0]);
    m.vertex([c, y0, 0.004], [0, 0, 1], [c, y0]);
    m.shade(0.008).vertex([c, y1, 0.004], [0, 0, 1], [c, y1]); m.vertex([a, y1, 0.004], [0, 0, 1], [a, y1]);
    m.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
}

/** The painted string board of a flight of stairs: steps above, a straight line below. */
function stairs(m, xa, xb, floor, up) {
  const [x0, x1] = up ? [xa, xb] : [xb, xa], n = 14, run = (x1 - x0) / n, rise = STOREY / n, outline = [];
  for (let i = 0; i < n; i++) outline.push([x0 + run * i, floor + rise * (i + 1)], [x0 + run * (i + 1), floor + rise * (i + 1)]);
  outline.push([x1, floor + rise * (n - 1.15)], [x0 + run * 1.15, floor], [x0, floor]);
  plate(ink(m, UMBER, 1, 0.1), { outline }, 0.0165);
}

/** Smoke has blackened the bricks of the flue. It lies on the wall's own bricks and fades out sideways, and upwards at the `last` stretch. */
function soot(m, rng, x, y0, y1, last) {
  const sides = [-0.62, -0.3, -0.1, 0.12, 0.32, 0.62], n = Math.max(3, Math.round((y1 - y0) / 0.9)), ids = [];
  for (let j = 0; j <= n; j++) for (const s of sides) {
    const y = y0 + ((y1 - y0) * j) / n, end = last ? Math.min(1, (n - j) / 2) : 1, dark = Math.abs(s) > 0.6 ? 0 : (1 - Math.abs(s) * 1.1) * end * rng.range(0.72, 0.95);
    m.shade(1 - dark);
    ids.push(m.vertex([x + s, y, 0.003], [0, 0, 1], [x + s, y]));
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < sides.length - 1; i++) { const a = ids[j * sides.length + i], c = a + sides.length; m.index.push(a, a + 1, c + 1, a, c + 1, c); }
}

/** Tar that sealed the joint between the lost roof and this wall, with the runs that hot summers drew from it. */
function roofLine(m, { rng, at, deep, top }) {
  const n = Math.round(deep / 0.32), slope = 0.035, way = Math.sign(at(1) - at(0)), upper = [], lower = [];
  for (let i = 0; i <= n; i++) {
    const t = (deep * i) / n, y = top - 0.3 - t * slope, x = at(t);
    upper.push([x, y + 0.13 + rng.range(-0.015, 0.02)]);
    if (rng.chance(0.2)) lower.push([x - 0.02 * way, y - 0.1], [x, y - rng.range(0.25, 0.7)], [x + 0.025 * way, y - 0.09]); else lower.push([x, y - rng.range(0.05, 0.13)]);
  }
  plate(m.shade(0.016, 0.015, 0.014, 0), { outline: [...upper, ...lower.reverse()] }, 0.02, 0.02);
}

/** A hearth, open to the flue or `shut` with rough blocks, with or without what is left of its chimney piece. Behind the ones at street
 *  level is the shop, so those are always shut. */
function hearth(b, party, rng, { x, y, w, h, rise, reveal, k, shut }) {
  if (shut) blocks(b, rng, { x, y, w, h: h - rise * 0.4 });
  else b.add(party.material, new Sculpt().block(-w / 2, w / 2, 0, h, -reveal, -reveal, 'f').build(), { x, y, tint: party.tint.map((v) => v * 0.045) });
  b.add(party.material, brickArch({ w, rise, thick: 0.21, proud: 0.008, steps: 5 }), { x, y: y + h - rise, tint: party.tint.map((v) => v * 0.55), grime: 0.2 });
  if (!rng.chance(k ? 0.45 : 0.8)) return;
  const stone = new Sculpt(), pale = rng.chance(0.6) ? [0.86, 0.85, 0.82] : [0.3, 0.3, 0.31];
  for (const s of [-1, 1]) if (rng.chance(0.85)) stone.slab(s * 0.53 - 0.075, s * 0.53 + 0.075, 0, 1.02, 0, 0.035, 0.008, 'lrt');
  if (rng.chance(0.7)) stone.slab(-0.62, 0.62, 1.02, 1.2, 0, 0.035, 0.008, 'lru').slab(-0.7, 0.7, 1.2, 1.245, 0, 0.13, 0.01, 'lrtu');
  b.add('stone_trim', stone.build(), { x, y, tint: pale, grime: rng.range(0.3, 0.55) });
}

/** Concrete blocks set in a hurry, with mortar squeezed out between them. */
function blocks(b, rng, { x, y, w, h }) {
  const m = new Sculpt(), rows = 4, high = h / rows;
  m.shade(0.2, 0.19, 0.175, 0.3).block(-w / 2, w / 2, 0, h, 0.002, 0.002, 'f');
  for (let j = 0; j < rows; j++) for (const [a, c] of j % 2 ? [[-0.5, -0.02], [0.02, 0.5]] : [[-0.5, -0.27], [-0.23, 0.23], [0.27, 0.5]]) {
    const v = rng.range(0.27, 0.4), out = 0.005 + rng.range(0, 0.006);
    m.shade(v, v * 0.98, v * 0.94, rng.range(0.1, 0.5)).block(a * w + 0.004, c * w - 0.004, j * high + 0.007, (j + 1) * high - 0.007, 0.002, out, 'flrt');
  }
  b.add('stucco', m.build(), { x, y });
}

/** The corner where the bath stood. Tiles come off whole, so the edge runs in steps. */
function tiles(b, rng, xa, xb, y) {
  const m = new Sculpt(), [x0, x1] = [xa, xb].sort((a, c) => a - c), high = 0.152, wide = 0.152, rows = 9;
  let left = 0, right = 0;
  for (let j = 0; j < rows; j++) {
    left = Math.max(0, left + rng.pick([0, 0, 1, 1, -1, 2])); right = Math.max(0, right + rng.pick([0, 0, 1, -1, 2]));
    const a = x0 + left * wide, c = x1 - right * wide;
    if (c - a < 0.3) break;
    m.block(a, c, y + j * high, y + (j + 1) * high, 0, 0.022, 'flrt');
  }
  b.add('glazed_tile', m.build(), { tint: linear(rng.pick(['#e6e4da', '#d9e0d8', '#dcd6c6'])), grime: 0.25 });
}

/** Cement rendering up to the roof line of the lost house, patched and falling off again, with a notice from whoever owns the ground. */
export function parging(b, signs, { rng, base, deep, at, top, thrift }) {
  const [x0, x1] = [at(0.05), at(deep)].sort((a, c) => a - c), m = new Sculpt(), grey = rng.pick(CEMENT), high = top - base;
  const { under, coat } = crumble(rng, [x0, base - 0.02, x1, top], { step: 0.26 * thrift ** 2, breaks: 4, flakes: 7, flaws: Math.round(16 / thrift ** 3), deep: 1.7 });
  plate(ink(m, grey, 0.72, 0.4), under, 0.01, thrift > 1 ? 0 : 0.01);
  plate(ink(m, grey, rng.range(1, 1.25), 0.25), coat, 0.017, 0.007);
  for (let i = 0; i < (thrift > 1 ? 3 : 5); i++) {
    const w = rng.range(0.5, 1.9), h = rng.range(0.4, 1.5), x = rng.range(x0 + 0.4, x1 - w - 0.4), y = base + rng.range(0.1, high * 0.7), patch = [x, y, x + w, y + h];
    if (covers(coat, patch)) plate(ink(m, grey, rng.range(0.7, 1.45), 0.15), crumble(rng, patch, { step: 0.22, breaks: 1, flakes: 1, flaws: 0, deep: 0.12 }).coat, 0.021, 0.004);
  }
  b.add('stucco', m.build());
  if (signs) notice(b, signs, rng, at(rng.range(1.4, 2)), base + rng.range(1.75, 2.1));
}

/** Stencilled in black, a little crooked, as on every fence and bare wall in town. */
function notice(b, signs, rng, x, y) {
  signs.add(b, { width: 1.7, height: 0.52, sharpness: 210, x, y, z: 0.0235, rz: rng.range(-0.02, 0.02) }, (g, w, h) => {
    g.fillStyle = '#1b1a18'; g.font = 'bold 23px "Rockwell"'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.save(); g.translate(w / 2, h * 0.27); g.scale(0.92, 1); g.fillText('NO', 0, 0); g.restore();
    g.save(); g.translate(w / 2, h * 0.75); g.scale(0.86, 1); g.fillText('HOTLINKING', 0, 0); g.restore();
    g.globalCompositeOperation = 'destination-out';
    for (let q = 6; q < w; q += 8.1) g.fillRect(q, 0, 1.1, h); // the bridges that hold a stencil together
    for (let i = 0; i < 90; i++) { g.beginPath(); g.arc(rng.range(0, w), rng.range(0, h), rng.range(0.2, 1), 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-over';
  });
}
