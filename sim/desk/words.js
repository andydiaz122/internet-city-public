// Small tools for the texts that pass over the desk: sentences, plain forms, and numbers however somebody writes them.
import { ORDINARY } from './ordinary.js';

const freeze = Object.freeze;

/** One kind of apostrophe, quotation mark and space, and nothing that cannot be seen. */
export const plain = (value, most = Infinity) => String(value ?? '').normalize('NFC').replace(/[’‘`´]/g, "'").replace(/[“”„«»]/g, '"')
  .replace(/[^\S\n]+/g, ' ').replace(/[\p{Cc}\p{Cf}\p{Co}]/gu, (c) => (c === '\n' ? '\n' : ' ')).replace(/ *\n */g, '\n').trim().slice(0, most);

const NOT_AN_END = /\b(?:mr|mrs|ms|dr|prof|st|e\.g|i\.e|approx|etc)\.$/i;
const isNoEnd = (last, next) => NOT_AN_END.test(last) || (/\bno\.$/i.test(last) && /^\d/.test(next));
/** The sentences of a text, each as it stands there. "Dr." and "14.000" end none, and "no." only before a number. */
export function sentencesOf(text) {
  const parts = plain(text).split(/(?<=[.!?…]["')]*)\s+(?=["'(]*[\p{L}\p{N}])|\n+/u).filter(Boolean);
  return parts.reduce((all, part) => (all.length && isNoEnd(all.at(-1), part) ? [...all.slice(0, -1), `${all.at(-1)} ${part}`] : [...all, part]), []).map((part) => part.trim()).filter(Boolean);
}

/** The words of a text in small letters: "Don't", "Kowalski's" and "end-of-year" are one word each. */
export const wordsIn = (text) => plain(text).toLowerCase().match(/\p{L}[\p{L}'-]*/gu)?.map((word) => word.replace(/['-]+$/, '')) ?? [];

/** Letters of other alphabets that look like ours: whoever reads the word sees no difference. */
const TWINS = freeze({ \u0430: 'a', \u0435: 'e', \u043e: 'o', \u0440: 'p', \u0441: 'c', \u0443: 'y', \u0445: 'x', \u0456: 'i', \u0458: 'j', \u0455: 's', \u03b1: 'a', \u03b5: 'e', \u03b9: 'i', \u03bf: 'o', \u03c1: 'p', \u03c5: 'u', \u03bd: 'v' });
/** Only letters and digits, without accents: "Kow-al ski", "KOWALSKI" and "kowalski" are the same. */
export const squash = (text) => plain(text).normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss').replace(/ł/gi, 'l').replace(/ø/gi, 'o').toLowerCase().replace(/[\u0370-\u04ff]/g, (letter) => TWINS[letter] ?? letter).replace(/[^\p{L}\p{N}]/gu, '');
const WITH_E = freeze({ ä: 'ae', ö: 'oe', ü: 'ue', ø: 'oe', æ: 'ae', å: 'aa' });
/** A name as it is written with these letters and without them: "Müller", "Mueller" and "Muller" are one. */
export const spellings = (word) => { const low = plain(word).toLowerCase(); return [...new Set([low, low.replace(/[äöüøæå]/g, (letter) => WITH_E[letter]), low.replace(/([aou])e/g, '$1')].map(squash))]; };

/** The forms under which a word may stand in a list: "asked", "stopped", "worries" and "boss's" as well. */
function formsOf(word) {
  const bare = word.replace(/'s$|'$/, '');
  const cut = [['s', ''], ['es', ''], ['ies', 'y'], ['ed', ''], ['ed', 'e'], ['ing', ''], ['ing', 'e'], ['er', ''], ['er', 'e'], ['est', ''], ['ly', '']]
    .filter(([end]) => bare.endsWith(end) && bare.length > end.length + 2).map(([end, instead]) => bare.slice(0, -end.length) + instead);
  return [word, bare, ...cut, ...cut.map((form) => form.replace(/([^aeiou\W])\1$/u, '$1'))];
}
/** Does this word point to nobody? "End-of-year" does not if none of its parts does. */
export const isOrdinary = (word) => {
  const low = word.toLowerCase();
  return formsOf(low).some((form) => ORDINARY.has(form)) || (low.includes('-') && low.split('-').filter(Boolean).every(isOrdinary));
};

const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
/** "The fourteenth" is a number as well; "first" to "third" are words that everybody uses. */
const TH = 'fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth'.split(' ');
const VALUE = new Map([...ONES.map((word, i) => [word, i]), ...TENS.map((word, i) => [word, 20 + 10 * i]), ...TH.map((word, i) => [word, 4 + i]), ...TENS.map((word, i) => [word.replace(/y$/, 'ieth'), 20 + 10 * i])]);
const TIMES = new Map([['dozen', 12], ['hundred', 100], ['thousand', 1000], ['grand', 1000], ['k', 1000], ['million', 1000000]]);
const TOKEN = /\d{1,3}(?:[.,' ]\d{3})+(?!\d)|\d+[½¼¾]|\d+(?:[.,:]\d+)?|\p{L}+/gu;
const BROKEN = freeze({ '½': 0.5, '¼': 0.25, '¾': 0.75 }), AND_A_HALF = /^and a half\b/i;
/** "14,000", "14.000" and "14 000" are fourteen thousand; "4.5" and "4½" are four and a half. */
const fromDigits = (text) => (BROKEN[text.at(-1)] ? Number(text.slice(0, -1)) + BROKEN[text.at(-1)] : Number(/^\d{1,3}(?:[.,' ]\d{3})+$/.test(text) ? text.replace(/\D/g, '') : text.replace(/[,:]/, '.')));
/** "Twenty" can go on with "three", "hundred" with "and five"; "five" cannot go on with "five". */
const goesOn = ({ part, big }, value) => (big ? value < 100 : part % 10 === 0 && part % 100 >= 20 && value > 0 && value < 10);

/** Every number in a text, in digits or in words: `[{ value, from, to, unit }]`. `unit` is the word after it, or "money" for a sign before it. */
export function numbersIn(raw) {
  const text = plain(raw);
  const found = [];
  let now = null, read = 0; // read: up to where the text belongs to "and a half" already
  const close = () => { if (now) found.push(now); now = null; };
  const begin = (value, from, to) => { close(); now = { whole: 0, part: value, big: false, from, to, end: to }; };
  for (const { 0: token, index: from } of text.matchAll(TOKEN)) {
    if (from < read) continue;
    const word = token.toLowerCase();
    const to = from + token.length;
    if (now && !/^[\s-]*$/.test(text.slice(now.end, from))) close();
    if (/^\d/.test(word)) begin(fromDigits(word), from, to);
    else if (VALUE.has(word)) {
      if (now && goesOn(now, VALUE.get(word))) now = { ...now, part: now.part + VALUE.get(word), big: false, to, end: to };
      else begin(VALUE.get(word), from, to);
    } else if (TIMES.has(word) && (now ? word !== 'k' || now.end === from : !['k', 'grand'].includes(word))) {
      const by = TIMES.get(word);
      const { whole, part, from: start } = now ?? { whole: 0, part: 1, from };
      now = by >= 1000 ? { whole: whole + (part || 1) * by, part: 0, big: true, from: start, to, end: to } : { whole, part: (part || 1) * by, big: true, from: start, to, end: to };
    } else if (word === 'and' && now?.part && !now.big && AND_A_HALF.test(text.slice(from))) { read = from + 'and a half'.length; now = { ...now, part: now.part + 0.5, to: read, end: read }; }
    else if (word === 'and' && now?.big) now = { ...now, end: to };
    else close();
  }
  close();
  return found.map(({ whole, part, from, to }) => freeze({ value: whole + part, from, to, unit: unitOf(text, from, to) }));
}
function unitOf(text, from, to) {
  if (/[$€£]\s?$/.test(text.slice(0, from))) return 'money';
  const [, sign, word] = text.slice(to).match(/^[\s-]*(?:([$€£%])|(\p{L}+))/u) ?? [];
  if (sign) return sign === '%' ? 'percent' : 'money';
  if (!word) return null;
  const low = word.toLowerCase().replace(/s$/, '');
  return /^(?:euro|dollar|pound|buck|quid|franc|cent|eur|usd|gbp|chf)$/.test(low) ? 'money' : low;
}

/** A whole number in words, as somebody would write it out: "fourteen thousand five hundred". */
export function spelled(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return `${TENS[Math.floor(n / 10) - 2]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`;
  if (n < 1000) return `${ONES[Math.floor(n / 100)]} hundred${n % 100 ? ` ${spelled(n % 100)}` : ''}`;
  const [by, name] = n < 1e6 ? [1000, 'thousand'] : [1e6, 'million'];
  return `${spelled(Math.floor(n / by))} ${name}${n % by ? ` ${spelled(n % by)}` : ''}`;
}

/** Digits that belong together, as in a telephone number: "0171 555 0142" is one string of eleven. */
export const digitsIn = (text) => (plain(text).match(/\d(?:[ ()./-]{0,3}\d)*/g) ?? []).map((run) => run.replace(/\D/g, '')).filter((run) => run.length > 2);

/** The first letter as at the beginning of a sentence, and a full stop at its end. */
export const asSentence = (text) => { const line = plain(text); return line && line.charAt(0).toUpperCase() + line.slice(1) + (/[.!?…]["']?$/.test(line) ? '' : '.'); };
/** "One, two and three." */
export const andList = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
