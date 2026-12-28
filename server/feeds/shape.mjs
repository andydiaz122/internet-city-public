// The one shape all networks are brought into (see docs/WEB.md). Everything from outside is checked here: text stays text,
// numbers are numbers, and an address is only passed on when the city would be allowed to open it.
import { checkUrl } from '../urlPolicy.mjs';

const LONGEST_TEXT = 20_000;
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g; // no meaning in a text; tabs and line ends stay

/** One line of text: names, titles, places. */
export function line(value, most = 300) {
  if (typeof value !== 'string') return '';
  const text = value.replace(CONTROL, '').replace(/\s+/g, ' ').trim();
  return text.length > most ? `${whole(text, most - 1)}\u2026` : text;
}

/** Text with its line ends, exactly as it came. */
export function prose(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n?/g, '\n').replace(CONTROL, '');
}

/** The first `most` units of a text without cutting an emoji or a letter with its accent in two. */
export function whole(text, most) {
  if (text.length <= most) return text;
  let end = 0;
  for (const { index, segment } of new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text.slice(0, most + 64))) {
    if (index + segment.length > most) break;
    end = index + segment.length;
  }
  return text.slice(0, end);
}

/** The address if the city may open it, otherwise null. */
export function address(value) {
  if (typeof value !== 'string') return null;
  try { return checkUrl(value.trim()).href; } catch { return null; }
}

/** ISO time, or null for anything that is not one. A day without a clock time ("2006-03-21") stays a day. */
export function moment(value) {
  if (typeof value === 'number') value = Number.isFinite(value) ? new Date(value) : null;
  if (typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value)) return Number.isNaN(Date.parse(value)) ? null : value;
  const date = value instanceof Date ? value : new Date(typeof value === 'string' ? value : NaN);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** Keeps only the numbers a network really gave us. */
export function counts(given) {
  return Object.fromEntries(Object.entries(given).filter(([, n]) => Number.isFinite(n) && n >= 0).map(([name, n]) => [name, Math.floor(n)]));
}

/** An address the way people write it: without https:// and www., and not longer than it helps. */
export function shortAddress(url, most = 32) {
  const { hostname, pathname, search, hash } = new URL(url);
  const text = `${hostname.replace(/^www\./, '')}${pathname === '/' && !search && !hash ? '' : pathname}${search}${hash}`;
  return text.length > most ? `${text.slice(0, most - 1)}\u2026` : text;
}

const MOST_LINKS = 300; // each is compared with all before it
/** Links whose address the city may open, in the order given. `at` is where the words of the link begin in the text; a link without
 *  it does not occur in the text and stands below it. */
function linksOf(list, text) {
  const good = [];
  for (const { url, text: label, at } of list.slice(0, MOST_LINKS)) {
    const href = address(url);
    if (!href) continue;
    const words = typeof label === 'string' && label.trim() ? label : shortAddress(href);
    const inText = Number.isInteger(at) && text.startsWith(words, at);
    if (good.some((l) => l.url === href && (!inText || l.at === at))) continue;
    good.push(inText ? { url: href, text: words, at } : { url: href, text: line(words).replaceAll('\ufffd', '') || shortAddress(href) });
  }
  return good;
}

const BARE = /(?<![\w@./-])(?:https?:\/\/[^\s<>"']+|(?:[a-z\d-]+\.)+(?:com|org|net|io|dev|app|art|blog|social|page|site|news|info|edu|gov|me|co|ai|fm|tv|xyz)(?:\/[^\s<>"']*)?)(?![\w@])/gi;
/** Addresses in a text that came without any marks, such as what people write about themselves. */
export function findLinks(text) {
  return [...text.matchAll(BARE)].map(({ 0: found, index }) => {
    const words = found.replace(/[.,;:!?)\]}'"\u2019\u201d\u2026]+$/, '');
    return { url: /^https?:/i.test(words) ? words : `https://${words}`, text: words, at: index };
  });
}

function picturesOf(list) {
  return list.map(({ url, alt, width, height, film }) => {
    const href = address(url), size = width > 0 && height > 0 && Number.isFinite(width / height);
    return href && { url: href, alt: line(alt, 2000), ...(size && { width: Math.round(width), height: Math.round(height) }), ...(film && { film: true }) };
  }).filter(Boolean);
}

const authorOf = ({ name, handle, url, avatar }) => ({ name: line(name, 120) || line(handle, 120), handle: line(handle, 260), url: address(url), avatar: address(avatar) });

/** @returns {Post}  Beyond docs/WEB.md, each only when there is something to say:
 *    lang   the language of the text
 *    title  the beginning of the text, when it is a heading: a story on Hacker News, the name of a repository
 *    card   { url, title, description, image }: the page a post announces
 *    quote  the post it quotes, in the same shape
 *    note   a sentence of ours about what this sheet cannot show
 *    cut    true when the network only gave the beginning of the text */
export function makePost({ id, source, url, author, text, time, counts: numbers = {}, links = [], images = [], embed = null, lang, title, card, quote, note, cut }) {
  const all = prose(text), said = whole(all, LONGEST_TEXT), tooLong = said.length < all.length;
  const page = card && address(card.url);
  return {
    id: String(id), source, url: address(url), author: authorOf(author), text: tooLong ? `${said}\u2026` : said, time: moment(time), counts: counts(numbers),
    links: linksOf(links, said), images: picturesOf(images), embed,
    ...(typeof lang === 'string' && /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(lang) && { lang }),
    ...(title && said.startsWith(title) && { title }),
    ...(page && { card: { url: page, title: line(card.title) || shortAddress(page), description: line(card.description, 400), image: address(card.image) } }),
    ...(quote && { quote }),
    ...(note && { note }),
    ...((cut || tooLong) && { cut: true }),
  };
}

/** @returns {Profile}  `note` as above: what this house cannot show, and why */
export function makeProfile({ id, source, name, handle, url, avatar = null, banner = null, bio = '', counts: numbers = {}, links = [], posts = [], note }) {
  const said = prose(bio).trim();
  return {
    id: String(id), source, name: line(name, 120) || line(handle, 120), handle: line(handle, 260), url: address(url), avatar: address(avatar), banner: address(banner),
    bio: whole(said, 4000), counts: counts(numbers), links: linksOf(links, said), posts, ...(note && { note }),
  };
}
