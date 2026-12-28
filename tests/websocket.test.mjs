import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { EventEmitter } from 'node:events';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { accept } from '../server/websocket.mjs';

const closed = [], lines = new Set();
const server = http.createServer((_q, r) => r.end('plain'));
server.on('upgrade', (req, socket, head) => {
  lines.add(socket);
  socket.on('close', () => lines.delete(socket));
  const ws = accept(req, socket, head, { maxMessage: 200_000 });
  if (!ws) return;
  if (req.url === '/unwanted') { ws.close(1008, 'not today'); return; } // before anybody has listened
  if (req.url === '/late') { setTimeout(() => { ws.onMessage((data) => ws.send(`late ${data}`)); ws.onClose((code) => closed.push(`late ${code}`)); }, 60); return; }
  if (req.url === '/faulty') { ws.onMessage((data) => { if (data === 'now') throw new Error('a mistake in some part of the city'); ws.send('still here'); }); }
  ws.onMessage((data, binary) => ws.send(binary ? data : `echo ${data}`));
  ws.onClose((code) => closed.push(code));
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const { port } = server.address();
test.after(() => { server.closeAllConnections(); server.close(); });
const connect = (path = '/') => new Promise((ok, fail) => { const w = new WebSocket(`ws://127.0.0.1:${port}${path}`); w.binaryType = 'arraybuffer'; w.onopen = () => ok(w); w.onerror = fail; });
const next = (w) => new Promise((ok) => { w.onmessage = (m) => ok(m.data); });

test('text, long text and binary come back unchanged', async () => {
  const w = await connect();
  let got = next(w); w.send('hello, wörld'); assert.equal(await got, 'echo hello, wörld');
  const long = 'x'.repeat(70_000);
  got = next(w); w.send(long); assert.equal(await got, `echo ${long}`);
  const bytes = Uint8Array.from({ length: 300 }, (_, i) => i & 255);
  got = next(w); w.send(bytes); assert.deepEqual(new Uint8Array(await got), bytes);
  w.close(1000);
  await new Promise((ok) => { w.onclose = ok; });
  assert.equal(closed.at(-1), 1000);
});
test('a message that is too big closes the connection', async () => {
  const w = await connect();
  const end = new Promise((ok) => { w.onclose = (e) => ok(e.code); });
  w.send('y'.repeat(250_000));
  assert.equal(await end, 1009);
});
test('frames without a mask and plain requests are refused', async () => {
  const raw = (text, after) => new Promise((ok) => {
    const s = net.connect(port, '127.0.0.1', () => s.write(text));
    let all = Buffer.alloc(0);
    s.on('data', (d) => { all = Buffer.concat([all, d]); if (after && all.includes('\r\n\r\n')) { s.write(after); after = null; } });
    s.on('close', () => ok(all));
  });
  const ask = `GET / HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: ${Buffer.alloc(16).toString('base64')}\r\n\r\n`;
  const answer = await raw(ask, Buffer.from([0x81, 0x02, 0x68, 0x69]));
  const body = answer.subarray(answer.indexOf('\r\n\r\n') + 4);
  assert.equal(body[0], 0x88);
  assert.equal(body.readUInt16BE(2), 1002);
  assert.match((await raw(ask.replace('Version: 13', 'Version: 8'))).toString(), /^HTTP\/1\.1 400/);
});
const hello = (path) => `GET ${path} HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: ${Buffer.alloc(16).toString('base64')}\r\n\r\n`;
const masked = (text) => Buffer.concat([Buffer.from([0x81, 0x80 | text.length, 0, 0, 0, 0]), Buffer.from(text)]);
test('what is said before anybody listens is kept until somebody does', { timeout: 5000 }, async () => {
  const w = await connect('/late'), got = [];
  const all = new Promise((ok) => { w.onmessage = (m) => { got.push(m.data); if (got.length === 3) ok(); }; });
  for (const word of ['one', 'two', 'three']) w.send(word);
  await all;
  assert.deepEqual(got, ['late one', 'late two', 'late three']);
  w.close();
  // The same when the first words come in one piece with the question for the line, and the next right behind.
  const answer = await new Promise((ok, fail) => {
    const s = net.connect(port, '127.0.0.1', () => { s.write(Buffer.concat([Buffer.from(hello('/late')), masked('first'), masked('second').subarray(0, 5)])); setTimeout(() => s.write(masked('second').subarray(5)), 20); });
    let text = '';
    s.setTimeout(2000, () => { s.destroy(); fail(new Error(`silence after: ${text}`)); });
    s.on('data', (d) => { text += d.toString('latin1'); if (text.includes('second')) { s.destroy(); ok(text); } });
  });
  assert.ok(answer.indexOf('late first') > 0 && answer.indexOf('late first') < answer.indexOf('late second'), answer);
});
test('a mistake while answering closes that line, and nobody else notices', { timeout: 5000 }, async (t) => {
  const said = t.mock.method(console, 'error', () => {});
  const [bad, good] = [await connect('/faulty'), await connect('/faulty')];
  const end = new Promise((ok) => { bad.onclose = (e) => ok([e.code, e.reason]); });
  bad.send('now');
  assert.deepEqual(await end, [1011, 'Something went wrong in the city.']);
  assert.match(String(said.mock.calls[0].arguments.at(-1)), /a mistake in some part of the city/);
  const got = next(good); good.send('hello');
  assert.equal(await got, 'still here');
  good.close();
});
test('whoever sends nothing but empty pieces, or never reads the answers, is hung up on', { timeout: 20_000 }, async () => {
  /** Talks without end until it is hung up on. Resolves with how much it could say. */
  const talk = (say, { reads }) => new Promise((ok) => {
    const s = net.connect(port, '127.0.0.1', () => s.write(hello('/')));
    let sent = 0, over = false;
    const end = () => { over = true; s.destroy(); ok(sent); };
    const more = () => { if (over) return; if (sent > 40e6) { end(); return; } const part = say(sent === 0); sent += part.length; if (s.write(part)) setImmediate(more); else s.once('drain', more); };
    s.on('error', () => {}).on('close', end);
    s.once('data', () => { if (reads) s.on('data', end); else s.pause(); more(); }); // all it can hear is the goodbye
  });
  const empty = Buffer.from([0x00, 0x80, 0, 0, 0, 0]), many = Buffer.concat(Array.from({ length: 2000 }, () => empty));
  assert.ok(await talk((first) => (first ? Buffer.concat([Buffer.from([0x01, 0x80, 0, 0, 0, 0]), many]) : many), { reads: true }) < 5e6, 'empty pieces of one message');
  const ping = Buffer.concat([Buffer.from([0x89, 0x80 | 125, 0, 0, 0, 0]), Buffer.alloc(125)]), pings = Buffer.concat(Array.from({ length: 500 }, () => ping));
  assert.ok(await talk(() => pings, { reads: false }) < 40e6, 'questions whose answers nobody reads');
});
test('a line that is closed at once is closed on both sides, and what still comes is not collected', { timeout: 8000 }, async () => {
  lines.clear(); // those of the tests before are none of our business
  const w = await connect('/unwanted');
  assert.deepEqual(await new Promise((ok) => { w.onclose = (e) => ok([e.code, e.reason]); }), [1008, 'not today']);
  // A stranger who does not hang up, and goes on talking.
  const rude = net.connect({ port, host: '127.0.0.1', allowHalfOpen: true }, () => rude.write(hello('/unwanted')));
  rude.on('error', () => {}).resume();
  const talking = setInterval(() => rude.write('x'.repeat(1000)), 20);
  try { for (let i = 0; i < 150 && (lines.size || i < 5); i++) await new Promise((ok) => setTimeout(ok, 20)); } finally { clearInterval(talking); rude.destroy(); }
  assert.equal(lines.size, 0);
});
/** A line without a browser at its end. Resolves when it is open. */
const bare = (path = '/', more = Buffer.alloc(0)) => new Promise((ok) => { const s = net.connect({ port, host: '127.0.0.1', allowHalfOpen: true }, () => s.write(Buffer.concat([Buffer.from(hello(path)), more]))); let text = ''; s.on('error', () => {}).on('data', (d) => { text += d.toString('latin1'); if (text.includes('\r\n\r\n')) ok(s); }); s.heard = () => text; });
const soon = async (is) => { for (let i = 0; i < 100; i++) { if (is()) return true; await new Promise((ok) => setTimeout(ok, 20)); } return false; };
test('whoever is gone without a goodbye is noticed at once, and what they said last is still heard', { timeout: 8000 }, async () => {
  closed.length = 0;
  const one = await bare();
  one.end();
  assert.ok(await soon(() => closed.length), 'and not only at the next heartbeat');
  assert.deepEqual(closed, [1006]);
  const two = await bare();
  two.end(masked('last words'));
  assert.ok(await soon(() => two.heard().includes('echo last words')), 'the answer still goes out');
  await soon(() => closed.length === 2);
  const polite = await bare();
  polite.end(Buffer.from([0x88, 0x82, 0, 0, 0, 0, 0x03, 0xe9]));
  assert.ok(await soon(() => closed.length === 3));
  assert.deepEqual(closed, [1006, 1006, 1001], 'a goodbye is a goodbye, and nobody goes twice');
});
test('whoever is gone before a part of the city was ready is gone for that part as well', { timeout: 8000 }, async () => {
  closed.length = 0;
  (await bare('/late')).end();
  assert.ok(await soon(() => closed.length), 'else that part would keep a place for them for ever');
  assert.deepEqual(closed, ['late 1006']);
});
test('questions without end are hung up on, also when their answers are read', { timeout: 20_000 }, async () => {
  for (const op of [0x89, 0x8a]) {
    closed.length = 0;
    const s = await bare(), many = Buffer.concat(Array.from({ length: 50 }, () => Buffer.from([op, 0x80, 0, 0, 0, 0])));
    for (let i = 0; i < 40 && !closed.length; i++) { s.write(many); await new Promise((ok) => setTimeout(ok, 10)); }
    assert.deepEqual(closed, [1006]);
    s.destroy();
  }
  closed.length = 0;
  const s = await bare();
  for (let i = 0; i < 60; i++) s.write(Buffer.from([0x89, 0x80, 0, 0, 0, 0]));
  s.write(masked('and now'));
  assert.ok(await soon(() => s.heard().includes('echo and now')), 'some are fine');
  s.destroy();
});
test('a message in crumbs does not take a hundred times its own room', async () => {
  setFlagsFromString('--expose_gc');
  const gc = runInNewContext('gc'), weight = () => { gc(); const { heapUsed, external } = process.memoryUsage(); return heapUsed + external; };
  const socket = Object.assign(new EventEmitter(), { writableLength: 0, write() {}, end() {}, pause() {}, resume() {}, destroy() {}, setNoDelay() {}, setTimeout() {} }), got = [], size = 60_000;
  const ws = accept({ method: 'GET', headers: { upgrade: 'websocket', 'sec-websocket-version': '13', 'sec-websocket-key': Buffer.alloc(16).toString('base64') } }, socket, Buffer.alloc(0), { maxMessage: 100_000 });
  ws.onMessage((data) => got.push(data));
  const before = weight(), words = Buffer.from('crumbs of bread '.repeat(size / 16));
  for (const byte of Buffer.concat([Buffer.from([0x81, 0xfe, size >> 8, size & 255, 0, 0, 0, 0]), words.subarray(0, -1)])) { const crumb = Buffer.allocUnsafeSlow(1); crumb[0] = byte; socket.emit('data', crumb); }
  const held = weight() - before;
  socket.emit('data', words.subarray(-1));
  assert.deepEqual(got, [String(words)]);
  assert.ok(held < 2e6, `${held} bytes for a message of ${size}`);
  ws.close();
});
test('a line that lives for hours and answers every heartbeat is never hung up on, and a dead one is', (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const start = () => {
    const socket = Object.assign(new EventEmitter(), { writableLength: 0, gone: false, write() {}, end() {}, pause() {}, resume() {}, destroy() { socket.gone = true; }, setNoDelay() {}, setTimeout() {} });
    const ws = accept({ method: 'GET', headers: { upgrade: 'websocket', 'sec-websocket-version': '13', 'sec-websocket-key': Buffer.alloc(16).toString('base64') } }, socket, Buffer.alloc(0));
    ws.onMessage(() => {});
    return { socket, ws };
  };
  const { socket, ws } = start(), dead = start();
  for (let i = 0; i < 1000; i++) { t.mock.timers.tick(20_000); socket.emit('data', Buffer.from([0x8a, 0x80, 0, 0, 0, 0])); socket.emit('data', Buffer.from([0x89, 0x80, 0, 0, 0, 0])); }
  assert.deepEqual([ws.open, socket.gone, dead.ws.open, dead.socket.gone], [true, false, false, true]);
  ws.close();
});
