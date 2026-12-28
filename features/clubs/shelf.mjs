// Where the clubs of the visitor lie: in the vault and nowhere else. Every act reads from here, works, and puts back what has changed.
//   club   what one belongs to, small: { id, name, role, rule, host, deputy, me, members, garden, invitations, … }
//   table  { club, state (table.js), deeds (the newest first), read (box -> last letter), unsent (closed letters that wait for the world) }
//   note   clubs:<id>, the way into a club one does not belong to yet: { state: invited, asked or no; invitation, … }
//          clubs-door:<id>, who stands at the door: strangers write this much, so it must not take the room of the club itself
//          clubs-used:<id>, by which claims whom was let in: { who, name, at, marks }. It stays at this computer, no deed names it
import { randomUUID } from 'node:crypto';
import { CityError } from '../../server/lookups.mjs';
import { deedAfter, makeDeed, newSecret, selfAt } from './lock.mjs';

const DEEDS = 4; // kept: somebody may still write into an epoch before the last
/** The newest deed that a host has signed. What a deputy signs names that deputy. */
export const lastOfHost = (deeds) => deeds.find(({ by, body }) => { const { host, deputy } = JSON.parse(body); return by === host || by !== deputy; }) ?? null;
/** The deeds that are kept, the newest first. The last one of the host always stays: whatever a deputy signs is measured by it. */
export const keptDeeds = (deeds) => deeds.filter((d, i) => i < DEEDS || d === lastOfHost(deeds));
export const refuse = (words, code = 'club') => new CityError(422, code, words);
export const wayId = (club) => `clubs:${club}`, doorId = (club) => `clubs-door:${club}`, usedId = (club) => `clubs-used:${club}`;
const GONE = 100; // of those who have left a club, so many are still known by what let them in. With 150 members that fits into one note

export function openShelf(vault, identity, now) {
  const find = (kind, id) => { const value = vault.all(kind).find((e) => e.id === id)?.value; return value ? structuredClone(value) : null; };
  function keep(kind, id, value, source = 'clubs') {
    if (!vault.put({ kind, id, source, value, at: now })) throw refuse('You have switched off your clubs in the vault, so nothing can be written down. Switch them on there first.', 'clubs_off');
  }
  const shelf = {
    now, vault,
    self: (id) => selfAt(identity, id),
    leave: (id) => identity.leave(`club:${id}`),
    /** The key for one place where the visitor shows something (claims.mjs). */
    keyOf: (proof, place) => identity.at(`proof:${proof} ${place}`),
    /** What goes out to somebody who is asked, for the list of what has left this computer. */
    noteSent: (to, what, why) => vault.put({ kind: 'sent', source: 'walking', id: randomUUID(), at: now, value: { to, what, why } }),
    clubs: () => vault.all('club').map((e) => structuredClone(e.value)),
    ways: () => vault.all('note').filter((e) => e.id.startsWith('clubs:')).map((e) => structuredClone(e.value)),
    club: (id) => { const club = find('club', id); return club && { ...club, door: find('note', doorId(id))?.door ?? [] }; },
    keepClub({ door = [], ...club }) {
      keep('club', club.id, club);
      if (JSON.stringify(door) !== JSON.stringify(find('note', doorId(club.id))?.door ?? [])) keep('note', doorId(club.id), { club: club.id, door });
    },
    used: (id) => find('note', usedId(id))?.used ?? [],
    /** Nobody who belongs to the club is forgotten: else what let them in could let in somebody else as well. */
    keepUsed(id, used, members) {
      const gone = used.filter((u) => !members.some((m) => m.id === u.who)).slice(0, -GONE);
      keep('note', usedId(id), { club: id, used: used.filter((u) => !gone.includes(u)) });
    },
    way: (id) => find('note', wayId(id)), table: (id) => find('table', id),
    keepWay: (way) => keep('note', wayId(way.id), way), keepTable: (table) => keep('table', table.club, table),
    dropWay: (id) => vault.remove('note', wayId(id)),
    note: (id) => find('note', id), keepNote: (id, value) => keep('note', id, value),
    drop(id) { vault.remove('club', id); vault.remove('table', id); for (const note of [wayId(id), doorId(id), usedId(id)]) vault.remove('note', note); },
    forgetDoor(id) { for (const note of [doorId(id), usedId(id)]) vault.remove('note', note); },
    /** The club and its table, for somebody who belongs to it. */
    mine(id) {
      const club = shelf.club(id), table = shelf.table(id);
      if (!club || !table) throw refuse('You do not belong to this club, or it is no longer in your vault.', 'no_club');
      return { club, table };
    },
    /** The same, for whoever may decide who comes in. */
    lead(id) {
      const both = shelf.mine(id);
      if (both.club.me !== both.club.host && both.club.me !== both.club.deputy) throw refuse('Only the host and the deputy can do this.');
      return both;
    },
    /** The world that a club writes through: the one it has, or the last one the visitor has joined. */
    world: (club) => { const joined = vault.all('world').filter((e) => !e.value.left).map((e) => e.value.address); return joined.includes(club?.world) ? club.world : joined[0] ?? null; },
  };
  return shelf;
}

/** Signs the club as it is from now on and gives it a new secret. Whoever is no longer among the members cannot read on. */
export function sealClub(shelf, club, table) {
  const before = table.deeds[0] ?? null, was = before && JSON.parse(before.body), self = shelf.self(club.id);
  if (club.members.some((m) => !m.key)) throw refuse('This club has invented members, for trying the city. Found one of your own to invite somebody.', 'invented');
  const { id, name, about, rule, zone, host, deputy, world } = club, stood = new Map((was?.members ?? []).map((m) => [m.id, m]));
  const deed = makeDeed(self, { club: id, number: (was?.number ?? 0) + 1, epoch: (was?.epoch ?? 0) + 1, name, about, rule, zone, host, deputy, world, members: club.members.map((m) => stood.get(m.id) ?? { id: m.id, key: m.key, name: m.name }) }, newSecret(), before);
  if (was && self.id !== was.host && !deedAfter(before, [deed])) throw refuse('A deputy lets people in and shows people out. Everything else in a club only its host can change, and nobody would take this from you.');
  table.deeds = keptDeeds([deed, ...table.deeds]);
  return deed;
}
/** The head of a table names host and deputy. When they change it has to change at every computer, or the copies no longer fit together. */
export const headed = (state, { host, deputy }) => ({ ...state, club: { ...state.club, host, deputy } });
