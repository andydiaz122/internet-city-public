import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, PerspectiveCamera, Vector3 } from 'three/webgpu';
import { Steps } from '../../../src/people/crowd/steps.js';
import { Streets } from '../../../src/people/crowd/streets.js';
import { PLACES } from '../../../src/world/placement.js';
import { GARDENS, REHEARSAL, quarterAt } from '../../../src/world/quarters/plan.js';
import { createWays } from '../../../src/world/ways.js';
import { createStreet } from '../street.js';
import { Walk } from '../walk.js';
import { NOON, post, profile } from './pretend.mjs';

const size = { tree: [0.5, 0.5], vehicle: [1.9, 4.3], panel: [1.4, 0.3], bench: [1.8, 0.6], lamp: [0.4, 0.4] };
const ways = createWays(PLACES.filter((p) => p.kind !== 'barrier').map((p) => ({ matrix: p.matrix, w: (size[p.kind] || [0.6, 0.6])[0], d: (size[p.kind] || [0.6, 0.6])[1] })));
const ground = { free: (x, z) => ways.free(x, z), out: (p) => ways.pushOut(p) }, streets = new Streets(ground, ways), DT = 1 / 30, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Always the same luck. */
const luck = (seed = 7) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const about = (n, { seen = () => false, doors = () => [], others = [], seed } = {}) => { const walk = new Walk({ streets, ground, seen, doors, others, random: luck(seed) }); for (let i = 0; i < n; i++) walk.add(`k${i}`); return walk; };
const still = (x, z) => ({ x, z, vx: 0, vz: 0 }), there = (walk) => walk.people.filter((p) => p.state !== 'away');
let clock = 0;
const run = (walk, seconds, v, each = () => {}, held = null) => { for (let i = 0; i < seconds / DT; i++) { clock += DT; walk.update(DT, clock, v, held); each(walk); } };

test('eight walk about on the square and in a street, round each other, round the passers-by and round the visitor, and never through a house', () => {
  for (const v of [still(0, 14), still(6.5, -60)]) {
    const passer = { x: v.x + 3, z: v.z, vx: 0, vz: 0 }, walk = about(8, { others: [passer] }), sum = { there: 0, n: 0, near: 9, inside: 0, steps: 0 };
    walk.arrive(v); assert.ok(there(walk).length >= 6, `${there(walk).length} are there at once`);
    run(walk, 90, v, () => { const all = there(walk); sum.there += all.length; sum.n++; for (const p of all) { sum.steps++; if (!ways.free(p.x, p.z)) sum.inside++; for (const q of [...all, passer, v]) if (q !== p) sum.near = Math.min(sum.near, far(p, q)); assert.ok(Number.isFinite(p.x + p.z + p.heading), 'lost'); } });
    assert.ok(sum.there / sum.n > 6, `on average ${(sum.there / sum.n).toFixed(1)} of 8`); assert.ok(sum.near > 0.32, `${sum.near.toFixed(2)} m from somebody; the passers-by themselves come as near as that to whoever stands in their way`); assert.ok(sum.inside / sum.steps < 0.12, `${sum.inside} of ${sum.steps} steps too close to a thing`);
  }
});
test('whoever walks against something that was put there later finds a way round it', () => {
  const v = still(0, 14), one = PLACES.find((p) => p.kind === 'tree'), matrix = one.matrix.clone().makeTranslation(0, 0, 4), stuck = [];
  for (const seed of [1, 2, 3, 4, 5, 6]) { const walk = about(1, { seed }), [p] = walk.people; walk.arrive(v); Object.assign(p, { x: 0, z: 8, state: 'walk', path: streets.between([0, 8], [0, -4]), at: 1, heading: Math.PI, from: { x: 0, z: 8, t: clock } }); const away = ways.add({ matrix, w: 7, d: 1.2 });
    let past = false; run(walk, 45, v, () => { past ||= p.z < 2.5; }); away(); if (!past) stuck.push(seed); }
  assert.deepEqual(stuck, []);
});
test('nobody comes into being or disappears where the visitor looks', () => {
  const v = still(0, 14), seen = (x, z) => z < v.z && Math.hypot(x - v.x, z - v.z) < 58, walk = about(8, { seen }), before = new Map(); let came = 0;
  run(walk, 120, v, () => { for (const p of walk.people) { const old = before.get(p); if (old && old.state === 'away' && p.state !== 'away') { came++; assert.equal(seen(p.x, p.z), false, 'came in full view'); } if (old && old.state !== 'away' && p.state === 'away') assert.equal(seen(old.x, old.z), false, 'left in full view'); before.set(p, { state: p.state, x: p.x, z: p.z }); } });
  assert.ok(came >= 8);
});
test('whoever is looked at from near stops, turns round, and walks on afterwards; from afar they do not care', () => {
  const v = still(0, 14), walk = about(1), [p] = walk.people; walk.arrive(v); Object.assign(p, { x: 1.5, z: 12, state: 'walk' }); p.path = streets.between([p.x, p.z], [10, 4]); p.at = 0; const from = { x: p.x, z: p.z };
  run(walk, 4, v, () => { p.looked = clock; }); assert.ok(p.kept && far(p, from) < 1.2, 'stands'); assert.ok(Math.cos(p.heading - Math.atan2(v.x - p.x, v.z - p.z)) > 0.9, 'looks at the visitor');
  run(walk, 5, v); assert.equal(p.kept, null); assert.ok(far(p, from) > 1.5, 'walks on');
  const w = about(1, { seed: 9 }), [q] = w.people; w.arrive(v); Object.assign(q, { x: 12, z: 6, state: 'walk' }); q.path = streets.between([12, 6], [-12, 6]); q.at = 0; run(w, 2, v, () => { q.looked = clock; }); assert.equal(q.kept, null);
});
test('after a good minute somebody who is only stared at walks on, but not while their paper lies open', () => {
  const v = still(0, 14), setup = () => { const walk = about(1), [p] = walk.people; walk.arrive(v); Object.assign(p, { x: 1.5, z: 12, state: 'walk', path: streets.between([1.5, 12], [10, 4]), at: 0 }); return { walk, p }; };
  const a = setup(); let left = false; run(a.walk, 80, v, () => { a.p.looked = clock; left ||= a.p.stood >= 70 && !a.p.kept; }); assert.ok(left);
  const b = setup(); run(b.walk, 100, v, () => {}, 'k0'); assert.ok(b.p.kept); assert.ok(far(b.p, v) < 4.4);
});
test('nobody stops in front of a door', () => {
  const v = still(0, 14), door = { x: 1.5, z: 12 }, walk = about(1, { doors: () => [door] }), [p] = walk.people; walk.arrive(v); Object.assign(p, { ...door, state: 'walk', path: streets.between([1.5, 12], [10, 4]), at: 0 });
  let stood = false; run(walk, 1, v, () => { p.looked = clock; if (p.kept && far(p, door) < 1.4) stood = true; }); assert.equal(stood, false); assert.ok(far(p, door) > 0.5);
});
test('when the visitor is suddenly somewhere else, the figures are there as well, and whoever is not there is in nobody\u2019s way', () => {
  const walk = about(6); walk.arrive(still(0, 14)); run(walk, 3, still(0, 14)); const v = still(6.5, -90); walk.arrive(v); assert.ok(there(walk).filter((p) => far(p, v) < 45).length >= 5); for (const p of walk.people) if (p.state === 'away') assert.ok(p.x > 1e4);
  const [first] = walk.people; walk.remove(first); assert.equal(walk.people.length, 5); assert.ok(first.x > 1e4); assert.ok(!walk.steps.people.includes(first));
});
test('nobody follows you into The Rehearsal, whether you jump there or walk in from the lane; in the alley of the gardens they are about', () => {
  const { arrive, desk, stage, way } = REHEARSAL;
  for (const [x, z] of [arrive.stand, [desk.x - 2, desk.z], [way.x, (way.from + way.to) / 2], [(stage[0] + stage[2]) / 2, stage[1] - 2]]) { const walk = about(8), v = still(x, z); walk.arrive(v); run(walk, 40, v, () => { for (const p of there(walk)) assert.notEqual(quarterAt(p.x, p.z), REHEARSAL, `with the visitor at ${x}, ${z}: ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`); }); }
  const v = still(8.4, 60), come = about(8); come.arrive(v); assert.ok(there(come).length >= 6, 'in the lane they are there');
  run(come, 60, v, () => { v.z = Math.min(126, v.z + 1.4 * DT); if (v.z > 112) v.x = Math.max(0, v.x - 1.4 * DT); if (v.z >= 126) v.x = 18; for (const p of there(come)) assert.notEqual(quarterAt(p.x, p.z), REHEARSAL, `${p.x.toFixed(1)}, ${p.z.toFixed(1)}`); });
  const [gx, gz] = GARDENS.arrive.stand, garden = about(8); garden.arrive(still(gx, gz)); run(garden, 20, still(gx, gz)); assert.ok(there(garden).length >= 3);
});

const asked = 'guests' in new Steps([], ground) ? false : 'the city has not taken over crowd/steps.js from this part yet';
test('passers-by step aside for a figure as they do for each other', { skip: asked }, () => {
  const near = (as) => { const p = { x: 0, z: 14, vx: 0, vz: 0, heading: Math.PI, speed: 1.3, turn: 0, slip: 0, aside: 0, step: 0, hold: 1, decide: 0, waited: 0, through: 0, path: [[0, 10], [0, 4]], at: 0, facing: null, pace: 1.3, phoning: false, leader: null, mate: null, state: 'walk' }, g = { x: 0.05, z: 9, vx: 0, vz: 0, heading: 0, state: 'walk' }, steps = new Steps(as === 'passer-by' ? [p, g] : [p], ground); let least = 9;
    if (as === 'figure') steps.guests.push(g); for (let i = 0; i < 6 / DT; i++) { steps.move(p, DT, still(30, 30)); least = Math.min(least, far(p, g)); } return { least, z: p.z }; };
  const nobody = near(), figure = near('figure'); assert.ok(nobody.least < 0.1, 'the way leads straight through that place'); assert.ok(figure.least > 0.3, `${figure.least.toFixed(2)} m`); assert.deepEqual(figure, near('passer-by')); assert.ok(figure.z < 8, 'and gets past');
});

// ---- the street around them ----
const LAMP = 'A lighthouse lamp floats in a bath of mercury, so one finger is enough to turn it.';
const figure = (n, more = {}, rest = {}) => ({ key: `bluesky:n${n}.example.net`, why: '', organisation: true, person: {}, profile: profile(`bluesky:n${n}.example.net`, { name: `Invented ${n}`, posts: [post(LAMP, { id: 'a' }), post('The oldest lantern is made of horn, and it has never been out in the rain.', { id: 'b' })], ...more }), ...rest });
async function street({ good = () => null, slots = 6, calm = true } = {}) {
  const did = [], things = new Set(), said = [], boards = [], used = { board: 0, plain: 0 }, names = new Set(), city = { camera: new PerspectiveCamera(), walker: { position: new Vector3(0, 0, 14) }, ways, materials: {}, crowd: { people: [], guests: [], streets }, calm: () => calm, rig: { yaw: 0, look(yaw) { this.yaw -= yaw; } }, things: { add: (t) => { things.add(t); return t; }, remove: (t) => things.delete(t), all: things } };
  const s = await createStreet({ city, open: (key) => did.push(['open', key]), act: (key, id) => did.push([id, key]), good }, {
    bodies: async () => ({ group: new Group(), slot: (kind) => (used[kind] < slots ? { kind, n: used[kind]++ } : null), free: (i) => { used[i.kind]--; }, hide() {}, show() {}, height: () => 1, gait: () => ({ phase: 0, moving: 1 }), done() {} }),
    random: luck(11), paint: () => ({ pair: () => { const b = { group: new Group(), words: null, closed: false, write(w) { b.words = w; }, hang() {}, close() { b.closed = true; } }; boards.push(b); return b; } }),
    names: ({ presence }) => { presence.onSay(({ person, text }) => said.push([person.id, text])); presence.onJoin((p) => names.add(p.name)); presence.onLeave((p) => names.delete(p.name)); return { group: new Group(), update() {} }; },
  });
  let t = 0;
  const go = (seconds, each = () => {}) => { for (let i = 0; i < seconds / DT; i++) { t += DT; s.update(DT, t); each(); } }, beside = (key) => { const p = city.crowd.guests.find((g) => g.key === key); city.walker.position.set(p.x + 2, 0, p.z); };
  return { s, city, did, things, said, boards, used, names, go, beside };
}
test('a figure can be read, visited and sent away, and its name hangs over it with "(unclaimed)"', async () => {
  const c = await street(), [a, b] = [figure(1), figure(2, { claimed: true }, { organisation: false })]; c.s.set([a, b]); c.go(1);
  assert.equal(c.things.size, 2); assert.equal(c.boards.length, 1, 'only organisations carry boards'); assert.equal(c.boards[0].words.text, LAMP); assert.equal(c.city.crowd.guests.length, 2);
  for (const [f, name] of [[a, 'Invented 1 (unclaimed)'], [b, 'Invented 2']]) { c.beside(f.key); c.go(DT); assert.ok(c.names.has(name), [...c.names].join()); }
  const [one, two] = c.things, said = one.about(true); assert.equal(said.verb, 'Read what they wrote'); assert.equal(said.title, 'Invented 1 (unclaimed)'); assert.equal(two.about(false).title, 'Invented 2'); assert.deepEqual(said.links.map((l) => l.text), ['Their page', 'Not this one again']);
  one.use(); for (const l of said.links) one.act(l.act); assert.deepEqual(c.did, [['open', a.key], ['page', a.key], ['never', a.key]]);
  c.s.set([b]); assert.equal(c.things.size, 1); assert.equal(c.boards[0].closed, true); assert.deepEqual(c.used, { board: 0, plain: 1 }); assert.equal(c.city.crowd.guests.length, 1); c.beside(b.key); c.go(DT); assert.deepEqual([...c.names], ['Invented 2']);
  c.s.set([]); c.go(1); assert.equal(c.things.size + c.city.crowd.guests.length + c.names.size, 0);
});
test('in a narrow window the line at the bottom has the name and leaves the rest away', async () => {
  const c = await street(); c.s.set([figure(1)]); c.go(0.2); const [thing] = c.things, before = globalThis.innerWidth;
  try { globalThis.innerWidth = 1600; assert.equal(thing.about(true).line, 'an organisation'); globalThis.innerWidth = 390; assert.equal(thing.about(true).line, ''); assert.equal(thing.about(true).title, 'Invented 1 (unclaimed)'); } finally { globalThis.innerWidth = before; }
});
test('a name comes up when one is near and goes when one is far, and does not flicker between', async () => {
  const c = await street(), one = figure(1); c.s.set([one]); c.go(0.2); const p = c.city.crowd.guests[0], at = (d) => { c.city.walker.position.set(p.x, 0, p.z + d); c.go(DT); return c.names.size; };
  assert.deepEqual([5, 12, 14.5, 15.5, 17, 15.5, 14.5, 12].map(at), [1, 1, 1, 1, 0, 0, 0, 1]);
});
test('a figure stops for whoever turns to it from near, and only then', async () => {
  const c = await street(), one = figure(1); c.s.set([one]); c.go(1); c.beside(one.key); const [thing] = c.things, kept = () => c.s.figures()[0].kept;
  c.go(1, () => thing.about(false)); assert.equal(kept(), false, 'somebody who only passes by'); c.beside(one.key); c.go(1, () => thing.about(true)); assert.equal(kept(), true); c.go(2); assert.equal(kept(), false, 'and walks on');
});
test('they are silent until the visitor has found a post good, then say that one, and not again and again', async () => {
  let good = null; const one = figure(1), c = await street({ good: () => good }); c.s.set([one]); c.go(1); c.beside(one.key); c.go(5, () => c.beside(one.key)); assert.deepEqual(c.said, []);
  good = one.profile.posts[1]; c.go(20, () => c.beside(one.key)); assert.deepEqual(c.said, [[one.key, good.text]]);
  good = one.profile.posts[0]; c.go(5, () => c.beside(one.key)); assert.equal(c.said.at(-1)[1], LAMP); assert.equal(c.said.length, 2); c.go(100, () => c.beside(one.key)); assert.equal(c.said.length, 3, 'once more after a minute and a half');
});
test('whoever opens the paper sees the figure beside their own back, at once if they want calm, and a view that is clear already stays', async () => {
  const off = (c, p) => Math.atan2(Math.sin(c.city.rig.yaw - c.back), Math.cos(c.city.rig.yaw - c.back)), set = async (calm, turned = 0) => { const c = await street({ calm }), one = figure(1); c.s.set([one]); c.go(1); c.beside(one.key); c.go(DT); const p = c.city.crowd.guests[0], w = c.city.walker.position; c.back = Math.atan2(p.x - w.x, p.z - w.z) + Math.PI; c.city.rig.yaw = c.back + turned; c.s.hold(one.key); return c; };
  const quick = await set(true); quick.go(DT); assert.ok(Math.abs(off(quick) + 0.72) < 1e-6, `${off(quick)}`); quick.go(1); assert.ok(Math.abs(off(quick) + 0.72) < 1e-6, 'once');
  const slow = await set(false); slow.go(DT); assert.ok(Math.abs(off(slow)) < 0.02, 'begins slowly'); slow.go(2); assert.ok(Math.abs(off(slow) + 0.72) < 1e-6);
  const clear = await set(false, 0.9); clear.go(2); assert.ok(Math.abs(off(clear) - 0.9) < 1e-6); const shut = await set(false); shut.go(0.2); shut.s.hold(null); const there = off(shut); shut.go(1); assert.equal(off(shut), there, 'the paper is closed, the view stays where it is');
});
test('from afar nothing is said, and a long post is said up to the end of a sentence', async () => {
  const one = figure(1), long = { id: 'l', text: 'The lamp is lit and it burns all night. '.repeat(20) }, c = await street({ good: () => long }); c.s.set([one]); c.go(0.2); const p = c.city.crowd.guests[0]; c.city.walker.position.set(p.x + 9, 0, p.z); c.go(0.3); assert.deepEqual(c.said, []);
  c.beside(one.key); c.go(0.2); assert.ok(c.said[0][1].length <= 232 && c.said[0][1].endsWith('. …'));
});
test('when there are more than there are bodies, the rest stays at home, and a second list does not double anybody', async () => {
  const c = await street({ slots: 3 }), all = Array.from({ length: 5 }, (_, i) => figure(i)); c.s.set(all); c.s.set(all); assert.equal(c.things.size, 3); c.go(2); assert.equal(c.s.figures().length, 3);
  c.s.set([figure(0, { posts: [post('Something new hangs in the lamp room and it is made of glass.', { id: 'n' })] })]); assert.match(c.boards[0].words.text, /^Something new/, 'the board is painted anew');
});
