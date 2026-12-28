// The interview without paper: which question comes, what may be noted from an answer, what is missing. No model is asked. A note is always a sentence of the visitor's,
// word for word, and what kind of note it is follows from the question, never from the answer.
import { touchy } from './hush.js';

export const MOST = 3; // notes from one answer
const LONGEST = 300; // characters of a sentence that can be a note: a page without a full stop is no note
const KIND = { 1: 'event', 2: 'event', 3: 'skill', 4: 'event', 5: 'event', 6: 'event', 7: 'goal' }; // by part of the interview
const OWN = { 1.5: 'habit', 3.4: 'event', 4.3: 'habit', 4.4: 'role', 6.2: 'habit', 7.2: 'event', 7.3: 'limit', 7.4: 'estimate' }; // where a question asks for something else than its part
const TIME = /\b(\d{1,2}[:.]\d{2}|\d{1,2}\s?(?:am|pm|o.clock)|noon|midnight|half past|quarter (?:to|past)|at (?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d{1,2}))\b/i;
const EVENING = /\b(evening|dinner|supper|night|bed|sleep|slept|1[89][:.]\d{2}|2[0-3][:.]\d{2}|(?:[6-9]|1[01])\s?pm)\b/i;
const NUMBER = /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|a dozen|half an?|an? (?:hour|day|week|month|year)|no(?:ne|thing)?|zero)\b/i;
const LENGTH = /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|a|an|few|couple|several)\s+(?:more\s+)?(?:hours?|days?|weeks?|weekends?|months?|years?)\b/i;
const ROLE = /\b(friend|colleague|cowork\w*|boss|manager|team ?mate|neighbou?r|teacher|professor|mentor|coach|trainer|brother|sister|mother|father|mum|mom|dad|parents?|partner|wife|husband|son|daughter|cousin|uncle|aunt|grand\w+|classmate|customer|client|family|stranger|librarian|landlord|expert|nobody|no one)\b/i;

const BARE = /^\W*(no|nope|nothing|nobody|no one|none|never|not really|i have nothing|there is none)\b.{0,14}$/i;
const DATE = /\b(today|yesterday|last (?:night|week|month|year)|days? ago|weeks? ago|months? ago|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|\d{1,2}[./]\d{1,2}|20\d\d)\b/i;
const VISIBLE = /\b(see|seen|show\w*|visible|look\w*|receipts?|certificates?|publish\w*|lists?|photos?|sold|signed|passed|finished|there (?:is|are|would|will)|proof|counts?|on the (?:wall|web|shelf))\b/i;

/** The conditions of the file, as far as a program can see them by the words. Conditions that need judgement are not asked at all: better one question too few than one that has been answered already. */
const MISSING = {
  'no time is named': (t) => !TIME.test(t), 'the evening is missing': (t) => !EVENING.test(t), 'the estimate is missing': (t) => !(/\b(thought|expected|planned|estimat\w+|guess\w*|supposed|hoped)\b/i.test(t) && LENGTH.test(t)),
  "only 'no'": (t) => BARE.test(t.trim()), nothing: (t) => BARE.test(t.trim()), nobody: (t) => BARE.test(t.trim()), 'no case': (t) => BARE.test(t.trim()),
  'no number': (t) => !NUMBER.test(t), 'planned hours': (t) => !NUMBER.test(t), 'a list without dates': (t) => !DATE.test(t), 'a name is given': (t) => !ROLE.test(t), 'nothing visible': (t) => !VISIBLE.test(t),
  "a trait instead of an event ('I am lazy')": (t) => /\b(lazy|undisciplined|weak|stupid|no (?:will ?power|discipline|patience))\b/i.test(t), 'money is named with an amount': (t) => touchy(t) === 'money',
};

export function createInterview(file) {
  const byId = new Map(file.questions.map((q) => [q.id, q])), order = file.questions.map((q) => q.id);
  return {
    parts: file.parts, byId, short: file.questions.filter((q) => q.short_path), all: file.questions,
    inPart: (n) => file.questions.filter((q) => q.part === n),
    /** The next question nobody has answered, first of the short path, then of the part that was chosen.
     *  @param {{said:(id:string)=>boolean, passed:Set<string>, part:number|null}} o */
    next({ said, passed, part }) { const list = part ? file.questions.filter((q) => q.part === part) : file.questions.filter((q) => q.short_path); return list.find((q) => !said(q.id) && !passed.has(q.id)) ?? null; },
    order,
  };
}

/** Counts that must fit together, question 2.3. @returns {{sum:number, started:number}|null} when they do not */
export function misfit({ started, finished, going, dropped }) {
  const sum = [finished, going, dropped].reduce((n, x) => n + (Number(x) || 0), 0);
  return [started, finished, going, dropped].every((x) => Number.isInteger(Number(x)) && String(x).trim() !== '') && sum === Number(started) ? null : { sum, started: Number(started) || 0 };
}

/** @returns {string|null} the one question that is asked after an answer, in the words of the file */
export const followUp = (question, text) => question.follow_up.find((f) => MISSING[f.if]?.(text))?.ask ?? null;

/** An answer cut into its sentences. A line break ends one too; “e.g.”, “3.5” and “18.30” do not. */
export const sentences = (text) => text.split(/\n+/).flatMap((line) => line.replace(/\b(e\.g|i\.e|etc|vs|mr|mrs|ms|dr|no|approx)\.\s/gi, '$1\u0001 ').split(/(?<=[.!?…]["”’)]?)\s+(?=\S)/)).map((s) => s.replaceAll('\u0001', '.').replace(/\s+/g, ' ').trim()).filter((s) => /\p{L}/u.test(s));

/** A capital letter where none is due, in an answer about other people, or after a word such as “met”: probably somebody's name. Weekdays, months and “I” are none. */
const NO_NAME = /^(I|I['’]\w+|Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)(day)?s?$|^(January|February|March|April|May|June|July|August|September|October|November|December|Christmas|Easter|Internet|English|Mum|Mom|Dad)$/;
export function names(sentence, aboutPeople) {
  const words = sentence.split(/\s+/).map((w) => w.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ''));
  return words.some((w, i) => i > 0 && /^\p{Lu}\p{Ll}+$/u.test(w) && !NO_NAME.test(w) && (aboutPeople || /^(asked|told|met|called|phoned|visited|married|thanked|helped)$/i.test(words[i - 1])));
}
/** Why no note may be made from these words, or null. @param {boolean} [aboutPeople] whether the question asks about other people */
export const forbidden = (text, aboutPeople = false) => touchy(text) ?? (names(text, aboutPeople) ? 'somebody by name' : null);

/** What may be noted from an answer: at most three sentences, each with itself as proof, and what was left out and why.
 *  @returns {{notes:{kind:string, what:string, quote:string}[], hushed:string[], more:number}} */
export function notesFrom(question, text) {
  const kind = OWN[question.id] ?? KIND[question.part] ?? 'event', people = question.part === 4, all = sentences(text), hushed = [...new Set(all.map((s) => forbidden(s, people)).filter(Boolean))];
  if (question.id === '6.1' && (hushed.includes('your health') || /\b(died|death|funeral|passed away|lost my)\b/i.test(text))) return { notes: [], hushed: ['what happened to you'], more: 0 }; // illness and loss: nothing at all is noted from this answer
  const good = all.filter((s) => !forbidden(s, people) && s.length >= 12 && s.length <= LONGEST), says = (s) => (TIME.test(s) || NUMBER.test(s) ? 2 : 0) + (s.split(' ').length > 6 ? 1 : 0);
  const best = [...good].sort((a, b) => says(b) - says(a)).slice(0, MOST); // an hour or a number says more than “I got up”
  return { notes: good.filter((s) => best.includes(s)).slice(0, MOST).map((s) => ({ kind, what: s.replace(/[.!?]$/, ''), quote: s })), hushed, more: Math.max(0, good.length - MOST) };
}
/** Whether these words stand in the answer; capitals, line breaks and punctuation do not matter. A note whose quote does not occur is thrown away. */
export const stands = (quote, text) => { const plain = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); return plain(quote).length > 0 && ` ${plain(text)} `.includes(` ${plain(quote)} `); };
