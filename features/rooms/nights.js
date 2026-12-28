// Which evening it is at a table where somebody sits down again and again, and what they have already heard there. A room can have several evenings: a variation with
// "evening": true is another one (docs/ROOMS.md), and whoever comes back finds the one they do not know yet. What was heard lies in a note of the vault and is not read out
// of the evenings, because somebody who only listened leaves none. There is no word of the visitor in it.
import { goesOn, partsIn, varied } from '../../sim/room.js';
import { VISITOR } from '../../sim/table.js';

/** The names of these notes begin like this, and end with the room. */
export const HEARD = 'rooms/heard/';
const REMEMBERS = 3; // evenings: so far back nobody at the table says the same again in the same words
const OTHER = 'Another evening than last time.', AGAIN = 'You know this evening. They do not.', FROM_THE_START = 'You left early last time. It begins again.';

/** The evenings that a room has, by the names of their variations. null is the room as its file has it. */
const nightsOf = (room) => [null, ...(room.vary ?? []).filter(({ evening }) => evening).map(({ id }) => id)];
/** Which of them is played with these variations. */
export const nightOf = (room, vary = []) => nightsOf(room).find((id) => id && vary.includes(id)) ?? null;

/**
 * What is remembered of an evening. far: far enough that the next visit is another one, because a part of it was heard to its end; notes: what came out there; lines: what the others said, as it stands in the files.
 * @param {{at:number, room:object, vary?:string[], talks:{play:object}[]}} o  at: when it began, which is its name as well; talks: every talk of it, in order
 */
export function heardOn({ at, room, vary = [], talks }) {
  const { talk } = talks.at(-1).play, lines = talks.flatMap(({ play }) => play.record().lines);
  return Object.freeze({
    at, night: nightOf(room, vary), far: talk.room.part > 0 || Boolean(talk.over && (goesOn(talk.over) || talk.over.why !== 'you left')),
    notes: talk.notes.filter((note) => !talk.knew.includes(note)), lines: [...new Set(lines.filter(({ who, text }) => who !== VISITOR && text).map(({ text }) => text))],
  });
}

/**
 * What a visit begins with. The evening nobody has seen yet comes first, and once all are known the one that is longest ago.
 * @param {object} room
 * @param {object[]} heard  what `heardOn` gave on earlier evenings, the newest first
 * @returns {{night:string|null, vary:string[], notes:string[], known:string[], line:string}} notes: what the others remember. An evening that comes again begins as if nothing had been said;
 *   line: one sentence for the visitor about which evening this is, '' on the first
 */
export function tonightAt(room, heard = []) {
  const nights = nightsOf(room), done = heard.filter(({ far }) => far).map(({ night }) => night), ago = (night) => (done.includes(night) ? done.indexOf(night) : Infinity);
  const night = nights.reduce((best, one) => (ago(one) > ago(best) ? one : best)), since = heard.findIndex((one) => one.night === null && one.far);
  const before = night === null || since < 0 ? [] : heard.slice(0, since + 1).filter((one) => one.night !== night);
  const line = !heard.length ? '' : done.includes(night) ? AGAIN : heard.some((one) => one.night === night) ? FROM_THE_START : OTHER;
  return Object.freeze({ night, vary: night ? [night] : [], notes: [...new Set(before.flatMap(({ notes }) => notes))], known: [...new Set(heard.flatMap(({ lines }) => lines))], line });
}

/** The notes themselves, in the visitor's vault. */
export function createNights(me) {
  const nameOf = (room) => `${HEARD}${room}`, of = (room) => { const kept = me.all('note').find(({ id }) => id === nameOf(room))?.value?.evenings; return Array.isArray(kept) ? kept : []; };
  const keeps = (room, evenings) => (evenings.length ? me.put('note', { evenings }, { source: 'practice', id: nameOf(room) }) : me.remove('note', nameOf(room)));
  return {
    of, tonight: (room) => tonightAt(room, of(room.id)),
    /** Of an evening that is told more than once, the last telling counts. */
    keep: (room, evening) => evening.lines.length && keeps(room.id, [evening, ...of(room.id).filter(({ at }) => at !== evening.at)].sort((a, b) => b.at - a.at).slice(0, REMEMBERS)),
    /** Somebody has taken this evening out of their vault, so nobody at the table remembers it either. */
    forget(room, at) { const evenings = of(room), rest = evenings.filter((one) => one.at !== at); if (rest.length < evenings.length) keeps(room, rest); },
    clear() { for (const { id } of me.all('note').filter((one) => one.id.startsWith(HEARD))) me.remove('note', id); },
  };
}
