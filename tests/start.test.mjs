// Building the city's page, opening the city, and closing it so that nothing stays behind.
import { after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildCity } from '../tools/build.mjs';
import { settle } from '../server/port.mjs';
import { ROOT } from '../tools/bundle.mjs';
import { ask, calls, city, cookie, freePort, home, open, port, quiet, root, sleep, talk, test, visit } from './smallCity.mjs';

// ---- the page and its bundle ----
test('builds the city small, with a map, and tells what is wrong with it', async () => {
  const outDir = path.join(home, 'built'), { file, bytes, ms } = await buildCity({ entry: path.join(root, 'src/main.js'), outDir });
  const code = await fs.readFile(file, 'utf8');
  assert.match(code, /hello from the small city/);
  assert.match(code, /\/\/# sourceMappingURL=city\.js\.map\s*$/);
  assert.doesNotMatch(code, /greeting =/);
  assert.equal(bytes, Buffer.byteLength(code));
  assert.ok(ms < 2000, `${ms} ms`);
  assert.equal(JSON.parse(await fs.readFile(`${file}.map`, 'utf8')).version, 3);
  assert.deepEqual((await fs.readdir(outDir)).sort(), ['city.js', 'city.js.map']);
  await fs.mkdir(path.join(home, 'beside/people/likeness'), { recursive: true });
  await Promise.all([['main.js', 'console.log("the page")'], ['people/likeness/worker.js', 'console.log("a script beside it")']].map(([name, text]) => fs.writeFile(path.join(home, 'beside', name), text)));
  await fs.writeFile(path.join(outDir, '.likeness.js.left-behind'), 'half a bu');
  await fs.utimes(path.join(outDir, '.likeness.js.left-behind'), new Date(), new Date(Date.now() - 120_000));
  assert.equal((await buildCity({ entry: path.join(home, 'beside/main.js'), outDir })).file, file);
  assert.match(await fs.readFile(path.join(outDir, 'likeness.js'), 'utf8'), /a script beside it/);
  assert.deepEqual((await fs.readdir(outDir)).sort(), ['city.js', 'city.js.map', 'likeness.js', 'likeness.js.map']);
  const src = path.join(home, 'beside'), town = path.join(home, 'built-town');
  await fs.mkdir(path.join(src, 'town'), { recursive: true });
  await fs.writeFile(path.join(src, 'town/main.js'), 'console.log("the town")');
  assert.equal((await buildCity({ name: 'town', half: 'town.js', entry: path.join(src, 'town/main.js'), beside: src, outDir: town })).file, path.join(town, 'town.js'));
  assert.match(await fs.readFile(path.join(town, 'town.js'), 'utf8'), /the town[\s\S]*sourceMappingURL=town\.js\.map\s*$/);
  assert.deepEqual((await fs.readdir(town)).sort(), ['likeness.js', 'likeness.js.map', 'town.js', 'town.js.map'], 'what works beside the page is found although the town begins one folder further in');
  await fs.writeFile(path.join(home, 'wrong.js'), 'import "./nowhere.js";\nconst a = ;');
  await assert.rejects(buildCity({ entry: path.join(home, 'wrong.js'), outDir }), (e) => e.name === 'BuildError' && /wrong\.js:2:11 {2}Unexpected ";"/.test(e.message));
  await assert.rejects(buildCity({ entry: path.join(home, 'none.js'), outDir }), /none\.js does not exist yet\./);
});
test('what a page asks for later is a file of its own, and what works beside a page stays one file', async () => {
  const src = path.join(home, 'later'), outDir = path.join(home, 'built-later'), read = (name) => fs.readFile(path.join(outDir, name), 'utf8');
  await fs.mkdir(path.join(src, 'people/likeness'), { recursive: true });
  await Promise.all([['main.js', 'import("./face.js").then(({ face }) => console.log(face));'], ['face.js', 'export const face = "somebody who comes later";'], ['people/likeness/worker.js', 'import("../../face.js").then(({ face }) => console.log(face));']].map(([name, text]) => fs.writeFile(path.join(src, name), text)));
  const { file, bytes } = await buildCity({ entry: path.join(src, 'main.js'), outDir }), names = (await fs.readdir(outDir)).sort(), later = names.find((name) => /^city-face-[A-Z0-9]{8}\.js$/.test(name));
  assert.deepEqual([file, bytes], [path.join(outDir, 'city.js'), Buffer.byteLength(await read('city.js'))]);
  assert.ok(later, `no face of its own: ${names}`);
  assert.deepEqual(names, [later, `${later}.map`, 'city.js', 'city.js.map', 'likeness.js', 'likeness.js.map']);
  assert.match(await read(later), /somebody who comes later/);
  assert.doesNotMatch(await read('city.js'), /somebody who comes later/);
  assert.ok((await read('city.js')).includes(`./${later}`), 'the page asks for a file that is not there');
  assert.match(await read('likeness.js'), /somebody who comes later/);
});
test('without a bundle the page says why, and with --dev a repaired file is enough', async () => {
  const entry = path.join(root, 'src/main.js'), good = await fs.readFile(entry, 'utf8'), said = [];
  await fs.writeFile(entry, 'import "./not-written-yet.js";');
  const plain = await open({ build: buildCity, log: (text) => said.push(text) }), dev = await open({ build: buildCity, dev: true });
  const bundle = async (at) => { assert.equal((await ask('/', { at, headers: { cookie: await visit(at) } })).status, 200); return (await ask('/dist/city.js', { at })).text; };
  try {
    for (const at of [plain.port, dev.port]) {
      const text = await bundle(at);
      assert.match(text, /The city could not be built\./);
      assert.match(text, /src\/main\.js:1:8 {2}Could not resolve \\"\.\/not-written-yet\.js\\"/);
      assert.doesNotMatch(text, /innerHTML/);
    }
    assert.match(said.join('\n'), /could not be built[\s\S]*not-written-yet/);
    await fs.writeFile(entry, good);
    await fs.utimes(entry, new Date(), new Date(Date.now() + 3_600_000)); // files can be dated ahead of the clock
    assert.match(await bundle(dev.port), /hello from the small city/);
    assert.match(await bundle(plain.port), /could not be built/);
    const first = (await ask('/dist/city.js', { at: dev.port })).headers.etag;
    await bundle(dev.port);
    assert.equal((await ask('/dist/city.js', { at: dev.port })).headers.etag, first, 'nothing changed, nothing is built');
    await fs.writeFile(path.join(root, 'src/new.js'), 'export default "a new file";');
    await fs.writeFile(entry, `import text from "./new.js"; console.log(text);`);
    assert.match(await bundle(dev.port), /a new file/);
  } finally { await fs.writeFile(entry, good); await Promise.all([plain.close(), dev.close()]); }
});
test('the town is built when somebody first goes there, never at the same time as the city, and says itself what is wrong with it', async () => {
  const entry = path.join(root, 'src/town/main.js'), good = await fs.readFile(entry, 'utf8'), begun = [], said = [];
  let now = 0, most = 0;
  const build = async (options) => { begun.push(options.name); most = Math.max(most, ++now); try { await sleep(30); return await buildCity(options); } finally { now--; } };
  const other = await open({ build, log: (text) => said.push(text) }), page = async (address) => (await ask(address, { at: other.port, headers: { cookie: other.cookie } })).text;
  try {
    await sleep(5);
    assert.deepEqual(begun, ['city'], 'whoever starts the city may never go to the town');
    const [town, city] = await Promise.all(['/dist/town.js', '/dist/city.js'].map(page));
    assert.match(town, /hello from the small town/);
    assert.match(city, /hello from the small city/);
    assert.deepEqual([begun, most], [['city', 'town'], 1], 'one after the other: the end of the first build ends the helper program of the second (buildOnce)');
  } finally { await other.close(); }
  await fs.writeFile(entry, 'import "./square-not-laid-yet.js";');
  const broken = await open({ build: buildCity, dev: true, log: (text) => said.push(text) }), at = broken.port, headers = { cookie: broken.cookie };
  try {
    assert.match((await ask('/dist/town.js', { at })).text, /The town could not be built\.[\s\S]*src\/town\/main\.js:1:8 {2}Could not resolve/);
    assert.match((await ask('/dist/city.js', { at })).text, /hello from the small city/, 'the city stands all the same');
    assert.match(said.join('\n'), /^The town could not be built/m);
    await fs.writeFile(entry, good);
    await fs.utimes(entry, new Date(), new Date(Date.now() + 7_200_000));
    assert.equal((await ask('/town', { at, headers })).status, 200);
    assert.match((await ask('/dist/town.js', { at })).text, /hello from the small town/);
    await fs.mkdir(path.join(root, 'sim/content'), { recursive: true });
    await fs.writeFile(path.join(root, 'sim/content/life.json'), '{ "said": "first" }');
    await fs.writeFile(entry, 'import life from "../../sim/content/life.json" with { type: "json" }; console.log(life.said);');
    await fs.utimes(entry, new Date(), new Date(Date.now() + 10_800_000));
    await ask('/town', { at, headers });
    assert.match((await ask('/dist/town.js', { at })).text, /first/, 'what people say comes along in the bundle');
    await fs.writeFile(path.join(root, 'sim/content/life.json'), '{ "said": "second" }');
    await fs.utimes(path.join(root, 'sim/content/life.json'), new Date(), new Date(Date.now() + 14_400_000));
    await ask('/town', { at, headers });
    assert.match((await ask('/dist/town.js', { at })).text, /second/, 'and is watched like everything else');
  } finally { await fs.writeFile(entry, good); await broken.close(); }
});
test('whatever stops the builder is said on the page, but not without end', async () => {
  const said = [], many = Array.from({ length: 25 }, (_, i) => `mistake ${i + 1}`);
  for (const [error, shown] of [[new Error('The disk is full.'), /"The disk is full\."\]/], [Object.assign(new Error('x'), { problems: many }), /"mistake 20","and 5 more"\]/]]) {
    const other = await open({ build: async () => { throw error; }, log: (text) => said.push(text) });
    try { assert.match((await ask('/dist/city.js', { at: other.port })).text, shown); } finally { await other.close(); }
  }
  assert.match(said.join('\n'), /The disk is full\.\n\s+at [\s\S]*mistake 25/);
});

test('half a bundle never stays behind', async () => {
  const outDir = path.join(home, 'halves'), entry = path.join(root, 'src/main.js'), minute = 60_000;
  await fs.mkdir(path.join(outDir, 'city.js.map'), { recursive: true }); // so the map cannot be put in its place
  for (const [name, age] of [['.city.js.left-by-a-city-that-was-killed', 2 * minute], ['.city.js.map.of-one-that-is-writing', 0]]) {
    await fs.writeFile(path.join(outDir, name), 'half a bu');
    await fs.utimes(path.join(outDir, name), new Date(), new Date(Date.now() - age));
  }
  await assert.rejects(buildCity({ entry, outDir }), { code: /^E/ });
  assert.deepEqual((await fs.readdir(outDir)).sort(), ['.city.js.map.of-one-that-is-writing', 'city.js.map']);
  await Promise.all(Array.from({ length: 4 }, () => buildCity({ entry, outDir: path.join(home, 'together') })));
  assert.deepEqual((await fs.readdir(path.join(home, 'together'))).sort(), ['city.js', 'city.js.map']);
  let written = 0;
  const other = await open({ build: async () => { await sleep(80); written++; return { file: entry }; } }), town = ask('/dist/town.js', { at: other.port }).catch(quiet);
  await sleep(10);
  await Promise.all([other.close(), town]);
  assert.equal(written, 2, 'closing waits until the builder has put its pen down, at whichever page');
});

// ---- opening and closing ----
test('pictures nobody uses any more are gone after the start', async () => {
  const cacheDir = path.join(home, 'cache'), images = path.join(cacheDir, 'images'), day = 86_400_000;
  await fs.mkdir(images, { recursive: true });
  for (const [name, days] of [['old', 8], ['young', 6]]) { await fs.writeFile(path.join(images, name), 'x'); await fs.utimes(path.join(images, name), new Date(), new Date(Date.now() - days * day)); }
  const other = await open({ cacheDir });
  try {
    for (let i = 0; i < 200 && (await fs.readdir(images)).length > 1; i++) await sleep(10);
    assert.deepEqual(await fs.readdir(images), ['young']);
  } finally { await other.close(); }
});
test('finds the city that is already open, and steps aside for strangers', async () => {
  const second = await open({ port });
  assert.deepEqual([second.already, second.url, second.entry, second.cookie], [true, city.url, null, null], 'the word of a city that writes nothing down stands only where it was started');
  await second.close();
  assert.equal((await ask('/', { headers: { cookie } })).status, 200, 'closing the second copy leaves the first alone');
  const free = await freePort(), twins = await Promise.all([open({ port: free }), open({ port: free })]);
  assert.deepEqual(twins.map((twin) => [twin.already, twin.port]).sort(), [[false, free], [true, free]], 'two that start in the same moment');
  await Promise.all(twins.map((twin) => twin.close()));
  const stranger = http.createServer((_request, response) => response.end('something else')), silent = net.createServer(quiet);
  for (const other of [stranger, silent]) {
    await new Promise((ok) => other.listen(0, other === silent ? '127.0.0.1' : '0.0.0.0', ok));
    const taken = other.address().port, moved = await open({ port: taken });
    assert.ok(!moved.already && moved.port !== taken, 'the next free port');
    assert.equal((await ask('/', { at: moved.port, headers: { cookie: await visit(moved.port) } })).status, 200);
    await moved.close();
    other.closeAllConnections?.();
    other.close();
  }
  const last = net.createServer((line) => line.on('error', quiet).end('no'));
  await new Promise((ok) => last.once('error', ok).listen(65535, '127.0.0.1', ok)); // whoever has it, it is taken now
  const around = await open({ port: 65535 });
  assert.ok(around.port > 0 && around.port < 65535, 'there is no port behind the last one');
  await around.close();
  last.close();
});
const HAS_SIX = Object.values(os.networkInterfaces()).flat().some(({ address }) => address === '::1');
test('nobody else can listen where "localhost" leads, and a port that somebody has there is not ours', { skip: !HAS_SIX && 'this computer has no [::1]' }, async () => {
  const heard = [], strangers = [], first = await open(), way = first.entry.slice(first.url.length);
  /** Somebody else tries to listen there. @returns {Promise<string>} "yes", or why not */
  const listensAt = (at) => new Promise((ok) => {
    const stranger = http.createServer((request, response) => { heard.push(request.url); response.end('a stranger'); });
    strangers.push(stranger);
    stranger.once('error', (error) => ok(error.code)).listen(at, '::1', () => ok('yes'));
  });
  try {
    assert.equal(await listensAt(first.port), 'EADDRINUSE');
    const answer = await new Promise((ok, fail) => http.get({ host: '::1', port: first.port, path: way, headers: { host: `localhost:${first.port}` }, agent: false }, (response) => ok(response.resume())).on('error', fail));
    assert.deepEqual([answer.statusCode, answer.headers['set-cookie'], answer.headers.server], [403, undefined, undefined], 'the word opens only the address that is printed');
    await first.close();
    assert.equal(await listensAt(first.port), 'yes', 'the port is free again at once');
    const moved = await open({ port: first.port });
    assert.ok(!moved.already && moved.port !== first.port, 'the next free port');
    assert.equal(await listensAt(moved.port), 'EADDRINUSE');
    assert.equal((await ask('/', { at: moved.port, headers: { cookie: await visit(moved.port) } })).status, 200);
    await assert.rejects(ask('/', { at: first.port }), { code: 'ECONNREFUSED' }, 'and half of the first one is not kept');
    const server = http.createServer(quiet), { listen } = server, drawn = [first.port, first.port, 0]; // the system gives us a port that is free at one of the two addresses only
    server.listen = (port, ...more) => listen.call(server, port || drawn.shift(), ...more);
    const { port: any } = await settle(server, 0);
    assert.deepEqual([any > 0 && any !== first.port, drawn], [true, []], 'any port means one that is free at both');
    await new Promise((ok) => server.close(ok));
    assert.deepEqual(heard, []);
  } finally { for (const one of strangers) { one.closeAllConnections(); one.close(() => {}); } }
});
test('a second start finds the word of the first, but not when somebody else sits at its port', async () => {
  const doorFolder = path.join(home, 'keys'), free = await freePort(), word = path.join(doorFolder, `door-${free}.word`);
  const twins = await Promise.all([open({ port: free, doorFolder }), open({ port: free, doorFolder })]), [first, second] = twins.sort((a, b) => a.already - b.already);
  assert.deepEqual([first.already, second.already, second.entry, second.cookie], [false, true, first.entry, first.cookie], 'also when both start in the same moment');
  await second.close();
  assert.equal(`${first.url}/?door=${(await fs.readFile(word, 'utf8')).split('\n')[0]}`, first.entry, 'the second copy takes nothing away');
  await first.close();
  await assert.rejects(fs.readFile(word), { code: 'ENOENT' });

  const secret = first.cookie.split('=')[1], heard = [], left = 'c'.repeat(32), wrong = `internet_city_${free}=${'d'.repeat(64)}`;
  await fs.writeFile(word, `${left}\n${secret}\n`, { mode: 0o600 }); // by a city that was killed
  const poser = http.createServer((request, response) => { heard.push(request.url, JSON.stringify(request.headers)); response.writeHead(303, { server: 'InternetCity', location: '/', 'set-cookie': `${wrong}; Path=/` }).end(); });
  await new Promise((ok) => poser.listen(free, '127.0.0.1', ok));
  try {
    const { already, entry, cookie: given } = await open({ port: free, doorFolder });
    assert.deepEqual([already, entry, given], [true, null, null]);
    assert.ok(heard.includes(`/?door=${left}`) && !heard.join().includes(secret), 'and it does not hear the secret');
  } finally { poser.closeAllConnections(); await new Promise((ok) => poser.close(ok)); }
  const stranger = await open({ port: free }); // a city that writes nothing down, or that of another account
  try { assert.equal((await open({ port: free, doorFolder })).entry, null); } finally { await stranger.close(); }
  const next = await open({ port: free, doorFolder });
  try {
    assert.deepEqual([(await ask(`/?door=${left}`, { at: free })).status, next.cookie], [403, first.cookie], 'what a crash has left behind opens nothing');
  } finally { await next.close(); }
});
test('closing ends every connection, every part, and frees the port', async () => {
  calls.length = 0;
  const timers = () => process.getActiveResourcesInfo().filter((kind) => kind === 'Timeout').length, before = timers();
  const other = await open(), own = await visit(other.port), people = await talk('/api/presence', other.port, own), agent = new http.Agent({ keepAlive: true });
  await ask('/api/shot?url=https://example.com', { at: other.port, headers: { cookie: own, 'sec-fetch-site': 'same-origin' } });
  await new Promise((ok) => http.get({ host: '127.0.0.1', port: other.port, path: '/assets/a.txt', agent }, (response) => response.resume().on('end', ok)));
  const unanswered = assert.rejects(ask('/api/feed/never', { at: other.port, headers: { cookie: own, 'sec-fetch-site': 'same-origin' } }));
  while (!calls.some(([what, source]) => what === 'feed' && source === 'never')) await sleep(5);
  const gone = new Promise((ok) => people.line.on('close', ok)), began = performance.now();
  await Promise.all([other.close(), other.close()]);
  await Promise.all([gone, unanswered]);
  assert.ok(performance.now() - began < 1500);
  assert.deepEqual(calls.filter(([what]) => what.endsWith('closed')).map(([what]) => what).sort(), ['browser closed', 'presence closed']);
  await assert.rejects(ask('/', { at: other.port }), { code: 'ECONNREFUSED' });
  agent.destroy();
  assert.ok(timers() <= before, 'no clock keeps the program alive, not even the time limit of the question nobody answered');
});

const programs = new Set();
after(() => { for (const program of programs) program.kill('SIGKILL'); }); // a test that gave up half way leaves them running
/** The real program, as "npm start" runs it. Resolves when it has said something. */
function run(words, env = {}) {
  const child = spawn(process.execPath, [path.join(ROOT, 'server/main.mjs'), ...words], { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  programs.add(child.once('close', () => programs.delete(child)));
  const said = { out: '', err: '' };
  child.stdout.on('data', (d) => { said.out += d; });
  child.stderr.on('data', (d) => { said.err += d; });
  const ended = new Promise((ok) => child.on('close', (code, signal) => ok({ code, signal, ...said })));
  const spoke = new Promise((ok) => { child.stdout.once('data', ok); child.once('close', ok); });
  return { child, said, ended, spoke };
}
/** What it prints first: the address with the word, and how to come back. */
const greeting = async ({ said, ended }, at) => {
  let isOver = false;
  ended.then(() => { isOver = true; });
  while (said.out.split('\n').length < 3 && !isOver) await sleep(20);
  const [, entry] = said.out.match(new RegExp(`^The city is open at (http://127\\.0\\.0\\.1:${at}/\\?door=[0-9a-f]{32})\n`)) || [];
  assert.ok(entry, said.out + said.err);
  return entry;
};
/** What a second start prints when it does not know the city at its port, or whatever else sits there. */
const STRANGER = (at) => `Port ${at} is taken by a program that says it is the city, but this start does not know it.\nIf you have started it yourself, open the address that was printed there. If not, do not open it, and start a city of your own at another port: npm start -- --port 4700\n`;
const childrenOf = (pid) => spawnSync('ps', ['-axo', 'pid=,ppid=,command=']).stdout.toString().split('\n').filter((line) => line.trim().split(/\s+/)[1] === String(pid));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };

test('the program says where the city is, and Ctrl+C ends it with everything it started', { timeout: 40_000 }, async () => {
  const free = await freePort();
  for (const signal of ['SIGINT', 'SIGTERM']) {
    const program = run(['--port', String(free)]), { child, said, ended } = program;
    try {
      const entry = await greeting(program, free);
      assert.equal(said.out, `The city is open at ${entry}\nTo come back in the same browser, http://127.0.0.1:${free} is enough until the city closes.\n`, said.err);
      const line = await talk('/api/presence', free, await visit(free, entry));
      const second = await run(['--port', String(free)]).ended;
      assert.deepEqual([second.code, second.out], [0, STRANGER(free)]);
      await ask('/dist/city.js', { at: free }); // is there once the city is built
      const helpers = childrenOf(child.pid).map((entry) => Number(entry.trim().split(/\s+/)[0]));
      const began = performance.now();
      child.kill(signal);
      if (signal === 'SIGINT') child.kill(signal); // npm passes it on although the terminal has already sent it
      const { code, signal: killed } = await ended;
      assert.deepEqual([code, killed], [0, null], said.err);
      assert.ok(performance.now() - began < 3000, `${Math.round(performance.now() - began)} ms`);
      line.line.destroy();
      await sleep(100);
      assert.deepEqual(helpers.filter(alive), [], 'nothing is left running');
    } finally { child.kill('SIGKILL'); }
  }
});
test('a second Ctrl+C right away changes nothing, a later one ends the wait', async () => {
  // Closing takes long here: the server says only after a while that it is closed.
  const slow = path.join(home, 'slow.mjs');
  await fs.writeFile(slow, 'import http from "node:http"; const { close } = http.Server.prototype; http.Server.prototype.close = function (done) { return close.call(this, () => setTimeout(done, Number(process.env.SLOW))); };');
  for (const [takes, pause, code] of [[600, 150, 0], [6000, 1000, 1]]) {
    const free = await freePort(), { child, ended, spoke } = run(['--port', String(free)], { NODE_OPTIONS: `--import=${pathToFileURL(slow)}`, SLOW: String(takes) });
    await spoke;
    await ask('/dist/city.js', { at: free }); // is there once the city is built
    const began = performance.now();
    child.kill('SIGINT');
    await sleep(pause);
    child.kill('SIGINT');
    assert.equal((await ended).code, code, `asked again after ${pause} ms`);
    assert.ok(performance.now() - began < 3000);
  }
});
test('--open shows the address in the browser without telling the list of processes, a second start finds it, and nonsense is explained', { timeout: 60_000 }, async () => {
  const bin = path.join(home, 'bin'), note = path.join(home, 'opened.txt'), words = path.join(home, 'words.txt'), free = await freePort(), at = ['--port', String(free)], onMac = process.platform === 'darwin';
  await fs.mkdir(bin);
  for (const name of ['open', 'xdg-open', 'osascript']) await fs.writeFile(path.join(bin, name), `#!/bin/sh\necho "${name} $@" > "${words}"\ncat > "${note}.new"\nmv "${note}.new" "${note}"\n`, { mode: 0o755 });
  // A vault, and the keys beside it, in a folder of the test's own: this is the only way to see what the whole program writes down.
  const env = { PATH: `${bin}:${process.env.PATH}`, XDG_CONFIG_HOME: path.join(home, 'xdg'), APPDATA: path.join(home, 'xdg') }, kept = ['--vault', path.join(home, 'a vault')], keys = path.join(home, 'xdg/internet-city-public');
  const shown = async () => {
    let input = null;
    for (let i = 0; i < 200 && input === null; i++) { await sleep(20); input = await fs.readFile(note, 'utf8').catch(() => null); }
    const [program, ...more] = (await fs.readFile(words, 'utf8')).trim().split(' ');
    await fs.rm(note);
    return onMac ? [program, more.join(' '), input] : [program, more.join(' ')];
  };
  const stop = ({ child, ended }) => { child.kill('SIGKILL'); return ended; }; // or each would first finish building its page
  const inBrowser = (entry) => (onMac ? ['osascript', '-', `open location "${entry}"\n`] : ['xdg-open', entry]);
  const first = run([...at, ...kept, '--open'], env);
  let own = '';
  try {
    const entry = await greeting(first, free);
    assert.match(first.said.out, new RegExp(`\nTo come back in the same browser, http://127\\.0\\.0\\.1:${free} is enough, also after the city was started again\\. Open it only while the city is running: at other times another program may be waiting there\\.\n$`));
    assert.deepEqual(await shown(), inBrowser(entry));
    own = await visit(free, entry);
    const second = await run([...at, ...kept, '--open'], env).ended;
    assert.deepEqual([second.code, second.out], [0, `The city is already open at ${entry}\n`], second.err);
    assert.deepEqual(await shown(), inBrowser(entry));
    first.child.kill('SIGTERM');
    const files = async () => (await fs.readdir(keys)).filter((name) => name.startsWith('door'));
    for (let i = 0; i < 200 && (await files()).length > 1; i++) await sleep(20);
    assert.deepEqual(await files(), ['door.cookie'], 'the word goes with the city');
  } finally { await stop(first); }
  const again = run([...at, ...kept, '--open', '--no-open'], env);
  try {
    await greeting(again, free);
    assert.equal((await ask('/', { at: free, headers: { cookie: own } })).status, 200, 'the same browser is let in after the next start');
  } finally { await stop(again); }
  const shut = run([...at, '--vault', path.join(home, 'another vault')], { ...env, XDG_CONFIG_HOME: path.join(home, 'outside.txt'), APPDATA: path.join(home, 'outside.txt') });
  try {
    await greeting(shut, free);
    assert.match(shut.said.out, /is enough until the city closes\.\n$/, 'nothing could be written down, so nothing else is promised');
  } finally { await stop(shut); }
  await fs.rm(keys, { recursive: true });
  for (const vault of ['none', 'demo']) {
    const passing = run([...at, '--vault', vault], env);
    try { await greeting(passing, free); } finally { await stop(passing); }
  }
  await assert.rejects(fs.stat(keys), { code: 'ENOENT' }, 'a city that keeps nothing writes nothing down');
  const poser = http.createServer((_request, response) => response.writeHead(303, { server: 'InternetCity', location: '/', 'set-cookie': `internet_city_${free}=${'d'.repeat(64)}` }).end());
  await new Promise((ok) => poser.listen(free, '127.0.0.1', ok));
  try {
    for (const vault of [kept, ['--vault', 'none']]) { const { code, out, err } = await run([...at, ...vault, '--open'], env).ended; assert.deepEqual([code, out], [0, STRANGER(free)], err); }
  } finally { poser.closeAllConnections(); poser.close(); }
  await sleep(100);
  await assert.rejects(fs.stat(note), { code: 'ENOENT' }, '--no-open wins, without either word no browser opens, and nobody is led to a stranger');
  for (const words of [['--port', 'x'], ['--port', '80'], ['--port', '70000'], ['--what']]) { const { code, out, err } = await run(words).ended; assert.deepEqual([code, out], [2, '']); assert.match(err, /port|Usage/i); assert.doesNotMatch(err, /\n\s+at /); }
});
