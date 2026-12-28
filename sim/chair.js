// The same evening from the chair opposite: only what the visitor said, when, to whom, and what had been said to them just
// before. That is all a person opposite has of somebody. Nothing here says what anybody thought of it, and nothing says how it
// was: whoever reads their own lines in a row sees that without help.
import { VISITOR, inPairs } from './table.js';

const freeze = Object.freeze;
/** From so many seconds on, a pause is one that people opposite notice. [J] */
const PAUSE = 4;
/** One line is enough to know what was answered. */
const LONG = 160;

const nameOf = (talk, id) => talk?.graph?.lives?.[id]?.name ?? (id === 'all' ? 'everybody' : null);
const short = (text) => (text.length <= LONG ? text : `${text.slice(0, text.lastIndexOf(' ', LONG))} …`);
const endOf = (event) => event.at + (event.seconds ?? 0);

/** The last thing somebody else said that had begun before this moment. */
function saidBefore(lines, event, talk) {
  const last = lines.filter((line) => line.who !== VISITOR && line.at < event.at && line.id < event.id).at(-1);
  if (!last) return null;
  return freeze({ who: last.who, name: nameOf(talk, last.who), text: short(last.text), at: last.at, toYou: last.to === VISITOR || last.to === 'all', asks: !!last.asks });
}

/**
 * @param {object[]} events  the events of one evening, as the play gave them
 * @param {object} talk      the talk they belong to: for the names
 * @returns {object[]} in time, each `{ kind: 'line', at, text, to, name, after, pause, long, heard }` or
 *   `{ kind: 'silence', at, seconds, after }`.
 *   `after`: what had just been said, `{ who, name, text, toYou, asks }`, or null when the visitor spoke first.
 *   `pause`: seconds from the end of that line to the first word; 0 when the visitor cut in.
 *   `text` is null for a remark that is nobody's business (sim/private.js): then only the time stands there.
 *   `heard: false`: it was too loud, and nobody understood it.
 */
export function chairOf(events, talk) {
  const lines = events.filter(({ kind }) => kind === 'line');
  return freeze(events.flatMap((event) => {
    const after = saidBefore(lines, event, talk);
    // At a table a silence is the visitor's only after a question; between two it always is, for the other one has just spoken.
    if (event.kind === 'silence') return event.why === 'asked' || inPairs(talk) ? [freeze({ kind: 'silence', at: event.at, seconds: event.seconds, after })] : [];
    if (event.kind !== 'line' || event.who !== VISITOR) return [];
    const before = after && lines.find((line) => line.at === after.at && line.who === after.who);
    const pause = before ? Math.max(0, event.at - endOf(before)) : 0;
    return [freeze({ kind: 'line', at: event.at, text: event.private ? null : event.text, to: event.to, name: nameOf(talk, event.to), after, pause, long: pause >= PAUSE, heard: !event.unheard })];
  }));
}
