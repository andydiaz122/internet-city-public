// What the page knows of the clubs: worked out from the visitor's vault each time, never kept. Pure, so the tests can ask it.
import { look } from './table.js';
import { appearsAt, dayOf } from './tableTime.js';
import { problems } from './door.js';
import { sentence } from './sayings.js';

const GATES = [1, 2, 3, 4, 5, 6], NONE = [];
const valuesOf = (me, kind) => me.all(kind).map((e) => e.value).filter((v) => v && typeof v === 'object');
const hasClock = (zone) => { try { dayOf(zone, 0); return true; } catch { return false; } };
const isClub = (c) => typeof c?.id === 'string' && typeof c.name === 'string' && Array.isArray(c.members) && problems(c.rule).length === 0 && hasClock(c.zone);
/** What is noted beside the clubs, by club. */
const noted = (me, begins, name) => new Map(me.all('note').filter((e) => String(e.id).startsWith(begins) && Array.isArray(e.value?.[name])).map((e) => [e.value.club, e.value[name].filter((v) => v && typeof v === 'object')]));
const isWay = (w) => typeof w?.id === 'string' && typeof w.invitation?.name === 'string' && problems(w.invitation.rule).length === 0;

/** @param {{all:(kind:string)=>object[]}} me  @returns clubs and ways in, the newest first. What does not have the right shape is left out. */
export const clubsOf = (me) => { const doors = noted(me, 'clubs-door:', 'door'); return valuesOf(me, 'club').filter(isClub).map((club) => ({ ...club, door: doors.get(club.id) ?? NONE })); };
/** Which claim has let whom into a club, as far as this computer knows. */
export const usedAt = (me, id) => noted(me, 'clubs-used:', 'used').get(id) ?? NONE;
export const waysOf = (me) => me.all('note').filter((e) => String(e.id).startsWith('clubs:')).map((e) => e.value).filter(isWay);
export const tableOf = (me, id) => valuesOf(me, 'table').find((t) => t.club === id)?.state ?? null;
/** The table as this visitor sees it, or null when it is not there or damaged. */
export function seenBy(me, club, at) { const state = tableOf(me, club.id); try { return state ? look(state, club.me, at) : null; } catch { return null; } }

/** When a turn that is put down now would appear. */
export function wouldAppear(me, club, at) { const state = tableOf(me, club.id); try { return appearsAt(club.zone, state.rules, at); } catch { return null; } }
/** What this visitor has said about keeping the talk: true, false, or null when they have not been asked yet. */
export const keeps = (me, club) => [...(tableOf(me, club.id)?.events ?? NONE)].reverse().find((e) => e?.do === 'keep' && e.by === club.me)?.yes ?? null;
/** What its founder has written down while nobody else belonged to it. */
export const pagesOf = (me, id) => (valuesOf(me, 'table').find((t) => t.club === id)?.pages ?? NONE).filter((p) => typeof p?.text === 'string');
/** The world through which a club can reach other computers: the one it has, or the last one the visitor has joined. */
export function worldOf(me, club) { const joined = valuesOf(me, 'world').filter((w) => !w.left).map((w) => w.address); return joined.includes(club?.world) ? club.world : joined[0] ?? null; }

/** Which club stands at which gate: where the visitor has put it, the newest first; the others take the gates that are left.
 *  @returns {Map<number, {kind:'club'|'way', id:string, club?:object, way?:object}>} */
export function atGates(clubs, ways) {
  const all = [...clubs.map((club) => ({ kind: 'club', id: club.id, garden: club.garden, club })), ...ways.map((way) => ({ kind: 'way', id: way.id, garden: way.garden, way }))], gates = new Map(), left = [];
  for (const one of all) if (GATES.includes(one.garden) && !gates.has(one.garden)) gates.set(one.garden, one); else left.push(one);
  for (const one of left) { const free = GATES.find((n) => !gates.has(n)); if (free) gates.set(free, one); }
  return gates;
}
/** How many stand at the door of a club, for whoever may let them in. */
export const waitingAt = (club) => (club && !club.out && !club.ended && (club.me === club.host || club.me === club.deputy) ? (Array.isArray(club.door) ? club.door.length : 0) : 0);
export const peopleAt = (n) => (n === 1 ? 'Somebody is at the door' : `${n} people are at the door`);
/** What has happened at the gates between two looks, one sentence for each: the visitor may be anywhere in the city. @param {{clubs:object[], ways:object[]}} was */
export function heard(was, now) {
  const says = [];
  for (const club of now.clubs) {
    const before = was.clubs.find((c) => c.id === club.id), knocked = was.ways.some((w) => w.id === club.id && w.state === 'asked');
    if (!before && knocked && !club.out) says.push(`${club.name} has let you in. Its gate is open.`);
    if (before && !before.out && club.out) says.push(`${club.name} is closed to you now. The reason stands at its gate.`);
    if (before && waitingAt(club) > waitingAt(before)) says.push(`Somebody knocks at the door of ${club.name}.`);
  }
  for (const way of now.ways) if (way.state === 'no' && was.ways.some((w) => w.id === way.id && w.state === 'asked')) says.push(`${way.invitation.name} has said no. The reason stands at its gate.`);
  return says;
}
/** May the visitor go in? Only a club that has let them in, and has not put them out. */
export const isOpen = (one) => !one || (one.kind === 'club' && !one.club.out);

/** What the plate says and how the gate stands. */
export function plateOf(one, table, number) {
  if (!one) return { title: 'This garden is free', text: 'Found a club here', foot: `Garden ${number}`, free: true, open: true, lit: false, club: false, names: NONE };
  const { name, rule } = one.kind === 'club' ? one.club : one.way.invitation;
  const foot = one.kind === 'way' ? { invited: 'You are invited', asked: 'You have knocked', no: 'The answer was no' }[one.way.state] ?? '' : one.club.out ? 'Closed to you' : one.club.ended ? 'This club is closed' : waitingAt(one.club) ? peopleAt(waitingAt(one.club)) : one.club.role === 'founder' ? 'You are the host' : 'You belong here';
  return { title: name, text: sentence(rule), foot, free: false, open: isOpen(one), lit: hasNews(one, table), club: one.kind === 'club', names: isOpen(one) ? (table?.seats ?? NONE).map((s) => s.name) : NONE };
}
/** Has somebody else said something that has appeared since the last visit? */
export const hasNews = (one, table) => Boolean(one?.kind === 'club' && !one.club.out && (table?.turns ?? NONE).some((t) => !t.you && t.at > (one.club.seen ?? one.club.since ?? 0)));
export const addressOf = (id) => `internet://gardens/${id}`;
