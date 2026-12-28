// The round table, the small one, the chairs round both, and what stands on them.
import { linear, scaleTint } from '../../../geometry/colour.js';
import { random } from '../../../geometry/random.js';
import { box, tube, turned } from '../../../geometry/shapes.js';
import { CHAIRS } from '../../../world/indoors/chairs.js';
import { candle } from '../../../world/indoors/lamps.js';
import { boardOfRound, curve, slab, soft } from '../../../world/indoors/shapes.js';
import { FLOOR, ROUND, SEATS, TWO } from './plan.js';
import { wornAt } from './materials.js';

const TOP = [1.1, 1.3, 1.45], UNDER = [0.85, 0.95, 1], IRON = linear('#7a7672'), PEEL = linear('#c9a06c'), NUT = linear('#d9a765');
const onTop = FLOOR + ROUND.h;
/** Who sits on what: chairs that came here one after the other. */
const KINDS = { 'round-1': 'stick', 'round-2': 'kitchen', 'round-3': 'velvet', 'round-4': 'bentwood', 'round-5': 'school', 'two-1': 'bentwood', 'two-2': 'velvet' };
const DRINKS = { 'round-1': 'pint', 'round-2': 'pint', 'round-3': 'wine', 'round-4': 'tumbler', 'round-5': 'tea', 'two-1': 'wine', 'two-2': 'wine' };
/** Where a glass stands before somebody: a hand's breadth inside the edge, to the right of their hands. */
export function cupAt(seat) {
  const deep = seat.kind === 'stool' ? 0.62 : 0.6, side = seat.table === 'two' ? 0.12 : 0.27, s = Math.sin(seat.ry), c = Math.cos(seat.ry);
  return { x: seat.x + s * deep - c * side, z: seat.z + c * deep + s * side };
}
export const drinkOf = (seat) => DRINKS[seat.id] ?? (seat.id === 'bar-2' ? 'tumbler' : 'pint');

export function chairs(b) {
  const r = random('nobody pushes a chair back straight');
  for (const seat of SEATS) if (KINDS[seat.id]) CHAIRS[KINDS[seat.id]](b.at({ x: seat.x, y: FLOOR, z: seat.z, ry: seat.ry + (r() - 0.5) * 0.09 }), seat.id === 'two-1' ? { tint: [0.5, 0.52, 0.6] } : seat.id === 'two-2' ? { cloth: linear('#40533f') } : undefined);
}

export function roundTable(b) {
  const at = b.at({ x: ROUND.x, y: FLOOR, z: ROUND.z }), r = random('five boards'), wide = (ROUND.r * 2) / 6, extra = wornAt('round');
  for (let i = 0; i < 6; i++) at.add('worn_wood', slab(boardOfRound(ROUND.r, -ROUND.r + i * wide, -ROUND.r + (i + 1) * wide), 0.034, { bevel: 0.0028, shift: [r() * 5, r() * 5] }), { y: ROUND.h - 0.034, tint: scaleTint(TOP, 0.84 + r() * 0.32), grime: 0.06, extra });
  at.add('wood_varnished', turned([[ROUND.r - 0.075, 0], [ROUND.r - 0.06, 0], [ROUND.r - 0.045, 0.052], [ROUND.r - 0.03, 0.058]], 56), { y: ROUND.h - 0.092, tint: UNDER, grime: 0.2 });
  // one leg in the middle that ends in four, of cast iron
  at.add('metal_painted', turned([[0.0001, 0.115], [0.075, 0.118], [0.08, 0.135], [0.05, 0.165], [0.034, 0.25], [0.031, 0.4], [0.043, 0.45], [0.036, 0.475], [0.031, 0.56], [0.05, 0.63], [0.2, 0.7], [0.21, 0.712], [0.0001, 0.714]], 22), { tint: scaleTint(IRON, 0.16), grime: 0.2 });
  for (let i = 0; i < 4; i++) at.at({ ry: 0.4 + (i * Math.PI) / 2 }).add('metal_painted', tube(curve([[0.03, 0.14, 0], [0.15, 0.16, 0], [0.27, 0.085, 0], [0.37, 0.022, 0], [0.425, 0.03, 0]], 4), [...Array(9).fill(0.024), ...Array(8).fill(0.02)], { sides: 8 }), { tint: scaleTint(IRON, 0.16), grime: 0.25 });
}

export function smallTable(b) {
  const at = b.at({ x: TWO.x, y: FLOOR, z: TWO.z }), r = random('small'), extra = wornAt('two');
  for (let i = 0; i < 4; i++) at.add('worn_wood', slab([[TWO.w / 8, TWO.d / 2], [-TWO.w / 8, TWO.d / 2], [-TWO.w / 8, -TWO.d / 2], [TWO.w / 8, -TWO.d / 2]], 0.028, { bevel: 0.0026, shift: [r() * 5, r() * 5] }), { x: ((i - 1.5) * TWO.w) / 4, y: TWO.h - 0.028, tint: scaleTint(TOP, 0.8 + r() * 0.3), grime: 0.06, extra });
  const o = { tint: UNDER, grime: 0.18 };
  for (const x of [-1, 1]) for (const z of [-1, 1]) at.add('wood_varnished', tube([[x * 0.255, TWO.h - 0.03, z * 0.255], [x * 0.255, 0.6, z * 0.255], [x * 0.262, 0, z * 0.262]], [0.022, 0.0205, 0.0125], { sides: 8 }), o);
  for (const k of [-1, 1]) { at.add('wood_varnished', box(0.49, 0.075, 0.018), { y: TWO.h - 0.066, z: k * 0.257, ...o }); at.add('wood_varnished', box(0.018, 0.075, 0.49), { y: TWO.h - 0.066, x: k * 0.257, ...o }); }
}

/** Everything that lies on the two tables and stays there. Returns the candles. */
export function onTables(b, signs) {
  const r = random('an evening'), top = b.at({ x: ROUND.x, y: onTop, z: ROUND.z });
  // nuts, and what is left of nuts
  const bowl = top.at({ x: 0.13, z: 0.1 });
  bowl.add('worn_wood', turned([[0.0001, 0], [0.036, 0], [0.04, 0.004], [0.066, 0.026], [0.0785, 0.047], [0.0755, 0.0475], [0.062, 0.027], [0.034, 0.009], [0.0001, 0.007]], 30), { tint: [1.5, 1.8, 1.9], grime: 0.1, extra: { worn: [0, 0, 0, 0] } });
  const nut = turned([[0.0001, -0.0085], [0.0045, -0.005], [0.0056, 0], [0.0045, 0.005], [0.0001, 0.0085]], 7);
  for (let i = 0; i < 74; i++) { const a = i * 2.4, d = Math.sqrt((i + 0.5) / 74) * 0.054; bowl.add('china', nut, { x: Math.cos(a) * d, y: 0.021 + (d / 0.054) ** 2 * 0.012 + r() * 0.007, z: Math.sin(a) * d, rx: r() * 3, ry: r() * 6, tint: scaleTint(NUT, 0.75 + r() * 0.4), grime: 0.55 }); }
  for (let i = 0; i < 13; i++) { const a = 0.6 + r() * 1.9, d = 0.12 + r() * 0.2; top.add('china', turned([[0.0062, 0], [0.0052, 0.004], [0.0001, 0.0062]], 6), { x: 0.1 + Math.cos(a) * d * 0.8, y: 0.0005, z: 0.06 + Math.sin(a) * d * 0.7, sx: 1.5, ry: r() * 6, tint: scaleTint(PEEL, 0.7 + r() * 0.4), grime: 0.7 }); }
  // mats: under the glasses, and where glasses were
  const mats = SEATS.filter((s) => s.table === 'round').map(cupAt).map((p) => [p.x - ROUND.x + (r() - 0.5) * 0.012, p.z - ROUND.z + (r() - 0.5) * 0.012, 0]);
  mats.push([-0.2, 0.16, 0], [-0.17, 0.13, 0.0017], [0.29, -0.13, 0]);
  mats.forEach(([x, z, y], i) => mat(top.at({ x, y, z, ry: r() * 6.3 }), signs, i));
  const lights = [candle(top.at({ x: -0.045, z: -0.03 }))];
  const small = b.at({ x: TWO.x, y: FLOOR + TWO.h, z: TWO.z });
  lights.push(candle(small.at({ x: 0.17, z: 0.17 }), { strength: 0.1, tint: linear('#b98a3a') }));
  small.add('fabric', slab(soft(0.3, 0.2, 24, 48), 0.0016, { bevel: 0.0005 }), { x: 0.02, y: 0, z: 0.2, ry: 0.5, tint: linear('#6d3a34'), grime: 0.16 });
  return lights;
}

/** Of a brewery that never was. */
function mat(at, signs, i) {
  const wide = 0.094, half = wide / 2, paper = i % 3 === 1 ? '#7d2f26' : '#e9dcc0', ink = i % 3 === 1 ? '#f1e4c6' : '#7d2f26';
  at.add('wood_painted', slab(soft(wide, wide, 7, 28), 0.0015, { bevel: 0.0004 }), { tint: linear('#c9b48e'), grime: 0.3 });
  signs.add(at, { width: wide, height: wide, y: 0.0017, rx: -Math.PI / 2, sharpness: 900, grime: 0.18 }, (g, w, h) => {
    g.fillStyle = paper; g.beginPath(); g.roundRect(0.1, 0.1, w - 0.2, h - 0.2, 1.2); g.fill();
    g.strokeStyle = ink; g.lineWidth = 0.16; g.beginPath(); g.arc(w / 2, h / 2, half * 100 - 0.7, 0, 7); g.stroke(); g.lineWidth = 0.05; g.beginPath(); g.arc(w / 2, h / 2, half * 100 - 1.05, 0, 7); g.stroke();
    g.fillStyle = ink; g.font = '700 1.55px "Times New Roman", serif'; g.fillText('Old Canal', w / 2, h / 2 - 0.55);
    g.font = 'italic 1.05px "Times New Roman", serif'; g.fillText('bitter', w / 2, h / 2 + 0.75);
    g.lineWidth = 0.09; for (let k = 0; k < 3; k++) { g.beginPath(); for (let x = -1.7; x <= 1.71; x += 0.1) g.lineTo(w / 2 + x, h / 2 + 1.75 + k * 0.42 + Math.sin(x * 4.2 + k) * 0.12); g.stroke(); }
  });
}
