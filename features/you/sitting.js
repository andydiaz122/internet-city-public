// What comes next in a sitting: yesterday first, then ten lines, then an offer to stop. forecast.js decides which line it is; this only tells it what not to ask.
import { DAY, dayOf, keyOf } from './questions.js';

export const ROUND = 10; // lines before the offer to stop
export const BLOCKS = ['words', 'taste', 'work']; // the order in which they are offered
const AGAIN = { days: 14, lines: 10, most: 2, after: [3, 7] }; // ten lines are asked a second time after 14 days, at most two in a sitting, after its 3rd and 7th line

/** The lines that may be asked a second time now. The first ten answered are one of each side of a person, so they say most. */
export function due({ answers, now }) {
  const words = answers.filter(({ value }) => value.board === 'words'), again = new Set(words.filter(({ value }) => value.again !== undefined).map(({ value }) => value.item));
  return words.filter(({ value }) => value.again === undefined).sort((a, b) => a.at - b.at).slice(0, AGAIN.lines).filter((e) => !again.has(e.value.item) && now - e.at >= AGAIN.days * DAY);
}

/** @param {{questions:object, known:object, answers:object[], skipped:Set<string>, count:(block:string)=>number, now:number, seed:number, block:string|null, done:number, repeats:number}} o
 *    answers: entries of the vault; block: what the visitor has chosen to go on with; done, repeats: lines answered in this round, and how many of them for the second time
 *  @returns {{kind:'question', item, board, block, counted, why, before?:number} | {kind:'pause'|'end', left:object, skipped:number}} */
export function choose({ questions, known, answers, skipped, count, now, seed, block, done, repeats }) {
  const { forecasts, items, blockOf, size } = questions, day = dayOf(now);
  const open = (b) => items.filter((i) => blockOf(i) === b && !skipped.has(i.id) && !known.answers.some((a) => a.id === i.id)), left = Object.fromEntries(BLOCKS.map((b) => [b, open(b).length]));
  const stubs = (chosen) => [...skipped].flatMap((key) => { const [id, d] = key.split(' '); return d === undefined ? [{ id }] : [{ id, ...(id.endsWith('.week') && { of: id.slice(0, -5) }), day: Number(d) }]; }).concat(items.filter((i) => !['deeds', chosen].includes(blockOf(i))).map(({ id }) => ({ id })));
  const wanted = block && left[block] ? block : BLOCKS.find((b) => left[b]) ?? null, found = forecasts.next({ answers: [...known.answers, ...stubs(wanted)] }, { day, seed });
  if (found?.board === 'deeds') return { kind: 'question', block: 'deeds', ...found };
  const old = repeats < AGAIN.most && (done >= AGAIN.after[repeats] || !found) ? due({ answers, now }) : [];
  if (old.length) {
    const { value } = old[0];
    return { kind: 'question', block: 'words', board: 'words', item: questions.byId.get(value.item), counted: false, before: value.value, why: 'Asked before. I want to know how often you agree with yourself, because no guess can be better than that.' };
  }
  const rest = { left, skipped: [...skipped].filter((key) => !key.includes(' ')).length, size, count };
  if (!found) return { kind: 'end', ...rest };
  return done >= ROUND ? { kind: 'pause', ...rest } : { kind: 'question', block: wanted, ...found };
}
/** How many looks back or yesterdays are answered or passed over today, out of how many. */
export function deedsDone({ questions, known, skipped, now }) {
  const day = dayOf(now) - 1, ids = questions.days.deeds.map((d) => d.id);
  return { done: ids.filter((id) => known.answers.some((a) => (a.of ?? a.id) === id && a.day === day) || skipped.has(keyOf({ id, day })) || skipped.has(keyOf({ id: `${id}.week`, day }))).length, of: ids.length };
}
