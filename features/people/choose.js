// Who walks in the street today: those the visitor has added, then those from subjects the visitor wants more of, then whoever the lot falls on. Nobody two days
// in a row, and nobody the visitor has sent away.
import { keyOf } from './address.js';

export const MOST = 8, EACH = 6, NEW = 2; // figures in one city; how many of them carry boards, and how many do not; places the lot always keeps, or a visitor would only ever meet what they have named
const plain = (value) => String(value ?? '').trim().toLowerCase().replace(/^@/, '');

/** Numbers from 0 to 1 that depend only on the text they start from. */
function lottery(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const holds = (rule, day) => !rule.until || rule.until >= day;
/** Has the visitor sent this one away? */
export const sentAway = (one, rules, day) => rules.some((r) => (r.what === 'never' || r.what === 'less') && r.of === 'author' && holds(r, day) && [plain(one.handle), plain(one.name), keyOf(one)].includes(plain(r.name)));

/** @param {{people:{name:string, network:string, handle:string, fields?:string[], added?:boolean, organisation?:boolean}[], rules?:object[], met?:{day:string, keys:string[]}[], day:string, most?:number}} o
 *    met: who walked on which day; what it says about `day` itself is kept, so that nobody disappears when something else is added
 *  @returns {{person:object, key:string, why:string}[]} */
export function chooseToday({ people, rules = [], met = [], day, most = MOST }) {
  const before = new Date(Date.parse(day) - 864e5).toISOString().slice(0, 10), of = (d) => new Set(met.filter((m) => m.day === d).flatMap((m) => m.keys)), yesterday = of(before), today = of(day), taken = new Set(), chosen = [];
  const rnd = lottery(day), all = people.filter((p) => !sentAway(p, rules, day)).map((person) => ({ person, key: keyOf(person) })).sort((a, b) => (a.key < b.key ? -1 : 1)).map((x) => ({ ...x, lot: rnd() })).sort((a, b) => a.lot - b.lot);
  const free = all.filter((x) => today.has(x.key) || !yesterday.has(x.key) || x.person.network === 'invented'), // a demonstration is there every day
    subjects = rules.filter((r) => r.what === 'more' && r.of === 'subject' && holds(r, day)).map((r) => plain(r.name));
  const subject = (x) => subjects.find((s) => (x.person.fields ?? []).some((f) => plain(f) === s));
  const take = (list, room, why) => { for (const x of list) { if (chosen.length >= room) return; if (taken.has(x.key) || chosen.filter((c) => Boolean(c.person.organisation) === Boolean(x.person.organisation)).length >= EACH) continue; taken.add(x.key); chosen.push({ person: x.person, key: x.key, why: why(x) }); } };
  const reason = (x) => (x.person.added ? 'You have added this profile yourself.' : subject(x) ? `You asked to see more about ${subject(x)}.` : 'The lot fell on this profile today.');
  take(free.filter((x) => x.person.added), most, reason);
  take(free.filter((x) => today.has(x.key)), most, reason);
  take(free.filter(subject), Math.max(chosen.length, most - NEW), reason);
  take(free, most, reason);
  return chosen;
}
