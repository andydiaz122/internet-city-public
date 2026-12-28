// What the list of evenings says: one line about each, out of its own counts, with figures and without a word about what anybody is like.
// Pure: it gets the entries of the vault, the newest first, and gives back sentences and rows.
import { isEpisode } from '../../sim/episode.js';
import { VISITOR } from '../../sim/table.js';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const noon = (day) => new Date(`${day}T12:00:00`);
const daysFrom = (day, today) => Math.round((noon(today) - noon(day)) / 864e5);

/** "today", "yesterday", "on Monday", "on 3 December", "on 3 December 2025". */
export function whenInWords(day, today) {
  const ago = daysFrom(day, today), date = noon(day);
  if (ago === 0) return 'today';
  if (ago === 1) return 'yesterday';
  if (ago > 1 && ago < 7) return `on ${WEEKDAYS[date.getDay()]}`;
  return `on ${date.getDate()} ${MONTHS[date.getMonth()]}${day.slice(0, 4) === today.slice(0, 4) ? '' : ` ${date.getFullYear()}`}`;
}
/** The same at the head of a line: "Yesterday", "Monday", "3 December". */
export const dayInWords = (day, today) => whenInWords(day, today).replace(/^on /, '').replace(/^./, (c) => c.toUpperCase());

const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
const things = (n) => (n === 1 ? 'one thing' : `${n} things`);

/** The evenings among the entries of the vault. What is none, for example the result of a run, is not shown and not counted. */
export const eveningsIn = (entries) => entries.filter(({ value }) => isEpisode(value));

/** Was something told that hurt? The gate has promised that no page shows a number about it. */
export const isCare = ({ value }) => value.wrote?.care === true;

/** What happened, in one or two short sentences. */
export function lineOf({ counts: c = {}, wrote }) {
  if (wrote?.care) return 'Nothing is counted on this evening.';
  if (!c.turns) return 'You listened and said nothing.';
  const questions = c.questions ? `, ${c.questions === c.turns ? (c.turns === 1 ? 'a question' : 'all of them questions') : c.questions === 1 ? 'one of them a question' : `${c.questions} of them questions`}` : '';
  const asked = c.asked ? ` You were asked ${times(c.asked)} and ${c.answered === c.asked ? `answered ${c.asked === 1 ? 'at once' : 'each time'}` : c.answered ? `answered ${times(c.answered)}` : 'did not answer at once'}.` : '';
  return `You said ${things(c.turns)}${questions}.${asked}`;
}

// ---- the same room more than once ----
const FIGURES = Object.freeze([
  ['turns', 'Things you said'], ['questions', 'Questions among them'], ['askedOn', 'Times you asked on about what was just said'], ['longest', 'Words in your longest remark'],
  ['answered', 'Questions to you, answered at once', 'asked'], ['tookAll', 'Questions to everybody that you took', 'askedAll'], ['ownStory', 'Times you told something of your own'],
]);
const cell = (counts, name, among) => (counts?.[name] === undefined || counts[name] === null ? null : among ? `${counts[name]} of ${counts[among]}` : String(counts[name]));

/** Earlier plays of the room of this evening, the latest first. */
export const earlierOf = (evenings, id) => {
  const it = evenings.find((one) => one.id === id);
  return it ? evenings.filter((one) => one.id !== id && one.value.room === it.value.room && one.value.at < it.value.at && !isCare(one)) : [];
};

/** Two evenings in one room side by side: `{ other, same }`, rows of [what, then, now]. */
export function beside(before, after) {
  const rows = FIGURES.map(([name, says, among]) => [says, cell(before.counts, name, among), cell(after.counts, name, among)]).filter(([, a, b]) => a !== null && b !== null && !(a === '0 of 0' && b === '0 of 0'));
  const guess = (one) => one.guessed?.find(({ said, was }) => said !== null && was !== null);
  const [g, h] = [guess(before), guess(after)];
  const guesses = g && h && g.count === h.count ? [['Your guess, and what it was', `${g.said}, was ${g.was}`, `${h.said}, was ${h.was}`]] : [];
  return Object.freeze({ other: rows.filter(([, a, b]) => a !== b).concat(guesses), same: rows.filter(([, a, b]) => a === b).map(([says, a]) => [says, a]) });
}

// ---- the day of the real talk ----
const DAY = /^\d{4}-\d\d-\d\d$/;
/** Whoever gave a day for the real talk is asked once, when that day is over. However often it was practised for: one day, one question. */
export function dayAfter(evenings, today) {
  const about = evenings.filter(({ value }) => DAY.test(value.wrote?.take?.day ?? '') && value.wrote.take.day < today);
  const answered = new Set(about.filter(({ value }) => value.wrote.heard !== undefined).map(({ value }) => value.wrote.take.day));
  const due = about.find(({ value }) => !answered.has(value.wrote.take.day));
  if (!due) return null;
  const { day } = due.value.wrote.take, when = whenInWords(day, today);
  return Object.freeze({ id: due.id, day, title: due.value.title, ask: `It was ${when}. What did they ask first?` });
}

const NEAR = { after: 14, ahead: 7 }; // days: so long the table in the town asks how it was, and so long before it whether it is soon
/** The day that the table in the town may ask about: `{ id, room, day, when }`, `when` being "ahead" or "after". Each once, and never when something that hurt was practised for it. */
export function dayNear(evenings, today) {
  const about = evenings.filter((one) => !isCare(one) && DAY.test(one.value.wrote?.take?.day ?? '')).map(({ id, value }) => ({ id, room: value.room, day: value.wrote.take.day, wrote: value.wrote, ago: daysFrom(value.wrote.take.day, today) }));
  const isAsked = (day, when) => about.some((one) => one.day === day && (one.wrote.asked?.[when] || one.wrote.heard !== undefined));
  const near = (when, fits) => { const it = about.find(({ day, ago }) => fits(ago) && !isAsked(day, when)); return it && Object.freeze({ id: it.id, room: it.room, day: it.day, when }); };
  return near('after', (ago) => ago > 0 && ago <= NEAR.after) ?? near('ahead', (ago) => ago <= 0 && ago >= -NEAR.ahead) ?? null;
}

/** With which of its lines the web "how-it-went" asks about that day, and with which for the first words that were said to the visitor. */
const ASKS = { after: ['and-how-was-it', 'how-did-you-get-on'], ahead: ['when-is-it', 'is-it-soon'] }, FIRST_WORDS = ['very-first-words', 'first-words-exactly'];
const RATHER_NOT = new Set(['you:common/rather-not', 'you:how-it-went/cant-remember']); // "Not tonight" is something else: then the question waits on the page of the evenings
/**
 * What came of it, from the events of the evening: null when nobody has asked, else `{ heard }`: the words that were said to the visitor, as they told them; '' when they would rather not, or when it is
 * nobody's business; undefined when they were not asked for them, or asked something back.
 */
export function askedAbout(events, when) {
  const lines = events.filter(({ kind }) => kind === 'line');
  const answerTo = (ids) => { const at = lines.findIndex(({ point }) => ids.some((id) => point === `how-it-went/${id}`)); return at < 0 ? undefined : lines.slice(at + 1).find(({ who }) => who === VISITOR) ?? null; };
  const first = answerTo(ASKS[when]), words = when === 'after' ? answerTo(FIRST_WORDS) : null;
  if (first === undefined) return null;
  if ([first, words].some((one) => one && (one.private || RATHER_NOT.has(one.key)))) return Object.freeze({ heard: '' });
  return Object.freeze({ heard: words && !words.asks ? words.text : undefined });
}
