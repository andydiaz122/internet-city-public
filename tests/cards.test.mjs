// The sheets of paper: first the layout by itself, with made-up letter widths, then the real thing in a browser without a window.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { drawCard, drawProfile } from '../src/web/cards.js';
import { breakLines, cutWide, lettersOf, piecesOf } from '../src/web/cards/breaking.js';
import { postFrom, profileFrom } from '../src/web/cards/given.js';
import { fromLeft } from '../src/web/cards/order.js';
import { shorten } from '../src/web/cards/parts.js';
import { arrange } from '../src/web/cards/pictures.js';
import { postLayout } from '../src/web/cards/postLayout.js';
import { profileLayout } from '../src/web/cards/profileLayout.js';
import { compose, fitText, prepare } from '../src/web/cards/setting.js';
import { SIZES } from '../src/web/cards/type.js';
import { countsOf, dateOf, handleOf } from '../src/web/cards/words.js';
import { PEOPLE, SAMPLES } from '../src/web/demo/samples.js';
import { launch } from '../tools/browser.mjs';
import { ROOT, bundleFile } from '../tools/bundle.mjs';
import { SHAPES, doorsOf, frozen, inspect, isBeginning, measure, pictureShapes, saysExactly, textOf, textsOf, tools, wordsOfPerson, wordsOfPost } from './cards/inspect.mjs';

const sample = (id) => SAMPLES.find((p) => p.id === `sample-${id}`);
const lay = (given, aspect, more) => postLayout(postFrom(given), { aspect, ...tools, ...more });
const CASE = 560 / 997;

test('every post in every shape: whole, unchanged, inside its sheet, nothing on top of anything else', () => {
  for (const post of frozen(structuredClone(SAMPLES))) for (const aspect of SHAPES) {
    const layout = lay(post, aspect), name = `${post.id} at ${aspect.toFixed(2)}`;
    inspect(layout, name);
    saysExactly(layout, wordsOfPost(post), { pages: [post.card].filter(Boolean), images: [...post.images, ...(post.quote?.images ?? [])] }, name);
    const doors = doorsOf(layout);
    for (const link of [...post.links, ...(post.quote?.links ?? [])]) assert.equal(doors.get(link.url), link.text, `${name}: the link is a door with all its words`);
    for (const url of [post.url, post.author.url, post.quote?.url, post.quote?.card?.url].filter(Boolean)) assert.ok(doors.has(url), `${name}: ${url} is a door`);
    for (const { url, ratio, face } of pictureShapes(layout)) {
      const sizes = face ? [{ width: 1, height: 1 }] : [...post.images, ...(post.quote?.images ?? []), post.card && { width: 3, height: 2, url: post.card.image }].filter((i) => i?.url === url);
      assert.ok(sizes.some((i) => Math.abs(ratio / (i.width / i.height) - 1) < 0.01), `${name}: ${url} keeps its shape`);
    }
  }
});

test('what a page says about itself may end early, but until there it is letter for letter what the page says', () => {
  const SAID = {
    short: 'A few words.', english: sample('card').card.description, blanks: 'One  two\u00a0three four, '.repeat(30).trim(), paragraphs: 'A line of its own.\nAnd a second one, somewhat longer.\n\n'.repeat(6).trim(),
    japanese: '\u6A4B\u306E\u4E0B\u306E\u732B\u306F\u3001\u98A8\u306E\u97F3\u3092\u805E\u3044\u3066\u3044\u308B\u3002'.repeat(14), pictograms: '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}\u{1F44B}\u{1F3FD}'.repeat(60),
    address: 'https://archive.example.org/collections/maps/1887/survey-of-the-northern-harbour-sheet-14-of-32.html?view=full&lang=en'.repeat(3), arabic: `${sample('arabic').text} `.repeat(9).trim(),
  };
  for (const [name, text] of Object.entries(SAID)) for (const width of [110, 180, 300, 480, 700, 1100, 40_000]) {
    const { height, items } = shorten(tools, text, { width, size: 20, most: 3 }), said = textOf(items[0]), about = `${name}, ${width} wide: ${JSON.stringify(said)}`;
    inspect({ width: width + 20, height, page: height, items: items.map((i) => ({ ...i, lines: i.lines.map((l) => ({ ...l, x: Math.max(l.x, 0) })) })) }, about);
    assert.ok(isBeginning(said, text) && items[0].lines.length <= 3, about);
    if (said === text) continue;
    const third = compose(prepare(text, { measure }), { width, size: 20 }).lines[2].to, word = /\s/.test(text) ? Math.max(...text.split(/\s+/).map((w) => w.length)) : 8;
    assert.ok(said.length >= third - 2 * word, `${about}: it ends ${third - said.length} letters before the end of the third line`);
  }
});

test('few words are large, many are a column, and a sheet that is too long begins with its author', () => {
  const sizeOf = (id) => { const layout = lay(sample(id), CASE), post = sample(id); return layout.items.find((i) => i.kind === 'text' && textOf(i) === post.text)?.size; };
  assert.ok(sizeOf('short') >= 120 && sizeOf('one-word') >= 150, `${sizeOf('short')} ${sizeOf('one-word')}`);
  assert.ok(sizeOf('middle') >= 34 && sizeOf('column') >= 18 && sizeOf('column') < 24, `${sizeOf('middle')} ${sizeOf('column')}`);
  const long = lay(sample('endless'), CASE), author = long.items.find((i) => i.kind === 'text' && textOf(i) === 'sample_reader');
  assert.ok(long.height > long.page * 2.5 && author.lines[0].y < long.page * 0.2, `${long.height / long.page} pages, the author at ${author.lines[0].y / long.page}`);
});

test('every person in every shape: name, words, numbers and whole posts', () => {
  for (const person of frozen(structuredClone(PEOPLE))) for (const aspect of [0.6, 1, 1.3, 1.6, 2.2]) {
    const layout = profileLayout(profileFrom(person), { aspect, ...tools }), name = `${person.handle} at ${aspect}`, doors = doorsOf(layout);
    inspect(layout, name);
    saysExactly(layout, wordsOfPerson(person, aspect > 1.15), { images: person.posts.flatMap((p) => [...p.images, ...(p.quote?.images ?? [])]) }, name);
    for (const post of person.posts) for (const url of [post.url, post.card?.url, post.quote?.url, post.quote?.card?.url, ...post.links.map((l) => l.url), ...(post.quote?.links ?? []).map((l) => l.url)].filter(Boolean)) assert.ok(doors.has(url), `${name}: ${post.id}: ${url} is a door`);
  }
});

test('a person: why there are no posts, or what is missing beside them, and always the numbers', () => {
  const say = (more) => textsOf(profileLayout(profileFrom({ source: 'bluesky', name: 'Mira Sample', handle: 'mira.example.com', url: 'https://example.com/mira', posts: [], ...more }), { ...tools }));
  const NOTHING = 'Nothing has been posted here yet.', NOT_HERE = 'None of the latest posts can be shown here.';
  for (const about of [{}, { bio: 'Draws maps.' }]) { // once as the plate beside the bell, once as a whole sheet
    for (const [counts, right, wrong] of [[{ posts: 0, followers: 1 }, NOTHING, NOT_HERE], [{ followers: 1 }, NOTHING, NOT_HERE], [{ posts: 980, followers: 1 }, NOT_HERE, NOTHING]]) {
      const texts = say({ ...about, counts });
      assert.ok(texts.includes(right) && !texts.includes(wrong), `${JSON.stringify({ about, counts })}: ${texts}`);
      assert.ok(texts.some((t) => t.includes('1\u00a0follower')) || (texts.includes('1') && texts.includes('follower')), `${JSON.stringify({ about, counts })}: ${texts}`);
    }
  }
  const { posts, followers } = { posts: 980, followers: 1 };
  assert.deepEqual(say({ counts: { posts, followers }, note: 'A reason.' }).filter((t) => [NOTHING, NOT_HERE, 'A reason.'].includes(t)), ['A reason.'], 'a reason from the network comes first');
});

test('however much or little somebody says about themselves, everything has its place on every door', () => {
  const NOTE = 'The latest posts are missing: X is not answering any more questions for now. Try again in a few minutes.';
  for (const bio of ['', 'a line\n'.repeat(40).trim(), 'The baker on our corner has kept the same sourdough alive since 1987. '.repeat(57).trim()]) for (const avatar of [null, PEOPLE[0].avatar]) for (const note of ['', NOTE]) for (const posts of [[], PEOPLE[0].posts]) {
    for (const aspect of [0.42, 0.6, 1, 1.3, 1.6, 2.2, 3.2]) {
      const name = `${bio.length} letters, ${avatar ? 'a face, ' : ''}${note ? 'a note, ' : ''}${posts.length} posts, at ${aspect}`;
      const layout = profileLayout(profileFrom({ ...PEOPLE[0], bio, avatar, note, posts, links: [] }), { aspect, ...tools }), texts = textsOf(layout);
      inspect(layout, name);
      if (!bio && !avatar && !posts.length) assert.equal(layout.height, layout.page, `${name}: a nameplate is one piece`);
      for (const words of [bio, note, ...posts.map((p) => p.text), !note && !posts.length && 'None of the latest posts can be shown here.'].filter(Boolean)) assert.ok(texts.includes(words), `${name}: says "${words.slice(0, 40)}"`);
    }
  }
});

test('on a wide door the four newest posts of a person stand on the first page', () => {
  const layout = profileLayout(profileFrom(PEOPLE[0]), { ...tools }), tops = PEOPLE[0].posts.slice(0, 4).map((p) => layout.items.find((i) => i.kind === 'text' && textOf(i) === p.text).lines[0].y);
  assert.ok(tops.every((y) => y < layout.page), String(tops));
});

test('the newest post is the first thing one reads at a door, however long it is, and pictures make room for more posts', () => {
  const numbered = (ids) => ids.map((id, n) => ({ ...sample(id), id: `n${n}`, text: `${sample(id).text} (${n + 1})`, url: `https://example.com/n/${n}`, time: new Date(Date.UTC(2026, 4, 20 - n, 16)).toISOString() }));
  const topsOf = (posts, aspect) => {
    const layout = profileLayout(profileFrom({ ...PEOPLE[0], posts }), { aspect, ...tools });
    inspect(layout, `${posts.length} posts at ${aspect}`);
    return { layout, tops: posts.map((p) => layout.items.flatMap((i) => i.lines ?? []).find((l) => l.runs[0]?.url === p.url).y), ends: posts.map((p) => layout.items.find((i) => i.kind === 'text' && textOf(i) === p.text).lines.at(-1).y) };
  };
  for (const ids of [['column', 'short', 'middle', 'links', 'short'], ['endless', 'column', 'short'], ['endless'], ['portrait', 'column', 'portrait', 'short'], ['portrait', 'portrait', 'portrait', 'portrait', 'portrait']]) for (const aspect of [0.6, 0.8, 1, 1.3, 1.6, 2.2]) {
    const { layout, tops } = topsOf(numbered(ids), aspect);
    assert.ok(tops[0] < layout.page * 0.75 && tops[0] === Math.min(...tops), `${ids} at ${aspect}: the newest begins at ${tops[0]} of ${layout.page}, all: ${tops.map(Math.round)}`);
  }
  const { layout, ends } = topsOf(numbered(['portrait', 'portrait', 'portrait', 'portrait', 'portrait']), 1.6);
  assert.ok(ends.filter((y) => y < layout.page).length >= 4, `four pictures and their words on the first page: ${ends.map(Math.round)} of ${layout.page}`);
});

test('whatever arrives, a sheet comes out, and only web addresses become doors', () => {
  const odd = [undefined, null, 7, 'x', [], {}, { author: null, links: 'x', images: [null, 3, { url: 'javascript:alert(1)' }], counts: null, time: 12, text: 7, card: 5, quote: { quote: { quote: {} } } },
    { source: 'constructor', text: '\u200d', author: { name: '\n', handle: ' ' }, time: 'yesterday', counts: { likes: -1, replies: 'many', points: Infinity } },
    { text: 'a\tb\u0000c\ud800', images: [{ url: 'https://a.example/1', width: -5, height: NaN }, { url: 'https://a.example/2', width: 1, height: 1e9 }], url: 'data:text/html,x', author: { url: 'javascript:alert(1)' } },
    { text: 'see here', links: [{ url: 'javascript:alert(1)', text: 'here', at: 4 }, { url: 'file:///etc/passwd', text: 'see', at: 0 }] }];
  for (const [i, given] of odd.entries()) for (const aspect of SHAPES) {
    inspect(lay(given, aspect), `odd post ${i}`);
    inspect(profileLayout(profileFrom(given), { aspect, ...tools }), `odd person ${i}`);
    inspect(profileLayout(profileFrom({ name: 'Somebody', posts: [given, given], links: given?.links, bio: given?.text }), { aspect, ...tools }), `person with odd post ${i}`);
    for (const url of doorsOf(lay(given, aspect)).keys()) assert.match(url, /^https?:/);
  }
});

test('the last digit of a number never decides how a sheet looks: a picture that fills its place exactly fits, and of two equal ways it is always the same one', () => {
  const squares = Array.from({ length: 5 }, (_, i) => ({ url: `https://pictures.example/${i}.svg`, alt: '', width: 600, height: 600 }));
  const posts = [...SAMPLES.filter((p) => p !== sample('endless')), { ...sample('short'), id: 'rhyme', text: 'sun and rain and '.repeat(9).trim() }, { ...sample('short'), id: 'squares', images: squares }, { ...sample('only-picture'), id: 'only-squares', images: squares }];
  const twins = { ...PEOPLE[0], id: 'twins', posts: ['landscape', 'portrait', 'portrait', 'landscape', 'short', 'middle'].map((id, i) => ({ ...sample(id), id: `twin-${i}` })) }; // after four of them both columns are equally long
  const numbers = ({ items }) => items.flatMap((i) => (i.kind === 'text' ? [i.size, ...i.lines.flatMap((l) => [l.x, l.y, l.width])] : [i.x, i.y, i.w, i.h])), jumping = [];
  for (const [things, layoutOf, given] of [[posts, postLayout, postFrom], [[...PEOPLE.filter((p) => !/very_long/.test(p.handle)), twins], profileLayout, profileFrom]]) for (const thing of things.map((t) => given(t))) for (const shape of SHAPES) {
    const [first, ...others] = [0, 1, 2, 3].map((i) => numbers(layoutOf(thing, { aspect: shape * (1 + i * 1e-7), ...tools })));
    if (others.some((o) => o.length !== first.length || o.some((n, i) => Math.abs(n - first[i]) > 0.01))) jumping.push(`${thing.id} at ${shape.toFixed(2)}`);
  }
  assert.deepEqual(jumping, []);
});

test('a canvas without a size is refused in words instead of coming back empty', async () => {
  for (const size of [undefined, {}, { width: 560 }, { width: 0, height: 997 }, { width: 560, height: -1 }, { width: 560, height: 997, scale: 0 }, { width: NaN, height: 997 }]) {
    for (const drawn of [drawCard(sample('short'), size), drawProfile(PEOPLE[1], size)]) await assert.rejects(drawn, { name: 'RangeError', message: /width and a height/ }, JSON.stringify(size));
  }
});

test('a link that is not where it says is looked for in the words, or stands below them', () => {
  const given = { ...sample('short'), text: 'Read this today', links: [{ url: 'https://a.example/', text: 'this', at: 0 }, { url: 'https://b.example/', text: 'that', at: 5 }, { url: 'https://c.example/', text: 'today' }] };
  assert.deepEqual(postFrom(given).links, [{ url: 'https://a.example/', text: 'this', at: 5 }, { url: 'https://b.example/', text: 'that' }, { url: 'https://c.example/', text: 'today' }]);
  const doors = doorsOf(lay(given, CASE));
  assert.deepEqual([...['a', 'b', 'c'].map((n) => doors.get(`https://${n}.example/`))], ['this', 'that', 'today']);
});

test('lines: as few as possible, never wider than the column, and even', () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let round = 0; round < 200; round++) {
    const text = Array.from({ length: 1 + Math.floor(random() * 60) }, () => 'abcdefghijklmnop'.slice(0, 1 + Math.floor(random() * 14))).join(' '), most = 6 + random() * 20;
    const pieces = piecesOf(text, 'en', measure), lines = breakLines(pieces, most, 0, round % 2 === 0);
    assert.deepEqual([lines[0].from, lines.at(-1).to, lines.every((l, i) => !i || l.from === lines[i - 1].to)], [0, pieces.length, true]);
    assert.ok(lines.every((l) => l.width <= most + 1e-9 || l.to - l.from === 1));
    let greedy = 1, width = 0;
    for (const p of pieces) { if (width && width + p.width > most) { greedy++; width = 0; } width += p.width + p.gapWidth; }
    assert.equal(lines.length, greedy, text);
  }
});

test('of equally even lines the first ones are the fullest, whatever the last digits of the sums say', () => {
  const words = Array(11).fill({ text: 'abc', gap: ' ', width: 1.1, gapWidth: 0.35, count: 3 }); // three of them are 4.0 wide, four 5.45
  for (let most = 4.001; most < 5.4; most += 0.013) assert.deepEqual(breakLines(words, most, 0, true).map((l) => l.to - l.from), [3, 3, 3, 2], `lines of ${most.toFixed(3)}`);
});

test('letters: what a reader sees as one is one, and plain text is cut just as the slow segmenter would cut it', () => {
  const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' }), latin = Array.from({ length: 0x250 }, (_, i) => String.fromCodePoint(i)).join('');
  const texts = [latin.slice(0x20, 0x7f), latin.slice(0xa0), '\u201cwell\u201d \u2013 na\u00efve\u2026', 'e\u0301te\u0301', '1\ufe0f\u20e3 2', 'a\r\nb', '\u00a9\ufe0f', '\u{1F1EE}\u{1F1F8}\u{1F1EE}\u{1F1F8}', '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}!', ''];
  for (const text of texts) assert.deepEqual(lettersOf(text), Array.from(segmenter.segment(text), (s) => s.segment), JSON.stringify(text));
});

test('where a line may end: not before a dash, not after a hyphen in a number, not inside a name of a site', () => {
  const words = (text) => piecesOf(text, 'en', measure).map((p) => p.text);
  assert.deepEqual(words('Dropbox - Throw it'), ['Dropbox -', 'Throw', 'it']);
  assert.deepEqual(words('a well-known 2019-04 film'), ['a', 'well-', 'known', '2019-04', 'film']);
  assert.deepEqual(words('12\u00a0likes now'), ['12\u00a0likes', 'now']);
  assert.deepEqual(words('see example.org/a-long-way'), ['see', 'example.org/a-long-way']);
  assert.deepEqual(piecesOf('Company\u00a0 Funneled', 'en', measure)[0], { text: 'Company', gap: '\u00a0 ', width: measure('Company'), gapWidth: 0.54, count: 7 });
  const address = piecesOf('https://archive.example.org/collections/survey-of-the-harbour?view=full', 'en', measure), cut = (most) => cutWide(address, most, 0, measure);
  assert.deepEqual([cut(15).torn, cut(15).pieces.map((p) => p.text)], [false, ['https://archive.example.org/', 'collections/survey-of-the-', 'harbour?view=full']], 'at its joints');
  assert.deepEqual([cut(12).torn, cut(12).pieces.map((p) => p.text)], [true, ['https://archive.example.', 'org/collections/survey-of-', 'the-harbour?view=full']], 'at a dot only if there is no other place');
  for (const dots of ['\u2026', '...']) { // networks shorten addresses like this
    const [short] = piecesOf(`news.example.org/2026/12/the-old-${dots}`, 'en', measure);
    assert.deepEqual(cutWide([short], short.width - 0.1, 0, measure).pieces.map((p) => p.text), ['news.example.org/2026/12/the-', `old-${dots}`], 'the dots do not stand alone on a line');
  }
  const family = '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}'.repeat(30);
  assert.ok(cutWide(piecesOf(family, 'en', measure), 7, 0, measure).pieces.every((p) => p.text.startsWith('\u{1F468}') && lettersOf(p.text).length <= 7));
});

test('of all sizes that fit, the one is chosen that fills its box best', () => {
  const fill = (block, width) => block.lines.reduce((sum, l) => sum + l.width, 0) / block.lines.length / width, words = (block) => block.lines.map((l) => l.runs[0].text);
  for (const { id, text } of SAMPLES.filter((p) => p.text)) for (const width of [200, 330, 480, 700, 1100]) {
    const ready = prepare(text, { measure }), all = SIZES.map((size) => compose(ready, { width, size }));
    for (const height of [60, 200, 420, 1000]) {
      const chosen = fitText(ready, { width, height }), name = `${id} in ${width} x ${height}`;
      const fits = all.filter((b) => b.height <= height && !(b.torn && b.size > 30)), few = fits.filter((b) => b.lines.length <= 9 && b.size >= fits[0].size * 0.6);
      if (!fits.length) { assert.equal(chosen, null, name); continue; }
      assert.ok(chosen && chosen.height <= height && chosen.lines.every((l) => l.width <= width + 1e-6) && chosen.size >= fits[0].size * 0.6, name);
      if (fits[0].lines.length > 9) assert.equal(chosen.size, fits[0].size, `${name}: a column takes the largest type`);
      else for (const other of few.filter((b) => b.size > chosen.size)) assert.ok(chosen.size * fill(chosen, width) >= other.size * fill(other, width) - 1e-9, `${name}: ${other.size} would have been better than ${chosen.size}`);
    }
  }
  assert.deepEqual(words(fitText(prepare('A day of sunshine', { measure }), { width: 480, height: 700 })), ['A day of', 'sunshine'], 'rather a little smaller than with single words on a line');
  assert.equal(fitText(prepare('word '.repeat(4000), { measure }), { width: 480, height: 700 }), null);
});

test('pictures: whole, in their order, side by side without gaps in a row, and as large as they go', () => {
  for (const ratios of [[1.5], [0.4], [3.8], [1.5, 0.75], [1.5, 0.75, 1, 1.78], [0.5, 0.5, 0.5], Array(10).fill(1.33), [12, 0.08]]) for (const [width, most] of [[480, 300], [480, 900], [900, 200]]) {
    const { places, height, width: wide } = arrange(ratios, width, most);
    assert.equal(places.length, ratios.length);
    assert.ok(height <= most / 0.9 + 1 && wide <= width + 1e-6, `${ratios} in ${width} x ${most}: ${wide} x ${height}`);
    places.forEach((p, i) => { assert.ok(Math.abs(p.w / p.h / ratios[i] - 1) < 1e-6); if (i) assert.ok(p.x > places[i - 1].x || p.y > places[i - 1].y); });
  }
  assert.ok(arrange([1.5], 480, 900).width === 480, 'one picture alone is as wide as the column');
});

test('words of ours: days, clocks, numbers', () => {
  assert.equal(dateOf('2006-03-21', { zone: 'Pacific/Honolulu' }), 'March 21, 2006');
  assert.equal(dateOf('2026-12-22T03:30:00.000Z', { zone: 'America/New_York' }), 'December 21, 2026, 10:30\u00a0PM');
  assert.equal(dateOf('2026-12-22T03:30:00.000Z', { zone: 'Europe/Berlin', clock: false }), 'December 22, 2026');
  assert.deepEqual([dateOf(null), dateOf('soon'), dateOf(undefined)], ['', '', '']);
  assert.deepEqual(countsOf({ likes: 1, replies: 1234, reposts: 0, nonsense: 5 }, 'bluesky'), [{ number: '1', word: 'like' }, { number: '0', word: 'reposts' }, { number: '1,234', word: 'replies' }]);
  assert.deepEqual(countsOf({ points: 1, replies: 1 }, 'hackernews'), [{ number: '1', word: 'point' }, { number: '1', word: 'comment' }]);
  assert.deepEqual([handleOf({ handle: 'a.example' }, 'bluesky'), handleOf({ handle: 'pg' }, 'hackernews'), handleOf({}, 'x')], ['@a.example', 'pg', '']);
});

test('the pieces of a line stand in the order in which a browser would set the whole line', () => {
  // Hebrew letters stand for all scripts from right to left here; * is an emoji, <> a link.
  const cut = (text) => text.split(/(\*)/).filter(Boolean).map((t) => ({ text: t, emoji: t === '*' }));
  const fromTheLeft = (text, rtl) => {
    const runs = text.split(/(<[^>]*>)/).filter(Boolean).map((t) => (t[0] === '<' ? { text: t.slice(1, -1), url: 'https://a.example/' } : { text: t }));
    const blocks = fromLeft({ rtl, runs }, cut);
    assert.equal(blocks.flatMap((b) => b.parts).map((p) => p.text).join('').length, runs.map((r) => r.text).join('').length, 'nothing is lost');
    return blocks.map(({ url, parts }) => { const inside = parts.map((p) => (p.emoji ? '*' : `${p.text}${p.rtl ? '\u2190' : '\u2192'}`)).join('|'); return url ? `<${inside}>` : inside; }).join('|');
  };
  const L = '\u2192', R = '\u2190';
  for (const [line, rtl, wanted] of [
    ['only words', false, `only words${L}`], ['\u05d0\u05d1 and \u05d2', true, `\u05d0\u05d1 and \u05d2${R}`],
    ['one * two <three> four', false, `one ${L}|*| two ${L}|<three${L}>| four${L}`],
    ['\u05d0 * \u05d1 <\u05d2> \u05d3', true, ` \u05d3${R}|<\u05d2${R}>| \u05d1 ${R}|*|\u05d0 ${R}`],
    ['say \u05d0 * \u05d1 now', false, `say ${L}| \u05d1${R}|*|\u05d0 ${R}| now${L}`],
    ['say \u05d0 <link> \u05d1 now', false, `say ${L}| \u05d1${R}|<link${L}>|\u05d0 ${R}| now${L}`],
    ['\u05d0 Paris * Rome * \u05d1', true, ` \u05d1${R}|*| ${R}|Paris ${L}|*| Rome${L}|\u05d0 ${R}`],
    ['\u05d0 map: <link> by me 5 \u05d1', true, ` \u05d1${R}|map: ${L}|<link${R}>| by me 5${L}|\u05d0 ${R}`],
    ['say \u05d0 * 5 now', false, `say ${L}| 5${R}|*|\u05d0 ${R}| now${L}`], ['say 5 * \u05d0', false, `say 5 ${L}|*| \u05d0${L}`],
    ['<a * b>', true, `<a ${L}|*| b${L}>`], ['<\u05d0 * \u05d1>', false, `<${' '}\u05d1${R}|*|\u05d0 ${R}>`],
  ]) assert.equal(fromTheLeft(line, rtl), wanted, JSON.stringify(line));
});

// The sheets that must look the same as an element and as a canvas: [pixels of the screen for one of the page, sheets side by side].
const ALIKE = [
  [1, [['short', 560, 997], ['emoji', 560, 997], ['links', 560, 997], ['quote', 560, 997]]],
  [1, [['portrait', 560, 807], ['column', 560, 997], ['arabic', 560, 807], ['japanese', 560, 807]]],
  [1, [['card', 1200, 750], [0, 1280, 800]]],
  [2, [['landscape', 560, 997], ['story-with-words', 560, 997], ['long-address', 560, 997]]],
  // type, emoji and lines that fall between two pixels
  [1, [['emoji-rows', 280, 499], ['emoji-rows', 450, 802], ['directions', 300, 534], ['directions', 560, 997], ['story-with-words', 300, 534], ['emoji', 400, 712]]],
  // sheets that were small when they were hung up, and have grown
  [1, [['column', 560, 997, { from: 190 }], ['directions', 560, 997, { from: 300 }], ['quote', 560, 997, { from: 250 }], [1, 560, 997, { from: 230 }]]],
];

// Without this, Chrome wakes Google's updater after some 20 seconds, and that one keeps the process of this test alive for two more minutes.
const QUIET = '--disable-updater-scheduler';

test('in the browser', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-test-')), file = path.join(dir, 'page.js'), server = http.createServer();
  // A screen with two pixels for one is a browser of its own: one that only pretends rounds in other places.
  const started = await Promise.allSettled([launch({ gpu: false, args: [QUIET] }), launch({ gpu: false, width: 2600, height: 1150, args: [QUIET, '--force-device-scale-factor=2'] }), bundleFile(path.join(ROOT, 'tests/cards/page.js'), file)]);
  const [browser, fine] = started.map((s) => s.value);
  t.after(async () => { await Promise.all([browser?.close(), fine?.close()]); server.closeAllConnections(); server.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  for (const { reason } of started) if (reason) throw reason;
  const script = fs.readFileSync(file), html = '<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><style>body{margin:0;display:flex;align-items:flex-start;gap:20px;background:#888}</style><body></body><script type="module" src="/page.js"></script>';
  server.on('request', (q, r) => (q.url === '/page.js' ? r.writeHead(200, { 'content-type': 'text/javascript' }).end(script) : r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html)));
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const address = `http://127.0.0.1:${server.address().port}/`;
  const openPage = async (options) => { const page = await browser.open(address, options); await page.until('window.ready', 10_000); return page; };
  const hang = (page, ...o) => page.eval(`window.hang(${o.map((v) => JSON.stringify(v)).join(', ')})`);
  const middleOf = (page, words) => page.eval(`(() => { const a = [...document.querySelectorAll('a')].find((a) => a.textContent.includes(${JSON.stringify(words)})), r = a.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);

  await t.test('the element and the canvas look the same', async (t) => {
    const found = [];
    for (const [scale, sheets] of ALIKE) {
      const page = await (scale === 1 ? browser : fine).open(address, { w: 2600, h: 1000 });
      if (scale === 2) await page.send('Emulation.clearDeviceMetricsOverride');
      await page.until(`window.ready && devicePixelRatio === ${scale} && innerHeight >= 997`, 10_000);
      const canvases = await Promise.all(sheets.map((sheet) => hang(page, ...sheet)));
      assert.deepEqual(canvases.map(({ wide, high }) => [wide, high]), sheets.map(([, width, height]) => [width * scale, height * scale]));
      const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
      const results = await page.eval(`window.differ('${data}')`);
      results.forEach((r, i) => found.push({ sheet: sheets[i].slice(0, 2).join(' at '), scale, ...r }));
      assert.deepEqual(page.errors(), []);
      await page.close();
    }
    await fine.close();
    assert.equal(found.length, 23);
    assert.deepEqual(found.filter(({ mean, much, ink }) => !(mean < 1 && much < 0.1 && ink > 0.3)), []);
    assert.deepEqual(found.filter(({ blue: [drawn, shown] }) => !(shown > 100 && Math.abs(drawn - shown) < 0.06 * shown + 10)), [], 'the lines under links are as crisp on the canvas');
    const most = (what) => Math.max(...found.map((f) => f[what])).toFixed(3);
    t.diagnostic(`${found.length} sheets: at most ${most('mean')} % of the way from white to black on average, at most ${most('much')} % of the pixels clearly different`);
  });

  await t.test('a link is a door: the city is told, the page stays where it is', async () => {
    const page = await openPage({ w: 1300, h: 1000 });
    await hang(page, 'links', 560, 997, { compare: false });
    const [x, y] = await middleOf(page, 'maps.example.org');
    await page.click(x, y);
    for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x, y, button: 'middle', clickCount: 1 });
    await page.eval('document.querySelector("a").focus()');
    await page.send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
    await page.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13 });
    assert.deepEqual(await page.eval('window.followed'), ['https://maps.example.org/', 'https://maps.example.org/', sample('links').url]);
    assert.equal(await page.eval('location.href'), address);
    const { targetInfos } = await page.send('Target.getTargets');
    assert.equal(targetInfos.filter((i) => i.type === 'page' && /example\.(org|com)/.test(i.url)).length, 0, 'no window was opened');
    assert.equal(await page.eval('getComputedStyle(document.querySelector("a")).color'), 'rgb(0, 0, 238)');
    await page.close();
  });

  await t.test('words stay words: nothing in a post becomes a part of the page', async () => {
    const page = await openPage({ w: 1300, h: 1000 }), evil = '<img src=x onerror="window.hacked=1"><script>window.hacked=2</script><b>bold</b>';
    const post = { ...sample('card'), text: evil, note: evil, author: { name: evil, handle: '"><svg onload=window.hacked=3>', url: 'javascript:window.hacked=4', avatar: 'javascript:window.hacked=5' }, card: { url: 'https://a.example/', title: evil, description: evil, image: null }, links: [{ url: 'javascript:window.hacked=6', text: 'bold', at: evil.indexOf('bold') }], images: [{ url: 'https://pictures.example/wide.svg', alt: '" onload="window.hacked=7', width: 16, height: 9 }] };
    const { text } = await hang(page, post, 560, 997);
    assert.ok(text.includes(evil));
    assert.deepEqual(await page.eval(`[window.hacked ?? null, document.querySelectorAll('article script, article b, article svg').length, document.querySelectorAll('article img').length, [...new Set([...document.querySelectorAll('article a')].map((a) => a.href))]]`), [null, 0, 1, ['https://example.com/posts/card', 'https://a.example/']]);
    await page.close();
  });

  await t.test('a sheet that grows is scaled, one that changes its shape is set anew with the same pictures', async () => {
    const page = await openPage({ w: 1400, h: 1100 });
    await hang(page, 'landscape', 280, 498.5, { compare: false });
    const look = () => page.eval('window.look()'), small = await look();
    const resize = (w, h) => page.eval(`(async () => { Object.assign(document.querySelector('article').parentElement.style, { width: '${w}px', height: '${h}px' }); await new Promise((ok) => setTimeout(ok, 250)); })()`);
    await resize(560, 997);
    const large = await look();
    assert.ok(small.pictures === 2 && large.sameSheet && large.samePictures, 'nothing was made anew');
    for (const side of ['left', 'wide']) large[side].forEach((v, i) => assert.ok(Math.abs(v - small[side][i]) < 0.02, 'the lines grew with the sheet'));
    await resize(1200, 750);
    const wide = await look();
    assert.ok(!wide.sameSheet && wide.samePictures, 'another layout, the same pictures');
    for (const { boxes, loose } of [small, large, wide]) assert.ok(boxes >= 5 && loose === 0, `${loose} of ${boxes} thin lines and pictures stand between two pixels or are too thin to be seen`);
    await page.close();
  });

  await t.test('emoji take the same share of a line in small type as in large type, so that no line leaves its column', async () => {
    const page = await openPage({ w: 1800, h: 1100 });
    for (const what of ['emoji-rows', 'emoji', 4]) {
      const linesAt = async (width) => {
        await page.eval('window.clear()');
        await hang(page, what, width, width * 1.78, { compare: false });
        return page.eval(`[...document.querySelectorAll('article p > span')].map((s) => ({ share: s.getBoundingClientRect().width / ${width}, loose: s.dir === 'rtl' ? s.querySelectorAll('span').length : 0 }))`);
      };
      const large = await linesAt(1700);
      assert.ok(large.length > 3);
      for (const width of [190, 280, 415, 560, 777]) {
        const small = await linesAt(width);
        assert.equal(small.length, large.length);
        // From right to left an emoji may take less room, by a part of a pixel, but never more.
        small.forEach(({ share, loose }, i) => { const off = (share - large[i].share) * width; assert.ok(off < 1 && off > -1 - loose, `at ${width} pixels line ${i} is ${off.toFixed(1)} pixels longer`); });
      }
    }
    await page.close();
  });

  await t.test('a picture that does not come leaves its description, and the words can be marked and copied', async () => {
    const page = await openPage({ w: 1300, h: 1000 });
    const { text } = await hang(page, 'missing-picture', 560, 997);
    assert.ok(text.includes('This picture did not arrive. It is described as: Two swans on a frozen pond'));
    assert.equal(await page.eval(`document.querySelectorAll('article img').length`), 0);
    assert.equal(await page.eval(`document.querySelector('article').getAttribute('aria-label')`), 'Otto Beispiel on Mastodon');
    assert.equal(await page.eval(`document.querySelector('time').dateTime`), sample('missing-picture').time);
    await page.eval('window.clear()');
    for (const id of ['missing-picture', 'links', 'arabic', 'list', 'japanese']) {
      await hang(page, id, 560, 997, { compare: false });
      const words = sample(id).text, copied = await page.eval(`(() => { const p = [...document.querySelectorAll('article p')].find((p) => p.textContent === ${JSON.stringify(words)}); getSelection().selectAllChildren(p); return String(getSelection()); })()`);
      assert.equal(copied, words, 'what is copied is what was written');
      await page.eval('window.clear()');
    }
    const { text: whole } = await hang(page, 'endless', 560, 997, { compare: false });
    assert.ok(whole.includes(sample('endless').text));
    assert.ok(await page.eval(`(() => { const e = document.querySelector('article'); e.scrollTop = 1e6; return e.scrollTop > 1500 && Math.abs(e.scrollTop - (e.scrollHeight - e.clientHeight)) <= 1 && e.scrollWidth === e.clientWidth; })()`), 'a long sheet scrolls to its end, and only downwards');
    assert.deepEqual(page.errors(), []);
    await page.close();
  });
});
