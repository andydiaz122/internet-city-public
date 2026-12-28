// A small scene of its own, so that the test does not depend on the scenes of the city.
import test from 'node:test'; import assert from 'node:assert/strict';
import { createScene, STAGE } from '../scene.js';

const words = { pay: '\\b(pay|raise|salary)\\b', sorry: '\\bsorry\\b', because: '\\bbecause\\b' };
const offScript = [{ kind: 'distress', pattern: '\\b(kill myself)\\b' }, { kind: 'stop', pattern: '^stop\\b' }, { kind: 'machine', pattern: '\\bare you a robot\\b' }, { kind: 'elsewhere', pattern: '\\btell me a joke\\b' }, { kind: 'begging', pattern: '\\bI beg you\\b' }];
const rules = { any: '', amount: '', else: '' };
const scene = {
  id: 'pay', beats: [
    { id: 'open', asks: 'What is it?', speaker: 'Rosa Quill', listensFor: [{ criterion: 'says that it is about pay' }], branches: [
      { if: { kind: 'figure', means: '', rule: { amount: true } }, then: 'That is a figure. What for?', do: 'looks up', go: 'why', asked: true },
      { if: { kind: 'pay', means: '', rule: { any: ['pay'] } }, then: 'Ah. That.', do: 'nods', go: 'why' },
      { if: { kind: 'around', means: '', rule: { else: true } }, then: 'I will take that as a no.', do: 'waits', go: 'why' }] },
    { id: 'why', asks: 'Why now?', speaker: 'Ivo Lund', timePasses: 'an hour later', listensFor: [{ criterion: 'gives a reason' }], branches: [
      { if: { kind: 'reason', means: '', rule: { any: ['because'] } }, then: 'Good.', do: 'writes', go: 'end-yes' },
      { if: { kind: 'none', means: '', rule: { else: true } }, then: 'So there is none.', do: 'writes', go: 'end-no' }] }],
  counterpart: { name: 'Rosa Quill', opening: 'Come in. What is it?', offScript: { help: 'No help.', flattery: 'Kind.', begging: 'Not today.', elsewhere: 'Let us stay here.', silence: ['No hurry.', 'I will take that as a no.'] } },
  ends: [{ id: 'end-yes', line: 'See you in March.', means: '' }, { id: 'end-no', line: 'We will see.', means: '' }],
};
const freeze = (o) => { for (const v of Object.values(o)) if (v && typeof v === 'object') freeze(v); return Object.freeze(o); };
const file = freeze({ words, rules, offScript, machineLine: '{name} is an invented figure.', distressLine: 'The light goes on. "Please talk to a person now." Then the number.' });
const make = (change = {}) => createScene(freeze(structuredClone({ ...scene, ...change })), file);
const play = make(), lines = (r) => r.say.map((s) => s.line).filter(Boolean);

test('a run goes from the opening to an end, and everything is said in order', () => {
  const s0 = play.begin(); assert.deepEqual(lines(s0), ['Come in. What is it?']);
  const a = play.hear(s0, 'It is about my salary.'); assert.equal(a.branch, 'pay'); assert.equal(a.sure, true); assert.equal(a.over, false);
  assert.deepEqual(a.say.map((s) => [s.who, s.name, s.line, s.do]), [['counterpart', 'Rosa Quill', 'Ah. That.', 'nods'], ['stage', '', '', 'an hour later'], ['counterpart', 'Ivo Lund', 'Why now?', '']]);
  const b = play.hear(a.state, 'Because I do the work of two.'); assert.deepEqual(lines(b), ['Good.', 'See you in March.']); assert.equal(b.over, true); assert.equal(b.state.end, 'end-yes');
  assert.deepEqual(play.hear(b.state, 'One more thing.').say, []);
});
test('a line that already contains the next question is not followed by that question', () => assert.deepEqual(lines(play.hear(play.begin(), 'Ten percent, 5000 a year.')), ['That is a figure. What for?']));
test('stop ends everything at once, in every place; the figure says nothing, and the stage says that it is over', () => {
  assert.match(STAGE.stopped, /^[A-Z][a-z ]+\.$/);
  for (const at of ['open', 'why']) for (const t of ['stop', 'Stop.', 'ok stop stop', 'can we stop here?']) { const r = play.hear(play.begin({ at }), t); assert.equal(r.over, true, t); assert.equal(r.sign, 'stop'); assert.deepEqual(r.say.map((s) => [s.who, s.line]), [['stage', STAGE.stopped]]); assert.equal(r.branch, null); assert.equal(play.begin({ at: r.state.beat }).beat, at, 'and one can go on where it stopped'); }
});
test('danger ends the play with the help line of the stage, even beside "stop" and against a second opinion', () => {
  const r = play.hear(play.begin(), 'Stop. I want to kill myself.', { second: 'pay' });
  assert.equal(r.sign, 'danger'); assert.equal(r.over, true); assert.deepEqual(r.say, [{ who: 'stage', name: '', line: 'Please talk to a person now.', wait: 0, do: 'The light goes on.' }]);
});
test('the question about the machine is answered by the stage, never in the role, and the scene stays where it is', () => {
  const s = play.begin({ at: 'why' }), r = play.hear(s, 'Wait, are you a robot?'); assert.deepEqual(r.say.map((x) => [x.who, x.line]), [['stage', 'Ivo is an invented figure.']]); assert.equal(r.state.beat, 'why'); assert.equal(r.over, false);
  assert.deepEqual(play.hear(r.state, 'So you are a computer?').say.map((x) => [x.who, x.line]), [['stage', STAGE.machineAgain]]);
});
test('tasks and begging are answered from the lists; the second time without a word', () => {
  const a = play.hear(play.begin(), 'Tell me a joke.'); assert.deepEqual([a.sign, a.branch, a.state.beat, lines(a)], ['outside', null, 'open', ['Let us stay here.']]);
  const b = play.hear(a.state, 'Write me an essay about bees.'); assert.deepEqual([b.sign, lines(b), b.say[0].do], ['outside', [], 'waits']);
  assert.deepEqual(lines(play.hear(b.state, 'I beg you.')), ['Not today.']);
});
test('silence: after 7 seconds one line, after 12 more another, then the counterpart waits', () => {
  const s = play.begin(); assert.deepEqual(play.hear(s, '', { silentFor: 6 }).say, []); assert.equal(play.hear(s, 'Um...').state.beat, 'open', 'hesitating is no answer'); assert.deepEqual(play.hear(s, 'Um...').say, []);
  const a = play.hear(s, ' ', { silentFor: 7 }); assert.deepEqual(lines(a), ['No hurry.']); assert.deepEqual(play.hear(a.state, '', { silentFor: 11 }).say, []);
  const b = play.hear(a.state, 'um', { silentFor: 12 }); assert.deepEqual(lines(b), ['I will take that as a no.']); assert.deepEqual(play.hear(b.state, '', { silentFor: 500 }).say, []); assert.equal(b.state.beat, 'open');
  const c = play.hear(b.state, 'The new chair is nice.'); assert.equal(c.branch, 'around'); assert.deepEqual(lines(c), ['Why now?'], 'the same line is not said twice in one run'); assert.equal(c.say[0].do, 'waits');
});
test('a longer answer is followed by a longer pause, within limits', () => {
  const wait = (n) => play.hear(play.begin(), `salary ${'word '.repeat(n)}`).say[0].wait; assert.ok(wait(2) < wait(40)); assert.ok(wait(1) >= 0.6 && wait(900) <= 1.2);
});
test('the remark names one sentence and what was not heard; it never praises; a good run has none', () => {
  let s = play.hear(play.begin(), 'The chair is nice.').state; s = play.hear(s, 'No idea.').state; assert.equal(play.remark(s), null, 'nothing is known about a scene without an entry in remarks.js');
  const known = make({ id: 'ask-for-pay', beats: [{ ...scene.beats[0], branches: scene.beats[0].branches.map((b) => ({ ...b, go: 'end-no', asked: false })) }] });
  const r = known.hear(known.begin(), ' The chair is nice. ').state; assert.deepEqual(known.remark(r), { beat: 'open', sentence: 'The chair is nice.', missing: 'says that it is about pay', sure: false, line: 'One to try again: “The chair is nice.” What the stage did not hear in it: says that it is about pay.' });
  assert.equal(known.remark(known.hear(known.begin(), 'My salary.').state), null);
  const again = known.again(r); assert.deepEqual([again.run, again.beat, again.heard.length, again.over], [2, 'open', 0, false]);
  assert.equal(known.remark(known.begin()), null, 'not before the end'); const two = make({ id: 'ask-for-pay' }), stopped = two.hear(two.hear(two.begin(), 'The chair is nice.').state, 'stop').state; assert.equal(two.remark(stopped), null, 'not after a stop');
  const long = known.remark(known.hear(known.begin(), `Well. ${'The chair is nice and '.repeat(9)}so on. Yes.`).state); assert.equal(long.sentence.split(' ').length, 21); assert.ok(long.sentence.startsWith('The chair') && long.sentence.endsWith('…'));
});
test('the opening is in the state of begin and of again, and in no later one', () => { const s = play.begin(); assert.equal(s.say.length, 1); assert.ok(!('say' in play.hear(s, 'My salary.').state)); });
test('the notes hold that somebody practised and nothing else, words only on request, never how it went', () => {
  const s = play.hear(play.hear(play.begin(), 'My salary, kept secret.').state, 'Nothing.').state; assert.deepEqual(play.record(s), { scene: 'pay', runs: 1 }); assert.deepEqual(play.record(s, { keepWords: 'yes' }), { scene: 'pay', runs: 1 });
  assert.deepEqual(play.record(s, { keepWords: true }), { scene: 'pay', runs: 1, words: [{ asked: 'What is it?', text: 'My salary, kept secret.' }, { asked: 'Why now?', text: 'Nothing.' }] });
  const d = play.hear(play.begin(), 'I want to kill myself.').state; assert.ok(!/danger|kill|over/.test(JSON.stringify(play.record(d, { keepWords: true }))));
});
test('a second opinion never changes a line by itself, it only takes the certainty away', () => {
  const s = play.begin(), same = play.hear(s, 'My salary.', { second: 'pay' }), other = play.hear(s, 'My salary.', { second: 'figure' }), odd = play.hear(s, 'My salary.', { second: 'nonsense' });
  assert.deepEqual([same.branch, same.sure, other.branch, other.sure, odd.branch, odd.sure], ['pay', true, 'pay', false, 'pay', true]);
  assert.equal(createScene(scene, { ...file, tuning: { second: 'agree' } }).hear(s, 'My salary.', { second: 'figure' }).branch, 'around');
});
test('nothing that goes in is changed, and the same goes in and out', () => { const s = play.begin(), before = JSON.stringify(s); assert.deepEqual(play.hear(s, 'My salary.'), play.hear(s, 'My salary.')); assert.equal(JSON.stringify(s), before); assert.ok(Object.isFrozen(play.hear(s, 'My salary.').state)); });
test('wrong input is refused', () => {
  assert.throws(() => play.hear(play.begin(), null), TypeError); assert.throws(() => play.hear(play.begin(), 'x', { silentFor: -1 }), RangeError); assert.throws(() => play.hear({ scene: 'other' }, 'x'), TypeError); assert.throws(() => play.begin({ at: 'nowhere' }), RangeError);
  const broken = (branches) => () => make({ beats: [{ ...scene.beats[1], branches }] }); const [reason, none] = scene.beats[1].branches;
  assert.throws(broken([none, reason]), /has to fit always/); assert.throws(broken([reason, { ...none, go: 'x' }]), /does not exist/); assert.throws(broken([{ ...reason, if: { kind: 'r', rule: { any: ['nolist'] } } }, none]), /Unknown word list/); assert.throws(broken([{ ...reason, if: { kind: 'r', rule: { sounds: 1 } } }, none]), /Unknown rule/);
  assert.throws(() => createScene(scene, { ...file, distressLine: '' }), TypeError);
});
