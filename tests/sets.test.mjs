// The rooms of the set house and the visitor's home, walked through as data: every seat can be sat on and every seat can be reached.
// Also how light spreads in a closed room, for that is worked out on the processor and runs here as it does in the browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { BoxGeometry, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { home } from '../src/town/rooms/house/room.js';
import { createReflection } from '../src/town/rooms/house/reflection.js';
import { boundsOf, describe } from '../src/town/rooms/sets/describe.js';
import { createAir } from '../src/town/rooms/sets/air.js';
import { THICK, WALLS, feetOf, wallFeet } from '../src/town/rooms/sets/feet.js';
import { written } from '../src/town/rooms/props/parts.js';
import { ROOMS } from '../src/town/rooms/sets/rooms.js';
import { SHUTS } from '../src/town/rooms/sets.js';

const HALL = { w: 9, d: 8, h: 4 }, WAY_IN = 1.5; // the hall is 9 m deep behind the curtain, 8 m wide, and one comes in through 1.5 m
const BODY = 0.32, CELL = 0.2; // half a person, as in src/world/ways.js; and steps fine enough to find every gap that a person fits through
const all = Object.values({ ...ROOMS, home });
const place = ({ x = 0, y = 0, z = 0, ry = 0 }) => new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(0, ry, 0)), new Vector3(1, 1, 1));
const turned = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** How far a point is from what something takes of the floor; less than 0 = inside it. */
function away(foot, x, z) {
  const dx = x - foot.x, dz = z - foot.z, c = Math.cos(foot.ry), s = Math.sin(foot.ry), a = Math.abs(dx * c - dz * s) - foot.w / 2, b = Math.abs(dx * s + dz * c) - foot.d / 2;
  return Math.max(a, b) < 0 ? Math.max(a, b) : Math.hypot(Math.max(a, 0), Math.max(b, 0));
}
const inside = ({ size: [w, d] }, x, z, margin = 0) => Math.abs(x) <= w / 2 - margin && Math.abs(z) <= d / 2 - margin;
const doorOf = (room) => room.openings.find((o) => o.wall === 's' && ['door', 'way_in'].includes(o.kind));

test('the set house has the rooms it promises, and each of them fits into the hall', () => {
  assert.deepEqual(Object.keys(ROOMS), ['office', 'meeting', 'kitchen', 'bakery']);
  for (const [id, room] of Object.entries(ROOMS)) {
    const [w, d, h] = room.size, beyond = room.beyond ?? {};
    assert.equal(room.id, id);
    assert.ok(w + (beyond.e ?? 0) + (beyond.w ?? 0) <= HALL.d && d <= HALL.w - 1 && h < HALL.h, `${id} is too large for the hall`);
    assert.ok(room.noise >= 0 && room.noise <= 1, `${id}: noise goes from 0 to 1`);
    const door = doorOf(room);
    assert.ok(door, `${id} has no door towards the curtain`);
    assert.ok(door.at + door.w / 2 < w / 2 && door.at - door.w / 2 > -w / 2, `${id}: the door is wider than its wall`);
    assert.ok(room.seats.some((s) => s.id === 'you'), `${id}: no seat for the visitor`);
  }
});

test('holes in a wall lie within it and do not touch one another', () => {
  for (const room of all) for (const side of ['n', 'e', 's', 'w']) {
    const long = side === 'n' || side === 's' ? room.size[0] : room.size[1], holes = room.openings.filter((o) => o.wall === side).sort((a, b) => a.at - b.at);
    holes.forEach((o, i) => {
      assert.ok(Math.abs(o.at) + o.w / 2 < long / 2, `${room.id}: ${o.kind} reaches past the end of wall ${side}`);
      assert.ok((o.y ?? 0) + o.h < room.size[2], `${room.id}: ${o.kind} reaches through the ceiling`);
      if (i) assert.ok(o.at - o.w / 2 > holes[i - 1].at + holes[i - 1].w / 2 + 0.05, `${room.id}: two holes of wall ${side} touch`);
    });
  }
});

test('where a door is, the wall is not in the way, neither is it at the way into the home', () => {
  for (const room of all) {
    const ways = room.openings.filter((o) => ['door', 'way_in'].includes(o.kind));
    assert.ok(ways.length, `${room.id} has no way in`);
    for (const o of ways) {
      const at = WALLS[o.wall](room.size), x = at.x + at.along[0] * o.at - (at.out[0] * THICK) / 2, z = at.z + at.along[1] * o.at - (at.out[1] * THICK) / 2;
      for (const f of wallFeet(room)) assert.ok(away(f, x, z) > o.w / 2 - 0.01, `${room.id}: a wall stands in its ${o.kind}`);
    }
  }
});

test('whoever sits in a room of the set house sits far enough from its door for it to stay shut', () => {
  for (const room of Object.values(ROOMS)) for (const s of room.seats) {
    const far = Math.hypot(s.x - doorOf(room).at, s.z - room.size[1] / 2);
    assert.ok(far > SHUTS + 0.1, `${room.id}, seat ${s.id} is ${far.toFixed(2)} m from the door`);
  }
});

test('every seat stands on the floor, on a chair that looks the same way, and in nothing else', () => {
  for (const room of all) {
    const feet = feetOf(room), ids = room.seats.map((s) => s.id);
    assert.equal(new Set(ids).size, ids.length, `${room.id}: two seats have the same name`);
    for (const s of room.seats) {
      const name = `${room.id}, seat ${s.id}`;
      assert.ok(inside(room, s.x, s.z, 0.25), `${name} is not between the walls`);
      for (const f of feet.filter((q) => !q.chair && q.id !== 'armchair')) assert.ok(away(f, s.x, s.z) > 0.2, `${name} stands in ${f.id}: ${away(f, s.x, s.z).toFixed(2)} m`);
      const chair = room.things.find((t) => /chair/.test(t.id) && Math.hypot(t.x - s.x, t.z - s.z) < 0.15);
      assert.ok(chair, `${name}: there is no chair`);
      assert.ok(turned(chair.ry, s.ry) < 0.4, `${name}: the chair looks another way`);
    }
  }
});

test('whoever sits at a table can reach it, and nobody sits in it', () => {
  for (const room of all) for (const s of room.seats.filter((q) => q.table)) {
    const table = room.tables.find((t) => t.id === s.table), name = `${room.id}, seat ${s.id}`;
    assert.ok(table, `${name}: there is no table ${s.table}`);
    const far = away({ ...table, ry: 0 }, s.x, s.z), dx = Math.sin(s.ry), dz = Math.cos(s.ry);
    assert.ok(far > 0.33 && far < 0.52, `${name}: the table is ${far.toFixed(2)} m away`);
    assert.ok(away({ ...table, ry: 0 }, s.x + dx * 0.6, s.z + dz * 0.6) < 0, `${name} does not look at the table`);
  }
});

test('what lies on something lies on something that is there already, and does not hang over its edge', () => {
  for (const room of all) {
    const known = new Map();
    for (const t of room.things) {
      if (t.on) {
        const under = known.get(t.on);
        assert.ok(under, `${room.id}: ${t.id} lies on ${t.on}, which is not there or comes later`);
        const [foot] = feetOf({ ...room, things: [{ ...under, x: 0, z: 0, ry: 0, wall: undefined, on: undefined }] });
        if (foot) assert.ok(Math.abs(t.x - foot.x) < foot.w / 2 && Math.abs(t.z - foot.z) < foot.d / 2, `${room.id}: ${t.id} lies beside ${t.on}`);
      }
      if (t.key) { assert.ok(t.top > 0, `${room.id}: how high is ${t.key}?`); known.set(t.key, t); }
    }
  }
});

test('what stands on the floor stands between the walls', () => {
  for (const room of all) for (const f of feetOf(room)) {
    const c = Math.abs(Math.cos(f.ry)), s = Math.abs(Math.sin(f.ry)), a = (f.w * c + f.d * s) / 2, b = (f.w * s + f.d * c) / 2;
    assert.ok(Math.abs(f.x) + a < room.size[0] / 2 + 0.03 && Math.abs(f.z) + b < room.size[1] / 2 + 0.03, `${room.id}: ${f.id} goes through a wall`);
  }
});

/** Where one can get to from the door without touching anything, chairs included. o = where the grid begins. @returns {[x, z][]} */
function reached(room, [ox, oz]) {
  const door = doorOf(room), feet = [...feetOf(room), ...wallFeet({ ...room, openings: room.openings.map((o) => (o === door ? { ...o, kind: 'door' } : o)) })];
  const free = (x, z) => feet.every((f) => away(f, x, z) > BODY) && inside(room, x, z);
  const start = [Math.round((door.at - ox) / CELL), Math.round((room.size[1] / 2 - 0.55 - oz) / CELL)], at = ([i, k]) => [ox + i * CELL, oz + k * CELL];
  const seen = new Set(), next = [];
  for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, -1], [1, -1], [-1, -1], [0, 1]]) { const cell = [start[0] + a, start[1] + b]; if (free(...at(cell))) { next.push(cell); seen.add(String(cell)); break; } }
  const out = [];
  while (next.length) {
    const cell = next.pop(), [x, z] = at(cell); out.push([x, z]);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const to = [cell[0] + a, cell[1] + b], key = String(to), [tx, tz] = at(to);
      if (seen.has(key) || !free(tx, tz) || !free((x + tx) / 2, (z + tz) / 2)) continue;
      seen.add(key); next.push(to);
    }
  }
  return out;
}

test('from the door a person gets to every seat without pushing anything aside', () => {
  for (const room of all) for (const ox of [0, 0.07, 0.14]) for (const oz of [0, 0.07, 0.14]) {
    const ways = reached(room, [ox, oz]);
    assert.ok(ways.length > 5, `${room.id}: one cannot get in at the door (${ox}, ${oz})`);
    for (const s of room.seats) { const near = Math.min(...ways.map(([x, z]) => Math.hypot(x - s.x, z - s.z))); assert.ok(near < 0.9, `${room.id}: nobody gets to seat ${s.id}, ${near.toFixed(2)} m away (${ox}, ${oz})`); }
  }
});

test('the home has its four places, each on free floor', () => {
  const feet = feetOf(home);
  assert.deepEqual(Object.keys(home.places).sort(), ['desk', 'ledger', 'mirror', 'window']);
  for (const [name, p] of Object.entries(home.places)) {
    assert.ok(inside(home, p.x, p.z, 0.3), `${name} is not in the room`);
    for (const f of feet.filter((q) => !(name === 'desk' && q.chair))) assert.ok(away(f, p.x, p.z) > 0.2, `${name} stands in ${f.id}`);
  }
});

test('in the town a room is where the contract says: seats between its walls, tables turned with it', () => {
  for (const turn of [-Math.PI / 2, Math.PI]) for (const room of all) {
    const matrix = place({ x: 17, y: 0.15, z: 0.4, ry: turn }), told = describe(room, matrix, turn, place), { lo, hi } = boundsOf(matrix, room.size);
    assert.equal(told.id, room.id);
    assert.ok(told.box.x1 > told.box.x0 && told.box.z1 > told.box.z0 && Math.abs(told.box.y0 - 0.15) < 1e-6);
    for (const s of told.seats) {
      assert.ok(s.x > lo[0] && s.x < hi[0] && s.z > lo[2] && s.z < hi[2], `${room.id}: seat ${s.id} is outside`);
      assert.equal(s.y, 0.15);
      const table = told.tables.find((t) => t.id === s.table);
      if (table) assert.ok(away({ ...table, ry: 0 }, s.x + Math.sin(s.ry) * 0.6, s.z + Math.cos(s.ry) * 0.6) < 0, `${room.id}: once it stands in the town, seat ${s.id} looks past its table`);
    }
    for (const o of told.obstacles) assert.ok(o.w > 0 && o.d > 0 && o.top > 0.15 && o.matrix.isMatrix4 && typeof o.chair === 'boolean', `${room.id}: an obstacle that says too little`);
    assert.ok(told.tall.length >= 4 && told.tall.every((o) => told.obstacles.includes(o) && o.top > 1.75), `${room.id}: what hides somebody who stands is higher than their eyes`);
  }
});

test('light comes in at the window, stays behind a cupboard, and leaves no corner black', async () => {
  const lo = [0, 0, 0], hi = [4, 2.8, 4], air = createAir({ lo: lo.map((v) => v - 0.1), hi: hi.map((v) => v + 0.1) }), grey = [0.6, 0.6, 0.6], part = (w, h, d, x, y, z) => ({ geometry: new BoxGeometry(w, h, d).toNonIndexed(), matrix: place({ x, y, z }), colour: grey });
  const parts = [part(4.2, 0.1, 4.2, 2, -0.05, 2), part(4.2, 0.1, 4.2, 2, 2.85, 2), part(0.1, 2.8, 4.2, -0.05, 1.4, 2), part(0.1, 2.8, 4.2, 4.05, 1.4, 2), part(4.2, 2.8, 0.1, 2, 1.4, -0.05), part(4.2, 2.8, 0.1, 2, 1.4, 4.05), part(0.4, 2.2, 1.6, 2, 1.1, 2)];
  await air.work({ parts, lights: [[0, { at: [0.02, 1.5, 2], u: [0, 0, -0.7], v: [0, 0.6, 0], n: [1, 0, 0], soft: 0.02, colour: [10, 10, 10] }]], inner: { lo, hi } });
  const grey1 = (p, side) => air.at(p, side)[0], sees = (x, y, z) => { const { n, step } = air.fine, c = [x, y, z].map((v, k) => Math.floor((v + 0.1) / step[k])); return air.seen[0][(c[0] + n[0] * (c[1] + n[1] * c[2])) * 4] / 255; };
  assert.ok([...air.light].every(Number.isFinite), 'a number of the light is broken');
  assert.ok(sees(1.2, 1.4, 2) > 0.95, 'nothing stands between the window and the middle of the room');
  assert.ok(sees(2.5, 1.0, 2) < 0.1, 'behind the cupboard one does not see the window');
  assert.ok(grey1([2.6, 1.0, 2], 0) > 0.01, 'and still it is not black there');
  const middle = grey1([0.4, 1.4, 2], 5), corner = grey1([0.2, 0.2, 0.2], 5);
  assert.ok(corner > middle * 0.12, `the corner gets ${(corner / middle).toFixed(2)} of the light of the middle`);
});

test('what the visitor writes fits on the paper, and nothing is lost before the paper is full', () => {
  const g = { measureText: (text) => ({ width: [...text].length }) }, fits = (list, wide) => list.every((line) => [...line].length <= wide);
  const said = 'On Thursday I tell my father that I will not take over the shop.', broken = written(g, said, 16, 13);
  assert.ok(fits(broken, 16)); assert.equal(broken.join(' '), said);
  for (const long of ['Donaudampfschifffahrtsgesellschaft', '父に店を継がないと木曜日に話します。先に言いたいのです。']) { const parts = written(g, long, 10, 13); assert.ok(fits(parts, 10)); assert.equal(parts.join(''), long); }
  assert.deepEqual(written(g, 'one\ntwo', 16, 13), ['one', 'two']);
  assert.deepEqual(written(g, undefined, 16, 13), ['']);
  const cut = written(g, said, 16, 3);
  assert.equal(cut.length, 3); assert.ok(fits(cut, 16)); assert.ok(cut[2].endsWith('…'));
});

test('a tint that varies does so as a whole: a factor of its own for red, green and blue turns wood pink and tiles green', () => {
  const folder = new URL('../src/town/rooms/', import.meta.url), files = ['sets', 'house', 'props'].flatMap((name) => readdirSync(new URL(`${name}/`, folder)).map((file) => new URL(`${name}/${file}`, folder)));
  assert.ok(files.length > 15, 'the rooms are not where this test looks for them');
  for (const file of files) for (const line of readFileSync(file, 'utf8').split('\n')) assert.doesNotMatch(line, /\.map\(\((\w+)\) => \1 \* r(\.\w+)?\(/, file.pathname);
});

/** All triangles of more than 4 cm2, in the frame of the room. @param batches [[batch, matrix or null]] */
function facesOf(batches) {
  const faces = []; let id = 0;
  for (const [batch, base] of batches) for (const [surface, list] of batch.parts) for (const { geometry, matrix, tint } of list) {
    const at = geometry.attributes.position, { index } = geometry, all = base ? base.clone().multiply(matrix) : matrix; id++;
    for (let i = 0; i < (index?.count ?? at.count); i += 3) {
      const v = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(at, index ? index.getX(i + k) : i + k).applyMatrix4(all)), n = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0]));
      if (n.length() / 2 < 4e-4) continue;
      n.normalize(); faces.push({ id, surface, tint, v, n, d: n.dot(v[0]) });
    }
  }
  return faces;
}

/** How much two triangles of one plane share, and where: one is cut along the three sides of the other. */
function shared(a, b) {
  const u = (Math.abs(a.n.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)).cross(a.n).normalize(), w = a.n.clone().cross(u), flat = (t) => t.v.map((q) => [q.dot(u), q.dot(w)]), knife = flat(b);
  let left = flat(a);
  for (let i = 0; i < 3; i++) {
    const [ax, ay] = knife[i], [bx, by] = knife[(i + 1) % 3], side = ([x, y]) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    left = left.flatMap((p, k) => { const q = left[(k + 1) % left.length], s = side(p), t = side(q), cut = s * t < 0 ? [[p[0] + ((q[0] - p[0]) * s) / (s - t), p[1] + ((q[1] - p[1]) * s) / (s - t)]] : []; return s >= 0 ? [p, ...cut] : cut; });
  }
  const area = Math.abs(left.reduce((sum, p, k) => { const q = left[(k + 1) % left.length]; return sum + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2, mid = [0, 1].map((k) => left.reduce((sum, p) => sum + p[k], 0) / left.length);
  return { area, at: u.multiplyScalar(mid[0]).addScaledVector(w, mid[1]).addScaledVector(a.n, a.d) };
}

/** How far one sees from a place straight ahead before something is in the way. */
function free(faces, from, n) {
  let near = Infinity;
  for (const { v } of faces) {
    const e = v[1].clone().sub(v[0]), f = v[2].clone().sub(v[0]), h = n.clone().cross(f), a = e.dot(h); if (Math.abs(a) < 1e-12) continue;
    const s = from.clone().addScaledVector(n, 1e-3).sub(v[0]), x = s.dot(h) / a, q = s.cross(e), y = n.dot(q) / a, t = f.dot(q) / a;
    if (x >= 0 && y >= 0 && x + y <= 1 && t > 0 && t < near) near = t;
  }
  return near;
}

test('no two faces of different colour lie in one plane where one can see them: the picture cannot decide between them, and the place flickers', async () => {
  const brush = new Proxy({}, { get: (o, k) => o[k] ?? (() => ({ width: 10, addColorStop() {} })), set: (o, k, v) => { o[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }; // nothing is drawn here, only the shapes count
  const [{ gather }, { createPrint }, { buildHall }, { Batch }] = await Promise.all(['../src/town/rooms/sets/build.js', '../src/town/rooms/sets/print.js', '../src/town/rooms/sets/hall.js', '../src/geometry/batch.js'].map((file) => import(file)));
  const light = { get: (surface) => surface, view: { value: { set() {} } } }, materials = { kit: { surfaces: {} } }, places = [], NEAR = 4e-4;
  for (const room of all) {
    const site = await gather(room, { matrix: new Matrix4(), light, hall: room === home ? null : { get: (surface) => `hall ${surface}` }, print: createPrint(), materials, pause: async () => {} });
    places.push([room.id, facesOf([[site.batch, null], ...site.movers.map((m) => [m.batch, m.matrix])]), 0]);
  }
  const made = [], { build } = Batch.prototype;
  Batch.prototype.build = function () { made.push([this, null]); return {}; };
  try { buildHall({ materials, light }); } finally { Batch.prototype.build = build; }
  places.push(['the hall', facesOf(made), 0.15]);
  for (const [name, faces, floor] of places) {
    assert.ok(faces.length > 3000, `${name}: there is hardly anything to look at`);
    const near = new Map(), key = ({ n, d }, more = 0) => `${n.toArray().map((v) => Math.round(v * 200))} ${Math.floor(d / NEAR) + more}`;
    for (const f of faces) near.set(key(f), [...(near.get(key(f)) ?? []), f]);
    for (const f of faces) for (const more of [0, 1]) for (const g of near.get(key(f, more)) ?? []) {
      if (g.id === f.id || Math.abs(g.d - f.d) > NEAR || (g.surface === f.surface && g.tint.every((v, k) => Math.abs(v - f.tint[k]) < 0.02))) continue;
      const { area, at } = shared(f, g), hidden = area < 4e-4 || at.y < floor - 5e-3 || (f.n.y < -0.9 && at.y < floor + 0.02) || free(faces, at, f.n) < 0.1;
      assert.ok(hidden, `${name}: ${f.surface} and ${g.surface} lie in one plane at ${at.toArray().map((v) => v.toFixed(2))}, ${(area * 1e4).toFixed(0)} cm2`);
    }
  }
});

test('the mirror shows the visitor where a mirror shows them, only while they are near, and leaves the renderer as it was', () => {
  const state = { target: null, mrt: 'both', context: 'the city', alpha: 1 }, pictures = [], glass = { matrix: new Matrix4().makeRotationY(-Math.PI / 2).setPosition(-3.464, 1.32, 8.75), w: 0.62, h: 1.62 };
  const renderer = {
    autoClear: false, contextNode: state.context, getRenderTarget: () => state.target, setRenderTarget(t) { state.target = t; }, getMRT: () => state.mrt, setMRT(m) { state.mrt = m; }, getClearAlpha: () => state.alpha, setClearAlpha(a) { state.alpha = a; },
    render(stage, camera) { pictures.push({ who: [...stage.children], shown: stage.children[0].visible, camera: camera.clone(), alpha: state.alpha, into: state.target, mrt: state.mrt }); },
  };
  const photo = { figure: { value: null }, high: { value: { set() {} } }, shows: { value: 0 } }, figure = { visible: false }, reflection = createReflection({ renderer, scene: { userData: {} }, glass, photo });
  const at = new Vector3().setFromMatrixPosition(glass.matrix), face = new Vector3(0, 0, 1).transformDirection(glass.matrix), right = new Vector3(-face.z, 0, face.x);
  for (const eye of [new Vector3(-4.4, 1.72, 8.75), new Vector3(-5.2, 1.6, 9.3), new Vector3(-4.1, 1.5, 8.4)]) {
    reflection.update(eye, figure, true);
    assert.equal(photo.shows.value, 1);
    const { camera, who, shown, alpha, into, mrt } = pictures.at(-1);
    assert.deepEqual([who, shown, alpha, into, mrt], [[figure], true, 0, reflection.target, null]);
    // Any point before the glass: the line from the eye to its image behind the glass goes through the glass where the small picture has it.
    for (const point of [new Vector3(-4.4, 1.7, 8.75), new Vector3(-4.6, 0.9, 8.6), new Vector3(-6, 1.2, 9.1)]) {
      const image = point.clone().addScaledVector(face, -2 * point.clone().sub(at).dot(face)), far = eye.clone().sub(at).dot(face), behind = -image.clone().sub(at).dot(face);
      const through = eye.clone().lerp(image, far / (far + behind)).sub(at), want = [(through.dot(right) / glass.w) * 2, (through.y / glass.h) * 2], got = point.clone().project(camera);
      assert.ok(Math.abs(got.x - want[0]) < 1e-3 && Math.abs(got.y - want[1]) < 1e-3, `seen at ${got.x.toFixed(3)}, ${got.y.toFixed(3)} instead of ${want.map((v) => v.toFixed(3))}`);
    }
  }
  assert.equal(pictures.length, 3);
  assert.deepEqual([state.target, state.mrt, state.alpha, renderer.contextNode, renderer.autoClear, figure.visible], [null, 'both', 1, 'the city', false, false]);
  for (const [eye, there] of [[new Vector3(-7.5, 1.7, 8.75), true], [new Vector3(-4.4, 1.7, 8.75), false], [new Vector3(-3.2, 1.7, 8.75), true], [new Vector3(-4, 1.7, 11), true]]) reflection.update(eye, figure, there);
  assert.equal(pictures.length, 3, 'something is drawn for a mirror that shows nobody');
  assert.equal(photo.shows.value, 0);
});
