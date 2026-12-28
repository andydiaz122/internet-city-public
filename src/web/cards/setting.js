// Sets a text in lines. The result knows where every line stands but not yet where on the sheet.
import { breakLines, cutWide, piecesOf } from './breaking.js';
import { INK, SIZES, familyFor, mannerOf } from './type.js';

const BLANK = 0.5; // an empty line is worth half a line
const HUNG = 40; // from this size on, opening quotation marks move into the margin
const HANG = 20; // so far at most, or the frame of the case would cover them
const TORN = 30; // above this size no word is cut in two
const LONGEST = 38; // em: a longer line is hard to find back from
const RIGHT_TO_LEFT = /^[^\p{L}]*[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}]/u;

/** Measures a text once, for as many sizes as somebody wants to try.
 *  @param {{text:string, links?:{url:string, text:string, at?:number}[]}|string} content links with `at` are found inside the text */
export function prepare(content, { measure, lang, bold = false, colour = INK }) {
  const { text, links = [] } = typeof content === 'string' ? { text: content } : content;
  const style = { bold, family: familyFor(lang) }, width = (words) => measure(words, style);
  let from = 0;
  const paragraphs = text.split('\n').map((line) => {
    const paragraph = { from, pieces: line.trim() ? piecesOf(line, lang, width) : [], rtl: RIGHT_TO_LEFT.test(line), empty: !line.trim() };
    from += line.length + 1;
    return paragraph;
  });
  const pieces = paragraphs.flatMap((p) => p.pieces), sum = (of) => pieces.reduce((all, p) => all + of(p), 0);
  return {
    text, links: links.filter((l) => Number.isInteger(l.at)), paragraphs, style, colour, width, manner: mannerOf(text),
    long: sum((p) => p.width + Math.min(p.gapWidth, 0.5)), // in one line, in em; wide gaps may fall away at a line's end
    solid: sum((p) => p.width), letters: sum((p) => p.count), // without any gap
  };
}

/** @returns {{size:number, tracking:number, before:string, lines:object[], height:number, torn:boolean}}
 *    lines: { y, width, rtl, hang, runs: [{ text, url? }], after }; y is the baseline, counted from the top of the letters of the first
 *    line. `before`, the runs and what comes `after` each line are together the text, letter for letter. */
export function compose(prepared, { width, size }) {
  const { manner, paragraphs, style, colour } = prepared, most = Math.min(width / size, LONGEST), tracking = manner.tracking(size), leading = manner.leading(size);
  const even = prepared.long * 1.05 < most * 7;
  const lines = [];
  let y = manner.rise, blank = 0, torn = false;
  for (const { from, pieces, rtl, empty } of paragraphs) {
    if (empty) { blank += BLANK; continue; }
    const cut = cutWide(pieces, most, tracking, prepared.width);
    torn ||= cut.torn;
    let at = from;
    for (const line of breakLines(cut.pieces, most, tracking, even)) {
      const all = cut.pieces.slice(line.from, line.to).map((p) => p.text + p.gap).join(''), words = all.slice(0, all.length - cut.pieces[line.to - 1].gap.length);
      if (lines.length) y += leading * (1 + blank);
      blank = 0;
      const mark = size >= HUNG && !rtl && words.match(/^["\u201c\u201e\u2018']/)?.[0];
      lines.push({ y: y * size, width: line.width * size, rtl, hang: mark ? Math.min(HANG, prepared.width(mark) * size) : 0, from: at, to: at + words.length, runs: runsOf(words, at, prepared.links) });
      at += all.length;
    }
  }
  lines.forEach((line, i) => { line.after = prepared.text.slice(line.to, lines[i + 1]?.from); });
  return { size, tracking: tracking * size, style, colour, before: prepared.text.slice(0, lines[0]?.from), lines, height: lines.length ? (y + manner.fall) * size : 0, leading: leading * size, torn };
}

/** Cuts a line at the ends of its links. */
function runsOf(words, at, links) {
  const runs = [], end = at + words.length;
  let done = at;
  const push = (to, url) => { if (to > done) runs.push({ text: words.slice(done - at, to - at), ...(url && { url }) }); done = Math.max(done, to); };
  for (const link of links) {
    const from = Math.max(link.at, done), to = Math.min(link.at + link.text.length, end);
    if (to <= from) continue;
    push(from);
    push(to, link.url);
  }
  push(end);
  return runs;
}

/** The type in which a text fills a box best: as large as it goes, but rather a little smaller than with ragged single words.
 *  @returns {object|null} what compose() returns, or null when it does not fit in any size */
export function fitText(prepared, { width, height, sizes = SIZES }) {
  const { solid, letters, manner } = prepared;
  let best = null, largest = 0;
  for (const size of sizes) {
    if (largest && size < largest * 0.6) break;
    const fewest = Math.max(1, Math.ceil(((solid + letters * manner.tracking(size)) * size) / width)); // lines, if no gap took any room
    if ((manner.rise + manner.fall + (fewest - 1) * manner.leading(size)) * size > height) continue; // cannot fit, no need to try
    const block = compose(prepared, { width, size });
    if (block.height > height || (block.torn && size > TORN)) continue;
    if (block.lines.length > 9) return best ?? block;
    const score = size * (block.lines.reduce((sum, l) => sum + l.width, 0) / block.lines.length / width);
    largest ||= size;
    if (!best || score > best.score) best = Object.assign(block, { score });
  }
  return best;
}

/** One line that has to go into `width`: smaller type first, then more lines, but never fewer letters. */
export const fitLine = (prepared, { width, size, least }) => compose(prepared, { width, size: Math.max(least, Math.min(size, Math.floor((width / prepared.long) * 9.95) / 10)) });

/** Puts a set text somewhere. @param {{x:number, y:number, width:number, align?:'left'|'right'|'centre', tag?:string, attributes?:object}} at */
export function place(block, { x, y, width, align = 'left', tag = 'p', attributes }) {
  const { size, tracking, style, colour } = block;
  return {
    kind: 'text', tag, attributes, size, tracking, style, colour, before: block.before,
    lines: block.lines.map((line) => {
      const right = align === 'right' || (align === 'left' && line.rtl), left = right ? x + width - line.width : align === 'centre' ? x + (width - line.width) / 2 : x - line.hang;
      return { x: left, y: y + line.y, width: line.width, rtl: line.rtl, runs: line.runs, after: line.after };
    }),
  };
}
export const linkTo = (text, url) => ({ text, links: url ? [{ at: 0, text, url }] : [] });
