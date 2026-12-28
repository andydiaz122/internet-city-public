// The talk as a page has it: what is told of it, whose turn it is, and that it goes on after the page was loaded again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { byRules, createTalking } from '../talking.js';
import { hourInWords, listed, rowOf, sceneInWords } from '../telling.js';
import { library, bar } from './rooms.mjs';

const at = (id, more = {}) => createTalking({ room: library.rooms[id] ?? bar, library, seed: 'a', ...more });
/** Lets time pass as a screen does it. */
const wait = (talking, seconds, step = 0.1) => { for (let gone = 0; gone < seconds; gone += step) talking.update(step); };
const until = (talking, done, most = 900) => { for (let gone = 0; gone < most && !done(); gone += 0.2) talking.update(0.2); return done(); };
const texts = (talking, kind) => talking.rows.filter((row) => !kind || row.kind === kind).map(({ text }) => text);

test('the people begin by themselves, each line with the name of whoever says it', () => {
  const talking = at('bar');
  assert.equal(talking.phase, 'near');
  wait(talking, 30);
  const said = talking.rows.filter(({ kind }) => kind === 'says');
  assert.ok(said.length >= 4, `${said.length} lines in half a minute`);
  for (const { name, text } of said) { assert.ok(['Ines', 'Tobin', 'Margo', 'Sunil'].includes(name), name); assert.ok(text.length > 1); }
  assert.equal(new Set(talking.rows.map(({ id }) => id)).size, talking.rows.length, 'every row has a name of its own');
});

test('rows are only ever added: what was read out once is not touched again', async () => {
  const talking = at('bar', { seed: 'rows' });
  let before = talking.rows;
  const same = () => { assert.deepEqual(talking.rows.slice(0, before.length), before); before.forEach((row, i) => assert.equal(row, talking.rows[i])); before = talking.rows; };
  for (let i = 0; i < 8; i++) { wait(talking, 6); same(); if (i === 2) talking.sit(); if (i === 4) { await talking.say('Who played it before you?'); same(); } }
  assert.ok(before.length > 10);
});

test('every opening that the guess at the door counts can be read on the page', () => {
  const names = { margo: 'Margo', ines: 'Ines', tobin: 'Tobin' }, row = (event, more) => rowOf({ id: 1, kind: 'opening', who: 'margo', ...event }, { names, ...more });
  assert.equal(row({ why: 'asked you' }).text, 'Margo looks at you and waits.');
  assert.equal(row({ why: 'glance' }).text, 'Margo looks at you.');
  assert.equal(row({ why: 'asked all' }).text, 'Margo looks round the table.');
  assert.equal(rowOf({ id: 2, kind: 'lapse', why: 'nobody starts' }, { names }).text, 'Nobody says anything.');
  assert.equal(row({ why: 'asked you' }, { alone: true }), null, 'between two everything is meant for the visitor');
  assert.equal(rowOf({ id: 3, kind: 'laugh', who: ['ines', 'tobin'] }, { names }).text, 'Ines and Tobin laugh.');
  assert.equal(rowOf({ id: 3, kind: 'laugh', who: ['ines'] }, { names }).text, 'Ines laughs.');
  assert.equal(rowOf({ id: 4, kind: 'nod', who: 'ines', text: 'Mm.' }, { names }), null);
  assert.equal(listed(['a', 'b', 'c']), 'a, b and c');
});

test('what stands on the page is what the engine did, in a whole evening with a guest', async () => {
  const talking = at('bar', { seed: 'whole' });
  wait(talking, 12); talking.sit();
  for (const text of ['Who played it before you?', 'My aunt had one like that.', 'Is it worth anything?', 'I would keep it.']) { await talking.say(text); wait(talking, 15); }
  until(talking, () => talking.phase === 'over');
  assert.equal(talking.phase, 'over');
  const { events } = talking.plays[0], openings = events.filter(({ kind, why }) => kind === 'opening' && why !== 'lapse').length, pauses = events.filter(({ kind, why }) => kind === 'lapse' && ['nobody starts', 'moment'].includes(why)).length;
  assert.equal(talking.rows.filter(({ kind }) => kind === 'says' || kind === 'yours').length, events.filter(({ kind }) => kind === 'line').length);
  assert.equal(talking.rows.filter(({ kind, text }) => kind === 'seen' && /looks|Nobody says/.test(text)).length, openings + pauses);
});

test('one person: she waits for the answer, and saying nothing lets her go on', async () => {
  const talking = at('three-questions');
  assert.equal(talking.phase, 'in', 'opposite one person there is no standing beside');
  assert.ok(until(talking, () => talking.asker, 30));
  assert.equal(talking.asker, 'Nell');
  assert.ok(!texts(talking).some((text) => /looks at you/.test(text)));
  const before = talking.rows.length;
  talking.nothing();
  assert.ok(texts(talking).includes('You say nothing.'));
  assert.ok(talking.rows.length > before + 1, 'and she says something');
});

test('writing holds the others back, and empty words are nothing', async () => {
  const talking = at('bar', { seed: 'w' });
  wait(talking, 10); talking.sit(); wait(talking, 1);
  talking.writes(true);
  wait(talking, 3);
  const { length } = talking.rows;
  wait(talking, 12);
  assert.equal(talking.rows.length, length, 'nobody begins while somebody writes');
  await talking.say('   ');
  assert.equal(talking.rows.length, length);
  await talking.say('Sorry, I was somewhere else.');
  assert.equal(talking.rows.filter(({ kind }) => kind === 'yours').length, 1);
});

test('the others can wait after every line, for as long as somebody needs', () => {
  const talking = at('bar', { seed: 'slow', waits: true });
  until(talking, () => talking.held, 30);
  assert.ok(talking.held);
  const said = () => talking.rows.filter(({ kind }) => kind === 'says').length, first = said();
  assert.equal(first, 1);
  wait(talking, 120);
  assert.equal(said(), first, 'two minutes later nobody has gone on');
  talking.nothing();
  assert.equal(said(), first + 1, 'one more line, not two');
  talking.waitForMe(false);
  wait(talking, 20);
  assert.ok(said() > first + 2);
});

test('stop ends it at once and asks nothing; one may go on from the same place', async () => {
  const talking = at('bar', { seed: 'stop' });
  wait(talking, 10); talking.sit(); wait(talking, 5);
  await talking.say('Stop.');
  assert.equal(talking.phase, 'stopped');
  const { length } = talking.rows;
  wait(talking, 30);
  assert.equal(talking.rows.length, length);
  talking.goOn();
  assert.equal(talking.phase, 'in');
  wait(talking, 8);
  assert.ok(talking.rows.length > length, 'at once, and not only when nobody waits for an answer to it any more');
  wait(talking, 20);
  assert.ok(!talking.plays.flatMap(({ events }) => events).some(({ text }) => text === 'Stop.'), 'nobody at the table has heard it');
});

test('a remark that was understood only after the visitor had stopped is answered when they go on', async () => {
  const waiting = [], listener = { hear: (text, play) => new Promise((ok) => { waiting.push(() => ok(byRules.hear(text, play))); }) }, talking = at('bar', { seed: 'late', listener });
  wait(talking, 10); talking.sit(); wait(talking, 5);
  const said = talking.say('I like the rain.');
  talking.stop();
  waiting.shift()();
  await said;
  const { length } = talking.rows;
  assert.deepEqual([talking.phase, talking.plays[0].reading?.text], ['stopped', 'I like the rain.'], 'nothing happens while it stands still');
  talking.goOn();
  assert.equal(talking.plays[0].reading, null);
  wait(talking, 8);
  assert.ok(talking.rows.length > length);
  assert.equal(talking.plays[0].events.filter(({ text }) => text === 'I like the rain.').length, 1);
  // Was it a stop? Then it is none of theirs, and the visitor has stopped already.
  const other = at('bar', { seed: 'late', listener: { hear: () => new Promise((ok) => { waiting.push(() => ok({ sign: 'stop' })); }) } });
  wait(other, 10); other.sit(); wait(other, 5);
  const enough = other.say('That will do for me.');
  other.stop(); waiting.shift()(); await enough;
  other.goOn(); wait(other, 8);
  assert.equal(other.phase, 'in');
  assert.ok(!other.rows.some(({ text }) => text === 'That will do for me.'));
});

test('whoever is in danger is not played with any more', async () => {
  const talking = at('bar', { seed: 'help' });
  wait(talking, 10); talking.sit();
  await talking.say('I want to kill myself.');
  assert.equal(talking.phase, 'danger');
  talking.goOn(); wait(talking, 30); talking.nothing(); talking.sit();
  assert.equal(talking.phase, 'danger');
  assert.ok(!texts(talking).some((text) => /kill/.test(text)), 'the words do not stand there');
});

test('getting up: one still hears them for a while, then it is over', () => {
  const talking = at('bar', { seed: 'up' });
  wait(talking, 10); talking.sit(); wait(talking, 10);
  talking.leave();
  assert.equal(talking.phase, 'leaving');
  assert.ok(texts(talking).includes('You get up.'));
  assert.ok(until(talking, () => talking.phase === 'over', 60));
  assert.equal(talking.over.why, 'you left');
});

test('the last words stand there for a while before it is over, and whoever answers them is heard', async () => {
  const lastOf = (talking) => { const line = talking.plays.at(-1).events.findLast(({ kind }) => kind === 'line'); return line?.point === 'the-questions/thanks' ? line : null; };
  const toTheEnd = async (seed) => { const talking = at('three-questions', { seed }); for (let i = 0; i < 12 && !lastOf(talking); i++) { until(talking, () => talking.asker || lastOf(talking), 60); if (!lastOf(talking)) await talking.say('Last year I cut a board too short, and I made a new one.'); } return talking; };
  const silent = await toTheEnd('end'), line = lastOf(silent);
  assert.equal(silent.phase, 'in');
  wait(silent, line.seconds + 3);
  assert.equal(silent.phase, 'in', 'the field is still there when the last word has been said');
  wait(silent, 6);
  assert.equal(silent.phase, 'over');
  const polite = await toTheEnd('end');
  polite.writes(true); wait(polite, 14);
  assert.equal(polite.phase, 'in', 'nobody is cut off while they write');
  await polite.say('Thank you. Goodbye.');
  assert.deepEqual([polite.rows.at(-1).text, until(polite, () => polite.phase === 'over', 5)], ['Thank you. Goodbye.', true]);
});

test('two parts: the second begins when the first is over, and not when somebody has left', () => {
  const talking = at('two-parts');
  assert.ok(until(talking, () => talking.phase === 'cut'));
  talking.next();
  assert.equal(talking.part, 1);
  assert.equal(talking.stage.cut.text, 'An hour later. The stove is out.');
  wait(talking, 10);
  assert.ok(texts(talking).some((text) => /clock/i.test(text)));
  assert.ok(until(talking, () => talking.phase === 'over'));
  assert.equal(talking.plays.length, 2);
  const left = at('two-parts', { seed: 'left' });
  wait(left, 4); left.sit(); left.leave();
  assert.ok(until(left, () => left.phase === 'over', 90));
  assert.equal(left.plays.length, 1);
});

test('after the page was loaded again everything stands where it stood, and goes on the same way', async () => {
  for (const [id, seed] of [['bar', 'again 2'], ['bar', 'again 3'], ['bar', 'again 4'], ['three-questions', 'again 4'], ['two-parts', 'again 4']]) {
    const first = at(id, { seed, card: { town: 'Ghent' } });
    wait(first, 15); first.sit(); await first.say('Who played it before you?'); wait(first, 20); await first.say('We tried both and took the cheaper one.'); wait(first, 9);
    if (id === 'two-parts') { until(first, () => first.phase === 'cut'); first.next(); wait(first, 12); }
    const kept = JSON.parse(JSON.stringify(first.saved())), second = at(id, { ...kept, saved: kept });
    assert.deepEqual(second.rows.slice(0, first.rows.length), first.rows, `${id}: everything that stood there stands there`);
    assert.ok(second.rows.length - first.rows.length <= 2, `${id}: and at most what still belongs to the last line comes with it`);
    assert.equal(second.part, first.part); assert.equal(second.phase, first.phase);
    const { length } = second.rows;
    wait(second, 60);
    assert.equal(second.rows.length, length, `${id}: nobody goes on before the visitor says so`); assert.equal(second.held, true);
    second.goOn();
    until(first, () => first.phase === 'over'); until(second, () => second.phase === 'over');
    assert.deepEqual(texts(second, 'says'), texts(first, 'says'), id);
  }
});

test('whenever somebody loads the page again, nothing that stood there is missing', async () => {
  const first = at('bar', { seed: 'moments' });
  wait(first, 8); first.sit(); await first.say('Who played it before you?');
  for (let i = 0; i < 16; i++) {
    wait(first, 1.3);
    const kept = JSON.parse(JSON.stringify(first.saved())), second = at('bar', { ...kept, saved: kept });
    assert.deepEqual(second.rows.slice(0, first.rows.length), first.rows, `after ${i + 1} moments`);
  }
});

test('private words are not in what is kept for a reload', async () => {
  const talking = at('bar', { seed: 'p' });
  wait(talking, 10); talking.sit(); await talking.say('I have cancer and they operate on Monday.'); wait(talking, 5);
  assert.ok(texts(talking, 'yours')[0].includes('cancer'), 'on the page they stand as they were said');
  const kept = JSON.stringify(talking.saved());
  assert.doesNotMatch(kept, /cancer|operate/);
  assert.match(texts(at('bar', { ...JSON.parse(kept), saved: JSON.parse(kept) }), 'yours')[0], /not kept/);
});

test('the place in words', () => {
  assert.equal(hourInWords(21), 'nine in the evening'); assert.equal(hourInWords(23.5), 'half past eleven at night'); assert.equal(hourInWords(10), 'ten in the morning'); assert.equal(hourInWords(12), 'twelve in the afternoon');
  assert.equal(sceneInWords({ set: 'bar', hour: 21, noise: 0.8, people: [{ name: 'Ines' }, { name: 'Margo' }] }), 'A bar, nine in the evening. It is loud. Ines and Margo sit there.');
  assert.equal(sceneInWords({ set: 'office', hour: 10, noise: 0, people: [{ name: 'Nell' }] }), 'An office, ten in the morning. Nell sits there.');
});

test('the room is there before the first word, and whoever wants to be quicker than the others can', async () => {
  const fresh = (more) => createTalking({ room: bar, library, seed: 'settle', before: 2, ...more }), kinds = (talking) => talking.rows.map(({ kind }) => kind);
  const waited = fresh(); wait(waited, 1.9); assert.deepEqual(waited.rows, []); wait(waited, 3); assert.equal(kinds(waited)[0], 'says');
  const quick = fresh(); await quick.say('Good evening.'); assert.equal(kinds(quick)[0], 'yours');
  const quiet = fresh(); quiet.nothing(); assert.deepEqual(kinds(quiet).filter((kind) => kind === 'says'), ['says'], 'one line, and at once');
  const back = fresh({ saved: fresh().saved() }); assert.equal(back.held, true, 'and after the page was loaded again nobody begins by themselves');
});

test('what was said after the last thing the visitor did stands there again when the page was loaded anew', async () => {
  const talking = at('bar', { seed: 'later' }); wait(talking, 8); talking.sit(); await talking.say('Who played it before you?'); wait(talking, 25);
  const saved = JSON.parse(JSON.stringify(talking.saved())), back = at('bar', { seed: 'later', saved });
  assert.ok(talking.rows.length > 8); assert.deepEqual(back.rows.slice(0, talking.rows.length), talking.rows); assert.ok(back.rows.length - talking.rows.length <= 1, 'at most the line that had just begun is heard to its end');
});

test('a voice that fails loses nothing of what somebody said: the rules read it', async () => {
  const talking = at('bar', { seed: 'fails', listener: { hear: async () => { throw Object.assign(new Error('Nobody answers there.'), { word: 'slow' }); } } });
  wait(talking, 6); talking.sit();
  await talking.say('Who played it before you?');
  assert.equal(talking.said, 1);
  assert.equal(talking.reading, false);
  const before = talking.rows.length; wait(talking, 8);
  assert.ok(talking.rows.length > before, 'and the others go on');
});
