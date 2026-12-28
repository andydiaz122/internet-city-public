// From a play to an evening in the vault with its sheet, and from an evening back to a moment of it.
import { again, fitted, isEpisode, played, seen } from '../../../sim/episode.js';
import { cameTo } from '../../../sim/guess.js';
import { before, createPlay } from '../../../sim/play.js';
import { sayingsOf, sheetOf } from '../../../sim/sheet.js';

const two = (n) => String(n).padStart(2, '0');
/** The day on the visitor's own clock. */
export const dayOf = (at) => { const d = new Date(at); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
export const eveningsOf = (me) => me.all('episode').filter(({ value }) => isEpisode(value));

/**
 * An evening as it goes into the vault. The sheet is made from what will be kept and not from the play itself: whatever stands on it can be found in the vault again.
 * @param {object} o  play, opening: see sim/play.js; of an evening that went on every play, and the opening of the first; vary, table: see `played`; from: { episode, event } of a second try; evenings: the entries of the vault; id: its own name there
 * @returns {object|null} null when nothing was said that a sheet could be made of
 */
export function eveningOf({ play, opening, room, library, vary = [], from = null, guessed = [], asked = false, at, id, evenings, notes = [], wrote = {}, table = null }) {
  const day = dayOf(at), first = !from && !evenings.some((one) => one.id !== id && one.value.day === day && !one.value.from);
  const value = played({ play, room, library, at, day, vary, known: opening.known ?? [], notes, here: opening.you?.at === 'in', first, from, guessed, asked, wrote, table }), run = again(value, library) ?? (value.cut ? seen(play) : null);
  if (!run) return null;
  const guesses = guessed.map((one) => ({ ...one, was: cameTo(one.count, run.talk, run.events).value })), earlier = from && evenings.find((one) => one.id === from.episode)?.value;
  const sheet = sheetOf(run.talk, run.events, library.moments ?? [], { title: room.title, day, guessed: guesses, says: sayingsOf(room), ...(earlier ? { from: from.event, before: earlier.sheet } : {}) });
  // Without its steps nobody can go back into an evening, and the sheet says so at once and not only when somebody tries.
  return sheet && fitted({ ...value, guessed: guesses, sheet: value.cut ? { ...sheet, again: { left: 0, why: 'This evening was too long to be kept step by step, so there is no way back into it.' } } : sheet });
}

/** Where a second try goes back to: always the first evening, also from the sheet of another try, so that all of them are tries at the same moment. */
export const firstTime = (value, id, event) => value.from ?? { episode: id, event };

/** What stood on the card is not kept with an evening, so three dots stand in its place. Whoever still has the card can put the words back: they take as long to say. */
const withWords = (opening, card) => (card ? { ...opening, slots: Object.fromEntries(Object.entries(opening.slots).map(([slot, dots]) => [slot, card[slot] ?? dots])) } : opening);
/** What the table needs to go on from the moment before an event: `{ opening, from, earlier }`, with the talks before it on that evening, or null when the room is another one by now. */
export function backTo(value, event, library, card = null) {
  const talks = (again(value, library)?.parts ?? []).map(({ opening, inputs }) => ({ opening: withWords(opening, card), inputs })).map(({ opening, inputs }) => ({ opening, inputs, play: createPlay(opening, { from: inputs }) })), at = talks.findIndex(({ play }) => play.events.some(({ id }) => id === event));
  return at < 0 ? null : { opening: talks[at].opening, from: before(talks[at].opening, talks[at].inputs, event), earlier: talks.slice(0, at).map(({ opening, play }) => ({ opening, play })) };
}
