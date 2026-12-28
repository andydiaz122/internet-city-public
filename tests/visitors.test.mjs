// The other people as they are drawn: figures, names and talk. No graphics chip needed: what would be drawn is measured by
// sending the real slips through the real camera.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, Mesh, PerspectiveCamera, Vector3 } from 'three/webgpu';
import { crosses, createSight } from '../src/people/visitors/sight.js';
import { compileBeside } from '../src/people/visitors/compile.js';
import { createLayout } from '../src/people/visitors/layout.js';
import { directionOf, readingTime, shorten, wrap } from '../src/people/visitors/words.js';
import { createWorld, dice } from './presence/pretend.mjs';

/** About as wide as Times at 18 px. */
const measure = (text) => [...text].reduce((sum, c) => sum + (/[\u3000-\u9fff\uac00-\ud7ff]/.test(c) ? 18 : /\p{M}/u.test(c) ? 0 : /[ilj.,;:!' ]/.test(c) ? 5 : 8.5), 0);
const pen = () => ({ measureText: (text) => ({ width: measure(text) }), scale() {}, fillRect() {}, strokeRect() {}, beginPath() {}, rect() {}, clip() {}, fillText() {}, strokeText() {} });
Object.assign(globalThis, { document: { createElement: () => ({ getContext: pen, addEventListener() {} }) }, innerWidth: 1600, innerHeight: 900, devicePixelRatio: 2 });
const { createVisitors } = await import('../src/people/visitors.js');
const { LOTS } = await import('../src/world/plan.js');

// ---- words ----

test('lines: words stay whole, nothing is lost, no line is too wide, and lines are about the same length', () => {
  const text = 'I walked all the way back to 2006 this morning, and the very first post on the street says only that somebody is setting up their account.';
  const lines = wrap(text, measure, 290);
  assert.equal(lines.join(' '), text);
  const widths = lines.map(measure);
  assert.ok(widths.every((w) => w <= 290) && Math.min(...widths) > 150, widths.join(' '));
  assert.deepEqual(wrap('Hello! Have you been to the library yet?', measure, 290), ['Hello! Have you been', 'to the library yet?']);
  assert.deepEqual(wrap('She said "wait (really?)" and left...', measure, 160).every((l) => !/^[.,?!)"]/.test(l)), true, 'punctuation stays with its word');
  assert.deepEqual(wrap('one', measure, 290), ['one']);
});
test('lines: one endless word, other scripts, letters made of many parts, and too much of everything', () => {
  for (const text of ['w'.repeat(200), 'こんにちは。今日はとても静かな午後ですね。図書館まで一緒に歩きませんか。', 'สวัสดีครับวันนี้อากาศดีมากเราไปเดินเล่นที่ห้องสมุดกันไหมครับผมรออยู่ที่หน้าร้านจักรยาน', '\u{1f468}\u200d\u{1f469}\u200d\u{1f467}'.repeat(30), 'Z\u0300\u0301\u0302'.repeat(60)]) {
    const lines = wrap(text, measure, 290);
    assert.equal(lines.join(''), text);
    assert.ok(lines.every((l) => measure(l) <= 290) && lines.length <= 8);
    assert.ok(lines.every((l) => !/^[\p{M}\u200d]/u.test(l)), 'no letter is cut in half');
  }
  const much = wrap('W'.repeat(200), (text) => text.length * 300, 290); // not even one letter fits
  assert.ok(much.length === 8 && much.at(-1).endsWith('…'));
  assert.equal(shorten('Wolfgang Amadeus Mozart', measure, 120), 'Wolfgang Amad…');
  assert.equal(shorten('Ada', measure, 120), 'Ada');
  assert.deepEqual(['Ada', 'محمد', '«שלום»', '123', ''].map(directionOf), ['ltr', 'rtl', 'rtl', 'ltr', 'ltr']);
  assert.deepEqual([readingTime('abc de'), readingTime('図書館'), readingTime('\u{1f468}\u200d\u{1f469}\u200d\u{1f467}')], [360, 360, 60]);
});

// ---- behind buildings ----

const box = { min: { x: 0, y: 0, z: 0 }, max: { x: 10, y: 8, z: 10 } };
test('a building hides who is behind it, not who is beside, above or in front, and not from somebody inside', () => {
  const eye = { x: 5, y: 1.7, z: 15 };
  const at = (x, z, y = 2) => crosses(eye, { x, y, z }, box);
  assert.deepEqual([at(5, -5), at(5, 5), at(-5, -5), at(5, 12), at(20, 12), at(-20, -1)], [true, true, true, false, false, false]);
  assert.equal(crosses({ x: 5, y: 30, z: 15 }, { x: 5, y: 2, z: -40 }, box), false, 'seen over the roof');
  assert.equal(crosses({ x: 5, y: 2, z: 5 }, { x: 5, y: 2, z: 30 }, box), false, 'looking out of the window');
});
test('at the corner of a house the answer does not flicker', () => {
  const roll = dice(4), who = {}, sees = createSight(() => [box]);
  let changes = 0, before = null;
  for (let i = 0; i < 1200; i++) { // twenty seconds of standing just where the corner covers somebody, with a camera that breathes
    const seen = sees(who, { x: -4 + (roll() - 0.5) * 0.1, y: 1.7, z: 15 }, { x: 3.99 + (roll() - 0.5) * 0.1, y: 2, z: -5 }, i / 60);
    if (before !== null && seen !== before) changes++;
    before = seen;
  }
  assert.ok(changes <= 1, `${changes} changes`);
  const answers = Array.from({ length: 200 }, (_, i) => sees(who, { x: -4, y: 1.7, z: 15 }, { x: 14 - i * 0.2, y: 2, z: -5 }, 100 + i / 30));
  assert.ok(answers[20] === false && answers.at(-1) === true, 'but whoever comes out is seen');
  assert.equal(answers.filter((a, i) => i && a !== answers[i - 1]).length, 1);
});

// ---- room for everybody ----

test('slips never lie on top of each other, stay in the picture and near their heads, and do not jump about', () => {
  const arrange = createLayout(), roll = dice(6), picture = { width: 1600, height: 900 };
  const people = Array.from({ length: 40 }, (_, i) => ({ key: `p${i}`, x: 500 + roll() * 600, y: 380 + roll() * 60, distance: 4 + roll() * 20, width: 40 + roll() * 200, height: roll() < 0.3 ? 60 : 23, reach: 100, vx: (roll() - 0.5) * 60, phase: roll() * 9 }));
  let shown = 0, changes = 0, before = new Map();
  for (let i = 0; i < 1800; i++) {
    for (const p of people) { p.x += p.vx / 60; if (p.x < 100 || p.x > 1500) p.vx *= -1; p.distance += Math.sin(i / 30 + p.phase) * 0.01; }
    const places = arrange(people.map((p) => ({ ...p, y: p.y + Math.sin(i / 9 + p.phase) * 2 })), picture), all = [...places].map(([key, r]) => ({ key, ...r, ...(({ width, height }) => ({ width, height }))(people.find((p) => p.key === key)) }));
    all.forEach((a, n) => all.slice(n + 1).forEach((b) => assert.ok(a.left + a.width <= b.left || b.left + b.width <= a.left || a.top + a.height <= b.top || b.top + b.height <= a.top, `${a.key} on ${b.key} in picture ${i}`)));
    for (const a of all) { const p = people.find((q) => q.key === a.key); assert.ok(a.left >= 0 && a.left + a.width <= 1600 && a.top >= 50 && p.y + 3 - (a.top + a.height) <= 106, `${a.key} at ${a.left}, ${a.top}`); }
    for (const p of people) if (i && before.has(p.key) !== places.has(p.key)) changes++;
    shown += all.length; before = places;
  }
  assert.ok(shown / 1800 > 12, `${shown / 1800} of 40 are named`);
  assert.ok(changes / 40 / 30 < 0.4, `each comes and goes ${changes / 40 / 30} times a second`);
});
test('the nearest keeps the best place, and two at the same distance do not take turns', () => {
  const arrange = createLayout(), picture = { width: 1600, height: 900 }, slip = (key, distance) => ({ key, x: 800, y: 400, width: 80, height: 23, distance, reach: 78 });
  const order = Array.from({ length: 100 }, (_, i) => { const r = arrange([slip('a', 10 + Math.sin(i) * 0.3), slip('b', 10 + Math.cos(i) * 0.3)], picture); return r.get('a').top > r.get('b').top; });
  assert.equal(new Set(order).size, 1);
  const r = arrange([slip('a', 10), slip('b', 4)], picture);
  assert.ok(r.get('b').top > r.get('a').top, 'whoever comes clearly nearer gets it');
  assert.equal(r.get('b').top + 23, 400);
  assert.ok(!arrange(['a', 'b', 'c', 'd', 'e', 'f'].map((k, i) => slip(k, 5 + i)), picture).has('f'), 'and for the sixth on one spot there is no room');
  const above = createLayout()([slip('a', 4), { ...slip('b', 5), y: 369 }], picture);
  assert.ok(above.get('b').top + 23 <= above.get('a').top, 'who belongs a little above another, too near for a new slip, is raised by a little and not lost');
});

test('people who stand keep their names where they are, however the camera breathes', () => {
  const roll = dice(12);
  for (let crowd = 0; crowd < 60; crowd++) {
    const arrange = createLayout(), people = Array.from({ length: 6 + Math.floor(roll() * 20) }, (_, i) => ({ key: `p${i}`, x: 500 + roll() * 600, y: 400 + roll() * 40, distance: 4 + roll() * 14, width: 40 + roll() * 180, phase: roll() * 6, ...(roll() < 0.25 ? { height: 90, reach: 250 } : { height: 23, reach: 78 }) }));
    let before = null, changes = 0;
    for (let i = 0; i < 600; i++) {
      const places = arrange(people.map((p) => ({ ...p, x: p.x + Math.sin(i / 30) * 1.5, y: p.y + Math.cos(i / 25 + p.phase), distance: p.distance + Math.sin(i / 30) * 0.02 })), { width: 1600, height: 900 }, i / 60);
      if (i > 180) for (const { key } of people) if (before.has(key) !== places.has(key) || Math.abs((places.get(key)?.top ?? 0) - (before.get(key)?.top ?? 0)) > 12) changes++;
      before = places;
    }
    assert.equal(changes, 0, `crowd ${crowd} of ${people.length}`);
  }
});

// ---- all of it together ----

const { spec } = LOTS.find((l) => l.spec), HOUSE = { id: 'h1', matrix: new Matrix4().setPosition(0, 0, -30), width: 12, empty: false, spec };
/** Ada walks about and I look on: real server, real page, real visitors.js, pretend bodies. */
async function evening(t, { people = ['Ada'], calm, lots = [], make } = {}) {
  const world = createWorld(t), me = world.visitor('Me'), camera = new PerspectiveCamera(48, 1600 / 900, 0.08, 900), made = [];
  camera.position.set(0, 1.7, 12);
  const visitors = createVisitors({
    presence: me, camera, terrain: () => 0.15, calm, lots,
    make: make || (async ({ look, seed }) => { const hero = { group: new Group(), height: 1.8, look, seed, played: [], moved: null, gesture: 0, async setLook(l) { hero.look = l; }, move(m) { hero.moved = m; }, play(n) { hero.played.push(n); hero.gesture = 3.6; return true; }, update(dt) { hero.gesture -= Math.min(dt, 0.1); }, dispose() { hero.gone = true; } }; made.push(hero); return hero; }),
  });
  const [bodies, slips] = visitors.group.children, spare = slips.children.length;
  const others = people.map((name) => world.visitor(name));
  await world.run(60);
  me.move({ x: 0, z: 12, heading: Math.PI });
  const scene = {
    world, me, camera, visitors, made, bodies, slips, spare, others, frames: 0, resting: false, // see engine.js
    /** Lets time pass. each(seconds) before every picture, see(slips) after it. */
    async play(seconds, each, see) {
      const began = world.now;
      await world.run(seconds * 1000, (now) => {
        if (now * 0.06 < scene.frames + 300) return;
        scene.frames = Math.floor(now * 0.06) - 300 + 1;
        me.frameAt(now); others.forEach((o) => o.frameAt(now));
        each?.((now - began) / 1000);
        visitors.update(1 / 60, now / 1000);
        see?.(scene.drawn(), (now - began) / 1000);
        if (!scene.resting) for (const mesh of slips.children.slice(spare)) if (mesh.visible) mesh.onBeforeRender(); // as the renderer does
      });
    },
    /** Every slip (or strip) that shows, in CSS pixels, found by looking at it through the camera. */
    drawn(which = (kind) => kind !== 'strip') {
      const corner = (mesh, x, y) => { const p = new Vector3(x, y, 0).applyMatrix4(mesh.matrixWorld).project(camera); return [(p.x + 1) * 800, (1 - p.y) * 450]; };
      camera.updateProjectionMatrix(); camera.updateMatrixWorld(); visitors.group.updateMatrixWorld(true);
      return slips.children.slice(spare).filter((m) => m.visible && which(m.name)).map((mesh) => {
        const [left, top] = corner(mesh, -0.5, 0.5), [right, bottom] = corner(mesh, 0.5, -0.5);
        return { mesh, left, top, right, bottom, width: right - left, height: bottom - top, ...mesh.material.userData, talk: mesh.name === 'talk' };
      });
    },
  };
  t.after(() => { visitors.close(); for (const p of [me, ...others]) p.close(); world.server.close(); });
  return scene;
}
const stand = (o, x, z, heading = 0) => () => o.move({ x, z, heading, speed: 0 });

test('a name has the same size on whole pixels from 3 to 25 metres, close above the head, is smaller at 38, and gone beyond 42', async (t) => {
  const s = await evening(t), [ada] = s.others;
  let was = null;
  for (const [distance, size] of [[3, 1], [5, 1], [12, 1], [24, 1], [38, 0.83]]) {
    s.camera.position.set(0, 1.7, distance); s.camera.lookAt(0.3, 1.5, 0); s.camera.rotateZ(0.02);
    let last;
    await s.play(0.6, stand(ada, 0, 0), (slips) => { last = slips; });
    assert.equal(last.length, 1, `at ${distance} m`);
    const [name] = last, { width, height } = name.mesh.userData;
    assert.ok(Math.abs(name.width - width * size) < 0.9 && Math.abs(name.height - height * size) < 0.2, `at ${distance} m it is ${name.width} x ${name.height}, not ${width * size} x ${height * size}`);
    assert.equal(name.fade, 1);
    const gap = (1 - new Vector3(0, 0.15 + 1.8, 0).project(s.camera).y) * 450 - name.bottom;
    assert.ok(gap > 2 && gap < 32, `at ${distance} m it hangs ${gap} pixels above the head`);
    if (size === 1) for (const edge of [name.left, name.top]) assert.ok(Math.abs(edge * 2 - Math.round(edge * 2)) < 0.01, `an edge at ${edge} is between two pixels`);
    was = name.mesh;
  }
  s.camera.position.set(0, 1.7, 43); s.camera.lookAt(0, 1.5, 0);
  let last = null;
  await s.play(0.5, stand(ada, 0, 0), (slips) => { last = slips; });
  assert.deepEqual(last, []);
  assert.ok(was.parent, 'kept for later');
  for (const [distance, there] of [[1.5, 0], [2.8, 1], [2.4, 1], [2.1, 0], [2.5, 0]]) { // somebody who walks past in front of the camera takes their name along, and at the border nothing blinks
    s.camera.position.set(0, 1.95, distance); s.camera.lookAt(0, 1.7, 0);
    await s.play(0.5, stand(ada, 0, 0), (slips) => { last = slips; });
    assert.equal(last.length, there, `at ${distance} m`);
  }
  s.camera.position.set(0, 1.7, 43); s.camera.lookAt(0, 1.5, 0);
  await s.play(0.5, stand(ada, 0, 0));
  assert.ok(s.made[0].group.visible && Math.abs(s.made[0].group.position.y - 0.15) < 1e-9, 'stands on the ground');
});

for (const calm of [false, true]) test(`a slip starts anew when it is complete, so that the smoothing forgets what was there${calm ? ' (calm)' : ''}`, async (t) => {
  const s = await evening(t, { calm }), [ada] = s.others;
  for (const distance of [3, 10, 25, 39]) {
    const seen = [];
    s.camera.position.set(0, 1.7, 60); s.camera.lookAt(0, 1.7, 0);
    await s.play(0.5, stand(ada, 0, 0)); // too far to be read
    s.camera.position.set(0, 1.7, distance);
    await s.play(0.6, stand(ada, 0, 0), ([name]) => { if (name) seen.push({ ...name, depth: s.camera.position.z - name.mesh.position.z }); });
    const complete = seen.findIndex((p) => p.fade === 1);
    assert.equal(complete > 5, !calm, `comes in ${complete} pictures`);
    assert.deepEqual(seen.flatMap((p, i) => (p.anew ? [i] : [])), [complete], `at ${distance} m only the first complete picture has no past`);
    assert.ok(seen.every((p) => Math.abs(p.depth - distance) < 0.001), 'always as far away as the person');
  }
  s.camera.position.set(0, 1.7, 60); await s.play(0.5, stand(ada, 0, 0));
  s.camera.position.set(0, 1.7, 10); s.resting = true; await s.play(1, stand(ada, 0, 0)); // somebody uses a page: nothing is drawn, but names come
  s.resting = false;
  const awake = [], seen = [];
  await s.play(0.3, stand(ada, 0, 0), ([name]) => awake.push(name));
  assert.ok(awake.every((p) => p.fade === 1));
  assert.deepEqual(awake.flatMap((p, i) => (p.anew ? [i] : [])), [0], 'the first picture after a rest');
  ada.rename('Grace'); // stands at once where the old name was
  await s.play(0.6, stand(ada, 0, 0), ([name]) => seen.push(name));
  const other = seen.findIndex((p) => p.mesh !== seen[0].mesh);
  assert.ok(other > 0 && seen.every((p) => p.fade === 1));
  assert.deepEqual(seen.flatMap((p, i) => (p.anew ? [i] : [])), [other], 'the first picture of a new name');
});

test('a slip that another one lies on starts anew until it is free, so that no letters of the other one stay on it', async (t) => {
  const s = await evening(t, { people: Array.from({ length: 14 }, (_, i) => `Person ${i}`) }), counts = { under: 0, forgotten: 0, needless: 0, free: 0 };
  s.camera.lookAt(0, 1.7, 0);
  const mill = (at) => s.others.forEach((o, i) => o.move({ x: Math.sin(at * 0.5 + i) * 4, z: Math.cos(at * 0.4 + i * 2) * 4, heading: at, speed: 1.5 }));
  let under = new Map();
  await s.play(8, mill, (slips) => {
    const now = new Map(slips.map((a) => [a.mesh, Math.max(0, ...slips.filter((b) => b !== a && b.mesh.renderOrder >= a.mesh.renderOrder)
      .map((b) => Math.min(a.right - b.left, b.right - a.left, a.bottom - b.top, b.bottom - a.top)))])); // how far, in pixels
    for (const { mesh, anew, fade } of slips) {
      const deep = Math.max(now.get(mesh), under.get(mesh) || 0);
      if (deep > 1.1) { counts.under++; if (!anew) counts.forgotten++; }
      if (deep < 0.9 && fade === 1 && under.has(mesh)) { counts.free++; if (anew) counts.needless++; }
    }
    under = new Map([...now].filter(([mesh]) => slips.find((p) => p.mesh === mesh).fade === 1));
  });
  t.diagnostic(JSON.stringify(counts));
  assert.ok(counts.under > 100 && counts.free > 1000, JSON.stringify(counts));
  assert.deepEqual([counts.forgotten, counts.needless], [0, 0]);
});

test('talk stays at least 3 seconds and long enough to read, the newest lowest, the fourth waits', async (t) => {
  const s = await evening(t, {}), [ada] = s.others, life = new Map();
  s.camera.lookAt(0, 1.7, 0);
  const watch = (slips, at) => { for (const p of slips) if (p.talk && p.fade === 1) { const l = life.get(p.mesh) || { from: at, text: p.mesh.userData }; l.to = at; life.set(p.mesh, l); } };
  await s.play(1, stand(ada, 0, 4));
  ada.say('Hi'); ada.say('x'.repeat(100)); ada.say('Bye');
  let most = 0, order = null;
  await s.play(1, (at) => { stand(ada, 0, 4)(); if (at > 0.75 && !order) { order = []; ada.say('One more'); } }, (slips, at) => {
    watch(slips, at);
    most = Math.max(most, slips.filter((p) => p.talk).length);
    order = order && slips.length === 4 ? [...slips].sort((a, b) => b.top - a.top).map((p) => Math.round(p.width)) : order;
  });
  await s.play(14, stand(ada, 0, 4), (slips, at) => { watch(slips, at + 1); most = Math.max(most, slips.filter((p) => p.talk).length); });
  const lives = [...life.values()].map((l) => l.to - l.from);
  assert.equal(lives.length, 4);
  assert.ok(lives.every((l) => l > 2.6), `they stayed ${lives.map((l) => l.toFixed(1))} s`); // and a sixth of a second to come and to go
  assert.ok(lives[1] > 5.8, 'a long one stays longer');
  assert.ok(most <= 4, `${most} at once`);
  assert.equal(s.drawn().filter((p) => p.talk).length, 0, 'all are gone in the end');
  assert.ok(order.length === 4 && order[1] < order[2] && order[2] > order[3], `name, Bye, the long one, Hi: ${order}`);
  assert.deepEqual(s.made[0].played, ['talk', 'talk', 'talk', 'talk']);
});

test('a crowd: names and talk of twenty people make room for each other', async (t) => {
  const names = Array.from({ length: 20 }, (_, i) => `Person ${'abc'.repeat(i % 5)}${i}`), s = await evening(t, { people: names }), roll = dice(8);
  s.camera.lookAt(0, 1.7, 0);
  const since = new Map(); // two slips that lie on each other -> for how many pictures
  let longest = 0, covered = 0, seen = 0, said = 0, pictures = 0, changes = 0, before = new Set();
  const mill = (at) => s.others.forEach((o, i) => o.move({ x: Math.sin(at * 0.5 + i) * 4, z: Math.cos(at * 0.4 + i * 2) * 4, heading: at, speed: 1.5 }));
  const look = (slips) => {
    const names = new Set(slips.filter((p) => !p.talk).map((p) => p.mesh));
    for (const name of new Set([...names, ...before])) if (names.has(name) !== before.has(name)) changes++;
    before = names; seen += slips.length; pictures++;
    slips.forEach((a, n) => slips.slice(n + 1).forEach((b) => {
      const pair = `${a.mesh.id} ${b.mesh.id}`, on = Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;
      since.set(pair, on ? (since.get(pair) || 0) + 1 : 0);
      longest = Math.max(longest, since.get(pair) / 60); covered += on ? 1 : 0;
    }));
  };
  // They mill about in a circle of eight metres and talk all the time, which is worse than any evening will be.
  await s.play(8, (at) => { mill(at); s.others.forEach((o, i) => { if (roll() < 0.004 && o.say(`Sentence ${'of some length '.repeat(1 + (i % 4))}`).ok) said++; }); }, look);
  t.diagnostic(`${(seen / pictures).toFixed(1)} slips on average, ${said} sentences, longest overlap ${longest.toFixed(2)} s, ${((100 * covered) / seen).toFixed(1)} % of all slips are on another one, each name comes or goes ${(changes / 20 / 8).toFixed(2)} times a second`);
  assert.ok(said > 15 && seen / pictures > 8, `${said} sentences, ${seen / pictures} slips`);
  assert.ok(longest < 0.3 && covered / seen < 0.12, `two slips overlap for ${longest} s, ${covered} of ${seen}`);
  assert.ok(changes / 20 / 8 < 0.85, `${changes} changes`);
  await s.play(12, () => mill(8), look); // now they stand, and have said what they had to say
  covered = changes = 0;
  const at = s.camera.position.x;
  await s.play(4, (now) => { mill(8); s.camera.position.x = at + Math.sin(now * 2) * 0.02; }, look); // the camera breathes
  assert.deepEqual([covered, changes], [0, 0], 'nothing overlaps and nobody comes or goes while everybody stands');
});

test('a name that has to make room is tied to its head by a strip of paper', async (t) => {
  const s = await evening(t, { people: ['Ada', 'Bo'] }), [ada, bo] = s.others;
  s.camera.lookAt(0, 1.7, 0);
  await s.play(1, () => { stand(ada, 0, 5)(); stand(bo, 0.1, 0)(); });
  const slips = s.drawn().sort((a, b) => a.top - b.top), strips = s.drawn((kind) => kind === 'strip');
  assert.deepEqual([slips.length, strips.length], [2, 1]);
  const [raised, free] = slips, [strip] = strips, head = new Vector3(0.1, 0.15 + 1.8, 0).project(s.camera), hair = (1 - head.y) * 450;
  assert.ok(raised.bottom < free.top, 'they do not touch');
  assert.ok(Math.abs(strip.top - raised.bottom) < 0.6 && strip.bottom > hair - 7 && strip.bottom < hair - 1, `from ${raised.bottom} to just above ${hair}: ${strip.top} to ${strip.bottom}`);
  assert.ok(Math.abs((strip.left + strip.right) / 2 - (head.x + 1) * 800) <= 1 && Math.abs(strip.width - 3) < 0.01);
  assert.ok(strip.mesh.renderOrder < Math.min(...slips.map((p) => p.mesh.renderOrder)), 'behind all words');
  await s.play(1, () => { stand(ada, 4, 5)(); stand(bo, 0.1, 0)(); });
  assert.equal(s.drawn((kind) => kind === 'strip').length, 0, 'not needed any more');
});

test('behind a house there is no name, and a house that is built hides at once', async (t) => {
  const s = await evening(t, { lots: [HOUSE] }), [ada] = s.others;
  s.camera.position.set(0, 1.7, -14); s.camera.lookAt(0, 1.7, -60);
  let last = null;
  const see = (slips) => { last = slips; };
  await s.play(1, stand(ada, 0, -20), see);
  assert.equal(last.length, 1, 'in front of it');
  await s.play(1.5, stand(ada, 0, -50), see);
  assert.equal(last.length, 0, 'behind it');
  HOUSE.spec = null;
  await s.play(1, stand(ada, 0, -50), see);
  assert.equal(last.length, 1, 'where it stood');
});

test('people come, change, wave and go, and take everything with them', async (t) => {
  const s = await evening(t, { people: ['Ada', 'Bo'] }), [ada, bo] = s.others;
  s.camera.lookAt(0, 1.7, 0);
  await s.play(1, () => { stand(ada, 0, 0)(); stand(bo, 3, 0)(); });
  const [a, b] = s.made;
  assert.notEqual(a.seed, b.seed);
  assert.ok(Math.abs(b.group.position.x - 3) < 0.01 && b.moved.speed === 0);
  bo.wave(); bo.rename('Bobby');
  assert.equal(bo.dress({ body: 'b', constructor: 'x' }), false); bo.dress({ body: 'b', top: '#5b3a4f', cape: 'red' });
  const width = Math.max(...s.drawn().map((p) => p.width));
  await s.play(1);
  assert.deepEqual([b.played, b.look.body, a.played], [['wave'], 'b', []]);
  assert.deepEqual(b.look, { body: 'b', top: '#5b3a4f' }, 'only parts that the wardrobe has');
  assert.ok(Math.max(...s.drawn().map((p) => p.width)) > width, 'the longer name is on a new slip');
  assert.equal(s.visitors.near({ x: 2, z: 0 })?.name, 'Bobby');
  assert.equal(s.visitors.near({ x: 0.5, z: 0.5 }, 1)?.name, 'Ada');
  assert.equal(s.visitors.near({ x: 0, z: 20 }), null);
  bo.say('Good bye'); await s.play(0.3);
  bo.close(); await s.play(1);
  assert.equal(s.bodies.children.length, 1);
  assert.equal(s.slips.children.length - s.spare, 1, 'only the name of Ada is left');
  assert.equal(s.visitors.near({ x: 3, z: 0 }, 1), null);
  assert.ok(!s.made.some((hero) => hero.gone), 'the body of Bo is kept for the next one');
  s.visitors.close();
  assert.equal(s.bodies.children.length, 0);
  assert.equal(s.slips.children.length, 0);
  assert.ok(s.made.every((hero) => hero.gone), 'and in the end all of them are given up');
});

test('whoever gets the body of somebody who has left does not go on with the gestures of that one', async (t) => {
  const s = await evening(t, { people: ['Ada', 'Bo'] }), [ada, bo] = s.others;
  await s.play(0.5, () => { stand(ada, 0, 0)(); bo.move({ x: 3, z: 0, heading: 0, speed: 2.5 }); });
  bo.say('Good bye'); await s.play(0.4, stand(ada, 0, 0));
  const body = s.made[1];
  assert.ok(body.gesture > 3, 'still talking');
  bo.close(); await s.play(0.5, stand(ada, 0, 0));
  const cy = s.world.visitor('Cy');
  t.after(() => cy.close());
  await s.play(0.5, () => { stand(ada, 0, 0)(); cy.frameAt(s.world.now); stand(cy, -3, 0)(); });
  assert.ok(s.made.length === 2 && body.group.parent && body.moved.speed === 0, 'Cy wears the body of Bo');
  assert.ok(body.gesture <= 0, `goes on for ${body.gesture} s`);
});

/** What three does with a picture, as far as new things go: when it meets one for the first time, it asks for a program. */
function pretendRenderer() {
  const known = new Set(), asked = [], open = [];
  const renderer = { backend: { createRenderPipeline({ object }, promises) { asked.push([object.name, Array.isArray(promises)]); promises?.push(new Promise((ok) => open.push(ok))); } } };
  return {
    renderer, asked,
    draw(group) { group.traverseVisible((o) => { if (!o.isMesh) return; o.onBeforeRender(renderer); if (!known.has(o)) { known.add(o); renderer.backend.createRenderPipeline({ object: o }, null); } }); },
    finish: () => open.splice(0).forEach((ok) => ok()),
  };
}

test('programs for our things are compiled beside the pictures, everybody else\'s as before', async () => {
  const usual = function (thing, promises) { calls.push([thing.object, promises, this]); if (promises) for (const p of waits.splice(0)) promises.push(p); };
  const calls = [], waits = [], backend = { createRenderPipeline: usual }, compiling = compileBeside((object) => object === 'coat');
  for (const odd of [null, {}, { backend: {} }]) compiling.watch(odd);
  compiling.watch({ backend }); compiling.watch({ backend });
  const list = [];
  backend.createRenderPipeline({ object: 'house' }, null); backend.createRenderPipeline({ object: 'coat' }, list); // the second as in compileAsync()
  assert.deepEqual(calls, [['house', null, backend], ['coat', list, backend]]);
  assert.equal(compiling.busy, false);
  let done, fail;
  waits.push(new Promise((ok) => { done = ok; }), new Promise((_, no) => { fail = no; }));
  backend.createRenderPipeline({ object: 'coat' }, null);
  assert.ok(Array.isArray(calls[2][1]) && calls[2][1] !== list && compiling.busy);
  done(); await new Promise(setImmediate); assert.ok(compiling.busy, 'one of two is not enough');
  fail(new Error('a program with a mistake')); await new Promise(setImmediate); assert.equal(compiling.busy, false, 'and a mistake does not last for ever');
  compiling.close();
  assert.equal(backend.createRenderPipeline, usual);
});

test('new clothes come one piece per picture and show when all of them are ready; until then the old ones stay on', async (t) => {
  const made = [], names = ['skin', 'coat', 'hoodie', 'shoes'], wear = (pieces, { topStyle }) => pieces.forEach((p) => { p.visible = p.name === 'skin' || p.name === 'shoes' || p.name === topStyle; });
  const make = async ({ look }) => {
    const pieces = names.map((name) => Object.assign(new Mesh(), { name })), hero = { pieces, group: new Group().add(...pieces), height: 1.8, async setLook(l) { wear(pieces, l); }, move() {}, play() {}, update() {} };
    pieces[0].frustumCulled = false; // the wardrobe has its reasons
    wear(pieces, look); made.push(hero);
    return hero;
  };
  const s = await evening(t, { people: ['Ada', 'Bo'], make }), [ada, bo] = s.others, three = pretendRenderer(), usual = three.renderer.backend.createRenderPipeline, seen = [];
  ada.dress({ topStyle: 'coat' }); bo.dress({ topStyle: 'coat' });
  const on = (hero) => hero.pieces.filter((p) => p.visible).map((p) => p.name).join(), all = () => made.flatMap((hero) => hero.pieces), size = (hero) => (hero.group.visible ? hero.group.scale.x : 0), there = () => made.length === 2 && made.every((hero) => hero.group.parent);
  const look = () => { three.draw(s.visitors.group); if (there()) seen.push({ drawn: all().filter((p) => p.visible).length, sizes: made.map(size) }); };
  await s.play(1, () => { stand(ada, 0, 0)(); stand(bo, 2, 0)(); }, look);
  const [a, b] = made;
  assert.deepEqual([on(a), on(b)], ['skin,coat,shoes', 'skin,coat,shoes']);
  assert.ok(seen.every((now, i) => i === 0 || now.drawn - seen[i - 1].drawn <= 1), 'never two new pieces in one picture');
  assert.ok(seen.every((now) => now.sizes.every((v) => v <= 0.001)), 'too small to be seen while the programs are compiled');
  assert.ok(all().filter((p) => p.visible).every((p) => !p.frustumCulled), 'drawn even behind the camera');
  const beside = (of) => three.asked.filter(([name]) => names.includes(name) === of).map(([, promises]) => promises);
  assert.deepEqual([beside(true), new Set(beside(false))], [Array(6).fill(true), new Set([false])], 'clothes wait beside the pictures, slips do not');
  three.finish(); await s.play(0.5, null, look);
  assert.deepEqual(made.map(size), [1, 1]);
  assert.deepEqual(a.pieces.map((p) => p.frustumCulled), [false, true, true, true], 'as the wardrobe wants it');

  ada.dress({ topStyle: 'hoodie' }); await s.play(1, null, look);
  assert.equal(on(a), 'skin,coat,hoodie,shoes', 'nobody stands there without a coat');
  assert.equal(size(a), 1);
  three.finish(); await s.play(0.1, null, look);
  assert.deepEqual([on(a), on(b)], ['skin,hoodie,shoes', 'skin,coat,shoes']);
  ada.dress({ topStyle: 'coat' }); await s.play(0.2, null, look);
  assert.equal(on(a), 'skin,coat,shoes', 'what was drawn before is ready at once');
  s.visitors.close();
  assert.equal(three.renderer.backend.createRenderPipeline, usual, 'the renderer is as it was');
});

test('nobody has to have a name: then no slip hangs there, talk shows all the same, and a name can come and go', async (t) => {
  const s = await evening(t), [one] = s.others, look = async (seconds) => { const seen = []; await s.play(seconds, stand(one, 0, 0), (slips) => seen.push(...slips)); return seen; };
  s.camera.lookAt(0, 1.7, 0);
  stand(one, 0, 0)(); await s.world.run(200);
  const [person] = s.me.people.values();
  person.name = ''; // as in a world, for somebody without a card
  assert.equal((await look(1)).length, 0);
  one.say('Good evening.');
  const said = await look(1);
  assert.ok(said.length > 30 && said.every((p) => p.talk && Number.isFinite(p.left + p.top)));
  person.name = 'Ada';
  assert.ok((await look(1)).some((p) => !p.talk && p.fade === 1));
  person.name = ''; await look(0.2);
  assert.ok((await look(1)).every((p) => p.talk));
});
test('without a body there is still a name; with less movement wanted nothing fades or grows', async (t) => {
  const warn = console.warn, warned = [];
  console.warn = (text) => warned.push(text);
  t.after(() => { console.warn = warn; });
  const s = await evening(t, { calm: true, make: async () => { throw new Error('no cloth'); } }), [ada] = s.others;
  s.camera.lookAt(0, 1.7, 0);
  const fades = [];
  await s.play(1, stand(ada, 0, 0), (slips) => slips.forEach((p) => fades.push(p.fade)));
  assert.ok(fades.length > 40 && fades.every((f) => f === 1), 'there at once');
  assert.match(warned[0], /could not be made: no cloth/);
});

test('another visitor between the camera and me gives way with everything they wear, and is there again afterwards; face to face they stay', async (t) => {
  const masks = [], make = async ({ look }) => {
    const pieces = ['skin', 'coat', 'glasses'].map((name) => Object.assign(new Mesh(), { name, material: { maskNode: null } })), group = new Group();
    group.add(...pieces); masks.push(...pieces.map((p) => p.material));
    return { group, height: 1.8, look, async setLook() {}, move() {}, play: () => true, update() {} };
  };
  const s = await evening(t, { make }), [ada] = s.others, stand = (x, z) => () => ada.move({ x, z, heading: 0 }), [body] = [s.bodies];
  s.me.move({ x: 0, z: 0, heading: Math.PI });
  s.camera.position.set(0.4, 2.1, 4.7); s.camera.lookAt(0.4, 1.67, 0);
  await s.play(2, stand(0, -1.2));
  assert.equal(body.children[0].visible, true, 'who talks to me stands behind my head in the picture, and stays');
  assert.ok(masks.length === 3 && masks.every((m) => m.maskNode), 'and every piece can give way');
  await s.play(1.5, stand(0.3, 2));
  assert.equal(body.children[0].visible, false, 'between the camera and me there is nobody');
  await s.play(2, stand(-2.6, 0));
  assert.equal(body.children[0].visible, true);
});

test('over the door of a house it says how many are inside, without names, and nothing when they have gone', async (t) => {
  const s = await evening(t, { people: ['Ada', 'Bo'], lots: [HOUSE] }), [ada, bo] = s.others, told = () => s.drawn().filter((p) => Math.abs((p.left + p.right) / 2 - 800) < 3).map((p) => p.mesh.userData.text); // Ada stands farther left, and Bo is not in the picture
  s.camera.position.set(0, 1.7, -14); s.camera.lookAt(0, 1.7, -60);
  const go = (n) => () => { ada.move({ x: -3, z: -28, heading: Math.PI }); bo.move({ x: 20, z: -28, heading: 0 }); [...s.me.people.values()].forEach((p, i) => { p.inside = i < n ? 'h1' : ''; }); };
  await s.play(1, go(0)); assert.deepEqual(told(), []);
  await s.play(1, go(1)); assert.deepEqual(told(), ['1 inside']);
  await s.play(1, go(2)); assert.deepEqual(told(), ['2 inside'], 'also those who are not in the picture themselves');
  await s.play(1, go(0)); assert.deepEqual(told(), []);
  [...s.me.people.values()][0].inside = 'no such house'; await s.play(0.5); assert.deepEqual(told(), []);
});

// ---- who is not in the picture ----

const { around } = await import('../src/ui/others.js');
/** The camera stands 4.7 metres south of me and looks north. */
function looksNorth(yaw = 0) {
  const camera = new PerspectiveCamera(47, 1600 / 900, 0.08, 900), you = { x: 0, z: 0 };
  camera.position.set(Math.sin(yaw) * 4.7, 2.1, Math.cos(yaw) * 4.7); camera.lookAt(0, 1.6, 0); camera.updateMatrixWorld();
  return { camera, you };
}
const robin = (x, z, more) => ({ id: 'r', name: 'Robin', x, z, ...more });

test('whoever is outside of the picture has a slip on the side one has to turn to, with the distance from me', () => {
  const says = (p, view = looksNorth()) => { const f = around([p], view).get('r'); return f ? `${f.side} ${f.arrow} ${f.name}, ${f.far}` : null; };
  assert.equal(says(robin(-30, 2)), 'left ← Robin, 30 m');
  assert.equal(says(robin(41, 0)), 'right → Robin, 40 m');
  assert.equal(says(robin(3, 60)), 'right ↓ Robin, 60 m');
  assert.equal(says(robin(-4, -127)), 'left ↑ Robin, 130 m', 'ahead, but too far to be read');
  assert.equal(says(robin(-30, 2), looksNorth(Math.PI / 2)), null, 'the camera has turned to them');
  assert.equal(says(robin(2, -15)), null);
  assert.equal(says(robin(2, -15, { shows: false })), 'right ↑ Robin, 15 m', 'behind a house');
  assert.equal(says(robin(2, -60, { shows: true })), null);
  assert.equal(says({ ...robin(-30, 2), name: '  ' }), null, 'who has no name wants none');
});

test('at most three slips, the nearest, and nobody changes place or side at every step', () => {
  const view = looksNorth(), people = [50, 20, 35, 28, 90].map((z, i) => ({ id: i, name: `P${i}`, x: 1, z }));
  assert.deepEqual([...around(people, view).keys()], [1, 3, 2]);
  assert.equal(around([], view).size, 0);
  let was = around([robin(0.5, 40)], view), changes = 0;
  for (let i = 0; i < 100; i++) { const next = around([robin(Math.sin(i) * 3, 40)], view, was); if (next.get('r').side !== was.get('r').side) changes++; was = next; }
  assert.equal(changes, 0, 'right behind me');
  let kept = around(people, view); const first = [...kept.keys()].sort().join();
  for (let i = 0; i < 100; i++) { kept = around(people.map((p) => (p.id === 0 ? { ...p, z: 35 + Math.sin(i) * 2 } : p)), view, kept); assert.equal([...kept.keys()].sort().join(), first); }
});
