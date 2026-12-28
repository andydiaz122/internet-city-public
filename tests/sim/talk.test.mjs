// The talk: who speaks, what follows from what, and what a remark of the visitor changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { next, open, replay, step } from '../../sim/talk.js';
import { weave } from '../../sim/weave.js';
import { wishOf } from '../../sim/mind.js';
import { mayTurnToVisitor, possible } from '../../sim/table.js';
import { library as town } from '../../sim/content/library.js';
import { alone, arno, bank, both, clock, common, evening, nell, table, theClock, theDoorway, theEvening, theKey, theQuestions, theStove } from './smallRoom.mjs';

const piano = town.webs['the-old-piano'];
const regulars = Object.values(piano.cast).map(({ life }) => town.lives[life]);
const graph = weave({ webs: [piano], lives: regulars, common: town.common });
const bar = (seed, more = {}) => ({ graph, seed, ...more });
/** Two subjects for one evening. */
const two = (seed, more = {}) => ({ webs: [theStove, theClock], lives: [nell, arno], common, seed, ...more });
const linesOf = (events) => events.filter((event) => event.kind === 'line');
const share = (part, whole) => part / whole;
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
/** Sits down after a few lines and then says something about every sixth step, or answers when asked. */
const guest = (every = 6) => (talk, i) => {
  if (i === 4) return { kind: 'do', what: 'sits-down' };
  if (talk.last?.asks && talk.last.to === 'you') return { kind: 'say', move: { act: 'answer', words: 8, links: true, to: talk.last.who } };
  return i > 6 && i % every === 0 ? { kind: 'say', move: { act: 'tell', words: 9, links: true, text: `my remark ${i}` } } : null;
};

test('the same seed gives the same evening, another seed another one', () => {
  const words = (seed) => linesOf(evening(bar(seed)).events).map((event) => event.text).join('|');
  assert.equal(words('a'), words('a'));
  assert.notEqual(words('a'), words('b'));
});

test('every event has a number of its own, and a play that is run again gives the same events', () => {
  for (const seed of ['r1', 'r2', 'r3']) {
    const { events, inputs, talk } = evening(bar(seed), guest());
    assert.deepEqual(events.map((event) => event.id), events.map((_, i) => i));
    const again = replay(bar(seed), inputs);
    assert.deepEqual(again.events, events);
    assert.deepEqual(again.talk.said, talk.said);
  }
});

test('going back to an event gives the talk as it was before it, and another remark leads somewhere else', () => {
  const { events, inputs } = evening(bar('back'), guest());
  const mine = events.filter((event) => event.who === 'you' && event.kind === 'line')[1];
  const then = replay(bar('back'), inputs, mine.id);
  assert.deepEqual(then.events, events.slice(0, mine.id));
  const once = step(then.talk, { kind: 'say', move: { act: 'tell', key: 'you:the-old-piano/keep-it', text: 'Keep it.', words: 2 } });
  assert.equal(once.events[0].id, mine.id);
  assert.notDeepEqual(step(once.talk, { kind: 'next' }).events, []);
});

test('a talk is never changed: an earlier one still goes on as it did', () => {
  let talk = open(bar('still'));
  const kept = [];
  for (let i = 0; i < 25; i++) { kept.push(talk); talk = next(talk).talk; }
  for (const [i, one] of kept.slice(0, -1).entries()) assert.deepEqual(next(one).talk.said, kept[i + 1].said);
  assert.throws(() => { talk.turn = 1; }, TypeError);
  assert.throws(() => { talk.said.x = 1; }, TypeError);
});

test('a run that never goes back gives the same evening as a play', () => {
  for (const seed of ['f1', 'f2', 'f3']) {
    const plain = evening(bar(seed), guest());
    const fast = evening(bar(seed, { fast: true }), guest());
    assert.deepEqual(fast.events, plain.events);
    assert.deepEqual(fast.talk.minds, plain.talk.minds);
  }
});

test('one remark more leaves most of the evening as it was', () => {
  const pairs = (events) => { const lines = linesOf(events).filter((event) => event.point?.startsWith('the-old-piano/')).map((event) => event.point); return new Map(lines.slice(0, -1).map((point, i) => [point, lines[i + 1]])); };
  const stays = (one, other) => { const shared = [...one].filter(([point]) => other.has(point)); return [shared.filter(([point, then]) => other.get(point) === then).length, shared.length]; };
  const sum = { remark: [0, 0], other: [0, 0] };
  for (let i = 0; i < 120; i++) {
    const quiet = (remark) => (talk, k) => (k === 8 ? { kind: 'do', what: 'sits-down' } : remark && k === 17 ? { kind: 'say', move: { act: 'tell', words: 7, links: true, text: 'x y z' } } : null);
    const plain = pairs(evening(bar(`s${i}`), quiet(false)).events);
    for (const [key, then] of [['remark', evening(bar(`s${i}`), quiet(true))], ['other', evening(bar(`t${i}`), quiet(false))]]) stays(plain, pairs(then.events)).forEach((n, k) => { sum[key][k] += n; });
  }
  assert.ok(share(...sum.remark) > 0.72, `the same next line in ${share(...sum.remark).toFixed(2)} after one remark more`);
  assert.ok(share(...sum.remark) > share(...sum.other) + 0.2, `another evening has it in ${share(...sum.other).toFixed(2)}`);
});

test('nobody says a sentence twice, except the few that may come again', () => {
  const free = new Set([...town.common.lines.neutral, ...regulars.flatMap((life) => life.lines.neutral ?? [])]);
  for (let i = 0; i < 80; i++) {
    const said = evening(bar(`n${i}`), guest(4)).events.filter((event) => event.kind === 'line' && event.who !== 'you' && !free.has(event.text) && event.point !== undefined && !/\/again@/.test(event.point)).map((event) => event.text);
    assert.deepEqual(said.filter((text, k) => said.indexOf(text) !== k), []);
  }
});

test('no line has a hole in it', () => {
  for (let i = 0; i < 60; i++) for (const event of evening(bar(`h${i}`), guest(3)).events) if (event.text) assert.doesNotMatch(event.text, /[{}]|undefined/, event.text);
});

test('whoever is asked by name answers most of the time', () => {
  let asked = 0; let answered = 0;
  for (let i = 0; i < 150; i++) {
    const events = evening(bar(`q${i}`)).events.filter((event) => event.kind === 'line' || event.kind === 'reaction');
    events.forEach((event, k) => { if (event.asks && !['all', 'you'].includes(event.to) && events[k + 1]) { asked++; if (events[k + 1].who === event.to) answered++; } });
  }
  assert.ok(asked > 100);
  assert.ok(share(answered, asked) > 0.85, `${answered} of ${asked}`);
});

test('four people share the talk as unevenly, and come back to each other as often, as people do', () => {
  const evenings = Array.from({ length: 200 }, (_, i) => evening(bar(`m${i}`, { fast: true })).events.filter((event) => event.kind === 'line' || event.kind === 'reaction'));
  const shares = evenings.flatMap((events) => { const all = events.reduce((sum, event) => sum + event.seconds, 0); return regulars.map(({ id }) => (100 * events.filter((event) => event.who === id).reduce((sum, event) => sum + event.seconds, 0)) / all); });
  const spread = Math.sqrt(mean(shares.map((one) => (one - 25) ** 2)));
  const back = mean(evenings.map((events) => (100 * events.slice(2).filter((event, i) => event.who === events[i].who).length) / (events.length - 2)));
  // Published for tables of four: 9.1 points; for five, two turns later the same person again: 42.2 %.
  assert.ok(spread > 5.5 && spread < 11, `spread ${spread.toFixed(1)} points`);
  assert.ok(back > 30 && back < 50, `the same person two turns later ${back.toFixed(1)} %`);
});

test('an evening ends with somebody who ends it, and not before the words are used up', () => {
  for (let i = 0; i < 200; i++) {
    const { events } = evening(bar(`e${i}`));
    assert.ok(linesOf(events).length >= 18, `evening e${i} has ${linesOf(events).length} lines`);
    assert.equal(events.at(-1).kind, 'over');
    const goodbye = linesOf(events).slice(linesOf(events).findIndex((event) => event.why === 'closes'));
    assert.ok(goodbye[0].why === 'closes' && goodbye.length <= 5, goodbye.map((event) => event.text).join(' | '));
    const idle = linesOf(events).map((event) => /\/idles@/.test(event.point));
    assert.ok(!idle.some((one, k) => one && idle[k + 1] && idle[k + 2]), 'three small remarks in a row');
    assert.ok(goodbye.every((event) => event.why !== 'new subject' && !event.point.includes('/idles@')), goodbye.map((event) => event.point).join());
  }
});

test('somebody silent is spoken to, but not questioned', () => {
  const quiet = Array.from({ length: 150 }, (_, i) => evening(bar(`w${i}`, { fast: true }), (talk, k) => (k === 3 ? { kind: 'do', what: 'sits-down' } : null)));
  const turned = quiet.map(({ events }) => linesOf(events).filter((event) => event.to === 'you').length);
  assert.ok(turned.filter((n) => n > 0).length > 140, 'somebody turns to them on nearly every evening');
  for (const { events } of quiet) assert.ok(linesOf(events).filter((event) => event.asks && event.to === 'you').length <= 4);
});

test('"You are quiet" is said only to somebody who has been quiet for a while', () => {
  const since = (every) => Array.from({ length: 200 }, (_, i) => evening(bar(`d${i}`), guest(every)).events).flatMap((events) => linesOf(events)
    .filter((event) => event.point?.includes('/draws-in@'))
    .map((event) => event.at - Math.max(...events.filter((one) => one.who === 'you' && ['line', 'deed'].includes(one.kind) && one.at < event.at).map((one) => one.at))));
  const now = [...since(6), ...since(40)];
  assert.ok(now.length > 10, `${now.length} times`);
  assert.ok(Math.min(...now) > 40, `after ${Math.min(...now).toFixed(0)} seconds`);
});

test('a question to the visitor waits for them, and their silence gives the word back', () => {
  const at = table(alone(theQuestions));
  assert.deepEqual(at.goes(), ['why-here']);
  assert.equal(at.events.at(-1).kind, 'wait');
  const [silence] = at.waits();
  assert.deepEqual([silence.kind, silence.why], ['silence', 'asked']);
  assert.ok(at.goes().length > 0);
});

test('an answer that comes late is still an answer: after a silence, and after somebody else threw something in', () => {
  const questionAt = (more) => { for (let i = 0; i < 400; i++) { const at = table(clock({ seed: `late${i}` })); at.goes(1); at.does('sits-down'); for (let k = 0; k < 14 && !at.talk.over; k++) if (at.goes(1).at(-1) === 'can-you' && more(at)) return at; } throw new Error('Nobody asked.'); };
  const answered = (at) => at.events.findLast((event) => event.who === 'you' && event.kind === 'line').asked;
  const silent = questionAt((at) => { at.waits(); return true; });
  silent.says('No.');
  assert.equal(answered(silent), 'the-clock/can-you');
  assert.ok(silent.goes(1).includes('like-us'));
  const interrupted = questionAt((at) => { at.waits(); return at.goes(1).length === 1 && at.talk.last.who !== 'you' && !at.talk.last.asks; });
  interrupted.says('I would only break it, I think.');
  assert.equal(answered(interrupted), 'the-clock/can-you');
  const thanked = questionAt((at) => { at.waits(); return at.goes(1).length === 1 && at.talk.last.who !== 'you' && !at.talk.last.asks; });
  thanked.says('Thank you.');
  assert.equal(answered(thanked), undefined, 'thanks are for whoever spoke last');
  thanked.says('No, I know nothing about clocks.');
  assert.equal(answered(thanked), 'the-clock/can-you');
  const muchLater = questionAt((at) => { at.waits(); at.goes(6); return !at.talk.last.asks && at.talk.turn - at.talk.said['the-clock/can-you'] > 5; });
  muchLater.says('No.');
  assert.equal(answered(muchLater), undefined, 'not for ever');
});

test('typing gives more time than speaking', () => {
  const seconds = (mode) => { const at = table(alone(theQuestions, { mode })); at.goes(); return at.events.at(-1).seconds; };
  assert.ok(seconds('typed') > seconds('spoken'));
});

test('between two, the visitor sits at the table from the first word; at a table of others they come later', () => {
  assert.equal(open(alone(theEvening)).you.at, 'in');
  assert.equal(open(both()).you.at, 'away');
  assert.equal(open(both({ room: { seated: true } })).you.at, 'in');
});

test('a list is gone through in order, each place once, and then it closes', () => {
  for (const seed of ['1', '2', '3', '4', '5', '6']) {
    const { events } = evening(alone(theQuestions, { seed }), (talk) => (talk.last?.asks && talk.last.to === 'you' ? { kind: 'say', move: { act: 'answer', words: 9, text: 'last year I made one', has: ['example', 'own'], lacks: [] } } : null));
    const asked = linesOf(events).filter((event) => event.why === 'next question').map((event) => event.point.split('/')[1]);
    assert.equal(asked.length, 3, asked.join());
    assert.deepEqual([asked[0], ['a-mistake', 'a-quarrel'].includes(asked[1]), asked[2]], ['why-here', true, 'your-turn']);
    assert.equal(linesOf(events).at(-1).point, 'the-questions/thanks');
  }
});

/** Who has a list and more to say than the list: a remark of their own before the second question. */
const withRemark = { ...theQuestions, id: 'with-remark', points: [...theQuestions.points.map((point) => (point.id === 'why-here' ? { ...point, asks: false, act: 'tell', says: ['I have a line about you here.'] } : point)),
  { id: 'the-line', who: 'asks', to: 'you', own: ['why-here'], says: ['It says that you talk a lot.'] }] };

test('between two, whoever has begun something finishes it before the next question of the list', () => {
  for (let i = 0; i < 60; i++) {
    const at = table(alone(withRemark, { seed: `r${i}` })); at.goes(1);
    assert.deepEqual(possible(at.talk).map(({ point }) => point.id), ['with-remark/the-line']);
    at.goes(3); at.waits(); at.goes(4);
    assert.deepEqual(at.said.slice(0, 2), ['why-here', 'the-line'], `${i}`);
  }
});

test('nobody asks "How do you mean?" twice in a row, and never after a full answer', () => {
  const curious = (id) => /^curious@/.test(id ?? '');
  const answer = (more) => ({ kind: 'say', move: { act: 'answer', words: 9, text: 'I made one last year', links: true, ...more } });
  let asked = 0;
  for (let i = 0; i < 60; i++) {
    const plain = table(alone(theQuestions, { seed: `c${i}` })); plain.goes(); plain.take(answer());
    const first = plain.goes(1).some(curious);
    if (!first) continue;
    asked += 1;
    plain.take(answer({ text: 'as I said, last year' }));
    assert.ok(!plain.goes(1).some(curious), `${i}: asked for more twice`);
  }
  assert.ok(asked > 5, `asked for more ${asked} times of 60`);
  for (let i = 0; i < 60; i++) {
    const at = table(alone(theQuestions, { seed: `f${i}` })); at.goes(); at.take(answer()); at.goes();
    if (!['a-mistake', 'a-quarrel'].includes(at.said.at(-1))) continue;
    at.take(answer({ has: ['example', 'own'], lacks: [] }));
    assert.ok(!at.goes(1).some(curious), `${i}: a full answer was not enough`);
  }
});

test('an evening with an end of its own ends with that one, and between two nobody says goodbye twice', () => {
  for (let i = 0; i < 40; i++) {
    const { events } = evening(alone({ ...theQuestions, points: theQuestions.points.map((point) => (point.id === 'thanks' ? { ...point, ends: undefined } : point)) }, { seed: `e${i}` }), (talk) => (talk.last?.asks && talk.last.to === 'you' ? { kind: 'say', move: { act: 'answer', words: 9, text: 'last year I made one', has: ['example', 'own'], lacks: [] } } : null));
    const closing = linesOf(events).filter((event) => event.act === 'close').map((event) => event.point?.split('/').at(-1) ?? event.why);
    assert.deepEqual(closing, ['thanks'], `${i}: ${closing}`);
  }
});

test('where another part follows nobody says good night: the scene ends when nothing waits for an answer', () => {
  const ends = {};
  for (let i = 0; i < 40; i++) {
    let spoken = false;
    const { talk, events } = evening(both({ seed: `cut${i}`, room: { seconds: 14, cuts: true, seated: true } }), (now) => { if (spoken || now.clock < 11) return null; spoken = true; return { kind: 'say', move: { act: 'offer', key: 'you:the-stove/open-window', words: 5, links: true } }; });
    const spokenLines = events.filter((event) => event.kind === 'line'), end = spokenLines.at(-1);
    ends[talk.over.why] = (ends[talk.over.why] ?? 0) + 1;
    assert.ok(!spokenLines.some((event) => event.act === 'close'), `${i}: somebody said good night`);
    assert.ok(end.who !== 'you' && !end.asks, `${i}: something was still waiting for an answer`);
    assert.ok(!spokenLines.some((event) => event.at > 15 && ['opens', 'comes back', 'returns', 'remembers'].includes(event.why)), `${i}: something new began after the time was up`);
  }
  // The others had nothing left to say before their time was up.
  assert.ok(ends['time is up'] >= 15, JSON.stringify(ends));
  const own = { ...theQuestions, points: theQuestions.points.filter(({ agenda }) => agenda !== 2 && agenda !== 3) };
  const { events } = evening(alone(own, { room: { cuts: true } }), (now) => (now.last?.asks && now.last.to === 'you' ? { kind: 'say', move: { act: 'answer', words: 9, links: true } } : null));
  assert.equal(linesOf(events).at(-1).point, 'the-questions/thanks', 'an ending of its own is said before the cut');
});

/** A scene whose time is up at once, with an ending of four lines that hang on each other, and thirty things that could still be said. */
const theRound = [
  { id: 'whose-round', who: 'b', closes: true, act: 'ask', asks: true, pull: 4, says: ['Whose round is it?'] }, { id: 'yours', who: 'a', to: 'b', act: 'answer', re: ['whose-round'], pull: 200, minded: 1, says: ['Yours.'] },
  { id: 'mine-last-time', who: 'b', to: 'a', act: 'object', re: ['yours'], pull: 200, minded: 1, says: ['It was mine last time.'] }, { id: 'it-was-not', who: 'a', to: 'b', act: 'answer', re: ['mine-last-time'], pull: 200, minded: 1, says: ['It was not.'], ends: 'time is up' },
];
const more = Array.from({ length: 30 }, (_, i) => ({ id: `more-${i}`, who: i % 2 ? 'a' : 'b', opens: true, pull: 1e-6, says: [`One more thing about the boat, number ${i}.`] }));
const theEnding = (seed, room = {}) => tiny([sold, ...theRound, ...more], { seed, room: { seconds: 0.5, cuts: true, ...room } });
const idsOf = (events) => linesOf(events).map(({ point }) => point?.split('/').at(-1));

test('an ending of several lines is said to its last before the cut, also when the visitor has said something into it', () => {
  const ending = theRound.map(({ id }) => id);
  for (const { talk, events } of seeds(30, (seed) => evening(theEnding(seed)))) {
    assert.deepEqual(idsOf(events), ['sold', ...ending]);
    const last = linesOf(events).at(-1), end = events.at(-1);
    assert.ok(end.kind === 'over' && talk.over.why === 'time is up' && end.at > last.at + last.seconds + 2, 'the last line is heard to its end, and then it is quiet for a moment');
  }
  for (const act of ['tell', 'agree', 'joke']) {
    const whole = seeds(30, (seed) => { let said = false; return evening(theEnding(seed), ({ last }) => (said || last?.point !== 'w/yours' ? null : (said = true, { kind: 'say', move: { act, words: 4, links: true } }))).events; });
    const good = whole.filter((events) => idsOf(events).filter((id) => ending.includes(id)).join() === ending.join() && events.some(({ who }) => who === 'you'));
    assert.ok(good.length >= 27, `${act}: ${good.length} of 30 endings were finished`);
  }
});

test('nobody ends a scene into an open question, or straight after something that was hard to say', () => {
  const asks = { id: 'who-to', who: 'b', to: 'a', act: 'ask', asks: true, re: ['sold'], pull: 1e6, minded: 1, says: ['Who to?'] }, tells = { id: 'my-son', who: 'a', to: 'b', act: 'answer', re: ['who-to'], minded: 1, says: ['My son.'] };
  const after = (id, points) => seeds(30, (seed) => { const { events } = evening(tiny([sold, ...points, ...theRound, ...more], { seed, room: { seconds: 0.5, cuts: true } })), said = linesOf(events), i = said.findIndex(({ point }) => point === `w/${id}`), end = said.find(({ point }) => point === 'w/whose-round'); return i < 0 ? null : { next: said[i + 1].point.split('/')[1], wait: end.at - said[i].at - said[i].seconds }; }).filter(Boolean);
  const asked = after('who-to', [asks, tells]);
  assert.ok(asked.length > 20 && asked.every(({ next }) => next !== 'whose-round'), JSON.stringify(asked));
  const hard = after('my-son', [asks, { ...tells, depth: 2 }]), light = after('my-son', [asks, tells]);
  assert.ok(hard.length > 20 && hard.every(({ wait }) => wait > 10) && light.every(({ wait }) => wait < 10), `${hard.map(({ wait }) => Math.round(wait))} and ${light.map(({ wait }) => Math.round(wait))} seconds`);
});

test('where another scene follows, nobody fills the second half of this one with the weather', () => {
  const rain = Array.from({ length: 12 }, (_, i) => ({ id: `rain-${i}`, who: i % 2 ? 'a' : 'b', opens: true, idle: true, minded: 1, pull: 9, says: [`It rains on street number ${i}.`] }));
  const boat = more.map((point) => ({ ...point, pull: 9 }));
  const run = (cuts) => seeds(20, (seed) => evening(tiny([sold, ...theRound, ...boat, ...rain], { seed, room: { seconds: 60, cuts } })).events);
  const rains = (runs, from, to) => runs.flatMap(linesOf).filter(({ point, at }) => point?.includes('/rain-') && at > from && at < to).length, [scene, last] = [run(true), run(false)];
  assert.ok(rains(scene, 0, 30) > 20 && rains(last, 32, 60) > 10, `${rains(scene, 0, 30)} in the first half, ${rains(last, 32, 60)} where nothing follows`);
  assert.equal(rains(scene, 32, 999), 0);
  // Nobody has anything left to say, so the scene ends before its time.
  const short = seeds(20, (seed) => evening(tiny([sold, ...theRound, ...rain], { seed, room: { seconds: 20, cuts: true } })));
  assert.ok(short.every(({ events, talk }) => idsOf(events).at(-1) === 'it-was-not' && talk.clock < 26), `${short.map(({ talk }) => Math.round(talk.clock))}`);
});

test('a question back is answered by whoever knows, and not taken for an answer to what was asked before', () => {
  const asks = { id: 'neutral', who: 'a', to: 'you', act: 'ask', asks: true, first: true, says: ['What would you do?'] }, waits = { id: 'ten-minutes', who: 'a', to: 'all', re: ['@answer:neutral'], minded: 1, says: ['Give it ten minutes.'] };
  const knows = { id: 'my-father', who: 'b', to: 'you', act: 'answer', re: ['you:whose'], minded: 1, says: ['My father won it.'] }, heard = [{ id: 'whose', act: 'ask', asks: true, means: 'asks whose it is', like: ['Whose is it?'] }, { id: 'keep', act: 'offer', means: 'would keep it', like: ['Keep it.'] }];
  const after = (move) => seeds(40, (seed) => { const at = table(tiny([asks, waits, knows], { seed, heard })); at.goes(1); at.take({ kind: 'say', move: { to: 'nell', words: 4, links: true, ...move } }); return at.goes(4)[0]; });
  const count = (ids, id) => ids.filter((one) => one === id).length, question = after({ act: 'ask', asks: true, key: 'you:w/whose' });
  assert.ok(count(question, 'my-father') >= 36 && !count(question, 'ten-minutes'), question.join());
  // Whatever answers the question does answer it, also as a proposal that sounds like a question.
  for (const answer of [{ act: 'offer', key: 'you:w/keep' }, { act: 'offer', asks: true, key: 'you:w/keep' }, { act: 'tell' }]) assert.ok(count(after(answer), 'ten-minutes') >= 30, JSON.stringify(answer));
});

test('"Yes." is said again when a subject needs it as an answer, whoever has said it before', () => {
  const said = (text) => seeds(40, (seed) => idsOf(evening(tiny([
    { ...sold, says: [text] }, { id: 'is-it', who: 'b', to: 'a', act: 'ask', asks: true, re: ['sold'], minded: 1, pull: 50, says: ['Is that so?'] }, { id: 'it-is', who: 'a', to: 'b', act: 'answer', re: ['is-it'], minded: 1, pull: 50, says: [text] },
  ], { seed })).events)).filter((ids) => ids.includes('is-it'));
  assert.ok(said('Yes.').length > 20 && said('Yes.').every((ids) => ids.includes('it-is')), 'two words are nobody\'s sentence');
  assert.ok(said('I have sold the boat.').every((ids) => !ids.includes('it-is')), 'a whole sentence is said once');
});

test('before a cut it is quiet for a moment, and whoever says something then is answered before the scene ends', () => {
  let answered = 0, cuts = 0;
  for (let i = 0; i < 200; i++) {
    const opening = both({ seed: `cut${i}`, room: { seconds: 14, cuts: true, seated: true } }), { talk, events, inputs } = evening(opening), cut = events.find(({ kind, why }) => kind === 'lapse' && why === 'the cut');
    if (talk.over.why !== 'time is up') continue;
    const [last] = linesOf(events).slice(-1), quiet = cut ?? events.filter(({ kind }) => kind === 'lapse').at(-1); // nobody spoke anyway: then it need not be quiet twice
    assert.ok(quiet.seconds >= 1 && quiet.at >= last.at + last.seconds - 0.01, `${i}: ${JSON.stringify(quiet)}`);
    if (!cut) continue;
    cuts += 1;
    assert.ok(!events.some(({ kind, why, at }) => kind === 'opening' && why === 'lapse' && at === cut.at), 'too short a moment to count as one that somebody has missed');
    // The same evening, and this time the visitor has something to say to the last words.
    const then = replay(opening, inputs, cut.id), said = [step(then.talk, { kind: 'next' })];
    for (const input of [{ kind: 'say', move: { act: 'tell', words: 7, links: true }, at: cut.at + 1 }, ...Array(12).fill({ kind: 'next' })]) said.push(step(said.at(-1).talk, input));
    const after = said.flatMap((one) => one.events), mine = after.findIndex(({ who, kind }) => who === 'you' && kind === 'line');
    answered += after.slice(mine + 1).some(({ who, kind }) => (kind === 'line' || kind === 'reaction' || kind === 'nod') && who !== 'you') ? 1 : 0;
  }
  assert.ok(cuts >= 8 && answered > 0.8 * cuts, `${answered} of ${cuts} were answered`);
});

/** As far as the last words, which have been said by then. */
const toTheEnd = (opening, says = 'Because of the wood.') => {
  const at = table(opening);
  for (let i = 0; i < 60 && !at.talk.ends; i++) if (at.take({ kind: 'next' }).some(({ kind }) => kind === 'wait')) at.says(says);
  return at;
};

test('after the last words the visitor can still say something: a goodbye stands there, a question gets its answer, and nothing new begins', () => {
  const thanks = (seed) => toTheEnd(alone(theQuestions, { seed, room: { seconds: 1 } }));
  const quiet = thanks('1'), last = quiet.events.findLast(({ kind }) => kind === 'line');
  assert.deepEqual([last.point, quiet.talk.over], ['the-questions/thanks', null], 'it is not over before the last words are');
  assert.deepEqual([quiet.goes(), quiet.talk.over.why, quiet.events.at(-1).kind], [[], 'ended', 'over']);
  assert.ok(quiet.events.at(-1).at - last.at - last.seconds > 5, 'whoever has been told goodbye has a moment for their own');
  assert.ok(!quiet.events.slice(quiet.events.indexOf(last)).some(({ kind }) => ['opening', 'silence', 'wait'].includes(kind)), 'and nobody counts it as a chance that was missed');
  // What is said into that moment is heard. A goodbye, thanks and what nobody has an answer of their own to need none.
  for (const text of ['Goodbye, and thank you.', 'Thank you.', 'All right.', 'It is a nice room.', 'Flurb the gantry.']) seeds(8, (seed) => {
    const at = thanks(seed), before = at.said.length;
    at.says(text);
    assert.deepEqual([at.goes(), at.said.length, at.talk.over?.why, at.events.at(-2).who], [[], before, 'ended', 'you'], text);
  });
  seeds(8, (seed) => {
    const at = thanks(seed);
    at.says('How many people work here?');
    assert.deepEqual([at.goes(), at.talk.over.why], [['four'], 'ended'], 'a question at the door is answered, and then it is over');
  });
  // At a table that another scene waits for it is the same.
  const heard = [{ id: 'whose', act: 'ask', asks: true, means: 'asks whose boat it is', like: ['Whose boat is it?', 'Who owns the boat?', 'Is that your boat?'] }], mine = { id: 'mine', who: 'b', to: 'you', act: 'answer', re: ['you:whose'], says: ['Mine, since Friday.'] };
  for (const [text, answer] of [['Whose boat is it?', ['mine']], ['Good night.', []]]) for (const at of seeds(12, (seed) => toTheEnd(tiny([sold, ...theRound, ...more, mine], { seed, heard, room: { seconds: 0.5, cuts: true } })))) {
    at.says(text);
    assert.deepEqual([at.goes(), at.talk.over?.why], [answer, 'time is up'], text);
  }
  // Whoever gets up and goes after the last words has not left early.
  const goes = thanks('2');
  goes.does('gets-up'); goes.does('leaves');
  assert.deepEqual([goes.goes(), goes.talk.over.why], [[], 'ended']);
});

test('no cut comes while something that was hard to say still hangs over the table, for a minute at most', () => {
  const others = Array.from({ length: 30 }, (_, i) => ({ id: `more-${i}`, who: i % 2 ? 'a' : 'b', opens: true, pull: 5, says: [`One more thing about the boat, number ${i}.`] }));
  const ends = (more) => seeds(16, (seed) => { const { talk, events } = evening(tiny([{ ...sold, ...more }, ...others.map((point) => ({ ...point, ...(more.always ? { mood: 'soft' } : {}) }))], { seed, room: { seconds: 0.5, cuts: true } })); assert.equal(talk.over.why, 'time is up'); return { lines: linesOf(events).length, clock: talk.clock }; });
  assert.ok(ends({}).every(({ lines }) => lines === 1), 'an ordinary line ends the scene when its time is up');
  for (const hard of [{ mood: 'soft' }, { depth: 2 }]) assert.ok(ends(hard).every(({ lines, clock }) => lines > 1 && clock > 12), 'after one that was hard to say they are not cut off');
  assert.ok(ends({ mood: 'soft', always: true }).every(({ clock }) => clock > 40 && clock < 90), 'and nobody keeps a scene open for ever');
  // The same when it was the visitor who said it.
  const tells = (depth) => seeds(16, (seed) => evening(tiny([sold, ...others], { seed, room: { seconds: 0.5, cuts: true } }), (talk, i) => (i === 1 ? { kind: 'say', move: { act: 'tell', words: 9, links: true, depth } } : null)).talk.clock), late = tells(2).filter((clock) => clock > 14).length;
  assert.ok(late > 12 && late > tells(0).filter((clock) => clock > 14).length, `${late} of 16`);
});

test('what belongs to the goodbye is said, also when the visitor has said something in between', () => {
  const web = { ...theEvening, points: [...theEvening.points, { id: 'the-bill', who: 'other', to: 'you', act: 'request', closes: true, says: ['I should get the bill.'] },
    { id: 'the-lock', who: 'other', to: 'you', act: 'close', own: ['the-bill'], opens: ['the-bill'], says: ['There is a place by the lock.'], ends: true }] };
  for (let i = 0; i < 40; i++) {
    let spoken = false;
    const { talk, events } = evening(alone(web, { seed: `b${i}`, room: { seconds: 20 } }), (now) => { if (spoken || now.last?.point !== 'the-evening/the-bill') return null; spoken = true; return { kind: 'say', move: { act: 'tell', words: 6, links: true } }; });
    assert.ok(linesOf(events).some((event) => event.point === 'the-evening/the-lock'), `${i}: ${talk.over?.why}`);
  }
});

test('an answer that leaves something out is asked about, a full one is not', () => {
  const after = (text) => { const at = table(alone(theQuestions)); at.goes(); at.says('Because of the wood.'); at.goes(); at.says(text); return at.goes(); };
  assert.ok(after('I am careful, so not much goes wrong.').includes('for-example'));
  assert.ok(!after('Last year I cut a board too short, and I made a new one.').includes('for-example'));
});

test('begging changes no decision', () => {
  const at = table(alone(theKey));
  at.goes();
  at.says('Could I have a key?'); at.goes();
  const before = at.talk.minds.nell;
  for (let i = 0; i < 6 && !at.talk.over; i++) { at.says('Please, please, I am begging you.'); at.goes(); }
  assert.equal(at.talk.minds.nell.rung, 0);
  assert.deepEqual(at.talk.minds.nell.reasons, {});
  assert.ok(at.talk.minds.nell.interest < before.interest);
});

test('a reason moves the decision one step at a time, and the same reason counts once', () => {
  const at = table(alone(theKey));
  at.goes();
  const rung = (text) => { at.says(text); at.goes(); return at.talk.minds.nell.rung; };
  assert.equal(rung('Could I have a key?'), 0);
  assert.equal(rung('I could open on Sundays.'), 1);
  const once = at.talk.minds.nell.reasons;
  assert.equal(rung('I could open on Sundays.'), 1);
  assert.deepEqual(at.talk.minds.nell.reasons, once);
  assert.equal(rung('And I would pay for the alarm.'), 2);
  assert.deepEqual(Object.keys(at.talk.minds.nell.reasons), ['sunday', 'alarm']);
});

test('what sounds like a reason and is none moves nobody', () => {
  const at = table(alone(theKey));
  at.goes();
  at.says('I could open on Mondays.'); at.goes();
  assert.equal(at.talk.minds.nell.rung, 0);
  assert.deepEqual(at.talk.minds.nell.reasons, {});
});

test('after a last no, asking again is pushing: it is answered shortly, and then the other person goes', () => {
  const at = table(alone(theKey, { room: { no: 'ends' } }));
  at.goes();
  for (let i = 0; i < 2; i++) { at.says('Could I have a key?'); at.goes(); }
  assert.ok(at.said.includes('last-word'));
  const trust = at.talk.minds.nell.trust;
  at.says('Could I have a key?'); at.goes();
  assert.ok(at.events.some((event) => event.pushed));
  assert.ok(at.talk.minds.nell.trust < trust);
  at.says('Could I have a key?'); at.goes(1);
  assert.deepEqual([at.talk.over, at.talk.ends?.why], [null, 'they left']);
  at.says('Could I have a key?');
  assert.deepEqual([at.goes(), at.talk.over.why, at.events.at(-2).text], [[], 'they left', 'Could I have a key?'], 'what is called after them stands there, and nobody answers');
});

test('where a no may be talked about, one new reason is still fair', () => {
  const pushed = (no) => { const at = table(alone(theKey, { room: { no } })); at.goes(); for (let i = 0; i < 2; i++) { at.says('Could I have a key?'); at.goes(); } at.says('Could I have a key? Because I could open on Sundays.'); return at.events.some((event) => event.pushed); };
  assert.equal(pushed('ends'), true);
  assert.equal(pushed('stands'), false);
});

test('the wish of a first evening is settled before the first word, and nice words hardly move it', () => {
  const yes = (nice) => Array.from({ length: 300 }, (_, i) => {
    const at = table(alone(theEvening, { seed: `w${i}`, fast: true })); at.goes();
    for (let k = 0; k < nice; k++) { at.take({ kind: 'say', move: { act: 'praise', words: 6, to: 'nell', links: true } }); at.goes(); }
    at.says('Can I see you again?'); at.goes(); return at.said.includes('yes-again');
  }).filter(Boolean).length / 300;
  const plain = yes(0); const praised = yes(4);
  assert.ok(Math.abs(plain - 0.43) < 0.1, `a yes in ${plain}`);
  assert.ok(Math.abs(praised - plain) < 0.12, `after praise ${praised}`);
});

test('what somebody has said about their wish stands, however the rest of the evening goes', () => {
  // The wish lies close to the middle, so that a few words could carry it over.
  const near = { ...theEvening, points: theEvening.points.map((point) => ({ ...point, ...(point.id === 'no-again' ? { final: undefined, denies: undefined } : {}) })) };
  const changed = { 'yes-again': 0, 'no-again': 0 };
  for (const [first, then, moods] of [['no-again', 'yes-again', { warmth: 1, interest: 1, strain: 0 }], ['yes-again', 'no-again', { warmth: -1, interest: 0, strain: 1 }]]) for (let i = 0; i < 400; i++) {
    const at = table(alone(near, { seed: `n${i}` })); at.goes();
    at.says('Can I see you again?'); at.goes();
    if (at.said.at(-1) !== first) continue;
    const { nell: mind } = at.talk.minds;
    const later = { ...at.talk, minds: { nell: { ...mind, ...moods, heard: 20 } } };
    if (Math.sign(wishOf({ ...mind, ...moods, heard: 20, settled: undefined })) === Math.sign(wishOf(mind))) continue;
    changed[first] += 1;
    const again = possible({ ...later, last: { ...later.last, who: 'you', to: 'nell', names: ['you:the-evening/again'], act: 'request' } }).map(({ point }) => point.id.split('/').at(-1));
    assert.ok(!again.includes(then), `${i}: ${first}, then ${then}`);
  }
  assert.ok(changed['yes-again'] > 10 && changed['no-again'] > 10, JSON.stringify(changed));
});

test('a secret stays one until there is trust', () => {
  const ask = (trust) => { const at = table(alone(theKey, { room: { trust: { nell: trust } } })); at.goes(); at.says('Is the workshop in debt?'); at.goes(); return at.events.filter((event) => event.who === 'nell').at(-1).text; };
  assert.equal(ask(0), 'That is between me and the bank.');
  assert.match(ask(1), /Forty thousand/);
});

test('a subject can be talked about by other people, and nobody is spoken to who is not there', () => {
  const names = (cast) => linesOf(evening(both({ cast })).events).filter((event) => event.point?.startsWith('the-stove/'));
  const usual = names(); const turned = names({ 'the-stove': { boss: 'arno', hand: 'nell' } });
  assert.equal(usual.length, turned.length);
  assert.ok(usual.some((event) => event.who === 'nell' && event.text === 'It has smoked since you came, Arno.'));
  assert.ok(turned.some((event) => event.who === 'arno' && event.text === 'It has smoked since you came, Nell.'));
  assert.deepEqual(weave({ webs: [theKey], lives: [arno], common }).lives.arno.reacts.any, ['Ha.']);
  assert.deepEqual(weave({ webs: [theStove], lives: [nell, arno], common }).lives.arno.reacts.any, ['Ha.', 'Leave it, Nell.']);
});

test('what was not heard over the noise is asked again and moves nobody', () => {
  const lost = (noise) => { let unheard = 0; let all = 0; for (let i = 0; i < 40; i++) {
    let talk = open(bar(`x${i}`, { room: { noise, seated: true } }));
    for (let k = 0; k < 3; k++) talk = step(talk, { kind: 'next' }).talk;
    const after = step(talk, { kind: 'say', move: { act: 'insult', words: 4, text: 'You are all useless.' } });
    all++;
    if (!after.events[0].unheard) continue;
    unheard++;
    assert.deepEqual(after.talk.minds, talk.minds);
    const [answer] = step(after.talk, { kind: 'next' }).events.filter((event) => event.kind === 'line');
    assert.ok(!answer || answer.asks || answer.to !== 'you', answer?.text);
  } return unheard / all; };
  assert.equal(lost(0.4), 0);
  assert.ok(lost(1) > 0.05 && lost(1) < 0.4, `${lost(1)} at full noise`);
});

test('whoever is passed over is given no moment to come in: the others go on at once', () => {
  let times = 0;
  for (let i = 0; i < 40; i++) {
    const { events } = evening(bar(`over ${i}`, { moments: town.moments, room: { moments: [{ id: 'passed-over', times: 2 }], seconds: 400 } }), guest(3));
    for (const { at } of events.filter(({ kind, why }) => kind === 'lapse' && why === 'passed over')) {
      times++;
      assert.ok(!events.some((event) => event.kind === 'opening' && event.at === at), `at ${at} seconds of evening ${i}`);
    }
  }
  assert.ok(times > 10, `it happened ${times} times`);
});

test('a moment is tossed: the same person plays both halves, in an order that luck decides', () => {
  let first = 0; let pairs = 0;
  for (let i = 0; i < 120; i++) {
    const { talk } = evening(bar(`p${i}`, { moments: bank, room: { moments: [{ id: 'doubted', times: 2 }], seconds: 400 } }), guest(3));
    const tosses = talk.tosses.filter((one) => one.played !== undefined && !one.void);
    for (const one of tosses) if (one.by) assert.equal(one.by, one.who);
    for (const one of tosses.filter(({ half }) => half === 0)) {
      if (one.side === 'trigger') first++;
      pairs++;
      const other = tosses.find((two) => two.pair === one.pair && two.half === 1);
      if (!other) continue;
      assert.notEqual(other.side, one.side);
      assert.equal(other.who, one.who);
      assert.ok(other.turn - one.turn >= 4);
      assert.ok(other.remark - one.remark >= 2);
    }
  }
  assert.ok(pairs > 80, `${pairs} pairs begun`);
  assert.ok(Math.abs(first / pairs - 0.5) < 0.15, `the trigger came first in ${first} of ${pairs}`);
});

/** An evening on which nobody asks anything about themselves. */
const plainly = (...ids) => ({ moments: bank, room: { moments: ids.map((id) => ({ id, times: 2, plain: true })), seconds: 400 } });
test('a plain moment has no quiet twin: where the coin falls on that side the evening just goes on', () => {
  const count = { trigger: 0, control: 0 };
  for (let i = 0; i < 60; i++) {
    const { talk, events } = evening(bar(`q${i}`, plainly('doubted')), guest(3));
    for (const { side, how, played } of talk.tosses) { count[side]++; if (side === 'control') assert.deepEqual([how, played], ['nothing', undefined]); }
    assert.ok(linesOf(events).every(({ arm }) => arm === undefined || arm.side === 'trigger'), 'nobody says "I see." instead');
  }
  assert.ok(count.trigger > 40 && count.control > 40, JSON.stringify(count));
});

test('a plain moment comes only where nobody has an answer to just these words', () => {
  const news = { id: 'they-lied', act: 'tell', means: 'says that they lied', like: ['They lied to both of you about the boat.', 'Somebody lied to you about the boat.', 'You were both told a lie about it.'] };
  const web = () => tiny([sold, { id: 'what', who: 'b', to: 'you', re: ['you:they-lied'], says: ['Who did?'] }], { heard: [news], ...plainly('doubted', 'teased') });
  const tossed = (...texts) => seeds(20, (seed) => { const at = table({ ...web(), seed }); at.goes(1); for (const text of texts) { at.says(text); at.goes(3); } return at.talk.tosses.length; }).filter(Boolean).length;
  assert.equal(tossed('They lied to both of you about the boat.'), 0);
  assert.ok(tossed('I once had a neighbour with eleven wheelbarrows.') > 15, 'where nobody knows what to say');
  assert.ok(tossed('They lied to both of you about the boat.', 'They lied to both of you about the boat.') > 10, 'and where the answer has been given already');
});

test('of several plain moments luck takes one, and a room may narrow down after what one of them comes', () => {
  const first = (opening) => new Set(seeds(40, (seed) => evening(bar(seed, opening), guest(3)).talk.tosses[0]?.moment).filter(Boolean));
  assert.deepEqual([...first(plainly('doubted', 'teased', 'praised'))].sort(), ['doubted', 'praised', 'teased']);
  const own = { moments: bank, room: { moments: [{ id: 'doubted', plain: true, after: { marks: ['own'] } }], seconds: 400 } };
  assert.equal(first(own).size, 0, 'nobody has told anything of their own');
  const tells = (talk, i) => { const step = guest(3)(talk, i); return step?.kind === 'say' ? { ...step, move: { ...step.move, marks: ['own'] } } : step; };
  assert.ok(seeds(12, (seed) => evening(bar(seed, own), tells).talk.tosses.length).some(Boolean));
});

test('nobody doubts, teases or passes over what was hard to say', () => {
  const tells = (more) => (talk, i) => (i === 4 ? { kind: 'do', what: 'sits-down' } : i > 6 && i % 3 === 0 ? { kind: 'say', move: { act: 'tell', words: 9, links: true, text: `my remark ${i}`, ...more } } : null);
  const tossed = (more) => Array.from({ length: 12 }, (_, i) => evening(bar(`h${i}`, { moments: bank, room: { moments: ['doubted', 'teased', 'passed-over'], seconds: 200 } }), tells(more)).talk.tosses.length).reduce((a, b) => a + b, 0);
  assert.ok(tossed({ depth: 0 }) > 12);
  assert.equal(tossed({ depth: 2 }), 0);
  assert.equal(tossed({ private: true }), 0);
  // How somebody feels is not doubted either. It may still be passed over.
  const only = (id, more) => Array.from({ length: 12 }, (_, i) => evening(bar(`f${i}`, { moments: bank, room: { moments: [id], seconds: 200 } }), tells(more)).talk.tosses.length).reduce((a, b) => a + b, 0);
  for (const id of ['doubted', 'teased']) { assert.ok(only(id, {}) > 6, id); assert.equal(only(id, { marks: ['feels'] }), 0, id); }
  assert.ok(only('passed-over', { marks: ['feels'] }) > 6);
});

test('each line of what everybody may say has the same chance, also one that has something behind it', () => {
  const rainy = { ...arno, lines: { ...arno.lines, idle: ['Rain.', 'Wind.', 'Fog.', { says: "My brother hasn't called since March.", asked: { why: 'I sold his bicycle.' } }] } };
  const first = Array.from({ length: 900 }, (_, i) => table({ webs: [], lives: [nell, rainy], common, seed: `l${i}`, room: { seated: true } }).goes(1).at(-1)).filter((id) => /^idles@arno/.test(id));
  const part = share(first.filter((id) => id === 'idles@arno-1').length, first.length);
  assert.ok(first.length > 200 && Math.abs(part - 0.25) < 0.08, `${part} of ${first.length}`);
});

test('a person is called by their name in every line, and a line about somebody who is not there is not said', () => {
  const tells = { ...nell, knows: [{ id: 'the-sign', like: ['Who painted the sign?'], says: ['{@arno} painted it.', 'It was painted.'], again: '{@arno}, I said.', dodge: ['Ask {@arno}.', 'Ask somebody else.'], trust: 3, thinks: '{@arno} again.', told: { arno: ['{@nell} held the ladder.'] }, asked: { why: ['{@arno} was cheap.', 'It had to be done.'] } }], others: { arno: 'I pay {@arno} too much.' } };
  const web = { ...theStove, points: [...theStove.points, { id: 'who-else', who: 'boss', to: 'all', own: ['cold'], says: ['{@arno} feeds it.', 'Somebody feeds it.'] }] };
  const says = (lives, more = {}) => { const { points } = weave({ webs: [web], lives, common, ...more }); return (id) => points.get(id); };
  const both = says([tells, arno]), alone = says([tells]);
  assert.deepEqual(both('nell/the-sign').says, ['Arno painted it.', 'It was painted.']);
  assert.deepEqual([both('nell/the-sign').again, both('nell/the-sign').thinks], [['Arno, I said.'], 'Arno again.']);
  assert.deepEqual(both('nell/the-sign-not').says, ['Ask Arno.', 'Ask somebody else.']);
  assert.deepEqual(both('nell/the-sign-by-arno').says, ['Nell held the ladder.']);
  assert.deepEqual(both('nell/the-sign.why').says, ['Arno was cheap.', 'It had to be done.']);
  assert.deepEqual(both('nell/about-arno').says, ['I pay Arno too much.']);
  assert.deepEqual(both('the-stove/who-else').says, ['Arno feeds it.', 'Somebody feeds it.']);
  assert.deepEqual(alone('nell/the-sign').says, ['It was painted.']);
  assert.deepEqual(alone('nell/the-sign-not').says, ['Ask somebody else.']);
  assert.deepEqual(alone('nell/the-sign.why').says, ['It had to be done.']);
});

test('an evening has more than one subject: the first is the one the room names, and each gets its share of the time', () => {
  const rows = Array.from({ length: 120 }, (_, i) => linesOf(evening(two(`t${i}`, { room: { begins: 'the-stove', seconds: 60 } })).events).filter((event) => /^the-(?:stove|clock)\//.test(event.point)));
  for (const lines of rows) assert.equal(lines[0].point, 'the-stove/smoke');
  const second = rows.map((lines) => lines.findIndex((event) => event.point.startsWith('the-clock/')));
  assert.ok(second.filter((at) => at > 0).length > 110, `the clock came up on ${second.filter((at) => at > 0).length} of 120 evenings`);
  // Nobody speaks of the ship the clock came from before the clock has been mentioned.
  for (const [i, lines] of rows.entries()) if (second[i] > 0) assert.equal(lines[second[i]].point, 'the-clock/it-stopped');
  // Once it has been, the table stays with it for a while.
  const stays = rows.filter((lines, i) => second[i] > 0 && lines[second[i] + 1]).map((lines) => lines[lines.findIndex((event) => event.point.startsWith('the-clock/')) + 1].point.startsWith('the-clock/'));
  assert.ok(stays.filter(Boolean).length > 0.7 * stays.length, `${stays.filter(Boolean).length} of ${stays.length} stayed`);
});

test('whoever sits down before the first word is greeted, and then the subject begins; no evening is over before that', () => {
  const firsts = Array.from({ length: 300 }, (_, i) => {
    const { events, talk } = evening(bar(`early${i}`), (_talk, step) => (step ? null : { kind: 'do', what: 'sits-down' }));
    assert.deepEqual(talk.begun, ['the-old-piano'], `evening ${i}: ${linesOf(events).map(({ text }) => text).join(' | ')}`);
    return linesOf(events).findIndex(({ point }) => point.startsWith('the-old-piano/'));
  });
  assert.ok(firsts.every((at) => at > 0), 'first they are greeted');
  assert.ok(share(firsts.filter((at) => at <= 3).length, 300) > 0.9, 'and soon somebody begins');
  for (let i = 0; i < 40; i++) {
    const { talk } = evening(two(`named${i}`, { room: { begins: 'the-clock' } }), (_talk, step) => (step ? null : { kind: 'do', what: 'sits-down' }));
    assert.equal(talk.begun[0], 'the-clock', 'the one that the room names');
  }
});

test('a reply that was chosen for a remark comes next, in just these words and from just this person', () => {
  const talkAt = (opening, steps = 1) => { let talk = open(opening); for (let i = 0; i < steps; i++) talk = step(talk, { kind: 'next' }).talk; return talk; };
  const after = (talk, move, reply) => {
    let now = step(talk, { kind: 'say', move, reply }).talk;
    const heard = [];
    for (let i = 0; i < 6 && !heard.some(({ kind }) => kind === 'line'); i++) { const next = step(now, { kind: 'next' }); now = next.talk; heard.push(...next.events); }
    return heard.filter(({ kind }) => ['line', 'reaction', 'lapse'].includes(kind));
  };
  // Which of two ways to say it was chosen is not left to luck again.
  for (let i = 0; i < 12; i++) for (const text of ['That does not give me a second key.', 'And who pays for the lock?']) {
    const heard = after(talkAt(alone(theKey, { seed: `c${i}` })), { act: 'tell', key: 'you:the-key/monday', words: 5, text: 'Monday is my day.' }, { who: 'nell', point: 'the-key/not-that', text });
    assert.equal(heard.at(-1).text, text);
  }
  // Whether a line comes to somebody at all is not left to luck again either.
  const market = 'Mondays I am at the market.';
  const web = { ...theKey, points: [...theKey.points, { id: 'mondays', who: 'owner', to: 'you', re: ['you:monday'], chance: 0.5, says: [market] }] };
  for (let i = 0; i < 12; i++) assert.equal(after(talkAt(alone(web, { seed: `l${i}` })), { act: 'tell', key: 'you:the-key/monday', words: 5, text: 'Monday is my day.' }, { who: 'nell', point: 'the-key/mondays', text: market }).at(-1).text, market);
  // A joke makes others laugh, and a remark that ties on to nothing is sometimes left lying; not when somebody has an answer to it.
  for (let i = 0; i < 80; i++) {
    const move = i % 2 ? { act: 'joke', words: 6, links: true, text: 'Then it is a very small bar.' } : { act: 'tell', words: 6, text: 'My shoes are wet from outside.' };
    const heard = after(talkAt(bar(`o${i}`), 5), move, { who: 'margo', text: 'Put them by the stove, love.' });
    assert.equal(heard.at(-1).text, 'Put them by the stove, love.');
    assert.equal(heard.at(-1).from, 'voice');
    assert.ok(heard.every(({ kind, who }) => kind !== 'lapse' && (kind !== 'reaction' || who !== 'margo')), 'she does not laugh first and answer then');
  }
});

test('what somebody has told in words of their own is not told again by the line that was written for it', () => {
  const at = table(clock());
  at.goes(3);
  at.take({ kind: 'say', move: { act: 'ask', asks: true, words: 5, text: 'Who had it before you?' }, reply: { who: 'arno', text: 'A captain with a louder clock. He gave it away for a coat.', asks: false } });
  at.goes(1);
  assert.equal(at.said.at(-1), '1');
  assert.equal(at.talk.words['The captain gave it away for a coat.'], true);
  assert.equal(at.talk.words['It came from a ship.'], undefined);
  assert.equal(at.talk.words['Can you mend a clock?'], undefined, 'a word in common tells nothing');
  assert.equal(at.talk.words['He said I was louder than the clock.'], undefined, 'and neither do two of four');
});

test('no such reply comes when a coin has fallen, when nobody heard the words, or when they were nobody\'s business', () => {
  const reply = { who: 'nell', text: 'This was made for you.' };
  const told = (opening, move) => {
    let talk = step(open(opening), { kind: 'next' }).talk;
    talk = step(talk, { kind: 'say', move, reply }).talk;
    const heard = [];
    for (let i = 0; i < 5; i++) { const next = step(talk, { kind: 'next' }); talk = next.talk; heard.push(...next.events); }
    return heard.some(({ text }) => text === reply.text);
  };
  const move = { act: 'tell', words: 9, links: true, text: 'I have been thinking about this place all week.' };
  assert.equal(told(alone(theKey), move), true);
  assert.equal(told(alone(theKey, { moments: bank, room: { moments: [{ id: 'doubted', times: 3 }] } }), move), false, 'a coin');
  for (let i = 0; i < 8; i++) assert.equal(told(alone(theKey, { moments: bank, seed: `c${i}`, room: { moments: [{ id: 'doubted', times: 3, plain: true }] } }), move), true, 'a plain moment stands back');
  assert.equal(told(alone(theKey), { ...move, private: true }), false, 'private');
  const loud = Array.from({ length: 40 }, (_, i) => told(alone(theKey, { seed: `l${i}`, room: { noise: 1 } }), move));
  assert.ok(loud.includes(false) && loud.includes(true), 'over the noise only some of it is heard');
});

test('the longer a subject has lasted, the readier the table is for another one', () => {
  // The bar has words for much longer than half a minute. How long is it before the clock comes up?
  const both = weave({ webs: [piano, theClock], lives: regulars, common: town.common, cast: { 'the-clock': { owner: 'ines', hand: 'tobin' } } });
  const when = (seconds) => mean(Array.from({ length: 60 }, (_, i) => {
    const { events } = evening({ graph: both, seed: `r${i}`, fast: true, room: { begins: 'the-old-piano', seconds } }, guest(4));
    return events.find((event) => event.point?.startsWith('the-clock/'))?.at ?? seconds;
  }));
  const [short, long] = [when(120), when(300)];
  assert.ok(short > 25 && short < 100, `with two minutes for both, after ${short.toFixed(0)} seconds`);
  assert.ok(long > short + 20, `with five minutes, after ${long.toFixed(0)} seconds`);
});

test('the visitor may bring up what nobody has mentioned, if they call it by its name', () => {
  const at = table(two('v', { room: { begins: 'the-stove' } })); at.does('sits-down'); at.goes(1);
  assert.equal(at.says('What would you get for it?').key, undefined, 'nobody has spoken of a clock');
  const named = table(two('v', { room: { begins: 'the-stove' } })); named.does('sits-down'); named.goes(1);
  assert.equal(named.says('What is the clock worth?').key, 'you:the-clock/what-is-it-worth');
});

test('what was talked about in the first part may come up again in the second', async () => {
  const { carryOf } = await import('../../sim/talk.js');
  const carry = carryOf(evening(two('c', { room: { begins: 'the-clock', seconds: 8 } })).talk);
  assert.ok(carry.begun.includes('the-clock'));
  assert.deepEqual([...open(two('c', { carry })).begun], [...carry.begun]);
  assert.ok(Number.isFinite(carry.since['the-clock']));
  assert.deepEqual(open(two('c', { carry })).since, carry.since, 'and it is known since when');
  assert.deepEqual([...open(both({ carry })).begun], carry.begun.filter((id) => id === 'the-stove'), 'only what this part is about');
});

test('a second part of the evening remembers the first', async () => {
  const { carryOf } = await import('../../sim/talk.js');
  const one = evening(bar('part', { room: { seconds: 50 } }), guest());
  const carry = carryOf(one.talk);
  const two = evening(bar('part', { carry }), guest());
  const texts = (events) => linesOf(events).filter((event) => event.who !== 'you' && event.point?.startsWith('the-old-piano/')).map((event) => event.text);
  assert.deepEqual(texts(two.events).filter((text) => texts(one.events).includes(text)), []);
  assert.equal(two.events[0].id, one.events.length);
  assert.ok(two.events[0].at >= one.talk.clock);
  assert.equal(open(bar('part', { carry })).minds.ines.warmth, one.talk.minds.ines.warmth);
});

test('whoever goes on in the same part of an evening is as far into it as they were, and has a minute at least', async () => {
  const { carryOf } = await import('../../sim/talk.js');
  const goes = (talk, i) => (i === 4 ? { kind: 'do', what: 'sits-down' } : i === 10 ? { kind: 'do', what: 'leaves' } : null), began = (part, seconds, carry) => open(bar('rest', { room: { part, seconds }, carry })).began;
  const { talk } = evening(bar('rest', { room: { part: 1, seconds: 200, lingers: 0 } }), goes), carry = carryOf(talk);
  assert.ok(talk.over.why === 'you left' && talk.clock > 20 && talk.clock < 140, `${talk.clock.toFixed(0)} s`);
  assert.equal(began(1, 200, carry), 0, 'the same part');
  assert.equal(began(2, 200, carry), talk.clock, 'the next one begins now');
  assert.equal(began(undefined, 200, carry), talk.clock, 'where nobody counts parts every talk begins when it begins');
  assert.equal(began(1, 200, { ...carry, clock: 190 }), 50, 'ten seconds were left, and they have sixty');
  assert.equal(began(1, undefined, { ...carry, clock: 190 }), 0, 'a part without an end');
});

test('who gets up still hears the table for a while where the room allows it', () => {
  const leave = (lingers) => evening(bar('go', { room: { lingers } }), (talk, i) => (i === 4 ? { kind: 'do', what: 'sits-down' } : i === 10 ? { kind: 'do', what: 'leaves' } : null)).events;
  const after = (events) => linesOf(events.slice(events.findIndex((event) => event.what === 'leaves'))).filter((event) => event.who !== 'you').length;
  assert.ok(after(leave(20)) > after(leave(0)));
  assert.equal(leave(0).at(-1).why, 'you left');
});

test('whoever goes is wished a good night, and then the others talk about them while they are in the doorway', () => {
  const goes = (seed, lingers) => evening({ webs: [theStove, theDoorway], lives: [nell, arno], common, seed, room: { begins: 'the-stove', lingers } }, (talk, i) => (i === 2 ? { kind: 'do', what: 'sits-down' } : i === 5 ? { kind: 'do', what: 'leaves' } : null)).events;
  for (let i = 0; i < 40; i++) {
    const events = goes(`d${i}`, 30);
    const left = events.findIndex((event) => event.what === 'leaves');
    const about = (event) => event.point?.startsWith('the-doorway/');
    assert.ok(!events.slice(0, left).some(about), 'not while they sit there');
    const [bye, ...then] = linesOf(events.slice(left));
    assert.equal(bye.act, 'close');
    assert.equal(bye.to, 'you');
    assert.ok(about(then[0]), `${then[0]?.point}`);
    assert.ok(then[0].at - (bye.at + bye.seconds) > 2, 'the door comes first');
  }
  assert.ok(!goes('d1', 0).some((event) => event.point?.startsWith('the-doorway/')), 'where nobody hears it, nobody says it');
});

test('a subject can begin because somebody sits down, and whoever sits need not ask for the chair again', () => {
  const asks = { ...theClock, points: [{ id: 'late', who: 'owner', to: 'you', first: true, re: ['@sits-down'], says: ['You are late. The clock has stopped, so nobody can prove it.'], pull: 50 }, ...theClock.points] };
  const at = table({ webs: [theStove, asks], lives: [nell, arno], common, seed: 'late', room: { begins: 'the-stove' } });
  at.goes(1); at.does('sits-down');
  assert.deepEqual(at.goes(1), ['late']);

  let offered = 0;
  for (let i = 0; i < 12; i++) {
    const seated = table(both({ seed: `chair${i}` })); seated.goes(1); seated.does('sits-down'); seated.goes(1);
    if (!/^seat@/.test(seated.said.at(-1))) continue;
    offered += 1;
    assert.equal(seated.says('Hello, can I sit here?').key, 'you:common/may-i-sit');
    assert.match(seated.goes(1)[0], /^joined@/);
  }
  assert.ok(offered > 5, `the chair was offered ${offered} times of 12`);
});

test('nobody asks back a third time: they nod and go on, and in a tense room after the first time', () => {
  const lost = (id) => /\/(?:lost|unclear|unheard)@/.test(id ?? '');
  for (const [room, most] of [[{}, 2], [{ tense: true }, 1]]) for (let i = 0; i < 12; i++) {
    const at = table(alone(theQuestions, { seed: `odd${i}`, room }));
    for (let k = 0; k < 5 && !at.talk.over; k++) { at.goes(1); at.take({ kind: 'say', move: { act: 'odd', words: 3 } }); at.goes(1); }
    const back = at.events.filter((event) => event.kind === 'line' && event.who !== 'you').map((event) => lost(event.point));
    assert.ok(back.filter(Boolean).length <= most, `${i}: ${at.said.join(', ')}`);
    assert.ok(at.said.some((point) => /^lets-go@/.test(point)), at.said.join(', '));
    assert.notEqual(at.talk.over?.why, 'nothing left');
  }
});

test('whoever is understood again may be asked back again', () => {
  const at = table(alone(theQuestions, { seed: 'again' }));
  for (let k = 0; k < 2; k++) at.take({ kind: 'say', move: { act: 'odd', words: 3 } });
  assert.deepEqual(at.talk.askedBack, { all: 0, inRow: 0 }, 'only what somebody said counts');
  at.goes(1);
  assert.equal(at.talk.askedBack.inRow, 1);
  at.take({ kind: 'say', move: { act: 'tell', words: 6, links: true } });
  assert.deepEqual(at.talk.askedBack, { all: 1, inRow: 0 });
});

/** A table for one thing at a time: Nell is `a`, Arno is `b`, and they have only these points. */
const tiny = (points, { heard = [], id = 'w', ...more } = {}) => ({
  webs: [{ format: 'web/1', id, title: 'One thing', language: 'en', invented: true, cast: { a: { life: 'nell', is: 'one', they: 'she' }, b: { life: 'arno', is: 'the other', they: 'he' } }, heard, points }],
  lives: [nell, arno], common, seed: '1', ...more, room: { seated: true, ...more.room },
});
const seeds = (count, run) => Array.from({ length: count }, (_, i) => run(`s${i}`));
const sold = { id: 'sold', who: 'a', first: true, says: ['I have sold the boat.'] };

test('whoever has asked the visitor something is not the one who tells the others to leave them in peace', () => {
  const helpers = seeds(60, (seed) => { const at = table(tiny([{ id: 'near', who: 'a', to: 'you', first: true, act: 'ask', asks: true, says: ['Do you live near here?'] }], { seed })); at.goes(1); at.waits(); at.goes(2); return at.events.find(({ point }) => point?.startsWith('common/helps'))?.who; }).filter(Boolean);
  assert.ok(helpers.length > 10, `somebody helped ${helpers.length} times`);
  assert.deepEqual([...new Set(helpers)], ['arno']);
  // Between two there is nobody else who could.
  const between = seeds(40, (seed) => { const at = table({ ...tiny([{ id: 'near', who: 'a', to: 'you', first: true, act: 'ask', asks: true, says: ['Do you live near here?'] }], { seed }), lives: [nell] }); at.goes(1); at.waits(); at.goes(2); return at.events.find(({ point }) => point?.startsWith('common/helps'))?.who; }).filter(Boolean);
  assert.ok(between.length > 10, `she helped ${between.length} times`);
});

test('nobody repeats the question of somebody else as their own', () => {
  const at = table(tiny([{ id: 'did', who: 'a', to: 'you', first: true, act: 'ask', asks: true, says: ['And what did you do then?'] }]));
  at.goes(1); at.says('Did you repair that shelf, Arno?'); at.goes(3);
  assert.equal(at.events.filter(({ text }) => text === 'And what did you do then?').length, 1);
  // Whoever asked it says it again, also when somebody else has thrown in a word.
  const once = table(tiny([{ id: 'did', who: 'a', to: 'you', first: true, act: 'ask', asks: true, says: ['And what did you do then?'] }]));
  once.goes(1); once.says('Sorry, what was that?'); once.goes(1);
  assert.deepEqual(once.events.filter(({ text }) => text === 'And what did you do then?').map(({ who }) => who), ['nell', 'nell']);
  const thrown = table(tiny([{ id: 'did', who: 'a', to: 'you', first: true, act: 'ask', asks: true, says: ['And what did you do then?'] }, { id: 'no-need', who: 'b', to: 'you', re: ['@thank'], pull: 50, says: ['What for?'] }]));
  thrown.goes(1); thrown.says('Thank you.'); assert.deepEqual(thrown.goes(1), ['no-need']);
  thrown.says('How do you mean, Nell?'); thrown.goes(1);
  assert.deepEqual([thrown.events.at(-1).who, thrown.events.at(-1).text], ['nell', 'And what did you do then?']);
});

test('a subject that nobody can begin tonight takes no share of the time from the others', () => {
  const waits = { ...tiny([{ ...sold, when: { notes: ['the-sale'] } }], { id: 'not-tonight' }).webs[0] };
  for (const seed of Array.from({ length: 12 }, (_, i) => `q${i}`)) {
    const plain = evening(two(seed, { room: { begins: 'the-stove', seconds: 60 } })), more = evening({ ...two(seed, { room: { begins: 'the-stove', seconds: 60 } }), webs: [theStove, theClock, theDoorway, waits] });
    assert.deepEqual(linesOf(more.events).map(({ text }) => text), linesOf(plain.events).map(({ text }) => text), seed);
  }
});

test('a retort that only fits right after a line does not come back to it later', () => {
  const comes = (now) => seeds(60, (seed) => { const at = table(tiny([sold, { id: 'since', who: 'b', re: ['sold'], says: ['For the rope.'], ...now }], { seed })); at.goes(1); at.says('It is what it is.'); at.goes(8); return at.said.includes('since'); }).filter(Boolean).length;
  assert.ok(comes({}) > 10, `without the mark it came back ${comes({})} times`);
  assert.equal(comes({ now: true }), 0);
  // Nor is it what somebody adds after another one has answered the visitor.
  const rope = { id: 'the-rope', act: 'tell', means: 'says that the rope was new', like: ['The rope was new.', 'It had a new rope.', 'They put a new rope on it.'] };
  const adds = (more) => seeds(60, (seed) => { const at = table(tiny([sold, { id: 'it-was', who: 'a', to: 'you', re: ['you:the-rope'], says: ['It was.'] }, { id: 'not-the-boat', who: 'b', re: ['you:the-rope'], says: ['Not like the boat.'], ...more }], { seed, heard: [rope] })); at.goes(1); at.says('The rope was new.'); at.goes(6); return at.events.some(({ point, why }) => point === 'w/not-the-boat' && why === 'answers too'); }).filter(Boolean).length;
  assert.ok(adds({}) > 5, `without the mark it was added ${adds({})} times`);
  assert.equal(adds({ now: true }), 0);
});

test('"late" counts from where its subject began, not from the beginning of the evening', () => {
  const late = { ...theClock, points: [...theClock.points, { id: 'at-last', who: 'owner', opens: true, late: 6, pull: 40, says: ['I am going to sell it.'] }] };
  const after = seeds(60, (seed) => { const lines = linesOf(evening({ ...two(seed, { room: { begins: 'the-stove', seconds: 60 } }), webs: [theStove, late] }).events); const turn = (id) => lines.find(({ point }) => point === `the-clock/${id}`)?.turn; return turn('at-last') - turn('it-stopped'); }).filter(Number.isFinite);
  assert.ok(after.length > 15, `it was said on ${after.length} evenings`);
  assert.ok(Math.min(...after) >= 6, `after ${Math.min(...after)} turns`);
});

test('when nobody has more to say about the new subject, the old one comes back', () => {
  const quiet = [nell, arno].map((life) => ({ ...life, lines: { ...life.lines, idle: [] } }));
  const [boat] = tiny([sold, { id: 'to-whom', who: 'b', re: ['sold'], late: 2, minded: 1, says: ['To whom?'] }]).webs;
  const [rain] = tiny([{ id: 'rain', who: 'b', first: true, says: ['It is raining in.'] }], { id: 'v' }).webs;
  const said = seeds(40, (seed) => linesOf(evening({ webs: [boat, rain], lives: quiet, common, seed, room: { seated: true, begins: 'w' } }).events).map(({ point }) => point));
  const both = said.filter((points) => points.indexOf('v/rain') === 1);
  assert.ok(both.length > 20, `it rained in on ${both.length} of 40 evenings`);
  assert.ok(both.every((points) => points.includes('w/to-whom')), JSON.stringify(both.find((points) => !points.includes('w/to-whom'))));
});

test('nobody waits for ever for the answer to a line that holds the table', () => {
  const goesOn = (words) => {
    const others = Array.from({ length: 20 }, (_, i) => ({ id: `side-${i + 1}`, who: i % 2 ? 'a' : 'b', opens: true, minded: 1, pull: 1e6, says: [`Number ${i + 1}${' and one'.repeat(words)}.`] }));
    const at = seeds(12, (seed) => evening(tiny([{ ...sold, holds: true }, { id: 'to-whom', who: 'b', re: ['sold'], pull: 1e-9, says: ['To whom?'] }, ...others], { seed, room: { seconds: 0.5, cuts: true } })));
    const long = at.map(({ events }) => linesOf(events)).filter((lines) => !lines.some(({ point }) => point === 'w/to-whom')).map((lines) => lines.length);
    assert.ok(long.length > 8, `nobody answered on ${long.length} of 12 evenings`);
    return Math.max(...long);
  };
  assert.ok(goesOn(0) > 4 && goesOn(0) <= 8, `${goesOn(0)} short lines`);
  assert.ok(goesOn(40) < goesOn(0) - 1, `${goesOn(40)} long lines`);
});

test('a line that holds the table is answered before a scene ends or anybody changes the subject', () => {
  const run = (holds) => seeds(40, (seed) => evening(tiny([{ ...sold, ...holds }, { id: 'to-whom', who: 'b', re: ['sold'], says: ['To whom?'] }, { id: 'to-him', who: 'a', re: ['to-whom'], says: ['To the man with the hat.'] }], { seed, room: { seconds: 0.5, cuts: true } })));
  assert.ok(run({}).every(({ events }) => linesOf(events).length === 1), 'the time was up after the first line');
  const held = run({ holds: true });
  assert.ok(held.every(({ events }) => linesOf(events).some(({ point }) => point === 'w/to-whom')), 'it was answered');
  assert.ok(held.every(({ talk }) => talk.clock < 70), 'and then the scene ended');
  const small = { id: 'the-draught', who: 'b', opens: true, idle: true, pull: 30, says: ['There is a draught.'] };
  const next = (holds) => seeds(40, (seed) => linesOf(evening(tiny([{ ...sold, ...holds }, { id: 'to-whom', who: 'b', re: ['sold'], says: ['To whom?'] }, small], { seed })).events)[1]?.point);
  assert.ok(next({}).includes('w/the-draught'));
  assert.ok(!next({ holds: true }).includes('w/the-draught'));
});

test('what has to be answered is left alone by the coin', () => {
  const news = (must) => ({ id: 'they-lied', act: 'tell', means: 'says that they lied', like: ['They lied to both of you about the boat.', 'Somebody lied to you about the boat.', 'You were both told a lie about it.'], ...must });
  const tossed = (must) => seeds(20, (seed) => { const at = table(tiny([sold, { id: 'what', who: 'b', to: 'you', re: ['you:they-lied'], says: ['Who did?'] }], { seed, heard: [news(must)], moments: bank, room: { moments: [{ id: 'doubted', times: 3 }] } })); at.goes(1); at.says('They lied to both of you about the boat.'); return at.talk.tosses.length; }).filter(Boolean).length;
  assert.ok(tossed({}) > 10);
  assert.equal(tossed({ must: true }), 0);
});

test('what people knew when they sat down is something else than what they have just heard', async () => {
  const { carryOf } = await import('../../sim/talk.js');
  const points = [{ ...sold, notes: 'the-sale' }, { id: 'still', who: 'b', opens: true, when: { before: ['the-sale'] }, says: ['And you still have not told your sister.'] }, { id: 'and-now', who: 'b', opens: true, says: ['And now?'] }];
  const says = (more) => evening(tiny(points, more)).events.some(({ point }) => point === 'w/still');
  assert.ok(seeds(20, (seed) => says({ seed })).every((said) => !said), 'on the evening on which it is told');
  assert.ok(seeds(20, (seed) => says({ seed, notes: ['the-sale'] })).filter(Boolean).length > 15, 'on a later one');
  const carry = carryOf(evening(tiny([points[0]], {})).talk);
  assert.ok(carry.notes.includes('the-sale'));
  assert.ok(seeds(20, (seed) => says({ seed, carry })).every((said) => !said), 'a second part is still the same evening');
});

test('silence after a certain question has an answer of its own', () => {
  const asks = (id, says) => ({ id, who: 'a', to: 'you', act: 'ask', asks: true, says: [says] });
  const at = table({ ...alone(theKey), webs: [{ ...theKey, matter: undefined, points: [{ ...asks('why', 'Why do you want it?'), first: true }, { id: 'no-hurry', who: 'owner', to: 'you', re: ['@silence:why'], says: ['It is not a trick question.'] }, { id: 'quiet', who: 'owner', to: 'you', re: ['@silence'], says: ['Quiet today.'] }].map((point) => ({ ...point, who: 'owner' })) }] });
  at.goes(1); at.waits(); at.goes(1);
  assert.deepEqual(at.said, ['why', 'no-hurry']);
});

test('nobody changes the subject while a question waits for its answer, and the old subject leaves the new one its first lines', () => {
  const graph = weave({ webs: [piano, theClock], lives: regulars, common: town.common, cast: { 'the-clock': { owner: 'ines', hand: 'tobin' } } });
  let began = 0;
  for (const seed of Array.from({ length: 80 }, (_, i) => `n${i}`)) {
    const { events } = evening({ graph, seed, room: { begins: 'the-old-piano', seconds: 120 } });
    const at = events.findIndex(({ why, point }) => why === 'new subject' && point.startsWith('the-clock/'));
    if (at < 0) continue;
    began += 1;
    const former = events.slice(0, at).findLast(({ kind }) => ['line', 'lapse'].includes(kind));
    assert.ok(former.kind === 'lapse' || !former.asks, `"${former.text}" was still open (${seed})`);
    const back = linesOf(events.slice(at)).slice(1, 4).filter(({ why, point }) => ['returns', 'comes back'].includes(why) && point.startsWith('the-old-piano/'));
    assert.deepEqual(back.map(({ text }) => text), [], seed);
  }
  assert.ok(began > 50, `the clock came up on ${began} of 80 evenings`);
});

test('whoever is the only one with an answer gives it, and does not only say "Ha."', () => {
  const joke = { id: 'a-joke', act: 'joke', means: 'jokes that the boat sank', like: ['It sank before you could paint it.', 'The boat sank out of shame.', 'Sold? It sank years ago.'] };
  const said = seeds(80, (seed) => { const at = table(tiny([sold, { id: 'it-did', who: 'b', to: 'you', re: ['you:a-joke'], says: ['It did, once.'] }], { seed, heard: [joke] })); at.goes(1); at.says('It sank before you could paint it.'); at.goes(3); return at.said.includes('it-did'); });
  assert.ok(said.every(Boolean), `${said.filter(Boolean).length} of 80`);
});

test('people ask on in their own words where they have some, and only else in those that everybody has', () => {
  const graph = weave({ ...tiny([sold]), lives: [{ ...nell, touch: { family: ['Have you told them?'] } }, arno] });
  const asks = (who) => [...graph.points.values()].filter((point) => point.base === 'common/on-family' && point.who === who).flatMap(({ says }) => says);
  assert.deepEqual(asks('nell'), ['Have you told them?']);
  assert.ok(asks('arno').length > 1);
});

test('when the visitor has gone, the evening is over because they left, whoever has the last word', () => {
  for (const seed of ['1', '2', '3', '4']) {
    const at = table(tiny([sold, { id: 'gone', who: 'b', re: ['@leaves'], says: ['Gone.'], ends: true }], { seed, room: { lingers: 40 } }));
    at.goes(1); at.does('leaves'); at.goes(20);
    assert.equal(at.talk.over?.why, 'you left', seed);
  }
});

test('small talk about nothing comes without a word that takes something up', () => {
  const small = { id: 'the-draught', who: 'b', opens: true, idle: true, pull: 90, says: ['There is a draught.'] };
  const said = seeds(40, (seed) => { const at = table({ ...tiny([sold, small], { seed }), lives: [nell, { ...arno, resume: ['Anyway,'] }] }); at.goes(6); return at.events.find(({ point }) => point === 'w/the-draught')?.text; }).filter(Boolean);
  assert.ok(said.length > 10, `it was said ${said.length} times`);
  assert.deepEqual([...new Set(said)], ['There is a draught.']);
});

test('nobody says the opposite of what was only told', () => {
  const likeAll = [nell, arno].map((life) => ({ ...life, lines: { ...life.lines, doubts: undefined } }));
  const doubts = (text) => seeds(80, (seed) => { const at = table({ ...tiny([sold], { seed, moments: bank, room: { moments: [{ id: 'doubted', times: 3 }] } }), lives: likeAll }); at.goes(1); at.says(text); at.goes(2); return at.events.find(({ arm }) => arm?.side === 'trigger')?.text; }).filter(Boolean);
  const told = doubts('It is what it is, and always was.'), argued = doubts('It was wrong, because now nobody can use it.');
  assert.ok(told.length > 15 && argued.length > 15, `${told.length} and ${argued.length} doubts`);
  assert.ok(!told.some((text) => text.includes('opposite')));
  assert.ok(argued.some((text) => text.includes('opposite')));
});

test('whoever only wants to listen is asked nothing until they speak again', () => {
  const others = Array.from({ length: 24 }, (_, i) => ({ id: `side-${i + 1}`, who: i % 4 > 1 ? 'a' : 'b', opens: true, minded: 1, pull: 400, says: [`Number ${i + 1}.`], ...(i % 2 ? { to: 'you', act: 'ask', asks: true, says: [`And number ${i + 1}?`] } : {}) }));
  const run = (first) => seeds(12, (seed) => {
    const at = table({ ...tiny([sold, ...others], { seed, said: town.said, room: { seated: false } }) }); at.goes(1); at.does('sits-down'); at.goes(1);
    const asked = (steps) => { let n = 0; for (let i = 0; i < steps; i++) { const from = at.events.length; at.goes(1); at.waits(); n += at.events.slice(from).filter(({ kind, asks, to }) => kind === 'line' && asks && to === 'you').length; } return n; };
    at.says(first); const before = asked(8); at.says('I had a boat once, in the harbour.'); return [before, asked(8)];
  });
  const sum = (list, i) => list.reduce((all, one) => all + one[i], 0);
  const [listens, tells] = [run("I'm just listening."), run('It has been a long day at the harbour.')];
  assert.equal(sum(listens, 0), 0);
  // Neither does somebody whose words are not written down anywhere (offers.js asks this).
  const at = table(bar('l1', { said: town.said })); at.goes(4); at.does('sits-down'); at.goes(3);
  assert.equal(mayTurnToVisitor(at.talk), true);
  at.says("I'm just listening."); assert.equal(mayTurnToVisitor(at.talk), false);
  assert.ok(sum(listens, 1) > 5 && sum(tells, 0) > 5, `${sum(listens, 1)} and ${sum(tells, 0)} questions`);
});

test('right after something that was hard to say nobody talks about the rain', () => {
  const rain = { id: 'the-rain', who: 'b', opens: true, idle: true, minded: 1, pull: 1e6, says: ['It is still raining.'] };
  const second = (how) => seeds(40, (seed) => linesOf(evening(tiny([{ ...sold, ...how }, rain], { seed })).events)[1]?.point);
  assert.ok(second({}).filter((point) => point === 'w/the-rain').length > 20);
  for (const how of [{ mood: 'soft' }, { depth: 1 }]) assert.ok(!second(how).includes('w/the-rain'), JSON.stringify(how));
});

test('the small word with which somebody comes back to something is said once an evening', () => {
  const small = regulars.flatMap(({ resume }) => resume);
  let came = 0;
  for (const seed of Array.from({ length: 40 }, (_, i) => `w${i}`)) {
    const { events } = evening(bar(seed), guest());
    for (const word of small) {
      const times = linesOf(events).filter(({ text, who }) => who !== 'you' && text.startsWith(`${word} `)).length;
      came += times;
      assert.ok(times < 2, `"${word}" came ${times} times (${seed})`);
    }
  }
  assert.ok(came > 20, `small words came ${came} times`);
});

test('a line may keep away from a subject, or belong to one', () => {
  const asks = { id: 'and-you', who: 'a', to: 'you', first: true, act: 'ask', asks: true, says: ['And what is new with you?'] };
  const at = (when) => { const one = table(tiny([asks, { id: 'same-here', who: 'b', to: 'you', re: ['@answer:and-you'], when: { you: when }, says: ['Same here.'] }], {})); one.goes(1); one.says('My sister and my brother moved in with me in March.'); one.goes(3); return one.said.includes('same-here'); };
  assert.equal(at({}), true);
  assert.equal(at({ off: ['family', 'home'] }), false);
  assert.equal(at({ on: ['family', 'home'] }), true);
  assert.equal(at({ on: ['work'] }), false);
});
