// How far luck alone carries two numbers of an evening. A hundred evenings are played at the same table by somebody who asks as often as the visitor and talks as long (sim/crowd).
// They say something about luck and our rules, and nothing about the visitor. So they are worked out while the sheet lies open, and never kept.
import { bandOf } from '../../../sim/crowd/luck.js';
import { madeFrom } from '../../../sim/crowd/standIn.js';
import { atTable, wentOn } from '../../../sim/episode.js';
import { luckOn } from '../../../sim/sheet.js';
import { asPlayed, replayed } from '../keeping.js';

/** How much one talked, which is only known of a talk that went to its end, and how often one asked. Most of the other numbers go up and down with these two. */
const SHOWN = ['turnShare', 'questions'];
const FEWEST = 3; // remarks: over fewer a hundred evenings all give the same number, and that is no luck [J]
const LENT = 4, REST = 12; // ms: so much of each picture, and then the town goes on

/** Whether luck can be worked out for an evening at all: a second try is the end of another one, beside something that hurt no number stands, next to nothing said is too little,
 *  and an evening that went on after its last part was longer than any that is played here. */
export const hasLuck = (episode, library) => !episode.from && !episode.wrote?.care && episode.counts?.turns >= FEWEST && !wentOn(episode, library);

/** The work, in slices: `next()` until it is done, then `value` holds the lines for the sheet. null where there is none, or the evening cannot be played once more. */
export function luckIn(episode, library, { evenings = 100 } = {}) {
  const play = hasLuck(episode, library) ? replayed(episode, library) : null;
  if (!play) return null;
  const as = asPlayed(episode, library), { room, shelf } = atTable(as.rooms[episode.room], as, episode.table), { counts, quiet, left } = madeFrom(play.events, { mode: episode.mode });
  const card = Object.fromEntries((episode.card || []).map((slot) => [slot, '…']));
  return (function* lines() {
    const { rows } = yield* bandOf(counts, room, shelf, { evenings, quiet, left, vary: episode.vary, card, mode: episode.mode, seed: episode.seed });
    return rows.filter(({ count }) => SHOWN.includes(count)).map(luckOn);
  })();
}

/** Does work in slices and hands over what comes of it. Returns what stops it. */
export function inSlices(work, done) {
  let stopped = false;
  (function goOn() {
    if (stopped) return;
    const end = performance.now() + LENT;
    let part;
    do part = work.next(); while (!part.done && performance.now() < end);
    if (part.done) done(part.value); else setTimeout(goOn, REST);
  })();
  return () => { stopped = true; };
}
