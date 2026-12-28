import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bundleSource } from '../tools/bundle.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-test-'));
await bundleSource(`export * from './src/app/contents.js'; export { filmOf, FILMS } from './src/web/cinema.js'; export { SITES } from './src/web/sites.js';`, path.join(dir, 'a.mjs'), { platform: 'node' });
const { createContents, filmOf, FILMS, SITES } = await import(path.join(dir, 'a.mjs'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

/** Contents with an internet that answers from a table and writes down what it was asked. */
function contentsWith(answers = {}) {
  const asked = [];
  const answer = (kind) => async (...question) => { asked.push([kind, ...question]); if (!answers[kind]) throw new Error('nothing there'); return answers[kind](...question); };
  return { asked, contents: createContents({ outside() {}, follow() {}, web: { site: answer('site'), archive: answer('archive') } }) };
}
const ID = 'dQw4w9WgXcQ';

test('the address of a film, in every form YouTube uses', () => {
  for (const url of [`https://www.youtube.com/watch?v=${ID}`, `https://youtube.com/watch?list=PL1&v=${ID}`, `https://m.youtube.com/watch?v=${ID}`, `https://youtu.be/${ID}`, `https://www.youtube.com/shorts/${ID}`, `https://www.youtube.com/live/${ID}`, `https://www.youtube-nocookie.com/embed/${ID}`]) assert.deepEqual(filmOf(url), { id: ID, from: 0 }, url);
  for (const [time, seconds] of [['90', 90], ['90s', 90], ['1m30s', 90], ['1h2m3s', 3723], ['soon', 0]]) assert.equal(filmOf(`https://youtu.be/${ID}?t=${time}`).from, seconds, time);
});
test('everything else is not a film', () => {
  for (const url of ['https://www.youtube.com/', 'https://www.youtube.com/@veritasium', 'https://www.youtube.com/results?search_query=cats', 'https://youtu.be/short', `https://notyoutube.com/watch?v=${ID}`, `https://example.com/embed/${ID}`, 'no address', undefined]) assert.equal(filmOf(url), null, String(url));
});
test('the programme: every film once, oldest first', () => {
  assert.equal(new Set(FILMS.map((f) => f[1])).size, FILMS.length);
  assert.deepEqual(FILMS.map((f) => f[0]), FILMS.map((f) => f[0]).sort((a, b) => a - b));
  for (const [, id] of FILMS) assert.match(id, /^[\w-]{11}$/);
});

test('a film is shown by YouTube’s own player, starts only for somebody inside, and may know where it is', async () => {
  const { contents, asked } = contentsWith(), film = await contents.at(SITES.youtube, `https://youtu.be/${ID}?t=42`), url = new URL(film.url);
  assert.equal(url.hostname, 'www.youtube-nocookie.com');
  assert.equal(url.pathname, `/embed/${ID}`);
  assert.equal(url.searchParams.get('start'), '42');
  assert.equal(film.referrer, 'strict-origin');
  assert.equal(film.waits, true);
  assert.equal(film.address, `https://www.youtube.com/watch?v=${ID}&t=42s`);
  assert.deepEqual(asked, []);
});
test('other YouTube pages come through the private browser', async () => {
  const page = await contentsWith().contents.at(SITES.youtube, 'https://www.youtube.com/@veritasium');
  assert.equal(page.via, 'stream');
  assert.equal(page.url, 'https://www.youtube.com/@veritasium');
});

test('the front page of a house is what always hangs there', async () => {
  const { contents, asked } = contentsWith();
  assert.equal(await contents.at(SITES.wikipedia, SITES.wikipedia.url), null);
  assert.equal(await contents.at(SITES.wikipedia, 'https://en.wikipedia.org/'), null);
  assert.equal(await contents.at(SITES.x, 'https://x.com/explore'), null);
  assert.deepEqual(asked, []);
});
test('another page of a live site is looked at first, because sites decide page by page who may show them', async () => {
  const url = 'https://en.wikipedia.org/wiki/Cat';
  const open = await contentsWith({ site: () => ({ url, title: 'Cat - Wikipedia', via: 'live' }) }).contents.at(SITES.wikipedia, url);
  assert.deepEqual([open.via, open.url, open.title], ['live', url, 'Cat']);
  const closed = await contentsWith({ site: () => ({ url, title: '', via: 'outside', reason: 'No.' }) }).contents.at(SITES.wikipedia, url);
  assert.equal(typeof closed.element, 'function', 'a paper instead of a broken frame');
  const silent = await contentsWith().contents.at(SITES.wikipedia, url);
  assert.deepEqual([silent.via, silent.url], ['live', url], 'no answer: taken to be like the rest of the site');
  assert.equal(await contentsWith({ site: () => ({ url: SITES.wikipedia.url, title: '', via: 'live' }) }).contents.at(SITES.wikipedia, 'https://en.wikipedia.org/wiki/main_page'), null, 'forwarded to the front page');
});

test('nobody waits for the private browser; what it finds out later is told once', async () => {
  const url = 'https://closed.example/', quick = { url, title: 'Closed', via: 'stream', reason: 'Streamed.', unsure: true };
  const sure = (late) => contentsWith({ site: (_url, how) => (how?.quick ? quick : { ...quick, unsure: undefined, ...late }) });
  const shut = sure({ via: 'outside', reason: 'It turns automated browsers away.' }), info = await shut.contents.ask(url);
  assert.equal(info.via, 'stream');
  assert.deepEqual(await shut.contents.certain(info), { via: 'outside', reason: 'It turns automated browsers away.' });
  assert.deepEqual(shut.asked.map(([, , how]) => Boolean(how?.quick)), [true, false]);
  assert.equal(await sure({}).contents.certain(quick), null, 'it was let in');
  const { contents, asked } = contentsWith();
  assert.equal(await contents.certain({ ...quick, unsure: undefined }), null);
  assert.deepEqual(asked, [], 'what is certain is not asked again');
  assert.equal(await contents.certain(quick), null, 'no answer changes nothing');
});
test('a shop with an old copy shows that copy, but stands for the address', () => {
  const shop = { url: 'http://twitter.com/', name: 'Twitter, 2006', via: 'live', year: 2006, copy: 'https://web.archive.org/web/20061116082126if_/http://twitter.com/' };
  const hangs = contentsWith().contents.usual(shop);
  assert.deepEqual([hangs.url, hangs.address, hangs.year, hangs.via], [shop.copy, shop.url, 2006, 'live']);
});
test('old copies: x.com belonged to somebody else before 2023', async () => {
  const from = { archive: (url, year) => ({ url: `https://web.archive.org/web/${year}0101000000if_/${url}`, year }) };
  const { contents, asked } = contentsWith(from);
  const old = await contents.inYear('https://x.com/jack', 2009);
  await contents.inYear('https://x.com/jack', 2024);
  await contents.inYear('https://www.netflix.com/', 2009);
  assert.deepEqual(asked.map((q) => q[1]), ['https://twitter.com/jack', 'https://x.com/jack', 'https://www.netflix.com/']);
  assert.equal(old.found, 2009);
});

test('a program on this computer: nobody is asked about it, its window shows a paper, and it starts only for somebody inside', async () => {
  const { contents, asked } = contentsWith(), house = { id: 'localhost:3000', url: 'http://localhost:3000/', name: 'localhost:3000', via: 'live' };
  const front = contents.usual(house), deep = await contents.at(house, 'http://localhost:3000/deep?x=1');
  assert.deepEqual([front.url, deep.url], ['http://localhost:3000/', 'http://localhost:3000/deep?x=1']);
  for (const page of [front, deep]) assert.deepEqual([page.via, page.waits, page.years, page.element, typeof page.picture], ['live', true, false, undefined, 'function']);
  assert.equal(await contents.at(house, 'http://localhost:3000/'), null);
  assert.deepEqual(asked, []);
});

test('a page that did not come: what the site has decided is final, anything else can be tried again', () => {
  const { contents } = contentsWith(), site = { url: 'https://a.example/page', name: 'A' }, ways = (code) => {
    const links = [], put = (e) => ({ style: {}, append(...children) { for (const c of children) if (c?.text) links.push(c.text); }, setAttribute() {}, addEventListener() {}, ...e });
    globalThis.document = { createElement: (tag) => { const e = put(); if (tag === 'button') { const { append } = e; e.append = (text) => { append(text); links.push(text); }; } return e; } };
    contents.troubled(site, { code, message: 'Words.' }, () => {}).element();
    return links;
  };
  assert.deepEqual(ways('robot_check'), ['Open this page in your browser']);
  assert.deepEqual(ways('unreachable'), ['Try again', 'Open this page in your browser']);
  assert.deepEqual(ways('timeout'), ['Try again', 'Open this page in your browser']);
  assert.deepEqual(ways('file'), ['Open this page in your browser']);
  assert.deepEqual(ways('private'), [], 'an address at home is not opened anywhere');
  delete globalThis.document;
});
