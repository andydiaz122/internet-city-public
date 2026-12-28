// The words of a turn: cleaned, counted, and with passages from other turns marked, so that they can go when their writer goes.
const SAME = 8; // so many words in a row are no accident any more
const GONE = '[words taken back]';

/** Line breaks stay. Signs that nobody sees go: some of them turn the words around them. */
export function clean(text) {
  if (typeof text !== 'string') throw new TypeError('Words must be a text.');
  return text.replace(/\r\n?|[\u2028\u2029]/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, ' ').replace(/[\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').replace(/\n{3,}/g, '\n\n').trim();
}
/** Words as a reader would count them. Writing without spaces and words without an end count by their length, else they would slip under every limit. */
export function wordsIn(text) {
  let n = 0;
  for (const [run] of text.matchAll(/\S+/gu)) { let weight = 0; for (const sign of run) weight += /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(sign) ? 10 : 1; n += Math.ceil(weight / 20); }
  return n;
}
/** The text of kept parts. */
export const textOf = (parts) => (parts ?? []).map((p) => (typeof p === 'string' ? p : p.text ?? GONE)).join('');

const plain = (word) => word.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
const tokens = (text) => [...text.matchAll(/\S+/gu)].map((m) => ({ from: m.index, to: m.index + m[0].length, word: plain(m[0]) }));
/** Cuts a text into the writer's own words (strings) and passages that stand word for word in other turns: { turn, by, text }.
 *  @param {{id:string, by:string, parts:Array}[]} turns what the writer could read. Rephrased or short quotes are not found. */
export function quoting(text, turns) {
  const mine = tokens(text), known = new Map(), key = (list, i) => list.slice(i, i + SAME).map((t) => t.word).join(' ');
  if (mine.length < SAME) return [text];
  for (const turn of turns) for (const part of turn.parts ?? []) {
    const source = typeof part === 'string' ? { by: turn.by, list: tokens(part) } : part.text && { by: part.by, list: tokens(part.text) };
    if (source) for (let i = 0; i + SAME <= source.list.length; i++) { const k = key(source.list, i); if (!known.has(k)) known.set(k, { turn: turn.id, by: source.by, list: source.list, i }); }
  }
  const parts = []; let from = 0;
  for (let i = 0; i + SAME <= mine.length; i++) {
    const hit = known.get(key(mine, i)); if (!hit) continue;
    let n = SAME; while (i + n < mine.length && hit.list[hit.i + n]?.word === mine[i + n].word) n++;
    if (mine[i].from > from) parts.push(text.slice(from, mine[i].from));
    from = mine[i + n - 1].to; parts.push({ turn: hit.turn, by: hit.by, text: text.slice(mine[i].from, from) }); i += n - 1;
  }
  if (from < text.length || !parts.length) parts.push(text.slice(from));
  return parts;
}
