// The bar: one room, eleven places to sit, and a piano. Everything is in the coordinates of the town.
//   const bar = await buildBar({ materials, engine });     before engine.pipeline.prepare(): the room brings its own light along
import { DynamicDrawUsage, Group, InstancedMesh, Matrix4 } from 'three/webgpu';
import { openRooms } from '../../engine/light/rooms.js';
import { Batch, mergeParts, placement } from '../../geometry/batch.js';
import { box, turned } from '../../geometry/shapes.js';
import { createSigns } from '../../materials/signs.js';
import { FLAME } from '../../world/indoors/lamps.js';
import { GLASSES, saucer } from '../../world/indoors/vessels.js';
import { backShelf, counter, kitchenEnd } from './bar/counter.js';
import { lightRoom } from './bar/light.js';
import { barMaterials } from './bar/materials.js';
import { ABOUT, COUNTER, FLOOR, PIANO, ROOM, ROUND, SEATS, STOOL, TABLES, TWO } from './bar/plan.js';
import { hangLamps } from './bar/hang.js';
import { piano } from './bar/piano.js';
import { shell } from './bar/shell.js';
import { chairs, cupAt, drinkOf, onTables, roundTable, smallTable } from './bar/table.js';
import { CLOCK, things } from './bar/things.js';

const AFTERNOON = 16 * 60 + 34; // minutes after midnight when one comes in; the clock on the wall is fast
/** round: minutes in which a hand goes round once */
const HANDS = [{ round: 720, long: CLOCK.r * 0.5, wide: 0.009 }, { round: 60, long: CLOCK.r * 0.76, wide: 0.006 }, { round: 1, long: CLOCK.r * 0.8, wide: 0.002 }];
const NOISE = 0.35; // how loud it is in here, 0 to 1: a few voices, a glass, no music

const NOWHERE = new Matrix4().makeScale(0, 0, 0);

/** One mesh per kind of glass, one instance per glass, so that a hand can take each of them. */
function drinks(materials, group) {
  const kinds = new Map(), cups = new Map();
  for (const seat of SEATS) { const kind = drinkOf(seat); kinds.set(kind, [...(kinds.get(kind) ?? []), seat]); }
  for (const [kind, seats] of kinds) {
    const batch = new Batch();
    GLASSES[kind](batch);
    for (const [name, parts] of batch.parts) {
      const mesh = new InstancedMesh(mergeParts(parts), materials.get(name), seats.length);
      Object.assign(mesh, { name: `bar ${kind}`, castShadow: false, receiveShadow: true, frustumCulled: false });
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      seats.forEach((seat, i) => {
        const top = (seat.table === 'counter' ? COUNTER.h : TABLES.find((t) => t.id === seat.table).h) + FLOOR, { x, z } = cupAt(seat), stands = placement({ x, y: top + 0.0018, z, ry: seat.ry + 0.6 });
        mesh.setMatrixAt(i, stands);
        const cup = cups.get(seat.id) ?? { kind, matrix: stands, meshes: [] };
        cup.meshes.push([mesh, i]);
        cups.set(seat.id, cup);
      });
      group.add(mesh);
    }
  }
  return (id) => {
    const cup = cups.get(id);
    if (!cup) return null;
    /** Puts the glass somewhere else, into a hand for example; without a matrix back to where it stood, with null out of sight. */
    const move = (matrix = cup.matrix) => { for (const [mesh, i] of cup.meshes) { mesh.setMatrixAt(i, matrix ?? NOWHERE); mesh.instanceMatrix.needsUpdate = true; } };
    return { kind: cup.kind, matrix: cup.matrix, move };
  };
}

/** @returns {Promise<{still:Group[], moving:Group[], obstacles:object[], tall:object[], box:object, seats:object[], tables:object[], cups:(seatId:string)=>({matrix:Matrix4, kind:string, move:(matrix?:Matrix4)=>void}|null), noise:number, update:(dt:number, t:number)=>void}>} */
export async function buildBar({ materials, engine }) {
  const batch = new Batch(), signs = createSigns(materials, { size: 1536 }), extra = barMaterials(materials);
  shell(batch, signs);
  roundTable(batch); smallTable(batch); chairs(batch);
  for (const seat of SEATS) if (drinkOf(seat) === 'tea') { const { x, z } = cupAt(seat), { h } = seat.table === 'counter' ? COUNTER : TABLES.find((t) => t.id === seat.table); saucer(batch.at({ x, y: FLOOR + h + 0.0018, z, ry: seat.ry + 0.6 })); }
  const instrument = piano(batch, signs), candles = [...onTables(batch, signs), instrument.candle], hung = [...hangLamps(batch), instrument.lamp];
  extra.mirror(hung.map(({ at, size }) => ({ at, colour: [1, 0.72, 0.42], near: size * 1.2 })));
  counter(batch, signs); kitchenEnd(batch, signs); things(batch, signs);
  const lamps = [...hung, ...backShelf(batch, signs)];
  signs.finish();
  const still = batch.build(materials, { name: 'bar' }), moving = new Group();
  moving.name = 'bar, what moves';
  moving.userData.bake = false;
  const cups = drinks(materials, moving);
  for (const id of ['bar-1', 'bar-3']) cups(id).move(null); // nobody has ordered there yet
  const flames = new InstancedMesh(one('lamp_glow', turned(FLAME, 8), { tint: [1, 0.66, 0.28], grime: 1 }), materials.get('lamp_glow'), candles.length);
  const hands = new InstancedMesh(one('china', box(1, 1, 0.0015, { base: true }), { tint: [0.012, 0.011, 0.01] }), materials.get('china'), HANDS.length);
  Object.assign(flames, { name: 'flames', castShadow: false, frustumCulled: false });
  Object.assign(hands, { name: 'hands of the clock', castShadow: false, frustumCulled: false });
  moving.add(flames, hands);
  const light = lightRoom(openRooms(engine), { lamps, candles });

  const footprint = (x, z, w, d, top, ry = 0) => ({ matrix: placement({ x, y: FLOOR, z, ry }), w, d, top: FLOOR + top });
  return {
    still: [still], moving: [moving],
    obstacles: [
      footprint(ROUND.x, ROUND.z, ROUND.r * 1.7, ROUND.r * 1.7, ROUND.h), footprint(TWO.x, TWO.z, TWO.w, TWO.d, TWO.h),
      footprint(COUNTER.x, COUNTER.z, COUNTER.w, COUNTER.d, COUNTER.h), footprint(PIANO.x, PIANO.z, PIANO.d, PIANO.w, PIANO.h),
      ...SEATS.map((s) => (s.kind === 'stool' ? footprint(s.x, s.z, 0.34, 0.34, STOOL) : footprint(s.x, s.z, 0.42, 0.42, 0.95, s.ry))),
      ...Object.values(ABOUT).map((o) => footprint(o.x, o.z, o.w, o.d, o.h)),
    ],
    tall: [], box: { ...ROOM }, seats: SEATS.map((s) => ({ ...s })), tables: TABLES.map((t) => ({ ...t })), cups, noise: NOISE,
    triangles: batch.triangles,
    update(dt, t) {
      const levels = candles.map((_, i) => 1 + 0.09 * Math.sin(t * 7.3 + i * 2) * Math.sin(t * 3.1 + i) + 0.05 * Math.sin(t * 17 + i * 4));
      light.flicker(levels);
      candles.forEach(({ flame: [x, y, z] }, i) => flames.setMatrixAt(i, placement({ x, y, z, sy: 0.8 + (levels[i] - 0.9) * 1.6, rx: 0.1 * Math.sin(t * 5 + i * 3), rz: 0.09 * Math.sin(t * 6.1 + i) })));
      flames.instanceMatrix.needsUpdate = true;
      const minutes = AFTERNOON + CLOCK.fast + t / 60;
      HANDS.forEach(({ long, wide, round }, i) => {
        const turns = round === 1 ? Math.floor(minutes * 60) / 60 : minutes / round; // the second hand jumps
        hands.setMatrixAt(i, placement({ x: CLOCK.x, y: CLOCK.y, z: CLOCK.z + 0.004 + i * 0.002, rz: -turns * Math.PI * 2 }).multiply(new Matrix4().makeScale(wide, long, 1)));
      });
      hands.instanceMatrix.needsUpdate = true;
    },
  };
}

function one(material, geometry, o) { const b = new Batch(); b.add(material, geometry, o); return mergeParts(b.parts.get(material)); }
