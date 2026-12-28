// What somebody expects of an evening before it begins, and what came of it. A guess asks for something that can be
// counted from the record of the play, never for whether it went well.
import { VISITOR } from './table.js';
import { count as inWords, many } from './tonight.js';

const freeze = Object.freeze;
const isYours = (event) => event.who === VISITOR && event.kind === 'line';
const isSpoken = (event) => event.kind === 'line' || event.kind === 'reaction';
const since = (events) => events.find((event) => event.who === VISITOR && (event.what === 'sits-down' || event.kind === 'line'))?.at ?? Infinity;
const QUIET = 90;

/** The first remark that says what the visitor came to say, or nothing. */
const saidIt = (talk, events) => events.find((event) => isYours(event) && (talk.room.toSay ?? []).some((key) => event.key === key || event.also?.includes(key)));
/** The first answer to every question that wants to hear how something ended. */
function stories(talk, events) {
  const asked = events.filter((event) => event.kind === 'line' && event.asks && event.to === VISITOR && talk.graph.points.get(event.point)?.agenda !== undefined && talk.graph.points.get(event.point).listensFor?.includes('result'));
  return asked.map((question) => events.find((event) => event.id > question.id && isYours(event) && event.asked === question.point)).filter(Boolean);
}
/** The longest time in which nobody said a word, with the visitor at the table. */
function longestSilence(events) {
  const lines = events.filter((event) => isSpoken(event) && event.at >= since(events));
  return Math.max(0, ...lines.slice(1).map((event, i) => event.at - (lines[i].at + lines[i].seconds)));
}
const minutesUntilQuiet = (talk, events) => {
  const mine = events.filter(isYours);
  if (!mine.length) return 0;
  const end = events.at(-1).at;
  return ((end - mine.at(-1).at < QUIET ? end : mine.at(-1).at) - since(events)) / 60;
};

/**
 * What can be guessed. `of` gives the count, `among` how many there could have been, `only` that it needs speaking aloud:
 * whoever types is slow for reasons that have nothing to do with the evening.
 */
export const GUESSES = freeze(Object.fromEntries(Object.entries({
  // The only one that does not grow with the evening: of ten lines there are ten, whether it was two minutes long or twenty.
  'yours-of-ten': { unit: 'of ten', of: (talk, events) => { const lines = events.filter((event) => event.kind === 'line' && event.at >= since(events)); return lines.length ? Math.round((10 * lines.filter(isYours).length) / lines.length) : 0; } },
  openings: { unit: 'moments', of: (talk, events) => events.filter((event) => event.kind === 'opening' && event.at >= since(events)).length },
  'quiet-after': { unit: 'minutes', of: (talk, events) => Math.round(minutesUntilQuiet(talk, events)) },
  // "Could I have a key?" is a request for the engine and a question for whoever counts their own.
  questions: { unit: 'questions', of: (talk, events) => events.filter((event) => isYours(event) && (event.asks || /\?\s*$/.test(event.text ?? ''))).length },
  ends: { unit: 'stories', of: (talk, events) => stories(talk, events).filter((event) => event.has?.includes('result')).length, among: (talk, events) => stories(talk, events).length },
  'words-before': { unit: 'words', of: (talk, events) => { const it = saidIt(talk, events); return it ? events.filter((event) => isYours(event) && event.id < it.id).reduce((sum, event) => sum + event.words, 0) : null; } },
  sorry: { unit: 'times', of: (talk, events) => events.filter((event) => isYours(event) && event.act === 'sorry').length },
  told: { unit: 'things', of: (talk) => (talk.room.toKnow ?? []).filter(({ heard }) => heard.some((key) => talk.said[key] !== undefined)).length, among: (talk) => (talk.room.toKnow ?? []).length },
  'longest-silence': { unit: 'seconds', only: 'spoken', of: (talk, events) => Math.round(longestSilence(events)) },
}).map(([name, one]) => [name, freeze(one)])));

/** The guesses of a room that make sense in this mode: `[{ count, ask, short, unit }]`. */
export const guessesFor = (room, mode = 'typed') => freeze((room.guess ?? []).filter(({ count, only }) => (only ?? GUESSES[count].only ?? mode) === mode).map(({ count, ask, short = ask }) => freeze({ count, ask, short, unit: GUESSES[count].unit })));

/** How it was: `{ count, value, among }`. `value` is null when it cannot be counted, because what was to be said was never said. */
export function cameTo(count, talk, events) {
  const { of, among } = GUESSES[count];
  return freeze({ count, value: of(talk, events), ...(among ? { among: among(talk, events) } : {}) });
}

/** How far a guess was off, from 0 (right) to 100. The same for "two instead of seven" and "seven instead of two". */
export const offBy = (guess, value) => (value === null ? null : Math.round((100 * Math.abs(guess - value)) / Math.max(guess, value, 1)));

/** What a table asks that has no question of its own. All of it can be counted on every evening. `short` is for the one line beside a chair, after "Guess:" and before the keys. */
const AT_A_TABLE = freeze([
  { count: 'yours-of-ten', ask: 'Of ten things said at the table, how many will be yours?', short: 'Of ten lines, how many yours?' },
  { count: 'questions', ask: 'How many questions will you ask them?', short: 'How many questions from you?' },
  { count: 'quiet-after', ask: 'After how many minutes will you have nothing left to say?', short: 'Quiet after how many minutes?' },
]);
const LEFT_OUT = 1 / 3; // of the evenings after the first

/**
 * The one question before the talk: another one every evening, and from the second evening on a coin leaves it out now and then. Whoever has been asked
 * how many questions they will ask, asks more of them; so it takes evenings on which nobody asked.
 * @returns {{guess:object|null, asked:boolean}} asked: false when the coin has left it out, or when there is nothing here to guess
 */
export function guessTonight(room, { evenings = 0, toss = Math.random, mode = 'typed' } = {}) {
  const own = guessesFor(room, mode), all = own.length || room.purpose !== 'get-to-know' ? own : guessesFor({ guess: AT_A_TABLE }, mode);
  const asked = all.length > 0 && (evenings === 0 || toss() >= LEFT_OUT);
  return freeze({ guess: asked ? all[evenings % all.length] : null, asked });
}

export const MOST_BY_KEY = 9;
/** A guess by one key: 0 to 9, and the last one stands for everything above it as well. */
export const byKey = (guess, key) => (/^[0-9]$/.test(key) ? freeze({ count: guess.count, said: Number(key), ...(Number(key) === MOST_BY_KEY ? { more: true } : {}) }) : null);

/** What was guessed, for one and for several, whether there are so many of it or whether it is one number, and the word for none of it. */
const SAID = freeze({
  'yours-of-ten': ['of ten lines for yourself', 'of ten lines for yourself', 'It', 'none'],
  openings: ['moment to come in', 'moments to come in', 'There'], questions: ['question from you', 'questions from you', 'There'], sorry: ['“sorry”', '“sorry”s', 'There'],
  ends: ['story with an end', 'stories with an end', 'There'], told: ['thing that you would be told', 'things that you would be told', 'There'],
  'quiet-after': ['minute until you would go quiet', 'minutes until you would go quiet', 'It'], 'words-before': ['word until you would say it', 'words until you would say it', 'It'],
  'longest-silence': ['second for the longest silence', 'seconds for the longest silence', 'It'],
});
/** "You guessed three." */
export const guessedShort = ({ said, more = false }) => `You guessed ${said ? inWords(said) : 'none'}${more ? ' or more' : ''}.`;
/** "You guessed three moments to come in." */
function guessedWords({ count, said, more = false }) {
  const [one, several, , none] = SAID[count];
  return `You guessed ${more ? `${inWords(said)} or more ${several}` : said || !none ? many(said, one, several) : `${none} ${several}`}.`;
}
/** The guess beside the count: "You guessed two moments to come in. There were seven." Null when there is nothing to hold it against. */
export function besideCount({ count, said, was, more = false }) {
  if (was === undefined || !SAID[count]) return null;
  const guessed = guessedWords({ count, said, more }), begins = SAID[count][2], were = begins === 'There' && was !== 1 ? 'were' : 'was';
  if (was === null) return `${guessed} Nobody at the table heard it.`; // only what was to be said can be missing
  return `${guessed} ${begins} ${were} ${was ? inWords(was) : 'none'}.`;
}
