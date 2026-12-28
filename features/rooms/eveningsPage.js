// internet://home/evenings: the evenings one has played, as a list. Each can be read again, heard from the other chair, laid beside an earlier one, or taken out.
import { yoursOf } from '../../sim/episode.js';
import { beside, dayInWords, earlierOf, isCare, lineOf } from './evenings.js';
import { field, first, of, row, set, soft, stays } from './setting.js';

export const ADDRESS = 'internet://home/evenings';
const AT_ONCE = 30; // evenings on a page

/** Asked once, on the desk and here. What is written there is what somebody really said; everything else in these rooms was written. */
export const drawDayAfter = (k, due, draft, act, focus = false) => k.box(
  field(k, { label: due.ask, hint: 'In their words, as well as you remember them. It is kept as what was heard. Everything else here was written.', value: draft, most: 600, focus, onInput: act.hears, onEnter: () => act.heard(due.id) }),
  row(k, k.link('Keep it', () => act.heard(due.id)), k.link('Rather not', () => act.notHeard(due.id))),
);

/** The keyboard stands on the question and not on the link: whoever presses Enter twice has taken nothing out. */
const asked = (k, { asks }, entry, act) => first(k.p('Take this evening out? The sheet goes with it, whatever you said again from it, and what the mirror took from it. ', asks && 'It only counts that an evening went. ', k.link('Take it out', () => act.takeOut(entry.id)), ' or ', k.link('keep it', act.keep), '.'), `out ${entry.id}`);

function drawOne(k, s, act, entry, begins) {
  const { id, value } = entry, { heard, take } = value.wrote ?? {}, day = dayInWords(value.day, s.today), which = `${day}, ${value.title ?? value.room}`;
  const head = set(k.p(k.strong(`${day}: `), soft(value.title ?? value.room), value.from && k.quiet(' (one moment of it, said again)')), { role: 'heading', 'aria-level': '2' });
  return k.box(
    begins ? first(head, 'evenings') : head,
    k.p(lineOf(value)),
    take?.say && k.small(`You took along: “${soft(take.when ? `If ${take.when}, then I say: ${take.say}` : take.say)}”`),
    heard && k.small(`Heard: “${soft(heard)}”`),
    s.leaving === id ? asked(k, s, entry, act) : row(k, of(k.link('Open the sheet', () => act.sheet(id)), which), value.counts?.turns > 0 && !isCare(entry) && of(k.link('Hear it from the other chair', () => act.chair(id)), which),
      !isCare(entry) && earlierOf(s.evenings, id).length > 0 && stays(of(k.link(s.beside === id ? 'Put the earlier one away' : 'Beside the time before', () => act.beside(id)), which), `beside ${id}`),
      value.counts?.turns > 0 && stays(of(k.link(s.yours === id ? 'Put your words away' : 'What you said', () => act.yours(id)), which), `yours ${id}`), of(k.link('Take it out', () => act.leaves(id)), which)),
    s.beside === id && drawBeside(k, s, entry), s.yours === id && drawYours(k, s, entry, act),
  );
}

/** Every remark of the visitor. What a list of words takes for private is not all that is: here somebody can leave words out by hand, and is asked once, because nothing brings them back. */
const drawYours = (k, { unsays }, { id, value }, act) => yoursOf(value).map((words, n) => {
  if (words === null) return k.p(k.quiet('Something private. Its words were not kept.'));
  if (unsays !== n) return k.p(`“${soft(words)}” `, stays(of(k.link('Leave the words out', () => act.unsays(n)), words), `words ${id} ${n}`));
  return k.box(k.p(`“${soft(words)}”`), first(k.p('Leave these words out for good? That you said something stays, and so does what was counted. ', k.link('Leave them out', () => act.leaveOut(id, words)), ' or ', k.link('keep them', act.keep), '.'), `unsay ${id} ${n}`));
});

/** What was different this time. Two evenings are two evenings: it says so. */
function drawBeside(k, { evenings, today }, { id, value }) {
  const [before] = earlierOf(evenings, id), { other, same } = beside(before.value, value);
  return [
    other.length ? k.table(other, { head: ['', dayInWords(before.value.day, today), dayInWords(value.day, today) === dayInWords(before.value.day, today) ? 'Later that day' : dayInWords(value.day, today)], right: [1, 2] }) : k.p('Nothing that can be counted was different.'),
    same.length > 0 && k.small(`The same both times: ${same.map(([says, n]) => `${says.toLowerCase()} (${n})`).join(', ')}.`),
    k.small('This is what was different, not why. Two evenings differ by luck as well.'),
  ];
}

/** @param {object} s  evenings: entries, the newest first; today; asks: has a question ever been on the table of the mirror? leaving, beside, yours: ids; unsays: the number of the remark whose words may go; shown: how many; news: what has just happened; fresh: has the page just been opened? due: see dayAfter; heard: what has been written so far; clearing: is everything to go? */
export function drawEvenings(k, s, act) {
  const { evenings } = s, shown = evenings.slice(0, s.shown || AT_ONCE);
  const news = s.news && first(k.p(s.news), s.news), fresh = s.fresh && !s.news, none = k.p('None yet. After a talk it stands here: the day, the room, and one line of what happened.');
  if (!evenings.length) return [news, news ? none : first(none, 'none'), k.p(k.link('What lies before you?', act.desk))];
  return [
    news, s.due && drawDayAfter(k, s.due, s.heard, act, fresh),
    ...shown.map((entry, i) => drawOne(k, s, act, entry, fresh && !s.due && !i)),
    evenings.length > shown.length && k.p(k.link(`Show ${Math.min(AT_ONCE, evenings.length - shown.length)} more`, act.more), ` of ${evenings.length}.`),
    k.rule(),
    row(k, k.link('What lies before you?', act.desk), k.link('The mirror', act.mirror)),
    s.clearing ? first(k.p('All evenings, all questions of the mirror and what you wrote at the desk? ', k.link('Forget all of it', act.clear), ' or ', k.link('keep it', act.keep), '.'), 'clear') : k.small(k.link('Forget everything about these rooms', act.clears)),
  ];
}
