// Hacker News through its own public interface. One question for the front page and one for each story on it.
import { CityError, createTurnstile } from '../lookups.mjs';
import { decodeEntities } from '../entities.mjs';
import { plainText } from './html.mjs';
import { LENGTHS, limitOf, listFrom } from './questions.mjs';
import { makePost, shortAddress } from './shape.mjs';

const { MINUTE } = LENGTHS;
const API = 'https://hacker-news.firebaseio.com/v0/';
const STORIES = new Set(['story', 'job', 'poll']);
const itemUrl = (id) => `https://news.ycombinator.com/item?id=${id}`;

export function createHackerNews({ json, remember }) {
  const turn = createTurnstile({ most: 6 }), who = 'Hacker News';
  const item = (id) => remember(`hackernews ${id}`, 4 * MINUTE, () => turn(async () => {
    const said = await json(`${API}item/${id}.json`, { who });
    // It answers "null" for numbers it has not given out, and leaves an empty shell of what was taken down.
    if (!said || said.deleted || said.dead || !said.by) throw new CityError(404, 'not_found', 'Hacker News has nothing under this number any more.');
    return toPost(said);
  }));

  async function feed({ limit }) {
    const ids = await remember('hackernews front page', 3 * MINUTE, async () => listFrom(await json(`${API}topstories.json`, { who }), who).filter(Number.isSafeInteger).slice(0, 40));
    const wanted = ids.slice(0, limitOf(limit, 20, 30)), found = await Promise.allSettled(wanted.map(item));
    const posts = found.flatMap((f) => (f.status === 'fulfilled' ? [f.value] : []));
    // One story that was just taken down is no news; none at all is.
    if (!posts.length && found.length) throw found[0].reason;
    return posts.filter((p) => p.text);
  }

  return {
    name: who, feed, post: ({ id }) => item(id),
    reads(url) {
      const id = url.hostname === 'news.ycombinator.com' && url.pathname === '/item' && url.searchParams.get('id');
      return id && /^\d{1,12}$/.test(id) ? { id } : null;
    },
  };
}

function toPost(said) {
  const story = STORIES.has(said.type), title = story ? decodeEntities(String(said.title ?? '')).trim() : '';
  const body = plainText(String(said.text ?? '')), before = title && body.text ? `${title}\n\n` : title;
  const links = body.links.map((l) => ({ ...l, at: l.at + before.length }));
  if (story && said.url) links.unshift({ url: said.url, text: shortHost(said.url) });
  return makePost({
    id: said.id, source: 'hackernews', url: itemUrl(said.id), author: { name: said.by, handle: said.by, url: `https://news.ycombinator.com/user?id=${encodeURIComponent(said.by)}`, avatar: null },
    text: before + body.text, title, time: said.time * 1000, counts: story ? { points: said.score, replies: said.descendants } : {}, links, lang: 'en',
    note: story ? null : 'An answer in a conversation on Hacker News.',
  });
}
/** Like the site itself: only the host in brackets behind the title. */
function shortHost(url) {
  try { return shortAddress(new URL('/', url).href); } catch { return ''; }
}
