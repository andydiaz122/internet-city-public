// What somebody typed in the address bar means: a site, a person, a post, a place in the city, or a search.
import { SITES } from './sites.js';
import { ARMS } from '../world/plan.js';
import { GARDENS, NAMED } from '../world/quarters/plan.js';

const named = [...Object.values(ARMS), ...Object.values(NAMED)];
const PLACES = { square: 'square', 'x square': 'square', home: 'home', ...Object.fromEntries(named.flatMap((a) => [[a.name.toLowerCase(), a.id], [a.name.toLowerCase().replace(/^the /, ''), a.id], [a.id, a.id]])) };
/** The city's own addresses, as its address line shows them: internet://square, internet://timeline/2012, internet://.com/34 (metres up the street),
 *  internet://gardens/3 (the third gate), internet://registry/proofs (a page there, which a part in features/ knows). internet://town/bar is a house of the small town. */
const OWN = /^internet:\/\/([^/?#\s]*)\/?([^?#\s]{0,300})/i;
const CITY = { square: 'square', home: 'home', ...Object.fromEntries(Object.values(ARMS).flatMap((a) => [[a.id, a.id], [`.${a.id}`, a.id]])), ...Object.fromEntries(Object.keys(NAMED).map((id) => [id, id])) };
const FIRST_POST = 2006; // the year the first post on X is from: there The Timeline ends
/** A year with a place on The Timeline. */
const asYear = (text) => (/^\d{4}$/.test(text) && text >= FIRST_POST && text <= new Date().getFullYear() ? { kind: 'place', id: 'timeline', year: Number(text) } : null);
function inTheCity([, name, rest]) {
  const id = CITY[name.toLowerCase()], number = /^\d{1,4}/.exec(rest)?.[0];
  if (name.toLowerCase() === 'town') return { kind: 'place', id: 'town', page: rest.replace(/\/+$/, '').toLowerCase() || 'square' };
  if (!id) return readAddress(name);
  if (id === 'timeline') return asYear(number) || { kind: 'place', id };
  if (number && (ARMS[id] || (id === GARDENS.id && /^\d+\/?$/.test(rest)))) return { kind: 'place', id, at: Number(number) };
  const page = rest.replace(/\/+$/, '');
  return { kind: 'place', id, ...(page && (NAMED[id] || id === 'home') && { page }) };
}

const HOST = /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/i;
const WRITTEN = /^[a-z][a-z0-9+.-]*:\/\//i; // it says itself that it is an address
const MACHINE = /^(\d{1,3}(\.\d{1,3}){3}|\[[0-9a-f:.]+\])(:\d+)?(\/\S*)?$|^[\w.-]*[a-z][\w.-]*:\d{4,5}(\/\S*)?$|^[^\s:@/]+:[^\s@/]+@\S+$/i; // 192.168.0.1, [fe80::1], nas:5000/photos, name:password@nas
const HERE = /^(?:https?:\/\/)?(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1?\])(?=[:/?#]|$)/i; // this computer, also in the ways servers print it when they start
const POST = [
  /^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/[^/]+\/status\/\d+/i,
  /^https?:\/\/bsky\.app\/profile\/[^/]+\/post\/[a-z0-9]+/i,
  /^https?:\/\/news\.ycombinator\.com\/item\?id=\d+/i,
];
const RESERVED = new Set(['home', 'explore', 'search', 'i', 'settings', 'notifications', 'messages', 'login', 'compose', 'intent', 'hashtag', 'about', 'tos', 'privacy', 'jobs']);

/** Second addresses of sites that have a building. */
const ALSO = { 'twitter.com': 'x.com', 'bikenyc.netlify.app': 'bikearoundnyc.com', 'youtu.be': 'youtube.com', 'youtube-nocookie.com': 'youtube.com' };
const nameOf = (url) => { const host = URL.canParse(url) ? new URL(url).host.replace(/^(www|m|mobile)\./, '').replace(/^127\.0\.0\.1:/, 'localhost:') : ''; return ALSO[host] || host; };

const NICKNAMES = { twitter: 'x', windy: 'weather', 'the first web page': 'w3' };

/** The building of an address, as an entry of SITES, or null. A shop that keeps an old copy of a site is not that site's building. */
export const houseOf = (url) => Object.values(SITES).find((s) => s.id !== 'home' && !s.copy && nameOf(s.url) === nameOf(url)) || null;

// The city is a program on this computer itself (npm start, npm run app, or wherever this one runs). Its own address is home.
const OWN_PORTS = new Set(['4646', '4647', globalThis.location?.port].filter(Boolean));

/** Does this address lead to another program on the visitor's computer, such as http://localhost:3000/? */
export function isProgram(link) {
  if (!URL.canParse(link)) return false;
  const { protocol, hostname, port, pathname, search } = new URL(link);
  return /^https?:$/.test(protocol) && /^(localhost|127\.0\.0\.1)$/.test(hostname) && (port ? !OWN_PORTS.has(port) : pathname + search !== '/');
}
function onThisComputer(text) {
  const address = (WRITTEN.test(text) ? text : `http://${text}`).replace(/0\.0\.0\.0|\[::1?\]/, 'localhost');
  if (!URL.canParse(address)) return null;
  return isProgram(address) ? { kind: 'local', url: new URL(address).href } : { kind: 'place', id: 'home' };
}

export function readAddress(input) {
  const text = String(input || '').trim();
  if (!text) return null;
  const plain = text.toLowerCase();
  if (PLACES[plain]) return { kind: 'place', id: PLACES[plain] };
  const own = OWN.exec(text);
  if (own) return inTheCity(own);
  const year = asYear(text);
  if (year) return year;
  const near = HERE.test(text) && onThisComputer(text);
  if (near) return near;

  // @name is X unless the name says otherwise: @name.bsky.social, @name@mastodon.social
  const mastodon = text.match(/^@?([\w.-]+)@([a-z0-9.-]+\.[a-z]{2,})$/i);
  if (mastodon && text.startsWith('@')) return { kind: 'profile', source: 'mastodon', handle: `${mastodon[1]}@${mastodon[2].toLowerCase()}` };
  if (/^@/.test(text)) {
    const name = text.slice(1);
    if (HOST.test(name)) return { kind: 'profile', source: 'bluesky', handle: name.toLowerCase() };
    if (/^\w{1,15}$/.test(name)) return { kind: 'profile', source: 'x', handle: name };
    return { kind: 'search', query: text };
  }

  const known = Object.values(SITES).find((s) => s.name.toLowerCase() === plain || s.id === (NICKNAMES[plain] || plain));
  if (known) return known.id === 'home' ? { kind: 'place', id: 'home' } : { kind: 'site', url: known.url, id: known.id };

  // What is written like an address never becomes words for a search engine, even if it cannot be opened here: it may name a machine
  // at home or hold a password. The city's own program says why it stays shut (server/urlPolicy.mjs).
  const written = WRITTEN.test(text), machine = MACHINE.test(text);
  if (!written && !machine && !/^[^\s/?#]+\.[^\s]+$/.test(text)) return { kind: 'search', query: text };
  const typed = written ? text : `https://${text}`, url = URL.canParse(typed) ? new URL(typed) : null;
  if (written || machine || url?.password) { if (!url || !HOST.test(url.hostname) || url.username || url.password) return { kind: 'site', url: typed }; }
  else if (!url || !HOST.test(url.hostname) || url.username) return { kind: 'search', query: text }; // 3.14, somebody@example.com
  if (POST.some((p) => p.test(url.href))) return { kind: 'post', url: url.href };

  const host = url.hostname.replace(/^(www|mobile)\./, ''), parts = url.pathname.split('/').filter(Boolean);
  if ((host === 'x.com' || host === 'twitter.com') && parts.length === 1 && /^\w{1,15}$/.test(parts[0]) && !RESERVED.has(parts[0].toLowerCase())) return { kind: 'profile', source: 'x', handle: parts[0] };
  if (host === 'bsky.app' && parts[0] === 'profile' && parts.length === 2) return { kind: 'profile', source: 'bluesky', handle: parts[1].toLowerCase() };

  const same = houseOf(url.href);
  return same ? { kind: 'site', url: url.pathname === '/' && !url.search ? same.url : url.href, id: same.id } : { kind: 'site', url: url.href };
}

/** What a link on a sheet of paper stands for, where its address alone would say something else: the name of the network is its own page
 *  about this and not the same sheet once more, and people and posts on Mastodon, whose addresses look like those of any site, are
 *  people and posts here, too.  @param sheet the post or profile on the sheet  @returns {object|null} an intent as from readAddress */
export function meaning(link, { source, url, author, posts }) {
  if (link === url) return { kind: 'site', url };
  if (source !== 'mastodon') return null;
  if (link === author?.url) return { kind: 'profile', source, handle: author.handle };
  return posts?.some((post) => post.url === link) ? { kind: 'post', url: link } : null;
}

/** Where a link leads. What Bing finds is linked through its own counter, with the address behind it written in another way. */
export function whereTo(link) {
  const { hostname, pathname, searchParams } = new URL(link), coded = /(^|\.)bing\.com$/.test(hostname) && pathname === '/ck/a' && searchParams.get('u');
  if (!coded) return link;
  try {
    const text = atob(coded.slice(2).replace(/-/g, '+').replace(/_/g, '/'));
    const { protocol, href } = new URL(new TextDecoder().decode(Uint8Array.from(text, (c) => c.charCodeAt(0))));
    return /^https?:$/.test(protocol) ? href : link;
  } catch { return link; }
}
