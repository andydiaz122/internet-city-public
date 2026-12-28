// A very small city in a folder of its own, on a pretend internet, and the tools to knock at its doors: for the tests of the server.
import runner, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import { randomBytes } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { start } from '../server/main.mjs';
import { PAGES } from '../server/page.mjs';
import { pretendInternet } from './pretendInternet.mjs';

/** Something that waits forever should fail under its own name. */
export const test = (name, ...more) => { const work = more.pop(); return runner(name, { timeout: 10_000, ...more[0] }, work); };
export const quiet = () => {}, sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
export const until = async (is) => { for (let i = 0; i < 150; i++) { if (is()) return; await sleep(20); } throw new Error(`never came true: ${is}`); };

// ---- the city ----
export const home = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'small-city-'))), root = path.join(home, 'city');
export const SONG = Buffer.from(Array.from({ length: 700_000 }, (_, i) => (i * 7 + (i >> 8)) % 256));
export const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const files = {
  'city/src/index.html': '<!doctype html><title>Small city</title><div id="arrival"></div><script type="module" src="/dist/city.js"></script>',
  'city/src/main.js': 'const greeting = "hello from the small city"; console.log(greeting);', 'city/dist/city.js': '"built before"', 'city/dist/city.js.map': '{}',
  'city/src/town/index.html': '<!doctype html><title>Small town</title><div id="arrival"></div><script type="module" src="/dist/town.js"></script>',
  'city/features/rooms/index.html': '<!doctype html><title>Small rooms</title><div id="arrival"></div><script type="module" src="/dist/rooms.js"></script>',
  'city/src/town/main.js': 'const greeting = "hello from the small town"; console.log(greeting);', 'city/dist/town.js': '"built before, too"', 'city/dist/town.js.map': '{}',
  'city/assets/a.txt': 'an asset', 'city/assets/empty.bin': '', 'city/assets/sound/song.mp3': SONG, 'city/assets/model.glb': 'glTF', 'city/assets/page.html': '<script>1</script>', 'city/assets/odd name é.txt': 'odd', 'city/assets/100%.txt': 'percent',
  'city/assets/.secret': 'SECRET', 'city/assets/.hidden/x.txt': 'SECRET', 'city/package.json': '{ "name": "SECRET" }', 'city/server/main.mjs': 'SECRET', 'city/.cache/sites/x.json': 'SECRET', 'outside.txt': 'SECRET',
  'city/features/pond/server.mjs': `
    export async function create(ctx) {
      const say = globalThis.pondSays ??= [];
      say.push('opened');
      return {
        answers: {
          frogs: async (query) => ({ json: { frogs: 3, asked: Object.fromEntries(query), folder: ctx.folder, cacheDir: ctx.cacheDir } }),
          picture: async () => ({ body: Buffer.from('a frog'), headers: { 'content-type': 'image/png' } }),
          sleeps: () => new Promise(() => {}),
          nothing: async () => {},
          croaks: async () => { throw Object.assign(new Error('The frogs are asleep.'), { code: 'asleep', status: 503 }); },
          keeps: async () => { (await ctx.vault()).put({ kind: 'note', source: 'walking', id: 'pond', value: 'a frog' }); return { json: { id: (await ctx.identity()).at('club:1').id } }; },
        },
        patience: { sleeps: 60 },
        attach(ws, query) { ws.onMessage((text) => ws.send(\`\${query.get('who')} said \${text}\`)); },
        async close() { say.push('closed'); (await ctx.vault().catch(() => null))?.put({ kind: 'note', source: 'walking', id: 'late', value: 'written while closing' }); },
      };
    }`,
  'city/features/pond/data/frogs.json': '["green"]', 'city/features/pond/secret.txt': 'SECRET', 'city/features/pond/data/.hidden.json': 'SECRET', 'city/features/dry/server.mjs': 'export const = ;', 'city/features/quiet/server.mjs': 'export const create = () => ({});', 'city/features/Not a part/server.mjs': '',
  'empty.mjs': '', 'broken.mjs': 'export const = ;', 'fails.mjs': 'throw new Error("cannot start");', 'shot.jpg': JPEG,
};
for (const [name, content] of Object.entries(files)) { await fs.mkdir(path.dirname(path.join(home, name)), { recursive: true }); await fs.writeFile(path.join(home, name), content); }
await fs.symlink('../../outside.txt', path.join(root, 'assets/way-out.txt'));
await fs.symlink('..', path.join(root, 'assets/up'));
await fs.symlink('a.txt', path.join(root, 'assets/same.txt'));
after(() => fs.rm(home, { recursive: true, force: true }));

export const module = (name) => pathToFileURL(path.join(home, name));
const part = (object) => ({ file: module('empty.mjs'), make: () => object, sorry: 'not used' });
/** What the parts below were asked to do, and how many probes they had to do at the same moment. */
export const calls = [], probes = { now: 0, most: 0 };
/** What the other parts of the server would do, in a few lines. */
export const PARTS = () => ({
  browser: part({
    async shot(o) { calls.push(['shot', o]); return { file: path.join(home, 'shot.jpg'), contentHeight: 4321, title: 'x' }; },
    async probe() {
      probes.most = Math.max(probes.most, ++probes.now);
      await sleep(20);
      probes.now--;
      return { ok: true, title: 'probed' };
    },
    attach(ws, o) { ws.onMessage((text) => calls.push(['handed over', text.length])); ws.send(JSON.stringify(o)); },
    async close() { calls.push(['browser closed']); },
  }),
  feeds: part({
    async feed(source, params) {
      calls.push(['feed', source]);
      if (source === 'never') await new Promise(quiet);
      if (source === 'slow') await sleep(40);
      if (source === 'nothing') throw Object.assign(new Error('There is no feed called nothing.'), { code: 'not_found' });
      return { posts: [{ source, params }] };
    },
    async post(url) { throw Object.assign(new Error('news.example.net answered with 500.'), { code: 'refused', status: 500, url }); },
    async profile(of) { throw new TypeError(`of.secret is not a function ${of}`); },
  }),
  images: part({ async get(url) { return url.endsWith('.html') ? { type: 'text/html', body: Buffer.from('<script>') } : { type: 'image/jpeg', body: JPEG }; } }),
  archive: part({ async copy(url, year) { return { url: `https://web.archive.org/web/${year}0101000000if_/${url}`, date: `${year}-01-01`, year }; } }),
  vault: part({ attach(ws) { ws.send('the vault'); }, async erase() { calls.push(['vault erased']); } }),
  presence: part({ attach(ws) { ws.onMessage((text) => { calls.push(['heard', text.length]); if (text.length < 100) ws.send(`you said ${text}`); }); }, close() { calls.push(['presence closed']); } }),
});
export const waiting = Array.from({ length: 14 }, (_, i) => String.fromCharCode(97 + i));
export const web = await pretendInternet({
  'site/': { body: '<title>A site</title>' },
  ...Object.fromEntries(waiting.map((n) => [`wait${n}/`, { wait: 60, body: `<title>${n}</title>` }])),
  ...Object.fromEntries(waiting.map((n) => [`shut${n}/`, { headers: { 'content-type': 'text/html', 'x-frame-options': 'DENY' } }])),
});
after(() => web.close());

/** The address of every page there is. What holds for one holds for all of them, so the tests of the door go through this list. */
export const FRONTS = Object.keys(PAGES);
/** "/" and "/?skip", as they are written for the city, at the front of another page. Any other address stays as it is. */
export const at = (front, address) => address.replace(/^\/(?=$|\?)/, front);
const builtBefore = async ({ outDir, name }) => ({ file: path.join(outDir, `${name}.js`) });
const opened = [], entries = new Map(); // port -> the address with the word in it, of the city that was opened there last
after(() => Promise.all(opened.map((one) => one.close()))); // also those that a failed test has left open, or the run would never end
/** Opens one more city on the same small folder. */
export async function open(more = {}) {
  const one = await start({ port: 0, root, policy: web.policy, plans: PARTS, build: builtBefore, log: quiet, ...more });
  if (!one.already) { opened.push(one); entries.set(one.port, one.entry); }
  return one;
}
export const city = await open(), { port } = city;

// ---- who knocks ----
/** @returns {Promise<{status:number, headers:object, body:Buffer, text:string}>} the path goes out exactly as it is written here */
export function ask(address, { method = 'GET', headers = {}, at = port } = {}) {
  return new Promise((ok, fail) => {
    const request = http.request({ host: '127.0.0.1', port: at, path: address, method, agent: false, headers: { host: `127.0.0.1:${at}`, ...headers } }, (response) => {
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk)).on('error', fail).on('end', () => { const body = Buffer.concat(chunks); ok({ status: response.statusCode, headers: response.headers, body, text: body.toString() }); });
    });
    request.on('error', fail).end();
  });
}
/** Sends bytes as they are and gives everything that comes back until the line is closed. */
export const raw = (text, at = port) => new Promise((ok, fail) => {
  const line = net.connect(at, '127.0.0.1', () => line.write(text));
  let got = '';
  line.setTimeout(4000, () => { line.destroy(); fail(new Error(`no end after: ${got.slice(0, 200)}`)); });
  line.on('data', (data) => { got += data.toString('latin1'); }).on('close', () => ok(got)).on('error', fail);
});
/** Comes in as a visitor does, by the address with the word, and gives the session it got, as "name=secret". */
export const visit = async (at = port, entry = entries.get(at)) => (await ask(entry.slice(entry.indexOf('/?')), { at })).headers['set-cookie'][0].split(';')[0];
export const cookie = await visit(), session = { cookie, 'sec-fetch-site': 'same-origin' };
/** Asks as our own page would. */
export const api = (address, headers = {}) => ask(address, { headers: { ...session, ...headers } });

export const KEY = randomBytes(16).toString('base64');
/** A websocket as our own page would open it. @returns {Promise<{line:net.Socket, next:()=>Promise<{op:number, data:Buffer}>}>} */
export async function talk(address, at = port, own = cookie) {
  const line = net.connect(at, '127.0.0.1');
  line.on('error', quiet).write(`GET ${address} HTTP/1.1\r\nHost: 127.0.0.1:${at}\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: ${KEY}\r\nCookie: ${own}\r\nOrigin: http://127.0.0.1:${at}\r\n\r\n`);
  let got = Buffer.alloc(0);
  const more = () => new Promise((ok, fail) => { const t = setTimeout(() => fail(new Error('silence')), 3000); line.once('data', (d) => { clearTimeout(t); got = Buffer.concat([got, d]); ok(); }); line.once('close', () => { clearTimeout(t); fail(new Error('closed')); }); });
  while (!got.includes('\r\n\r\n')) await more();
  assert.match(got.toString('latin1'), /^HTTP\/1\.1 101 /);
  got = got.subarray(got.indexOf('\r\n\r\n') + 4);
  return {
    line,
    async next() {
      while (got.length < 2 || got.length < 2 + (got[1] & 127)) await more();
      const data = got.subarray(2, 2 + (got[1] & 127)), op = got[0] & 15;
      got = got.subarray(2 + data.length);
      return { op, data };
    },
  };
}
export const freePort = () => new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port: free } = s.address(); s.close(() => ok(free)); }); });
