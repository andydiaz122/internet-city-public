// What closes a building at the top, and what stands on it: parapets, deck, chimneys, water tanks, stair houses, vents.
import { linear } from '../../geometry/colour.js';
import { turned } from '../../geometry/shapes.js';
import { Sculpt, sweep } from './sculpt.js';
import { n3, once } from './once.js';

/** Deck and the back of the street parapets. top: height of the street wall; side: height of the party walls. */
export function closeRoof(house, { top, side, deck, thick = 0.3, wall, coping = null }) {
  const { up, w, d, sx } = house;
  const m = new Sculpt();
  sweep([[0, top], [-thick, top], [-thick, deck]], house.line(-99), { into: m, caps: false });
  // Ends of the street parapet that rise above the party walls.
  if (top > side + 0.02) for (const s of [-1, 1]) if (s !== sx) m.block(s < 0 ? -w / 2 : w / 2, s < 0 ? -w / 2 : w / 2, side - 0.3, top, -thick, 0, s < 0 ? 'l' : 'r');
  up.add(wall.material, m.build(), { tint: wall.tint, grime: 0.3 });
  const party = new Sculpt(), t = 0.24;
  for (const s of [-1, 1]) if (s !== sx) party.block(s < 0 ? -w / 2 : w / 2 - t, s < 0 ? -w / 2 + t : w / 2, deck, side, -d, -thick, s < 0 ? 'rt' : 'lt');
  party.block(-w / 2, w / 2, deck, side, -d, -d + t, 'ft');
  up.add(house.party.material, party.build(), { tint: house.party.tint, grime: 0.35 });
  const caps = new Sculpt();
  for (const s of [-1, 1]) if (s !== sx) caps.block(s < 0 ? -w / 2 - 0.02 : w / 2 - t - 0.03, s < 0 ? -w / 2 + t + 0.03 : w / 2 + 0.02, side, side + 0.06, -d - 0.02, -thick, 'lrtu');
  caps.block(-w / 2 - 0.02, w / 2 + 0.02, side, side + 0.06, -d - 0.03, -d + t + 0.03, 'fbtu');
  up.add('stone_trim', caps.build(), { tint: coping || house.paint('stone_trim', '#8d8377'), grime: 0.4 });
  up.add('roof', new Sculpt().block(-w / 2 + 0.02, w / 2 - 0.02, deck, deck, -d + 0.1, -0.1, 't').build(), {});
}

const brickStack = (high, wide, deep) => once(`stack ${n3(high)} ${n3(wide)} ${n3(deep)}`, () => {
  const m = new Sculpt(), a = wide / 2, b = deep / 2;
  m.block(-a, a, 0, high, -b, b, 'fblr');
  for (const [y, h, o] of [[high - 0.42, 0.08, 0.035], [high - 0.22, 0.09, 0.05], [high - 0.13, 0.13, 0.085]]) m.block(-a - o, a + o, y, y + h, -b - o, b + o, 'fblrtu');
  return m.build();
});
const pot = () => once('chimney pot', () => turned([[0.12, 0], [0.095, 0.4], [0.125, 0.46], [0.125, 0.52], [0.09, 0.52], [0.08, 0.3]], 7));

export function chimney(house, x, z, { high = 1.7, wide = 0.95, deep = 0.55, pots = 3, deck, tint }) {
  const { up, rng } = house;
  up.add('brick', brickStack(high, wide, deep), { x, y: deck, z, tint, grime: 0.35 });
  for (let i = 0; i < pots; i++) up.add('stucco', pot(), { x: x - wide / 2 + (wide * (i + 0.5)) / pots, y: deck + high, z, sy: rng.range(0.8, 1.2), tint: linear(rng.pick(['#b5673f', '#a85c3a', '#c9a27c'])), grime: 0.45 });
}

/** Wooden tank on steel legs: the landmark of every New York roof. */
const tank = () => once('tank', () => {
  const wood = new Sculpt(), iron = new Sculpt(), top = new Sculpt(), n = 26, r = 1.25, h = 2.7, foot = 2.4;
  const at = (i, q, y) => { const t = (i / n) * 2 * Math.PI; return [Math.sin(t) * q, y, Math.cos(t) * q]; };
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) / n) * 2 * Math.PI, face = [Math.sin(t), 0, Math.cos(t)], tone = 0.82 + 0.36 * (((i * 7919) % 13) / 13);
    wood.shade(tone, tone * 0.98, tone * 0.95, 0.12);
    wood.quad(at(i, r, foot), at(i + 1, r, foot), at(i + 1, r * 0.965, foot + h), at(i, r * 0.965, foot + h), face, [i * 0.3, 0], [i * 0.3 + 0.3, 0], [i * 0.3 + 0.3, h], [i * 0.3, h]);
    const slope = [Math.sin(t) * 0.55, 0.835, Math.cos(t) * 0.55], tip = [0, foot + h + 0.95, 0];
    const k = top.vertex(at(i, r * 1.09, foot + h - 0.03), slope, [i * 0.3, 0]);
    top.vertex(at(i + 1, r * 1.09, foot + h - 0.03), slope, [i * 0.3 + 0.3, 0]); top.vertex(tip, slope, [i * 0.3 + 0.15, 1.4]);
    top.index.push(k, k + 1, k + 2);
    const u = top.vertex(at(i, r * 1.09, foot + h - 0.03), [0, -1, 0], [0, 0]); top.vertex([0, foot + h - 0.03, 0], [0, -1, 0], [0, 1]); top.vertex(at(i + 1, r * 1.09, foot + h - 0.03), [0, -1, 0], [1, 0]);
    top.index.push(u, u + 1, u + 2);
    for (const y of [0.12, 0.42, 0.78, 1.2, 1.7, 2.3]) { const q = r * (1.012 - 0.035 * (y / h)); iron.quad(at(i, q, foot + y), at(i + 1, q, foot + y), at(i + 1, q, foot + y + 0.035), at(i, q, foot + y + 0.035), face, [0, 0], [0.3, 0], [0.3, 0.03], [0, 0.03]); }
  }
  const a = 0.86;
  for (const [x, z] of [[-a, -a], [a, -a], [a, a], [-a, a]]) iron.bar([x, 0, z], [x, foot, z], 0.11);
  for (const s of [-1, 1]) {
    iron.bar([-a, 0.2, s * a], [a, foot - 0.2, s * a], 0.03).bar([a, 0.2, s * a], [-a, foot - 0.2, s * a], 0.03).bar([s * a, 0.2, -a], [s * a, foot - 0.2, a], 0.03).bar([s * a, 0.2, a], [s * a, foot - 0.2, -a], 0.03);
    iron.bar([-a - 0.3, foot - 0.1, s * a], [a + 0.3, foot - 0.1, s * a], 0.09, 0.16, [0, 1, 0]).bar([s * a, foot - 0.02, -a - 0.3], [s * a, foot - 0.02, a + 0.3], 0.09, 0.1, [0, 1, 0]);
  }
  wood.block(-1.3, 1.3, foot - 0.06, foot, -1.3, 1.3, 'flrbtu');
  iron.bar([0.45, 0, 0.1], [0.45, foot, 0.1], 0.16).bar([0, foot + 0.3, r + 0.05], [0, foot + h, r * 0.97 + 0.05], 0.3, 0.02);
  return { wood: wood.build(), iron: iron.build(), top: top.build() };
});

export function waterTank(house, x, z, deck) {
  const { up, rng } = house, t = tank(), place = { x, y: deck, z, ry: rng.range(0, 6), s: rng.range(0.92, 1.12) };
  up.add('wood_painted', t.wood, { ...place, tint: linear(rng.pick(['#6d5844', '#7a6853', '#584a3e'])), grime: 0.3 });
  up.add('metal_painted', t.top, { ...place, tint: linear(rng.pick(['#4a453f', '#6b665d', '#5a4a3c'])), grime: 0.3 });
  up.add('metal_painted', t.iron, { ...place, tint: linear(rng.pick(['#2b2a29', '#4a3228'])), grime: 0.2 });
}

/** Stair house: a small shed with a door, clad in sheet metal or brick. */
export function stairHouse(house, x, z, deck, { material = 'brick', tint }) {
  const { up } = house;
  const m = new Sculpt();
  m.block(-1.15, 1.15, 0, 2.45, -1.5, 1.5, 'fblr');
  up.add(material, m.build(), { x, y: deck, z, tint, grime: 0.3 });
  up.add('roof', new Sculpt().block(-1.27, 1.27, 2.45, 2.57, -1.62, 1.62, 'fblrtu').build(), { x, y: deck, z });
  up.add('metal_painted', new Sculpt().block(-0.46, 0.46, 0.06, 2.06, 1.5, 1.53, 'flrt').build(), { x, y: deck, z, tint: linear('#5c5f5e'), grime: 0.35 });
}

const cowl = () => once('cowl', () => turned([[0.09, 0], [0.09, 0.62], [0.18, 0.68], [0.18, 0.84], [0.02, 0.95]], 7));
const pipe = () => once('vent pipe', () => turned([[0.055, 0], [0.055, 0.8], [0.04, 0.8]], 5));
const aerial = () => once('aerial', () => {
  const m = new Sculpt();
  m.bar([0, 0, 0], [0, 2.3, 0], 0.03).bar([0, 2.15, -0.55], [0, 2.15, 0.75], 0.022);
  for (let i = 0; i < 7; i++) { const z = -0.5 + i * 0.2, l = 0.52 - i * 0.045; m.bar([-l, 2.15, z], [l, 2.15, z], 0.011); }
  return m.bar([0, 1.6, 0], [0.7, 0, 0.5], 0.008).bar([0, 1.6, 0], [-0.6, 0, -0.5], 0.008).build();
});
const condenser = () => once('condenser', () => {
  const m = new Sculpt();
  m.block(-0.45, 0.45, 0.12, 0.95, -0.4, 0.4, 'fblrt').block(-0.4, -0.3, 0, 0.12, -0.38, 0.38, 'fblr').block(0.3, 0.4, 0, 0.12, -0.38, 0.38, 'fblr');
  m.shade(0.16);
  for (let i = 0; i < 9; i++) for (const f of ['f', 'l', 'r']) m.block(f === 'l' ? -0.452 : -0.4, f === 'r' ? 0.452 : 0.4, 0.2 + i * 0.078, 0.235 + i * 0.078, -0.36, f === 'f' ? 0.402 : 0.36, f);
  return m.build();
});

/** Small things that gather on any roof over a century. */
export function roofClutter(house, deck, { back = 2, amount = 1 } = {}) {
  const { up, rng, w, d } = house, spot = () => ({ x: rng.range(-w / 2 + 0.8, w / 2 - 0.8), y: deck, z: -rng.range(back, d - 1.5) });
  for (let i = 0; i < rng.int(1, 3) * amount; i++) up.add('steel', cowl(), { ...spot(), s: rng.range(0.9, 1.3), grime: 0.4 });
  for (let i = 0; i < rng.int(1, 3); i++) up.add('metal_painted', pipe(), { ...spot(), sy: rng.range(0.7, 1.5), tint: linear('#3a3836'), grime: 0.3 });
  if (rng.chance(0.55)) up.add('metal_painted', aerial(), { ...spot(), ry: rng.range(0, 6), tint: linear('#8f918f'), grime: 0.2 });
  if (rng.chance(0.4)) up.add('metal_painted', condenser(), { ...spot(), ry: rng.pick([0, Math.PI / 2]), tint: linear('#b9b9b2'), grime: 0.35 });
}
