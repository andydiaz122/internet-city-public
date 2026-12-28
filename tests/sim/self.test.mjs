// What may be said about one person after many evenings, and what may not. The large simulations run in tools/mirror.mjs --prove.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { library } from '../../sim/content/library.js';
import { luck } from '../../sim/chance.js';
import { MEASURES } from '../../sim/measure.js';
import { drawnPairs, playedBy, somebody } from '../../sim/self/invent.js';
import { ABOUT_YOU, HOW_LONG, LARGE, blockOf, guessesOf, isDecided, judge, ledgerOf, mirrorOf, nextQuestion, nextStep, oddsOf, threwAway } from '../../sim/self/mirror.js';
import { onlyPlays, pairsOf, playsOf, tallyOf, tilted, windowOf, wordsAt } from '../../sim/self/pairs.js';
import { TROUBLES, UNCOUNTED, blockOfDrawn, many } from '../../sim/self/proof.js';
import { PAIRS, QUESTIONS, questionOf, roomFor } from '../../sim/self/questions.js';
import { refuted } from '../../sim/self/refuted.js';
import { forecastFrom, onTable, outsideOf, stepOf } from '../../sim/self/steps.js';
import { evidence, evidenceOfNumber, evidenceOneWay, lnEAgainstOdds, shareOfPairs, showsAtOnce, showsLater, shrunk } from '../../sim/self/test.js';
import { smallBar } from './smallRoom.mjs';

const near = (a, b, by = 0.05) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const DAY = 86_400_000;
const doubted = questionOf('takes-back-when-doubted');
const T = 'trigger', C = 'control';
const other = (side) => (side === T ? C : T);

/** An evening made by hand: `pairs` as [which came first, did at the moment, did at its twin]; null for a moment that never came. */
function evening(n, pairs, { room = `room ${n % 4}`, question = doubted, day = n, ...more } = {}) {
  const moments = pairs.flatMap(([first, trigger, control], pair) => [first, other(first)].map((side, half) => ({ moment: question.moment, measure: question.measure, side, pair, half, did: side === T ? trigger : control, turn: 10 * pair + 5 * half, room })));
  return Object.freeze({ format: 'episode/1', room, title: room, day: `2027-01-${String(day + 1).padStart(2, '0')}`, at: day * DAY + n, mode: 'typed', seed: `s${n}`, first: true, from: null, guessed: [], asked: false, parts: [], moments, ...more });
}
const sides = (n) => (n % 2 ? T : C);
/** `days` evenings of three pairs each; `what(n, i)` gives what was done at the moment and at its twin in pair number i. */
const block = blockOf({ question: doubted.id, at: -1 });
const evenings = (days, what, more = {}) => Array.from({ length: days }, (_, n) => evening(n, [0, 1, 2].map((i) => [sides(3 * n + i), ...what(n, 3 * n + i)]), more));
const YES = [true, false], NO = [false, true], SAME = [true, true], NEITHER = [false, false];

test('the arithmetic gives the worked values of the studies', () => {
  near(evidence(9, 0), 23.27, 0.01); near(evidence(5, 0), 3.43, 0.01); near(evidence(16, 2), 65.7); near(evidence(26, 8), 29.6);
  near(evidence(8, 1), evidence(1, 8), 1e-9);
  near(shrunk(9, 0, 90), 0.0957, 0.0005); near(shrunk(0, 9, 90), -0.0957, 0.0005); assert.equal(shrunk(0, 0, 0), 0);
  const nine = [...Array(9).fill(true), ...Array(11).fill(false)];
  near(Math.exp(lnEAgainstOdds(nine.map((did) => ({ did, said: 0.8 })))), 146.8, 0.1);
  near(Math.exp(lnEAgainstOdds(nine.map((did) => ({ did, said: 0.5 })))), evidence(9, 11), 1e-9);
  near(evidenceOfNumber({ less: 0, more: 0, plays: 0 }), 1, 1e-9); near(evidenceOfNumber({ less: 10, more: 0, plays: 10 }), 39.4);
  near(shareOfPairs(0.6, 0.3), 7 / 9, 1e-9);
});

test('luck alone gives a weight of one on average, whatever is looked at and however long', () => {
  const choose = (n, k) => { let c = 1; for (let i = 0; i < k; i++) c = (c * (n - i)) / (i + 1); return c; };
  for (const n of [1, 2, 5, 9, 20, 60]) {
    const mean = (E, p = 0.5) => Array.from({ length: n + 1 }, (_, s) => choose(n, s) * p ** s * (1 - p) ** (n - s) * E(s, n - s)).reduce((a, b) => a + b, 0);
    near(mean(evidence), 1, 1e-9);
    near(mean((s, f) => Math.exp(lnEAgainstOdds([...Array(s).fill({ did: true, said: 0.3 }), ...Array(f).fill({ did: false, said: 0.3 })])), 0.3), 1, 1e-9);
    near(mean(evidenceOneWay), 1, 1e-9);
  }
});

test('odds of never and always are held at 5 and 95, so that a single time proves nobody wrong', () => {
  const never = lnEAgainstOdds([{ did: true, said: 0 }]);
  near(never, Math.log(0.5 / 0.05), 1e-9);
  assert.ok(Number.isFinite(lnEAgainstOdds(Array(20).fill({ did: false, said: 1 }))));
});

test('there is one question for each small moment, with its measure, and every sentence has its counts', () => {
  assert.deepEqual(QUESTIONS.map(({ moment }) => moment).sort(), library.moments.map(({ id }) => id).sort());
  assert.equal(new Set(QUESTIONS.map(({ id }) => id)).size, QUESTIONS.length);
  for (const question of QUESTIONS) {
    const moment = library.moments.find(({ id }) => id === question.moment);
    assert.equal(question.measure, moment.measure); assert.equal(question.only, moment.only); assert.ok(MEASURES[question.measure]);
    assert.ok(['more', 'less'].includes(question.expects));
    for (const text of [question.found, question.opposite]) {
      for (const hole of ['{t}', '{tn}', '{c}', '{cn}']) assert.equal(text.split(hole).length, 2, `${question.id}: ${hole}`);
      assert.match(text, /on this stage/);
    }
    assert.match(question.own, /In how many of ten such moments/); assert.match(question.then, /^If .* I .*…$/);
    for (const text of Object.values(question).filter((value) => typeof value === 'string')) assert.doesNotMatch(text, /\byou are (?!sure|right)|\bgreat\b|\bwell done\b|personality|character|\btype of person|should|insecure|confident|anxious/i, `${question.id}: ${text}`);
  }
  assert.throws(() => questionOf('who-am-i'));
});

test('the engine is told the question by the room, and the room itself stays as it is', () => {
  const room = library.rooms['a-weekday-at-ines'], was = JSON.stringify(room);
  assert.deepEqual(roomFor(room, questionOf('plays-along-when-teased')).moments, [{ id: 'teased', times: PAIRS }]);
  assert.equal(JSON.stringify(room), was);
});

test('the result of a run proves nothing about anybody: it is refused aloud', () => {
  const good = evenings(12, () => YES);
  for (const wrong of [{ format: 'runs/1', at: 3, moments: [] }, undefined, null, {}, { ...good[0], format: 'episode/2' }, { ...good[0], parts: [{ seed: 'a' }, { seed: 'run 3/4' }] }]) {
    const list = [...good, wrong];
    for (const ask of [() => mirrorOf({ episodes: list, block }), () => oddsOf({ episodes: list, block, own: { trigger: 5, control: 5 } }), () => guessesOf(list), () => ledgerOf([block], list), () => refuted(list), () => nextStep({ block, episodes: list }), () => nextQuestion({ blocks: [block], episodes: list, questions: QUESTIONS })]) assert.throws(ask, /Only plays can say something about a person/);
  }
  assert.throws(() => onlyPlays({ format: 'runs/1' }), /runs\/1/); assert.throws(() => onlyPlays(undefined));
});

test('a moment that was played again, a play in the other mode, a second play with the same luck and a play before the block do not count', () => {
  const good = evenings(12, () => YES);
  const more = [
    evening(20, [[T, ...YES]], { from: { episode: 'x', event: 4 } }), evening(21, [[T, ...YES]], { mode: 'spoken' }),
    evening(22, [[T, ...YES]], { seed: 's3' }), evening(23, [[T, ...YES]], { at: -5 * DAY }), evening(24, [[T, ...YES]], { at: 90 * DAY }),
  ];
  const { plays, left } = playsOf([...more, ...good], { since: 0, until: 60 * DAY, mode: 'typed' });
  assert.deepEqual(plays.map(({ seed }) => seed), good.map(({ seed }) => seed));
  assert.deepEqual(left, { again: 1, otherMode: 1, sameLuck: 1 });
  assert.equal(mirrorOf({ episodes: [...more, ...good], block: { ...block, until: 60 * DAY } }).pairs.s, 36);
});

test('a pair without its second half is counted by the moment it began with, whether the half is missing or says null', () => {
  const lost = pairsOf(evening(1, [[T, true, null], [C, null, false], [T, true, true]]), doubted);
  assert.deepEqual(lost.map(({ first, lost: gone }) => [first, gone]), [[T, true], [C, true], [T, false]]);
  const cut = evening(1, [[T, true, false], [C, true, false]]);
  const half = { ...cut, moments: cut.moments.filter(({ pair, half: which }) => !(pair === 0 && which === 1) && !(pair === 1 && which === 0)) };
  assert.deepEqual(pairsOf(half, doubted).map(({ first, lost: gone, trigger, control }) => [first, gone, trigger, control]), [[T, true, true, null], [C, true, true, null]]);
  const { order, pairs, firsts } = tallyOf(lost, 'more');
  assert.deepEqual(order, { trigger: { begun: 2, lost: 1 }, control: { begun: 1, lost: 1 } });
  assert.equal(pairs, 1);
  assert.deepEqual(firsts, { a: 2, b: 0, c: 1, d: 0 }, 'a first moment counts for itself, whatever became of the second');
});

test('a question that expects less is counted the other way round, in the pairs, in the first moments and in the rooms', () => {
  const pairs = pairsOf(evening(1, [[T, ...YES], [C, ...YES], [T, ...NO], [C, ...SAME], [T, ...NEITHER]]), doubted);
  const [more, less] = [tallyOf(pairs, 'more'), tallyOf(pairs, 'less')];
  assert.deepEqual([more.s, more.f, less.s, less.f, more.pairs], [2, 1, 1, 2, 5]);
  assert.deepEqual([less.firsts.a, less.firsts.b, less.firsts.c, less.firsts.d], [more.firsts.b, more.firsts.a, more.firsts.d, more.firsts.c]);
  assert.deepEqual([more.rooms[0].s, less.rooms[0].s], [2, 1]);
});

const said = (episodes, more = {}) => mirrorOf({ episodes, block: { ...block, ...more } });
/** Does it at the moment in most pairs, seldom at the twin: 24 pairs for it and 3 against in 12 evenings. */
const habit = (n, i) => (i % 12 < 8 ? YES : i % 12 === 8 ? NO : i % 2 ? SAME : NEITHER);

test('nothing is said after nine evenings, nor before nine pairs differ', () => {
  const few = said(evenings(9, () => YES));
  assert.equal(few.state, 'too-few'); assert.match(few.sentence, /^Too few to say anything about you\.$/);
  assert.match(few.small, /^Last time it was 3 of 3, and 0 of 3 at the quiet moment\. An answer needs at least 10 evenings, so far there are 9,/); assert.match(said(evenings(1, () => YES)).small, /so far there is 1,/);
  assert.equal(said(evenings(20, (n, i) => (i < 8 ? YES : SAME))).state, 'too-few');
  assert.equal(said([]).state, 'too-few'); assert.equal(said([]).plays, 0); assert.doesNotMatch(said([]).small, /Last time/);
  assert.deepEqual(few.quotes, []);
});

test('it is found when everything speaks for it, with the counts in the sentence and how sure that is below', () => {
  const answer = said(evenings(12, habit));
  assert.equal(answer.state, 'found');
  assert.equal(answer.sentence, `When somebody on this stage doubted you, you took it back or softened it in ${answer.trigger.did} of 36 moments. When they only said "I see.", in ${answer.control.did} of 36.`);
  assert.match(answer.small, /You had not said beforehand what you expect.*Seen on 12 evenings in 4 rooms, typed, on this stage only\. You knew the question; what that did, I cannot tell\. .*at most 5 of 100 such blocks would get this far\. This is block 1\./);
  assert.ok(answer.e > 20 && answer.likely > 0.1 && Object.isFrozen(answer));
});

test('every weaker case has its own answer, and of them only "small" is a sentence about the visitor', () => {
  const half = said(evenings(12, (n, i) => (i % 3 === 0 ? YES : i % 3 === 1 ? NO : SAME)));
  assert.equal(half.state, 'cannot-tell'); assert.equal(half.sentence, 'I cannot tell.'); assert.match(half.small, /came out differently 24 times: 12 times as written down beforehand, 12 times the other way round\. After 12 evenings that can be luck/);
  const even = said(evenings(24, (n, i) => (i % 2 ? YES : NO)));
  assert.equal(even.state, 'not-found'); assert.equal(even.sentence, 'Not found so far.'); assert.ok(even.e <= 1 / 3);
  const trace = said(evenings(12, (n, i) => (i % 12 < 5 ? YES : i % 12 === 5 ? NO : SAME)));
  assert.equal(trace.state, 'trace'); assert.ok(trace.e >= 5 && trace.e < 20, String(trace.e)); assert.match(trace.small, /up to \d+ of 100 people/);
  const opposite = said(evenings(12, (n, i) => (i % 12 < 8 ? NO : i % 12 === 8 ? YES : SAME)));
  assert.equal(opposite.state, 'opposite'); assert.match(opposite.small, /more often: in \d+ of 36\. It counts only when it comes out like that again/);
  const small = said(evenings(40, (n, i) => (i % 13 === 0 ? YES : i % 2 ? SAME : NEITHER)));
  assert.equal(small.state, 'small'); assert.match(small.sentence, /^Real, but small: about \d points of 100\.$/);
  for (const one of [half, even, trace, opposite]) assert.ok(!ABOUT_YOU.includes(one.state));
  assert.ok(ABOUT_YOU.includes(small.state) && !LARGE.includes(small.state));
});

test('also a small habit has to go along from room to room before it is said to be real', () => {
  const little = (n, i) => (i % 13 === 0 ? YES : i % 2 ? SAME : NEITHER), at = (room) => said(evenings(40, little).map((episode, n) => ({ ...episode, room: room(n) })));
  for (const room of [() => 'the bar', (n) => `room ${n % 2}`]) { const { state, sentence } = at(room); assert.equal(state, 'one-room'); assert.match(sentence, /^Seen in (?:one room|two rooms) only\.$/); }
  assert.equal(at((n) => `room ${n % 5}`).state, 'small');
});

test('a question that is asked anew the other way round, and turns round once more, still prints what was counted', () => {
  const [often, seldom] = [(n, i) => (i % 12 < 8 ? YES : i % 12 === 8 ? NO : SAME), (n, i) => (i % 12 < 8 ? NO : i % 12 === 8 ? YES : SAME)];
  for (const { id, expects } of QUESTIONS) for (const [asked, what] of [[expects, expects === 'more' ? seldom : often], [expects === 'more' ? 'less' : 'more', expects === 'more' ? often : seldom]]) {
    const question = questionOf(id), list = evenings(12, what, { question }), answer = mirrorOf({ episodes: list, block: { ...blockOf({ question: id, expects: asked, at: -1, mode: question.only ?? 'typed' }) } });
    if (question.only === 'spoken') continue; // these evenings are typed ones
    assert.equal(answer.state, 'opposite', `${id} ${asked}`);
    assert.match(answer.small, answer.control.did > answer.trigger.did ? /more often/ : /less often/, `${id} ${asked}: ${answer.small}`);
  }
});

test('what shows only in one room, or in too few, is no sentence about the visitor', () => {
  const one = said(evenings(12, habit, { room: 'the bar' }));
  assert.equal(one.state, 'one-room'); assert.equal(one.sentence, 'Seen in one room only.'); assert.match(one.small, /it has to come back in three rooms\.$/);
  const two = said(evenings(12, habit).map((episode, n) => ({ ...episode, room: `room ${n % 2}` })));
  assert.equal(two.sentence, 'Seen in two rooms only.');
  const split = said(evenings(20, (n, i) => (n % 5 < 3 ? YES : i % 3 ? NO : YES)).map((episode, n) => ({ ...episode, room: `room ${n % 5}` })));
  assert.equal(split.state, 'one-room'); assert.equal(split.sentence, 'Not in all rooms.'); assert.match(split.small, /this way in 3 of 5 rooms/);
  // Strong in three of five and slightly the other way in two: the counts are large enough also without the loudest, but it does not go along.
  const three = said(evenings(20, (n, i) => (n % 5 < 3 ? YES : i % 12 < 2 ? YES : i % 12 < 6 ? NO : SAME)).map((episode, n) => ({ ...episode, room: `room ${n % 5}` })));
  assert.deepEqual([three.state, three.sentence], ['one-room', 'Not in all rooms.']); assert.ok(three.e > 1000);
  // Everywhere a little, and in the favourite room nearly always: the many pairs from there must not speak for the others.
  const favourite = evenings(20, (n, i) => (n % 2 ? YES : i % 12 === 0 ? YES : SAME)).map((episode, n) => ({ ...episode, room: n % 2 ? 'the bar' : `room ${(n / 2) % 4}`, title: n % 2 ? 'The bar' : 'Elsewhere' }));
  const mostly = said(favourite);
  assert.equal(mostly.state, 'one-room'); assert.equal(mostly.sentence, 'Not yet clear without one room.'); assert.match(mostly.small, /Without "The bar"/);
});

test('an effect that comes late is not taken for one that comes at once', () => {
  // The doubt changes nothing at the moment itself, but whoever was doubted first does it at the quiet moment afterwards.
  const late = said(Array.from({ length: 16 }, (_, n) => evening(n, [0, 1, 2].map((i) => { const first = sides(3 * n + i); return first === T ? [T, i === 0, true] : [C, i === 0, i === 0]; }))));
  assert.equal(late.state, 'later'); assert.match(late.small, /this town has no way to ask that\. Or it is luck, and more evenings would tell\. So I leave it open\.$/); assert.ok(!isDecided(late), 'what is left open is not closed');
  // All pairs together would pass, but there are not enough first moments yet to show it: a trace, and no claim that it comes late.
  const open = said(evenings(12, (n, i) => (i < 9 ? YES : (i >> 1) % 2 ? SAME : NEITHER)));
  assert.equal(open.state, 'trace'); assert.ok(open.e >= 20); assert.match(open.small, /That would be enough\. But the first moment of each pair, taken alone, does not show it yet/);
});

test('first moments that point the other way bear nothing out, and it comes later only when the second moments say so', () => {
  const against = { a: 0, b: 9, c: 0, d: 0 };
  assert.equal(showsAtOnce(against, 1), false); assert.equal(showsAtOnce(against, -1), true); assert.equal(showsAtOnce({ a: 2, b: 1, c: 1, d: 1 }, 1), false);
  const [nothing, plain] = [{ a: 12, b: 12, c: 12, d: 12 }, { a: 14, b: 2, c: 9, d: 1 }];
  assert.equal(showsLater(nothing, plain), true); assert.equal(showsLater(nothing, { a: 5, b: 4, c: 4, d: 5 }), false); assert.equal(showsLater(plain, plain), false);
});

test('looked at are the next two turns after a moment, and no turn that already answers the next one', () => {
  const line = (remark) => ({ kind: 'line', remark }), laugh = (remark) => ({ kind: 'deed', what: 'laughs', remark });
  const turns = [line(0), laugh(0), line(1), laugh(1), line(2), line(3)], at = (...remarks) => remarks.map((remark) => ({ remark }));
  assert.deepEqual(windowOf(turns, { remark: 0 }, at(0)), [laugh(0), line(1)]);
  assert.deepEqual(windowOf(turns, { remark: 1 }, at(1, 2)), [laugh(1), line(2)]);
  assert.deepEqual(windowOf([line(0), line(1), laugh(1)], { remark: 0 }, at(0, 1)), [line(1)], 'the laugh came after the next moment');
  assert.equal(windowOf(turns, { remark: null }, at(0)), null); assert.equal(windowOf([], { remark: 0 }, at(0)), null);
});

test('the question falls silent when one order loses clearly more pairs than the other', () => {
  const leaves = Array.from({ length: 14 }, (_, n) => evening(n, [0, 1, 2].map((i) => { const first = sides(3 * n + i); return first === T && (n + i) % 2 ? [T, false, null] : [first, ...YES]; })));
  const answer = said(leaves);
  assert.equal(answer.state, 'silent'); assert.match(answer.sentence, /Here I say nothing/); assert.match(answer.small, /Of the pairs that began with the moment itself, \d+ of \d+ were never finished; .* 0 of \d+/);
  assert.equal(tilted({ trigger: { begun: 30, lost: 6 }, control: { begun: 30, lost: 5 } }), false);
  assert.equal(tilted({ trigger: { begun: 9, lost: 9 }, control: { begun: 9, lost: 0 } }), false, 'too few to say so');
  assert.equal(tilted({ trigger: { begun: 10, lost: 1 }, control: { begun: 10, lost: 4 } }), true);
});

test('whoever knew it hears that they knew; that they did not know is said only when their odds lose the bet', () => {
  const list = evenings(12, habit), by = (trigger, control) => said(list, { own: { trigger, control } });
  const knew = by(8, 3);
  assert.equal(knew.state, 'you-knew'); assert.equal(knew.sentence, 'You knew this. It is so.'); assert.match(knew.small, /you had said 8 of ten, and 3 of ten for the quiet moment/);
  for (const [t, c, how] of [[5, 5, /would have changed nothing\. It did\./], [3, 7, /the other way round/], [5, 4, /smaller than it was/], [10, 0, /larger than it was/]]) { const off = by(t, c); assert.equal(off.state, 'found'); assert.equal(off.own.verdict, 'off'); assert.match(off.small, how); }
  assert.equal(by(9, 2).state, 'you-knew', 'the count says 58 points, the careful figure 39: whoever said 70 is right by the count');
  assert.deepEqual([by(9, 1).own.verdict, by(9, 1).own.miss], ['open', 'larger'], 'six to one against somebody is not yet a reason to tell them so');
  const unsure = by(6, 4);
  assert.equal(unsure.state, 'found'); assert.equal(unsure.own.verdict, 'open'); assert.match(unsure.small, /Whether that difference is right I cannot tell yet/);
  assert.equal(by(null, 4).own, null); assert.equal(said(list).own, null);
  // A question that expects less: whoever says 3 and 8 means the same as 8 and 3 in the other direction.
  const teased = questionOf('plays-along-when-teased'), less = evenings(12, (n, i) => habit(n, i).map((did) => !did), { question: teased });
  const asked = (trigger, control) => mirrorOf({ episodes: less, block: blockOf({ question: teased.id, at: -1, own: { trigger, control } }) });
  assert.equal(asked(3, 8).state, 'you-knew'); assert.deepEqual([asked(8, 3).own.verdict, asked(8, 3).own.miss], ['off', 'other-way']); assert.equal(asked(2, 9).state, 'you-knew');
});

test('more questions in one block have to show more, each of them', () => {
  const list = evenings(12, (n, i) => (i % 12 < 6 ? YES : i % 12 === 6 ? NO : i % 2 ? SAME : NEITHER)).map((episode, n) => ({ ...episode, room: `room ${n % 5}` }));
  assert.equal(said(list).state, 'found'); assert.ok(said(list).e < 100, String(said(list).e));
  assert.equal(said(list, { among: 5 }).state, 'trace');
  assert.match(said(evenings(20, habit), { among: 3 }).small, /at most 5 of 100 such blocks of three questions/);
});

test('the answer does not hang on the order in which the evenings lie there, and goes with them', () => {
  const list = evenings(12, habit), answer = said(list);
  assert.deepEqual(said([...list].reverse()), answer);
  assert.equal(said(list.slice(0, 9)).state, 'too-few');
});

test('own odds: one moment of each kind a day, from the first play of that day only', () => {
  const own = { trigger: 2, control: 3 }, asked = { ...block, own };
  const list = evenings(14, () => [true, false]);
  const again = Array.from({ length: 14 }, (_, n) => evening(40 + n, [[T, false, true], [C, false, true]], { day: n, first: false }));
  const odds = oddsOf({ episodes: [...list, ...again], block: asked });
  assert.deepEqual(odds.sides.map(({ side, did, of }) => [side, did, of]), [[T, 14, 14], [C, 0, 14]]);
  assert.equal(odds.state, 'off'); assert.match(odds.sentence, /^For the moment itself you had said 2 of ten\. It came in 14 of 14, counting the first one of each day\.$/);
  assert.equal(oddsOf({ episodes: list.slice(0, 9), block: asked }).state, 'too-few');
  assert.equal(oddsOf({ episodes: evenings(20, (n) => [n % 5 === 0, n % 3 === 0]), block: asked }).state, 'fits');
  assert.equal(oddsOf({ episodes: list, block }).state, 'not-asked');
  // Two bets are placed, one for each moment, so each has to lose by forty to one and not by twenty: between them lies luck.
  const between = oddsOf({ episodes: evenings(21, (n) => [n < 13, n % 3 === 0]), block: { ...block, own: { trigger: 3, control: 3 } } });
  assert.deepEqual(between.sides[0].did, 13); assert.ok(between.sides[0].e >= 20 && between.sides[0].e < 40, String(between.sides[0].e)); assert.equal(between.state, 'fits');
});

test('the guesses at the door are shown evening by evening, without a verdict', () => {
  const guess = (n, said, was, more = {}) => evening(n, [], { guessed: [{ count: 'openings', said, was }], asked: true, ...more });
  const five = [guess(0, 1, 9), guess(1, 5, 6), guess(2, 4, 4, { asked: false }), guess(3, 4, 4, { from: { episode: 'x', event: 1 } }), guess(4, 6, 6)];
  const { evenings: shown, sentence } = guessesOf([...five].reverse());
  assert.equal(shown.length, 3); assert.equal(shown.at(-1).off, 0); assert.ok(shown[0].off > shown[1].off);
  assert.equal(sentence, `First guess: ${shown[0].off} points off. Third guess: 0 points off.`);
  assert.match(guessesOf(Array.from({ length: 16 }, (_, n) => guess(n, 4, 4))).sentence, / Guess 16: 0 points off\.$/);
  assert.equal(guessesOf([]).sentence, 'No guess yet.');
});

test('the list of all questions keeps those from which nothing came, and says how often luck gets through', () => {
  const list = evenings(12, habit);
  const nothing = { ...blockOf({ question: 'plays-along-when-teased', at: 12 * DAY, number: 2 }), until: 30 * DAY };
  const { rows, sentence, small } = ledgerOf([nothing, { ...block, until: 12 * DAY - 1 }], list);
  assert.deepEqual(rows.map(({ number, state, plays }) => [number, state, plays]), [[1, 'found', 12], [2, 'too-few', 0]]);
  assert.match(sentence, /This is block 2\..*at most 5 in 100 give a false sentence/); assert.match(small, /at most 10 in 100/);
  assert.match(ledgerOf(Array.from({ length: 30 }, (_, i) => blockOf({ question: doubted.id, at: i, number: i + 1 })), []).small, /at most 100 in 100/, 'more than all is no share');
});

test('one question at a time: the next comes when the one on the table is decided, and what came out the other way is asked anew', () => {
  const ask = (more) => nextQuestion({ questions: QUESTIONS, ...more });
  assert.equal(ask({}).question, 'takes-back-when-doubted'); assert.equal(ask({}).number, 1);
  assert.equal(ask({ fears: ['praised'] }).question, 'plays-down-when-praised');
  assert.ok(!QUESTIONS.filter(({ only }) => only === 'spoken').some(({ id }) => id === ask({ questions: QUESTIONS.filter(({ moment }) => moment === 'silence') })?.question));
  assert.equal(ask({ mode: 'spoken', questions: QUESTIONS.filter(({ moment }) => moment === 'silence') }).question, 'softens-in-silence');
  assert.equal(ask({ blocks: [block], episodes: evenings(5, habit) }), null, 'nothing is decided');
  const found = evenings(12, habit);
  assert.ok(isDecided(mirrorOf({ episodes: found, block })));
  assert.notEqual(ask({ blocks: [block], episodes: found }).question, block.question); assert.equal(ask({ blocks: [block], episodes: found }).number, 2);
  const [only, open] = [[doubted], evenings(40, (n, i) => (i % 5 === 0 ? YES : i % 5 === 1 && i % 2 ? NO : SAME))];
  assert.equal(ask({ blocks: [block], episodes: found, questions: only }), null, 'what has its answer is not asked again');
  assert.equal(ask({ blocks: [{ ...block, among: 40 }], episodes: open, questions: only }).why, 'stayed open');
  const turned = ask({ blocks: [block], episodes: evenings(12, (n, i) => (i % 12 < 8 ? NO : i % 12 === 8 ? YES : SAME)) });
  assert.deepEqual([turned.question, turned.expects], [block.question, 'less']);
  const step = stepOf({ question: block.question, says: 'If somebody doubts me, I first ask what exactly.', at: 12 * DAY });
  assert.equal(ask({ blocks: [{ ...block, step }], episodes: found }), null, 'the evenings belong to the sentence that is being tried');
  assert.equal(ask({ blocks: [{ ...block, step, until: 20 * DAY }], episodes: found }).number, 2, 'unless the visitor has closed the question');
  assert.ok(isDecided(mirrorOf({ episodes: evenings(40, (n, i) => (i % 5 === 0 ? YES : i % 5 === 1 && i % 2 ? NO : SAME)), block: { ...block, among: 40 } })), 'after forty evenings a block is closed, whatever it says');
});

const stepAt = 12 * DAY;
/** Evenings with a sentence on the table or without it, as its coin falls: how often of three it came with it and without it. */
const tried = (days, step, withIt, without) => Array.from({ length: days }, (_, n) => { const seed = `t${n}`, did = onTable(step, seed) ? withIt(n) : without(n); return evening(n + 12, [0, 1, 2].map((i) => [sides(n + i), i < did, false]), { seed }); });

test('one sentence to try comes after an answer, lies there by coin, and goes when it brings nothing', () => {
  const found = evenings(12, habit);
  assert.equal(nextStep({ block, episodes: found.slice(0, 5) }).state, 'nothing-yet');
  const offer = nextStep({ block, episodes: found });
  assert.equal(offer.state, 'offer'); assert.equal(offer.begins, doubted.then);
  const less = { block: { ...block, expects: 'less' }, episodes: evenings(12, (n, i) => (i % 12 < 8 ? NO : i % 12 === 8 ? YES : SAME)) };
  assert.equal(mirrorOf(less).state, 'found'); assert.deepEqual([nextStep(less).state, nextStep(less).sentence], ['nothing-yet', 'There is nothing to try here.']);
  const step = stepOf({ question: block.question, says: 'If somebody doubts me, I first ask what exactly.', at: stepAt });
  assert.equal(step.aims, 'less');
  const now = (episodes, seed) => nextStep({ block: { ...block, step }, episodes: [...found, ...episodes], seed });
  const coins = Array.from({ length: 400 }, (_, i) => onTable(step, `any ${i}`)).filter(Boolean).length;
  assert.ok(coins > 160 && coins < 240, String(coins)); assert.equal(onTable(step, 'k3'), onTable({ ...step }, 'k3'));
  assert.equal(now([], 'k3').onTable, onTable(step, 'k3')); assert.equal(now([]).state, 'trying');
  const helps = now(tried(20, step, () => 0, () => 3));
  assert.equal(helps.state, 'helps'); assert.match(helps.sentence, /With the sentence on the table you took it back or softened it in 0 of \d+ such moments, on \d+ evenings; without it in \d+ of \d+/);
  const nothing = now(tried(20, step, (n) => n % 4, (n) => n % 4));
  assert.equal(nothing.state, 'withdrawn'); assert.match(nothing.sentence, /^The sentence goes from the table\./); assert.equal(now(tried(20, step, (n) => n % 4, (n) => n % 4), 'k3').onTable, false);
  assert.equal(now(tried(20, step, () => 3, () => 0)).state, 'withdrawn', 'a sentence that makes it worse goes as well');
  assert.equal(now(tried(8, step, () => 1, () => 1)).state, 'trying');
  const open = { ...block, step }, changed = [...found, ...tried(20, step, () => 0, () => 0)];
  assert.deepEqual(mirrorOf({ episodes: changed, block: open }), mirrorOf({ episodes: found, block }), 'evenings with a sentence on the table say nothing about the habit as it was');
  assert.deepEqual(oddsOf({ episodes: changed, block: open, own: { trigger: 5, control: 5 } }), oddsOf({ episodes: found, block, own: { trigger: 5, control: 5 } }));
});

test('a try has an end: what comes after it, or after its question was closed, changes nothing about it', () => {
  const found = evenings(12, habit), step = stepOf({ question: block.question, says: 'If somebody doubts me, I first ask what exactly.', at: stepAt });
  const now = (episodes, more = {}) => nextStep({ block: { ...block, step, ...more }, episodes: [...found, ...episodes] });
  // Withdrawn after twenty evenings. From then on it lies nowhere, so evenings that happen to look like a success prove nothing.
  const nothing = tried(20, step, (n) => n % 4, (n) => n % 4), later = tried(60, step, () => 0, () => 3).slice(20);
  assert.equal(now(nothing).state, 'withdrawn'); assert.deepEqual(now([...nothing, ...later]), now(nothing));
  const helps = tried(20, step, () => 0, () => 3), worse = tried(60, step, () => 3, () => 0).slice(20);
  assert.equal(now(helps).state, 'helps'); assert.deepEqual(now([...helps, ...worse]), now(helps));
  // The question was closed after eight evenings: the same question asked anew later is another matter.
  const closed = { until: stepAt + 8 * DAY - 1 };
  assert.equal(now(nothing).evenings, 20); assert.equal(now(nothing, closed).evenings, 8);
  const seed = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].find((one) => onTable(step, one)), lies = (more, episodes = found) => nextStep({ block: { ...block, step, ...more }, episodes, seed }).onTable;
  assert.deepEqual([lies({}), lies(closed), lies({}, [...found, ...nothing])], [true, false, false], 'and once it is closed or withdrawn the sentence lies nowhere');
});

test('an evening that was thrown away leaves a number in its block and nothing else; when they are too many, nothing is said', () => {
  const list = evenings(12, habit), stands = (thrown) => mirrorOf({ episodes: list, block: { ...block, thrown } });
  assert.deepEqual([stands(0).state, stands(6).state, stands(7).state], ['found', 'found', 'silent']);
  assert.match(stands(7).small, /^7 of 19 evenings of this question were thrown away\./); assert.deepEqual(stands(7).quotes, []);
  // Counted is only what would have counted: this question, in its time, in its mode, played for the first time.
  const gone = evening(12, [[T, false, null]]), once = threwAway(block, gone);
  assert.deepEqual(once, { ...block, thrown: 1 }); assert.equal(threwAway(once, gone).thrown, 2); assert.equal(block.thrown, 0, 'the block that was handed over stays as it was');
  for (const none of [{ ...gone, from: { event: 3 } }, { ...gone, mode: 'spoken' }, { ...gone, at: -5 }, { ...gone, moments: [] }, evening(12, [[T, false, true]], { question: questionOf('plays-along-when-teased') })]) assert.equal(threwAway(block, none), block);
  const closed = { ...block, until: 5 * DAY }; assert.equal(threwAway(closed, gone), closed);
  // While a sentence is being tried the number belongs to the sentence, and a success with too many gone is none.
  const step = stepOf({ question: block.question, says: 'If somebody doubts me, I first ask what exactly.', at: stepAt }), trying = threwAway({ ...block, step }, gone);
  assert.deepEqual([trying.thrown, trying.step.thrown], [0, 1]); assert.equal(threwAway(trying, { ...gone, moments: [] }), trying);
  const now = (thrown) => nextStep({ block: { ...block, step: { ...step, thrown } }, episodes: [...list, ...tried(20, step, () => 0, () => 3)] });
  assert.equal(now(2).state, 'helps'); assert.equal(now(15).state, 'withdrawn'); assert.match(now(15).sentence, /Whether it brought anything, I cannot tell\.$/); assert.match(now(15).small, /^15 evenings were thrown away meanwhile/);
});

test('real days count only when the forecast was locked before, and "outside too" needs a weight of twenty', () => {
  const day = (came, more = {}) => ({ pattern: 0.7, usual: 0.4, locked: 1, told: 2, came, ...more });
  near(outsideOf(Array(6).fill(day(true))).e, 28.7);
  assert.equal(outsideOf(Array(6).fill(day(true))).state, 'too-few', 'six days are too few, whatever they weigh');
  const holds = outsideOf([...Array(8).fill(day(true)), day(false)]);
  assert.equal(holds.state, 'holds'); assert.match(holds.sentence, /^On 9 real occasions it happened 8 times\. The stage had said 6 for such moments, and 4 for quiet ones\. So the stage was right about such moments\.$/); assert.match(holds.small, /quiet moments out there/);
  const late = outsideOf([...Array(20).fill(day(true, { locked: 2, told: 2 })), day(true, { came: null })]);
  assert.deepEqual([late.state, late.of, late.left], ['none', 0, 21]);
  assert.equal(outsideOf(Array(12).fill(day(false))).state, 'does-not-hold'); assert.equal(outsideOf([...Array(6).fill(day(true)), ...Array(6).fill(day(false))]).state, 'cannot-tell');
  const answer = said(evenings(12, habit)), from = forecastFrom(answer);
  near(from.pattern - from.usual, answer.likely, 0.011); assert.ok(from.pattern - from.usual < (answer.trigger.did - answer.control.did) / answer.trigger.of - 0.1, 'as far apart as is likely, not as far as was counted');
  assert.equal(forecastFrom(said([])), null);
});

// From here on somebody really plays: the coin is tossed in the engine, and the evening is what the engine recorded.
const bar = smallBar(library);
const bars = [1, 2, 3, 4].map((n) => ({ ...bar, id: `bar-${n}`, title: `Bar ${n}` }));
const plays = (who, question, count, from = 0) => Array.from({ length: count }, (_, n) => playedBy(who, { room: bars[n % 4], library, question, seed: `${who.seed} ${question.id} ${n}`, play: from + n }));
const steady = { mood: 0, rooms: 0, drift: 0 };

test('somebody with a habit plays in the engine and is found, for every question, with their own words', () => {
  for (const question of QUESTIONS) {
    const up = question.expects === 'more', who = somebody({ seed: 5, trigger: up ? 0.9 : 0.1, control: up ? 0.1 : 0.9, ...steady });
    const episodes = plays(who, question, 11), answer = mirrorOf({ episodes, block: blockOf({ question: question.id, at: 0, mode: question.only ?? 'typed' }) });
    assert.equal(answer.state, 'found', `${question.id}: ${answer.state}, ${JSON.stringify(answer.pairs)}`);
    assert.equal(answer.quotes.length, 3, question.id);
    for (const { said: words, day, room } of answer.quotes) { const from = episodes.find((one) => one.day === day && one.room === room); assert.ok(from.parts[0].lines.some(({ who: by, text }) => by === 'you' && text === words), words); }
    assert.equal(new Set(answer.quotes.map(({ room }) => room)).size, 3, 'from three rooms');
    const often = episodes.map((episode, n) => ({ ...episode, room: `room ${n < 4 ? n : 0}` })), asked = blockOf({ question: question.id, at: 0, mode: question.only ?? 'typed' });
    assert.equal(new Set(mirrorOf({ episodes: often, block: asked }).quotes.map(({ room }) => room)).size, 3, 'also when the last evenings were all in one');
    assert.deepEqual(mirrorOf({ episodes: episodes.slice(0, 6), block: asked }).quotes, [], 'and no quote before there is an answer');
  }
});

test('a quote is what was said at a moment at which it happened, and never a private remark', () => {
  const who = somebody({ seed: 5, trigger: 0.9, control: 0.1, ...steady }), episodes = plays(who, doubted, 11), asked = blockOf({ question: doubted.id, at: 0 });
  const { quotes } = mirrorOf({ episodes, block: asked });
  assert.ok(quotes.every(({ said: words }) => /Never mind/.test(words)));
  const hidden = episodes.map((episode) => ({ ...episode, parts: episode.parts.map((part) => ({ ...part, inputs: part.inputs.map((input) => { if (!input.move || !/Never mind/.test(input.move.text ?? '')) return input; const { text, ...move } = input.move; return { ...input, move: { ...move, private: true } }; }) })) }));
  assert.deepEqual(mirrorOf({ episodes: hidden, block: asked }).quotes, []);
  const bare = episodes.map((episode) => ({ ...episode, moments: episode.moments.map(({ remark, ...moment }) => moment) }));
  const without = mirrorOf({ episodes: bare, block: asked });
  assert.deepEqual([without.state, without.quotes.length], ['found', 0], 'without the number of the remark there is an answer and no quote');
});

test('what comes right after a private remark is not quoted either, since it may go on about it', () => {
  const say = (text, more = {}) => ({ kind: 'say', at: 0, move: { act: 'tell', text, ...more } }), hidden = { kind: 'say', at: 0, move: { act: 'tell', private: true } };
  const at = { moment: 'doubted', side: T, pair: 0, half: 0, did: true, remark: 1 }, words = (inputs, remark = 1) => wordsAt({ parts: [{ inputs }], moments: [{ ...at, remark }] }, { ...at, remark }, doubted)?.said ?? null;
  const back = 'Maybe I am wrong.', takesBack = say(back, { marks: ['withdraws'] });
  assert.equal(words([say('One.'), say('Two.'), takesBack]), back);
  assert.equal(words([say('One.'), hidden, takesBack]), null, 'the remark that was doubted was private');
  assert.equal(words([say('One.'), hidden, takesBack, say('Three.')]), null, 'whatever is said later on');
  assert.equal(words([say('One.'), say('Two.'), takesBack, hidden]), back, 'a private remark after it changes nothing');
  assert.equal(words([hidden, say('One.'), takesBack]), back, 'one remark lies between them');
});

test('the words are found as well when a question is asked the other way round, in an evening that leaves out what goes without saying', () => {
  const question = questionOf('asks-on-after-a-short-answer'), who = somebody({ seed: 5, trigger: 0.9, control: 0.1, ...steady });
  const bare = plays(who, question, 11).map((episode) => ({ ...episode, parts: episode.parts.map((part) => ({ ...part, inputs: part.inputs.map((input) => { if (input.move?.act !== 'ask') return input; const { asks, ...move } = input.move; return { ...input, move }; }) })) }));
  const { state, quotes } = mirrorOf({ episodes: bare, block: blockOf({ question: question.id, at: 0, expects: 'more' }) });
  assert.equal(state, 'found'); assert.deepEqual(quotes.map(({ said: words }) => words), Array(3).fill('And how did that go?'));
});

test('somebody without a habit plays in the engine and hears nothing about themselves', () => {
  for (let v = 0; v < 6; v++) {
    const episodes = plays(somebody({ seed: `none ${v}`, trigger: 0.4, control: 0.4 }), doubted, 14);
    for (const n of [10, 12, 14]) assert.ok(!ABOUT_YOU.includes(mirrorOf({ episodes: episodes.slice(0, n), block: blockOf({ question: doubted.id, at: 0 }) }).state));
  }
});

test('with nothing there, at most 5 of 100 blocks ever give a sentence, though every evening is looked at', () => {
  for (const among of [1, 3]) {
    const blocks = Array.from({ length: 250 }, (_, i) => blockOfDrawn(many(among, { trigger: 0.4, control: 0.4 }, `null ${among} ${i}`), {}));
    const wrong = blocks.filter((answers) => answers.some(({ state }) => ABOUT_YOU.includes(state))).length;
    assert.ok(wrong <= 12, `${wrong} of 250 blocks of ${among}`);
  }
});

test('late effects, tiredness, a favourite room and lost pairs give hardly any false sentence', () => {
  for (const [name, trouble] of Object.entries(TROUBLES)) {
    const blocks = many(150, { trigger: 0.4, control: 0.4, rooms: 0, ...trouble }, name).map((who) => blockOfDrawn([who], {}));
    const wrong = blocks.filter((answers) => answers.some(({ state }) => ABOUT_YOU.includes(state))).length;
    assert.ok(wrong <= 12, `${name}: ${wrong} of 150`);
  }
  // Whoever throws evenings away that did not go well hears nothing at all, as long as somebody counts them.
  const ever = (trouble) => many(100, { trigger: 0.4, control: 0.4, rooms: 0, ...trouble }, 'throws').map((who) => blockOfDrawn([who], { plays: 90 })).filter((answers) => answers.some(({ state }) => ABOUT_YOU.includes(state))).length;
  const [counted, not] = [TROUBLES, UNCOUNTED].map((list) => ever(list['throws evenings away, 50 of 100 a moment']));
  assert.ok(counted <= 2 && not >= 4, `${counted} of 100, and ${not} when nobody counts them`);
});

test('a clear habit is found: 60 against 15 in most blocks of twenty evenings', () => {
  const found = many(150, { trigger: 0.6, control: 0.15 }, 'clear').map((who) => blockOfDrawn([who], { plays: 20 })).filter((answers) => answers.some(({ state }) => ABOUT_YOU.includes(state))).length;
  assert.ok(found >= 115, `${found} of 150`);
});

test('what is said beforehand about how long it takes is what the invented visitors need', () => {
  for (const { trigger, control, found } of HOW_LONG.habits) {
    const blocks = many(200, { trigger: trigger / 100, control: control / 100 }, 'long').map((who) => blockOfDrawn([who], { every: false }));
    HOW_LONG.evenings.forEach((n, i) => near(blocks.filter((answers) => LARGE.includes(answers.find(({ evenings: after }) => after === n).state)).length / 2, found[i], 10));
  }
  assert.match(HOW_LONG.sentence, /about 13 of 100 people after ten evenings, about 34 after twenty and about 65 after forty/);
});

test('visitors who know themselves exactly hardly ever hear that they do not', () => {
  const told = many(200, { trigger: 0.7, control: 0.3 }, 'knows').map((who) => blockOfDrawn([who], { own: { trigger: 7, control: 3 } })).filter((answers) => answers.some(({ state, guess }) => ABOUT_YOU.includes(state) && guess.verdict === 'off')).length;
  assert.ok(told <= 4, `${told} of 200`);
});

/** Evenings of somebody with a habit in three questions, in six rooms, without the engine. */
function life(name, habits, days = 90) {
  const three = QUESTIONS.slice(0, 3).filter(({ only }) => !only).concat(QUESTIONS[3]);
  return Array.from({ length: days }, (_, n) => {
    const question = three[n % 3], who = somebody({ seed: `${name} ${question.id}`, ...habits[n % 3] });
    const pairs = drawnPairs(who, { play: n, room: `room ${Math.floor(luck(name)(n) * 6)}` });
    return evening(n, pairs.map(({ first, trigger, control }) => [first, trigger, control]), { question, room: pairs[0].room, seed: `${name} ${n}` });
  });
}
test('is it them? Their own habits forecast the other rooms and somebody else’s do not; what hangs on the room is refuted', () => {
  const [up, down] = [{ trigger: 0.7, control: 0.2 }, { trigger: 0.2, control: 0.7 }];
  const one = [up, down, up], two = [down, up, down];
  const others = [0, 1, 2, 3].map((i) => life(`two ${i}`, two));
  const own = refuted(life('one', one), { others });
  assert.equal(own.state, 'holds', JSON.stringify(own)); assert.ok(own.others.every((e) => e < own.e));
  const alike = [1, 2, 3, 4, 5, 6].map((v) => refuted(life(`one ${v}`, one), { others: [0, 1, 2, 3].map((i) => life(`like ${v} ${i}`, one)) }));
  assert.ok(alike.filter(({ state }) => state === 'holds').length <= 1, 'habits that everybody has are nobody’s own'); assert.ok(alike.filter(({ e }) => e >= 20).length >= 4, 'though they go along from room to room');
  const turning = { trigger: 0.4, control: 0.4, rooms: 0, bends: (x, { room, side }) => (side === T ? x + (Number(room.at(-1)) % 2 ? 2 : -2) : x) };
  const hangs = life('rooms', [turning, turning, turning]);
  const seen = [...new Set(hangs.map(({ room }) => room))], sorted = hangs.map((episode) => ({ ...episode, at: seen.indexOf(episode.room) })).sort((a, b) => a.at - b.at);
  assert.ok(sorted.length === 90); assert.notEqual(refuted(hangs).state, 'holds');
  assert.equal(refuted(life('few', one, 12)).state, 'cannot-tell');
  // A habit in every second room and a coin in the others: what was seen there must not be its own proof.
  const half = evenings(60, (n, i) => (n % 2 === 0 ? habit(n, i) : i % 2 ? YES : NO)).map((episode, n) => ({ ...episode, room: `room ${n % 6}` }));
  assert.equal(refuted(half).state, 'refuted'); assert.ok(refuted(half).e < 1);
});

test('the judge gives the same answer to the same counts, whoever counted', () => {
  const list = evenings(12, habit), pairs = list.flatMap((episode) => pairsOf(episode, doubted));
  const { state, e } = judge({ plays: 12, tally: tallyOf(pairs, 'more'), expects: 'more' });
  const answer = said(list);
  assert.deepEqual([state, e], [answer.state, answer.e]);
});

test('the tool shows the same page from a file as it shows for the visitor it has invented, and refuses a run in plain words', () => {
  const root = fileURLToPath(new URL('../..', import.meta.url)), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-test-')), file = path.join(dir, 'evenings.json');
  const tool = (...args) => spawnSync(process.execPath, ['tools/mirror.mjs', ...args], { cwd: root, encoding: 'utf8' });
  try {
    const made = tool('--invent', 'takes back 90 of 100 when doubted, 10 otherwise', '--plays', '11', '--seed', '2', '--own', '5,5', '--out', file);
    assert.equal(made.stderr, ''); assert.match(made.stdout, /in 9\d of 100 such moments, and in 10 of 100 quiet ones/); assert.match(made.stdout, /\n {2}When somebody on this stage doubted you, you took it back or softened it in \d+ of 3[0-3] moments/);
    const page = tool(file).stdout;
    assert.ok(page.length > 500 && made.stdout.endsWith(page));
    const { episodes } = JSON.parse(fs.readFileSync(file, 'utf8'));
    fs.writeFileSync(file, JSON.stringify(episodes)); assert.match(tool(file).stdout, /This is block 1\./, 'without a block the question is found in the evenings');
    const praised = { ...episodes[0], at: episodes[0].at + 1, seed: 'another', parts: [], moments: episodes[0].moments.map((one) => ({ ...one, moment: 'praised', measure: 'plays-down' })) };
    fs.writeFileSync(file, JSON.stringify([...episodes, praised])); assert.match(tool(file).stdout, /such blocks of two questions would get this far/, 'two questions at once have to show more');
    fs.writeFileSync(file, JSON.stringify([...episodes, { format: 'runs/1' }]));
    const refused = tool(file); assert.equal(refused.status, 1); assert.match(refused.stderr, /^Only plays can say something about a person\. This is "runs\/1"\.\n$/);
    assert.equal(tool('--invent', 'is often insecure').status, 1);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
