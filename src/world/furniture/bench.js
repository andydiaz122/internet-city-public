// Park bench: varnished slats on cast-iron ends. Somebody left a cup on one, a cat sleeps on another.
import { box, tube } from '../../geometry/shapes.js';
import { Prefab, remember, stamp } from './prefab.js';
import { cast, lerp, roundedRect, slab, spread } from './sheet.js';
import { line } from './lettering.js';
import { sleepingCat } from './cat.js';
import { coffeeCup, fallenLeaves } from './smallthings.js';

const LENGTH = 1.74;
const IRON = [1.2, 1.55, 1.35];
// Middle of each slat as seen from the side: [z, y, slope]. The seat dips, the back leans and is bolted to the front of the irons.
const SEAT = [[0.235, 0.418, 0.32], [0.165, 0.434, 0.1], [0.09, 0.432, -0.05], [0.015, 0.425, -0.08], [-0.06, 0.418, -0.09], [-0.135, 0.412, -0.06]];
const BACK = [[-0.2045, 0.5, 1.36], [-0.2235, 0.578, 1.33], [-0.245, 0.656, 1.3], [-0.268, 0.734, 1.27], [-0.2935, 0.814, 1.22]];

const PLAQUES = [
  ['In memory of GeoCities', '1994 - 2009, under construction to the last'],
  ['Reserved for people', 'who are waiting for a page to load'],
  ['For everyone who', 'only wanted to look one thing up'],
  ['Rest here.', 'Your session will not expire'],
];

// Cast parts as [z, y, width] along their middle.
const ARM = [[0.275, 0.01, 0.052], [0.232, 0.12, 0.038], [0.207, 0.25, 0.034], [0.22, 0.37, 0.036], [0.264, 0.49, 0.036], [0.276, 0.575, 0.04],
  [0.245, 0.634, 0.046], [0.16, 0.655, 0.05], [-0.02, 0.648, 0.042], [-0.262, 0.63, 0.03]];
const LEG = [[-0.355, 0.01, 0.052], [-0.27, 0.15, 0.038], [-0.222, 0.3, 0.036], [-0.216, 0.42, 0.04], [-0.25, 0.56, 0.036], [-0.298, 0.74, 0.033],
  [-0.336, 0.86, 0.03], [-0.342, 0.876, 0.006]];
const PROP = [[0.255, 0.01, 0.05], [0.215, 0.14, 0.034], [0.2, 0.28, 0.034], [0.212, 0.392, 0.036]];

function build(b) {
  const tones = [0.98, 1.1, 0.88, 1.04, 0.93, 1.12, 1.0, 0.9, 1.08, 0.95, 1.05];
  [...SEAT, ...BACK].forEach(([z, y, slope], i) => {
    // Eased along its length, sawn square at the ends: a bevelled corner would be one small facet that flashes in the sun.
    const slat = slab(roundedRect(0.064, 0.028, 0.007, 1), { depth: LENGTH }).rotateY(Math.PI / 2), { uv } = slat.attributes;
    // Every slat is cut from another plank.
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) + i * 0.137, uv.getY(k) + ((i * 7) % 11) * 0.31);
    b.add('wood_varnished', slat, { y, z, rx: slope, tint: [tones[i] * 0.94, tones[i] * 0.93, tones[i] * 0.92], grime: i < 6 ? 0.22 : 0.1 });
  });
  const iron = (g, o = {}) => b.add('iron', g, { tint: IRON, grime: 0.08, ...o });
  const arm = cast(ARM, 0.042, [0, 0.7, 1.5, 2.3, 3.2, 4, 4.6, 5.1, 5.5, 5.9, 6.4, 7, 8, 9]),
    leg = cast(LEG, 0.042, [0, 0.8, 1.6, 2.4, 3.2, 4, 5, 6, 7], { around: 7 });
  // The arm ends in a scroll; under the seat a plain cast flourish keeps the legs apart.
  const scroll = (t) => {
    const a = 0.35 + t * 7.2, r = lerp(0.054, 0.012, t ** 0.9);
    return [0, 0.572 + Math.sin(a) * r, 0.208 + Math.cos(a) * r];
  };
  const curl = tube(spread(0, 1, 11).map(scroll), spread(0.0085, 0.0065, 11), { sides: 5 });
  const flourish = tube([[0, 0.29, 0.208], [0, 0.325, 0.11], [0, 0.29, 0.03], [0, 0.262, 0], [0, 0.29, -0.03], [0, 0.325, -0.11], [0, 0.29, -0.22]],
    0.0085, { sides: 5, caps: false });
  for (const x of [-0.79, 0.79]) for (const g of [arm, leg, curl, flourish]) iron(g, { x });
  iron(leg); iron(cast(PROP, 0.042, [0, 0.8, 1.6, 2.3, 3], { around: 7 }));
  for (const x of [-0.79, 0, 0.79]) {
    iron(box(0.036, 0.032, 0.42), { x, y: 0.388, z: 0, rx: -0.03 });
    for (const z of [0.272, -0.352]) iron(box(0.075, 0.014, 0.085, { base: true }), { x, z, grime: 0.5 });
  }
}

/** On the square two of the four benches have a cat, the other two a forgotten cup; along the streets it is left to chance. */
function guestOf(item, rng) {
  if (item.guest) return item.guest;
  if (item.arm !== 'square') return rng.pick(['cat', 'cup', null, null, 'cup']);
  const [x, z] = [item.matrix.elements[12], item.matrix.elements[14]];
  return (x > 0) === (z < 0) ? 'cat' : 'cup';
}

export function buildBench(b, item, ctx, rng) {
  remember(ctx, 'bench', () => new Prefab(build)).place(b);
  const text = rng.pick(PLAQUES);
  stamp(ctx, `plaque ${text[0]}`, { width: 0.22, height: 0.05, sharpness: 640 }, (g, w, h) => {
    const metal = g.createLinearGradient(0, 0, w, h);
    metal.addColorStop(0, '#c7a052'); metal.addColorStop(0.45, '#e6c987'); metal.addColorStop(1, '#a37f38');
    g.fillStyle = metal; g.beginPath(); g.roundRect(0, 0, w, h, 0.5); g.fill();
    line(g, text[0], w / 2, 1.75, 1.45, { font: 'Copperplate, serif', colour: '#33240f' });
    line(g, text[1], w / 2, 3.5, 0.98, { font: 'Copperplate, serif', colour: '#33240f' });
  }).add(b, { y: 0.816, z: -0.278, rx: 1.22 - Math.PI / 2 });
  const guest = guestOf(item, rng);
  if (guest === 'cat') sleepingCat(b, ctx, rng, { x: rng.range(-0.45, 0.4), y: 0.438, z: 0.07, ry: rng.range(-0.2, 0.25), coat: item.coat });
  if (guest === 'cup') coffeeCup(b, ctx, { x: rng.range(-0.65, 0.65), y: 0.446, z: 0.03, ry: rng.range(0, 6) });
  fallenLeaves(b, rng, 5, (u, v) => { const [z, y, slope] = SEAT[Math.floor(v * 5.99)]; return { x: (u - 0.5) * 1.6, y: y + 0.017, z, slope }; });
  if (rng.chance(0.5)) fallenLeaves(b, rng, 4, (u, v) => ({ x: (u - 0.5) * 1.7, y: 0.006, z: (v - 0.5) * 0.7 }));
  return { obstacle: { w: 1.8, d: 0.68 } };
}
