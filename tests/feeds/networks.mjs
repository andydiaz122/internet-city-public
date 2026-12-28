// Pretend networks: one small server on this computer answers in the place of X, Bluesky, Hacker News, Mastodon and GitHub.
// The shapes are those of their documentation and of real answers; every person and every word in them is made up.
import assert from 'node:assert/strict';
import http from 'node:http';
import { createFeeds } from '../../server/feeds/index.mjs';
import { fetchJson, safeFetch } from '../../server/fetch.mjs';
import { createImages } from '../../server/images.mjs';
import { PolicyError, checkUrl } from '../../server/urlPolicy.mjs';

/** An answer that is not simply "fine, here is some JSON". */
export class Answer {
  constructor(status, body = '', headers = {}) { Object.assign(this, { status, body, headers }); }
}
export const MINUTE = 60_000, NOON = Date.parse('2026-12-23T12:00:00Z');

/** @param {import('node:test').TestContext} t
 *  @param {Record<string, any>} pages by "host/path": JSON, a Buffer, an Answer, or a function of the address and the request that returns one of these
 *  @returns asked: every question that arrived; crowd.most: how many of them at the same time; clock: { at }, the time it is for the
 *    feeds; logged: what would stand in the log */
export async function pretendNetworks(t, pages, { env = {}, cacheDir = null } = {}) {
  const asked = [], strangers = [], logged = [], clock = { at: NOON }, crowd = { now: 0, most: 0 }, hosts = new Set(Object.keys(pages).map((place) => place.split('/')[0]));
  const server = http.createServer(async (request, response) => {
    const url = new URL(request.url, `http://${request.headers.host}`), place = url.hostname + url.pathname;
    asked.push({ place, query: Object.fromEntries(url.searchParams), headers: request.headers });
    crowd.most = Math.max(crowd.most, ++crowd.now);
    response.once('close', () => { crowd.now--; });
    const page = pages[place] === undefined ? new Answer(404) : pages[place], given = typeof page === 'function' ? await page(url, request) : page;
    const { status, body, headers } = given instanceof Answer ? given : new Answer(200, given, { 'content-type': 'application/json' });
    response.writeHead(status, headers).end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const { port } = server.address();
  // Our names keep the real rules and then lead here. Every other name is refused and written down.
  const policy = {
    checkUrl(text) {
      const url = checkUrl(String(text).replace(`:${port}/`, '/'));
      if (hosts.has(url.hostname)) Object.assign(url, { protocol: 'http:', port });
      return url;
    },
    async resolvePublic(name) {
      if (hosts.has(name)) return { address: '127.0.0.1', family: 4 };
      strangers.push(name);
      throw new PolicyError('unknown_host', `A test must not ask for ${name}.`);
    },
  };
  t.after(() => { server.closeAllConnections(); server.close(); assert.deepEqual(strangers, [], 'only the pretend networks may be asked'); });
  const shared = { safeFetch, policy, cacheDir, now: () => clock.at, log: (text) => logged.push(text) };
  return {
    feeds: createFeeds({ ...shared, fetchJson, env }), images: createImages(shared), again: () => createImages(shared),
    asked, crowd, logged, clock, pages, places: () => asked.map((a) => a.place), pass: (minutes) => { clock.at += minutes * MINUTE; },
  };
}

/** Fails unless the work is refused with this status and code, and with a sentence that can be read out in the street. */
export async function refused(work, status, code, words = /./) {
  const error = await work.then((got) => assert.fail(`should have been refused, but gave ${JSON.stringify(got)?.slice(0, 200)}`), (e) => e);
  assert.deepEqual([error.name, error.status, error.code], ['CityError', status, code], error.stack);
  assert.match(error.message, /^([A-Z]|[a-z\d-]+\.[a-z]).*\.$/, 'a whole sentence, unless it begins with the name of a site');
  assert.doesNotMatch(error.message, /undefined|null|NaN|\[object|\b(4|5)\d\d\b/, 'nothing technical');
  assert.match(error.message, words);
}

// X -------------------------------------------------------------------------------------------------------------------------
export const X = 'publish.twitter.com/oembed';
export const oembed = ({ words, id = '20', day = 'March 21, 2006', name = 'Sample Person', handle = 'sample_person', lang = 'en' }) => ({
  url: `https://twitter.com/${handle}/status/${id}`, author_name: name, author_url: `https://twitter.com/${handle}`, width: 550, height: null, type: 'rich',
  html: `<blockquote class="twitter-tweet" data-conversation="none" data-dnt="true"><p lang="${lang}" dir="ltr">${words}</p>&mdash; ${name} (@${handle}) <a href="https://twitter.com/${handle}/status/${id}?ref_src=twsrc%5Etfw">${day}</a></blockquote>\n\n`,
  cache_age: '3153600000', provider_name: 'Twitter', provider_url: 'https://twitter.com', version: '1.0',
});

/** The paid interface, put together from the objects in the data dictionary of docs.x.com. */
export const PAID = { person: 'api.x.com/2/users/by/username/sample_person', posts: 'api.x.com/2/users/2244994945/tweets' };
export const paidPerson = (more = {}) => ({ data: {
  id: '2244994945', name: 'Sample Person', username: 'sample_person', description: 'Canals &amp; maps https://t.co/bio', protected: false,
  profile_image_url: 'https://pbs.twimg.com/profile_images/1/face_normal.jpg', public_metrics: { followers_count: 1200, following_count: 34, tweet_count: 567, listed_count: 8 },
  entities: { url: { urls: [{ start: 0, end: 16, url: 'https://t.co/own', expanded_url: 'https://maps.example.org', display_url: 'maps.example.org' }] }, description: { urls: [{ start: 14, end: 30, url: 'https://t.co/bio', expanded_url: 'https://canal.example.org', display_url: 'canal.example.org' }] } }, ...more,
} });
export const paidPosts = () => ({
  data: [{
    id: '2003000000000000000', text: 'New walk https://t.co/walk &amp; a view https://t.co/view', created_at: '2026-12-20T10:00:00.000Z', lang: 'en', edit_history_tweet_ids: ['2003000000000000000'],
    entities: { urls: [
      { start: 9, end: 26, url: 'https://t.co/walk', expanded_url: 'https://walks.example.org/7', display_url: 'walks.example.org/7' },
      { start: 36, end: 53, url: 'https://t.co/view', expanded_url: 'https://x.com/sample_person/status/2003000000000000000/photo/1', display_url: 'pic.x.com/view', media_key: '3_1' },
    ] },
    public_metrics: { retweet_count: 1, reply_count: 2, like_count: 3, quote_count: 4, bookmark_count: 5, impression_count: 6 }, attachments: { media_keys: ['3_1'] }, possibly_sensitive: false,
  }, { id: '2003000000000000001', text: 'Not for the street', created_at: '2026-12-19T10:00:00.000Z', lang: 'en', edit_history_tweet_ids: ['2003000000000000001'], possibly_sensitive: true }],
  includes: { media: [{ media_key: '3_1', type: 'photo', url: 'https://pbs.twimg.com/media/1.jpg', width: 1200, height: 800, alt_text: 'A lock between two canals' }] }, meta: { result_count: 2 },
});

// Bluesky -------------------------------------------------------------------------------------------------------------------
export const SKY = 'public.api.bsky.app/xrpc/app.bsky.';
export const skyPerson = (name, more = {}) => ({ did: `did:plc:${name}`, handle: `${name}.example.com`, displayName: `${name} Sample`, avatar: `https://cdn.bsky.app/img/avatar/${name}.jpg`, labels: [], ...more });
export const skyPost = (key, text, { by = skyPerson('mira'), record, ...more } = {}) => ({
  uri: `at://${by.did}/app.bsky.feed.post/${key}`, cid: 'bafy', author: by, record: { $type: 'app.bsky.feed.post', text, createdAt: '2026-12-22T10:00:00.000Z', langs: ['en'], ...record },
  likeCount: 30, repostCount: 20, replyCount: 1, quoteCount: 2, labels: [], indexedAt: '2026-12-22T10:00:01.000Z', ...more,
});
/** A link in a post, placed the way Bluesky does it: by counting bytes. */
export const facet = (text, words, uri) => {
  const byteStart = Buffer.byteLength(text.slice(0, text.indexOf(words)));
  return { index: { byteStart, byteEnd: byteStart + Buffer.byteLength(words) }, features: [{ $type: 'app.bsky.richtext.facet#link', uri }] };
};
export const label = (val, more = {}) => ({ src: 'did:plc:somebody', uri: 'at://x', cid: 'bafy', val, cts: '2026-12-01T00:00:00.000Z', ...more });

// Mastodon ------------------------------------------------------------------------------------------------------------------
export const tooter = (acct, more = {}) => ({
  id: '7', username: acct.split('@')[0], acct, display_name: `${acct.split('@')[0]} Sample`, url: `https://mastodon.social/@${acct}`, note: '', avatar_static: 'https://files.example.org/face.png', header_static: 'https://files.example.org/headers/original/missing.png',
  followers_count: 5, following_count: 6, statuses_count: 7, fields: [], emojis: [], ...more,
});
export const toot = (id, content, { by = tooter('otto'), ...more } = {}) => ({
  id: String(id), created_at: '2026-12-22T10:00:00.000Z', sensitive: false, spoiler_text: '', visibility: 'public', language: 'en', uri: `https://mastodon.social/users/otto/statuses/${id}`, url: `https://mastodon.social/@otto/${id}`, content,
  replies_count: 1, reblogs_count: 2, favourites_count: 3, reblog: null, account: by, media_attachments: [], mentions: [], tags: [], emojis: [], card: null, poll: null, in_reply_to_id: null, ...more,
});
