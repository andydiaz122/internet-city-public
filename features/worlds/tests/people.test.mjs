// The people of a world as the page keeps them, and the steps it sends: without a city, a world or a clock on the wall.
import assert from 'node:assert/strict';
import { hello, knock } from '../city/greet.mjs';
import { createOwnSteps, createPeople, SHAPE } from '../people.js';
import { pack, unpack } from '../packets.js';
import { createIdentity } from '../../../server/vault/identity.mjs';
import { sleep, test, until, vault, world } from './smallWorld.mjs';

const card = (name) => ({ name, look: {}, line: '' }), key = (letter) => letter.repeat(43);
/** People whose clock is in our hands. */
function street(o = {}) {
  let t = 1000;
  const people = createPeople({ now: () => t, ...o }), log = [];
  for (const what of ['Join', 'Leave', 'Say', 'Wave']) people[`on${what}`]((p, already) => log.push([what, (p.person ?? p).name, ...(p.text !== undefined && what === 'Say' ? [p.text] : []), ...(already ? ['already'] : [])]));
  return { people, log, wait: (ms) => { t += ms; }, step: (seat, x, z, more = {}) => people.hear(new Uint8Array(pack([{ seat, x, z, heading: 0, speed: 0, ...more }], { tick: t }))) };
}

test('people come with their first step, 150 ms late, and go', () => {
  const { people, log, wait, step } = street();
  people.tell({ type: 'welcome', people: [{ seat: 3, id: key('a'), card: card('Ada') }] });
  assert.equal(people.all.length, 1); assert.equal(people.people.size, 0, 'nobody knows where she is yet');
  for (let i = 0; i <= 10; i++) { step(3, i * 0.13, 0, { heading: Math.PI / 2, speed: 1.3 }); wait(100); }
  const [ada] = people.people.values();
  assert.deepEqual(log, [['Join', 'Ada', 'already']]);
  assert.ok(Math.abs(ada.x - (1.43 - 0.195)) < 0.06, `${ada.x} is where she was 150 ms ago`);
  people.tell({ type: 'join', seat: 4, id: key('b'), card: card('Bo') }); step(4, 1, 1, { wave: true });
  people.tell({ type: 'say', seat: 4, text: 'hello' });
  people.tell({ type: 'leave', seat: 3 });
  assert.deepEqual(log.slice(1), [['Join', 'Bo'], ['Wave', 'Bo'], ['Say', 'Bo', 'hello'], ['Leave', 'Ada']]);
  step(3, 5, 5); assert.equal(people.people.size, 1, 'steps of somebody who has left are nobody\'s');
  people.tell({ type: 'join', seat: 4, id: key('c'), card: card('Cem') });
  assert.deepEqual(log.at(-1), ['Leave', 'Bo'], 'a seat holds one');
});

test('whoever travels is there at once and does not glide through the houses, however old the news of it is', () => {
  for (const age of [0, 100, 160, 250, 600]) {
    const { people, wait, step } = street(), seen = new Set();
    people.tell({ type: 'welcome', people: [{ seat: 3, id: key('a'), card: card('Ada') }] });
    step(3, 0, 2);
    const [ada] = people.people.values(), look = (pictures) => { for (let i = 0; i < pictures; i++) { wait(16); seen.add(Math.round(ada.z)); } };
    look(50); step(3, 0, -60, { age }); look(30);
    assert.deepEqual([...seen], [2, -60], `news of ${age} ms ago`);
    assert.equal(ada.jumps, 1);
  }
});

test('after a break the same people are the same figures', () => {
  const { people, log, step } = street();
  people.tell({ type: 'welcome', people: [{ seat: 1, id: key('a'), card: card('Ada') }, { seat: 2, id: key('b'), card: card('Bo') }] });
  step(1, 0, 0); step(2, 1, 1);
  const ada = [...people.people.values()][0];
  log.length = 0;
  people.tell({ type: 'welcome', people: [{ seat: 9, id: key('a'), card: card('Ada B') }] });
  step(9, 2, 2);
  assert.deepEqual(log, [['Leave', 'Bo']]);
  assert.equal([...people.people.values()][0], ada);
  assert.equal(ada.name, 'Ada B');
});

test('doors that are shut and people one wants to hear nothing of, whatever the world sends', () => {
  const { people, log, step } = street({ absent: (id) => id === key('x'), silent: (id) => id === key('m') });
  people.tell({ type: 'welcome', people: [{ seat: 1, id: key('x'), card: card('Shut') }, { seat: 2, id: key('m'), card: card('Muted') }] });
  people.tell({ type: 'join', seat: 5, id: key('x'), card: card('Shut') });
  step(1, 0, 0); step(5, 0, 0); step(2, 1, 1);
  people.tell({ type: 'say', seat: 2, text: 'psst' });
  assert.deepEqual(log, [['Join', 'Muted', 'already']]);
});

test('shapes without a name, at most 64 people, and bytes that make no sense', () => {
  const { people, step } = street();
  people.tell({ type: 'welcome', people: Array.from({ length: 200 }, (_, seat) => ({ seat, id: null, card: null })) });
  assert.equal(people.all.length, 64);
  people.tell({ type: 'join', seat: 210, id: null, card: null });
  assert.equal(people.all.length, 64);
  step(0, 0, 0);
  const [shape] = people.people.values();
  assert.deepEqual([shape.name, shape.look, shape.key], ['', SHAPE, null]);
  assert.equal(people.hear(new Uint8Array([9, 9, 9])), 'version');
  assert.ok(['version', 'broken'].includes(people.hear(new Uint8Array(0))));
  people.clear(); assert.equal(people.all.length + people.people.size, 0);
});

test('one bad listener does not silence the others', () => {
  const { people, log, step } = street(), { error } = console;
  console.error = () => {};
  people.onJoin(() => { throw new Error('oh'); }); people.onJoin(() => log.push(['Join', 'second']));
  people.tell({ type: 'welcome', people: [{ seat: 1, id: key('a'), card: card('Ada') }] });
  try { step(1, 0, 0); } finally { console.error = error; }
  assert.deepEqual(log, [['Join', 'Ada', 'already'], ['Join', 'second']]);
});

test('my own steps: about ten a second at most, always how it ended, and a wave at once', async () => {
  const sent = [], own = createOwnSteps({ send: (bytes) => sent.push(unpack(bytes, { has: () => true })) });
  own.begin(7);
  assert.equal(own.wave(), false, 'nobody knows yet where I am');
  const began = performance.now();
  let x = 0;
  while (performance.now() - began < 600) { x += 0.02; own.move({ x, z: 0, heading: Math.PI / 2, speed: 1.2 }); await sleep(8); }
  const walked = sent.length;
  assert.ok(walked >= 4 && walked <= 8, `${walked} in 600 ms`);
  own.move({ x, z: 0, heading: Math.PI / 2, speed: 0 }); await sleep(250);
  const { people: [last] } = sent.at(-1);
  assert.ok(last.seat === 7 && last.speed === 0 && Math.abs(last.x - x) < 0.02);
  assert.equal(own.wave(), true);
  assert.equal(sent.at(-1).people[0].wave, true);
  const before = sent.length;
  own.begin(8);
  assert.equal(sent.length, before + 1); assert.equal(sent.at(-1).people[0].seat, 8, 'a new street is told at once');
  own.close();
});

test('whoever says nothing is let go after 45 s, and a city says that it is there without its page', async () => {
  const there = await world({ now: () => performance.now() * 200 }), enter = async (pulse, how) => { // 45 s are 225 ms here
    const line = await knock(there.address, { policy: null });
    await hello(line, { how, me: createIdentity(vault()).at('x'), card: card('Ada'), pulse });
    const end = { code: null }; line.ws.onClose((code) => { end.code = code; });
    return end;
  };
  const [silent, mail, alive, looking] = [await enter(60_000, 'walk'), await enter(60_000, 'mail'), await enter(40, 'walk'), await enter(40, 'look')];
  await until(() => silent.code !== null && mail.code !== null);
  await sleep(2100);
  assert.deepEqual([silent.code, mail.code, alive.code, looking.code], [1001, 1001, null, null]);
});

test('what a world hears of my clock begins when I come in, so that two worlds cannot compare it', () => {
  let t = 5_000_000;
  const sent = [], own = createOwnSteps({ now: () => t, send: (bytes) => sent.push(unpack(bytes, { has: () => true })) });
  for (const wait of [700, 90_000]) {
    own.begin(1); t += wait;
    own.move({ x: wait / 1000, z: 0, heading: 0, speed: 0 });
    own.wave();
    assert.equal(Math.round(sent.at(-1).time), wait);
  }
  own.close();
});
