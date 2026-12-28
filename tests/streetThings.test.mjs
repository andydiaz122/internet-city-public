// What lives and hangs in the street: wires, pigeons, the cases that show where somebody has been, boards before open pages, and what is parked.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bundleSource } from '../tools/bundle.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-test-'));
await bundleSource(`export * from './src/world/wires/net.js'; export { createWires } from './src/world/wires.js'; export { createFlocks, GROUNDS } from './src/world/pigeons/flock.js'; export { createPigeons } from './src/world/pigeons.js'; export { createBoards } from './src/world/boards.js';
  export { createHistory, whenOf } from './src/app/history.js'; export { drawFront } from './src/app/history/front.js'; export { layWeb } from './src/world/web.js'; export { createWays } from './src/world/ways.js'; export * from './src/world/plan.js'; export { PLACES } from './src/world/placement.js';
  export { LINKED } from './src/web/linked.js'; export { random } from './src/geometry/random.js'; export { doorOf as doorAt } from './src/world/shopfronts/layout.js'; export { lookOf } from './src/world/shopfronts/trades.js'; export { Matrix4, MeshBasicMaterial, Vector2, Vector3, Vector4 } from 'three/webgpu';`, path.join(dir, 'a.mjs'), { platform: 'node' });
const { createNet, lineOf, crestOf, SAG, MOST, createWires, createFlocks, GROUNDS, createPigeons, createBoards, createHistory, whenOf, drawFront, layWeb, createWays, LOTS, PLACES, ARMS, SQUARE, LINKED, lotOf, totalHeight, random, doorAt, lookOf, Matrix4, MeshBasicMaterial, Vector2, Vector3, Vector4 } = await import(path.join(dir, 'a.mjs'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

const LONG = { van: 5.6, car: 4.5, trike: 2.6, scooter: 2 }, WIDE = { van: 1.9, car: 1.81, trike: 0.9, scooter: 0.7 };
const size = { tree: [1.5, 1.2], panel: [1.4, 0.42], bench: [1.8, 0.68], lamp: [0.5, 0.5], planter: [2.4, 0.6], bikes: [3.3, 1.55] };
const newWays = () => createWays(PLACES.filter((p) => p.kind !== 'barrier').map((p) => ({ matrix: p.matrix, w: WIDE[p.model] || (size[p.kind] || [0.6, 0.6])[0], d: LONG[p.model] || (size[p.kind] || [0.6, 0.6])[1] })));
const doors = LOTS.filter((l) => l.spec?.site).map((lot) => ({ lot, site: lot.spec.site, at: lot.matrix.clone().multiply(new Matrix4().makeTranslation(doorAt(lot.spec, lookOf(lot.spec)), 0, 0)), door: { width: 1.1 } }));
const web = layWeb(doors, createWays([]));
/** Metres from a spot on the ground to the nearest of all lines, seen by somebody standing at `matrix` with this width and depth. */
function toLines(matrix, w, d) {
  const back = matrix.clone().invert(), q = new Vector3();
  return Math.min(...web.flatMap(({ points }) => points.slice(1).flatMap((p, i) => Array.from({ length: 9 }, (_, k) => { q.lerpVectors(points[i], p, k / 8).setY(matrix.elements[13]).applyMatrix4(back); return Math.hypot(Math.max(0, Math.abs(q.x) - w / 2), Math.max(0, Math.abs(q.z) - d / 2)); }))));
}
/** Surfaces without a renderer; `said` is what has been written on the slates. */
function surfaces() {
  const made = new Map(), said = [], pencil = new Proxy({}, { get: (_, key) => (key === 'measureText' ? (text) => ({ width: text.length * 20 }) : key === 'fillText' ? (text) => said.push(text) : () => {}), set: () => true });
  const extra = { wire: () => ({ packets: Array.from({ length: 4 }, () => ({ value: new Vector2(-1, 0) })) }), slate: () => ({ map: { image: { getContext: () => pencil } } }), pigeon: () => ({ poses: Array.from({ length: 26 * 8 }, () => new Vector4()), coats: Array.from({ length: 26 }, () => new Vector4()) }) };
  const get = (name) => { if (!made.has(name)) made.set(name, Object.assign(new MeshBasicMaterial(), { name, userData: extra[name]?.() || {} })); return made.get(name); };
  return { get, names: () => [], said };
}

// ---- wires ----
const pairs = LINKED.pairs.map((pair) => pair.map(lotOf)), another = [lotOf('youtube'), lotOf('wikipedia')];
const above = (lot, p) => { const q = p.clone().applyMatrix4(lot.matrix.clone().invert()); return Math.abs(q.x) < lot.width / 2 && q.z < 0 && q.z > -lot.spec.depth; };

test('every link between two sites hangs as a wire from the one roof to the other, and through no house', () => {
  const { wires } = createNet().hang(pairs);
  assert.ok(pairs.length >= 29);
  assert.equal(wires.size, pairs.length);
  for (const wire of wires.values()) {
    assert.equal(wire.path[0].lot, wire.from); assert.equal(wire.path.at(-1).lot, wire.to);
    const { points, spans } = lineOf(wire);
    spans.forEach(({ from, to }, i) => {
      const span = points.slice(from, to + 1), tied = [wire.path[i].lot, wire.path[i + 1].lot], [a, b] = [span[0], span.at(-1)], drop = Math.max(...span.map((p, k) => a.y + ((b.y - a.y) * k) / (span.length - 1) - p.y)) / a.distanceTo(b);
      assert.ok(drop > SAG * 0.9 && drop <= SAG * 1.001, `${wire.key} sags ${(drop * 100).toFixed(1)} %`);
      for (const p of span) for (const lot of LOTS) if (lot.spec && above(lot, p)) assert.ok(p.y > (tied.includes(lot) ? SQUARE.paving + totalHeight(lot.spec) + 0.5 : crestOf(lot.spec)), `${wire.key} hangs in ${lot.id}`);
    });
  }
});

test('no two wires share an insulator, and there are never more spans than there is room for', () => {
  const houses = LOTS.filter((l) => l.spec), all = houses.flatMap((a, i) => houses.slice(i + 1).map((b) => [a, b])).filter((_, i) => i % 7 === 0), { wires } = createNet().hang([...pairs, ...all]), taken = new Map();
  assert.ok([...wires.values()].reduce((n, w) => n + w.path.length - 1, 0) <= MOST);
  assert.ok(wires.size > pairs.length);
  for (const wire of wires.values()) for (const { pole, kind, lane } of wire.ends) { const key = `${pole.lot.id} ${kind} ${lane}`; assert.ok((taken.get(key) ?? wire) === wire, key); taken.set(key, wire); }
});

test('an unchanged list changes nothing, and a new link leaves all other wires where they are', () => {
  const net = createNet(), before = new Map(net.hang(pairs).wires);
  assert.equal(net.hang([...pairs].reverse()), null);
  const { wires } = net.hang([...pairs, another]);
  assert.equal(wires.size, pairs.length + 1);
  for (const [key, wire] of before) assert.equal(wires.get(key), wire);
  assert.equal(net.hang(pairs).wires.size, pairs.length);
});

test('a new wire is pulled across in the time it is given, and comes down when its link is gone', () => {
  const wires = createWires({ materials: surfaces() });
  wires.set(pairs); wires.update(0.1);
  const mesh = wires.group.children[0], count = () => mesh.geometry.attributes.position.count, first = count(), end = new Vector3().setFromMatrixPosition(another[1].matrix), tip = () => { const p = mesh.geometry.attributes.position; return Math.hypot(p.getX(p.count - 1) - end.x, p.getZ(p.count - 1) - end.z); };
  wires.set([...pairs, another], { seconds: 2 });
  assert.ok(count() > first);
  wires.update(0.5); const early = tip(); wires.update(0.5); const half = tip(); wires.update(1.1);
  assert.ok(early > half && half > 15, `${early.toFixed(1)} m, then ${half.toFixed(1)} m from its house`);
  assert.ok(tip() < another[1].width, 'and then it has arrived');
  wires.set(pairs, { seconds: 2 });
  for (let i = 0; i < 12; i++) wires.update(0.1);
  assert.equal(count(), first);
});

// ---- pigeons ----
const somebody = (z, speed) => ({ position: new Vector3(0.4, 0.15, z), speed, riding: false });

test('pigeons stay on their ground until somebody walks in; then both flocks are up, once round the square and down elsewhere', () => {
  for (const seed of ['a', 'b', 'c']) {
    const { birds, flocks, update } = createFlocks(random(seed)), post = new Vector3().setFromMatrixPosition(PLACES.find((p) => p.kind === 'fingerpost').matrix), on = (flock) => flock.birds.every((b) => Math.hypot(b.x - flock.ground[0], b.z - flock.ground[1]) < flock.ground[2] + 1);
    for (let i = 0; i < 900; i++) assert.equal(update(1 / 60, somebody(13.6, 0)).length, 0, 'nobody is near enough to fly from');
    assert.ok(flocks.every(on));
    const home = flocks.map((f) => f.ground);
    let ups = 0, began = 0, seconds = 0, z = 13.6;
    const last = birds.map((b) => new Vector3(b.x, b.y, b.z));
    while (seconds < 18) {
      seconds += 1 / 60; z = Math.max(9, z - 1.4 / 60);
      const off = update(1 / 60, somebody(z, z > 9 ? 1.4 : 0));
      if (off.length && !ups) began = seconds;
      ups += off.length;
      birds.forEach((b, i) => {
        const far = last[i].distanceTo(b);
        assert.ok(far < 0.4, `a bird jumps ${far.toFixed(2)} m`);
        assert.ok(b.y >= SQUARE.paving - 1e-6);
        if (b.y > 0.5 && b.y < 4) assert.ok(Math.hypot(b.x - post.x, b.z - post.z) > 1, 'through the signpost');
        last[i].copy(b);
      });
    }
    assert.ok(began < 1.5, `up after ${began.toFixed(1)} s`);
    assert.equal(ups, 2, 'each flock is reported once');
    assert.ok(birds.every((b) => b.doing !== 'fly') && flocks.every(on));
    flocks.forEach((f, i) => { assert.notEqual(f.ground, home[i]); assert.ok(GROUNDS.includes(f.ground)); });
    assert.notEqual(flocks[0].ground, flocks[1].ground);
  }
});

test('the sound of wings is asked for once for a flock', () => {
  const heard = [], pigeons = createPigeons({ materials: surfaces() });
  pigeons.onFly((at) => heard.push(at));
  for (let i = 0; i < 120; i++) pigeons.update(1 / 60, i / 60, somebody(8, 1.4));
  assert.equal(heard.length, 2);
  assert.ok(heard.every((at) => Number.isFinite(at.x) && Math.abs(at.x) < SQUARE.half));
});

// ---- where you have been ----
test('the poster cases of Localhost Lane show the last six doors, the latest first, and take somebody there again', () => {
  const places = PLACES.filter((p) => 'history' in p), content = new Map(), desks = [], went = [];
  let used, visited = [{ url: 'https://www.youtube.com/', name: 'YouTube', lot: lotOf('youtube').id, at: Date.now() }];
  assert.deepEqual(places.map((p) => p.history).sort(), [0, 1, 2, 3, 4, 5]);
  const panes = places.map((place) => ({ place, still: 'none' })), { setInterval: clock, document: page } = globalThis, element = new Proxy(() => {}, { get: (_, key) => key !== 'isConnected' && element, set: () => true, apply: () => element });
  Object.assign(globalThis, { setInterval: () => 0, document: { createElement: () => element, createElementNS: () => element } });
  try { createHistory({ panes, pages: { setContent: (pane, c) => content.set(pane, c) }, things: { add: (t) => desks.push(t) }, me: { on: (what, fn) => { if (what === 'door') used = fn; } }, visited: () => visited, go: (url) => went.push(url) }); } finally { Object.assign(globalThis, { setInterval: clock, document: page }); }
  const shown = () => [...desks].sort((a, b) => a.pane.place.history - b.pane.place.history).map((d) => d.about()?.title ?? null);
  assert.deepEqual(shown(), ['YouTube', null, null, null, null, null]);
  visited = ['x', 'github', 'xkcd', 'wikipedia', 'threejs', 'arena', 'youtube'].map((site, i) => ({ url: `https://${site}.test/`, name: site, lot: lotOf(site).id, at: Date.now() - i * 60000 }));
  used();
  assert.deepEqual(shown(), ['x', 'github', 'xkcd', 'wikipedia', 'threejs', 'arena']);
  desks.find((d) => d.pane.place.history === 1).use();
  assert.deepEqual(went, ['https://github.test/']);
  const near = desks.find((d) => d.pane.place.history === 0).about();
  assert.deepEqual([near.verb, near.line, near.address], ['Go back to', 'Just now', 'https://x.test/']);
  visited = []; // "Forget it all"
  used();
  assert.deepEqual(shown(), [null, null, null, null, null, null]);
  assert.equal(content.size, 6);
});

test('a visit is just now, today, or a day', () => {
  const now = new Date(2026, 9, 20, 15, 0).getTime();
  assert.equal(whenOf(now - 5 * 60000, now), 'Just now');
  assert.equal(whenOf(now - 3 * 3600000, now), 'Today');
  assert.match(whenOf(now - 48 * 3600000, now), /18|October/);
});

test('every house somebody can enter can be drawn on paper, with a line to its door', () => {
  for (const { spec } of LOTS.filter((l) => l.spec?.enter)) {
    const { wide, high, shapes } = drawFront(spec), words = JSON.stringify(shapes);
    assert.ok(wide > 300 && high > 500 && shapes.length > 8, spec.id);
    assert.ok(!/NaN|undefined|null/.test(words), spec.id);
    assert.ok(words.includes('#551A8B'), `${spec.id}: its line is that of a door somebody has used`);
  }
});

// ---- boards ----
test('a board stands before every door whose page is left open: by the kerb, on no line, out of the way of those who walk', () => {
  for (const door of doors) {
    const materials = surfaces(), ways = newWays(), boards = createBoards({ materials, ways });
    boards.set([{ door, title: 'A page about cephalopods' }]);
    for (let i = 0; i < 10; i++) boards.update(0.1);
    assert.equal(boards.group.children.length, 2, `${door.site}: no room for a board`);
    const m = new Matrix4(), [wood] = boards.group.children;
    wood.getMatrixAt(0, m); const a = new Vector3(0, -0.98, 0).applyMatrix4(m); wood.getMatrixAt(1, m); const b = new Vector3(0, -0.98, 0).applyMatrix4(m), foot = a.clone().lerp(b, 0.5);
    assert.ok(Math.abs(foot.y - 0.15) < 0.06, `${door.site}: its feet are ${foot.y.toFixed(2)} m up`);
    assert.ok(a.distanceTo(b) > 0.25, 'it stands open');
    const street = ARMS[door.lot.arm];
    if (street) { const t = Math.abs(foot.dot(street.right)); assert.ok(t > 5.8 && t < 7.1, `${door.site}: ${t.toFixed(1)} m from the middle`); }
    assert.ok(toLines(new Matrix4().makeTranslation(foot.x, 0, foot.z), 0.1, 0.1) > 0.3, `${door.site}: on a line`);
    assert.ok(foot.distanceTo(new Vector3().setFromMatrixPosition(door.at)) < 5.5);
    assert.equal(ways.free(foot.x, foot.z), false, 'nobody walks through it');
    assert.ok(materials.said.join(' ').includes('cephalopods'));
    boards.set([]);
    for (let i = 0; i < 10; i++) boards.update(0.1);
    wood.getMatrixAt(0, m);
    assert.equal(m.elements[0], 0, 'closed, folded and gone');
    assert.equal(ways.free(foot.x, foot.z), true);
  }
});

test('five boards are two draws, and a title is only written again when it changes', () => {
  const materials = surfaces(), boards = createBoards({ materials, ways: newWays() }), open = doors.slice(0, 5).map((door, i) => ({ door, title: `page-${i}` })), times = (text) => materials.said.filter((s) => s === text).length;
  assert.equal(boards.group.children.length, 0, 'nothing is made before the first page is left open');
  for (let i = 0; i < 4; i++) { boards.set(open); boards.update(0.1); }
  assert.equal(boards.group.children.length, 2);
  assert.equal(times('page-3'), 1);
  boards.set(open.map((o, i) => (i === 3 ? { ...o, title: 'elsewhere' } : o)));
  assert.equal(times('elsewhere'), 1);
  assert.equal(times('page-2'), 1);
});

// ---- by the kerb ----
test('no line runs under what is parked', () => {
  for (const p of PLACES.filter((o) => o.kind === 'vehicle')) assert.ok(toLines(p.matrix, WIDE[p.model], LONG[p.model]) > 0.5, `a ${p.model} on ${p.arm} at ${p.s.toFixed(1)}`);
});

test('the paper in the cases of The Timeline yellows with the years', () => {
  const cases = PLACES.filter((p) => p.kind === 'panel' && p.arm === 'timeline').sort((a, b) => a.s - b.s);
  cases.slice(1).forEach((p, i) => assert.ok(p.paper.b <= cases[i].paper.b + 1e-9));
  assert.deepEqual(cases[0].paper.toArray(), [1, 1, 1]);
  assert.ok(cases.at(-1).paper.b < 0.6 && cases.at(-1).paper.r > 0.75);
});
