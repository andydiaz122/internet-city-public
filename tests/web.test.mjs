// The web on the pavement: every site has a line from the compass to its door.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bundleSource } from '../tools/bundle.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-test-'));
await bundleSource(`export * from './src/world/web.js'; export { flatPaint, nearestLine } from './src/world/lines.js'; export { onStones, remember } from './src/world/ground/laid.js'; export * from './src/world/ways.js'; export * from './src/world/plan.js'; export { PLACES } from './src/world/placement.js'; export { doorOf as doorAt } from './src/world/shopfronts/layout.js'; export { lookOf } from './src/world/shopfronts/trades.js'; export { SITES } from './src/web/sites.js'; export { LINKED } from './src/web/linked.js'; export { Matrix4, Texture, Vector3 } from 'three/webgpu'; export { vec4 } from 'three/tsl';`, path.join(dir, 'a.mjs'), { platform: 'node' });
const { layWeb, bends, createWeb, flatPaint, nearestLine, onStones, remember, spoken, GAP, createWays, LOTS, PLACES, ARMS, SQUARE, SITES, LINKED, placeOfYear, doorAt, lookOf, Matrix4, Texture, Vector3, vec4 } = await import(path.join(dir, 'a.mjs'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

const LONG = { van: 5.5, car: 4.4, trike: 2.2, scooter: 1.95 };
const size = { tree: [1.5, 1.2], panel: [1.4, 0.42], bench: [1.8, 0.68], lamp: [0.5, 0.5], planter: [2.4, 0.6], bikes: [3.3, 1.55] };
const obstacles = PLACES.filter((p) => p.kind !== 'barrier').map((p) => ({ kind: p.kind, matrix: p.matrix, w: p.model ? 1.9 : (size[p.kind] || [0.6, 0.6])[0], d: LONG[p.model] || (size[p.kind] || [0.6, 0.6])[1] }));
const ways = createWays(obstacles.filter((o) => o.kind !== 'vehicle'));
/** A door where the builders put it; that of an empty lot in the middle. */
const doorOf = (lot) => ({ lot, site: lot.spec?.site || lot.id, at: lot.spec ? lot.matrix.clone().multiply(new Matrix4().makeTranslation(doorAt(lot.spec, lookOf(lot.spec)), 0, 0)) : lot.matrix, door: { width: 1.1 } });
const doors = LOTS.filter((l) => l.spec?.site).map(doorOf);
const web = layWeb(doors, ways);
const flat = (p) => new Vector3(p.x, 0, p.z);

/** Smallest distance between two lines, from every half metre of the one to the other. */
function apart(a, b) {
  let least = Infinity;
  for (const p of a) for (let i = 1; i < b.length; i++) {
    const u = b[i - 1], v = b[i], dx = v.x - u.x, dz = v.z - u.z, k = Math.max(0, Math.min(1, ((p.x - u.x) * dx + (p.z - u.z) * dz) / (dx * dx + dz * dz || 1)));
    least = Math.min(least, Math.hypot(p.x - u.x - k * dx, p.z - u.z - k * dz));
  }
  return least;
}

test('every site has one line, from the compass to its door', () => {
  assert.equal(web.length, doors.length);
  assert.deepEqual(new Set(web.map((l) => l.door)), new Set(doors));
  for (const { door, points } of web) {
    const start = flat(points[0]).length(), end = flat(points.at(-1)).distanceTo(new Vector3(0, 0, 0.5).applyMatrix4(door.at).setY(0));
    assert.ok(start > 10.4 && start < 11.2, `${door.site} starts ${start.toFixed(1)} m from the middle`);
    assert.ok(end < 0.4, `${door.site} ends ${end.toFixed(2)} m from its step`);
  }
});

test('no line crosses or touches another one', () => {
  for (const a of web) for (const b of web) if (a !== b) assert.ok(apart(a.points, b.points) > GAP * 0.8, `${a.door.site} comes within ${apart(a.points, b.points).toFixed(2)} m of ${b.door.site}`);
});

test('lines keep to the free middle of the road and lead round trees, benches and lamps', () => {
  for (const { door, points } of web) {
    const arm = ARMS[door.lot.arm];
    points.forEach((p) => {
      if (arm) { const s = p.x * arm.dir.x + p.z * arm.dir.z - 23, t = p.x * arm.right.x + p.z * arm.right.z; if (s > 1 && s < door.lot.s - 6) assert.ok(Math.abs(t) < 3, `${door.site} lies ${t.toFixed(1)} m beside the middle at ${s.toFixed(0)} m`); }
      const hit = obstacles.find(({ matrix, w, d }) => { const q = flat(p).applyMatrix4(matrix.clone().invert()); return Math.abs(q.x) < w / 2 + 0.1 && Math.abs(q.z) < d / 2 + 0.1; });
      assert.ok(!hit, `${door.site} runs through a ${hit?.kind} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    });
  }
});

test('a house that rises gets its line without moving any other', () => {
  const lots = LOTS.filter((l) => l.empty), more = layWeb([...doors, ...lots.map(doorOf)], ways);
  assert.equal(more.length, doors.length + lots.length);
  for (const old of web) assert.deepEqual(more.find((l) => l.door === old.door).points.map((p) => p.toArray()), old.points.map((p) => p.toArray()), `${old.door.site} has moved`);
});

test('nobody parks on a line, before an empty lot or in somebody else', () => {
  const parked = PLACES.filter((p) => p.kind === 'vehicle');
  const streetOf = (p, arm) => ({ s: p.x * arm.dir.x + p.z * arm.dir.z - SQUARE.half, t: p.x * arm.right.x + p.z * arm.right.z });
  assert.ok(parked.length > 30, `only ${parked.length} vehicles`);
  for (const v of parked) {
    const arm = ARMS[v.arm], half = LONG[v.model] / 2, at = streetOf(new Vector3().setFromMatrixPosition(v.matrix), arm), name = `the ${v.model} at ${v.arm} ${at.s.toFixed(1)}`;
    for (const { door, points } of web) if (door.lot.arm === v.arm) for (const p of points) {
      const q = streetOf(p, arm);
      assert.ok(Math.abs(q.s - at.s) > half + 0.2 || Math.abs(q.t - at.t) > 1.05, `${name} stands on the line to ${door.site}`);
    }
    for (const l of LOTS) if (l.empty && l.arm === v.arm && l.side === v.side) assert.ok(Math.abs(l.s - at.s) > l.width / 2 + half, `${name} stands before the empty lot ${l.id}`);
    for (const w of parked) if (w !== v && w.arm === v.arm && w.side === v.side) assert.ok(Math.abs(w.s - v.s) > half + LONG[w.model] / 2 + 0.5, `${name} and the ${w.model} at ${w.s.toFixed(1)} touch`);
  }
});

test('a house that belongs to a year stands on The Timeline within six metres of it', () => {
  const dated = LOTS.filter((l) => SITES[l.spec?.site]?.year);
  assert.equal(dated.length, 6);
  for (const l of dated) {
    const { year } = SITES[l.spec.site];
    assert.equal(l.arm, 'timeline', l.spec.site);
    assert.ok(Math.abs(l.s - placeOfYear(year) - 2) < 6, `${l.spec.site} stands ${(l.s - placeOfYear(year) - 2).toFixed(1)} m from ${year}`);
  }
});

test('the links between the sites are between sites that stand here, each once', () => {
  const pairs = LINKED.pairs.map((pair) => [...pair].sort().join(' '));
  assert.equal(new Set(pairs).size, pairs.length);
  for (const id of LINKED.pairs.flat()) assert.ok(LOTS.some((l) => l.spec?.site === id), `${id} has no house`);
  assert.match(LINKED.read, /^20\d\d-\d\d-\d\d$/);
});

test('whoever points at a line means its door', () => {
  const line = web.find((l) => l.door.site === 'nytimes'), p = line.points[Math.floor(line.points.length / 2)];
  assert.equal(nearestLine(web, p.x + 0.05, p.z + 0.05)?.door.site, 'nytimes');
  assert.equal(nearestLine(web, 0, 0), null, 'there is no line in the middle of the compass');
});

/** Where a point lies on a word: [along its letters, up from its line] in metres. */
const on = ({ at, right, up }, p) => [(p.x - at.x) * right.x + (p.z - at.z) * right.z, (p.x - at.x) * up.x + (p.z - at.z) * up.z];
const written = layWeb(doors, ways, (door) => 1.5 + door.site.length * 0.6), named = written.filter((l) => l.door.lot.arm !== 'square');

test('before its street every line is the underline of its site\'s name', () => {
  assert.ok(named.length > 30, `only ${named.length} sites stand in the streets`);
  for (const { door, painted, words } of named) {
    const name = words[1], corners = [[0, 0], [name.width, 0], [0, name.height], [name.width, name.height]].map(([x, y]) => name.at.clone().addScaledVector(name.right, x).addScaledVector(name.up, y));
    for (const c of corners) assert.ok(flat(c).length() > 10.4 && Math.max(Math.abs(c.x), Math.abs(c.z)) < SQUARE.half, `the name of ${door.site} lies at ${c.x.toFixed(1)}, ${c.z.toFixed(1)}`);
    const under = (x) => name.at.clone().addScaledVector(name.right, x);
    for (const x of [0, name.width / 2, name.width]) assert.ok(apart([under(x)], painted) < 0.03, `${door.site} is not underlined ${x.toFixed(1)} m along its name`);
    assert.ok(Math.min(painted[0].distanceTo(under(0)), painted[0].distanceTo(under(name.width))) < 0.01, `the paint of ${door.site} does not begin with its name`);
    const { dir, right } = ARMS[door.lot.arm], reads = door.lot.arm === 'localhost' ? -1 : 1; // the southern names stand with their heads to the north, as on a map
    assert.ok(name.up.dot(dir) * reads > 0.99 && name.right.dot(right) * reads > 0.99, `${door.site} cannot be read by somebody who looks into the street`);
    assert.ok(name.height / (name.width / (1.5 + door.site.length * 0.6)) < 1.81, 'letters are not drawn longer than that');
  }
});

test('no name and no line lies on the name of another', () => {
  for (const a of named) for (const b of written) if (a !== b) {
    const name = a.words[1], inside = (p) => { const [u, v] = on(name, p); return u > -0.02 && u < name.width + 0.02 && v > 0.05 && v < name.height; };
    assert.ok(!b.painted.some(inside), `${b.door.site} runs through the name of ${a.door.site}`);
    const other = b.words[1];
    if (other) for (let x = 0; x <= 1; x += 0.1) for (const y of [0, 0.5, 1]) assert.ok(!inside(other.at.clone().addScaledVector(other.right, x * other.width).addScaledVector(other.up, y * other.height)), `${a.door.site} and ${b.door.site} are written over each other`);
  }
});

test('whoever points at a name means its door, and where there is no paint nothing', () => {
  const line = written.find((l) => l.door.site === 'twitter06'), name = line.words[1], middle = name.at.clone().addScaledVector(name.right, name.width / 2).addScaledVector(name.up, name.height / 2);
  assert.equal(nearestLine(written, middle.x, middle.z)?.door.site, 'twitter06');
  assert.ok(line.points.length > line.painted.length, 'its way begins at the compass, before its paint');
  assert.equal(nearestLine(written, line.points[0].x, line.points[0].z), null);
});

test('a name is what people say, not the whole address', () => {
  const said = { 'embed.windy.com': 'windy.com', 'musiclab.chromeexperiments.com': 'chromeexperiments.com', 'en.wikipedia.org': 'wikipedia.org', 'xkcd.com': 'xkcd.com', 'are.na': 'are.na', 'localhost:3000': 'localhost:3000', '127.0.0.1': '127.0.0.1', 'www.shop.example.co.uk': 'example.co.uk', 'somebody.github.io': 'somebody.github.io', '98.js.org': '98.js.org', 'Ada Lovelace': 'Ada Lovelace' };
  for (const [address, name] of Object.entries(said)) assert.equal(spoken(address, 'weather'), name);
  assert.equal(spoken('geocities.yahoo.com 2009', 'geocities09'), 'geocities.yahoo.com 2009', 'the house is called after that part');
  assert.equal(spoken('news.ycombinator.com', 'hackernews'), 'news.ycombinator.com', 'the rest is somebody else');
});

test('paint ends where a stone ends, and climbs a kerb', () => {
  const paver = {}, corners = (sheet) => { const { position, normal } = sheet.mesh(null, '', 1).geometry.attributes; return [...Array(position.count).keys()].map((i) => ({ x: position.getX(i), y: position.getY(i), z: position.getZ(i), nx: normal.getX(i) })); };
  remember(paver);
  paver.laid([[0, 0], [0.996, 0], [0.996, 1], [0, 1]], () => 0.15);
  paver.laid([[1.004, 0], [2, 0], [2, 1], [1.004, 1]], () => 0.16);
  const { pieces, share } = onStones([[0.5, -0.4, 0], [1.5, -0.4, 1], [1, -0.7, 0.5]]), across = pieces.flatMap((p) => p.corners);
  assert.ok(share > 0.97 && share < 1, `${share}`);
  assert.ok(across.every(([x]) => x < 0.9961 || x > 1.0039), 'nothing lies in the joint');
  for (const [x, , value] of across) assert.ok(Math.abs(value - (x - 0.5)) < 1e-6, 'what runs across the paint runs on after the joint');
  assert.deepEqual([...new Set(pieces.map((p) => p.height(0, 0).toFixed(2)))].sort(), ['0.15', '0.16'], 'each piece lies on its own stone');
  const street = flatPaint(ways);
  street.stripe([4.5, 6.5].map((x, i) => ({ x, z: -60, u: i, more: [] })), 0.1);
  const all = corners(street), face = all.filter((c) => c.nx < -0.99);
  assert.ok(Math.min(...all.map((c) => c.y)) < 0.02 && Math.max(...all.map((c) => c.y)) > 0.14);
  assert.ok(face.length >= 4 && face.every((c) => c.x > 5.38 && c.x < 5.45), 'and its face looks at the road');
});

test('the map gets the same lines with only as many points as their bends need', () => {
  for (const { door, points } of web) {
    const short = bends(points);
    assert.deepEqual([short[0], short.at(-1)], [points[0], points.at(-1)], door.site);
    assert.ok(short.length < 40, `${door.site} has ${short.length} points`);
    for (const p of points) assert.ok(apart([p], short) < 0.05, `${door.site} is drawn beside where it lies`);
  }
});

test('the lines run out from the compass, the one to a new house while it rises, and a visited one is purple', () => {
  const pencil = { measureText: (text) => ({ width: text.length * 27 }), fillText() {}, strokeText() {}, fillRect() {} };
  globalThis.document = { createElement: () => ({ getContext: () => pencil }) };
  let gone = null;
  const painted = new Set(), scene = { add: (...all) => all.forEach((m) => painted.add(m)), remove: (m) => painted.delete(m) };
  const city = createWeb({ scene, ways, materials: { kit: { load: () => new Texture(), clouds: () => vec4(0.5), noise: new Texture() } }, wordOf: (door) => { if (door === gone) throw new Error('nobody knows it any more'); return door.site; } });
  /** When the paint of a line begins and ends, and whether it is purple. The lines lie in their mesh in the order of the doors. */
  const lineOf = (n) => {
    const { due, been, uv } = [...painted].find((m) => m.name === 'web').geometry.attributes, starts = [...Array(due.count).keys()].filter((i) => uv.getX(i) === 0 && uv.getY(i) === 0);
    const from = starts[n], to = (starts[n + 1] ?? due.count) - 1;
    return { from: due.getX(from), to: due.getX(to), purple: been.getX(from) === 1 && been.getX(to) === 1 };
  };
  const every = doors.map((_, n) => n), house = doorOf(LOTS.find((l) => l.empty));
  city.lay(doors);
  assert.ok(every.every((n) => lineOf(n).from > 1e6), 'nothing is painted before somebody steps outside');
  city.update(20);
  city.grow(5);
  const ends = every.map((n) => lineOf(n).to);
  assert.ok(every.every((n) => lineOf(n).from === 20) && Math.abs(Math.max(...ends) - 25) < 0.2 && Math.min(...ends) < 23, `${Math.min(...ends)} to ${Math.max(...ends)}`);
  city.update(30);
  city.lay([...doors, house]);
  assert.deepEqual([lineOf(0).from, lineOf(doors.length).from], [20, 50], 'the others stay as they are');
  assert.ok(Math.abs(lineOf(doors.length).to - 51.6) < 0.2, `${lineOf(doors.length).to}`);
  city.visit(doors[3]);
  assert.deepEqual(every.filter((n) => lineOf(n).purple), [3]);
  assert.deepEqual(city.paths.map((p) => p.lot), [...doors, house].map((d) => d.lot.id), 'for the map');
  const before = [...painted];
  city.lay([...doors, house]);
  assert.deepEqual([...painted], before, 'the same doors once more: there is nothing to paint');
  gone = doors[3]; // its site is forgotten first, then its mark, then its door
  city.visit(doors[3], false);
  assert.deepEqual(every.filter((n) => lineOf(n).purple), []);
  assert.equal(painted.size, 2, 'and nothing of the older paint is left');
});
