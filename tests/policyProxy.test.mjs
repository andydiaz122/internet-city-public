import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { createPolicyProxy } from '../server/policyProxy.mjs';
import { PolicyError, checkUrl, resolvePublic } from '../server/urlPolicy.mjs';

// A pretend internet: names ending in .example.net lead to `site` on this computer, everything else keeps the real rules.
// `secret` stands for everything a visitor runs at home. Nothing may ever connect to it.
const listen = (server) => new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server.address().port)));
const seen = [];
const site = http.createServer((req, res) => {
  const parts = [];
  req.on('data', (d) => parts.push(d));
  req.on('end', () => {
    seen.push({ method: req.method, url: req.url, headers: req.headers, body: Buffer.concat(parts).toString() });
    if (req.url === '/away') { res.writeHead(302, { location: `http://127.0.0.1:${secretPort}/` }); return res.end(); }
    if (req.url === '/slow') return undefined;
    if (req.url === '/cookies') { res.writeHead(200, [['set-cookie', 'a=1'], ['set-cookie', 'b=2'], ['connection', 'x-private'], ['x-private', 'hop']].flat()); return res.end('two'); }
    res.writeHead(200, { 'content-type': 'text/plain' });
    return res.end(`you asked for ${req.url}`);
  });
});
const echo = net.createServer((s) => { s.on('error', () => {}); s.pipe(s); });
let visits = 0;
const secret = net.createServer((s) => { visits += 1; s.on('error', () => {}); s.end('HTTP/1.1 200 OK\r\nContent-Length: 6\r\n\r\nsecret'); });
const [sitePort, echoPort, secretPort] = await Promise.all([site, echo, secret].map(listen));
test.after(() => { site.closeAllConnections(); for (const s of [site, echo, secret]) s.close(); });

const refusals = [];
const policy = {
  checkUrl(text) {
    if (!/^https?:\/\/[a-z]+\.example\.net[:/]/.test(text)) return checkUrl(text);
    const url = new URL(text);
    if (url.hostname !== 'dead.example.net' && !url.port) url.port = url.hostname === 'echo.example.net' ? echoPort : sitePort;
    return url;
  },
  async resolvePublic(host) {
    if (host === 'sleepy.example.net') return new Promise(() => {});
    if (host === 'rebound.example.net') return resolvePublic(host, { lookup: async () => [{ address: '127.0.0.1', family: 4 }] });
    if (host.endsWith('.example.net')) return { address: '127.0.0.1', family: 4 };
    return resolvePublic(host, { lookup: async () => { throw new Error('tests do not use the internet'); } });
  },
  onRefused: (host, code) => refusals.push(`${host} ${code}`),
};
const proxy = await createPolicyProxy({ ...policy, limits: { connect: 400, answer: 700 } });
test.after(() => proxy.close());

/** Sends raw bytes to the proxy and collects everything until it hangs up (or `until` says enough). */
function raw(text, { port = proxy.port, until = () => false } = {}) {
  return new Promise((ok) => {
    let all = '';
    const s = net.connect(port, '127.0.0.1', () => s.write(text));
    s.on('data', (d) => { all += d; if (until(all, s)) s.destroy(); });
    s.on('error', () => {});
    s.on('close', () => ok(all));
  });
}
const status = async (text, o) => Number((await raw(text, o)).match(/^HTTP\/1\.1 (\d+)/)?.[1]);
const connect = (authority) => `CONNECT ${authority} HTTP/1.1\r\nHost: ${authority}\r\n\r\n`;

test('a tunnel leads to the checked address and carries bytes both ways', async () => {
  const answer = await raw(connect('echo.example.net:443'), { until: (all, s) => { if (/\r\n\r\n$/.test(all)) s.write('hello'); return all.endsWith('hello'); } });
  assert.match(answer, /^HTTP\/1\.1 200 [^\r]+\r\n\r\nhello$/);
});

test('a tunnel to anything private, numeric, odd or malformed is refused', async () => {
  for (const to of [`127.0.0.1:${secretPort}`, '127.0.0.1:80', `localhost:${secretPort}`, 'localhost:443', '[::1]:443', `[::ffff:127.0.0.1]:${secretPort}`, '2130706433:80', '0x7f.1:80', '169.254.169.254:80',
    '10.0.0.1:443', 'router.local:80', 'printer:80', 'example.com:22', 'example.com:8443', 'rebound.example.net:443', 'user@example.com:443', 'example.com', ':443', 'example.com:99999', 'a/b:443']) {
    assert.equal(await status(connect(to)), 403, to);
  }
  assert.ok(refusals.includes('rebound.example.net:443 private'), 'a public name that leads home is refused after the lookup');
  assert.equal(visits, 0);
});

test('plain http goes to the checked host whatever the Host header claims', async () => {
  const got = await raw(`POST http://shop.example.net/a/b?c=1 HTTP/1.1\r\nHost: 127.0.0.1:${secretPort}\r\nProxy-Connection: keep-alive\r\nProxy-Authorization: Basic eDp5\r\nConnection: close, X-Drop\r\nX-Drop: 1\r\nX-Keep: 2\r\nContent-Length: 4\r\n\r\nbody`);
  assert.match(got, /^HTTP\/1\.1 200 OK/);
  assert.match(got, /you asked for \/a\/b\?c=1/);
  const { method, headers, body } = seen.at(-1);
  assert.deepEqual([method, headers.host, headers['x-keep'], body], ['POST', 'shop.example.net', '2', 'body']);
  for (const gone of ['proxy-connection', 'proxy-authorization', 'x-drop']) assert.equal(headers[gone], undefined, gone);
  assert.equal(visits, 0);
});

test('repeated headers survive, headers for one hop do not', async () => {
  const got = await raw('GET http://shop.example.net/cookies HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n');
  assert.match(got, /set-cookie: a=1\r\nset-cookie: b=2/i);
  assert.doesNotMatch(got, /x-private: hop/i);
});

test('a redirect is handed back, not followed', async () => {
  assert.equal(await status('GET http://shop.example.net/away HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n'), 302);
  assert.equal(visits, 0);
});

test('plain http to private places is refused, and so is anything that is not a proxy request', async () => {
  const ask = (target, extra = '') => status(`GET ${target} HTTP/1.1\r\nHost: shop.example.net\r\nConnection: close\r\n${extra}\r\n`);
  for (const target of [`http://127.0.0.1:${secretPort}/`, `http://localhost:${secretPort}/`, 'http://[::1]/', 'http://user:pw@shop.example.com/', 'http://rebound.example.net/', 'https://shop.example.net/', 'file:///etc/passwd', '/', '/api/site?url=x', '*']) {
    assert.equal(await ask(target), 403, target);
  }
  assert.equal(await status(`GET http://shop.example.net/ HTTP/1.1\r\nHost: shop.example.net\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: ${Buffer.alloc(16).toString('base64')}\r\n\r\n`), 403);
  assert.equal(visits, 0);
});

test('a dead site, a slow site and a slow lookup end in 502 instead of hanging', async () => {
  const ask = (host, path = '/') => status(`GET http://${host}${path} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`);
  const from = Date.now();
  assert.equal(await ask('dead.example.net'), 502);
  assert.equal(await ask('shop.example.net', '/slow'), 502);
  assert.equal(await ask('sleepy.example.net'), 502);
  assert.equal(await status(connect('sleepy.example.net:443')), 502);
  assert.equal(await status(connect('dead.example.net:80')), 502);
  assert.ok(Date.now() - from < 4000, 'within its own time limits');
});

test('only so many connections at once, and closing ends all of them', async () => {
  const small = await createPolicyProxy({ ...policy, limits: { most: 3 } });
  const ends = [], open = [];
  for (let i = 0; i < 5; i++) {
    const s = net.connect(small.port, '127.0.0.1');
    s.on('error', () => {});
    ends.push(new Promise((ok) => s.once('close', ok)));
    open.push(new Promise((ok) => { s.once('data', () => ok(true)); s.once('close', () => ok(false)); }));
    s.write(connect('echo.example.net:443'));
    await open[i];
  }
  assert.deepEqual(await Promise.all(open), [true, true, true, false, false]);
  await small.close();
  await Promise.all(ends);
  await assert.rejects(new Promise((ok, fail) => net.connect(small.port, '127.0.0.1', ok).once('error', fail)));
});

test('the rules can throw anything without hurting the proxy', async () => {
  const odd = await createPolicyProxy({ checkUrl: () => { throw new PolicyError('private', 'no'); }, resolvePublic: async () => { throw new TypeError('broken'); } });
  assert.equal(await status('GET http://a.example.net/ HTTP/1.1\r\nHost: x\r\n\r\n', { port: odd.port }), 403);
  assert.equal(await status(connect('a.example.net:443'), { port: odd.port }), 403);
  const broken = await createPolicyProxy({ checkUrl: (t) => new URL(t), resolvePublic: async () => { throw new TypeError('broken'); } });
  assert.equal(await status(connect('a.example.net:443'), { port: broken.port }), 502);
  await Promise.all([odd.close(), broken.close()]);
});
