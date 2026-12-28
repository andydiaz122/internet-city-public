// What can be counted about one evening from its record, with the events that every figure rests on. The sentences of the sheet
// (sim/sheetWords.js) take their figures from here and from nowhere else.
import { hash } from './chance.js';
import { tells } from './moves.js';
import { VISITOR } from './table.js';

const freeze = Object.freeze;
export const isSpoken = ({ kind }) => kind === 'line' || kind === 'reaction';
export const isYours = ({ who, kind }) => who === VISITOR && kind === 'line';
const isTheirs = ({ who, kind }) => who !== VISITOR && kind === 'line';
const ids = (events) => events.map(({ id }) => id);

/** Whoever begins like this wants something. "Tell him somebody offered eight" is a request for the ear, and advice for whoever said it. */
const WANTS = /\?\s*$|^(?:(?:oh|and|so|well|but),? )*(?:please|come on|can|could|may|would|will|let me|play|give|show|lend)\b/i;

/** What somebody thinks, would do or is about to say is in the first person as well, and tells nothing of their own. */
const MERELY = new RegExp([
  "\\bi(?:['’]d| would|['’]ll| will| can| could| should| might| think| guess| mean| suppose| hope| understand| see| agree| know| do(?:n['’]?t| not) (?:know|think|mean|see|want to))\\b",
  "\\bwe(?:['’]d| would| could| should| can| all|['’]re all)\\b", '\\bi (?:am|do|did|have|was)(?=\\s*[.,!])', '\\blet me\\b', '\\bif you ask me\\b',
  '\\b(?:in )?my (?:view|opinion|eyes|guess|point|question|turn|fault|mistake)\\b', '\\b(?:for|to|with|tell|excuse|believe|trust|ask|of) me\\b',
].join('|'), 'gi');
const MINE = /\b(?:i|my|mine|me|we|our|ours|us)\b/i;
/** Is this about the visitor or their own people? "My brother tunes pianos" is; "That sounds lonely" and "I would keep it" are not. */
export const isOwn = (event) => event.depth > 0 && tells(event) && !event.private && MINE.test((event.text ?? '').replace(MERELY, ''));

/** The evening begins for the visitor when they sit down, or with their first word. */
export const satDownAt = (events) => events.find((event) => event.who === VISITOR && (event.what === 'sits-down' || event.kind === 'line'))?.at ?? null;
/** "8:52": minutes and seconds since the visitor sat down. */
export const clockOf = (events) => { const since = satDownAt(events) ?? 0; return (at) => { const s = Math.max(0, Math.floor(at - since + 1e-6)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }; };

const SMALL = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const count = (n) => SMALL[n] ?? String(n);
export const many = (n, one, more = `${one}s`) => `${count(n)} ${n === 1 ? one : more}`;
export const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${count(n)} times`);
export const first = (text) => text.charAt(0).toUpperCase() + text.slice(1);
/** Under a minute and a half in seconds, then to the half minute. */
export function lasting(seconds) {
  if (seconds < 90) return many(Math.round(seconds), 'second');
  const halves = Math.round(seconds / 30), whole = Math.floor(halves / 2);
  return halves % 2 ? `${count(whole)} and a half minutes` : many(whole, 'minute');
}
/** One of several wordings, the same for the same evening however often it is read. */
export const oneOf = (seed, name, list) => list[hash(`${seed}/${name}`) % list.length];

/** The remark that answers a question to the visitor: theirs, before anybody else has gone on. */
function answerTo(question, events) {
  const next = events.find((event) => event.id > question.id && (isYours(event) || (event.kind === 'silence' && event.why === 'asked') || (isTheirs(event) && event.asks && event.to === VISITOR)));
  return next && isYours(next) ? next : null;
}
const silenceAfter = (question, events) => { const next = events.find((event) => event.id > question.id && ((event.kind === 'silence' && event.why === 'asked') || isYours(event))); return next?.kind === 'silence' ? next : null; };
const wordsIn = (events) => events.reduce((sum, { words = 0 }) => sum + words, 0);
const median = (list) => { const sorted = [...list].sort((a, b) => a - b); return sorted[Math.floor((sorted.length - 1) / 2)] ?? 0; };

/** Was this said about the visitor's last remark? "Go on, love." and "Are you sure?" are; "And the beer? Warm?" only follows it. */
export const isAbout = ({ point = '', why = '', asks }) => Boolean(asks) && why.startsWith('answers') && (point ?? '').startsWith('common/');

/** Everything that a sentence may name. */
export function tonight(talk, events) {
  const since = satDownAt(events), here = events.filter(({ at }) => since !== null && at >= since), lines = here.filter(({ kind }) => kind === 'line');
  const yours = lines.filter(isYours), theirs = lines.filter(isTheirs), end = events.at(-1)?.at ?? 0;
  const openings = here.filter(({ kind }) => kind === 'opening');
  const asked = theirs.filter(({ asks, to }) => asks && to === VISITOR).map((question) => freeze({ question, answer: answerTo(question, here), silence: silenceAfter(question, here) }));
  const questions = yours.filter(({ asks, text }) => asks || /\?\s*$/.test(text ?? '')), stories = yours.filter(isOwn), requests = yours.filter(({ act, text }) => act === 'request' && WANTS.test(text ?? ''));
  return freeze({
    talk, events, here, since, end, clock: clockOf(events), nameOf: (id) => talk.graph.lives[id]?.name ?? id,
    lines, yours, theirs, openings, asked, questions, stories, requests, last: yours.at(-1) ?? null,
    open: asked.filter(({ answer, silence }) => !answer && silence), words: wordsIn(yours), middle: median(yours.map(({ words }) => words)), theirMiddle: median(theirs.map(({ words }) => words)),
    sorry: yours.filter(({ text }) => /\bsorry\b/i.test(text ?? '')),
  });
}

/** A quotation without an end of its own gets one where the sentence around it ends. */
const ended = (text) => text.replace(/([^.!?…])”(?=$| [A-Z“])/g, '$1”.');
/** A sentence, the events it rests on and the figures in it, so that both can be counted again. */
export const say = (text, events = [], counts = {}) => freeze({ text: ended(first(text.trim())), events: freeze(ids([events].flat().filter(Boolean))), counts: freeze({ ...counts }) });
const lengthOf = (text) => text.split(/\s+/).length;
/** A remark as it is quoted inside a sentence: whole when it is short, else as many of its first sentences as fit, its first clause, or its first words. */
export function quoted(text, most = 12) {
  const whole = text.trim();
  if (lengthOf(whole) <= most) return `“${whole}”`;
  const some = whole.split(/(?<=[.!?])\s+/).reduce((all, one) => (all.done || lengthOf(`${all.text} ${one}`.trim()) > most ? { ...all, done: true } : { text: `${all.text} ${one}`.trim() }), { text: '' }).text;
  if (some) return `“${some}”`;
  const words = whole.split(/\s+/).slice(0, most).join(' '), clause = words.replace(/^(.*)[,;:]\s.*$/, '$1');
  return `“${(lengthOf(clause) >= 4 ? clause : words).replace(/[,;:.]$/, '')} …”`;
}
