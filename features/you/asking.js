// One question after the other: locks two guesses before a question is shown, settles them with the answer, and goes on. It knows nothing of paper.
import { keyOf } from './questions.js';
import { choose } from './sitting.js';

const REST = 30 * 60_000; // ms: whoever comes back later than this begins a new sitting
const BLINK = 300; // ms after an answer in which nothing is taken, so that a double click does not answer a question nobody has read

/** @param {{questions:object, book:object, now?:()=>number, toss?:()=>number, changed?:()=>void}} o */
export function createAsking({ questions, book, now = Date.now, toss = Math.random, changed = () => {} }) {
  const { forecasts } = questions, round = { done: 0, repeats: 0, block: null };
  let step = null, locked = null, basis = null, last = null, answeredAt = -Infinity, busyAt = -Infinity, seed = Math.floor(toss() * 2 ** 31);
  const same = (a, b) => a?.kind === b.kind && a.kind === 'question' && keyOf(a.item) === keyOf(b.item) && a.before === b.before;
  /** The two things of a pair change places for every second visitor, or a stranger could do better than toss a coin. */
  const turned = (item) => (toss() < 0.5 ? { ...item, marks: [...item.marks].reverse() } : item);

  function ask() {
    if (!book.ready) return;
    const known = book.known, next = choose({ questions, known, answers: book.answers(), skipped: book.skipped, count: book.count, now: now(), seed, ...round });
    if (same(step, next) && basis === known) return;
    if (next.board === 'taste') next.item = same(step, next) ? step.item : turned(next.item);
    [step, basis] = [next, known];
    locked = next.kind === 'question' && next.counted ? forecasts.lock(next.item, known, now()) : null;
    changed();
  }
  function begin() {
    if (now() - busyAt > REST) { Object.assign(round, { done: 0, repeats: 0, block: null }); last = null; seed = Math.floor(toss() * 2 ** 31); }
    busyAt = now();
    ask();
  }
  /** @returns {boolean} whether the answer was taken */
  function answer(value) {
    if (step?.kind !== 'question' || now() - answeredAt < BLINK || !questions.answers(step.item).some((a) => a.value === value)) return false;
    const { item, board, before, block } = step;
    last = { item, board, value, before, block, settled: locked && forecasts.settle(locked, value) };
    answeredAt = busyAt = now();
    if (before !== undefined) { book.keepAgain({ item, board, value, before }); round.repeats++; } else book.keep({ item, board, value, locked, now: answeredAt });
    if (block !== 'deeds') round.done++;
    ask();
    return true;
  }
  function skip() {
    if (step?.kind !== 'question' || now() - answeredAt < BLINK) return false;
    answeredAt = busyAt = now();
    last = null;
    if (step.before !== undefined) round.repeats = Infinity; else book.skip(step.item);
    ask();
    return true;
  }
  /** Ten more in the same sitting. What was asked a second time is not counted anew. */
  function goOn(block) { busyAt = now(); Object.assign(round, { done: 0, block }); ask(); changed(); }
  return {
    ask, begin, answer, skip, goOn,
    skippedAgain() { book.unskip(); goOn(null); },
    get step() { return step; }, get locked() { return locked; }, get last() { return last; }, get round() { return { ...round }; },
  };
}
