// The mailbox: closed envelopes for whoever knows the name of the box, brought and fetched by the city's own server.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createIdentity } from '../../../server/vault/identity.mjs';
import { hello, knock } from '../city/greet.mjs';
import { createBoxes } from '../world/boxes.mjs';
import { city, crooked, room, sleep, test, until, vault, world } from './smallWorld.mjs';

const BOX = 'ab'.repeat(16), OTHER = 'cd'.repeat(16), words = (text) => new TextEncoder().encode(text), text = (bytes) => new TextDecoder().decode(bytes);
/** A city whose visitor has been in that world. */
const joined = (there, o) => { const one = city(o); one.box.put({ kind: 'world', id: there.address, source: 'others', value: { address: there.address, name: 'The Corner', key: there.id, since: '2026-12-01T10:00:00Z' } }); return one; };

test('what one city posts another one reads and follows, byte for byte and in order', async () => {
  const there = await world(), a = joined(there), b = joined(there), where = { world: there.address, box: BOX }, got = [];
  const every = Uint8Array.from({ length: 256 }, (_, i) => i), first = await a.mail.post(where, every);
  assert.deepEqual((await b.mail.read(where)).map(({ number, bytes }) => [number, [...bytes]]), [[first, [...every]]]);
  const stop = b.mail.follow(where, ({ number, bytes }) => got.push([number, text(bytes)]));
  await sleep(60);
  const second = await a.mail.post(where, words('two')), third = await a.mail.post(where, words('three'));
  await until(() => got.length === 2);
  assert.deepEqual(got, [[second, 'two'], [third, 'three']]);
  assert.ok(first < second && second < third);
  assert.deepEqual((await b.mail.read(where, second)).map((l) => text(l.bytes)), ['three']);
  assert.deepEqual(await b.mail.read({ world: there.address, box: OTHER }), [], 'another box is empty');
  stop();
  await a.mail.post(where, words('four'));
  await sleep(60);
  assert.equal(got.length, 2, 'whoever has stopped gets nothing more');
});

test('nothing is lost between reading and following, and old ones do not come back as new', async () => {
  const there = await world(), a = joined(there), b = joined(there), where = { world: there.address, box: BOX }, got = [];
  await a.mail.post(where, words('old'));
  await b.mail.read(where);
  await a.mail.post(where, words('between'));
  b.mail.follow(where, (l) => got.push(text(l.bytes)));
  await until(() => got.length === 1);
  assert.deepEqual(got, ['between']);
  const late = joined(there), heard = [];
  late.mail.follow(where, (l) => heard.push(text(l.bytes)));
  await sleep(80);
  await a.mail.post(where, words('new'));
  await until(() => heard.length && got.length === 2);
  assert.deepEqual(heard, ['new']);
  assert.deepEqual(got, ['between', 'new']);
});

test('one that arrives while older ones are still being fetched waits for them', async () => {
  let letters = [];
  const number = (n) => ({ number: n, bytes: btoa(`${n}`) }), there = await crooked(({ type, n, after }, say) => {
    if (type === 'follow') { say({ type: 'done', n, last: 2 }); say({ type: 'letter', box: BOX, ...number(3) }); }
    if (type === 'read') say({ type: 'done', n, letters: letters.filter((l) => l.number > after), more: false });
  }), b = joined(there), where = { world: there.address, box: BOX }, got = [];
  assert.deepEqual(await b.mail.read(where), []);
  letters = [number(1), number(2)];
  b.mail.follow(where, (l) => got.push(text(l.bytes)));
  await until(() => got.length === 3);
  assert.deepEqual(got, ['1', '2', '3']);
});

test('the vault is emptied while the line is open: nothing more goes to that world', async () => {
  const there = await world(), a = joined(there), where = { world: there.address, box: BOX };
  await a.mail.post(where, words('one'));
  a.box.empty();
  await assert.rejects(a.mail.post(where, words('two')), { code: 'not_joined' });
  assert.deepEqual((await joined(there).mail.read(where)).map((l) => text(l.bytes)), ['one']);
});

test('the world is gone for a while: what came meanwhile is delivered afterwards, once', async () => {
  const folder = room('mail-gone'), pauses = [60];
  let there = await world({ folder });
  const { port, address } = there, a = joined(there, { pauses }), b = joined(there, { pauses }), where = { world: address, box: BOX }, got = [];
  await a.mail.post(where, words('one'));
  b.mail.follow(where, (l) => got.push(text(l.bytes)));
  await sleep(80);
  await a.mail.post(where, words('two'));
  await until(() => got.length === 1);
  await there.close();
  await assert.rejects(a.mail.post(where, words('lost')), /cannot be reached|Nobody answers|hung up/);
  there = await world({ port, folder });
  await a.mail.post(where, words('three'));
  await until(() => got.length === 2);
  await a.mail.post(where, words('four'));
  await until(() => got.length === 3);
  assert.deepEqual(got, ['two', 'three', 'four']);
  assert.deepEqual((await b.mail.read(where)).map((l) => text(l.bytes)), ['one', 'two', 'three', 'four'], 'they lie on the disk');
});

test('limits: 64 kB, 32 digits, and only worlds the visitor has joined and not left', async () => {
  const there = await world(), a = joined(there), where = { world: there.address, box: BOX };
  await assert.rejects(a.mail.post(where, new Uint8Array(65_537)), { code: 'size' });
  await assert.rejects(a.mail.post(where, new Uint8Array(0)), { code: 'size' });
  assert.equal((await a.mail.read(where)).length, 0);
  await a.mail.post(where, new Uint8Array(65_536).fill(7));
  assert.equal((await a.mail.read(where))[0].bytes.length, 65_536);
  for (const box of ['', 'ab', `${BOX}0`, BOX.toUpperCase(), '../../../../etc/passwd/////////', null]) await assert.rejects(a.mail.post({ world: there.address, box }, words('x')), { code: 'box' }, String(box));
  await assert.rejects(city().mail.post(where, words('x')), { code: 'not_joined' });
  const page = a.page();
  page.do('forget', { address: there.address });
  assert.equal((await page.wait('left')).receipt, true);
  await assert.rejects(a.mail.post(where, words('x')), { code: 'not_joined' });
});

test('the world cannot tell the envelopes\' owner from the walker, and the vault says what went out', async () => {
  const there = await world(), a = joined(there), page = a.page(), where = { world: there.address, box: BOX };
  await page.enter(there.address);
  await a.mail.post(where, words('one')); await a.mail.post(where, words('two'));
  const notes = a.box.all('sent').filter(({ id }) => id.startsWith('mail/'));
  assert.equal(notes.length, 1, 'one line for a box and a day');
  assert.match(notes[0].value.what, /^2 closed envelopes for box abababab/);
  assert.ok(!JSON.stringify(a.box.all('sent')).includes('two'));
  await a.mail.post(where, words('three'), { what: 'Your turn at the table, closed', why: 'You did it in “One Book”' });
  const [named] = a.box.all('sent').filter(({ value }) => !value.count && value.what.startsWith('Your turn'));
  assert.deepEqual(named.value, { to: `The Corner (${there.address})`, what: 'Your turn at the table, closed', why: 'You did it in “One Book”' }, 'a part that knows what is in the envelope says so');
  assert.match(a.box.all('sent').find(({ id }) => id.startsWith('mail/')).value.what, /^2 closed/, 'and the same letter is not noted twice');
});

test('to the world the walker and the owner of the envelopes are two people', async () => {
  const came = [], posted = [], there = await crooked(({ type, claims, n, ...more }, say) => { if (type === 'hello') came.push([claims.how, claims.id]); if (type === 'post') { posted.push(Object.keys(more)); say({ type: 'done', n, number: 1 }); } }), a = joined(there);
  await a.page().enter(there.address);
  await a.mail.post({ world: there.address, box: BOX }, words('one'), { what: 'A secret of mine' });
  assert.deepEqual(posted, [['box', 'bytes']], 'what the envelope holds is noted here and not told there');
  assert.deepEqual(came.map(([how]) => how), ['walk', 'mail']);
  assert.notEqual(came[0][1], came[1][1]);
});

test('600 an hour for each visitor, and a new key does not help beyond the limit of the address', async () => {
  let t = 0; // milliseconds on the clock of this world, which stands still between two hundreds: a slow computer must not change the count
  const there = await world({ perAddress: 2, now: () => t }), take = async () => {
    const box = vault(), me = createIdentity(box).at('mail'), line = await knock(there.address, { policy: null });
    await hello(line, { how: 'mail', me });
    return line;
  };
  /** Tries to bring n envelopes, not faster than the line allows. @returns how many were taken */
  const bring = async (line, n) => {
    let taken = 0;
    const waits = new Map();
    line.take((data) => { const m = JSON.parse(data); waits.get(m.n)?.(m); });
    for (let i = 0; i < n; i += 100) {
      const answers = await Promise.all(Array.from({ length: 100 }, (_, j) => new Promise((ok) => { waits.set(i + j, ok); line.ws.send(JSON.stringify({ type: 'post', n: i + j, box: BOX, bytes: 'QUJD' })); })));
      taken += answers.filter((m) => m.number).length;
      t += 1000;
    }
    return taken;
  };
  const one = await take();
  assert.equal(await bring(one, 700), 600);
  one.close();
  const two = await take();
  assert.equal(await bring(two, 700), 600);
  two.close();
  const three = await take();
  assert.equal(await bring(three, 100), 0, 'for the address it is enough');
  t += 3_600_000;
  assert.equal(await bring(three, 100), 100, 'an hour later it may write again');
  three.close();
});

test('a box: the newest thousand, thirty days, whole files only, and never the same number twice', async () => {
  const folder = room('boxes');
  let t = 1_800_000_000_000;
  let boxes = await createBoxes({ folder, now: () => t, most: 5, days: 30 });
  for (let i = 0; i < 8; i++) await boxes.post(BOX, words(`${i}`));
  const read = async (after) => (await boxes.read(BOX, after)).letters.map((l) => Buffer.from(l.bytes, 'base64').toString());
  assert.deepEqual(await read(0), ['3', '4', '5', '6', '7']);
  const { number: last } = (await boxes.read(BOX, 0)).letters.at(-1);
  assert.equal(boxes.last(BOX), last);
  await fs.writeFile(path.join(folder, BOX, '99999999999.envelope.new'), 'half');
  await boxes.close();
  boxes = await createBoxes({ folder, now: () => t, most: 5, days: 30 });
  assert.deepEqual(await read(0), ['3', '4', '5', '6', '7'], 'after a new start');
  assert.deepEqual((await fs.readdir(path.join(folder, BOX))).filter((f) => f.endsWith('.new')), []);
  t = Date.now() + 31 * 86_400_000; // files carry the time of the disk
  assert.deepEqual(await read(0), [], 'too old ones are not given out, tidied up or not');
  await boxes.tidy();
  assert.deepEqual(await fs.readdir(folder), []);
  assert.equal(boxes.size, 0);
  assert.equal(boxes.weight, 0);
  assert.ok(await boxes.post(BOX, words('again')) > last, 'a reader who remembers the last number misses nothing');
  await boxes.close();
});

test('the folder is full: it says so and keeps what it has', async () => {
  const boxes = await createBoxes({ folder: room('full'), room: 3 * 4096 });
  for (let i = 0; i < 3; i++) await boxes.post(BOX, words('x'));
  await assert.rejects(boxes.post(BOX, words('x')), { why: 'room' });
  assert.equal((await boxes.read(BOX, 0)).letters.length, 3);
  await boxes.close();
});

test('names of boxes to which nobody listens any more are forgotten', async () => {
  const boxes = await createBoxes({ folder: room('names') });
  const stops = Array.from({ length: 50 }, (_, i) => boxes.follow(i.toString(16).padStart(32, '0'), () => {}));
  assert.equal(boxes.size, 50);
  for (const stop of stops) stop();
  assert.equal(boxes.size, 0);
  await boxes.close();
});

test('to ask for a box is written down as well: which world, how many boxes, one entry a day', async () => {
  const there = await world(), a = joined(there), note = () => a.box.all('sent').filter(({ id }) => id.startsWith('boxes/')).map(({ value }) => value);
  await a.mail.read({ world: there.address, box: BOX }); await a.mail.read({ world: there.address, box: BOX });
  assert.equal(note().length, 1);
  assert.match(note()[0].what, /^The name of one box/);
  const stop = a.mail.follow({ world: there.address, box: OTHER }, () => {});
  await until(() => /^The names of 2 boxes/.test(note()[0].what));
  assert.deepEqual([note().length, note()[0].to], [1, `The Corner (${there.address})`]);
  stop();
  const b = joined(there), of = (what) => b.box.all('sent').find(({ id }) => id.startsWith(what)).value.what;
  await Promise.all(['1', '2', '3', '4'].map((n) => b.mail.read({ world: there.address, box: n.repeat(32) })));
  assert.match(of('boxes/'), /^The names of 4 boxes/, 'also when all are asked for at once');
  await Promise.all(['a', 'b', 'c'].map((letter) => b.mail.post({ world: there.address, box: BOX }, words(letter))));
  assert.match(of('mail/'), /^3 closed envelopes/);
});

test('an envelope that left without an answer is written down all the same, and what cannot be written down does not leave', async () => {
  const came = [], there = await crooked(({ type }) => { came.push(type); }), a = joined(there), where = { world: there.address, box: BOX };
  const posted = a.mail.post(where, words('one')).catch((error) => error);
  await until(() => came.includes('post'));
  assert.match(a.box.all('sent').find(({ id }) => id.startsWith('mail/')).value.what, /^One closed envelope/);
  a.box.put = () => { throw new Error('the disk is full'); };
  await assert.rejects(a.mail.post(where, words('two')), /disk is full/);
  assert.equal(came.filter((type) => type === 'post').length, 1);
  a.part.close(); await posted;
});

test('a world that answers without end, sends what nobody asked for or gives strange reasons does no harm', async () => {
  let asked = 0, reading = null;
  const there = await crooked(({ type, n, box }, say) => {
    if (type === 'read') { asked += 1; say({ type: 'done', n, letters: reading, more: true }); }
    if (type === 'follow') { say({ type: 'done', n, last: 0 }); for (const letter of [{ number: 1e300, bytes: 'QUJD' }, { number: 1, bytes: 'A'.repeat(90_000) }, { number: 2 }, { number: '3', bytes: 'QUJD' }, { number: 4, bytes: 'QUJD' }]) say({ type: 'letter', box, ...letter }); }
    if (type === 'post') say({ type: 'done', n, sorry: 'constructor' });
  }), a = joined(there), where = { world: there.address, box: BOX }, got = [];
  reading = [{ number: 1, bytes: 'QUJD' }];
  assert.deepEqual((await a.mail.read(where)).map(({ number }) => number), [1], 'the same letter again and again is one letter');
  assert.equal(asked, 2);
  reading = [null, 5, { number: 1e300, bytes: 'QUJD' }, { number: 7, bytes: {} }, { number: 8, bytes: 'A'.repeat(90_000) }, { number: 9, bytes: 'QUJD' }];
  assert.deepEqual((await a.mail.read(where)).map(({ number }) => number), [9]);
  await assert.rejects(a.mail.post(where, words('x')), { message: 'The mailbox of this world does not work just now.' });
  a.mail.follow({ world: there.address, box: OTHER }, ({ number }) => got.push(number));
  await until(() => got.length);
  assert.deepEqual(got, [4]);
});

test('a world that pours out envelopes nobody asked for is hung up on', async () => {
  let gone = false;
  const there = await crooked(({ type, n }, say) => { if (type === 'read') { say({ type: 'done', n, letters: [], more: false }); for (let i = 0; i < 600; i++) say({ type: 'letter', box: OTHER, number: i, bytes: 'QUJD' }); setTimeout(() => { gone = say({ type: 'x' }) === false; }, 150); } }), a = joined(there);
  await a.mail.read({ world: there.address, box: BOX });
  await until(() => gone);
});
