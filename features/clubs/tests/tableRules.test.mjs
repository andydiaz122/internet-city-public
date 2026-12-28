import test from 'node:test';
import assert from 'node:assert/strict';
import { MORNING_AND_EVENING, RULES, inWords, problemsOf, rulesWith } from '../tableRules.js';

test('what a table usually has is allowed, and nobody can change it', () => {
  assert.deepEqual(problemsOf({}), []);
  assert.equal(rulesWith().seats, 5);
  assert.throws(() => { RULES.seats.usual = 9; }, TypeError); assert.throws(() => { RULES.beats.usual.push('20:00'); }, TypeError); assert.throws(() => { rulesWith().beats.push('20:00'); }, TypeError);
});
test('a founder can go to his limits and not one step further', () => {
  for (const [key, { least, most }] of Object.entries(RULES)) {
    if (key === 'beats' || key === 'live') continue;
    const rest = key === 'guestTurns' ? { turns: 5 } : key === 'guestSeats' ? { seats: 7 } : key === 'turns' || key === 'seats' ? { guestTurns: 1, guestSeats: 1 } : {};
    assert.deepEqual([problemsOf({ ...rest, [key]: least }), problemsOf({ ...rest, [key]: most })], [[], []], key);
    for (const wrong of [least - 1, most + 1, least + 0.5, String(least), null, NaN]) assert.equal(problemsOf({ ...rest, [key]: wrong }).length, 1, `${key} ${wrong}`);
  }
});
test('times of the day, the live hour, unknown names and rules that do not fit together', () => {
  assert.deepEqual(problemsOf({ beats: ['7:30'] }), []); assert.deepEqual(problemsOf({ live: { day: 'Thursday', from: '20:00' } }), []);
  for (const beats of [[], ['18:00', '8:00'], ['8:00', '8:00'], ['8'], '8:00', Array.from({ length: 13 }, (_, h) => `${h}:00`)]) assert.equal(problemsOf({ beats }).length, 1);
  for (const live of [{}, { day: 'Thu', from: '20:00' }, { day: 'Thursday', from: '23:30' }, 'Thursday']) assert.equal(problemsOf({ live }).length, 1);
  assert.match(problemsOf({ likes: 1 })[0], /no rule called "likes"/); assert.match(problemsOf({ toString: 1 })[0], /no rule/);
  assert.match(problemsOf({ turns: 1, guestTurns: 2 })[0], /guest/); assert.match(problemsOf({ seats: 3, guestSeats: 2 })[0], /seats/);
  assert.equal(problemsOf([]).length, 1); assert.throws(() => rulesWith({ seats: 9, words: 1 }), /seats.*words/);
});
test('the five lines say what the values are, in plain words', () => {
  const lines = inWords(rulesWith()); assert.equal(lines.length, 5);
  assert.match(lines[0], /^Five seats/); assert.match(lines[1], /^One turn a day, 120 words/); assert.match(lines[2], /^Turns appear twelve times a day, from 8:00 to 19:00\./); assert.match(lines[4], /seven days/);
  assert.ok(lines.join(' ').split(/\s+/).length <= 75);
  const other = inWords(rulesWith({ seats: 3, turns: 1, words: 200, guestSeats: 0, beats: ['7:00', '12:30', '19:00'], live: { day: 'Thursday', from: '20:00' }, days: 14 })).join(' ');
  assert.match(other, /Three seats.*One turn a day, 200 words.*7:00, 12:30 and 19:00.*Thursday from 20:00.*14 days/); assert.doesNotMatch(other, /Guest/);
  assert.match(inWords(rulesWith(MORNING_AND_EVENING)).join(' '), /Three turns a day.*Turns appear at 8:00 and 18:00\./);
  assert.doesNotMatch(lines.join(' ') + other, /[!\u2013\u2014]/);
});
