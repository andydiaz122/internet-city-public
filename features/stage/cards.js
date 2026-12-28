// The card beside a talk. Whatever stands on it, the way to stop and the line of help are always on it, above everything that can grow.
import { HELP } from './help.js';

const SHOWN = { wide: 5, narrow: 2 }; // lines of the talk that can be read back; in a narrow window the face is more
export const GAP = '\u2003'; // between two links that stand side by side
/** What somebody has typed may be one endless word: it gets places where the line may break. */
export const soft = (text) => text.replace(/\S{20}(?=\S)/gu, '$&\u200b');

/** @param {object} k the kit of a sheet  @param {object} s the state, see page.js  @param {object} act what the words do */
export function drawCard(k, s, act) {
  const help = () => k.small(HELP.short), leave = () => k.link('Leave the stage', act.leave);
  const back = () => s.lines.length > 0 && [k.rule(), k.list(s.lines.slice(-(s.narrow ? SHOWN.narrow : SHOWN.wide)).map(({ name, line }) => [k.quiet(`${name}: `), soft(line)]))];
  const date = () => [
    k.field({ label: 'When is the real talk?', hint: 'The day after it you will be asked once how it was. Leave it empty if there is none.', type: 'date', value: s.keep.date, most: 10, onInput: act.date }),
    k.check({ label: 'Keep only that I practised, not what I said', on: s.keep.only, onChange: act.only }),
    s.keep.done ? k.news(s.keep.news) : [k.p(k.link('Keep this', act.keep)), k.news(s.keep.news)],
  ];
  if (s.mode === 'coming') return [k.p(`${s.who} is coming on.`), k.p(k.link('Stop', act.leave)), help()];
  if (s.mode === 'danger') return [
    k.large('This is not part of the scene.'),
    k.p('The talk has stopped. If you or somebody else is in danger, or you think about harming yourself, please talk to a person now.'),
    k.table(HELP.lines.map(([where, how]) => [where, k.strong(how)])),
    k.p(k.link(HELP.finder.name, act.finder), ` ${HELP.finder.line}.`),
    k.p(leave()),
  ];
  if (s.mode === 'talk') return [ // the space behind the label: a field with another name is a new one, and empty
    s.clock !== null && k.p(`${Math.ceil(s.clock)} seconds left.`),
    k.field({ label: `You say${' '.repeat(s.turn % 2)}`, value: s.draft, most: 1200, focus: true, onInput: act.typing, onEnter: act.say }),
    k.p(k.link('Say it', () => act.say(s.draft)), GAP, k.link('Stop', act.stop)),
    help(), back(),
  ];
  if (s.mode === 'stopped') return [
    k.large(s.time ? 'The time is over.' : s.stopped),
    k.p(k.link('Go on from the same place', act.goOn), GAP, leave()),
    help(), back(),
  ];
  // After the talk: what it came to, at most one sentence to try again, and what of it is to stay.
  return [
    s.end && k.p(s.end.means),
    s.remark ? [k.p('One sentence to try again:'), k.quote(soft(s.remark.sentence)), k.p(`What the stage did not hear in it: ${s.remark.missing}. ${s.remark.why}`, !s.remark.sure && k.quiet(' The stage may be mistaken.'))] : s.end && k.p('The stage has nothing to add to this one.'),
    s.enough ? k.p('That was the third time, and the lamps go out. From here on only the real talk helps.') : k.p(k.link(s.remark ? 'Once more from there' : 'Once more', act.again)),
    k.p(k.link('See every way it could have gone', act.ways), GAP, leave()),
    help(), k.rule(), date(),
  ];
}
