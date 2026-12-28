import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { readShelf } from '../readers.mjs';

const { shelves } = JSON.parse(fs.readFileSync(new URL('../data/shelves.json', import.meta.url), 'utf8')), shelf = (id) => shelves.find((s) => s.id === id);
const read = (id, value) => readShelf(shelf(id), Buffer.from(typeof value === 'string' ? value : JSON.stringify(value))), titles = (list) => list.map((i) => i.title);

const post = (text, more = {}, record = {}) => ({ post: { uri: `at://did:plc:invented/app.bsky.feed.post/${text.replace(/\W/g, '')}`, author: { did: 'did:plc:invented', handle: 'ada.example', displayName: 'Ada Example', labels: [] }, record: { text, createdAt: '2026-12-22T10:00:00Z', ...record }, likeCount: 90_000, repostCount: 4, labels: [], ...more } });

test('Bluesky: a post with its author, its day and its picture, and nothing about how often it was liked', () => {
  const [a] = read('bluesky-astronomy', { feed: [post('A comet over the harbour', { embed: { images: [{ thumb: 'https://cdn.example/t.jpg', fullsize: 'https://cdn.example/f.jpg' }] } })] });
  assert.deepEqual(a, { id: 'at://did:plc:invented/app.bsky.feed.post/Acometovertheharbour', shelf: 'bluesky-astronomy', subject: 'space', kind: 'post', what: 'A post', title: 'A comet over the harbour', url: 'https://bsky.app/profile/ada.example/post/Acometovertheharbour', author: { name: 'Ada Example', handle: 'ada.example' }, at: '2026-12-22T10:00:00.000Z', image: 'https://cdn.example/f.jpg' });
  assert.ok(!/90000|90_000|likeCount/.test(JSON.stringify(a)));
});

test('Bluesky: replies, reposts and everything with a moderation label stay away, a label that was taken back does not count', () => {
  const label = (val, more) => ({ labels: [{ val, src: 'did:plc:somebody', ...more }] });
  const feed = [
    post('kept'), { ...post('reply'), reply: { root: {} } }, post('answer', {}, { reply: { parent: {} } }), { ...post('repost'), reason: { $type: 'app.bsky.feed.defs#reasonRepost' } },
    post('nude', label('nudity')), post('porn', label('porn')), post('hidden', label('!hide')), post('warned', label('!warn')), post('flagged', label('spam', { src: 'did:plc:ar7c4by46qjdydhdevvrndac' })),
    post('taken back', label('porn', { neg: true })), post('by a marked person', { author: { handle: 'x.example', labels: [{ val: '!no-unauthenticated', src: 'did:plc:x' }] } }), post('self marked', { labels: [{ val: 'sexual', src: 'did:plc:invented' }] }),
  ];
  assert.deepEqual(titles(read('bluesky-astronomy', { feed })), ['kept', 'taken back']);
});

test('a post that points at a film on YouTube hangs as that film', () => {
  const [a, b] = read('bluesky-history', { feed: [post('Look at this', { embed: { external: { uri: 'https://www.youtube.com/watch?v=invented', title: 'How a bell is cast', thumb: 'https://cdn.example/bell.jpg' } } }), post('Read this', { embed: { external: { uri: 'https://paper.example/1', title: 'A page' } } })] });
  assert.deepEqual([a.kind, a.what, a.title, a.url, a.author.name], ['video', 'A film', 'How a bell is cast', 'https://www.youtube.com/watch?v=invented', 'Ada Example']);
  assert.deepEqual([b.kind, b.title, b.url], ['post', 'Read this', 'https://bsky.app/profile/ada.example/post/Readthis']);
});

const status = (content, more = {}, account = {}) => ({ id: content, uri: `https://town.example/${content.length}`, url: `https://town.example/@bo/${content.length}`, visibility: 'public', content: `<p>${content}</p>`, created_at: '2026-12-21T08:00:00Z', account: { username: 'bo', acct: 'bo', display_name: 'Bo Placeholder', url: 'https://town.example/@bo', discoverable: true, noindex: false, ...account }, media_attachments: [], favourites_count: 12, ...more });

test('Mastodon: people who ask not to be found are not shown, nor what is marked, hidden, a reply or a repost', () => {
  const list = [
    status('kept'), status('no index', {}, { noindex: true }), status('not discoverable', {}, { discoverable: false }), status('not in any index', {}, { indexable: false }), status('a limited account', {}, { limited: true }), status('a suspended account!', {}, { suspended: true }),
    status('sensitive for some', { sensitive: true }), status('behind a warning it is', { spoiler_text: 'spiders' }), status('a reply to somebody here', { in_reply_to_id: '1' }), status('a repost of somebody else', { reblog: {} }), status('only for those who follow me', { visibility: 'unlisted' }),
  ];
  assert.deepEqual(titles(read('fosstodon-posts', list)), ['kept']);
});
test('Mastodon: the words without their HTML, the person with the town, the picture that belongs to the post', () => {
  const [a] = read('fediscience-posts', [status('Snow &amp; <a href="https://x.example">ice</a><script>bad()</script>', { media_attachments: [{ type: 'gifv', url: 'https://m.example/v.mp4' }, { type: 'image', preview_url: 'https://m.example/p.jpg', url: 'https://m.example/o.jpg' }] })]);
  assert.deepEqual([a.title, a.author, a.image], ['Snow & ice', { name: 'Bo Placeholder', handle: 'bo@town.example' }, 'https://m.example/p.jpg']);
});

test('Hacker News: without the prefix, and with its own page where there is no other', () => {
  const [a, b] = read('hn-show', { hits: [{ objectID: '1', title: 'Show HN: A clock that counts in tides', url: 'https://clock.example/', author: 'ada', created_at: '2026-12-22T00:00:00Z', points: 400 }, { objectID: '2', title: 'Launch HN: Bread by letterbox', author: 'bo', created_at: 'nonsense' }] });
  assert.deepEqual([a.title, a.kind, a.what, a.url], ['A clock that counts in tides', 'product', 'Made by somebody', 'https://clock.example/']);
  assert.deepEqual([b.title, b.url, b.at], ['Bread by letterbox', 'https://news.ycombinator.com/item?id=2', undefined]);
});

test('words and pictures only where the shelf allows them', () => {
  const feed = '<rss><channel><item><title>Kites</title><link>https://a.example/1</link><description>Long words about kites.</description><enclosure url="https://a.example/1.jpg" type="image/jpeg"/></item></channel></rss>';
  assert.match(shelf('dezeen').terms, /link only/);
  assert.deepEqual([read('dezeen', feed)[0].text, read('dezeen', feed)[0].image], [undefined, undefined]);
  assert.equal(read('global-voices', feed)[0].text, 'Long words about kites.');
  assert.equal(read('global-voices', feed)[0].image, 'https://a.example/1.jpg');
});

test('arXiv: accents as the authors write them, and the summary without its preamble', () => {
  const [a] = read('arxiv-math-ho', "<rss><channel><item><title>Knots of Erd\\H{o}s</title><link>https://arxiv.org/abs/1</link><dc:creator>Lu\\'is Invented, Bo</dc:creator><description>arXiv:1 Announce Type: new Abstract: We tie them.</description></item></channel></rss>");
  assert.deepEqual([a.title, a.author, a.text], ['Knots of Erd\u0151s', 'Lu\u00eds Invented, Bo', 'We tie them.']);
});

test('what is marked as explicit, for adults, removed or private is left out', () => {
  assert.deepEqual(titles(read('apple-top-books', { feed: { results: [{ id: 1, name: 'The Quiet Ferry', artistName: 'Ada Example', url: 'https://books.example/1' }, { id: 2, name: 'Loud', url: 'https://books.example/2', contentAdvisoryRating: 'Explict' }] } })), ['The Quiet Ferry']);
  const lemmy = (name, more) => ({ post: { ap_id: `https://l.example/${name}`, name, published: '2026-12-22T00:00:00Z', ...more }, creator: { name: 'cleo' } });
  assert.deepEqual(titles(read('lemmy-programming', { posts: [lemmy('kept'), lemmy('a', { nsfw: true }), lemmy('b', { removed: true }), lemmy('c', { deleted: true })] })), ['kept']);
});

test('nonsense inside an answer costs one item, a broken answer is an error for the keeper', () => {
  assert.deepEqual(titles(read('bluesky-astronomy', { feed: [{}, { post: null }, post('kept')] })), ['kept']);
  assert.deepEqual(read('hn-show', { hits: [{ objectID: '1' }, { title: 'No page', objectID: '3', url: 'javascript:alert(1)' }] }), []);
  assert.throws(() => read('hn-show', '<html>busy</html>'));
  assert.deepEqual(read('hn-show', {}), []);
});

test('the same thing twice counts once, a very long name is shortened, and one shelf gives at most sixty', () => {
  const hits = Array.from({ length: 90 }, (_, i) => ({ objectID: String(i % 80), title: `Page ${i}`, url: `https://p.example/${i}`, author: 'ada' }));
  assert.equal(read('hn-front-page', { hits }).length, 60);
  const long = read('dezeen', `<rss><item><title>A</title><link>https://a.example/1</link><guid isPermaLink="false">${'x'.repeat(900)}1</guid></item><item><title>B</title><link>https://a.example/2</link><guid isPermaLink="false">${'x'.repeat(900)}2</guid></item></rss>`);
  assert.equal(long.length, 2);
  assert.ok(long.every((i) => i.id.length <= 150) && long[0].id !== long[1].id);
});

test('shelves that hold only words or numbers are not asked for', () => {
  assert.deepEqual(shelves.filter((s) => !readShelf.knows(s)).map((s) => s.id), ['bluesky-trending', 'hn-firebase-show', 'mastodon-social-tags']);
});
