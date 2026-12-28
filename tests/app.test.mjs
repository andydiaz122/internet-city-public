// The door for the city's own window, in front of a pretend city. Chrome itself is not started here: it would put an icon into the
// visitor's Applications folder each time.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { randomBytes } from 'node:crypto';
import { idOf, newAddress } from '../server/app/chrome.mjs';
import { openDoor } from '../server/app/door.mjs';
import { HEADERS } from '../server/security.mjs';
import { accept } from '../server/websocket.mjs';

const ADDRESS = newAddress(), OURS = { 'sec-fetch-site': 'none', 'sec-fetch-mode': 'no-cors' }, seen = [], shown = [];
let city, door;
before(async () => {
  city = http.createServer((request, response) => {
    seen.push(request);
    if (request.url === '/') { response.writeHead(200, { ...HEADERS, 'content-type': 'text/html; charset=utf-8', 'set-cookie': 'internet_city_1=secret; Path=/; HttpOnly' }).end('<!doctype html><html><head><title>The Internet – é</title></head><body></body></html>'); return; }
    if (request.url === '/gone') { response.writeHead(404, HEADERS).end('nothing'); return; }
    response.writeHead(206, { ...HEADERS, 'content-type': 'text/plain', etag: '"1"' }).end(`${request.url} ${request.headers.range}`);
  });
  city.on('upgrade', (request, socket, head) => { seen.push(request); const ws = accept(request, socket, head); ws.onMessage((text) => ws.send(`${text} yourself`)); });
  await new Promise((ok) => city.listen(0, '127.0.0.1', ok));
  door = await openDoor({ port: 0, city: city.address().port, cookie: 'internet_city_1=secret', address: ADDRESS, isWindow: () => true, outside: (url) => shown.push(url) });
});
after(async () => { await door.close(); city.closeAllConnections(); city.close(); });

const knock = (path, { headers = OURS, method = 'GET', host = `127.0.0.1:${door.port}` } = {}) => new Promise((ok, fail) => {
  const request = http.request({ host: '127.0.0.1', port: door.port, path, method, headers: { host, ...headers }, agent: false }, (response) => {
    let body = '';
    response.setEncoding('utf8').on('data', (text) => { body += text; }).on('end', () => ok({ status: response.statusCode, headers: response.headers, body }));
  });
  request.on('error', fail);
  request.end();
});

test('only Chrome itself, fetching for the window, is let in', async () => {
  const refused = {
    'a program that says nothing about itself': { headers: {} },
    'a page of another site': { headers: { 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'no-cors' } },
    'a page of another port': { headers: { 'sec-fetch-site': 'same-site', 'sec-fetch-mode': 'cors', origin: 'http://127.0.0.1:3000' } },
    'the ordinary page of the city': { headers: { 'sec-fetch-site': 'same-origin', 'sec-fetch-mode': 'cors' } },
    'somebody who types the address': { headers: { 'sec-fetch-site': 'none', 'sec-fetch-mode': 'navigate' } },
    'a request with an origin': { headers: { ...OURS, origin: ADDRESS.slice(0, -1) } },
    'a name that merely leads here': { host: `city.example:${door.port}` },
    'the name localhost': { host: `localhost:${door.port}` },
    'a request that wants to change something': { method: 'POST' },
  };
  const before = seen.length;
  for (const [who, how] of Object.entries(refused)) {
    const { status, headers, body } = await knock('/', how);
    assert.equal(status, 403, who);
    assert.equal(body, '', who);
    assert.equal(headers.server, undefined, who);
  }
  assert.equal(seen.length, before, 'the city itself never heard of them');
});

test('the page learns where the line to the city is, and nobody learns the secret of the ordinary door', async () => {
  const { status, headers, body } = await knock('/');
  assert.equal(status, 200);
  assert.match(body, new RegExp(`<meta name="city-line" content="ws://127\\.0\\.0\\.1:${door.port}">`));
  assert.match(body, /<link rel="manifest" href="\/\.well-known\/manifest\.webmanifest">/);
  assert.match(body, /The Internet – é/);
  assert.equal(Number(headers['content-length']), Buffer.byteLength(body));
  assert.equal(headers['set-cookie'], undefined);
  assert.match(headers['content-security-policy'], new RegExp(`connect-src 'self' ws://127\\.0\\.0\\.1:${door.port} blob: data:;`));
  await knock('/api/feed/bluesky?n=1', { headers: { ...OURS, range: 'bytes=0-9', cookie: 'mine=1', 'x-other': '1' } });
  const asked = seen.at(-1);
  assert.equal(asked.url, '/api/feed/bluesky?n=1');
  assert.equal(asked.headers.cookie, 'internet_city_1=secret');
  assert.equal(asked.headers['sec-fetch-site'], 'same-origin');
  assert.equal(asked.headers.host, `127.0.0.1:${city.address().port}`);
  assert.equal(asked.headers.range, 'bytes=0-9');
  assert.equal(asked.headers['x-other'], undefined);
});

test('answers come through as they are', async () => {
  const part = await knock('/assets/song.mp3', { headers: { ...OURS, range: 'bytes=5-' } });
  assert.deepEqual([part.status, part.headers.etag, part.body], [206, '"1"', '/assets/song.mp3 bytes=5-']);
  assert.equal((await knock('/gone')).status, 404);
});

test('a web address can be opened in the usual browser, nothing else', async () => {
  const go = (url, how) => knock(`/outside?${new URLSearchParams({ url })}`, how);
  assert.equal((await go('https://x.com/a?b=1&c=$(id)')).status, 204);
  assert.deepEqual(shown, ['https://x.com/a?b=1&c=$(id)']);
  for (const other of ['file:///etc/passwd', 'javascript:alert(1)', 'mailto:a@b.example', '-a Calculator', '', 'x']) assert.equal((await go(other)).status, 400, other);
  assert.equal((await knock('/outside')).status, 400);
  assert.equal((await go('https://x.com/', { headers: { 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'no-cors' } })).status, 403);
  assert.equal(shown.length, 1);
});

test('the window is described without camera, microphone and place', async () => {
  const { headers, body } = await knock('/.well-known/manifest.webmanifest'), said = JSON.parse(body);
  assert.equal(headers['content-type'], 'application/manifest+json');
  assert.deepEqual(said.permissions_policy['controlled-frame'], ['self']);
  for (const device of ['camera', 'microphone', 'geolocation', 'display-capture', 'usb', 'hid', 'direct-sockets']) assert.equal(said.permissions_policy[device], undefined, device);
  const icon = await knock(said.icons[0].src);
  assert.equal(icon.headers['content-type'], 'image/png');
});

const call = (origin) => new Promise((ok) => {
  const socket = net.connect(door.port, '127.0.0.1', () => socket.write(`GET /api/presence HTTP/1.1\r\nHost: 127.0.0.1:${door.port}\r\nOrigin: ${origin}\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: ${randomBytes(16).toString('base64')}\r\nCookie: mine=1\r\n\r\n`));
  let said = Buffer.alloc(0);
  socket.on('data', (piece) => {
    said = Buffer.concat([said, piece]);
    const text = said.toString('latin1');
    if (text.startsWith('HTTP/1.1 101') && !socket.asked) { socket.asked = true; socket.write(Buffer.from([0x81, 0x85, 0, 0, 0, 0, ...Buffer.from('hello')])); }
    if (text.includes('yourself')) { ok(text); socket.destroy(); }
  });
  socket.on('close', () => ok(said.toString('latin1')));
});
test('only the window itself gets a line to the city', async () => {
  const before = seen.length;
  for (const stranger of ['http://127.0.0.1:3000', 'https://evil.example', newAddress().slice(0, -1), 'null']) assert.match(await call(stranger), /^HTTP\/1\.1 403/, stranger);
  assert.equal(seen.length, before);
  assert.match(await call(ADDRESS.slice(0, -1)), /^HTTP\/1\.1 101[\s\S]*hello yourself$/);
  const { headers } = seen.at(-1);
  assert.equal(headers.origin, `http://127.0.0.1:${city.address().port}`);
  assert.equal(headers.cookie, 'internet_city_1=secret');
});

test('every window has an address of its own', () => {
  assert.match(ADDRESS, /^isolated-app:\/\/[a-z2-7]{56}\/$/);
  assert.ok(ADDRESS.endsWith('aaac/'), 'the end says that it is loaded from this computer');
  assert.notEqual(newAddress(), newAddress());
  assert.match(idOf(ADDRESS), /^[a-p]{32}$/);
});
