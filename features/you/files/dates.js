// Days, hours and spans of time, as the readers of files need them. Everything in the visitor's own time.
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const DAY = 864e5;
/** 0 for Monday. */
export const weekday = (time) => (new Date(time).getDay() + 6) % 7;
export const dayName = (time) => { const d = new Date(time); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** A number for every calendar week, Monday to Sunday. */
export const weekOf = (time) => { const d = new Date(time); return Math.floor((Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY) + 3) / 7); };
/** "Monday to Friday", "Tuesday", "Tuesday and Thursday". @param {number[]} days */
export function daysInWords(days) {
  const d = [...new Set(days)].sort((a, b) => a - b), run = d.length > 2 && d.every((x, i) => i === 0 || x === d[i - 1] + 1);
  if (d.length === 7) return 'Every day';
  return run ? `${WEEKDAYS[d[0]]} to ${WEEKDAYS[d.at(-1)]}` : d.map((x) => WEEKDAYS[x]).join(', ').replace(/, (?=[^,]*$)/, ' and ');
}
/** The three hours in a row in which most happens, if they hold clearly more than chance would (3 of 24 hours are an eighth).
 *  @param {number[]} times  @returns {{from:number, to:number, share:number}|null} */
export function busiestHours(times) {
  const hours = new Array(24).fill(0);
  for (const t of times) hours[new Date(t).getHours()]++;
  const best = hours.map((_, h) => ({ h, n: hours[h] + hours[(h + 1) % 24] + hours[(h + 2) % 24] })).sort((a, b) => b.n - a.n)[0], share = times.length ? best.n / times.length : 0;
  return share >= 0.25 ? { from: best.h, to: (best.h + 3) % 24, share } : null;
}
export const clock = (h) => `${String(h).padStart(2, '0')}:00`;
/** First and last day of a list of times. */
export const spanOf = (times) => { const good = times.filter(Number.isFinite); return good.length ? { first: dayName(good.reduce((a, b) => Math.min(a, b))), last: dayName(good.reduce((a, b) => Math.max(a, b))) } : {}; };
