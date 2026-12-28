// Going places, with the real travel, windows and lots, a pretend city around them, and an internet that answers when the test says so.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bundleSource } from '../tools/bundle.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-test-'));
await bundleSource(`
  export { createTravel } from './src/app/travel.js'; export { createThings } from './src/app/things.js'; export { createMemory } from './src/app/memory.js';
  export { createPages } from './src/web/pages.js'; export { readAddress } from './src/web/address.js'; export { SITES } from './src/web/sites.js';
  export { LOTS, SQUARE, yearAt } from './src/world/plan.js'; export { Matrix4, PerspectiveCamera, Scene, Vector3 } from 'three/webgpu';`, path.join(dir, 'a.mjs'), { platform: 'node' });
/** What the visitor carries instead of a vault: the newest first, kind by kind. */
const pocket = () => {
  let held = {};
  const without = (kind, id) => (held[kind] || []).filter((e) => e.id !== id);
  return { one: (kind) => held[kind]?.[0]?.value, all: (kind) => held[kind] || [], put(kind, value, { id = kind } = {}) { held[kind] = [{ id, value, at: 0 }, ...without(kind, id)]; }, async remove(kind, id) { held[kind] = without(kind, id); }, async erase() { held = {}; } };
};
const nothing = () => {}, node = () => ({ style: {}, dataset: {}, append: nothing, replaceChildren: nothing, remove: nothing, setAttribute: nothing, addEventListener: nothing, classList: { add: nothing }, focus: nothing });
Object.assign(globalThis, { document: { createElement: node, body: node(), querySelector: () => null }, window: { focus: nothing }, location: { protocol: 'http:', host: '127.0.0.1:1' } });
globalThis.ImageBitmap ??= class {};
const { createTravel, createThings, createMemory, createPages, readAddress, SITES, LOTS, SQUARE, yearAt, Matrix4, PerspectiveCamera, Scene, Vector3 } = await import(path.join(dir, 'a.mjs'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

const tick = () => new Promise((ok) => setTimeout(ok, 1));
async function until(condition, what) { for (let i = 0; i < 3000; i++) { if (condition()) return; await tick(); } assert.fail(`never happened: ${what}`); }

/** The questions the page asks its server, in order. answer(words, value) answers the oldest open one whose address contains the words; an Error fails it. */
function pretendServer() {
  const open = [], asked = [];
  globalThis.fetch = (where) => new Promise((ok) => { const q = decodeURIComponent(String(where)); asked.push(q); open.push({ q, ok }); });
  return {
    asked,
    async answer(words, value) {
      await until(() => open.some(({ q }) => q.includes(words)), `a question about ${words}`);
      const [{ ok }] = open.splice(open.findIndex(({ q }) => q.includes(words)), 1);
      ok(value instanceof Error ? { ok: false, status: 502, json: async () => ({ error: { code: 'unreachable', message: value.message } }) } : { ok: true, json: async () => value });
      await tick();
    },
  };
}

/** @param {boolean} withScreen  is there a big screen, too? */
function pretendCity(withScreen = false) {
  const camera = new PerspectiveCamera(47, 1.6), scene = new Scene(), said = [], opened = [], state = {}, standing = new Map(), rolled = [], linked = [];
  const engine = { camera, size: { width: 1600, height: 1000 }, canvas: { style: {}, focus: nothing }, stats: () => ({ msMean: 10 }), cutouts: [0, 1, 2].map(() => ({ element: node(), place: nothing, opacity: 0, through: 0 })) };
  /** A page that is there at once, unless its address says "slow", or "robots" in the private browser, whose pages stay open. */
  const open = ({ url, via }) => {
    const view = {
      url, element: node(), went: [], keeps: via === 'stream', info: { url, state: 'ready', canGoBack: false }, onInfo: (fn) => { view.tell = ({ opened, ...more }) => { Object.assign(view.info, more); fn({ ...view.info, ...(opened && { opened }) }); }; return nothing; },
      setActive: nothing, close: nothing, resize: nothing, reload: nothing, rest: nothing, navigate(to) { view.went.push(to); view.info.url = to; },
    };
    view.ready = /slow/.test(url) ? new Promise((ok) => { view.arrive = ok; }) : /robots/.test(url) && via === 'stream' ? Promise.reject(Object.assign(new Error('No robots here.'), { code: 'robot_check' })) : Promise.resolve();
    opened.push(view);
    return view;
  };
  const pages = createPages({ engine, scene, open });
  const walker = { position: new Vector3(), heading: 0, place(at) { this.position.copy(at); }, faceTo: nothing, stop: nothing, async goTo(at) { this.position.copy(at); return true; }, getOn: nothing };
  const rig = { yaw: 0, shots: 0, async show() { rig.shots++; }, release: nothing, behind: nothing, turn: nothing, forward: () => new Vector3(0, 0, -1) };
  const memory = createMemory(pocket());
  const things = createThings({ camera, walker, ways: {}, rig });
  const window_ = (matrix) => ({ kind: 'shop', matrix: matrix.clone().multiply(new Matrix4().makeTranslation(0, 1.7, 0)), width: 4.4, height: 2.75 });
  /** The builders of the city, in one breath: a door and a window on an empty lot. The house stands when the test says so. */
  const additions = {
    standing,
    build(what, { seconds }) {
      const lot = LOTS.find((l) => l.empty && !standing.has(l.id));
      SITES[what.key] = { id: what.key, url: what.url, name: what.name, via: what.via, line: what.line || '', look: {} };
      const addition = { ...what, lot, seconds, door: { lot, site: what.key, at: lot.matrix, door: { x: 0 } }, page: window_(lot.matrix) };
      addition.risen = new Promise((ok) => { addition.stand = ok; });
      standing.set(lot.id, addition);
      return addition;
    },
    find: (key) => [...standing.values()].find((a) => a.key === key) || null,
  };
  const city = {
    engine, pages, rig, walker, memory, things, additions, camera,
    ways: { nearest: (at) => at, clear: () => true }, sound: { play: nothing }, lines: { clear: nothing, draw: () => true }, posts: { show: nothing }, screen: {}, crowd: {}, linkSpots: [], markVisited: nothing, reportTown: nothing,
    rollers: { open: (id, on) => rolled.push(`${id} ${on ? 'up' : 'down'}`) }, linked: (from, to) => linked.push([from.site, to.site]),
    ui: { tell: (text) => said.push(text), inside: (page) => { state.page = page; }, town: nothing, open: nothing },
  };
  for (const lot of LOTS) if (['example', 'wikipedia', 'port3000'].includes(lot.spec?.site)) {
    const pane = pages.addPane(window_(lot.matrix));
    things.add({ kind: 'door', site: lot.spec.site, door: { lot, site: lot.spec.site, at: lot.matrix, door: { x: 0 } }, pane });
    pages.setContent(pane, { url: SITES[lot.spec.site].url, title: SITES[lot.spec.site].name, via: 'live', ...(SITES[lot.spec.site].garage && { waits: true }) });
  }
  if (withScreen) {
    city.screen = pages.addPane({ kind: 'screen', matrix: new Matrix4(), width: 11, height: 16 });
    city.posts = { show(pane, post) { pages.setContent(pane, { url: post.url, title: post.author.name, via: 'live', post }); pane.post = post; } };
    things.add({ kind: 'screen', pane: city.screen });
  }
  const travel = createTravel(city);
  return { ...city, travel, said, opened, state, rolled, links: linked, go: (text) => travel.go(readAddress(text)), house: (key) => additions.find(key), at: () => travel.inside && travel.inside.thing.site, windowOf: (key) => [...things.all].find((t) => t.site === key).pane };
}
const site = (url, more) => ({ url, title: 'A Name', via: 'live', reason: '', colour: null, description: '', ...more });
/** Opens the city on a morning when nothing has been built yet. */
function morning() { for (const key of Object.keys(SITES)) if (key.includes('.')) delete SITES[key]; return { ...pretendCity(), server: pretendServer() }; }

test('an address nobody has heard of gets a house, and you are inside when it stands', async () => {
  const { go, server, house, at, opened, windowOf } = morning(), trip = go('new.example.net/page');
  await server.answer('/api/site', site('https://new.example.net/page'));
  assert.match(server.asked[0], /url=https:\/\/new\.example\.net\/page&quick=yes$/, 'without waiting for the private browser');
  await until(() => house('new.example.net'), 'a house');
  assert.equal(windowOf('new.example.net').hidden, true);
  assert.equal(at(), null, 'not before it stands');
  house('new.example.net').stand();
  assert.equal((await trip).ok, true);
  assert.equal(at(), 'new.example.net');
  assert.equal(windowOf('new.example.net').hidden, false);
  assert.deepEqual(opened.map((v) => v.url), ['https://new.example.net/page']);
});

test('the first house rises slowly, the next ones quickly', async () => {
  const { go, server, house } = morning();
  for (const name of ['one', 'two', 'three']) {
    const trip = go(`${name}.example.net`);
    await server.answer(name, site(`https://${name}.example.net/`));
    await until(() => house(`${name}.example.net`), 'a house');
    house(`${name}.example.net`).stand();
    await trip;
  }
  const [first, ...others] = ['one', 'two', 'three'].map((name) => house(`${name}.example.net`).seconds);
  assert.ok(first > 3 && others.every((s) => s < 1.6), `${first}, ${others}`);
});

test('a slow answer never overtakes a newer wish', async () => {
  const { go, server, house, at, said } = morning(), late = go('late.example.net'), next = go('example.com');
  assert.equal((await next).ok, true);
  assert.equal(at(), 'example');
  await server.answer('late', site('https://late.example.net/'));
  assert.deepEqual(await late, { ok: false });
  assert.equal(at(), 'example');
  assert.equal(house('late.example.net'), null, 'and nothing is built for it');
  assert.deepEqual(said, []);
});
for (const [moment, shots, reached] of [['has just begun to rise', 1, ({ house }) => house('new.example.net')], ['rises before their eyes', 2, ({ rig }) => rig.shots]]) {
  test(`whoever goes elsewhere while a house ${moment} is not fetched back`, async () => {
    const city = morning(), { go, server, house, at, windowOf } = city, trip = go('new.example.net');
    await server.answer('new', site('https://new.example.net/'));
    await until(() => reached(city), 'the moment');
    assert.equal((await go('example.com')).ok, true);
    house('new.example.net').stand();
    assert.deepEqual(await trip, { ok: false });
    assert.equal(at(), 'example');
    assert.equal(windowOf('new.example.net').hidden, false, 'the house stands all the same');
    assert.equal(city.rig.shots, shots, 'the camera stays with the visitor');
  });
}
test('stepping through a door by hand is a newer wish too', async () => {
  const { go, server, travel, things, at } = morning(), late = go('late.example.net');
  await travel.use([...things.all].find((t) => t.site === 'wikipedia'));
  await server.answer('late', site('https://late.example.net/'));
  await late;
  assert.equal(at(), 'wikipedia');
});

const CLOSED = { via: 'stream', reason: 'It refuses frames.', unsure: true }, SHUT = { via: 'outside', reason: 'closed.example.net turns automated browsers away.', unsure: undefined };
test('a site that turns out to shut the private browser out: its window says so before anybody is inside', async () => {
  const { go, server, house, windowOf, memory, state } = morning(), trip = go('closed.example.net');
  await server.answer('quick=yes', site('https://closed.example.net/', CLOSED));
  await until(() => house('closed.example.net'), 'a house');
  assert.equal(windowOf('closed.example.net').content.via, 'stream');
  await server.answer('/api/site', site('https://closed.example.net/', SHUT));
  assert.equal(typeof windowOf('closed.example.net').content.element, 'function', 'a paper with the reason');
  assert.deepEqual([SITES['closed.example.net'].via, memory.get('built')[0].via, memory.get('built')[0].reason], ['outside', 'outside', SHUT.reason]);
  house('closed.example.net').stand();
  await trip;
  assert.equal(state.page.state, 'ready');
});
test('… and if somebody is inside already and sees nothing yet, the paper replaces the empty page', async () => {
  const { go, server, house, windowOf, travel, at } = morning(), trip = go('slow.example.net');
  await server.answer('quick=yes', site('https://slow.example.net/', CLOSED));
  await until(() => house('slow.example.net'), 'a house');
  house('slow.example.net').stand();
  await until(() => at() === 'slow.example.net', 'a step inside');
  await server.answer('/api/site', site('https://slow.example.net/', SHUT));
  await trip;
  await until(() => travel.inside.run?.isReady, 'something to see');
  assert.equal(typeof travel.inside.pane.content.element, 'function');
  travel.leave();
  assert.equal(typeof windowOf('slow.example.net').content.element, 'function', 'the next visitor reads it too');
  assert.equal(windowOf('slow.example.net').usual, null);
});
test('… but a page somebody is looking at stays, and the window changes when they have left', async () => {
  const { go, server, house, windowOf, travel } = morning(), trip = go('closed.example.net');
  await server.answer('quick=yes', site('https://closed.example.net/', CLOSED));
  await until(() => house('closed.example.net'), 'a house');
  house('closed.example.net').stand();
  await trip;
  const before = travel.inside.run;
  await server.answer('/api/site', site('https://closed.example.net/', SHUT));
  assert.equal(travel.inside.run, before);
  assert.equal(windowOf('closed.example.net').content.via, 'stream');
  travel.leave();
  assert.equal(typeof windowOf('closed.example.net').content.element, 'function');
});

test('a page that does not come leaves its words in the window, until you leave or try again', async () => {
  const { go, server, house, windowOf, travel, state, opened, things } = morning(), trip = go('robots.example.net');
  await server.answer('quick=yes', site('https://robots.example.net/', { ...CLOSED, unsure: undefined }));
  await until(() => house('robots.example.net'), 'a house');
  house('robots.example.net').stand();
  assert.deepEqual(await trip, { ok: false });
  const pane = windowOf('robots.example.net'), { content } = pane;
  assert.deepEqual([typeof content.element, content.url, state.page.address, state.page.state], ['function', 'https://robots.example.net/', 'https://robots.example.net/', 'ready']);
  assert.equal(pane.usual.content.via, 'stream', 'next time it gets another chance');
  travel.leave();
  await travel.use([...things.all].find((t) => t.site === 'robots.example.net'));
  assert.equal(opened.length, 2);
});
test('a page that stops working while somebody uses it is told as such, and as well again when it is', async () => {
  const { travel, state } = morning();
  await travel.go(readAddress('example.com'));
  travel.inside.run.view.tell({ state: 'failed', message: 'The connection was lost.' });
  assert.deepEqual([state.page.state, state.page.message], ['failed', 'The connection was lost.']);
  travel.inside.run.view.tell({ state: 'ready' });
  assert.deepEqual([state.page.state, state.page.message], ['ready', '']);
  travel.inside.run.view.speaks = true; // the private browser's pages say it themselves, so nobody says it a second time
  travel.inside.run.view.tell({ state: 'failed', message: 'The connection was lost.' });
  assert.deepEqual([state.page.state, state.page.message], ['ready', '']);
});

/** Somebody has looked something up, gone on in that window, and stepped outside. */
async function afterASearch() {
  const city = morning(), { go, house, travel, opened } = city, trip = go('bing.com');
  await city.server.answer('/api/site', site('https://www.bing.com/', { via: 'stream' }));
  await until(() => house('bing.com'), 'a house');
  house('bing.com').stand();
  await trip;
  opened[0].info.url = 'https://www.bing.com/maps';
  opened[0].tell({});
  travel.leave();
  return city;
}
test('through the door you find a page as you left it; whoever types its address gets its front page', async () => {
  const { go, travel, things, opened } = await afterASearch();
  await travel.use([...things.all].find((t) => t.site === 'bing.com'));
  assert.deepEqual([opened.length, opened[0].went], [1, []]);
  travel.leave();
  assert.equal((await go('bing.com')).ok, true);
  assert.deepEqual([opened.length, opened[0].went], [1, ['https://www.bing.com/']]);
  opened[0].info.url = 'https://www.bing.com/news';
  assert.equal((await go('bing.com')).ok, true);
  assert.deepEqual(opened[0].went.slice(1), ['https://www.bing.com/'], 'from inside as well');
});
test('a film found on a page is shown by its own player, and Back leads to where it was found', async () => {
  const { go, travel, opened, server, things, pages } = morning(), pane = pages.addPane({ kind: 'shop', matrix: new Matrix4(), width: 4.4, height: 2.75 }), results = 'https://www.youtube.com/results?search_query=first', gone = [];
  things.add({ kind: 'door', site: 'youtube', door: { lot: LOTS[0], site: 'youtube', at: LOTS[0].matrix, door: { x: 0 } }, pane });
  pages.setContent(pane, { url: 'https://www.youtube.com/', title: 'YouTube', via: 'stream' });
  assert.equal((await travel.films('first')).ok, true);
  const page = opened.at(-1);
  assert.equal(page.url, results);
  page.back = () => { gone.push(page.info.url); page.tell({ url: results, canGoBack: false }); };
  page.tell({ url: results });
  page.tell({ url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', canGoBack: true });
  await until(() => /embed/.test(opened.at(-1).url) && travel.inside.run?.isReady, 'the player');
  assert.deepEqual(gone, ['https://www.youtube.com/watch?v=dQw4w9WgXcQ'], 'the page does not stay at the film');
  const { length } = opened;
  travel.back();
  await until(() => travel.inside.run?.view === page, 'the page where it was found');
  assert.deepEqual([opened.length, pane.content.url, go !== null && server.asked.filter((q) => q.includes('site')).length], [length, results, 0]);
});
test('Back finds the page with the link even when too many others were opened in between', async () => {
  const { travel, server, house, things, opened, at } = await afterASearch();
  await travel.use([...things.all].find((t) => t.site === 'bing.com'));
  const names = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((name) => `${name}.example.net`);
  for (const name of names) {
    travel.inside.run.view.tell({ opened: `https://${name}/` });
    await server.answer('/api/site', site(`https://${name}/`, { via: 'stream' }));
    await until(() => house(name), 'a house');
    house(name).stand();
    await until(() => at() === name && travel.inside.run?.isReady && travel.inside.from, 'the next page');
  }
  for (const name of [...names.slice(0, -1).reverse(), 'bing.com']) {
    travel.back();
    await until(() => at() === name && travel.inside.run?.isReady, `the way back to ${name}`);
    await tick();
  }
  assert.equal(travel.inside.run.view.info.url, 'https://www.bing.com/maps');
  assert.equal(opened.filter((v) => v.url === 'https://www.bing.com/').length, 2, 'the first one had been closed');
});

test('an address that leads nowhere says so and leaves you where you are', async () => {
  const { go, server, walker, additions } = morning(), before = walker.position.clone(), trip = go('nowhere.example.net');
  await server.answer('nowhere', new Error('nowhere.example.net could not be reached.'));
  assert.deepEqual(await trip, { ok: false, message: 'nowhere.example.net could not be reached.' });
  assert.ok(walker.position.equals(before));
  assert.equal(additions.standing.size, 0);
});
test('Back leads from a new building to the page whose link brought you there', async () => {
  const { go, server, house, travel, at } = morning();
  await go('example.com');
  const trip = travel.follow('https://linked.example.net/');
  await server.answer('linked', site('https://linked.example.net/'));
  await until(() => house('linked.example.net'), 'a house');
  house('linked.example.net').stand();
  await trip;
  assert.equal(at(), 'linked.example.net');
  travel.back();
  await until(() => at() === 'example' && travel.inside.run, 'the way back');
  assert.equal(travel.inside.address, 'https://example.com/');
});

test('plain words are looked up in one house, streamed, so that every result can be followed', async () => {
  const { go, server, house, travel, additions } = morning(), trip = go('history of the hyperlink');
  await until(() => house('bing.com'), 'a house');
  house('bing.com').stand();
  assert.equal((await trip).ok, true);
  const { content } = travel.inside.pane, { name, url } = SITES['bing.com'];
  assert.deepEqual([content.via, content.url, name, url], ['stream', 'https://www.bing.com/search?q=history%20of%20the%20hyperlink&rdr=1', 'Search', 'https://www.bing.com/']);
  assert.deepEqual(server.asked, [], 'nobody has to be asked who that is');
  travel.leave();
  assert.equal((await go('other words')).ok, true);
  assert.match(travel.inside.pane.content.url, /q=other%20words&/);
  assert.equal(additions.standing.size, 1);
});
test('… and if the private browser is turned away there, they are looked up in a frame', async () => {
  const { go, house, travel } = morning(), trip = go('robots and people');
  await until(() => house('bing.com'), 'a house');
  house('bing.com').stand();
  assert.equal((await trip).ok, true);
  const { content } = travel.inside.pane;
  assert.deepEqual([content.via, content.url], ['live', 'https://www.bing.com/search?q=robots%20and%20people&rdr=1']);
});
test('what was found opens in its own house, and Back leads to what was found', async () => {
  const { go, server, house, travel, at } = morning(), trip = go('history of the hyperlink');
  await until(() => house('bing.com'), 'a house');
  house('bing.com').stand();
  await trip;
  travel.inside.run.view.tell({ opened: `https://www.bing.com/ck/a?p=1&u=a1${Buffer.from('https://found.example.net/page').toString('base64url')}` });
  await server.answer('/api/site', site('https://found.example.net/page'));
  await until(() => house('found.example.net'), 'a house for what was found');
  house('found.example.net').stand();
  await until(() => at() === 'found.example.net' && travel.inside.run?.isReady && travel.inside.from, 'the page');
  assert.equal(travel.inside.address, 'https://found.example.net/page');
  assert.ok(!server.asked.some((q) => q.includes('ck/a')), 'the counter of the search engine is not asked for');
  travel.back();
  await until(() => at() === 'bing.com' && travel.inside.run?.isReady, 'the way back');
  assert.match(travel.inside.pane.content.url, /search\?q=history/);
});
test('the name of the network on a sheet leads to its own page, not to the same post once more', async () => {
  const { travel, server, house, at } = morning(), post = 'https://bsky.app/profile/bsky.app/post/abc', trip = travel.follow(post, { kind: 'site', url: post });
  await server.answer('/api/site', site(post));
  await until(() => house('bsky.app'), 'a house for the network');
  house('bsky.app').stand();
  await trip;
  assert.equal(at(), 'bsky.app');
  assert.ok(!server.asked.some((q) => q.includes('/api/post')));
});
test('when a page in a frame has been left for another one, the city only claims to know whose it is', async () => {
  const { go, server, opened, state } = morning(), page = 'https://example.com/a/page?of=words';
  await go('example.com');
  const [view] = opened;
  delete view.info.url;
  view.tell({});
  assert.equal(state.page.address, SITES.example.url, 'the page itself');
  const trip = go(page);
  await server.answer('/api/site', site(page));
  await trip;
  const other = opened.at(-1);
  delete other.info.url;
  other.tell({});
  assert.equal(state.page.address, page);
  other.tell({ canGoBack: true });
  assert.equal(state.page.address, 'https://example.com/', 'somebody has followed a link in it');
});
test('whoever pastes the address of a post reads it at once, and Back leads from it to the page with the link', async () => {
  for (const key of Object.keys(SITES)) if (key.includes('.')) delete SITES[key];
  const { travel, go, at, state } = pretendCity(true), server = pretendServer(), url = 'https://x.com/sample_person/status/20', post = { url, author: { name: 'Sample Person' }, links: [] };
  const trip = go(url);
  await server.answer('/api/post', post);
  assert.equal((await trip).ok, true);
  assert.equal(travel.inside.thing.kind, 'screen');
  assert.equal(state.page.address, url);
  travel.leave();
  await go('example.com');
  const onward = travel.follow(url);
  await server.answer('/api/post', post);
  await onward;
  assert.equal(travel.inside.thing.kind, 'screen');
  assert.equal(state.page.canGoBack, true);
  travel.back();
  await until(() => at() === 'example', 'the way back');
});
test('whoever stands in front of a door goes in without a jump, from further away with one', async () => {
  const city = morning(), { go, things, walker } = city, door = [...things.all].find((t) => t.site === 'example'), jumps = [];
  walker.place = (at) => { jumps.push(at.clone()); walker.position.copy(at); };
  walker.position.copy(door.stand).x += 4;
  assert.equal((await go('example.com')).ok, true);
  assert.equal(jumps.length, 0);
  city.travel.leave();
  walker.position.copy(door.stand).x += 40;
  assert.equal((await go('example.com')).ok, true);
  assert.equal(jumps.length, 1);
});
test('whoever stands anywhere before a wide shop window is offered its door, but not from behind the kerb or with their back to it', () => {
  for (const turn of [0, Math.PI / 2, Math.PI, 2.2]) {
    const lot = new Matrix4().makeRotationY(turn).setPosition(12, 0, -30), ahead = new Vector3(0, 0, -1).transformDirection(lot), looks = ahead.clone();
    const walker = { position: new Vector3(), heading: 0 }, things = createThings({ camera: new PerspectiveCamera(), walker, ways: {}, rig: { forward: () => looks } });
    const on = (x, y) => lot.clone().multiply(new Matrix4().makeTranslation(x, y, 0));
    const shop = things.add({ kind: 'door', site: 'example', door: { at: on(5, 0), door: { x: 5 } }, pane: { matrix: on(0, 1.7), width: 5.28, height: 3.3, content: {} } });
    const offered = (x, z) => { walker.position.set(x, 0, z).applyMatrix4(lot); walker.heading = Math.atan2(looks.x, looks.z); return things.facing() === shop; };
    for (const [x, z] of [[0, 2], [-2.4, 2.4], [2.4, 2.4], [-3.4, 2], [5, 1.2]]) assert.ok(offered(x, z), `${x} m aside, ${z} m from the glass`);
    for (const [x, z] of [[0, 4], [-2.4, 4], [-6.5, 2]]) assert.ok(!offered(x, z), `${x} m aside, ${z} m from the glass`);
    looks.negate();
    for (const x of [0, -2.4, 5]) assert.ok(!offered(x, 2), 'the back to the window');
  }
});

test('what says so is offered to somebody who has their back to it as well, but a door they look at comes first', () => {
  const walker = { position: new Vector3(), heading: 0 }, looks = new Vector3(0, 0, 1), things = createThings({ camera: new PerspectiveCamera(), walker, ways: {}, rig: { forward: () => looks } });
  const slate = things.add({ kind: 'desk', of: 'slate', at: () => new Vector3(0, 1, -1.2), reach: 2.4, behind: true, about: () => null });
  assert.equal(things.facing(), slate);
  const door = things.add({ kind: 'desk', of: 'door', at: () => new Vector3(0, 1, 1.5), reach: 2.4, about: () => null });
  assert.equal(things.facing(), door, 'the door they look at');
  looks.negate(); walker.heading = Math.PI;
  assert.equal(things.facing(), slate);
  walker.position.set(0, 0, 2);
  assert.equal(things.facing(), door, 'too far from the slate');
});

test('a line on the pavement means the thing at its end, and a click on it leads there at once', async () => {
  const camera = new PerspectiveCamera(50, 1, 0.1, 100), walker = { position: new Vector3(), heading: 0 }, door = { at: new Matrix4(), door: { x: 0 } };
  camera.position.set(0, 2, 0); camera.lookAt(0, 0, -4); camera.updateMatrixWorld(true);
  let hidden = false;
  const things = createThings({
    camera, walker, rig: {}, ways: { height: () => 0, open: () => !hidden },
    web: { at: (x, z) => (Math.abs(x) < 0.2 && z < -1 ? door : null) }, lines: { at: (x) => (Math.abs(x - 1) < 0.2 ? bold : null) },
  });
  const shop = things.add({ kind: 'door', site: 'example', door }), bold = things.add({ kind: 'door', site: 'wikipedia', door: { at: new Matrix4(), door: { x: 0 } } });
  assert.deepEqual(things.pick(50, 50, 100, 100), { thing: shop, line: true });
  assert.ok(things.pick(65, 50, 100, 100).ground, 'beside the line you mean the ground');
  assert.equal([...Array(100).keys()].map((x) => things.pick(x, 50, 100, 100)?.thing).filter((t) => t === bold).length > 0, true, 'a bold line, too');
  hidden = true;
  assert.equal(things.pick(50, 50, 100, 100), null, 'a house hides the line behind it');

  const { travel, go, at, server, said, house, things: standing } = morning(), slow = go('late.example.net');
  assert.equal((await travel.to([...standing.all].find((t) => t.site === 'wikipedia'))).ok, true);
  await server.answer('late', site('https://late.example.net/'));
  assert.deepEqual(await slow, { ok: false });
  assert.deepEqual([at(), house('late.example.net'), said], ['wikipedia', null, []], 'nothing older overtakes it');
});

const PORT = '/api/local?port=4321';
/** A program answers at localhost:4321, and somebody has gone there. */
async function besideAProgram() {
  const city = morning(), { go, server, house } = city, trip = go('localhost:4321/deep');
  await server.answer(PORT, { answers: true });
  await until(() => house('localhost:4321'), 'a house');
  house('localhost:4321').stand();
  await server.answer(PORT, { answers: true });
  assert.equal((await trip).ok, true);
  return city;
}
test('a program on this computer gets a house of its own, and no word about it goes any further', async () => {
  const { at, server, house, opened, memory } = await besideAProgram();
  assert.equal(at(), 'localhost:4321');
  assert.deepEqual(opened.map((v) => v.url), ['http://localhost:4321/deep']);
  assert.deepEqual([house('localhost:4321').kind, house('localhost:4321').url], ['local', 'http://localhost:4321/']);
  assert.deepEqual([...new Set(server.asked)], [PORT]);
  assert.deepEqual(memory.get('built').map((b) => [b.kind, b.url]), [['local', 'http://localhost:4321/']]);
});
test('where no program answers nothing is built', async () => {
  const { go, server, house } = morning(), trip = go('localhost:4321');
  await server.answer(PORT, { answers: false });
  const { ok, message } = await trip;
  assert.equal(ok, false);
  assert.match(message, /^Nothing answers at localhost:4321\./);
  assert.equal(house('localhost:4321'), null);
});
test('a program that has been stopped leaves a paper in its window, and trying again finds it when it runs once more', async () => {
  const { travel, things, server, opened, state } = await besideAProgram(), door = [...things.all].find((t) => t.site === 'localhost:4321');
  travel.leave();
  const visit = travel.use(door);
  await server.answer(PORT, { answers: false });
  await visit;
  assert.equal(opened.length, 1, 'nothing is loaded in vain');
  assert.equal(typeof travel.inside.pane.content.element, 'function');
  assert.equal(state.page.address, 'http://localhost:4321/');
  travel.leave();
  const again = travel.use(door);
  await server.answer(PORT, { answers: true });
  await again;
  assert.deepEqual(opened.map((v) => v.url).slice(1), ['http://localhost:4321/']);
});
test('no page and no post leads to a program on this computer', async () => {
  const { travel, server, said, windowOf } = await besideAProgram(), before = server.asked.length;
  travel.leave();
  await travel.follow('http://localhost:4321/delete?id=1');
  await travel.followLinks({ links: [{ url: 'http://localhost:4321/delete?id=1' }, { url: 'http://127.0.0.1:4321/delete?id=1' }] });
  assert.equal(server.asked.length, before);
  assert.equal(travel.inside, null);
  assert.equal(windowOf('localhost:4321').usual, null, 'and nothing waits in its window');
  assert.deepEqual(said, ['That link leads to a program on this computer. Type its address if you want to go there.']);
});
test('a link somebody has followed from one house to another becomes a wire between them', async () => {
  const { go, travel, server, links, at, opened } = morning();
  await go('example.com');
  const more = travel.follow('https://example.com/more');
  await server.answer('/api/site', site('https://example.com/more'));
  await more;
  assert.deepEqual([at(), links], ['example', []], 'not to another page of the same house');
  opened.at(-1).tell({ opened: SITES.wikipedia.url });
  await until(() => at() === 'wikipedia', 'the other house');
  await until(() => links.length, 'a wire');
  assert.deepEqual(links, [['example', 'wikipedia']]);
});
test('… but the visitor’s own list of houses does', async () => {
  const { travel, server, at } = await besideAProgram();
  travel.leave();
  const visit = travel.follow('http://localhost:4321/', readAddress('http://localhost:4321/'));
  await server.answer(PORT, { answers: true });
  await visit;
  assert.equal(at(), 'localhost:4321');
});
test('a program may open pages of its own in a new window, but whatever has taken its place in the window may not', async () => {
  const { server, said, opened, travel } = await besideAProgram(), page = opened.at(-1);
  page.tell({ opened: 'http://localhost:4321/preview' });
  await until(() => opened.at(-1).url === 'http://localhost:4321/preview', 'the other page of the program');
  assert.deepEqual(said, []);
  await until(() => travel.inside?.run?.view === opened.at(-1), 'the visitor in front of it');
  opened.at(-1).tell({ url: 'https://elsewhere.example/' });
  opened.at(-1).tell({ url: 'https://elsewhere.example/', opened: 'http://localhost:4321/delete?id=1' });
  await tick();
  assert.equal(opened.at(-1).url, 'http://localhost:4321/preview');
  assert.equal(said.length, 1);
});
test('the usual ports have a garage that stands from the start: nobody asks what runs there before the visitor knocks', async () => {
  const { go, travel, server, house, at, opened, windowOf, rolled } = morning();
  assert.equal(windowOf('port3000').content.waits, true, 'nothing is loaded by walking past');
  const nobody = go('localhost:3000');
  await server.answer('/api/local?port=3000', { answers: false });
  assert.equal((await nobody).ok, true, 'you stand before it all the same');
  assert.deepEqual([at(), opened.length, house('localhost:3000')], ['port3000', 0, null]);
  travel.leave();
  assert.deepEqual(rolled.splice(0), ['port3000 up', 'port3000 down'], 'the door comes down again behind you');
  const running = go('http://127.0.0.1:3000/admin');
  await server.answer('/api/local?port=3000', { answers: true });
  assert.equal((await running).ok, true);
  assert.deepEqual([at(), opened.map((v) => v.url)], ['port3000', ['http://127.0.0.1:3000/admin']], 'under the name that was typed');
  travel.leave();
  assert.deepEqual(rolled, ['port3000 up'], 'where something runs it stays up');
});

test('followed links are remembered once for each pair of houses, and forgotten with everything else', () => {
  const memory = createMemory(pocket());
  for (const [a, b] of [['x', 'nasa'], ['nasa', 'x'], ['x', 'nasa'], ['x', 'mdn']]) memory.link(a, b);
  assert.deepEqual(memory.get('links'), [['x', 'nasa'], ['x', 'mdn']]);
  memory.forget();
  assert.deepEqual(memory.get('links'), []);
});

// ---- desks: what the parts in features/ put into the city ----

/** Two desks ten metres apart, whose papers are drawn by the city itself, and the pages of a place behind them. */
function withDesks(city) {
  const paper = (title, more) => ({ via: 'live', title, url: `internet://registry/${title}`, element: node, picture: async () => ({ width: 4, height: 4 }), ...more });
  const [counter, board] = [0, 10].map((x) => {
    const pane = city.pages.addPane({ kind: 'post', matrix: new Matrix4().makeTranslation(x, 1.6, 0), width: 3.4, height: 2.2 });
    city.pages.setContent(pane, paper(x ? 'board' : 'counter'));
    return city.things.add({ kind: 'desk', pane, name: x ? 'The board' : 'The counter', about: () => ({ verb: 'Read', title: 'a desk' }) });
  });
  return { counter, board, paper };
}
test('a page behind an address of the city is opened by the part that knows it, and Back leads from desk to desk', async () => {
  const city = morning(), { travel, go, walker, state } = city, { counter, board, paper } = withDesks(city), asked = [];
  travel.inner('registry', (page, o) => { asked.push([page, o.walk]); return page === 'proofs' ? travel.show(counter, paper('proofs'), o) : null; });
  travel.inner('registry', (page, o) => (page === 'board' ? travel.show(board, null, o) : null));
  assert.deepEqual(await go('internet://registry/proofs'), { ok: true });
  assert.equal(travel.inside.thing, counter);
  assert.equal(counter.pane.content.title, 'proofs');
  assert.ok(walker.position.distanceTo(counter.stand) < 0.01, 'you stand before it');
  assert.equal(state.page.canGoBack, false);
  await travel.follow('internet://registry/board');
  assert.equal(travel.inside.thing, board);
  assert.equal(counter.pane.content.title, 'counter', 'the first desk has its usual paper again');
  assert.equal(state.page.canGoBack, true);
  travel.back();
  await until(() => travel.inside?.thing === counter, 'the way back');
  assert.equal(counter.pane.content.title, 'proofs', 'as it was left');
  assert.deepEqual(asked, [['proofs', false], ['board', false]]);
});
test('from inside a desk its other pages are turned like pages', async () => {
  const city = morning(), { travel, rig, state } = city, { counter, paper } = withDesks(city);
  await travel.enter(counter);
  const { shots } = rig;
  await travel.show(counter, paper('second'));
  await travel.show(counter, paper('third'));
  assert.deepEqual([counter.pane.content.title, rig.shots, state.page.canGoBack], ['third', shots, true], 'without going out and in again');
  travel.back();
  await until(() => counter.pane.content.title === 'second', 'the page before');
  travel.back();
  await until(() => counter.pane.content.title === 'counter', 'the first page');
  assert.equal(state.page.canGoBack, false);
});
test('in a window like that of a phone the page of a house or a desk fills it from the start, however the one before was left', async () => {
  const city = morning(), { travel, pages, engine } = city, { counter, board } = withDesks(city), example = travel.door('example');
  for (const [width, filled] of [[1600, false], [390, true]]) {
    engine.size.width = width;
    for (const thing of [counter, board, example]) {
      await travel.enter(thing);
      assert.equal(pages.filled, filled, `${thing.name || thing.site} at ${width}`);
      pages.fill(!filled); // changed by hand
      travel.leave();
    }
  }
});
test('a page nobody knows is said to be missing, and you stay where you are', async () => {
  const city = morning(), { go, travel, walker } = city, { counter } = withDesks(city), before = walker.position.clone();
  travel.inner('registry', () => null);
  travel.inner('gardens', () => assert.fail('another place is not asked'));
  assert.deepEqual(await go('internet://registry/nothing'), { ok: false, message: 'There is no page “nothing” at The Registry.' });
  assert.deepEqual(await go('internet://home/nothing'), { ok: false, message: 'There is no page “nothing” at your place.' });
  assert.ok(walker.position.equals(before));
  assert.ok(counter.pane.content);
});
test('at home you stand beside your door, with your page to one side of the picture and the door to the other', async () => {
  const city = morning(), { travel, things, walker, pages } = city, lot = LOTS.find((l) => l.spec?.site === 'home'), window_ = new Matrix4().makeRotationY(Math.PI).setPosition(-17.85, 2.6, 23.2);
  const door = things.add({ kind: 'door', site: 'home', door: { lot, site: 'home', at: lot.matrix, door: { x: 0 } }, pane: pages.addPane({ kind: 'shop', matrix: window_, width: 3.3, height: 2.6 }) });
  const beside = () => { const off = walker.position.clone().sub(door.stand); return [-off.x, -off.z].map((n) => +n.toFixed(2)); }; // to the right and away, as somebody sees it who looks at the window
  for (const go of [() => travel.go(readAddress('internet://home')), () => travel.go(readAddress('internet://home'), { walk: true }), () => travel.to(door)]) {
    walker.position.set(0, 0, 0);
    assert.deepEqual(await go(), { ok: true });
    assert.deepEqual(beside(), [-2.6, 0.8]);
    assert.equal(travel.inside, null, 'the page opens with the next key');
  }
  await travel.go(readAddress('internet://home'));
  const { x, z } = new Vector3().setFromMatrixPosition(window_).lerp(door.middle, 0.5);
  assert.ok(Math.abs(walker.heading - Math.atan2(x - walker.position.x, z - walker.position.z)) < 1e-6);
});
test('whoever walks to a page of a desk stands before it, and steps in by hand', async () => {
  const city = morning(), { travel, walker } = city, { board } = withDesks(city);
  travel.inner('registry', (page, o) => travel.show(board, null, o));
  assert.deepEqual(await travel.go(readAddress('internet://registry/board'), { walk: true }), { ok: true });
  assert.equal(travel.inside, null);
  assert.ok(walker.position.distanceTo(board.stand) < 0.01);
});
test('a desk without a window does what it does itself, and somebody else decides what turning to another visitor means', async () => {
  const city = morning(), { travel, things } = city, did = [];
  const post = things.add({ kind: 'desk', at: () => new Vector3(3, 1, 0), about: () => ({ verb: 'Ask', title: 'the keeper' }), use: async () => { did.push('used'); } });
  assert.deepEqual(post.stand.toArray(), [3, 0.15, 0], 'on the pavement before it');
  await travel.use(post);
  assert.deepEqual([did, travel.inside], [['used'], null]);
  const opened = [], person = { id: 'p1', position: new Vector3() };
  city.ui.open = (id) => opened.push(id);
  await travel.use({ kind: 'person', person });
  assert.deepEqual(opened, ['talk'], 'as long as nobody has said otherwise');
  city.uses = { person: (who) => did.push(who) };
  await createTravel(city).use({ kind: 'person', person });
  assert.deepEqual([did, opened], [['used', person], ['talk']]);
});
test('a desk that walks about is found where it is now, with the mouse as well', () => {
  const { walker, camera, rig } = morning(), at = new Vector3(0, 1.2, -2), things = createThings({ camera, walker, rig, ways: { open: () => true, height: () => 0.15 } });
  const board = things.add({ kind: 'desk', at: () => at.clone(), size: 0.7, about: () => ({ verb: 'Read', title: 'a board' }) });
  walker.place(new Vector3(0, 0, 0));
  walker.heading = Math.PI; // to where the camera looks, too
  assert.equal(things.facing(), board);
  at.set(0, 1.2, -9);
  assert.equal(things.facing(), null, 'it has gone on');
  at.set(0, 1.2, 2);
  assert.equal(things.facing(), null, 'it is behind you');
  camera.position.set(0, 1.2, 4);
  camera.updateMatrixWorld();
  at.set(0, 1.2, 0);
  assert.equal(things.pick(800, 500, 1600, 1000)?.thing, board);
  assert.notEqual(things.pick(1500, 500, 1600, 1000)?.thing, board);
  const far = things.add({ kind: 'desk', at: () => new Vector3(0, 1.2, -6), reach: 8, about: () => ({ verb: 'Watch', title: 'the stage' }) });
  assert.equal(things.facing(), board, 'the nearest one');
  at.set(0, 1.2, 60);
  assert.equal(things.facing(), far, 'a desk may be meant for whoever stands further away');
});
test('whoever stands at the side of a wide desk stands before it, too', () => {
  const { things, walker, pages } = morning();
  things.all.clear();
  const pane = pages.addPane({ kind: 'post', matrix: new Matrix4().makeTranslation(0, 1.6, -2), width: 9, height: 2 });
  const desk = things.add({ kind: 'desk', pane, about: () => ({ verb: 'Read', title: 'the wall' }) });
  walker.place(new Vector3(4, 0, 0));
  assert.equal(things.facing(), null, 'with nothing on it there is nothing to read');
  pages.setContent(pane, { url: 'internet://rehearsal/wall', title: 'wall', element: node, picture: async () => ({ width: 4, height: 4 }) });
  assert.equal(things.facing(), desk);
  walker.place(new Vector3(8, 0, 0));
  assert.equal(things.facing(), null);
});

test('a year typed into the address line leads to where it lies on The Timeline', async () => {
  const { go, walker } = morning();
  for (const year of [2006, 2012, 2025]) {
    assert.deepEqual(await go(String(year)), { ok: true });
    assert.equal(Math.floor(yearAt(-walker.position.z - SQUARE.half)), year);
  }
  await go(`internet://timeline/${new Date().getFullYear()}`);
  assert.equal(Math.floor(yearAt(-walker.position.z - SQUARE.half)), new Date().getFullYear());
  await go('internet://.com/45');
  assert.equal(Math.round(walker.position.x - SQUARE.half), 45);
  await go('internet://.com/4500');
  assert.ok(walker.position.x < SQUARE.half + 112, 'the street ends');
});
