// What must be true of every sheet, whatever is on it and whatever shape it has.
import assert from 'node:assert/strict';
import { lettersOf } from '../../src/web/cards/breaking.js';
import { CUT, GOES_ON, NO_PICTURE, SAMPLE, SAMPLE_PERSON, countsOf, dateOf, filmNote, handleOf, hostOf, latest, nothingHere, readOn, sourceName } from '../../src/web/cards/words.js';

const widthOf = (text) => lettersOf(text).reduce((sum, c) => sum + (/[\p{Extended_Pictographic}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u2003]/u.test(c) ? 1 : /[\s.,:;!'ijl|]/.test(c) ? 0.27 : /[A-Zmw@%]/.test(c) ? 0.72 : 0.47), 0), widths = new Map();
/** Letters roughly as wide as in Times, without a browser. */
export const measure = (text) => widths.get(text) ?? widths.set(text, widthOf(text)).get(text);
export const tools = { measure, zone: 'America/New_York', missing: (url) => url.includes('missing'), sizeOf: ({ width, height }) => (width > 0 && height > 0 ? { width, height } : { width: 3, height: 2 }) };
export const SHAPES = [0.42, 560 / 997, 560 / 807, 1, 1.2, 1.6, 2.1];

const runsOf = (line) => line.runs.map((r) => r.text).join('');
export const textOf = (item) => item.before + item.lines.map((l) => runsOf(l) + l.after).join('');
export const textsOf = (layout) => layout.items.filter((i) => i.kind === 'text').map(textOf);
/** The words behind each address, put together again where a link runs over several lines. */
export function doorsOf(layout) {
  const doors = new Map();
  for (const { lines = [] } of layout.items) lines.forEach((line, i) => line.runs.forEach(({ url, text }, r) => {
    if (!url) return;
    const goesOn = r === line.runs.length - 1 && lines[i + 1]?.runs[0].url === url;
    doors.set(url, (doors.get(url) ?? '') + text + (goesOn ? line.after : ''));
  }));
  return doors;
}

/** Everything on a sheet as boxes: lines from the top of their capitals to a little below the baseline. */
function boxesOf(layout) {
  return layout.items.flatMap((i) => (i.kind === 'text' ? i.lines.map((l) => ({ what: runsOf(l), text: true, left: l.x, right: l.x + l.width, top: l.y - i.size * 0.62, bottom: l.y + i.size * 0.18 }))
    : [{ what: i.url ?? 'rule', left: i.x, right: i.x + i.w, top: i.y, bottom: i.y + i.h }]));
}

export function inspect(layout, name) {
  const { width, height, page } = layout, boxes = boxesOf(layout), wrong = (box, what) => assert.fail(`${name}: ${JSON.stringify(box)} ${what}`);
  for (const box of boxes) {
    if (![box.left, box.right, box.top, box.bottom].every(Number.isFinite)) wrong(box, 'is nowhere');
    if (box.left < 0 || box.top < 0 || box.right > width - 18 || box.bottom > height) wrong(box, `leaves the sheet of ${width} x ${height}`);
    if (box.text && box.top < page - 0.5 && box.bottom > page + 0.5) wrong(box, `is cut by the edge at ${page}`);
  }
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
    if (!a.text && !b.text) return; // frames are made of rules that touch
    if (Math.min(a.right, b.right) - Math.max(a.left, b.left) >= 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) >= 1) wrong(a, `lies on ${JSON.stringify(b)}`);
  }));
  for (const item of layout.items) {
    if (item.kind !== 'text') continue;
    const ends = new Set([0]), text = textOf(item);
    let at = 0;
    for (const letter of lettersOf(text)) ends.add(at += letter.length);
    at = item.before.length;
    for (const line of item.lines) {
      for (const run of line.runs) { assert.ok(ends.has(at) && ends.has(at + run.text.length), `${name}: a letter of ${JSON.stringify(run.text)} is cut in two`); at += run.text.length; }
      assert.equal(runsOf(line), runsOf(line).trimEnd(), `${name}: no line ends with a space`);
      at += line.after.length;
    }
  }
  const says = textsOf(layout).includes(GOES_ON);
  assert.equal(says, height > page, `${name}: says that it goes on when it does (${height} of ${page})`);
}

const inLine = (counts, source) => countsOf(counts, source).map((c) => `${c.number}\u00a0${c.word.replaceAll(' ', '\u00a0')}`).join('\u2003');
const spoken = ({ title, text }) => (title && title !== text ? [title, text.slice(title.length).trimStart()] : [text]);
const below = ({ links = [], card }) => links.filter((l) => !Number.isInteger(l.at) && l.url !== card?.url).map((l) => l.text || hostOf(l.url));
const isFilm = ({ images = [], quote }) => [...images, ...(quote?.images ?? [])].some((i) => i.film);

/** Everything that has to stand on the sheet of a post: what its author and its network said, and our own few sentences. */
export function wordsOfPost(post) {
  const { author, source, card, quote } = post, day = (time, more) => dateOf(time, { zone: tools.zone, ...more });
  return [
    sourceName(source), day(post.time), author.name, handleOf(author, source), inLine(post.counts, source), ...spoken(post), ...below(post), post.note, isFilm(post) && filmNote(source),
    ...(card ? [card.title, hostOf(card.url)] : []), ...(quote ? [quote.author.name, handleOf(quote.author, quote.source), quote.text, quote.card?.title, quote.note, day(quote.time, { clock: false })] : []),
    post.cut && `${CUT} ${readOn(source)}`, post.sample && SAMPLE,
  ];
}
/** And on the sheet of a person. Numbers stand in a table when it is wide, otherwise in one line. */
export function wordsOfPerson(person, wide) {
  const { source, posts, name, bio, note } = person, handle = handleOf(person, source), whole = Boolean(posts.length || person.avatar || bio), plain = person.url.replace('https://', '');
  const numbers = whole && wide ? countsOf(person.counts, source).flatMap((c) => [c.number, c.word]) : [inLine(person.counts, source)];
  return [
    sourceName(source), name || handle, name ? handle : plain, !whole && plain, bio, ...numbers, ...below(person), note || (!posts.length && nothingHere(person)), posts.length && latest(source), SAMPLE_PERSON,
    ...posts.flatMap((p) => [
      dateOf(p.time, { zone: tools.zone, clock: p.source !== 'github' }), ...spoken(p), ...below(p), p.card?.title, p.note, p.cut && CUT, isFilm(p) && filmNote(p.source), inLine(p.counts, p.source),
      ...(p.quote ? [[p.quote.author.name, p.quote.text].filter(Boolean).join(': '), p.quote.card?.title, p.quote.note] : []),
    ]),
  ];
}
/** The beginning of a text, letter for letter, with three dots where it ends early. */
export const isBeginning = (said, whole = '') => said === whole || (said.length > 12 && said.endsWith('\u2026') && whole.startsWith(said.slice(0, -1)));

/** Nothing more and nothing less: whatever else stands on a sheet was invented, whatever is missing was lost.
 *  @param {{pages?:object[], images?:object[]}} may pages may say less about themselves, pictures that did not come leave a sentence */
export function saysExactly(layout, wanted, { pages = [], images = [] }, name) {
  const texts = textsOf(layout), about = (text) => pages.some((p) => p.description && isBeginning(text, p.description));
  const ours = new Set([GOES_ON, NO_PICTURE, ...images.map((i) => `${NO_PICTURE} It is described as: ${i.alt}`)]);
  for (const page of pages) assert.ok(!page.description || texts.some((t) => isBeginning(t, page.description)), `${name}: what the page says about itself: ${JSON.stringify(texts)}`);
  const sorted = (list) => [...new Set(list.filter(Boolean))].sort();
  assert.deepEqual(sorted(texts.filter((t) => !ours.has(t) && !about(t))), sorted(wanted), `${name}: exactly what was said`);
  const hung = new Set(layout.items.filter((i) => i.kind === 'picture').map((i) => i.url));
  for (const { url } of images) assert.ok(hung.has(url) || tools.missing(url), `${name}: ${url} hangs there`);
}

/** Pictures keep their shape: never cropped, never stretched. */
export function pictureShapes(layout) {
  return layout.items.filter((i) => i.kind === 'picture').map((i) => ({ url: i.url, ratio: i.w / i.h, face: Boolean(i.face) }));
}
/** Nobody who is given this can change it without being noticed. */
export function frozen(value) {
  if (value && typeof value === 'object') Object.values(Object.freeze(value)).forEach(frozen);
  return value;
}
