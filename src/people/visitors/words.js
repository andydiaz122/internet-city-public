// Words on a slip of paper: where the lines break, which way they run, and how long they take to read. No drawing here.
const letters = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const words = new Intl.Segmenter(undefined, { granularity: 'word' });
const lettersOf = (text) => Array.from(letters.segment(text), (s) => s.segment);

const DENSE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu; // each says about as much as two letters
/** ms it takes to read a text once one has begun. */
export const readingTime = (text) => (lettersOf(text).length + (text.match(DENSE)?.length || 0)) * 60;

/** Decided by the first letter, as most programs do it. */
export function directionOf(text) {
  const first = text.match(/\p{L}/u);
  return first && /[\p{Script=Hebrew}\p{Script=Arabic}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}\p{Script=Adlam}]/u.test(first[0]) ? 'rtl' : 'ltr';
}

/** Cuts a text into pieces that stay whole: words with the punctuation that belongs to them. A line may end after each of them. */
function piecesOf(text) {
  const pieces = [];
  for (const { segment, isWordLike } of words.segment(text)) {
    const last = pieces.at(-1);
    if (!segment.trim()) { if (last) last.space = true; continue; }
    if (last && !last.space && (!isWordLike || !last.word)) { last.text += segment; last.word ||= isWordLike; }
    else pieces.push({ text: segment, word: isWordLike, space: false });
  }
  return pieces;
}

function fill(pieces, measure, width) {
  const lines = [];
  let line = '';
  for (const { text, space } of pieces) {
    for (const part of measure(text) > width ? chop(text, measure, width) : [text]) {
      if (line && measure(line + part) > width) { lines.push(line.trimEnd()); line = ''; }
      line += part;
    }
    if (space) line += ' ';
  }
  if (line.trim()) lines.push(line.trimEnd());
  return lines;
}

/** For a word that is wider than the paper. */
function chop(text, measure, width) {
  const parts = [''];
  for (const letter of lettersOf(text)) {
    if (parts.at(-1) && measure(parts.at(-1) + letter) > width) parts.push('');
    parts[parts.length - 1] += letter;
  }
  return parts;
}

/** Shortens one line until it fits, with an ellipsis. */
export function shorten(text, measure, width) {
  if (measure(text) <= width) return text;
  const all = lettersOf(text);
  while (all.length && measure(`${all.join('').trimEnd()}…`) > width) all.pop();
  return `${all.join('').trimEnd()}…`;
}

/** Lines of about the same length, as few as fit into `width`, at most `most` of them.
 *  @param {(text:string)=>number} measure */
export function wrap(text, measure, width, most = 8) {
  const pieces = piecesOf(text);
  let lines = fill(pieces, measure, width);
  if (lines.length > most) return [...lines.slice(0, most - 1), shorten(`${lines[most - 1]}…`, measure, width)];
  if (lines.length < 2) return lines;
  let narrow = Math.max(width / 2, ...pieces.map((p) => Math.min(width, measure(p.text)))), wide = width;
  while (wide - narrow > 4) {
    const middle = (narrow + wide) / 2, tried = fill(pieces, measure, middle);
    if (tried.length > lines.length) narrow = middle; else { wide = middle; lines = tried; }
  }
  return lines;
}
