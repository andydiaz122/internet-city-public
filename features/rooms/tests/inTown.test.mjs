// The round table in the town knows what the pages know: the question of the mirror, and that a day has passed. Without a picture, in the bar of barTown.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { library } from '../../../sim/content/library.js';
import { again } from '../../../sim/episode.js';
import { looseMe } from '../../../src/app/me/loose.js';
import { blockOf } from '../../../sim/self/mirror.js';
import { questionOf } from '../../../sim/self/questions.js';
import { VISITOR } from '../../../sim/table.js';
import { WRITTEN } from '../shelf.js';
import { bar } from './barTown.mjs';
import { aKey } from './rooms.mjs';

const DAY = 864e5, REMARKS = ['I like how this place sounds.', 'We had one like that at home. My mother sold it.', 'What does the hotel want with it?', 'I think you should keep it.'];
const OTHER = 'asks-on-when-told-something-personal'; // the bar has no small moment for this one by itself
const breathe = () => new Promise((ok) => { setTimeout(ok, 5); });
const questions = (me) => me.all('question')[0].value;
async function evening({ me, seed, remarks = REMARKS, looks = 0 }) { // looks: seconds before they say anything
  const it = await bar({ me, seed });
  await breathe();
  it.comesIn(); it.sitsDown(); it.run(looks);
  for (const text of remarks) { it.says(text); it.run(14); }
  it.getsUp(); await breathe();
  return it;
}
async function asked(id) {
  const me = await looseMe(), at = Date.now() - 1000;
  me.put('question', { ...blockOf({ question: id, own: null, at, number: 1 }), until: null }, { source: 'practice', id: 'block-1', at });
  return me;
}

test('while a question of the mirror is open the town plays its small moments, keeps the evening, and finds the way back into it', async () => {
  const me = await asked(OTHER);
  const it = await evening({ me, seed: 'mirror-1' }), kept = it.evenings();
  assert.equal(kept.length, 1, 'the evening is kept');
  const { value, id } = kept[0], plain = await evening({ me: await looseMe(), seed: 'mirror-1' });
  assert.notEqual(value.content, plain.evenings()[0].value.content, 'the room was played with the question in it');
  assert.ok(value.sheet, 'it has a sheet');
  it.press(); it.follow('Go on');
  assert.doesNotMatch(it.card().text, /rewritten/);
  it.follow('Say it now'); await breathe(); await breathe();
  it.run(1); it.says('My mother sold it, and I was angry.'); it.run(10); it.getsUp(); await breathe();
  const second = it.evenings().find((one) => one.id !== id);
  assert.equal(second?.value.from.episode, id, 'the second try hangs on the first');
  assert.equal(second.value.content, value.content, 'and was played in the same room');
});

test('an evening that is taken out on its sheet in the town is counted by the mirror', async () => {
  const me = await asked('takes-back-when-doubted'), it = await evening({ me, seed: 'mirror-2' });
  it.press(); it.follow('Go on'); it.follow('Take this evening out of the vault'); it.follow('Take it out');
  assert.equal(it.evenings().length, 0); assert.equal(questions(me).thrown ?? questions(me).threwAway, 1);
});

test('whoever has switched on a language model gets its line at the table; what is nobody’s business is put to nobody', async () => {
  const asked = [], model = (question) => { asked.push(question.user); return `SAID: -\n${question.user.match(/WHO ANSWERS\n([A-Z]+)/)[1]}: You can hear it on the skylight, look.`; };
  const it = await bar({ seed: 'model', model }), reads = () => it.evening.talk.play.reading;
  const understood = async () => { for (let i = 0; i < 400 && reads(); i++) await breathe(); };
  it.comesIn(); it.sitsDown(); it.run(12);
  for (const text of ['I was in rehab last year.', 'Eleven weeks.', 'I have not told my mother.']) {
    it.says(text);
    assert.equal(reads()?.text, text, 'they have heard it, and nobody else begins');
    await understood(); it.run(12);
  }
  assert.deepEqual(asked, [], 'nothing of it has left the table');
  // Only what plainly begins something else is put to somebody again.
  it.says('How much do they pay for the piano?'); await understood(); it.run(12);
  assert.ok(asked.length > 0 && asked[0].includes('How much do they pay for the piano?') && asked.every((text) => !/rehab|Eleven weeks|my mother/.test(text)));
  const events = it.evening.talk.play.events, answer = events.find(({ text }) => text === 'You can hear it on the skylight, look.');
  assert.equal(answer?.from, 'voice');
  assert.deepEqual(events.filter(({ who, kind }) => who === VISITOR && kind === 'line').map(({ text }) => text).at(-1), 'How much do they pay for the piano?');
  const { length } = asked;
  it.says('Please stop.'); assert.equal(it.evening.stopped, true); await breathe(); assert.equal(asked.length, length);
  // Without one the rules read alone, at once.
  const plain = await bar({ seed: 'model' });
  assert.equal(plain.city.uses.hears(), null);
  plain.comesIn(); plain.sitsDown(); plain.run(12); plain.says('I like the rain.');
  assert.equal(plain.evening.talk.play.reading, null);
});

const dayOf = (days) => new Date(Date.now() + days * DAY).toLocaleDateString('sv');
/** Somebody who has practised for a day that is so many days away. @returns their vault, and what stands beside that evening by now */
async function practised(days, more = {}) {
  const me = await looseMe(), first = await evening({ me, seed: 'day-1' }), { id, value } = first.evenings()[0];
  me.put('episode', { ...value, ...more, wrote: { ...value.wrote, take: { when: 'they ask why I left', say: 'The shop closed.', day: dayOf(days) } } }, { source: 'practice', id, at: Date.now() - 2 * DAY });
  return { me, wrote: () => me.all('episode').find((one) => one.id === id).value.wrote };
}
const ASKS = /you had something on|how was the interview|get on with the interview|you've got something coming/i, times = (it) => it.said.filter(({ text }) => ASKS.test(text)).length, FIRST_WORDS = /what did they say first|what were the first words/i;

test('the day after, somebody at the table asks how it was. What the visitor tells of the first words is kept as heard, and nobody asks a second time', async () => {
  const answer = 'They said I could sit where I like.', remarks = ['It went well, I think.', 'Yes, I said it.', answer, ...REMARKS];
  let whole = null;
  for (let n = 2; n < 14 && !whole; n++) {
    const { me, wrote } = await practised(-1), it = await evening({ me, seed: `day-${n}`, remarks }), lines = it.evening.talk.play.events.filter(({ kind }) => kind === 'line'), at = lines.findIndex(({ text }) => FIRST_WORDS.test(text));
    assert.equal(times(it), 1, `${n}: they ask whenever that day is near`); assert.equal(wrote().asked.after, true);
    if (at < 0) assert.equal(wrote().heard, undefined, 'as long as nobody has asked for the words nothing is kept as heard');
    else if (lines.slice(at).find(({ who }) => who === VISITOR)?.text === answer) whole = { me, wrote, it };
  }
  assert.ok(whole, 'on one of a dozen evenings they get as far as the first words'); assert.equal(whole.wrote().heard, answer);
  const { value } = whole.it.evenings().find((one) => one.value.vary.includes('something-was-on'));
  assert.ok(ASKS.test(JSON.stringify(again(value, library).events.map(({ text }) => text))), 'played again it is the same evening: they ask there as well');
  const later = await evening({ me: whole.me, seed: 'day-30' });
  assert.deepEqual([times(later), later.evening.tonight.vary.includes('something-was-on')], [0, false]);
});

test('before that day they ask whether it is soon, and after it once more', async () => {
  const { me, wrote } = await practised(1), it = await evening({ me, seed: 'ahead-1', remarks: ['Tomorrow at ten.', 'I do not know how to begin.'] });
  assert.equal(times(it), 1); assert.deepEqual([wrote().asked, wrote().heard], [{ ahead: true }, undefined]);
  assert.equal(times(await evening({ me, seed: 'ahead-2' })), 0, 'once');
  const [entry] = me.all('episode').filter(({ value }) => value.wrote.take);
  me.put('episode', { ...entry.value, wrote: { ...entry.value.wrote, take: { ...entry.value.wrote.take, day: dayOf(-1) } } }, { source: 'practice', id: entry.id, at: entry.at });
  assert.equal(times(await evening({ me, seed: 'ahead-3' })), 1); assert.deepEqual(wrote().asked, { ahead: true, after: true });
});

test('they call it by the name that its room gives it, and what stood on the card is not kept', async () => {
  const { me } = await practised(-1, { room: 'one-key' });
  me.put('note', { room: { ...aKey, id: 'one-key', called: 'the interview' }, webs: [], lives: [] }, { source: 'you', id: `${WRITTEN}one-key` });
  const it = await evening({ me, seed: 'called-1' }), said = it.said.find(({ text }) => ASKS.test(text))?.text;
  assert.match(said, /the interview/); assert.doesNotMatch(JSON.stringify(it.evenings().find(({ value }) => value.vary.includes('something-was-on'))), /interview/);
});

test('what the visitor tells them about something private is not kept as heard, and nobody asks again', async () => {
  for (const others of [[], ['What does the hotel want with it?', 'I think you should keep it.']]) {
    const { me, wrote } = await practised(-1), seen = [];
    for (let n = 2; n < 6; n++) seen.push(times(await evening({ me, seed: `look-${n}`, remarks: ['I have cancer.', ...others] })));
    assert.doesNotMatch(JSON.stringify([...me.all('episode'), ...me.all('note')]), /cancer/, `with ${others.length} other remarks`);
    assert.deepEqual([seen, wrote().asked, wrote().heard], [[1, 0, 0, 0], { after: true }, ''], `with ${others.length} other remarks`);
  }
});

test('whoever says that they would rather not is left alone, and whoever only looks in is asked the next time', async () => {
  const { me, wrote } = await practised(-1), short = await bar({ me, seed: 'in-1' });
  await breathe(); short.comesIn(); short.goesOut();
  assert.equal(wrote().asked, undefined, 'nobody has asked anybody who only stood at the door');
  const it = await evening({ me, seed: 'in-2', looks: 9, remarks: ['I would rather not talk about it.', ...REMARKS] });
  assert.equal(times(it), 1); assert.ok(it.said.every(({ text }) => !FIRST_WORDS.test(text)), 'and nobody comes back to it'); assert.deepEqual([wrote().asked, wrote().heard], [{ after: true }, '']);
});
