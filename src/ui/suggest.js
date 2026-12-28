// What somebody may mean who has typed this much. The first row is always what Enter does, the others are offers.
import { plain, simple } from './words.js';
import { sayAddress } from './addressText.js';

const MOST = 5; // offers from the city itself
const LONGEST = 80; // letters: whoever typed more than this is not looking for a shop by name
const LONGEST_ADDRESS = 2048;
const SURE = 2; // the last rank at which the city goes there on Enter instead of searching: the name or the address begins with what was typed
const FEWEST = 3; // letters: before that anything could be meant
const NETWORK = { x: 'X', bluesky: 'Bluesky', mastodon: 'Mastodon', github: 'GitHub' };

/** The slips of paper the city has, with their keys. */
export const SLIPS = [
  { id: 'map', name: 'Map', line: 'The whole city on one sheet', key: 'M' },
  { id: 'wardrobe', name: 'Wardrobe', line: 'Clothes, hair and your name', key: 'C' },
  { id: 'talk', name: 'Talk', line: 'Say something to the people around you', key: 'T' },
  { id: 'settings', name: 'Settings', line: 'Sound, picture and movement', key: '' },
  { id: 'help', name: 'Help', line: 'The keys', key: 'H' },
];

/** Everything in the city that has a name, read afresh each time because buildings come and go.
 *  @param {{name:string, line?:string, intent:object, address:string}[]} o.pages  the desks and gates that the parts in features/ have a page for */
export function entriesOf({ sites, arms, quarters = {}, pages = [], visited = () => false }) {
  const list = [{ kind: 'place', id: 'square', name: 'X Square', line: 'Where the streets meet', address: 'internet://square', intent: { kind: 'place', id: 'square' } }];
  for (const arm of Object.values(arms || {})) list.push({ kind: 'place', id: arm.id, name: arm.name, line: arm.line, address: `internet://${{ com: '.com', org: '.org' }[arm.id] || arm.id}`, intent: { kind: 'place', id: arm.id } });
  for (const { id, name, line } of Object.values(quarters)) list.push({ kind: 'place', id, name, line, address: `internet://${id}`, intent: { kind: 'place', id } });
  for (const { name, line = '', address, intent } of pages) list.push({ kind: 'place', id: address, name: plain(name, 60), line: plain(line, 90), address, intent });
  for (const site of Object.values(sites || {})) {
    const home = site.id === 'home';
    list.push({ kind: home ? 'place' : 'site', id: site.id, name: plain(site.name, 60) || sayAddress(site.url), line: plain(site.line, 90), address: home ? '127.0.0.1' : site.url, visited: visited(site.id), intent: home ? { kind: 'place', id: 'home' } : site.copy ? { kind: 'site', url: site.url, id: site.id } : null });
  }
  for (const slip of SLIPS) list.push({ ...slip, kind: 'slip', open: slip.id });
  return list;
}

function prepare(entry) {
  const name = simple(entry.name), words = name.split(' '), bare = words[0] === 'the' && words.length > 1 ? words.slice(1) : words;
  let host = '';
  if (/^https?:/.test(entry.address || '')) try { host = new URL(entry.address).hostname.replace(/^www\./, ''); } catch { /* an entry without a usable address is still found by name */ }
  return {
    entry, words, host, id: String(entry.id).toLowerCase(), whole: [words.join(''), bare.join('')],
    labels: host.split('.').slice(0, -1).flatMap((l) => l.split('-')).filter(Boolean),
    line: simple(entry.line).split(' ').filter(Boolean),
  };
}

const begins = (words, start) => words.some((w) => w.startsWith(start));

/** Lower is better; Infinity is no match. Every step is a reason a person would accept. */
function rank(k, q) {
  if (k.whole.includes(q.whole) || k.id === q.whole || (k.host && k.host === q.raw)) return 0;
  if (k.whole.some((w) => w.startsWith(q.whole))) return 1;
  if (k.host && (k.host.startsWith(q.raw) || begins(k.labels, q.raw))) return 2;
  if (q.words.every((w) => begins(k.words, w))) return 3;
  if (q.words.every((w) => begins(k.labels, w))) return 4;
  if (q.whole.length >= 3 && q.words.every((w) => begins(k.words, w) || begins(k.labels, w) || begins(k.line, w))) return 5;
  if (q.whole.length >= 3 && (k.whole[0].includes(q.whole) || (k.host && k.host.replace(/\./g, '').includes(q.whole)))) return 6;
  return Infinity;
}
const nearly = (k, q) => q.words.every((w) => begins(k.words, w) || begins(k.labels, w) || [...k.words, ...k.labels, ...k.whole].some((t) => closeStart(w, t)));

/** Is `typed` the beginning of `word`, apart from one slip of the finger (two in a long word)? The first letter has to be right. */
function closeStart(typed, word) {
  const n = typed.length, allowed = n >= 8 ? 2 : n >= 4 ? 1 : 0;
  if (!allowed || n > 24 || word.length < n - allowed) return false;
  if (typed[0] !== word[0] && !(typed[0] === word[1] && typed[1] === word[0])) return false;
  const target = word.slice(0, n + allowed), m = target.length;
  let older = null, old = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) {
    const row = [i];
    for (let j = 1; j <= m; j++) {
      const change = typed[i - 1] === target[j - 1] ? 0 : 1;
      row[j] = Math.min(old[j] + 1, row[j - 1] + 1, old[j - 1] + change);
      if (older && typed[i - 1] === target[j - 2] && typed[i - 2] === target[j - 1]) row[j] = Math.min(row[j], older[j - 2] + 1);
    }
    older = old; old = row;
  }
  return Math.min(...old) <= allowed;
}

/** @returns {((text:string, most?:number) => object[]) & {sure:(text:string) => object|null}} find: what may be meant, the best first. sure: the one
 *  entry whose name or address begins with these letters, so that nobody has to type it to its end, or null */
export function createFinder(entries) {
  const known = entries.map(prepare);
  const question = (text) => {
    const raw = String(text).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '');
    const words = raw.length > LONGEST ? [] : simple(raw).split(' ').filter(Boolean);
    return words.length ? { raw, words, whole: words.join('') } : null;
  };
  function find(text, most = MOST) {
    const q = question(text);
    if (!q) return [];
    let found = known.map((k, at) => ({ k, at, rank: rank(k, q) })).filter((f) => f.rank < Infinity);
    if (!found.length) found = known.map((k, at) => ({ k, at, rank: nearly(k, q) ? 9 : Infinity })).filter((f) => f.rank < Infinity);
    return found.sort((a, b) => a.rank - b.rank || a.at - b.at).slice(0, most).map((f) => f.k.entry);
  }
  function sure(text) {
    const q = question(text);
    if (!q || q.whole.length < FEWEST || q.whole === 'the') return null;
    let best = null, least = SURE + 1;
    for (const k of known) { const r = rank(k, q); if (r < least) { best = k.entry; least = r; } }
    return best;
  }
  return Object.assign(find, { sure });
}

/** readAddress, which also knows the slips of paper: their addresses stand at their heads. */
export function readTyped(text, read) {
  const name = /^internet:\/\/([^/?#\s]+)/i.exec(String(text).trim())?.[1].toLowerCase();
  return SLIPS.some((s) => s.id === name) ? { kind: 'slip', id: name } : read(text);
}

const quoted = (text) => `“${plain(text, 48)}”`;

function describe(intent, text, entries, read) {
  const intentOf = (e) => e.intent || (e.open ? null : read(e.address));
  if (intent.kind === 'slip') return { ...entries.find((e) => e.open === intent.id) };
  if (intent.kind === 'search') return { kind: 'web', name: `Search the web for ${quoted(intent.query)}`, intent };
  if (intent.kind === 'post') return { kind: 'post', name: 'Go to the post', address: intent.url, intent };
  if (intent.kind === 'profile') {
    const known = entries.find((e) => e.kind === 'site' && JSON.stringify(intentOf(e)).toLowerCase() === JSON.stringify(intent).toLowerCase());
    if (known) return { ...known, intent };
    const address = { x: `https://x.com/${intent.handle}`, bluesky: `https://bsky.app/profile/${intent.handle}`, mastodon: `https://${intent.handle.split('@')[1]}/@${intent.handle.split('@')[0]}` }[intent.source];
    return { kind: 'person', name: `Visit @${plain(intent.handle, 60)}`, line: `on ${NETWORK[intent.source] || intent.source}`, address, intent };
  }
  if (intent.kind === 'place') {
    const known = entries.find((e) => e.intent && e.intent.id === intent.id && e.intent.page === intent.page);
    if (known) return { ...known, ...(intent.year && { name: `${known.name} in ${intent.year}`, address: `${known.address}/${intent.year}` }), intent };
  }
  const known = intent.id && entries.find((e) => e.kind === 'site' && e.id === intent.id);
  if (known) return { ...known, address: intent.url || known.address, intent };
  return { kind: 'go', name: 'Go to', address: intent.url || text, intent };
}

/** @returns {{kind:string, name:string, line?:string, address?:string, visited?:boolean, intent?:object, open?:string, key?:string}[]} */
export function suggest(text, { find, read, entries }) {
  const typed = String(text).trim().slice(0, LONGEST_ADDRESS).toWellFormed(); // the cut may go through a letter, and half a letter fits in no address
  const first = readTyped(typed, read);
  if (!first) return [];
  const go = (e) => (e.open || e.intent ? e : { ...e, intent: read(e.address) });
  const named = first.kind === 'search' && find.sure(typed);
  const rows = [named ? go(named) : describe(first, typed, entries, read)];
  const inside = first.kind === 'search' && typed.match(/https?:\/\/[^\s<>"'“”]+/i);
  if (inside) { const intent = read(inside[0].replace(/[).,;:!?\]}]+$/, '')); if (intent && intent.kind !== 'search') rows.push(describe(intent, inside[0], entries, read)); }
  for (const e of find(typed)) rows.push(go(e));
  if (first.kind === 'search' || first.id || first.kind === 'slip') {
    const words = first.query || typed;
    if (!/^[a-z]+:\/\//i.test(words)) {
      rows.push({ kind: 'library', name: `Look up ${quoted(words)} in the library`, intent: read(`https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(words)}`) });
      rows.push({ kind: 'web', name: `Search the web for ${quoted(words)}`, intent: { kind: 'search', query: words } });
    }
  }
  const seen = new Set();
  return rows.filter((r) => { const key = JSON.stringify(r.intent || r.open); return !seen.has(key) && seen.add(key); });
}
