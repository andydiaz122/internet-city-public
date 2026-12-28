// What stands on the page of the mirror. It is worked out from the evenings every time it is looked at: when an evening goes, everything that rested on it goes with it.
import { blockOf, guessesOf, isDecided, ledgerOf, mirrorOf, nextQuestion, nextStep, oddsOf, threwAway } from '../../sim/self/mirror.js';
import { QUESTIONS, questionOf, roomFor } from '../../sim/self/questions.js';
import { stepOf } from '../../sim/self/steps.js';

const TEN = 10;
const isBlock = ({ value }) => value?.format === 'block/1';
/** The question on the table, as an entry of the vault. There is one at most. */
export const openBlock = (blocks) => blocks.find((entry) => isBlock(entry) && !entry.value.until) ?? null;
/** The room as it is played while a question is on the table: its own small moment gives way to that of the question. */
export const roomAsked = (room, blocks) => { const entry = openBlock(blocks); return entry ? roomFor(room, questionOf(entry.value.question)) : room; };

/**
 * @param {object} o  evenings, blocks: entries of the vault; library; passed: questions that the visitor does not want to be asked
 * @returns `block` the question on the table and `answer`, `odds`, `step` (one sentence to try) for it; `next` the one that could be put; `guesses`; `ledger`
 */
export function mirrorPage({ evenings, blocks, library, passed = [], mode = 'typed' }) {
  const episodes = evenings.map(({ value }) => value), all = blocks.filter(isBlock).map(({ value }) => value), entry = openBlock(blocks), block = entry?.value ?? null;
  const answer = block && mirrorOf({ episodes, block });
  const put = nextQuestion({ blocks: all, episodes, questions: QUESTIONS.filter(({ id }) => !passed.includes(id)), mode });
  return Object.freeze({
    entry, block, answer, asked: block && questionOf(block.question), decided: Boolean(answer && isDecided(answer)), odds: block?.own ? oddsOf({ episodes, block }) : null, step: block && nextStep({ block, episodes }),
    next: put && { ...put, asked: questionOf(put.question), rooms: Object.keys(library.rooms).length }, others: QUESTIONS.filter(({ only }) => (only ?? mode) === mode).length > passed.length + 1,
    guesses: guessesOf(episodes), ledger: ledgerOf(all, episodes),
    quotesFor: (number) => { const it = all.find((one) => one.number === number); return it ? mirrorOf({ episodes, block: it }).quotes : []; },
  });
}

/** The beginning of the sentence is given, and the visitor has written its end. Null when there is none. */
export function sentenceTried(entry, begins, end, at) {
  const words = end.trim();
  return words ? { ...entry.value, step: stepOf({ question: entry.value.question, says: `${begins.replace(/\s*…$/, '')} ${words}`, at }) } : null;
}
/** The sentence that lies on the table on the evening with this seed, or null. A coin says on which evenings, so that it can be told whether it brings anything. */
export function sentenceFor({ evenings, blocks, seed }) {
  const block = openBlock(blocks)?.value;
  return block?.step && nextStep({ block, episodes: evenings.map(({ value }) => value), seed }).onTable ? block.step.says : null;
}

/** An evening goes without being kept. The question it was played for hears that one is missing, and nothing else about it: whoever keeps only what went well would get a kind mirror. */
export function countGone(me, episode) {
  for (const { id, value, at } of me.all('question').filter(isBlock)) {
    const counted = threwAway(value, episode);
    if (counted !== value) me.put('question', counted, { source: 'practice', id, at });
  }
}

const outOfTen = (text) => { const n = Number.parseInt(text, 10); return Number.isFinite(n) && n >= 0 && n <= TEN ? n : null; };
/** The question goes onto the table, with the odds that the visitor gave it. Half an answer about them is none. */
export function putOnTable({ next, trigger, control, at, mode = 'typed' }) {
  const own = { trigger: outOfTen(trigger), control: outOfTen(control) };
  return blockOf({ question: next.question, expects: next.expects, number: next.number, own: own.trigger === null || own.control === null ? null : own, at, mode });
}
