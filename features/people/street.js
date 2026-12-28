// The figures in the street: where they walk, what they look like, what hangs over their heads, and what one can do in front of them.
import { Frustum, Group, Matrix4, Sphere, Vector3 } from 'three/webgpu';
import { Aside } from '../../src/people/crowd/aside.js';
import { turnTo } from '../../src/people/crowd/steps.js';
import { Streets } from '../../src/people/crowd/streets.js';
import { createVisitors } from '../../src/people/visitors.js';
import { smooth } from '../../src/player/camera.js';
import { createBoards } from './boards.js';
import { createBodies } from './bodies.js';
import { wordsOn } from './boardText.js';
import { beginning, nameSlip, widthAt } from './fit.js';
import { Walk } from './walk.js';

const JUMP = 6; // metres in one picture: the visitor has travelled, not walked
const NEAR = 7, AGAIN = 90; // metres at which a figure says the post that was found good; and seconds until it says it again
const LADEN = 0.86; // m/s with a board before the knees
const HEARD = 230; // letters over a head
const NAMED = [13, 16]; // metres: a name comes up when one is nearer than that and goes when one is farther, or a street full of figures is a street full of slips
const ASIDE = 0.72, COVERED = 0.5, SWING = 0.9; // radians the view goes to the side for whoever reads; radians within which the visitor's own back hides the figure; seconds
const NOWHERE = new Vector3(0, -1000, 0), UP = 1.2;

/** A map of people like the one from web/presence.js, for whoever draws names over heads. */
function pretend() {
  const people = new Map(), all = { join: new Set(), leave: new Set(), say: new Set(), wave: new Set() }, on = (what) => (fn) => { all[what].add(fn); return () => all[what].delete(fn); }, tell = (what, given) => { for (const fn of all[what]) fn(given); };
  return { people, onJoin: on('join'), onLeave: on('leave'), onSay: on('say'), onWave: on('wave'), join(p) { people.set(p.id, p); tell('join', p); }, leave(id) { const p = people.get(id); if (p && people.delete(id)) tell('leave', p); }, say: (id, text) => { const person = people.get(id); if (person) tell('say', { person, text }); } };
}
const slipOf = ({ profile }) => nameSlip(profile.name, { claimed: profile.claimed, measure: widthAt(16) });
const NARROW = 700; // CSS pixels: below that the line at the bottom has room for a name and nothing else
const bodiless = async () => ({ group: new Group(), height: 1.76, setLook() {}, move() {}, update() {}, play() {}, dispose() {} });

/** @param {{city:object, open(key):void, act(key, id):void, good(key):{text:string}|null}} o good: the post the visitor wants to hear from this figure
 *  @param {{bodies?:Function, paint?:Function, names?:Function, random?:()=>number}} made how bodies, boards and slips are made, and luck; tests bring their own */
export async function createStreet({ city, open, act, good }, { bodies: dress = createBodies, paint = createBoards, names = createVisitors, random } = {}) {
  const { camera, walker, ways, materials, things, crowd } = city, calm = () => Boolean(city.calm?.()), ground = { free: (x, z) => ways.free(x, z), out: (p) => ways.pushOut(p) };
  const view = new Frustum(), m = new Matrix4(), ball = new Sphere(new Vector3(), 1.4), seen = (x, z) => { ball.center.set(x, 1, z); return camera.position.distanceTo(ball.center) < 58 && view.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem).intersectsSphere(ball); };
  const walk = new Walk({ streets: crowd.streets ?? new Streets(ground, ways), ground, others: crowd.people ?? [], seen, random, doors: () => [...things.all ?? []].filter((x) => x.kind === 'door').map((x) => x.stand) });
  const bodies = await dress({ materials }), boards = paint({ calm }), presence = Object.assign(pretend(), { me: walker.position }), slips = names({ presence, camera, terrain: ways.height, materials, make: bodiless, calm: calm() });
  const group = new Group(), figures = new Map(), aside = new Aside(), visitor = { x: 0, z: 0, vx: 0, vz: 0 };
  let held = null, started = false, time = 0, swing = null;
  group.name = 'public profiles';
  group.userData.bake = false;
  group.add(bodies.group, slips.group);

  function arrive(one) {
    const kind = one.organisation ? 'board' : 'plain', slot = bodies.slot(kind);
    if (slot === null) return;
    const p = walk.add(one.key, { pace: one.organisation ? LADEN : undefined }), f = { one, p, slot, said: -1e9, words: null, boards: one.organisation ? boards.pair() : null, name: null, thing: null };
    if (f.boards) { group.add(f.boards.group); f.boards.write(wordsOn(one)); }
    f.name = { id: one.key, name: slipOf(one), look: {}, x: 0, y: 0, z: 0, heading: 0, speed: 0, turn: 0, jumps: 0, position: new Vector3(0, -1000, 0) };
    f.thing = things.add({
      kind: 'desk', reach: 3, size: 0.5, name: one.profile.name, at: () => (p.state === 'away' ? NOWHERE.clone() : new Vector3(p.x, p.y + UP, p.z)),
      stand: () => { const dx = walker.position.x - p.x, dz = walker.position.z - p.z, l = Math.hypot(dx, dz) || 1; return new Vector3(p.x + (dx / l) * 1.3, p.y, p.z + (dz / l) * 1.3); },
      about: (near) => { if (p.state === 'away') return null; if (near) p.looked = time; return { verb: 'Read what they wrote', title: `${f.one.profile.name}${f.one.profile.claimed ? '' : ' (unclaimed)'}`, line: globalThis.innerWidth < NARROW ? '' : f.one.organisation ? 'an organisation' : 'a public profile', links: [{ act: 'page', text: 'Their page' }, { act: 'never', text: 'Not this one again' }] }; },
      use: () => open(one.key), act: (id) => act(one.key, id),
    });
    figures.set(one.key, f);
    crowd.guests?.push(p); // passers-by step aside for them, too
  }
  function leave(key) {
    const f = figures.get(key);
    if (!f) return;
    figures.delete(key); things.remove(f.thing); crowd.guests?.splice(crowd.guests.indexOf(f.p), 1); walk.remove(f.p); bodies.free(f.slot); f.boards?.close(); presence.leave(key);
    if (held === key) held = null;
  }
  /** What hangs over a head comes when the figure is near, and goes with it. */
  function named(f, d = Infinity) {
    const { p, name } = f, there = p.state !== 'away' && d < NAMED[presence.people.has(f.name.id) ? 1 : 0];
    Object.assign(name, { x: p.x, y: p.y, z: p.z, heading: p.heading, speed: p.speed, turn: p.turn, jumps: p.jumps }); name.position.set(p.x, p.y, p.z);
    if (there && !presence.people.has(name.id)) presence.join(name); else if (!there && presence.people.has(name.id)) presence.leave(name.id);
  }

  return {
    group,
    /** @param {object[]} list from round.here() */
    set(list) {
      const keys = new Set(list.map((one) => one.key));
      for (const key of [...figures.keys()]) if (!keys.has(key)) leave(key);
      for (const one of list) { const f = figures.get(one.key); if (!f) { arrive(one); continue; } f.one = one; f.name.name = slipOf(one); f.thing.name = one.profile.name; f.boards?.write(wordsOn(one)); }
    },
    /** While its paper lies open a figure waits. And whoever stands before it hides it with their own back: so the view swings aside, as if by hand, and the figure
     *  stands to the left, where no paper lies. */
    hold(key) {
      const p = figures.get(held = key)?.p, behind = p && Math.atan2(p.x - walker.position.x, p.z - walker.position.z) + Math.PI;
      swing = p && city.rig && p.state !== 'away' && Math.abs(turnTo(city.rig.yaw, behind)) < COVERED ? { by: turnTo(city.rig.yaw, behind - ASIDE), age: 0, done: 0 } : null;
    },
    figures: () => [...figures.values()].map((f) => ({ key: f.one.key, organisation: f.one.organisation, ...f.p, path: undefined, kept: Boolean(f.p.kept) })),
    update(dt, t) {
      dt = Math.min(dt, 0.1);
      if (!(dt > 0)) return;
      time = t;
      if (swing) {
        const { by, done } = swing, now = calm() ? 1 : smooth(Math.min(1, (swing.age += dt) / SWING));
        city.rig.look(-by * (now - done), 0);
        swing = now < 1 ? { ...swing, done: now } : null;
      }
      const { x, z } = walker.position, far = Math.hypot(x - visitor.x, z - visitor.z) > JUMP || !started;
      Object.assign(visitor, far ? { vx: 0, vz: 0 } : { vx: (x - visitor.x) / dt, vz: (z - visitor.z) / dt }, { x, z });
      if (far) walk.arrive(visitor);
      started = true;
      walk.update(dt, t, visitor, held);
      aside.look(camera, walker.position);
      for (const f of figures.values()) {
        const { p, slot } = f;
        if (p.state === 'away') { bodies.hide(slot); if (f.boards) f.boards.group.visible = false; named(f); continue; }
        const y = ways.height(p.x, p.z), d = Math.hypot(p.x - x, p.z - z);
        p.y = p.jumped ? y : p.y + (y - p.y) * (1 - Math.exp(-dt * 16));
        p.head = 1.62 * bodies.height(slot);
        const angle = Math.atan2(x - p.x, z - p.z) - p.heading, gone = aside.step(p, dt, false); // not for a head behind the visitor's own: one goes up to them to read
        bodies.show(slot, p, dt, p.kept ? Math.max(-0.9, Math.min(0.9, Math.atan2(Math.sin(angle), Math.cos(angle)))) : 0, gone);
        f.boards?.hang(p, bodies.height(slot), bodies.gait(slot));
        named(f, d);
        if (d < NEAR) { const post = good(f.one.key); if (post && (post.id !== f.words || t - f.said > AGAIN)) { Object.assign(f, { said: t, words: post.id }); presence.say(f.one.key, beginning(post.text, HEARD).text); } }
      }
      bodies.done();
      slips.update(dt, t);
    },
  };
}
