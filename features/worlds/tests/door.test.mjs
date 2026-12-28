// The door of a world, tried by somebody who does not play by the rules: forged, repeated and shouted words on a bare line.
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { inspect } from 'node:util';
import { createIdentity } from '../../../server/vault/identity.mjs';
import { hello, knock } from '../city/greet.mjs';
import { pack, unpack } from '../packets.js';
import { LIMITS, VERSION, cleanCard, signed } from '../protocol.js';
import { addressOf } from '../world.mjs';
import { sleep, test, until, vault, world } from './smallWorld.mjs';

const somebody = () => createIdentity(vault()).at('here'), card = (name) => ({ name, look: {}, line: '' });
/** A line that remembers how it ended and what it heard. */
async function line(there) {
  const l = await knock(there.address, { policy: null }), end = { code: null, heard: [], seats: new Set(), at: new Map() };
  l.ws.onClose((code) => { end.code = code; });
  return Object.assign(end, { l, say: (message) => l.ws.send(typeof message === 'string' || message instanceof Uint8Array ? message : JSON.stringify(message)), listen() { l.take((data, binary) => { if (binary) for (const { seat, x, wave } of unpack(data, { has: () => true }).people) { end.seats.add(seat); end.at.set(seat, { x, wave }); } else end.heard.push(JSON.parse(data)); }); return end; } });
}
const greet = ({ l }, me, more = {}) => ({ version: VERSION, how: 'walk', id: me.id, world: l.greeting.id, nonce: l.greeting.nonce, mine: l.greeting.nonce, card: card('X'), ...more });
async function inside(there, me = somebody(), more = {}) { const one = await line(there); await hello(one.l, { how: 'walk', me, card: card('Ada'), ...more }); return Object.assign(one, { me }).listen(); }

test('nobody can come as somebody else: not with their name, not with words they said before', async () => {
  const there = await world({ perAddress: 50 }), ada = somebody(), mallory = somebody();
  const forged = await line(there);
  forged.say({ type: 'hello', ...signed(mallory, 'hello', greet(forged, ada)) });
  await until(() => forged.code === 4005);
  // Ada's own hello, caught in one conversation and said again in the next.
  const first = await line(there), caught = { type: 'hello', ...signed(ada, 'hello', greet(first, ada)) };
  const again = await line(there); again.say(caught);
  await until(() => again.code === 4005);
  const elsewhere = await line(there);
  elsewhere.say({ type: 'hello', ...signed(ada, 'hello', greet(elsewhere, ada, { world: 'w'.repeat(43) })) });
  await until(() => elsewhere.code === 4005);
  assert.equal(there.streets.people, 0);
  first.say(caught);
  await until(() => there.streets.people === 1);
});

test('nobody can change somebody else\'s card, shut doors in their name, or have them forgotten', async () => {
  const there = await world({ perAddress: 50 }), ada = await inside(there), bo = await inside(there), mallory = await inside(there), { greeting } = mallory.l;
  const forge = (what, more) => ({ type: what, ...signed(ada.me, what, { world: greeting.id, nonce: greeting.nonce, ...more }) }); // even with Ada's own key it is not Mallory's line
  mallory.say(forge('card', { card: card('Fooled') })); mallory.say(forge('shut', { id: bo.me.id, on: true })); mallory.say(forge('forget', { id: ada.me.id }));
  const theirs = signed(mallory.me, 'shut', { world: greeting.id, nonce: greeting.nonce, id: bo.me.id, on: true });
  bo.say({ type: 'shut', ...theirs }); // caught from another line
  mallory.say({ type: 'card', said: theirs.said, sign: theirs.sign }); // signed for something else
  await sleep(80);
  assert.equal(there.streets.people, 3);
  assert.deepEqual(bo.heard.filter(({ type }) => type !== 'join' && type !== 'unseen'), []);
  assert.deepEqual(ada.heard.filter(({ type }) => type !== 'join' && type !== 'unseen'), []);
});

test('nobody moves another figure or makes it wave', async () => {
  const there = await world({ perAddress: 50 }), ada = await inside(there), bo = await inside(there), step = (one, seat, x, wave = false) => one.say(new Uint8Array(pack([{ seat, x, z: 0, heading: 0, speed: 0, wave }], { tick: performance.now() })));
  step(ada, 0, 1); await until(() => bo.at.has(0));
  for (let i = 0; i < 5; i++) step(bo, 0, 50, true); // Ada's seat
  await sleep(400);
  assert.equal(ada.at.has(1), false, 'and it is no step of his own either');
  step(bo, 1, 2); step(ada, 0, 1.5);
  await until(() => bo.at.get(0).x > 1.4);
  assert.deepEqual([bo.at.get(0).x < 1.6, bo.at.get(0).wave, bo.code, ada.code], [true, false, null, null]);
});

test('nonsense ends the conversation', async () => {
  const there = await world({ perAddress: 50 }), ada = await inside(there);
  for (let i = 0; i < 40; i++) ada.say(new Uint8Array(30).fill(i));
  await until(() => ada.code === 1008);
  const bo = await inside(there);
  for (const words of ['{', '[]', '{"type":"hello"}', '{"type":"constructor"}', '{"type":"say","text":5}', '{"type":"post","n":1,"box":"x"}', ...Array(30).fill('null')]) bo.say(words);
  await until(() => bo.code === 1008);
  const loud = await inside(there);
  for (let i = 0; i < 500; i++) loud.say('{"type":"here"}');
  await until(() => loud.code === 1008);
  const silent = await line(there); silent.say({ type: 'say', text: 'before any hello' }); // nothing is heard before the card
  await sleep(40);
  assert.equal(there.streets.people, 0);
});

/** Somebody who only looks: one sentence, without a key and without a signature. */
async function looker(there) { const one = await line(there); await hello(one.l, { how: 'look', me: null }); return one.listen(); }

test('so many with a card from one address, the same person at a second window, and a full world', async () => {
  let t = 0;
  const there = await world({ perAddress: 3, now: () => t }), all = [await inside(there), await inside(there), await inside(there)];
  const fourth = await line(there), me = somebody(); fourth.say({ type: 'hello', ...signed(me, 'hello', greet(fourth, me)) });
  await until(() => fourth.code === 4003);
  t += 1000;
  await inside(there, all[0].me); await until(() => all[0].code === 4001);
  assert.deepEqual([there.streets.people, all[1].code, all[2].code], [3, null, null], 'whoever is in with a card stays in');
  const small = await world({ most: 1, perAddress: 50 }); await inside(small);
  const late = await line(small); late.say({ type: 'hello', ...signed(all[1].me, 'hello', greet(late, all[1].me)) });
  await until(() => late.code === 4004);
});

test('whoever only looks keeps nobody out: neither those with a card nor those who come to look after them', async () => {
  const there = await world({ perAddress: 3 }), looks = [await looker(there), await looker(there), await looker(there)];
  const ada = await inside(there), late = await looker(there);
  await until(() => looks[0].code === 4006); // whoever has looked longest makes room
  assert.deepEqual([...looks.slice(1), late, ada].map(({ code }) => code), [null, null, null, null]);
  assert.deepEqual([there.streets.people, there.streets.unseen], [1, 3]);
  await inside(there); await inside(there);
  assert.deepEqual([there.streets.people, there.streets.unseen], [3, 3], 'and with a card nobody takes a place from those who look');
  const full = await world({ most: 1, perAddress: 1 }), first = await looker(full), second = await line(full);
  second.say({ type: 'hello', said: JSON.stringify(greet(second, { id: null }, { how: 'look', id: null })) });
  await until(() => second.code === 4004);
  assert.equal(first.code, null, 'nobody is put out for somebody who does not get in');
});

test('behind a shut door not even steps come through, in either direction', async () => {
  const there = await world({ perAddress: 50 }), [ada, bo, cem] = [await inside(there), await inside(there), await inside(there)]; // seats 0, 1 and 2
  const walk = async () => { for (let i = 0; i < 6; i++) { [ada, bo, cem].forEach((one, seat) => one.say(new Uint8Array(pack([{ seat, x: seat + i / 10, z: 0, heading: 0, speed: 1 }], { tick: performance.now() })))); await sleep(90); } };
  const sees = (one, seat) => one.seats.has(seat);
  await walk();
  assert.ok(sees(ada, 1) && sees(bo, 0) && sees(cem, 0) && sees(cem, 1));
  ada.say({ type: 'shut', ...signed(ada.me, 'shut', { world: ada.l.greeting.id, nonce: ada.l.greeting.nonce, id: bo.me.id, on: true }) });
  await until(() => bo.heard.some(({ type, seat }) => type === 'leave' && seat === 0));
  for (const one of [ada, bo, cem]) one.seats.clear();
  await walk();
  assert.deepEqual([sees(ada, 1), sees(bo, 0), sees(ada, 2), sees(bo, 2), sees(cem, 0), sees(cem, 1)], [false, false, true, true, true, true]);
});

test('another version is told so, and an old city hears it from the world', async () => {
  const there = await world(), one = await line(there), me = somebody();
  one.say({ type: 'hello', ...signed(me, 'hello', greet(one, me, { version: VERSION + 1 })) });
  await until(() => one.code === 4002);
});

test('two sentences a second, however fast they come', async () => {
  const there = await world({ perAddress: 50 }), ada = await inside(there), bo = await inside(there);
  const step = (one, seat) => one.say(new Uint8Array(pack([{ seat, x: seat, z: 0, heading: 0, speed: 0 }], { tick: performance.now() })));
  step(ada, 0); step(bo, 1); await sleep(30);
  for (let i = 0; i < 30; i++) ada.say({ type: 'say', text: `${i}` });
  await sleep(120);
  assert.equal(bo.heard.filter(({ type }) => type === 'say').length, 4);
});

test('no website can walk its visitors in, and only the front page answers', async () => {
  const there = await world(), port = there.port;
  const ask = (headers, path = '/') => new Promise((ok, fail) => { const q = http.request({ host: '127.0.0.1', port, path, headers }, (r) => { let text = ''; r.on('data', (d) => { text += d; }); r.on('end', () => ok([r.statusCode, text, r.headers])); }); q.on('upgrade', (r, socket) => { socket.destroy(); ok([r.statusCode]); }); q.on('error', fail); q.end(); });
  const upgrade = { connection: 'Upgrade', upgrade: 'websocket', 'sec-websocket-version': '13', 'sec-websocket-key': 'AAAAAAAAAAAAAAAAAAAAAA==' };
  assert.equal((await ask(upgrade))[0], 101);
  assert.equal((await ask({ ...upgrade, origin: 'https://site.example' }))[0], 403);
  assert.equal((await ask(upgrade, '/other'))[0], 403);
  const [status, page, headers] = await ask({ host: '<script>alert(1)</script>' });
  assert.equal(status, 200);
  assert.ok(!page.includes('<script') && /Of you: nothing/.test(page) && /for 30 days at most/.test(page));
  assert.match(page, /For a short time it counts in its memory how many people came in from one internet address/, 'and what is kept of an address after its visitor has gone');
  assert.match(headers['content-security-policy'], /default-src 'none'/);
  assert.equal((await ask({}, '/key.json'))[0], 404);
});

test('who is at the other end: the last program before the world says it, and nobody can make it up', () => {
  const from = (remoteAddress, forwarded) => ({ socket: { remoteAddress }, headers: forwarded ? { 'x-forwarded-for': forwarded } : {} });
  assert.equal(addressOf(from('203.0.113.5', '198.51.100.1'), 0), '203.0.113.5');
  assert.equal(addressOf(from('127.0.0.1', '10.0.0.1, 198.51.100.7'), 1), '198.51.100.7');
  assert.equal(addressOf(from('127.0.0.1', 'made up, 198.51.100.7, 192.0.2.1'), 2), '198.51.100.7');
  assert.equal(addressOf(from('::ffff:203.0.113.5'), 0), '203.0.113.5');
  assert.equal(addressOf(from('2001:db8:1:2:3:4:5:6'), 0), addressOf(from('2001:db8:1:2::9'), 0));
  assert.notEqual(addressOf(from('2001:db8:1:2::1'), 0), addressOf(from('2001:db8:1:3::1'), 0));
});

test('a card holds a name, clothes and a sentence, and nothing else gets through', () => {
  const got = cleanCard({ name: 'A\u202eB\n'.repeat(40), look: { top: '#112233', onclick: '<b>' }, line: '<img src=x>'.repeat(20), email: 'x@y.example', __proto__: { a: 1 } });
  assert.deepEqual(Object.keys(got), ['name', 'look', 'line']);
  assert.ok(got.name.length <= 24 && got.line.length <= 60 && !/[\u202e\n]/.test(got.name));
  assert.deepEqual(got.look, {});
  for (const odd of [null, 5, 'x', [], { name: {}, look: [], line: 7 }]) assert.deepEqual(cleanCard(odd), { name: '', look: {}, line: '' });
});

/** Lines without any network that say nothing, or these words as soon as they are greeted: what the door gives them and how each ended. */
function silent(there, address, count, words = null) { return Array.from({ length: count }, () => { let hear; const one = { code: null, buffered: 0, send: () => true, onMessage(fn) { hear = fn; }, onClose() {}, close(code) { one.code ??= code; } }; there.door.attach(one, address); if (words) hear(words, false); return one; }); }
const LOOK = JSON.stringify({ type: 'hello', said: JSON.stringify({ version: VERSION, how: 'look', id: null }) });

test('a flood of people who only look is a few numbers for the street, and touches nobody at another address', async () => {
  const there = await world(), ada = await inside(there), [bo] = silent(there, '203.0.113.9', 1, LOOK), flood = silent(there, '198.51.100.1', 2000, LOOK);
  await sleep(450);
  assert.deepEqual([flood.filter(({ code }) => code === null).length, there.streets.unseen, ada.code, bo.code], [LIMITS.perAddress, LIMITS.perAddress + 1, null, null]);
  // One number after all of it, and then silence: her city hangs up on a world that sends more than 400 messages a second.
  assert.deepEqual(ada.heard, [{ type: 'unseen', count: LIMITS.perAddress + 1 }]);
  silent(there, '127.0.0.1', 2000, LOOK); await inside(there);
  assert.equal(there.streets.people, 2, 'and whoever has a card comes in, also from the address of the flood');
});

/** Comes in with a card and is gone again, so many times, without any network. */
function comeAndGo(there, address, count, me = somebody()) {
  for (let i = 0; i < count; i++) {
    let hear, end, greeting;
    there.door.attach({ buffered: 0, send(text) { greeting ??= JSON.parse(text); return true; }, onMessage(fn) { hear = fn; }, onClose(fn) { end = fn; }, close() {} }, address);
    hear(JSON.stringify({ type: 'hello', ...signed(me, 'hello', greet({ l: { greeting } }, me)) }), false);
    end(1000);
  }
}
test('whoever comes and goes without end does not empty the street: each city in it would hang up on a world that says too much', async () => {
  let t = 0;
  const there = await world({ now: () => t }), ada = await inside(there), told = async () => { await sleep(60); return ada.heard.filter(({ type }) => type === 'join' || type === 'leave').length; };
  comeAndGo(there, '198.51.100.1', 500);
  assert.equal(await told(), 2 * LIMITS.perAddress, 'as many at once as may be there together');
  t += 2000; await sleep(1100); // the door has cleared up once meanwhile, and has not forgotten them
  comeAndGo(there, '198.51.100.1', 500);
  assert.equal(await told(), 2 * (LIMITS.perAddress + 2), 'then one a second');
  await inside(there);
  assert.equal(there.streets.people, 2, 'and nobody at another address notices');
});

test('lines that say nothing lock nobody out: the oldest of them gives way', async () => {
  const there = await world(), idle = [];
  for (let i = 0; i < 30; i++) idle.push(await line(there)); // six times as many as people may come from one address
  const ada = await inside(there);
  assert.equal(there.streets.people, 1);
  silent(there, '198.51.100.1', 5000); // somebody else, at full speed
  const bo = await line(there); // came in the middle of it and says hello at once
  silent(there, '127.0.0.1', LIMITS.strangersAt - 1);
  await hello(bo.l, { how: 'walk', me: somebody(), card: card('Bo') });
  assert.deepEqual([there.streets.people, ada.code, bo.code], [2, null, null]);
  const before = there.door.size, more = silent(there, '198.51.100.1', 10);
  assert.equal(there.door.size, before, 'and there are never more than so many');
  assert.ok(more.every(({ code }) => code === null));
});

test('from however many addresses: lines that say nothing do not fill the world, neither its memory nor its places', async () => {
  const there = await world({ most: 3 });
  for (let i = 0; i < 40; i++) silent(there, `2001:db8:0:${i}`, 100);
  assert.equal(there.door.size, LIMITS.strangers);
  await inside(there); await inside(there);
  assert.equal(there.streets.people, 2);
});

test('a line that says nothing for a few seconds ends, and one that has hung up is gone at once', async () => {
  let t = 0;
  const there = await world({ now: () => t }), idle = await line(there), ada = await inside(there);
  idle.l.ws.close();
  await until(() => there.door.size === 1);
  const other = await line(there);
  t = LIMITS.hello + 1;
  await until(() => other.code === 1001);
  assert.equal(ada.code, null, 'whoever has said hello has more time');
  assert.ok(LIMITS.hello <= 5000);
});

test('whoever asks for letters without reading the answers does not fill the world\'s memory', async () => {
  const there = await world({ perAddress: 50 }), box = 'ab'.repeat(16), one = await line(there), me = somebody();
  for (let i = 0; i < 16; i++) await there.boxes.post(box, Buffer.alloc(65_536, i)); // a megabyte: one answer
  await hello(one.l, { how: 'mail', me });
  let answers = 0, waiting = 0, reads = 0;
  const { read } = there.boxes; there.boxes.read = (...what) => { reads += 1; return read(...what); };
  const { ws } = [...there.door.lines].find((l) => l.id === me.id), { send } = ws;
  ws.send = (text) => { answers += 1; waiting += text.length; return send(text); };
  Object.defineProperty(ws, 'buffered', { get: () => waiting }); // nothing of it has been read
  for (let i = 0; i < 100; i++) one.say({ type: 'read', n: i, box, after: 0 });
  await until(() => answers);
  await sleep(120);
  assert.deepEqual([answers, reads], [1, 1], 'the next one is not even fetched from the disk');
  waiting = 0; // now it reads
  await until(() => answers === 2);
  one.say({ type: 'follow', n: 200, box });
  await sleep(50); waiting = 3_000_000;
  await there.boxes.post(box, Buffer.alloc(65_536));
  await until(() => one.code === 1013);
});

test('a thousand shut doors are taken along, and one can be opened again when there are that many', async () => {
  const there = await world({ perAddress: 50 }), bo = await inside(there), others = Array.from({ length: LIMITS.shut - 1 }, (_, i) => String(i).padStart(43, 'k'));
  const ada = await inside(there, somebody(), { shut: [...others, bo.me.id] });
  await sleep(40);
  assert.ok(!bo.heard.some(({ type }) => type === 'join'), 'the last one counts as much as the first');
  ada.say({ type: 'shut', ...signed(ada.me, 'shut', { world: ada.l.greeting.id, nonce: ada.l.greeting.nonce, id: bo.me.id, on: false }) });
  await until(() => bo.heard.some(({ type }) => type === 'join'));
});

test('whoever is shut out learns nothing from what does not come', async () => {
  const there = await world({ perAddress: 50 }), bo = await line(there), him = somebody();
  await hello(bo.l, { how: 'walk', me: him, card: card('Bo') });
  let bundles = 0;
  bo.l.take((data, binary) => { if (binary) bundles += 1; else bo.heard.push(JSON.parse(data)); });
  const ada = await inside(there, somebody(), { shut: [him.id] }); // seat 1
  await sleep(200); bundles = 0;
  for (let i = 0; i < 8; i++) { ada.say(new Uint8Array(pack([{ seat: 1, x: i / 10, z: 0, heading: 0, speed: 1 }], { tick: performance.now() }))); await sleep(60); }
  assert.deepEqual([bundles, bo.heard], [0, []], 'not even empty bundles while somebody walks whom he cannot see');
});

test('to call somebody a friend does not lead to them when they have shut the door', async () => {
  const there = await world({ perAddress: 50, size: 3, keep: 1 }), him = somebody(), first = [await inside(there), await inside(there)]; // the first street has one seat left, for friends
  const ada = await inside(there, somebody(), { shut: [him.id], friends: [first[0].me.id] });
  assert.equal(there.streets.streets, 1);
  first[0].l.close(); await until(() => there.streets.people === 2);
  const bo = await line(there), welcome = await hello(bo.l, { how: 'walk', me: him, card: card('Bo'), friends: [ada.me.id] });
  assert.deepEqual(welcome.people, [], 'he comes into another street, as a stranger would');
  assert.equal(there.streets.streets, 2);
  const cy = await line(there), hers = await hello(cy.l, { how: 'walk', me: somebody(), card: card('Cy'), friends: [ada.me.id] });
  assert.equal(hers.people.length, 2, 'and somebody else does come to her');
});

test('of the friends somebody names nothing stays in the world', async () => {
  const there = await world(), friend = 'f'.repeat(43);
  await inside(there, somebody(), { friends: [friend] });
  assert.ok(!inspect([...there.door.lines], { depth: 4 }).includes(friend));
});

test('a request with a crooked address is turned away, and the world goes on', async () => {
  const there = await world();
  for (const url of ['//[', '*', 'http://[', '/elsewhere', '/?x']) {
    const answer = await new Promise((ok) => { const s = net.connect(there.port, '127.0.0.1', () => s.write(`GET ${url} HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: ${'A'.repeat(22)}==\r\n\r\n`)); s.once('data', (d) => { ok(String(d).slice(9, 12)); s.destroy(); }); });
    assert.equal(answer, url === '/?x' ? '101' : '403', url);
  }
  await inside(there);
});
