// Bodies of the people who will be needed. To make somebody takes the computer a second, and to draw them for the first time takes it as long again: whoever says
// early who is coming (place.expect) has that done piece by piece between two pictures, while the visitor still reads a card or walks over. Whoever leaves
// a table leaves their body here, for when they come again.
//   const wardrobe = createWardrobe({ scene, materials });
//   await wardrobe.expect([{ id: 'mother', look }]);          they could come in at once now
//   createCompany({ …, wardrobe });                           takes from here whom it finds, and gives them back
//   wardrobe.update(t);                                       every picture
import { Group } from 'three/webgpu';
import { createHero } from '../../people/hero.js';
import { compileBeside } from '../../people/visitors/compile.js';
import { createFigures } from '../../people/visitors/figure.js';

const BELOW = -30; // metres: somebody is drawn for the first time under the ground, where nobody sees them half made
const KEEP = 8; // bodies that wait here: four for the bar, and two rooms with two people
const TIRED = 9, STEP = 0.1, STEPS = 6; // seconds until everybody has put down their glass, whatever they were doing; how long a step of that is, and how many there are in one picture
const PATIENCE = 20_000; // ms: somebody who could not be made does not keep the others waiting

const nameOf = (id, own, atTable) => `${id} ${atTable} ${JSON.stringify(own, (key, value) => (key === 'manner' ? undefined : value))}`; // how somebody sits is not sewn on

/** @param {{scene, materials:object, make?:typeof createHero, keep?:number}} o */
export function createWardrobe({ scene, materials, make = createHero, keep = KEEP }) {
  const group = new Group(), bodies = new Map(), waiting = new Set(), compiling = compileBeside((object) => { for (let o = object; o; o = o.parent) if (o === group) return true; return false; });
  const watch = (renderer) => compiling.watch(renderer);
  let now = 0, queue = Promise.resolve();
  group.name = 'who will be needed';
  group.userData.bake = false;
  group.position.y = BELOW;
  scene.add(group);

  const picture = () => new Promise((ok) => { waiting.add(ok); });
  /** What a company needs of somebody. Everybody has a wardrobe of their own with one body in it: a face belongs to one person, and nobody who comes later may get it. */
  function made(id, own, atTable, where = group, beside = compiling) {
    const figures = createFigures({ group: where, materials, compiling: beside, make: (o) => make({ ...o, atTable, pause: picture }) });
    return { name: nameOf(id, own, atTable), figures, figure: figures.figure(own, id), ready: false, tired: 0 };
  }
  function drop(body) { bodies.delete(body.name); body.figures.close(); body.figure.leave(); }
  function put(body) {
    bodies.delete(body.name); bodies.set(body.name, body); // the last one is whoever was here last
    for (const old of [...bodies.values()].slice(0, Math.max(0, bodies.size - keep))) drop(old);
  }

  /** Everything that costs a moment, one thing after the other: the body, the mouth that learns to speak, and every piece of clothing drawn once. */
  async function prepare(body) {
    const { figure } = body, here = () => bodies.get(body.name) === body, late = performance.now() + PATIENCE;
    while (here() && !figure.hero && performance.now() < late) await picture();
    if (!here() || !figure.hero) return;
    const { hero } = figure;
    for (const piece of hero.group.children) piece.onBeforeRender = watch;
    hero.group.visible = true;
    hero.move({ speed: 0, turn: 0 });
    await hero.sit({ seat: null });
    await picture();
    while (here() && !figure.unpack(now)) await picture();
    if (!here()) return; // a company was quicker, and goes on where this has got to
    rest(hero);
    body.ready = true;
  }
  /** Nobody looks, speaks or holds a glass who is not at a table. */
  function rest(hero) { hero.group.visible = false; hero.give(null); hero.watch(null); hero.speak(0); hero.sit(null); }

  /** Whoever was drinking when they left puts the glass down first, or they would come back with a hand in the air. A little of it in every picture. */
  function settle(body) {
    const { hero } = body.figure;
    for (let i = 0; i < STEPS && body.tired > 0; i++) { hero.update(STEP); body.tired = hero.lifted || body.tired > STEP * 1.5 ? body.tired - STEP : 0; }
    if (body.tired <= 0) { rest(hero); body.ready = true; }
  }

  return {
    group, made,
    /** Makes these people, one after the other. Resolves when all of them could sit down at once. Whoever is here already costs nothing.
     *  @param {{id:string, look:object, table?:boolean}[]} people table: false for somebody who will stand, or sit where nothing hides their legs */
    expect(people) {
      const work = queue.then(async () => {
        for (const { id, look, table = true } of people) {
          const own = look.look || look, name = nameOf(id, own, table), body = bodies.get(name) || made(id, own, table), fresh = !bodies.has(name);
          put(body);
          if (fresh) await prepare(body);
        }
      });
      queue = work.catch(() => {});
      return work;
    },
    /** Somebody who is here, ready or not, or null. */
    take(id, own, atTable) {
      const body = bodies.get(nameOf(id, own, atTable));
      if (!body) return null;
      bodies.delete(body.name);
      while (body.tired > 0) settle(body);
      return body;
    },
    /** Whoever leaves a table. Without a body there is nobody to keep. */
    give(body) {
      const { hero } = body.figure;
      if (!hero || !body.ready) { body.figures.close(); body.figure.leave(); return; }
      group.add(hero.group);
      hero.group.visible = false;
      body.ready = false; body.tired = TIRED;
      put(body);
    },
    /** The names of everybody who could come at once. */
    get ready() { return [...bodies.values()].filter((body) => body.ready).length; },
    get size() { return bodies.size; },
    update(t) {
      now = t;
      const tired = [...bodies.values()].find((body) => body.tired > 0);
      if (tired) settle(tired);
      const all = [...waiting];
      waiting.clear();
      for (const ok of all) ok();
    },
    close() { for (const body of [...bodies.values()]) drop(body); compiling.close(); group.removeFromParent(); },
  };
}
