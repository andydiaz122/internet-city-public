// "Let a hundred people walk it": once, for at most twenty seconds, and then a still picture that stays. Any key ends the walk.
import { Group, MathUtils, Vector3 } from 'three/webgpu';
import { pose } from '../../../src/player/camera.js';
import { FLOOR } from '../../../src/world/quarters/kit.js';
import { passing } from '../words.js';
import { createPlan } from './plan.js';
import { buildGates } from './gates.js';
import { createPeople } from './people.js';
import { createSmall } from './small.js';

const HASTE = 1.9, GREY = '#8f8c86', LIT = '#e6a91c', PLY = 0.024; // so much faster than life; the yellow of those whose way has changed; the plywood of the way
const TWICE = 500; // ms: the second half of a double click falls through the page that has just gone
const FAR = 75, CENTRE = new Vector3(9.5, 0, 158); // metres: whoever goes this far away has left, and the people go too
const STEPS_AWAY = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

/** @param {{city:object, changed:()=>void, people?:Function, small?:Function}} o  changed: the walk has begun, has come to its end, or is over; people, small: who draws them */
export function createWalkers({ city, changed, people = createPeople, small = createSmall }) {
  const group = new Group();
  let hundred = null, thousand = null, shown = null, run = null, turn = 0, began = -Infinity;
  let above = false; // the camera is up there and not with the visitor. Not a part of `run`: an emptied vault takes the people away, and the camera still has to come back
  group.name = 'the hundred on the way';

  /** From above the start one sees every gate and the finish. A narrow window gets a wider lens instead of less of the way. */
  const view = (k) => () => {
    const wide = MathUtils.clamp(2 * MathUtils.radToDeg(Math.atan(Math.tan(MathUtils.degToRad(27)) / city.camera.aspect)), 33, 74);
    return pose(new Vector3(MathUtils.lerp(9.5, 12, k), MathUtils.lerp(6.5, 11.5, k), MathUtils.lerp(126.5, 122, k)), new Vector3(MathUtils.lerp(10, 12.4, k), 0, MathUtils.lerp(152, 160, k)), wide);
  };
  const isWide = () => city.camera.aspect > 1.2; // then the slip lies at the right, and what is to be seen stands left of it
  /** Before the finish, where those who got through turn round. */
  const before = () => pose(new Vector3(isWide() ? 9.2 : 10.2, 4.1, 167.5), new Vector3(isWide() ? 7.2 : 9.5, 1.9, 184), MathUtils.clamp(2 * MathUtils.radToDeg(Math.atan(Math.tan(MathUtils.degToRad(24)) / city.camera.aspect)), 30, 74));
  const ease = (k) => k * k * (3 - 2 * k);

  /** @param {object} walk from chances.walk()  @param {object[]} figures in rows.js's order
   *  @param {{instead?:boolean}} o  instead: these stand where the others stood, and the camera stays where it is */
  async function start({ walk, figures }, { instead = false } = {}) {
    if (!instead) began = performance.now();
    const mine = ++turn, { near = false } = instead ? run ?? {} : {}, still = instead || city.calm(), many = figures.length, name = (id) => walk.steps.find((s) => s.id === id), closed = !walk.whole;
    if (!instead) clear();
    const plan = createPlan({ figures, chain: walk.chain, closed });
    const gates = buildGates(city.materials, plan.gates.map((gate) => {
      const step = name(gate.step ?? walk.unknown[0]), block = plan.blocks.find((b) => b.step === gate.step);
      return { z: gate.z, closed: gate.closed, words: [step.name.toUpperCase(), gate.closed ? 'NO RATE AVAILABLE' : passing(step.chance.middle).toUpperCase()], aside: block ? { words: `${gate.many} ${gate.many === 1 ? 'GETS' : 'GET'} NO FURTHER`, z: block.front - block.long - 0.55 } : null };
    }));
    if (many > 100) thousand ??= small({ count: many }); else hundred ??= await people({ materials: city.materials, count: many });
    if (mine !== turn) { gates.dispose(); return; }
    clear();
    shown = { gates, walkers: many > 100 ? thousand : hundred, plan, many };
    group.add(gates.group, shown.walkers.group);
    run = { t: still ? plan.seconds : 0, over: instead, fresh: true, before: [], near, came: instead ? FAR : 0 };
    if (instead) { changed(); return; }
    above = true;
    if (still) city.rig.show(view(1), 0); else city.rig.show((age) => view(ease(Math.min(1, age / (plan.seconds * 0.7))))(), 1.2);
    changed();
  }
  function clear() {
    if (!shown) return;
    group.remove(shown.gates.group, shown.walkers.group);
    shown.gates.dispose();
    shown = run = null;
  }
  const finish = () => { if (run && !run.over && run.t < shown.plan.seconds) { run.t = shown.plan.seconds; run.fresh = true; city.rig.show(view(1), city.calm() ? 0 : 0.8); } };

  function draw(dt) {
    const { plan, walkers, many } = shown, list = Array.from({ length: many }, (_, i) => {
      const at = plan.at(i, run.t), was = run.before[i], gone = !run.fresh && was && dt > 0;
      return { x: at.x, y: FLOOR + PLY + at.y, z: at.z, heading: at.heading, speed: gone ? Math.hypot(at.x - was.x, at.z - was.z) / dt : 0, turn: gone ? Math.atan2(Math.sin(at.heading - was.heading), Math.cos(at.heading - was.heading)) / dt : 0, jumped: run.fresh, colour: plan.people[i].changed ? LIT : GREY };
    });
    walkers.show(list, dt, HASTE);
    run.before = list; run.fresh = false;
  }

  /** While they walk any key ends it; afterwards the keys for walking give the camera back. */
  addEventListener('keydown', (event) => {
    if ((!run && !above) || event.metaKey || event.ctrlKey || event.altKey || event.key === 'Shift') return;
    if (run && !run.over) { event.preventDefault(); event.stopImmediatePropagation(); finish(); } else if (above && STEPS_AWAY.has(event.code)) release();
  }, true);
  addEventListener('pointerdown', (event) => { if (performance.now() - began < TWICE && event.target === city.engine.canvas) { event.preventDefault(); event.stopImmediatePropagation(); } }, true);
  function release() { if (above) { above = false; city.rig.release(city.calm() ? 0 : 1); changed(); } }

  /** The slip has been put away, perhaps while they still walk: they stand where they would have come to, and the camera goes back. */
  function leave() {
    if (run && !run.over) { run.t = shown.plan.seconds; run.fresh = run.over = true; }
    release();
  }

  return {
    group, start, leave, clear, end: finish,
    /** From the whole way to the finish and back. */
    look() {
      if (!run || run.came < TWICE / 1000) return; // the second half of a double click would lead straight back
      run.near = !run.near; run.came = 0;
      city.rig.show(run.near ? before : view(1), city.calm() ? 0 : 1.6);
      changed();
    },
    get near() { return !!run?.near; },
    /** Do people stand on the way, whoever looks? */
    get there() { return !!shown; },
    get state() { return run && !run.over ? 'walking' : null; },
    update(dt) {
      if (!run) return;
      const { plan } = shown;
      if (!run.over) run.t = Math.min(plan.seconds, run.t + dt);
      run.came += dt;
      shown.gates.group.visible = !(run.near && run.came > 0.8); // from close by, the last gate would stand before the faces
      draw(Math.min(dt, 0.1));
      if (!run.over && run.t >= plan.seconds) { run.over = true; changed(); }
      if (run.over && !above && city.walker.position.distanceTo(CENTRE) > FAR) { turn++; clear(); changed(); }
    },
  };
}
