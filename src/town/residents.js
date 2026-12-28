// Two people who live here and want nothing from anybody: one reads on the bench round the tree, the other comes out of the reading room now and then,
// takes a letter to the box and goes in again. They make the square a place that goes on without its visitor. Nobody can talk with them.
//   const residents = await createResidents({ scene, materials, ways, doorways, seats, door });
//   doorways.update(dt, residents.passing); residents.update(dt, visitor, eyes, true);      every picture; visitor: where the feet are, eyes: where they look
//                                                                                          from, true: the visitor is there, and somebody may come out of a door
import { Group, Matrix4, Vector3 } from 'three/webgpu';
import { Batch } from '../geometry/batch.js';
import { linear } from '../geometry/colour.js';
import { random } from '../geometry/random.js';
import { box } from '../geometry/shapes.js';
import { createHero } from '../people/hero.js';
import { createWalker } from '../player/walker.js';
import { PAVING } from './plan.js';

const LOOKS = {
  reader: { body: 'b', height: '1.65', skin: '#e1b69a', hair: 'bob', hairColour: '#cfcac0', glasses: 'round', hat: 'beanie', hatColour: '#c9992e', topStyle: 'puffer', top: '#2f4f3d', bottomStyle: 'chinos', bottom: '#5a5a52', shoes: '#7a4a2a' },
  bearer: { body: 'a', height: '1.83', build: 'slim', skin: '#a7704e', hair: 'crop', hairColour: '#14100e', beard: 'short', topStyle: 'coat', top: '#8a6a45', bottomStyle: 'chinos', bottom: '#2a2a2c', shoes: '#1d1b1a' },
};
const BENCH = 'tree-0'; // to whoever steps outside this place is free between the trunk and their own shoulder
const PAGE = [16, 38], COMES = 2.7, AGAIN = 25; // seconds with one page; metres from which one looks up at somebody, and seconds until one does so again
const BOX = new Vector3(-9.45, 0, -4.35), SLOT = new Vector3(-10.02, 0, -4.72); // where somebody stands who posts a letter, and the letter box
const PACE = 0.5; // share of a visitor's pace: whoever lives here is not in a hurry
const FIRST = 5, REST = [75, 150], POSTS = 2.8; // seconds until the first letter, between two of them, and at the box
const STOPS = 1.25, PATIENCE = 2.5, ON = 3; // metres from a visitor at which one stops, seconds until one goes round them, and seconds in which one does that
const FAR = 3.6; // metres from the door that a visitor has to be, or they would see somebody appear behind it
const WIDE = { w: 0.42, d: 0.42 }; // the footprint of somebody who stands
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** A book that lies open. Its back is at y = 0, the lines run along x, and whoever reads it is at -z. */
function openBook(materials) {
  const b = new Batch(), paper = linear('#e9e1cf'), ink = linear('#8d867a');
  for (const s of [-1, 1]) {
    const half = b.at({ x: s * 0.07, y: 0.012, rz: s * 0.13 });
    half.add('wood_painted', box(0.146, 0.004, 0.214, { bevel: 0.0015 }), { y: -0.009, tint: linear('#6b2a24'), grime: 0.1 });
    half.add('wood_painted', box(0.136, 0.014, 0.202, { bevel: 0.002 }), { tint: paper, grime: 0.03 });
    for (let i = 0; i < 17; i++) half.add('wood_painted', box(i % 6 === 5 ? 0.062 : 0.104, 0.0004, 0.0032), { x: i % 6 === 5 ? 0.021 : 0, y: 0.0073, z: 0.08 - i * 0.0098, tint: ink });
  }
  return b.build(materials, { name: 'a book', castShadow: false });
}

/** @param {{scene, materials:object, ways, doorways, seats:object[], door:{x:number, z:number, ry:number, id:string}, make?:typeof createHero, seed?:string}} o
 *  seats: those of the square; door: the one that letters come out of */
export async function createResidents({ scene, materials, ways, doorways, seats, door, make = createHero, seed = 'residents' }) {
  const group = new Group(), r = random(seed);
  group.name = 'who lives here';
  group.userData.bake = false;
  scene.add(group);

  // ---- on the bench ----
  const seat = seats.find(({ id }) => id === BENCH), reader = await make({ look: LOOKS.reader, materials, seed: `${seed}/reader`, atTable: true });
  reader.group.position.set(seat.x, PAVING, seat.z);
  reader.group.rotation.set(0, seat.ry, 0);
  await reader.sit({ seat: { kind: 'bench', h: seat.y - PAVING, table: null }, manner: { lean: 0.22, slump: 0.75, hands: ['lap', 'lap'], wide: 0.2 } }); // a hand on the knee would sink into it
  reader.update(1 / 60);
  // The book lies across the legs, before the hands, and is tipped a little toward whoever reads it.
  const { sitter } = reader.inside(), on = sitter.legs.map((leg) => mix(sitter.at(leg.hip), sitter.at(leg.knee), 0.8)), [x, y, z] = mix(...on, 0.5).map((v) => v * sitter.size);
  const book = openBook(materials), text = new Vector3(x, y + 0.07, z);
  book.position.copy(text);
  book.rotation.set(-0.3, 0, 0);
  reader.group.add(book);
  group.add(reader.group);
  reader.group.updateMatrixWorld(true);
  const page = reader.group.localToWorld(text.clone());
  let left = r.range(...PAGE), greets = 0, greeted = 0;
  function read(dt, eyes) {
    greeted -= dt; greets -= dt; left -= dt;
    const near = Math.hypot(eyes.x - seat.x, eyes.z - seat.z) < COMES;
    if (near && greeted < 0) { greeted = AGAIN; greets = r.range(1.8, 2.8); reader.show({ smile: 0.35 }); }
    if (greets > 0) reader.watch(eyes, { who: 'you', face: true, visitor: true }); else { reader.watch(page, { who: 'book' }); if (greets > -0.1) reader.show({ smile: 0.05 }); }
    if (left < 0) { left = r.range(...PAGE); reader.shift({ side: r.range(-0.6, 0.6), seconds: 0.9 }); } // with a new page one sits a little differently
    reader.update(dt);
  }

  // ---- with a letter ----
  const beside = (away) => new Vector3(door.x + Math.sin(door.ry) * away, 0, door.z + Math.cos(door.ry) * away), indoors = beside(-1.5);
  const bearer = await make({ look: LOOKS.bearer, materials, seed: `${seed}/bearer` }), walker = createWalker({ ways, position: indoors, heading: door.ry }), p = walker.position, passing = [], passer = { get x() { return p.x; }, get z() { return p.z; }, door: door.id };
  bearer.group.visible = false;
  group.add(bearer.group);
  let doing = 'inside', wait = FIRST, goal = null, tries = 0, stopped = 0, going = 0, print = null;
  const printOf = ({ x: px, z: pz }) => ({ matrix: new Matrix4().makeTranslation(px, PAVING, pz), ...WIDE });
  const setOut = (to, face, then) => { goal = { to, face, then }; tries = 0; };
  const steps = {
    /** Out of the door, as long as nobody stands before it and sees an empty room with somebody in it all at once. */
    inside(visitor) {
      if (wait > 0 || !doorways.shut(door.id) || Math.hypot(visitor.x - door.x, visitor.z - door.z) < FAR) return;
      walker.place(indoors, door.ry);
      bearer.group.visible = true;
      passing.push(passer);
      doing = 'walks';
      setOut(BOX, SLOT, () => { doing = 'posts'; wait = POSTS; bearer.play('talk'); });
    },
    walks() {},
    posts() { if (wait > 0) return; doing = 'walks'; setOut(indoors, beside(-9), () => { doing = 'leaves'; passing.length = 0; }); },
    leaves() { if (!doorways.shut(door.id)) return; bearer.group.visible = false; doing = 'inside'; wait = r.range(...REST); },
  };
  function walk(dt, visitor) {
    if (!goal) return;
    tries -= dt;
    if (walker.busy || tries > 0) return;
    if (Math.hypot(p.x - goal.to.x, p.z - goal.to.z) < 0.5) { const { then } = goal; goal = null; then(); return; }
    tries = 1; // to look for a way takes the computer a moment
    // Whoever stands in the way is walked round.
    const yours = going > 0 ? ways.add(printOf(visitor)) : null;
    walker.goTo(goal.to, { face: goal.face, near: 0.15, corner: 0.2 });
    yours?.();
  }
  /** Nobody walks through anybody: they stop for a visitor who comes near, and are in the way like a thing as long as they stand there. */
  function giveWay(dt, visitor) {
    const away = Math.hypot(visitor.x - p.x, visitor.z - p.z);
    going -= dt;
    if (!print && goal && going <= 0 && away < STOPS && away > 0.8) { print = ways.add(printOf(p)); stopped = 0; }
    if (!print) return;
    stopped += dt;
    if (away < STOPS + 0.25 && stopped < PATIENCE) return;
    print(); print = null;
    if (away < STOPS + 0.25) { going = ON; walker.stop(); tries = 0; }
  }
  function carry(dt, visitor, eyes) {
    wait -= dt;
    steps[doing](visitor);
    if (!bearer.group.visible) return;
    giveWay(dt, visitor);
    if (!print) { walk(dt, visitor); walker.update(dt * PACE, { x: 0, z: 0, run: false }); }
    bearer.group.position.copy(p);
    bearer.group.rotation.set(0, walker.heading, 0);
    bearer.move({ speed: print ? 0 : walker.speed * PACE, turn: print ? 0 : walker.turn * PACE });
    bearer.lookAt(print ? eyes : null);
    bearer.update(dt);
  }

  return {
    group, reader, bearer, seat, page, home: beside(0),
    /** Who walks about just now, for the doors. */
    passing,
    /** What the one with the letter does: 'inside', 'walks', 'posts' or 'leaves'. */
    get doing() { return doing; },
    get position() { return p; },
    update(dt, visitor, eyes, there = true) { read(dt, eyes); if (there) carry(dt, visitor, eyes); },
  };
}
