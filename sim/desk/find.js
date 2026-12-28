// Which of the rooms helps with what lies before somebody. A room says in its own file what it is for: `purpose`, and beside it
// `for` (kinds of occasion, occasions.js), `does` (what else one can practise there) and `not` (what it is not, as sentences).
// Where a room does not say it, title and task are read like a wish, and count for less.
//
// Every room comes with what is the same and with what is different. Nothing fits well is an answer too.
import { PURPOSES, partsIn, slotsIn } from '../room.js';
import { occasionOf, roleOf } from './occasions.js';
import { asSentence, spelled } from './words.js';
import { readingOf } from './wish.js';

const freeze = Object.freeze;
export const ROOMS_AT_MOST = 3;
/** How much each likeness counts, and below which sum a room is not offered. [J] */
const WEIGHT = freeze({ kind: 0.55, wants: 0.3, many: 0.15 });
const ENOUGH = 0.5;
/** Saying no or asking is much the same wherever it is done, and what one has to tell is not. So where the desk has not understood the occasion only a room for one of these is offered, and it says so. [J] */
const CARRIES = new Set(['refuse', 'ask', 'persuade']);
const CARRIED = 0.6;

const TO = freeze({ tell: 'say something', ask: 'ask for something', refuse: 'say no', report: 'report something', leave: 'leave', listen: 'listen', 'get-to-know': 'get to know somebody', persuade: 'convince somebody', 'be-examined': 'answer questions' });
const THERE = freeze({
  tell: 'You have something to say there', ask: 'You ask for something there, and somebody else decides', refuse: 'Somebody wants something from you there, and you can say no', report: 'You report something there, and somebody takes it down', leave: 'You leave there, and say so',
  listen: 'Somebody has something to tell there, and you listen', 'get-to-know': 'You sit with people there whom you do not know', persuade: 'You explain something there to somebody who has doubts', 'be-examined': 'You are asked questions there',
});
/** Things that are practised in much the same way. */
const NEAR = freeze([['tell', 'leave', 'refuse', 'report'], ['ask', 'persuade'], ['get-to-know', 'listen']]);
const near = (a, b) => NEAR.some((group) => group.includes(a) && group.includes(b));
const AT_WORK = new Set(['job-interview', 'pay-talk', 'giving-notice', 'first-day', 'work-conflict', 'meeting']);

/** What a room is for, by its own words or by what can be read out of them. */
export function isFor(room) {
  const known = (Array.isArray(room.for) ? room.for : []).filter(occasionOf);
  const read = known.length ? null : readingOf([room.title, room.about, room.you?.task].filter(Boolean).map(asSentence).join(' ')).kind?.value;
  // A table of three or more whom one is to get to know is an evening among people, whatever its title says.
  const table = room.purpose === 'get-to-know' && room.people?.length > 2 ? 'group' : null;
  return freeze({ kinds: freeze(known.length ? known : [...new Set([read, table])].filter(Boolean)), said: known.length > 0, does: freeze([...new Set([room.purpose, ...(room.does ?? [])])].filter((id) => PURPOSES.includes(id))) });
}

function kindScore(kind, { kinds, said }) {
  if (!kind) return null;
  if (kinds.includes(kind.value)) return (said ? 1 : 0.75) * (kind.sure ? 1 : 0.9);
  const mine = occasionOf(kind.value);
  return kinds.some((id) => occasionOf(id).opposite === mine.opposite) ? 0.4 : 0;
}
const wantScore = (wants, does) => (!wants ? null : does[0] === wants.value ? 1 : does.includes(wants.value) ? 0.85 : does.some((id) => near(id, wants.value)) ? 0.4 : 0);
function manyScore(many, there) {
  if (!many) return null;
  if (many.value === 'several' && there > 1) return 1;
  const mine = many.value === 'several' ? 3 : many.value;
  return mine === there ? 1 : mine > 1 && there > 1 ? 0.7 : 0.1;
}
/** What is not known counts neither for a room nor against it; only the occasion has to be known, or the thing to be one that carries over. */
function sumOf(scores, wants) {
  if (scores.kind === null) return scores.wants === 1 && wants.sure && CARRIES.has(wants.value) ? CARRIED : 0;
  const known = Object.entries(scores).filter(([, score]) => score !== null);
  const weight = known.reduce((sum, [name]) => sum + WEIGHT[name], 0);
  return weight ? known.reduce((sum, [name, score]) => sum + WEIGHT[name] * score, 0) / weight : 0;
}

const LATER = /\b(?:second|final|last|panel|third)\b/i;
/** The part of an evening that is most like it: as many people, and for a second talk not the first part. */
function partFor(room, reading) {
  const parts = partsIn(room);
  const sizes = parts.map((part) => (part.people ?? room.people).length);
  const scores = sizes.map((size, i) => (manyScore(reading.many, size) ?? 0.5) + (parts.length > 1 && i > 0 && LATER.test(reading.kind?.quote ?? '') ? 0.6 : 0));
  const part = scores.indexOf(Math.max(...scores));
  return { part, size: sizes[part] };
}

const people = (count) => (count === 1 ? 'one person' : `${spelled(count)} people`);
const lifeIn = (one, library) => (typeof one === 'string' ? library.lives?.[one] : { ...library.lives?.[one.life], ...one });
const ON_CARD = freeze({ company: 'the firm', town: 'the town', job: 'your job', field: 'your field' });

/** How somebody opposite differs from most, by the figures in their file. */
function mannerOf(room, part, library) {
  const there = partsIn(room)[part].people ?? room.people;
  const life = there.length === 1 ? lifeIn(there[0], library) : null;
  const kind = (life?.temper?.kind ?? 0) + (room.warmth?.[life?.id] ?? 0);
  const who = { she: 'She', he: 'He', they: 'They' }[life?.they] ?? 'They';
  const is = who === 'They' ? 'are' : 'is';
  return kind <= -0.2 ? `${who} ${is} stricter than most` : kind >= 0.5 ? `${who} ${is} friendlier than most` : null;
}

function sentences(wish, reading, room, found, library) {
  const { is, part, size, scores } = found;
  const kind = reading.kind && occasionOf(reading.kind.value);
  const other = is.kinds.length ? occasionOf(is.kinds[0]) : null;
  const [who] = reading.who, mine = who?.sure && roleOf(who.value), theirs = size === 1 && scores.kind >= 0.6 && roleOf(other?.opposite);
  const slots = slotsIn(room, library);
  const named = Object.keys(ON_CARD).filter((slot) => wish.card?.[slot] && slots.has(slot));
  const unnamed = AT_WORK.has(reading.kind?.value) && !['job', 'field', 'company'].some((slot) => slots.has(slot));
  const because = [
    scores.kind >= 0.6 && `It is ${kind.is}, like yours`, scores.wants >= 0.85 ? THERE[reading.wants.value] : THERE[room.purpose],
    size === 1 ? 'You sit opposite one person' : `You sit at a table with ${people(size)}`, named.length > 0 && `They name ${named.map((slot) => ON_CARD[slot]).join(' and ')}`,
  ];
  const differs = [
    !kind && other && `This is ${other.is}. I cannot tell whether yours is like it`, kind && scores.kind < 0.6 && other && `Yours is ${kind.is}, this is ${other.is}`, reading.wants && scores.wants < 0.85 && `You want to ${TO[reading.wants.value]}, and this room is there to ${TO[room.purpose]}`,
    mine && theirs && mine.is !== theirs.is && `With you it is ${mine.is}, here it is ${theirs.is}`, scores.many !== null && scores.many < 1 && `With you it is ${reading.many.value === 'several' ? 'several people' : people(reading.many.value)}, here it is ${people(size)}`, unnamed && 'They know nothing about your firm or your trade', mannerOf(room, part, library), ...(room.not ?? []),
  ];
  const join = (list) => list.filter(Boolean).map(asSentence).join(' ');
  return { because: join(because), differs: join(differs) };
}

/**
 * Up to three rooms, the one that fits best first. None is a real answer.
 * @param {object} wish     wish/1
 * @param {object} library  the shelves, with `rooms`
 * @returns {{ room: string, part: number, fits: number, because: string, differs: string }[]}  `room` its id, `fits` from 0 to 1:
 *   for the order and never for the page
 */
export function findRooms(wish, library) {
  const reading = readingOf(wish);
  if (!reading.kind && !reading.wants) return freeze([]);
  return freeze(Object.values(library.rooms ?? {}).map((room) => {
    const is = isFor(room);
    const { part, size } = partFor(room, reading);
    const scores = { kind: kindScore(reading.kind, is), wants: wantScore(reading.wants, is.does), many: manyScore(reading.many, size) };
    return { room, is, part, size, scores, fits: sumOf(scores, reading.wants) };
  }).filter(({ fits, scores }) => fits >= ENOUGH && scores.kind !== 0).sort((a, b) => b.fits - a.fits || (a.room.id < b.room.id ? -1 : 1)).slice(0, ROOMS_AT_MOST)
    .map((found) => freeze({ room: found.room.id, part: found.part, fits: Math.round(100 * found.fits) / 100, ...sentences(wish, reading, found.room, found, library) })));
}

/** What the desk says when there is no room for it: that there is none, and what one can do. */
export function noneFor(wish) {
  const { kind } = readingOf(wish);
  return kind ? `There is no room here for ${occasionOf(kind.value).is}. You can have one written, by any assistant; you see first what you would give it, and nothing goes there by itself.`
    : 'I cannot tell from this what lies before you. Who will be there, and what do you want to say or do?';
}
