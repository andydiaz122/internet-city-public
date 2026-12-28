// Turns the answer of each shelf into items for the streets: what it is, whose, when, where it leads. How often something was liked, shared or
// commented on is left behind here and gets no further. What people asked not to have shown is left behind, too.
import { createHash } from 'node:crypto';
import { cut, dateOf, isFilm } from './item.js';
import { readFeed } from './feed.mjs';
import { plainText } from '../../server/feeds/html.mjs';

const EACH = 60, TITLE = 400, TEXT = 420;
const html = (value) => plainText(String(value ?? '')).text;
const host = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };
const when = (value) => { const at = typeof value === 'number' ? value * 1000 : Date.parse(value); return Number.isFinite(at) ? new Date(at).toISOString() : null; };

// ---- posts: people who are marked, or who ask not to be shown to strangers, stay away ----
const ADULT = new Set(['porn', 'sexual', 'nudity', 'graphic-media', 'gore']), MODERATION = 'did:plc:ar7c4by46qjdydhdevvrndac';
const marked = (thing) => (thing?.labels ?? []).some((l) => !l.neg && (String(l.val).startsWith('!') || ADULT.has(l.val) || l.src === MODERATION));
/** A post without words of its own, or with a page behind it, is about that page. */
const asPost = (post, page) => { const title = cut(post.title, TITLE), film = page && isFilm(page.url); return film ? { ...post, kind: 'video', what: 'A film', url: page.url, title: cut(page.title, TITLE) || title, text: title, image: page.image ?? post.image } : { ...post, title: title || cut(page?.title, TITLE), kind: 'post', what: 'A post' }; };

const bluesky = ({ feed = [] }) => feed.filter(({ post, reason, reply }) => post?.author && !reason && !reply && !post.record?.reply && !marked(post) && !marked(post.author)).map(({ post }) => {
  const { author, record, embed } = post, media = embed?.media ?? embed, page = media?.external, quoted = embed?.record;
  if (quoted && (quoted.record ?? quoted).notFound) return null;
  return asPost({ id: post.uri, title: record?.text, author: { name: author.displayName || author.handle, handle: author.handle }, url: `https://bsky.app/profile/${author.handle}/post/${String(post.uri).split('/').pop()}`, at: when(record?.createdAt ?? post.indexedAt), image: media?.images?.[0]?.fullsize ?? media?.images?.[0]?.thumb ?? media?.thumbnail }, page && { url: page.uri, title: page.title, image: page.thumb });
});
const shy = (person) => person.noindex === true || person.discoverable === false || person.indexable === false || person.limited || person.suspended;
const mastodon = (statuses) => statuses.filter((s) => s?.account && s.visibility === 'public' && !s.reblog && !s.in_reply_to_id && !s.sensitive && !s.spoiler_text && !shy(s.account)).map((s) => {
  const picture = (s.media_attachments ?? []).find((m) => m.type === 'image');
  return asPost({ id: s.uri || s.url, title: html(s.content), author: { name: cut(s.account.display_name, 80) || s.account.username, handle: s.account.acct.includes('@') ? s.account.acct : `${s.account.acct}@${host(s.account.url)}` }, url: s.url, at: when(s.created_at), image: picture?.preview_url ?? picture?.url }, s.card && { url: s.card.url, title: s.card.title, image: s.card.image });
});

const link = (what, more) => ({ kind: 'link', what, ...more });
const algolia = ({ hits = [] }) => hits.map((h) => ({ kind: isFilm(h.url) ? 'video' : 'link', what: isFilm(h.url) ? 'A film' : 'A page', id: `hn ${h.objectID}`, title: String(h.title ?? '').replace(/^(Show|Launch) HN:\s*/i, ''), text: html(h.story_text), author: h.author, url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`, at: when(h.created_at) }));
const apple = (what) => ({ feed }) => (feed?.results ?? []).filter((r) => !/expl/i.test(r.contentAdvisoryRating ?? '')).map((r) => link(what, { id: `apple ${r.id}`, title: r.name, author: r.artistName, url: r.url, at: when(r.releaseDate) }));
const dev = (list) => list.map((a) => link('An article', { id: `dev ${a.id}`, title: a.title, text: a.description, author: { name: a.user?.name, handle: a.user?.username }, url: a.url, at: when(a.published_at) }));
const questions = ({ items = [] }) => items.map((q) => link('A question', { id: `question ${q.link}`, title: html(q.title), text: q.content_license && `Under ${q.content_license}.`, author: html(q.owner?.display_name), url: q.link, at: when(q.creation_date) }));
const peertube = ({ data = [] }) => data.filter((v) => !v.nsfw).map((v) => ({ kind: 'video', what: 'A film', id: `film ${v.uuid ?? v.url}`, title: v.name, author: { name: v.account?.displayName, handle: v.account?.name && `${v.account.name}@${v.account.host}` }, url: v.url, at: when(v.publishedAt) }));
const named = (list) => (list ?? []).map((a) => a.name ?? [a.given, a.family].filter(Boolean).join(' ')).filter(Boolean), several = (names) => (names.length > 2 ? `${names[0]} and ${names.length - 1} others` : names.join(' and '));

/** id of a shelf, or the beginning of it -> what reads its JSON. Every other shelf is RSS or Atom. */
const JSONS = [
  ['bluesky-trending', null], ['mastodon-social-tags', null], ['hn-firebase-show', null], // words and numbers, no posts
  ['bluesky-', bluesky], ['hn-', algolia],
  ['mastodon-social-links', (list) => list.map((c) => link('An article', { id: `link ${c.url}`, title: c.title, text: c.description, author: c.author_name || c.provider_name, url: c.url, at: when(c.published_at) }))],
  ...['mastodon-social-posts', 'fosstodon-', 'infosec-exchange-', 'fediscience-', 'mastodon-art-', 'gamedev-place-', 'hachyderm-', 'screenshotsaturday'].map((id) => [id, mastodon]),
  ['dev-', dev], ['github-new-repos', ({ items = [] }) => items.map((r) => ({ id: `github ${r.id}`, title: r.name, text: r.description, author: r.owner?.login, url: r.html_url, at: when(r.created_at) }))],
  ['wikimedia-featured', ({ tfa, mostread, onthisday }) => [tfa, ...(mostread?.articles ?? []), ...(onthisday ?? []).flatMap((o) => o.pages ?? [])].filter(Boolean).map((p) => link('An article', { id: `wikipedia ${p.pageid}`, title: p.titles?.normalized ?? p.normalizedtitle ?? p.title, text: p.extract, author: 'Wikipedia', url: p.content_urls?.desktop?.page, image: p.thumbnail?.source }))],
  ['apple-top-podcasts', apple('A podcast')], ['apple-top-albums', apple('An album')], ['apple-top-books', apple('A book')], ['stackexchange-', questions],
  ['crossref-', ({ message }) => (message?.items ?? []).map((p) => link('A paper', { id: `doi ${p.DOI}`, title: html(p.title?.[0]), text: p['container-title']?.[0], author: several(named(p.author)), url: p.URL, at: when(p.published?.['date-parts']?.[0]?.join('-')) }))],
  ['openalex-', ({ results = [] }) => results.map((p) => link('A paper', { id: p.id, title: html(p.title), url: p.doi, at: when(p.publication_date) }))],
  ['huggingface-papers', (list) => list.map((p) => link('A paper', { id: `paper ${p.paper?.id}`, title: p.title, author: several(named(p.paper?.authors)), url: `https://huggingface.co/papers/${p.paper?.id}`, at: when(p.publishedAt) }))],
  ['huggingface-spaces', (list) => list.filter((s) => !s.private).map((s) => ({ id: `space ${s.id}`, title: String(s.id).split('/')[1], author: String(s.id).split('/')[0], url: `https://huggingface.co/spaces/${s.id}`, at: when(s.createdAt) }))],
  ['threejs-', ({ topic_list }) => (topic_list?.topics ?? []).filter((t) => !t.pinned).map((t) => ({ id: `three ${t.id}`, title: t.title, url: `https://discourse.threejs.org/t/${t.slug}/${t.id}`, at: when(t.created_at) }))],
  ['lemmy-', ({ posts = [] }) => posts.filter(({ post: p }) => p && !p.nsfw && !p.removed && !p.deleted).map(({ post: p, creator }) => ({ kind: 'post', what: 'A post', id: p.ap_id, title: p.name, text: p.body, author: creator?.display_name || creator?.name, url: p.ap_id, at: when(p.published) }))],
  ['peertube-', peertube], ['openlibrary-', ({ works = [] }) => works.map((w) => link('A book', { id: `book ${w.key}`, title: w.title, author: several(w.author_name ?? []), url: `https://openlibrary.org${w.key}`, at: null }))],
  ['archive-', ({ response }) => (response?.docs ?? []).map((d) => ({ kind: 'video', what: 'An old film', id: `archive ${d.identifier}`, title: Array.isArray(d.title) ? d.title[0] : d.title, author: 'Prelinger Archives', url: `https://archive.org/details/${d.identifier}`, at: null }))],
  ['are-na-', ({ channels = [] }) => channels.filter((c) => c.status !== 'private' && !c['nsfw?'] && c.can_index !== false).map((c) => ({ id: `are.na ${c.id}`, what: 'A collection', title: c.title, author: c.user?.full_name || c.user?.username, url: `https://www.are.na/${c.owner_slug ?? c.user?.slug}/${c.slug}`, at: when(c.created_at) }))],
  ['tech-conferences', (list) => list.map((c) => link('A conference', { id: `conference ${c.name} ${c.startDate}`, title: [c.name, c.city || (c.online && 'online'), c.startDate && `from ${dateOf(c.startDate)}`].filter(Boolean).join(', '), url: c.url }))],
];
// ---- feeds that say more than they mean in one field ----
const MARKS = { "'": '\u0301', '`': '\u0300', '^': '\u0302', '"': '\u0308', '~': '\u0303', '=': '\u0304', '.': '\u0307', c: '\u0327', v: '\u030c', u: '\u0306', H: '\u030b', k: '\u0328' };
/** Lu\\'is and Erd\\H{o}s are how arXiv writes Lu\u00eds and Erd\u0151s. */
const fromTex = (text) => String(text ?? '').replace(/\{?\\(['`^"~=.]|[cvuHk](?=[\s{]))\s*\{?([A-Za-z])\}?\}?/g, (_, mark, letter) => (letter + MARKS[mark]).normalize('NFC'));
const TWEAKS = [
  ['arxiv-', (e) => ({ ...e, author: fromTex(e.author), title: fromTex(e.title), text: fromTex(e.text).replace(/^.*?\bAbstract:\s*/, '') })],
  ['nber-', (e) => { const [title, by = ''] = e.title.split(' -- by '); return { ...e, title, author: several(by.split(', ').filter(Boolean)) }; }],
];
const FEEDS = { papers: 'A paper', books: 'A book', 'podcast episodes': 'A podcast' };
/** Some addresses that serve as a name are longer than what the vault takes for one. */
const idOf = (id) => (id.length <= 150 ? id : `${id.slice(0, 100)} ${createHash('sha256').update(id).digest('base64url').slice(0, 24)}`);
const readerOf = ({ id }) => JSONS.find(([start]) => id.startsWith(start));

/** Words beyond the title are only shown where the shelf allows it, and pictures only where they belong to the post itself or may be passed on. */
const mayQuote = (terms) => /belong to their authors|extract|CC BY|CC0|creative commons|public domain|content_license/i.test(terms), mayPicture = (terms) => /belong to their authors|CC BY-SA|creative commons/i.test(terms);

/** @param {{id:string, topic:string, kind:string, makers:boolean, terms:string}} shelf @param {Buffer} body  @returns {object[]} */
export function readShelf(shelf, body) {
  const text = body.toString('utf8'), found = readerOf(shelf), quote = mayQuote(shelf.terms), picture = mayPicture(shelf.terms);
  const tweak = TWEAKS.find(([start]) => shelf.id.startsWith(start))?.[1] ?? ((e) => e);
  const raw = found ? found[1](JSON.parse(text)) : readFeed(text, { most: EACH }).map(tweak).map((e) => ({ ...e, kind: isFilm(e.url) ? 'video' : 'link', what: FEEDS[shelf.kind] ?? 'An article' }));
  const maker = shelf.makers && /projects|collection/.test(shelf.kind), seen = new Set();
  return raw.filter((e) => e && e.id && e.title && /^https?:\/\//.test(e.url ?? '') && !seen.has(e.id) && seen.add(e.id)).slice(0, EACH).map((e) => {
    const { author } = e, person = author && typeof author === 'object', name = cut(person ? author.name || author.handle : author, 120), product = maker && e.kind !== 'video';
    return {
      id: idOf(String(e.id)), shelf: shelf.id, subject: shelf.topic === 'general' ? null : shelf.topic, kind: product ? 'product' : e.kind ?? 'link',
      what: product && (!e.what || /^(A page|An article)$/.test(e.what)) ? 'Made by somebody' : e.what ?? 'A page', title: cut(html(e.title), TITLE), url: e.url,
      ...(quote && e.text && { text: cut(html(e.text), TEXT) }), ...(name && { author: person && author.handle ? { name, handle: String(author.handle).slice(0, 200) } : name }),
      ...(e.at && { at: e.at }), ...(picture && /^https:\/\//.test(e.image ?? '') && { image: e.image }),
    };
  }).filter((item) => item.title);
}
/** Whether this shelf holds anything that could hang in a street. */
readShelf.knows = (shelf) => readerOf(shelf)?.[1] !== null;
