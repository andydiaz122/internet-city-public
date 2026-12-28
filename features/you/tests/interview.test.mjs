// The interview: cutting an answer into notes without a model, what is never noted, the one question back, and that the visitor decides about every note.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBook } from '../book.js';
import { touchy } from '../hush.js';
import { createInterview, followUp, forbidden, misfit, names, notesFrom, sentences, stands } from '../interview.js';
import { createInterviewing } from '../interviewing.js';
import { NOW, calm, questionsOf, read, switchedOff, vault } from './help.mjs';

const interview = createInterview(read('interview')), q = (id) => interview.byId.get(id);
async function begin(entries = [], off = []) {
  const me = switchedOff(await vault(entries), off), questions = questionsOf();
  let on = null;
  const book = createBook({ me, questions, changed: () => on?.look() });
  on = createInterviewing({ interview, book, now: () => NOW });
  await book.load(); on.open();
  return { me, book, on, async answer(text) { on.write(text); on.answer(); await calm(); }, facts: () => me.all('fact').map((e) => e.value) };
}

test('an answer is cut at the end of its sentences and nowhere else', () => {
  assert.deepEqual(sentences('I got up at 6.30. Then I ran 3.5 km, e.g. along the river! Was it good? Yes\nIn the evening I read.'), ['I got up at 6.30.', 'Then I ran 3.5 km, e.g. along the river!', 'Was it good?', 'Yes', 'In the evening I read.']);
  assert.deepEqual(sentences('  \n ... \n 42 '), []);
});

test('at most three notes, each a sentence of the answer word for word, and its kind follows from the question', () => {
  const text = 'I got up early today. I worked from 9:00 to 13:00. I went out for a walk. I cooked for two hours. I read until 23:00. I slept well.';
  const { notes, more } = notesFrom(q('1.1'), text);
  assert.deepEqual(notes.map((n) => n.what), ['I worked from 9:00 to 13:00', 'I cooked for two hours', 'I read until 23:00'], 'those with an hour or a number say most');
  assert.ok(notes.every((n) => text.includes(n.quote) && stands(n.quote, text)));
  assert.equal(more, 3);
  assert.equal(notes[0].kind, 'event');
  assert.equal(notesFrom(q('7.1'), 'I want to have written a book by then.').notes[0].kind, 'goal');
  assert.equal(notesFrom(q('1.5'), 'I am lazy but I walk every day at noon.').notes[0].kind, 'habit');
  assert.equal(notesFrom(q('2.1'), 'x'.repeat(400) + '.').notes.length, 0, 'a page without a full stop is no note');
});

test('of health, faith, politics, love, origin, age and money no note is made', () => {
  for (const [text, about] of [['I saw my doctor about my back.', 'your health'], ['Then I had therapy.', 'your health'], ['I went to church with friends.', 'faith'], ['We prayed before dinner.', 'faith'], ['I voted in the elections.', 'politics'], ['I went to the union meeting.', 'politics'], ['I came out to my parents.', 'whom you love'], ['My ex called me.', 'whom you love'], ['I applied for citizenship.', 'where you come from'], ['I am 34 years old.', 'your age'], ['I paid 300 euros for it.', 'money'], ['My salary went up.', 'money'], ['It cost $40.', 'money']]) {
    assert.equal(touchy(text), about, text);
    const { notes, hushed } = notesFrom(q('1.1'), `${text} I built a shelf in two hours.`);
    assert.deepEqual([notes.map((n) => n.what), hushed], [['I built a shelf in two hours'], [about]], text);
  }
  for (const harmless of ['I built a shelf for the hall.', 'I met a friend at noon and we cooked.', 'I finished the draft on Tuesday.', 'I started a course in statistics.', 'I asked a colleague how it works.']) assert.equal(touchy(harmless), null, harmless);
  assert.deepEqual(notesFrom(q('6.1'), 'My father died in spring. The next day I stayed at home for two days.').notes, [], 'of illness and loss nothing at all');
});

test('somebody else is never noted by name', () => {
  assert.equal(names('I asked Anna how to do it.', false), true); // all names in these sentences are invented
  assert.equal(names('On Monday I went to the workshop.', true), false);
  assert.equal(names('Yesterday I wrote to Bertram about it.', true), true);
  assert.equal(names('Then I learned Python for two weeks.', false), false, 'outside of questions about people a capital letter is no name');
  assert.equal(forbidden('Yesterday I wrote to Bertram about it.', true), 'somebody by name');
  assert.deepEqual(notesFrom(q('4.1'), 'I wrote to Bertram about it. He is a colleague of mine.').notes.map((n) => n.what), ['He is a colleague of mine']);
});

test('one question back, in the words of the file, and only when something is missing', () => {
  assert.equal(followUp(q('1.1'), 'I worked and then I read.'), 'About when did the two longest things begin and end?');
  assert.equal(followUp(q('1.1'), 'I worked from 9:00 to 12:00 and then I went home.'), 'What came after dinner?');
  assert.equal(followUp(q('1.1'), 'I worked from 9:00 to 17:00, had dinner and slept at 23:00.'), null);
  assert.equal(followUp(q('2.1'), 'I built a shelf. Began in May, done in July. I thought it would take three weeks.'), null);
  assert.equal(followUp(q('2.1'), 'I built a shelf from May to July.'), q('2.1').follow_up[0].ask);
  assert.equal(followUp(q('7.2'), 'I called two shops.'), null);
  assert.equal(followUp(q('3.3'), 'Nothing.'), q('3.3').follow_up[0].ask);
  assert.equal(followUp(q('3.3'), 'No machine is as good as the bookcase I built, it stands in my hall.'), null);
  assert.equal(followUp(q('4.1'), 'I wrote to Bertram.'), q('4.1').follow_up[0].ask);
});

test('numbers that do not add up are asked about', () => {
  assert.equal(misfit({ started: '5', finished: '2', going: '2', dropped: '1' }), null);
  assert.deepEqual(misfit({ started: '5', finished: '2', going: '2', dropped: '2' }), { sum: 6, started: 5 });
  assert.ok(misfit({ started: '', finished: '', going: '', dropped: '' }));
  assert.equal(misfit({ started: '0', finished: '0', going: '0', dropped: '0' }), null);
});

test('the way through a question: the words are kept at once, a note only after a yes', async () => {
  const o = await begin();
  assert.equal(o.on.at.question.id, '1.1');
  await o.answer('I worked from 9:00 to 13:00. After dinner I saw my doctor. I read until 22:00.');
  assert.equal(o.on.at.stage, 'notes');
  assert.equal(o.me.all('answer')[0].value.words.includes('doctor'), true, 'the words are the visitor’s own');
  assert.equal(o.facts().length, 0);
  o.on.keepNote(); await calm();
  assert.equal(o.facts().length, 1);
  assert.deepEqual([o.facts()[0].quote, o.facts()[0].from, o.facts()[0].confirmed], ['I worked from 9:00 to 13:00.', 'interview/1.1', true]);
  o.on.change(); o.on.writeNote('Reads in the evening'); o.on.keepChanged(); await calm();
  assert.deepEqual([o.facts().find((f) => f.what === 'Reads in the evening').quote, o.on.at.stage, o.on.at.kept, o.on.at.hushed], ['I read until 22:00.', 'done', 2, ['your health']]);
  assert.equal(JSON.stringify(o.facts()).includes('doctor'), false);
  o.on.on();
  assert.equal(o.on.at.question.id, '1.2');
});

test('left out means left out, and a change cannot bring in what is never noted', async () => {
  const o = await begin();
  await o.answer('I worked from 9:00 to 13:00. I had dinner and read until 22:00.');
  o.on.leaveNote(); o.on.change(); o.on.writeNote('My doctor says I should read more'); o.on.keepChanged(); await calm();
  assert.match(o.on.at.news, /health/);
  assert.equal(o.on.at.stage, 'notes');
  o.on.writeNote('  '); o.on.keepChanged();
  assert.match(o.on.at.news, /at least a word/);
  o.on.leaveNote(); await calm();
  assert.deepEqual([o.facts().length, o.on.at.stage, o.on.at.kept], [0, 'done', 0]);
});

test('the answer to the question back is added to the words', async () => {
  const o = await begin();
  await o.answer('I worked and then I read.');
  assert.equal(o.on.at.stage, 'back');
  o.on.writeBack('Work from 9:00 to 13:00.'); o.on.answerBack(); await calm();
  assert.equal(o.me.all('answer')[0].value.words, 'I worked and then I read.\nWork from 9:00 to 13:00.');
  assert.equal(o.on.at.notes.some((n) => n.what === 'Work from 9:00 to 13:00'), true);
});

test('an empty answer is not kept, a very long one fits, and quotation marks do not break it', async () => {
  const o = await begin();
  await o.answer('   ');
  assert.deepEqual([o.me.all('answer').length, o.on.at.stage], [0, 'answer']);
  assert.match(o.on.at.news, /few words/);
  await o.answer('"\n'.repeat(3000));
  assert.equal(o.me.all('answer').length, 1);
  assert.ok(JSON.stringify(o.me.all('answer')[0].value).length <= 6000);
});

test('the week: what the page of questions has asked is not asked again, and six of the eight count as looks back', async () => {
  const o = await begin();
  o.on.skip();
  assert.equal(o.on.at.stage, 'week');
  assert.equal(o.on.weekOpen().length, 8);
  o.on.pick('cook', 5); o.on.pick('reading', 0); o.on.keepWeek(); await calm();
  assert.equal(o.book.known.answers.find((a) => a.of === 'cook').answer, 5);
  assert.deepEqual(o.facts().map((f) => f.what), ['Read for pleasure on 0 of seven days']);
  assert.deepEqual(o.on.weekOpen().map((w) => w.id).includes('cook'), false);
  assert.equal(o.on.at.stage, 'done');
});

test('things started: four numbers, and they have to fit', async () => {
  const o = await begin();
  o.on.skip(); o.on.skip(); o.on.skip();
  assert.equal(o.on.at.stage, 'counts');
  for (const [id, v] of Object.entries({ started: '5', finished: '2', going: '2', dropped: '3' })) o.on.count(id, v);
  o.on.keepCounts();
  assert.equal(o.on.at.news, 'That makes 7 of 5. Which number should change?');
  o.on.count('dropped', 'x'); o.on.keepCounts();
  assert.match(o.on.at.news, /whole numbers/);
  o.on.count('dropped', '1'); o.on.keepCounts(); await calm();
  assert.equal(o.on.at.stage, 'done');
  assert.match(o.facts()[0].what, /Of 5 larger things .* 2 are finished, 2 still going, 1 dropped/);
});

test('the short path has eight questions, then one part at a time', async () => {
  const o = await begin();
  const seen = [];
  while (o.on.at) { seen.push(o.on.at.question.id); o.on.skip(); }
  assert.deepEqual(seen, ['1.1', '1.2', '2.1', '2.3', '3.3', '4.1', '7.1', '7.2']);
  o.on.choosePart(6);
  assert.equal(o.on.at.question.id, '6.1');
  o.on.choosePart(null); o.on.pickUp();
  assert.equal(o.on.at.question.id, '1.1');
});

test('an answer that is removed takes its notes along, also while the page is open on it', async () => {
  const o = await begin();
  await o.answer('I worked from 9:00 to 13:00. I had dinner and read until 22:00.');
  o.on.keepNote(); await calm();
  o.book.remove(o.book.said('1.1')); await calm();
  assert.deepEqual([o.me.all('answer').length, o.facts().length, o.on.at.stage, o.on.at.question.id], [0, 0, 'answer', '1.1']);
});

test('when the vault does not take an answer the words go back into the field, and nothing is asked in vain', async () => {
  const off = ['questions'], o = await begin([], off), words = 'I got up at seven and made coffee. From nine to one I catalogued maps. In the evening I planed two shelves.';
  await o.answer(words); await calm();
  assert.deepEqual([o.on.at.question.id, o.on.at.stage, o.on.at.text, o.me.all('answer').length], ['1.1', 'answer', words, 0]);
  off.length = 0;
  o.on.answer(); await calm();
  assert.equal(o.book.said('1.1').value.words, words, 'switched on again, one press is enough');
  assert.notEqual(o.on.at.stage, 'answer');
  o.me.remove('answer', 'interview/1.1'); await calm();
  assert.deepEqual([o.on.at.stage, o.on.at.text], ['answer', ''], 'whoever removes an answer finds nothing of it here');
});
