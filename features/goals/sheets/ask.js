// The question at the goal desk, and what the city makes of the answer.
import { APART, titled } from '../words.js';
import { ladder } from '../ladder.js';
import { planFields } from './plan.js';

const ALL = 'internet://rehearsal/goals', PAGE = (id) => `internet://rehearsal/goal/${id}`;
const missing = (k, desk) => [k.p(desk.state === 'coming' ? 'The figures are on their way.' : `The city cannot read its file of goals. ${desk.trouble}`)];

/** @param k the kit of a sheet  @param {object} desk from createDesk()  @param {{follow:(address:string)=>void, again:()=>void}} go */
export function drawAsk(k, desk, go) {
  if (desk.state !== 'there') return missing(k, desk);
  const { text, answer } = desk.asked, { current } = desk;
  const ask = (typed) => { const id = desk.ask(typed); if (id) go.follow(PAGE(id)); }, start = () => { desk.type(''); go.again(); }, everything = (note = '') => k.p(note, note && ' ', k.link('All goals the city knows', ALL));

  if (answer?.apart) {
    const { title, lines, link } = APART[answer.apart] ?? APART.danger; // a word the desk does not know is treated as the gravest
    return [k.large(title), ...lines.map((line) => k.p(line)), link && k.p(k.link(...link)), k.rule(), k.small(k.link('Ask something else', start), '. If this was about something else, look through ', k.link('all goals', ALL), '.')];
  }
  const field = k.field({ label: 'What do you want to become, or to manage?', value: text, placeholder: 'I want to be a lawyer', most: 200, focus: true, onInput: (typed) => { desk.asked.text = typed; }, onEnter: ask });
  const top = [field, k.p(k.link('Show me the way', () => ask(desk.asked.text)))];
  if (answer?.near.length) return [...top, k.heading(answer.near.length > 1 ? 'Do you mean one of these?' : 'Do you mean this?'), k.list(answer.near.map(({ goal }) => k.link(titled(desk.nameOf(goal.id)), () => go.follow(PAGE(desk.choose(goal.id)))))), k.p(k.link(answer.near.length > 1 ? 'None of these' : 'No, something else', () => desk.none())), everything()];
  if (answer?.nothing) return [...top, ...unknown(k, desk, everything)];
  return [...top,
    k.p('The city shows the steps toward a goal. Where a rate is available, you can see its source.'),
    current && k.p('You last worked on: ', current.said.goal ? k.link(titled(current.name), PAGE(current.said.goal)) : k.strong(current.name), '.'),
    everything(), k.small('What you type stays on this computer. ', k.link('Where the figures come from', 'internet://rehearsal/sources'))];
}

/** A goal that is not in the file. No chance is named: only the order of the steps, and how one finds out one's own rate. */
function unknown(k, desk, everything) {
  const { type, name, steps, once, most } = ladder(desk.asked.text), { own } = desk;
  return [
    k.heading('I do not know this goal'), k.p('Nobody the city knows of has counted how many people reach it, so there is no figure here.'),
    type === null ? k.p('How would you notice that you have reached it, and by when? If you can say that, write it down again in those words.') : [k.p(`It looks like ${name}. The steps are then usually these:`), k.steps(steps)],
    most && k.p(most),
    k.p(`You can find out your own rate. Try it ten times and write down how often it worked.${once ? ` What counts as one try here: ${once}.` : ''}`),
    k.heading('Your next step'),
    ...planFields(k, { next: own?.next ?? null, typed: desk.asked.plan ??= {}, save: (when, then) => desk.keepOwn(when, then), again: desk.fresh, example: 'call the first of them' }),
    own && k.small(`Kept as your goal: ${own.words}.`), everything('Or look through the others.'),
  ];
}
export { missing };
