// The parts of the city in features/: how they get into the page, and that one that breaks stays alone with it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT, bundleSource, featureList } from '../tools/bundle.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-test-'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
await bundleSource(`export { startFeatures, giftsOf } from './src/app/features.js';`, path.join(dir, 'a.mjs'), { platform: 'node' });
const { startFeatures, giftsOf } = await import(path.join(dir, 'a.mjs'));

/** Something console.warn would have said. */
async function warnings(run) {
  const said = [], { warn } = console;
  console.warn = (text) => said.push(text);
  try { return [await run(), said]; } finally { console.warn = warn; }
}

test('every part that is finished gets into the page, and one that is not is named and left out', async () => {
  const root = path.join(dir, 'root'), write = (name, file, text) => { const to = path.join(root, 'features', name); fs.mkdirSync(to, { recursive: true }); fs.writeFileSync(path.join(to, file), text); };
  write('good', 'page.js', "import { Group } from 'three/webgpu'; import { sum } from './sums.js'; import css from './own.css'; export async function create(city) { return { sum: sum(1, 2), css, name: city.name, Group }; }");
  write('good', 'sums.js', 'export const sum = (a, b) => a + b;');
  write('good', 'own.css', '.a { color: red }');
  write('half', 'page.js', 'export function create() { return {');
  write('wishful', 'page.js', "import { nothing } from './there.js'; export const create = () => nothing;");
  write('wishful', 'there.js', 'export const something = 1;');
  write('lonely', 'page.js', "import './gone.js'; export const create = () => ({});");
  write('nameless', 'page.js', 'export const start = () => ({});');
  write('quiet', 'server.mjs', 'export const create = () => ({});');
  const [text, said] = await warnings(() => featureList(root));
  assert.deepEqual(said.map((line) => line.split(':')[0]).sort(), ['skipped feature half', 'skipped feature lonely', 'skipped feature nameless', 'skipped feature wishful']);
  assert.match(said.find((line) => line.includes('wishful')), /page\.js:1 .*nothing/, 'it says what is wrong and where');
  const file = path.join(dir, 'list.mjs');
  await bundleSource(text, file, { platform: 'node' });
  const { default: list } = await import(file);
  assert.deepEqual(list.map(({ name }) => name), ['good']);
  const made = await list[0].create({ name: 'good' });
  assert.deepEqual([made.sum, made.css.trim(), made.name], [3, '.a { color: red }', 'good']);
});

test('the finished city does not tell where it was built, and so not by whom', async () => {
  const { outputFiles } = await bundleSource("import recipes from 'virtual:recipes'; import parts from 'virtual:features'; export { recipes, parts };", path.join(ROOT, 'dist/city.js'), { sourcemap: true, minify: true, write: false });
  const [map, code] = outputFiles.map(({ text }) => text), { sources, sourcesContent } = JSON.parse(map);
  assert.ok(sources.includes('city-index:virtual:features') && sourcesContent.some((text) => text.includes('./features/vault/page.js')), 'the list of the parts is in there');
  for (const text of [code, map]) for (const home of [ROOT, os.homedir()]) assert.ok(!text.includes(home), home);
});

/** The examples in docs/FEATURES.md are what people copy, so they have to work. */
const example = (first) => [...fs.readFileSync(new URL('../docs/FEATURES.md', import.meta.url), 'utf8').matchAll(/```js\n([\s\S]*?)```/g)].map((m) => m[1]).find((text) => text.startsWith(first));
test('the part described in the handbook runs: its page, its address and its line at home', async () => {
  const root = path.join(dir, 'handbook'), folder = path.join(root, 'features', 'example');
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'page.js'), example('export async function create(city)'));
  const [text, said] = await warnings(() => featureList(root)), file = path.join(dir, 'handbook.mjs');
  assert.deepEqual(said, []);
  await bundleSource(text, file, { platform: 'node' });
  const { default: [{ create }] } = await import(file), did = [], drawn = [], inner = {}, kit = new Proxy({}, { get: (_, what) => (...given) => { drawn.push([what, ...given]); return what; } });
  let sheet = null;
  const city = {
    panes: { registry: 'the board' }, sheet: (o) => (sheet = { ...o, content: 'the paper', redraw: () => did.push('drawn again') }), home: (line) => did.push(line.text),
    pages: { setContent: (...o) => did.push(o.join(' < ')) }, things: { add: (thing) => ({ thing }) },
    travel: { inner: (place, open) => { inner[place] = open; }, show: (thing, content, { walk }) => ({ ok: true, thing, content, walk }), follow: (to) => did.push(to) },
  };
  assert.deepEqual(await create(city), {});
  assert.deepEqual(did, ['the board < the paper', 'The desk']);
  assert.equal(inner.registry('elsewhere', { walk: false }), null);
  assert.deepEqual([inner.registry('desk', { walk: true }).content, inner.registry('desk', { walk: true }).walk], ['the paper', true]);
  sheet.draw(kit);
  drawn.find(([what]) => what === 'link')[2]();
  assert.equal(did.at(-1), 'drawn again');
  drawn.length = 0;
  sheet.draw(kit);
  assert.deepEqual(drawn[0], ['p', 'Asked 1 times.']);
});
test('the server half described in the handbook runs', async () => {
  const file = path.join(dir, 'handbook-server.mjs');
  fs.writeFileSync(file, example('export function create({'));
  const { create } = await import(file), asked = [], part = create({ fetchJson: async (url) => { asked.push(url); return { sun: true }; } });
  assert.deepEqual(await part.answers.weather(new URLSearchParams({ q: 'New York' })), { json: { sun: true } });
  assert.match(asked[0], /q=New%20York$/);
  const heard = [];
  part.attach({ onMessage(fn) { fn('hello'); }, send: (text) => heard.push(text) }, new URLSearchParams());
  assert.deepEqual(heard, ['hello']);
  part.close();
});

test('a city without parts is a city', async () => {
  const [text, said] = await warnings(() => featureList(path.join(dir, 'nowhere')));
  assert.match(text, /export default \[\]/);
  assert.deepEqual(said, []);
});

const give = (name) => ({ name });
test('parts start side by side, get what is theirs, and what they give back is taken in', async () => {
  const order = [], joined = [];
  const slow = { name: 'slow', async create({ name }) { order.push(`${name} begins`); await new Promise((ok) => setTimeout(ok, 30)); order.push('slow ends'); return { still: ['a house'] }; } };
  const quick = { name: 'quick', create({ name }) { order.push(`${name} begins`); return { group: 'a cat' }; } };
  const silent = { name: 'silent', create: () => undefined };
  const running = await startFeatures([slow, quick, silent], { give, join: (part, name) => joined.push([name, part]) });
  assert.deepEqual(order, ['slow begins', 'quick begins', 'slow ends']);
  assert.deepEqual(joined.sort(), [['quick', { group: 'a cat' }], ['silent', {}], ['slow', { still: ['a house'] }]]);
  assert.deepEqual(running.names.sort(), ['quick', 'silent', 'slow']);
});

test('one that breaks at the start is missing, one that breaks later is no longer asked, and the others go on', async () => {
  const warned = [], calls = { good: 0, tired: 0 };
  const list = [
    { name: 'broken', create() { throw new Error('no such thing'); } },
    { name: 'refused', create: async () => { throw new Error('not today'); } },
    { name: 'tired', create: () => ({ update() { calls.tired++; throw new Error('too much'); } }) },
    { name: 'good', create: () => ({ update(dt, t, real) { calls.good++; calls.last = [dt, t, real]; } }) },
  ];
  const running = await startFeatures(list, { give, join: () => {}, warn: (text) => warned.push(text) });
  for (let i = 0; i < 3; i++) running.update(0.1, i, 0.2);
  assert.deepEqual(calls, { good: 3, tired: 1, last: [0.1, 2, 0.2] });
  assert.deepEqual(running.names, ['good']);
  assert.deepEqual(warned.map((text) => /"(\w+)"/.exec(text)[1]), ['broken', 'refused', 'tired']);
  assert.match(warned[0], /no such thing/);
});

test('nobody waits for a part that takes its time, but it is let in when it is there', async () => {
  let come;
  const joined = [], late = { name: 'late', create: () => new Promise((ok) => { come = ok; }) };
  const running = await startFeatures([late], { give, join: (_, name) => joined.push(name), patience: 20 });
  assert.deepEqual([running.names, joined], [[], []]);
  let updates = 0;
  come({ update: () => { updates++; } });
  await new Promise((ok) => setImmediate(ok));
  running.update(0.1, 1, 0.1);
  assert.deepEqual([running.names, joined, updates], [['late'], ['late'], 1]);
});

test('for tests a few parts can be chosen by name, or none', async () => {
  const list = ['one', 'two', 'three'].map((name) => ({ name, create: () => ({}) })), names = async (only) => (await startFeatures(list, { only, give, join: () => {} })).names;
  assert.deepEqual(await names(null), ['one', 'two', 'three']);
  assert.deepEqual(await names('two,one'), ['one', 'two']);
  assert.deepEqual(await names(''), []);
  assert.deepEqual(await names('none'), []);
});

test('each part asks its own server half and reads its own data', () => {
  const asked = [], web = { data: (...a) => asked.push(['data', ...a]), part: (...a) => asked.push(['part', ...a]), socket: (...a) => asked.push(['socket', ...a]) };
  const goals = giftsOf({ me: 'the vault' }, web)('goals');
  goals.data('careers.json'); goals.ask('steps', { of: 'nurse' }, { limit: 5 }); goals.talk({ id: 'a b' }); goals.talk();
  assert.deepEqual(asked, [['data', 'goals', 'careers.json'], ['part', 'goals', 'steps', { of: 'nurse' }, { limit: 5 }], ['socket', '/api/feature/goals?id=a+b'], ['socket', '/api/feature/goals?']]);
  assert.deepEqual([goals.me, goals.name], ['the vault', 'goals']);
});
