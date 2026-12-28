// The guess at the door: while the visitor stands before a chair at the table, one question stands beside "Sit down". One key answers it, and sitting down passes it over.
import { byKey, guessedShort, guessTonight } from '../../../sim/guess.js';

const small = (text) => text[0].toLowerCase() + text.slice(1);
const FRESH = 0.5; // seconds since the line was last written: only a question that stands there can be answered

/** @param {object} o  roomOf: the room that is played, as it is written; listening: does the keyboard belong to the walk?; touch: are there fingers and no keys?; evenings: how many there have been; toss: the coin
 *  @returns `asks(play)` what the line beside the chair says, or null; `of(play)` what goes into the evening: { guessed, asked }; `drop()` */
export function createDoor({ roomOf, listening, touch = () => false, evenings, toss = Math.random, clock = () => performance.now() / 1000, target = globalThis.window }) {
  let tonight = null, shown = -Infinity;
  function asks(play) {
    if (!play || touch()) return null;
    if (tonight?.play !== play) tonight = { play, ...guessTonight(roomOf(play), { evenings: evenings(), toss }), said: null };
    if (!tonight.guess) return null;
    shown = clock();
    return { line: tonight.said ? guessedShort(tonight.said) : `Guess: ${small(tonight.guess.short)} 0 to 9` };
  }
  function hear(e) {
    if (!tonight?.guess || clock() - shown > FRESH || !listening() || e.defaultPrevented || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const said = byKey(tonight.guess, e.key);
    if (!said) return;
    tonight = { ...tonight, said };
    e.preventDefault();
  }
  target?.addEventListener('keydown', hear, { capture: true });
  return {
    asks, hear,
    of: (play) => (tonight?.play === play ? { guessed: tonight.said ? [tonight.said] : [], asked: tonight.asked } : { guessed: [], asked: false }),
    drop() { target?.removeEventListener('keydown', hear, { capture: true }); },
  };
}
