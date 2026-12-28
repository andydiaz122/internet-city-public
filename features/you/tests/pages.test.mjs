// The five pages as a visitor meets them: in a city that is hardly there, drawn into a list instead of onto paper.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setMaxListeners } from 'node:events';
import { demo } from '../demo.mjs';
import { cleanEntry } from '../../../src/app/me/kinds.js';
import { hearKeys } from '../links.js';
import { create } from '../page.js';
import { DAY, NOW, calm, click, createCity, nodes, vault, words, switchedOff } from './help.mjs';

globalThis.window ??= new EventTarget();
setMaxListeners(100, globalThis.window);
const PAGES = { questions: 'internet://home/questions', interview: 'internet://home/questions/interview', guesses: 'internet://home/guesses', files: 'internet://home/files', you: 'internet://home/you' };
async function begin(entries = [], { data, now = () => NOW } = {}) {
  const me = await vault(entries), city = createCity({ me, ...(data && { data }) }), part = create(city, { now, toss: () => 0.3 });
  await part.loaded; await calm();
  return { me, city, part, ...part, see: (name) => words(city.page(PAGES[name])), page: (name) => city.page(PAGES[name]) };
}
const said = (n, board = 'words', first = 0) => demo(NOW).filter((e) => e.value.board === board || e.value.kind === board).filter((e) => e.kind === 'answer').slice(first, first + n).flatMap((a) => demo(NOW).filter((e) => e.id === a.id && ['answer', 'forecast'].includes(e.kind)));

test('every page can be drawn: with an empty vault, with Robin, invented, and before anything has arrived', async () => {
  for (const entries of [[], demo(NOW)]) {
    const o = await begin(entries);
    for (const name of Object.keys(PAGES)) { const text = o.see(name); assert.ok(text.length > 100, name); assert.doesNotMatch(text, /undefined|NaN|\[object|null|One moment/, name); }
  }
  const me = await vault(), city = createCity({ me, data: () => new Promise(() => {}) });
  create(city);
  for (const address of Object.values(PAGES)) assert.match(words(city.page(address)), /One moment/);
});

test('the pages speak like the rest of the city: no praise, no exclamation marks, no emoji, none of the words that promise too much', async () => {
  const o = await begin(demo(NOW));
  o.state.open.add('sources'); for (const x of ['words', 'deeds', 'interview', 'ipip-C1', 'ipip-N1']) o.state.open.add(x);
  for (const name of Object.keys(PAGES)) assert.doesNotMatch(o.see(name), /!|\p{Extended_Pictographic}(?<![®©])|\b(certified|fidelity|accurate twin|85 ?%|great|awesome|welcome|congrat\w*|amazing|personality type|diagnos\w*|introvert|extravert)\b/iu, name);
});

test('the network is gone: the pages say so, and nothing breaks', async () => {
  const { warn } = console; console.warn = () => {};
  try {
    const o = await begin([], { data: async () => { throw new Error('offline'); } });
    for (const name of Object.keys(PAGES)) assert.match(o.see(name), /did not arrive/, name);
    assert.doesNotThrow(() => { o.city.open('questions'); o.city.seen.lines.forEach((l) => l.note); });
  } finally { console.warn = warn; }
});

test('addresses: each page is shown, an unknown one is left to others, and opening one changes nothing in the vault', async () => {
  const o = await begin(demo(NOW)), before = JSON.stringify(['answer', 'fact', 'import', 'forecast', 'note'].map((k) => o.me.all(k)));
  for (const name of ['questions', 'questions/interview', 'guesses', 'files', 'you']) { assert.deepEqual(o.city.open(name), { ok: true }); assert.equal(o.city.seen.shown.at(-1), `internet://home/${name}`); }
  assert.equal(o.city.open('vault'), null);
  await calm();
  assert.equal(JSON.stringify(['answer', 'fact', 'import', 'forecast', 'note'].map((k) => o.me.all(k))), before);
  assert.deepEqual(o.city.seen.pages.map((p) => p.address), Object.values(PAGES));
});

test('home: two lines whose words are always what is so', async () => {
  const o = await begin(), [questions, you] = o.city.seen.lines;
  assert.deepEqual([questions.text, you.text], ['Questions', 'What this city knows about you']);
  assert.deepEqual([questions.note, you.note], ['0 of 80 answered', 'nothing yet']);
  for (const e of said(12)) o.me.put(e.kind, e.value, e);
  await calm();
  assert.equal(questions.note, '12 of 80 answered');
  assert.notEqual(you.note, 'nothing yet');
  o.me.remove('answer', said(1)[0].id); await calm();
  assert.equal(questions.note, '11 of 80 answered');
  questions.run(); you.run();
  assert.deepEqual(o.city.seen.followed.slice(-2), [PAGES.questions, PAGES.you]);
});

test('an unscored question can be answered with a click without storing a prediction', async () => {
  let time = NOW; const o = await begin([], { now: () => time });
  o.city.open('questions');
  assert.match(o.see('questions'), /writes down two guesses.*stay on this computer.*last seven days.*1 of 6/i);
  for (let n = 0; n < 6; n++) { time += 1000; click(o.page('questions'), '3'); await calm(); }
  assert.match(o.see('questions'), /Sport and exercise: 3 of 7 days/);
  const { asking } = o.state, line = asking.step.item;
  time += 1000; click(o.page('questions'), 'Moderately accurate'); await calm();
  const text = o.see('questions');
  assert.ok(text.includes('Moderately accurate. I made no guess.'));
  assert.doesNotMatch(text, /Two guesses are locked/);
  assert.equal(o.me.all('forecast').length, 0);
  assert.equal(o.me.all('answer').find((e) => e.id === line.id).value.value, 4);
});

test('the lines about kinds of work stand unchanged, name their source, and are not guessed', async () => {
  let time = NOW; const o = await begin(demo(NOW), { now: () => time });
  o.state.askFor('work'); await calm();
  assert.deepEqual(o.city.seen.followed, [PAGES.questions]);
  o.city.open('questions'); await calm();
  assert.equal(o.state.asking.step.block, 'work', 'what was chosen on another page holds when the page of questions opens');
  const text = o.see('questions'), { item } = o.state.asking.step;
  assert.ok(text.includes(item.text));
  assert.match(text, /O\*NET Mini Interest Profiler.*USDOL\/ETA.*CC BY-ND 4\.0.*trademark/);
  assert.ok(nodes(o.page('questions'), 'link').some((l) => l.args[1] === 'https://creativecommons.org/licenses/by-nd/4.0/'));
  assert.doesNotMatch(text, /Two guesses are locked/);
  time += 1000; o.state.asking.answer(5); await calm();
  assert.match(o.see('questions'), /Strongly like\. I made no guess/);
});

test('keys: a digit answers, s skips, y and n for yesterday, Enter goes on; not while somebody writes, and never held down', async () => {
  let time = NOW; const o = await begin([], { now: () => time }), target = new EventTarget(), taken = [];
  const stop = hearKeys({ city: o.city, address: PAGES.questions, take: (key) => { taken.push(key); return true; }, target });
  const press = (key, more = {}) => { const e = Object.assign(new Event('keydown', { cancelable: true }), { key }, more); target.dispatchEvent(e); return e.defaultPrevented; };
  assert.equal(press('4'), false, 'outside');
  o.city.travel.inside = { pane: { content: { address: PAGES.questions } } };
  assert.equal(press('4'), true);
  for (const more of [{ metaKey: true }, { ctrlKey: true }, { altKey: true }, { repeat: true }, { isComposing: true }]) assert.equal(press('4', more), false, Object.keys(more)[0]);
  o.city.ui.typing = true; assert.equal(press('4'), false); o.city.ui.typing = false;
  o.city.ui.panel = {}; assert.equal(press('4'), false); o.city.ui.panel = null;
  o.city.pages.used.arrived = false; assert.equal(press('4'), false); o.city.pages.used.arrived = true;
  o.city.travel.inside.pane.content.address = PAGES.interview; assert.equal(press('4'), false);
  assert.deepEqual(taken, ['4']);
  stop(); o.city.travel.inside.pane.content.address = PAGES.questions; assert.equal(press('4'), false);

  const { takeKey } = await import('../questionsPage.js'), key = async (k) => { time += 1000; const was = takeKey(o.state, k); await calm(); return was; };
  o.city.open('questions');
  assert.equal(await key('9'), true, 'swallowed, or the city would do something else with it');
  assert.equal(o.me.all('answer').length, 0);
  assert.equal(await key('x'), false);
  for (const k of ['0', '7', 's', '3', '3', '3']) assert.equal(await key(k), true);
  assert.deepEqual([o.me.all('answer').length, o.state.asking.step.block], [5, 'words']);
  for (let n = 0; n < 10; n++) await key('2');
  assert.equal(o.state.asking.step.kind, 'pause');
  assert.equal(await key('Enter'), true);
  assert.equal(o.state.asking.step.block, 'words');
  time += DAY; o.state.asking.begin(); await calm();
  assert.equal(o.state.asking.step.item.of, undefined);
  await key('n'); await key('y');
  assert.deepEqual(o.me.all('answer').filter((e) => e.value.board === 'deeds' && !e.value.of).map((e) => e.value.value).sort(), [0, 1]);
});

test('a click with the mouse lets the link go, so that Enter does not press it again; with Tab one keeps the place', async () => {
  const o = await begin([]), had = Object.getOwnPropertyDescriptor(globalThis, 'document');
  let gone = 0;
  globalThis.document = { activeElement: { blur() { gone++; } } };
  try {
    globalThis.event = { detail: 1 }; click(o.page('questions'), '3');
    assert.equal(gone, 1);
    globalThis.event = { detail: 0 }; click(o.page('questions'), '3');
    assert.equal(gone, 1);
  } finally { delete globalThis.event; if (had) Object.defineProperty(globalThis, 'document', had); else delete globalThis.document; }
});

test('interview: the number of the question goes on, also when one is skipped', async () => {
  const o = await begin();
  o.city.open('questions/interview');
  assert.match(o.see('interview'), /Eight questions about real things.*Question 1 of 8/);
  click(o.page('interview'), 'Skip'); click(o.page('interview'), 'Skip');
  assert.match(o.see('interview'), /Question 3 of 8/);
  for (let n = 0; n < 6; n++) click(o.page('interview'), 'Skip');
  assert.match(o.see('interview'), /You have answered 0 of the 8 questions and skipped 8\. Ask the skipped ones again/);
  click(o.page('interview'), 'People');
  assert.doesNotMatch(o.see('interview'), /Question \d/);
  assert.match(o.see('interview'), /People Whom did you last ask/);
  for (let n = 0; n < 4; n++) click(o.page('interview'), 'Skip');
  click(o.page('interview'), 'Ask the skipped ones again');
  assert.match(o.see('interview'), /Question 1 of 8/, 'back on the short way');
});

test('the public profile explains missing forecasts and still reports daily activity', async () => {
  const o = await begin(demo(NOW)), text = o.see('guesses');
  assert.match(text, /self-descriptions have no prediction baseline/);
  assert.match(text, /18 questions.*After 10: .*Next verdict after 20/);
  assert.doesNotMatch(text, /overall|in total|all together/i);
  assert.equal(o.state.book.settled('words').length, 0);
  assert.equal(o.state.book.settled('deeds').length, 18);
});

test('guesses: when the city is wrong it says so and shows the way to what it believes', async () => {
  const o = await begin(demo(NOW)), wrong = o.me.all('forecast').map((e) => {
    const city = e.value.outcome ? [0.99, 0.01] : [0.01, 0.99];
    return { ...e, value: { ...e.value, city, stranger: [0.5, 0.5] } };
  });
  for (const e of wrong) o.me.put('forecast', e.value, e);
  await calm();
  assert.match(o.see('guesses'), /My picture of you is wrong here.*See what the city believes/);
});

test('you: everything is there, each with its date and "remove", and what is removed can be put back', async () => {
  const o = await begin(demo(NOW));
  assert.match(o.see('you'), /64 answers, 4 parts of the interview, 8 notes and 1 file/);
  assert.match((await begin(said(1))).see('you'), /(^| )1 answer\. All of it/);
  click(o.page('you'), 'Show');
  const page = o.page('you'), rows = nodes(page, 'link').filter((l) => l.args[0] === 'remove').length;
  assert.equal(rows, 40 + 1 + 3, 'forty lines, one file, three notes from it');
  assert.match(words(page), /Dec 2026/);
  const id = o.me.all('answer').filter((e) => e.value.board === 'words').sort((a, b) => b.at - a.at)[0].id;
  click(page, 'remove'); await calm();
  assert.equal(o.me.all('answer').some((e) => e.id === id), false);
  assert.match(o.see('you'), /Removed: “.*Put it back.*63 answers|63 answers.*Removed: “/);
  click(o.page('you'), 'Put it back'); await calm();
  assert.equal(o.me.all('answer').some((e) => e.id === id), true);
  assert.doesNotMatch(o.see('you'), /Removed:/);
});

test('you: a side of a person rests on lines one can open, is unknown without them, and is never a verdict on worry', async () => {
  const o = await begin(demo(NOW)), text = o.see('you');
  assert.match(text, /Starting and carrying on\W+lower/);
  assert.match(text, /Worrying: .*\( 4 of 4 lines\)\..*no finding about you/);
  assert.match(text, /Preparing food 5 to 7 of 7 days others 4\.4 .*From 10 days you have told about/);
  assert.ok(nodes(o.page('you'), 'table').every((t) => !words(t).includes('Worrying')), 'not one of the sides in the table');
  assert.match(text, /What kind of work appeals to you, beside others\s+unknown/);
  click(o.page('you'), '4 of 4');
  assert.match(o.see('you'), /Complete tasks successfully\. (Very|Moderately|Neither)/);
  for (const e of o.me.all('answer').filter((x) => x.id.startsWith('ipip-C5')).slice(0, 2)) o.me.remove('answer', e.id);
  await calm();
  assert.match(o.see('you'), /Starting and carrying on unknown/);
});

test('you: a file and an interview answer go with everything that came from them', async () => {
  const o = await begin(demo(NOW));
  o.state.remover.remove(o.me.all('import')[0], 'the calendar'); await calm();
  assert.deepEqual([o.me.all('import').length, o.me.all('fact').length], [0, 5]);
  o.state.remover.remove(o.me.all('answer').find((e) => e.value.item === '2.1'), 'one answer'); await calm();
  assert.equal(o.me.all('fact').length, 3);
  o.state.remover.back(); await calm();
  assert.equal(o.me.all('fact').length, 5);
});

test('the vault is emptied while a page is open', async () => {
  const o = await begin(demo(NOW));
  o.city.open('you');
  for (const kind of ['answer', 'fact', 'import', 'forecast', 'note']) for (const e of o.me.all(kind)) o.me.remove(kind, e.id);
  await calm();
  assert.match(o.see('you'), /Nothing yet/);
  assert.match(o.see('guesses'), /None has been asked yet/);
  assert.equal(o.city.seen.lines[1].note, 'nothing yet');
  assert.ok(o.city.seen.sheets.get(PAGES.you).redraws > 0);
});

test('a very long word and words that look like a page are only words', async () => {
  const long = 'x'.repeat(3000), html = '<img src=x onerror=alert(1)>';
  const o = await begin([{ kind: 'answer', id: 'interview/2.1', source: 'questions', value: { value: 'said', item: '2.1', board: 'interview', words: long } }, { kind: 'fact', id: 'interview/2.1/1', source: 'questions', value: { kind: 'event', what: html, from: 'interview/2.1' } }, { kind: 'import', id: 'c', source: 'cv', value: { file: html, name: 'Curriculum vitae', items: 1 } }]);
  o.state.open.add('interview');
  assert.ok(o.see('you').includes(html) && o.see('you').includes(long));
});

test('a source that is switched off in the vault: the page it belongs to says that nothing is kept, why, and where to change it', async () => {
  let time = NOW;
  const me = await vault(), shut = switchedOff(me, ['questions']), city = createCity({ me: shut }), part = create(city, { now: () => time, toss: () => 0.3 });
  const see = (name) => words(city.page(PAGES[name])), answer = async () => { time += 1000; click(city.page(PAGES.questions), '3'); await calm(); await calm(); };
  await part.loaded; await calm(); city.open('questions');
  assert.doesNotMatch(see('questions'), /switched/);
  await answer();
  assert.equal(me.all('answer').length, 0);
  for (const name of ['questions', 'interview']) assert.match(see(name), /Nothing new is kept from here: you have switched this source off in your vault\. Go to your vault/, name);
  for (const name of ['files', 'guesses', 'you']) assert.doesNotMatch(see(name), /switched/, `${name}: another source, or nothing to keep`);
  assert.doesNotMatch(see('questions'), /My guesses start from there/, 'and does not speak of an answer it does not have');
  shut.switchOn(); await calm();
  assert.doesNotMatch(see('questions'), /switched|My guesses start from there/, 'switched on again: the sentence goes, and what was not kept is still not claimed');
  await answer();
  assert.equal(me.all('answer').length, 1);
  assert.match(see('questions'), /My guesses start from there/);
});

test('what was removed cannot be put back into a source that is switched off, and the page says so', async () => {
  const me = await vault(demo(NOW)), off = [], city = createCity({ me: switchedOff(me, off) }), part = create(city, { now: () => NOW, toss: () => 0.3 });
  const see = () => words(city.page(PAGES.you));
  await part.loaded; await calm(); city.open('you');
  const before = me.all('import').length;
  click(city.page(PAGES.you), 'remove'); await calm();
  assert.equal(me.all('import').length, before - 1);
  off.push('calendar'); click(city.page(PAGES.you), 'Put it back'); await calm(); await calm();
  assert.equal(me.all('import').length, before - 1);
  assert.match(see(), /Nothing new is kept from here: you have switched this source off/);
});

test('trouble with the vault stands on the page', async () => {
  const o = await begin(), { trouble } = Object.getOwnPropertyDescriptors(o.state.book);
  Object.defineProperty(o.state.book, 'trouble', { ...trouble, get: () => 'The vault does not answer.' });
  for (const name of Object.keys(PAGES)) assert.match(o.see(name), /The vault does not answer/, name);
});

test('Robin, invented: every entry is one the vault takes, none lies in the future, and the brief is met', () => {
  const entries = demo(NOW), n = (test_) => entries.filter(test_).length;
  assert.ok(entries.every((e) => cleanEntry(e, NOW) && e.at <= NOW && e.at > NOW - 30 * DAY));
  assert.deepEqual([n((e) => e.value.board === 'words' && e.kind === 'answer'), n((e) => e.value.board === 'deeds' && !e.value.of && e.kind === 'answer') / 6, n((e) => e.value.board === 'interview'), n((e) => e.kind === 'import')], [40, 3, 4, 1]);
  assert.equal(new Set(entries.map((e) => `${e.kind} ${e.id}`)).size, entries.length);
  assert.deepEqual(demo(NOW), entries, 'the same person every time');
  assert.ok(entries.filter((e) => e.kind === 'forecast').every(({ value: v }) => v.at < v.settledAt && v.settledAt <= NOW), 'each guess was locked before its answer');
  const { value: file } = entries.find((e) => e.kind === 'import');
  assert.match(file.file, /invented/);
  assert.equal(Object.values(file.counts).reduce((a, b) => a + b), file.items);
});
