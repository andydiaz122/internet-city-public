// Posts, profiles and pictures, without the internet: tests/feeds/networks.mjs answers in the place of the real networks.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { plainText } from '../server/feeds/html.mjs';
import { createFeeds } from '../server/feeds/index.mjs';
import { makePost } from '../server/feeds/shape.mjs';
import { readPost, timeOf } from '../server/feeds/x.mjs';
import { fetchJson, safeFetch } from '../server/fetch.mjs';
import { createImages } from '../server/images.mjs';
import { pictureKind } from '../server/pictureKind.mjs';
import { PolicyError, checkUrl } from '../server/urlPolicy.mjs';
import { TIMELINE } from '../src/web/timeline.js';
import { Answer, NOON, PAID, SKY, X, facet, label, oembed, paidPerson, paidPosts, pretendNetworks, refused, skyPerson, skyPost, toot, tooter } from './feeds/networks.mjs';
import { PICTURES, bytes, le, png } from './feeds/pictures.mjs';

const folder = (t) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-test-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; };
const NEW_ID = '2135147978532737435'; // its number says 21 December 2026
const everyLinkStands = ({ text, links }) => links.every((l) => l.at === undefined || text.startsWith(l.text, l.at));

test('X: the words of a post, its links followed to where they really lead, and nothing X does not say', async (t) => {
  const words = 'Walk with me &amp; bring a map \u{1F9ED}<br><br>Route: <a href="https://t.co/AAA">https://t.co/AAA</a> says <a href="https://twitter.com/otto?ref_src=twsrc%5Etfw">@otto</a> <a href="https://t.co/PIC">pic.twitter.com/PIC</a>';
  const { feeds, asked, places } = await pretendNetworks(t, { [X]: oembed({ words, id: NEW_ID, day: 'December 21, 2026' }), 't.co/AAA': new Answer(301, '', { location: 'https://walks.example.org/canal?day=7' }) });
  const post = await feeds.post(`https://twitter.com/somebody/status/${NEW_ID}?s=20`);
  const text = 'Walk with me & bring a map \u{1F9ED}\n\nRoute: walks.example.org/canal?day=7 says @otto pic.twitter.com/PIC';
  assert.deepEqual(post, {
    id: NEW_ID, source: 'x', url: `https://x.com/sample_person/status/${NEW_ID}`, author: { name: 'Sample Person', handle: 'sample_person', url: 'https://x.com/sample_person', avatar: null },
    text, time: post.time, counts: {}, links: [{ url: 'https://walks.example.org/canal?day=7', text: 'walks.example.org/canal?day=7', at: text.indexOf('walks.') }], images: [],
    embed: { url: `https://platform.twitter.com/embed/Tweet.html?id=${NEW_ID}&theme=light&dnt=true&hideThread=true`, width: 550 }, lang: 'en',
  });
  assert.match(post.time, /^2026-12-21T\d\d:\d\d:\d\d\.\d{3}Z$/, 'the time of day comes out of the number of the post');
  assert.deepEqual(places(), [X, 't.co/AAA'], 'the site behind the link was never asked');
  assert.deepEqual(asked[0].query, { omit_script: '1', dnt: 'true', hide_thread: 'true', url: `https://x.com/somebody/status/${NEW_ID}` });
  post.text = 'changed by whoever got it';
  assert.equal((await feeds.post(`https://x.com/i/web/status/${NEW_ID}`)).text, text);
  assert.equal(asked.length, 2, 'the second time nobody was asked');
});

test('X: the number of a post says when it was made; before November 2010 only the day is known', async (t) => {
  const { feeds } = await pretendNetworks(t, { [X]: oembed({ words: 'sample words' }) });
  assert.equal((await feeds.post('x.com/jack/status/20')).time, '2006-03-21');
  assert.equal(timeOf('1541815603606036480', '2022-06-28'), '2022-06-28T16:07:40.105Z', 'the example in the Wikipedia article on such numbers');
  assert.equal(timeOf('1541815603606036480', '2022-06-27'), '2022-06-27', 'when X prints another day, X is right');
});

test('X: a t.co address that does not say where it leads stays as it is and is asked again soon', async (t) => {
  const { feeds, pages, pass } = await pretendNetworks(t, { [X]: oembed({ words: 'Look: <a href="http://t.co/BBB">http://t.co/BBB</a>' }), 't.co/BBB': new Answer(200, 'Careful, this link may be dangerous.') });
  const before = await feeds.post('https://x.com/a/status/20');
  assert.deepEqual([before.text, before.links], ['Look: http://t.co/BBB', [{ url: 'https://t.co/BBB', text: 'http://t.co/BBB', at: 6 }]]);
  pages['t.co/BBB'] = new Answer(302, '', { location: 'https://example.org/' });
  pass(6);
  const after = await feeds.post('https://x.com/a/status/20');
  assert.deepEqual([after.text, after.links], ['Look: example.org', [{ url: 'https://example.org/', text: 'example.org', at: 6 }]]);
});

test('X: an address from the time before t.co is a link too, though X gives it as bare words', async (t) => {
  const words = 'http://photos.example.org/135 - A boat! See <a href="https://t.co/AAA">https://t.co/AAA</a>, <a href="https://t.co/CCC">https://t.co/CCC</a> or http://10.0.0.1/x (http://photos.example.org/9).';
  const { feeds } = await pretendNetworks(t, { [X]: oembed({ words }), 't.co/AAA': new Answer(301, '', { location: 'https://a.example.de/?u=https://b.example.org/' }), 't.co/CCC': new Answer(301, '', { location: 'http://192.168.1.1/admin' }) });
  const post = await feeds.post('https://x.com/a/status/20');
  assert.ok(everyLinkStands(post));
  assert.deepEqual(post.links.map((l) => [l.url, l.text]), [['http://photos.example.org/135', 'http://photos.example.org/135'], ['https://a.example.de/?u=https://b.example.org/', 'a.example.de/?u=https://b.examp\u2026'], ['http://photos.example.org/9', 'http://photos.example.org/9']], 'in the order of reading');
});

test('X: a link into a private network is not passed on', async (t) => {
  const { feeds } = await pretendNetworks(t, { [X]: oembed({ words: 'Look: <a href="https://t.co/CCC">https://t.co/CCC</a>' }), 't.co/CCC': new Answer(301, '', { location: 'http://192.168.1.1/admin' }) });
  const { text, links } = await feeds.post('https://x.com/a/status/20');
  assert.deepEqual([text, links], ['Look: https://t.co/CCC', []]);
});

test('without a network every source says so, and not that it has nothing', async () => {
  const words = 'This computer does not seem to be connected to the internet.', policy = { checkUrl, async resolvePublic() { throw new PolicyError('offline', words); } };
  const feeds = createFeeds({ safeFetch, fetchJson, policy, cacheDir: null, now: () => NOON, log: (text) => assert.fail(text), env: {} });
  for (const work of [feeds.post('https://x.com/a/status/20'), feeds.feed('hackernews'), feeds.feed('bluesky'), feeds.feed('mastodon'), feeds.profile('github:somebody')]) await refused(work, 503, 'offline', /not seem to be connected/);
});

test('X: what is missing, protected or too much is said in words and not asked for again at every step', async (t) => {
  for (const [answer, status, code, words, minutes] of [[404, 404, 'not_found', /no such post/, 11], [403, 403, 'private', /author .* does not show/, 11], [429, 503, 'busy', /few minutes/, 6], [500, 502, 'unavailable', /trouble/, 1]]) {
    const { feeds, asked, pass } = await pretendNetworks(t, { [X]: new Answer(answer, 'not JSON') });
    await refused(feeds.post('https://x.com/a/status/20'), status, code, words);
    await refused(feeds.post('https://x.com/a/status/20'), status, code, words);
    assert.equal(asked.length, 1);
    pass(minutes);
    await refused(feeds.post('https://x.com/a/status/20'), status, code);
    assert.equal(asked.length, 2);
  }
});

test('X: a long post of which X gives only the beginning is marked, one that merely ends with dots is not', async (t) => {
  const { feeds, pages } = await pretendNetworks(t, { [X]: oembed({ words: `${'word '.repeat(55)}and\u2026`, id: NEW_ID, day: 'December 21, 2026' }) });
  assert.equal((await feeds.post(`https://x.com/a/status/${NEW_ID}`)).cut, true);
  pages[X] = oembed({ words: 'And then\u2026', id: NEW_ID, day: 'December 21, 2026' });
  assert.equal('cut' in await feeds.post(`https://x.com/b/status/${BigInt(NEW_ID) + 1n}`), false);
});

test('X: without a key a profile is a name, an address and a reason, and nobody is asked', async (t) => {
  const { feeds, asked } = await pretendNetworks(t, {});
  assert.deepEqual(await feeds.profile('x:@jack'), {
    id: 'x:jack', source: 'x', name: '@jack', handle: 'jack', url: 'https://x.com/jack', avatar: null, banner: null, bio: '', counts: {}, links: [], posts: [], note: 'X shows profiles only on its own pages.',
  });
  await refused(feeds.profile('x:not/a/name'), 400, 'not_a_name');
  assert.equal(asked.length, 0);
});

test('X with a key: a profile and its latest posts, asked for once in 15 minutes', async (t) => {
  const cacheDir = folder(t), key = 'SAMPLE-KEY-123';
  const { feeds, asked, logged, pass } = await pretendNetworks(t, { [PAID.person]: paidPerson(), [PAID.posts]: paidPosts() }, { env: { X_BEARER_TOKEN: ` ${key}\n` }, cacheDir });
  const person = await feeds.profile('x:Sample_Person'.toLowerCase());
  assert.deepEqual([person.name, person.handle, person.bio, person.avatar, person.counts], ['Sample Person', 'sample_person', 'Canals & maps canal.example.org', 'https://pbs.twimg.com/profile_images/1/face_400x400.jpg', { followers: 1200, following: 34, posts: 567 }]);
  assert.deepEqual(person.links, [{ url: 'https://canal.example.org/', text: 'canal.example.org', at: 14 }, { url: 'https://maps.example.org/', text: 'maps.example.org' }]);
  const [post, ...others] = person.posts;
  assert.ok(others.length === 0 && /possibly_sensitive/.test(asked[1].query['tweet.fields']), 'what X marks as sensitive is asked about and left out');
  assert.deepEqual([post.text, post.links, post.counts], ['New walk walks.example.org/7 & a view', [{ url: 'https://walks.example.org/7', text: 'walks.example.org/7', at: 9 }], { likes: 3, reposts: 1, replies: 2 }]);
  assert.deepEqual(post.images, [{ url: 'https://pbs.twimg.com/media/1.jpg', alt: 'A lock between two canals', width: 1200, height: 800 }]);
  assert.ok(asked.length === 2 && asked.every((a) => a.headers.authorization === `Bearer ${key}`));
  assert.equal(asked[1].query.max_results, '5');
  pass(14); await feeds.profile('x:sample_person'); assert.equal(asked.length, 2);
  pass(2); await feeds.profile('x:sample_person'); assert.equal(asked.length, 4);
  const written = fs.readdirSync(cacheDir).map((name) => fs.readFileSync(path.join(cacheDir, name), 'utf8')).join('');
  assert.ok(written.includes('sample_person') && !written.includes(key) && !logged.join('').includes(key), 'the key is written down nowhere');
});

test('X with a key that is refused: the house still stands, with the reason, and the refusal is not paid for twice', async (t) => {
  for (const [answer, words] of [[new Answer(401, '{}'), /did not accept the key/], [new Answer(403, '{}'), /does not allow/], [new Answer(429, '{}'), /not answering any more/], [new Answer(302, '', { location: 'https://elsewhere.example.org/' }), /cannot read/]]) {
    const { feeds, places, pass } = await pretendNetworks(t, { [PAID.person]: answer, 'elsewhere.example.org/': paidPerson() }, { env: { X_BEARER_TOKEN: 'SAMPLE' } });
    const person = await feeds.profile('x:sample_person');
    assert.deepEqual([person.handle, person.posts], ['sample_person', []]);
    assert.match(person.note, words);
    pass(14); await feeds.profile('x:sample_person');
    assert.deepEqual(places(), [PAID.person], 'one question, and the key travelled nowhere else');
  }
});

test('X with a key: nobody of that name, a closed account, posts that do not come', async (t) => {
  const { feeds, pages } = await pretendNetworks(t, { [PAID.person]: { errors: [{ title: 'Not Found Error', type: 'https://api.x.com/2/problems/resource-not-found' }] } }, { env: { X_BEARER_TOKEN: 'SAMPLE' } });
  await refused(feeds.profile('x:sample_person'), 404, 'not_found', /Nobody on X/);
  const closed = await pretendNetworks(t, { [PAID.person]: paidPerson({ protected: true }) }, { env: { X_BEARER_TOKEN: 'SAMPLE' } });
  assert.match((await closed.feeds.profile('x:sample_person')).note, /let in/);
  assert.equal(closed.asked.length, 1);
  const half = await pretendNetworks(t, { ...pages, [PAID.person]: paidPerson(), [PAID.posts]: new Answer(503, '{}') }, { env: { X_BEARER_TOKEN: 'SAMPLE' } });
  const person = await half.feeds.profile('x:sample_person');
  assert.deepEqual([person.name, person.posts.length], ['Sample Person', 0]);
  assert.match(person.note, /latest posts are missing/);
});

test('Bluesky: links are placed by bytes, so an emoji before them does no harm', async (t) => {
  const text = 'Gr\u00fc\u00dfe \u{1F468}\u200D\u{1F469}\u200D\u{1F467} from maps.example.org today', broken = { index: { byteStart: 5, byteEnd: 9999 }, features: [{ $type: 'app.bsky.richtext.facet#link', uri: 'https://wrong.example.org' }] };
  const tag = { index: { byteStart: 0, byteEnd: 3 }, features: [{ $type: 'app.bsky.richtext.facet#tag', tag: 'x' }] }, script = facet(text, 'today', 'javascript:alert(1)');
  const { feeds } = await pretendNetworks(t, { [`${SKY}feed.getPostThread`]: { thread: { post: skyPost('3abc', text, { record: { facets: [broken, tag, script, null, facet(text, 'maps.example.org', 'https://maps.example.org/canal')].filter(Boolean) } }) } } });
  const post = await feeds.post('https://bsky.app/profile/mira.example.com/post/3abc');
  assert.equal(post.text, text);
  assert.deepEqual(post.links, [{ url: 'https://maps.example.org/canal', text: 'maps.example.org', at: text.indexOf('maps.') }]);
  assert.deepEqual([post.url, post.counts, post.time, post.lang], ['https://bsky.app/profile/mira.example.com/post/3abc', { likes: 30, reposts: 20, replies: 1 }, '2026-12-22T10:00:00.000Z', 'en']);
});

test('Bluesky: marked posts and people who ask not to be shown stay away from the street', async (t) => {
  const quiet = skyPerson('quiet', { labels: [label('!no-unauthenticated', { src: 'did:plc:quiet' })] });
  const feed = [
    skyPost('ok', 'stays'), skyPost('a', 'away', { labels: [label('porn')] }), skyPost('b', 'away', { labels: [label('graphic-media')] }), skyPost('c', 'away', { labels: [label('!hide')] }), skyPost('d', 'away', { labels: [label('!something-new')] }),
    skyPost('e', 'away', { by: quiet }), skyPost('f', 'away', { by: skyPerson('adult', { labels: [label('sexual')] }) }), skyPost('g', 'away', { labels: [label('rude', { src: 'did:plc:ar7c4by46qjdydhdevvrndac' })] }),
    skyPost('h', 'stays: taken back', { labels: [label('porn', { neg: true })] }), skyPost('i', 'stays: over', { labels: [label('nudity', { exp: '2026-12-22T00:00:00.000Z' })] }), skyPost('j', 'stays: only an opinion', { labels: [label('likes-cats')] }),
    skyPost('k', 'away', { record: { reply: { parent: {}, root: {} } } }),
  ].map((post) => ({ post }));
  feed.push({ post: skyPost('l', 'away'), reason: { $type: 'app.bsky.feed.defs#reasonRepost' } }, {}, null);
  const { feeds, pages } = await pretendNetworks(t, { [`${SKY}feed.getFeed`]: { feed }, [`${SKY}feed.getPostThread`]: { thread: { post: feed[5].post } }, [`${SKY}actor.getProfile`]: quiet });
  assert.deepEqual((await feeds.feed('bluesky')).posts.map((p) => p.text), ['stays', 'stays: taken back', 'stays: over', 'stays: only an opinion']);
  assert.equal((await feeds.feed('bluesky', { limit: '2' })).posts.length, 2);
  await refused(feeds.post('https://bsky.app/profile/quiet.example.com/post/3a'), 403, 'signed_in', /signed in/);
  await refused(feeds.profile('bluesky:quiet.example.com'), 403, 'signed_in', /signed in/);
  pages[`${SKY}feed.getPostThread`] = { thread: { post: feed[1].post } };
  await refused(feeds.post('https://bsky.app/profile/mira.example.com/post/3b'), 403, 'marked', /not for everybody/);
});

test('Bluesky: pictures, films, pages and quoted posts, and none of what is not to be shown', async (t) => {
  const picture = (more) => ({ thumb: 'https://cdn.bsky.app/t.jpg', fullsize: 'https://cdn.bsky.app/f.jpg', alt: 'Two swans', aspectRatio: { width: 4, height: 3 }, ...more });
  const quoted = (by, more = {}) => ({ $type: 'app.bsky.embed.record#viewRecord', uri: `at://${by.did}/app.bsky.feed.post/q`, author: by, value: { $type: 'app.bsky.feed.post', text: 'the quoted words', createdAt: '2026-12-01T00:00:00Z' }, labels: [], embeds: [], ...more });
  const embeds = {
    a: { $type: 'app.bsky.embed.images#view', images: [picture(), picture({ fullsize: 'file:///etc/passwd', thumb: '' })] },
    b: { $type: 'app.bsky.embed.video#view', thumbnail: 'https://video.bsky.app/t.jpg', alt: 'Rain', aspectRatio: { width: 9, height: 16 } },
    c: { $type: 'app.bsky.embed.external#view', external: { uri: 'https://journal.example.org/bridges', title: 'Why bridges hum', description: 'Seven bridges', thumb: 'https://cdn.bsky.app/c.jpg' } },
    d: { $type: 'app.bsky.embed.external#view', external: { uri: 'https://static.example.org/cat.gif?ww=300&hh=200', title: 'cat', description: 'A cat falls off a chair', thumb: 'https://cdn.bsky.app/cat.jpg' } },
    e: { $type: 'app.bsky.embed.record#view', record: quoted(skyPerson('otto')) },
    f: { $type: 'app.bsky.embed.recordWithMedia#view', media: { $type: 'app.bsky.embed.images#view', images: [picture()] }, record: { record: quoted(skyPerson('quiet', { labels: [label('!no-unauthenticated')] })) } },
    g: { $type: 'app.bsky.embed.record#view', record: { $type: 'app.bsky.embed.record#viewNotFound', uri: 'at://x', notFound: true } },
    h: { $type: 'app.bsky.embed.somethingNew#view' },
    i: { $type: 'app.bsky.embed.external#view', external: { uri: 'javascript:alert(1)', title: 'Look', description: '', thumb: 'http://127.0.0.1/a.png' } },
    j: { $type: 'app.bsky.embed.external#view', external: { uri: 'https://journal.example.org/', title: '', description: '', thumb: 'http://127.0.0.1/a.png' } },
    k: { $type: 'app.bsky.embed.record#view', record: quoted(skyPerson('otto'), { embeds: [{ $type: 'app.bsky.embed.recordWithMedia#view', media: { $type: 'app.bsky.embed.video#view' }, record: { record: quoted(skyPerson('mira')) } }] }) },
  };
  const { feeds } = await pretendNetworks(t, { [`${SKY}feed.getFeed`]: { feed: Object.entries(embeds).map(([key, embed]) => ({ post: skyPost(key, `post ${key}`, { embed }) })) } });
  const { a, b, c, d, e, f, g, h, i, j, k } = Object.fromEntries((await feeds.feed('bluesky')).posts.map((p) => [p.text.at(-1), p]));
  assert.deepEqual(a.images, [{ url: 'https://cdn.bsky.app/f.jpg', alt: 'Two swans', width: 4, height: 3 }]);
  assert.deepEqual(b.images, [{ url: 'https://video.bsky.app/t.jpg', alt: 'Rain', width: 9, height: 16, film: true }]);
  assert.deepEqual([c.card, c.links], [{ url: 'https://journal.example.org/bridges', title: 'Why bridges hum', description: 'Seven bridges', image: 'https://cdn.bsky.app/c.jpg' }, [{ url: 'https://journal.example.org/bridges', text: 'Why bridges hum' }]]);
  assert.deepEqual(d.images, [{ url: 'https://cdn.bsky.app/cat.jpg', alt: 'A cat falls off a chair', width: 300, height: 200, film: true }], 'of a moving picture hangs the light still');
  assert.deepEqual([e.quote.text, e.quote.author.handle, e.quote.url], ['the quoted words', 'otto.example.com', 'https://bsky.app/profile/otto.example.com/post/q']);
  assert.ok(f.images.length === 1 && f.quote === undefined && /not shown here/.test(f.note) && !/quiet|quoted words/.test(JSON.stringify(f)));
  assert.deepEqual([k.quote.text, k.quote.quote, k.quote.note], ['the quoted words', undefined, 'A film belongs to this post. It plays on Bluesky. It quotes a post that is not shown here.'], 'what a quoted post carries is named where it cannot be shown');
  assert.match(g.note, /deleted/);
  assert.match(h.note, /only Bluesky itself/);
  assert.deepEqual([i.card, i.links, j.card], [undefined, [], { url: 'https://journal.example.org/', title: 'journal.example.org', description: '', image: null }], 'only addresses the city may open');
});

test('Bluesky: a person, with their own posts only', async (t) => {
  const person = { ...skyPerson('mira'), banner: 'https://cdn.bsky.app/b.jpg', description: 'Maps at maps.example.org.', followersCount: 10, followsCount: 20, postsCount: 30 };
  const { feeds, asked } = await pretendNetworks(t, { [`${SKY}actor.getProfile`]: (url) => (url.searchParams.get('actor') === 'mira.bsky.social' ? person : new Answer(400, { error: 'InvalidRequest', message: 'Profile not found' })), [`${SKY}feed.getAuthorFeed`]: { feed: [{ post: skyPost('1', 'mine') }, { post: skyPost('2', 'not mine', { by: skyPerson('otto') }) }] } });
  const found = await feeds.profile('bluesky:@mira');
  assert.deepEqual([found.name, found.handle, found.counts, found.banner], ['mira Sample', 'mira.example.com', { followers: 10, following: 20, posts: 30 }, 'https://cdn.bsky.app/b.jpg']);
  assert.deepEqual(found.links, [{ url: 'https://maps.example.org/', text: 'maps.example.org', at: 8 }]);
  assert.deepEqual(found.posts.map((p) => p.text), ['mine']);
  assert.deepEqual((await feeds.feed('bluesky', { of: 'mira' })).posts.map((p) => p.text), ['mine']);
  assert.equal(asked.length, 2, 'the same person was not asked about twice');
  await refused(feeds.profile('bluesky:nobody'), 404, 'not_found', /@nobody\.bsky\.social/);
  await refused(feeds.profile('bluesky:a..b'), 400, 'not_a_name');
});

test('Hacker News: the front page in its order, without what has been taken down', async (t) => {
  const HN = 'hacker-news.firebaseio.com/v0/', items = {
    1: { by: 'sample', descendants: 12, id: 1, score: 99, time: 1_766_000_000, title: 'A story &amp; more', type: 'story', url: 'https://www.example.org/a/b?c=1' },
    2: null, 3: { id: 3, deleted: true, type: 'story', time: 1 }, 4: { by: 'x', id: 4, dead: true, type: 'story', title: 'Buy', time: 1 },
    5: { by: 'asker', descendants: 0, id: 5, score: 1, time: 1_766_000_000, title: 'Ask HN: Paper?', type: 'story', text: 'First.<p>See <a href="https:&#x2F;&#x2F;example.org&#x2F;long" rel="nofollow">https:&#x2F;&#x2F;example.org&#x2F;long</a><p><pre><code>  a  b\n</code></pre>' },
    6: { by: 'firm', id: 6, score: 1, time: 1_766_000_000, title: 'Work here', type: 'job' }, 9: { by: 'answerer', id: 9, parent: 1, text: 'I <i>agree</i>', time: 1_766_000_000, type: 'comment' },
  };
  const { feeds, asked } = await pretendNetworks(t, { [`${HN}topstories.json`]: [5, 1, 2, 3, 4, 6, 7], ...Object.fromEntries(Object.entries(items).map(([id, item]) => [`${HN}item/${id}.json`, item])), [`${HN}item/7.json`]: new Answer(500) });
  const { posts: [ask, story, job, ...rest] } = await feeds.feed('hackernews');
  assert.deepEqual([story.id, story.text, story.title, story.counts, story.links], ['1', 'A story & more', 'A story & more', { points: 99, replies: 12 }, [{ url: 'https://www.example.org/a/b?c=1', text: 'example.org' }]]);
  assert.deepEqual([ask.text, ask.title, everyLinkStands(ask), ask.links[0].url], ['Ask HN: Paper?\n\nFirst.\n\nSee https://example.org/long\n\n  a  b', 'Ask HN: Paper?', true, 'https://example.org/long']);
  assert.deepEqual([job.author.handle, job.counts, job.author.avatar, rest], ['firm', { points: 1 }, null, []]);
  const before = asked.length;
  assert.equal((await feeds.post('https://news.ycombinator.com/item?id=1')).id, '1');
  assert.equal(asked.length, before, 'the story was known from the front page');
  await refused(feeds.post('https://news.ycombinator.com/item?id=2'), 404, 'not_found');
  const answer = await feeds.post('https://news.ycombinator.com/item?id=9');
  assert.deepEqual([answer.text, answer.counts], ['I agree', {}]);
  assert.match(answer.note, /answer in a conversation/);
});

test('Hacker News: at most six stories are asked for at the same time', async (t) => {
  const ids = Array.from({ length: 30 }, (_, i) => i + 1), HN = 'hacker-news.firebaseio.com/v0/';
  const slowly = (id) => async () => { await new Promise((ok) => setTimeout(ok, 15)); return { by: 'sample', id, title: `Story ${id}`, type: 'story', time: 1_766_000_000 }; };
  const { feeds, crowd } = await pretendNetworks(t, { [`${HN}topstories.json`]: ids, ...Object.fromEntries(ids.map((id) => [`${HN}item/${id}.json`, slowly(id)])) });
  assert.deepEqual((await feeds.feed('hackernews', { limit: 30 })).posts.map((p) => p.id), ids.map(String));
  assert.ok(crowd.most > 1 && crowd.most <= 6, `${crowd.most} at once`);
});

test('Hacker News: when nothing at all comes, that is said', async (t) => {
  const { feeds } = await pretendNetworks(t, { 'hacker-news.firebaseio.com/v0/topstories.json': [1, 2], 'hacker-news.firebaseio.com/v0/item/1.json': new Answer(500), 'hacker-news.firebaseio.com/v0/item/2.json': new Answer(500) });
  await refused(feeds.feed('hackernews'), 502, 'unavailable', /Hacker News/);
});

test('Mastodon: HTML becomes words, sensitive posts stay away', async (t) => {
  const html = '<p>Look &lt;here&gt; <a href="https://example.org/a-very/long/way" rel="nofollow noopener"><span class="invisible">https://</span><span class="ellipsis">example.org/a-very/lo</span><span class="invisible">ng/way</span></a></p><p>by <span class="h-card"><a href="https://mastodon.social/@mira" class="u-url mention">@<span>mira</span></a></span><br>on <a href="https://mastodon.social/tags/x" class="mention hashtag" rel="tag">#<span>maps</span></a></p><script>alert(1)</script>';
  const media = [{ type: 'image', url: 'https://files.example.org/big.png', preview_url: 'https://files.example.org/small.png', description: 'A map', meta: { original: { width: 6000, height: 4000 }, small: { width: 600, height: 400 } } }, { type: 'gifv', url: 'https://files.example.org/f.mp4', preview_url: 'https://files.example.org/f.png', meta: { small: { width: 400, height: 300 } } }, { type: 'audio', url: 'https://files.example.org/a.mp3' }];
  const { feeds } = await pretendNetworks(t, { 'mastodon.social/api/v1/trends/statuses': [
    toot(1, html, { by: tooter('otto@small.example.org', { display_name: 'Otto :blobcat: Beispiel', emojis: [{ shortcode: 'blobcat' }], avatar_static: 'https://files.example.org/avatars/original/missing.png' }), media_attachments: media, poll: { options: [] } }),
    toot(2, '<p>away</p>', { sensitive: true }), toot(3, '<p>away</p>', { spoiler_text: 'food' }), toot(4, '<p>away</p>', { visibility: 'unlisted' }), toot(5, '', { reblog: toot(6, '<p>away</p>') }), toot(7, '<p>away</p>', { by: tooter('mira', { limited: true }) }),
    toot(10, '<p>away</p>', { by: tooter('ada', { noindex: true }) }), toot(11, '<p>away</p>', { by: tooter('bo', { discoverable: false }) }), toot(12, '<p>away</p>', { by: tooter('cleo', { indexable: false }) }),
    toot(8, '<p class="quote-inline">RE: <a href="https://a.example.org/1">https://a.example.org/1</a></p><p>Yes.</p>', { quote: { state: 'accepted', quoted_status: toot(9, '<p>the quoted words</p>', { quote: { state: 'accepted', quoted_status_id: '7' } }) } }), null,
  ] });
  const { posts: [post, quoting, ...rest] } = await feeds.feed('mastodon');
  const text = 'Look <here> example.org/a-very/lo\u2026\n\nby @mira\non #maps';
  assert.deepEqual([post.text, post.links, rest], [text, [{ url: 'https://example.org/a-very/long/way', text: 'example.org/a-very/lo\u2026', at: 12 }], []]);
  assert.deepEqual([post.author.name, post.author.handle, post.author.avatar, post.counts], ['Otto Beispiel', 'otto@small.example.org', null, { likes: 3, reposts: 2, replies: 1 }]);
  assert.deepEqual(post.images, [{ url: 'https://files.example.org/small.png', alt: 'A map', width: 600, height: 400 }, { url: 'https://files.example.org/f.png', alt: '', width: 400, height: 300, film: true }]);
  assert.match(post.note, /recording.*vote/);
  assert.deepEqual([quoting.text, quoting.note, quoting.quote.text, quoting.quote.note], ['Yes.', undefined, 'the quoted words', 'It quotes a post that is not shown here.']);
});

test('Mastodon: a person is asked for at home, and at the largest server when home stays silent', async (t) => {
  const { feeds, places } = await pretendNetworks(t, {
    'home.example.org/api/v1/accounts/lookup': (url) => (url.searchParams.get('acct') === 'otto' ? tooter('otto', { note: '<p>Maps. <a href="https://otto.example.org/">otto.example.org</a></p>', fields: [{ name: 'Shop', value: '<a href="https://shop.example.org/">shop.example.org</a>' }] }) : new Answer(404, '{}')),
    'home.example.org/api/v1/accounts/7/statuses': [toot(1, '<p>mine</p>'), toot(2, '<p>away</p>', { sensitive: true })],
    'shy.example.org/api/v1/accounts/lookup': new Answer(401, '{}'), 'mastodon.social/api/v1/accounts/lookup': (url) => (url.searchParams.get('acct') === 'ada@shy.example.org' ? tooter('ada@shy.example.org') : new Answer(404, '{}')), 'mastodon.social/api/v1/accounts/7/statuses': [],
    'home.example.org/api/v1/statuses/12345678': toot(12345678, '<p>one post</p>'), 'home.example.org/api/v1/statuses/22345678': toot(22345678, '<p>away</p>', { spoiler_text: 'food' }), 'home.example.org/api/v1/statuses/32345678': toot(32345678, '<p>away</p>', { visibility: 'private' }),
  });
  const otto = await feeds.profile('mastodon:@otto@home.example.org');
  assert.deepEqual([otto.handle, otto.bio, otto.banner, otto.posts.map((p) => p.text)], ['otto@home.example.org', 'Maps. otto.example.org', null, ['mine']]);
  assert.deepEqual(otto.links, [{ url: 'https://otto.example.org/', text: 'otto.example.org', at: 6 }, { url: 'https://shop.example.org/', text: 'shop.example.org' }]);
  assert.equal((await feeds.profile('mastodon:ada@shy.example.org')).name, 'ada Sample');
  assert.deepEqual(places().slice(2), ['shy.example.org/api/v1/accounts/lookup', 'mastodon.social/api/v1/accounts/lookup', 'mastodon.social/api/v1/accounts/7/statuses']);
  await refused(feeds.profile('mastodon:nobody@home.example.org'), 404, 'not_found', /@nobody@home\.example\.org/);
  await refused(feeds.profile('mastodon:otto'), 400, 'not_a_name');
  assert.equal((await feeds.post('https://home.example.org/@otto/12345678')).text, 'one post');
  await refused(feeds.post('https://home.example.org/@otto/22345678'), 403, 'marked', /sensitive/);
  await refused(feeds.post('https://home.example.org/@otto/32345678'), 403, 'private');
});

test('Mastodon: the address of a boost leads to the boosted post, and that one has to be fit for the street', async (t) => {
  const boost = (id, more) => ({ [`home.example.org/api/v1/statuses/${id}`]: toot(id, '', { reblog: toot(id + 1, '<p>the boosted words</p>', { by: tooter('mira@far.example.org'), ...more }) }) });
  const { feeds } = await pretendNetworks(t, {
    ...boost(11111110), ...boost(22222220, { sensitive: true }), ...boost(33333330, { spoiler_text: 'food' }), ...boost(44444440, { visibility: 'private' }), ...boost(55555550, { by: tooter('mira@far.example.org', { limited: true }) }),
    'home.example.org/api/v1/statuses/66666660': toot(66666660, '<p>away</p>', { by: tooter('otto', { suspended: true }) }),
  });
  const { text, author } = await feeds.post('https://home.example.org/@otto/11111110');
  assert.deepEqual([text, author.handle], ['the boosted words', 'mira@far.example.org']);
  for (const [id, code, words] of [[22222220, 'marked', /sensitive/], [33333330, 'marked', /sensitive/], [44444440, 'private', /everybody/], [55555550, 'marked', /hidden/], [66666660, 'marked', /hidden/]]) await refused(feeds.post(`https://home.example.org/@otto/${id}`), 403, code, words);
});

test('GitHub: a person and what they made, and patience when the questions are used up', async (t) => {
  const repo = (name, more) => ({ id: name.length, name, html_url: `https://github.com/sample/${name}`, description: 'Draws maps', pushed_at: '2026-12-01T00:00:00Z', stargazers_count: 5, forks_count: 1, fork: false, private: false, ...more });
  const { feeds, asked, pass } = await pretendNetworks(t, { 'api.github.com/users/sample': { id: 1, login: 'sample', name: 'Sample Person', html_url: 'https://github.com/sample', avatar_url: 'https://avatars.githubusercontent.com/u/1', bio: null, blog: 'maps.example.org', followers: 1, following: 2, public_repos: 3 }, 'api.github.com/users/sample/repos': [repo('maps'), repo('copied', { fork: true }), repo('plain', { description: null })], 'api.github.com/users/busy': new Answer(403, { message: 'API rate limit exceeded' }), 'api.github.com/users/odd': { id: 2, login: 'odd' }, 'api.github.com/users/odd/repos': { message: 'changed' } });
  const person = await feeds.profile('github:sample');
  assert.deepEqual([person.counts, person.links, person.bio], [{ followers: 1, following: 2, posts: 3 }, [{ url: 'https://maps.example.org/', text: 'maps.example.org' }], '']);
  assert.deepEqual(person.posts.map((p) => [p.text, p.title, p.counts, p.links]), [['maps\nDraws maps', 'maps', { stars: 5, forks: 1 }, [{ url: 'https://github.com/sample/maps', text: 'maps', at: 0 }]], ['plain', 'plain', { stars: 5, forks: 1 }, [{ url: 'https://github.com/sample/plain', text: 'plain', at: 0 }]]]);
  pass(59); await feeds.profile('github:Sample'); assert.equal(asked.length, 2);
  await refused(feeds.profile('github:busy'), 503, 'busy', /60 questions an hour/);
  await refused(feeds.profile('github:nobody'), 404, 'not_found', /Nobody on GitHub/);
  await refused(feeds.profile('github:odd'), 502, 'unexpected');
  await refused(feeds.profile('github:--x'), 400, 'not_a_name');
});

test('questions that make no sense are answered without asking anybody', async (t) => {
  const { feeds, asked } = await pretendNetworks(t, {});
  await refused(feeds.feed('myspace'), 404, 'no_feed');
  await refused(feeds.feed('x'), 404, 'no_feed', /X does not give out/);
  await refused(feeds.feed('constructor'), 404, 'no_feed');
  for (const of of ['', 'jack', 'hackernews:pg', 'nonsense:a', 'constructor:a', undefined, 'x:'.padEnd(900, 'a')]) await refused(feeds.profile(of), 400, 'not_a_person');
  for (const url of ['https://example.com/', 'https://x.com/jack', 'https://x.com/jack/status/abc', 'https://evil-x.com/jack/status/20', 'https://x.com.example.org/jack/status/20', 'https://bsky.app/profile/bsky.app']) await refused(feeds.post(url), 400, 'not_a_post');
  for (const [url, code] of [['', 'not_an_address'], ['http://127.0.0.1/@a/123456', 'ip'], ['https://x.com@example.org/jack/status/20', 'credentials'], ['ftp://x.com/jack/status/20', 'scheme'], ['javascript://x.com/jack/status/20', 'scheme'], ['http://localhost/@a/123456', 'private']]) await refused(feeds.post(url), 400, code).catch((e) => { throw new Error(`${url}: ${e.message}`); });
  assert.equal(asked.length, 0);
});

test('X, Instagram, TikTok, Reddit and the like are never asked as if they were Mastodon servers', async (t) => {
  const { feeds, asked } = await pretendNetworks(t, {}), others = ['x.com', 'twitter.com', 'instagram.com', 'tiktok.com', 'reddit.com', 'threads.net', 'facebook.com', 'youtube.com', 'bsky.app', 'github.com'];
  for (const host of others.flatMap((h) => [h, `www.${h}`, h.toUpperCase()])) {
    for (const url of [`https://${host}/@a/1234567`, `https://${host}./@a/1234567`]) await feeds.post(url).then(() => assert.fail(url), (e) => assert.equal(e.status, 400, `${url}: ${e.message}`));
    await refused(feeds.profile(`mastodon:a@${host}`), 400, 'not_a_name', /not a Mastodon server/);
    await refused(feeds.feed('mastodon', { of: `a@${host}` }), 400, 'not_a_name');
  }
  assert.equal(asked.length, 0);
});

test('a network that changes its answers, or none at all, is reported in words and written down where it is our mistake', async (t) => {
  const { feeds, pages, logged, pass } = await pretendNetworks(t, { [X]: { html: 'nothing we know' }, [`${SKY}feed.getFeed`]: { feed: 'x' }, 'mastodon.social/api/v1/trends/statuses': { error: 'x' }, 'hacker-news.firebaseio.com/v0/topstories.json': 'null', [`${SKY}feed.getPostThread`]: { thread: { post: { author: {}, record: {}, uri: 7, embed: { $type: 9 } } } } });
  await refused(feeds.post('https://x.com/a/status/20'), 502, 'unexpected');
  for (const source of ['bluesky', 'mastodon', 'hackernews']) await refused(feeds.feed(source), 502, 'unexpected');
  assert.deepEqual(logged, []);
  await refused(feeds.post('https://bsky.app/profile/a.example.com/post/3a'), 502, 'unexpected');
  assert.equal(logged.length, 1);
  pages['mastodon.social/api/v1/trends/statuses'] = new Answer(200, '<html>');
  pass(1);
  await refused(feeds.feed('mastodon'), 502, 'unexpected');
});

test('words from outside stay words: no HTML survives, and no page can keep the reader busy', () => {
  assert.deepEqual(plainText('<p>a &lt;b&gt; <img src=x onerror="alert(1)"> c</p><p>d'), { text: 'a <b> c\n\nd', links: [] });
  assert.deepEqual(plainText('<a href="https://e.example/?a=1&amp;b=2">x > y</a>').links, [{ url: 'https://e.example/?a=1&b=2', text: 'x > y', at: 0 }]);
  assert.deepEqual(plainText('<ul><li>one</li><li>two</li></ul>after').text, '\u2022 one\n\u2022 two\n\nafter');
  assert.equal(plainText('2 < 3 and <3').text, '2 < 3 and <3');
  assert.ok(plainText('<p>word</p>'.repeat(50_000)).text.length < 26_000, 'it stops when there is more than any post has');
  const start = performance.now();
  for (const piece of ['<', '<a ', '<p>', '&', '&#', '<!--', '<span class="invisible">', '<a href="', "<b '", '<li>x', ' \n']) plainText(piece.repeat(200_000));
  assert.ok(performance.now() - start < 5000, `${Math.round(performance.now() - start)} ms for 11 hostile pages`);
  const links = Array.from({ length: 80_000 }, (_, i) => ({ url: `https://e.example/${i}`, text: `link ${i}` })), from = performance.now();
  assert.ok(makePost({ id: '1', source: 'mastodon', url: 'https://e.example/1', author: { name: 'A', handle: 'a' }, text: 'many', time: 0, links }).links.length <= 300);
  assert.ok(performance.now() - from < 500, `${Math.round(performance.now() - from)} ms for very many links`);
});

// Pictures ------------------------------------------------------------------------------------------------------------------
const ART = 'pictures.example.org';

test('a picture is known by its first bytes, whatever its sender calls it', async (t) => {
  const pages = Object.fromEntries(Object.entries(PICTURES).map(([type, body], i) => [`${ART}/${i}`, new Answer(200, body, { 'content-type': 'text/html' })]));
  const { images, asked } = await pretendNetworks(t, pages);
  for (const [i, [type, body]] of Object.entries(PICTURES).entries()) {
    assert.deepEqual(pictureKind(body), { type, width: 640, height: 360 });
    assert.deepEqual(await images.get(`https://${ART}/${i}`), { type, body });
    for (let cut = 0; cut < body.length; cut += 3) assert.doesNotThrow(() => pictureKind(body.subarray(0, cut)));
  }
  assert.match(asked[0].headers.accept, /^image\//);
  // Browsers make a GIF as large as its first frame, whatever its head says.
  const frame = bytes([0x2c], le(4, 2), le(0, 2), le(20_000, 2), le(9000, 2), [0, 2, 0, 0x3b]), remark = [0x21, 0xfe, 3, 97, 98, 99, 0];
  const liar = (colours) => bytes('GIF89a', le(1, 2), le(1, 2), [colours ? 0x81 : 0, 0, 0], Buffer.alloc(colours ? 12 : 0), remark, [0x21, 0xf9, 4, 0, 0, 0, 0, 0], frame);
  for (const colours of [false, true]) assert.deepEqual(pictureKind(liar(colours)), { type: 'image/gif', width: 20_004, height: 9000 });
  const half = bytes('RIFF', le(30, 4), 'WEBPVP8 ', Buffer.alloc(10), le(640 | 0x4000, 2), le(360, 2)), whole = bytes('RIFF', le(30, 4), 'WEBPVP8L', le(10, 4), [0x2f], le(639 | (359 << 14), 4), Buffer.alloc(8));
  assert.deepEqual([pictureKind(half), pictureKind(whole)], [{ type: 'image/webp', width: 640, height: 360 }, { type: 'image/webp', width: 640, height: 360 }]);
});

test('what is no picture, too large or not there is refused in words, and not asked for again at once', async (t) => {
  let clock = 0;
  const { images, asked, pass } = await pretendNetworks(t, {
    [`${ART}/svg`]: new Answer(200, '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', { 'content-type': 'image/png' }), [`${ART}/page`]: new Answer(200, '<!doctype html>'), [`${ART}/five`]: new Answer(200, Buffer.concat([png(9, 9), Buffer.alloc(5_000_000)])), [`${ART}/heavy`]: new Answer(200, Buffer.concat([png(9, 9), Buffer.alloc(6_000_001)])),
    [`${ART}/wide`]: new Answer(200, png(60_000, 60_000)), [`${ART}/closed`]: new Answer(403), [`${ART}/empty`]: new Answer(200, ''), [`${ART}/inside`]: new Answer(302, '', { location: 'http://192.168.0.1/a.png' }),
  });
  assert.equal((await images.get(`https://${ART}/five`)).body.length, 5_000_033, 'more than a page may weigh');
  for (const [name, status, code] of [['svg', 415, 'not_a_picture'], ['page', 415, 'not_a_picture'], ['empty', 415, 'not_a_picture'], ['heavy', 413, 'too_big'], ['wide', 413, 'too_big'], ['gone', 404, 'not_found'], ['closed', 502, 'refused'], ['inside', 400, 'ip']]) await refused(images.get(`https://${ART}/${name}`), status, code);
  const before = asked.length;
  await refused(images.get(`https://${ART}/svg`), 415, 'not_a_picture');
  assert.equal(asked.length, before);
  pass(6);
  await refused(images.get(`https://${ART}/svg`), 415, 'not_a_picture');
  assert.equal(asked.length, before + 1);
  // What may only be the network's fault is soon asked again.
  for (const [name, code, status] of [['lost', 'unknown_host', 400], ['cut-off', 'offline', 503]]) {
    let there = false;
    const own = createImages({ safeFetch: async () => { if (!there) throw new PolicyError(code, 'It cannot be found just now.'); return { status: 200, body: png(9, 9), headers: {}, url: '' }; }, now: () => clock });
    await refused(own.get(`https://${ART}/${name}`), status, code);
    there = true;
    clock += 16_000;
    assert.equal((await own.get(`https://${ART}/${name}`)).type, 'image/png');
  }
  for (const url of ['http://127.0.0.1/a.png', 'http://10.0.0.1/a.png', 'http://[::1]/a.png', 'http://localhost/a.png', 'file:///etc/passwd', 'data:image/png;base64,AAAA', '', undefined]) await assert.rejects(images.get(url), { name: 'CityError', status: 400 });
});

test('where an original on Mastodon is too heavy, the lighter one beside it hangs there', async (t) => {
  const heavy = new Answer(200, Buffer.concat([png(2048, 1536), Buffer.alloc(6_000_001)])), light = new Answer(200, PICTURES['image/png']), at = (size, name) => `${ART}/cache/media_attachments/files/117/819/${size}/${name}.png`;
  const { images, asked } = await pretendNetworks(t, { [at('original', 'a')]: heavy, [at('small', 'a')]: light, [at('original', 'b')]: heavy, [at('original', 'c')]: light, [`${ART}/original/d.png`]: heavy });
  assert.deepEqual(await images.get(`https://${at('original', 'a')}`), { type: 'image/png', body: PICTURES['image/png'] });
  await refused(images.get(`https://${at('original', 'b')}`), 413, 'too_big');
  assert.equal(asked.length, 4);
  await images.get(`https://${at('original', 'c')}`);
  await refused(images.get(`https://${ART}/original/d.png`), 413, 'too_big');
  await refused(images.get(`https://${at('original', 'gone')}`), 404, 'not_found');
  assert.equal(asked.length, 7, 'nobody is asked for a lighter one without need, or who does not have any');
});

test('a picture is fetched once, kept for a week, and a damaged one is fetched again', async (t) => {
  const cacheDir = folder(t), { images, again, asked, pass, clock } = await pretendNetworks(t, { [`${ART}/a.png`]: new Answer(200, PICTURES['image/png']) }, { cacheDir }), url = `https://${ART}/a.png`;
  clock.at = Date.now(); // the shelf goes by the time of its files
  const [a, b] = await Promise.all([images.get(url), images.get(url)]);
  assert.ok(a === b && asked.length === 1, 'two at the same moment make one question');
  assert.deepEqual((await again().get(url)).body, PICTURES['image/png']);
  assert.equal(asked.length, 1, 'also after a new start');
  const [name, ...others] = fs.readdirSync(cacheDir);
  assert.deepEqual([/^[0-9a-f]{40}$/.test(name), others], [true, []], 'its name does not say where it came from, and nothing half written stays');
  fs.writeFileSync(path.join(cacheDir, name), 'damaged');
  await images.get(url); assert.equal(asked.length, 2);
  pass(8 * 24 * 60); await images.get(url); assert.equal(asked.length, 3);
});

test('The Timeline: real posts from 2006 to today, newest first, with a subject of three words and none of theirs', () => {
  assert.ok(TIMELINE.length >= 20 && TIMELINE.length <= 26);
  assert.match(TIMELINE[0].url, /\/anmoltukrel\/status\/2135147978532737435$/);
  assert.match(TIMELINE.at(-1).url, /\/jack\/status\/20$/);
  assert.deepEqual(TIMELINE.map((p) => p.date), TIMELINE.map((p) => p.date).toSorted().toReversed());
  assert.equal(new Set(TIMELINE.map((p) => p.url)).size, TIMELINE.length);
  for (const post of TIMELINE) {
    assert.deepEqual(Object.keys(post), ['year', 'date', 'url', 'author', 'subject']);
    assert.ok(post.author && post.subject.split(' ').length === 3 && post.year === Number(post.date.slice(0, 4)) && readPost(new URL(post.url)), post.url);
  }
  assert.equal(new Set(TIMELINE.map((p) => p.year)).size, 21, 'every year has one');
});
