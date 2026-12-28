// The other chair: one hears only oneself, every line after the pause it had. Pure: a sitting is plain data, and time goes by when somebody says so.
import { VISITOR } from '../../sim/table.js';

const PER_SECOND = 3.3; // words
const SHORTEST = 1.2; // seconds that a line stands before the next pause begins
const freeze = Object.freeze;

/** The two things one can say about a line from that chair. */
export const MARKS = freeze({ more: 'Here I would have liked to hear more', stopped: 'Here I stopped listening' });

const spoken = (text) => Math.max(SHORTEST, String(text).split(/\s+/).filter(Boolean).length / PER_SECOND);

/** @param {{id:number, text:string, to:string, pause:number}[]} lines  see `ownLines` */
export const sitDown = (lines, expected = '') => freeze({ lines: freeze(lines.map(freeze)), expected, at: -1, left: lines[0]?.pause ?? 0, speaking: 0, marks: freeze({}), over: !lines.length });

/** The next line is there: it is spoken, and after it comes the pause of the one behind it. */
function speaks(sitting) {
  const at = sitting.at + 1;
  return freeze({ ...sitting, at, speaking: spoken(sitting.lines[at].text), left: sitting.lines[at + 1]?.pause ?? 0 });
}

/** Some time has gone by. */
export function goesBy(sitting, seconds) {
  if (sitting.over) return sitting;
  if (sitting.speaking > 0) {
    const speaking = sitting.speaking - seconds;
    if (speaking > 0) return freeze({ ...sitting, speaking });
    return sitting.at + 1 >= sitting.lines.length ? freeze({ ...sitting, speaking: 0, over: true }) : freeze({ ...sitting, speaking: 0 });
  }
  const left = sitting.left - seconds;
  return left > 0 ? freeze({ ...sitting, left }) : speaks(sitting);
}
/** Whoever does not want to sit through a pause. */
export const further = (sitting) => (sitting.over ? sitting : sitting.at + 1 >= sitting.lines.length ? freeze({ ...sitting, speaking: 0, over: true }) : speaks(sitting));

/** A mark belongs to the line that was heard last. The same key again takes it away. */
export function marked(sitting, kind) {
  const line = sitting.lines[sitting.at];
  if (!line || !MARKS[kind]) return sitting;
  const { [line.id]: was, ...rest } = sitting.marks;
  return freeze({ ...sitting, marks: freeze(was === kind ? rest : { ...rest, [line.id]: kind }) });
}

/** What stands on the last page and in the vault: what was expected, and which lines got a mark. Which words those were is found in the evening itself. */
export const kept = ({ expected, marks }) => freeze({ expected, marks: freeze(Object.entries(marks).map(([event, mark]) => freeze({ event: Number(event), mark }))) });

const isTheirs = { line: ({ kind, who }) => kind === 'line' && who === VISITOR, silence: ({ kind }) => kind === 'silence' };
/** What the visitor said, and where they said nothing, out of what `chairOf` gives. A silence that ended with a line of theirs is the pause of that line and does not come twice.
 *  @param {object[]} chair  see sim/chair.js  @param {object[]} events  the evening: there each of them is found again by the moment it began */
export function ownLines(chair, events) {
  const idOf = ({ kind, at }) => events.find((event) => isTheirs[kind](event) && event.at === at)?.id;
  const goesOn = (one, next) => next?.kind === 'line' && next.after?.at === one.after?.at;
  return freeze(chair.filter((one, i) => one.kind === 'line' || !goesOn(one, chair[i + 1])).map((one) => freeze(one.kind === 'silence'
    ? { id: idOf(one), silent: true, text: `You said nothing for ${Math.round(one.seconds)} seconds.`, to: null, pause: one.seconds }
    : { id: idOf(one), silent: false, text: `${one.text ?? 'Something private. Its words were not kept.'}${one.heard ? '' : ' (It was too loud. Nobody understood it.)'}`, to: one.name ?? 'everybody', pause: one.pause })));
}
