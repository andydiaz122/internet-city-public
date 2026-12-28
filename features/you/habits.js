// The board of deeds: did it happen on that day? The published share for the kind of day, moved by how far this person's earlier days lay above or below it.
// All days that are known weigh the same; `weight` says how many days the published share is worth.
import { bell, chanceOf, odds, within } from './normal.js';

const WEEK = 7;
/** Days are counted from 1 January 1970, which was a Thursday. */
export const isWeekend = (day) => [2, 3].includes(((day % WEEK) + WEEK) % WEEK);

/** @param {{shares:Object<string,{weekday:number, weekend:number}>, tuning:{weight:number, days:number, edge:number, alike:number}}} o
 *  Rows are {id, day} for one day, or {id, of, days, day}: on how many of the `days` days up to `day` did `of` happen. */
export function createHabits({ shares, tuning }) {
  const share = (id, day) => (isWeekend(day) ? shares[id].weekend : shares[id].weekday), usual = (id) => (5 * shares[id].weekday + 2 * shares[id].weekend) / WEEK;
  const yes = (p) => { const q = within(p, tuning.edge); return [1 - q, q]; };
  /** What is known of each line: its days in order, and how far each lay above or below the usual share. A count is spread evenly over its days; a later answer
   *  about a day takes the place of an earlier one. */
  function note(lines, row, answer) {
    const id = row.of ?? row.id, list = lines.get(id) ?? lines.set(id, []).get(id), length = row.of ? row.days : 1;
    for (let day = row.day - length + 1; day <= row.day; day++) {
      let k = list.length;
      while (k > 0 && list[k - 1].day >= day) k--;
      list.splice(k, list[k]?.day === day ? 1 : 0, { day, off: answer / length - share(id, day) });
    }
  }
  function before({ id, day }, lines) {
    const list = lines.get(id) ?? []; let n = 0, off = 0;
    for (let k = list.length - 1; k >= 0 && list[k].day >= day - tuning.days; k--) if (list[k].day < day) { n++; off += list[k].off; }
    return { n, off };
  }
  function follow(rows, answers) {
    const lines = new Map();
    return rows.map((row, i) => {
      const { n, off } = row.of ? { n: 0, off: 0 } : before(row, lines), p = row.of ? null : yes(share(row.id, row.day) + off / (tuning.weight + n));
      if (answers[i] !== undefined) note(lines, row, answers[i]);
      return p;
    });
  }
  /** Days of a made-up person whose habits lie around the usual share about as far as people's habits do. */
  function invent(rows, toss) {
    const habit = new Map(), own = (id) => habit.get(id) ?? habit.set(id, tuning.alike * bell(toss)).get(id);
    const once = (id, day) => (toss() < chanceOf(odds(within(share(id, day), 0.005)) + own(id)) ? 1 : 0);
    return rows.map((r) => (r.of ? Array.from({ length: r.days }, (_, i) => once(r.of, r.day - i)).reduce((x, y) => x + y, 0) : once(r.id, r.day)));
  }
  return {
    has: ({ id, of }) => (of ?? id) in shares,
    stranger: ({ id, day }) => yes(share(id, day)),
    /** How many earlier days stand behind a forecast. */
    behind: (row, rows, answers) => { const lines = new Map(); rows.forEach((r, i) => note(lines, r, answers[i])); return before(row, lines).n; },
    follow, invent,
  };
}
