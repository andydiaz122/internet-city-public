// One ground floor from start to finish.
import { placement } from '../../geometry/batch.js';
import { linear } from '../../geometry/colour.js';
import { random } from '../../geometry/random.js';
import { wallOf } from '../facades/paint.js';
import { addressOf, overTheDoor } from './addresses.js';
import { quietDoor, shopDoor, shutter } from './bays.js';
import { awnings, lamps } from './dress.js';
import { buildFront, designOf, stoneTint } from './fronts.js';
import { roomBehind } from './inside.js';
import { post, slab } from './kit.js';
import { cornerSign, DESIGNS, shopLayout, sideLayout, TOP } from './layout.js';
import { hangingSign, writeName, writing } from './names.js';
import { outside } from './outside.js';
import { sideView } from './parts.js';
import { faceStreet } from './room.js';
import { buildStoop } from './stoop.js';
import { lookOf } from './trades.js';

/** House numbers run up the street, even on one side and odd on the other. */
function houseNumber(spec) {
  const m = /-(left|right)-(\d+)/.exec(spec.id);
  return String(m ? 2 * Number(m[2]) + (m[1] === 'left' ? 1 : 0) : random(spec.id + '-number').int(1, 9));
}

const HOURS = [
  [
    ['OPEN', 'grotesque', 0.24, '#2f5d4a'], ['Mon to Sun', 'gill', 0.15], ['00:00 to 23:59', 'gill', 0.17], ['down for', 'script', 0.14],
    ['maintenance 24:00', 'gill', 0.12],
  ],
  [['OPEN', 'grotesque', 0.26, '#2f5d4a'], ['weekdays 9 to 5', 'gill', 0.16], ['weekends also', 'gill', 0.16], ['push to refresh', 'script', 0.17]],
];

const SHUT = [['CLOSED', 'grotesque', 0.26, '#a8322a'], ['back soon', 'script', 0.2], ['Dec 2009', 'typewriter', 0.14]];

/** Material and tint of the wall upstairs, which arched fronts and row houses carry on down to the ground. */
export const masonry = (spec, ctx) => wallOf(spec, ctx.materials?.kit?.surfaces || {});

/** Side walls that nobody else covers, and a back wall, so no light falls in from behind. The lid closes the crack to the wall above. */
function shell(b, spec, { material, tint }) {
  const { width: w, depth: d } = spec, c = cornerSign(spec), top = TOP;
  b.add('stone_trim', slab(w - 0.044, 0.02, 0.34), { y: top - 0.012, z: -0.16, tint: [0.3, 0.3, 0.32], grime: 0.4 });
  if (c) sideView(b, spec).add('stone_trim', slab(d - 0.044, 0.02, 0.34), { y: top - 0.013, z: -0.16, tint: [0.3, 0.3, 0.32], grime: 0.4 });
  if (spec.left < top && c >= 0) b.add(material, post(0.24, top, d - 0.02), { x: -w / 2 + 0.137, z: -d / 2 - 0.005, tint, grime: 0.15 });
  if (spec.right < top && c <= 0) b.add(material, post(0.24, top, d - 0.02), { x: w / 2 - 0.137, z: -d / 2 - 0.005, tint, grime: 0.15 });
  b.add(material, post(w - 0.05, top, 0.2), { z: -d + 0.12, tint, grime: 0.15 });
}

function buildShop(batch, spec, ctx) {
  const look = lookOf(spec), L = shopLayout(spec, look.design, look.plan), b = batch.at({}), c = cornerSign(spec), number = houseNumber(spec);
  const paint = linear(look.paint),
    stone = stoneTint(spec),
    wall = masonry(spec, ctx),
    masonryFront = ['arch', 'stone', 'landmark', 'tile'].includes(look.design);
  const s = {
    b,
    ctx,
    r: random(spec.seed + '-front'),
    L,
    look,
    spec,
    side: false,
    face: designOf(L.design).face,
    stone,
    wall,
    paint,
    trim: linear(look.trim),
    sash: masonryFront && spec.colours.sash ? linear(look.quiet ? look.paint : spec.colours.sash) : paint,
    hours: spec.enter ? random(spec.seed + 'hours').pick(HOURS) : look.closed ? SHUT : HOURS[1],
  };
  faceStreet(b);
  buildFront(s);
  let door = null;
  const doors = (t) => {
    for (const bay of t.L.bays) {
      if (bay.kind === 'door') {
        const made = shopDoor(t, bay, { number });
        if (!t.side) door = made;
        if (spec.enter && !t.side) overTheDoor(t, bay, addressOf(spec));
      }
      if (bay.kind === 'flat' || bay.kind === 'side') quietDoor(t, bay, { number: bay.kind === 'flat' ? number + 'A' : '' });
      if (bay.kind === 'shutter') shutter(t, bay);
    }
  };
  doors(s);
  const obstacles = [];
  if (c) {
    // Second front. The room behind the main one reaches back to the first pier on this side, so you can look right through the corner.
    const side = sideLayout(spec, L.design, L), t = { ...s, b: sideView(b, spec), L: side, side: true, r: random(spec.seed + '-side') }, D = spec.depth;
    const party = (c > 0 ? side.piers[1] : side.piers.at(-2)).x, depth = D / 2 - Math.abs(party) - DESIGNS[L.design].pane - 0.05, end = (c * D) / 2;
    buildFront(t);
    doors(t);
    roomBehind(s, { open: c > 0 ? 'right' : 'left', depth, seen: [-L.length / 2, L.length / 2] });
    faceStreet(t.b);
    roomBehind(Object.assign(t, c > 0 ? { from: party + 0.01 } : { to: party - 0.01 }), { seen: [Math.min(-end, party), Math.max(-end, party)] });
    awnings(t);
    writeName(t);
    const at = (o) => ({ x: (c * spec.width) / 2 + c * o.z, z: -D / 2 - c * o.x, w: o.d, d: o.w });
    obstacles.push(...outside({ ...t, look: { ...look, out: ['pots', 'bench'] } }).map(at));
  } else roomBehind(s);
  faceStreet(b);
  writeName(s);
  awnings(s);
  hangingSign(s);
  lamps(s);
  writing(s);
  obstacles.push(...outside(s));
  shell(b, spec, wall);
  return finished(L.page, door || { x: 0, width: 1 }, obstacles, spec.ground === 'garage');
}

/** @param {boolean} rolls  a garage: its page hangs behind a roller door (../rollers.js), which reaches from the paving to `height` */
const finished = (p, door, obstacles, rolls = false) => ({
  page: p && { matrix: placement({ x: p.x, y: p.y, z: p.z }), width: p.w, height: p.h },
  roller: rolls && p ? { matrix: placement({ x: p.x, z: p.z + 0.12 }), width: p.w + 0.1, height: p.y + p.h / 2 + 0.05 } : null,
  door,
  obstacles,
});

/** The ground floor of any building of the plan. */
export function buildGround(batch, spec, ctx) {
  if (spec.ground !== 'stoop') return buildShop(batch, spec, ctx);
  const wall = masonry(spec, ctx),
    { page, door, obstacles } = buildStoop(batch, spec, ctx, { wall, number: spec.site === 'home' ? spec.sign : houseNumber(spec), address: addressOf(spec) });
  shell(batch, spec, wall);
  return finished(page, door, obstacles);
}
