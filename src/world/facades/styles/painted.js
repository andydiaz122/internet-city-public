// Small houses of the 1830s and 40s, brick under many coats of paint: six-over-six sashes, shutters, a modest dentil cornice,
// flower boxes, and on some of them the old pitched roof with dormers.
import { linear } from '../../../geometry/colour.js';
import { addPlants } from '../../plants.js';
import { cable, dish, downpipe, wallLamp } from '../clutter.js';
import { shutter } from '../columns.js';
import { cornice, course, PROFILES } from '../crowns.js';
import { fitWindows, raiseWall } from '../dress.js';
import { finish } from '../finish.js';
import { architrave, lintel, sill } from '../heads.js';
import { bays, shift, storeys } from '../house.js';
import { sober } from '../paint.js';
import { closeSides } from '../sides.js';
import { chimney } from '../roofs.js';
import { Sculpt } from '../sculpt.js';
import { dormer, slateSlope } from '../slates.js';
import { sash } from '../windows.js';
import { star } from '../iron.js';
import { quoins } from '../walls.js';

const SHUTTERS = ['#2f4a3c', '#2b3136', '#5b2a26', '#3f5561', '#1f2a26', '#6b7a68', '#4a3b30', '#7a8a8c'];
const TRIMS = ['#efe9dc', '#e9e2d2', '#f4f0e6', '#d9d2c0', '#2c2f30'];

export function painted(house) {
  const { spec, rng, h, w, paint } = house, c = spec.colours, quiet = !spec.site && !spec.sign, grand = Boolean(house.sx); // a corner shows two sides and has to carry them
  const trimHex = quiet ? rng.pick(TRIMS) : c.trim, dark = parseInt(trimHex.slice(1, 3), 16) < 90;
  const look = {
    wall: { material: 'brick_painted', tint: paint('brick_painted', c.wall) }, trimHex, trim: paint('wood_painted', trimHex), stone: paint('stucco', dark ? shift(c.wall, -0.12) : trimHex),
    sash: linear(quiet ? (dark ? '#26292a' : '#efeade') : sober(c.sash)), shutter: c.awning && rng.chance(0.25) ? sober(c.awning) : rng.pick(SHUTTERS),
    grand, shutters: rng.chance(0.72) || grand, panes: rng.pick([[3, 2], [3, 2], [2, 2], [2, 1]]), boxes: rng.chance(0.6), heads: rng.pick(['lintel', 'capped', 'architrave']),
  };
  const all = storeys(h, spec.floors - 1, 0.07), gable = !house.sx && w < 9.2 && all.length > 1 && rng.chance(0.45), attic = gable ? all.at(-1) : null, floors = attic ? all.slice(0, -1) : all;
  const top = attic ? attic.y + 0.38 : h + 0.3, crown = { high: rng.range(0.52, 0.72), out: rng.range(0.34, 0.46) };
  if (grand) Object.assign(crown, { high: 0.94, out: 0.56 });
  for (const front of house.fronts) dressFront(house, front, look, floors, top, crown);
  cornice(house, { y: top - crown.high * 0.98, ...crown, kind: 'classical', material: 'wood_painted', tint: look.trim, dentil: { size: 0.085, gap: 0.07, high: 0.1, out: 0.085 }, brackets: rng.chance(0.25) || grand ? { every: grand ? 0.86 : 0.7, high: crown.high * 0.34, out: crown.out * 0.6, wide: grand ? 0.11 : 0.08 } : null });
  if (attic) house.eaves = attic.y;
  if (attic) pitchedRoof(house, look, attic, top);
  else finish(house, { top, wall: look.wall, chimneys: rng.int(1, 2), tank: 0.03, ads: 0.25 });
}

function dressFront(house, front, look, floors, top, crown) {
  const { rng, spec } = house, b = front.batch, L = front.length, n = Math.max(2, Math.round(L / 2.3)), margin = L > 10 ? 0.5 : 0.12;
  const pitch = (L - 2 * margin) / n, leaf = look.shutters ? Math.min(0.42, (pitch - 0.98) / 2 - 0.09) : 0, w = Math.min(1.02, pitch - 0.7), xs = bays(L, n, margin);
  const openings = floors.flatMap((f) => xs.map((x) => ({ x, y: f.y + 0.72, w, h: Math.min(f === floors.at(-1) ? top - crown.high - f.y - 0.72 - 0.36 : 9, [2.02, 1.86, 1.62][f.i] ?? 1.6), rise: 0, floor: f.y, storey: f.i })));
  raiseWall(b, openings, { ...look.wall, x0: -L / 2, x1: L / 2, y1: top, rng, reveal: 0.13, top: top - crown.high, strength: 0.95, soot: 0.35, lay: house.lay });
  fitWindows(b, openings, { seed: `${spec.seed}${front.main}`, life: 'home', lit: 0.22, tint: look.sash, set: 0.1, unit: (o, i) => sash({ w: o.w, h: o.h, upper: look.panes, lower: look.panes, open: i % 8 === 2 ? 0.15 : 0, variant: i % 3 }) });
  const lost = rng.chance(0.35) ? rng.int(0, openings.length * 2 - 1) : -1; // one shutter fell off years ago and was never replaced
  openings.forEach((o, i) => {
    b.add('stone_trim', sill(o.w, { high: 0.1, out: 0.08, ear: 0.07, deep: 0.12 }), { x: o.x, y: o.y, tint: house.paint('stone_trim', shift(look.trimHex, -0.06)), grime: 0.28 });
    const at = { x: o.x, y: o.y + o.h, tint: look.stone, grime: 0.12 };
    if (look.heads === 'architrave') { b.add('wood_painted', architrave(o.w, o.h, { wide: 0.1, out: 0.03 }), { ...at, y: o.y, tint: look.trim }); if (o.storey === 0) b.add('wood_painted', lintel(o.w, { kind: 'capped', high: 0.12, out: 0.05, ear: 0.13 }), { ...at, y: at.y + 0.09, tint: look.trim }); }
    else b.add('stucco', lintel(o.w, { kind: look.heads === 'capped' ? 'capped' : 'plain', high: 0.21, out: 0.028, ear: 0.13 }), at);
    if (leaf > 0.2) for (const s of [-1, 1]) {
      if (i * 2 + (s + 1) / 2 === lost) continue;
      const skew = rng.chance(0.12) ? rng.range(-0.035, 0.035) : 0;
      b.add('wood_painted', shutter(leaf, o.h + 0.02), { x: o.x + s * (o.w / 2 + leaf / 2 + 0.035), y: o.y - 0.01, z: 0.012, rz: skew, ry: s * -rng.range(0.02, 0.09), tint: linear(look.shutter), grime: rng.range(0.05, 0.25) });
    }
    if (look.boxes && o.storey < 2 && rng.chance(o.storey ? 0.45 : 0.9)) addPlants(b, { kind: 'windowbox', length: o.w + 0.08, height: 0.28, seed: `${spec.seed}${i}`, x: o.x, y: o.y + 0.02, z: 0.03 });
  });
  if (look.grand) for (const s of [-1, 1]) b.add('stucco', quoins({ x: (s * L) / 2, y0: 0.24, y1: top - crown.high, side: s, course: 0.36, long: 0.5, short: 0.32, proud: 0.035, turn: front.turn === s }).build(), { tint: look.stone, grime: 0.12 });
  if (!front.main) return;
  if (look.grand) for (const f of floors.slice(1)) course(house, 'stucco', PROFILES.torus(0.17, 0.08), f.y + 0.06, { tint: look.stone, grime: 0.18 });
  course(house, 'stucco', PROFILES.shelf(0.16, 0.1), 0, { tint: look.stone, grime: 0.2 });
  if (rng.chance(0.4) && !look.grand) course(house, 'brick_painted', PROFILES.band(0.15, 0.04), floors.at(-1).y + 0.12, { tint: look.wall.tint, grime: 0.15 });
  downpipe(b, { x: rng.pick([-1, 1]) * (L / 2 - 0.09), y0: -0.2, y1: top - crown.high - 0.3, tint: rng.chance(0.5) ? look.trim : linear('#4b4a46'), bend: 0 });
  if (rng.chance(0.45)) { const y = floors[0].y + 0.36; cable(b, [[-L / 2 + 0.2, 0.2], [-L / 2 + 0.2, y], [xs[0] + w / 2 + leaf + 0.14, y], [xs[0] + w / 2 + leaf + 0.14, y + 0.7]]); }
  if (rng.chance(0.4)) for (const x of [xs[0] - pitch * 0.42, xs[n - 1] + pitch * 0.42]) b.add('metal_painted', star(0.13), { x, y: floors.at(-1).y + 0.04, tint: linear('#2a2624'), grime: 0.2 });
  if (rng.chance(0.22)) dish(b, { x: xs[n - 1] + pitch * 0.42, y: floors.at(-1).y + 1.2, ry: 0.7 });
}

/** The roof these houses were born with: slates down to the cornice, a ridge along the street, two or three dormers. */
function pitchedRoof(house, look, attic, top) {
  const { up, rng, w, d, h, spec, party } = house, ridgeZ = -d * 0.42, ridge = h + 0.55, eave = top + 0.03;
  const slates = linear(rng.pick(['#5a5d5e', '#4c4f55', '#6a5a50'])), seed = spec.seed;
  up.add('metal_painted', slateSlope(w - 0.3, eave, 0.02, ridge, ridgeZ, { row: 0.24, slate: 0.3, seed }), { tint: slates, grime: 0.15 });
  up.add('metal_painted', new Sculpt().bar([-w / 2 + 0.1, ridge + 0.02, ridgeZ], [w / 2 - 0.1, ridge + 0.02, ridgeZ], 0.24, 0.12, [0, 1, 0]).build(), { tint: linear('#4a4540'), grime: 0.3 });
  const back = new Sculpt();
  back.quad([w / 2 - 0.1, eave, -d], [-w / 2 + 0.1, eave, -d], [-w / 2 + 0.1, ridge, ridgeZ], [w / 2 - 0.1, ridge, ridgeZ], [0, 0.93, -0.37], [0, 0], [w, 0], [w, 7], [0, 7]);
  up.add('metal_painted', back.build(), { tint: slates, grime: 0.3 });
  // Gable walls rise a hand above the slates.
  const m = new Sculpt(), line = [[0, eave + 0.12], [ridgeZ, ridge + 0.2], [-d, eave + 0.12]], foot = eave - 1.2;
  for (const s of [-1, 1]) {
    const x = (s * w) / 2, inner = x - s * 0.2, ring = [[0, foot], ...line, [-d, foot]];
    m.sheet(ring.map(([z, y]) => [z * -s, y]), [x, 0, 0], [0, 0, -s], [0, 1, 0]);
    m.sheet(ring.map(([z, y]) => [z * s, y]), [inner, 0, 0], [0, 0, s], [0, 1, 0]);
    for (let i = 0; i < 2; i++) { const [az, ay] = line[i], [bz, by] = line[i + 1], l = Math.hypot(bz - az, by - ay), n = [0, (az - bz) / l, (by - ay) / l], x0 = Math.min(x, inner), x1 = Math.max(x, inner); m.quad([x0, ay, az], [x1, ay, az], [x1, by, bz], [x0, by, bz], n, [0, 0], [0.2, 0], [0.2, l], [0, l]); }
    m.block(Math.min(x, inner), Math.max(x, inner), foot, eave + 0.12, 0, 0, 'f');
  }
  up.add(party.material, m.build(), { tint: party.tint, grime: 0.25 });
  const n = w > 7.4 && rng.chance(0.4) ? 3 : 2, xs = bays(w - 0.8, n, n === 2 ? 0.45 : 0.1), dw = 0.84, dh = Math.min(1.42, ridge - eave - 0.75), slope = (ridge - eave) / -ridgeZ, set = -0.62, crown = rng.pick(['gable', 'gable', 'flat', 'bow']), dm = dormer(dw, dh, 2.4, crown);
  const list = xs.map((x) => ({ x, y: eave + -set * slope + 0.16, w: dw, h: dh, z: set, floor: attic.y, storey: 9 }));
  for (const o of list) {
    const at = { x: o.x, y: o.y, z: set };
    up.add('wood_painted', dm.trim, { ...at, tint: look.trim, grime: 0.12 }).add('metal_painted', dm.cheeks, { ...at, tint: slates, grime: 0.2 }).add('metal_painted', dm.roof, { ...at, tint: slates, grime: 0.25 }).add('wood_painted', dm.head, { ...at, y: o.y + dm.headY, tint: look.trim, grime: 0.12 });
  }
  fitWindows(up, list, { seed: `${seed}-attic`, life: 'home', lit: 0.35, tint: look.sash, set: 0.07, unit: (o, i) => sash({ w: o.w, h: o.h, upper: look.panes, lower: look.panes, variant: i % 3 }) });
  closeSides(house, { side: eave - 0.02, ads: 0.2 });
  for (const s of rng.chance(0.6) ? [-1, 1] : [rng.pick([-1, 1])]) chimney(house, s * (w / 2 - 0.5), ridgeZ + 0.35, { deck: ridge - 0.75, tint: party.tint, high: rng.range(1.5, 2.2), pots: rng.int(2, 3) });
}
