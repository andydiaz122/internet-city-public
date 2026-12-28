// The evening from the chair opposite: the visitor's own lines and nothing about them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chairOf } from '../../sim/chair.js';
import { alone, both, table, theKey } from './smallRoom.mjs';

function talkWithNell() {
  const play = table(alone(theKey));
  play.goes(); play.says('Could I have a key?'); play.goes(); play.waits(); play.goes(); play.says('I was in hospital with my heart last year.'); play.goes(); play.says('I could open on Sundays.'); play.goes();
  return play;
}

test('only the visitor\'s own lines stand there, in time, each with whom it was said to and what had just been said', () => {
  const { events, talk } = talkWithNell();
  const lines = chairOf(events, talk).filter(({ kind }) => kind === 'line');
  assert.deepEqual(lines.map(({ text }) => text), ['Could I have a key?', null, 'I could open on Sundays.']);
  assert.deepEqual([lines[0].name, lines[0].after.name, lines[0].after.text, lines[0].after.toYou], ['Nell', 'Nell', 'You wanted to see me.', true]);
  assert.deepEqual(lines.map(({ at }) => at), [...lines.map(({ at }) => at)].sort((a, b) => a - b));
  assert.deepEqual(lines.map(({ at }) => at), events.filter(({ kind, who }) => kind === 'line' && who === 'you').map(({ at }) => at));
});
test('what is nobody\'s business stands there without its words', () => {
  const { events, talk } = talkWithNell();
  assert.doesNotMatch(JSON.stringify(chairOf(events, talk)), /hospital|heart/);
});
test('nobody\'s thoughts are in it, no feeling, no reason and no judgement', () => {
  const { events, talk } = talkWithNell();
  const chair = chairOf(events, talk);
  assert.ok(talk.thoughts.length > 0, 'they did think something');
  assert.doesNotMatch(JSON.stringify(chair), /Not the key again|warmth|trust|strain|interest|thinks|rung|why/);
  for (const one of chair) assert.deepEqual(Object.keys(one), one.kind === 'line' ? ['kind', 'at', 'text', 'to', 'name', 'after', 'pause', 'long', 'heard'] : ['kind', 'at', 'seconds', 'after']);
});
test('between two every silence is the visitor\'s, at a table only the one after a question', () => {
  const { events, talk } = talkWithNell();
  const [quiet] = chairOf(events, talk).filter(({ kind }) => kind === 'silence');
  assert.deepEqual([quiet.seconds, quiet.after.text], [events.find(({ kind }) => kind === 'silence').seconds, 'No. There is one key, and I have it.']);
  const play = table(both());
  play.does('sits-down', 'all');
  const more = [{ kind: 'silence', at: 90, seconds: 7, why: 'free', id: 900 }, { kind: 'silence', at: 99, seconds: 8, why: 'asked', id: 901 }];
  assert.deepEqual(chairOf([...play.events, ...more], play.talk).filter(({ kind }) => kind === 'silence').map(({ at }) => at), [99]);
});
test('a pause is the time from the end of their line to the first word, and whoever cuts in has none', () => {
  const { talk } = talkWithNell();
  const line = (id, who, at, seconds, more = {}) => ({ kind: 'line', id, who, to: who === 'you' ? 'nell' : 'you', at, seconds, text: `${who} ${id}`, ...more });
  const [slow, cut, lost] = chairOf([line(1, 'nell', 0, 3), line(2, 'you', 9.5, 2), line(3, 'nell', 12, 5), line(4, 'you', 14, 1), line(5, 'nell', 20, 1), line(6, 'you', 22, 1, { unheard: true })], talk);
  assert.deepEqual([slow.pause, slow.long, cut.pause, cut.long, lost.heard], [6.5, true, 0, false, false]);
});
test('a word to somebody else is not said to the visitor, and a word to everybody is', () => {
  const { talk } = talkWithNell();
  const after = (to) => chairOf([{ kind: 'line', id: 1, who: 'nell', to, at: 0, seconds: 1, text: 'Who has the key?' }, { kind: 'line', id: 2, who: 'you', to: 'all', at: 3, seconds: 1, text: 'I have.' }], talk)[0].after.toYou;
  assert.deepEqual(['somebody-else', 'all', 'you'].map(after), [false, true, true]);
});
test('whoever speaks first answers nobody, and an evening without a word is empty', () => {
  const { talk } = talkWithNell();
  assert.equal(chairOf([{ kind: 'line', id: 1, who: 'you', to: 'nell', at: 1, seconds: 1, text: 'Hello.' }], talk)[0].after, null);
  assert.deepEqual(chairOf([], talk), []);
});
