// The city behind the city: roofs in the next streets, and towers on the horizon. You never get there, but without them
// the internet would end behind the first row of houses.
import { CylinderGeometry, Group, Mesh } from 'three/webgpu';
import { WALL } from '../materials/recipes/skyline.js';
import { Batch } from '../geometry/batch.js';
import { linear, scaleTint } from '../geometry/colour.js';
import { random } from '../geometry/random.js';
import { ARMS, SQUARE, STREET } from './plan.js';
import { FOOTPRINT, raiseDatacentre } from './landmarks/datacentre.js';
import { BEYOND, SPAN } from './landmarks/row.js';
import { DEEP as HOUSE } from './landmarks/house.js';
import { QUARTERS } from './quarters/plan.js';
import { Far } from './skyline/far.js';

const DEEP = 13; // the houses on our streets
const BRICK = ['#7d4a39', '#8a5742', '#94694f', '#6a4035', '#a07f66', '#855f4c'], STONE = ['#b9ab93', '#aa9c84', '#c4b79f', '#978d7c'], STEEL = ['#56656f', '#3f4d57', '#6d7a80', '#5a5f5c'];
const SLATE = linear('#4a4c50'), COPPER = linear('#5f7f70'), TAR = linear('#59544f'), PARTY = linear('#5d443a');

const END = Object.fromEntries(Object.entries(ARMS).map(([id, a]) => [id, SQUARE.half + a.length]));
const side = STREET.half + DEEP, aside = 78; // half as long as the streets that cross ours
/** The ground our own city stands on: [x0, z0, x1, z1]. */
const OURS = [
  [-SQUARE.half - DEEP, -SQUARE.half - DEEP, SQUARE.half + DEEP, SQUARE.half + DEEP],
  [-side, -END.timeline, side, END.localhost], [-END.org, -side, END.com, side],
  ...Object.values(QUARTERS).map((q) => q.box),
  [-aside, -END.timeline - BEYOND - HOUSE, aside, -END.timeline], [END.com, -aside, END.com + BEYOND + HOUSE, aside],
  FOOTPRINT,
];
/** Metres from a building's walls to the nearest thing of ours. */
const room = (x, z, w, d) => Math.min(...OURS.map(([x0, z0, x1, z1]) => Math.hypot(Math.max(x0 - x - w / 2, x - w / 2 - x1, 0), Math.max(z0 - z - d / 2, z - d / 2 - z1, 0))));

/** Would it stand in the way of what a street runs towards? Its axis stays free beyond its end, and with distance ever wider, as the eye between
 *  two rows of houses sees it: whoever looks along a street sees what closes it, and the sky. */
const inView = (x, z, w, d) => Object.values(ARMS).some(({ dir, length }) => {
  const past = x * dir.x + z * dir.z - SQUARE.half - length;
  return past > -30 && Math.abs(x * dir.z - z * dir.x) - (dir.x ? d : w) / 2 < 35 + Math.max(0, past - 300) * 0.06;
});

const CEDAR = linear('#6d4b34'), IRON = linear('#26282a');
const barrel = new CylinderGeometry(1.7, 1.8, 3.3, 9), hat = new CylinderGeometry(0.05, 1.95, 1.15, 9, 1, true), leg = new CylinderGeometry(0.09, 0.09, 2.6, 3, 1, true);
function tank(parts, x, y, z, r) {
  const s = r.range(0.85, 1.15);
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) parts.add('metal_painted', leg, { x: x + a * 1.1 * s, y: y + 1.3 * s, z: z + b * 1.1 * s, s, tint: IRON });
  parts.add('wood_painted', barrel, { x, y: y + 4.2 * s, z, s, tint: CEDAR, grime: 0.4 });
  parts.add('wood_painted', hat, { x, y: y + 6.4 * s, z, s, tint: scaleTint(CEDAR, 0.8), grime: 0.5 });
}

/** A house of a few storeys under a cornice, with whatever its landlord has put on the roof. */
function house(far, parts, { x, z, w, d, storeys }, r) {
  const stone = r.chance(0.28), tint = linear(r.pick(stone ? STONE : BRICK)), trim = linear(r.pick(STONE)), storey = r.range(3.2, 3.8), y1 = storey * storeys + 1.7, seed = r.range(0.01, 1);
  const crown = { out: r.range(0.35, 0.75), high: r.range(0.8, 1.3), tint: r.chance(0.1) ? scaleTint(COPPER, 0.7) : trim }, top = y1 + crown.high * 0.7;
  const steep = Math.min(w, d) < 13 && r.chance(0.4);
  far.block({ x, z, w, d, y1, tint, kind: WALL.masonry, storey, bay: r.range(2, 3), seed, crown, roof: TAR });
  if (steep) {
    far.hip({ x, z, w: w - 0.4, d: d - 0.4, y0: top, y1: top + 3.2, w1: w - 3.6, d1: d - 3.6, tint: SLATE, dormers: { bay: r.range(2.2, 2.9), tint: scaleTint(trim, 0.9), seed } });
    far.block({ x: x + (w / 2 - 0.8), z: z + (d / 2 - 0.8) * r.pick([-1, 1]), w: 1.1, d: 1.1, y0: top, y1: top + 4.6, tint: PARTY });
  } else if (storeys > 4 && r.chance(0.16)) tank(parts, x + r.range(-3, 3), top, z + r.range(-3, 3), r);
  else if (r.chance(0.6)) far.block({ x: x + r.range(-2, 2), z: z + r.range(-2, 2), w: 3.4, d: 4.6, y0: top, y1: top + r.range(2.4, 3.2), tint: scaleTint(tint, 0.85) });
}

/** The next streets. They grow with the distance from ours, so nothing leans over the garden walls. */
function neighbours(far, parts, r) {
  const step = 22;
  for (let x = -255; x <= 235; x += step) for (let z = -250; z <= 260; z += step) {
    const w = r.range(13, 20), d = r.range(13, 20), px = x + r.range(-1, 1), pz = z + r.range(-1, 1), free = room(px, pz, w, d), storeys = Math.round(3.4 + Math.min(1, free / 110) * r.range(2, 6) + r.range(0, 1.4));
    if (free > 5 && !r.chance(0.1) && !inView(px, pz, w, d)) house(far, parts, { x: px, z: pz, w, d, storeys }, r);
  }
}

/** The street across the end of one of ours: houses wall to wall, `beyond` metres past it, from `from` to `to` metres right of the axis. */
function crossing(far, parts, id, beyond, from, to, r) {
  const { dir } = ARMS[id], front = END[id] + beyond;
  for (let t = from; t < to - 5;) {
    const wide = Math.min(to - t, r.range(6.5, 10.5)), s = t + wide / 2, past = front + HOUSE / 2;
    house(far, parts, { x: dir.x * past - dir.z * s, z: dir.z * past + dir.x * s, w: dir.x ? HOUSE : wide - 0.1, d: dir.x ? wide - 0.1 : HOUSE, storeys: r.int(3, Math.abs(s) < 40 ? 4 : 5) }, r);
    t += wide;
  }
}

/** Shares of [width, height] from the ground up: how the law of 1916 made towers step back for the light. */
const SETBACKS = [[[1, 0.66], [0.72, 1]], [[1, 0.45], [0.8, 0.76], [0.54, 1]], [[1, 0.36], [0.84, 0.68], [0.62, 0.9], [0.4, 1]], [[1, 0.24], [0.62, 1]]];

/** One tower. Masons finish theirs with a roof or with machines behind a screen, engineers always with machines.
 *  @param {{x, z, wide, deep, tall, made:'stone'|'brick'|'glass', roof:?number[]}} o roof: tint of a pointed one */
function tower(far, parts, { x, z, wide, deep, tall, made, roof }, r) {
  const stone = made !== 'glass', seed = r.range(0.01, 1), tint = linear(r.pick({ stone: STONE, brick: BRICK, glass: STEEL }[made])), storey = r.range(3.5, 4.1), bay = stone ? r.range(2.6, 3.8) : r.range(1.7, 3);
  const shape = stone ? r.pick(SETBACKS) : r.pick([[[1, 1]], SETBACKS[0], SETBACKS[3]]), trim = stone ? linear(r.pick(STONE)) : scaleTint(tint, 0.7);
  let y0 = -0.4, w = wide, d = deep;
  for (const [share, upTo] of shape) {
    const y1 = storey * Math.round((tall * upTo) / storey) + 1.4, high = stone ? 1.5 : 0.8;
    w = wide * share; d = deep * share;
    far.block({ x, z, w, d, y0, y1, tint, kind: stone ? WALL.masonry : WALL.glass, storey, bay, seed, crown: { out: stone ? 0.8 : 0.15, high, tint: trim }, roof: TAR });
    y0 = y1 + high * 0.7;
  }
  if (roof) { const steep = r.range(0.7, 1.5) * w; far.hip({ x, z, w, d, y0, y1: y0 + steep, w1: w * 0.12, d1: d * 0.12, tint: roof }); y0 += steep; }
  else { far.block({ x, z, w: w * 0.62, d: d * 0.62, y0, y1: y0 + 5.5, tint: scaleTint(trim, 0.8), kind: WALL.holes, storey: 1.8, bay: 3 }); y0 += 5.5; }
  if (!r.chance(0.16)) return;
  const mast = r.range(14, 30);
  parts.add('metal_painted', new CylinderGeometry(0.12, 0.55, mast, 5, 1, true), { x, y: y0 + mast / 2, z, tint: IRON });
  parts.add('mast_light', new CylinderGeometry(0.4, 0.4, 0.8, 5), { x, y: y0 + mast, z, tint: [1, 0.06, 0.03] });
}

/** The horizon: towers on both sides of what a street runs towards, and fewer everywhere else. None is near enough for anybody to count its windows,
 *  and none has a twin beside it. */
function horizon(far, parts, r) {
  const stand = [], other = (all, taken) => { const free = all.filter((one) => !taken.includes(one)); return r.pick(free.length ? free : all); };
  const put = (angle, distance) => {
    const x = Math.sin(angle) * distance, z = -Math.cos(angle) * distance, wide = r.range(19, 33), deep = r.range(19, 31), reach = Math.max(wide, deep);
    const tall = r.range(38, 70) + Math.max(0, distance - 200) * r.range(0.05, 0.17), away = (o) => Math.hypot(o.x - x, o.z - z);
    if (room(x, z, wide, deep) < 85 || inView(x, z, wide, deep) || stand.some((o) => away(o) < (o.reach + reach) * 0.62)) return;
    const beside = stand.filter((o) => away(o) < 150), made = other(['stone', 'brick', 'glass'], beside.map((o) => o.made)), roof = made === 'glass' ? null : other([null, null, COPPER, SLATE], beside.map((o) => o.roof));
    stand.push({ x, z, reach, made, roof });
    tower(far, parts, { x, z, wide, deep, tall, made, roof }, r);
  };
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) for (let i = 0; i < 22; i++) put(a + r.pick([-1, 1]) * r.range(0.1, 0.55), r.range(270, 620));
  for (let i = 0; i < 70; i++) put(r.range(-Math.PI, Math.PI), r.range(230, 680));
}

/** @returns {{group:Group}} nothing here can be walked to, entered or bumped into */
export function buildSkyline({ materials }) {
  const r = random('skyline'), far = new Far(), parts = new Batch();
  neighbours(far, parts, r);
  for (const id of ['timeline', 'com']) { crossing(far, parts, id, BEYOND, SPAN[id][1], aside, r); crossing(far, parts, id, BEYOND, -aside, SPAN[id][0], r); }
  crossing(far, parts, 'localhost', QUARTERS.rehearsal.box[3] - END.localhost + 14, -aside, aside, r);
  crossing(far, parts, 'org', -QUARTERS.gardens.box[0] - END.org + 16, -aside, aside, r);
  horizon(far, parts, r);
  raiseDatacentre(far);
  const G = 700; // from above one sees that all of them stand on something
  far.quad([[-G, -0.6, G], [G, -0.6, G], [G, -0.6, -G], [-G, -0.6, -G]], [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], scaleTint(TAR, 0.9));
  const group = new Group();
  group.name = 'skyline';
  const walls = new Mesh(far.build(), materials.get('skyline'));
  walls.name = 'skyline';
  walls.receiveShadow = false;
  group.add(walls, parts.build(materials, { castShadow: false, receiveShadow: false, name: 'skyline-parts' }));
  return { group };
}
