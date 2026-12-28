// Closed letters between the computers of a club, through a world that both have joined. Without a world everything stays here and waits.
// What comes in may be from anybody: it is opened, its signature is checked, and only what its writer may do is taken over.
import { cleanText } from '../../src/web/presence/rules.js';
import { cleanClaims } from './claims.mjs';
import { boxOf, closeLetter, deedAfter, openAnswer, openKnock, openLetter, readDeed, secretOf } from './lock.mjs';
import { headed, keptDeeds, lastOfHost, refuse, sealClub } from './shelf.mjs';
import { look, merge, openTable, sit } from './table.js';
import { textOf as wordsOf } from './tableWords.js';

const AHEAD = 10 * 60_000; // ms that the clock of another computer may be fast
const WAITING = 200_000; // letters of the closed letters that wait for a world; the vault takes 300,000 for a whole table
const DOOR = { people: 40, letters: 60_000, perInvitation: 3 }; // who may stand at a door at once: the vault takes 100,000 letters, and what is seen of each comes on top. An invitation is for one person, so few come with the same
const hasRoom = (door, one) => door.length < DOOR.people && door.filter((d) => d.secret === one.secret).length < DOOR.perInvitation && JSON.stringify([...door, one]).length <= DOOR.letters;
const ENVELOPE = 65_536, KEPT = 14 * 86_400_000; // bytes that a world takes in one letter; ms that a letter waits for it
const OF_ONE = 60_000, WHOLE = 250_000; // letters: all that one member does at a table, and the table with all that lies beside it. The vault takes 300,000
const MISSED = 50; // tables that somebody may have missed
const PAGES = 60, PAGE = 2000; // pages a founder may have written alone, letters on one
export const pagesFrom = (list) => (Array.isArray(list) ? list : []).filter((p) => typeof p?.text === 'string' && Number.isFinite(p.at)).slice(-PAGES).map((p) => ({ id: String(p.id).slice(0, 40), at: p.at, by: cleanText(p.by, 40), text: p.text.slice(0, PAGE) }));
const bytesOf = (text) => Buffer.from(text, 'base64url'), textOf = (bytes) => Buffer.from(bytes).toString('base64url');

/** @param {{mail:()=>Promise<object|null>, soon:()=>void}} o  mail: the mailbox of the worlds, null when there is none; soon: something has arrived, look again */
export function createPost({ mail, soon }) {
  const followed = new Map(); // "world box" -> what stops it

  /** Puts a letter out. The mailbox notes for the visitor `what` has gone and `why`. While the world does not answer the letter waits in the vault. */
  async function send(shelf, waiting, world, box, letter, what, why) {
    if (letter.length > ENVELOPE) throw refuse('This is too much for one letter.');
    waiting.push({ world, box, letter: textOf(letter), what, why, at: shelf.now });
    while (waiting.reduce((sum, l) => sum + l.letter.length, 0) > WAITING) waiting.shift();
    await flush(shelf, waiting);
  }
  async function flush(shelf, waiting) {
    const box = waiting.length ? await mail() : null, silent = new Set(); // worlds that do not answer now: their letters go with the next look
    if (!box) return;
    for (const one of [...waiting]) {
      if (silent.has(one.world)) continue;
      let posted = true;
      try { await box.post({ world: one.world, box: one.box }, bytesOf(one.letter), { what: one.what, why: one.why }); } catch { posted = false; silent.add(one.world); }
      if (posted || shelf.now - one.at > KEPT) waiting.splice(waiting.indexOf(one), 1);
    }
  }
  /** To all members, closed with the secret of the epoch that `deed` belongs to. */
  async function tell(shelf, club, table, says, what, why, deed = table.deeds[0]) {
    if (!deed || !club.world) return;
    const self = shelf.self(club.id), secret = secretOf(deed, self), { epoch, members } = JSON.parse(deed.body);
    if (secret && members.length > 1) await send(shelf, table.unsent, club.world, boxOf(secret, 'table'), closeLetter(secret, { club: club.id, epoch }, self, says), what, why);
  }
  /** What this visitor has done at the table since `before`. */
  async function tellEvents(shelf, club, table, before, what) {
    const known = new Set(before.events.map((e) => e.id)), events = table.state.events.filter((e) => !known.has(e.id) && e.by === club.me);
    if (events.length) await tell(shelf, club, table, { do: 'events', events }, what, `You did it in “${club.name}”`);
  }

  async function read(world, box, seen) {
    const all = await mail();
    if (!all || !world) return [];
    const name = `${world} ${box}`;
    if (!followed.has(name)) { followed.set(name, () => {}); try { followed.set(name, all.follow({ world, box }, () => soon())); } catch { followed.delete(name); } }
    try { return await all.read({ world, box }, seen[box] ?? 0); } catch { return []; }
  }

  // ---- what others have written ----
  /** A member's own doings, none from the future, under the name that the list of members gives them, and no more than a table has room for. */
  function takeEvents({ now }, club, table, from, events) {
    const { name } = club.members.find((m) => m.id === from), size = (list) => JSON.stringify(list).length, known = table.state.events;
    const fair = (Array.isArray(events) ? events : []).filter((e) => e?.by === from && e.do !== 'open' && e.at <= now + AHEAD).map((e) => (e.name ? { ...e, name } : e));
    if (!fair.length || size([...known.filter((e) => e.by === from), ...fair]) > OF_ONE) return;
    const state = merge(table.state, { ...table.state, events: [known[0], ...fair] });
    if (size({ ...table, state }) <= WHOLE) table.state = state;
  }
  /** The next table. Only its question is taken from the letter; rules and all else follow from the table before, so no words of others can come along.
   *  Somebody may have missed one, and clocks differ. */
  function takeTable({ now }, club, table, from, laid) {
    const before = table.state, [open, ...more] = Array.isArray(laid?.events) ? laid.events : [], numberOf = (id) => Number(String(id).split('.').at(-1)), number = numberOf(laid?.id), ahead = number - numberOf(before.id);
    if (!(ahead >= 1 && ahead <= MISSED) || laid.id !== `${club.id}.${number}` || more.length || open?.do !== 'open' || open.by !== from || !(open.at <= now + AHEAD) || !['ended', 'closed'].includes(look(before, club.me, now + AHEAD).phase)) return;
    table.state = openTable({ id: laid.id, club: { id: club.id, zone: club.zone, name: club.name, host: club.host, deputy: club.deputy }, subject: club.about, question: wordsOf(open.parts).slice(0, 300), rules: before.rules, starter: { id: from, name: club.members.find((m) => m.id === from).name }, at: open.at });
  }
  function takeDeed(shelf, club, table, deed) {
    const says = readDeed(deed), self = shelf.self(club.id);
    if (!says || (says.members.some((m) => m.id === self.id) && !secretOf(deed, self))) return; // it names this member and gives them a secret that does not open: that would be a way to shut out even the host
    if (deedAfter(table.deeds[0], [deed])) table.deeds = keptDeeds([deed, ...table.deeds]);
    else {
      // Something else has followed already. What the host has signed goes before everything that the deputy has signed meanwhile, however much
      // that is, or a deputy who has just been dismissed would only have to be quick. Who the host is only a host can change.
      const last = lastOfHost(table.deeds), { host, number } = JSON.parse(last?.body ?? '{}');
      if (!last || deed.by !== host || says.club !== club.id || says.number <= number) return;
      table.deeds = keptDeeds([deed, ...table.deeds.filter((d) => JSON.parse(d.body).number < says.number)]);
    }
    adopt(club, table, says, shelf.now);
  }
  function adopt(club, table, says, at) {
    const since = new Map(club.members.map((m) => [m.id, m.since]));
    Object.assign(club, { name: says.name, rule: says.rule, host: says.host, deputy: says.deputy, members: says.members.map(({ id, key, name }) => ({ id, key, name: cleanText(name, 40) || 'Somebody', since: since.get(id) ?? null })) });
    club.role = club.me === says.host ? 'founder' : 'member';
    table.state = headed(table.state, says);
    if (club.me !== says.host && club.me !== says.deputy) Object.assign(club, { door: [], invitations: [] }); // who stands there is no longer their business
    if (!says.members.some((m) => m.id === club.me)) club.out = { reason: look(table.state, club.me, at).silence?.reason ?? '' };
  }
  async function takeLetter(shelf, club, table, { from, says }) {
    const leads = from === club.host || from === club.deputy;
    if (!club.members.some((m) => m.id === from)) return;
    if (says.do === 'events') takeEvents(shelf, club, table, from, says.events);
    else if (says.do === 'deed') takeDeed(shelf, club, table, says.deed);
    else if (says.do === 'end' && from === club.host) club.ended = { at: shelf.now, words: cleanText(says.words, 300) };
    else if (says.do === 'table' && leads) takeTable(shelf, club, table, from, says.state);
    else if (says.do === 'leave' && club.me === club.host) await without(shelf, club, table, from);
  }
  /** The club goes on without somebody: a new deed that those who stay read in the old box, and a secret that the one who left never gets. */
  async function without(shelf, club, table, person) {
    const old = table.deeds[0];
    club.members = club.members.filter((m) => m.id !== person);
    if (club.deputy === person) club.deputy = null;
    table.state = headed(table.state, club);
    if (!old) return;
    const deed = sealClub(shelf, club, table);
    await tell(shelf, club, table, { do: 'deed', deed }, 'The list of members, closed', `Somebody has left “${club.name}”`, old);
  }

  /** Reads all boxes of one club until nothing new is there: a new deed leads to a new box. */
  async function lookAt(shelf, id) {
    const { club, table } = shelf.mine(id), before = JSON.stringify([club, table]), self = shelf.self(id);
    await flush(shelf, table.unsent);
    for (let news = true; news && !club.out;) {
      news = false;
      for (const deed of [...table.deeds]) {
        const secret = secretOf(deed, self), { epoch } = JSON.parse(deed.body), box = secret && boxOf(secret, 'table');
        for (const { number, bytes } of secret ? await read(club.world, box, table.read) : []) {
          table.read[box] = number;
          const letter = openLetter(secret, { club: id, epoch }, bytes);
          if (!letter || letter.from === self.id) continue;
          news = true;
          try { await takeLetter(shelf, club, table, letter); } catch { /* a letter that fits nowhere is no reason to stop */ }
        }
      }
    }
    const leads = club.me === club.host || club.me === club.deputy; // each listens at the doors of their own invitations
    for (const { secret, until } of leads ? club.invitations ?? [] : []) if (until > shelf.now) await readDoor(shelf, club, table, self, secret);
    if (JSON.stringify([club, table]) !== before) { shelf.keepClub(club); shelf.keepTable(table); }
  }
  async function readDoor(shelf, club, table, self, secret) {
    const box = boxOf(bytesOf(secret), 'door');
    for (const { number, bytes } of await read(club.world, box, table.read)) {
      const says = openKnock(self, club.id, secret, bytes);
      if (says && !club.members.some((m) => m.id === says.id) && !club.door.some((d) => d.id === says.id)) {
        // Whatever else the letter says of itself, that something is so or was checked, stays outside.
        const one = { id: says.id, key: says.key, secret, at: Math.min(shelf.now, Number(says.at) || shelf.now), name: cleanText(says.name, 40) || 'Somebody', words: String(says.words ?? '').slice(0, 1500), fine: says.fine !== false, code: cleanText(says.code, 40), knows: cleanText(says.knows, 60), claims: cleanClaims(says.claims, club.rule) };
        if (!hasRoom(club.door, one)) break; // the letter stays where it is until there is room
        club.door.push(one);
      }
      table.read[box] = number;
      club.door.sort((a, b) => a.at - b.at);
    }
  }
  /** Somebody who has knocked looks whether the host has answered. */
  async function lookForAnswer(shelf, way) {
    const { invitation } = way, self = shelf.self(way.id), box = boxOf(bytesOf(invitation.secret), 'answer');
    way.read ??= {}; way.unsent ??= [];
    const before = JSON.stringify(way);
    await flush(shelf, way.unsent);
    for (const { number, bytes } of await read(invitation.world, box, way.read)) {
      way.read[box] = number;
      const says = openAnswer(self, invitation, bytes);
      if (!says) continue;
      if (!says.yes) Object.assign(way, { state: 'no', reason: cleanText(says.reason, 300), answered: shelf.now });
      else if (await comeIn(shelf, way, says, self)) return;
    }
    if (JSON.stringify(way) !== before) shelf.keepWay(way);
  }
  async function comeIn(shelf, way, { deed, state, pages }, self) {
    const says = readDeed(deed), { invitation } = way;
    if (!says || says.club !== way.id || !secretOf(deed, self) || state?.club?.id !== way.id || deed.by !== invitation.host || ![says.host, says.deputy].includes(deed.by)) return false; // whoever has invited says yes, and only host and deputy can
    const club = { id: way.id, name: says.name, about: says.about, role: 'member', since: shelf.now, rule: says.rule, zone: says.zone, host: says.host, deputy: says.deputy, me: self.id, garden: way.garden ?? null, world: invitation.world, members: [], invitations: [], door: [] };
    const table = { club: way.id, state: null, deeds: [deed], read: {}, unsent: way.unsent, pages: pagesFrom(pages) };
    let before;
    try {
      table.state = merge(state, state);
      adopt(club, table, says, shelf.now);
      before = table.state;
      table.state = sit(before, { id: self.id, name: way.name }, shelf.now).table;
      look(table.state, self.id, shelf.now); // a table that cannot be looked at would stop everything else here as well
    } catch { return false; }
    await tellEvents(shelf, club, table, before, 'That you have sat down at the table, closed');
    shelf.keepClub(club); shelf.keepTable(table); shelf.dropWay(way.id);
    return true;
  }

  /** Everything that others have written since the last look. */
  async function lookEverywhere(shelf) {
    for (const { id, out } of shelf.clubs()) if (!out && shelf.table(id)) await lookAt(shelf, id);
    for (const way of shelf.ways()) if (way.state === 'asked') await lookForAnswer(shelf, way);
  }
  /** What a newcomer gets has to go into one letter: the pages of the founder and the words of the oldest turns stay behind when it is too much. */
  function fitting({ deed, state, pages = [] }) {
    const room = ENVELOPE - 3000, size = (value) => Buffer.byteLength(JSON.stringify(value)), events = [...state.events], kept = [];
    let used = size(deed) + size(state);
    for (let i = 0; used > room && i < events.length; i++) if (events[i].do === 'say' && events[i].parts) { used -= size(events[i].parts); events[i] = { ...events[i], parts: null }; }
    for (const page of [...pages].reverse()) { used += size(page) + 1; if (used > room) break; kept.unshift(page); }
    return { deed, state: { ...state, events }, pages: kept };
  }
  return { fitting, send, tell, tellEvents, without, lookEverywhere, close() { for (const stop of followed.values()) stop?.(); followed.clear(); } };
}
