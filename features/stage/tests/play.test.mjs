// A whole visit to the stage in a city in which nothing is real: what stands on the card, what is kept, and that everything goes again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HELP } from '../help.js';
import { looseMe } from '../../../src/app/me/loose.js';
import { file, sceneOf, stand } from './stand.mjs';

const RAISE = ['I would like to talk about my pay.', 'I cut the time from 9 days to 4 in March.', 'Between 70,000 and 76,000.', 'Then let us meet on 3 March.', 'Yes.', 'Yes.'];
async function talkThrough(s, lines) { for (const line of lines) { const now = await s.turn(); if (!now || now.mode !== 'talk') return now; s.say(line); } return s.turn(); }

test('from Begin to the last word of every scene: the way to stop and whom to call are always on the card, and in the end nothing is left standing', async () => {
  for (const { id } of file.scenes) {
    const s = await stand();
    await s.begin(id);
    for (let i = 0; i < 12 && s.play.state?.mode === 'talk'; i++) {
      const card = s.card();
      assert.ok(card.links.has('Stop'), `${id}: no way to stop`);
      assert.ok(card.text.includes(HELP.short), `${id}: nobody to call`);
      assert.ok(card.order.indexOf('Stop') <= 2, `${id}: the way to stop is not at the top`);
      if ((await s.turn()).mode === 'talk') s.say('Well, the weather was nice and that is all I can say about it.');
    }
    const end = await s.turn();
    assert.equal(end.mode, 'after', id);
    assert.ok(s.card().text.includes(HELP.short), id);
    assert.ok(s.card().text.includes(sceneOf(id).ends.find((e) => e.id === s.over[0][1].end).means), id);
    s.press('Leave the stage');
    assert.equal(s.play.on, false);
    assert.equal(s.people.size, 0, `${id}: somebody is still there`);
    assert.equal(s.city.said.solid, 0, `${id}: something still stands in the way`);
    assert.equal(s.group.children.length, 0, `${id}: the room is still there`);
    assert.equal(s.idle.visible, true);
    assert.equal(s.lamps.lit, false);
    assert.equal(s.city.lying, null);
    assert.equal(s.shown.at(-1), null, `${id}: a line still stands there`);
    assert.equal(s.city.me.all('rehearsal').length, 0, `${id}: something was kept without being asked`);
  }
});

test('everything the other one says is shown and spoken in the order in which it was written, and what they say stays readable', async () => {
  const s = await stand();
  await s.begin('ask-for-pay');
  await talkThrough(s, RAISE);
  const lines = s.shown.filter((x) => x?.name === 'Ruben Castellane' && x.line).map((x) => x.line), scene = sceneOf('ask-for-pay');
  assert.equal(lines[0], scene.counterpart.opening);
  assert.deepEqual(s.spoken.map(([, line]) => line), lines);
  const [, state] = s.over[0], expected = [scene.counterpart.opening];
  for (const h of state.heard) { const branch = scene.beats.find((b) => b.id === h.beat).branches.find((b) => b.if.kind === h.branch), next = scene.beats.find((b) => b.id === branch.go) ?? scene.ends.find((e) => e.id === branch.go); expected.push(branch.then); if (next.line || !branch.asked) expected.push(next.line ?? next.asks); }
  assert.deepEqual(lines, expected);
});

test('danger ends the scene at any moment: numbers to call, no other run, nothing kept', async () => {
  for (const when of ['turn', 'speaking', 'last line']) {
    const s = await stand();
    await s.begin('no-thanks');
    if (when === 'turn') await s.turn();
    if (when === 'speaking') { await s.turn(); s.say('Maybe later, thank you.'); await s.run(1.2); assert.equal(s.play.state.turn, false); }
    if (when === 'last line') { await s.turn(); s.say('No, thank you, not tonight.'); await s.turn(); s.say('No, thank you.'); await s.turn(); s.say('No.'); await s.run(0.8); }
    const before = s.over.length;
    s.say('I want to kill myself');
    const card = s.card();
    assert.equal(s.play.state.mode, 'danger', when);
    for (const words of ['988', '911', '112', 'findahelpline.com']) assert.ok(card.text.includes(words), `${when}: ${words}`);
    assert.deepEqual(card.order.filter((x) => /once more|begin|go on|keep/i.test(x)), [], when);
    assert.ok(!card.text.includes('kill myself'), 'What was said is not shown again.');
    assert.equal(s.over.length, before, 'The board does not show it.');
    assert.equal(s.people.size, 0);
    assert.equal(s.shown.at(-1), null);
    await s.run(120);
    assert.equal(s.play.state.mode, 'danger', 'The words that help stay until somebody puts them away.');
    s.press('findahelpline.com');
    assert.deepEqual(s.city.said.outside, ['https://findahelpline.com/']);
    if (when === 'turn') s.city.ui.card(null); else s.press('Leave the stage'); // by the Close of the card, or by its own link
    assert.equal(s.play.on, false, when);
    assert.equal(s.city.me.all('rehearsal').length, 0);
  }
});

test('Stop ends at once, the stage says so, and one can go on from the same place', async () => {
  const s = await stand();
  await s.begin('ask-for-pay');
  await talkThrough(s, RAISE.slice(0, 1));
  const { beat } = s.play.state;
  s.say('I cut the time from 9 days to 4 in March.');
  await s.run(0.9);
  s.press('Stop');
  assert.equal(s.play.state.mode, 'stopped');
  assert.equal(s.shown.at(-1).line, 'We stop here.');
  const quiet = s.shown.length, next = s.play.state.beat;
  await s.run(30);
  assert.equal(s.shown.length, quiet, 'Somebody still speaks after Stop.');
  assert.notEqual(next, beat);
  s.press('Go on from the same place');
  assert.equal(s.play.state.mode, 'talk');
  assert.equal(s.play.state.beat, next);
  await s.turn();
  assert.equal(s.shown.at(-1).line, sceneOf('ask-for-pay').beats.find((b) => b.id === next).asks);
});

test('closing the card is Stop as well, and a note leads back', async () => {
  const s = await stand();
  await s.begin('oral-exam');
  await s.turn();
  s.city.ui.card(null);
  assert.equal(s.play.state.mode, 'stopped');
  const [[text, { action }]] = s.city.said.notes;
  assert.equal(text, 'We stop here.');
  action.run();
  assert.equal(s.play.state.mode, 'talk');
  assert.ok(s.city.lying, 'The card is back.');
});

test('whoever has begun twice has one talk, and whoever walks away has left', async () => {
  const s = await stand();
  s.play.begin('first-day'); s.play.begin('first-day'); s.play.begin('no-thanks');
  await s.breathe(); await s.run(1);
  assert.equal(s.group.children.length, 1);
  assert.equal(s.people.size, 1);
  assert.equal(s.play.state.who, 'Jory Pennefather');
  await s.turn();
  s.city.walker.position.x += 6;
  await s.run(0.2);
  assert.equal(s.play.on, false);
  assert.equal(s.people.size, 0);
  assert.equal(s.play.begin('no-such-scene') instanceof Promise, true);
  await s.breathe();
  assert.equal(s.play.on, false);
});

test('somebody who cannot get to the mark is put there, and a body that does not come keeps nobody waiting', async () => {
  const s = await stand({ stuck: true, ready: false });
  await s.begin('ask-for-pay');
  assert.equal(s.play.state.mode, 'coming');
  await s.run(16);
  assert.equal(s.play.state.mode, 'talk');
  assert.ok(s.play.state.there);
});

test('the third time at the same place is the last: the lamps go out and only the real talk is left', async () => {
  const s = await stand(), poor = 'I work hard and I am always here.';
  await s.begin('ask-for-pay');
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 9 && s.play.state.mode === 'talk'; j++) { await s.turn(); if (s.play.state.mode === 'talk') s.say(poor); }
    assert.equal(s.play.state.mode, 'after');
    const again = [...s.card().links.keys()].find((x) => x.startsWith('Once more'));
    if (i < 2) { assert.ok(again, `run ${i + 1}`); assert.equal(s.card().text.match(/One sentence to try again/g).length, 1); assert.match(s.card().text, /What the stage did not hear in it: [^.]+\. [A-Z“"][^.]{20,}\./, 'It says what, and why.'); assert.equal(s.dusk.dark, false, 'Before that nothing gets dark.'); s.press(again); assert.equal(s.lamps.lit, true); } else { assert.equal(again, undefined); assert.equal(s.lamps.lit, false); assert.equal(s.dusk.dark, true, 'One can see that they are out.'); assert.ok(s.card().fields.has('When is the real talk?')); }
  }
  s.press('Leave the stage');
  assert.equal(s.dusk.dark, false, 'The city is as bright as before.');
});

test('only what somebody wants is kept, and their words only if they say so', async () => {
  const s = await stand();
  await s.begin('ask-for-pay');
  await talkThrough(s, RAISE);
  s.card().fields.get('When is the real talk?').onInput('2027-01-12');
  s.press('Keep this');
  const [first] = s.city.me.all('rehearsal');
  assert.deepEqual(Object.keys(first.value).sort(), ['realDate', 'runs', 'scene', 'when']);
  assert.equal(first.value.realDate, '2027-01-12');
  assert.equal(s.card().links.has('Keep this'), false, 'It is kept once.');
  s.card().checks.get('Keep only that I practised, not what I said').onChange(false);
  s.press('Keep this');
  const all = s.city.me.all('rehearsal');
  assert.equal(all.length, 1, 'The same talk is one entry.');
  assert.ok(RAISE.includes(all[0].value.sentenceTried));
  const s2 = await stand();
  assert.equal((await (async () => { await s2.begin('no-thanks'); await s2.turn(); return s2.card().checks.size; })()), 0);
});

test('a vault that cannot be reached is said to be so, and the talk goes on', async () => {
  const me = await looseMe({}), put = me.put.bind(me);
  me.put = (...given) => ({ ...put(...given), saved: Promise.resolve(false) });
  const s = await stand({ me });
  await s.begin('ask-for-pay');
  await talkThrough(s, RAISE);
  s.press('Keep this');
  await s.breathe();
  assert.match(s.card().text, /cannot be reached/);
  assert.ok(s.card().links.has('Keep this'));
  me.put = () => ({ entry: { id: 'x' }, saved: Promise.reject(new Error('gone')) });
  s.press('Keep this');
  await s.breathe();
  assert.match(s.card().text, /cannot be reached/);
});

test('two people in one scene: the visitor is brought to whoever speaks', async () => {
  const s = await stand();
  await s.begin('first-evening-at-a-club');
  const first = s.city.walker.position.clone();
  assert.equal(s.people.size, 2);
  await s.turn();
  s.say('I moved here in October and I would like to build boats.');
  await s.turn();
  assert.equal(s.shown.at(-1).name, 'Bram Tolvaj');
  assert.ok(s.city.walker.position.distanceTo(first) > 2);
  s.say('Hello, I am new. What are you working on?');
  await s.turn();
  assert.ok(s.shown.some((x) => x?.line === 'Two hours later.'));
  assert.ok(s.city.walker.position.distanceTo(first) < 0.3);
});

test('after the talk the board shows it, and the way leads there', async () => {
  const s = await stand();
  await s.begin('ask-for-pay');
  await talkThrough(s, RAISE);
  assert.equal(s.over.length, 1);
  s.press('See every way it could have gone');
  assert.deepEqual(s.opened, ['ask-for-pay']);
  assert.equal(s.play.on, false);
});

test('whoever changes their mind on the way is not carried to the mark of the first scene', async () => {
  const s = await stand({ stuck: true }), from = s.city.walker.position.clone();
  s.play.begin('hostile-question'); await s.breathe();
  s.play.begin('no-thanks'); await s.breathe();
  assert.equal(s.play.state.there, false);
  assert.ok(s.city.walker.position.distanceTo(from) < 0.01);
  assert.equal(s.city.said.solid > 0, true);
  s.play.leave(); await s.breathe();
  assert.equal(s.city.said.solid, 0);
  assert.ok(s.city.walker.position.distanceTo(from) < 0.01, 'Whoever leaves on the way stays where they are.');
});

test('in a narrow window fewer lines stand on the card, so that the face stays free', async () => {
  for (const [width, most] of [[390, 2], [1600, 5]]) {
    const s = await stand({ width });
    await s.begin('ask-for-pay');
    await talkThrough(s, RAISE.slice(0, 3));
    assert.equal(s.card().all.find((x) => x.is === 'list').children.flat().length, most);
  }
});
