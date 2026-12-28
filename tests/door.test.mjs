// The door of the city's own window, in front of a real city: who is let in there. No Chrome is started. Two small programs stand in for it,
// one for the window and one for the helper that fetches everything for it. What the door says to the window is tested in app.test.mjs.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { startApp } from '../server/app.mjs';
import { CAN_LOOK, holders, lookFor } from '../server/app/caller.mjs';
import { newAddress } from '../server/app/chrome.mjs';
import { openDoor } from '../server/app/door.mjs';
import { HEADERS } from '../server/security.mjs';
import { calls, city, freePort, home, open, sleep, test, visit } from './smallCity.mjs';

const ADDRESS = newAddress(), AS_CHROME = { 'sec-fetch-site': 'none', 'sec-fetch-mode': 'no-cors' };
const doorFor = (isWindow) => openDoor({ port: 0, city: city.port, cookie: city.cookie, address: ADDRESS, isWindow });
const knock = (at, address = '/', { headers = AS_CHROME, agent = false, localPort } = {}) => new Promise((ok, fail) => {
  http.get({ host: '127.0.0.1', port: at, path: address, headers, agent, localPort }, (response) => {
    let text = '';
    response.setEncoding('utf8').on('data', (piece) => { text += piece; }).on('end', () => ok({ status: response.statusCode, headers: response.headers, text }));
  }).on('error', fail);
});
/** Asks for a line as the window's page does, and gives the first line of the answer. */
const callAt = (at) => new Promise((ok, fail) => {
  const socket = net.connect(at, '127.0.0.1', () => socket.write(`GET /api/presence HTTP/1.1\r\nHost: 127.0.0.1:${at}\r\nOrigin: ${ADDRESS.slice(0, -1)}\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: ${randomBytes(16).toString('base64')}\r\n\r\n`));
  socket.once('data', (piece) => { ok(piece.toString('latin1').split('\r\n')[0]); socket.destroy(); });
  socket.once('error', fail);
});

test('the window gets the page and the city with the cookie it never sees', async () => {
  const door = await doorFor(() => true);
  try {
    const page = await knock(door.port), town = await knock(door.port, '/town?skip');
    for (const [{ status, headers, text }, title] of [[page, /Small city/], [town, /Small town/]]) { assert.deepEqual([status, headers['set-cookie']], [200, undefined]); assert.match(text, title); }
    assert.equal((await knock(door.port, '/api/feed/bluesky')).status, 200, 'also as the very first question');
    assert.equal(await callAt(door.port), 'HTTP/1.1 101 Switching Protocols');
    for (const answer of [page, town, await knock(door.port, '/api/feed/bluesky')]) assert.ok(!JSON.stringify(answer).includes(city.cookie.split('=')[1]));
  } finally { await door.close(); }
});
test('no cookie comes through, whatever the city answers', async () => {
  const pretend = http.createServer((request, response) => response.writeHead(200, { ...HEADERS, 'content-type': 'text/html', 'set-cookie': 'internet_city_1=other', 'x-asked': request.headers.cookie }).end('<head></head>'));
  await new Promise((ok) => pretend.listen(0, '127.0.0.1', ok));
  const door = await openDoor({ port: 0, city: pretend.address().port, cookie: 'internet_city_1=secret', address: ADDRESS, isWindow: () => true });
  try {
    for (const address of ['/', '/?skip', '/town', '/town?skip', '/api/feed/bluesky', '/', '/dist/city.js', '/dist/town.js']) {
      const { status, headers, text } = await knock(door.port, address), isPage = /^\/(town)?(\?|$)/.test(address);
      assert.deepEqual([status, headers['set-cookie']], [200, undefined], address);
      assert.equal(text.includes(`<meta name="city-line" content="ws://127.0.0.1:${door.port}">`) && text.includes('rel="manifest"'), isPage, `only a page hears where the line to the vault is: ${address}`);
      if (!isPage) assert.equal(headers['x-asked'], 'internet_city_1=secret', 'and what an answer brings does not become the key');
    }
  } finally { await door.close(); pretend.closeAllConnections(); pretend.close(); }
});
test('somebody who says the right words and is not the window gets nothing', async () => {
  for (const isWindow of [() => false, async () => false, () => { throw new Error('no answer'); }, async () => { throw new Error('no answer'); }, async () => undefined]) {
    const door = await doorFor(isWindow), before = calls.length;
    try {
      for (const address of ['/', '/town', '/api/feed/bluesky', '/api/forget', '/dist/city.js', '/dist/town.js', '/check', '/outside?url=https://a.com/', '/.well-known/manifest.webmanifest']) {
        const { status, headers, text } = await knock(door.port, address);
        assert.deepEqual([status, text, headers.server], [403, '', undefined], address);
      }
      assert.equal(await callAt(door.port), 'HTTP/1.1 403 Forbidden');
      assert.equal(calls.length, before, 'the city never hears of it');
    } finally { await door.close(); }
  }
});
test('the system is asked once for each line, and only about those who say the right words', async () => {
  const asked = [], agent = new http.Agent({ keepAlive: true, maxSockets: 1 }), door = await doorFor(async (socket) => { asked.push(socket.remotePort); await sleep(20); return true; });
  try {
    for (const headers of [{}, { 'sec-fetch-site': 'cross-site' }, { ...AS_CHROME, origin: 'http://127.0.0.1:3000' }, { ...AS_CHROME, 'sec-fetch-mode': 'navigate' }]) assert.equal((await knock(door.port, '/', { headers })).status, 403);
    assert.equal(asked.length, 0);
    for (let i = 0; i < 4; i++) assert.equal((await knock(door.port, '/check', { agent })).status, 200);
    assert.equal(asked.length, 1);
    await Promise.all([knock(door.port, '/check'), knock(door.port, '/check')]);
    assert.equal(new Set(asked).size, 3);
  } finally { agent.destroy(); await door.close(); }
});
test('whose line it is: the Chrome of the window, a helper that it has started, nobody else', async () => {
  const asked = [], at = (own, there) => lookFor({ name: 'Some Chrome', chrome: async () => own, ask: async (what) => { asked.push(what); return there.map((one) => ({ from: 50001, ...one })); } })({ remotePort: 50001, localPort: 4647 });
  assert.equal(await at(10, [{ pid: 10, parent: 1 }]), true);
  assert.equal(await at(10, [{ pid: 11, parent: 10 }]), true);
  assert.equal(await at(10, [{ pid: 12, parent: 1 }, { pid: 11, parent: 10 }]), true);
  assert.equal(await at(10, [{ pid: 12, parent: 11 }]), false, 'the visitor\u2019s usual Chrome, or any other program');
  assert.equal(await at(10, [{ pid: 10, parent: 1, from: 50002 }, { pid: 11, parent: 10, from: 5000 }]), false, 'the window holds lines too, but not this one');
  assert.equal(await at(10, []), false, 'a program of another account, which the system does not show');
  assert.equal(await at(0, [{ pid: 12, parent: 0 }]), false, 'while there is no window');
  assert.deepEqual(asked[0], { name: 'Some Chrome', to: 4647 });
});
test('however many come at once, the system looks for all of them together, and the window gets in past them', async () => {
  const lines = [{ pid: 10, parent: 1, from: 50001 }];
  let looks = 0, now = 0, most = 0, fails = false;
  const isWindow = lookFor({ name: 'Some Chrome', chrome: async () => 10, ask: async () => {
    looks++; most = Math.max(most, ++now);
    const there = [...lines]; // what the system says is how things were when the look began
    await sleep(40);
    now--;
    if (fails) throw new Error('no answer');
    return there;
  } });
  const from = (remotePort) => isWindow({ remotePort, localPort: 4647 }), strangers = [];
  for (let i = 0; i < 300; i++) strangers.push(from(40_000 + i));
  await sleep(10); // the first look has begun
  lines.push({ pid: 11, parent: 10, from: 50002 }); // now the window opens one more line
  for (let i = 0; i < 300; i++) strangers.push(from(41_000 + i));
  assert.deepEqual(await Promise.all([from(50001), from(50002)]), [true, true]);
  assert.ok((await Promise.all(strangers)).every((is) => is === false));
  assert.deepEqual([looks, most], [2, 1]);
  fails = true;
  await assert.rejects(from(50001), /no answer/);
  fails = false;
  assert.equal(await from(50001), true, 'a look that went wrong shuts nobody out for good');
  assert.equal(looks, 4, 'and no answer is kept for later lines');
});
test('a crowd at the door of the window does not keep the computer busy', async () => {
  let looks = 0, now = 0, most = 0;
  const own = await freePort(), door = await doorFor(lookFor({ name: 'Some Chrome', chrome: async () => 10, ask: async () => { looks++; most = Math.max(most, ++now); await sleep(50); now--; return [{ pid: 10, parent: 1, from: own }]; } }));
  try {
    const crowd = Array.from({ length: 60 }, () => knock(door.port, '/api/forget')), before = calls.length;
    const { status } = await knock(door.port, '/check', { localPort: own });
    assert.equal(status, 200, 'the window');
    assert.ok((await Promise.all(crowd)).every((answer) => answer.status === 403));
    assert.ok(most === 1 && looks <= 4, `${looks} looks, ${most} at once`);
    assert.equal(calls.length, before);
  } finally { await door.close(); }
});

// Asks at the door like Chrome, first itself and then through a program it starts.
const WINDOW = `const http = require('node:http'), { spawn } = require('node:child_process'), who = process.env.WHO || 'window';
http.get({ host: '127.0.0.1', port: process.env.DOOR, path: '/check', headers: ${JSON.stringify(AS_CHROME)}, agent: false }, (answer) => { answer.resume(); console.log(who, answer.statusCode); })
  .on('close', () => { if (who !== 'window') return; spawn(process.execPath, ['-e', process.env.SELF], { env: { ...process.env, WHO: 'helper' }, stdio: 'inherit' }); });
setTimeout(() => {}, who === 'window' ? 20000 : 0);`;
test('the system tells a window and its helper from every other program', { skip: !CAN_LOOK && 'only a Mac is asked so far', timeout: 30_000 }, async () => {
  let own = 0, said = '';
  const door = await doorFor(lookFor({ name: 'node', chrome: async () => own }));
  const program = spawn(process.execPath, ['-e', WINDOW], { env: { ...process.env, DOOR: String(door.port), SELF: WINDOW }, stdio: ['ignore', 'pipe', 'inherit'] });
  own = program.pid;
  program.stdout.on('data', (text) => { said += text; });
  try {
    for (let i = 0; i < 1000 && !/helper \d+\n/.test(said); i++) await sleep(20); // two programs have to start, which takes a while on a busy computer
    assert.equal(said, 'window 200\nhelper 200\n');
    assert.equal((await knock(door.port, '/check')).status, 403, 'this test, which has started that window, says the same words');
    own = process.pid;
    assert.equal((await knock(door.port, '/check')).status, 200, 'and is let in as soon as it is the window itself');
    const line = net.connect(door.port, '127.0.0.1');
    await new Promise((ok) => line.once('connect', ok));
    assert.deepEqual(await holders({ name: 'node', to: door.port }), [{ pid: process.pid, parent: process.ppid, from: line.localPort }], 'the far end only, not ours');
    assert.deepEqual(await holders({ name: 'node', to: line.localPort }), [{ pid: process.pid, parent: process.ppid, from: door.port }], 'seen from the other side');
    assert.deepEqual(await holders({ name: 'Google Chrome', to: door.port }), [], 'a program with another name');
    line.destroy();
  } finally { program.kill(); await door.close(); }
});

test('the app opens with a city that keeps its keys, and says so when a city is open that does not let it in', async () => {
  // The window is written down as installed, and it is not shown: so no Chrome is started.
  const folder = path.join(home, 'an app'), doorFolder = path.join(home, 'app keys'), said = [], port = await freePort(), at = await freePort(), build = async () => ({});
  await fs.mkdir(folder);
  await fs.writeFile(path.join(folder, 'app.json'), JSON.stringify({ address: ADDRESS, door: at }));
  const app = (more) => startApp({ port, folder, show: false, say: (text) => said.push(text), build, doorFolder, ...more });
  await assert.rejects(app({ port: city.port }), /A city is open already, and it does not let this window in/);
  await assert.rejects(knock(at), { code: 'ECONNREFUSED' });
  const first = await open({ port, doorFolder }); // somebody has typed npm start before
  try {
    const { url, door, first: isFirst, close } = await app();
    try {
      assert.deepEqual([url, door, isFirst], [first.url, at, false]);
      assert.equal((await knock(at, '/check')).status, CAN_LOOK ? 403 : 200, 'this test is no window');
    } finally { await close(); }
    assert.equal(await visit(port), first.cookie, 'the city that was open stays open');
  } finally { await first.close(); }
  assert.deepEqual(said, []);
});
