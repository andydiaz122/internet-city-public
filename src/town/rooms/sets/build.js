// Puts a room up from its data (rooms.js): walls, floor, ceiling, and the things of ../props. The frame of a room: x to the right for whoever
// comes in, z toward the door through which one comes, y up; its origin is the middle of the floor.
//   const gathered = await gather(room, { matrix, light, print, pause });   parts for the light, lamps and windows, what moves
//   for (const mesh of meshes(gathered, materials)) …                       one mesh per surface, one at a time
import { Group, Matrix4, Mesh, Vector3 } from 'three/webgpu';
import { Batch, mergeParts, placement } from '../../../geometry/batch.js';
import { linear } from '../../../geometry/colour.js';
import { random } from '../../../geometry/random.js';
import { Mesher, box } from '../../../geometry/shapes.js';
import { THINGS } from '../props/index.js';
import { braces, slate } from './hall.js';
import { placeLight } from './light.js';

const PASSES = new Set(['clear', 'glow', 'print', 'outside']); // light goes through these, or they are too flat to matter
const BACK = linear('#e4e6ea');

/** What a thing of a room is built with. Everything it adds stands where the thing stands. */
export class Kit {
  constructor(site, matrix, batch = site.batch) { this.site = site; this.matrix = matrix; this.batch = batch; }

  get r() { return this.site.r; }

  at(o) { return new Kit(this.site, this.matrix.clone().multiply(o.isMatrix4 ? o : placement(o)), this.batch); }

  /** @param {string} surface  a surface of the city, or one of those that light.js makes itself
   *  @param {object} o  x y z rx ry rz s, tint, grime; clear: light passes it as if it were not there; back: it is seen from the hall and lit by it */
  add(surface, geometry, o = {}) {
    const { site } = this, matrix = this.matrix.clone().multiply(o.matrix ?? placement(o)), name = (o.back ? site.hall : site.light).get(surface);
    this.batch.add(name, geometry, { matrix, tint: o.tint, grime: o.grime, extra: o.extra });
    if (!PASSES.has(surface) && !o.clear && !o.back && !this.batch.moves) site.parts.push({ geometry, matrix, colour: site.colour(surface, o.tint) });
    return this;
  }

  /** Something written or drawn. */
  print(o, draw) { return this.add('print', this.site.print.piece(o, draw), o); }

  /** A lamp or a window, see placeLight in light.js. */
  shine(o) { this.site.lights.push(placeLight(this.matrix, o)); return this; }

  /** A part that moves by itself, turned about this place. @param {(kit:Kit)=>void} make  @param {(group:Group, dt:number, t:number)=>void} turn */
  moving(name, make, turn) {
    const batch = new Batch(); batch.moves = true;
    make(new Kit(this.site, new Matrix4(), batch));
    this.site.movers.push({ name, batch, matrix: this.matrix.clone(), turn });
    return this;
  }
}

/** Where on a wall, seen from inside: u to the right, 0 in the middle. @param {'n'|'e'|'s'|'w'} wall  n is opposite the door */
export function wallFrame({ size: [w, d] }, wall) {
  return { n: { z: -d / 2, long: w, sign: 1, ry: 0 }, s: { z: d / 2, long: w, sign: -1, ry: Math.PI }, w: { x: -w / 2, long: d, sign: -1, ry: Math.PI / 2 }, e: { x: w / 2, long: d, sign: 1, ry: -Math.PI / 2 } }[wall];
}

/** A wall in the plane z = 0 with holes and with paint that changes with height. bands: [{ to: height, tint, grime? }] from below */
function paintedWall(w, h, holes, bands, y0 = 0) {
  const cut = (list) => [...new Set(list.map((v) => +v.toFixed(4)))].sort((a, b) => a - b);
  const xs = cut([-w / 2, w / 2, ...holes.flatMap((o) => [o.x - o.w / 2, o.x + o.w / 2])]), ys = cut([y0, h, ...bands.map((b) => Math.min(h, b.to)), ...holes.flatMap((o) => [o.y, o.y + o.h])]).filter((y) => y >= y0);
  return bands.map((band, k) => {
    const m = new Mesher(), from = k ? bands[k - 1].to : y0;
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
      const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
      if (cy < from || cy > band.to || holes.some((o) => Math.abs(cx - o.x) < o.w / 2 && cy > o.y && cy < o.y + o.h)) continue;
      const [a, b, c, d] = [xs[i], xs[i + 1], ys[j], ys[j + 1]];
      m.quad([a, c, 0], [b, c, 0], [b, d, 0], [a, d, 0], [0, 0, 1], [a, c], [b, c], [b, d], [a, d]);
    }
    return { geometry: m.build(), band };
  }).filter(({ geometry }) => geometry.index.count);
}

const THICK = 0.09; // of a wall of the set

function shell(kit, room) {
  const { size: [w, d, h], openings = [], walls, floor, ceiling } = room;
  for (const side of ['n', 'e', 's', 'w']) {
    const frame = wallFrame(room, side), at = kit.at(frame), own = { ...walls, ...(walls[side] ?? {}) };
    const holes = openings.filter((o) => o.wall === side).map((o) => ({ ...o, x: o.at * frame.sign, y: o.y ?? 0 }));
    const bands = [...(own.lower ? [{ to: own.lower.h, tint: linear(own.lower.tint), grime: own.lower.grime ?? 0.12 }] : []), { to: h, tint: linear(own.tint), grime: own.grime ?? 0.06 }];
    for (const { geometry, band } of paintedWall(frame.long, h, holes, bands)) at.add(band === bands.at(-1) ? own.surface ?? 'stucco' : own.lower.surface ?? own.surface ?? 'stucco', geometry, { tint: band.tint, grime: band.grime });
    // The raw back, for whoever looks at it from the hall: boards, and uprights that keep the wall standing.
    if (kit.site.hall) for (const { geometry } of paintedWall(frame.long + 2 * THICK, h + 0.06, holes.map((o) => ({ ...o, x: -o.x })), [{ to: h + 0.06, tint: BACK }], -0.02)) at.add('plywood', geometry, { z: -THICK, ry: Math.PI, tint: BACK, grime: 0.1, back: true });
    if (kit.site.hall) at.add('plywood', box(frame.long + 2 * THICK, 0.02, THICK), { y: h + 0.05, z: -THICK / 2, tint: BACK, back: true });
    for (const o of holes) THINGS[o.kind](at.at({ x: o.x, y: o.y }), o, room);
    if (own.lower?.rail) for (const [a, b] of free(frame.long, holes.filter((o) => o.y < own.lower.h && o.y + o.h > own.lower.h))) at.add('wood_painted', box(b - a, 0.035, 0.014, { bevel: 0.005 }), { x: (a + b) / 2, y: own.lower.h, z: 0.007, tint: linear(own.lower.rail), grime: 0.14, clear: true });
    if (walls.skirting) for (const [a, b] of free(frame.long, holes.filter((o) => o.y < 0.05), 0.075)) at.add('wood_painted', box(b - a, walls.skirting.h, 0.018, { base: true, bevel: 0.006 }), { x: (a + b) / 2, z: 0.009, tint: linear(walls.skirting.tint), grime: 0.24, clear: true });
  }
  if (kit.site.hall) { braces(kit, room); slate(kit, room); };
  THINGS[`floor_${floor.kind}`](kit, floor, room);
  THINGS[`ceiling_${ceiling?.kind ?? 'plain'}`](kit.at({ y: h }), ceiling ?? {}, room);
}

/** The stretches of a wall that no hole takes away. */
function free(long, holes, margin = 0) {
  let left = -long / 2; const out = [];
  for (const o of [...holes].sort((a, b) => a.x - b.x)) { if (o.x - o.w / 2 - margin > left) out.push([left, o.x - o.w / 2 - margin]); left = o.x + o.w / 2 + margin; }
  if (left < long / 2) out.push([left, long / 2]);
  return out;
}

/** @param o.matrix where the room stands in the world  @param o.hall the light on the raw backs of the walls; none = the walls have no backs, the room stands in a house */
export async function gather(room, { matrix, light, hall = null, print, materials, pause }) {
  const { surfaces } = materials.kit;
  const site = {
    batch: new Batch(), parts: [], lights: [], movers: [], mirrors: [], light, hall, print, r: random(`room ${room.id}`),
    colour(surface, tint = [1, 1, 1]) { const mean = surfaces[surface]?.average ?? (surface === 'polish' ? [0.6, 0.6, 0.6] : [1, 1, 1]); return mean.map((v, i) => Math.min(0.92, v * tint[i])); },
  };
  const kit = new Kit(site, matrix);
  shell(kit, room);
  await pause();
  const carriers = new Map();
  for (const thing of room.things) {
    const make = THINGS[thing.id], carrier = carriers.get(thing.on);
    if (!make) throw new Error(`Nothing is called "${thing.id}" in rooms/props.`);
    if (thing.on && !carrier) throw new Error(`"${thing.id}" lies on "${thing.on}", which stands nowhere before it.`);
    const f = thing.wall && wallFrame(room, thing.wall), ry = thing.ry ?? 0;
    const at = f ? kit.at(f).at({ x: (thing.at ?? 0) * f.sign, y: thing.y ?? 0, z: thing.out ?? 0, ry }) : (carrier?.at ?? kit).at({ x: thing.x, y: (carrier?.top ?? 0) + (thing.y ?? 0), z: thing.z, ry });
    if (thing.key) carriers.set(thing.key, { at, top: thing.top });
    make(at, thing, room);
    await pause();
  }
  if (room.view) { const picture = THINGS[`view_${room.view.kind}`]; print.outside(picture, room.view); light.view.value.set(room.view.wide, room.view.high, room.view.x ?? 0.5, room.view.y ?? 0.4); await pause(); }
  return site;
}

/** One mesh per surface, ready to be shown one after the other. */
export function* meshes(site, materials, name) {
  const mesh = (batch, material, list, matrix) => {
    const m = new Mesh(mergeParts(list), materials.get(material));
    m.name = `${name}:${material}`;
    m.castShadow = m.receiveShadow = false;
    m.matrixAutoUpdate = false;
    if (matrix) m.matrix.copy(matrix);
    return m;
  };
  for (const [material, list] of site.batch.parts) yield { mesh: mesh(site.batch, material, list) };
  for (const mover of site.movers) {
    const group = new Group();
    group.name = `${name}:${mover.name}`;
    const place = new Vector3(), turn = group.quaternion, size = new Vector3();
    mover.matrix.decompose(place, turn, size); group.position.copy(place); group.scale.copy(size);
    group.userData.rest = group.quaternion.clone();
    for (const [material, list] of mover.batch.parts) { const m = mesh(mover.batch, material, list); group.add(m); }
    yield { mesh: group, turn: mover.turn };
  }
}
