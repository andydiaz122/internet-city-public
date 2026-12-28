// internet://home/evenings/chair: the same evening from the chair opposite. First one says what one expects, then one hears nobody but oneself.
import { MARKS } from './chairing.js';
import { field, first, growing, row, soft } from './setting.js';

export const ADDRESS = 'internet://home/evenings/chair';
const HIGH = 'max(10em, 42%)';
const LAST = 'From this chair you hear yourself. What the real one will think, nobody here knows.';
const secondsIn = (pause) => (pause < 1.5 ? 'At once' : `After ${Math.round(pause)} seconds`);

const heardLine = (k, line, i, mark) => k.p(line.silent ? k.quiet(line.text) : [k.quiet(`${i ? secondsIn(line.pause) : 'First'}, to ${line.to}: `), soft(line.text)], mark && k.quiet(` (${MARKS[mark].replace(/^H/, 'h')})`));

function drawBefore(k, s, act) {
  return [
    k.p(`${s.title}, ${s.when}. You sit where the others sat, and hear only what you said, each line after the pause it had.`),
    field(k, { label: 'Before you hear it: how will it have sounded?', hint: 'A word or two is enough. You may leave it empty.', value: s.draft, most: 200, focus: true, onInput: act.expects, onEnter: act.listen }),
    row(k, k.link('Listen', act.listen), k.link('Not today', act.notToday)),
  ];
}

function drawAfter(k, s, act) {
  const { lines, marks, expected } = s.sitting, on = lines.filter(({ id }) => marks[id]);
  return [
    first(k.p(expected ? `You had expected: “${soft(expected)}”.` : 'You had not said what you expect.'), 'after'),
    on.length ? k.table(on.map((line) => [soft(line.text), k.quiet(MARKS[marks[line.id]])])) : k.p('You marked nothing.'),
    k.large(LAST),
    row(k, k.link('Hear it again', act.again), k.link('Your evenings', act.notToday)),
  ];
}

/** @param {object} s  title, when: which evening; sitting: see chairing.js, or null before it begins; gone: why it cannot be heard any more */
export function drawChair(k, s, act) {
  if (s.gone) return [k.p(s.gone), k.p(first(k.link('Your evenings', act.notToday), 'back'))];
  if (!s.sitting) return drawBefore(k, s, act);
  if (s.sitting.over) return drawAfter(k, s, act);
  const { lines, at, marks, speaking } = s.sitting, now = lines[at];
  return [
    growing(k, HIGH, 'What you said', lines.slice(0, at + 1).map((line, i) => heardLine(k, line, i, marks[line.id]))),
    k.p(k.quiet(now ? (speaking > 0 ? `${at + 1} of ${lines.length}.` : `${at + 1} of ${lines.length}. A pause.`) : 'A pause.')),
    row(k, k.link(MARKS.more, () => act.mark('more'))), row(k, k.link(MARKS.stopped, () => act.mark('stopped'))),
    row(k, first(k.link('Next line', act.further), 'further'), k.link('Not today', act.notToday)),
    k.small('On a keyboard: M for more, S for stopped. ', LAST),
  ];
}
