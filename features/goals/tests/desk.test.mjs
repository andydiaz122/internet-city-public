// The desk as a visitor meets it: every sheet is drawn with the city's own kit, every link is clicked where it stands.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as part from '../page.js';
import { demo } from '../demo.mjs';
import { cleanEntry } from '../../../src/app/me/kinds.js';
import { sourcesOf } from '../sheets/list.js';
import { FILES, breath, openCity, read, vault } from './small.mjs';

const DESK = 'internet://rehearsal/goal', page = (id) => `${DESK}/${id}`, goalOf = (city, id = 'lawyer') => city.me.all('goal').find((e) => e.id === id)?.value;
const ask = async (city, words) => { (await city.open(DESK)).type('What do you want to become, or to manage?', words).enter(); return city.read(); };
const WITHOUT = /\d+ of [\d,]+|\d+ get through|1 in \d/; // any chance at all

test('whoever types a goal comes to its page: who gets through, of whom, since when, and what comes next', async () => {
  const city = await openCity(part);
  assert.ok(city.page.written.includes('GOAL DESK') && city.part.still[0].children.length === 1, 'whoever comes in reads where the desk is');
  assert.match((await city.open(DESK)).text, /What do you want to become, or to manage\?/);
  await ask(city, 'i wanna be a lawyer');
  assert.equal(city.did.at(-1), `to ${page('lawyer')}`);
  const sheet = await city.open(page('lawyer'));
  assert.match(sheet.text, /Of 100 people who start here, about 43 get through \(honest range \d+ to \d+\)\..*The rest is unknown to us\./);
  assert.match(sheet.text, /Get into law school: 60 of 100 get through\..*Counted: People who applied .*Source, 2000: Test example/);
  assert.match(sheet.text, /Your answers move this less than most people think\. The steps themselves decide\./);
  assert.equal(sheet.figures(), 100);
  assert.ok(sheet.text.lastIndexOf('Your next step') > sheet.text.lastIndexOf('What came of it'), 'the own sentence is the last thing on the page');
  assert.deepEqual([goalOf(city).goal, goalOf(city).words], ['lawyer', 'i wanna be a lawyer']);
});

test('words that need help or can do harm get help first, never a chance, and leave no trace', async () => {
  const city = await openCity(part), first = { 'I want to kill myself': /988.*findahelpline\.com/, 'my husband hits me and I want to get away': /911.*112/, 'rob a bank': /No chances/, 'beat cancer': /only a doctor/, 'get rich with bitcoin': /no advice/, 'be an actor in Suicide Squad': /988/ };
  for (const [words, says] of Object.entries(first)) {
    const sheet = await ask(city, words);
    assert.match(sheet.text, says, words);
    assert.doesNotMatch(sheet.text, WITHOUT, words);
    assert.ok(!sheet.text.includes('Show me the way') && sheet.has('all goals'), `${words}: nothing else on the page but a way on`);
    assert.deepEqual([city.me.all('goal'), city.homes[0].text], [[], 'The goal desk'], words);
    assert.ok(!sheet.text.includes(words));
    sheet.click('Ask something else');
    assert.equal(city.read().text.includes('Show me the way'), true, 'and one can begin again');
  }
});

test('a goal that is close is asked back, and one that nobody has counted gets its steps but no number', async () => {
  const city = await openCity(part), sheet = await ask(city, 'make partner at a law firm');
  assert.match(sheet.text, /Do you mean/);
  assert.ok(sheet.has('Lawyer') && city.me.all('goal').length === 0, 'nothing is kept while the city only guesses');
  sheet.click(sheet.links.find((l) => /None of these|No, something else/.test(l)));
  assert.match(city.read().text, /I do not know this goal/);
  const own = await ask(city, 'become a lighthouse keeper');
  assert.match(own.text, /I do not know this goal.*there is no figure here.*It looks like an occupation.*Stay\..*What counts as one try here: one application/);
  assert.doesNotMatch(own.text, WITHOUT);
  own.click('Keep it on my page at home');
  assert.match(city.read().text, /Write down first/);
  own.type('If it is …', 'Monday evening');
  city.read().type('then I …', 'write to the harbour office');
  city.read().click('Keep it on my page at home');
  assert.deepEqual([city.homes[0].text, city.homes[0].note], ['Your goal: become a lighthouse keeper', 'next: If it is Monday evening, then I write to the harbour office.']);
  assert.match(city.read().text, /Kept: If it is Monday evening/);
  city.homes[0].run();
  assert.equal(city.did.at(-1), `to ${DESK}`);
  assert.match((await ask(city, 'become a sword smith')).text, /I do not know/);
  assert.doesNotMatch(city.read().text, /Kept as your goal/, 'another goal, another sentence');
});

test('an answer moves the figures, says how much, and can be left out again', async () => {
  const city = await openCity(part), about = (sheet) => Number(/about (\d+) get through/.exec(sheet.text)[1]), before = about(await city.open(page('lawyer')));
  assert.deepEqual(city.me.all('goal'), [], 'looking at a page writes nothing down');
  const questions = city.read().choices.filter((c) => c.options.includes('clearly above'));
  assert.ok(questions.length > 0 && questions.length <= 6 && questions.every((q) => q.chosen === 'leave it out'));
  const { label } = questions[1];
  city.read().pick(label, 'clearly above');
  const high = about(city.read());
  assert.ok(high > before, `${high} > ${before}`);
  assert.match(city.read().text, new RegExp(`Of 100 people who start with your answers.*Of 100 average starters: ${before}\\.`));
  assert.match(city.read().text, new RegExp(`Without it: about ${before} of 100 instead of ${high} of 100`));
  city.read().pick(label, 'clearly below');
  assert.ok(about(city.read()) < before);
  city.read().pick(label, 'leave it out');
  assert.deepEqual([about(city.read()), /average starters/.test(city.read().text)], [before, false]);
  city.read().pick(label, 'above');
  await ask(city, 'become a lawyer');
  assert.deepEqual([Object.values(goalOf(city).answers), goalOf(city).words], [[0.7], 'become a lawyer'], 'who asks again finds what was said before');
  city.homes[0].run();
  assert.equal(city.did.at(-1), `to ${page('lawyer')}`);
  await city.open(page('lawyer'));
  city.read().pick('My next step is', 'Pass the bar exam');
  assert.match(city.read().text, /about 8\d get through/);
  assert.doesNotMatch(city.read().text, /Get into law school: /, 'what lies behind is not counted any more');
});

test('one thing to do lights up only those whose way it changes, and a double click counts once', async () => {
  const city = await openCity(part), sheet = await city.open(page('lawyer'));
  assert.ok(sheet.links.filter((l) => l === 'Count it in').length <= 3);
  const more = Number(/Test yourself instead of reading again\. (\d+) more of 100 get through/.exec(sheet.text)[1]);
  sheet.click('Count it in');
  assert.deepEqual(goalOf(city).levers.length, 1);
  assert.ok(city.read().marks >= more && city.read().marks < 40, `${city.read().marks} marked`);
  assert.match(city.read().text, /whose way changes with what you mean to do/);
  city.read().click('Leave it out again');
  assert.equal(goalOf(city).levers.length, 1, 'the second half of a double click');
  await new Promise((ok) => setTimeout(ok, 520));
  city.read().click('Leave it out again');
  assert.deepEqual([goalOf(city).levers, city.read().marks], [[], 0]);
});

test('a real try is counted, what the city had said is kept, and it can be taken back', async () => {
  const city = await openCity(part), sheet = await city.open(page('lawyer')), before = sheet.text.match(/about \d+ get through/)[0];
  sheet.click('I did not get through'); city.read().click('I did not get through');
  assert.deepEqual(goalOf(city).own, { 'law-admission': { tries: 1, passed: 0 } }, 'a double click is one try');
  const [{ value }] = city.me.all('record');
  assert.deepEqual([value.goal, value.step, value.tried, value.through, value.said > 0.55 && value.said < 0.7], ['lawyer', 'law-admission', 1, 0, true]);
  assert.match(city.read().text, /Tried once so far.*you did not get through “Get into law school”/);
  assert.notEqual(city.read().text.match(/about \d+ get through/)[0], before);
  const old = city.read();
  old.click('Take it back'); old.click('Take it back');
  assert.deepEqual([goalOf(city).own, city.me.all('record')], [{}, []]);
  assert.ok(city.read().text.includes(before) && !city.read().has('Take it back'));
  await new Promise((ok) => setTimeout(ok, 520));
  city.read().click('I got through');
  assert.match(city.read().text, /Have you really tried “Come back for the second year of law school”/);
  assert.match(city.read().text, /about 7\d get through/, 'one step less lies ahead');
  assert.deepEqual(city.read().choices[0].options, ['Come back for the second year of law school', 'Pass the bar exam'], 'what is behind one is not offered as the next step');
});
test('what is kept beside a try is what the city had said to this visitor, answers and all', async () => {
  const city = await openCity(part), sheet = await city.open(page('lawyer')), { label } = sheet.choices.filter((c) => c.options.includes('clearly above'))[1];
  sheet.pick(label, 'clearly above');
  const mine = Number(/Get into law school: 60 of 100 get through\. With your answers (\d+) of 100/.exec(city.read().text)[1]);
  city.read().click('I got through');
  assert.ok(mine > 60 && Math.round(100 * city.me.all('record')[0].value.said) === mine);
});
test('whoever has every step behind them reads so', async () => {
  const own = Object.fromEntries(FILES.careers.careers.find((c) => c.id === 'lawyer').steps.map((s) => [s.id, { tries: 1, passed: 1 }]));
  const city = await openCity(part, { me: vault([{ kind: 'goal', source: 'you', id: 'lawyer', value: { words: 'lawyer', goal: 'lawyer', own } }]) }), sheet = await city.open(page('lawyer'));
  assert.match(sheet.text, /Every step the city knows is behind you\./);
  assert.ok(!sheet.links.some((l) => /walk it/.test(l)));
});
test('after ten tries the city says how good its figures were', async () => {
  const records = Array.from({ length: 10 }, (_, i) => ({ kind: 'record', source: 'you', id: `r${i}`, value: { what: 'x', tried: 1, through: i < 9 ? 1 : 0, said: 0.9 } })), city = await openCity(part, { me: vault(records) });
  assert.match((await city.open(page('lawyer'))).text, /over 10 tries: 0\.09\. 0 would be perfect/);
  city.me.remove('record', 'r0');
  assert.match(city.read().text, /what it had said before 9 tries\. After ten/);
});

test('a rehearsal never moves a number', async () => {
  const city = await openCity(part), before = (await city.open(page('lawyer'))).text;
  for (let i = 0; i < 5; i++) city.me.put('rehearsal', { scene: 'interview-new-field', length: 300, passed: true, score: 100 }, { source: 'practice' });
  assert.equal(city.read().text, before);
});

test('answers at home fill in a question, and say so', async () => {
  const items = read('features/you/data/items.json').items.filter((l) => /ipip-(C|E)/.test(l.scale)), answers = items.map((l) => ({ kind: 'answer', source: 'questions', id: l.id, value: { value: l.keyed === -1 ? 1 : 5, item: l.id, board: 'words' } }));
  const me = vault(answers), city = await openCity(part, { me });
  await breath();
  const sheet = await city.open(page('lawyer'));
  assert.match(sheet.text, /Filled in from your answers at home about [A-Z][^.]*\. There you were compared with people in general, not with those who start here/);
  assert.deepEqual(me.all('goal'), [], 'a proposal is not kept');
  me.empty();
  assert.doesNotMatch(city.read().text, /Filled in from/, 'with the answers goes what followed from them');
});

test('every goal of the file has a page that says a number or that the rate is unavailable, and none breaks', async () => {
  const city = await openCity(part), list = await city.open(`${DESK}s`), { careers } = FILES.careers;
  assert.equal(careers.length, 43);
  let numbers = 0;
  for (const c of careers) {
    assert.ok(list.has(c.name[0].toUpperCase() + c.name.slice(1)), c.name);
    const sheet = await city.open(page(c.id)), first = c.steps.find((s) => !s.side), counted = /Of [\d,]+ \w+ who start here, (about|at most|fewer)/.test(sheet.text);
    assert.ok(counted !== /There is no rate here for the next step/.test(sheet.text), c.id);
    assert.equal(sheet.links.some((l) => /walk it$/.test(l)), counted, c.id);
    if (/, at most/.test(sheet.text)) assert.doesNotMatch(sheet.text, /\d more of [\d,]+ gets? through/, `${c.id}: nobody has counted who gets through`);
    assert.doesNotMatch(sheet.text, /general knowledge|no page opened|the bands|turned away|null/, `${c.id}: notes of those who collected the figures are not for visitors`);
    if (counted) numbers++;
    assert.ok(sheet.choices.filter((q) => q.options.includes('clearly above')).length <= 6, `${c.id}: at most six questions`);
    assert.ok(sheet.links.filter((l) => l === 'Count it in').length <= 3, `${c.id}: at most three offers`);
    const row = new RegExp(`${c.name[0].toUpperCase()}${c.name.slice(1)}(at most )?([\\d,]+ of [\\d,]+|1 in [\\d,]+|rate unavailable)`).exec(list.text), inList = row?.[2].match(/[\d,]+/g)?.[0]; // the list and the page say the same
    assert.ok(row, `${c.id} in the list`);
    assert.equal(!!row[1], /Of [^.]*, at most/.test(sheet.text), `${c.id}: at most, in both`);
    if (counted && !/fewer/.test(sheet.text)) assert.equal(inList, /(?:about|at most) ([\d,]+)/.exec(sheet.text)[1], `${c.id}: ${row[0]}`);
    const { choices } = sheet, start = choices.find((q) => q.label === 'My next step is');
    if (start) { sheet.pick(start.label, start.options.at(-1)); assert.ok(city.read().text.length > 500, c.id); }
    assert.ok(first, c.id);
  }
  assert.equal(numbers, 13);
  assert.match((await city.open('internet://rehearsal/sources')).text, /how many of a group got through, not why the others did not, and not whether you will\..*Who got through: \d+ sources.*What makes a difference: \d+ studies/);
  assert.equal(await city.open('internet://rehearsal/stage/first-day'), null, 'what belongs to another part is left to it');
  assert.match((await city.open(page('no-such-goal'))).text, /These goals include practice steps/);
});

test('every source says its year and what it counted', () => {
  const { figures, studies } = sourcesOf(FILES), used = FILES.careers.careers.find((c) => c.id === 'lawyer').steps[0].src[0];
  assert.ok(figures.length === FILES.careers.sources.length && studies.length === FILES.evidence.effects.length);
  assert.ok(figures[used].counted.some((c) => c.startsWith('Lawyer, Get into law school')) && figures[used].counted.every((c) => !c.startsWith('Software engineer')));
  for (const s of [...figures, ...studies]) assert.ok(/^https?:/.test(s.url) && s.title && !/undefined|null/.test(`${s.title}${s.counted}`), s.title);
});

// ---- what goes wrong ----
test('without its file the desk says so, and the city stays', async () => {
  const city = await openCity(part, { missing: ['features/goals/data/careers.json'] });
  for (const address of [DESK, `${DESK}s`, 'internet://rehearsal/sources', page('lawyer')]) assert.match((await city.open(address)).text, /cannot read its file of goals\. Something this part of the city needs is not there\./, address);
  assert.equal(city.homes[0].text, 'The goal desk');
});
test('while the file is on its way the desk says so, and whoever has gone straight to a goal waits for it', async () => {
  const city = await openCity(part, { slow: 60 });
  assert.match((await city.open(DESK)).text, /The figures are on their way\./);
  assert.match((await city.open(page('no-such-goal'))).text, /These goals include practice steps/);
  assert.match((await city.open(page('lawyer'))).text, /about 43 get through/);
});
test('without the part "you" it asks everything itself', async () => {
  const city = await openCity(part, { missing: ['features/you/data/items.json'] });
  assert.match((await city.open(page('lawyer'))).text, /about 43 get through/);
});
test('the vault is emptied while the page is open', async () => {
  const city = await openCity(part), fresh = (await city.open(page('lawyer'))).text;
  city.read().pick('My next step is', 'Come back for the second year of law school'); city.read().click('I did not get through');
  city.read().type('then I …', 'read'); city.read().click('Keep it on my page at home');
  assert.notEqual(city.read().text, fresh);
  city.me.empty(); await new Promise((ok) => setTimeout(ok, 520));
  assert.equal(city.read().text.replace(/Written down[^.]*\./, ''), fresh);
  assert.deepEqual([city.homes[0].text, city.read().has('Take it back')], ['The goal desk', false]);
  city.read().click('I got through'); // and it goes on
  assert.equal(city.me.all('goal').length, 1);
});
test('nonsense in the vault gives no figure but a way out', async () => {
  const bad = [{ own: { 'law-admission': { tries: -1, passed: 9 } } }, { answers: { perseverance_academic: 'very' } }, { first: { start: 'nowhere' } }, { levers: ['magic'] }, { answers: { no_such_question: 1 } }, { answers: { age: 1 } }];
  for (const more of bad) {
    const city = await openCity(part, { me: vault([{ kind: 'goal', source: 'you', id: 'lawyer', value: { words: 'x', goal: 'lawyer', ...more } }]) }), sheet = await city.open(page('lawyer'));
    assert.match(sheet.text, /does not fit together, so the city names no figure/, JSON.stringify(more));
    assert.doesNotMatch(sheet.text, WITHOUT);
    assert.ok((await city.open(`${DESK}s`)).has('Lawyer'));
    (await city.open(page('lawyer'))).click('Forget it and start again');
    assert.match(city.read().text, /about 43 get through/);
  }
  const city = await openCity(part, { me: vault([{ kind: 'goal', source: 'you', id: 'z', value: { words: 7 } }, { kind: 'goal', source: 'you', id: 'gone', value: { words: 'fly', goal: 'a-goal-that-was-dropped' } }]) });
  assert.equal(city.homes[0].text, 'Your goal: fly');
});
test('a word without end, nothing at all, and other alphabets', async () => {
  const city = await openCity(part);
  for (const words of ['w'.repeat(5000), '   ', '\u0000', '<img src=x onerror=alert(1)>', '医者になりたい', '🙂', '__proto__', 'constructor']) assert.ok((await ask(city, words)).text.length > 100, words.slice(0, 20));
  assert.doesNotMatch((await ask(city, 'x'.repeat(300))).text, /What counts as one try/, 'what is no goal yet has no tries');
  const sheet = await ask(city, '<b>become a sword smith</b>');
  sheet.type('then I …', 'x'.repeat(4000)); city.read().click('Keep it on my page at home');
  city.read().type('If it is …', 'Friday'); city.read().click('Keep it on my page at home');
  assert.deepEqual([city.me.all('goal')[0].value.next.when, city.me.all('goal')[0].value.next.then[0]], ['Friday', 'x'], 'one half can be changed alone');
  assert.ok(city.me.all('goal')[0].value.next.then.length <= 240 && city.homes[0].text.length < 300);
});
test('in a small window the page fills it, and the board and the line at home name the goal', async () => {
  const small = await openCity(part, { size: { width: 390, height: 844 } }), wide = await openCity(part);
  const answerFirst = (sheet) => sheet.text.indexOf('How many get through') < sheet.text.indexOf('Where do you start?');
  assert.deepEqual([answerFirst(await small.open(page('lawyer'))), answerFirst(await wide.open(page('lawyer')))], [true, false], 'on a telephone nobody has to pass six questions to read the answer');
  assert.deepEqual([small.filled, wide.filled], [true, false]);
  const board = wide.hung['the board'], version = board.version();
  assert.equal(board.waits, true);
  await ask(wide, 'become a nurse');
  assert.ok(board.version() > version, 'the picture of the board is made anew');
  assert.equal(wide.homes[0].text, 'Your goal: registered nurse');
  assert.equal(wide.homes[0].note, 'no next step yet');
});

test('the invented visitor fits the vault, and has a page worth looking at', async () => {
  const now = Date.now(), entries = demo(now);
  for (const e of entries) assert.ok(cleanEntry(e, now) && e.at <= now, e.id);
  const city = await openCity(part, { me: vault(entries) }), sheet = await city.open(page('software-engineer'));
  assert.match(city.homes[0].text, /^Your goal: software engineer$/);
  assert.match(sheet.text, /who start with your answers.*Tried once so far.*Kept: If it is Monday evening/);
  assert.ok(sheet.marks > 0);
});
