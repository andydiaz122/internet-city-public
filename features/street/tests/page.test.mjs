// The part as the city meets it, with a city made of cardboard: what it puts up, what the keys do, and that a house gets its lot.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { looseMe } from '../../../src/app/me/loose.js';
import { bundleSource } from '../../../tools/bundle.mjs';
import { inventedShelves } from './invented.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'street-page-'));
after(() => fs.rmSync(dir, { recursive: true, force: true }));
const soon = globalThis.setTimeout; // the page looks after its shelves again hours later; the test does not wait for that
globalThis.setTimeout = (fn, ms, ...more) => { const timer = soon(fn, ms, ...more); if (ms > 2000) timer.unref(); return timer; };
const nothing = () => {}, context = () => new Proxy({ measureText: (t) => ({ width: String(t).length * 16 }), createRadialGradient: () => ({ addColorStop: nothing }), createLinearGradient: () => ({ addColorStop: nothing }) }, { get: (o, k) => o[k] ?? nothing, set: (o, k, v) => { o[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: context }) };
globalThis.Image ??= class { set src(url) { this.url = url; queueMicrotask(() => this.onerror?.()); } };
await bundleSource(`export { create } from './features/street/page.js'; export { LOTS } from './src/world/plan.js'; export { createWays } from './src/world/ways.js'; export { MeshStandardNodeMaterial, Scene, Vector3 } from 'three/webgpu';`, path.join(dir, 'a.mjs'), { platform: 'node' });
const { LOTS, MeshStandardNodeMaterial, Scene, Vector3, create } = await import(path.join(dir, 'a.mjs'));

const { shelves } = JSON.parse(fs.readFileSync(new URL('../data/shelves.json', import.meta.url), 'utf8')), invented = inventedShelves(shelves, Date.now()), full = { shelves: shelves.map((s, i) => ({ id: s.id, topic: s.topic, makers: s.makers, items: invented[i].items })), waiting: 0 };
const more = (name) => ({ what: 'more', of: 'subject', name });
/** The kit of a sheet, which gives back words instead of paper. */
const kit = new Proxy({}, { get: (_, name) => (...args) => ({ name, args, text: args.flat(9).map((a) => (a?.text ?? (typeof a === 'string' ? a : ''))).join('') }) });
const linksIn = (x, found = []) => { if (Array.isArray(x)) x.forEach((y) => linksIn(y, found)); else if (x?.name) { if (x.name === 'link') found.push({ text: x.args[0], to: x.args[1] }); linksIn(x.args, found); } return found; };

async function build({ rules = ['space', 'history', 'projects'], ask = async () => full, calm = false } = {}) {
  const me = await looseMe({ rule: rules.map(more) }), did = [], added = [], boxes = new Set(), scene = new Scene(), sheets = [], things = new Set(), inner = new Map();
  await me.load('rule');
  const material = new MeshStandardNodeMaterial(), city = {
    me, did, scene, sheets, inner, ask, calm: () => calm, walker: { position: new Vector3(0, 0, 0), speed: 0 },
    things: { add: (o) => { const thing = { ...o }; things.add(thing); return thing; }, remove: (t) => things.delete(t), all: things },
    travel: { follow: (url) => did.push(['follow', url]), show: (door, content, o) => did.push(['show', content]), door: (name) => name, inner: (place, open) => inner.set(place, open) },
    ui: { tell: (words) => did.push(['tell', words]), card: (c) => did.push(['card', Boolean(c)]), pages: (name, list) => added.push(...list) },
    ways: { add: (box) => { boxes.add(box); return () => boxes.delete(box); }, boxes }, lots: { show: (id, on) => did.push(['lot', id, on]) }, materials: { get: () => material, define: () => material, anisotropy: 1 }, engine: { replay: { add: nothing, drop: nothing }, anisotropy: 1 },
    home: (line) => { city.line = line; }, sheet(o) { const s = { o, content: o.title, card: o.title, redrawn: 0, open: false, redraw() { s.redrawn++; } }; sheets.push(s); return s; }, added,
  };
  const part = await create(city);
  const settle = async (seconds = 0) => { for (let i = 0; i < 40; i++) await new Promise((ok) => setImmediate(ok)); for (let t = 0; t < seconds; t += 0.05) part.update(0.05, t, 0.05); await new Promise((ok) => setImmediate(ok)); };
  for (let i = 0; i < 2000 && /on their way/.test([...things][0].about().line); i++) await new Promise((ok) => setTimeout(ok, 5)); // on a busy computer choosing takes longer
  await settle(6);
  const thing = (i) => [...things][i], draw = (title) => { const s = sheets.find((x) => x.o.title === title); return s.o.draw(kit); };
  return { city, part, me, settle, thing, things, boxes, draw, posters: () => part.group.children.filter((m) => m.visible).length };
}

test('four columns with eleven posters and a notice, and four stalls; everything has a place in the ways', async () => {
  const { part, things, boxes, posters, city } = await build();
  assert.equal(things.size, 16);
  assert.equal(posters(), 16);
  assert.equal(boxes.size, 4 * 2 + 4);
  assert.equal(part.still.length, 1);
  assert.deepEqual(city.did.filter(([what]) => what === 'lot').map(([, id, on]) => [id, on]).sort(), ['com-right-06', 'localhost-left-04', 'localhost-right-03', 'org-left-07'].map((id) => [id, false]));
  for (const id of ['com-right-06', 'localhost-left-04', 'localhost-right-03', 'org-left-07']) assert.ok(LOTS.find((lot) => lot.id === id).empty, id);
});

test('the line at the bottom: what it is and whose, and the three keys', async () => {
  const { thing } = await build(), about = thing(0).about();
  assert.equal(about.verb, 'Open');
  assert.deepEqual(about.links.map((l) => l.text), ['Why is this here?', 'Less of this', 'Keep it']);
  assert.ok(about.title.length <= 90 && about.line.length <= 60 && /\.example$/.test(about.line));
});

test('E goes in, 1 lays the card out, 2 replaces the poster and says so, 3 keeps it', async () => {
  const { city, thing, settle, me, draw } = await build(), t = thing(0), title = t.about().title;
  await new Promise((ok) => setTimeout(ok, 1250));
  t.use();
  assert.match(city.did.at(-1)[1], /^https:\/\/.*\.example\//);
  t.act('why');
  assert.deepEqual(city.did.at(-1), ['card', true]);
  assert.match(draw('Why is this here?').map((x) => x.text).join(' '), /You asked for|By lot/);
  t.act('keep');
  assert.match(city.did.at(-1)[1], /^Kept\./);
  assert.equal(t.about().links[2].text, 'Do not keep it');
  t.act('less');
  assert.match(city.did.at(-1)[1], /^Nothing from .+ will hang here again\.$/);
  assert.notEqual(t.about().title, title);
  const count = me.all('rule').length; t.act('less');
  assert.equal(me.all('rule').length, count, 'the second press hits nothing');
  await settle(2);
});

test('the old sheet goes at once, and the new one comes down after it', async () => {
  const { thing, part } = await build(), mesh = part.group.children[0], height = () => (mesh.visible ? mesh.matrix.elements[5] : 0);
  await new Promise((ok) => setTimeout(ok, 1250));
  assert.ok(height() > 0.99);
  thing(0).act('less'); part.update(0.2, 0, 0.2);
  assert.ok(height() < 0.6);
  for (let i = 0; i < 4; i++) part.update(0.1, 0, 0.1);
  for (let i = 0; i < 10; i++) part.update(0.1, 0, 0.1);
  assert.ok(height() > 0.99);
});

test('for visitors who want little movement a sheet is simply another one', async () => {
  const { thing, part } = await build({ calm: true }), mesh = part.group.children[0];
  await new Promise((ok) => setTimeout(ok, 1250));
  thing(0).act('less');
  const seen = new Set(); for (let i = 0; i < 30; i++) { part.update(0.02, 0, 0.02); if (mesh.visible) seen.add(mesh.matrix.elements[5].toFixed(2)); }
  assert.deepEqual([...seen], ['1.00']);
});

test('a house rises on a lot: the stall packs up with everything, and comes back when the lot is empty again', async () => {
  const { things, boxes, posters, settle, city, me, draw } = await build(), lot = LOTS.find((l) => l.id === 'com-right-06'), before = city.scene.children.length;
  const { stand } = [...things].filter((t) => t.name === 'a market stall')[1], stays = () => me.all('signal').filter((e) => e.value.what === 'stayed').length;
  lot.spec = { host: 'a.example' }; await settle(1);
  assert.deepEqual([things.size, posters(), boxes.size, city.scene.children.length], [15, 15, 11, before - 1]);
  assert.match(JSON.stringify(draw('Your streets')), /Market stall, \.com, packed up while a house stands there/);
  city.walker.position.copy(stand()); await settle(6); city.walker.position.set(0, 0, 0); await settle(0.2);
  assert.equal(stays(), 0, 'nobody reads what is not there');
  lot.spec = null; await settle(1);
  assert.deepEqual([things.size, posters(), boxes.size, city.scene.children.length], [16, 16, 12, before]);
  city.walker.position.copy(stand()); await settle(6); city.walker.position.set(0, 0, 0); await settle(0.2);
  assert.equal(stays(), 1, 'and now it counts');
});

test('without a line: empty places that say so, no error, and the numbers do nothing', async () => {
  const { thing, posters, city } = await build({ ask: async () => { throw new Error('no line'); } }), about = thing(0).about(), said = city.did.length;
  assert.equal(posters(), 1, 'only the notice');
  assert.deepEqual([about.line, about.links], ['The shelves cannot be reached at the moment', []]);
  for (const what of ['why', 'less', 'keep', 'more', 'fewer', 'unask']) thing(0).act(what);
  assert.equal(city.did.length, said);
  thing(0).use();
  assert.deepEqual(city.did.at(-1), ['follow', 'internet://home/streets'], 'E leads to where one can change it');
});

test('the notice asks for subjects until there are some, and then it is printed anew', async () => {
  const { me, part, settle } = await build({ rules: [] }), sheet = part.group.children.at(-1), height = () => sheet.matrix.elements[5];
  assert.equal(sheet.name, 'poster timeline-2');
  me.put('rule', more('space'), { source: 'you' }); part.update(0.2, 0, 0.2);
  assert.ok(height() < 0.9, 'the old one goes');
  await settle(2);
  assert.ok(height() > 0.99);
  me.put('rule', more('history'), { source: 'you' }); part.update(0.2, 0, 0.2);
  assert.ok(height() > 0.99, 'and the next subject changes nothing on it');
});

test('the notice says what all of this is, and E leads to the page where it can be changed', async () => {
  const { city, things } = await build(), notice = [...things].find((x) => x.name.startsWith('the notice'));
  assert.deepEqual([notice.about().verb, notice.about().address], ['Choose', 'internet://home/streets']);
  notice.use();
  assert.deepEqual(city.did.at(-1), ['follow', 'internet://home/streets']);
});

test('one sheet is printed for each picture of the city, and one whose picture never comes is printed without it', async () => {
  const Real = globalThis.Image;
  globalThis.Image = class { set src(url) { this.url = url; } };
  try {
    const { part, thing } = await build({ calm: true, ask: async () => ({ ...full, shelves: full.shelves.map((s) => ({ ...s, items: s.items.map((i) => ({ ...i, image: 'https://slow.example/1.jpg' })) })) }) }), shown = () => part.group.children.filter((m) => m.visible).length;
    await new Promise((ok) => setTimeout(ok, 1250));
    assert.equal(shown(), 16, 'printed after two and a half seconds without their pictures');
    for (let i = 0; i < 4; i++) thing(i).act('less');
    part.update(0.01, 0, 0.01);
    assert.equal(shown(), 12);
    part.update(2.6, 0, 2.6); assert.equal(shown(), 13);
    part.update(0.01, 0, 0.01); assert.equal(shown(), 14);
  } finally { globalThis.Image = Real; }
});

test('standing before a poster for more than four seconds is written down, rushing past is not', async () => {
  const { city, part, me, thing } = await build(), { stand } = [...city.things.all][0];
  const wait = (seconds) => { for (let t = 0; t < seconds; t += 0.1) part.update(0.1, t, 0.1); }, stays = () => me.all('signal').filter((e) => e.value.what === 'stayed').length;
  city.walker.position.copy(stand()); city.walker.speed = 3; wait(6); city.walker.position.set(0, 0, 0); wait(0.2);
  assert.equal(stays(), 0);
  city.walker.position.copy(stand()); city.walker.speed = 0; wait(3); city.walker.position.set(0, 0, 0); wait(0.2);
  assert.equal(stays(), 0);
  city.walker.position.copy(stand()); wait(6); city.walker.position.set(0, 0, 0); wait(0.2);
  assert.equal(stays(), 1);
  assert.ok(thing(0));
});

test('internet://home/streets: subjects to choose, reasons for what hangs, rules to take back', async () => {
  const { city, draw, me } = await build({ rules: [] });
  assert.equal(city.inner.get('home')('elsewhere', {}), null);
  city.inner.get('home')('streets', { walk: true });
  assert.deepEqual(city.did.at(-1), ['show', 'Your streets']);
  assert.equal(city.line.note, 'Choose three subjects.');
  assert.ok(city.added.some((p) => p.address === 'internet://home/streets'));
  const link = (text) => linksIn(draw('Your streets')).find((l) => l.text === text);
  assert.ok(!link('medicine') && !link('general'));
  for (const name of ['space', 'history', 'projects', 'law', 'art']) link(name).to();
  assert.equal(me.all('rule').length, 5);
  assert.ok(!link('music'), 'five are the most');
  const text = JSON.stringify(draw('Your streets'));
  assert.match(text, /Column, The Timeline/); assert.match(text, /Market stall/);
  link('take away').to();
  assert.equal(me.all('rule').length, 4);
  assert.ok(link('music'));
});

test('the card says who could have noticed something: only whoever keeps the picture of a poster', async () => {
  const card = async (image) => { const { thing, draw } = await build({ calm: true, ask: async () => ({ ...full, shelves: full.shelves.map((s) => ({ ...s, items: s.items.map((i) => ({ ...i, image })) })) }) }); thing(0).act('why'); return JSON.stringify(draw('Why is this here?')); };
  assert.match(await card('https://pictures.example/1.jpg'), /Its picture was fetched by itself/);
  assert.doesNotMatch(await card(undefined), /picture/);
});

test('the card: less, never, more, and it says what it has done', async () => {
  const { thing, draw, me, city } = await build();
  await new Promise((ok) => setTimeout(ok, 1250));
  const t = [...city.things.all].find((x) => { x.act('why'); return /By lot/.test(JSON.stringify(draw('Why is this here?'))) && linksIn(draw('Why is this here?')).some((l) => /^More about/.test(l.text)); }), link = (start) => linksIn(draw('Why is this here?')).find((l) => l.text.startsWith(start));
  link('More about').to();
  assert.match(JSON.stringify(draw('Why is this here?')), /You ask for .+ now\./);
  link('Nothing about').to();
  assert.ok(me.all('rule').some((e) => e.value.what === 'less' && e.value.until));
  assert.ok(t && thing(0));
});

test('a window like that of a phone gets a list and no table', async () => {
  const { draw } = await build(), names = (x, found = new Set()) => { if (Array.isArray(x)) x.forEach((y) => names(y, found)); else if (x?.name) { found.add(x.name); names(x.args, found); } return found; };
  assert.ok(names(draw('Your streets')).has('table'));
  globalThis.innerWidth = 390;
  try { const seen = names(draw('Your streets')); assert.ok(!seen.has('table') && seen.has('list')); assert.match(JSON.stringify(draw('Your streets')), /Column, The Timeline\. You asked for/); } finally { delete globalThis.innerWidth; }
});
