// A post as a poster. Few words are set like a bill, large enough to be read across the street; many words like a column in a
// newspaper. Where it comes from stands above, who wrote it below, and nothing is ever left out.
import { announcement, endPage, goesOn, lowest, masthead, move, paragraph, pictures, pile, quotation, remarks, signature } from './parts.js';
import { fitText, place, prepare } from './setting.js';
import { SIZES } from './type.js';
import { FROM_X, dateOf } from './words.js';

const CASE = { width: 560, height: 997 }; // a poster case on The Timeline
export const POST_ASPECT = CASE.width / CASE.height;
const WIDE = 1.15; // from this shape on, words and pictures stand side by side
const SHARES = [0.66, 0.56, 0.46, 0.36, 0.26]; // of the room between head and foot, for pictures and quotations under words
const COMFORTABLE = 36; // type this large makes a poster; for smaller type the pictures give way first
const fits = (part, height) => part.height <= height + 0.01; // what is made to fill its place exactly may come out higher by the last digit
const COLUMN = [36, 32, 28, 25, 22, 20, 18]; // type on a sheet that is longer than its case

/** @param {{aspect?:number, measure:Function, sizeOf:Function, missing:Function, zone?:string}} o aspect: width / height of the sheet
 *  @returns {{width:number, height:number, page:number, items:object[]}} height is more than page when the sheet goes on below */
export function postLayout(post, { aspect = POST_ASPECT, ...tools }) {
  const width = Math.sqrt(CASE.width * CASE.height * aspect), page = width / aspect, margin = Math.min(64, Math.max(22, width * 0.072)), edge = margin * 0.95, room = width - 2 * margin;
  const { content, withdrawn } = wordsOf(post), hung = Boolean(post.images?.length || post.card || post.quote);
  const head = masthead(tools, { source: post.source, url: post.url, more: dateOf(post.time, { zone: tools.zone }), time: post.time }, room);
  const given = { tools, post, content, withdrawn, hung, room, top: edge + head.height + 32, end: page - edge };
  const main = (aspect > WIDE && hung && sideBySide(given)) || stacked(given);
  if (main) return { width, height: page, page, items: [...move(head.items, margin, edge), ...move(main, margin, 0)] };

  // Too long for one sheet: the author moves up, so that whoever sees only the beginning knows who speaks.
  const size = fitText(prepare(content, { measure: tools.measure, lang: post.lang }), { width: room, height: page * 0.35, sizes: COLUMN })?.size ?? COLUMN.at(-1);
  const long = pile().add(head).add(signature(tools, post, room, { ruled: false }), { gap: 26 }).add(paragraph(tools, content, { width: room, size, lang: post.lang }), { gap: 30 })
    .add(attachments(tools, post, room, page * 0.5), { gap: 28 }).add(remarks(tools, post, room, { withdrawn }), { gap: 24 });
  const items = endPage(move(long.items, margin, edge), page - margin * 1.25, page + margin * 0.6);
  const height = lowest(items) + margin;
  return height <= page ? { width, height: page, page, items } : { width, height, page, items: [...items, ...goesOn(tools, { x: margin, page, margin, width: room })] };
}

/** X leaves the address of a picture at the end of the words, where nobody wrote it. */
function wordsOf({ source, text = '', links = [], images }) {
  const words = source === 'x' ? text.replace(/\s*\bpic\.(?:twitter|x)\.com\/\w+\s*$/, '') : text;
  return { content: { text: words, links }, withdrawn: words !== text && !images?.length ? FROM_X : '' };
}

/** What hangs on a post, at most about `most` high. */
function attachments(tools, post, width, most) {
  const part = pile().add(pictures(tools, post.images, width, most)).add(announcement(tools, post.card, width, most * 0.62), { gap: 24 }).add(quotation(tools, post.quote, width, most), { gap: 26 });
  return part.height ? part : null;
}
/** The same, as large as it goes in a room; null when it does not go in at all. */
function attachmentsWithin(tools, post, width, height) {
  for (const share of [1, 0.86, 0.72, 0.6, 0.5, 0.4]) {
    const part = attachments(tools, post, width, height * share);
    if (part && fits(part, height)) return part;
  }
  return null;
}

/** Words, below them what hangs on the post, and the signature at the foot. @returns {object[]|null} null: it does not fit */
function stacked({ tools, post, content, withdrawn, hung, room, top, end }) {
  const foot = signature(tools, post, room), notes = remarks(tools, post, room, { withdrawn }), free = end - foot.height - 26 - top, spare = free - (notes ? notes.height + 24 : 0);
  const signed = (main, down = 0) => [...move(main.items, 0, top + down), ...move(foot.items, 0, end - foot.height)];
  if (!content.text) {
    const shown = hung ? attachmentsWithin(tools, post, room, spare) : null, part = pile().add(shown).add(notes, { gap: 24 });
    return hung && !shown ? null : signed(part, Math.max(0, free - part.height) * 0.4);
  }
  let best = null;
  for (const share of hung ? SHARES : [0]) {
    const extra = hung && attachments(tools, post, room, spare * share), left = spare - (extra ? extra.height + 28 : 0);
    const text = left > 0 && body(tools, post, content, room, left);
    if (text && (!best || text.size > best.text.size * 1.15)) best = { text, extra };
    if (best?.text.size >= COMFORTABLE) break;
  }
  if (!best) return null;
  // What the words did not need goes to the pictures.
  const left = spare - best.text.height - 28, larger = best.extra && attachments(tools, post, room, left), grown = larger && fits(larger, left) && larger.height > best.extra.height;
  return signed(pile().add(best.text).add(grown ? larger : best.extra, { gap: 28 }).add(notes, { gap: 24 }));
}

/** On a sheet that is wider than high, words and their author stand on the left and pictures on the right. */
function sideBySide({ tools, post, content, withdrawn, room, top, end }) {
  const gap = 44;
  let best = null;
  for (const share of content.text ? [0.42, 0.5, 0.58] : [0.34]) {
    const left = (room - gap) * share, right = room - gap - left, foot = signature(tools, post, left), notes = remarks(tools, post, left, { withdrawn });
    const extra = attachmentsWithin(tools, post, right, end - top), free = end - foot.height - 26 - top - (notes ? notes.height + 24 : 0);
    const text = content.text ? body(tools, post, content, left, free) : { height: 0, items: [], size: COMFORTABLE };
    if (!extra || !text || free < 0 || (best && text.size <= best.size * 1.15)) continue;
    const words = pile().add(text).add(notes, { gap: 24 });
    best = { size: text.size, items: [...move(words.items, 0, top), ...move(foot.items, 0, end - foot.height), ...move(extra.items, left + gap, top)] };
    if (best.size >= COMFORTABLE) break;
  }
  return best?.items ?? null;
}

/** The words themselves; a title larger than what follows it. */
function body(tools, post, { text, links }, width, height) {
  const set = (content, options) => fitText(prepare(content, { measure: tools.measure, lang: post.lang }), { width, ...options });
  const part = (block) => ({ size: block.size, height: block.height, items: [place(block, { x: 0, y: 0, width })] });
  const title = post.title && text.startsWith(post.title) && text.length > post.title.length ? post.title : '';
  if (!title) { const block = set({ text, links }, { height }); return block && part(block); }
  const rest = text.slice(title.length), start = title.length + rest.length - rest.trimStart().length;
  for (const share of [0.5, 0.36, 0.24, 0.16]) {
    const heading = set({ text: title, links }, { height: height * share, sizes: SIZES.filter((s) => s <= 92) });
    const below = heading && set({ text: text.slice(start), links: links.map((l) => ({ ...l, at: l.at - start })) }, { height: height - heading.height - 24, sizes: SIZES.filter((s) => s <= Math.min(36, heading.size * 0.7)) });
    if (below) return Object.assign(pile().add(part(heading)).add(part(below), { gap: 24 }), { size: below.size });
  }
  return null;
}
