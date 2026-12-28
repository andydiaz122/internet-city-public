// X, through the two things it offers everybody: the oEmbed interface, which gives the words of one post, and its own frame for
// that post. It gives no picture, no portrait and no numbers there, so there are none here. No page of x.com is ever read.
import { CityError } from '../lookups.mjs';
import { plainText } from './html.mjs';
import { LENGTHS } from './questions.mjs';
import { findLinks, makePost, makeProfile, shortAddress } from './shape.mjs';
import { createShortLinks } from './shortLinks.mjs';

const { DAY, MINUTE } = LENGTHS;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const FIRST_TIMED_ID = 30_000_000_000n; // ids above this were made after November 2010 and contain the time
const TIMED_SINCE = 1288834974657n; // 4 November 2010, from X's own description of its ids
const FIRST_LONG_ID = 1_620_000_000_000_000_000n; // February 2023: before that nobody could write more than 280 letters
const MEDIA = /^pic\.(twitter|x)\.com\//i; // how X writes "a picture belongs to this post"
const WRAPPED = /^https?:\/\/t\.co\//i;
export const NOTE = 'X shows profiles only on its own pages.';

export const frameOf = (id) => ({ url: `https://platform.twitter.com/embed/Tweet.html?id=${id}&theme=light&dnt=true&hideThread=true`, width: 550 });
export const personUrl = (handle) => `https://x.com/${handle}`;

/** The number of a post from its address, or null. */
export function readPost(url) {
  if (!/^(www\.|mobile\.)?(x|twitter)\.com$/.test(url.hostname)) return null;
  const [, who, id] = url.pathname.match(/^\/(?:(\w{1,20})|i\/web)\/status(?:es)?\/(\d{1,19})(?:\/|$)/) || [];
  return id ? { id, who: who || 'i' } : null;
}

/** When a post was made: from its number to the millisecond, before November 2010 only the day X prints. */
export function timeOf(id, day) {
  if (BigInt(id) < FIRST_TIMED_ID) return day;
  const time = new Date(Number((BigInt(id) >> 22n) + TIMED_SINCE)).toISOString();
  return !day || time.startsWith(day) ? time : day;
}

/** "March 21, 2006" -> "2006-03-21". X prints the day in universal time. */
export function dayOf(words) {
  const [, month, day, year] = words.match(/([A-Z][a-z]+) (\d{1,2}), (\d{4})/) || [];
  const m = MONTHS.indexOf(month) + 1;
  return m ? `${year}-${String(m).padStart(2, '0')}-${day.padStart(2, '0')}` : null;
}

/** X's own way of counting: most letters are one, others and emoji two, an address always 23. */
function lengthOnX(text) {
  let sum = 0;
  for (const { segment } of new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text.replace(/https?:\/\/\S+/g, 'x'.repeat(23)))) {
    const c = segment.codePointAt(0);
    sum += segment.length === 1 && (c <= 0x10ff || (c >= 0x2000 && c <= 0x200d) || (c >= 0x2010 && c <= 0x201f) || (c >= 0x2032 && c <= 0x2037)) ? 1 : 2;
  }
  return sum;
}
/** Long posts come out of this interface shortened to the usual length, with three dots at the end. */
function isCut(id, text) {
  const words = text.replace(/\s*pic\.(twitter|x)\.com\/\w+/gi, '').trimEnd();
  return BigInt(id) > FIRST_LONG_ID && words.endsWith('\u2026') && lengthOnX(words) >= 262;
}

export function createX({ json, remember, safeFetch, policy, paid = null }) {
  const follow = createShortLinks({ safeFetch, policy, remember });

  async function post({ id, who }) {
    // A link t.co would not explain just now is asked for again soon.
    const keep = ({ links }) => (links.some((l) => l.url.startsWith('https://t.co/')) ? 5 * MINUTE : DAY);
    return remember(`x ${id}`, keep, async () => {
      const ask = `https://publish.twitter.com/oembed?omit_script=1&dnt=true&hide_thread=true&url=${encodeURIComponent(`https://x.com/${who}/status/${id}`)}`;
      const said = await json(ask, { who: 'X', missing: 'There is no such post on X. It may have been deleted.' }).catch((error) => {
        if (error.code === 'private') throw new CityError(403, 'private', 'The author of this post on X does not show it to everybody.');
        throw error;
      });
      const html = String(said.html ?? ''), from = html.indexOf('<p'), to = html.lastIndexOf('</p>');
      const handle = String(said.author_url ?? '').match(/\/(\w{1,20})\/?$/)?.[1];
      if (from < 0 || to < from || !handle) throw new CityError(502, 'unexpected', 'X answered with something this city cannot read.');
      const opening = html.slice(from, html.indexOf('>', from) + 1), body = html.slice(from + opening.length, to);
      const { text, links } = await withRealLinks(body);
      return makePost({
        id, source: 'x', url: `https://x.com/${handle}/status/${id}`, author: { name: said.author_name, handle, url: personUrl(handle), avatar: null },
        text, time: timeOf(id, dayOf(html.slice(to))), links, embed: frameOf(id), lang: opening.match(/ lang="([\w-]+)"/)?.[1],
        cut: isCut(id, text),
      });
    });
  }

  /** Shows the address behind each t.co address, as X does on its own pages. */
  async function withRealLinks(body) {
    const wrapped = [];
    plainText(body, { link: ({ href, text }) => { if (isWrapped(href, text)) wrapped.push(href); return null; } });
    const targets = new Map(await Promise.all([...new Set(wrapped)].map(async (href) => [href, await follow(href)])));
    // Names, hashtags and pictures stay words: a link in this city is a door, and those lead back to X.
    const { text, links } = plainText(body, { link({ href, text: words }) {
      if (!isWrapped(href, words)) return { url: null, text: words };
      const { url, known } = targets.get(href);
      return { url, text: known && url ? shortAddress(url) : words };
    } });
    // Before there was t.co people wrote whole addresses, and those come as bare words.
    const bare = findLinks(text).filter((l) => /^https?:/i.test(l.text) && !WRAPPED.test(l.url) && !links.some((other) => l.at < other.at + other.text.length && other.at < l.at + l.text.length));
    return { text, links: [...links, ...bare].sort((a, b) => a.at - b.at) };
  }
  const isWrapped = (href, text) => WRAPPED.test(href) && !MEDIA.test(text);

  async function profile(name) {
    if (!/^\w{1,20}$/.test(name)) throw new CityError(400, 'not_a_name', 'Names on X have only letters, numbers and underscores.');
    const empty = (note) => makeProfile({ id: `x:${name.toLowerCase()}`, source: 'x', name: `@${name}`, handle: name, url: personUrl(name), note });
    if (!paid) return empty(NOTE);
    try { return await paid.profile(name); } catch (error) {
      if (!(error instanceof CityError) || error.code === 'not_found') throw error;
      return empty(`${NOTE} ${error.message}`); // without the paid interface this house still stands, just empty
    }
  }
  return { name: 'X', reads: readPost, post, profile };
}
