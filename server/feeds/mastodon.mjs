// Mastodon through its public interface: what is being shared most on mastodon.social, and any public account on any server.
// Posts their authors marked as sensitive stay away from the street.
import { CityError } from '../lookups.mjs';
import { plainText } from './html.mjs';
import { LENGTHS, limitOf, listFrom } from './questions.mjs';
import { line, makePost, makeProfile, shortAddress } from './shape.mjs';

const { MINUTE } = LENGTHS;
const HOME = 'mastodon.social';
const LARGE = 6_000_000; // pixels; above that the smaller picture is enough
const WHO = 'Mastodon';
const PLACEHOLDER = /\/missing\.png$/; // what a server sends for people without a picture
const HIDDEN = 'This account has been hidden by the people who run its server.';
// People write @name there as well, but these are no Mastodon servers, and most of them want no program to read them. So they are never asked.
const OTHERS = /(^|\.)(x\.com|twitter\.com|t\.co|instagram\.com|threads\.(net|com)|facebook\.com|tiktok\.com|reddit\.com|redd\.it|youtube\.com|linkedin\.com|bsky\.(app|social)|github\.com|ycombinator\.com)$/i;

export function createMastodon({ json, remember }) {
  const ask = (host, path, missing) => json(`https://${host}/api/v1/${path}`, { who: host === HOME ? WHO : host, missing, gone: [404, 410] });

  async function feed({ of, limit }) {
    const most = limitOf(limit, 20, 40);
    if (of) return (await profile(String(of))).posts.slice(0, most);
    const posts = await remember('mastodon trends', 5 * MINUTE, async () => listFrom(await ask(HOME, 'trends/statuses?limit=40'), WHO).filter((s) => fit(s) && !shy(s.account)).map((s) => toPost(s, HOME)));
    return posts.slice(0, most);
  }

  /** A person is asked for at home. Some servers answer nobody from outside; the largest one often knows their people too. */
  async function find(name, host, missing) {
    const lookUp = async (at, account) => {
      const person = await ask(at, `accounts/lookup?acct=${encodeURIComponent(account)}`, missing);
      if (!person?.id) throw new CityError(404, 'not_found', missing);
      return { at, person };
    };
    try { return await lookUp(host, name); } catch (error) {
      if (host === HOME) throw error;
      try { return await lookUp(HOME, `${name}@${host}`); } catch { throw error.code === 'unexpected' ? new CityError(404, 'not_found', missing) : error; }
    }
  }

  async function profile(of, { posts = 10 } = {}) {
    const [, name, host] = of.match(/^@?([\w.-]{1,64})@([a-z\d.-]+\.[a-z\d-]{2,})$/i) || [];
    if (!name) throw new CityError(400, 'not_a_name', 'Names on Mastodon look like @name@mastodon.social.');
    if (OTHERS.test(host)) throw new CityError(400, 'not_a_name', `${host.toLowerCase()} is not a Mastodon server. Names on Mastodon look like @name@mastodon.social.`);
    const full = `${name}@${host.toLowerCase()}`, missing = `Nobody called @${full} could be found.`;
    return remember(`mastodon profile ${full.toLowerCase()} ${posts}`, 10 * MINUTE, async () => {
      const { at, person } = await find(name, host.toLowerCase(), missing);
      if (hidden(person)) throw new CityError(403, 'marked', HIDDEN);
      const statuses = listFrom(await ask(at, `accounts/${encodeURIComponent(person.id)}/statuses?limit=30&exclude_replies=true&exclude_reblogs=true`, missing), at);
      const bio = read(person.note), fields = (Array.isArray(person.fields) ? person.fields : []).flatMap((f) => read(f?.value).links.map(({ url, text }) => ({ url, text })));
      return makeProfile({
        id: person.url, source: 'mastodon', ...personOf(person, at), banner: PLACEHOLDER.test(person.header_static) ? null : person.header_static, bio: bio.text, links: [...bio.links, ...fields],
        counts: { followers: person.followers_count, following: person.following_count, posts: person.statuses_count }, posts: statuses.filter(fit).slice(0, posts).map((s) => toPost(s, at)),
      });
    });
  }

  async function post({ host, id }) {
    const missing = 'There is no such post there. It may have been deleted.';
    return remember(`mastodon post ${host} ${id}`, 5 * MINUTE, async () => {
      const answer = await ask(host, `statuses/${id}`, missing), said = answer?.reblog ?? answer; // a boost leads to the post it passes on
      if (!said?.account || typeof said.content !== 'string') throw new CityError(404, 'not_found', missing);
      if (hidden(said.account)) throw new CityError(403, 'marked', HIDDEN);
      if (said.sensitive || said.spoiler_text) throw new CityError(403, 'marked', 'Its author marked this post as sensitive, so it is not shown on the street.');
      if (said.visibility === 'private' || said.visibility === 'direct') throw new CityError(403, 'private', 'This post is not for everybody.');
      return toPost(said, host);
    });
  }
  return {
    name: WHO, feed, profile, post,
    /** https://any.server/@name/123456 */
    reads(url) {
      const [, id] = url.pathname.match(/^\/@[\w.-]+(?:@[\w.-]+)?\/(\d{5,25})\/?$/) || [];
      return id && !OTHERS.test(url.hostname) ? { host: url.hostname, id } : null;
    },
  };
}

const hidden = (person) => Boolean(person.limited || person.suspended);
/** Who asks not to be found is not put before people who never asked for them. Whoever types the name still gets there. */
const shy = (person) => person.noindex === true || person.discoverable === false || person.indexable === false;
const fit = (s) => Boolean(s?.account) && typeof s.content === 'string' && s.visibility === 'public' && !s.reblog && !s.sensitive && !s.spoiler_text && !hidden(s.account);

/** Names and hashtags stay words, so that every link left is an address outside. */
function read(given) {
  let html = String(given ?? '');
  const from = html.indexOf('<p class="quote-inline">'), to = from < 0 ? -1 : html.indexOf('</p>', from); // "RE: address", for programs that know no quotes
  if (to > 0) html = html.slice(0, from) + html.slice(to + 4);
  return plainText(html, {
    link: ({ href, text, classes }) => ({ url: classes.includes('mention') || classes.includes('hashtag') || /^[@#]/.test(text) ? null : href, text }),
  });
}

function personOf(person, host) {
  const name = line(person.display_name, 120), own = (Array.isArray(person.emojis) ? person.emojis : []).map((e) => `:${e?.shortcode}:`);
  const plain = own.reduce((text, code) => text.replaceAll(code, ''), name).replace(/\s+/g, ' ').trim(); // a server's own little pictures are no letters
  const handle = String(person.acct ?? person.username ?? '');
  return { name: plain || name || handle, handle: handle.includes('@') ? handle : `${handle}@${host}`, url: person.url, avatar: PLACEHOLDER.test(person.avatar_static) ? null : person.avatar_static };
}

function toPost(s, host) {
  const { text, links } = read(s.content), { images, notes } = pictures(s.media_attachments), quoted = s.quote?.quoted_status;
  const page = !images.length && s.card?.url ? { url: s.card.url, title: s.card.title, description: s.card.description, image: s.card.image } : null;
  if (s.poll) notes.push('A vote belongs to this post. It takes place on Mastodon.');
  if (s.in_reply_to_id) notes.unshift('An answer in a conversation.');
  if (s.quote && !(quoted && fit(quoted))) notes.push('It quotes a post that is not shown here.');
  return makePost({
    id: s.uri || s.url, source: 'mastodon', url: s.url || s.uri, author: personOf(s.account, host), text, time: s.created_at, lang: s.language, images, card: page, note: notes.join(' '),
    counts: { likes: s.favourites_count, reposts: s.reblogs_count, replies: s.replies_count }, links: page ? [...links, { url: page.url, text: line(page.title) || shortAddress(page.url) }] : links,
    quote: quoted && fit(quoted) ? toPost({ ...quoted, quote: quoted.quote && {}, card: null }, host) : null, // of what that one quotes only a remark is left
  });
}

function pictures(list) {
  const images = [], notes = [];
  for (const m of Array.isArray(list) ? list : []) {
    const { original, small } = m.meta ?? {}, still = m.type === 'image';
    if (!still && !['video', 'gifv'].includes(m.type)) { notes.push(m.type === 'audio' ? 'A recording belongs to this post. It plays on Mastodon.' : 'Something else belongs to this post, which only Mastodon itself can show.'); continue; }
    const full = still && !(original?.width * original?.height > LARGE), size = (full ? original : small) ?? original;
    images.push({ url: full ? m.url : m.preview_url, alt: m.description, width: size?.width, height: size?.height, film: !still });
  }
  return { images, notes };
}
