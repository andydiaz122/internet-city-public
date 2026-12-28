import test from 'node:test';
import assert from 'node:assert/strict';
import { LONG, NAMES, lives, mixed } from './lives.mjs';
import { MORNING_AND_EVENING, RULES, allow, carry, close, forget, keep, leave, look, merge, openTable, problemsOf, quiet, say, sit, take, takeBack } from '../table.js';

const HOUR = 3_600_000, DAY = 24 * HOUR, on = (text) => Date.parse(text), frozen = (o) => { for (const v of Object.values(o)) if (v && typeof v === 'object') frozen(v); return Object.freeze(o); };
const CLUB = frozen({ id: 'c', name: 'The Notice Desk', zone: 'America/New_York', host: 'hal', deputy: 'dee' });
const who = (id, more) => frozen({ id, name: NAMES[id], ...more });
const MONDAY = on('2026-12-21T15:00:00Z'); // 10:00 in New York
const said = new Set(); // every sentence that a visitor was refused with, read again at the end
const yes = (r) => { assert.equal(r.refused, null); return r.table; };
const no = (r, words, before) => { assert.match(r.refused, words); said.add(r.refused); if (before) assert.equal(r.table, before); return r.table; };
const start = ({ rules, ...more } = {}) => openTable(frozen({ id: 't1', club: CLUB, subject: 'Notices', question: 'Which defect still ends a case?', starter: who('ada'), at: MONDAY, ...more, rules: { ...MORNING_AND_EVENING, ...rules } }));
/** A table at which these people sit since 10:01. */
const table = (ids = ['ada', 'ben'], more) => ids.slice(1).reduce((t, id) => yes(sit(t, who(id), MONDAY + 60_000)), start(more));
const texts = (t, id, at) => look(t, id, at).turns.map((x) => x.text);
const EVENING = on('2026-12-21T23:00:00Z'), MORNING = on('2026-12-22T13:00:00Z'); // 18:00 and 8:00

test('a table opens with two, holds five, and a free seat can be taken again', () => {
  let t = start(); assert.equal(look(t, 'ada', MONDAY).phase, 'waiting');
  no(say(t, 'ada', 'Anybody here?', MONDAY), /opens when a second person/, t);
  t = table(['ada', 'ben', 'cleo', 'dan', 'eve']); assert.equal(look(t, 'ada', MONDAY + HOUR).phase, 'open'); assert.equal(look(t, 'ada', MONDAY + HOUR).freeSeat, false);
  no(sit(t, who('fay'), MONDAY + HOUR), /All seats are taken/, t); no(sit(t, who('ben'), MONDAY + HOUR), /already have a seat/, t); no(say(t, 'fay', 'Hello', MONDAY + HOUR), /no seat/, t);
  t = yes(leave(t, 'eve', MONDAY + HOUR, { words: 'stay' })); t = yes(sit(t, who('fay'), MONDAY + 2 * HOUR));
  assert.deepEqual(look(t, 'fay', MONDAY + 3 * HOUR).seats.map((s) => s.name), ['Ada', 'Ben', 'Cleo', 'Dan', 'Fay']);
});
test('a turn appears at 18:00; until then only its writer knows of it and can take it back', () => {
  let t = yes(say(table(), 'ada', 'First.', MONDAY + HOUR));
  const mine = look(t, 'ada', MONDAY + 2 * HOUR).waiting; assert.deepEqual(mine.map((w) => [w.text, w.appears]), [['First.', EVENING]]);
  assert.doesNotMatch(JSON.stringify(look(t, 'ben', EVENING - 1)), /First|ada-/); assert.deepEqual(texts(t, 'ben', EVENING), ['First.']); assert.deepEqual(look(t, 'ada', EVENING).waiting, []);
  no(takeBack(t, 'ben', mine[0].id, MONDAY + 2 * HOUR), /only your own/, t); no(takeBack(t, 'ada', 'nothing', MONDAY + 2 * HOUR), /only your own/, t); no(takeBack(t, 'ada', mine[0].id, EVENING), /can read this turn already/, t);
  t = yes(takeBack(t, 'ada', mine[0].id, EVENING - 1)); assert.deepEqual(texts(t, 'ben', EVENING), []); assert.doesNotMatch(JSON.stringify(t), /First/); no(takeBack(t, 'ada', mine[0].id, EVENING - 1), /only your own/, t);
});
test('nobody speaks twice in a row within 24 hours, and what counts is what one can see', () => {
  let t = yes(say(table(), 'ada', 'One.', MONDAY + HOUR)); t = yes(say(t, 'ben', 'Two.', MONDAY + 2 * HOUR));
  no(say(t, 'ada', 'Three.', MONDAY + 3 * HOUR), /You have the last word.*Tuesday, December 22, 11:00/, t); // she cannot know that Ben has written
  assert.equal(look(t, 'ada', EVENING).notNow, null); t = yes(say(t, 'ada', 'Three.', EVENING)); assert.deepEqual(texts(t, 'ben', MORNING), ['One.', 'Two.', 'Three.']);
  let alone = yes(say(table(), 'ada', 'One.', MONDAY + HOUR)); alone = no(say(alone, 'ada', 'Two.', MONDAY + 25 * HOUR - 1), /last word/, alone); yes(say(alone, 'ada', 'Two.', MONDAY + 25 * HOUR));
});
test('three turns a day by the calendar of the club; a turn taken back is free again, leaving and coming back gives none', () => {
  const often = { rules: frozen({ beats: ['11:00', '13:00', '15:00', '17:00'] }) }; let t = table(['ada', 'ben', 'cleo'], often), at = MONDAY + HOUR / 2; const left = [];
  for (const other of ['ben', 'cleo', 'ben']) { t = yes(say(t, 'ada', 'A.', at)); t = yes(say(t, other, 'B.', at + 1)); at += 2 * HOUR; left.push(look(t, 'ada', at).turnsLeft); }
  assert.deepEqual(left, [2, 1, 0]);
  no(say(t, 'ada', 'Four.', at), /your three turns for today.*midnight, New York time/, t);
  const back = yes(leave(t, 'ada', at, { words: 'stay' })), again = yes(sit(back, who('ada'), at)); no(say(again, 'ada', 'Four.', at), /three turns/);
  const midnight = on('2026-12-22T05:00:00Z'); no(say(t, 'ada', 'Four.', midnight - 1), /three turns/); assert.equal(look(t, 'ada', midnight).turnsLeft, 3); yes(say(t, 'ada', 'Four.', midnight));
  let u = yes(say(table(), 'ada', 'Oops.', MONDAY + HOUR)); u = yes(takeBack(u, 'ada', look(u, 'ada', MONDAY + HOUR).waiting[0].id, MONDAY + HOUR)); assert.equal(look(u, 'ada', MONDAY + HOUR).turnsLeft, 3); yes(say(u, 'ada', 'Better.', MONDAY + HOUR));
});
test('a turn has room for 120 words', () => {
  const t = table(), words = (n) => Array(n).fill('word').join(' '); yes(say(t, 'ada', words(120), MONDAY + HOUR)); no(say(t, 'ada', words(121), MONDAY + HOUR), /These are 121 words.*120/, t); no(say(t, 'ada', ' \n ', MONDAY + HOUR), /no words yet/, t);
});
test('one seat for guests, one turn a day, for 14 days', () => {
  const guest = (id, days = 0) => who(id, { guestSince: MONDAY - days * DAY }); let t = yes(sit(table(), guest('cleo'), MONDAY + HOUR));
  no(sit(t, guest('dan'), MONDAY + HOUR), /seat for guests is taken/, t); no(sit(table(), guest('dan', 14), MONDAY), /days as a guest are over/); no(sit(table(['ada', 'ben'], { rules: { guestSeats: 0 } }), guest('dan'), MONDAY), /no seat for guests/);
  assert.equal(look(t, 'cleo', MONDAY + HOUR).turnsLeft, 1); t = yes(say(t, 'cleo', 'Hello.', MONDAY + HOUR)); t = yes(say(t, 'ada', 'Hello too.', MONDAY + 2 * HOUR)); no(say(t, 'cleo', 'More.', EVENING + HOUR), /your one turn/, t);
  const member = yes(sit(t, who('cleo'), EVENING + HOUR)); yes(say(member, 'cleo', 'More.', EVENING + HOUR)); assert.equal(look(member, 'ada', EVENING + HOUR).turns[0].name, 'Cleo'); // the host has let her in
  const late = yes(sit(table(), guest('dan', 13), MONDAY + HOUR)); no(say(late, 'dan', 'Late.', MONDAY + DAY), /days as a guest are over/, late);
});
test('the table ends after seven days or two silent ones, always at 8:00 or 18:00, also when the clocks change', () => {
  let t = table(); assert.equal(look(t, 'ada', MONDAY + HOUR).ends, on('2026-12-23T23:00:00Z')); // two days without a word
  for (let d = 0; d < 7; d++) t = yes(say(t, d % 2 ? 'ada' : 'ben', `Day ${d}.`, MONDAY + d * DAY + HOUR));
  const end = on('2026-12-28T23:00:00Z'); assert.equal(look(t, 'ada', end - 1).ends, end); assert.equal(look(t, 'ada', end - 1).phase, 'open'); assert.equal(look(t, 'ada', end).phase, 'ended');
  t = yes(say(t, 'ada', 'Last.', end - 1)); no(say(t, 'ben', 'Too late.', end), /has ended/, t); no(sit(t, who('cleo'), end), /has ended/, t); assert.equal(texts(t, 'ben', end).at(-1), 'Last.');
  const march = on('2026-03-06T23:00:00Z'); let s = yes(sit(start({ at: march }), who('ben'), march)); assert.equal(look(s, 'ada', march).ends, on('2026-03-08T22:00:00Z')); // 47 hours, but 18:00 again
  assert.equal(look(start(), 'ada', MONDAY).ends, on('2026-12-28T23:00:00Z'));
});
/** Everybody has said something and the table is over. */
function finished(ids = ['ada', 'ben', 'cleo', 'dan']) { let t = table(ids); ids.forEach((id, i) => { t = yes(say(t, id, `${NAMES[id]} said: ${LONG} ${i}`, MONDAY + HOUR + i)); }); return { t, end: look(t, ids[0], MONDAY + 2 * HOUR).ends, ids }; }
test('the last page: after the end, by somebody who sat here, once', () => {
  let { t, end } = finished(); no(close(t, { by: 'ada', words: 'We know this.', at: end - 1 }), /This table ends on Wednesday, December 23, 18:00/, t); no(close(t, { by: 'gus', words: 'We know this.', at: end }), /sat at this table/, t); no(close(t, { by: 'ada', words: 'w '.repeat(101), at: end }), /101 words.*100/, t);
  t = yes(close(t, { by: 'ada', words: 'We know this.', at: end })); assert.deepEqual(look(t, 'ben', end).page, { name: 'Ada', text: 'We know this.' }); assert.equal(look(t, 'ben', end).phase, 'closed'); no(close(t, { by: 'ben', words: 'And that.', at: end + 1 }), /written already/, t);
});
test('"I take this with me": the pairs leave nobody out, for every number of people', () => {
  for (let n = 2; n <= 5; n++) {
    let { t, end, ids } = finished(Object.keys(NAMES).slice(0, n)); const owed = ids.map((id) => look(t, id, end).owed.to); assert.deepEqual([...owed].sort(), ids); assert.ok(ids.every((id, i) => owed[i] !== id));
    ids.forEach((id, i) => { const other = ids.find((x) => x !== id && x !== owed[i]); if (other) no(take(t, id, other, 'Thanks.', end), /Your sentence goes to/); t = yes(take(t, id, owed[i], `From ${id}.`, end)); no(take(t, id, owed[i], 'Again.', end), /already/); });
    for (const id of ids) assert.equal(look(t, id, end).received.length, 1);
  }
  const { t, end } = finished(); no(take(t, 'ada', 'ben', 'Early.', end - 1), /written after that/, t); no(take(t, 'gus', 'ben', 'Hm.', end), /sat at this table/, t); no(take(t, 'ada', 'gus', 'Hm.', end), /somebody else who wrote/, t);
});
test('when one skips the sentence, those who have written theirs are asked for the one who has none', () => {
  let { t, end, ids } = finished(); const lazy = 'ben', missed = look(t, lazy, end).owed.to;
  for (const id of ids) if (id !== lazy) t = yes(take(t, id, look(t, id, end).owed.to, 'Kept.', end));
  assert.ok(ids.filter((id) => id !== lazy).every((id) => look(t, id, end + HOUR).owed === null));
  const later = end + DAY, helper = ids.find((id) => id !== lazy && look(t, id, later).owed); assert.equal(look(t, helper, later).owed.to, missed); t = yes(take(t, helper, missed, 'From me.', later)); assert.equal(look(t, missed, later).received.length, 1); assert.equal(look(t, lazy, later).owed, null);
});
test('who only listened gives a sentence too, and a single writer gets one', () => {
  let t = yes(say(table(['ada', 'ben', 'cleo']), 'ada', 'Only me.', MONDAY + HOUR)); const end = look(t, 'ada', MONDAY + HOUR).ends;
  assert.equal(look(t, 'ada', end).owed, null); assert.equal(look(t, 'ben', end).owed.to, 'ada'); t = yes(take(t, 'ben', 'ada', 'I listened.', end)); assert.deepEqual(look(t, 'ada', end).received, [{ name: 'Ben', text: 'I listened.' }]);
});
test('carrying a turn: outside only with the writer\u2019s yes, three in seven days', () => {
  let t = finished().t; const at = EVENING + HOUR, turns = look(t, 'ada', at).turns, [a, b, c, d] = turns.map((x) => x.id);
  no(carry(t, b, 'ada', 'Read this.', EVENING - 1), /not there, or not yet/, t); no(carry(t, a, 'ada', 'My own.', at), /Somebody else/, t); t = yes(carry(t, b, 'ada', 'Good for the author.', at)); no(carry(t, b, 'ada', 'Again.', at), /carried this turn already/, t);
  assert.equal(look(t, 'ada', at).carried[0].may, null); assert.deepEqual(look(t, 'ben', at).asked.map((x) => [x.turn, x.name, x.text]), [[b, 'Ada', 'Good for the author.']]); no(allow(t, b, 'cleo', true, at), /Only the writer/, t);
  t = yes(allow(t, b, 'ben', false, at)); assert.equal(look(t, 'ada', at).carried[0].may, false); no(allow(t, b, 'ben', true, at), /Nobody is asking/, t);
  t = yes(carry(t, c, 'ada', 'For the next table.', at, 'club')); assert.equal(look(t, 'ada', at).carried[1].may, true); t = yes(carry(t, d, 'ada', 'And this.', at)); t = yes(allow(t, look(t, 'dan', at).asked[0].id, 'dan', true, at)); assert.equal(look(t, 'ada', at).carried[2].may, true);
  no(carry(t, d, 'ada', 'One more.', at, 'club'), /three turns within seven days/, t); yes(carry(t, d, 'ada', 'One more.', at + 7 * DAY, 'club'));
});
test('silence: one day, then seven, then out, with a reason, and the deputy can undo it', () => {
  let t = table(['ada', 'ben', 'cleo']); const q = (days, by = 'hal', at = MONDAY + HOUR, reason = 'Three insults in one turn.') => quiet(t, 'ben', days, reason, by, at);
  no(q(1, 'ada'), /Only the host and the deputy/, t); no(q(7), /next step for this person is one day/, t); no(q('out'), /one day/, t); no(q(1, 'hal', MONDAY + HOUR, ' '), /no words/, t); no(quiet(t, 'gus', 1, 'No.', 'hal', MONDAY), /never sat/, t); no(q(0), /no silence to undo/, t);
  t = yes(q(1)); no(say(t, 'ben', 'But.', MONDAY + 2 * HOUR), /silent until Tuesday, December 22, 11:00/, t); assert.equal(look(t, 'ben', MONDAY + 2 * HOUR).silence.reason, 'Three insults in one turn.');
  assert.doesNotMatch(JSON.stringify(look(t, 'ada', MONDAY + 2 * HOUR)), /insults/); assert.match(JSON.stringify(look(t, 'dee', MONDAY + 2 * HOUR).steps), /insults/); yes(say(t, 'ben', 'Sorry.', MONDAY + 25 * HOUR));
  const undone = yes(q(0, 'dee', MONDAY + 2 * HOUR)); yes(say(undone, 'ben', 'Thank you.', MONDAY + 3 * HOUR)); assert.match(quiet(undone, 'ben', 7, 'Again.', 'hal', MONDAY + 3 * HOUR).refused, /one day/);
  t = yes(q(7, 'hal', MONDAY + 3 * HOUR)); t = yes(q('out', 'hal', MONDAY + 4 * HOUR)); assert.deepEqual(look(t, 'ada', MONDAY + 5 * HOUR).seats.map((s) => s.id), ['ada', 'cleo']); no(sit(t, who('ben'), MONDAY + 5 * HOUR), /closed this table to you/, t); no(q(1), /out already/, t); yes(sit(yes(q(0, 'dee', MONDAY + 5 * HOUR)), who('ben'), MONDAY + 6 * HOUR));
});
test('leaving: words stay under "a former member", or all of them go, also where others have quoted them', () => {
  let t = yes(say(table(['ada', 'ben', 'cleo']), 'ada', LONG, MONDAY + HOUR)); t = yes(say(t, 'ben', `She says "${LONG}" and that is right.`, EVENING + HOUR));
  const stay = yes(leave(t, 'ada', MORNING, { words: 'stay' })), seen = look(stay, 'ben', MORNING); assert.deepEqual([seen.turns[0].name, seen.turns[0].by, seen.turns[0].text], ['a former member', null, LONG]); assert.doesNotMatch(JSON.stringify(stay), /Ada/);
  const again = yes(sit(stay, who('ada', { name: 'Ada again' }), MORNING)); assert.equal(look(again, 'ben', MORNING).turns[0].name, 'a former member'); // coming back does not give the old words a name
  for (const gone of [yes(leave(t, 'ada', MORNING, { words: 'go' })), yes(leave(stay, 'ada', MORNING + 1, { words: 'go' }))]) { assert.doesNotMatch(JSON.stringify(gone), /wrong floor|Ada|Which defect/); assert.deepEqual(texts(gone, 'ben', MORNING + 1), ['She says [words taken back] and that is right.']); no(leave(gone, 'ada', MORNING + 2, { words: 'go' }), /no words at this table/, gone); }
  assert.doesNotMatch(JSON.stringify(look(stay, 'ben', MORNING)), /ada/i);
  no(leave(t, 'gus', MORNING, { words: 'stay' }), /no seat/, t); assert.throws(() => leave(t, 'ada', MORNING), /choice/);
});
test('after 30 days the talk is deleted and the page stays, unless all who wrote want to keep it', () => {
  let { t, end, ids } = finished(['ada', 'ben']); t = yes(close(t, { by: 'ada', words: `Ben is right: ${LONG}`, at: end })); const last = on('2027-01-22T23:00:00Z');
  assert.equal(forget(t, last - 1), t); assert.equal(texts(t, 'ada', last - 1).length, 2); assert.deepEqual(texts(t, 'ada', last), []); const gone = forget(t, last); assert.doesNotMatch(JSON.stringify(gone), /said:/); assert.match(look(gone, 'ben', last).page.text, /wrong floor/);
  assert.equal(texts(merge(t, gone), 'ada', last - 1).length, 0); assert.deepEqual(merge(t, gone), merge(gone, t));
  let kept = yes(keep(t, 'ada', true, end)); assert.deepEqual(texts(kept, 'ada', last), []); no(keep(kept, 'ben', true, last), /deleted already/, kept); no(keep(kept, 'gus', true, end), /who wrote here/, kept); kept = yes(keep(kept, 'ben', true, end)); assert.equal(texts(forget(kept, last), 'ada', last).length, 2);
});
test('look shows nothing but what it should, and no counts', () => {
  const KEYS = ['id', 'club', 'subject', 'question', 'rules', 'zone', 'phase', 'ends', 'endsInWords', 'seats', 'freeSeat', 'turns', 'waiting', 'turnsLeft', 'notNow', 'silence', 'steps', 'owed', 'received', 'asked', 'carried', 'page', 'notes'], numbers = [];
  const walk = (v, key) => { if (typeof v === 'number') numbers.push(key); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, Array.isArray(v) ? key : k); };
  const { t, end } = finished(); for (const id of ['ada', 'hal', 'gus']) for (const at of [MONDAY + 2 * HOUR, EVENING, end]) { const seen = look(t, id, at); assert.deepEqual(Object.keys(seen), KEYS); walk(seen, ''); }
  assert.deepEqual([...new Set(numbers)].sort(), ['appears', 'at', 'ends', 'turnsLeft']);
});

// ---------------------------------------------------------------- several computers
const localDay = (at) => new Intl.DateTimeFormat('sv-SE', { timeZone: CLUB.zone, dateStyle: 'short' }).format(at);
test('the same events in any order and any grouping give the same table, and no rule is broken by the joining', () => {
  let conflicts = 0, silenced = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const { first, copies: [a, b, c], now, dice, refused } = lives(seed, CLUB, MONDAY), all = merge(merge(a, b), c); for (const r of refused) said.add(r);
    for (const other of [merge(c, merge(b, a)), merge(merge(b, c), merge(a, a)), merge(all, b), merge(JSON.parse(JSON.stringify(c)), merge(a, b))]) assert.deepEqual(other, all);
    const pieces = mixed([a, b, c].flatMap((t) => t.events).map((e) => ({ ...first, events: [first.events[0], e] })), dice); // each event by itself, in any order
    assert.deepEqual(pieces.reduce((t, piece) => merge(t, piece), first), all);
    const end = look(all, 'ada', now).ends, when = new Map(all.events.map((e) => [e.id, e])), perDay = new Map();
    for (const id of Object.keys(NAMES)) { const seen = look(all, id, now); assert.deepEqual(look(merge(c, merge(b, a)), id, now), seen); conflicts += seen.notes.length; assert.ok(seen.seats.length <= all.rules.seats && seen.seats.filter((s) => s.guest).length <= 1, 'too many at the table'); }
    for (const turn of look(all, 'gus', end).turns) { const e = when.get(turn.id), key = `${e.by} ${localDay(e.at)}`; perDay.set(key, (perDay.get(key) ?? 0) + 1); assert.ok(e.at < end, 'a turn after the end'); }
    for (const id of Object.keys(NAMES)) assert.deepEqual(look(all, id, end).waiting, [], 'a turn was left waiting at the end');
    assert.ok([...perDay.values()].every((n) => n <= 3), 'more than three turns a day');
    for (const e of all.events.filter((x) => x.do === 'leave' && x.words === 'go')) { silenced++; assert.ok(all.events.every((x) => x.at > e.at || (x.at === e.at && x.n > e.n) || (!(x.by === e.by && x.parts) && !(x.parts ?? []).some((p) => p.by === e.by && p.text !== null))), 'words came back'); }
  }
  assert.ok(conflicts > 100, `only ${conflicts} events were set aside, so the joining was not put to the test`); assert.ok(silenced > 20);
});
test('two people take the last seat at the same time: the first keeps it, the other is told and gets his words back', () => {
  const four = table(['ada', 'ben', 'cleo', 'dan']), left = yes(sit(four, who('eve'), MONDAY + HOUR)); let right = yes(sit(four, who('fay'), MONDAY + HOUR + 5)); right = yes(say(right, 'fay', 'My words.', MONDAY + 2 * HOUR));
  const both = merge(right, left), seen = look(both, 'fay', MONDAY + 3 * HOUR); assert.deepEqual(both, merge(left, right)); assert.deepEqual(look(both, 'ada', EVENING).seats.map((s) => s.id), ['ada', 'ben', 'cleo', 'dan', 'eve']);
  assert.deepEqual(seen.notes, [{ why: 'All seats are taken. You can start a new table.', text: '' }, { why: 'You have no seat at this table.', text: 'My words.' }]); assert.deepEqual(look(both, 'ada', EVENING).notes, []);
});
test('an old copy cannot bring words back', () => {
  let t = yes(say(table(), 'ada', 'Secret.', MONDAY + HOUR)); const old = t, id = look(t, 'ada', MONDAY + HOUR).waiting[0].id;
  for (const now of [yes(takeBack(t, 'ada', id, MONDAY + 2 * HOUR)), yes(leave(t, 'ada', EVENING + 1, { words: 'go' }))]) for (const both of [merge(old, now), merge(now, old)]) assert.doesNotMatch(JSON.stringify(both), /Secret/);
});
test('what no computer of ours would send: a false number of words is set aside, and what is no event is an error', () => {
  const t = yes(say(table(), 'ada', 'Short.', MONDAY + HOUR)), last = t.events.at(-1), long = { ...t, events: [...t.events.slice(0, -1), { ...last, id: 'other', parts: ['word '.repeat(500)] }] };
  assert.deepEqual(texts(merge(table(), long), 'ben', EVENING), []); assert.match(look(merge(table(), long), 'ada', EVENING).notes[0].why, /more words than it says/);
  for (const words of [undefined, 'many', NaN, null]) assert.deepEqual(texts(merge(table(), { ...t, events: [...t.events.slice(0, -1), { ...last, id: 'other', words, parts: ['word '.repeat(500)] }] }), 'ben', EVENING), [], `words: ${words}`);
  for (const wrong of [{ do: 'constructor' }, { at: NaN }, { at: 1e300 }, { by: '' }, { n: 0.5 }, { parts: 'text' }, { parts: [7] }, { parts: [null] }, { do: 'sit', name: 'X' }, { do: 'sit', name: 7, guestSince: null }, { do: 'leave', words: 3 }, { do: 'quiet', person: 'ben', days: -1 }, { do: 'keep' }, { do: 'allow', yes: 'yes' }]) assert.throws(() => merge(t, { ...t, events: [...t.events, { ...last, id: 'other', ...wrong }] }), /no event/);
});
test('without rules of its own a table gives one turn a day, and it appears at the next full hour', () => {
  const plain = openTable({ id: 't9', club: CLUB, subject: 'Notices', question: 'Which defect still ends a case?', starter: who('ada'), at: MONDAY }), t = yes(say(yes(sit(plain, who('ben'), MONDAY + 1)), 'ada', 'First.', MONDAY + HOUR / 2));
  assert.deepEqual(texts(t, 'ben', MONDAY + HOUR - 1), []); assert.deepEqual(texts(t, 'ben', MONDAY + HOUR), ['First.']); assert.equal(look(t, 'ada', MONDAY + HOUR).turnsLeft, 0);
  const u = yes(say(t, 'ben', 'Second.', MONDAY + HOUR)); no(say(u, 'ada', 'Third.', MONDAY + 2 * HOUR), /your one turn for today/, u); yes(say(u, 'ada', 'Third.', MONDAY + DAY));
});
test('a computer whose clock is late still puts its events after all it has heard', () => {
  const t = yes(say(table(), 'ada', 'First.', MONDAY + 5 * HOUR)), later = yes(say(t, 'ben', 'Second.', MONDAY + HOUR)); assert.deepEqual(texts(later, 'ada', EVENING), ['First.', 'Second.']);
});
test('wrong input is an error and no refusal; nothing given is changed', () => {
  const t = table(); for (const wrong of [() => start({ club: { id: 'c' } }), () => start({ club: { ...CLUB, zone: 'Mars/Olympus' } }), () => start({ question: '' }), () => start({ rules: { seats: 12 } }), () => start({ starter: {} }), () => start({ at: 'now' }), () => say(t, 'ada', 5, MONDAY), () => say(t, 'ada', 'x', NaN), () => say({}, 'ada', 'x', MONDAY), () => sit(t, null, MONDAY), () => allow(t, 'x', 'ada', 'yes', MONDAY), () => quiet(t, 'ben', -1, 'x', 'hal', MONDAY), () => carry(t, 'x', 'ada', 'x', MONDAY, 'moon'), () => merge(t, start({ id: 't2' })), () => look(t, undefined, MONDAY)]) assert.throws(wrong, Error);
  const text = JSON.stringify(t); yes(say(t, 'ada', 'x', MONDAY + HOUR)); assert.equal(JSON.stringify(t), text); assert.throws(() => { t.events.push(1); }, TypeError); assert.deepEqual(problemsOf({}), []); assert.equal(RULES.seats.usual, 5);
});
test('every sentence that a visitor was refused with is plain', () => {
  assert.ok(said.size > 40, `${said.size}`); for (const s of said) { assert.match(s, /^[A-Z].*[.]$/); assert.doesNotMatch(s, /[!\u2013\u2014]|undefined|null|NaN|\[object/); assert.ok(s.split(' ').length <= 26, s); }
});
