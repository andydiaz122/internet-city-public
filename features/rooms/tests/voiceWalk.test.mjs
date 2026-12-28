// Where is the key? A real city with a vault on the disk and a pretend Anthropic. Everything the city says to its pages, everything it logs and
// every file it writes is looked through. The same eyes first have to find the key where it does belong, or finding nothing would prove nothing.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { closeWith, openWith } from '../../../server/vault/box.mjs';
import { KINDS } from '../../../src/app/me/kinds.js';
import { FRONTS, KEY as SHAKE, PARTS, ask, home, open, raw, root, session, test, until, visit, web } from '../../../tests/smallCity.mjs';
import { ROOT } from '../../../tools/bundle.mjs';
import { KEY, QUESTION, message, pretend, wrong } from './voicePretend.mjs';

for (const own of ['features/rooms/server.mjs', 'features/rooms/voice', 'sim/content/lives']) await fs.cp(path.join(ROOT, own), path.join(root, own), { recursive: true });
/** In the environment, where the city must not look for a key. What stood there before is not read, and need not be put back: every test file runs in a process of its own. */
const CANARY = ['sk', 'canary', 'Kp3vB'.repeat(9)].join('-');
process.env.ANTHROPIC_API_KEY = CANARY;

// ---- eyes for a key ----
const cores = (key) => [0, 1, 2].map((off) => Buffer.from(`${'.'.repeat(off)}${key}`).toString('base64').slice(8, 36));
const looks = (key) => [key.slice(12, 32), ...cores(key), Buffer.from(key).toString('hex').slice(24, 64), encodeURIComponent([...key].reverse().join('')).slice(4, 24), Buffer.from(key, 'utf16le').toString('latin1').slice(24, 64)];
/** Does the key, or a good piece of it, stand in there in any of the usual forms? */
const holdsKey = (what, key = KEY) => { const text = Buffer.isBuffer(what) ? what.toString('latin1') : typeof what === 'string' ? what : JSON.stringify(what) ?? ''; return looks(key).some((look) => text.includes(look)); };
async function filesIn(folder) {
  const found = await fs.readdir(folder, { recursive: true, withFileTypes: true }).catch(() => []);
  return Promise.all(found.filter((one) => one.isFile()).map(async (one) => { const file = path.join(one.parentPath, one.name); return { file, bytes: await fs.readFile(file) }; }));
}

// ---- a city, and a page in it ----
let count = 0;
async function town(t) {
  const site = await pretend(t), place = path.join(home, 'vaults', String(++count)), log = [], real = {};
  for (const name of ['log', 'info', 'warn', 'error']) { real[name] = console[name]; console[name] = (...words) => log.push(words.map(String).join(' ')); }
  t.after(() => Object.assign(console, real));
  const policy = { ...web.policy, checkUrl: (text) => (text.startsWith('https://api.anthropic.com/') ? new URL(text.replace('https://api.anthropic.com', `http://anthropic.example.net:${site.port}`)) : web.policy.checkUrl(text)) };
  const vault = { file: new URL('../../../server/vault/index.mjs', import.meta.url), make: (m) => m.createVaultPart({ folder: path.join(place, 'vault'), keyFolder: path.join(place, 'keys'), log: (text) => log.push(text) }), sorry: 'no vault' };
  const city = await open({ plans: () => ({ ...PARTS(), vault }), policy, log: (text) => log.push(String(text?.stack ?? text)) }), cookie = await visit(city.port), origin = `http://127.0.0.1:${city.port}`;
  t.after(() => city.close());
  return { site, place, log, city, cookie, origin, line: (address) => line(t, `ws://127.0.0.1:${city.port}${address}`, { cookie, origin }) };
}
async function line(t, address, headers) {
  const ws = new WebSocket(address, { headers }), heard = [], waiting = new Map();
  let n = 0;
  ws.binaryType = 'arraybuffer';
  ws.onmessage = ({ data }) => {
    const bytes = typeof data === 'string' ? null : Buffer.from(data), words = bytes ? bytes.subarray(4, 4 + bytes.readUInt32BE(0)).toString() : data, said = JSON.parse(words);
    heard.push(bytes ?? data);
    waiting.get(said.n ?? said.id)?.({ ...said, ...(bytes && { file: bytes.subarray(4 + bytes.readUInt32BE(0)) }) });
  };
  const closed = new Promise((ok) => { ws.onclose = ok; });
  t.after(() => ws.close());
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('refused')); });
  /** With `file` it goes as the vault takes one: the length of the words, the words, the file. */
  const say = (words, file = null) => new Promise((ok) => {
    const id = ++n, text = Buffer.from(JSON.stringify({ ...words, id, n: id })), length = Buffer.alloc(4);
    length.writeUInt32BE(text.length);
    waiting.set(id, ok);
    ws.send(file ? Buffer.concat([length, text, file]) : text.toString());
  });
  return { ws, heard, say, closed, state: () => heard.filter((one) => typeof one === 'string').map((one) => JSON.parse(one)).filter(({ voice }) => voice).at(-1)?.voice };
}
async function switchOn(rooms) {
  await rooms.say({ voice: 'set', way: 'claude' });
  await rooms.say({ voice: 'key', key: KEY });
  await rooms.say({ voice: 'try', text: 'Good evening.' });
  assert.deepEqual(await rooms.say({ voice: 'set', on: true }).then(({ ok }) => ok), true);
}

test('the key goes to Anthropic, into the box in the vault, and nowhere else', { timeout: 60_000 }, async (t) => {
  const { site, place, log, city, cookie, line: to } = await town(t), rooms = await to('/api/feature/rooms'), other = await to('/api/feature/rooms'), me = await to('/api/me');
  for (const odd of [`${KEY.slice(0, 30)}\n${KEY.slice(30)}`, `${KEY}\r\nx-more: 1`, `${KEY} ${KEY}`, [KEY], { key: KEY }]) assert.ok((await rooms.say({ voice: 'key', key: odd })).wrong);
  rooms.ws.send(KEY);
  rooms.ws.send(JSON.stringify({ voice: KEY, id: 1 }));
  await switchOn(rooms);
  for (const [status, json] of [[200, message()], [401, wrong('authentication_error', `bad key ${KEY}`)], [200, message(`I know ${KEY}`)], [529, wrong(KEY, KEY, { [KEY]: KEY })]]) {
    site.next = { status, json, headers: { 'x-echo': KEY } };
    await rooms.say({ ask: 'voice', ...QUESTION, user: `I have pasted ${KEY} here.` });
  }
  site.next = (_, response) => { response.destroy(); };
  await rooms.say({ ask: 'voice', ...QUESTION });
  await rooms.say({ voice: 'last' });
  await rooms.say({ voice: 'set', on: false });
  rooms.ws.send(JSON.stringify({ voice: KEY, id: 2 }));
  // everything our own page can ask of the vault
  for (const kind of [...Object.keys(KINDS), KEY]) { await me.say({ do: 'all', kind }); await me.say({ do: 'file', name: kind }); }
  const own = [await me.say({ do: 'start' }), await me.say({ do: 'sources' }), await me.say({ do: 'change', put: [{ kind: 'pass', source: 'you', value: { key: 'k'.repeat(40) } }] }), await me.say({ do: 'change', remove: [{ kind: 'pass', id: 'pass' }] })];
  assert.deepEqual(own.slice(2).map(({ error }) => error.code), ['kind', 'kind']);
  assert.ok(!JSON.stringify(own).includes('"pass"'), 'not even that there is such a thing');
  // everything our own page can ask of the city
  const answers = [];
  for (const address of [...FRONTS, '/api/feature/rooms', '/api/feature/rooms/key', '/api/feature/rooms/voice', '/features/rooms/data/x', '/features/rooms/server.mjs', '/api/me', '/api/site?url=https://api.anthropic.com/v1/messages', '/api/local?port=1', '/dist/city.js', '/.cache/x', '/vault'])
    answers.push(await ask(address, { at: city.port, headers: { ...session, cookie } }));
  // positive control: the same eyes
  assert.ok(holdsKey(site.seen[0].headers), 'the eyes work: the pretend Anthropic was given the key');
  assert.ok(holdsKey(Buffer.from(`x${Buffer.from(KEY).toString('base64')}`)) && holdsKey(Buffer.from(KEY).toString('hex')) && holdsKey(Buffer.from(KEY, 'utf16le')));
  assert.ok(site.seen.every(({ headers }) => headers['x-api-key'] === KEY), 'and never another one');
  // and now everything else
  await new Promise((ok) => setTimeout(ok, 350)); // the vault writes with a delay
  const files = await filesIn(home);
  assert.ok(files.filter(({ file }) => file.startsWith(place)).length > 2 && answers.length > 10 && rooms.heard.length > 10 && me.heard.length > 10);
  assert.deepEqual(files.filter(({ bytes }) => holdsKey(bytes)).map(({ file }) => file), []);
  assert.deepEqual([...rooms.heard, ...other.heard, ...me.heard].filter((one) => holdsKey(one)), []);
  assert.deepEqual(answers.filter(({ headers, body }) => holdsKey(headers) || holdsKey(body)), []);
  assert.deepEqual(log.filter((one) => holdsKey(one)), []);
  assert.ok(!log.some((one) => /anthropic|api\.|127\.0\.0\.1|https?:/i.test(one)), `no address in the log either: ${log.join('\n')}`);
  assert.deepEqual(site.seen.filter(({ text }) => holdsKey(text)), [], 'a key that was pasted into the room does not even go to its maker');
  const all = [...site.seen.map(({ headers, text }) => JSON.stringify(headers) + text), ...rooms.heard.map(String), ...log];
  assert.deepEqual(all.filter((one) => holdsKey(one, CANARY)), [], 'what stands in the environment is not used');
});
test('a page learns that there is a key and since when, and nothing about it, not even how long it is', async (t) => {
  const { line: to } = await town(t), rooms = await to('/api/feature/rooms'), seen = [];
  await rooms.say({ voice: 'set', way: 'claude' });
  for (const key of ['a'.repeat(20), `${KEY}${KEY}`]) { await rooms.say({ voice: 'key', key }); seen.push(rooms.state()); }
  for (const { key } of seen) assert.deepEqual(Object.keys(key), ['at']);
  assert.deepEqual({ ...seen[0], key: 0 }, { ...seen[1], key: 0 });
  assert.ok((await rooms.say({ voice: 'noKey' })).ok);
  assert.equal(rooms.state().key, null);
});
test('"Forget everything" in the middle of a question: the line is cut, and nothing is left in the vault', async (t) => {
  const { site, place, city, cookie, log, line: to } = await town(t), rooms = await to('/api/feature/rooms');
  await switchOn(rooms);
  site.next = () => new Promise(() => {});
  const asked = rooms.say({ ask: 'voice', ...QUESTION });
  await until(() => site.seen.length === 2);
  assert.equal((await ask('/api/forget', { at: city.port, headers: { ...session, cookie } })).status, 200);
  assert.equal((await asked).error, 'off');
  await rooms.closed;
  await until(() => site.gone === 1);
  const again = await to('/api/feature/rooms');
  await until(() => again.state());
  const { key, on, way, today, texts } = again.state();
  assert.deepEqual({ key, on, way, asked: today.asked, texts }, { key: null, on: false, way: 'off', asked: 0, texts: 0 });
  assert.equal((await again.say({ ask: 'voice', ...QUESTION })).error, 'off');
  assert.deepEqual((await filesIn(path.join(place, 'vault'))).filter(({ file }) => file.endsWith('.box')).map(({ file }) => file), []);
  assert.deepEqual(log, []);
});
test('another website, a stranger without our cookie, and a false name for this computer get no line at all', async (t) => {
  const { city, cookie, origin } = await town(t), address = `ws://127.0.0.1:${city.port}/api/feature/rooms`;
  for (const headers of [{ cookie, origin: 'https://evil.example' }, { cookie, origin: `http://localhost:${city.port}` }, { cookie, origin: 'null' }, { origin }, { cookie: 'internet_city=x', origin }, { cookie, origin, 'sec-fetch-site': 'cross-site' }])
    await assert.rejects(line(t, address, headers), /refused/, Object.keys(headers).join());
  const hello = (host) => `GET /api/feature/rooms HTTP/1.1\r\nHost: ${host}\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: ${SHAKE}\r\nCookie: ${cookie}\r\nOrigin: http://${host}\r\n\r\n`;
  assert.match(await raw(hello(`evil.example:${city.port}`), city.port), /^HTTP\/1\.1 403 /);
  (await line(t, address, { cookie, origin })).ws.close();
});
test('the file for another computer does not hold the key, and no key comes in with such a file', async (t) => {
  const { line: to } = await town(t), rooms = await to('/api/feature/rooms'), me = await to('/api/me');
  await switchOn(rooms);
  const { file } = await me.say({ do: 'takeAlong', password: 'three grey geese' });
  assert.ok(file.length > 100);
  const inside = await openWith('three grey geese', 'everything', file);
  assert.ok(inside.toString().includes('rooms/voice/'), 'the eyes work: the list of what has left goes along');
  assert.ok(!holdsKey(inside), 'whoever has the file and its password can spend the money of the visitor');
  // Somebody has put a key of their own into such a file: whoever brings it in would pay with it, or be read by its owner.
  const found = JSON.parse(inside.toString()), planted = { kind: 'pass', source: 'you', entries: [{ id: 'pass', kind: 'pass', source: 'you', at: 1, value: { to: 'claude', key: `sk-pretend-${'e'.repeat(30)}` } }] };
  const theirs = await closeWith('three grey geese', 'everything', Buffer.from(JSON.stringify({ ...found, boxes: [...found.boxes, JSON.stringify(planted)] })));
  assert.equal((await me.say({ do: 'bringIn', password: 'three grey geese' }, theirs)).error, undefined);
  await until(() => !rooms.state().key);
  assert.equal(rooms.state().key, null, 'neither the own key nor the planted one is there afterwards');
});
