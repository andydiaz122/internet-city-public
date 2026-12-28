// In which order the pieces of a line stand on paper. A browser sorts out mixed directions within one text, but on a canvas a line is
// drawn in pieces, because links have another colour and emoji another size. This sorts the pieces, by the rule for whatever has no
// direction of its own: between two words of one direction it goes with them, anywhere else with the line.

const TO_LEFT = '[\\p{Script=Arabic}\\p{Script=Hebrew}\\p{Script=Syriac}\\p{Script=Thaana}]', TO_RIGHT = `(?!${TO_LEFT})\\p{L}`;
const OBJECT = '\ufffc'; // stands for each letter of a link or an emoji
const around = (own, other) => new RegExp(`${own}(?:(?!${other})[^])*${OBJECT}(?:(?!${other})[^])*(?:${own}|\\p{Nd})`, 'gu');
const LEFT_IN_RIGHT = around(TO_LEFT, TO_RIGHT), RIGHT_IN_LEFT = around(TO_RIGHT, TO_LEFT);

/** @param {{rtl:boolean, runs:{text:string, url?:string}[]}} line
 *  @param {(text:string)=>{text:string, emoji:boolean}[]} cut  words into the pieces that are drawn one by one
 *  @returns {{url?:string, parts:{text:string, emoji:boolean, rtl:boolean}[]}[]} from left to right */
export function fromLeft({ rtl, runs }, cut) {
  const pieces = runs.flatMap((run) => (run.url ? [run] : cut(run.text)));
  const whole = pieces.map((p) => (p.url || p.emoji ? OBJECT.repeat(p.text.length) : p.text)).join(''), groups = [];
  let at = 0;
  const take = (to, direction) => { if (to > at) groups.push({ rtl: direction, pieces: between(pieces, at, to) }); at = to; };
  if (pieces.length > 1) for (const { index, 0: found } of whole.matchAll(rtl ? RIGHT_IN_LEFT : LEFT_IN_RIGHT)) { take(index, rtl); take(index + found.length, !rtl); }
  take(whole.length, rtl);
  const block = (piece, direction) => (piece.url ? { url: piece.url, parts: fromLeft({ rtl, runs: [{ text: piece.text }] }, cut).flatMap((b) => b.parts) } : { parts: [{ ...piece, rtl: direction }] });
  return turned(groups, rtl).flatMap((group) => turned(group.pieces, group.rtl).map((piece) => block(piece, group.rtl)));
}
const turned = (list, turn) => (turn ? list.toReversed() : list);

function between(pieces, from, to) {
  let at = 0;
  return pieces.flatMap((piece) => {
    const text = piece.text.slice(Math.max(0, from - at), Math.max(0, to - at));
    at += piece.text.length;
    return text ? [{ ...piece, text }] : [];
  });
}
