// Two explanations for the same evening: "You wait to be asked." "You say nothing as soon as there are more than three."
// Both fit what was seen. Then the next room is the one in which they would lead to different evenings. Two stand-ins are
// sent through all rooms to find it. What they do there proves nothing about the visitor. Only the visitor's own evening
// in that room can.
import { luckOf } from './luck.js';
import { drained, gettingReady, runsOf, valueOf } from './run.js';
import { wayOf } from './strategies.js';

const freeze = Object.freeze;
const round = (value) => Math.round(value * 1000) / 1000;

/** Explanations that come up again and again, as ways to sit at a table. Two that explain the same evening must come to about the same counts on it. */
export const EXPLANATIONS = freeze({
  'waits to be asked': wayOf({ id: 'waits to be asked', says: 'You wait to be asked.', answers: 0.95 }),
  'quiet among many': wayOf({ id: 'quiet among many', says: 'You say nothing as soon as there are more than two others.', speaks: 0.3, does: { asksOn: 1, views: 1, tells: 1 }, atMost: 2 }),
  'gives way when doubted': wayOf({ id: 'gives way when doubted', says: 'You take back what you said when somebody doubts it.', speaks: 0.2, does: { views: 2, tells: 1 }, holds: 'yields' }),
  'hedges anyway': wayOf({ id: 'hedges anyway', says: 'You put a maybe on a good part of what you say, whether somebody doubts it or not.', speaks: 0.2, does: { hedges: 1, views: 1, tells: 1 } }),
  'tires early': wayOf({ id: 'tires early', says: 'You talk like the others at first, and then you run out.', speaks: 0.25, does: { asksOn: 1, views: 1, tells: 1 }, quietAfter: 75 }),
});

const SEEN = freeze({
  turnShare: 'your part of all remarks', words: 'words in one remark of yours', questions: 'questions you asked', askedOn: 'times you asked on', ownStory: 'things of your own you told', hedged: 'remarks with a maybe',
});

/** For a small moment: how much more often it was answered in its own way when it happened than when only its quiet twin did. */
const pairValue = (moment) => (one) => {
  const rate = (side) => { const seen = one.moments.filter((played) => played.moment === moment && played.side === side && played.did !== null); return seen.length ? seen.filter((played) => played.did).length / seen.length : null; };
  const [loud, quiet] = [rate('trigger'), rate('control')];
  return loud === null || quiet === null ? null : loud - quiet;
};

/** What could tell them apart in this room: the plain counts, and each of its small moments beside its quiet twin. */
const signsIn = (room, library) => [
  ...Object.entries(SEEN).map(([count, is]) => ({ count, is, of: (one) => valueOf(one, count) })),
  ...(room.moments ?? []).filter((one) => !one.plain).map((one) => library.moments.find(({ id }) => id === (one.id ?? one))).filter(Boolean).map(({ id }) => ({ count: `pair:${id}`, is: `what you do after "${id}" and after its quiet twin`, of: pairValue(id) })),
];

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const spread = (list) => { const m = mean(list); return mean(list.map((value) => (value - m) ** 2)); };
/** Of all pairs of one evening of each: how much more often the same one lies higher. 0 is no difference, 1 never overlaps. */
function apartness(a, b) {
  let sum = 0;
  for (const x of a) for (const y of b) sum += Math.sign(x - y);
  return Math.abs(sum) / (a.length * b.length);
}
const NINE_OF_TEN = 1.2816;
/** So many evenings until nine of ten times the right one is picked, if everything were as in our rules. */
function evenings(a, b) {
  const gap = Math.abs(mean(a) - mean(b));
  return gap ? Math.max(1, Math.ceil(((2 * NINE_OF_TEN) ** 2 * (spread(a) + spread(b))) / 2 / gap ** 2)) : Infinity;
}

const FEWEST = 40;
/** Under this they overlap too much for one evening to say anything [J]. */
const CLEAR = 0.6;

/**
 * The room in which two explanations differ most, and by what.
 * @param {object} question `one` and `other`: ways with `says`, from `EXPLANATIONS` or of one's own (`wayOf`)
 * @param {object[]} rooms   room files
 * @param {object} o         `evenings` for each of the two in each room; `seed`, `mode`
 */
export function* findingNext({ one, other }, rooms, library, { evenings: many = 100, seed = 'next', mode = 'typed' } = {}) {
  const found = [];
  for (const room of rooms) {
    const how = { room, library, evenings: many, seed, mode, reads: false, graphs: yield* gettingReady(room, library) };
    const [a, b] = [yield* runsOf({ ...how, strategy: one }), yield* runsOf({ ...how, strategy: other })];
    for (const { count, is, of } of signsIn(room, library)) {
      const [x, y] = [a, b].map((runs) => runs.evenings.map(of).filter(Number.isFinite));
      if (Math.min(x.length, y.length) < FEWEST) continue;
      const band = (runs) => { const { low, middle, high } = luckOf(runs, of); return freeze({ low, middle, high }); };
      found.push(freeze({ room: room.id, title: room.title, count, is, apart: round(apartness(x, y)), evenings: evenings(x, y), one: band(a), other: band(b) }));
    }
  }
  const sorted = found.sort((x, y) => y.apart - x.apart || x.evenings - y.evenings);
  const best = sorted[0]?.apart >= CLEAR ? sorted[0] : null;
  const perRoom = rooms.map(({ id }) => sorted.find((sign) => sign.room === id)).filter(Boolean);
  return freeze({
    format: 'next/1', about: 'two explanations in our rooms, not the visitor', room: best?.room ?? null, best, rooms: freeze(perRoom), all: freeze(sorted),
    // Which of the two fits is not known here, and it is not said.
    says: `Two explanations: "${one.says}" Or: "${other.says}" ${best ? `"${best.title}" tells them apart best: ${best.is}, ${shown(best, best.one)} for the first and ${shown(best, best.other)} for the second. Only your own evening there counts.` : 'No room here tells the two apart in one evening.'}`,
  });
}
const shown = ({ count }, { low, high }) => (count === 'turnShare' ? `${Math.round(100 * low)} to ${Math.round(100 * high)} of 100` : `${round(low)} to ${round(high)}`);
export const nextRoom = (question, rooms, library, options) => drained(findingNext(question, rooms, library, options));
