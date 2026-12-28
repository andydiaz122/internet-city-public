// What hangs today. A choice is made once a day for a group of places and then kept, so the street does not change behind anybody's back.
// When the visitor wants less of something, only the places it held are filled again; everything else stays where it was.
import { ELSE, chooseStreet } from './choose.js';
import { cut, hostOf, marksOf, tidy } from './item.js';

const KEPT_DAYS = 60, MOST_SEEN = 150_000; // days and letters: what has hung before, so that nothing comes back too soon

/** A kept choice as it comes out of the vault, or null when it is from another day or cannot be read. What a rule forbids by now is gone. */
export function openDay(value, day, places, rules = []) {
  if (value?.day !== day || !Array.isArray(value.places)) return null;
  const known = new Map(places.map((p) => [p.id, p]));
  const all = value.places.map((x) => ({ place: known.get(x?.place), item: tidy(x?.item), share: cut(x?.share, 60), why: cut(x?.why, 200) })).filter((x) => x.place && x.item), hung = all.filter((x) => !refused(x.item, rules, day));
  return all.length || value.places.length === 0 ? { day, hung, gone: [...(Array.isArray(value.gone) ? value.gone.map(String).slice(0, 500) : []), ...all.filter((x) => !hung.includes(x)).map((x) => x.item.id)] } : null;
}
export const closeDay = ({ day, hung, gone }) => ({ day, gone, places: hung.map(({ place, item, share, why }) => ({ place: place.id, item, share, why })) });

const FEW = 12;
/** A number that depends only on the text. */
const lot = (text) => { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0; };
/** What can matter today: everything about the visitor's subjects, and a dozen drawn by lot from each of the others. Choosing among
 *  all three thousand would hold up a picture or ten. */
export function handful(items, { interests }, past, seed) {
  const mine = new Set(interests.map((i) => i.subject).filter(Boolean)), met = new Set(past.map((s) => s.id)), others = new Map(), found = [];
  for (const item of items) {
    if (item.subject && mine.has(item.subject)) { found.push(item); continue; }
    const key = `${item.subject} ${item.kind === 'product'}`;
    if (!others.has(key)) others.set(key, []);
    others.get(key).push([met.has(item.id) ? 1 : 0, lot(`${seed} ${item.id}`), item]);
  }
  for (const list of others.values()) found.push(...list.sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, FEW).map(([, , item]) => item));
  return found;
}

/** Does one of the visitor's rules keep this item away? Asked of the chooser itself, so there is only one opinion about it. */
const refused = (item, rules, day) => rules.length > 0 && chooseStreet({ items: [item], places: [{ id: 'x', kind: 'case' }], rules, day, seed: 0 }).length === 0;

/** Chooses for a whole group, or fills again only what is empty or no longer wanted.
 *  @param {{items:object[], places:object[], wishes:object, seen:object[], day:string, seed:string, before?:{hung:object[], gone:string[]}|null}} o  before: what hangs already
 *  @returns {{day:string, hung:{place, item, share, why}[], gone:string[]}} gone: what was taken away today, it does not come back */
export function chooseDay({ items, places, wishes, seen, day, seed, before = null }) {
  const past = seen.filter((s) => s && s.day !== day), ask = (o) => chooseStreet({ items: handful(items, wishes, past, `${seed} ${day}`), places, interests: wishes.interests, rules: wishes.rules, seen: past, day, seed, tuning: wishes.tuning, ...o });
  if (!before) return { day, hung: ask({}), gone: [] };
  const stay = before.hung.filter((x) => !refused(x.item, wishes.rules, day)), gone = [...new Set([...before.gone, ...before.hung.filter((x) => !stay.includes(x)).map((x) => x.item.id)])];
  const free = places.filter((p) => !stay.some((x) => x.place.id === p.id));
  if (!free.length) return { day, hung: stay, gone };
  // What hangs elsewhere on the street, or was sent away today, is out of the question, and so is everybody it is from.
  const names = (item) => { const a = item.author; return (a && typeof a === 'object' ? [a.handle, a.name] : [a || hostOf(item.url)]).map((n) => String(n || '').trim().toLowerCase().replace(/^@/, '')).filter(Boolean); };
  const taken = new Set(stay.flatMap((x) => names(x.item))), ids = new Set([...gone, ...stay.map((x) => x.item.id)]), marks = new Set(stay.flatMap((x) => marksOf(x.item)));
  const left = handful(items.filter((i) => !ids.has(i.id) && !names(i).some((n) => taken.has(n)) && !marksOf(i).some((m) => marks.has(m))), wishes, past, `${seed} ${day} ${gone.length}`);
  // The place keeps its part in the street: one that was drawn by lot is drawn again, one for a subject gets that subject again if it is still wanted.
  const share = new Map(before.hung.map((x) => [x.place.id, x.share])), more = [];
  for (const place of free) {
    const was = share.get(place.id), still = wishes.interests.find((i) => i.subject && i.subject === was), pool = left.filter((i) => !more.some((m) => m.item.id === i.id || m.item.url === i.url || names(m.item).some((n) => names(i).includes(n))));
    const tries = [still && { interests: [still], tuning: { ...wishes.tuning, kept: 0 }, items: pool.filter((i) => i.subject === was) }, was === ELSE && { tuning: { ...wishes.tuning, kept: 1 }, items: pool.filter((i) => !wishes.interests.some((w) => w.subject === i.subject)) }, {}].filter(Boolean);
    const [found] = tries.reduce((got, o) => (got.length ? got : ask({ items: pool, places: [place], seed: `${seed} ${gone.length}`, ...o })), []);
    if (found) more.push({ ...found, place });
  }
  return { day, hung: places.flatMap((p) => [...stay, ...more].filter((x) => x.place.id === p.id)), gone };
}

/** Adds what hangs today to the list of what has hung. The vault takes a list of a certain length, so the oldest go first. */
export function remember(seen, hung, day) {
  const from = Date.parse(day) - KEPT_DAYS * 864e5, old = (Array.isArray(seen) ? seen : []).filter((s) => s && s.id && Date.parse(s.day) >= from), met = new Set(old.map((s) => s.id));
  let list = [...old, ...hung.filter((x) => !met.has(x.item.id)).map(({ item }) => ({ id: item.id, author: (typeof item.author === 'object' ? item.author.handle || item.author.name : item.author) || hostOf(item.url), day }))];
  while (JSON.stringify(list).length > MOST_SEEN) list = list.slice(Math.ceil(list.length / 10));
  return list;
}
/** How many of the shelves of a subject there are, for the card that says why something hangs here. */
export const alike = (shelves, topic) => shelves.filter((s) => s.topic === topic).length;
