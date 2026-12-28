// Asking: what comes when, that both guesses are locked before the answer is known, and what is left when an answer goes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAsking } from '../asking.js';
import { createBook } from '../book.js';
import { NOBODY } from '../forecast.js';
import { pictureFrom } from '../known.js';
import { dateOf, dayOf, keyOf } from '../questions.js';
import { DAY, NOW, calm, questionsOf, vault } from './help.mjs';

async function begin(entries = [], { load = true, start = NOW, toss = () => 0.3 } = {}) {
  const me = await vault(entries), questions = questionsOf();
  let time = start, asking = null;
  const book = createBook({ me, questions, changed: () => asking?.ask() });
  asking = createAsking({ questions, book, now: () => time, toss });
  if (load) await book.load();
  asking.begin();
  const o = { me, questions, book, asking, get time() { return time; }, wait(ms) { time += ms; }, async say(value) { time += 1000; const taken = asking.answer(value); await calm(); return taken; } };
  return o;
}
/** Goes through the looks back or the yesterdays. */
async function deeds(o, value = 1) { let n = 0; while (o.asking.step.block === 'deeds') { await o.say(value); n++; } return n; }

test('nothing is asked before the vault is open', async () => {
  const o = await begin([], { load: false });
  assert.equal(o.asking.step, null);
  assert.equal(o.asking.answer(4), false);
  await o.book.load(); await calm();
  assert.equal(o.asking.step.kind, 'question');
});

test('the first sitting: six looks back over the week, ten lines, then an offer to stop', async () => {
  const o = await begin();
  assert.equal(o.asking.step.item.of, 'cook');
  assert.equal(o.asking.locked, null, 'a look back is not guessed');
  assert.equal(await deeds(o, 3), 6);
  const sides = new Set();
  for (let n = 0; n < 10; n++) { assert.equal(o.asking.step.block, 'words'); sides.add(o.asking.step.item.scale); assert.ok(o.asking.locked); await o.say(4); }
  assert.equal(sides.size, 10, 'one line of every side first');
  assert.equal(o.asking.step.kind, 'pause');
  assert.deepEqual(o.asking.step.left, { words: 30, taste: 10, work: 30 });
  assert.equal(o.me.all('answer').length, 16);
  assert.equal(o.me.all('forecast').length, 10);
  o.asking.goOn('work');
  assert.equal(o.asking.step.block, 'work');
  assert.equal(o.asking.locked, null);
  await o.say(5);
  assert.equal(o.me.all('forecast').length, 10, 'no guess is made about kinds of work');
  assert.equal(o.asking.last.settled, null);
});

test('from the second day on it asks about yesterday first, and those guesses count', async () => {
  const o = await begin();
  await deeds(o, 7);
  o.wait(DAY); o.asking.begin();
  assert.deepEqual([o.asking.step.block, o.asking.step.item.id, o.asking.step.item.day, o.asking.step.item.of], ['deeds', 'cook', dayOf(NOW), undefined]);
  assert.ok(o.asking.locked.city[1] > o.asking.locked.stranger[1], 'seven days of seven make the city surer than a stranger');
  assert.equal(await deeds(o, 1), 6);
  assert.equal(o.asking.step.block, 'words');
  assert.equal(o.book.settled('deeds').length, 6);
  assert.equal(o.me.all('answer').find((e) => e.id === `cook ${dayOf(NOW)}`).value.value, 1);
});

test('both guesses are locked before the answer is known, and kept as they were', async () => {
  const o = await begin();
  await deeds(o);
  for (const value of [5, 1, 4, 2, 5, 5, 1, 3, 4, 2]) await o.say(value);
  o.asking.goOn('words');
  for (const value of [4, 2, 5, 1, 4]) {
    const { item } = o.asking.step, shown = o.asking.locked;
    await o.say(value);
    const { value: kept } = o.me.all('forecast').find((e) => e.id === item.id), without = pictureFrom(o.questions.forecasts, o.questions.items, o.me.all('answer').filter((e) => e.id !== item.id));
    assert.deepEqual([kept.city, kept.stranger, kept.outcome], [shown.city, shown.stranger, value]);
    assert.deepEqual(kept.city, o.questions.forecasts.lock(o.questions.byId.get(item.id), without, NOW).city, 'made from everything but this answer');
    assert.ok(kept.at < kept.settledAt);
  }
  assert.equal(o.questions.forecasts.board(o.book.settled('words')).n, 15);
});

test('an answer is kept as it was given, also on a line that is asked the other way round', async () => {
  const o = await begin();
  await deeds(o);
  let turned = 0;
  for (let n = 0; n < 40; n++) {
    if (o.asking.step.kind === 'pause') o.asking.goOn('words');
    const { item } = o.asking.step, value = item.keyed === -1 ? 1 : 5;
    turned += item.keyed === -1;
    await o.say(value);
    assert.equal(o.me.all('answer').find((e) => e.id === item.id).value.value, value);
  }
  assert.ok(turned > 5);
  assert.ok(o.book.scales.filter((s) => s.id.startsWith('ipip')).every((s) => s.step > 0), 'and is counted the right way round where it is used');
});

test('a double click answers once', async () => {
  const o = await begin();
  await deeds(o);
  const { item } = o.asking.step;
  o.wait(1000);
  assert.equal(o.asking.answer(4), true);
  assert.equal(o.asking.answer(4), false, 'the second click comes too soon for a question nobody has read');
  assert.notEqual(o.asking.step.item.id, item.id);
  o.wait(400);
  assert.equal(o.asking.answer(4), true);
});

test('only what stands on the page is an answer', async () => {
  const o = await begin();
  for (const nonsense of [8, -1, 1.5, '4', null, undefined, NaN]) { o.wait(1000); assert.equal(o.asking.answer(nonsense), false); }
  assert.equal(o.me.all('answer').length, 0);
});

test('a line that was skipped is not asked again until somebody wants it', async () => {
  const o = await begin();
  await deeds(o);
  const { item } = o.asking.step;
  o.wait(1000); o.asking.skip(); await calm();
  assert.notEqual(o.asking.step.item.id, item.id);
  assert.equal(o.asking.last, null);
  for (let n = 0; n < 10; n++) { assert.notEqual(o.asking.step.item.id, item.id); await o.say(3); }
  assert.deepEqual([o.asking.step.kind, o.asking.step.skipped, o.asking.step.left.words], ['pause', 1, 29]);
  assert.equal(o.me.all('answer').some((e) => e.id === item.id), false, 'it is no answer');
  o.asking.skippedAgain(); await calm();
  assert.equal(o.asking.step.item.id, item.id);
});

test('a yesterday that was skipped stays skipped, and the next day is asked about again', async () => {
  const o = await begin();
  o.wait(1000); o.asking.skip(); await calm();
  assert.equal(o.asking.step.item.of, 'clean');
  await deeds(o);
  o.wait(DAY); o.asking.begin();
  assert.deepEqual([o.asking.step.item.id, o.asking.step.item.day], ['cook', dayOf(NOW)], 'about the new day, without the look back that nobody wanted to give');
});

test('after fourteen days the first ten lines are asked again, at most two in a sitting', async () => {
  const start = NOW - 20 * DAY, o = await begin([], { start });
  await deeds(o);
  const first = [];
  for (let n = 0; n < 10; n++) { first.push(o.asking.step.item.id); await o.say(4); }
  for (const e of [...o.me.all('answer'), ...o.me.all('forecast')]) o.me.put(e.kind, e.value, { ...e, at: start + first.indexOf(e.value.item?.id ?? e.value.item) + 1 });
  await calm();
  o.wait(13 * DAY); o.asking.begin(); await deeds(o);
  const early = []; while (o.asking.step.kind === 'question') { early.push(o.asking.step.before); await o.say(3); }
  assert.equal(early.filter((x) => x !== undefined).length, 0, 'too early after thirteen days');
  o.wait(2 * DAY); o.asking.begin(); await deeds(o);
  const steps = [], before = o.book.settled('words').length;
  while (o.asking.step.kind === 'question') { steps.push([o.asking.step.item.id, o.asking.step.before, o.asking.locked]); await o.say(5); }
  const again = steps.filter(([, b]) => b !== undefined);
  assert.equal(steps.length, 10);
  assert.equal(again.length, 2);
  assert.ok(again.every(([id, b, locked]) => first.includes(id) && b === 4 && locked === null), 'marked, and nothing is guessed: the answer is known already');
  assert.deepEqual(o.book.twice().map(({ first: a, second: b }) => [a, b]), [[4, 5], [4, 5]]);
  assert.equal(o.book.settled('words').length, before + 8, 'they do not count on the board');
  assert.equal(o.book.known.answers.find((a) => a.id === again[0][0]).answer, 5, 'the newer answer counts in the picture');
  assert.equal(o.book.count('words'), 28);
  o.asking.goOn('words');
  while (o.asking.step.kind === 'question') { assert.equal(o.asking.step.before, undefined, 'no third one in the same sitting, however long it gets'); await o.say(5); }
});

test('a day is the date on the visitor’s own clock, from midnight to midnight', () => {
  const day = Date.UTC(2026, 11, 23) / DAY, at = (h, m) => dayOf(new Date(2026, 11, 23, h, m).getTime());
  assert.deepEqual([at(0, 1), at(6, 0), at(12, 30), at(23, 59)], [day, day, day, day]);
  assert.equal(dayOf(new Date(2026, 2, 8, 23, 30).getTime()), Date.UTC(2026, 2, 8) / DAY, 'also on the day the clock is put forward');
  assert.match(dateOf(day), /23 December/);
});

test('the shares of the days are fractions, and lines that belong to others are asked word for word', () => {
  const { days, items, lines, blockOf, wording } = questionsOf();
  assert.ok(days.deeds.every((d) => [d.weekday, d.weekend].every((p) => p > 0 && p < 1)));
  const work = items.filter((i) => blockOf(i) === 'work');
  assert.equal(work.length, 30);
  assert.ok(work.every((i) => wording(i) === lines.items.find((l) => l.id === i.id).text));
});

test('an answer is there or it is not, and the second one of a line is looked for by itself', async () => {
  const { book, questions } = await begin(), item = questions.byId.get(questions.lines.items[0].id);
  assert.equal(book.holds({ item }), false);
  book.keep({ item, board: 'words', value: 3, locked: null, now: NOW }); await calm();
  assert.deepEqual([book.holds({ item }), book.holds({ item, before: 3 })], [true, false]);
  book.keepAgain({ item, board: 'words', value: 4, before: 3 }); await calm();
  assert.equal(book.holds({ item, before: 3 }), true);
});

test('what is known changes while a question stands open: the guess is locked again', async () => {
  const o = await begin();
  await deeds(o);
  for (let n = 0; n < 10; n++) await o.say(5);
  o.asking.goOn('words');
  const { item } = o.asking.step, before = o.asking.locked, { id } = o.me.all('answer').find((e) => o.questions.byId.get(e.value.item)?.scale === item.scale);
  o.me.put('answer', { value: 1, item: id, board: 'words', again: 5 }, { id: `${id} again`, at: Date.now() + 60_000 }); await calm(); // the vault dates what comes without a time by the real clock
  assert.equal(o.asking.step.item.id, item.id, 'the question stays');
  assert.notDeepEqual(o.asking.locked.city, before.city);
  assert.deepEqual(o.asking.locked.stranger, before.stranger);
  o.book.remove({ kind: 'answer', id }); await calm();
  assert.deepEqual(o.asking.locked.city, o.questions.forecasts.lock(o.asking.step.item, o.book.known, NOW).city, 'what is no longer known does not help any more');
});

test('somebody who comes back after an hour begins a new sitting', async () => {
  const o = await begin();
  await deeds(o);
  for (let n = 0; n < 10; n++) await o.say(4);
  assert.equal(o.asking.step.kind, 'pause');
  o.wait(5 * 60_000); o.asking.begin();
  assert.equal(o.asking.step.kind, 'pause', 'not after five minutes');
  o.wait(60 * 60_000); o.asking.begin();
  assert.deepEqual([o.asking.step.kind, o.asking.round.done, o.asking.last], ['question', 0, null]);
});

test('who removes an answer removes the guess that was settled with it, and what followed from both', async () => {
  const o = await begin();
  await deeds(o);
  for (let n = 0; n < 40; n++) { if (o.asking.step.kind === 'pause') o.asking.goOn('words'); await o.say(4); }
  const e = o.me.all('answer').find((x) => x.id === 'ipip-E1-1'), scale = () => o.book.scales.find((s) => s.id === 'ipip-E1');
  assert.equal(scale().from.length, 4);
  const gone = o.book.remove(e); await calm();
  assert.deepEqual(gone.map((x) => x.kind), ['answer', 'forecast']);
  assert.deepEqual([scale().from.length, o.book.settled('words').length, o.me.all('forecast').length], [3, 39, 39]);
  o.book.putBack(gone); await calm();
  assert.deepEqual([scale().from.length, o.book.settled('words').length], [4, 40]);
  assert.equal(o.me.all('answer').find((x) => x.id === e.id).at, e.at, 'with the date it had');
  o.book.remove(o.me.all('answer').find((x) => x.id === 'cook.week ' + (dayOf(NOW) - 1))); await calm();
  assert.equal(o.book.known.answers.some((a) => a.of === 'cook'), false);
});

test('a forecast without its answer is not counted, wherever the answer was removed', async () => {
  const o = await begin();
  await deeds(o);
  await o.say(4); await o.say(2);
  o.me.remove('answer', o.asking.last.item.id); await calm();
  assert.equal(o.book.settled('words').length, 1);
});

test('the vault is emptied while a question is on the page: it starts anew, and nothing old is mixed in', async () => {
  const o = await begin();
  await deeds(o);
  for (let n = 0; n < 6; n++) await o.say(5);
  const before = o.asking.locked;
  for (const kind of ['answer', 'forecast', 'note']) for (const e of o.me.all(kind)) o.me.remove(kind, e.id);
  await calm();
  assert.equal(o.book.known.answers.length, 0);
  assert.notEqual(o.asking.locked, before);
  assert.equal(o.asking.step.item.of, 'cook');
});

test('a guess is made anew when the vault changes under a question that is still open', async () => {
  const o = await begin();
  await deeds(o);
  for (const v of [5, 5, 5, 5, 5, 5, 5, 5, 5, 5]) await o.say(v);
  o.asking.goOn('words');
  const { item } = o.asking.step, before = o.asking.locked, other = o.me.all('answer').find((e) => e.value.board === 'words' && o.questions.byId.get(e.id).scale === item.scale);
  o.me.remove('answer', other.id); await calm();
  assert.equal(o.asking.step.item.id === item.id || o.asking.step.item.id === other.id, true);
  assert.notDeepEqual(o.asking.locked.city, before.city, 'what was removed no longer speaks through a guess');
});

test('nonsense in the vault is passed by', async () => {
  const id = 'ipip-C1-1', good = questionsOf().forecasts.lock({ id, board: 'words' }, NOBODY, NOW - DAY), row = { question: id, kind: 'words', stranger: good.stranger, city: good.city, item: good.item, behind: good.behind, at: good.at, outcome: 4, settledAt: NOW - DAY + 1 };
  const bad = [{ ...row, city: 'much' }, { ...row, city: [1, 1] }, { ...row, city: [0, 0, 0, 0, 1] }, { ...row, item: { id: 'gone-1', board: 'words' } }, { ...row, outcome: 9 }, { ...row, item: null }, { ...row, outcome: undefined }, { ...row, behind: null }];
  const o = await begin([
    { kind: 'answer', id, value: { value: 4, item: id, board: 'words' }, source: 'questions' }, { kind: 'answer', id: 'x1', value: { value: 4, item: 'gone-1', board: 'words' } }, { kind: 'answer', id: 'x2', value: { value: 'yes', item: 'ipip-C1-2', board: 'words' } }, { kind: 'answer', id: 'x3', value: { value: 99, item: 'ipip-C1-3' } }, { kind: 'note', id: 'you/skipped', value: { items: 'all' } },
    ...bad.map((value, i) => ({ kind: 'forecast', id: `b${i}`, value })), { kind: 'forecast', id, value: row }, { kind: 'forecast', id: 'twice', value: row },
  ]);
  await calm();
  assert.equal(o.book.settled('words').length, 1);
  assert.deepEqual(o.book.known.answers.map((a) => a.id), [id]);
  assert.equal(o.book.count('words'), 1, 'and is not counted as answered');
  assert.equal(o.book.skipped.size, 0);
  assert.equal(o.asking.step.kind, 'question');
  assert.doesNotThrow(() => o.book.verdict('words', 1));
});

test('the two things of a pair change places by lot, and the answer means the thing that was taken', async () => {
  for (const [toss, taken] of [[() => 0.1, 'second'], [() => 0.9, 'first']]) {
    const o = await begin([], { toss });
    await deeds(o); o.asking.goOn('taste');
    const { item } = o.asking.step, [first] = o.questions.answers(item), pair = o.questions.pairs.pairs.find((p) => p.id === item.id);
    assert.equal(first.name, pair.things[taken === 'first' ? 0 : 1].text);
    assert.equal(keyOf(item), pair.id);
    await o.say(0);
    assert.deepEqual(o.me.all('answer').find((e) => e.id === pair.id).value.marks[0], pair.things.find((t) => t.text === first.name).marks);
    assert.equal(o.asking.last.settled.stranger[0], 0.5);
  }
});
