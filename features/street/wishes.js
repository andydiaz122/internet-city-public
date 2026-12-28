// What the entries in the visitor's vault mean for the choice: what was asked for, what is not wanted, what the city has learned from
// walking and how much surprise there should be. Nothing concluded is ever kept: it is worked out anew from the entries each time, so
// whoever takes an entry away takes along what followed from it.
import { learnFrom } from './choose.js';
import { hostOf } from './item.js';

export const MOST_SUBJECTS = 5, NEEDED = 3;
const MOST_LEARNED = 6; // learned subjects that take part in the choice, the strongest
export const SURPRISE = Object.freeze({ least: 1, usual: 4, most: 10, of: 15 }); // places out of 15 that go by lot
export const SETTINGS = 'street/settings';
const DAY = 864e5, EVENTS = new Set(['opened', 'stayed', 'saved', 'less']);
/** Never offered as a subject and never learned from: what somebody opens there can say something about their health. Such posters may still hang by lot. */
const NOT_LEARNED = new Set(['medicine', 'general']);
const plain = (text) => String(text ?? '').trim().toLowerCase();

export const dayOf = (now) => { const d = new Date(now); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const dayAfter = (day, days) => new Date(Date.parse(day) + days * DAY).toISOString().slice(0, 10);

/** Who a poster is from, as a rule needs it. Where nobody is named, the site stands for them. */
export function whoOf(item) {
  const { author } = item, named = author && typeof author === 'object' ? { name: author.name || author.handle, ...(author.handle && { handle: author.handle }) } : author ? { name: String(author) } : null;
  return named?.name ? named : { name: hostOf(item.url) || item.shelf };
}
export const ruleAbout = {
  /** "Less of this" and "Never this author" are one and the same: whoever does not want this will not want the next one either. */
  author: (item) => ({ what: 'never', of: 'author', ...whoOf(item) }),
  subject: (subject, until) => ({ what: 'less', of: 'subject', name: subject, ...(until && { until }) }),
  more: (subject) => ({ what: 'more', of: 'subject', name: subject }),
};
/** What a rule says, in the words of a sentence. */
export function said({ what, of, name, until }) {
  if (what === 'more') return `More about ${name}`;
  const about = { subject: `about ${name}`, author: `from ${name}`, source: `from the shelf ${name}`, item: 'like one poster', words: `with the words “${name}”` }[of] || `about ${name}`;
  return `Nothing ${about}${until ? ` until ${until}` : ''}`;
}

/** One rule of the vault as choose.js reads it, or null where it means nothing here. */
function toRule({ what, of, name, handle, until }) {
  if (what === 'more' || !name) return null;
  const last = typeof until === 'string' && /^\d{4}-\d\d-\d\d$/.test(until) && !Number.isNaN(Date.parse(until)) ? { until } : {};
  if (of === 'subject') return { subject: String(name), ...last };
  if (of === 'author') return { author: handle ? { name: String(name), handle: String(handle) } : String(name), ...last };
  if (of === 'source') return { shelf: String(name), ...last };
  return of === 'words' && /[\p{L}\p{N}]{2}/u.test(name) ? { words: String(name), ...last } : null;
}
const usable = (rule) => !rule.author || /[^\s@]/.test(typeof rule.author === 'string' ? rule.author : `${rule.author.name}${rule.author.handle ?? ''}`);

export const settingsFrom = (notes) => settingsOf(notes.find((note) => note.id === SETTINGS)?.value);
/** What me.alter needs to change one of the two and leave the other alone. @param {{surprise?:number, word?:string, since?:number}} what */
export const altered = (what) => (value) => {
  const { surprise, forgotten } = settingsOf(value);
  if (!what.word) return { surprise: what.surprise, forgotten };
  return { surprise, forgotten: Object.fromEntries([...Object.entries(forgotten).filter(([word]) => word !== what.word).slice(-999), [what.word, what.since]]) };
};
function settingsOf(value) {
  value ??= {};
  const n = Math.round(Number(value.surprise));
  return { surprise: value.surprise !== undefined && Number.isFinite(n) ? Math.max(SURPRISE.least, Math.min(SURPRISE.most, n)) : SURPRISE.usual, forgotten: value.forgotten && typeof value.forgotten === 'object' ? value.forgotten : {} };
}

/** What walking has taught, from all signals in the order in which they came. A word the visitor has struck out stays out until it is met again. */
export function learnedFrom(signals, forgotten = {}) {
  const lastMet = new Map();
  let interests = [];
  for (const { value, at } of [...signals].sort((a, b) => a.at - b.at)) {
    if (!value || !EVENTS.has(value.what)) continue;
    const subject = NOT_LEARNED.has(plain(value.subject)) ? null : value.subject, seconds = Number(value.seconds);
    if (plain(value.subject) === 'medicine') continue;
    const item = { id: String(value.item), subject, title: String(value.title ?? '') };
    interests = learnFrom(interests, { kind: value.what, item, ...(Number.isFinite(seconds) && seconds >= 0 && { seconds }) });
    if (value.what !== 'less') for (const word of [plain(subject), ...(plain(value.title).normalize('NFKC').match(/[\p{L}\p{N}]{2,}/gu) ?? [])]) if (word) lastMet.set(word, at);
  }
  return interests.filter((i) => { const name = plain(i.subject || i.words); return !(forgotten[`${i.subject ? 'subject' : 'word'} ${name}`] >= (lastMet.get(name) ?? 0)); });
}

/** Words that say nothing by themselves are not shown and not used: "the" is in half of all titles. */
const EMPTY = new Set('the and for with that this from have has are was were you your not but all can will its his her our out how why what when who into more than then them they their there about after before over under one two new now just like get got make made use using very been being also only some any each other such would could should does did done here where which while because between through during without within a an of in on at to is it as be by or we us me my he she do if no so up http https www com org net der die das und ein eine ist nicht mit von les des est une que los las por con para'.split(' '));
export const telling = (words) => words.length > 2 && !EMPTY.has(words) && !/^\d+$/.test(words);

/** Everything chooseStreet needs to know about the visitor.
 *  @param {{rules:object[], signals:object[], notes:object[]}} entries  as they lie in the vault: { id, at, value } */
export function wishesFrom({ rules = [], signals = [], notes = [] }) {
  const settings = settingsFrom(notes), values = rules.map((entry) => entry.value).filter(Boolean);
  const asked = [...new Set(values.filter((r) => r.what === 'more' && r.of === 'subject' && r.name).map((r) => plain(r.name)))].map((subject) => ({ subject, weight: 1, from: 'asked' }));
  const learned = learnedFrom(signals, settings.forgotten).filter((i) => i.subject || telling(i.words));
  return { asked, learned, interests: [...asked, ...learned.filter((i) => i.subject).slice(0, MOST_LEARNED), ...learned.filter((i) => i.words)], rules: values.map(toRule).filter((r) => r && usable(r)), surprise: settings.surprise, tuning: { kept: settings.surprise / SURPRISE.of } };
}
/** The subjects of the shelves, the ones with the most shelves first, for the question on the first visit. */
export function subjectsOf(shelves) {
  const count = new Map();
  for (const { topic } of shelves) if (topic && !NOT_LEARNED.has(topic)) count.set(topic, (count.get(topic) ?? 0) + 1);
  return [...count].map(([name, n]) => ({ name, shelves: n })).sort((a, b) => b.shelves - a.shelves || a.name.localeCompare(b.name));
}
