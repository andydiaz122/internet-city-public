// The page's side of the interface (src/web/api.js), against the real server where that is possible.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { start } from '../server/main.mjs';
import * as api from '../src/web/api.js';
import { pretendInternet } from './pretendInternet.mjs';

const root = await fs.mkdtemp(path.join(os.tmpdir(), 'small-city-'));
await fs.mkdir(path.join(root, 'src'));
await fs.writeFile(path.join(root, 'src/index.html'), '<!doctype html>');
await fs.writeFile(path.join(root, 'shot.jpg'), 'a picture');
await fs.mkdir(path.join(root, 'features/pond/data'), { recursive: true });
await fs.writeFile(path.join(root, 'features/pond/data/frogs.json'), '["green"]');
await fs.writeFile(path.join(root, 'features/pond/data/frog.png'), 'a picture');
await fs.writeFile(path.join(root, 'features/pond/server.mjs'), `export const create = () => ({ answers: {
  frogs: async (query) => ({ json: Object.fromEntries(query) }),
  picture: async () => ({ body: Buffer.from('a picture'), headers: { 'content-type': 'image/png' } }),
  croaks: async () => { throw Object.assign(new Error('The frogs are asleep.'), { code: 'asleep', status: 503 }); },
} })`);
const web = await pretendInternet({ 'news/': { body: '<title>Good news</title>' } }), asked = [];
const part = (object) => ({ file: new URL('../server/cache.mjs', import.meta.url), make: () => object, sorry: 'Not today.' });
const openCity = (more) => start({
  port: 0, root, policy: web.policy, log() {}, build: async () => ({ file: '' }),
  plans: () => ({
    browser: part({ async shot(o) { asked.push(o); return { file: path.join(root, 'shot.jpg'), contentHeight: 4000 }; } }),
    feeds: part({ async feed(source, params) { asked.push([source, params]); return { posts: [] }; }, async post(url) { return { url }; }, async profile() { throw Object.assign(new Error('Nobody on GitHub is called that.'), { code: 'not_found' }); } }),
    images: part({}), archive: part({ async copy(url, year) { return { url, year, date: `${year}-07-01` }; } }), presence: part({}),
  }),
  ...more,
}), city = await openCity();
test.after(async () => { await city.close(); await web.close(); await fs.rm(root, { recursive: true, force: true }); });

// What a browser would have brought along: a place, a session and the sign that the question comes from the page itself.
const { cookie } = city, ordinary = globalThis.fetch, fromPage = (words, options) => ordinary(city.url + words, { ...options, headers: { cookie, 'sec-fetch-site': 'same-origin' } });
globalThis.location = new URL(city.url);
globalThis.createImageBitmap = async (blob) => { const text = await blob.text(); if (text !== 'a picture') throw new Error('not a picture'); return { height: 800 }; };
test.beforeEach(() => { globalThis.fetch = fromPage; });
const answer = (body, options) => { globalThis.fetch = async () => new Response(body, options); };
const refusal = (code, message) => (error) => error instanceof api.ApiError && error.name === 'ApiError' && error.code === code && (message instanceof RegExp ? message.test(error.message) : error.message === message);

test('questions and answers have the shapes of docs/WEB.md', async () => {
  const site = await api.site(web.address('news/'));
  assert.deepEqual([site.title, site.via, site.host], ['Good news', 'live', 'news.example.net']);
  const { bitmap, contentHeight } = await api.shot('https://a.com/?q=ü&x=1#top', { width: 900, height: 700 });
  assert.deepEqual([bitmap.height, contentHeight, asked.pop()], [800, 4000, { url: 'https://a.com/?q=%C3%BC&x=1#top', width: 900, height: 700 }]);
  await api.shot('https://a.com/');
  assert.deepEqual(asked.pop(), { url: 'https://a.com/', width: 1280, height: 800 });
  assert.deepEqual(await api.feed('bluesky', { limit: 5, of: undefined }), { posts: [] });
  assert.deepEqual(asked.pop(), ['bluesky', { limit: '5' }], 'what is not known is not asked');
  assert.deepEqual(await api.post('https://x.com/jack/status/20'), { url: 'https://x.com/jack/status/20' });
  assert.deepEqual(await api.archive('https://a.com/', 1999), { url: 'https://a.com/', year: 1999, date: '1999-07-01' });
  assert.equal(api.imageUrl('https://a.com/a b.png?x=1&y=2'), '/api/image?url=https%3A%2F%2Fa.com%2Fa+b.png%3Fx%3D1%26y%3D2');
});
test('the words of the server reach the visitor as they are', async () => {
  await assert.rejects(api.profile('github:nobody'), refusal('not_found', 'Nobody on GitHub is called that.'));
  await assert.rejects(api.site('http://127.0.0.1/'), refusal('ip', 'Addresses made of numbers are not opened.'));
  await assert.rejects(api.shot('https://www.reddit.com/'), refusal('outside', /^reddit\.com does not let other pages show it/));
  await assert.rejects(api.feed('../site'), refusal('no_such_question', /./));
});
test('a part of the city asks its own server half and reads its own files', async () => {
  assert.deepEqual(await api.part('pond', 'frogs', { colour: 'green & blue', of: undefined }), { colour: 'green & blue' });
  assert.equal(await (await api.part('pond', 'picture')).text(), 'a picture', 'what is not JSON comes as it is');
  await assert.rejects(api.part('pond', 'croaks'), refusal('asleep', 'The frogs are asleep.'));
  await assert.rejects(api.part('pond', 'unknown'), (error) => error instanceof api.ApiError);
  await assert.rejects(api.part('lake', 'frogs'), (error) => error instanceof api.ApiError);
  assert.deepEqual(await api.data('pond', 'frogs.json'), ['green']);
  assert.equal(await (await api.data('pond', 'frog.png')).text(), 'a picture');
  await assert.rejects(api.data('pond', 'toads.json'), (error) => error instanceof api.ApiError);
});
test('a page that was open when the city was started again goes on when the city keeps its secret, and else reads how to get in', async () => {
  const doorFolder = path.join(root, 'keys'), first = await openCity({ doorFolder }), asked = [], { port } = first;
  let mine = first.cookie;
  globalThis.fetch = async (words, options) => { // keeps cookies, as browsers do
    asked.push(`${options?.method || 'GET'} ${words.split('?')[0]}`);
    const answer = await ordinary(first.url + words, { ...options, headers: { cookie: mine, 'sec-fetch-site': 'same-origin' } }), [set] = answer.headers.getSetCookie();
    if (set) mine = set.split(';')[0];
    return answer;
  };
  await first.close();
  await assert.rejects(api.feed('bluesky'), refusal('closed', /Start it again/));
  const second = await openCity({ doorFolder, port });
  try {
    asked.length = 0;
    await api.feed('bluesky');
    assert.deepEqual(asked, ['GET /api/feed/bluesky']);
    const again = await api.renew();
    assert.deepEqual([again.status, asked.at(-1), mine, /Max-Age=15552000/.test(again.headers.get('set-cookie'))], [200, 'HEAD /', first.cookie, true]);
  } finally { await second.close(); }
  const other = await openCity({ port }); // it writes nothing down, so it does not know who was here before
  try {
    asked.length = 0;
    await assert.rejects(api.feed('bluesky'), refusal('session', 'The city does not know this page any more. In this browser, open the address that was printed where the city was started, then try once more.'));
    assert.deepEqual([asked, (await api.renew()).status, mine], [['GET /api/feed/bluesky', 'HEAD /'], 403, first.cookie], 'asking again would not help, and nobody gets a session for asking');
    await ordinary(other.entry, { redirect: 'manual' }).then((answer) => { mine = answer.headers.getSetCookie()[0].split(';')[0]; });
    await api.feed('bluesky');
  } finally { await other.close(); }
  // Somebody else's "no" has words of its own.
  globalThis.fetch = async () => new Response('{"error":{"code":"marked","message":"Not for the street."}}', { status: 403 });
  await assert.rejects(api.post('https://a.com/'), refusal('marked', 'Not for the street.'));
});
test('everything else that goes wrong gets words as well', async () => {
  globalThis.fetch = (words) => ordinary(city.url + words); // the page of an earlier start: its session is over
  await assert.rejects(api.site('https://a.com/'), refusal('session', /address that was printed/));
  globalThis.fetch = () => ordinary('http://127.0.0.1:1/'); // nobody is there any more
  await assert.rejects(api.site('https://a.com/'), refusal('closed', /Start it again/));
  globalThis.fetch = async (_, { signal }) => { assert.ok(signal instanceof AbortSignal); throw new DOMException('x', 'TimeoutError'); };
  await assert.rejects(api.site('https://a.com/'), refusal('timeout', /too long/));
  for (const [body, options] of [['<html>', { status: 502 }], ['{"error":{}}', { status: 500 }], ['', { status: 404 }], ['{"title":', { status: 200 }]]) {
    answer(body, options);
    await assert.rejects(api.site('https://a.com/'), refusal('broken', /unexpected/), body);
  }
  answer('half a picture', { status: 200 });
  await assert.rejects(api.shot('https://a.com/'), refusal('broken', /picture/));
});
test('a line to the server leads to where the page came from', () => {
  globalThis.WebSocket = class { constructor(address) { this.address = address; } };
  let named = null; // the app comes from its own address and is told where its server listens
  globalThis.document = { querySelector: (words) => (words === 'meta[name="city-line"]' && named ? { content: named } : null) };
  for (const words of ['/api/presence', '/presence', 'presence']) assert.equal(api.socket(words).address, `ws://127.0.0.1:${city.port}/api/presence`, words);
  globalThis.location = new URL('https://city.example/');
  assert.equal(api.socket('/api/stream?url=https%3A%2F%2Fa.com').address, 'wss://city.example/api/stream?url=https%3A%2F%2Fa.com');
  named = 'ws://127.0.0.1:4647';
  assert.equal(api.socket('/api/presence').address, 'ws://127.0.0.1:4647/api/presence');
});
