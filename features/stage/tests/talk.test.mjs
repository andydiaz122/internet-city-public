// A talk in time: pauses, silence, a voice that gets stuck, and what makes a scene harder. Ten minutes pass here in a moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { choicesFor, createHarder } from '../harder.js';
import { createScene } from '../scene.js';
import { createTalk, secondsFor } from '../talk.js';
import { file, harder, sceneOf } from './stand.mjs';

/** A talk with a clock of its own; `log` holds [seconds, what, line]. */
function talkOf(id, { which = null, voice = null } = {}) {
  const log = [], written = sceneOf(id), talk = createTalk({ scene: createScene(written, file), harder: which && createHarder(harder, written, which), voice, on: (what, given) => log.push([Math.round(now * 10) / 10, what, given?.line ?? given?.sign ?? null, given?.do ?? '']) });
  let now = 0;
  const run = (seconds) => { for (const end = now + seconds; now < end - 1e-9;) { now += 0.1; talk.tick(0.1); } };
  const turn = () => { for (let i = 0; i < 900 && talk.running && !talk.turn; i++) run(0.1); return talk.turn; };
  return { talk, log, run, turn, written, said: () => log.filter(([, what]) => what === 'say').map(([, , line]) => line), get now() { return now; } };
}

test('a line stays as long as it takes to read it, and it is only the visitor\'s turn when nothing is left to say', () => {
  const { talk, log, turn, written } = talkOf('ask-for-pay');
  talk.begin();
  assert.equal(talk.turn, false);
  assert.ok(turn());
  const [say, quiet, mine] = log;
  assert.deepEqual([say[1], quiet[1], mine[1]], ['say', 'quiet', 'turn']);
  assert.ok(Math.abs(quiet[0] - say[0] - secondsFor(written.counterpart.opening)) < 0.25);
  assert.ok(secondsFor('one two three four five six seven eight nine ten') > 3.5);
});

test('seven seconds of silence bring one short line, twelve more a second, and then the other one waits without a word', () => {
  const { talk, run, turn, said, written } = talkOf('oral-exam'), [one, two] = written.counterpart.offScript.silence;
  talk.begin(); turn();
  run(6.8);
  assert.equal(said().length, 1);
  run(1.1);
  assert.equal(said().at(-1), one);
  turn(); run(11.8);
  assert.equal(said().length, 2);
  run(1.1);
  assert.equal(said().at(-1), two);
  turn(); run(120);
  assert.equal(said().length, 3);
  assert.ok(talk.turn);
});

test('somebody who writes is not silent, and silence begins anew when they have taken it back', () => {
  const { talk, run, turn, said } = talkOf('oral-exam');
  talk.begin(); turn();
  run(5); talk.typing('I'); run(60);
  assert.equal(said().length, 1);
  talk.typing(''); run(6.8);
  assert.equal(said().length, 1);
  run(1.1);
  assert.equal(said().length, 2);
});

test('an answer to a question that has not been asked yet is not taken: the next line comes at once instead', () => {
  const { talk, run, turn, said } = talkOf('pitch-to-lender');
  talk.begin(); turn();
  assert.ok(talk.hear('Yes, I think so.'));
  run(1.4);
  const { beat } = talk.state, before = said().length;
  assert.ok(talk.saying, 'He is speaking.');
  assert.equal(talk.hear('The bakery on the corner has paid 900.'), null);
  run(0.2);
  assert.equal(said().length, before + 1, 'His next line comes at once.');
  assert.equal(talk.state.beat, beat);
  assert.equal(talk.state.heard.length, 1);
  assert.equal(talk.hear('   '), null);
  assert.ok(talk.turn, 'An empty line is enough to have the word.');
  assert.equal(talk.state.heard.length, 1);
});

test('stop is stop: the voice falls silent and nothing comes after it', () => {
  let stopped = 0;
  const { talk, log, run, turn, said } = talkOf('no-thanks', { voice: { say: () => true, stop() { stopped++; } } });
  talk.begin(); run(3); talk.hear(''); turn(); talk.hear('No, thank you.'); run(1.4);
  assert.ok(talk.saying);
  stopped = 0;
  talk.stop();
  assert.ok(stopped > 0);
  assert.equal(said().at(-1), 'We stop here.');
  const before = log.length;
  run(60);
  assert.equal(log.length, before);
});

test('a voice speaks as long as it speaks; one that gets stuck is left alone after a while', () => {
  let end = null, stopped = 0;
  const voice = { say: (line, name, done) => { end = done; return true; }, stop() { stopped++; } };
  const { talk, run } = talkOf('no-thanks', { voice });
  talk.begin(); run(5);
  assert.equal(talk.turn, false, 'He is still speaking.');
  end(); run(0.4);
  assert.ok(talk.turn);
  talk.hear('No, thank you, not tonight.'); run(1.5);
  assert.equal(talk.turn, false);
  run(60);
  assert.ok(talk.turn || !talk.running, 'Nobody waits for a voice for ever.');
  talk.stop();
  assert.ok(stopped > 0);
});

test('every scene with every way to make it harder comes to an end, whatever is said, and all that belongs to it is said', () => {
  for (const { id } of file.scenes) for (const { id: which } of choicesFor(harder, id)) for (const words of ['Yes.', 'No.', 'x'.repeat(900), 'Well I think that this is how it was, more or less, on 3 March with 12 people.']) {
    const { talk, log, turn, said } = talkOf(id, { which: which === 'written' ? null : which });
    talk.begin();
    for (let i = 0; i < 12 && turn(); i++) talk.hear(words);
    assert.ok(!talk.running, `${id}/${which} does not end`);
    assert.equal(log.filter(([, what]) => what === 'over').length, 1, `${id}/${which}`);
    assert.ok(talk.state.end, `${id}/${which} has no end`);
    const own = harder.scenes[id].find((v) => v.id === which);
    for (const { line, do: gesture } of [...(own?.before ?? []), ...(own?.opening ? [own.opening] : []), ...(own?.after?.['1'] ?? [])]) assert.ok(log.some(([, what, l, d]) => what === 'say' && l === line && d === (gesture ?? '')), `${id}/${which} leaves out "${line || gesture}"`);
    for (const h of talk.state.heard) assert.ok(said().includes(sceneOf(id).beats.find((b) => b.id === h.beat).branches.find((b) => b.if.kind === h.branch).then), `${id}/${which}: the answer to "${h.text.slice(0, 20)}" is missing`);
  }
});

test('one minute is one minute of the visitor, and then the scene stops where it is', () => {
  const { talk, log, turn, run, said } = talkOf('pitch-to-lender', { which: 'minute' });
  talk.begin();
  assert.equal(talk.clock, 60);
  turn();
  assert.deepEqual(said(), ['I am late. You have one minute today, not three.'], 'She does not say three minutes after that.');
  assert.equal(talk.clock, 60, 'It does not run while she speaks.');
  talk.typing('So'); run(59.5);
  assert.ok(talk.turn);
  run(1);
  assert.equal(log.at(-1)[2], 'time');
  assert.equal(talk.turn, false);
  const { beat } = talk.state;
  talk.begin(beat);
  assert.equal(talk.state.beat, beat);
});

test('she who does not wait says so once at every question', () => {
  const { talk, turn, run, said } = talkOf('oral-exam', { which: 'hurry' });
  talk.begin(); turn(); run(5.2);
  assert.equal(said().at(-1), 'In one sentence, please.');
  turn(); run(6);
  assert.equal(said().filter((l) => l === 'In one sentence, please.').length, 1);
  talk.hear('Bees.'); turn(); run(5.2);
  assert.equal(said().filter((l) => l === 'In one sentence, please.').length, 2);
});

test('what makes it harder is not heard again by somebody who goes on from the middle', () => {
  const { talk, turn, said } = talkOf('interview-new-field', { which: 'file' });
  talk.begin(); turn();
  assert.match(said()[0], /repaired lifts/);
  talk.stop(); talk.begin('wrong'); turn();
  assert.equal(said().filter((l) => /repaired lifts/.test(l)).length, 1);
});

test('after leaving nothing is said any more', () => {
  const { talk, log, turn, run } = talkOf('first-day');
  talk.begin(); turn(); talk.hear('No, never.'); talk.leave();
  const before = log.length;
  run(60);
  assert.equal(log.length, before);
  assert.equal(talk.running, false);
  assert.equal(talk.hear('Hello?'), null);
  talk.stop();
  assert.equal(log.length, before);
});

test('the last line of every question fits whatever was said: it claims nothing about it', () => {
  const claims = /\b(that was (a lot|not|the)|you (said|did not|didn't|went|believe|talked)|I did not (hear|understand)|I knew|take that as|everybody who sits)\b/i;
  for (const scene of file.scenes) for (const beat of scene.beats) { const { then } = beat.branches.at(-1); assert.ok(then.trim().length > 4, `${scene.id}/${beat.id} has no last line`); assert.doesNotMatch(then, claims, `${scene.id}/${beat.id}`); }
});
