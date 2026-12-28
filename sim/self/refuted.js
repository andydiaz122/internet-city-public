// What would refute the mirror, written down before the first real evening: a habit that showed in the odd rooms forecasts
// the even ones no better than "there is no difference", or somebody else's habits forecast them as well. Then the town is
// a place to practise and not a mirror, and has to say so.
import { pairsOf, playsOf, tallyOf } from './pairs.js';
import { QUESTIONS } from './questions.js';
import { GATE, evidence } from './test.js';

const freeze = Object.freeze;
const sum = (list) => list.reduce((all, x) => all + x, 0);
/**
 * So many differing pairs in the even rooms are needed before anything is said. A clear habit (60 against 30) that left a
 * trace in the odd rooms is then refuted by bad luck in 6 of 100 cases, a strong one (60 against 15) in none, a slight one
 * (60 against 45) in 40. That is on purpose: the mark is strict with the town, not with the visitor.
 */
const ENOUGH = 30;
const LEAST_ROOMS = 4;
/** The weight that sim/self/test.js gives to what came before, so that a few pairs do not make a certainty. */
const BEFORE = 2;

/** For every question what it showed in the odd rooms and what in the even ones. The rooms are numbered as they were first played. */
function halvesOf(episodes, mode) {
  const { plays } = playsOf(episodes, { mode });
  const rooms = [...new Set(plays.map(({ room }) => room))];
  const pairs = (question, odd) => tallyOf(plays.filter(({ room }) => (rooms.indexOf(room) % 2 === 0) === odd).flatMap((play) => pairsOf(play, question)), 'more');
  return { rooms: rooms.length, questions: QUESTIONS.map((question) => freeze({ id: question.id, odd: pairs(question, true), even: pairs(question, false) })) };
}

/** The habits that showed in the odd rooms: of the pairs that differ, in which share it was the moment and not its twin. What left no trace forecasts "no difference". */
function habitsIn(questions) {
  const shown = questions.filter(({ odd: { s, f } }) => evidence(s, f) >= GATE.trace);
  return new Map(shown.map(({ id, odd: { s, f } }) => [id, (s + BEFORE) / (s + f + 2 * BEFORE)]));
}
/** ln of how much better these habits forecast the pairs of the even rooms than "no difference" does. */
const weightOf = (habits, questions) => sum(questions.filter(({ id }) => habits.has(id)).map(({ id, even }) => even.s * Math.log(2 * habits.get(id)) + even.f * Math.log(2 * (1 - habits.get(id)))));

/**
 * Is it them? `others` holds the evenings of other people, a list for each.
 * @returns `state`: `holds` when the habits from the odd rooms forecast the even ones (E of 20) and do so twenty times
 *   better than the habits of the others; `refuted` when they do not help at all, or when those of the others do as well;
 *   `nothing-to-try` when the odd rooms showed no habit; else `cannot-tell`. `e` is the weight of one's own habits, `others` those of the others.
 */
export function refuted(episodes, { others = [], mode = 'typed' } = {}) {
  const { rooms, questions } = halvesOf(episodes, mode);
  const habits = habitsIn(questions);
  const forecasts = sum(questions.filter(({ id }) => habits.has(id)).map(({ even }) => even.s + even.f));
  const own = Math.exp(weightOf(habits, questions));
  const theirs = others.map((them) => Math.exp(weightOf(habitsIn(halvesOf(them, mode).questions), questions)));
  const rest = theirs.length ? sum(theirs) / theirs.length : 0;
  // Where the odd rooms showed no habit, it takes as many pairs altogether before that means anything.
  const looked = habits.size ? forecasts : sum(questions.map(({ even }) => even.s + even.f));
  const few = rooms < LEAST_ROOMS || looked < ENOUGH;
  const state = few ? 'cannot-tell' : !habits.size ? 'nothing-to-try' : own <= 1 || own <= rest ? 'refuted' : own >= GATE.sentence && own >= GATE.sentence * rest ? 'holds' : 'cannot-tell';
  const sentence = {
    holds: `What showed in every second room helped to forecast the others${others.length ? ', and the habits of other people did not do as well' : ''}. So it goes along from room to room.`,
    refuted: 'What showed in every second room did not help to forecast the others. So this is a place to practise, and no mirror.',
    'nothing-to-try': 'Nothing showed in every second room, so there was nothing to try on the others.',
    'cannot-tell': 'Whether it goes along from room to room, I cannot tell.',
  }[state];
  return freeze({ state, e: own, others: freeze(theirs), habits: freeze([...habits.keys()]), rooms, forecasts, sentence });
}
