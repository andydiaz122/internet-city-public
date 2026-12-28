// Which posts of a public profile may be shown at all, and how much of one fits on a board or into a sentence.
import { plain } from '../../src/ui/words.js';
import { factsOf } from './quotes.js';

/** Why a post stays where it is, or null. The figure in the street says less than this lets through: see against() in quotes.js. */
export function keptBack(post) {
  const facts = factsOf(post);
  if (!facts.own) return 'not a whole own post';
  if (!facts.linked) return 'no date or address';
  if (facts.quoting) return 'answers another post';
  if (!facts.english) return 'not English, so this city cannot tell what it touches';
  if (facts.sensitive) return 'touches something sensitive';
  return facts.length ? null : 'has no words';
}
/** Newest first. @param {{now:number}} o a post from tomorrow has a clock that is wrong, and is left out */
export const showable = (posts, { now }) => posts.filter((post) => !keptBack(post) && Date.parse(post.time) <= now).sort((a, b) => Date.parse(b.time) - Date.parse(a.time));

const sentences = new Intl.Segmenter('en', { granularity: 'sentence' });
/** The beginning of a text: whole sentences, as many as fit. Whatever is left out is marked, and where not even one sentence fits it ends after a word.
 *  @returns {{text:string, cut:boolean}} */
export function beginning(text, most) {
  const whole = String(text ?? '').trim();
  if (whole.length <= most) return { text: whole, cut: false };
  let kept = '';
  for (const { segment } of sentences.segment(whole)) { if (`${kept}${segment}`.trimEnd().length + 2 > most) break; kept += segment; }
  if (kept.trim()) return { text: `${kept.trimEnd()} …`, cut: true };
  const letters = [...whole].slice(0, Math.max(1, most - 1)).join(''), at = letters.search(/\s\S*$/);
  return { text: `${(at > most / 3 ? letters.slice(0, at) : letters).trimEnd()}…`, cut: true };
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** "21 December", with the year only when it is another one. */
export function dayIn(time, now = Date.now()) {
  const d = new Date(time);
  return Number.isNaN(d.getTime()) ? 'on a day that is not known' : `${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() === new Date(now).getFullYear() ? '' : ` ${d.getFullYear()}`}`;
}
export const clockOf = (time) => { const d = new Date(time); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
const pen = globalThis.document?.createElement('canvas').getContext('2d');
/** How wide a text is in the letters of this city, in CSS pixels. Without a browser nobody knows. */
export const widthAt = (size) => (pen ? (text) => { pen.font = `${size}px "Times New Roman", Times, serif`; return pen.measureText(text).width; } : undefined);
/** A name may be one word without an end: a place to break it every so many letters, which nobody sees. */
export const breakable = (name) => String(name ?? '').replace(/\S{24}(?=\S)/gu, '$&\u200b');
/** What hangs over a head has a certain width, and "(unclaimed)" has to stay readable: so the name gives way.
 *  @param {{claimed?:boolean, width?:number, measure?:(text:string)=>number}} o  CSS pixels, see KINDS.name in src/people/visitors/paper.js */
export function nameSlip(name, { claimed = false, width = 212, measure = (text) => text.length * 7.4 } = {}) {
  const end = claimed ? '' : ' (unclaimed)', letters = [...(plain(name, 200) || 'No name')];
  if (measure(letters.join('') + end) <= width) return letters.join('') + end;
  while (letters.length > 1 && measure(`${letters.join('').trimEnd()}…${end}`) > width) letters.pop();
  return `${letters.join('').trimEnd()}…${end}`;
}
