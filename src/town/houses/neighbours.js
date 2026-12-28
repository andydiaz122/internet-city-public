// Whoever lives next door: the post office and the club, whose flanks close the corners of the square, and the houses along Main Street and South Lane.
// They are seen from the square and never entered, so none of them has a door that somebody could try.
import { Mesh } from 'three/webgpu';
import { linear } from '../../geometry/colour.js';
import { random } from '../../geometry/random.js';
import { WALL } from '../../materials/recipes/skyline.js';
import { downpipe } from '../../world/facades/clutter.js';
import { fitWindows, raiseWall } from '../../world/facades/dress.js';
import { lintel, sill } from '../../world/facades/heads.js';
import { painter } from '../../world/facades/paint.js';
import { chimney } from '../../world/facades/roofs.js';
import { Sculpt, sweep } from '../../world/facades/sculpt.js';
import { slateSlope } from '../../world/facades/slates.js';
import { sash } from '../../world/facades/windows.js';
import { raisedWord } from '../../world/shopfronts/letters3d.js';
import { addPlants } from '../../world/plants.js';
import { Far } from '../../world/skyline/far.js';
import { PAVING, HOUSES } from '../plan.js';
import { gutter, ridge, shutters } from './parts.js';

/** The four walls of a box: middle of the wall, which way it looks, how long it is. Local +x is to the right for whoever looks at it. */
const wallOf = ([x0, z0, x1, z1], side) => ({
  s: { x: (x0 + x1) / 2, z: z1, ry: 0, w: x1 - x0 }, n: { x: (x0 + x1) / 2, z: z0, ry: Math.PI, w: x1 - x0 },
  e: { x: x1, z: (z0 + z1) / 2, ry: Math.PI / 2, w: z1 - z0 }, w: { x: x0, z: (z0 + z1) / 2, ry: -Math.PI / 2, w: z1 - z0 },
})[side];

/** A plain house on the box. sides: { s: { at: [x of each window], rows: [[y, height], …], wide } } for the walls that show any; the others are closed.
 *  roof: { along: 'x'|'z', high, hex, over } with its ridge along that axis. */
function plain(ctx, name, box, { h, material = 'stucco', hex, k = 0.66, trim = '#d9cfb8', sides = {}, roof, green = null, chimneys = [], lit = 0.3 }) {
  const rng = random(`town ${name}`), paint = painter(ctx.materials.kit.surfaces), tint = paint(material, hex, k), stone = paint('stone_trim', trim, 0.62), up = ctx.batch.at({ y: PAVING });
  for (const side of 'snew') {
    const wall = wallOf(box, side), b = up.at({ x: wall.x, z: wall.z, ry: wall.ry }), half = wall.w / 2, o = sides[side];
    b.add(material, new Sculpt().block(-half, half, -0.3, 0, 0, 0, 'f').build(), { tint, grime: 0.6 });
    if (!o) { b.add(material, new Sculpt().block(-half, half, 0, h, 0, 0, 'f').build(), { tint, grime: 0.3 }); continue; }
    const openings = o.rows.flatMap(([y, high], floor) => o.at.map((x) => ({ x, y, w: o.wide ?? 0.95, h: high, rise: 0, floor })));
    raiseWall(b, openings, { material, tint, x0: -half, x1: half, y1: h, rng, reveal: 0.16, top: h, soot: 0.35, strength: 0.7, foot: 0.25 });
    fitWindows(b, openings, { seed: `${name}${side}`, life: 'home', lit, span: 1, dirt: 0.25, tint: linear('#e4dcc8').map((v) => v * 0.6), set: 0.11, unit: (q, i) => sash({ w: q.w, h: q.h, upper: [2, 2], lower: [2, 2], variant: i % 3 }) });
    for (const q of openings) {
      b.add('stone_trim', sill(q.w, { high: 0.09, out: 0.07, ear: 0.07, deep: 0.14 }), { x: q.x, y: q.y, tint: stone, grime: 0.25 });
      if (!green) b.add('stone_trim', lintel(q.w, { high: 0.18, out: 0.02, ear: 0.1 }), { x: q.x, y: q.y + q.h, tint: stone, grime: 0.18 });
      else shutters(b, q, { tint: linear(green).map((v) => v * 0.85), rng, wide: q.w / 2 });
    }
  }
  if (roof) cover(up, rng, paint, box, h, roof);
  for (const [x, z, high = 1.6] of chimneys) chimney({ up, rng }, x, z, { high, wide: 0.85, deep: 0.55, pots: 2, deck: h + roof.high * 0.55, tint: paint('brick', '#8a5a45', 0.8) });
  return { up, rng, paint };
}

/** Two slopes of tiles or slates and the walls under their ends. */
function cover(up, rng, paint, [x0, z0, x1, z1], h, { along, high, hex, over = 0.28, gable = 'stucco', gableHex = '#cbb894' }) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, tint = paint('stucco', hex, 0.78), [long, run, turn] = along === 'x' ? [x1 - x0, (z1 - z0) / 2, 0] : [z1 - z0, (x1 - x0) / 2, Math.PI / 2], drop = (over * high) / run;
  for (const s of [0, Math.PI]) up.at({ x: cx, z: cz, ry: turn + s }).add('stucco', slateSlope(long + 0.24, h - drop + 0.05, run + over, h + high, 0, { row: 0.34, slate: 0.36, seed: `cover ${cx} ${s}` }), { tint, grime: 0.18 });
  for (const s of [0, Math.PI]) {
    const end = up.at({ x: cx, z: cz, ry: turn + Math.PI / 2 + s });
    end.add(gable, new Sculpt().sheet([[-run, h - 0.02], [run, h - 0.02], [0, h + high - 0.03]], [0, 0, long / 2], [1, 0, 0], [0, 1, 0]).build(), { tint: paint(gable, gableHex, 0.62), grime: 0.25 });
    for (const q of [-1, 1]) end.add('wood_painted', new Sculpt().bar([q * (run + over), h - drop - 0.06, long / 2 + 0.1], [0, h + high - 0.06, long / 2 + 0.1], 0.04, 0.17, [q * high, run, 0]).build(), { tint: linear('#3c3a34'), grime: 0.3 });
  }
  const a = along === 'x' ? [[x0 - 0.1, h + high + 0.02, cz], [x1 + 0.1, h + high + 0.02, cz]] : [[cx, h + high + 0.02, z0 - 0.1], [cx, h + high + 0.02, z1 + 0.1]];
  ridge(up, ...a, { tint, rng });
  for (const s of [0, Math.PI]) {
    const eaves = up.at({ x: cx, z: cz, ry: turn + s }), l = Math.hypot(run, high), a = long / 2 + 0.1;
    gutter(eaves, { x0: -long / 2, x1: long / 2, y: h - drop + 0.03, z: run + over - 0.03, tint: linear('#4b4f4c') });
    // Whoever stands below sees boards under the edge of the roof, and the board that carries the gutter.
    const boards = new Sculpt().quad([-a, h, run - 0.01], [a, h, run - 0.01], [a, h - drop, run + over], [-a, h - drop, run + over], [0, -run / l, -high / l], [0, 0], [2 * a, 0], [2 * a, over], [0, over]);
    eaves.add('wood_painted', boards.block(-a, a, h - drop - 0.03, h - drop + 0.08, run + over - 0.03, run + over - 0.01, 'fu').build(), { tint: linear('#6a6152'), grime: 0.3 });
  }
}

export function neighbours(ctx) {
  const { batch, fine } = ctx, front = HOUSES.post.box[3], corner = HOUSES.bar.box[3], shows = front - corner; // how much of its flank stands free beside the bar
  // The post office: yellow render, green shutters. On the square one only sees its flank with one window and a downpipe.
  const post = plain(ctx, 'post', HOUSES.post.box, {
    h: 7.3, hex: '#d3b27c', green: '#46604f', lit: 0.5, chimneys: [[-13.4, -8.2]],
    sides: { s: { at: [-1.7, 1.7], rows: [[1.0, 1.7], [4.4, 1.5]], wide: 1.05 }, e: { at: [-3.0], rows: [[4.4, 1.5]], wide: Math.min(0.95, shows / 2 - 0.08) } }, roof: { along: 'z', high: 2.7, hex: '#8a4e3a', gableHex: '#d3b27c' },
  });
  const name = raisedWord('POST', { face: 'futuraBold', height: 0.5, depth: 0.03, spacing: 0.3, maxWidth: 2.4 });
  post.up.at({ x: -13.5, z: front }).add('metal_painted', name.geometry, { y: 3.55, z: 0.01, tint: linear('#2c3a34') });
  // This corner stands at the edge of the first picture anybody sees: a foot of stone, a ledge that runs round, flowers at every window.
  const face = post.up.at({ x: -13.5, z: front }), trim = post.paint('stone_trim', '#d9cfb8', 0.56), foot = post.paint('stone_trim', '#94876f', 0.6);
  face.add('stone_trim', new Sculpt().slab(-3, 3.05, 0, 0.46, 0, 0.05, 0.016, 'lrt').build(), { tint: foot, grime: 0.42 });
  face.add('stone_trim', new Sculpt().slab(-3, 3.07, 3.16, 3.29, 0, 0.07, 0.02, 'lrtu').build(), { tint: trim, grime: 0.25 });
  const flank = post.up.at({ x: -10.5, z: (front + corner) / 2, ry: Math.PI / 2 });
  flank.add('stone_trim', new Sculpt().slab(-shows / 2, shows / 2, 0, 0.46, 0, 0.05, 0.016, 'lrt').build(), { tint: foot, grime: 0.42 });
  flank.add('stone_trim', new Sculpt().slab(-shows / 2, shows / 2, 3.16, 3.29, 0, 0.07, 0.02, 'lrtu').build(), { tint: trim, grime: 0.25 });
  // A seed also picks the paint of a box. No white one down here: with green hanging over it, it reads as torn letters on this yellow.
  for (const x of [-1.7, 1.7]) for (const y of [1.0, 4.4]) addPlants(fine.at({ x: -13.5, y: PAVING, z: front }), { kind: 'windowbox', length: 1.08, height: 0.4, seed: `post box ${x > 0 && y < 2 ? 'c ' : ''}${x} ${y}`, plant: y > 2 ? 'mums' : x > 0 ? 'heather' : 'greens', brackets: true, x, y: y - 0.11, z: 0.19 });
  downpipe(post.up.at({ x: -10.5, z: front - 0.35, ry: Math.PI / 2 }), { x: 0, y0: 0, y1: 6.9, z: 0.12, tint: linear('#4b4f4c') });
  // The club: dark red brick with ivy on the corner.
  plain(ctx, 'club', HOUSES.club.box, {
    h: 6.4, material: 'brick', hex: '#8a5a48', k: 0.8, trim: '#d6c9ae', chimneys: [[-13, 8.4], [-18, 8.6]],
    sides: { n: { at: [-3.6, -1.2, 1.2, 3.6], rows: [[1.0, 1.7], [4.0, 1.5]] }, e: { at: [3.05], rows: [[1.05, 1.6], [4.0, 1.5]] } }, roof: { along: 'x', high: 3.0, hex: '#5d6166', gable: 'brick', gableHex: '#8a5a48' },
  });
  addPlants(fine.at({ x: -10.5, y: PAVING, z: 4.72, ry: Math.PI / 2 }), { kind: 'ivy', width: 1.3, height: 5.2, seed: 'club ivy', x: 0, y: 0, z: 0.03 });
  // Main Street, north side in the sun and south side against it, then South Lane.
  const row = (id, box, o) => plain(ctx, id, box, o), xs = (w, n) => Array.from({ length: n }, (_, i) => -w / 2 + (w * (i + 0.5)) / n);
  row('n2', [-24.4, -14, -16.5, -4], { h: 8.5, hex: '#c9927a', trim: '#e2d8c2', sides: { s: { at: xs(7.9, 3), rows: [[0.95, 1.7], [3.9, 1.6], [6.5, 1.3]] }, e: { at: [], rows: [] } }, roof: { along: 'x', high: 2.6, hex: '#8d4b35', gableHex: '#c9927a' }, chimneys: [[-18, -9]] });
  row('n3', [-31.6, -14, -24.4, -4], { h: 5.9, hex: '#dcd3bd', green: '#6a4a3a', sides: { s: { at: xs(7.2, 3), rows: [[0.95, 1.5], [3.7, 1.3]] } }, roof: { along: 'x', high: 3.0, hex: '#5f6468' }, chimneys: [[-30.6, -9]] });
  row('n4', [-41, -14, -31.6, -4], { h: 7.8, material: 'brick', hex: '#a5664a', k: 0.85, sides: { s: { at: xs(9.4, 4), rows: [[0.95, 1.7], [3.9, 1.6]] }, e: { at: [], rows: [] } }, roof: { along: 'x', high: 2.8, hex: '#55595d', gable: 'brick', gableHex: '#a5664a' }, chimneys: [[-34, -9], [-39.4, -9]] });
  row('s2', [-28, 4, -20.5, 14], { h: 7.7, hex: '#b9c0a4', green: '#4b5b4a', sides: { n: { at: xs(7.5, 3), rows: [[0.95, 1.6], [3.9, 1.5]] }, e: { at: [], rows: [] } }, roof: { along: 'x', high: 2.8, hex: '#8f4d36' }, chimneys: [[-22, 9]] });
  row('s3', [-36.5, 4, -28, 14], { h: 5.6, material: 'brick', hex: '#8f5b45', k: 0.85, sides: { n: { at: xs(8.5, 3), rows: [[0.95, 1.5], [3.4, 1.3]] } }, roof: { along: 'x', high: 3.0, hex: '#5a5e62', gable: 'brick', gableHex: '#8f5b45' }, chimneys: [[-35.4, 9]] });
  row('s4', [-46, 4, -36.5, 14], { h: 7.4, hex: '#d8c190', sides: { n: { at: xs(9.5, 4), rows: [[0.95, 1.7], [4.1, 1.5]] }, e: { at: [], rows: [] } }, roof: { along: 'x', high: 2.6, hex: '#7f4632' } });
  row('end', [-62, -9.5, -52, 3.5], { h: 7.2, hex: '#d6b98a', green: '#4a5d54', sides: { e: { at: [-4.6, -1.6, 1.6, 4.6], rows: [[0.95, 1.7], [4.0, 1.5]] } }, roof: { along: 'z', high: 3.4, hex: '#8d4b35' }, chimneys: [[-57, -6]] });
  row('w2', [-10.5, 24.5, -3, 33.5], { h: 5.7, hex: '#dccba6', green: '#5a4a3c', sides: { e: { at: xs(9, 3), rows: [[0.95, 1.5], [3.5, 1.3]] }, n: { at: [], rows: [] } }, roof: { along: 'z', high: 3.0, hex: '#8d4b35' } });
  row('e2', [3, 17, 11, 26.5], { h: 6.6, hex: '#c7a07c', sides: { w: { at: xs(9.5, 3), rows: [[0.95, 1.6], [3.8, 1.5]] } }, roof: { along: 'z', high: 2.6, hex: '#5d6166' }, chimneys: [[7, 22]] });
  row('e3', [3, 26.5, 11, 37], { h: 5.4, material: 'brick', hex: '#94533c', k: 0.85, sides: { w: { at: xs(10.5, 3), rows: [[0.95, 1.5], [3.4, 1.2]] } }, roof: { along: 'z', high: 2.8, hex: '#7f4632', gable: 'brick', gableHex: '#94533c' } });
  row('lane end', [-8.5, 48, 9.5, 57], { h: 6.4, hex: '#cfae84', green: '#55685c', sides: { n: { at: [-6.6, -3.9, -1.2, 1.5, 4.2, 6.9], rows: [[0.95, 1.6], [3.8, 1.4]] } }, roof: { along: 'x', high: 3.2, hex: '#7f4632' }, chimneys: [[-5, 52], [6, 52]] });
  // Garden wall on the west side of South Lane, with a coping, and hedges and trees behind it.
  const wall = batch.at({ x: -3, y: PAVING, z: 20.75, ry: Math.PI / 2 }), paint = painter(ctx.materials.kit.surfaces), brick = new Sculpt();
  brick.block(-3.75, 3.75, 0, 2.1, -0.24, 0, 'fb');
  wall.add('brick', brick.build(), { tint: paint('brick', '#94593f', 0.85), grime: 0.35 });
  wall.add('limestone', sweep([[0, 0], [0.05, 0], [0.05, 0.05], [-0.12, 0.13], [-0.29, 0.05], [-0.29, 0]], [[-3.75, 0], [3.75, 0]], { y: 2.1 }).build(), { tint: paint('limestone', '#b5a98f', 0.7), grime: 0.4 });
}

/** Roofs behind the roofs, in one draw: nobody gets near enough to count their windows. */
export function backdrop({ materials }) {
  const far = new Far(), r = random('town backdrop'), brick = ['#7d4a39', '#94694f', '#a07f66', '#b59a78', '#c0a888'], slate = ['#4a4c50', '#6d3f2f', '#74432f'];
  const house = (x, z, w, d, storeys) => {
    const y1 = 3.1 * storeys + 0.8, tint = linear(r.pick(brick)), seed = r.range(0.01, 1);
    far.block({ x, z, w, d, y1, tint, kind: WALL.masonry, storey: 3.05, bay: r.range(2, 2.8), seed, crown: { out: 0.3, high: 0.4, tint: linear('#cbbfa6') } });
    far.hip({ x, z, w: w + 0.3, d: d + 0.3, y0: y1 + 0.25, y1: y1 + r.range(2.6, 3.6), w1: w > d ? w - d * 0.8 : 0.6, d1: w > d ? 0.6 : d - w * 0.8, tint: linear(r.pick(slate)) });
    far.block({ x: x + w * r.range(-0.25, 0.25), z: z + d * 0.12, w: 0.9, d: 0.7, y0: y1 + 1, y1: y1 + 4.2, tint: linear('#6b4335') });
  };
  // A ring of them round the square, two deep, none in the two streets.
  const taken = Object.values(HOUSES).map((h) => h.box);
  for (let x = -96; x <= 88; x += 12.5) for (let z = -84; z <= 92; z += 12.5) {
    const px = x + r.range(-1.5, 1.5), pz = z + r.range(-1.5, 1.5), w = r.range(7.5, 11), d = r.range(7.5, 11);
    const main = pz + d / 2 > -15 && pz - d / 2 < 15.5 && px < -8 && px > -64, lane = px + w / 2 > -12 && px - w / 2 < 12.5 && pz > 5 && pz < 56;
    if (main || lane || r.chance(0.16) || Math.hypot(px, pz) > 98) continue;
    if (taken.some(([x0, z0, x1, z1]) => px + w / 2 > x0 - 1.2 && px - w / 2 < x1 + 1.2 && pz + d / 2 > z0 - 1.2 && pz - d / 2 < z1 + 1.2)) continue;
    house(px, pz, w, d, r.pick([2, 2, 2, 3]));
  }
  // The tower at the far end of Main Street, a little to one side of its axis.
  const tx = -84, tz = -6.5, stone = linear('#b9a98a');
  far.block({ x: tx, z: tz, w: 5.4, d: 5.4, y1: 17, tint: stone, kind: WALL.plain, crown: { out: 0.35, high: 0.6, tint: linear('#cbbfa6') } });
  far.block({ x: tx, z: tz, w: 4.6, d: 4.6, y0: 17.3, y1: 21.4, tint: stone, kind: WALL.masonry, storey: 4.0, bay: 2.3, seed: 0.4, crown: { out: 0.3, high: 0.5, tint: stone } });
  far.hip({ x: tx, z: tz, w: 5.0, d: 5.0, y0: 21.7, y1: 31, tint: linear('#4d5f58') });
  const G = 220;
  far.quad([[-G, -0.4, G], [G, -0.4, G], [G, -0.4, -G], [-G, -0.4, -G]], [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], linear('#4e4a40'));
  const mesh = new Mesh(far.build(), materials.get('skyline'));
  mesh.name = 'town backdrop';
  mesh.receiveShadow = false;
  return { mesh, triangles: far.triangles };
}
