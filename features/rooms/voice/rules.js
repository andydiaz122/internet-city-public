// What holds for the way to a language model, on both ends of the line: how much may be asked, what the visitor can choose, what is a key.
// Pure: this file runs in the page and in the server, and knows neither.

export const MINUTE = 60_000, DAY = 24 * 60 * MINUTE;
/** Letters, questions, milliseconds. */
export const LIMITS = Object.freeze({
  system: 14_000, user: 10_000, most: 200, // of one question; most: tokens of the answer
  answer: 600, trial: 300, message: 200_000, // letters of an answer, of the sentence to Margo, of anything a page sends
  minute: 40, day: 600, dayMost: 5000, // questions; day: until the visitor chooses another number
  wait: 6000, failures: 3, quiet: 10 * MINUTE, // ms for an answer; so many failures in a row, and for so long nothing is asked
  last: 20, // questions that can be read again, as long as the city runs
});

/** Why there is no answer. A page needs no more than these five words; the reason in plain English goes with them.
 *  off: nobody may be asked. busy: not at this moment. slow: the time was over. refused: asked, and no answer that could be used. full: enough for today. */
export const WORDS = Object.freeze(['off', 'busy', 'slow', 'refused', 'full']);
export class NoAnswer extends Error {
  /** @param {string} word one of WORDS  @param {string} why a sentence of our own for the visitor: never what a stranger has written, never an address or a key */
  constructor(word, why) { super(why); this.name = 'NoAnswer'; this.word = WORDS.includes(word) ? word : 'refused'; }
}

/** The models of Claude somebody can choose from, by what they are good at. */
export const MODELS = Object.freeze([
  { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', says: 'answers soonest and costs the least' },
  { id: 'claude-sonnet-5-6', name: 'Claude Sonnet 5.6', says: 'takes a moment longer and hears more in a sentence' },
  { id: 'claude-opus-5-6', name: 'Claude Opus 5.6', says: 'thinks the most and costs the most' },
]);

export const WAYS = Object.freeze(['off', 'local', 'claude']);
export const PORT = 8080; // where llama-server listens unless told otherwise
/** tried: what was chosen when Margo last answered a sentence. Nothing is switched on that has not been tried. */
const UNSET = Object.freeze({ way: 'off', on: false, model: 'claude-sonnet-5-6', port: PORT, limit: LIMITS.day, tried: '' });

const whole = (value, low, high) => Number.isInteger(value) && value >= low && value <= high;
/** Ports below 1024 belong to the system: a mail server or a printer lives there, and never a model. */
export const isPort = (value) => whole(value, 1024, 65_535);

/** What was chosen, or `before` wherever something makes no sense. Whatever else is in `given` stays out. */
export function readSettings(given, before = UNSET) {
  const g = given && typeof given === 'object' ? given : {}, b = { ...UNSET, ...before };
  return {
    way: WAYS.includes(g.way) ? g.way : b.way,
    on: typeof g.on === 'boolean' ? g.on : b.on,
    model: MODELS.some(({ id }) => id === g.model) ? g.model : b.model,
    port: isPort(g.port) ? g.port : b.port,
    limit: whole(g.limit, 1, LIMITS.dayMost) ? g.limit : b.limit,
    tried: typeof g.tried === 'string' ? g.tried.slice(0, 80) : b.tried,
  };
}
/** What exactly would answer with these settings: another model or another port has to be tried anew. */
export const choiceOf = ({ way, model, port }) => (way === 'claude' ? `claude ${model}` : way === 'local' ? `local ${port}` : '');

/** One question as a page has sent it, or null when it is none. An answer may be shorter than asked for, never longer than allowed. */
export function readQuestion(asked) {
  const { system, user, most } = asked && typeof asked === 'object' ? asked : {};
  const text = (value, limit) => typeof value === 'string' && value.trim() !== '' && value.length <= limit;
  if (!text(system, LIMITS.system) || !text(user, LIMITS.user) || !(Number.isInteger(most) && most > 0)) return null;
  return { system, user, most: Math.min(most, LIMITS.most) };
}

/** @returns {{key:string}|{wrong:string}} what was typed or pasted, without the blanks around it */
export function readKey(text) {
  const key = typeof text === 'string' ? text.trim() : '';
  if (!key) return { wrong: 'There is nothing in the field.' };
  if (/[\s\p{C}]/u.test(key)) return { wrong: 'There is a space or a line break in the middle of that. A key is one long word: copy it once more.' };
  if (!/^[!-~]{20,500}$/.test(key)) return { wrong: 'That does not look like a key. A key is one long word of letters, numbers and dashes.' };
  return { key };
}

const INVISIBLE = /[\u00ad\u061c\u180e\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff\u{e0000}-\u{e007f}]/gu;
/** Letters that nobody sees are taken out, or a name could be split by one and slip past whoever looks for it. Line breaks stay. */
export const plain = (text) => text.replace(/\r\n?/g, '\n').replace(/\t/g, ' ').replace(INVISIBLE, '').replace(/[^\P{Cc}\n]/gu, '').normalize('NFC');
/** What came back, as it may be shown: text, at most so many letters, never cut through the middle of one. */
export const readAnswer = (text) => [...plain(String(text)).trim().slice(0, LIMITS.answer * 4)].slice(0, LIMITS.answer).join('').trim();

const two = (n) => String(n).padStart(2, '0'), NIGHT = 5; // hours
/** The day a question belongs to. An evening goes on after midnight, so the day changes at five. */
export function dayOf(now) { const d = new Date(now); d.setHours(d.getHours() - NIGHT); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; }
