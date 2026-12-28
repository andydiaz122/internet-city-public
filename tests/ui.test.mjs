// The interface: first the parts that only think (addresses, words, suggestions), then the real page in a real browser.
import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createAsk } from '../src/ui/ask.js';
import { bundleSource } from '../tools/bundle.mjs';
import { addressTests } from './ui/address.mjs';
import { keyTests } from './ui/keys.mjs';
import { layerTests } from './ui/layers.mjs';
import { mapTests } from './ui/map.mjs';
import { pageTests } from './ui/page.mjs';
import { keyboardTests } from './ui/keyboard.mjs';
import { slipTests } from './ui/slips.mjs';
import { createVisitor } from './ui/visitor.mjs';
import { worldTests } from './ui/world.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-ui-'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
await bundleSource(`
  export { addressParts, fromPunycode, sayAddress } from './src/ui/addressText.js';
  export { plain, shorten, simple } from './src/ui/words.js';
  export { entriesOf, createFinder, suggest, readTyped } from './src/ui/suggest.js';
  export { readAddress } from './src/web/address.js';
  export { SITES } from './src/web/sites.js';
  export { ARMS } from './src/world/plan.js';
`, path.join(dir, 'parts.mjs'), { platform: 'node' });
const { addressParts, fromPunycode, plain, shorten, entriesOf, createFinder, suggest, readTyped, readAddress, SITES, ARMS } = await import(path.join(dir, 'parts.mjs'));

// ---- asking the world ----

test('what was said about one way goes when the visitor sets out on the next, and nothing else goes', async () => {
  const notes = new Set(), tell = (text) => { notes.add(text); return () => notes.delete(text); };
  const say = (message, ok = false) => async () => ({ ok, message });
  const ask = createAsk({ go: async (to) => (to === 'nowhere' ? { ok: false, message: 'Nobody lives there.' } : { ok: true }), wave: say('Nobody else is here.', true), use: say('It is shut.') }, tell);
  await ask('go', 'nowhere');
  await ask('wave');
  assert.deepEqual([...notes], ['Nobody lives there.', 'Nobody else is here.']);
  const trip = ask('go', 'home');
  assert.deepEqual([...notes], ['Nobody else is here.'], 'at once, not only on arrival');
  await trip;
  await ask('use'); await ask('go', 'nowhere');
  assert.deepEqual([...notes], ['Nobody else is here.', 'Nobody lives there.']);
});

// ---- addresses ----

test('an address is split so that the host stands alone', () => {
  assert.deepEqual(addressParts('https://en.wikipedia.org/wiki/Internet?x=1#top'), { scheme: 'https://', host: 'en.wikipedia.org', code: '', rest: '/wiki/Internet?x=1#top' });
  assert.deepEqual(addressParts('internet://timeline/2023'), { scheme: 'internet://', host: 'timeline', code: '', rest: '/2023' });
  assert.deepEqual(addressParts('internet://.com/45'), { scheme: 'internet://', host: '.com', code: '', rest: '/45' });
  assert.deepEqual(addressParts('https://bikearoundnyc.com/'), { scheme: 'https://', host: 'bikearoundnyc.com', code: '', rest: '' });
  assert.deepEqual(addressParts('127.0.0.1'), { scheme: '', host: '127.0.0.1', code: '', rest: '' });
});
test('a name or password in front of the host is never shown as the host', () => {
  assert.equal(addressParts('https://www.google.com@evil.example/login').host, 'evil.example');
  assert.equal(addressParts('https://google.com:secret@evil.example/').rest, '');
});
test('names in other scripts carry their xn-- form', () => {
  const arabic = addressParts('https://موقع.وزارة-الاتصالات.مصر/');
  assert.equal(arabic.host, 'موقع.وزارة-الاتصالات.مصر');
  assert.equal(arabic.code, 'xn--4gbrim.xn----ymcbaaajlc6dj7bxne2c.xn--wgbh1c');
  const fake = addressParts('https://\u0430pple.com/'); // the first letter is Cyrillic
  assert.equal(fake.code, 'xn--pple-43d.com');
  for (const name of ['münchen.de', '例え.テスト', 'россия.рф', 'ελλάδα.ευ', 'עברית.קום']) {
    const machine = new URL(`https://${name}/`).hostname;
    assert.equal(machine.split('.').map(fromPunycode).join('.'), name);
  }
  assert.equal(fromPunycode('xn--'), 'xn--');
  assert.equal(fromPunycode('xn--99999999999999'), 'xn--99999999999999');
});
test('a path is made readable, but nothing in it can pretend to be punctuation', () => {
  assert.equal(addressParts('https://ar.wikipedia.org/wiki/%D8%A5%D9%86%D8%AA%D8%B1%D9%86%D8%AA').rest, '/wiki/إنترنت');
  assert.equal(addressParts('https://a.example/x%2Fy%20z%E2%80%AEq').rest, '/x%2Fy%20z%E2%80%AEq');
  assert.equal(addressParts('https://a.example/%E0%A4%A').rest, '/%E0%A4%A');
});
test('titles lose invisible and order-changing characters, but keep their language', () => {
  assert.equal(plain('Free\u202Egnp.exe\u200B money\n now'), 'Freegnp.exe money now');
  assert.equal(plain('می\u200Cخواهم'), 'می\u200Cخواهم');
  assert.equal(plain(null), '');
  assert.equal(plain('Z\u0300\u0301\u0302\u0303\u0304\u0305a'), 'Z\u0300\u0301\u0302a'.normalize('NFD'));
  assert.equal([...shorten('a'.repeat(300), 40)].length, 40);
  assert.ok(shorten('a'.repeat(300), 40).endsWith('…'));
});

// ---- suggestions ----

const entries = entriesOf({ sites: SITES, arms: ARMS });
const find = createFinder(entries);
const names = (text) => find(text).map((e) => e.name);
const rows = (text) => suggest(text, { find, read: readAddress, entries });

test('finds a site by the start of its name, by a later word, by its address and by what it is', () => {
  assert.equal(names('wiki')[0], 'Wikipedia');
  assert.equal(names('york')[0], 'The New York Times');
  assert.equal(names('new york')[0], 'The New York Times');
  assert.equal(names('ycomb')[0], 'Hacker News');
  assert.equal(names('news.ycombinator')[0], 'Hacker News');
  assert.equal(names('hackernews')[0], 'Hacker News');
  assert.equal(names('stack overflow')[0], 'Stack Overflow');
  assert.equal(names('chess')[0], 'Lichess');
  assert.equal(names('books')[0], 'Project Gutenberg');
  assert.equal(names('comics')[0], 'xkcd');
  assert.equal(names('https://www.youtube')[0], 'The Picture House');
  assert.equal(names('timeline')[0], 'The Timeline');
  assert.equal(names('home')[0], 'Your place');
});
test('forgives small typing mistakes', () => {
  for (const [typed, name] of [['wikpedia', 'Wikipedia'], ['wikiepdia', 'Wikipedia'], ['yuotube', 'The Picture House'], ['gihtub', 'GitHub'], ['redit', 'Reddit'], ['wether', 'Weather'], ['spotfy', 'Spotify'], ['excalidrwa', 'Excalidraw'], ['hacker nwes', 'Hacker News'], ['gutenburg', 'Project Gutenberg']]) assert.equal(names(typed)[0], name, typed);
});
test('does not guess when it does not know', () => {
  for (const typed of ['how do magnets work', 'google', 'zzzz', 'pizza', 'com', 'cat', 'the', 'a']) {
    const found = names(typed);
    assert.ok(found.every((n) => simpleHit(n, typed)), `${typed}: ${found.join(', ')}`);
  }
  assert.deepEqual(names('google'), []);
  assert.deepEqual(names('pizza'), []);
  assert.deepEqual(names(''), []);
});
// Every word typed begins a word of the name, the address or the line of what was found.
function simpleHit(name, typed) {
  const e = entries.find((x) => x.name === name);
  const words = `${e.name} ${e.address || ''} ${e.line || ''}`.toLowerCase().split(/[^a-z0-9]+/);
  return typed.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).every((t) => words.some((w) => w.startsWith(t)));
}
test('one more letter never brings back what the shorter text did not find', () => {
  for (const word of ['wikipedia', 'excalidraw', 'spotify', 'weather', 'messenger', 'openstreetmap', 'bike around nyc']) {
    for (let n = 4; n <= word.length; n++) assert.ok(names(word.slice(0, n)).length >= 1, word.slice(0, n));
    const target = names(word)[0];
    let seen = false;
    for (let n = 2; n <= word.length; n++) { const here = names(word.slice(0, n)).includes(target); assert.ok(here || !seen, `${target} disappears at "${word.slice(0, n)}"`); seen ||= here; }
  }
});

const same = [
  'wikipedia', '@orla_finch', '@bsky.app', '@Gargron@mastodon.social', 'https://x.com/jack/status/20?s=46', 'https://x.com/jack', 'some-new-site.dev/path?q=1',
  'how do magnets work', 'bikearoundnyc.com', 'the timeline', 'home', 'localhost:3000', 'münchen.de', 'javascript:alert(1)', 'https://user:pw@example.com',
];
for (const typed of same) test(`the first row does what readAddress says: ${typed}`, () => assert.deepEqual(rows(typed)[0].intent, readAddress(typed)));

test('whoever types the beginning of a name goes there, and can still search for it', () => {
  for (const [typed, name] of [['wikip', 'Wikipedia'], ['bike', 'Bike Around NYC'], ['Bike Ar', 'Bike Around NYC'], ['new york', 'The New York Times'], ['the new y', 'The New York Times'], ['ycomb', 'Hacker News'], ['timel', 'The Timeline'], ['sett', 'Settings']]) {
    const [first, ...others] = rows(typed);
    assert.equal(first.name, name, typed);
    assert.ok(first.intent || first.open, typed);
    assert.ok(others.some((r) => r.intent?.kind === 'search' && r.intent.query === typed), `“${typed}” can be searched for`);
  }
  for (const typed of ['how do magnets work', 'the', 'wi', 'weather tomorrow', 'york', 'chess', 'wikpedia', 'https']) assert.equal(rows(typed)[0].intent.kind, 'search', typed);
});
test('plain words are looked up in the library or on the web', () => {
  const list = rows('how do magnets work');
  assert.equal(list[0].name, 'Search the web for “how do magnets work”');
  const library = list.find((r) => r.kind === 'library');
  assert.equal(library.name, 'Look up “how do magnets work” in the library');
  assert.equal(library.intent.kind, 'site');
  assert.equal(library.intent.id, 'wikipedia');
  assert.equal(new URL(library.intent.url).searchParams.get('search'), 'how do magnets work');
});
test('addresses, people and posts are named for what they are', () => {
  assert.equal(rows('some-new-site.dev/path')[0].name, 'Go to');
  assert.equal(rows('some-new-site.dev/path')[0].address, 'https://some-new-site.dev/path');
  assert.equal(rows('@orla_finch')[0].name, 'Visit @orla_finch');
  assert.equal(rows('@orla_finch')[0].line, 'on X');
  assert.equal(rows('@bsky.app')[0].line, 'on Bluesky');
  assert.equal(rows('@Gargron@mastodon.social')[0].line, 'on Mastodon');
  assert.equal(rows('https://x.com/jack/status/20')[0].name, 'Go to the post');
  assert.equal(rows('bikearoundnyc.com')[0].name, 'Bike Around NYC');
});
test('nothing is offered twice', () => {
  for (const typed of ['wikipedia', 'x', 'home', 'bikearoundnyc.com', 'the timeline', 'map', 'xkcd']) {
    const list = rows(typed), keys = list.map((r) => JSON.stringify(r.intent || r.open));
    assert.equal(new Set(keys).size, keys.length, `${typed}: ${keys.join(' ')}`);
    assert.ok(list.length <= 8, typed);
  }
});
test('an address in the middle of other words is found', () => {
  const list = rows('look at this: https://x.com/jack/status/20, it is the first one');
  assert.ok(list.some((r) => r.intent?.kind === 'post' && r.intent.url === 'https://x.com/jack/status/20'));
});
test('the addresses of the city itself lead back to their places', () => {
  assert.deepEqual(readTyped('internet://square', readAddress), { kind: 'place', id: 'square' });
  assert.deepEqual(readTyped('internet://timeline/2023', readAddress), { kind: 'place', id: 'timeline', year: 2023 });
  assert.deepEqual(readTyped('internet://.com/45', readAddress), { kind: 'place', id: 'com', at: 45 });
  assert.deepEqual(readTyped('internet://localhost/9', readAddress), { kind: 'place', id: 'localhost', at: 9 });
  assert.deepEqual(readTyped('internet://map', readAddress), { kind: 'slip', id: 'map' });
  assert.equal(readTyped('internet://nowhere', readAddress).kind, 'search');
});
test('the desks of a quarter are found by name and by address, each as itself', () => {
  const pages = [
    { name: 'What this city knows about you', line: 'and how to take it back', address: 'internet://home/known', intent: { kind: 'place', id: 'home', page: 'known' } },
    { name: 'The counter\u202E of proofs', address: 'internet://registry/proofs', intent: { kind: 'place', id: 'registry', page: 'proofs' } },
  ], quarters = { registry: { id: 'registry', name: 'The Registry', line: 'Where things are proved' } };
  const all = entriesOf({ sites: SITES, arms: ARMS, quarters, pages }), offers = (text) => suggest(text, { find: createFinder(all), read: readAddress, entries: all });
  assert.deepEqual([offers('what this')[0].name, offers('what this')[0].intent], [pages[0].name, pages[0].intent]);
  assert.deepEqual([offers('internet://registry/proofs')[0].name, offers('internet://registry')[0].name, offers('home')[0].name], ['The counter of proofs', 'The Registry', 'Your place']);
  assert.deepEqual(offers('internet://registry/unknown')[0], { kind: 'go', name: 'Go to', address: 'internet://registry/unknown', intent: { kind: 'place', id: 'registry', page: 'unknown' } }, 'what nobody has told is no reason to call it by another name');
});
test('a year is a place on The Timeline, and the web can still be asked about it', () => {
  const [first, ...more] = rows('2012');
  assert.deepEqual([first.kind, first.name, first.address, first.intent], ['place', 'The Timeline in 2012', 'internet://timeline/2012', { kind: 'place', id: 'timeline', year: 2012 }]);
  assert.ok(more.some((r) => r.kind === 'web' && r.intent.query === '2012'));
  assert.ok(more.some((r) => r.kind === 'library'));
  assert.equal(rows('internet://timeline/2012')[0].name, 'The Timeline in 2012');
});
test('ranking stays far below one frame, even for a pasted book', () => {
  const list = ['wikpedia', 'how do magnets work', `https://example.com/${'a'.repeat(280)}`, 'x '.repeat(4000), 'ab '.repeat(30)];
  // The shortest of several times: a longer one tells what else this computer was doing.
  const shortest = (run) => Math.min(...Array.from({ length: 7 }, () => { const t0 = performance.now(); run(); return performance.now() - t0; }));
  for (const typed of list) { const ms = shortest(() => rows(typed)); assert.ok(ms < 8, `${ms.toFixed(1)} ms for ${typed.slice(0, 30)}`); }
});

// ---- the real thing in a real browser (src/ui/demo, pretend data, no network) ----

const HALVES = {
  'keys, addresses, and who has the keyboard': [keyTests, addressTests, keyboardTests],
  'pages, the map, slips, layers, and the world': [pageTests, mapTests, slipTests, layerTests, worldTests],
};
const visitors = await comeTogether(Object.keys(HALVES).length);

/** If one browser does not start, the others are sent home: nobody else would do it. */
async function comeTogether(count) {
  const all = await Promise.allSettled(Array.from({ length: count }, () => createVisitor())), here = all.flatMap((one) => one.value || []), failed = all.find((one) => one.reason);
  if (!failed) return here;
  await Promise.all(here.map((visitor) => visitor.close()));
  throw failed.reason;
}
test.after(async () => {
  await Promise.all(visitors.map((visitor) => visitor.close()));
  // Chrome starts helpers (its updater, a crash reporter) that outlive it by up to a minute and hold its error output so long. Node would wait for them.
  if (process.env.NODE_TEST_CONTEXT) setTimeout(() => process.exit(), 300).unref();
});
test('the address that src/ui/demo/serve.mjs prints opens the demo', async () => {
  const answer = await fetch(visitors[0].server.url);
  assert.equal(answer.status, 200);
  assert.match(await answer.text(), /src="\/?demo\.js"/);
});
// Two browsers side by side, each with its half of the work: one alone needs twice as long.
describe('the page', { concurrency: true }, () => {
  Object.values(HALVES).forEach((groups, i) => describe(Object.keys(HALVES)[i], { concurrency: false }, () => {
    const visitor = visitors[i];
    test.afterEach(async () => { await visitor.size(1440, 900); await visitor.contrast(false); }); // a test that fails leaves nothing behind for the next one
    for (const tests of groups) tests(visitor, { readAddress });
    test('all this time the browser had nothing to complain about', () => { assert.deepEqual(visitor.page.errors(), []); });
  }));
});
