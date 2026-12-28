// Everything the city can ask, as one list that forecast.js understands, and the few things about a question that the pages need: its words, its answers, its name in the vault.
import { createForecasts, NO_WORDS } from './forecast.js';

export const DAY = 864e5;
/** The visitor's own calendar day, counted from 1 January 1970: midnight is where they are. */
export const dayOf = (time) => { const d = new Date(time); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };
export const dateOf = (day, how = { weekday: 'long', day: 'numeric', month: 'long' }) => new Date(day * DAY).toLocaleDateString('en-GB', { ...how, timeZone: 'UTC' });
export const YES_NO = [{ value: 1, key: '1', name: 'Yes' }, { value: 0, key: '2', name: 'No' }];

/** @param {{lines:object, work:object, days:object, pairs:object}} data  the files items.json, work-lines.json (they have a licence of their own), days.json and pairs.json */
export function createQuestions({ lines: own, work, days, pairs, words = NO_WORDS }) {
  const lines = { ...own, answers: { ...own.answers, ...work.answers }, items: [...own.items, ...work.items] };
  const items = [...lines.items, ...days.deeds.map(({ id }) => ({ id, board: 'deeds' })), ...pairs.pairs.map(({ id, things }) => ({ id, board: 'taste', marks: things.map((t) => t.marks) }))];
  const forecasts = createForecasts({ items, shares: { words, days: Object.fromEntries(days.deeds.map(({ id, weekday, weekend }) => [id, { weekday, weekend }])), taste: Object.fromEntries(pairs.pairs.map(({ id }) => [id, 0.5])), scales: lines.scales } });
  const byId = new Map(items.map((i) => [i.id, i])), deed = new Map(days.deeds.map((d) => [d.id, d])), pair = new Map(pairs.pairs.map((p) => [p.id, p]));
  const blockOf = ({ id, of }) => { const item = byId.get(of ?? id); return item?.board ?? (item?.answers === 'onet5' ? 'work' : 'words'); };
  const steps = (item) => { const { labels, values } = lines.answers[item.answers]; return values.map((value, i) => ({ value, key: String(value), name: labels[i] })); };
  return {
    items, forecasts, byId, blockOf, days, lines, pairs,
    /** How many there are of each block. */
    size: { deeds: days.deeds.length, words: own.items.length, taste: pairs.pairs.length, work: work.items.length },
    /** What stands on the page. For a pair the thing whose marks come first in the item stands first. */
    wording(item) {
      const board = blockOf(item);
      if (board === 'deeds') return deed.get(item.of ?? item.id)[item.of ? 'week' : 'day'];
      return board === 'taste' ? 'Which of the two would you rather open?' : byId.get(item.id).text;
    },
    /** @returns {{value:number, key:string, name:string}[]} */
    answers(item) {
      const board = blockOf(item);
      if (board === 'deeds') return item.of ? Array.from({ length: item.days + 1 }, (_, n) => ({ value: n, key: String(n), name: String(n) })) : YES_NO;
      if (board === 'taste') return item.marks.map((marks, i) => ({ value: i, key: String(i + 1), name: pair.get(item.id).things.find((t) => String(t.marks) === String(marks))?.text ?? marks.join(', ') }));
      return steps(byId.get(item.id));
    },
    nameOf: (item) => deed.get(item.of ?? item.id)?.name ?? byId.get(item.id)?.text ?? item.id,
  };
}
/** The name of a question in the vault. The answer and the forecast for it have the same, so a new one takes the place of the old. */
export const keyOf = ({ id, day }) => (day === undefined ? id : `${id} ${day}`);
