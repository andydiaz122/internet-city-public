// Where lines end. A browser breaks lines for an element but not for a canvas, and both must break at the same words, so the
// posters break their own. A text becomes pieces between which a line may end; widths are in em.

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const SIMPLE = /^[ -~\u00a0-\u02ff\u2010-\u2027]*$/; // Latin letters and marks, each a letter of its own: no need for the segmenter, which is slow
/** What a reader sees as one letter: also an emoji of several parts. */
export const lettersOf = (text) => (SIMPLE.test(text) ? text.split('') : Array.from(graphemes.segment(text), (s) => s.segment));

const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
const NOT_FIRST = /^[\p{Pe}\p{Pf}\p{Po}\u3005\u301c\u30fb\u30fc\uff5e\u3041\u3043\u3045\u3047\u3049\u3063\u3083\u3085\u3087\u30a1\u30a3\u30a5\u30a7\u30a9\u30c3\u30e3\u30e5\u30e7]/u;
const NOT_LAST = /[\p{Ps}\p{Pi}]$/u;
const PIECE = /([^\s\u200b]|[\u00a0\u202f\ufeff])*(?:(?![\u00a0\u202f\ufeff])[\s\u200b])*/g; // a word and the space behind it; some spaces hold words together
const HYPHENS = /(?<=\p{L}{2}[-\u2010\u2013\u2014])(?=\p{L}{2})|(?<=\u2014)(?=\S)/u;
const DASH = /^[-\u2013\u2014]$/; // between two words it stays with the first
const JOINT = /[/\-_?&=#,]/; // where an address may be cut
const WEAK = /[.@]/; // and where only if there is no other place: "example." is no whole thing
const CLINGS = /[/.\u2026]/; // never the first in a line: the second slash, and the dots behind a shortened address

/** Words of scripts without spaces, with punctuation kept where it belongs. */
function unspaced(word, lang) {
  let segmenter;
  try { segmenter = new Intl.Segmenter(lang, { granularity: 'word' }); } catch { segmenter = new Intl.Segmenter(undefined, { granularity: 'word' }); }
  const parts = [];
  for (const { segment } of segmenter.segment(word)) {
    if (parts.length && (NOT_FIRST.test(segment) || NOT_LAST.test(parts.at(-1)))) parts[parts.length - 1] += segment;
    else parts.push(segment);
  }
  return parts;
}

/** @param {(text:string)=>number} measure
 *  @returns {{text:string, gap:string, width:number, gapWidth:number, count:number}[]} put together again they are the text; `gap` is the space behind */
export function piecesOf(line, lang, measure) {
  const pieces = [];
  for (const [found] of line.matchAll(PIECE)) {
    if (!found) continue;
    const word = found.replace(/[\s\u200b]+$/, ''), gap = found.slice(word.length);
    if (DASH.test(word) && pieces.length) { const { text, gap: between } = pieces.pop(); pieces.push(piece(text + between + word, gap, measure)); continue; }
    const parts = UNSPACED.test(word) ? unspaced(word, lang) : /:\/\/|\.\w+\//.test(word) ? [word] : word.split(HYPHENS);
    parts.forEach((text, i) => pieces.push(piece(text, i === parts.length - 1 ? gap : '', measure)));
  }
  return pieces;
}
const piece = (text, gap, measure) => ({ text, gap, width: text ? measure(text) : 0, gapWidth: gap ? measure(gap) : 0, count: lettersOf(text).length });

/** Cuts pieces wider than `most`: addresses at their joints, everything else between two letters.
 *  @returns {{pieces:object[], torn:boolean}} torn: something was cut where one would rather not */
export function cutWide(pieces, most, tracking, measure) {
  const wide = (p) => p.width + p.count * tracking > most;
  if (!pieces.some(wide)) return { pieces, torn: false };
  let torn = false;
  const cut = pieces.flatMap((p) => {
    if (!wide(p)) return [p];
    const letters = lettersOf(p.text), parts = [], address = p.count > 20 && /[/.@_-]/.test(p.text);
    let start = 0, end = 0, width = 0, joint = 0, weak = 0;
    while (end < letters.length) {
      const next = width + measure(letters[end]) + tracking;
      if (next > most && end > start) {
        const enough = start + (end - start) * 0.45, good = address && joint > enough, at = good ? joint : address && weak > enough ? weak : end;
        torn ||= !good;
        parts.push(letters.slice(start, at).join(''));
        start = end = joint = weak = at;
        width = 0;
        continue;
      }
      width = next;
      end++;
      if (CLINGS.test(letters[end] ?? '')) continue;
      if (JOINT.test(letters[end - 1])) joint = end;
      else if (WEAK.test(letters[end - 1])) weak = end;
    }
    parts.push(letters.slice(start).join(''));
    return parts.map((text, i) => piece(text, i === parts.length - 1 ? p.gap : '', measure));
  });
  return { pieces: cut, torn };
}

const SAME = 1e-9; // two prices this close are equal, and which sum came out lower is an accident
/** As few lines as possible, and among those the most even ones; of equally even ones those that fill the first lines first.
 *  @param {number} most the widest a line may be  @param {boolean} even also the last line should be about as long as the others
 *  @returns {{from:number, to:number, width:number}[]} pieces from..to-1 make one line */
export function breakLines(pieces, most, tracking, even) {
  const n = pieces.length, lines = new Int32Array(n + 1), cost = new Float64Array(n + 1), next = new Int32Array(n + 1), widths = new Float64Array(n);
  for (let i = n - 1; i >= 0; i--) {
    lines[i] = 0x7fffffff;
    for (let j = i, before = 0; j < n; j++) {
      const p = pieces[j], width = before + p.width + p.count * tracking;
      if (width > most && j > i) break;
      const slack = Math.max(0, 1 - width / most), last = j === n - 1, count = 1 + lines[j + 1];
      // In a long column only a last line of a single short word disturbs.
      const price = cost[j + 1] + (last && !even ? (slack > 0.82 && i > 0 ? 0.3 : 0) : slack * slack);
      if (count < lines[i] || (count === lines[i] && price < cost[i] + SAME)) { lines[i] = count; cost[i] = price; next[i] = j + 1; widths[i] = width; }
      before = width + p.gapWidth + p.gap.length * tracking;
    }
  }
  const found = [];
  for (let i = 0; i < n; i = next[i]) found.push({ from: i, to: next[i], width: widths[i] });
  return found;
}
