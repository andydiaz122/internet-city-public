// Somebody else in the visitor's chair: a way to sit at a table that asks as often as the visitor did and talks as long.
// It is made of a dozen numbers from one evening. It knows nothing else about the visitor, and it says so itself.
// What the visitor says it gets wrong stands on its list. That list is kept and shown; it never quietly corrects a number.
import { drained, evening, graphsOf, quietOf, RUN, wordShareOf } from './run.js';
import { countsOf } from '../measure.js';
import { wayOf } from './strategies.js';

const freeze = Object.freeze;
export const NOT_YOU = 'This is not you. It asks as often as you and talks as long as you.';
/** Whoever is asked by name answers most of the time. */
const USUAL = 0.9;
/** How much of a usual guest is in a share that was seen only once or twice: as much as two more cases would weigh [J]. */
const CASES = 2;
const shareOf = (seen, of, usual) => (seen + CASES * usual) / (of + CASES);
const kept = (value) => Math.min(1, Math.max(0, value));

/** Whoever says nothing more for this long, while the others go on, has fallen silent [J]. */
const SILENT_FOR = 75;

/** One evening without a question does not show that there never is one. So each kind counts half a case more than was seen (Jeffreys). */
const HALF = 0.5;
/** Of all remarks, how many were what. A question may come in answer to a question, and a story may come unasked. */
function sharesFrom({ turns, questions = 0, askedOn = 0, ownStory = 0, hedged = 0 }) {
  const share = (seen) => (Math.max(0, seen) + HALF) / (turns + 2 * HALF);
  return freeze({ asksOn: share(askedOn), asks: share(questions - askedOn), tellsOwn: share(ownStory), hedges: share(hedged) });
}

/**
 * A way with the shares of an evening.
 * @param {object} counts  what `countsOf` gives: turns, of, words, questions, askedOn, ownStory, hedged, asked, answered
 * @param {object} o       `quiet` from `quietOf`; `left` after how many turns at the table they went; `wrongs`; `with` numbers found by trying (`fitted`)
 */
export function standIn(counts, { quiet, left, wrongs = [], with: found = {} } = {}) {
  const { turns, of, words, asked = 0, answered = 0 } = counts;
  const manner = !turns ? { answers: 0 } : {
    answers: kept(shareOf(answered, asked, USUAL)), speaks: kept(Math.max(0, turns - answered) / Math.max(1, of - turns - asked)),
    does: freeze({ views: 1, talks: 1 }), shares: sharesFrom(counts), words, ...found,
  };
  const way = wayOf({ id: 'somebody else in your chair', says: NOT_YOU, ...manner, ...(quiet?.for >= SILENT_FOR && turns ? { quietAfter: quiet.after } : {}), ...(left ? { leaves: left } : {}) });
  return freeze(Object.assign((...now) => way(...now), { id: way.id, says: NOT_YOU, manner: way.manner, counts: freeze({ ...counts }), options: freeze({ quiet, left, with: found }), wrongs: freeze([...wrongs]) }));
}

/** "I would not leave there": it goes on the open list of what the stand-in gets wrong. The stand-in stays as it is. */
export const wrong = (one, what) => standIn(one.counts, { ...one.options, wrongs: [...one.wrongs, String(what).trim()].filter(Boolean) });

/** What it is, and what it gets wrong, in words to be shown beside it. */
export const aboutStandIn = ({ wrongs }) => [NOT_YOU, ...(wrongs.length ? [`You said that it gets ${wrongs.length === 1 ? 'one thing' : `${wrongs.length} things`} wrong: ${wrongs.map((one) => `"${one}"`).join(', ')}.`] : [])].join(' ');

const TRIES = 60;
const odds = (share) => Math.log(Math.max(0.005, share) / Math.max(0.005, 1 - share));
const chance = (odd) => 1 / (1 + Math.exp(-odd));

/** The same manner with every number moved a step towards what was counted on the evening. The steps grow smaller. */
function nearer({ speaks, shares, words }, wanted, got, step) {
  if (!got.turns) return { speaks: chance(odds(speaks) + step), shares, words };
  const [goal, now] = [sharesFrom(wanted), sharesFrom(got)];
  const next = Object.fromEntries(Object.keys(shares).map((what) => [what, Math.min(1, Math.max(0.2 * goal[what], shares[what] + step * (goal[what] - now[what])))]));
  const all = Object.values(next).reduce((a, b) => a + b, 0);
  return {
    speaks: chance(odds(speaks) + step * (odds(wanted.turns / wanted.of) - odds(got.turns / got.of))),
    shares: all > 1 ? Object.fromEntries(Object.entries(next).map(([what, share]) => [what, share / all])) : next,
    words: words * Math.exp(step * Math.max(-0.7, Math.min(0.7, Math.log(wanted.words / got.words)))),
  };
}
const between = (list, of) => list.reduce((sum, one) => sum + of(one), 0) / list.length;
/** The middle of the later steps: a single one still carries the luck of its evening. */
const settled = (steps) => ({
  speaks: between(steps, (one) => one.speaks), words: Math.exp(between(steps, (one) => Math.log(one.words))),
  shares: freeze(Object.fromEntries(Object.keys(steps[0].shares).map((what) => [what, between(steps, (one) => one.shares[what])]))),
});

/**
 * A stand-in that comes to the visitor's numbers on average. They cannot simply be put in: whoever speaks is asked more
 * and answers more, and not every remark is possible at every moment. So it plays evening after evening, and after each
 * one its numbers are moved a little towards the visitor's (Robbins and Monro's way of finding a root under luck).
 */
export function* fitted(counts, { room, library, quiet, left, wrongs, seed = 'fit', vary = [], card, mode = 'typed', floor, heart, graphs = graphsOf(room, library, { vary, card }) }) {
  const first = standIn(counts, { quiet, left, wrongs });
  if (!counts.turns || !counts.of || !counts.words) return first;
  let now = first.manner;
  const steps = [];
  for (let i = 0; i < TRIES; i++) {
    const way = standIn(counts, { quiet, left, with: now });
    const { events } = yield* evening({ room, library, graphs, way, seed: `${RUN}${seed} fit ${i}`, vary, card, mode, floor, heart });
    now = nearer(now, counts, countsOf(events), 1 / (1 + i / 6));
    if (i >= TRIES / 3) steps.push(now);
  }
  return standIn(counts, { quiet, left, wrongs, with: settled(steps) });
}
export const standInFor = (counts, options) => drained(fitted(counts, options));

/** Everything about an evening that a stand-in is made of, from the events of a play. */
export function madeFrom(events, { mode = 'typed' } = {}) {
  const counts = countsOf(events, { mode });
  const joined = events.find((event) => event.who === 'you' && (event.what === 'sits-down' || event.kind === 'line'))?.turn ?? 0;
  const last = events.filter((event) => event.who === 'you' && ['sits-down', 'gets-up', 'leaves'].includes(event.what)).at(-1); // an evening ends as well when somebody only gets up
  return freeze({ counts: freeze({ ...counts, wordShare: wordShareOf(events) }), quiet: quietOf(events), left: last && last.what !== 'sits-down' ? last.turn - joined : undefined });
}
