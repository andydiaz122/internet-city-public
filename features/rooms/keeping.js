// From a finished talk to an evening in the vault, and from an evening back into a talk.
import { again, fingerprint, fitted, playable, played, seen, withoutWords } from '../../sim/episode.js';
import { cameTo } from '../../sim/guess.js';
import { createPlay, before } from '../../sim/play.js';
import { QUESTIONS, roomFor } from '../../sim/self/questions.js';
import { sayingsOf, sheetOf } from '../../sim/sheet.js';

const freeze = Object.freeze;

/** What was guessed at the door, with what it was. What cannot be counted stays open. */
export const guessedOf = (guessed, talk, events) => freeze(guessed.map((one) => freeze({ ...one, was: cameTo(one.count, talk, events).value })));

/** A room in which something that hurt is told: no small moment is put into it, so nobody teases or doubts by a coin. */
export const quiet = (room) => ({ ...room, moments: [] });

/**
 * The library with the room as it was on that evening. A question of the mirror puts its own small moment into the room (`roomFor`), and which one it was
 * need not be kept: the letters by which an evening knows its files tell it.
 */
export function asPlayed(value, library) {
  const room = library.rooms[value.room];
  if (!room) return library;
  const was = [room, quiet(room), ...QUESTIONS.map((question) => roomFor(room, question))].find((one) => fingerprint(one, library, value.vary) === value.content);
  return was && was !== room ? { ...library, rooms: { ...library.rooms, [room.id]: was } } : library;
}
/** An evening once more, see `again` of sim/episode.js. */
export const replayed = (value, library) => again(value, asPlayed(value, library));
/** Whether a talk can go on from a moment of it: only while the room is the same, word for word. */
export const leadsBack = (value, library) => playable(value, asPlayed(value, library));

/**
 * @param {object} o  talking: see talking.js; plan: what was chosen at the door; room: as it was played; library; at, day: when; evenings: the entries of the vault
 * @returns {{id:string, value:object}|null} an entry for the vault, or null when the visitor has said nothing, or only what is nobody's business: then there is nothing to read.
 *   The sheet is made from what is kept and not from the talk itself, so whatever stands on it can be found in the vault again
 */
export function eveningOf({ talking, plan, room, library, at, day, evenings, known = [] }) {
  if (!talking.said) return null;
  const { plays } = talking, { talk } = plays.at(-1), events = plays.flatMap((one) => one.events), guessed = guessedOf(plan.guessed, talk, events), as = { ...library, rooms: { ...library.rooms, [room.id]: room } };
  const value = played({
    play: plays, room, library, at, day, vary: plan.vary, known, notes: plan.notes ?? [], guessed, asked: plan.asked, from: plan.from, here: talking.here,
    first: !plan.from && !evenings.some(({ value: one }) => one.day === day && !one.from), wrote: plan.care ? { care: true } : {}, table: plan.table ?? null,
  });
  // An evening that was too long to keep its steps still gets its sheet. Nobody can go back into it, and the sheet says so at once.
  const run = again(value, as) ?? (value.cut ? seen(plays) : null), earlier = plan.from && evenings.find((one) => one.id === plan.from.episode)?.value.sheet;
  const sheet = run && sheetOf(run.talk, run.events, library.moments ?? [], { title: room.title, day, guessed, says: sayingsOf(room), ...(earlier ? { from: plan.from.event, before: earlier } : {}) });
  return sheet ? freeze({ id: `${day}-${at.toString(36)}`, value: fitted({ ...value, sheet: value.cut ? { ...sheet, again: { left: 0, why: 'This evening was too long to be kept step by step, so there is no way back into it.' } } : sheet }) }) : null;
}

/**
 * An evening once more, without these words of the visitor. Its sheet is made anew, so that they do not stand there either; when the evening cannot be played again there is
 * nothing to make one from, and the old one goes, because it may hold them.
 * @param {object|null} first  of a second try: the evening it hangs on, as it is by now
 */
export function leftOut(value, words, library, first = null) {
  const rest = withoutWords(value, words), as = asPlayed(rest, library), run = again(rest, as), { title, day, guessed, from } = rest;
  const sheet = run && sheetOf(run.talk, run.events, library.moments ?? [], { title, day, guessed, says: sayingsOf(as.rooms[rest.room]), ...(from && first?.sheet ? { from: from.event, before: first.sheet } : {}) });
  return fitted({ ...rest, sheet: sheet || null });
}

/**
 * Back to the moment before an event of an evening: "Say it now". What stood on the card is not kept in an evening, so it comes from whoever still has it; else there are three dots.
 * @returns what `createTalking` takes as `saved`; null when the room has been rewritten since
 */
export function backTo(value, event, library, card = null) {
  const parts = replayed(value, library)?.parts;
  const part = parts?.findIndex(({ opening, inputs }) => createPlay(opening, { from: inputs }).events.some(({ id }) => id === event)) ?? -1;
  if (part < 0) return null;
  const { slots, you, known = [] } = parts[0].opening;
  return freeze({
    seed: value.seed, seeds: freeze(value.parts.map(({ seed }) => seed)), here: Boolean(value.here), vary: value.vary, card: card ?? { ...slots, ...(you.name ? { name: you.name } : {}) }, notes: value.notes ?? [], known: freeze([...known]),
    mode: value.mode, phase: 'in', waits: false, done: freeze(parts.slice(0, part).map(({ inputs }) => inputs)), inputs: before(parts[part].opening, parts[part].inputs, event),
  });
}
