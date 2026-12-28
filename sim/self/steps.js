// One step further than a sentence about oneself: one sentence to try, and whether what shows here also shows outside.
//
// The visitor finishes the sentence ("If somebody doubts me, I first …"). In half of the next evenings it lies on the table,
// and a coin says in which. So it is found out in the same way as everything else whether it brings anything; if it does
// not, it goes, and the page says so. For the real days a forecast is written down beforehand, and the days decide.
import { luck } from '../chance.js';
import { playsOf } from './pairs.js';
import { questionOf, reversed } from './questions.js';
import { GATE, evidenceOneWay, held, tooManyThrown } from './test.js';

const freeze = Object.freeze;
const sum = (list) => list.reduce((all, x) => all + x, 0);

/**
 * After so many evenings a sentence that shows no trace is withdrawn; with a trace it may stay for as many again [J]. That is
 * hard on good sentences: of those that turn 60 of 100 into 30, 63 of 100 go like this. So the page does not call them useless.
 */
export const TRY = 20;

/** The sentence as it lies in the block of its question. `aims` says what it is for: that the thing comes less often, or more often. */
export const stepOf = ({ question, says, at, aims = reversed(questionOf(question).expects) }) => freeze({ says, aims, since: at });

/** Whether the sentence lies on the table this evening. It is a coin of the evening's own luck, so nothing has to be kept about it, and nobody can choose. */
export const onTable = ({ since }, seed) => luck(seed)('the sentence lies on the table', since) < 0.5;

/** What the visitor did at the moments of one evening. The quiet twins are left out: the sentence is not about them. */
function eveningOf(episode, question, step) {
  const came = (episode.moments ?? []).filter((one) => one.moment === question.moment && one.side === 'trigger' && !one.plain && one.did !== null);
  const did = came.filter((one) => one.did).length;
  return { with: onTable(step, episode.seed ?? episode.parts?.[0]?.seed), did, of: came.length };
}

/**
 * E for "it helps". Evenings on which the thing came equally often are put together, whether the sentence lay there or not:
 * among them the coin alone says which had it. Much on an evening without and little on an evening with it speak for the
 * sentence. One that turns 60 of 100 into 30 shows like this for 25 of 100 people within 20 evenings (compared like the pairs,
 * without the wanted direction, for 9); one that does nothing seems to help 1 of 100.
 */
function evidenceOfStep(evenings, aims) {
  const alike = new Map();
  for (const evening of evenings) {
    const share = evening.did / evening.of;
    if (share === 0.5) continue;
    const wanted = (share < 0.5) === (aims === 'less');
    const { s, f } = alike.get(share) ?? { s: 0, f: 0 };
    alike.set(share, evening.with === wanted ? { s: s + 1, f } : { s, f: f + 1 });
  }
  return [...alike.values()].reduce((e, { s, f }) => e * evidenceOneWay(s, f), 1);
}

/** The evenings of the try itself. Once it is decided the sentence lies nowhere, so what comes afterwards tells nothing about it. */
function untilDecided(evenings, aims) {
  const decided = (n) => { const e = evidenceOfStep(evenings.slice(0, n), aims); return e >= GATE.sentence || n >= 2 * TRY || (n >= TRY && e < GATE.trace); };
  const last = evenings.findIndex((_, i) => decided(i + 1));
  return last < 0 ? evenings : evenings.slice(0, last + 1);
}

/** What has become of a sentence on the table: `trying`, `helps` or `withdrawn`, with the counts on both sides. `until` is the day on which its question was closed. */
export function tryOf({ step, question, episodes, mode, until }) {
  const played = playsOf(episodes, { since: step.since, until, mode }).plays.map((episode) => eveningOf(episode, question, step)).filter(({ of }) => of > 0);
  const evenings = untilDecided(played, step.aims);
  const e = evidenceOfStep(evenings, step.aims);
  const count = (is) => { const some = evenings.filter((one) => one.with === is); return freeze({ evenings: some.length, did: sum(some.map(({ did }) => did)), of: sum(some.map(({ of }) => of)) }); };
  const [on, off] = [count(true), count(false)];
  const shows = e >= GATE.sentence, unfair = tooManyThrown(step.thrown ?? 0, evenings.length);
  const over = evenings.length >= 2 * TRY || (evenings.length >= TRY && e < GATE.trace);
  const state = shows && !unfair ? 'helps' : shows || over ? 'withdrawn' : 'trying';
  const counts = `With the sentence on the table you ${question.did} in ${on.did} of ${on.of} such moments, on ${on.evenings} evenings; without it in ${off.did} of ${off.of}, on ${off.evenings}.`;
  const said = {
    trying: { sentence: 'Whether the sentence brings anything, I cannot tell yet.', small: evenings.length ? counts : 'It lies on the table in half of the evenings. A coin says in which.' },
    helps: { sentence: counts, small: 'If the sentence did nothing, at most 5 of 100 would get this far. Seen on this stage only.' },
    withdrawn: unfair
      ? { sentence: 'The sentence goes from the table. Whether it brought anything, I cannot tell.', small: `${step.thrown} evenings were thrown away meanwhile, so what is left is no fair comparison. ${counts}` }
      : { sentence: 'The sentence goes from the table. It brought nothing that can be told from luck.', small: `${counts} It may still be a good sentence. Here it did not show.` },
  }[state];
  return freeze({ state, says: step.says, evenings: evenings.length, e, on, off, ...said });
}

/**
 * The odds for a real day, out of an answer of the mirror: how likely it is at such a moment (`pattern`), and how likely
 * it is anyway (`usual`). They stand as far apart as the difference is likely to be, and not as far as it was counted.
 */
export function forecastFrom({ trigger, control, likely, pairs }) {
  const middle = (trigger.did / trigger.of + control.did / control.of) / 2;
  const way = Math.sign(trigger.did / trigger.of - control.did / control.of);
  const at = (side) => Math.round(100 * held(middle + (side * way * Math.abs(likely)) / 2)) / 100;
  return pairs.of ? freeze({ pattern: at(1), usual: at(-1) }) : null;
}

/** So many occasions at least before anything is said about real days [J]. */
const OCCASIONS = 8;
/**
 * Whether it happens outside as often as the stage says: `[{ pattern, usual, locked, told, came }]`, one for each real occasion. A forecast counts
 * only if it was locked before the day was told. Each multiplies E by the odds of the pattern against the usual ones. If the
 * usual odds are right, E hardly ever reaches 20; if those of the pattern are right, it hardly ever falls to a twentieth.
 */
export function outsideOf(forecasts) {
  const days = forecasts.filter(({ locked, told, came }) => typeof came === 'boolean' && locked < told);
  const factor = ({ pattern, usual, came }) => (came ? held(pattern) / held(usual) : (1 - held(pattern)) / (1 - held(usual)));
  const e = Math.exp(sum(days.map((day) => Math.log(factor(day)))));
  const came = days.filter((day) => day.came).length;
  const expected = freeze({ pattern: Math.round(sum(days.map(({ pattern }) => pattern))), usual: Math.round(sum(days.map(({ usual }) => usual))) });
  const state = !days.length ? 'none' : days.length < OCCASIONS ? 'too-few' : e >= GATE.sentence ? 'holds' : e <= 1 / GATE.sentence ? 'does-not-hold' : 'cannot-tell';
  const counts = `On ${days.length} real occasions it happened ${came} times. The stage had said ${expected.pattern} for such moments, and ${expected.usual} for quiet ones.`;
  const sentence = {
    none: 'Nothing from outside yet.', 'too-few': 'Too few real days to say anything.', 'cannot-tell': 'Whether it holds outside, I cannot tell.',
    holds: `${counts} So the stage was right about such moments.`, 'does-not-hold': `${counts} So the stage was wrong about such moments.`,
  }[state];
  // Whoever does it as often at every moment out there gets this answer too: the quiet moments outside were not counted, so nothing is said about a difference.
  const small = { 'too-few': counts, 'cannot-tell': counts, holds: 'Whether it is any different at quiet moments out there, these days do not tell.' }[state] ?? '';
  return freeze({ state, e, came, of: days.length, expected, sentence, small, left: forecasts.length - days.length });
}
