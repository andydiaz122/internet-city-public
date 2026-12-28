import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bundleSource } from '../tools/bundle.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-test-'));
await bundleSource(`export { createPages } from './src/web/pages.js'; export { Matrix4, PerspectiveCamera, Scene, Vector2 } from 'three/webgpu';`, path.join(dir, 'a.mjs'), { platform: 'node' });
const { createPages, Matrix4, PerspectiveCamera, Scene } = await import(path.join(dir, 'a.mjs'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
globalThis.ImageBitmap ??= class {};

const nothing = () => {};
function windowOnTheStreet(more) {
  const camera = new PerspectiveCamera(47, 1.6), scene = new Scene();
  camera.position.set(0, 0, 30); // far enough that no live page starts, near enough for pictures
  const cutouts = [0, 1, 2].map(() => ({ element: { replaceChildren: nothing, append: nothing, style: {} }, place({ pageWidth }) { this.pageWidth = Math.round(pageWidth); }, opacity: 0, through: 0 }));
  const pages = createPages({ engine: { camera, cutouts, size: { width: 1600, height: 1000 }, canvas: { style: {}, focus: nothing }, stats: () => ({ msMean: 10 }) }, scene, ...more });
  const pane = pages.addPane({ kind: 'shop', matrix: new Matrix4(), width: 3, height: 2 });
  return { pages, pane, scene, camera, cutouts };
}
const drawn = (name, log = []) => ({ url: `https://${name}.example/`, title: name, picture: async () => { log.push(name); return { width: 4, height: 4 }; } });
const arrived = () => ({ element: { style: {}, remove: nothing }, ready: Promise.resolve(), info: { state: 'ready', url: '' }, onInfo: () => nothing, setActive: nothing, close: nothing }); // a page that is there at once
const settle = async (pages) => { for (let i = 0; i < 4; i++) { pages.update(0.3); await new Promise((ok) => setImmediate(ok)); } };

test('a guest hangs in the window for a while, then the usual page is back with the picture it had', async () => {
  const { pages, pane, scene } = windowOnTheStreet(), log = [];
  pages.setContent(pane, drawn('usual', log));
  await settle(pages);
  const usual = pane.content, picture = pane.picture;
  assert.equal(pane.still, 'ready');
  assert.ok(picture);
  pages.hang(pane, drawn('guest', log));
  await settle(pages);
  assert.equal(pane.content.title, 'guest');
  assert.ok(pane.picture);
  assert.notEqual(pane.picture, picture);
  pages.hang(pane, drawn('second guest', log));
  await settle(pages);
  assert.equal(pane.content.title, 'second guest');
  pages.hang(pane, null);
  assert.equal(pane.content, usual);
  assert.equal(pane.picture, picture);
  assert.equal(pane.mesh.material.map, picture);
  assert.equal(pane.usual, null);
  await settle(pages);
  assert.deepEqual(log, ['usual', 'guest', 'second guest'], 'the usual picture is not made twice');
  assert.equal(scene.children.length, 1, 'one sheet, whatever hung on it');
});

test('a paper of our own that has changed gets a new picture, without going dark in between', async () => {
  const { pages, pane, scene } = windowOnTheStreet(), log = [];
  let version = 0;
  pages.setContent(pane, { ...drawn('desk', log), version: () => version });
  await settle(pages);
  for (let i = 0; i < 20; i++) pages.update(0.1);
  const first = pane.picture, seen = pane.mesh.material.userData;
  assert.equal(seen.fade, 1);
  await settle(pages);
  assert.deepEqual(log, ['desk'], 'as long as nothing changes, once is enough');
  version = 7;
  pages.update(0.3);
  assert.equal(pane.picture, first, 'the old picture hangs there until the new one is made');
  assert.equal(pane.mesh.visible, true);
  for (let i = 0; i < 3; i++) await new Promise((ok) => setImmediate(ok));
  assert.notEqual(pane.picture, first);
  assert.equal(seen.fade, 1, 'nobody sees it change from an empty window');
  await settle(pages);
  assert.deepEqual(log, ['desk', 'desk']);
  assert.equal(pane.still, 'ready');
  assert.equal(scene.children.length, 1);
  await settle(pages);
  assert.equal(log.length, 2);
});

test('a window may be seen from nearer or further than others of its kind, and have pages of another width', async () => {
  const opened = [], view = () => ({ element: { style: {}, remove: nothing }, ready: Promise.resolve(), info: { state: 'ready', url: '' }, onInfo: () => nothing, setActive: nothing, close: nothing });
  const { pages, camera } = windowOnTheStreet({ open: (content) => { opened.push(content.title); return view(); } }), sizes = [], at = { kind: 'post', matrix: new Matrix4(), width: 3.4, height: 1.7 };
  const usual = pages.addPane(at), own = pages.addPane({ ...at, matrix: new Matrix4().makeTranslation(0, 3, 0), near: 2, far: 12, pageWidth: 900 });
  for (const [pane, title] of [[usual, 'usual'], [own, 'own']]) pages.setContent(pane, { url: `https://${title}.example/`, title, picture: async (...size) => { sizes.push([title, ...size]); return { width: 4, height: 4 }; } });
  await settle(pages);
  assert.deepEqual(sizes, [['usual', 560, 280]], 'from 30 m one of them is no use');
  camera.position.set(0, 0, 10);
  await settle(pages);
  assert.deepEqual(sizes[1], ['own', 900, 450]);
  camera.position.set(0, 3, 4);
  await settle(pages);
  assert.deepEqual(opened, ['usual'], 'four metres away the usual one runs, the other is still a picture');
  camera.position.set(0, 3, 1.5);
  await settle(pages);
  assert.deepEqual(opened, ['usual', 'own']);
});

test('a pane nobody has added is refused at once, with the way to make one', () => {
  const { pages } = windowOnTheStreet(), described = { kind: 'shop', matrix: new Matrix4(), width: 3, height: 2 };
  for (const put of [pages.setContent, pages.hang]) assert.throws(() => put(described, drawn('desk')), /pages\.addPane\(/);
  assert.equal(described.content, undefined);
  assert.throws(() => pages.setContent(undefined, drawn('desk')), /pages\.addPane\(/);
  const pane = pages.addPane(described);
  pages.setContent(pane, drawn('desk'));
  assert.equal(pane.content.title, 'desk');
});

test('a page of our own hears when somebody has stepped inside, not before', async (t) => {
  globalThis.window = { focus: nothing };
  t.after(() => { delete globalThis.window; });
  const view = { element: { style: {}, remove: nothing }, ready: Promise.resolve(), info: { state: 'ready', url: '' }, onInfo: () => nothing, setActive: nothing, close: nothing };
  const { pages, pane, camera } = windowOnTheStreet({ open: () => view });
  let entered = 0;
  pages.setContent(pane, { ...drawn('desk'), entered: () => { entered++; } });
  camera.position.set(0, 0, 4);
  await settle(pages);
  await pages.enter(pane);
  assert.equal(entered, 0, 'the camera is still on its way');
  pages.activate();
  assert.equal(entered, 1);
  pages.leave();
  await settle(pages);
  assert.equal(entered, 1);
});

test('hanging the usual page over a guest is the same as taking the guest down', async () => {
  const { pages, pane } = windowOnTheStreet();
  pages.setContent(pane, drawn('usual'));
  const usual = pane.content;
  pages.hang(pane, null);
  assert.equal(pane.content, usual);
  pages.hang(pane, drawn('guest'));
  pages.hang(pane, usual);
  assert.equal(pane.content, usual);
  assert.equal(pane.usual, null);
});

test('a picture that was still on its way when the guest came is asked for again', async () => {
  const { pages, pane, scene } = windowOnTheStreet();
  let come;
  pages.setContent(pane, { url: 'https://slow.example/', title: 'slow', picture: () => new Promise((ok) => { come = () => ok({ width: 4, height: 4 }); }) });
  pages.update(0.3);
  assert.equal(pane.still, 'asked');
  pages.hang(pane, drawn('guest'));
  const late = come;
  pages.hang(pane, null);
  await settle(pages);
  late(); come();
  await settle(pages);
  assert.equal(pane.still, 'ready');
  assert.equal(scene.children.length, 1);
});

test('a picture that failed for a passing reason is asked for again later, any other is not', async () => {
  const asked = {}, time = performance.now.bind(performance), passing = ['busy', 'slow', 'offline', 'unknown_host'], all = (n) => ({ ...Object.fromEntries(passing.map((code) => [code, n])), outside: 1 });
  let later = 0;
  performance.now = () => time() + later;
  globalThis.window = new EventTarget();
  try {
    const { pages } = windowOnTheStreet(), panes = [...passing, 'outside'].map((code) => {
      const pane = pages.addPane({ kind: 'shop', matrix: new Matrix4(), width: 3, height: 2 });
      pages.setContent(pane, { url: `https://${code}.example/`, title: code, picture: async () => { asked[code] = (asked[code] || 0) + 1; throw Object.assign(new Error('no'), { code }); } });
      return pane;
    });
    for (let i = 0; i < 4; i++) await settle(pages);
    assert.deepEqual(asked, all(1), 'not at once');
    for (let i = 0; i < 6; i++) { later += 200_000; await settle(pages); await settle(pages); }
    assert.deepEqual(asked, all(5), 'ever more rarely, but it does not give up');
    assert.ok(panes.every((pane) => pane.still === 'failed'));
    window.dispatchEvent(new Event('online'));
    await settle(pages); await settle(pages);
    assert.deepEqual(asked, all(6), 'at once when the computer finds its network again');
  } finally { performance.now = time; delete globalThis.window; }
});

test('the window of a house that is still rising is empty, but its picture is ready when the house stands', async () => {
  const { pages, pane } = windowOnTheStreet();
  pages.setContent(pane, drawn('new house'));
  pane.hidden = true;
  await settle(pages);
  assert.equal(pane.still, 'ready');
  assert.equal(pane.mesh.visible, false);
  assert.equal(pane.mesh.material.userData.fade, 0);
  pane.hidden = false;
  pages.update(0.1);
  assert.equal(pane.mesh.visible, true);
  assert.ok(pane.mesh.material.userData.fade > 0 && pane.mesh.material.userData.fade < 1, 'it fades in');
});

test('the page of a house that is still rising is loading already, but nobody sees it before the house stands', async () => {
  const opened = [], view = { element: { style: {}, remove: nothing }, ready: Promise.resolve(), info: { state: 'ready', url: '' }, onInfo: () => nothing, setActive: nothing, close: nothing };
  const { pages, pane, camera, cutouts } = windowOnTheStreet({ open: (content) => { opened.push(content.url); return view; } });
  camera.position.set(0, 0, 4);
  pages.setContent(pane, { url: 'https://new.example/', title: 'new' });
  pane.still = 'ready'; // its picture is not what this is about
  pane.hidden = true;
  await settle(pages);
  assert.deepEqual(opened, ['https://new.example/']);
  assert.equal(cutouts[1].opacity, 0);
  pane.hidden = false;
  await settle(pages);
  assert.equal(cutouts[1].opacity, 1);
  assert.equal(opened.length, 1);
});

test('a page and its picture change places at one line, and the sheet stays under the page: it carries the light the page is seen in', async () => {
  const view = { element: { style: {}, remove: nothing }, ready: Promise.resolve(), info: { state: 'ready', url: '' }, onInfo: () => nothing, setActive: nothing, close: nothing };
  const { pages, pane, camera, cutouts } = windowOnTheStreet({ open: () => view });
  pages.setContent(pane, drawn('usual'));
  await settle(pages);
  const seen = pane.mesh.material.userData;
  assert.deepEqual([pane.mesh.visible, seen.open], [true, 0]);
  camera.position.set(0, 0, 4);
  pages.update(0.3); pages.update(0.1);
  await new Promise((ok) => setImmediate(ok));
  pages.update(0.1);
  assert.ok(cutouts[1].opacity > 0 && cutouts[1].opacity < 1);
  assert.equal(seen.open, cutouts[1].opacity, 'as far as the page is there the sheet is blank, in the same frame');
  await settle(pages);
  assert.deepEqual([pane.mesh.visible, seen.open, cutouts[1].opacity], [true, 1, 1]);
  camera.position.set(0, 0, 30);
  for (let i = 0; i < 2; i++) pages.update(0.2);
  assert.ok(seen.open < 1 && seen.open === cutouts[1].opacity, 'the same way back');
  for (let i = 0; i < 4; i++) pages.update(0.2);
  assert.deepEqual([pane.mesh.visible, seen.open, seen.fade], [true, 0, 1]);
});

test('a page whose picture never came gets its sheet too', async () => {
  const { pages, pane, camera } = windowOnTheStreet({ open: () => arrived() });
  pages.setContent(pane, { url: 'https://shy.example/', title: 'shy', picture: async () => { throw Object.assign(new Error('no'), { code: 'outside' }); } });
  await settle(pages);
  assert.equal(pane.mesh.visible, false, 'an empty window, not an empty sheet');
  camera.position.set(0, 0, 4);
  await settle(pages); await settle(pages);
  assert.deepEqual([pane.mesh.visible, pane.mesh.material.userData.open], [true, 1]);
});

test('the glass gives way to whoever steps inside and closes behind him, neither at once', async (t) => {
  globalThis.window = { focus: nothing };
  t.after(() => { delete globalThis.window; });
  const { pages, pane, camera, cutouts: [, cutout] } = windowOnTheStreet({ open: () => arrived() }), seen = () => pane.mesh.material.userData.clear;
  pages.setContent(pane, drawn('usual'));
  camera.position.set(0, 0, 4);
  await settle(pages); await settle(pages);
  assert.deepEqual([cutout.opacity, cutout.clear, seen()], [1, 0, 0], 'in the street it hangs behind glass');
  await pages.enter(pane);
  pages.update(0.1);
  assert.ok(cutout.clear > 0 && cutout.clear < 1, String(cutout.clear));
  assert.equal(seen(), cutout.clear, 'the picture below the line comes out with it');
  for (let i = 0; i < 5; i++) pages.update(0.1);
  assert.equal(cutout.clear, 1);
  pages.activate();
  pages.leave();
  pages.update(0.1);
  assert.ok(cutout.clear > 0 && cutout.clear < 1, String(cutout.clear));
  for (let i = 0; i < 5; i++) pages.update(0.1);
  assert.equal(cutout.clear, 0);
});

test('a page that says "loading" for a while keeps its picture that long, but not from somebody who steps inside', async (t) => {
  const time = performance.now.bind(performance);
  let later = 0;
  performance.now = () => time() + later;
  t.after(() => { performance.now = time; });
  const { pages, pane, camera, cutouts: [, cutout] } = windowOnTheStreet({ open: () => arrived() });
  pages.setContent(pane, { ...drawn('slow world'), heavy: true });
  camera.position.set(0, 0, 4);
  await settle(pages); await settle(pages);
  assert.equal(cutout.opacity, 0);
  later = 11_000;
  await settle(pages);
  assert.equal(cutout.opacity, 1);
  pages.setContent(pane, { ...drawn('slow world'), heavy: true });
  await settle(pages); await settle(pages);
  assert.equal(cutout.opacity, 0);
  await pages.enter(pane);
  await settle(pages);
  assert.equal(cutout.opacity, 1);
});

test('a picture is given back when its window is far behind, and comes again with whoever does', async () => {
  const { pages, pane, camera } = windowOnTheStreet();
  let drawnTimes = 0, gone = 0;
  const usual = drawn('usual');
  pages.setContent(pane, { ...usual, waits: true, picture: (...size) => { drawnTimes++; return usual.picture(...size); } });
  camera.position.set(0, 0, 30);
  await settle(pages);
  pane.picture.addEventListener('dispose', () => { gone++; });
  camera.position.set(0, 0, 105);
  await settle(pages);
  assert.deepEqual([pane.still, gone, drawnTimes], ['ready', 0, 1], 'just out of sight is not far');
  camera.position.set(0, 0, 130);
  await settle(pages);
  assert.deepEqual([pane.still, pane.picture, pane.mesh.visible, gone], ['none', null, false, 1]);
  camera.position.set(0, 0, 30);
  await settle(pages); await settle(pages);
  assert.deepEqual([pane.still, pane.mesh.visible, drawnTimes], ['ready', true, 2]);
});

test('new usual content ends the visit of a guest', async () => {
  const { pages, pane, scene } = windowOnTheStreet();
  pages.setContent(pane, drawn('usual'));
  await settle(pages);
  pages.hang(pane, drawn('guest'));
  await settle(pages);
  pages.setContent(pane, drawn('new'));
  await settle(pages);
  assert.equal(pane.content.title, 'new');
  assert.equal(pane.usual, null);
  assert.equal(scene.children.length, 1);
});

/** Pretends to be a page: remembers what was done to it. */
function pretendPage(keeps, made) {
  return (content) => {
    const element = { style: {}, classList: { add: nothing }, remove() { this.gone = true; } };
    const page = { url: content.url, element, keeps, closed: false, active: false, resting: false, info: { state: 'ready', url: content.url }, ready: Promise.resolve(), onInfo: () => nothing, setActive(on) { page.active = on; }, rest(on) { page.resting = on; }, close() { page.closed = true; } };
    made.push(page);
    return page;
  };
}
function openStreet(keeps) {
  const made = [], camera = new PerspectiveCamera(47, 1.6), scene = new Scene(), speed = { msMean: 10 };
  camera.position.set(0, 0, 30);
  const cutouts = [0, 1, 2].map(() => ({ element: { append: nothing, style: {} }, place: nothing, opacity: 0, through: 0 }));
  globalThis.window ??= { focus: nothing };
  const pages = createPages({ engine: { camera, cutouts, size: { width: 1600, height: 1000 }, canvas: { style: {}, focus: nothing }, stats: () => speed }, scene, open: pretendPage(keeps, made) });
  const pane = (name, more) => { const p = pages.addPane({ kind: 'shop', matrix: new Matrix4(), width: 3, height: 2 }); pages.setContent(p, { ...drawn(name), ...more }); return p; };
  const visit = async (p) => { const run = await pages.enter(p); pages.activate(); return run; };
  return { pages, made, pane, visit, camera, speed };
}

test('in the app a page stays open when its visitor leaves, and is there again as it was', async () => {
  const { pages, made, pane, visit } = openStreet(true), feed = pane('feed'), other = pane('other');
  await visit(feed);
  assert.equal(made[0].active, true);
  made[0].info.url = 'https://feed.example/somewhere/else'; // the visitor has followed links in it
  pages.leave();
  await visit(other);
  assert.equal(made[0].closed, false);
  assert.equal(made[0].active, false);
  assert.equal(made[0].resting, true);
  pages.leave();
  const run = await visit(feed);
  assert.equal(made.length, 2, 'no new page was made');
  assert.equal(run.view, made[0]);
  assert.equal(made[0].resting, false);
  assert.equal(run.loaded, true);
});

test('a guest that stayed open is found by its address, and the usual page is not mistaken for it', async () => {
  const { pages, made, pane, visit } = openStreet(true), feed = pane('feed');
  await visit(feed);
  pages.leave();
  pages.hang(feed, drawn('post'));
  await visit(feed);
  pages.leave();
  pages.hang(feed, null);
  assert.equal((await visit(feed)).view, made[0]);
  pages.leave();
  pages.hang(feed, drawn('post'));
  assert.equal((await visit(feed)).view, made[1]);
  assert.equal(made.length, 2);
});

test('only the last few pages stay open, and none in a house that has gone', async () => {
  const { pages, made, pane, visit } = openStreet(true), all = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(pane);
  for (const p of all) { await visit(p); pages.leave(); }
  assert.deepEqual(made.map((p) => p.closed), [true, false, false, false, false, false, false], 'the last one still runs in its window');
  pages.setContent(all[3], null);
  assert.deepEqual(made.map((p) => p.closed), [true, false, false, true, false, false, false]);
});

test('in a browser tab, where nothing can silence a page, it is closed', async () => {
  const { pages, made, pane, visit } = openStreet(false), feed = pane('feed'), other = pane('other');
  await visit(feed);
  pages.leave();
  await visit(other);
  assert.equal(made[0].closed, true);
  assert.equal(made[0].element.gone, true);
});

test('a 3D world sleeps as soon as its visitor steps outside, and is as they left it when they come back', async () => {
  const { pages, made, pane, visit, camera } = openStreet(false), world = pane('world', { heavy: true });
  camera.position.set(0, 0, 4); // in front of the door
  await visit(world);
  await settle(pages);
  pages.leave();
  await settle(pages);
  assert.deepEqual([made[0].closed, made[0].resting], [false, true]);
  assert.equal(pages.running(world), null, 'it does not start again in its window while you stand there');
  assert.equal((await visit(world)).view, made[0]);
  assert.equal(made[0].resting, false);
  pages.leave();
  await settle(pages);
  camera.position.set(0, 0, 20);
  await settle(pages);
  assert.equal(made[0].closed, true, 'nobody hears it down the street');
  camera.position.set(0, 0, 4);
  await settle(pages);
  assert.equal(made.length, 2, 'the next time you come by it runs in its window');
});

test('a page that makes the walk stutter becomes a picture, and gets the whole chip when somebody uses it', async (t) => {
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  const { pages, made, pane, visit, camera, speed } = openStreet(false), late = pane('late');
  const pass = async (seconds) => { for (let i = 0; i < seconds / 0.3; i++) { now += 300; pages.update(0.3); await new Promise((ok) => setImmediate(ok)); } };
  camera.position.set(0, 0, 4);
  await pass(1);
  assert.equal(pages.crowded, true);
  speed.msMean = 40;
  await pass(3);
  assert.equal(made[0].closed, false, 'while it loads it may take its time');
  await pass(5);
  assert.equal(made[0].closed, true);
  assert.equal(pages.crowded, false);
  assert.equal(late.content.heavy, true);
  await pass(5);
  assert.equal(made.length, 1, 'it stays a picture');
  await visit(late);
  assert.equal(made.length, 2);
});

test('a page nobody knew to be heavy is found out while it is used', async () => {
  const { pages, pane, visit, speed } = openStreet(false), other = pane('other'), light = pane('light');
  await visit(light);
  await settle(pages);
  assert.ok(!light.content.heavy);
  speed.msMean = 40;
  for (let i = 0; i < 12; i++) pages.update(0.3);
  assert.equal(light.content.heavy, true);
  assert.ok(!other.content.heavy);
});

test('while somebody uses a streamed page no pictures are asked for: one private browser does both', async () => {
  const asked = [];
  globalThis.fetch = async (where) => { asked.push(decodeURIComponent(String(where))); return { ok: false, status: 502, json: async () => ({ error: { code: 'timeout', message: 'too late' } }) }; };
  const view = { element: { style: {}, remove: nothing }, ready: Promise.resolve(), info: { state: 'ready' }, onInfo: () => nothing, setActive: nothing, close: nothing, resize: nothing };
  const { pages, pane } = windowOnTheStreet({ open: () => view }), next = pages.addPane({ kind: 'shop', matrix: new Matrix4().makeTranslation(8, 0, 0), width: 3, height: 2 }), own = pages.addPane({ kind: 'shop', matrix: new Matrix4().makeTranslation(-8, 0, 0), width: 3, height: 2 });
  pages.setContent(pane, { url: 'https://streamed.example/', title: 'streamed', via: 'stream' });
  await pages.enter(pane);
  pages.setContent(next, { url: 'https://next.example/', title: 'next', via: 'live' });
  pages.setContent(own, drawn('own'));
  await settle(pages);
  assert.deepEqual(asked, []);
  assert.equal(own.still, 'ready', 'what the city draws itself takes nothing from anybody');
  pages.leave();
  await settle(pages);
  assert.ok(asked.some((q) => q.includes('next.example')), 'later it is');
});

test('the year below a post is printed on its picture and over the running page, and gives way when the page fills the window', async (t) => {
  const written = [], signs = [];
  const element = (name) => ({ name, style: {}, children: [], attributes: {}, setAttribute(key, value) { this.attributes[key] = value; }, append(...more) { this.children.push(...more); }, remove() { this.gone = true; } });
  globalThis.document = { createElementNS: (_, name) => element(name) };
  globalThis.OffscreenCanvas = class {
    constructor(width, height) { Object.assign(this, { width, height }); }
    getContext() { return { drawImage: (image) => written.push(image), scale: (k) => written.push(k), fillText: (...what) => written.push(what) }; }
  };
  globalThis.window = { focus: nothing };
  const answered = globalThis.fetch;
  t.after(() => { globalThis.fetch = answered; for (const name of ['document', 'OffscreenCanvas', 'createImageBitmap', 'window']) delete globalThis[name]; });
  const bitmap = { width: 1120, height: 1994 };
  globalThis.fetch = async () => new Response('picture', { headers: { 'x-content-height': '248' } });
  globalThis.createImageBitmap = async () => bitmap;

  let tell;
  const view = { element: element('div'), info: { state: 'ready' }, ready: Promise.resolve(), onInfo(fn) { tell = fn; return nothing; }, setActive: nothing, close: nothing };
  const { pages, camera, cutouts } = windowOnTheStreet({ open: () => view }), years = () => signs.slice(1).filter((sign) => !sign.gone);
  cutouts[2].element.append = (child) => signs.push(child);
  const pane = pages.addPane({ kind: 'post', matrix: new Matrix4(), width: 1.18, height: 2.1 });
  pages.setContent(pane, { url: 'https://post.example/', yearBelow: 2012 });
  for (let i = 0; i < 20 && pane.still !== 'ready'; i++) { pages.update(0.3); await new Promise((ok) => setTimeout(ok, 5)); }
  assert.deepEqual(written, [bitmap, 2, ['2012', 28, 969]], 'on the picture, which has two pixels for one of the page');
  assert.equal(pane.mesh.material.map.image.width, 1120);

  camera.position.set(0, 0, 3);
  await settle(pages);
  const [page, sign] = signs;
  assert.equal(page, view.element);
  assert.equal(sign.attributes.viewBox, '0 0 560 997');
  assert.deepEqual([sign.children[0].textContent, sign.children[0].attributes.x, sign.children[0].attributes.y, sign.children[0].attributes['font-size']], ['2012', 28, 969, 252], 'and in the same place over the page');
  await pages.enter(pane);
  pages.update(0.02);
  assert.deepEqual(years(), [sign], 'on the way there nothing changes');
  pages.activate();
  pages.update(0.02);
  assert.equal(cutouts[2].pageWidth, 452, 'as wide as it is on the screen from here');
  assert.deepEqual(years(), [], 'the lines of the post break elsewhere now, and nobody knows yet how tall it is');
  tell({ state: 'ready', tall: 300 });
  assert.equal(years().length, 1);
  assert.deepEqual([years()[0].attributes.viewBox, years()[0].children[0].attributes, years()[0].style.opacity], ['0 0 560 997', sign.children[0].attributes, 1], 'there is room: the same year in the same place');
  tell({ state: 'ready', tall: 640 }); // 793 of the 997 px that the sheet has on the picture
  assert.equal(years()[0].children[0].attributes['font-size'], (997 - 28 - (640 * 560 / 452 + 28)) / 0.676, 'less room: a smaller year');
  tell({ state: 'ready', tall: 753 });
  assert.deepEqual(years(), [], 'no room: no year');
  tell({ state: 'ready' });
  assert.deepEqual(years(), [], 'other news from the page change nothing');
  tell({ state: 'ready', tall: 300 });
  pages.fill(true);
  for (let i = 0; i < 40; i++) pages.update(0.05);
  tell({ state: 'ready', tall: 300 });
  assert.equal(years()[0]?.style.opacity, 0, 'a filled window has another shape than a sheet');
  tell({ state: 'ready', tall: 5000 });
  assert.deepEqual(years(), []);
  pages.leave();
  pages.update(0.02);
  assert.deepEqual([years().length, years()[0].children[0].attributes, years()[0].style.opacity], [1, sign.children[0].attributes, 1], 'back in the street it is as before');
  camera.position.set(0, 0, 30);
  for (let i = 0; i < 20; i++) pages.update(0.3);
  assert.deepEqual(years(), []);

  // Somebody comes running: the page is there before its picture, and only the picture tells how tall the post is.
  const next = pages.addPane({ kind: 'post', matrix: new Matrix4(), width: 1.18, height: 2.1 });
  let come;
  globalThis.fetch = () => new Promise((ok) => { come = () => ok(new Response('picture', { headers: { 'x-content-height': '248' } })); });
  pages.setContent(pane, null);
  camera.position.set(0, 0, 3);
  signs.length = 0;
  pages.setContent(next, { url: 'https://next.example/', yearBelow: 2006 });
  await settle(pages);
  assert.equal(signs.length, 1, 'only the page');
  come();
  for (let i = 0; i < 20 && next.still !== 'ready'; i++) { pages.update(0.3); await new Promise((ok) => setTimeout(ok, 5)); }
  assert.equal(signs[1].children[0].textContent, '2006', 'the year follows');
});

test('nobody gets into a page with Tab before they have stepped inside, and a page that takes the keyboard for itself becomes a picture', async (t) => {
  const inside = { name: 'its field' }, closed = [];
  const makeView = () => { const element = { style: {}, remove: nothing, contains: (e) => e === inside }; return { element, info: { state: 'ready' }, ready: Promise.resolve(), onInfo: () => nothing, setActive: nothing, close: () => closed.push(element) }; };
  globalThis.document = { activeElement: null };
  globalThis.window = { focus: nothing };
  t.after(() => { delete globalThis.document; delete globalThis.window; });
  const { pages, pane, camera } = windowOnTheStreet({ open: makeView });
  pages.setContent(pane, drawn('grabber'));
  camera.position.set(0, 0, 4);
  await settle(pages);
  const page = pages.running(pane).page;
  assert.equal(page.inert, true, 'it runs, but it is only looked at');
  await pages.enter(pane);
  assert.equal(page.inert, true, 'the camera is still on its way');
  pages.activate();
  assert.equal(page.inert, false);
  document.activeElement = inside;
  await settle(pages);
  assert.ok(pages.running(pane), 'the keyboard belongs to the page somebody is using');
  document.activeElement = null;
  pages.leave();
  assert.equal(page.inert, true);
  await settle(pages);
  assert.ok(pages.running(pane), 'a quiet page goes on running in its window');
  document.activeElement = inside;
  await settle(pages);
  document.activeElement = null;
  await settle(pages);
  assert.equal(pages.running(pane), null);
  assert.equal(closed.length, 1);
  await settle(pages);
  assert.equal(pages.running(pane), null, 'it does not start again by itself');
  await pages.enter(pane);
  assert.ok(pages.running(pane), 'but for somebody who wants it');
});
