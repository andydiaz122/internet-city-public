import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import zlib from 'node:zlib';
import { FetchError, fetchJson, safeFetch } from '../server/fetch.mjs';
import { PolicyError, checkUrl } from '../server/urlPolicy.mjs';

// A pretend internet: names ending in .example.net lead to a server on this computer, everything else keeps the real rules.
let port, looked = [];
const LONG_BOMB = Buffer.concat(Array(80).fill(zlib.gzipSync(Buffer.alloc(10_000_000))));
const server = http.createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  const send = (status, headers, body) => { res.writeHead(status, headers); res.end(body); };
  if (pathname === '/json') return send(200, { 'content-type': 'application/json' }, '{"ok":true}');
  if (pathname === '/gzip') return send(200, { 'content-encoding': 'gzip' }, zlib.gzipSync('hello '.repeat(50)));
  if (pathname === '/bomb') return send(200, { 'content-encoding': 'gzip' }, zlib.gzipSync(Buffer.alloc(9_000_000)));
  if (pathname === '/hop') return send(302, { location: '/json' }, '');
  if (pathname === '/loop') return send(302, { location: '/loop' }, '');
  if (pathname === '/inside') return send(302, { location: 'http://169.254.169.254/latest/meta-data/' }, '');
  if (pathname === '/file') return send(302, { location: 'file:///etc/passwd' }, '');
  if (pathname === '/slow') return undefined;
  if (pathname === '/long-bomb') return send(200, { 'content-encoding': 'gzip' }, LONG_BOMB);
  return send(404, {}, 'no');
});
// 101 is the beginning of another kind of talk. Node does not report it as an answer.
server.on('upgrade', (_req, socket) => socket.end());
const odd = net.createServer((socket) => { socket.on('error', () => {}); socket.once('data', () => socket.write('HTTP/1.1 101 Switching Protocols\r\nupgrade: something\r\nconnection: upgrade\r\n\r\n')); });
await new Promise((ok) => odd.listen(0, '127.0.0.1', ok));
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
port = server.address().port;
test.after(() => { server.closeAllConnections(); server.close(); odd.close(); });
const policy = {
  checkUrl(text) {
    if (!/^http:\/\/[a-z]+\.example\.net/.test(text)) return checkUrl(text);
    const url = new URL(text);
    url.port = port;
    return url;
  },
  async resolvePublic(host) { looked.push(host); return { address: '127.0.0.1', family: 4 }; },
};
const get = (path, o) => safeFetch(`http://site.example.net${path}`, { policy, ...o });

test('reads JSON and unpacks gzip', async () => {
  assert.deepEqual(await fetchJson('http://site.example.net/json', { policy }), { ok: true });
  assert.equal((await get('/gzip')).body.toString(), 'hello '.repeat(50));
});
test('follows a redirect and says where it ended', async () => {
  const a = await get('/hop');
  assert.equal(a.status, 200);
  assert.ok(a.url.endsWith('/json'));
});
test('does not follow redirects into the private network or to files', async () => {
  await assert.rejects(get('/inside'), (e) => e instanceof PolicyError && e.code === 'ip');
  await assert.rejects(get('/file'), (e) => e instanceof PolicyError && e.code === 'scheme');
});
test('gives up on loops, slow sites and compressed bombs', async () => {
  await assert.rejects(get('/loop'), (e) => e instanceof FetchError && e.code === 'redirects');
  await assert.rejects(get('/slow', { timeout: 250 }), (e) => e.code === 'timeout');
  await assert.rejects(get('/bomb'), (e) => e.code === 'too_big');
});
test('every question comes to an end, whatever the other side does', { timeout: 5000 }, async () => {
  const toOdd = { ...policy, checkUrl: (text) => Object.assign(new URL(text), { port: odd.address().port }) };
  await assert.rejects(get('/', { policy: toOdd, timeout: 4000 }), { code: 'unreachable' });
  const start = performance.now(), endless = { ...policy, resolvePublic: () => new Promise(() => {}) }; // a look-up that never ends
  await assert.rejects(get('/json', { policy: endless, timeout: 200 }), { code: 'timeout' });
  assert.ok(performance.now() - start < 2000);
});
test('what was refused as too big is not unpacked any further', async () => {
  for (const [options, ends] of [[{ maxBytes: 1_000_000 }, (work) => assert.rejects(work, { code: 'too_big' })], [{ maxBytes: 1_000_000, firstPart: true }, async (work) => assert.equal((await work).body.length, 1_000_000)]]) {
    await ends(get('/long-bomb', options));
    const before = process.cpuUsage();
    await new Promise((ok) => setTimeout(ok, 250));
    const { user, system } = process.cpuUsage(before);
    assert.ok(user + system < 100_000, `${Math.round((user + system) / 1000)} ms of work in 250 ms`);
  }
});
test('of a page above the limit the beginning will do, if that is asked for', async () => {
  const { status, body } = await get('/bomb', { firstPart: true, maxBytes: 1000 });
  assert.deepEqual([status, body.length], [200, 1000]);
  assert.equal((await get('/gzip', { firstPart: true, maxBytes: 1000 })).body.toString(), 'hello '.repeat(50), 'a small one arrives whole');
});
test('says so when a site cannot prove that it is itself', async () => {
  const broken = (code) => ({ ...policy, async resolvePublic() { throw Object.assign(new Error('from the lock on the line'), { code }); } });
  await assert.rejects(get('/json', { policy: broken('CERT_HAS_EXPIRED') }), (e) => e.code === 'unproven' && /site\.example\.net .*out of date/.test(e.message));
  await assert.rejects(get('/json', { policy: broken('ERR_TLS_CERT_ALTNAME_INVALID') }), (e) => e.code === 'unproven');
  await assert.rejects(get('/json', { policy: broken('UNABLE_TO_VERIFY_LEAF_SIGNATURE') }), (e) => e.code === 'unreachable', 'Chrome may know better');
});
test('a refusal keeps its status', async () => {
  await assert.rejects(fetchJson('http://site.example.net/missing', { policy }), (e) => e.code === 'refused' && e.status === 404);
});
