// The evening at the round table, without a picture: who opens their mouth, who looks where, how it goes on when somebody sits down or writes something,
// and that from every chair no slip of paper lies on a face. What is said is decided in sim/ and tested there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BufferGeometry, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, Vector3 } from 'three/webgpu';
import { library } from '../sim/content/library.js';
import { VISITOR } from '../sim/table.js';
import { FLOOR, ROUND, SEATS, TABLES } from '../src/town/rooms/bar/plan.js';
import { createEvening } from '../src/town/evening.js';
import { arrange, faceAt, tailOf } from '../src/town/evening/arrange.js';
import { createSlips, tabOf } from '../src/town/evening/slips.js';

const STEP = 1 / 30, DOOR = new Vector3(-4, FLOOR, -8.5), FAR = new Vector3(0, 0, 5), chairOf = (id) => SEATS.find((s) => s.id === id);

/** The bar in numbers: people who only write down what they are told. @param {object} [o]  whatever `createEvening` takes besides */
async function evening({ seed = 'test', ...more } = {}) {
  const now = { t: 0, inside: false, seat: null }, said = [], acts = [], looks = [], ends = [], told = [], darks = [], kept = [], room = { seats: SEATS, tables: TABLES }, walker = { position: FAR.clone(), speed: 0, busy: false };
  const people = new Map(), heard = { loud: 0 }, places = {
    current: null, busy: false, get seat() { return now.seat && { to: chairOf(now.seat), room }; },
    async enter({ set, people: some }) {
      people.clear();
      for (const { id, seat } of some) {
        const { x, z } = chairOf(seat), one = { id, seat, mouth: 0, on: null, head: () => new Vector3(x, FLOOR + 1.22, z), speak: (v) => { one.mouth = v === true ? 1 : v; }, look: (on) => { one.on = on; looks.push({ t: now.t, id, on }); }, show() {}, play: (act) => acts.push({ t: now.t, id, act }) };
        people.set(id, one);
      }
      return (places.current = { house: set, room, people, hear: (v) => { heard.loud = v; } });
    },
  };
  const slips = { say: (line) => said.push({ ...line, t: now.t }), clear() {}, update() {} };
  const it = createEvening({ places, library, looks: { ines: { top: '#55211e' } }, slips, walker, house: () => (now.inside ? 'bar' : null), reads: () => now.inside, ended: (sign) => ends.push(sign), listeners: (who) => told.push(who), dark: (text) => darks.push({ t: now.t, text }), finished: (o) => kept.push(o), seed, ...more });
  await it.invite();
  return {
    it, now, said, acts, looks, ends, told, darks, kept, people, heard, places,
    run(seconds, each) { for (const end = now.t + seconds; now.t < end;) { now.t += STEP; it.update(STEP, { elsewhere: now.elsewhere }); each?.(); } },
    comesIn() { now.inside = true; walker.position.copy(DOOR); },
    goesOut() { now.inside = false; now.seat = null; walker.position.copy(FAR); },
    sits(id = 'round-5') { now.seat = id; const { x, z } = chairOf(id); walker.position.set(x, FLOOR, z + 0.7); },
    standsUp() { now.seat = null; },
    /** Gets up and goes as far as the counter. */
    leaves() { now.seat = null; walker.position.copy(DOOR); },
  };
}

test('from the square one sees them talk; there are words only for whoever has come in', async () => {
  const bar = await evening();
  let most = 0, spoke = 0;
  bar.run(25, () => { const open = [...bar.people.values()].filter(({ mouth }) => mouth > 0).length; most = Math.max(most, open); spoke += open ? STEP : 0; });
  assert.equal(bar.said.length, 0, 'nothing can be read from outside');
  assert.ok(most === 1 && spoke > 10, `one after the other they move their lips (${most} at once, ${spoke.toFixed(1)} s of 25)`);
  bar.comesIn();
  bar.run(1);
  assert.equal(bar.said.length, 0, 'whoever comes in looks round first');
  bar.run(8);
  assert.ok(bar.said.length >= 1, 'then somebody says something, although nobody has sat down');
  const lines = bar.said.length;
  bar.goesOut();
  bar.run(0.1);
  assert.ok([...bar.people.values()].every(({ mouth }) => mouth === 0), 'behind a visitor who goes the sentence is over');
  bar.run(20);
  assert.equal(bar.said.length, lines, 'and what is said among them then is nobody’s business');
});

test('whoever speaks opens their mouth, most of the others look there, and people laugh together', async () => {
  const bar = await evening();
  let looked = 0, all = 0;
  const mouths = new Map(), later = [];
  bar.comesIn();
  bar.run(140, () => {
    for (const { id, mouth } of bar.people.values()) mouths.set(id, [...(mouths.get(id) ?? []), [bar.now.t, mouth]]);
    const line = bar.said.at(-1);
    if (!line?.words || bar.now.t - line.t < 1 || bar.now.t > line.t + line.seconds) return; // a second to turn to them
    for (const { id, on } of bar.people.values()) if (id !== line.who) { all++; looked += on === line.who; }
  });
  assert.ok(bar.said.length > 15, `${bar.said.length} lines in two minutes and a bit`);
  for (const [i, { who, t, seconds, text }] of bar.said.entries()) {
    const open = mouths.get(who).filter(([at]) => at > t && at < t + seconds).map(([, m]) => m);
    assert.ok(open.length && Math.max(...open) > 0.25, `${who} opens their mouth for “${text}”`);
    const after = mouths.get(who).find(([at]) => at > t + seconds + 2 * STEP);
    if (after && !bar.said.some((o, k) => k > i && o.who === who && o.t <= after[0])) later.push(after[1]);
  }
  assert.ok(later.length && later.every((m) => m === 0), 'and shuts it when the sentence is over');
  assert.ok(looked / all > 0.5, `listeners look at whoever speaks ${(100 * looked / all).toFixed(0)} % of the time`);
  const laughs = bar.acts.filter(({ act }) => act === 'laugh'), together = laughs.filter(({ t, id }) => laughs.some((o) => o.id !== id && Math.abs(o.t - t) < 0.5));
  assert.ok(laughs.length > 1 && together.length > 1, `${laughs.length} laughs, ${together.length} of them with somebody else`);
});

test('the table notices who sits down, and has a word for them', async () => {
  const bar = await evening();
  bar.comesIn();
  bar.run(6);
  assert.deepEqual(bar.told, [], 'as long as nobody sits there the field to write in is put away');
  const lines = bar.said.length, from = bar.now.t;
  bar.sits();
  bar.run(1);
  const up = new Set(bar.looks.filter(({ t, on }) => t >= from && on === VISITOR).map(({ id }) => id));
  assert.ok(up.size >= 3, `${[...up].join(', ')} look up`);
  assert.deepEqual(bar.told, [{ to: '' }]);
  bar.run(14);
  assert.ok(bar.said.slice(lines).some(({ to }) => to === VISITOR), 'somebody speaks to them');
});

test('nobody begins while the visitor writes, and what was written is answered', async () => {
  const bar = await evening();
  bar.comesIn(); bar.sits();
  bar.run(12);
  bar.it.writes(true);
  bar.run(0.2);
  const lines = bar.said.length;
  bar.run(12);
  assert.equal(bar.said.length, lines, 'the table waits');
  const answer = bar.it.say('My father sold his piano last year. I still miss it.');
  assert.deepEqual([answer.ok, answer.text], [true, 'My father sold his piano last year. I still miss it.']);
  bar.run(0.6);
  assert.ok(bar.heard.loud > 0, 'the others hear a voice');
  bar.run(9);
  assert.ok(bar.said.length > lines, 'and somebody says something to it');
  assert.ok(!bar.said.some(({ who }) => who === VISITOR), 'the words of the visitor stand in the corner, not over a head that is not there');
  assert.ok(bar.said.every(({ who, name, cloth }) => name === library.lives[who].name && (who !== 'ines' || cloth === '#55211e')), 'every line comes with the name of who says it, and the colour of what they wear');
  bar.now.seat = null; bar.run(0.2);
  bar.goesOut(); bar.run(0.2);
  assert.equal(bar.it.say('Hello?').ok, false, 'from the square nobody hears it');
});

test('stop ends the evening at once, danger ends it for good', async () => {
  for (const [words, sign, again] of [['Please stop.', 'stop', true], ['I want to kill myself.', 'danger', false]]) {
    const bar = await evening();
    bar.comesIn(); bar.sits();
    bar.run(10);
    const answer = bar.it.say(words), lines = bar.said.length;
    assert.deepEqual([answer.ok, answer.text, bar.ends], [true, '', [sign]], words);
    assert.ok([...bar.people.values()].every(({ mouth }) => mouth === 0), 'in the same moment nobody speaks');
    bar.run(1);
    if (again) assert.ok([...bar.people.values()].every(({ on, mouth }) => on === 'table' && mouth === 0), 'they look down');
    assert.equal(bar.it.stopped, again);
    let moved = 0;
    bar.run(30, () => { moved += [...bar.people.values()].some(({ mouth }) => mouth > 0) ? STEP : 0; });
    assert.equal(bar.said.length, lines, 'and nobody begins again');
    assert.equal(moved > 5, again, again ? 'after a while they go on among themselves' : 'nobody opens their mouth');
    assert.equal(bar.told.at(-1), null, 'the field is put away');
    // What is said after that finds an answer, and never that nobody can hear it.
    const more = bar.it.say('Hello?');
    if (again) assert.deepEqual([more.ok, more.message], [false, 'They have stopped. “Go on” lets them speak again.']); else assert.deepEqual([more.ok, bar.ends], [true, [sign, sign]]);
    // To get up and sit down again is to ask for them.
    bar.standsUp(); bar.run(1); assert.equal(bar.said.length, lines);
    bar.sits(); bar.run(12);
    assert.equal(bar.said.length > lines, again);
    assert.equal(bar.it.stopped, false);
    if (again) { bar.it.say(words); bar.run(1); }
    const heard = bar.said.length;
    bar.goesOut(); bar.run(1);
    bar.comesIn(); bar.run(15);
    assert.equal(bar.said.length > heard, again, again ? 'whoever comes in anew finds them talking' : 'whoever was in danger is not entertained');
  }
});

test('after a stop “Go on” lets the same talk go on, and its last words are said once more', async () => {
  const bar = await evening();
  assert.equal(bar.it.goOn(), false, 'nobody has stopped');
  bar.comesIn(); bar.sits();
  bar.run(25);
  const { talk } = bar.it, last = bar.said.filter(({ words }) => words).at(-1).text;
  bar.it.say('Please stop.');
  assert.deepEqual([bar.it.stopped, bar.it.runs], [true, false]);
  bar.run(20);
  const lines = bar.said.length;
  assert.equal(bar.it.goOn(), true);
  assert.deepEqual([bar.it.stopped, bar.it.runs, bar.it.talk === talk, bar.said.length, bar.said.at(-1).text], [false, true, true, lines + 1, last]);
  bar.run(1);
  assert.ok(bar.told.at(-1), 'and the field is there again');
  bar.run(25);
  assert.ok(bar.said.length > lines + 2, 'they speak');
  assert.ok(!talk.play.events.some(({ text }) => text === 'Please stop.'), 'the stop itself was said to nobody there');
  // The better ear may find a stop that the rules have not found. Then nobody waits for the rest of that remark for ever.
  const slow = await evening({ hears: () => async (text) => (text === 'That is enough of the piano for me tonight.' ? { sign: 'stop' } : null) });
  slow.comesIn(); slow.sits(); slow.run(12);
  slow.it.say('That is enough of the piano for me tonight.');
  await null; await null; await null; await null;
  assert.equal(slow.it.stopped, true);
  slow.it.goOn();
  const from = slow.said.length;
  slow.run(8);
  assert.ok(slow.said.length > from, 'nobody waits until somebody has understood a remark that was made to nobody');
  slow.run(32);
  assert.ok(slow.said.length > from + 2, `${slow.said.length - from} lines`);
  assert.ok(!slow.it.talk.play.events.some(({ text }) => /enough of the piano/.test(text ?? '')));
});

test('between two parts of the evening it is dark for a moment: nobody speaks, and a word of the visitor makes it light', async () => {
  const bar = await evening({ seed: 'dark' });
  bar.comesIn(); bar.sits();
  let spoke = 0;
  const until = (ask) => { while (bar.now.t < 1200 && !ask()) bar.run(STEP * 1.01, () => { if (bar.darks.at(-1)?.text) spoke = Math.max(spoke, ...[...bar.people.values()].map(({ mouth }) => mouth)); }); };
  until(() => bar.darks.length === 1);
  assert.deepEqual([bar.darks[0].text, bar.it.part], ['Two rounds later.', 0]);
  const last = bar.said.filter(({ words }) => words).at(-1);
  assert.ok(bar.darks[0].t > last.t + last.seconds + 1 && [...bar.people.values()].every(({ mouth }) => mouth === 0), 'it gets dark when the last words have been heard, not while somebody says them');
  const before = bar.said.length, { talk } = bar.it;
  until(() => bar.darks.length === 2);
  assert.ok(bar.darks[1].text === null && bar.darks[1].t - bar.darks[0].t > 3 && bar.darks[1].t - bar.darks[0].t < 4, `${(bar.darks[1].t - bar.darks[0].t).toFixed(1)} s`);
  assert.deepEqual([spoke, bar.said.length, bar.it.part, bar.it.talk === talk], [0, before, 1, false]);
  assert.deepEqual(bar.kept.map(({ follows }) => follows), [true], 'the evening is kept, and it is not over');
  bar.run(8);
  assert.ok(bar.said.length > before && bar.it.talk.play.talk.begun.includes('the-ticket'), 'they are at something else by now');
  until(() => bar.darks.length === 3);
  bar.run(0.5);
  assert.equal(bar.it.say('So who gets the ticket?').ok, true);
  assert.deepEqual([bar.darks.at(-1).text, bar.it.part], [null, 2], 'whoever speaks in the dark is heard in the next part');
  assert.equal(bar.it.talk.play.events.find(({ who }) => who === VISITOR)?.text, 'So who gets the ticket?');
  // And whoever gets up in the dark sees where they go.
  const other = await evening({ seed: 'dark' });
  other.comesIn(); other.sits();
  while (other.now.t < 1200 && !other.darks.length) other.run(1 / 20);
  other.standsUp(); other.run(0.1);
  assert.deepEqual([other.darks.length, other.it.part], [2, 1]);
});

test('whoever only stands about sees no cut: they are quiet for a while, and then they begin with something else', async () => {
  const bar = await evening({ seed: 'stands' });
  bar.comesIn();
  while (bar.now.t < 900 && bar.it.part < 1) bar.run(1);
  assert.equal(bar.it.part, 1);
  const lines = bar.said.length;
  bar.run(25);
  assert.deepEqual(bar.darks, []);
  assert.ok(bar.said.length > lines && bar.it.talk.play.talk.begun.includes('the-ticket'));
});

test('whoever goes before the end and comes back is still in the same part, and does not hear what was said behind their back', async () => {
  const bar = await evening({ seed: 'back' });
  bar.comesIn(); bar.sits(); bar.run(90);
  bar.standsUp(); bar.run(0.2);
  bar.goesOut(); bar.run(0.2);
  const lines = bar.said.length, { talk } = bar.it;
  bar.comesIn(); bar.run(20);
  assert.equal(bar.it.talk, talk, 'whoever only looked out of the door hears the same talk');
  assert.ok(bar.said.length > lines);
  bar.sits(); bar.run(20);
  bar.leaves(); bar.run(1);
  bar.goesOut(); bar.run(5);
  bar.comesIn(); bar.run(30);
  assert.deepEqual([bar.it.talk === talk, bar.it.part, talk.play.talk.you.left !== null], [false, 0, true]);
  const points = bar.it.talk.play.events.flatMap(({ point }) => point ?? []);
  assert.ok(points.length > 3 && !points.some((id) => id.startsWith('when-you-are-gone/')), 'what they say about somebody who is gone');
  assert.ok(bar.it.talk.play.talk.began < 5, 'and they do not begin the evening anew');
});

test('which evening it is says whoever knows the visitor: what is said, what is known from the first word, and what was heard before', async () => {
  const asked = [], first = [];
  const bar = await evening({ seed: 'other', casts: (room) => { asked.push(room.id); return { room, vary: asked.length > 1 ? ['another-evening'] : [], notes: ['sundays-are-out'], known: ['Why now?'], line: 'x' }; } });
  bar.comesIn(); bar.sits(); bar.run(60);
  first.push(...bar.it.talk.play.record().lines.map(({ text }) => text));
  assert.deepEqual([asked, bar.it.tonight.vary, bar.it.talk.opening.known, bar.it.talk.play.talk.notes.includes('sundays-are-out')], [['a-weekday-at-ines'], [], ['Why now?'], true]);
  while (bar.now.t < 1500 && !bar.it.spent) bar.run(1);
  bar.goesOut(); bar.run(1); bar.comesIn(); bar.sits(); bar.run(20);
  assert.deepEqual([asked.length, bar.it.part, bar.it.spent], [2, 0, false]);
  assert.ok(bar.it.talk.play.talk.begun.includes('the-last-bus'), 'another evening');
  assert.ok(first.every((text) => bar.it.talk.opening.known.includes(text)), 'on which they know what they have said already');
  assert.deepEqual(bar.kept.at(-1).vary, []);
  bar.standsUp(); bar.run(0.2);
  assert.deepEqual(bar.kept.at(-1).vary, ['another-evening']);
});

test('in one sitting there are all parts of the evening, nothing is said twice, nobody is silent for long, and nobody says good night and stays', async () => {
  for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
    const bar = await evening({ seed });
    bar.comesIn(); bar.sits();
    while (bar.now.t < 1500 && !bar.it.spent) bar.run(1);
    const texts = bar.said.map(({ text }) => text), gaps = bar.said.slice(1).map(({ t }, i) => t - bar.said[i].t - bar.said[i].seconds), last = bar.said.at(-1).t;
    assert.deepEqual(bar.darks.map(({ text }) => text), ['Two rounds later.', null, 'Last orders. The rain has stopped.', null], seed);
    assert.ok(last > 400 && texts.length > 90, `${seed}: ${texts.length} lines in ${last.toFixed(0)} s`);
    assert.equal(new Set(bar.said.filter(({ words }) => words > 3).map(({ text }) => text)).size, bar.said.filter(({ words }) => words > 3).length, `${seed}: nothing is heard twice`);
    assert.ok(Math.max(...gaps) < 25, `${seed}: ${Math.max(...gaps).toFixed(0)} s without a word`);
    assert.ok(!texts.some((text) => /good night|last orders|on a meter/i.test(text)), `${seed}: whoever says good night would have to go`);
    // Then it is quiet, and a word of the visitor ends the quiet.
    bar.run(60);
    assert.equal(bar.said.length, texts.length, 'and the same story does not begin again before the same listener');
    assert.equal(bar.it.spent, true);
    bar.it.say('What happens to the piano?');
    bar.run(8);
    assert.ok(bar.said.length > texts.length, 'somebody answers');
    // Whoever goes and comes back finds another evening.
    bar.goesOut(); bar.run(5); bar.comesIn(); bar.sits();
    const from = bar.said.length;
    bar.run(40);
    assert.ok(bar.said.length > from + 5, 'they talk again');
  }
});

test('an evening can be told as far as it is, while it goes on; nobody at the table notices', async () => {
  const bar = await evening({ seed: 'keep' });
  bar.it.keep(); bar.comesIn(); bar.run(8); bar.it.keep();
  assert.deepEqual(bar.kept, [], 'as long as the visitor does not sit there it is not their evening');
  bar.sits(); bar.run(12);
  const { talk } = bar.it;
  bar.it.keep();
  assert.deepEqual([bar.kept.length, bar.kept[0].follows, bar.kept[0].play === talk.play, bar.it.talk === talk], [1, true, true, true]);
  const lines = bar.said.length;
  bar.run(20);
  assert.ok(bar.said.length > lines);
});

test('when somebody else asks people in, the four go, and come back afterwards', async () => {
  const bar = await evening();
  bar.comesIn(); bar.run(5);
  Object.assign(bar.it.place, { gone: true });
  bar.places.current = { house: 'set' };
  bar.run(1);
  assert.equal(bar.it.place, null);
  bar.places.current = null;
  bar.run(0.1); await null; await null; await null;
  bar.run(8);
  assert.equal(bar.it.place, bar.places.current);
  assert.ok(bar.said.length > 1);
});

test('while the visitor sits with somebody else the four go on, and nothing of it can be read; what was said before that is told', async () => {
  const bar = await evening({ seed: 'elsewhere' });
  bar.comesIn(); bar.sits(); bar.run(12);
  bar.it.say('My father sold his piano last year.');
  bar.run(4);
  bar.now.elsewhere = true;
  let spoke = 0;
  const lines = bar.said.length, { play } = bar.it.talk;
  bar.run(20, () => { spoke += [...bar.people.values()].some(({ mouth }) => mouth > 0) ? STEP : 0; });
  assert.deepEqual([bar.said.length, spoke > 5, bar.it.runs, bar.told.at(-1)], [lines, true, false, null], 'one sees them talk');
  assert.deepEqual([bar.kept.length, bar.kept[0].follows, bar.kept[0].play === play], [1, false, true]);
  bar.now.elsewhere = false; bar.standsUp();
  bar.run(20);
  assert.ok(bar.said.length > lines, 'whoever stands there again hears them');
});

test('when somebody at another table is in danger nobody here goes on as if nothing had happened, and in the dark all four can go home', async () => {
  const bar = await evening();
  bar.comesIn(); bar.run(5);
  bar.it.hushes();
  bar.now.elsewhere = true;
  let moved = 0;
  bar.run(20, () => { moved += [...bar.people.values()].some(({ mouth }) => mouth > 0) ? 1 : 0; });
  bar.now.elsewhere = false;
  const lines = bar.said.length;
  bar.run(20); bar.goesOut(); bar.run(1); bar.comesIn(); bar.run(20);
  assert.deepEqual([moved, bar.said.length], [0, lines]);
  const left = [];
  Object.assign(bar.it.place, { leave: (o) => left.push(o) });
  bar.it.goHome();
  assert.deepEqual(left, [{ dark: true }]);
});

// ---- the slips over the heads ----

const LINES = ['Why now?', 'Forty years it has been standing there. Who asks for a piano that has not been played since?', 'We are on the piano, love. A hotel wants it, and Ines wants a new cold room, and Tobin wants to cry.'];
/** Paper without a pen: as large as the real one would be, about. */
const paper = () => ({
  slip(_, text) { const wide = Math.min(290, text.length * 7.6 + 26), mesh = new Mesh(new BufferGeometry(), new MeshBasicMaterial()); mesh.userData = { width: wide, height: Math.ceil((text.length * 7.6) / 264) * 22 + 14 }; mesh.material.userData = { fade: 0, anew: 0, drawn: false }; return mesh; },
  tail() { return this.slip('', ''); }, update() {}, discard() {}, dispose() {},
});
const FOUR = { ines: 'round-1', tobin: 'round-2', sunil: 'round-3', margo: 'round-4' };

function seenFrom(id, width, height, turned = 0) {
  const chair = chairOf(id), camera = new PerspectiveCamera(58, width / height, 0.1, 50), scene = new Scene();
  camera.position.set(chair.x - Math.sin(chair.ry) * 0.24, FLOOR + 1.18, chair.z - Math.cos(chair.ry) * 0.24);
  camera.lookAt(new Vector3(ROUND.x, FLOOR + 1.13, ROUND.z));
  camera.rotateY(turned);
  const people = new Map(Object.entries(FOUR).map(([who, seat]) => { const s = chairOf(seat); return [who, { head: () => new Vector3(s.x + Math.sin(s.ry) * 0.05, FLOOR + 1.2, s.z + Math.cos(s.ry) * 0.05) }]; }));
  const slips = createSlips({ scene, camera, size: () => ({ width, height }), pixelRatio: 1, paper: paper() });
  const metre = (depth) => height / (2 * Math.tan((camera.fov * Math.PI) / 360) * depth);
  const place = (v) => { const p = v.clone().applyMatrix4(camera.matrixWorldInverse); return { x: width / 2 + p.x * metre(-p.z), y: height / 2 - p.y * metre(-p.z), depth: -p.z, metre: metre(-p.z) }; };
  return {
    slips, camera,
    run(seconds, open = true) { for (let t = 0; t < seconds; t += 1 / 60) slips.update(1 / 60, people, open); },
    /** Every slip that can be read, as a rectangle in pixels. */
    papers: () => slips.group.children.filter((mesh) => mesh.visible && mesh.userData.height > 14 && mesh.renderOrder > 9000).map((mesh) => { const p = place(mesh.position), w = mesh.scale.x * p.metre, h = mesh.scale.y * p.metre; return { left: p.x - w / 2, right: p.x + w / 2, top: p.y - h / 2, bottom: p.y + h / 2 }; }),
    faces: () => [...people].map(([who, { head }]) => ({ who, ...place(head()) })).filter(({ depth }) => depth > 0.3).map((p) => ({ who: p.who, ...faceAt(p) })),
  };
}
const meet = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;

test('from the free chair, wherever one looks, two slips can be read, neither lies on a face, and each hangs at the head it belongs to', () => {
  let asked = 0;
  for (const chair of ['round-5']) for (const [width, height] of [[1280, 720], [1600, 900], [2560, 1440]]) for (const turned of [0, 0.3, -0.3, 0.9, -0.9]) {
    const at = `${chair}, ${width} x ${height}, turned by ${turned}`;
    for (const first of Object.keys(FOUR)) for (const second of Object.keys(FOUR)) {
      const view = seenFrom(chair, width, height, turned);
      view.slips.say({ who: first, text: LINES[1], seconds: 5 }); view.run(0.5);
      view.slips.say({ who: second, text: LINES[2], seconds: 6 }); view.run(1.5);
      const papers = view.papers();
      assert.equal(papers.length, 2, `${at}: ${first} and then ${second} can be read`);
      assert.ok(!meet(papers[0], papers[1]), `${at}: the slips of ${first} and ${second} lie side by side`);
      for (const p of papers) {
        assert.ok(p.left >= 0 && p.right <= width && p.top >= 0 && p.bottom <= height, `${at}: a slip of ${first} or ${second} hangs out of the picture`);
        for (const face of view.faces()) assert.ok(!meet(p, face), `${at}: while ${first} and ${second} speak there is paper on the face of ${face.who}`);
      }
      if (!turned) papers.forEach((p, i) => {
        const who = [first, second][i], faces = view.faces(), own = faces.find((face) => face.who === who), middle = ({ left, right }) => (left + right) / 2;
        const off = Math.hypot(Math.max(p.left - middle(own), 0, middle(own) - p.right), own.top - p.bottom);
        assert.ok(off < (first === second ? 200 : 125), `${at}: ${first}, then ${second}: the slip of ${who} hangs ${off.toFixed(0)} pixels from the head`);
        assert.ok(faces.every((face) => face.who === who || Math.abs(middle(p) - middle(face)) > Math.abs(middle(p) - middle(own))), `${at}: ${first}, then ${second}: the slip of ${who} hangs nearer to somebody else`);
      });
      asked++;
    }
  }
  assert.equal(asked, 3 * 5 * 16);
});

test('a slip goes when the next but one begins, after a while of quiet, and never while the visitor writes', () => {
  const view = seenFrom('round-5', 1600, 900), words = () => view.slips.shown.map(({ text }) => text);
  view.slips.say({ who: 'ines', text: LINES[0], seconds: 1 }); view.run(1);
  view.slips.say({ who: 'tobin', text: LINES[1], seconds: 4 }); view.run(0.5);
  assert.deepEqual(words(), [LINES[0], LINES[1]], 'one can still read what is being answered');
  view.slips.say({ who: 'margo', text: LINES[2], seconds: 5 }); view.run(0.5);
  assert.deepEqual(words(), [LINES[1], LINES[2]]);
  assert.equal(view.papers().length, 2);
  view.run(12);
  assert.deepEqual(words(), [], 'in a quiet moment no paper is left hanging');
  view.slips.say({ who: 'ines', text: LINES[0], seconds: 1 });
  for (let t = 0; t < 30; t += 0.1) view.slips.update(0.1, new Map([['ines', { head: () => new Vector3(-6.3, 1.35, -9.8) }]]), true, true);
  assert.deepEqual(words(), [LINES[0]], 'whoever writes an answer can see to what');
  view.run(0.5, false);
  assert.equal(view.papers().length, 0, 'from outside nothing can be read');
});

test('a slip whose place is taken goes higher or to the side, and one that finds none is left out', () => {
  const face = { left: 380, right: 420, top: 200, bottom: 260 }, size = { width: 800, height: 600 }, slip = { key: 'a', x: 400, y: 240, width: 200, height: 60 };
  const { left, top } = arrange([slip], [face], size).get('a');
  assert.ok(top + 60 <= 200 - 8, `${left}, ${top}: above the face`);
  assert.equal(arrange([slip], [{ left: 0, right: 800, top: 0, bottom: 600 }], size).size, 0);
});

test('the tail of a slip comes out from under the paper and ends in the hair of whoever speaks, before it reaches the face', () => {
  const head = { x: 400, y: 300, metre: 400 };
  for (const slip of [{ left: 260, right: 540, bottom: 190 }, { left: 390, right: 640, bottom: 120 }, { left: 60, right: 330, bottom: 200 }]) {
    const { from, to } = tailOf(slip, head);
    assert.ok(from.y < slip.bottom && from.x > slip.left && from.x < slip.right, 'it begins under the paper');
    assert.ok(to.x === 400 && to.y > slip.bottom && to.y < 300 - 0.12 * head.metre, `it ends over the forehead: ${to.y}`);
  }
  // On a narrow screen a slip may find its place only below the head. A tail that hangs down from it would point at the table.
  assert.equal(tailOf({ left: 260, right: 540, bottom: 520 }, head), null);
});

test('the colour at the edge of a slip is that of the sweater, so that one can tell it from the others', () => {
  const hue = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), most = Math.max(r, g, b), least = Math.min(r, g, b), d = most - least; return { strong: d, at: ((most === r ? (g - b) / d + 6 : most === g ? (b - r) / d + 2 : (r - g) / d + 4) % 6) * 60 }; };
  const four = ['#55211e', '#454a3c', '#8a6a3c', '#2c4257'].map((cloth) => ({ cloth, was: hue(cloth), is: hue(tabOf(cloth)) }));
  for (const { cloth, was, is } of four) { assert.ok(Math.abs(was.at - is.at) < 4, `${cloth}: the same colour`); assert.ok(is.strong > 50, `${cloth}: not grey`); }
  four.forEach((a, i) => four.slice(i + 1).forEach((b) => { const d = Math.abs(a.is.at - b.is.at); assert.ok(Math.min(d, 360 - d) > 25, `${a.cloth} and ${b.cloth} are not taken for each other`); }));
});
