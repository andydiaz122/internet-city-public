// How the words of a post stand on a board: as large as they fit, never smaller than what can be read from four metres. What does not fit is left out in whole sentences.
import { NETWORKS } from './address.js';
import { beginning, dayIn } from './fit.js';
import { wrap } from '../../src/people/visitors/words.js';

export const SIZES = [86, 80, 74, 68, 62, 58]; // height of the letters in millimetres of the board
const NAME = 58, FROM = 42, LINES = 12;
const ADDRESS = /\bhttps?:\/\/\S+|\b(?:[a-z\d-]+\.)+[a-z]{2,}\/\S*/gi; // nobody can follow one that is painted on wood; the post itself is one step away, on the paper

/** What an organisation carries through the street: the newest of its posts that can be shown, as it was published, and from where and when. */
export function wordsOn({ profile }) {
  const post = profile.quotes ? profile.posts[0] : null, from = profile.network === 'invented' ? 'invented' : `on ${NETWORKS[profile.network]}`;
  return { name: profile.name, from: post ? `${from}, ${dayIn(post.time)}` : from, text: post ? post.text.replace(ADDRESS, '…').replace(/…(\s*…)+/g, '…') : profile.linksOnly || !profile.quotes ? `Read them on their own page: @${profile.handle}` : `@${profile.handle}` };
}
/** @param {{name:string, from:string, text:string}} words  @param {{width:number, height:number, measure:(text:string, size:number, bold?:boolean)=>number}} o
 *  @returns {{text:string, size:number, y:number, bold:boolean}[]} y: the line the letters stand on, from the top */
export function layout({ name, from, text }, { width, height, measure }) {
  const out = [];
  let y = 0;
  const put = (lines, size, leading, bold = false) => { for (const line of lines) { y += size * leading; out.push({ text: line, size, y: y - size * (leading - 1) * 0.5 - size * 0.16, bold }); } };
  put(wrap(name, (t) => measure(t, NAME, true), width, 2), NAME, 1.04, true);
  put(wrap(from, (t) => measure(t, FROM), width, 2), FROM, 1.25);
  y += 20;
  const room = height - y, lines = (words, size) => wrap(words, (t) => measure(t, size), width, LINES), fits = (words, size) => { const l = lines(words, size); return l.length * size * 1.12 <= room && l.every((t) => measure(t, size) <= width) && l.join('').replace(/\s/g, '') === words.replace(/\s/g, ''); };
  const flat = String(text).replace(/\s+/g, ' ').trim();
  for (const size of SIZES) if (fits(flat, size)) { put(lines(flat, size), size, 1.12); return out; }
  for (let most = flat.length - 1; most > 8; most -= 4) { const { text: some } = beginning(flat, most), size = SIZES.find((s) => fits(some, s)); if (size) { put(lines(some, size), size, 1.12); return out; } }
  return out;
}
