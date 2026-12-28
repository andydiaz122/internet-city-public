// An evening that is kept: plain data, small enough, without a private word, and one that can be played again from what was kept.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FORMAT, LARGEST, again, fingerprint, fitted, isEpisode, played, seen, wentOn, withoutWords, yoursOf } from '../../sim/episode.js';
import { moveOf } from '../../sim/moves.js';
import { createPlay } from '../../sim/play.js';
import { readByRules } from '../../sim/read.js';
import { castRoom } from '../../sim/room.js';
import { pairsOf } from '../../sim/self/pairs.js';
import { questionOf } from '../../sim/self/questions.js';
import { library } from '../../sim/content/library.js';
import { cleanEntry } from '../../src/app/me/kinds.js';
import { library as small, smallBar } from './smallRoom.mjs';

const ROOM = library.rooms['a-weekday-at-ines'], AT = Date.UTC(2026, 11, 24, 20, 0), spoken = (events) => events.filter(({ kind }) => kind === 'line' || kind === 'reaction');
const said = (events) => spoken(events).map(({ id, at, who, text }) => [id, at, who, text]);

/** A visitor who sits down and says these things, one every so many seconds, in steps of one picture. */
export function sitting(remarks, { room = ROOM, books = library, seed = 'k3', every = 14, step = 1 / 30, most = 400, opening: more = {}, cast = {} } = {}) {
  const opening = { ...castRoom(room, books, { seed, mode: 'typed', ...cast }), ...more }, play = createPlay(opening), left = [...remarks];
  let next = play.clock + 9;
  play.advance(4);
  if (play.talk.you.at !== 'in') play.does('sits-down');
  while (!play.talk.over && play.clock < most) {
    play.advance(step);
    if (play.clock >= next && left.length) { next = play.clock + every; play.say(readByRules(left.shift(), play.scene).move); }
  }
  return { play, opening };
}
const TALKS = ['What happens to the piano?', 'I think you should keep it. A bar needs a piano.', 'We had one at home when I was small.', 'Is it up to you?'];
const PRIVATE = ['What happens to the piano?', 'I was in rehab last year.', 'Eleven weeks.', 'Whose piano was it?'];

test('an evening becomes one entry that the vault takes, and nothing in it is a run', () => {
  const { play } = sitting(TALKS), episode = played({ play, room: ROOM, library, at: AT, day: '2026-12-24', first: true });
  assert.ok(isEpisode(episode));
  assert.equal(episode.format, FORMAT);
  assert.deepEqual([episode.room, episode.title, episode.day, episode.at, episode.mode, episode.seed, episode.first, episode.from, episode.asked], [ROOM.id, ROOM.title, '2026-12-24', AT, 'typed', 'k3', true, null, false]);
  assert.equal(episode.over, play.talk.over?.why ?? null);
  assert.equal(episode.counts.turns, TALKS.length);
  assert.deepEqual(cleanEntry({ kind: 'episode', source: 'practice', value: episode, id: 'a', at: AT }, AT).value, JSON.parse(JSON.stringify(episode)));
  const run = createPlay({ ...castRoom(ROOM, library, { seed: 'k3', fast: true }) });
  run.advance(20);
  assert.throws(() => played({ play: run, room: ROOM, library, at: AT, day: '2026-12-24' }), /run/);
  for (const wrong of [null, 3, 'episode/1', {}, { format: 'runs/1', room: 'x', parts: [] }, { ...episode, format: 'episode/2' }, { ...episode, parts: [] }, { ...episode, day: 'today' }, { ...episode, parts: [{ seed: 'k3' }] }]) assert.equal(isEpisode(wrong), false, JSON.stringify(wrong)?.slice(0, 60));
});

test('what was kept plays again, word for word and second for second', () => {
  for (const seed of ['k3', 'ines/0', 'ines/4']) for (const vary of [[], ['loud'], ['late']]) {
    const { play } = sitting(TALKS, { seed, cast: { vary } }), back = again(JSON.parse(JSON.stringify(played({ play, room: ROOM, library, at: AT, day: '2026-12-24', vary }))), library);
    assert.ok(back, `${seed} ${vary}`);
    assert.deepEqual(said(back.events), said(play.events));
    assert.deepEqual(said(seen(play).events), said(back.events), 'and read from the play itself it is the same evening');
    assert.equal(back.talk.turn, play.talk.turn);
    assert.deepEqual(back.talk.minds, play.talk.minds);
  }
});

test('lines heard on earlier evenings, and somebody who already sat there, belong to what is kept', () => {
  const first = sitting(TALKS).play, known = first.record().lines.map(({ text }) => text);
  const { play } = sitting(TALKS, { seed: 'k3', cast: { known }, opening: { you: { at: 'in', joined: 0 } } });
  assert.notDeepEqual(said(play.events), said(first.events), 'the same luck, and other words, because these were heard before');
  const kept = played({ play, room: ROOM, library, at: AT, day: '2026-12-24', known, here: true });
  assert.deepEqual(said(again(kept, library).events), said(play.events));
  assert.equal(again({ ...kept, known: '' }, library), null, 'without them it would be another evening, so there is none');
});

test('nothing is played again when the room or the rules are not the same any more', () => {
  const { play } = sitting(TALKS), kept = played({ play, room: ROOM, library, at: AT, day: '2026-12-24' }), web = library.webs['the-old-piano'];
  assert.ok(again(kept, library));
  const rewritten = { ...library, webs: { 'the-old-piano': { ...web, points: web.points.map((point, i) => (i ? point : { ...point, says: ['Somebody measured the piano.'] })) } } };
  assert.notEqual(fingerprint(ROOM, rewritten), fingerprint(ROOM, library));
  assert.equal(again(kept, rewritten), null, 'one other line in the file');
  const never = web.points.map((_, i) => i).reverse().find((i) => web.points[i].says?.length && !kept.parts[0].lines.some(({ text }) => web.points[i].says.includes(text))), elsewhere = { ...library, webs: { 'the-old-piano': { ...web, points: web.points.map((point, i) => (i === never ? { ...point, says: ['Nobody has heard this yet.'] } : point)) } } };
  assert.equal(again(kept, elsewhere), null, 'also one that nobody had come to: from "Say it now" they would come to it');
  assert.equal(again({ ...kept, engine: '0' }, library), null, 'other rules');
  assert.equal(again(kept, { ...library, rooms: {} }), null, 'the room is gone');
  // Whoever changes a rule and forgets to say so is found out by the words.
  const line = kept.parts[0].lines.findIndex(({ who }) => who !== 'you'), other = { ...kept, parts: [{ ...kept.parts[0], lines: kept.parts[0].lines.map((one, i) => (i === line ? { ...one, text: 'Something else.' } : one)) }] };
  assert.equal(again(other, library), null, 'other words than those that were kept');
  const stranger = { ...library, lives: { ...library.lives, nobody: { id: 'nobody' } } };
  assert.equal(fingerprint(ROOM, stranger), fingerprint(ROOM, library), 'somebody who does not sit in this room changes nothing in it');
});

test('of a private remark the vault gets no word, and the evening plays again all the same', () => {
  const { play } = sitting(PRIVATE), kept = played({ play, room: ROOM, library, at: AT, day: '2026-12-24' }), text = JSON.stringify(kept);
  assert.ok(play.events.filter(({ private: hidden }) => hidden).length >= 2, 'two remarks were nobody’s business');
  for (const word of ['rehab', 'Eleven weeks']) assert.ok(!text.includes(word) && !JSON.stringify(seen(play).events).includes(word), word);
  const back = again(kept, library), mine = (events) => spoken(events).filter(({ who }) => who === 'you');
  assert.deepEqual(spoken(back.events).filter(({ who }) => who !== 'you').map(({ at, text: words }) => [at, words]), spoken(play.events).filter(({ who }) => who !== 'you').map(({ at, text: words }) => [at, words]));
  assert.deepEqual(mine(back.events).map(({ text: words }) => words ?? null), [PRIVATE[0], null, null, PRIVATE[3]]);
  const boxes = Array.from({ length: 40 }, (_, i) => fitted(kept, { most: Math.round((text.length * (40 - i)) / 40) }));
  assert.ok(boxes.some(({ cut, parts }) => cut && parts[0].lines.some(({ text: words }) => words === PRIVATE[0])), 'too long for its box, it keeps what was said out of the steps');
  for (const value of [kept, seen(play), back, ...boxes]) for (const word of ['rehab', 'Eleven weeks']) assert.ok(!JSON.stringify(value).includes(word), word);
});

test('words that the visitor leaves out stand nowhere any more; that something was said stays, and the evening plays again as it was', () => {
  const remarks = [...TALKS, 'My brother has not come home since the summer.', 'No, I do not think that is true.', 'Sorry, what?', 'You are all very kind.'];
  let tried = 0;
  for (const seed of ['k3', 'k4', 'k5', 'k6', 'k7', 'k8']) {
    const { play } = sitting(remarks, { seed, every: 9 }), whole = played({ play, room: ROOM, library, at: AT, day: '2026-12-24' }), before = again(whole, library);
    for (const [n, words] of yoursOf(whole).entries()) {
      const less = withoutWords(whole, words), once = again(less, library), theirs = (events) => said(events).filter(([, , who]) => who !== 'you'), mine = (events) => events.filter(({ kind, who }) => kind === 'line' && who === 'you');
      assert.ok(!JSON.stringify(less).includes(words), `${words} is still there`);
      assert.ok(once, `${seed}: without “${words}” it is another evening`);
      assert.deepEqual(theirs(once.events), theirs(before.events)); assert.deepEqual(less.counts, whole.counts); assert.deepEqual(less.moments, whole.moments);
      assert.deepEqual(yoursOf(less), yoursOf(whole).with(n, null)); assert.deepEqual([mine(once.events)[n].private, mine(once.events)[n].text], [true, undefined]);
      assert.deepEqual(mine(once.events).filter((_, i) => i !== n), mine(before.events).filter((_, i) => i !== n), 'the others stay as they were');
      tried += 1;
    }
  }
  assert.ok(tried >= 40, `${tried} remarks`);
  const { play } = sitting(PRIVATE), hidden = played({ play, room: ROOM, library, at: AT, day: '2026-12-24' });
  assert.deepEqual(yoursOf(hidden), [PRIVATE[0], null, null, PRIVATE[3]], 'what the list has found is gone already'); assert.deepEqual(withoutWords(hidden, 'never said'), hidden);
  assert.deepEqual(yoursOf({ parts: [{ inputs: [], lines: [{ who: 'you', text: 'Hello.' }, { who: 'ines', text: 'Evening.' }, { who: 'you', private: true }] }] }), ['Hello.', null], 'an evening that kept no steps has its lines');
});

test('what stands on the card is not in the evening; the line is kept as it stands in the file, and three dots play it again', () => {
  const books = { ...small, rooms: {} }, room = {
    format: 'room/1', id: 'the-door', title: 'The door', cast: { hello: { host: 'nell', hand: 'arno' } }, people: ['nell', 'arno'], parts: [{ webs: ['hello'], begins: 'hello' }], you: { seated: true },
  };
  books.webs = { hello: { id: 'hello', cast: { host: { life: 'nell' }, hand: { life: 'arno' } }, heard: [], points: [
    { id: 'how', who: 'host', to: 'you', act: 'ask', asks: true, first: true, says: ['So how are things at {company}, {you}?'] },
    { id: 'big', who: 'hand', to: 'you', re: ['@answer:how'], act: 'ask', asks: true, says: ['Is {company} the one by the river?'] },
  ] } };
  books.rooms['the-door'] = room;
  const card = { company: 'Hollow Pine Joinery', name: 'Mara' };
  const { play } = sitting(['Busy, and I like it that way.', 'Yes, that is the one.'], { room, books, cast: { card }, most: 60, every: 8 });
  assert.match(play.events.map(({ text }) => text).join(' '), /Hollow Pine Joinery, Mara/, 'it was said aloud');
  const kept = played({ play, room, library: books, at: AT, day: '2026-12-24', card }), text = JSON.stringify(kept);
  assert.ok(!/Hollow|Pine|Mara/.test(text), 'and is not kept');
  assert.deepEqual(kept.card, ['company', 'name']);
  const back = again(kept, books);
  assert.deepEqual(spoken(back.events).map(({ at }) => at), spoken(play.events).map(({ at }) => at), 'as many dots as words, so everybody speaks at the same second');
  assert.match(back.events[0].text, /at … … …, …\?/);
  assert.ok(!/Hollow|Pine|Mara/.test(JSON.stringify(seen(play).events)), 'nor is it there when the evening is read from the play itself');
});

test('an evening in two parts plays again in two parts', () => {
  const half = { ...ROOM, id: 'two-halves', parts: [{ webs: ['the-old-piano'], begins: 'the-old-piano', seconds: 60 }, { webs: ['the-old-piano'], begins: 'the-old-piano', seconds: 60, cut: 'An hour later.' }] };
  const books = { ...library, rooms: { 'two-halves': half } };
  const one = sitting(TALKS.slice(0, 2), { room: half, most: 90 }).play, two = sitting(TALKS.slice(2), { room: half, most: 200, cast: { part: 1, before: one.talk } }).play;
  const kept = played({ play: [one, two], room: half, library: books, at: AT, day: '2026-12-24' });
  assert.equal(kept.parts.length, 2);
  const back = again(kept, books);
  assert.deepEqual(said(back.events), said([...one.events, ...two.events]));
});

test('an evening with plain moments plays again, and they say nothing about a habit', () => {
  const bar = { ...smallBar(library), moments: [{ id: 'doubted', times: 3, plain: true }, { id: 'teased', times: 2, plain: true }] }, town = { ...library, rooms: { [bar.id]: bar } };
  const tells = ['My uncle keeps eleven wheelbarrows behind his house.', 'The bakery next door sells rolls until six.', 'I once waited two hours for a ferry that never came.', 'There was a blue bicycle in front of the church.'];
  const came = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'].flatMap((seed) => {
    const { play } = sitting(tells, { room: bar, books: town, seed }), kept = JSON.parse(JSON.stringify(played({ play, room: bar, library: town, at: AT, day: '2026-12-24' })));
    assert.deepEqual(said(again(kept, town).events), said(play.events), seed);
    assert.deepEqual(pairsOf(kept, questionOf('takes-back-when-doubted')), [], 'a habit needs both sides');
    return kept.moments;
  });
  assert.ok(came.length > 2 && came.every(({ plain, side }) => plain && side === 'trigger'), JSON.stringify(came));
});

test('whoever leaves the table, comes back and sits down again is still in the same part of the evening, and it plays again so', () => {
  const bar = smallBar(library), half = { ...bar, id: 'two-halves', lingers: 0, parts: [{ ...bar.parts[0], seconds: 200 }, { ...bar.parts[0], seconds: 120, cut: 'An hour later.' }] }, town = { ...library, rooms: { 'two-halves': half } };
  const table = { patience: 12, unsaid: ['calls-it'] }, room = { ...half, patience: 12 }, shelf = { ...town, common: { ...town.common, points: town.common.points.filter(({ id }) => id !== 'calls-it') } };
  const known = ['Why now?'], sits = (remarks, seed, cast, most) => sitting(remarks, { room, books: shelf, seed, most, cast: { known, ...cast } }).play;
  const one = sits(TALKS.slice(0, 2), 'k3', {}, 60);
  one.does('gets-up'); one.does('leaves'); one.advance(3);
  assert.equal(one.talk.over?.why, 'you left');
  const two = sits(TALKS.slice(2), 'k4', { part: 0, before: one.talk }, 400), three = sits(['And who tunes it?'], 'k5', { part: 1, before: two.talk }, 500);
  assert.deepEqual([two.talk.began, three.talk.began], [0, two.talk.clock], 'they have the rest of the part, and not all of it once more');
  const kept = JSON.parse(JSON.stringify(played({ play: [one, two, three], room: half, library: town, at: AT, day: '2026-12-24', known, table }))), whole = played({ play: [two, three], room: half, library: town, at: AT, day: '2026-12-24', table });
  assert.deepEqual(kept.parts.map(({ part }) => part), [undefined, 0, undefined], 'a number stands only where it is not simply the next part');
  assert.deepEqual(whole.parts.map(({ part }) => part), [undefined, undefined], 'one talk for each part needs no number');
  assert.deepEqual([wentOn(kept, town), wentOn(whole, town)], [true, false]);
  assert.deepEqual(said(again(kept, town)?.events ?? []), said([...one.events, ...two.events, ...three.events]));
  assert.equal(isEpisode({ ...kept, parts: kept.parts.map((part) => ({ ...part, part: -1 })) }), false);
  assert.doesNotThrow(() => again({ ...kept, parts: kept.parts.map((part) => ({ ...part, part: 7 })) }, town), 'a part that this room does not have');
});

test('five and twenty minutes fit; what is left out first is what the four said among themselves', () => {
  const { room, books } = longEvening(8), remarks = Array.from({ length: 108 }, (_, i) => ['I think you should keep it, because a bar without a piano is only a room with beer in it.', 'What would you do with the money, if you had it tomorrow?', 'We had one at home when I was small, and nobody was allowed to touch it on Sundays.', 'Is it up to you, or does the whole table have a say?'][i % 4]);
  const plays = room.parts.reduce((all, _, part) => [...all, sitting(remarks.slice(part * 16, part * 16 + 16), { room, books, most: (part + 1) * 240, every: 12.5, cast: { part, before: all.at(-1)?.talk } }).play], []);
  const minutes = plays.at(-1).clock / 60, whole = JSON.stringify(plays.map((play) => play.record())).length, kept = played({ play: plays, room, library: books, at: AT, day: '2026-12-24' }), size = JSON.stringify(kept).length;
  assert.ok(minutes > 25, `${minutes.toFixed(1)} minutes`);
  assert.ok(whole > LARGEST, `the whole record has ${whole} characters`);
  assert.ok(size <= LARGEST - 6000, `kept: ${size}, with room for the sheet and for what the visitor writes on it`);
  assert.ok(isEpisode(kept));
  const mine = plays.flatMap(({ events }) => events).filter(({ who, kind }) => who === 'you' && kind === 'line');
  assert.equal(kept.parts.flatMap(({ inputs }) => inputs).filter(({ move }) => move?.text).length, mine.length, 'every word of the visitor is there');
  assert.deepEqual(said(again(kept, books).events), said(plays.flatMap(({ events }) => events)), 'and nothing is lost as long as the room is the same: the steps give the rest back');
  const tiny = fitted(played({ play: plays, room, library: books, at: AT, day: '2026-12-24' }), { most: 20_000 });
  assert.ok(JSON.stringify(tiny).length <= 20_000 && isEpisode(tiny), 'an evening without end is cut');
  assert.deepEqual(tiny.parts.flatMap((part) => part.lines).map(({ who, text }) => [who, text]), mine.map(({ text }) => ['you', text]), 'to the words of the visitor, and to all of them');
  assert.equal(again(tiny, books), null, 'and is not played again');
  const written = fitted({ ...kept, sheet: { lines: 's'.repeat(3000) }, wrote: { wanted: 'w'.repeat(2000), take: { when: 'i'.repeat(200), say: 't'.repeat(400), day: '2026-12-28' } } });
  assert.ok(JSON.stringify(written).length <= LARGEST && again(written, books), 'whatever is written on its sheet, it can still be played from any moment');
  assert.ok(JSON.stringify(fitted({ ...kept, sheet: { lines: 's'.repeat(15_000) } })).length <= LARGEST, 'and with a sheet as long as no sheet is it fits all the same');
});

test('a remark is kept without what is put back by itself, and means the same', () => {
  const { play } = sitting([...TALKS, 'Sorry, I don’t know.', 'Why?', 'Thank you, that is kind.', 'I had cancer last year.'], { every: 9 });
  for (const [i, { move }] of play.record().inputs.entries()) if (move) assert.deepEqual(moveOf(played({ play, room: ROOM, library, at: AT, day: '2026-12-24' }).parts[0].inputs[i].move), moveOf(move));
});

/** The same talk several times over, each time as a web and a part of its own: the only way to sit there for half an hour with what is written so far. */
export function longEvening(times) {
  const name = 'the-old-piano', text = JSON.stringify(library.webs[name]), ids = Array.from({ length: times }, (_, i) => `${name}-${i + 1}`);
  const webs = Object.fromEntries(ids.map((id, i) => [id, JSON.parse(text.replaceAll(name, id).replace(/([.?])"/g, (_, end) => `${end.repeat(i + 1)}"`))])); // nobody says the same words twice on one evening
  const room = { ...ROOM, id: 'a-long-evening', cast: Object.fromEntries(ids.map((id) => [id, ROOM.cast[name]])), parts: ids.map((id) => ({ webs: [id], begins: id })) };
  return { room, books: { ...library, webs, rooms: { [room.id]: room } } };
}
