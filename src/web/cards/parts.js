// The parts of a poster. Each is a list of things to draw with its own height, starting at 0, 0; a layout piles them up.
import { lettersOf } from './breaking.js';
import { arrange } from './pictures.js';
import { compose, fitLine, fitText, linkTo, place, prepare } from './setting.js';
import { HAIR, INK, SECOND } from './type.js';
import * as words from './words.js';

const EM_SPACE = '\u2003';
const MOST = 10; // pictures of one post
export const rule = (x, y, width, thick = 1, colour = INK) => ({ kind: 'rule', x, y, w: width, h: thick, colour });

export function move(items, dx, dy) {
  return items.map((i) => (i.kind === 'text' ? { ...i, lines: i.lines.map((l) => ({ ...l, x: l.x + dx, y: l.y + dy })) } : { ...i, x: i.x + dx, y: i.y + dy }));
}

/** Piles parts on top of each other. */
export function pile() {
  const items = [];
  let height = 0;
  return {
    items,
    get height() { return height; },
    add(part, { gap = 0, x = 0 } = {}) {
      if (!part || !part.height) return this;
      const y = height ? height + gap : 0;
      items.push(...move(part.items, x, y));
      height = y + part.height;
      return this;
    },
  };
}

/** Ends the first page between two lines and goes on under its edge. */
export function endPage(items, end, next) {
  let shift = 0;
  return items.map((item) => {
    if (item.kind !== 'text') {
      if (!shift && item.y + item.h > end) shift = next - item.y;
      return { ...item, y: item.y + shift };
    }
    return { ...item, lines: item.lines.map((line) => {
      if (!shift && line.y + item.size * 0.25 > end) shift = next + item.size * 0.8 - line.y;
      return { ...line, y: line.y + shift };
    }) };
  });
}
export const lowest = (items) => items.reduce((y, i) => Math.max(y, i.kind === 'text' ? (i.lines.at(-1)?.y ?? 0) + i.size * 0.25 : i.y + i.h), 0);

/** Text in one size, as a part. */
export function paragraph(tools, content, { width, size, tag, bold, colour, align, attributes, lang }) {
  const block = compose(prepare(content, { measure: tools.measure, lang, bold, colour }), { width, size });
  return { height: block.height, items: [place(block, { x: 0, y: 0, width, align, tag, attributes })] };
}

/** The top of every sheet: on the left where it comes from, on the right a word more, over a heavy and a fine rule like on an old bill.
 *  @param {{source:string, url:string|null, more?:string, time?:string, indent?:number}} o indent: where `more` begins, instead of at the right end */
export function masthead(tools, { source, url, more = '', time, indent }, width) {
  const set = (content, size) => compose(prepare(content, { measure: tools.measure }), { width, size }), room = (block) => Math.max(0, ...block.lines.map((l) => l.width));
  let size = 27, left, right;
  do { [left, right] = [set(linkTo(words.sourceName(source), url), size), set(more, size)]; size -= 1; } while (size > 18 && room(left) + room(right) + size > width);
  const beside = room(left) + room(right) + size <= width, items = [place(left, { x: 0, y: 0, width, tag: 'span' })], low = beside ? 0 : left.height + 6;
  if (more) items.push(place(right, { x: indent ?? 0, y: low, width, align: beside && indent === undefined ? 'right' : 'left', tag: time ? 'time' : 'span', attributes: time && { datetime: time } }));
  const y = more ? Math.max(left.height, low + right.height) : left.height;
  return { height: y + 15, items: [...items, rule(0, y + 7, width, 3.5), rule(0, y + 14, width, 1)] };
}

/** Who wrote it, signed at the foot of the sheet, with the numbers in small type. */
export function signature(tools, post, width, { ruled = true } = {}) {
  const { author, source } = post, handle = words.handleOf(author, source), name = author.name || handle;
  const same = name === author.handle || name === handle, face = author.avatar && !tools.missing(author.avatar) ? author.avatar : null;
  const side = face ? 76 : 0, x = face ? side + 16 : 0, room = width - x;
  const who = fitLine(prepare(same ? linkTo(handle, author.url) : name, { measure: tools.measure, bold: true }), { width: room, size: 37, least: 24 });
  const under = !same && handle ? fitLine(prepare(linkTo(handle, author.url), { measure: tools.measure }), { width: room, size: 26, least: 18 }) : null;
  const high = who.height + (under ? 9 + under.height : 0), start = ruled ? 20 : 0, top = start + Math.max(0, (side - high) / 2);
  const items = [...(ruled ? [rule(0, 0, width, 1)] : []), place(who, { x, y: top, width: room, tag: 'strong' })];
  if (face) items.push({ kind: 'picture', url: face, alt: '', x: 0, y: start, w: side, h: side, face: true });
  if (under) items.push(place(under, { x, y: top + who.height + 9, width: room, tag: 'span' }));
  let height = start + Math.max(side, high);
  const numbers = countLine(tools, post, width);
  if (numbers) { items.push(...move(numbers.items, 0, height + 17)); height += 17 + numbers.height; }
  return { height, items };
}

export function countLine(tools, post, width, size = 21) {
  const counts = words.countsOf(post.counts, post.source);
  if (!counts.length) return null;
  return paragraph(tools, counts.map((c) => `${c.number}\u00a0${c.word.replaceAll(' ', '\u00a0')}`).join(EM_SPACE), { width, size, tag: 'p', colour: SECOND });
}

/** All pictures of a post, at most `most` high. A picture that did not come leaves its frame and its description. */
export function pictures(tools, list, width, most) {
  if (!list?.length || most < 40) return null;
  const shown = list.slice(0, MOST), sizes = shown.map((p) => tools.sizeOf(p)), ratios = sizes.map((s) => Math.min(12, Math.max(0.08, s.width / s.height)));
  // A small picture is not blown up beyond twice its size.
  const room = shown.length === 1 && sizes[0].known ? Math.min(width, sizes[0].width * 2) : width;
  const block = arrange(ratios, room, most), items = block.places.flatMap((p, i) => pictureIn(tools, shown[i], p));
  return { height: block.height, width: block.width, items };
}

function pictureIn(tools, picture, { x, y, w, h }) {
  if (!tools.missing(picture.url)) return [{ kind: 'picture', url: picture.url, alt: picture.alt || '', film: picture.film, x, y, w, h }];
  const frame = [rule(x, y, w, 1, HAIR), rule(x, y + h - 1, w, 1, HAIR), rule(x, y, 1, h, HAIR), rule(x + w - 1, y, 1, h, HAIR)];
  const inside = w - 32, text = picture.alt ? `${words.NO_PICTURE} It is described as: ${picture.alt}` : words.NO_PICTURE;
  const block = inside > 60 && fitText(prepare(text, { measure: tools.measure, colour: SECOND }), { width: inside, height: h - 32, sizes: [24, 22, 20, 18, 16] })
    || (inside > 60 && fitText(prepare(words.NO_PICTURE, { measure: tools.measure, colour: SECOND }), { width: inside, height: h - 32, sizes: [20, 16, 13] }));
  return block ? [...frame, place(block, { x: x + 16, y: y + 16, width: inside })] : frame;
}

/** The page a post announces: its picture, its title as a door, a few words, its address. */
export function announcement(tools, card, width, most) {
  if (!card) return null;
  const part = pile(), { image } = card, picture = image && !tools.missing(image) && most >= 90 ? pictures(tools, [{ url: image, alt: '' }], width, most) : null;
  part.add(picture ?? { height: 1, items: [rule(0, 0, width, 1)] });
  part.add(paragraph(tools, linkTo(card.title || words.hostOf(card.url), card.url), { width, size: 29 }), { gap: 17 });
  if (card.description) part.add(shorten(tools, card.description, { width, size: 20, most: 3 }), { gap: 11 });
  part.add(paragraph(tools, words.hostOf(card.url), { width, size: 20, colour: SECOND }), { gap: 11 });
  return part;
}

/** What a site says about itself may end early; what a person wrote never does. */
export function shorten(tools, text, { width, size, most }) {
  const set = (said) => compose(prepare(said, { measure: tools.measure, colour: SECOND }), { width, size });
  let block = set(text);
  if (block.lines.length > most) {
    let kept = text.slice(0, block.lines[most - 1].to); // of the text itself: put together from lines it would lose what stands between them
    while ((block = set(`${kept.replace(/[\s,;:.\u2026\u3001\u3002-]+$/, '')}\u2026`)).lines.length > most) kept = less(kept);
  }
  return { height: block.height, items: [place(block, { x: 0, y: 0, width })] };
}
/** Without the last word, or, where words have no spaces between them, without the last letter. */
function less(text) {
  const words = text.replace(/\s*\S*$/, '');
  return words.length > text.length / 2 ? words : lettersOf(text).slice(0, -1).join('');
}

/** Links that do not stand in the words. The page a post announces has its own place. */
export const looseLinks = ({ links = [], card }) => links.filter((l) => !Number.isInteger(l.at) && l.url !== card?.url).map((l) => linkTo(l.text || words.hostOf(l.url), l.url));

/** What a sheet cannot show of a post, in our words. */
export function notesOn(post) {
  const { images = [], quote } = post, film = [...images, ...(quote?.images ?? [])].some((i) => i.film);
  return [film && words.filmNote(post.source), images.length > MOST && `${images.length - MOST} more pictures belong to this post.`, post.note].filter(Boolean);
}

/** A post inside a post, behind a fine line. */
export function quotation(tools, quote, width, most) {
  if (!quote) return null;
  const indent = 20, room = width - indent, inner = pile(), { author, source } = quote, handle = words.handleOf(author, source);
  inner.add(fitLineOf(tools, author.name || handle, { width: room, size: 25, least: 19, bold: true }));
  if (handle) inner.add(fitLineOf(tools, linkTo(handle, author.url), { width: room, size: 20, least: 16 }), { gap: 7 });
  const shown = pictures(tools, quote.images, room, Math.max(110, most * 0.4));
  if (quote.text) {
    const left = most - inner.height - (shown ? shown.height + 14 : 0) - 60, ready = prepare(quote, { measure: tools.measure, lang: quote.lang });
    const block = fitText(ready, { width: room, height: Math.max(40, left), sizes: [36, 32, 29, 26, 24, 22, 20, 18] }) || compose(ready, { width: room, size: 18 });
    inner.add({ height: block.height, items: [place(block, { x: 0, y: 0, width: room })] }, { gap: 15 });
  }
  inner.add(shown, { gap: 14 });
  const doors = [...looseLinks(quote), ...(quote.card ? [linkTo(quote.card.title || words.hostOf(quote.card.url), quote.card.url)] : [])];
  for (const door of doors) inner.add(paragraph(tools, door, { width: room, size: 20 }), { gap: 13 });
  for (const note of notesOn({ ...quote, images: [] })) inner.add(paragraph(tools, note, { width: room, size: 18, colour: SECOND }), { gap: 13 });
  const when = words.dateOf(quote.time, { clock: false, zone: tools.zone });
  if (when) inner.add(paragraph(tools, linkTo(when, quote.url), { width: room, size: 18 }), { gap: 13 });
  return { height: inner.height, items: [rule(0, 0, 2, inner.height), ...move(inner.items, indent, 0)] };
}
function fitLineOf(tools, content, { bold, ...rest }) {
  const block = fitLine(prepare(content, { measure: tools.measure, bold }), rest);
  return { height: block.height, items: [place(block, { x: 0, y: 0, width: rest.width })] };
}

/** Stands at the lower edge of a sheet that is longer than its window. */
export const goesOn = (tools, { x, page, margin, width }) => move(paragraph(tools, words.GOES_ON, { width, size: 18, colour: SECOND, align: 'right' }).items, x, page - margin * 0.8);

/** Links that do not stand in the text, and what we have to say about the sheet. */
export function remarks(tools, post, width, { withdrawn = '' } = {}) {
  const part = pile(), below = looseLinks(post);
  below.forEach((link, i) => part.add(fitLineOf(tools, link, { width, size: below.length === 1 ? 33 : 26, least: 20 }), { gap: i ? 11 : 0 }));
  const note = (content) => part.add(paragraph(tools, content, { width, size: 20, colour: SECOND }), { gap: 14 });
  if (post.cut) { const on = words.readOn(post.source); note({ text: `${words.CUT} ${on}`, links: post.url ? [{ at: words.CUT.length + 1, text: on, url: post.url }] : [] }); }
  if (withdrawn) note(withdrawn);
  notesOn(post).forEach(note);
  if (post.sample) note(words.SAMPLE);
  return part.height ? part : null;
}
