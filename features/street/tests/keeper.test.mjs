import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { FLOOR, KEPT, addressOf, createKeeper } from '../keeper.mjs';
import { create } from '../server.mjs';

const HOUR = 3_600_000, base = await fs.mkdtemp(path.join(os.tmpdir(), 'street-'));
after(() => fs.rm(base, { recursive: true, force: true }));
let count = 0;
const shelf = (id, host = `${id}.example`, more = {}) => ({ id, address: `https://${host}/feed`, topic: 'art', makers: false, refresh: 'every 0.5 h', sizeKB: 20, ...more });
/** A keeper with a clock of its own and an internet that answers from a list. */
function keeper(shelves, { answers = {}, folder = path.join(base, String(++count)), clock = { now: 1e12 }, waits = [], logs = [] } = {}) {
  const asked = [], fetch = async (url, options) => { asked.push({ url, ...options }); const answer = answers[url] ?? { status: 200, body: 'one' }, a = typeof answer === 'function' ? await answer(options) : answer; if (a instanceof Error) throw a; return { headers: {}, ...a, body: Buffer.from(a.body ?? '') }; };
  const k = createKeeper({ shelves, folder, fetch, now: () => clock.now, wait: async (ms) => { waits.push(ms); }, log: (t) => logs.push(t), read: (s, body) => [{ id: `${s.id} ${body}`, title: String(body) }] });
  const settled = async () => { await k.all(); await k.round; return k.all(); };
  return { k, asked, clock, waits, folder, logs, settled };
}
const words = (all) => all.shelves.flatMap((s) => s.items.map((i) => i.title));

test('the first question answers at once and says how much is still on its way', async () => {
  const { k, settled } = keeper([shelf('a'), shelf('b')]), first = await k.all();
  assert.equal(first.waiting, 2);
  assert.deepEqual(words(first), []);
  const later = await settled();
  assert.equal(later.waiting, 0);
  assert.deepEqual(words(later), ['one', 'one']);
});

test('every shelf is asked whole, and nobody is told anything about the visitor', async () => {
  const { asked, settled } = keeper([shelf('a'), shelf('b')]);
  await settled();
  assert.deepEqual(asked.map((a) => a.url), ['https://a.example/feed', 'https://b.example/feed']);
  for (const { headers } of asked) assert.deepEqual(Object.keys(headers), ['accept']);
});

test('a shelf is asked again after two hours at the earliest, and later if it says so', async () => {
  const { asked, clock, settled } = keeper([shelf('quick'), shelf('slow', undefined, { refresh: 'every 24 h' })]);
  await settled(); clock.now += FLOOR - 1; await settled();
  assert.equal(asked.length, 2);
  clock.now += 1; await settled();
  assert.deepEqual(asked.map((a) => a.url).slice(2), ['https://quick.example/feed']);
  clock.now += 22 * HOUR; await settled();
  assert.equal(asked.filter((a) => a.url.includes('slow')).length, 2);
});

test('what was kept is there after a new start without a question, and gone after a day', async () => {
  const a = keeper([shelf('a')]);
  await a.settled();
  const b = keeper([shelf('a')], { folder: a.folder, clock: { now: 1e12 + HOUR } });
  assert.deepEqual(words(await b.k.all()), ['one']);
  assert.equal(b.asked.length, 0);
  const c = keeper([shelf('a')], { folder: a.folder, clock: { now: 1e12 + KEPT }, answers: { 'https://a.example/feed': new Error('no line') } });
  assert.deepEqual(words(await c.settled()), []);
});

test('it asks whether something is new where a shelf offers that, and keeps what it has when nothing is', async () => {
  const said = [], answers = { 'https://a.example/feed': ({ headers }) => (headers['if-none-match'] === 'v1' && headers['if-modified-since'] === 'Mon' ? { status: 304 } : { status: 200, body: 'one', headers: { etag: 'v1', 'last-modified': 'Mon' } }) };
  const { clock, settled, asked } = keeper([shelf('a')], { answers: { 'https://a.example/feed': (o) => { const answer = answers['https://a.example/feed'](o); said.push(answer.status); return answer; } } });
  await settled(); clock.now += 3 * HOUR;
  const all = await settled();
  assert.equal(asked.length, 2);
  assert.deepEqual(said, [200, 304]);
  assert.deepEqual([words(all), all.shelves[0].at], [['one'], clock.now]);
});

test('a refusal is an answer: that host is left alone for a day, all its shelves, and the others go on', async () => {
  for (const status of [401, 403, 429, 451]) {
    const { asked, clock, settled } = keeper([shelf('a', 'no.example'), shelf('b', 'no.example'), shelf('c')], { answers: { 'https://no.example/feed': { status } } });
    const all = await settled();
    assert.deepEqual(asked.map((a) => a.url).sort(), ['https://c.example/feed', 'https://no.example/feed'], String(status));
    assert.match(all.shelves[0].trouble, new RegExp(String(status)));
    clock.now += 23 * HOUR; await settled();
    assert.equal(asked.filter((a) => a.url.includes('no.example')).length, 1);
    clock.now += 2 * HOUR; await settled();
    assert.equal(asked.filter((a) => a.url.includes('no.example')).length, 2);
  }
});

test('a page for people instead of a list is a refusal, too', async () => {
  const { asked, clock, settled } = keeper([shelf('a')], { answers: { 'https://a.example/feed': { status: 200, body: '<!DOCTYPE html><title>Are you a robot?</title>' } } });
  const all = await settled();
  assert.match(all.shelves[0].trouble, /page for people/);
  clock.now += 5 * HOUR; await settled();
  assert.equal(asked.length, 1);
});

test('without the internet the old shelves stay for their day, and it is tried again after two hours', async () => {
  let line = true;
  const { clock, settled, asked, logs } = keeper([shelf('a')], { answers: { 'https://a.example/feed': () => (line ? { status: 200, body: 'one' } : new Error('no line')) } });
  await settled(); line = false; clock.now += 3 * HOUR;
  const all = await settled();
  assert.deepEqual([words(all), all.shelves[0].trouble], [['one'], 'no line']);
  assert.equal(logs.length, 1);
  clock.now += HOUR; await settled();
  assert.equal(asked.length, 2);
  line = true; clock.now += HOUR;
  assert.equal((await settled()).shelves[0].trouble, undefined);
});

test('one host is asked one question after another, with a pause, and arXiv with a longer one', async () => {
  const { waits, settled } = keeper([shelf('a', 'one.example'), shelf('b', 'one.example'), shelf('c', 'rss.arxiv.org'), shelf('d', 'rss.arxiv.org')]);
  await settled();
  assert.deepEqual(waits.sort((a, b) => a - b), [1000, 3100]);
});

test('heavy shelves may be heavier, but nothing may be endless', async () => {
  const { asked, settled } = keeper([shelf('a'), shelf('b', undefined, { sizeKB: 1040 }), shelf('c', undefined, { sizeKB: 90_000 })]);
  await settled();
  assert.deepEqual(asked.map((a) => a.maxBytes), [3_000_000, 12_480_000, 16_000_000]);
});

test('broken files in the cache are as good as none', async () => {
  const folder = path.join(base, 'broken');
  await fs.mkdir(folder);
  await fs.writeFile(path.join(folder, 'a.json'), '{"at": 1e12, "items": [');
  await fs.writeFile(path.join(folder, 'b.json'), '{"at": "soon", "items": 3}');
  assert.deepEqual(words(await keeper([shelf('a'), shelf('b')], { folder }).settled()), ['one', 'one']);
});

test('two questions at the same time do not ask the shelves twice, and one shelf can be asked for alone', async () => {
  const { k, asked, settled } = keeper([shelf('a'), shelf('b')]);
  await Promise.all([k.all(), k.all()]); await settled();
  assert.equal(asked.length, 2);
  const alone = keeper([shelf('a'), shelf('b')]);
  assert.deepEqual((await alone.k.one('a')).items.map((i) => i.title), ['one']);
  assert.equal(alone.asked.length, 1);
  assert.equal(await alone.k.one('nobody'), null);
});

test('addresses that hold a day are written for today', () => {
  const now = Date.UTC(2027, 1, 3, 5);
  assert.match(addressOf({ id: 'wikimedia-featured', address: 'https://w.example/feed/featured/2026/12/23' }, now), /featured\/2027\/02\/03$/);
  assert.match(addressOf({ id: 'github-new-repos', address: 'https://g.example/?q=created%3A%3E2026-12-01&sort=stars' }, now), /%3E2027-01-27&/);
  assert.equal(addressOf({ id: 'aeon', address: 'https://a.example/2026/12/23' }, now), 'https://a.example/2026/12/23');
});

test('the server half: a number while things are on their way, everything when they have come or when the page has waited enough', async () => {
  const folder = new URL('..', import.meta.url).pathname, open = [], server = create({ folder, cacheDir: path.join(base, 'server'), safeFetch: () => new Promise((ok, no) => open.push(no)), log: () => {} });
  const ask = async (text) => (await server.answers.shelves(new URLSearchParams(text))).json, first = await ask('');
  assert.deepEqual(Object.keys(first), ['waiting']);
  assert.equal(first.waiting, 97);
  const enough = await ask('enough=1');
  assert.equal(enough.shelves.length, 97);
  assert.deepEqual((await server.answers.shelf(new URLSearchParams('id=../../x'))).json, { missing: true, items: [] });
  server.close();
  for (const no of open) no(new Error('closed'));
});
