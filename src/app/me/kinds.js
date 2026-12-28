// Everything the city may know about its visitor, kind by kind. The vault takes nothing that is not on this list, and the page
// "What this city knows about you" is made from it. No imports from the rest of the city: this file runs in the page and in the server.
import { LIMITS, cleanLook, cleanText } from '../../web/presence/rules.js';

const HOUR = 3_600_000;
const words = (most) => (value) => cleanText(value, most) || null;
/** Plain data only, up to a size and with the fields it cannot do without. What comes back is a copy, so nobody can change it later
 *  behind the vault's back. @param {string} [needs] the names of these fields */
const data = (most, needs = '') => (value) => {
  let text;
  try { text = JSON.stringify(value); } catch { return null; }
  if (text === undefined || text === 'null' || text.length > most) return null;
  const copy = JSON.parse(text);
  return needs.split(' ').every((name) => !name || (copy[name] ?? null) !== null) ? copy : null;
};

/** A key to a language model: one word of plain signs, as it goes into the head of a request. With a space or a line break in it, it is none. */
const pass = (value) => (typeof value?.key === 'string' && /^[!-~]{20,500}$/.test(value.key) ? { to: 'claude', key: value.key } : null);

/** says: what it is, for the visitor. one: there is only one of it, a new one takes its place. most: the oldest beyond that many go;
 *  every kind has one or the other.
 *  start: the page gets it at once and not only when it asks. secret: never leaves the server, not even to our own page.
 *  stays: does not go along in the file for another computer, because whoever finds the file and its password could spend money with it.
 *  clean(value): the value as it may be kept, or null when it cannot be. What the fields mean says docs/FEATURES.md. */
export const KINDS = Object.freeze({
  name: { says: 'What others call you', one: true, start: true, clean: words(LIMITS.name) },
  look: { says: 'What your figure wears', one: true, start: true, clean: cleanLook },
  likeness: { says: 'Your face and build, as numbers', one: true, start: true, clean: data(60_000) },
  settings: { says: 'Sound, picture quality, calm movement', one: true, start: true, clean: data(4_000) },
  visits: { says: 'How often you have been here', one: true, start: true, clean: (n) => (Number.isInteger(n) && n >= 0 ? n : null) },
  town: { says: 'How often you have been to the town', one: true, start: true, clean: (n) => (Number.isInteger(n) && n >= 0 ? n : null) },
  door: { says: 'Doors you have used', most: 200, start: true, clean: data(4_000) },
  house: { says: 'Houses you have built', most: 200, start: true, clean: data(8_000) },
  thread: { says: 'Links you followed from house to house', most: 200, start: true, clean: data(400) },
  // ---- who you are and what you want ----
  answer: { says: 'Your answers to questions', most: 10_000, clean: data(6_000, 'value') },
  fact: { says: 'Facts about you, in your own words', most: 1000, clean: data(3_000, 'kind what') },
  import: { says: 'Files you have brought', most: 200, clean: data(8_000, 'items') },
  forecast: { says: 'What the city expected of you, and what came of it', most: 10_000, clean: data(2_000, 'question stranger city') },
  goal: { says: 'Goals you have asked about', most: 50, start: true, clean: data(20_000, 'words') },
  record: { says: 'How often you have managed something before', most: 500, clean: data(1_000, 'what tried through') },
  rehearsal: { says: 'What you have rehearsed', most: 500, clean: data(6_000, 'scene') },
  episode: { says: 'Evenings you have played, with what was said and the sheet that came of it', most: 400, clean: data(40_000, 'format room parts') },
  wish: { says: 'What you want to say or be asked, and on which day', most: 200, clean: data(8_000, 'format said') },
  question: { says: 'Which question about you is being tested, since when, the odds you gave, and how many of its evenings are gone', most: 100, clean: data(2_000, 'question since') },
  memory: { says: 'What the people in town remember of what you told them', most: 300, clean: data(1_000, 'what day') },
  proof: { says: 'What you have proved about yourself', most: 200, clean: data(8_000, 'what with') },
  // ---- what you like ----
  signal: { says: 'What you opened, kept, or wanted less of', most: 2000, clean: data(1_000, 'item what') },
  rule: { says: 'What you want to see more of, less of, or never', most: 500, start: true, clean: data(600, 'what of name') },
  seen: { says: 'What the streets have shown you already', one: true, clean: data(200_000) },
  // ---- others ----
  person: { says: 'Public profiles you have added', most: 500, start: true, clean: data(4_000, 'name accounts') },
  met: { says: 'People you have met', most: 1000, start: true, clean: data(1_000, 'name') },
  club: { says: 'Clubs you belong to', most: 200, start: true, clean: data(40_000, 'name role') },
  table: { says: 'Tables of your clubs, with what was said there', most: 300, clean: data(300_000, 'club') },
  world: { says: 'Worlds you have joined', most: 200, start: true, clean: data(8_000, 'address') },
  sent: { says: 'What has left this computer', most: 2000, clean: data(1_000, 'to what') },
  // ---- the rest ----
  note: { says: 'What parts of the city have noted for themselves', most: 1000, clean: data(100_000) },
  key: { says: 'The keys by which worlds and clubs know you', one: true, secret: true, clean: data(100_000) },
  pass: { says: 'Your key to a language model', one: true, secret: true, stays: true, clean: pass },
});

/** Where an entry can come from. Taking a source out removes everything that came from it.
 *  own: made by using the city, so there is nothing to plug in. */
export const SOURCES = Object.freeze({
  you: { title: 'What you told the city', own: true },
  questions: { title: 'Your answers to the city’s questions', own: true },
  practice: { title: 'Your rehearsals', own: true },
  walking: { title: 'Your walks through the city', own: true },
  proofs: { title: 'Your proofs', own: true },
  clubs: { title: 'Your clubs', own: true },
  others: { title: 'People and worlds you met', own: true },
  keys: { title: 'The keys by which worlds and clubs know you', own: true },
  photos: { title: 'Your photographs' },
  calendar: { title: 'Your calendar' },
  cv: { title: 'Your curriculum vitae' },
  linkedin: { title: 'Your LinkedIn export' },
  github: { title: 'Your projects on GitHub' },
  goodreads: { title: 'Your books from Goodreads' },
  letterboxd: { title: 'Your films from Letterboxd' },
  youtube: { title: 'Your YouTube history' },
  spotify: { title: 'Your Spotify history' },
  x: { title: 'Your X archive' },
  netflix: { title: 'Your Netflix history' },
  browser: { title: 'Your browser history' },
});

/** An entry as it may be kept, or null. */
export function cleanEntry({ kind, source, value, id, at }, now = Date.now()) {
  const rule = Object.hasOwn(KINDS, kind) && KINDS[kind];
  if (!rule || !Object.hasOwn(SOURCES, source)) return null;
  const kept = rule.clean(value), when = Number.isFinite(at) && at > 0 && at <= now + HOUR ? Math.round(at) : now;
  if (kept === null) return null;
  return { id: rule.one ? kind : typeof id === 'string' && id && id.length <= 300 ? id : null, kind, source, at: when, value: kept };
}
