// What has left this computer for a language model: one entry a day in the vault, with how many questions and how many characters. It is written
// before a question goes. The limit of the day is counted by the same entry, so neither a new start nor a second page gives somebody more.
import { dayOf } from './rules.js';

const idOf = (day) => `rooms/voice/${day}`, NOTHING = Object.freeze({ in: 0, cached: 0, out: 0 });
const number = (n) => (Number.isFinite(n) && n > 0 ? Math.round(n) : 0), said = (n) => n.toLocaleString('en-US');
const plus = (a, b) => ({ in: number(a.in) + number(b.in), cached: number(a.cached) + number(b.cached), out: number(a.out) + number(b.out) });

/** @param {{now:()=>number}} o */
export function createLedger({ now }) {
  let here = { day: '', asked: 0, letters: 0, used: NOTHING }; // what a model on this computer was asked. It never left, so it is not on the list
  const entryOf = (vault, day) => vault.all('sent').find(({ id }) => id === idOf(day)) ?? null;
  const hereOn = (day) => (here.day === day ? here : { day, asked: 0, letters: 0, used: NOTHING });
  function write(vault, day, { count, letters, used }, at) {
    return vault.put({ kind: 'sent', source: 'walking', id: idOf(day), at, value: {
      to: 'Anthropic, the maker of Claude (api.anthropic.com)',
      what: `${said(count)} ${count === 1 ? 'question' : 'questions'} with ${said(letters)} characters: what you typed in a room, the last lines of that talk, and the descriptions of invented people`,
      why: 'You let a language model answer for the invented people, with a key of your own.',
      count, letters, used,
    } });
  }
  return {
    /** One more question goes out, or to the program on this computer.  @returns {boolean} whether it is written down */
    asks(vault, { leaves, letters }) {
      const at = now(), day = dayOf(at);
      if (!leaves) { const was = hereOn(day); here = { ...was, asked: was.asked + 1, letters: was.letters + letters }; return true; }
      const was = entryOf(vault, day)?.value ?? {};
      return write(vault, day, { count: number(was.count) + 1, letters: number(was.letters) + letters, used: plus(was.used ?? NOTHING, NOTHING) }, at) !== null;
    },
    /** What an answer has used. Only an entry that is still there grows: whoever has just had everything forgotten gets no new one. */
    used(vault, { leaves, used, asked }) {
      const day = dayOf(asked);
      if (!leaves) { const was = hereOn(day); here = { ...was, used: plus(was.used, used) }; return; }
      const entry = entryOf(vault, day);
      if (entry) write(vault, day, { count: number(entry.value.count), letters: number(entry.value.letters), used: plus(entry.value.used ?? NOTHING, used) }, entry.at);
    },
    /** @returns {{asked:number, letters:number, in:number, cached:number, out:number}} of this day, there and here */
    today(vault) {
      const day = dayOf(now()), there = (vault && entryOf(vault, day)?.value) ?? {}, mine = hereOn(day);
      return { asked: number(there.count) + mine.asked, letters: number(there.letters) + mine.letters, ...plus(there.used ?? NOTHING, mine.used) };
    },
    forget() { here = { day: '', asked: 0, letters: 0, used: NOTHING }; },
  };
}
