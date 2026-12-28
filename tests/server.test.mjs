// What the city's server answers, to whom, and what it keeps to itself.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { BrowserError } from '../server/localBrowser/pipe.mjs';
import { CityError, createLookups } from '../server/lookups.mjs';
import { createParts } from '../server/parts.mjs';
import { explain } from '../server/routes.mjs';
import { checkUrl } from '../server/urlPolicy.mjs';
import { FRONTS, JPEG, KEY, PARTS, SONG, api, ask, at as standing, calls, city, cookie, freePort, home, module, open, port, probes, quiet, raw, root, session, sleep, talk, test, until, visit, waiting, web } from './smallCity.mjs';

// ---- who may ask ----
const word = city.entry?.split('door=')[1], LOCKED = /^<!doctype html>[\s\S]*address printed there ends in a long word\. Open exactly that address\.[\s\S]*npm start/;
test('every page is for those who have the word or the cookie, everybody else reads how to get in', { timeout: 30_000 }, async () => {
  const other = await open(), [name, secret] = cookie.split('=');
  try {
    assert.match(word, /^[0-9a-f]{32}$/);
    assert.equal(city.entry, `http://127.0.0.1:${port}/?door=${word}`);
    assert.notEqual(other.entry.split('door=')[1], word, 'every start has a word of its own');
    const wrong = ['', '0', '0'.repeat(32), word.slice(1), `${word}0`, `${word.slice(0, -1)}${word.endsWith('0') ? '1' : '0'}`, word.toUpperCase().replace(/^\d*$/, 'A'), `%${word}`, '\u00e9'.repeat(16), secret, other.entry.split('door=')[1]];
    const strangers = [['/'], ['/', { headers: { cookie: `${name}=${'0'.repeat(64)}` } }], ['/', { headers: { cookie: `${name}=${word}` } }], ['/', { headers: { 'sec-fetch-site': 'same-origin', origin: city.url } }], ['/?skip'], [`/?dooor=${word}`], [`/?a=door=${word}`], [`/?DOOR=${word}`], [`/?${word}`], ...wrong.map((text) => [`/?door=${encodeURI(text)}`])];
    assert.deepEqual(FRONTS, ['/', '/town', '/rooms']);
    for (const front of FRONTS) for (const method of ['GET', 'HEAD']) {
      for (const [written, more] of strangers) {
        const address = standing(front, written);
        const { status, headers, text } = await ask(address, { method, ...more }), about = `${method} ${address} ${JSON.stringify(more)}`;
        assert.deepEqual([status, headers['set-cookie'], headers.server, headers['cache-control'], headers['content-type']], [403, undefined, 'InternetCity', 'no-store', 'text/html; charset=utf-8'], about);
        if (method === 'GET') assert.match(text, LOCKED, about); else assert.equal(text, '', about);
        assert.doesNotMatch(text, /<script|<link|<a |<img|javascript|!<|vault/i, about);
        for (const own of [secret, word, String(port)]) assert.ok(!text.includes(own), about);
      }
    }
    for (let round = 0; round < 8; round++) {
      const guesses = await Promise.all(Array.from({ length: 25 }, (_, i) => ask(`/?door=${(round * 25 + i).toString(16).padStart(32, '0')}`)));
      assert.ok(guesses.every(({ status }) => status === 403));
    }
    for (const front of FRONTS) assert.equal((await ask(front, { headers: { cookie } })).status, 200, 'whoever knocks with wrong words shuts nobody else out');
  } finally { await other.close(); }
});
test('the word goes out of the address at once, and the rest of it stays as it was', async () => {
  for (const [address, there] of [[`/?door=${word}`, '/'], [`/?door=${word}&skip`, '/?skip'], [`/?skip&door=${word}&features=goals,you`, '/?skip&features=goals,you'], [`/?a=%C3%A9+b&door=${word}&door=x`, '/?a=%C3%A9+b'], [`/?door=x&door=${word}`, '/'], [`/?door=${word}&url=https://a.com/?x=1&y=//evil.example`, '/?url=https://a.com/?x=1&y=//evil.example']]) {
    for (const front of FRONTS) for (const method of ['GET', 'HEAD']) {
      const { status, headers, text } = await ask(standing(front, address), { method });
      assert.deepEqual([status, headers.location, text], [303, standing(front, there), ''], address);
      assert.equal(headers['set-cookie'].length, 1);
      assert.ok(headers['set-cookie'][0].startsWith(`${cookie};`));
      assert.deepEqual([headers['cache-control'], headers['referrer-policy']], ['no-store', 'no-referrer'], 'nobody keeps it and nobody hears of it');
    }
  }
  const old = await ask(`/?door=${'0'.repeat(32)}&skip`, { headers: { cookie } });
  assert.deepEqual([old.status, old.headers.location], [303, '/?skip'], 'an address from an earlier start does no harm to somebody who is in already');
  for (const address of [`/assets/a.txt?door=${word}`, `/dist/city.js?door=${word}`, `/dist/town.js?door=${word}`, `/town/?door=${word}`]) assert.equal((await ask(address)).headers['set-cookie'], undefined, address);
  refused(await ask(`/api/feed/bluesky?door=${word}`, { headers: { 'sec-fetch-site': 'same-origin' } }), 'the word opens the start page and nothing else');
  for (const front of FRONTS) for (const name of ['evil.example', 'localhost']) refused(await ask(`${front}?door=${word}`, { headers: { host: `${name}:${port}` } }), 'nor under another name');
  assert.equal(city.cookie, cookie, 'programs that opened the city themselves need not ask for it');
});
const within = async (folder) => Object.fromEntries(await Promise.all((await fs.readdir(folder)).sort().map(async (name) => [name, (await fs.readFile(path.join(folder, name), 'utf8')).trim()])));
const wordOf = (one) => one.entry.split('door=')[1];
test('a city with a folder for its keys knows its visitor again after the next start, and only this account can read them', async () => {
  const doorFolder = path.join(home, 'config/keys'), first = await open({ doorFolder }), at = first.port, own = await visit(at), files = () => within(doorFolder);
  assert.equal(own, first.cookie);
  assert.deepEqual(await files(), { [`door-${at}.word`]: `${wordOf(first)}\n${own.split('=')[1]}`, 'door.cookie': own.split('=')[1] });
  if (process.platform !== 'win32') {
    assert.equal((await fs.stat(doorFolder)).mode & 0o777, 0o700);
    for (const name of Object.keys(await files())) assert.equal((await fs.stat(path.join(doorFolder, name))).mode & 0o777, 0o600, name);
  }
  await first.close();
  assert.deepEqual(Object.keys(await files()), ['door.cookie'], 'the word goes when the city closes');
  const second = await open({ doorFolder, port: at }), other = await open({ doorFolder });
  try {
    assert.equal((await ask('/api/feed/bluesky', { at, headers: { cookie: own, 'sec-fetch-site': 'same-origin' } })).status, 200, 'a page that was left open goes on');
    const { status, headers } = await ask('/', { at, headers: { cookie: own } });
    assert.deepEqual([status, headers['set-cookie']], [200, [`${own}; Path=/; HttpOnly; SameSite=Strict; Max-Age=15552000`]], 'half a year from now');
    assert.equal((await ask(`/?door=${wordOf(first)}`, { at })).status, 403, 'the word of the start before');
    assert.notEqual(wordOf(second), wordOf(first));
    assert.equal(other.cookie.split('=')[1], own.split('=')[1], 'a second city beside it is the same visitor\u2019s');
    assert.deepEqual(Object.keys(await files()).sort(), [`door-${at}.word`, `door-${other.port}.word`, 'door.cookie'].sort());
    refused(await ask('/api/feed/bluesky', { at: other.port, headers: { cookie: own, 'sec-fetch-site': 'same-origin' } }), 'under the name of its own port');
  } finally { await Promise.all([second.close(), other.close()]); }
  const none = await open({ port: at });
  try {
    assert.equal((await ask('/', { at, headers: { cookie: own } })).status, 403, 'a city without a folder has a secret of its own');
    assert.doesNotMatch((await ask(none.entry.slice(none.url.length), { at })).headers['set-cookie'][0], /max-age|expires/i, 'and the browser forgets it when it closes');
  } finally { await none.close(); }
  assert.deepEqual(await files(), { 'door.cookie': own.split('=')[1] }, 'nothing was written');
});
test('a file that is empty or broken never becomes a key, and one that cannot be written keeps nobody out', async () => {
  const doorFolder = path.join(home, 'config/broken'), port = await freePort(), name = `internet_city_${port}`;
  await fs.mkdir(doorFolder, { recursive: true, mode: 0o700 });
  for (const text of ['', '\n', 'x', 'a'.repeat(63), 'A'.repeat(64), `${'a'.repeat(64)}\n${'b'.repeat(64)}`]) {
    await Promise.all(['door.cookie', `door-${port}.word`].map((file) => fs.writeFile(path.join(doorFolder, file), text, { mode: 0o600 })));
    const other = await open({ doorFolder, port });
    try {
      for (const given of ['', text.trim(), 'undefined', 'null']) {
        assert.equal((await ask('/', { at: port, headers: { cookie: `${name}=${encodeURI(given)}` } })).status, 403, JSON.stringify([text, given]));
        assert.equal((await ask(`/?door=${encodeURI(given)}`, { at: port })).status, 403, JSON.stringify([text, given]));
      }
      assert.deepEqual(await within(doorFolder), { [`door-${port}.word`]: `${wordOf(other)}\n${other.cookie.slice(name.length + 1)}`, 'door.cookie': other.cookie.slice(name.length + 1) });
      assert.match(other.cookie, /=[0-9a-f]{64}$/);
    } finally { await other.close(); }
  }
  const said = [], blocked = path.join(home, 'outside.txt/keys'), other = await open({ doorFolder: blocked, log: (text) => said.push(text) });
  try {
    assert.equal((await ask('/', { at: other.port, headers: { cookie: await visit(other.port) } })).status, 200);
    assert.deepEqual([said.length, /address with the word again after the next start/.test(said[0])], [1, true]);
    assert.equal((await ask('/api/forget', { at: other.port, headers: { cookie: other.cookie, 'sec-fetch-site': 'same-origin' } })).text, '{"ok":true}', 'nor does it keep anybody from forgetting');
  } finally { await other.close(); }
});
test('a secret that somebody else may have laid down is not taken, and the folder is shut', { skip: process.platform === 'win32' && 'Windows keeps other accounts out by itself' }, async () => {
  const planted = 'ab'.repeat(32), mode = async (place) => ((await fs.stat(place)).mode & 0o777).toString(8);
  for (const [folderMode, fileMode, taken] of [[0o777, 0o666, false], [0o777, 0o600, false], [0o750, 0o600, false], [0o700, 0o666, false], [0o700, 0o640, false], [0o700, 0o600, true]]) {
    const doorFolder = path.join(home, `config/planted ${folderMode}-${fileMode}`), file = path.join(doorFolder, 'door.cookie'), about = `${folderMode.toString(8)} ${fileMode.toString(8)}`;
    await fs.mkdir(doorFolder, { recursive: true });
    await fs.writeFile(file, `${planted}\n`);
    await Promise.all([fs.chmod(doorFolder, folderMode), fs.chmod(file, fileMode)]);
    const other = await open({ doorFolder });
    try {
      assert.equal(other.cookie.endsWith(planted), taken, about);
      assert.deepEqual([await mode(doorFolder), await mode(file), await mode(path.join(doorFolder, `door-${other.port}.word`))], ['700', '600', '600'], about);
      assert.equal((await within(doorFolder))['door.cookie'], other.cookie.split('=')[1], 'the next start knows this visitor');
    } finally { await other.close(); }
  }
  // An account cannot give its files to another one, so here the test says that it is somebody else.
  const doorFolder = path.join(home, 'config/theirs'), first = await open({ doorFolder }), { getuid } = process;
  await first.close();
  process.getuid = () => getuid() + 1;
  try { assert.notEqual((await open({ doorFolder })).cookie.split('=')[1], first.cookie.split('=')[1]); } finally { process.getuid = getuid; }
});
test('"Forget everything" also changes the secret of the cookie: whoever has heard it stays outside from the next start on', async () => {
  const doorFolder = path.join(home, 'config/forgets'), first = await open({ doorFolder }), at = first.port, headers = { cookie: first.cookie, 'sec-fetch-site': 'same-origin' }, before = await within(doorFolder);
  assert.equal((await ask('/api/forget', { at, headers })).text, '{"ok":true}');
  const after = await within(doorFolder);
  assert.match(after['door.cookie'], /^[0-9a-f]{64}$/);
  assert.notEqual(after['door.cookie'], before['door.cookie']);
  assert.equal((await fs.stat(path.join(doorFolder, 'door.cookie'))).mode & 0o077, 0);
  assert.equal((await ask('/api/feed/bluesky', { at, headers })).status, 200, 'the page that has asked for it goes on');
  const second = await open({ doorFolder, port: at });
  assert.deepEqual([second.already, second.entry, second.cookie], [true, first.entry, first.cookie], 'and a second start still knows this city');
  await first.close();
  const next = await open({ doorFolder, port: at });
  try {
    assert.equal(next.cookie.split('=')[1], after['door.cookie']);
    assert.equal((await ask('/', { at, headers: { cookie: first.cookie } })).status, 403);
    refused(await ask('/api/feed/bluesky', { at, headers }), 'the cookie from before');
  } finally { await next.close(); }
});
for (const [front, title] of [['/', /Small city/], ['/town', /Small town/]]) test(`the page at ${front} renews the session and carries the strict headers`, async () => {
  const { status, headers, text } = await ask(`${front}?quality=low`, { headers: { cookie } });
  assert.equal(status, 200);
  assert.match(text, title);
  assert.match(headers['set-cookie'][0], new RegExp(`^internet_city_${port}=[0-9a-f]{64}; Path=/; HttpOnly; SameSite=Strict$`));
  assert.equal(headers['cache-control'], 'no-store');
  const policy = Object.fromEntries(headers['content-security-policy'].split('; ').map((d) => [d.split(' ')[0], d.split(' ').slice(1).join(' ')]));
  assert.deepEqual(policy, {
    'default-src': "'self'", 'script-src': "'self' 'wasm-unsafe-eval'", 'style-src': "'self' 'unsafe-inline'", 'img-src': "'self' data: blob:", 'connect-src': "'self' blob: data:", 'worker-src': "'self' blob:",
    'media-src': "'self' blob:", 'frame-src': 'https: http:', 'frame-ancestors': "'none'", 'base-uri': "'none'", 'form-action': "'none'", 'object-src': "'none'",
  });
});
test('every kind of answer carries the strict headers', async () => {
  const pages = [];
  for (const front of FRONTS) pages.push(await api(front), await ask(front), await ask(`${front}?door=${word}`), await ask(front, { method: 'POST' }));
  assert.deepEqual(pages.map((a) => a.status), FRONTS.flatMap(() => [200, 403, 303, 405]));
  const others = [await ask('/dist/city.js'), await ask('/dist/town.js'), await ask('/assets/a.txt'), await ask('/assets/page.html'), await ask('/nothing'), await api('/api/feed/bluesky'), await api('/api/nothing'), await api('/api/shot?url=https://example.com')];
  assert.deepEqual(others.map((a) => a.status), [200, 200, 200, 200, 404, 200, 404, 200]);
  for (const { headers } of [...pages, ...others]) {
    assert.match(headers['content-security-policy'], /frame-ancestors 'none'/);
    for (const device of ['camera', 'microphone', 'geolocation', 'payment', 'usb', 'serial', 'bluetooth', 'hid', 'midi', 'display-capture']) assert.ok(headers['permissions-policy'].split(', ').includes(`${device}=()`), device);
    assert.deepEqual([headers['referrer-policy'], headers['x-content-type-options'], headers['cross-origin-resource-policy'], headers['cross-origin-opener-policy']], ['no-referrer', 'nosniff', 'same-origin', 'same-origin-allow-popups']);
    assert.equal(headers['cross-origin-embedder-policy'], undefined); // with it no ordinary site could be framed
    assert.equal(headers['access-control-allow-origin'], undefined);
  }
});
/** 403, an empty body, and not a word about what is running here. */
function refused({ status, headers, body }, about) {
  assert.equal(status, 403, about);
  assert.equal(body.length, 0, about);
  assert.doesNotMatch(JSON.stringify(headers), /city|session|cookie/i, about);
}
test('answers only to its own name', async () => {
  // "localhost" too: it leads to [::1] first, and while we are closed any account can listen there.
  for (const host of [`localhost:${port}`, `LocalHost:${port}`, 'evil.example', `evil.example:${port}`, '127.0.0.1', '127.0.0.1:1', `127.0.0.1:${port}.evil.example`, `127.0.0.1.evil.example:${port}`, `localhost.evil.example:${port}`, `[::1]:${port}`, `0.0.0.0:${port}`, `127.1:${port}`, `user@127.0.0.1:${port}`, ` `, `127.0.0.1:${port}, evil.example`]) {
    for (const address of ['/', '/town', '/assets/a.txt', '/dist/city.js', '/dist/town.js', '/api/feed/bluesky', '/nothing']) refused(await ask(address, { headers: { ...session, host } }), `${host} ${address}`);
  }
  for (const hosts of ['', `Host: 127.0.0.1:${port}\r\nHost: evil.example\r\n`, `Host: evil.example\r\nHost: 127.0.0.1:${port}\r\n`]) assert.match(await raw(`GET / HTTP/1.1\r\n${hosts}Connection: close\r\n\r\n`), /^HTTP\/1\.1 403 /, JSON.stringify(hosts));
  assert.match(await raw('GET / HTTP/1.0\r\n\r\n'), /^HTTP\/1\.1 403 /);
});
test('only the page itself may ask questions', async () => {
  const question = '/api/feed/bluesky', own = `http://127.0.0.1:${port}`, site = 'sec-fetch-site';
  const good = [{ cookie, [site]: 'same-origin' }, { cookie, origin: own }, { cookie, origin: own, [site]: 'same-origin' }, { cookie: `a=b; ${cookie}; c=d`, [site]: 'same-origin' }, { cookie: `${cookie.split('=')[0]}=stale; ${cookie}`, [site]: 'same-origin' }];
  for (const headers of good) assert.equal((await ask(question, { headers })).status, 200, JSON.stringify(headers));
  const [name, secret] = cookie.split('=');
  const bad = [
    {}, { cookie }, { [site]: 'same-origin' }, { origin: own }, { cookie, [site]: 'cross-site' }, { cookie, [site]: 'same-site' }, { cookie, [site]: 'none' }, { cookie, [site]: '' },
    { cookie, origin: 'https://evil.example' }, { cookie, origin: 'null' }, { cookie, origin: '' }, { cookie, origin: `https://127.0.0.1:${port}` }, { cookie, origin: 'http://127.0.0.1' }, { cookie, origin: `http://127.0.0.1:${port + 1}` }, { cookie, origin: `http://localhost:${port}` }, { cookie, origin: `${own}.evil.example` },
    { cookie, origin: 'https://evil.example', [site]: 'same-origin' }, { cookie, origin: own, [site]: 'cross-site' },
    { cookie: `${name}=`, [site]: 'same-origin' }, { cookie: `${name}=${secret.slice(1)}`, [site]: 'same-origin' }, { cookie: `${name}=${'0'.repeat(64)}`, [site]: 'same-origin' }, { cookie: `${name}=${'\u00e9'.repeat(64)}`, [site]: 'same-origin' }, { cookie: `x${cookie}`, [site]: 'same-origin' }, { cookie: secret, [site]: 'same-origin' }, { cookie: `other=${secret}`, [site]: 'same-origin' }, { cookie: cookie.toUpperCase(), [site]: 'same-origin' },
  ];
  for (const headers of bad) refused(await ask(question, { headers }), JSON.stringify(headers));
  refused(await ask('/api/no-such-question', { headers: {} }), 'unknown questions look the same to strangers');
});
test('every start has a session of its own, and the one of another city does not count', async () => {
  const other = await open();
  try {
    assert.notEqual((await visit(other.port)).split('=')[1], cookie.split('=')[1]);
    refused(await ask('/api/feed/bluesky', { at: other.port, headers: session }), 'the session of another city');
  } finally { await other.close(); }
});
test('takes GET and HEAD and nothing else', async () => {
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'TRACE', 'PROPFIND']) {
    for (const address of ['/', '/town', '/api/feed/bluesky']) { const { status, headers } = await ask(address, { method, headers: session }); assert.deepEqual([status, headers.allow], [405, 'GET, HEAD'], `${method} ${address}`); }
  }
  const head = await ask('/api/feed/bluesky', { method: 'HEAD', headers: session });
  assert.deepEqual([head.status, head.body.length, Number(head.headers['content-length']) > 0], [200, 0, true]);
  assert.match(await raw(`CONNECT evil.example:443 HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\n\r\n`), /^$|^HTTP\/1\.1 4/);
  assert.match(await raw('complete nonsense\r\n\r\n'), /^HTTP\/1\.1 400 /);
});

// ---- files ----
test('there is no way out of the folders, and nothing with a dot in front exists', async () => {
  const ways = [
    '/assets/../package.json', '/assets/%2e%2e/package.json', '/assets/%2E%2E/package.json', '/assets/.%2e/package.json', '/assets/..%2fpackage.json', '/assets/..%2Fpackage.json', '/assets/%2e%2e%2fpackage.json', '/assets/..%5cpackage.json', '/assets/..\\package.json',
    '/assets/%252e%252e/package.json', '/assets/..%252fpackage.json', '/assets/%c0%ae%c0%ae/package.json', '/assets/%c0%ae%c0%ae%c0%afpackage.json', '/assets/%e0%80%ae%e0%80%ae/package.json', '/assets/sound/../../package.json', '/assets/sound/../a.txt', '/assets/./a.txt', '/assets//a.txt', '/assets/%2fetc/passwd', '/assets//etc/passwd', '/assets/..;/package.json',
    '/dist/../package.json', '/town/', '/town/main.js', '/town/../package.json', '/src/town/index.html', '/dist/..%2fserver%2fmain.mjs', '/dist/%2e%2e/src/main.js', '/../package.json', '/%2e%2e/outside.txt', '//package.json', '/package.json', '/server/main.mjs', '/src/main.js', '/src/index.html', '/.cache/sites/x.json', '/node_modules/x', '/tests/x',
    '/assets/.secret', '/assets/%2esecret', '/assets/.hidden/x.txt', '/assets/way-out.txt', '/assets/up/package.json', '/assets/up/.cache/sites/x.json', '/assets/a.txt%00.png', '/assets/a.txt%00', '/assets/%', '/assets/%zz', '/assets/a.txt/', '/assets/a.txt/..namedfork/rsrc', '/assets/a.txt:x', '/assets', '/assets/', '/assets/sound', '/assets/sound/', '/dist', '/dist/', '/ASSETS/a.txt', '/assets/none.txt', `http://127.0.0.1:${port}/assets/../package.json`,
    '/features/pond/secret.txt', '/features/pond/server.mjs', '/features/pond/data/../secret.txt', '/features/pond/data/..%2fsecret.txt', '/features/pond/data/%2e%2e/server.mjs', '/features/pond/data/.hidden.json', '/features/pond/data', '/features/pond/data/', '/features/pond', '/features/', '/features/../features/pond/data/frogs.json', '/features/pond/../../package.json/data/x', '/features/Not%20a%20part/data/x', '/features/dry/data/x.json',
  ];
  for (const way of ways) {
    const { status, text } = await ask(way);
    assert.equal(status, 404, way);
    assert.doesNotMatch(text, /SECRET|root:/, way);
  }
  assert.match(await raw(`GET /assets/../../outside.txt HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nConnection: close\r\n\r\n`), /^HTTP\/1\.1 404 /);
  for (const [address, content] of [['/assets/a.txt', 'an asset'], ['/assets/a.txt?v=2', 'an asset'], ['/assets/odd%20name%20%C3%A9.txt', 'odd'], ['/assets/100%25.txt', 'percent'], ['/assets/same.txt', 'an asset'], ['/features/pond/data/frogs.json', '["green"]']]) assert.equal((await ask(address)).text, content, address);
});
test('files have their types and are sent again only when they changed', async () => {
  const types = { '/assets/a.txt': 'text/plain; charset=utf-8', '/assets/sound/song.mp3': 'audio/mpeg', '/assets/model.glb': 'model/gltf-binary', '/assets/empty.bin': 'application/octet-stream', '/dist/town.js': 'text/javascript; charset=utf-8', '/dist/city.js': 'text/javascript; charset=utf-8', '/dist/city.js.map': 'application/json; charset=utf-8', '/': 'text/html; charset=utf-8' };
  for (const [address, type] of Object.entries(types)) assert.equal((await api(address)).headers['content-type'], type, address);
  const { headers: { etag }, body } = await ask('/assets/sound/song.mp3');
  assert.ok(body.equals(SONG));
  for (const known of [etag, `W/${etag}`, `"other", ${etag}`, '*']) { const again = await ask('/assets/sound/song.mp3', { headers: { 'if-none-match': known } }); assert.deepEqual([again.status, again.body.length, again.headers.etag], [304, 0, etag], known); }
  assert.equal((await ask('/assets/sound/song.mp3', { headers: { 'if-none-match': '"other"' } })).status, 200);
  const before = (await ask('/assets/a.txt')).headers.etag;
  await fs.writeFile(path.join(root, 'assets/a.txt'), 'AN ASSET'); // as long as before
  assert.equal((await ask('/assets/a.txt', { headers: { 'if-none-match': before } })).status, 200);
  await fs.writeFile(path.join(root, 'assets/a.txt'), 'an asset');
});
test('sound and film can be asked for in pieces', async () => {
  const get = (range, more) => ask('/assets/sound/song.mp3', { headers: { range, ...more } }), size = SONG.length;
  for (const [range, from, to] of [['bytes=0-0', 0, 0], ['bytes=0-99', 0, 99], ['bytes=100-', 100, size - 1], ['bytes=-50', size - 50, size - 1], [`bytes=${size - 1}-`, size - 1, size - 1], ['bytes=5-99999999', 5, size - 1], ['bytes=-99999999', 0, size - 1]]) {
    const { status, headers, body } = await get(range);
    assert.deepEqual([status, headers['content-range'], Number(headers['content-length'])], [206, `bytes ${from}-${to}/${size}`, to - from + 1], range);
    assert.ok(body.equals(SONG.subarray(from, to + 1)), range);
  }
  for (const range of [`bytes=${size}-`, 'bytes=-0', 'bytes=99999999-']) { const { status, headers } = await get(range); assert.deepEqual([status, headers['content-range']], [416, `bytes */${size}`], range); }
  for (const range of ['bytes=5-2', 'bytes=a-b', 'bytes=-', 'bytes=0-1,5-6', 'lines=1-2', 'bytes']) { const { status, body } = await get(range); assert.deepEqual([status, body.length], [200, size], range); }
  const { headers: { etag } } = await get('bytes=0-0');
  assert.equal((await get('bytes=0-0', { 'if-range': etag })).status, 206);
  assert.equal((await get('bytes=0-0', { 'if-range': '"older"' })).status, 200);
  const head = await ask('/assets/sound/song.mp3', { method: 'HEAD' });
  assert.deepEqual([head.status, head.body.length, head.headers['content-length'], head.headers['accept-ranges']], [200, 0, String(size), 'bytes']);
  assert.equal((await ask('/assets/empty.bin', { headers: { range: 'bytes=0-1' } })).status, 416);
  assert.deepEqual([(await ask('/assets/empty.bin')).status, (await ask('/assets/empty.bin')).body.length], [200, 0]);
});
test('a visitor who walks on in the middle of a file leaves nothing broken behind, and every file is closed again', async (t) => {
  const said = [], other = await open({ log: (text) => said.push(text) });
  const opened = [], { open: openFile } = fs;
  t.mock.method(fs, 'open', async (...file) => { const handle = await openFile(...file); opened.push(handle); return handle; });
  try {
    for (let i = 0; i < 20; i++) await new Promise((ok) => { const r = http.get({ host: '127.0.0.1', port: other.port, path: '/assets/sound/song.mp3', agent: false }, (response) => response.once('data', () => { response.destroy(); ok(); })); r.on('error', ok); });
    assert.equal((await ask('/assets/a.txt', { at: other.port })).text, 'an asset');
    assert.deepEqual(said, []);
    for (const more of [{ method: 'HEAD' }, { headers: { 'if-none-match': '*' } }, { headers: { range: 'bytes=0-9' } }, { headers: { range: 'bytes=9999999-' } }]) await ask('/assets/sound/song.mp3', { at: other.port, ...more });
    await sleep(20);
    assert.deepEqual(opened.map(({ fd }) => fd), Array(25).fill(-1));
  } finally { await other.close(); }
});

// ---- questions ----
test('answers in the shapes the page expects', async () => {
  const site = await api('/api/site?url=http://site.example.net/');
  assert.equal(site.headers['content-type'], 'application/json; charset=utf-8');
  assert.equal(site.headers['cache-control'], 'no-store');
  const { title, via, reason, status } = JSON.parse(site.text);
  assert.deepEqual([title, via, reason, status], ['A site', 'live', 'site.example.net lets other pages show it.', 200]);
  assert.deepEqual(JSON.parse((await api('/api/feed/bluesky?limit=3&q=a%20b')).text), { posts: [{ source: 'bluesky', params: { limit: '3', q: 'a b' } }] });
  assert.equal(JSON.parse((await api('/api/archive?url=https://a.com/&year=2001')).text).year, 2001);
  const picture = await api('/api/image?url=https://a.com/x.jpg');
  assert.deepEqual([picture.status, picture.headers['content-type'], picture.body.equals(JPEG)], [200, 'image/jpeg', true]);
  const shot = await api('/api/shot?url=https://EXAMPLE.com&w=560&h=99999');
  assert.deepEqual([shot.status, shot.headers['content-type'], shot.headers['x-content-height'], shot.body.equals(JPEG)], [200, 'image/jpeg', '4321', true]);
  assert.deepEqual(calls.findLast(([what]) => what === 'shot')[1], { url: 'https://example.com/', width: 560, height: 2600 });
});
test('says in words what went wrong', async () => {
  for (const [address, status, code, words] of [
    ['/api/site', 400, 'missing', /"url"/], ['/api/site?url=', 400, 'missing', /"url"/], ['/api/site?url=http://127.0.0.1/', 400, 'ip', /numbers/], ['/api/site?url=file:///etc/passwd', 400, 'scheme', /./], ['/api/site?url=http://localhost:4646/', 400, 'port', /./], ['/api/site?url=http://user:pw@a.example/', 400, 'credentials', /./],
    ['/api/shot?url=https://a.com&w=wide', 400, 'size', /number/], ['/api/shot?url=https://x.com/jack', 422, 'outside', /x\.com does not let other pages show it/], ['/api/shot?url=http://169.254.169.254/', 400, 'ip', /./], ['/api/image?url=http://10.0.0.1/a.png', 400, 'ip', /./], ['/api/image?url=https://a.com/x.html', 502, 'not_a_picture', /picture/],
    ['/api/feed/nothing', 404, 'not_found', /no feed called nothing/], ['/api/post?url=https://a.com', 502, 'refused', /answered with 500/], ['/api/profile', 400, 'missing', /"of"/],
    ['/api/', 404, 'no_such_question', /./], ['/api/feed', 404, 'no_such_question', /./], ['/api/feed/a/b', 404, 'no_such_question', /./], ['/api/feed/../site', 404, 'no_such_question', /./], ['/api/constructor', 404, 'no_such_question', /./], ['/api/__proto__', 404, 'no_such_question', /./], ['/api/presence', 404, 'no_such_question', /./], ['/api/site/', 404, 'no_such_question', /./],
  ]) {
    const { status: got, headers, text } = await api(address), { error } = JSON.parse(text);
    assert.deepEqual([got, error.code, headers['content-type']], [status, code, 'application/json; charset=utf-8'], address);
    assert.match(error.message, words, address);
  }
});
test('a part in features/ answers under its own name, and what it cannot is said in words', async () => {
  const frogs = await api('/api/feature/pond/frogs?url=https://EXAMPLE.com&n=2');
  assert.deepEqual(JSON.parse(frogs.text), { frogs: 3, asked: { url: 'https://example.com/', n: '2' }, folder: path.join(root, 'features/pond'), cacheDir: path.join(root, '.cache/features/pond') });
  const picture = await api('/api/feature/pond/picture');
  assert.deepEqual([picture.status, picture.headers['content-type'], picture.text], [200, 'image/png', 'a frog']);
  for (const [address, status, words] of [
    ['/api/feature/pond/sleeps', 504, /took too long/], ['/api/feature/pond/nothing', 500, /Something went wrong/], ['/api/feature/pond/croaks', 503, /^The frogs are asleep\.$/], ['/api/feature/dry/frogs', 503, /^This part of the city is not available right now\.$/], ['/api/feature/pond/frogs?url=http://127.0.0.1/', 400, /numbers/],
    ...['/api/feature', '/api/feature/', '/api/feature/pond', '/api/feature/pond/', '/api/feature/pond/toads', '/api/feature/pond/constructor', '/api/feature/pond/frogs/x', '/api/feature/nobody/frogs', '/api/feature/Not%20a%20part/x', '/api/feature/quiet/frogs', '/api/feature/../site'].map((address) => [address, 404, /does not know that question/]),
  ]) { const { status: got, text } = await api(address); assert.equal(got, status, address); assert.match(JSON.parse(text).error.message, words, address); }
  refused(await ask('/api/feature/pond/frogs'), 'only our own page may ask');
});
test('a private browser that does not answer is no fault of ours, and the visitor hears why it may be silent', () => {
  const said = [], { status, code, message } = explain(new BrowserError('slow', 'Page.captureScreenshot took too long.'), (text) => said.push(text));
  assert.deepEqual([status, code, said], [503, 'slow', []]);
  assert.match(message, /^The private browser does not answer\. Your computer may have too much to do\.$/);
});
test('whose fault it is decides the status', () => {
  const said = [], of = (error) => explain(error, (text) => said.push(text)).status, browser = (code) => new BrowserError(code, 'Words for a visitor.');
  for (const [code, status] of Object.entries({ robot_check: 502, refused: 502, trouble: 502, unreachable: 502, empty: 502, private: 400, unknown_host: 404, file: 422, outside: 422, busy: 503, no_chrome: 503, gone: 503, offline: 503, timeout: 504, stuck: 504 })) assert.equal(of(browser(code)), status, code);
  assert.deepEqual(['', 'nonsense', 'ftp://a.com'].map((text) => { try { return checkUrl(text); } catch (error) { return of(error); } }), [400, 400, 400], '"empty" is an address that is not there, or a page with nothing on it');
  assert.deepEqual(said, []);
  for (const error of [browser('protocol'), browser('script'), new TypeError('x'), Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' }), 'text', undefined]) assert.equal(of(error), 500);
  assert.equal(said.length, 6);
});
test('a fault of our own is written to the log and not told to the page', async () => {
  const said = [], other = await open({ log: (text) => said.push(text) });
  try {
    const { status, text } = await ask('/api/profile?of=x:jack', { at: other.port, headers: { cookie: await visit(other.port), 'sec-fetch-site': 'same-origin' } });
    assert.equal(status, 500);
    assert.doesNotMatch(text, /secret|TypeError|\.mjs/);
    assert.match(said.join('\n'), /of\.secret is not a function[\s\S]*smallCity\.mjs/);
  } finally { await other.close(); }
});
test('a part that answers with nothing, or a file that cannot be read, is not passed off as an answer', async () => {
  const said = [], { browser, feeds, ...others } = PARTS();
  const plans = () => ({ ...others, feeds: { ...feeds, make: () => ({ async post() {} }) }, browser: { ...browser, make: () => ({ async shot() { return { file: home, contentHeight: 1 }; } }) } });
  const other = await open({ plans, log: (text) => said.push(text) });
  try {
    const own = { at: other.port, headers: { cookie: await visit(other.port), 'sec-fetch-site': 'same-origin' } };
    assert.equal((await ask('/api/post?url=https://a.com/', own)).status, 500);
    await assert.rejects(ask('/api/shot?url=https://a.com/', own), { code: 'ECONNRESET' }); // half an answer can only be broken off
    assert.match(said.join('\n'), /answered with nothing[\s\S]*EISDIR/);
  } finally { await other.close(); }
});
test('asks the internet at most six things at once, and the same thing only once', async () => {
  const before = web.asked.length;
  const answers = await Promise.all([...waiting, ...waiting].map((n) => api(`/api/site?url=http://wait${n}.example.net/`)));
  assert.ok(answers.every((a) => a.status === 200));
  assert.equal(web.asked.length - before, waiting.length);
  assert.equal(web.most(), 6);
});
test('a question with rules of its own never gets the answer of one without', async () => {
  const { safeFetch } = createLookups({ policy: web.policy }), url = web.address('waita/');
  const strict = { ...web.policy, checkUrl() { throw new CityError(400, 'not_here', 'Not here.'); } };
  for (const looser of [{}, { policy: web.policy }]) {
    const first = safeFetch(url, looser);
    await assert.rejects(safeFetch(url, { policy: strict }), { code: 'not_here' });
    assert.equal((await first).status, 200);
  }
});
test('a wall of slow pictures does not keep an address waiting', async () => {
  const { safeFetch, fetchPicture } = createLookups({ policy: web.policy }), done = [];
  const walls = waiting.map((n) => fetchPicture(web.address(`wait${n}/`)).then(() => done.push('picture')));
  await safeFetch(web.address('site/')).then(() => done.push('address'));
  assert.deepEqual(done, ['address']);
  await Promise.all(walls);
  assert.equal(done.length, waiting.length + 1);
});
test('asks the private browser about two sites at most at once', async () => {
  const answers = await Promise.all(waiting.map((n) => api(`/api/site?url=http://shut${n}.example.net/`)));
  assert.ok(answers.every(({ text }) => { const { via, title } = JSON.parse(text); return via === 'stream' && title === 'probed'; }));
  assert.equal(probes.most, 2);
});
test('the same question at the same moment is one question, later it is a new one', async () => {
  const feeds = () => calls.filter(([what, source]) => what === 'feed' && source === 'slow').length;
  assert.ok((await Promise.all([api('/api/feed/slow?q=1'), api('/api/feed/slow?q=1'), api('/api/feed/slow?q=1')])).every((a) => a.status === 200));
  assert.equal(feeds(), 1);
  await Promise.all([api('/api/feed/slow?q=1'), api('/api/feed/slow?q=2')]);
  assert.equal(feeds(), 3);
  const { safeFetch, fetchJson } = createLookups({ policy: web.policy }), before = web.asked.length, page = web.address('site/');
  await Promise.all([safeFetch(page), safeFetch(page), safeFetch(page, { headersOnly: true }), fetchJson(page).catch(quiet)]);
  assert.equal(web.asked.length - before, 3, 'asked in another way it is another question');
  await safeFetch(page);
  assert.equal(web.asked.length - before, 4);
});
test('goes on while other parts are missing, broken or do not start', async () => {
  const said = [], plan = (file, make = (m) => m.make()) => ({ file: module(file), make, sorry: `No ${file} today.` });
  const parts = createParts({ missing: plan('not-there.mjs'), broken: plan('broken.mjs'), fails: plan('fails.mjs'), empty: plan('empty.mjs'), hangs: plan('empty.mjs', () => new Promise(() => {})) }, { log: (text) => said.push(text), patience: 100, retry: 0 });
  for (const name of ['missing', 'broken', 'fails', 'empty', 'hangs']) await assert.rejects(parts.get(name), (e) => e instanceof CityError && e.status === 503 && /^No \S+ today\.$/.test(e.message), name);
  assert.equal(said.length, 5);
  await sleep(5);
  await assert.rejects(parts.get('missing'), { status: 503 });
  assert.equal(said.length, 5, 'the same trouble is told once');
  const mended = { missing: 'not-there.mjs', broken: 'broken.mjs', fails: 'fails.mjs' };
  for (const [name, file] of Object.entries(mended)) await fs.writeFile(path.join(home, file), `export const make = () => ({ name: '${name}' });`);
  await sleep(5);
  for (const name of Object.keys(mended)) assert.equal((await parts.get(name)).name, name, 'a part that arrives or is mended later is found');
  await parts.close();
  await assert.rejects(parts.get('missing'), { code: 'closing' });

  const other = await open({ plans: () => ({ ...PARTS(), feeds: { file: module('gone.mjs'), make: (m) => m.x(), sorry: 'Posts are not available right now.' } }) });
  try {
    const { status, text } = await ask('/api/feed/bluesky', { at: other.port, headers: { cookie: await visit(other.port), 'sec-fetch-site': 'same-origin' } });
    assert.deepEqual([status, JSON.parse(text)], [503, { error: { code: 'unavailable', message: 'Posts are not available right now.' } }]);
  } finally { await other.close(); }
});
test('forgetting empties the folder and ends whatever remembers a page, but not the talk with other visitors', async () => {
  const other = await open({ cacheDir: path.join(home, 'forgetful') }), headers = { cookie: await visit(other.port), 'sec-fetch-site': 'same-origin' }, get = (address) => ask(address, { at: other.port, headers });
  const files = async () => (await fs.readdir(path.join(home, 'forgetful'), { recursive: true, withFileTypes: true })).filter((f) => f.isFile()).length;
  const times = (what) => calls.filter(([name]) => name === what).length, address = `/api/site?url=${web.address('site/')}`;
  try {
    const { line } = await talk('/api/presence', other.port, headers.cookie), before = ['browser', 'presence'].map((name) => times(`${name} closed`)), asked = web.asked.length;
    await get('/api/shot?url=https://example.com');
    await get(address);
    await get(address);
    assert.deepEqual([await files() > 0, web.asked.length - asked], [true, 1], 'the second answer was remembered');
    refused(await ask('/api/forget', { at: other.port }), 'a stranger cannot make the city forget');
    assert.deepEqual([(await get('/api/forget')).text, await files()], ['{"ok":true}', 0]);
    assert.deepEqual(['browser', 'presence'].map((name, i) => times(`${name} closed`) - before[i]), [1, 0]);
    await get(address);
    assert.equal(web.asked.length - asked, 2, 'it has to ask again');
    assert.equal((await get('/api/shot?url=https://example.com')).status, 200, 'and the private browser starts anew');
    line.destroy();
  } finally { await other.close(); }
});
test('what the parts in features/ know is forgotten with the rest, even what one of them writes down while it is being closed', async () => {
  const other = await open({ plans: () => ({ ...PARTS(), vault: { file: new URL('../server/vault/index.mjs', import.meta.url), make: (m) => m.createVaultPart({ log: quiet }), sorry: 'no vault' } }) }), headers = { cookie: await visit(other.port), 'sec-fetch-site': 'same-origin' }, get = (address) => ask(address, { at: other.port, headers });
  try {
    const { vault } = await other.vault(), before = JSON.parse((await get('/api/feature/pond/keeps')).text).id, { length } = globalThis.pondSays;
    assert.deepEqual(vault.all('note').map((e) => e.value), ['a frog']);
    const [{ text }, meanwhile] = await Promise.all([get('/api/forget'), sleep(5).then(() => get('/api/feature/pond/frogs'))]);
    assert.deepEqual([text, meanwhile.status, vault.all('note')], ['{"ok":true}', 200, []]);
    assert.ok(globalThis.pondSays.slice(length).includes('closed'));
    assert.notEqual(JSON.parse((await get('/api/feature/pond/keeps')).text).id, before, 'also a club meets a stranger now');
  } finally { await other.close(); }
});
test('no part is left behind when the city closes: not a late one, not one that is still starting, not one that jams', async () => {
  const said = [], closed = [], plan = (make) => ({ file: module('empty.mjs'), make, sorry: 'Not today.' });
  const ready = (ms, name) => plan(async () => { await sleep(ms); return { async close() { closed.push(name); } }; });
  const jams = plan(() => ({ async close() { throw new Error('jammed'); } })), hangs = plan(() => ({ close: () => new Promise(quiet) }));
  const parts = createParts({ late: ready(90, 'late'), starting: ready(20, 'starting'), jams, hangs }, { log: (text) => said.push(text), patience: 60, goodbye: 50 });
  await assert.rejects(parts.get('late'), { code: 'unavailable' });
  await sleep(60);
  assert.deepEqual(closed, ['late'], 'nobody waits for it any more');
  await Promise.all([parts.get('jams'), parts.get('hangs')]);
  const asking = assert.rejects(parts.get('starting'), { code: 'unavailable' });
  await Promise.all([parts.close(), asking]);
  assert.deepEqual(closed, ['late', 'starting']);
  assert.deepEqual(said, ['The city goes on without "late": it did not start within 0.06 s', '"jams" did not close cleanly: jammed', '"hangs" did not close cleanly: it did not finish in time']);
});
test('the real parts for posts, pictures, old copies and other visitors fit in', async () => {
  // Looking up a name takes a while here, and then fails, because a test must not ask the real internet.
  const policy = { ...web.policy, async resolvePublic(name) { if (!name.endsWith('.example.net')) await sleep(60); return web.policy.resolvePublic(name); } };
  const other = await open({ plans: undefined, policy, cacheDir: path.join(home, 'real') }), own = await visit(other.port);
  const get = (address) => ask(address, { at: other.port, headers: { cookie: own, 'sec-fetch-site': 'same-origin' } });
  try {
    for (const address of ['/api/image?url=https://example.com/a.png', '/api/feed/bluesky', '/api/post?url=https://bsky.app/profile/a.bsky.social/post/3k', '/api/profile?of=github:nobody', '/api/archive?url=https://example.com/&year=2005']) {
      const before = web.strangers.length, { status, text } = await get(address);
      assert.ok(status >= 400 && JSON.parse(text).error.message, `${address}: ${status} ${text}`);
      assert.ok(web.strangers.length > before, `${address} asks through our own line, under our own rules`);
    }
    (await talk('/api/presence', other.port, own)).line.destroy();
    const done = [], walls = waiting.map((n) => get(`/api/image?url=https://${n}.example.com/`).then(() => done.push('picture')));
    await Promise.all([...walls, get('/api/site?url=http://site.example.net/').then(() => done.push('address'))]);
    assert.equal(done[0], 'address', 'a wall of slow pictures keeps nobody waiting');
  } finally { await other.close(); }
});

// ---- websockets ----
const knock = (address, headers, at = port) => raw(`GET ${address} HTTP/1.1\r\n${Object.entries({ Host: `127.0.0.1:${at}`, Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': KEY, ...headers }).map(([k, v]) => `${k}: ${v}\r\n`).join('')}\r\n`, at);
test('a websocket needs the session and our own page as well', async () => {
  const Cookie = cookie, own = `http://127.0.0.1:${port}`;
  for (const headers of [{}, { Origin: own }, { Cookie }, { Cookie, Origin: 'https://evil.example' }, { Cookie, Origin: 'null' }, { Cookie, Origin: `http://127.0.0.1:${port + 1}` }, { Cookie: 'internet_city=x', Origin: own }, { Cookie, Origin: own, Host: `evil.example:${port}` }, { Cookie, Origin: `http://evil.example:${port}`, Host: `evil.example:${port}` }, { Cookie, Origin: own, 'Sec-Fetch-Site': 'cross-site' }]) {
    assert.equal(await knock('/api/presence', headers), 'HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n', JSON.stringify(headers));
  }
  for (const address of ['/', '/api/site', '/api/presence/x', '/api/likeness', '/presence', '/api/feature/pond/frogs', '/api/feature/nobody']) assert.match(await knock(address, { Cookie, Origin: own }), /^HTTP\/1\.1 404 /, address);
  assert.match(await knock('/api/presence', { Cookie, Origin: own, 'Sec-WebSocket-Version': '8' }), /^HTTP\/1\.1 400 /);
});
const masked = (text) => Buffer.concat([Buffer.from([0x81, 0x80 | text.length, 0, 0, 0, 0]), Buffer.from(text)]);
const reasonOf = ({ op, data }) => { assert.equal(op, 8); return [data.readUInt16BE(0), data.subarray(2).toString()]; };
test('websockets reach their parts, and close with a reason when they cannot', async () => {
  const people = await talk('/api/presence');
  people.line.write(masked('hello'));
  assert.equal((await people.next()).data.toString(), 'you said hello');
  people.line.destroy();
  const stream = await talk('/api/stream?url=https://example.com&w=1000&h=700');
  assert.deepEqual(JSON.parse((await stream.next()).data.toString()), { url: 'https://example.com/', width: 1000, height: 700 });
  stream.line.destroy();
  assert.deepEqual(reasonOf(await (await talk('/api/stream?url=http://127.0.0.1/')).next()), [1008, 'Addresses made of numbers are not opened.']);
  assert.deepEqual(reasonOf(await (await talk('/api/stream?url=https://www.reddit.com/')).next()), [1008, 'reddit.com does not let other pages show it, so it opens in your own browser.']);
  const pond = await talk('/api/feature/pond?who=Ada');
  pond.line.write(masked('hello'));
  assert.equal((await pond.next()).data.toString(), 'Ada said hello');
  pond.line.destroy();
  assert.deepEqual(reasonOf(await (await talk('/api/feature/quiet')).next()), [1008, 'The city does not know that question.']);
  assert.deepEqual(reasonOf(await (await talk('/api/feature/dry')).next()), [1013, 'This part of the city is not available right now.']);
  const long = `a${'é'.repeat(100)}`, other = await open({ plans: () => ({ ...PARTS(), presence: { file: module('gone.mjs'), make: quiet, sorry: long } }) });
  try {
    const [code, reason] = reasonOf(await (await talk('/api/presence', other.port, await visit(other.port))).next());
    assert.deepEqual([code, reason], [1013, `a${'é'.repeat(59)}`]); // a closing frame has room for 123 bytes, and no letter is cut in half
  } finally { await other.close(); }
});

/** One message of so many letters, as a browser sends it. */
const long = (n) => { const head = Buffer.alloc(14); head[0] = 0x81; head[1] = 0x80 | 127; head.writeBigUInt64BE(BigInt(n), 2); return Buffer.concat([head, Buffer.alloc(n, 'x')]); };
test('people in the street may not send books, but a page in the private browser may be handed a long text', async () => {
  const people = await talk('/api/presence');
  people.line.write(long(3 * 4096)); // 4096 letters of any script: what the rules of the street allow at most
  await until(() => calls.some(([what, size]) => what === 'heard' && size === 3 * 4096));
  people.line.write(long(20_000));
  let end;
  do end = await people.next(); while (end.op !== 8);
  assert.deepEqual(reasonOf(end), [1009, 'message too big']);
  const stream = await talk('/api/stream?url=https://example.com');
  await stream.next();
  stream.line.write(long(900_000));
  await until(() => calls.some(([what, size]) => what === 'handed over' && size === 900_000));
  stream.line.destroy();
});

test('says whether a program answers at a port, and neither sends it anything nor reads what it says', async () => {
  let calls = 0, heard = 0;
  const program = net.createServer((line) => { calls++; line.on('error', () => {}).on('data', (d) => { heard += d.length; }); line.write('SECRET'); });
  await new Promise((ok) => program.listen(0, '127.0.0.1', ok));
  const { port: there } = program.address();
  const { status, text } = await api(`/api/local?port=${there}`);
  assert.deepEqual([status, JSON.parse(text)], [200, { answers: true }]);
  await sleep(30);
  assert.deepEqual([calls, heard], [1, 0]);
  await new Promise((ok) => program.close(ok));
  assert.deepEqual(JSON.parse((await api(`/api/local?port=${there}`)).text), { answers: false });
  for (const port of ['', '0', '65536', '80.5', 'http', '-1', '1e3 ']) assert.equal((await api(`/api/local?port=${encodeURIComponent(port)}`)).status, 400, port);
  refused(await ask(`/api/local?port=${there}`), 'strangers learn nothing');
});
