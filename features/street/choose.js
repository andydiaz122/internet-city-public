// What hangs in the poster cases, on the advertising columns and on the market stalls. Every city fetches the same whole shelves;
// the choice is made here, on the visitor's own computer, from what the visitor asked for and opened. The public score of an item
// is never read: it says how often a thing was shown and pushed elsewhere, and it can be bought.

export const ELSE = 'something else';
export const TUNING = Object.freeze({
  kept: 4 / 19,    // part of the street for subjects the visitor has not named: without it nothing new is ever found
  perShelf: 3,     // most from one shelf in one street
  rest: 3,         // days an author waits before hanging again, as long as somebody else is there
  quarrels: 1,     // most items with hot words in one street
  opened: 1, saved: 2, stayed: 0.1, // what an event teaches (staying: for each minute); staying never lifts anything above one opening
  halfLife: 25,    // openings after which something learned counts half
  learnedMost: 5,  // a learned subject weighs at most this much, where all that was asked for weighs 10 and one opening 1
  words: 300,      // learned words that are remembered
});
const ASKED = 10, DAY = 864e5, LEARNED = new Set(['opened', 'saved', 'stayed']), EVENTS = new Set([...LEARNED, 'less']);
const KINDS = new Set(['post', 'video', 'link', 'product']), PLACES = new Set(['case', 'column', 'stall']);
/** Words of anger. A short list on purpose: it may miss a quarrel, but it rarely calls a calm sentence one. */
const HOT = /\b(outrag\w*|furious|slam(s|med)|destroys?|disgrac\w*|shameful|idiots?|morons?|traitors?|scum|boycott\w*|fascists?|nazis?|culture wars?|hate(s|d|rs|ful)?|disgusting|pathetic|meltdown|backlash|feud|rant)\b/i;

const plain = (value) => String(value ?? '').trim().toLowerCase();
const wordsOf = (text) => plain(text).normalize('NFKC').match(/[\p{L}\p{N}]{2,}/gu) ?? [];
/** What an author goes by: handle and name, however they are written. Where nobody is named, the site or the shelf stands for them. */
const namesOf = (author) => [...new Set((author && typeof author === 'object' ? [author.handle, author.name] : [author]).map((n) => plain(n).replace(/\s+/g, ' ').replace(/^@/, '')).filter(Boolean))];
const authorsOf = ({ author, url, shelf }) => { const names = namesOf(author); return names.length ? names : [hostOf(url) || `shelf ${shelf}`]; };
function hostOf(url) { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } }
/** The same page under two addresses that differ only in what trackers and people add. */
function pageOf(url) { try { const u = new URL(url); return `${u.hostname.replace(/^www\./, '')}${u.pathname.replace(/\/$/, '')}${u.search.replace(/[?&]utm_[^&]*/g, '')}`; } catch { return ''; } }
const need = (good, words) => { if (!good) throw new TypeError(words); };
const isDay = (day) => typeof day === 'string' && /^\d{4}-\d\d-\d\d$/.test(day) && !Number.isNaN(Date.parse(day));

/** Numbers from 0 to 1 that depend only on the text they start from. */
function lottery(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const shuffled = (list, rnd) => list.map((x) => [rnd(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

/** @typedef {{id:string, shelf:string, subject?:string|null, author?:string|{handle?:string,name?:string}|null, title?:string, text?:string, url?:string, at?:string|number|null, kind:'post'|'video'|'link'|'product', score?:number, quarrel?:boolean}} Item */
/** @typedef {{subject?:string, words?:string, weight?:number, from?:string}} Interest  from: 'asked', or how it was learned: 'opened', 'saved' */
/** @typedef {{subject?:string, author?:string|{handle?:string,name?:string}, shelf?:string, words?:string, until?:string}} Rule  subject goes by the label of the shelf; until: the last day on which it holds; without one it holds always */

/** Fills the places of one street.
 *  @param {{items:Item[], places:{id:string, kind:'case'|'column'|'stall', arm?:string}[], interests?:Interest[], rules?:Rule[], seen?:(string|{id?:string, author?:Item['author'], day?:string})[], day:string, seed:string|number, tuning?:object}} o
 *    seen: what hung in this visitor's own streets on earlier days (leave today's out, or the street changes during the day)
 *    day:  '2026-12-23'
 *  @returns {{place:object, item:Item, share:string, why:string}[]} in the order of the places; a place for which nothing is left is missing */
export function chooseStreet({ items, places, interests = [], rules = [], seen = [], day, seed, tuning = {} }) {
  check({ items, places, interests, rules, seen, day, seed });
  const t = { ...TUNING, ...tuning }, rnd = lottery(`${seed} ${day}`), taste = new Map(interests.filter((i) => i.words && LEARNED.has(i.from)).map((i) => [plain(i.words), i.weight]));
  const all = known(allowed(factsOf(items), rules, day), taste, seen, day, t, rnd), wishes = wishesOf(interests, all, t), street = { all, wishes, t, rnd, taken: [], authors: new Set(), pages: new Set(), shelves: new Map(), quarrels: 0, count: new Map() };
  const stalls = places.filter((p) => p.kind === 'stall'), walls = places.filter((p) => p.kind !== 'stall');
  fill(street, walls, (f) => f.item.kind !== 'product');
  fill(street, stalls, (f) => f.item.kind === 'product');
  // Stalls without products, or walls without posts, take whatever is left; and a fourth item from one shelf is better than an empty case.
  const empty = () => places.filter((p) => !street.taken.some((x) => x.place === p));
  fill(street, empty(), () => true);
  fill({ ...street, t: { ...t, perShelf: Infinity } }, empty(), () => true);
  const at = new Map(street.taken.map((x) => [x.place, x]));
  return places.filter((p) => at.has(p)).map((p) => at.get(p));
}

function check({ items, places, interests, rules, seen, day, seed }) {
  for (const [name, list] of Object.entries({ items, places, interests, rules, seen })) need(Array.isArray(list), `${name} must be a list.`);
  need(isDay(day), 'day must be a day like 2026-12-23.');
  need(['string', 'number'].includes(typeof seed), 'seed must be a text or a number.');
  for (const i of items) need(i && i.id && i.shelf && KINDS.has(i.kind), 'Every item needs an id, a shelf and a kind: post, video, link or product.');
  for (const p of places) need(p && p.id && PLACES.has(p.kind), 'Every place needs an id and a kind: case, column or stall.');
  for (const i of interests) need(i && (i.subject || i.words) && !(i.weight < 0) && Number.isFinite(i.weight ?? (LEARNED.has(i.from) ? NaN : 1)), 'Every interest needs a subject or words, and a weight that is not negative; what was learned always has one.');
  for (const r of rules) {
    need(r && (r.subject || r.author || r.shelf || r.words) && (r.until === undefined || r.until === null || isDay(r.until)), 'Every rule needs a subject, an author, a shelf or words, and "until" must be a day.');
    // a rule that can never hit anything would be a promise that is not kept
    need(!r.author || (['string', 'object'].includes(typeof r.author) && namesOf(r.author).length > 0), 'A rule about an author needs a name or a handle.');
    need(!r.words || wordsOf(r.words).length > 0, 'A rule about words needs a word of at least two letters.');
  }
}

function factsOf(items) {
  const ids = new Set(), byId = [...items].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)); // the lot must not depend on which shelf happened to arrive first
  return byId.filter(({ id }) => !ids.has(id) && ids.add(id)).map((item) => {
    const text = `${item.title ?? ''} ${item.text ?? ''}`, subject = plain(item.subject);
    return { item, words: new Set(wordsOf(text)), subject: subject === 'general' ? '' : subject, authors: authorsOf(item), page: pageOf(item.url), hot: item.quarrel === true || HOT.test(text) };
  });
}
/** "Less of this" comes before everything else and is no minus in a sum: what a rule names is not there. */
function allowed(facts, rules, day) {
  const holds = (f, w) => f.words.has(w) || f.words.has(`${w}s`) || (w.length > 3 && w.endsWith('s') && f.words.has(w.slice(0, -1))); // "election" also keeps "Elections" away
  const speaksOf = (f, text) => { const words = wordsOf(text); return words.length > 0 && words.every((w) => holds(f, w)); };
  const hits = (r, f) => (r.subject && (f.subject ? f.subject === plain(r.subject) : speaksOf(f, r.subject))) || (r.author && namesOf(r.author).some((n) => f.authors.includes(n))) || (r.shelf && f.item.shelf === r.shelf) || (r.words && speaksOf(f, r.words));
  const now = rules.filter((r) => !r.until || r.until >= day);
  return facts.filter((f) => !now.some((r) => hits(r, f)));
}
/** Adds what this visitor's past says about each item: how near its words are, and whether it or its author hung lately. Best first. */
function known(facts, taste, seen, day, t, rnd) {
  const df = new Map(); for (const f of facts) for (const w of f.words) df.set(w, (df.get(w) ?? 0) + 1);
  const rare = (w) => Math.log(1 + facts.length / df.get(w)) ** 2, ids = new Set(seen.map((s) => (typeof s === 'string' ? s : s.id))), today = Date.parse(day);
  const tired = new Set(seen.filter((s) => s.author && s.day && today - Date.parse(s.day) <= t.rest * DAY).flatMap((s) => namesOf(s.author)));
  const like = (f) => { let sum = 0, size = 0; for (const w of f.words) { const r = rare(w); size += r; if (taste.has(w)) sum += (taste.get(w) > 1 ? 1 + Math.log(taste.get(w)) : taste.get(w)) * r; } return size ? sum / Math.sqrt(size) : 0; };
  return shuffled(facts, rnd).map((f) => ({ ...f, like: like(f), later: ids.has(f.item.id) ? 2 : f.authors.some((a) => tired.has(a)) ? 1 : 0 })).sort((a, b) => a.later - b.later || b.like - a.like);
}

/** What the visitor wants, as shares that add up to 1. What was asked for stays as it was asked for; learned subjects are added beside it. */
function wishesOf(interests, facts, t) {
  const asked = interests.filter((i) => !LEARNED.has(i.from) && (i.weight ?? 1) > 0), sum = asked.reduce((n, i) => n + (i.weight ?? 1), 0), wishes = new Map();
  const add = (name, weight, more) => { if (weight > 0) wishes.set(name, { name, weight: weight + (wishes.get(name)?.weight ?? 0), ...more }); };
  for (const i of asked) { const words = !i.subject && wordsOf(i.words); add(plain(i.subject || i.words), ASKED * (i.weight ?? 1) / sum, { fits: words ? (f) => words.length > 0 && words.every((w) => f.words.has(w)) : (f) => f.subject === plain(i.subject), why: words ? `You asked for the words “${i.words}”, and they are in it.` : `You asked for ${i.subject}.` }); }
  for (const i of interests) if (i.subject && LEARNED.has(i.from) && !wishes.has(plain(i.subject))) add(plain(i.subject), Math.min(t.learnedMost, i.weight), { fits: (f) => f.subject === plain(i.subject), why: `You have opened things about ${i.subject} before.` });
  if (wishes.size) return [...wishes.values()];
  return [...new Set(facts.map((f) => f.subject).filter(Boolean))].sort().map((name) => ({ name, weight: 1, open: true, fits: (f) => f.subject === name, why: 'You have not named a subject yet, so all of them take turns.' }));
}

const free = (s) => (f) => !f.authors.some((a) => s.authors.has(a)) && !(f.page && s.pages.has(f.page)) && (s.shelves.get(f.item.shelf) ?? 0) < s.t.perShelf && !(f.hot && s.quarrels >= s.t.quarrels);
/** Fills some places with the items that suit them: first the shares, then the kept places, then what is left. */
function fill(s, places, suits) {
  const left = shuffled(places, s.rnd), pool = s.all.filter(suits), open = s.wishes[0]?.open, main = open ? left.length : left.length - Math.round(left.length * s.t.kept);
  const hang = (f, share, why) => { s.taken.push({ place: left.pop(), item: f.item, share, why }); for (const a of f.authors) s.authors.add(a); if (f.page) s.pages.add(f.page); s.shelves.set(f.item.shelf, (s.shelves.get(f.item.shelf) ?? 0) + 1); if (f.hot) s.quarrels++; s.count.set(share === ELSE ? f.subject : share, (s.count.get(share === ELSE ? f.subject : share) ?? 0) + 1); };
  const next = (fits, from = pool) => { const can = free(s); return from.find((f) => fits(f) && can(f)); }, n = (name) => s.count.get(name) ?? 0;
  for (let i = 0; i < main; i++) {
    const turn = shuffled(s.wishes, s.rnd).sort((a, b) => b.weight / (n(b.name) + 1) - a.weight / (n(a.name) + 1));
    let f; const wish = turn.find((w) => (f = next(w.fits)));
    if (!wish) break;
    hang(f, wish.name, wish.why);
  }
  // Words of what the visitor already likes would only find more of it here, so the rest hangs by lot: subjects with the fewest places first.
  const drawn = shuffled(pool, s.rnd).sort((a, b) => a.later - b.later);
  while (left.length) {
    const wished = (f) => s.wishes.some((w) => w.fits(f)), can = free(s), rest = shuffled([...new Set(pool.filter((f) => can(f) && !wished(f)).map((f) => f.subject))], s.rnd).sort((a, b) => n(a) - n(b));
    const other = rest.length > 0 && next((f) => f.subject === rest[0] && !wished(f), drawn), f = other || next(() => true);
    if (!f) return;
    const wish = other ? null : s.wishes.find((w) => w.fits(f));
    if (wish) hang(f, wish.name, wish.why); else hang(f, ELSE, f.subject ? `Something else: you have not asked for ${f.subject}.` : 'Something else: its shelf has no subject.');
  }
}

/** What the visitor does teaches the city, a little and in the open: the answer is a new list of interests that can be read, changed and thrown away.
 *  Being shown a thing teaches nothing, and staying in front of it only keeps alive what an opening has begun.
 *  @param {Interest[]} interests
 *  @param {{kind:'opened'|'stayed'|'saved'|'less', item:Item, seconds?:number}} event  seconds: how long the visitor stayed
 *  @returns {Interest[]} what was asked for as it was, then what was learned, the strongest first */
export function learnFrom(interests, event, tuning = {}) {
  need(Array.isArray(interests), 'interests must be a list.');
  need(event && EVENTS.has(event.kind) && event.item, 'An event needs a kind (opened, stayed, saved or less) and an item.');
  need(event.seconds === undefined || event.seconds >= 0, 'seconds must be a number that is not negative.');
  const t = { ...TUNING, ...tuning }, { kind, item } = event, step = { opened: t.opened, saved: t.saved, stayed: t.stayed * (event.seconds ?? 0) / 60, less: -t.opened }[kind];
  const hold = kind === 'opened' ? 0.5 ** (1 / t.halfLife) : 1, begins = kind === 'opened' || kind === 'saved', isAsked = (i) => !LEARNED.has(i.from), asked = interests.filter(isAsked);
  const subject = plain(item.subject) === 'general' ? '' : plain(item.subject), words = new Set(wordsOf(`${item.title ?? ''} ${String(item.text ?? '').slice(0, 300)}`)), met = new Set();
  const old = interests.filter((i) => !isAsked(i)).map((i) => {
    const name = plain(i.subject || i.words), hit = i.subject ? name === subject : words.has(name);
    if (hit) met.add(`${i.subject ? 's' : 'w'} ${name}`);
    const weight = i.weight * hold, more = weight + (hit ? step : 0);
    return { ...i, weight: kind === 'stayed' ? Math.max(weight, Math.min(t.opened, more)) : more, ...(hit && kind === 'saved' && { from: 'saved' }) };
  });
  const fresh = begins ? [...(subject && !met.has(`s ${subject}`) && !asked.some((i) => plain(i.subject) === subject) ? [{ subject, weight: step, from: kind }] : []), ...[...words].filter((w) => !met.has(`w ${w}`)).map((w) => ({ words: w, weight: step, from: kind }))] : [];
  const learned = [...old, ...fresh].filter((i) => i.weight > 0.05).sort((a, b) => b.weight - a.weight), most = learned.filter((i) => i.words).slice(0, t.words);
  return [...asked, ...learned.filter((i) => i.subject), ...most];
}
