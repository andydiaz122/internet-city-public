import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bundleSource } from '../tools/bundle.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-test-'));
await bundleSource(`export * from './src/web/address.js'; export { SITES } from './src/web/sites.js'; export { LOTS } from './src/world/plan.js';`, path.join(dir, 'a.mjs'), { platform: 'node' });
const { houseOf, isProgram, meaning, readAddress, whereTo, SITES, LOTS } = await import(path.join(dir, 'a.mjs'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

const cases = [
  ['bikearoundnyc.com', { kind: 'site', url: 'https://bikearoundnyc.com/', id: 'bikenyc' }],
  ['https://www.bikearoundnyc.com', { kind: 'site', url: 'https://bikearoundnyc.com/', id: 'bikenyc' }],
  ['en.wikipedia.org/wiki/Internet', { kind: 'site', url: 'https://en.wikipedia.org/wiki/Internet', id: 'wikipedia' }],
  ['wikipedia', { kind: 'site', url: 'https://en.wikipedia.org/wiki/Main_Page', id: 'wikipedia' }],
  ['some-new-site.dev/path?q=1', { kind: 'site', url: 'https://some-new-site.dev/path?q=1' }],
  ['@anmoltukrel', { kind: 'profile', source: 'x', handle: 'anmoltukrel' }],
  ['https://x.com/jack', { kind: 'profile', source: 'x', handle: 'jack' }],
  ['https://x.com/jack/status/20', { kind: 'post', url: 'https://x.com/jack/status/20' }],
  ['x.com', { kind: 'site', url: 'https://x.com/', id: 'x' }],
  ['x.com/explore', { kind: 'site', url: 'https://x.com/explore', id: 'x' }],
  ['twitter.com', { kind: 'site', url: 'https://x.com/', id: 'x' }],
  ['https://mobile.twitter.com/jack', { kind: 'profile', source: 'x', handle: 'jack' }],
  ['bikenyc.netlify.app', { kind: 'site', url: 'https://bikearoundnyc.com/', id: 'bikenyc' }],
  ['youtu.be/dQw4w9WgXcQ', { kind: 'site', url: 'https://youtu.be/dQw4w9WgXcQ', id: 'youtube' }],
  ['https://m.youtube.com/watch?v=dQw4w9WgXcQ', { kind: 'site', url: 'https://m.youtube.com/watch?v=dQw4w9WgXcQ', id: 'youtube' }],
  ['@bsky.app', { kind: 'profile', source: 'bluesky', handle: 'bsky.app' }],
  ['https://bsky.app/profile/bsky.app', { kind: 'profile', source: 'bluesky', handle: 'bsky.app' }],
  ['@Gargron@mastodon.social', { kind: 'profile', source: 'mastodon', handle: 'Gargron@mastodon.social' }],
  ['home', { kind: 'place', id: 'home' }],
  // Programs on this computer. The city is one of them, and its own address is home.
  ...['127.0.0.1', 'http://localhost/', 'localhost:4646', 'http://127.0.0.1:4646/#wikipedia.org', 'localhost:4647'].map((text) => [text, { kind: 'place', id: 'home' }]),
  ['localhost:3000', { kind: 'local', url: 'http://localhost:3000/' }],
  ['LocalHost:3000/admin?tab=2#top', { kind: 'local', url: 'http://localhost:3000/admin?tab=2#top' }],
  ['http://127.0.0.1:8765', { kind: 'local', url: 'http://127.0.0.1:8765/' }],
  ['https://localhost:8443/', { kind: 'local', url: 'https://localhost:8443/' }],
  ['localhost/~me', { kind: 'local', url: 'http://localhost/~me' }],
  ...['0.0.0.0:8000', 'http://0.0.0.0:8000/', 'http://[::]:8000/', '[::1]:8000'].map((text) => [text, { kind: 'local', url: 'http://localhost:8000/' }]), // what servers print when they start
  ['2130706433', { kind: 'search', query: '2130706433' }],
  ['localhost.example.com:3000', { kind: 'site', url: 'https://localhost.example.com:3000/' }],
  ['the timeline', { kind: 'place', id: 'timeline' }],
  // The city's own addresses, as its address line shows them. A year is a place on The Timeline, which begins with the first post in 2006.
  ['internet://square', { kind: 'place', id: 'square' }],
  ['internet://timeline', { kind: 'place', id: 'timeline' }],
  ['Internet://Timeline/2012', { kind: 'place', id: 'timeline', year: 2012 }],
  ['internet://timeline/1890', { kind: 'place', id: 'timeline' }],
  ['internet://.com/45', { kind: 'place', id: 'com', at: 45 }],
  ['internet://localhost/9', { kind: 'place', id: 'localhost', at: 9 }],
  ['internet://127.0.0.1', { kind: 'place', id: 'home' }],
  ['internet://example.com', { kind: 'site', url: 'https://example.com/', id: 'example' }],
  ['internet://', null],
  // Behind some gates there are pages, which the parts in features/ know. A street has none, and a number at the gardens is a gate.
  ['internet://registry', { kind: 'place', id: 'registry' }],
  ['internet://registry/proofs', { kind: 'place', id: 'registry', page: 'proofs' }],
  ['Internet://Rehearsal/stage/job-interview/', { kind: 'place', id: 'rehearsal', page: 'stage/job-interview' }],
  ['internet://home/known', { kind: 'place', id: 'home', page: 'known' }],
  ['internet://gardens/3', { kind: 'place', id: 'gardens', at: 3 }],
  ['internet://gardens/3/', { kind: 'place', id: 'gardens', at: 3 }],
  ['internet://gardens/one-book-slowly', { kind: 'place', id: 'gardens', page: 'one-book-slowly' }],
  ['internet://gardens/3-chairs', { kind: 'place', id: 'gardens', page: '3-chairs' }],
  ['internet://registry/7', { kind: 'place', id: 'registry', page: '7' }],
  ['internet://.com/anything', { kind: 'place', id: 'com' }],
  ['internet://square/anything', { kind: 'place', id: 'square' }],
  ['internet://town/bar', { kind: 'place', id: 'town', page: 'bar' }],
  ['Internet://Town/', { kind: 'place', id: 'town', page: 'square' }],
  ['internet://registry/proofs?of=me#top', { kind: 'place', id: 'registry', page: 'proofs' }],
  ['2006', { kind: 'place', id: 'timeline', year: 2006 }],
  ['2005', { kind: 'search', query: '2005' }],
  [String(new Date().getFullYear()), { kind: 'place', id: 'timeline', year: new Date().getFullYear() }],
  [String(new Date().getFullYear() + 1), { kind: 'search', query: String(new Date().getFullYear() + 1) }],
  ['how do magnets work', { kind: 'search', query: 'how do magnets work' }],
  ['3.14', { kind: 'search', query: '3.14' }],
  ['John 3:16', { kind: 'search', query: 'John 3:16' }],
  ['somebody@example.com', { kind: 'search', query: 'somebody@example.com' }],
  // Addresses that stay shut: no search engine hears of them, the city's own program says why.
  ...['http://169.254.169.254/latest', 'http://192.168.0.1/', 'http://192.168.0.1:99999/', 'https://user:pw@example.com', 'https://user@example.com/', 'http://[fe80::1]/', 'http://nas/photos', 'file:///etc/passwd', 'ftp://a.example.com/b'].map((url) => [url, { kind: 'site', url }]),
  ...['192.168.0.1', '192.168.0.1/admin?token=1', '[fe80::1]:8080', 'nas:5000/photos', 'user:pw@example.com', 'user:pw@localhost:3000', 'admin:secret@nas', 'localhost:99999'].map((text) => [text, { kind: 'site', url: `https://${text}` }]),
  ['printer.local', { kind: 'site', url: 'https://printer.local/' }],
  ['javascript:alert(1)', { kind: 'search', query: 'javascript:alert(1)' }],
  ['', null],
];
for (const [typed, expected] of cases) test(`address: ${typed || '(empty)'}`, () => assert.deepEqual(readAddress(typed), expected));

test('where a link leads: behind the counter of the search engine, else exactly where it says', () => {
  const counted = (address) => `https://www.bing.com/ck/a?!&&p=c2bce33e&ptn=3&ver=2&hsh=4&fclid=3c17f88f&u=a1${Buffer.from(address).toString('base64url')}&ntb=1`;
  for (const address of ['https://en.wikipedia.org/wiki/Hyperlink', 'http://info.cern.ch/hypertext/WWW/TheProject.html?a=1&b=2#c', 'https://de.wikipedia.org/wiki/K%C3%B6ln']) assert.equal(whereTo(counted(address)), address);
  assert.equal(whereTo(counted('https://example.com/Köln')), 'https://example.com/K%C3%B6ln');
  for (const link of ['https://www.bing.com/search?q=a&u=b', 'https://www.bing.com/ck/a?p=1', 'https://notbing.com/ck/a?u=a1aHR0cHM6Ly9hLmNvbS8', counted('javascript:alert(1)'), 'https://www.bing.com/ck/a?u=a1%%%', 'https://example.com/']) assert.equal(whereTo(link), link);
});
test('what a link on a sheet stands for: the network its own page, and Mastodon has people and posts like the others', () => {
  const author = { name: 'Eugen', handle: 'Gargron@mastodon.social', url: 'https://mastodon.social/@Gargron' }, post = { source: 'mastodon', url: 'https://mastodon.social/@Gargron/1', author };
  assert.deepEqual(meaning(post.url, post), { kind: 'site', url: post.url });
  assert.deepEqual(meaning(author.url, post), { kind: 'profile', source: 'mastodon', handle: author.handle });
  const profile = { source: 'mastodon', url: author.url, handle: author.handle, posts: [post] };
  assert.deepEqual(meaning(profile.url, profile), { kind: 'site', url: profile.url });
  assert.deepEqual(meaning(post.url, profile), { kind: 'post', url: post.url });
  // Everywhere else the address says it all.
  const sky = { source: 'bluesky', url: 'https://bsky.app/profile/bsky.app/post/abc', author: { handle: 'bsky.app', url: 'https://bsky.app/profile/bsky.app' } };
  assert.equal(readAddress(sky.url).kind, 'post');
  assert.deepEqual(meaning(sky.url, sky), { kind: 'site', url: sky.url });
  for (const link of [sky.author.url, 'https://example.com/']) assert.equal(meaning(link, sky), null);
  assert.equal(meaning('https://example.com/', post), null);
});
test('every site in the directory has exactly one building', () => {
  for (const id of Object.keys(SITES)) assert.equal(LOTS.filter((l) => l.spec && l.spec.site === id).length, 1, id);
});
test('buildings in a row touch but never overlap', () => {
  const rows = new Map();
  for (const l of LOTS) if (l.side) { const k = l.arm + l.side; rows.set(k, [...(rows.get(k) || []), l]); }
  for (const [k, row] of rows) { row.sort((a, b) => a.s - b.s); for (let i = 1; i < row.length; i++) assert.ok(Math.abs(row[i].s - row[i].width / 2 - (row[i - 1].s + row[i - 1].width / 2)) < 1e-6, `${k} ${row[i].id}`); }
});

test('a program on this computer, however its address is written', () => {
  for (const url of ['http://localhost:3000/', 'https://127.0.0.1:8443/x', 'http://127.1:3000/', 'http://2130706433:3000/', 'http://localhost/~me']) assert.equal(isProgram(url), true, url);
  for (const url of ['http://127.0.0.1/', 'http://localhost:4646/x', 'https://localhost.example.com/', 'https://example.com/localhost:3000', 'ftp://localhost:3000/', 'localhost', undefined]) assert.equal(isProgram(url), false, String(url));
});
test('two programs are two houses', () => {
  SITES['localhost:4321'] = { id: 'localhost:4321', url: 'http://localhost:4321/', name: 'localhost:4321', via: 'live' }; // one that has been typed; the usual ports have a garage
  for (const [url, id] of [['http://localhost:5173/deep', 'port5173'], ['http://127.0.0.1:5173/', 'port5173'], ['http://localhost:3000/', 'port3000'], ['http://localhost:4321/deep', 'localhost:4321']]) assert.equal(houseOf(url)?.id, id, url);
  assert.equal(houseOf('http://localhost:9999/'), null);
  delete SITES['localhost:4321'];
});
