// The rules of a table in one place: what each number usually is and how far a founder may move it.
import { WEEKDAYS, minutesOf } from './tableTime.js';

const freeze = (o) => { for (const v of Object.values(o)) if (v && typeof v === 'object') freeze(v); return Object.freeze(o); };
const number = (usual, least, most, says) => ({ usual, least, most, says });

/** usual: what a table has when its founder says nothing. least, most: how far a founder may go; every rule set measured inside these limits stayed
 *  above one long queue sorted by likes. What kept a loud voice from drowning the others was the limit on writing, one turn a day; that turns appear
 *  every hour and not twice a day only saves waiting. None of these numbers was tried with people who write to each other. */
export const RULES = freeze({
  seats: number(5, 3, 7, 'seats at a table'),
  turns: number(1, 1, 5, 'turns a day for each member'),
  words: number(120, 80, 400, 'words in a turn'),
  rowHours: number(24, 12, 48, 'hours until somebody may speak twice in a row'),
  beats: { usual: Array.from({ length: 12 }, (_, h) => `${h + 8}:00`), least: 1, most: 12, says: 'times of the day at which turns appear' },
  live: { usual: null, says: 'one hour a week in which turns appear at once' },
  days: number(7, 3, 14, 'days until a table ends'),
  silentDays: number(2, 1, 5, 'days without a turn after which a table ends'),
  guestSeats: number(1, 0, 2, 'seats that guests may take'),
  guestTurns: number(1, 1, 2, 'turns a day for a guest'),
  guestDays: number(14, 7, 30, 'days as a guest'),
  pageWords: number(100, 50, 200, 'words on the page that stays'),
  sentenceWords: number(30, 15, 50, 'words in one sentence'),
  sentenceDays: number(1, 1, 3, 'days until others may step in with a sentence for somebody who has none'),
  keepDays: number(30, 7, 90, 'days until a finished talk is deleted'),
  carries: number(3, 1, 7, 'turns a member may carry on in a week'),
  firstQuiet: number(1, 1, 3, 'days of silence the first time'),
  secondQuiet: number(7, 3, 14, 'days of silence the second time'),
  writers: number(60, 20, 100, 'members who write, before a club splits'), // for the club; a table does not know how many there are
});

/** Another way to run a table, for openTable({ rules: MORNING_AND_EVENING }): more turns, and everybody reads at the same two times, as letters used to
 *  come. In the simulation loud members took more of the talk than with the usual values. */
export const MORNING_AND_EVENING = freeze({ turns: 3, beats: ['8:00', '18:00'] });

const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
function problemOf(key, value) {
  if (!Object.hasOwn(RULES, key)) return `There is no rule called "${key}".`;
  const { least, most, says } = RULES[key];
  if (key === 'live') return value === null || (isPlain(value) && WEEKDAYS.includes(value.day) && minutesOf(value.from) !== null && minutesOf(value.from) <= 23 * 60) ? null : 'The live hour needs a day like "Thursday" and a time like "20:00", not later than 23:00.';
  if (key === 'beats') {
    const at = Array.isArray(value) ? value.map(minutesOf) : [];
    return at.length >= least && at.length <= most && at.every((m, i) => m !== null && (i === 0 || m > at[i - 1])) ? null : `The ${says} are ${least} to ${most} times like "8:00", the earliest first.`;
  }
  return Number.isInteger(value) && value >= least && value <= most ? null : `The number of ${says} must be a whole number from ${least} to ${most}.`;
}
/** What is wrong with a founder's own values, in plain sentences. An empty list means that they can be used. @param {object} own only what differs */
export function problemsOf(own = {}) {
  if (!isPlain(own)) return ['The rules must be given by name, like { seats: 4 }.'];
  const list = Object.entries(own).map(([key, value]) => problemOf(key, value)).filter(Boolean);
  const all = { ...USUAL, ...own };
  if (!list.length && all.guestTurns > all.turns) list.push('A guest cannot have more turns a day than a member.');
  if (!list.length && all.guestSeats >= all.seats - 1) list.push('A table needs at least two seats that no guest can take.');
  return list;
}
const USUAL = freeze(Object.fromEntries(Object.entries(RULES).map(([key, { usual }]) => [key, usual])));
/** All values of a table: the founder's own where there are some, else the usual ones. Throws when one of them is not allowed. */
export function rulesWith(own = {}) {
  const wrong = problemsOf(own);
  if (wrong.length) throw new RangeError(wrong.join(' '));
  return freeze(structuredClone({ ...USUAL, ...own }));
}

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
/** "three turns", "1 turn" never: small numbers are written out. */
export const many = (n, one, more = `${one}s`) => `${NUMBERS[n] ?? n} ${n === 1 ? one : more}`;
export const capital = (text) => text[0].toUpperCase() + text.slice(1);
const list = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);

/** The five lines at the head of a table. They are made from the values, so they cannot say anything that the table does not do. */
export function inWords(r) {
  return [
    `${capital(many(r.seats, 'seat'))}. The next person starts a new table.`,
    `${capital(many(r.turns, 'turn'))} a day, ${r.words} words each, never two in a row within ${r.rowHours} hours.${r.guestSeats ? ` Guests: ${many(r.guestTurns, 'turn')} a day.` : ''}`,
    `Turns appear ${r.beats.length > 4 ? `${many(r.beats.length, 'time')} a day, from ${r.beats[0]} to ${r.beats.at(-1)}` : `at ${list(r.beats)}`}. Until then you can take yours back.${r.live ? ` On ${r.live.day} from ${r.live.from} they appear at once for an hour.` : ''}`,
    'Nothing is counted. The oldest turn stands first.',
    `The table ends after ${many(r.days, 'day')}, or ${many(r.silentDays, 'day')} without a turn. Then you owe somebody one sentence.`,
  ];
}
