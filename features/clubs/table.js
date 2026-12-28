// A table of a club: a few seats, slow turns, an end. State in, state out: nothing here knows the time, the network or the page.
// A table is a head and a list of events. All else is worked out from the events in one fixed order, so two computers that have
// heard the same events hold the same table, whoever heard what first. An event that would have been refused had everybody known
// everything is set aside, and its writer is told why (`notes` in look).
import { appearsAt, beatFrom, checkZone, clockWords, dayOf, daysLater, isTime, timeOf, zoneWords } from './tableTime.js';
import { inWords, many, rulesWith } from './tableRules.js';
import { clean, quoting, textOf, wordsIn } from './tableWords.js';
export { MORNING_AND_EVENING, RULES, problemsOf } from './tableRules.js';

const HOUR = 3_600_000, WEEK = 7, FORMER = 'a former member', OUT = 'out';
const LAST = 1_000_000; // the highest number an event can have: whoever sends one near it must not leave the others without room for theirs
const need = (ok, words) => { if (!ok) throw new TypeError(words); };
const filled = (v, most = 200) => typeof v === 'string' && v.trim() !== '' && v.length <= most;
const idOf = (person) => { const id = typeof person === 'string' ? person : person?.id; need(filled(id), 'A person needs an id.'); return id; };
const nameOf = (person) => (filled(person?.name) ? person.name.trim() : idOf(person));
const freeze = (o) => { for (const v of Object.values(o)) if (v && typeof v === 'object' && !Object.isFrozen(v)) freeze(v); return Object.freeze(o); };
const hash = (text) => { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return h >>> 0; };
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0); // not localeCompare: that differs from computer to computer
const inOrder = (a, b) => a.at - b.at || a.n - b.n || byText(a.id, b.id);

/** An event of this table: later than all that the table has heard, whatever the clock of this computer says. */
function eventOf(events, by, at, act) {
  const time = Math.max(Math.floor(timeOf(at)), events.at(-1)?.at ?? -Infinity), n = Math.min(LAST, 1 + Math.max(-1, ...events.map((e) => e.n)));
  // The id names nobody, since it stands beside the words of "a former member". Only 16 bits of the words go into it: too few to prove what deleted words were.
  return { id: `${time.toString(36)}-${n.toString(36)}-${(hash(JSON.stringify([by, act])) & 0xffff).toString(16)}`, at: time, n, by, ...act };
}
const withEvents = (table, events) => freeze({ ...table, events: withoutTaken(table, [...events].sort(inOrder)) });

/** Takes the words out of every event whose writer has taken them back or along. It asks only which events there are and not what
 *  became of them, so that an old copy on another computer can never bring words back. */
function withoutTaken({ rules, club }, events) {
  let out = events;
  for (const e of events) {
    if (e.do === 'takeBack') out = out.map((x) => (x.id === e.turn && x.by === e.by && x.parts && e.at < appearsAt(club.zone, rules, x.at) ? { ...x, parts: null } : x));
    if (e.do === 'leave') out = out.map((x) => (inOrder(x, e) < 0 ? withoutPerson(x, e.by, e.words === 'go') : x));
  }
  return out;
}
function withoutPerson(x, id, words) {
  const own = x.by === id, more = {};
  if (own && x.name) more.name = null;
  if (own && words && x.parts) more.parts = null;
  if (x.do === 'take' && x.to === id && x.parts) more.parts = null; // nobody is left who could read it
  if (!own && words && x.parts?.some((p) => p.by === id && p.text !== null)) more.parts = x.parts.map((p) => (p.by === id ? { ...p, text: null } : p));
  return Object.keys(more).length ? { ...x, ...more } : x;
}

// ---------------------------------------------------------------- what the events come to

/** Goes through all events in order. The object is made here and changed only here. */
function replay(table) {
  const state = { stays: [], opened: null, turns: [], page: null, given: [], carries: [], steps: [], keeps: new Map(), aside: [] };
  for (const e of table.events) {
    const why = cheats(e) ?? REFUSE[e.do](table, state, e);
    if (why) state.aside.push({ id: e.id, by: e.by, do: e.do, why, parts: e.parts ?? null }); else APPLY[e.do](state, e, table);
  }
  return state;
}
/** An entry from another computer that says it has fewer words than it has, or does not say how many. The machine itself never makes one. */
const cheats = (e) => (e.parts && e.do !== 'open' && !(wordsIn(textOf(e.parts)) <= e.words) ? 'This has more words than it says.' : null);
const seated = (state) => state.stays.filter((s) => s.until === null);
const seatOf = (state, id) => seated(state).find((s) => s.person === id);
const isGuest = (stay) => stay.guestSince !== null;
const hasWords = (state, id) => state.turns.some((t) => t.by === id && t.parts) || (state.page?.by === id && Boolean(state.page.parts));
const callOf = (stay) => (stay.until === null ? stay.name ?? FORMER : FORMER);
const personOf = (state, id) => { const stay = seatOf(state, id); return stay ? callOf(stay) : FORMER; };
const ladder = (state, id) => state.steps.filter((s) => s.person === id && !s.undone);
const isOut = (state, id) => ladder(state, id).some((s) => s.days === OUT);
const quietOf = (state, id, at) => ladder(state, id).find((s) => s.days !== OUT && at < s.until);

/** The end: after its days, or some days after the last turn, always at one of the club's times, so that no turn is left waiting. */
function endOf({ rules, club, at }, state) {
  const from = state.opened ?? at, full = daysLater(club.zone, from, rules.days);
  if (state.opened === null) return beatFrom(club.zone, rules.beats, full);
  const sign = state.turns.reduce((t, turn) => (turn.back ? t : Math.max(t, turn.appears)), from); // words taken along still were a sign of life
  return beatFrom(club.zone, rules.beats, Math.min(full, daysLater(club.zone, sign, rules.silentDays)));
}
const isOver = (table, state, at) => at >= endOf(table, state);
/** The talk is deleted some time after the end, unless everybody who wrote and is still here wants to keep it. */
function deletedAt(table, state) {
  const writers = writersOf(state), kept = writers.length > 0 && writers.every((w) => state.keeps.get(w));
  return kept ? Infinity : daysLater(table.club.zone, endOf(table, state), table.rules.keepDays);
}
const writersOf = (state) => seated(state).map((s) => s.person).filter((id) => state.turns.some((t) => t.by === id && !t.back));
const seenBy = (state, id, at) => state.turns.filter((t) => !t.back && t.parts && (t.appears <= at || t.by === id));
const usedToday = ({ club }, state, id, at) => state.turns.filter((t) => t.by === id && !t.back && dayOf(club.zone, t.at) === dayOf(club.zone, at)).length;
const turnsOf = ({ rules }, stay) => (isGuest(stay) ? rules.guestTurns : rules.turns);
const guestIsOver = ({ rules, club }, since, at) => since !== null && at >= daysLater(club.zone, since, rules.guestDays);

/** Who writes "I take this with me" to whom: a ring through all who wrote, in an order that nobody has chosen. Who only listened gives too.
 *  After a day those who have done theirs are asked for somebody who has none. */
function pairs(table, state, at) {
  const place = (id) => hash(`${table.id} ${id}`), mix = (ids) => [...ids].sort((a, b) => place(a) - place(b) || byText(a, b));
  const ring = mix(writersOf(state)), quiet = mix(seated(state).map((s) => s.person).filter((id) => !ring.includes(id)));
  const has = (id) => state.given.some((g) => g.to === id), gave = (id) => state.given.some((g) => g.from === id);
  const late = at >= daysLater(table.club.zone, endOf(table, state), table.rules.sentenceDays), dealt = new Map();
  const give = (from, to) => { if (to !== undefined && to !== from && !gave(from) && !(late && has(to))) dealt.set(from, to); };
  ring.forEach((id, i) => give(id, ring[(i + 1) % ring.length]));
  quiet.forEach((id, i) => give(id, ring[i % ring.length]));
  if (!late) return dealt;
  const helpers = [...ring, ...quiet].filter((id) => !dealt.has(id) && (gave(id) || !ring.includes(id)));
  for (const to of ring.filter((id) => !has(id))) { const from = helpers.find((id) => id !== to && !dealt.has(id)); if (from) dealt.set(from, to); }
  return dealt;
}

// ---------------------------------------------------------------- what the rules refuse, as plain sentences

const tooLong = (n, most, what) => (n === 0 ? 'There are no words yet.' : n > most ? `These are ${n} words. ${what} has room for ${most}.` : null);
const REFUSE = {
  open: () => null,
  sit(table, state, e) {
    const { rules } = table, here = seated(state), mine = seatOf(state, e.by);
    if (mine) return isGuest(mine) && e.guestSince === null ? null : 'You already have a seat here.'; // a guest whom the host has let in keeps the seat
    if (isOut(state, e.by)) return 'The host has closed this table to you. The deputy can undo that.';
    if (isOver(table, state, e.at)) return 'This table has ended. You can start a new one.';
    if (here.length >= rules.seats) return 'All seats are taken. You can start a new table.';
    if (e.guestSince === null) return null;
    if (guestIsOver(table, e.guestSince, e.at)) return 'Your days as a guest are over. Ask the host to let you in.';
    if (!rules.guestSeats) return 'This table has no seat for guests.';
    return here.filter(isGuest).length >= rules.guestSeats ? 'The seat for guests is taken. You can try another table.' : null;
  },
  leave(table, state, e) {
    if (seatOf(state, e.by)) return null;
    if (e.words === 'stay') return 'You have no seat at this table.';
    return hasWords(state, e.by) || state.given.some((g) => g.from === e.by) ? null : 'You have no words at this table.';
  },
  say(table, state, e) {
    const { rules, club } = table, stay = seatOf(state, e.by), quiet = quietOf(state, e.by, e.at);
    if (isOver(table, state, e.at)) return 'This table has ended. Nothing more can be said here.';
    if (!stay) return 'You have no seat at this table.';
    if (state.opened === null) return 'The table opens when a second person sits down.';
    if (quiet) return `The host has asked you to be silent until ${clockWords(club.zone, quiet.until)}.`;
    if (guestIsOver(table, stay.guestSince, e.at)) return 'Your days as a guest are over. Ask the host to let you in.';
    if (usedToday(table, state, e.by, e.at) >= turnsOf(table, stay)) return `You have had your ${many(turnsOf(table, stay), 'turn')} for today. The next day begins at midnight, ${zoneWords(club.zone)}.`;
    const last = seenBy(state, e.by, e.at).at(-1), free = last ? last.at + rules.rowHours * HOUR : 0;
    if (last?.by === e.by && e.at < free) return `You have the last word. Wait for somebody else, or until ${clockWords(club.zone, free)}.`;
    return tooLong(e.words, rules.words, 'A turn');
  },
  takeBack(table, state, e) {
    const turn = state.turns.find((t) => t.id === e.turn && !t.back);
    if (turn?.by !== e.by) return 'You can take back only your own turns.';
    return e.at < turn.appears ? null : 'The others can read this turn already. When you leave you can take your words with you.';
  },
  carry(table, state, e) {
    const { rules, club } = table, turn = state.turns.find((t) => t.id === e.turn && !t.back && t.parts && t.appears <= e.at);
    if (!turn || e.at >= deletedAt(table, state)) return 'This turn is not there, or not yet.';
    if (turn.by === e.by) return 'Somebody else has to carry your turn.';
    if (state.carries.some((c) => c.turn === e.turn && c.by === e.by && c.to === e.to)) return 'You have carried this turn already.';
    if (state.carries.filter((c) => c.by === e.by && e.at < daysLater(club.zone, c.at, WEEK)).length >= rules.carries) return `You have carried ${many(rules.carries, 'turn')} within seven days. That is all for now.`;
    return tooLong(e.words, rules.sentenceWords, 'Your sentence');
  },
  allow(table, state, e) {
    const asked = askedOf(state, e.turn);
    if (!asked.length) return 'Nobody is asking about this turn.';
    return asked.every((c) => turnBy(state, c.turn) === e.by) ? null : 'Only the writer can answer this.';
  },
  close(table, state, e) {
    const end = endOf(table, state);
    if (e.at < end) return `This table ends on ${clockWords(table.club.zone, end)}. The last page is written after that.`;
    if (!seatOf(state, e.by)) return 'Only somebody who sat at this table can write its last page.';
    if (state.page?.parts) return 'The last page has been written already.';
    if (e.at >= deletedAt(table, state)) return 'The talk has been deleted. There is nothing left to sum up.';
    return tooLong(e.words, table.rules.pageWords, 'The last page');
  },
  take(table, state, e) {
    if (!isOver(table, state, e.at)) return `This table ends on ${clockWords(table.club.zone, endOf(table, state))}. The sentences are written after that.`;
    if (!seatOf(state, e.by)) return 'Only somebody who sat at this table can write such a sentence.';
    if (e.by === e.to || !writersOf(state).includes(e.to)) return 'This sentence can go only to somebody else who wrote here.';
    if (state.given.some((g) => g.from === e.by && g.to === e.to)) return 'You have written to this person already.';
    if (e.at >= deletedAt(table, state)) return 'The talk has been deleted. There is nothing left to take along.';
    return tooLong(e.words, table.rules.sentenceWords, 'Your sentence');
  },
  quiet(table, state, e) {
    const { host, deputy } = table.club, before = ladder(state, e.person), next = [table.rules.firstQuiet, table.rules.secondQuiet, OUT][Math.min(2, before.length)];
    if (e.by !== host && e.by !== deputy) return 'Only the host and the deputy can do this.';
    if (e.person === host || e.person === e.by) return 'No such step can be taken against the host, nor against oneself.';
    if (e.days === 0) return state.steps.some((s) => s.id === e.step && !s.undone) ? null : 'There is no silence to undo.';
    if (!state.stays.some((s) => s.person === e.person)) return 'This person never sat at this table.';
    if (isOut(state, e.person)) return 'This person is out already.';
    if (next !== OUT && (e.days === OUT || e.days > next)) return `The next step for this person is ${many(next, 'day')} of silence, not more.`;
    return tooLong(e.words, table.rules.sentenceWords, 'The reason');
  },
  keep(table, state, e) {
    if (e.at >= deletedAt(table, state)) return 'The talk has been deleted already.';
    return writersOf(state).includes(e.by) ? null : 'Only somebody who wrote here can decide this.';
  },
};
const askedOf = (state, id) => state.carries.filter((c) => (c.turn === id || c.id === id) && c.to === 'outside' && c.may === null);
const turnBy = (state, id) => state.turns.find((t) => t.id === id)?.by;

const APPLY = {
  open(state, e) { state.question = e.parts; APPLY.sit(state, e); },
  sit(state, e) {
    const mine = seatOf(state, e.by); if (mine) { mine.guestSince = null; return; }
    state.stays.push({ person: e.by, name: e.name, guestSince: e.guestSince, from: e.at, until: null });
    if (state.opened === null && seated(state).length === 2) state.opened = e.at;
  },
  leave(state, e) {
    const stay = seatOf(state, e.by); if (stay) stay.until = e.at;
    state.given = state.given.filter((g) => g.to !== e.by && (e.words === 'stay' || g.from !== e.by));
    if (e.words === 'stay') return;
    for (const t of state.turns) if (t.by === e.by) t.parts = null;
    if (state.page?.by === e.by) state.page = null;
    state.carries = state.carries.filter((c) => c.by !== e.by && turnBy(state, c.turn) !== e.by);
  },
  say(state, e, { club, rules }) { state.turns.push({ id: e.id, by: e.by, stay: seatOf(state, e.by), at: e.at, appears: appearsAt(club.zone, rules, e.at), parts: e.parts, back: false }); },
  takeBack(state, e) { state.turns.find((t) => t.id === e.turn).back = true; },
  carry(state, e) { state.carries.push({ id: e.id, turn: e.turn, by: e.by, at: e.at, to: e.to, parts: e.parts, may: e.to === 'club' ? true : null }); },
  allow(state, e) { for (const c of askedOf(state, e.turn)) c.may = e.yes; },
  close(state, e) { state.page = { by: e.by, stay: seatOf(state, e.by), parts: e.parts }; },
  take(state, e) { state.given.push({ from: e.by, to: e.to, parts: e.parts }); },
  quiet(state, e, { club }) {
    if (e.days === 0) { state.steps.find((s) => s.id === e.step).undone = true; return; }
    state.steps.push({ id: e.id, person: e.person, days: e.days, parts: e.parts, by: e.by, until: e.days === OUT ? null : daysLater(club.zone, e.at, e.days), undone: false });
    if (e.days === OUT) { const stay = seatOf(state, e.person); if (stay) stay.until = e.at; }
  },
  keep(state, e) { state.keeps.set(e.by, e.yes); },
};

// ---------------------------------------------------------------- what the city calls

const isTable = (table) => { need(table && typeof table === 'object' && Array.isArray(table.events) && table.club && table.rules, 'This is not a table.'); return table; };
const isPart = (p) => typeof p === 'string' || (filled(p?.by) && (p.text === null || typeof p.text === 'string')), isAnswer = (e) => typeof e.yes === 'boolean';
const isArrival = (e) => (e.guestSince === null || isTime(e.guestSince)) && (e.name === null || filled(e.name));
const SHAPE = { open: isArrival, sit: isArrival, leave: (e) => e.words === 'stay' || e.words === 'go', allow: isAnswer, keep: isAnswer, quiet: (e) => e.days === OUT || (Number.isInteger(e.days) && e.days >= 0) };
/** What comes from another computer may be anything. Whatever has the wrong shape would stop every later look at this table. */
const isEvent = (e) => filled(e?.id, 100) && isTime(e.at) && Number.isInteger(e.n) && e.n >= 0 && e.n <= LAST && filled(e.by) && Object.hasOwn(REFUSE, e.do) && (SHAPE[e.do]?.(e) ?? true) && (e.parts === undefined || e.parts === null || (Array.isArray(e.parts) && e.parts.every(isPart)));
/** Tries one act. What the rules refuse changes nothing. */
function act(table, by, at, more, first) {
  isTable(table);
  const e = eventOf(table.events, by, at, more), state = replay(table), refused = REFUSE[e.do](table, state, e) ?? first?.(state, e) ?? null;
  return refused ? { table, refused } : { table: withEvents(table, [...table.events, e]), refused: null };
}
/** A text as it is kept: passages from other turns are marked as such, so that they can go when their writer goes. */
function wordsOf(table, by, at, text) {
  const said = clean(text), state = replay(isTable(table));
  return { parts: quoting(said, seenBy(state, by, timeOf(at)).filter((t) => t.by !== by)), words: wordsIn(said) };
}

/** Puts a question on a new table. The starter has the first seat; the table opens when a second person sits down.
 *  @param {{id:string, club:{id:string, zone:string, name?:string, host?:string, deputy?:string}, subject:string, question:string, rules?:object, starter:string|{id:string,name?:string}, at:number}} o
 *  zone: the club's time zone, like Europe/Berlin. rules: only what differs from RULES; a value outside its limits is an error. */
export function openTable({ id, club, subject, question, rules = {}, starter, at }) {
  need(filled(id), 'A table needs an id.');
  need(club && filled(club.id), 'A table needs its club: { id, zone, host }.');
  need(filled(subject) && filled(question, 1000), 'A table needs a subject and a question.');
  const by = idOf(starter), of = { id: club.id, name: club.name ?? club.id, zone: checkZone(club.zone), host: club.host ?? null, deputy: club.deputy ?? null };
  const head = { id, club: of, subject: clean(subject), rules: rulesWith(rules), at: Math.floor(timeOf(at)) };
  return freeze({ ...head, events: [eventOf([], by, at, { do: 'open', name: nameOf(starter), guestSince: null, parts: [clean(question)] })] });
}
/** @param {string|{id:string, name?:string, guestSince?:number}} person guestSince: since when this person has been a guest of the club; none for a member.
 *  A guest whom the host lets in sits down once more without it and keeps seat and words. */
export function sit(table, person, at) {
  const guestSince = person?.guestSince ?? null;
  if (guestSince !== null) timeOf(guestSince);
  return act(table, idOf(person), at, { do: 'sit', name: nameOf(person), guestSince });
}
/** words: 'stay' (under "a former member") or 'go' (all of them, also where others have quoted them). 'go' works later too, without a seat. */
export function leave(table, person, at, { words } = {}) {
  need(words === 'stay' || words === 'go', 'Leaving needs a choice: { words: "stay" } or { words: "go" }.');
  return act(table, idOf(person), at, { do: 'leave', words });
}
export const say = (table, person, text, at) => act(table, idOf(person), at, { do: 'say', ...wordsOf(table, idOf(person), at, text) });
export function takeBack(table, person, turnId, at) { need(filled(turnId, 500), 'Which turn?'); return act(table, idOf(person), at, { do: 'takeBack', turn: turnId }); }
/** Carries a turn on, with one sentence why. to: 'outside' needs the writer's yes, 'club' (another table of this club) does not. */
export function carry(table, turnId, carrier, sentence, at, to = 'outside') {
  need(filled(turnId, 500), 'Which turn?'); need(to === 'outside' || to === 'club', 'A turn is carried to "club" or "outside".');
  return act(table, idOf(carrier), at, { do: 'carry', turn: turnId, to, ...wordsOf(table, idOf(carrier), at, sentence) });
}
/** The writer's answer. turnId: the turn, for everybody who is asking now, or the id of one question from look().asked. */
export function allow(table, turnId, writer, yes, at) {
  need(filled(turnId, 500), 'Which turn?'); need(typeof yes === 'boolean', 'The answer is true or false.');
  return act(table, idOf(writer), at, { do: 'allow', turn: turnId, yes });
}
/** Writes the last page, "what we know now". The table ends by itself; nobody can end it early. */
export const close = (table, { by, words, at }) => act(table, idOf(by), at, { do: 'close', ...wordsOf(table, idOf(by), at, words) });
/** "I take this with me", from one to another. look().owed says to whom. */
export function take(table, from, to, sentence, at) {
  const [by, other] = [idOf(from), idOf(to)];
  // Only here and not when events are gone through again: a turn that arrives late changes the ring, and must not undo a sentence that was written.
  const dealt = (state, e) => { const mine = pairs(table, state, e.at).get(by); return mine === other ? null : mine ? `Your sentence goes to ${personOf(state, mine)}. That way nobody goes without.` : 'Nobody is waiting for a sentence from you now.'; };
  return act(table, by, at, { do: 'take', to: other, ...wordsOf(table, by, at, sentence) }, dealt);
}
/** The host asks somebody to be silent. days: 1, then 7, then 'out'; 0 undoes the last step. Both numbers can be moved in the rules. */
export function quiet(table, person, days, reason, by, at) {
  need(days === OUT || (Number.isInteger(days) && days >= 0), 'Silence is a whole number of days, 0 to undo it, or "out".');
  const who = idOf(person), step = days === 0 ? ladder(replay(isTable(table)), who).at(-1)?.id ?? null : null, why = clean(reason ?? '');
  return act(table, idOf(by), at, { do: 'quiet', person: who, days, step, parts: [why], words: wordsIn(why) });
}
/** Whether this writer wants to keep the talk beyond its 30 days. It is kept only when all who wrote say yes. */
export function keep(table, person, yes, at) { need(typeof yes === 'boolean', 'The answer is true or false.'); return act(table, idOf(person), at, { do: 'keep', yes }); }

/** The table without the words whose time is over. The page and the question stay. To be called once a day and before a table is stored. */
export function forget(table, at) {
  if (timeOf(at) < deletedAt(isTable(table), replay(table))) return table;
  return freeze({ ...table, events: table.events.map((e) => (['say', 'take', 'carry'].includes(e.do) && e.parts ? { ...e, parts: null } : e)) });
}
const SAME = ['by', 'do', 'at', 'n'];
/** Two copies of one table, each of which may have heard something first. The order does not matter, and neither does how often. */
export function merge(a, b) {
  const head = ({ events, ...rest }) => JSON.stringify(rest);
  need([...isTable(a).events, ...isTable(b).events].every(isEvent), 'This table holds something that is no event.');
  const [open] = a.events;
  need(head(isTable(a)) === head(isTable(b)) && open.id === b.events[0].id, 'These are two different tables.');
  need([...a.events, ...b.events].every((e) => (e.do === 'open' ? e.id === open.id : inOrder(open, e) < 0)), 'Nothing can stand before the question of a table.');
  const all = new Map(a.events.map((e) => [e.id, e]));
  // Words that are gone in one copy are gone. Nothing else of an event can change, and nobody can take the id of another one for theirs.
  for (const e of b.events) { const known = all.get(e.id); if (!known) all.set(e.id, e); else if (e.parts === null && SAME.every((key) => known[key] === e[key])) all.set(e.id, { ...known, parts: null }); }
  return withEvents(a, [...all.values()]);
}

/** What this person sees now. Whether they may look at all is decided at the door of the club, not here.
 *  No number in it but times and the turns that this person has left today. */
export function look(table, person, at) {
  const id = idOf(person), now = timeOf(at), state = replay(isTable(table)), { club, rules } = table, me = seatOf(state, id), ends = endOf(table, state), over = now >= ends;
  const talk = now < deletedAt(table, state), says = (x) => textOf(x.parts), turnName = (t) => (t.stay ? callOf(t.stay) : FORMER), dealt = over && talk ? pairs(table, state, now).get(id) : undefined;
  const shown = talk ? seenBy(state, id, now) : [], office = id === club.host || id === club.deputy, silence = quietOf(state, id, now), out = ladder(state, id).find((s) => s.days === OUT);
  return {
    id: table.id, club: club.name, subject: table.subject, question: says({ parts: state.question }), rules: inWords(rules), zone: zoneWords(club.zone),
    phase: state.page ? 'closed' : over ? 'ended' : state.opened === null ? 'waiting' : 'open',
    ends, endsInWords: clockWords(club.zone, ends),
    seats: seated(state).map((s) => ({ id: s.person, name: callOf(s), guest: isGuest(s), you: s.person === id })), freeSeat: !over && seated(state).length < rules.seats,
    turns: shown.filter((t) => t.appears <= now).map((t) => ({ id: t.id, by: t.stay.until === null ? t.by : null, name: turnName(t), you: t.by === id && t.stay.until === null, at: t.appears, text: says(t) })),
    waiting: shown.filter((t) => t.appears > now).map((t) => ({ id: t.id, appears: t.appears, text: says(t) })),
    turnsLeft: me && !over ? Math.max(0, turnsOf(table, me) - usedToday(table, state, id, now)) : 0,
    notNow: REFUSE.say(table, state, { by: id, at: now, words: 1 }),
    silence: out ? { until: null, reason: says(out) } : silence ? { until: silence.until, reason: says(silence) } : null,
    steps: office ? state.steps.map((s) => ({ id: s.id, person: s.person, name: personOf(state, s.person), days: s.days, reason: says(s), until: s.until, undone: s.undone })) : [],
    owed: dealt ? { to: dealt, name: personOf(state, dealt) } : null,
    received: talk ? state.given.filter((g) => g.to === id && g.parts).map((g) => ({ name: personOf(state, g.from), text: says(g) })) : [],
    asked: talk ? state.carries.filter((c) => c.may === null && turnBy(state, c.turn) === id).map((c) => ({ id: c.id, turn: c.turn, name: personOf(state, c.by), text: says(c) })) : [],
    carried: talk ? state.carries.filter((c) => c.by === id).map((c) => ({ id: c.id, turn: c.turn, to: c.to, may: c.may })) : [],
    page: state.page ? { name: turnName(state.page), text: says(state.page) } : null,
    notes: state.aside.filter((x) => x.by === id).map((x) => ({ why: x.why, text: x.parts ? says(x) : '' })),
  };
}
