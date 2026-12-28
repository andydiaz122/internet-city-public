// A play in real time: a page asks many times a second what has happened since.
import test from 'node:test';
import assert from 'node:assert/strict';
import { before, createPlay } from '../../sim/play.js';
import { carryOf, replay } from '../../sim/talk.js';
import { readByRules } from '../../sim/read.js';
import { library as town } from '../../sim/content/library.js';
import { alone, bank, both, learnedScene, theKey, theQuestions } from './smallRoom.mjs';

const piano = town.webs['the-old-piano'];
const bar = (seed, more = {}) => ({ webs: [piano], lives: Object.values(piano.cast).map(({ life }) => town.lives[life]), common: town.common, moments: bank, seed, ...more });
const lines = (events) => events.filter((event) => event.kind === 'line');
const run = (play, seconds, tick = 0.1) => { const news = []; for (let t = 0; t < seconds - 1e-9; t += tick) news.push(...play.advance(tick)); return news; };
const says = (play, text) => play.say(readByRules(text, learnedScene(play.talk)).move);

test('events come when their time has come, in order, whatever the size of the steps', () => {
  const fine = createPlay(bar('t')); run(fine, 60, 0.05);
  assert.ok(lines(fine.events).length > 10);
  // A page that nobody looks at gets its next picture after a second, or after ten.
  for (const tick of [0.5, 1.5, 10]) {
    const rough = createPlay(bar('t')); run(rough, 60, tick);
    assert.ok(rough.events.length >= fine.events.length - 1, `with steps of ${tick} seconds`);
    assert.deepEqual(rough.events.map((event) => event.id), fine.events.slice(0, rough.events.length).map((event) => event.id));
  }
  fine.events.slice(1).forEach((event, i) => assert.ok(event.at >= fine.events[i].at - 1e-9));
  for (const event of fine.events) assert.ok(event.at <= fine.clock + 1e-9);
});

test('people begin a little before the other one has finished, and only a little', () => {
  const gaps = Array.from({ length: 30 }, (_, i) => { const play = createPlay(bar(`g${i}`)); run(play, 80, 0.2); return lines(play.events).slice(1).map((event) => event.gap).filter((gap) => gap !== undefined); }).flat();
  assert.ok(gaps.some((gap) => gap < -0.2) && gaps.every((gap) => gap >= -1 && gap <= 1.5));
});

test('a remark that comes before a planned line comes instead of it', () => {
  const play = createPlay(bar('c'));
  play.does('sits-down');
  run(play, 12);
  const before = play.events.length;
  play.advance(0.05);
  says(play, 'You should keep it.');
  const mine = play.events.findIndex((event) => event.who === 'you' && event.kind === 'line');
  assert.ok(mine >= before);
  const { events } = replay(bar('c'), play.record().inputs);
  assert.deepEqual(lines(events).slice(0, lines(play.events).length).map((event) => event.id), lines(play.events).map((event) => event.id));
});

test('nobody has begun before it is their time, so that the visitor can always get in first', () => {
  for (let i = 0; i < 12; i++) {
    const play = createPlay(bar(`p${i}`));
    for (let t = 0; t < 700; t++) {
      if (t % 200 === 150) play.breath(true);
      if (t % 200 === 190) play.breath(false);
      play.advance(0.1);
      assert.equal(play.talk.last?.text, lines(play.events).at(-1)?.text, `evening ${i} at ${play.clock.toFixed(1)}`);
    }
  }
});

test('nobody begins before half of the last words are said, even after a very short line', () => {
  for (let i = 0; i < 30; i++) {
    const play = createPlay(bar(`s${i}`));
    run(play, 90, 0.25);
    const spoken = play.events.filter(({ kind }) => ['line', 'reaction'].includes(kind)).sort((a, b) => a.turn - b.turn);
    spoken.slice(1).forEach((event, n) => assert.ok(event.at >= spoken[n].at + spoken[n].seconds / 2 - 1e-9, `${spoken[n].text} | ${event.text}`));
  }
});

test('the words of the visitor stand there at once and once, and nobody else begins until they are understood', () => {
  for (let i = 0; i < 20; i++) {
    const play = createPlay(bar(`b${i}`));
    play.does('sits-down');
    run(play, 10 + i);
    const [mine, ...rest] = play.begins('  It has a nice   sound. ');
    assert.deepEqual([mine.kind, mine.who, mine.text, mine.at, rest.length], ['line', 'you', 'It has a nice sound.', play.clock, 0]);
    assert.deepEqual(play.reading, { at: play.clock, text: 'It has a nice sound.' });
    assert.deepEqual(play.begins('And another thing.'), [], 'one after the other');
    assert.deepEqual(run(play, 3).filter(({ kind }) => kind === 'line'), []);
    const news = says(play, 'It has a nice sound.');
    assert.equal(play.reading, null);
    assert.deepEqual([...news, ...run(play, 8)].filter(({ who, kind }) => kind === 'line' && who === 'you'), [], 'it is not shown a second time');
    assert.deepEqual(lines(play.events).filter(({ who }) => who === 'you').map(({ id, at }) => [id, at]), [[mine.id, mine.at]]);
    assert.ok(lines(play.events).at(-1).at > mine.at, 'and the talk goes on');
  }
  const play = createPlay(bar('b'));
  assert.deepEqual([play.begins(''), play.begins('...'), play.reading], [[], [], null], 'nothing was said');
});

test('when nobody can tell in time what was meant, the rules\' own reading counts, and a late one is dropped', () => {
  const play = createPlay(alone(theKey, { seed: 'late' }));
  run(play, 4);
  play.begins('Could I have a key?');
  run(play, 13);
  assert.equal(play.reading, null);
  assert.equal(play.events.find(({ who }) => who === 'you').key, 'you:the-key/a-key');
  const { count } = play.talk;
  assert.deepEqual(play.say({ act: 'joke', text: 'Could I have a key?' }), [], 'too late');
  assert.equal(play.talk.count, count);
  play.begins('I could open on Sundays.');
  assert.deepEqual(play.say({ act: 'joke', text: 'Something else.' }), [], 'a reading of other words');
  assert.ok(play.reading);
  says(play, 'I could open on Sundays.');
  assert.equal(play.reading, null);
  assert.equal(play.talk.minds.nell.rung, 1);
});

test('what was meant for nobody there is heard by nobody, is in no record, and nobody waits for it', () => {
  const play = createPlay(bar('nobody'));
  play.does('sits-down');
  run(play, 12);
  const { length } = play.record().lines;
  play.begins('That is enough for tonight.');
  play.unsays();
  assert.equal(play.reading, null);
  assert.deepEqual(play.record().lines.slice(length), []);
  assert.ok(lines(run(play, 6)).length > 0, 'they go on');
  assert.ok(!play.events.some(({ who, kind }) => who === 'you' && kind === 'line'));
  play.unsays();
  play.begins('That is enough for tonight.');
  says(play, 'That is enough for tonight.');
  assert.equal(lines(play.events).filter(({ who }) => who === 'you').length, 1, 'and the same words may be said to them later');
});

test('whoever goes while their words are being read has still said them', () => {
  const play = createPlay(bar('goes'));
  play.does('sits-down');
  run(play, 12);
  play.begins('I think you should keep it.');
  run(play, 1);
  play.does('leaves');
  const mine = play.events.filter(({ who }) => who === 'you');
  assert.deepEqual(mine.map(({ kind, what }) => what ?? kind), ['sits-down', 'line', 'leaves']);
  assert.equal(mine[1].key, 'you:the-old-piano/keep-it');
});

test('an answer that was made for a private remark is not kept with it', () => {
  const play = createPlay(alone(theKey, { seed: 'z' }));
  run(play, 3);
  play.say({ act: 'tell', to: 'nell', text: 'Seven weeks on the ward, that was my spring.', on: 'health' }, { reply: { who: 'nell', text: 'Seven weeks is long.' } });
  run(play, 6);
  assert.doesNotMatch(JSON.stringify(play.record()), /weeks/);
});

test('nobody begins while the visitor is typing, but not for ever', () => {
  const play = createPlay(bar('h'));
  play.does('sits-down');
  run(play, 10);
  play.breath(true);
  run(play, 6);
  const held = play.events.length;
  run(play, 12);
  assert.equal(play.events.length, held, 'the table waits');
  run(play, 20);
  assert.ok(play.events.length > held, 'after a while it goes on');
});

test('a voice that is slower than planned is not talked over', () => {
  const play = createPlay(bar('v'));
  run(play, 6);
  const { clock } = play;
  play.voice(true);
  run(play, 15);
  assert.equal(lines(play.events).filter((event) => event.at > clock + 6).length, 0);
  play.voice(false);
  run(play, 10);
  assert.ok(lines(play.events).some((event) => event.at > clock + 10));
});

test('a question waits for the visitor, and "nothing" is an answer that can be given at once', () => {
  const play = createPlay(alone(theQuestions));
  run(play, 4);
  assert.equal(play.waiting.why, 'asked');
  const news = play.passes();
  assert.ok(news.some((event) => event.kind === 'silence') || play.events.some((event) => event.kind === 'silence'));
  run(play, 8);
  assert.ok(lines(play.events).length > 1);
});

test('the record holds the whole play, and nothing private', () => {
  const play = createPlay(alone(theKey, { seed: 'p' }));
  run(play, 3); says(play, 'I have diabetes, so I need the key to get to my insulin.');
  run(play, 6); says(play, 'Could I have a key?');
  run(play, 6);
  const record = JSON.parse(JSON.stringify(play.record()));
  assert.doesNotMatch(JSON.stringify(record), /diabetes|insulin/);
  assert.match(JSON.stringify(record), /Could I have a key/);
  const again = replay(alone(theKey, { seed: record.seed, mode: record.mode }), record.inputs);
  assert.deepEqual(lines(again.events).filter((event) => event.who !== 'you').map((event) => event.text), lines(play.events).filter((event) => event.who !== 'you').map((event) => event.text));
});

test('the record leaves out whatever the talk itself takes as private', () => {
  const play = createPlay(alone(theKey, { seed: 'q' }));
  run(play, 3); play.say({ act: 'tell', to: 'nell', text: 'Seven weeks on the ward, that was my spring.', on: 'health' });
  run(play, 6);
  assert.equal(play.events.find((event) => event.who === 'you').private, true);
  assert.doesNotMatch(JSON.stringify(play.record()), /ward|spring/);
});

test('what follows a private remark is private too, until the visitor speaks of something else', () => {
  const play = createPlay(alone(theKey, { seed: 'r' }));
  const kept = () => play.record().lines.filter((line) => line.who === 'you').map((line) => line.text);
  run(play, 3); says(play, 'They found a tumour.');
  run(play, 6); says(play, 'Stage two, and Monday is the day.');
  run(play, 6); says(play, 'I have not told my mother.');
  run(play, 6); says(play, 'Could I have a key?');
  run(play, 6);
  assert.deepEqual(kept(), [undefined, undefined, undefined, 'Could I have a key?']);
  for (const text of ['The bench is made of oak.', 'The lamp came from a ship.', 'The clock is slow.', 'The shelf is new.']) { says(play, text); run(play, 8); }
  assert.equal(kept().at(-1), 'The shelf is new.', 'not for ever');
  says(play, 'They found a tumour.'); run(play, 6); says(play, 'I would pay for the alarm.');
  assert.deepEqual(kept().slice(-2), [undefined, 'I would pay for the alarm.'], 'what the scene has foreseen is something else, and stays');
  const again = replay(alone(theKey, { seed: 'r' }), JSON.parse(JSON.stringify(play.record().inputs)));
  assert.deepEqual(again.events.filter((event) => event.who === 'you').map((event) => !!event.private), lines(play.events).filter((event) => event.who === 'you').map((event) => !!event.private));
});

test('a cut in the evening does not make public what was private', () => {
  const first = createPlay(alone(theKey, { seed: 'cut' }));
  run(first, 3); says(first, 'They found a tumour.');
  const second = createPlay({ ...alone(theKey, { seed: 'cut' }), carry: carryOf(first.talk) });
  run(second, 3); says(second, 'Stage two, and Monday is the day.');
  assert.doesNotMatch(JSON.stringify(second.record()), /Stage|Monday/);
});

test('the record holds who said what, and whoever wants to may keep their own words', () => {
  const play = createPlay(alone(theKey, { seed: 's' }));
  run(play, 3); says(play, 'I have diabetes.');
  run(play, 6);
  const { lines: written } = play.record();
  assert.deepEqual(written.map((line) => line.id), play.events.filter((event) => ['line', 'reaction'].includes(event.kind)).map((event) => event.id));
  assert.equal(written.find((line) => line.who === 'nell').text, 'You wanted to see me.');
  assert.deepEqual(Object.keys(written.find((line) => line.who === 'you')).sort(), ['at', 'id', 'private', 'to', 'who']);
  assert.match(JSON.stringify(play.record({ words: true })), /diabetes/);
  assert.doesNotMatch(JSON.stringify(play.record()), /diabetes/, 'only for that one time');
});

test('a line that names something from the card is kept without it, and the play can still be run again', () => {
  const web = { ...theKey, points: [...theKey.points, { id: 'the-question', who: 'owner', to: 'you', act: 'ask', asks: true, own: ['well'], minded: 1, says: ['{dread}'] }, { id: 'from', who: 'owner', to: 'you', re: ['@any'], pull: 9, says: ['Is that how they do it in {town}?', 'Is that so?'] }] };
  const opening = (slots) => alone(web, { seed: 'card', slots });
  const play = createPlay(opening({ dread: 'Why did it end?', town: 'Porto' }));
  run(play, 12); says(play, 'It ended.'); run(play, 8);
  assert.ok(lines(play.events).some((event) => event.text === 'Why did it end?'));
  const record = JSON.parse(JSON.stringify(play.record()));
  assert.doesNotMatch(JSON.stringify(record), /Why did it end|Porto/);
  assert.ok(record.lines.some((line) => line.text === '{dread}'));
  assert.deepEqual(record.card, ['dread', 'town']);
  const waitsAfter = (dread) => { const one = createPlay(opening({ dread })); let line; for (let i = 0; i < 40 && line?.text !== dread; i++) line = one.advance(1).findLast(({ kind }) => kind === 'line') ?? line; return line?.asks; };
  assert.deepEqual([waitsAfter('Why did it end?'), waitsAfter('I never wanted you here.')], [true, false], 'a sentence that asks nothing waits for no answer');
  assert.match(JSON.stringify(play.record({ words: true }).lines), /Why did it end/);
  assert.deepEqual(record.blank, { dread: '… … … …?', town: '…' });
  const again = replay(opening(record.blank), record.inputs);
  assert.deepEqual(lines(again.events).map(({ point, at, asks }) => [point, at, asks]), lines(play.events).map(({ point, at, asks }) => [point, at, asks]));
});

test('a line from the card stays out of the record too when somebody is asked to say it again', () => {
  const web = { ...theKey, points: [...theKey.points, { id: 'the-question', who: 'owner', to: 'you', act: 'ask', asks: true, own: ['well'], minded: 1, says: ['{dread}'] }] };
  const play = createPlay(alone(web, { seed: 'card', slots: { dread: 'Why did it end?' } }));
  run(play, 12);
  for (let times = 0; times < 2; times++) { says(play, 'Pardon?'); run(play, 5); }
  const heard = lines(play.events).filter((event) => event.text === 'Why did it end?');
  assert.equal(heard.length, 3, 'whoever asks twice hears it twice more');
  assert.doesNotMatch(JSON.stringify(play.record()), /Why did it end/);
  assert.equal(play.record().lines.filter((line) => line.text === '{dread}').length, 3);
});

test('of two ways to say it, the one that names something from the card comes first more often', () => {
  const web = { ...theKey, points: [{ ...theKey.points[0], says: ['You are from {town}.', 'You wanted to see me.'] }, ...theKey.points.slice(1)] };
  const first = Array.from({ length: 80 }, (_, i) => { const play = createPlay(alone(web, { seed: `n${i}`, slots: { town: 'Porto' } })); run(play, 3); return play.events[0].text; });
  const named = first.filter((text) => /Porto/.test(text)).length;
  assert.ok(named > 50 && named < 80, `${named} of 80`);
});

test('one can go back to a moment and say something else', () => {
  const opening = alone(theKey, { seed: 'again' });
  const play = createPlay(opening);
  run(play, 4); says(play, 'Could I have a key?');
  run(play, 8); says(play, 'Please, please, I am begging you.');
  run(play, 8);
  const begged = play.events.find((event) => event.act === 'plead');
  const second = createPlay(opening, { from: before(opening, play.record().inputs, begged.id) });
  assert.deepEqual(second.events.map((event) => event.id), play.events.slice(0, play.events.indexOf(begged)).map((event) => event.id));
  says(second, 'I could open on Sundays.');
  run(second, 8);
  assert.equal(second.talk.minds.nell.rung, 1);
  assert.equal(play.talk.minds.nell.rung, 0, 'the first play stays what it was');
});

test('a play ends once, and nothing comes after it', () => {
  const play = createPlay(both());
  run(play, 200, 0.5);
  assert.equal(play.events.filter((event) => event.kind === 'over').length, 1);
  assert.equal(play.events.at(-1).kind, 'over');
  assert.deepEqual(says(play, 'Hello?'), []);
  assert.deepEqual(play.advance(5), []);
});
