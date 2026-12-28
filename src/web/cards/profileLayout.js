// A person's sheet, as if pinned to the door of their house: who they are on the left, what they said last on the right, set in
// columns like a small newspaper. Posts are whole; the ones that do not fit on the first page follow below it.
import { countLine, endPage, goesOn, looseLinks, lowest, masthead, move, notesOn, paragraph, pictures, pile, rule } from './parts.js';
import { compose, fitLine, fitText, linkTo, place, prepare } from './setting.js';
import { INK, SECOND } from './type.js';
import * as words from './words.js';

const SHEET = { width: 1280, height: 800 }; // the window of a house
export const PROFILE_ASPECT = SHEET.width / SHEET.height;
// The size of the type for posts, and how much of the height one picture may take. Both get smaller until ENOUGH of the newest
// posts stand on the first page.
const SETTINGS = [[29, 0.42], [26.5, 0.42], [24, 0.42], [24, 0.3], [22, 0.3], [20.5, 0.3], [19, 0.3], [19, 0.2]];
const ENOUGH = 4, RUNNING = [22, 0.3];

/** @param {object} o as for postLayout  @returns {{width:number, height:number, page:number, items:object[]}} */
export function profileLayout(profile, { aspect = PROFILE_ASPECT, ...tools }) {
  const width = Math.sqrt(SHEET.width * SHEET.height * aspect), page = width / aspect, margin = Math.min(56, Math.max(28, width * 0.044)), room = width - 2 * margin;
  const sheet = { page, margin, room, wide: aspect > 1.15, end: page - margin, next: page + margin * 0.6 };
  const items = (profile.posts?.length || profile.avatar || profile.bio ? newspaper : plate)(tools, profile, sheet), height = lowest(items) + margin;
  if (height <= page + margin * 0.3) return { width, page, height: page, items };
  return { width, page, height, items: [...items, ...goesOn(tools, { x: margin, page, margin, width: room })] };
}

/** Who they are and what they said last, side by side; on a narrow sheet one below the other. */
function newspaper(tools, profile, { page, margin, room, wide, end, next }) {
  const gutter = 48, side = wide ? room * 0.31 : room, left = wide ? margin + side + gutter : margin, across = wide ? room - side - gutter : room;
  const head = masthead(tools, { source: profile.source, url: profile.url, more: profile.posts?.length ? words.latest(profile.source) : '', indent: wide ? left - margin : undefined }, room), under = margin + head.height + 30;
  let person;
  for (const scale of [1, 0.86, 0.72, 0.6]) { person = portrait(tools, profile, side, wide, scale); if (person.height <= (end - under) * (wide ? 1 : 0.45)) break; }
  const about = endPage(move(person.items, margin, under), end, next);
  let top = under;
  if (!wide) {
    top = Math.max(under + person.height, lowest(about)) + 52;
    if (top > end) top = Math.max(top, next + 26); // whoever tells so much about themselves has their posts on the second page
  }
  // `tall` is for pictures: where the posts begin on the second page, there is no room left on the first to measure them by.
  const news = latest(tools, profile, { width: across, page: end - top, tall: Math.max(end - top, page * 0.4), next: Math.max(0, next - top) });
  return [...move(head.items, margin, margin), ...about, wide ? rule(left - gutter / 2, under, 1, end - under) : rule(margin, top - 26, room, 1), ...move(news.items, left, top)];
}

/** When there is nothing to tell but a name: the plate beside the bell. */
function plate(tools, profile, { page, margin, room, end, next }) {
  const handle = words.handleOf(profile, profile.source), name = profile.name || handle || words.hostOf(profile.url);
  const line = (content, options, tag) => { const { bold, ...rest } = options, block = fitLine(prepare(content, { measure: tools.measure, bold }), { width: room, ...rest }); return { height: block.height, items: [place(block, { x: 0, y: 0, width: room, tag })] }; };
  let part;
  for (const scale of [1, 0.84, 0.7, 0.58]) {
    part = pile().add(masthead(tools, { source: profile.source, url: profile.url }, room));
    part.add(line(name, { size: Math.min(190, page * 0.24) * scale, least: 56 * scale, bold: true }, 'h2'), { gap: 44 * scale });
    if (handle && handle !== name) part.add(line(linkTo(handle, profile.url), { size: 48 * scale, least: 24 }, 'p'), { gap: 24 * scale });
    part.add(countLine(tools, profile, room, 27), { gap: 22 * scale });
    part.add(paragraph(tools, profile.note || words.nothingHere(profile), { width: Math.min(room, 860), size: 45 * scale }), { gap: 40 * scale });
    if (profile.url) part.add(line(linkTo(shortOf(profile.url), profile.url), { size: 45 * scale, least: 20 }, 'p'), { gap: 18 * scale });
    if (profile.sample) part.add(paragraph(tools, words.SAMPLE_PERSON, { width: room, size: 19, colour: SECOND }), { gap: 26 * scale });
    if (part.height <= end - margin) break;
  }
  return endPage(move(part.items, margin, margin), end, next);
}
const shortOf = (url) => words.hostOf(url) + new URL(url).pathname.replace(/\/$/, '');

/** Face, name, words about themselves, numbers one under the other. */
function portrait(tools, profile, width, tall, scale) {
  const { source, avatar } = profile, handle = words.handleOf(profile, source), face = avatar && !tools.missing(avatar) ? avatar : null, name = profile.name || handle;
  const same = name === profile.handle || name === handle, part = pile(), picture = (size) => ({ height: size, items: [{ kind: 'picture', url: face, alt: '', x: 0, y: 0, w: size, h: size, face: true }] });
  const lineOf = (content, room, options) => {
    const { bold, ...rest } = options, block = fitLine(prepare(content, { measure: tools.measure, bold }), { width: room, ...rest });
    return { height: block.height, items: [place(block, { x: 0, y: 0, width: room, tag: bold ? 'h2' : 'p' })] };
  };
  const who = (room) => pile().add(lineOf(name, room, { bold: true, size: 58, least: 32 })).add(same && !profile.url ? null : lineOf(linkTo(same ? shortOf(profile.url) : handle, profile.url), room, { size: 27, least: 19 }), { gap: 13 });
  if (tall) part.add(face && picture(width * 0.56 * scale ** 1.6)).add(who(width), { gap: 28 });
  else {
    const size = face ? 170 * scale : 0, beside = who(width - (face ? size + 26 : 0));
    part.add({ height: Math.max(size, beside.height), items: [...(face ? picture(size).items : []), ...move(beside.items, face ? size + 26 : 0, Math.max(0, (size - beside.height) / 2))] });
  }
  const counts = words.countsOf(profile.counts, source);
  if (counts.length) part.add(tall ? table(tools, counts) : countLine(tools, profile, width, 24), { gap: 24 });
  if (profile.bio) part.add(paragraph(tools, { text: profile.bio, links: profile.links }, { width, size: Math.max(17, (profile.bio.length < 180 ? 24 : 21.5) * scale ** 0.6), tag: 'p' }), { gap: 25 });
  (profile.links ?? []).filter((l) => !Number.isInteger(l.at)).slice(0, 5).forEach((l, i) => part.add(lineOf(linkTo(l.text || words.hostOf(l.url), l.url), width, { size: 21, least: 17 }), { gap: i ? 9 : 20 }));
  if (profile.note && profile.posts?.length) part.add(paragraph(tools, profile.note, { width, size: 19, colour: SECOND }), { gap: 20 }); // without posts it stands in their place
  if (profile.sample) part.add(paragraph(tools, words.SAMPLE_PERSON, { width, size: 19, colour: SECOND }), { gap: 20 });
  return part;
}

/** Numbers that line up at their right end. */
function table(tools, counts) {
  const size = 24, column = Math.max(...counts.map((c) => tools.measure(c.number, prepare('0', { measure: tools.measure }).style))) * size, part = pile();
  for (const { number, word } of counts) {
    const figure = paragraph(tools, number, { width: column + 1, size, align: 'right' }), name = paragraph(tools, word, { width: 400, size, colour: SECOND });
    part.add({ height: figure.height, items: [...figure.items, ...move(name.items, column + 12, 0)] }, { gap: 10 });
  }
  return part;
}

function latest(tools, profile, { width, page, tall, next }) {
  const posts = profile.posts ?? [];
  if (!posts.length) {
    const ready = prepare(profile.note || words.nothingHere(profile), { measure: tools.measure }), block = fitText(ready, { width, height: page * 0.7, sizes: [70, 60, 52, 45, 39, 34, 30, 26.5, 24] }) ?? compose(ready, { width, size: 24 });
    return { items: [place(block, { x: 0, y: block.height <= page ? 0 : next, width })] };
  }
  const columns = width > 620 ? 2 : 1, gap = 36, column = (width - (columns - 1) * gap) / columns;
  const set = ([size, share], how) => arrange(posts, (post) => entry(tools, post, column, size, tall * share), { columns, column, gap, page, next, ...how });
  let best = SETTINGS[0], most = 0;
  for (const setting of SETTINGS) {
    const { whole } = set(setting, { trial: true });
    if (whole > most) [best, most] = [setting, whole];
    if (most >= Math.min(posts.length, ENOUGH)) break;
  }
  return most || page < 150 ? set(best) : set(RUNNING, { running: true }); // the newest is longer than the page: it begins here all the same
}

/** Every post goes to the shortest column it fits into whole. What fits nowhere starts a second page below the first, or, when
 *  posts are `running`, begins in an empty column and goes on below it. A `trial` only counts until the first that does not fit. */
function arrange(posts, make, { columns, column, gap, page, next, running, trial }) {
  const items = [], ends = Array(columns).fill(0), below = Array(columns).fill(next), later = [], space = 21;
  let whole = 0; // posts on the first page; in a trial that is how many of the newest stand there before one is missing
  const shortest = (heights) => heights.findIndex((h) => h < Math.min(...heights) + 0.01); // of equal ones the first
  const put = (part, heights, at, start) => {
    const x = at * (column + gap), y = heights[at] > start ? heights[at] + space * 2 : start;
    if (y > start) items.push(rule(x, y - space, column, 1, INK));
    items.push(...move(part.items, x, y));
    heights[at] = y + part.height;
  };
  for (const post of posts) {
    const part = make(post), at = shortest(ends);
    if ((ends[at] ? ends[at] + space * 2 : 0) + part.height <= page) {
      put(part, ends, at, 0);
      whole++;
    } else if (trial) return { whole };
    else if (running && !ends[at]) {
      const run = endPage(part.items, page, next);
      items.push(...move(run, at * (column + gap), 0));
      [ends[at], below[at]] = [page, lowest(run)];
    } else later.push(part);
  }
  for (const part of later) put(part, below, shortest(below), next);
  return { items, whole };
}

/** One post in a column: when, what, and what hangs on it; its pictures at most `most` high. */
function entry(tools, post, width, size, most) {
  const part = pile(), title = post.title && post.text.startsWith(post.title) ? post.title : '', small = smallOf(size);
  const when = words.dateOf(post.time, { zone: tools.zone, clock: post.source !== 'github' });
  if (when) part.add(paragraph(tools, linkTo(when, post.url === post.links?.[0]?.url ? null : post.url), { width, size: small, colour: SECOND, tag: 'p' }));
  const start = title ? post.text.length - post.text.slice(title.length).trimStart().length : 0;
  if (title) part.add(paragraph(tools, { text: title, links: post.links }, { width, size: size * 1.25, bold: true, tag: 'h3' }), { gap: 12 });
  const rest = post.text.slice(start);
  if (rest) part.add(paragraph(tools, { text: rest, links: (post.links ?? []).map((l) => ({ ...l, at: l.at - start })) }, { width, size, lang: post.lang }), { gap: title ? 11 : 13 });
  part.add(pictures(tools, post.images, width, most), { gap: 14 });
  for (const door of doorsOf(post)) part.add(paragraph(tools, door, { width, size }), { gap: 12 });
  part.add(quoted(tools, post.quote, width, size, most * 0.7), { gap: 19 });
  for (const note of [...(post.cut ? [words.CUT] : []), ...notesOn(post)]) part.add(paragraph(tools, note, { width, size: small, colour: SECOND }), { gap: 11 });
  part.add(countLine(tools, post, width, small), { gap: 12 });
  return part;
}
const smallOf = (size) => Math.max(17, size * 0.74);
const doorsOf = (post) => [...looseLinks(post), ...(post.card ? [linkTo(post.card.title || words.hostOf(post.card.url), post.card.url)] : [])];

/** What a post quotes, behind a fine line: the name is the door to that post and runs on into its words. */
function quoted(tools, quote, width, size, most) {
  if (!quote) return null;
  const room = width - 16, type = size * 0.9, who = quote.author.name || words.handleOf(quote.author, quote.source), lead = who && quote.text ? `${who}: ` : who;
  const links = [...(who && quote.url ? [{ at: 0, text: who, url: quote.url }] : []), ...(quote.links ?? []).map((l) => ({ ...l, at: l.at + lead.length }))];
  const inner = pile().add(paragraph(tools, { text: lead + quote.text, links }, { width: room, size: type, lang: quote.lang })).add(pictures(tools, quote.images, room, most), { gap: 11 });
  for (const door of doorsOf(quote)) inner.add(paragraph(tools, door, { width: room, size: type }), { gap: 10 });
  for (const note of notesOn({ ...quote, images: [] })) inner.add(paragraph(tools, note, { width: room, size: smallOf(size), colour: SECOND }), { gap: 10 });
  return { height: inner.height, items: [rule(0, 0, 1.5, inner.height), ...move(inner.items, 16, 0)] };
}
