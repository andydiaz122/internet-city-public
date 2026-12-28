// What the city remembers, for how long, and that it forgets.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { DAY, HOUR, createCache, trimFolder } from '../server/cache.mjs';

const MINUTE = 60_000;

const home = await fs.mkdtemp(path.join(os.tmpdir(), 'small-cache-'));
test.after(() => fs.rm(home, { recursive: true, force: true }));
let rooms = 0;
const room = async () => { const dir = path.join(home, String(rooms++)); await fs.mkdir(dir); return dir; };
const counter = (value = (n) => n) => { const make = async () => value(++make.times); make.times = 0; return make; };

test('an answer is good for its time, in memory and on disk', async () => {
  for (const dir of [null, await room()]) {
    let time = 1_000_000;
    const make = counter(), cache = createCache({ dir, now: () => time });
    const ask = (more) => cache.remember('a', make, more);
    assert.deepEqual([await ask(), await ask()], [1, 1]);
    time += DAY - 1;
    assert.equal(await ask(), 1);
    time += 1;
    assert.equal(await ask({ keep: HOUR }), 2, 'a day is over');
    time += HOUR;
    assert.equal(await ask({ keep: (value) => value * HOUR }), 3, 'an hour is over');
    time += 3 * HOUR - 1;
    assert.equal(await ask(), 3, 'the answer itself said how long');
    time -= 10 * HOUR;
    assert.equal(await ask(), 4, 'a clock that was set back makes no answer last longer');
  }
});
test('the next start finds what was written, under its own question only', async () => {
  const dir = await room(), make = counter((n) => ({ n, text: 'é"\u2028' }));
  await createCache({ dir }).remember('where', make);
  const second = createCache({ dir });
  assert.deepEqual(await second.remember('where', make), { n: 1, text: 'é"\u2028' });
  assert.deepEqual((await second.remember('elsewhere', make)).n, 2);
  // The same file for another question can only be a file somebody has moved.
  const [one, other] = await fs.readdir(dir), text = await fs.readFile(path.join(dir, one), 'utf8');
  await fs.writeFile(path.join(dir, other), text);
  const third = createCache({ dir });
  assert.deepEqual([(await third.remember('where', make)).n, (await third.remember('elsewhere', make)).n].filter((n) => n > 2).length, 1);
});
test('a damaged file, a folder in its place and a full disk only mean asking again', async () => {
  const said = [], log = (text) => said.push(text);
  for (const damage of ['', '{"key":"a","at":1,"unt', 'null', '[]', '"text"', '{}', '{"key":"a","at":0,"until":"never","value":7}']) {
    const dir = await room(), make = counter();
    await createCache({ dir }).remember('a', make);
    await fs.writeFile(path.join(dir, (await fs.readdir(dir))[0]), damage);
    assert.equal(await createCache({ dir, log }).remember('a', make), 2, damage);
    assert.equal(await createCache({ dir, log }).remember('a', make), 2, 'and it is mended');
  }
  assert.deepEqual(said, []);
  const dir = await room(), file = path.join(dir, 'file');
  await fs.writeFile(file, '');
  assert.equal(await createCache({ dir: file, log }).remember('a', counter()), 1, 'the answer is good although it cannot be written down');
  assert.match(said.join(), /could not write/);
});
test('what is written while something old is cleared away stays', async (t) => {
  const dir = await room(), make = counter(), { rm } = fs;
  await createCache({ dir }).remember('a', make);
  await fs.writeFile(path.join(dir, (await fs.readdir(dir))[0]), 'damaged');
  t.mock.method(fs, 'rm', async (...file) => { await new Promise((ok) => setTimeout(ok, 40)); return rm(...file); }); // a slow disk
  assert.equal(await createCache({ dir }).remember('a', make), 2);
  await new Promise((ok) => setTimeout(ok, 80));
  assert.equal(await createCache({ dir }).remember('a', make), 2);
});
test('asked twice at the same moment it is made once, and a failure is not remembered', async () => {
  const cache = createCache(), make = counter();
  assert.deepEqual(await Promise.all([cache.remember('a', make), cache.remember('a', make), cache.remember('b', make)]), [1, 1, 2]);
  const fails = counter(() => { throw new Error('not today'); });
  await Promise.all([1, 2].map(() => assert.rejects(cache.remember('c', fails), /not today/)));
  assert.equal(fails.times, 1);
  assert.equal(await cache.remember('c', make), 3);
});
test('memory has room for so many, and the disk still knows the others', async () => {
  const dir = await room(), cache = createCache({ dir, most: 3 }), make = counter();
  for (const key of 'abcde') await cache.remember(key, make);
  assert.equal(cache.size, 3);
  assert.equal(await cache.remember('a', make), 1);
  assert.equal(make.times, 5);
});
test('what is over is removed from the disk, not only unused: it says where somebody has been', async () => {
  let time = Date.now();
  const dir = await room(), now = () => time, first = createCache({ dir, now }), names = async () => (await fs.readdir(dir)).sort();
  await first.remember('a short visit', counter(), { keep: HOUR });
  const [short] = await names();
  await first.remember('a long one', counter(), { keep: 3 * DAY });
  const long = (await names()).find((name) => name !== short), [left, busy] = ['a', 'b'].map((letter) => `${letter.repeat(40)}.json.${randomUUID()}`);
  for (const name of [left, busy, 'notes.json']) await fs.writeFile(path.join(dir, name), '{"key":"half a vis'); // the last one is not ours
  await fs.utimes(path.join(dir, left), new Date(), new Date(Date.now() - 2 * MINUTE)); // a crash left this one, the other is being written right now
  time += DAY;
  const second = createCache({ dir, now }); // the next start of the city
  await second.remember('today', counter(), { keep: HOUR }); // is written when the rest is cleared away
  const today = (await names()).find((name) => ![long, busy, 'notes.json'].includes(name));
  assert.deepEqual(await names(), [long, busy, 'notes.json', today].sort());
  assert.ok(![short, left].includes(today));
  assert.equal(await second.remember('a long one', counter(() => 'asked again')), 1);
  time += 2 * DAY; // a city that stays open does it as well
  await second.remember('two days later', counter());
  const rest = await names();
  assert.equal(rest.length, 3);
  assert.ok(rest.includes(busy) && rest.includes('notes.json') && !rest.includes(long) && !rest.includes(today));
  time += 2 * DAY;
  createCache({ dir, now }); // starting is enough, nobody has to ask for anything
  for (let i = 0; i < 300 && (await names()).length > 2; i++) await new Promise((ok) => setTimeout(ok, 10));
  assert.deepEqual(await names(), [busy, 'notes.json'].sort());
});

test('the folder stays small: the oldest files go first, links and folders are left alone', async () => {
  const dir = await room(), outside = await room(), now = Date.now();
  await fs.mkdir(path.join(dir, 'pictures/deep'), { recursive: true });
  await fs.writeFile(path.join(outside, 'precious'), Buffer.alloc(5000));
  await fs.symlink(outside, path.join(dir, 'way-out'));
  await fs.symlink(path.join(outside, 'precious'), path.join(dir, 'link'));
  for (const [name, days] of [['new', 1], ['pictures/old', 9], ['pictures/deep/older', 20], ['middle', 5]]) { await fs.writeFile(path.join(dir, name), Buffer.alloc(1000)); await fs.utimes(path.join(dir, name), new Date(), new Date(now - days * DAY)); }
  const left = async () => (await fs.readdir(dir, { recursive: true, withFileTypes: true })).filter((e) => e.isFile()).map((e) => e.name).sort();
  assert.deepEqual(await trimFolder(dir, { maxBytes: 4000 }), { bytes: 4000, removed: 0 });
  assert.deepEqual(await trimFolder(dir, { maxBytes: 2999 }), { bytes: 2000, removed: 2 });
  assert.deepEqual(await left(), ['middle', 'new']);
  assert.deepEqual(await trimFolder(dir, { maxAge: 3 * DAY }), { bytes: 1000, removed: 1 });
  assert.deepEqual(await left(), ['new']);
  assert.equal((await fs.stat(path.join(outside, 'precious'))).size, 5000);
  assert.deepEqual(await trimFolder(path.join(dir, 'not there')), { bytes: 0, removed: 0 });
});
