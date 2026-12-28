// Bluesky through its public interface. What hangs on a street is seen by everybody, so posts and people that are marked for
// adults, as graphic or as hidden stay away, and nobody is shown who asked not to be shown to people who are not signed in.
import { CityError } from '../lookups.mjs';
import { LENGTHS, limitOf, listFrom } from './questions.mjs';
import { findLinks, makePost, makeProfile, prose } from './shape.mjs';

const { MINUTE } = LENGTHS;
const API = 'https://public.api.bsky.app/xrpc/app.bsky.';
const SITE = 'https://bsky.app/profile/';
const WHATS_HOT = 'at://did:plc:z72i7hdynmk6r22z27h6tvur/app.bsky.feed.generator/whats-hot';
const MODERATION = 'did:plc:ar7c4by46qjdydhdevvrndac'; // Bluesky's own moderation service
// The values the network defines for everybody (docs.bsky.app, "Labels and moderation"); "gore" is the older word for graphic-media.
// Every value that begins with "!" is an instruction and is always followed.
const KEPT_AWAY = new Set(['porn', 'sexual', 'nudity', 'graphic-media', 'gore']);
const WHO = 'Bluesky';
const NOT_SHOWN = 'It quotes a post that is not shown here.';

export function createBluesky({ json, remember, now }) {
  const ask = (path, missing) => json(API + path, { who: WHO, missing, gone: [400, 404] }); // it says 400 to names nobody has
  const applies = (label) => !label.neg && !(Date.parse(label.exp) <= now()) && (String(label.val).startsWith('!') || KEPT_AWAY.has(label.val) || label.src === MODERATION);
  const marked = (...things) => things.some((thing) => Array.isArray(thing?.labels) && thing.labels.some(applies));
  const onlySignedIn = (person) => Boolean(person?.labels?.some((l) => l.val === '!no-unauthenticated' && !l.neg));

  function refuse(person, what) {
    if (onlySignedIn(person)) throw new CityError(403, 'signed_in', `This person asks to be shown only to people who are signed in to ${WHO}.`);
    throw new CityError(403, 'marked', `${WHO} has marked this ${what} as not for everybody, so it is not shown on the street.`);
  }

  async function profile(name, { posts = 10 } = {}) {
    const actor = /^did:/.test(name) || name.includes('.') ? name : `${name}.bsky.social`;
    if (!/^(did:[a-z]+:[\w.:%-]{1,200}|[a-z\d-]+(\.[a-z\d-]+)+)$/i.test(actor)) throw new CityError(400, 'not_a_name', 'Names on Bluesky look like an address, for example bsky.app.');
    return remember(`bluesky profile ${actor.toLowerCase()} ${posts}`, 10 * MINUTE, async () => {
      const missing = `Nobody on ${WHO} is called @${actor}.`, person = await ask(`actor.getProfile?actor=${encodeURIComponent(actor)}`, missing);
      if (marked(person)) refuse(person, 'account');
      const { feed } = await ask(`feed.getAuthorFeed?actor=${encodeURIComponent(person.did)}&limit=30&filter=posts_no_replies`, missing);
      const bio = prose(person.description).trim();
      return makeProfile({
        id: person.did, source: 'bluesky', name: person.displayName || person.handle, handle: nameOf(person), url: SITE + nameOf(person), avatar: person.avatar, banner: person.banner,
        bio, links: findLinks(bio), counts: { followers: person.followersCount, following: person.followsCount, posts: person.postsCount },
        // Only what this person wrote: a repost belongs on somebody else's door.
        posts: fit(feed).filter((view) => view.author.did === person.did).slice(0, posts).map(toPost),
      });
    });
  }

  /** The posts of a feed that may stand on a street, without reposts and without answers torn out of their conversation. */
  const fit = (feed) => listFrom(feed, WHO)
    .filter((entry) => entry?.post?.author && !entry.post.record?.reply && !/#reasonRepost$/.test(entry.reason?.$type ?? '') && !marked(entry.post, entry.post.author))
    .map((entry) => entry.post);

  async function feed({ of, limit }) {
    const most = limitOf(limit, 20, 50);
    if (of) return (await profile(String(of).replace(/^@/, ''))).posts.slice(0, most);
    const posts = await remember('bluesky whats hot', 2 * MINUTE, async () => {
      const said = await ask(`feed.getFeed?feed=${encodeURIComponent(WHATS_HOT)}&limit=80`, 'This feed is not there any more.');
      return fit(said.feed).slice(0, 50).map(toPost);
    });
    return posts.slice(0, most);
  }

  async function post({ actor, key }) {
    const missing = `There is no such post on ${WHO}. It may have been deleted.`;
    return remember(`bluesky post ${actor}/${key}`, 5 * MINUTE, async () => {
      const uri = `at://${actor}/app.bsky.feed.post/${key}`, { thread } = await ask(`feed.getPostThread?uri=${encodeURIComponent(uri)}&depth=0&parentHeight=1`, missing);
      if (!thread?.post) throw new CityError(404, 'not_found', missing);
      if (marked(thread.post, thread.post.author)) refuse(thread.post.author, 'post');
      return toPost(thread.post, thread.parent?.post?.author);
    });
  }

  function toPost(view, answered) {
    const { record = {}, author } = view, { images, card, quote, notes } = readEmbed(view.embed), text = prose(record.text);
    if (record.reply) notes.unshift(answered && !marked(answered) ? `An answer to @${nameOf(answered)}.` : 'An answer in a conversation.');
    return makePost({
      id: view.uri, source: 'bluesky', url: urlOf(view), author: personOf(author), text, time: record.createdAt ?? view.indexedAt, lang: record.langs?.[0],
      counts: { likes: view.likeCount, reposts: view.repostCount, replies: view.replyCount },
      links: [...linksIn(text, record.facets), ...(card ? [{ url: card.url, text: card.title }] : [])], images, card, quote, note: notes.join(' '),
    });
  }

  /** What hangs on a post: pictures, a film, the page it announces, another post. */
  function readEmbed(embed) {
    const found = { images: [], card: null, quote: null, notes: [] }, kind = embed?.$type?.replace(/^app\.bsky\.embed\.|#view$/g, '');
    if (kind === 'images') found.images = (embed.images ?? []).map((i) => ({ url: i.fullsize || i.thumb, alt: i.alt, ...i.aspectRatio }));
    else if (kind === 'video') { found.images = embed.thumbnail ? [{ url: embed.thumbnail, alt: embed.alt, ...embed.aspectRatio, film: true }] : []; if (!embed.thumbnail) found.notes.push(`A film belongs to this post. It plays on ${WHO}.`); }
    else if (kind === 'external') readPage(embed.external, found);
    else if (kind === 'record') readRecord(embed.record, found);
    else if (kind === 'recordWithMedia') { Object.assign(found, readEmbed(embed.media)); readRecord(embed.record?.record, found); }
    else if (kind) found.notes.push(`Something else belongs to this post, which only ${WHO} itself can show.`);
    return found;
  }
  function readPage(page, found) {
    if (!page?.uri) return;
    // Moving pictures travel as links to a .gif, often of many megabytes, with a light still. The still hangs here, as of a film.
    const moving = /^https:\/\/[^?#]+\.gif(\?|$)/i.test(page.uri) && new URL(page.uri);
    if (moving) found.images = [{ url: page.thumb || page.uri, alt: page.description || page.title, width: Number(moving.searchParams.get('ww')), height: Number(moving.searchParams.get('hh')), film: Boolean(page.thumb) }];
    else found.card = { url: page.uri, title: page.title, description: page.description, image: page.thumb };
  }
  function readRecord(record, found) {
    const kind = record?.$type?.split('#')[1];
    if (kind === 'viewRecord' && record.value?.$type === 'app.bsky.feed.post' && !marked(record, record.author)) {
      const text = prose(record.value.text), { images, card, quote, notes } = readEmbed(record.embeds?.[0]);
      if (quote) notes.push(NOT_SHOWN); // one post inside another is as much as a sheet can carry
      found.quote = makePost({ id: record.uri, source: 'bluesky', url: urlOf(record), author: personOf(record.author), text, time: record.value.createdAt, lang: record.value.langs?.[0], links: linksIn(text, record.value.facets), images, card, note: notes.join(' ') });
    } else if (kind === 'viewRecord' || kind === 'viewBlocked' || kind === 'viewDetached') found.notes.push(NOT_SHOWN);
    else if (kind === 'viewNotFound') found.notes.push('It quotes a post that has been deleted.');
    else if (record) found.notes.push(`Something else belongs to this post, which only ${WHO} itself can show.`);
  }
  return { name: WHO, feed, post, profile, reads: readPost };
}

function readPost(url) {
  if (!/^(www\.)?bsky\.app$/.test(url.hostname)) return null;
  const [, actor, key] = url.pathname.match(/^\/profile\/(did:[a-z]+:[\w.%-]+|[a-z\d.-]+)\/post\/([a-z\d]{1,64})\/?$/i) || [];
  return key ? { actor: actor.toLowerCase(), key } : null;
}

const nameOf = (person) => (person.handle && person.handle !== 'handle.invalid' ? person.handle : person.did); // a name whose address no longer agrees
const personOf = (person) => ({ name: person.displayName || person.handle, handle: nameOf(person), url: SITE + nameOf(person), avatar: person.avatar });
const urlOf = (view) => `${SITE}${nameOf(view.author)}/post/${String(view.uri).split('/').pop()}`;

/** Bluesky says where a link stands by counting bytes, not letters. */
function linksIn(text, facets) {
  if (!Array.isArray(facets)) return [];
  const bytes = Buffer.from(text, 'utf8');
  return facets.flatMap(({ index, features }) => {
    const link = Array.isArray(features) && features.find((f) => f?.$type === 'app.bsky.richtext.facet#link');
    if (!link || !(index?.byteStart >= 0) || !(index.byteEnd > index.byteStart) || index.byteEnd > bytes.length) return [];
    return [{ url: link.uri, text: bytes.toString('utf8', index.byteStart, index.byteEnd), at: bytes.toString('utf8', 0, index.byteStart).length }];
  }).sort((a, b) => a.at - b.at);
}
