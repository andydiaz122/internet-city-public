// The figures of the goal desk in plain sentences. No arithmetic: every number has been counted elsewhere (chances.js, rows.js) and is only said here.
import { people } from './chances.js';

const NOUN = { person: ['person', 'people'], application: ['application', 'applications'], organisation: ['company', 'companies'], work: ['work', 'works'], try: ['try', 'tries'] };
/** What the hundred are. Applications are not people, and the visitor has to be told which. */
export const noun = (per, n = 2) => (NOUN[per] ?? NOUN.person)[n === 1 ? 0 : 1];

/** The two numbers in the words of people(): { n, of }. "1 in 2,000" is { n: 1, of: 2000 }. */
export function counted(share) {
  const [n, of] = people(share).match(/[\d,]+/g).map((t) => Number(t.replace(/,/g, '')));
  return /^fewer/.test(people(share)) ? { n: 0, of: 100_000 } : { n, of };
}
const many = (n) => n.toLocaleString('en-US');
/** "62 of 100 get through", "1 of 100 gets through". */
export const passing = (share) => `${people(share)} ${/^1 /.test(people(share)) ? 'gets' : 'get'} through`;
/** "48 to 59", or both ends in full where they are counted in different hundreds. */
export function between({ low, high }) {
  const a = counted(low), b = counted(high);
  return a.of === b.of ? (a.n === b.n ? `${many(a.n)}` : `${many(a.n)} to ${many(b.n)}`) : `${people(low)} to ${people(high)}`;
}
const about = ({ n, of }) => (n === 0 ? 'fewer than 1' : n === of ? 'all' : `about ${many(n)}`);
const quoted = (text) => `“${text}”`;
/** A name in the middle of a sentence or as a title of its own. */
export const titled = (name) => name.slice(0, 1).toUpperCase() + name.slice(1);
export const listed = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);

/** How many get through: the sentence, and what has to be said beside it.
 *  @param {object} walk from chances.walk()  @param {boolean} told whether the visitor has said anything that counts  @returns {{main:string, more:string[], range:object|null}} */
export function outcome(walk, told) {
  const name = (id) => quoted(walk.steps.find((s) => s.id === id)?.name ?? id), group = (n) => `Of ${many(n)} ${noun(walk.per)} who start ${told ? 'with your answers' : 'here'}`, things = walk.per && walk.per !== 'person';
  const which = things ? [`These are ${noun(walk.per)}, not people.`] : [];
  if (!walk.steps.length) return { main: 'Every step the city knows is behind you.', more: [], range: null };
  if (walk.whole) {
    const got = counted(walk.whole.middle), most = counted(walk.crowd);
    return { main: `${group(got.of)}, ${about(got)} ${got.n === 1 ? 'gets' : 'get'} through (honest range ${between(walk.whole)}).`, more: [told && `Of ${many(most.of)} average starters: ${many(most.n)}.`, ...which, 'The rest is unknown to us.'].filter(Boolean), range: walk.whole };
  }
  const next = name(walk.unknown[0]);
  if (walk.upTo === null) return { main: `There is no rate here for the next step, ${next}.`, more: ['So the city does not know how many get through, and says no number for the whole way.'], range: null };
  const got = counted(walk.upTo), last = name(walk.chain.at(-1));
  return { main: `${group(got.of)}, at most ${many(got.n)} ${got.n === 1 ? 'gets' : 'get'} through.`, more: [`So many come past ${last} (honest range ${between(walk.upToRange)}). There is no rate here for the step after it, ${next}.`, ...which], range: walk.upToRange };
}

/** So many more get on with one thing changed. Where the way ends at a step that nobody has counted, only that they come that far. */
export function gain(more, of, walk) {
  const one = more <= 1, on = walk.whole ? `${one ? 'gets' : 'get'} through` : `${one ? 'comes' : 'come'} past ${quoted(walk.steps.find((s) => s.id === walk.chain.at(-1)).name)}`;
  return `${more > 0 ? more : 'Fewer than one'} more of ${many(of)} ${on}`;
}

/** One line for each fate. The sources say how many got past a step, and never why the others did not: so nobody here is "refused" or "gave up". @param {{fate:string, at:string|null, many:number, again:number}} pile */
export function fateOf(pile, walk) {
  const step = quoted(walk.steps.find((s) => s.id === pile.at)?.name ?? ''), more = pile.again ? `; ${pile.again} of them needed another try` : '', one = pile.many === 1, not = `${one ? 'does' : 'do'} not get past ${step}`;
  return { through: `${one ? 'gets' : 'get'} through${more}`, stopped: not, elsewhere: not, unknown: `${one ? 'stands' : 'stand'} before ${step}, where the estimate ends${more}` }[pile.fate];
}

/** [short, usual, long] in months, each may be null. */
export function lasts(months) {
  const known = (months ?? []).filter((m) => m !== null && m > 0);
  if (!known.length) return null;
  const years = known.every((m) => m >= 12), unit = (m) => (years ? Math.round(m / 6) / 2 : m), low = unit(Math.min(...known)), high = unit(Math.max(...known));
  return `${low === high ? `about ${low}` : `${low} to ${high}`} ${years ? 'year' : 'month'}${high === 1 ? '' : 's'}`;
}
const dollars = (n) => `$${n.toLocaleString('en-US')}`;
export function costs(cost) {
  if (!cost) return null;
  const { low = null, high = null, what, year } = cost, sum = low === null ? `up to ${dollars(high)}` : high === null ? `from ${dollars(low)}` : low === high ? dollars(low) : `${dollars(low)} to ${dollars(high)}`;
  return `${sum} (${[what, String(what).includes(String(year)) ? null : year].filter(Boolean).join(', ')})`;
}

/** What stands under a step: who was counted, how long, how much, how often. Only what is known; the rest is named once. */
export function facts(step) {
  const known = [['Takes', lasts(step.months)], ['Costs', costs(step.cost)], ['Another try', step.again === null || step.again === undefined ? null : `of 100 who try again, ${counted(step.again).n} pass`]];
  const missing = known.filter(([, text]) => !text).map(([what]) => ({ Takes: 'how long it takes', Costs: 'what it costs', 'Another try': 'how often one can try again' })[what]);
  return { known: known.filter(([, text]) => text), missing: missing.length ? `Not found: ${listed(missing)}.` : '' };
}
export const SURE = { high: 'Well counted.', moderate: 'Counted, with some doubt.', low: 'A weak source.' };

const OFFERS = {
  practice_testing_class: ['Test yourself instead of reading again', 'the same hours, used differently'], srl_training: ['Learn to plan, watch and correct your own study', 'some hours of instruction, then a weekly plan'],
  tutoring: ['Get a tutor', 'money or a volunteer, three times a week', 'Measured with school children.'], interleaving: ['Mix the kinds of problems you practise', 'the same hours, in another order', 'Measured in mathematics.'],
  attendance_policy: ['Go to every class', 'the hours of the class'], monitoring: ['Write your progress down where somebody sees it', 'a few minutes a week'], ifthen_all: ['Make one or two if-then plans', 'ten minutes'],
  goal_setting: ['Set yourself a hard goal, in public', 'a few minutes'], mentor_career: ['Find a mentor', 'some meetings'], sponsorship_salary: ['Be recommended by somebody inside', 'time with people outside your own circle'], search_course: ['Take a course in looking for work', 'some days'],
};
const RESTS_ON = { experiment: 'Experiments: a lot was drawn who did this and who did not.', 'comparison of policies': 'Classes with and without this rule were compared.', observed: 'Only observed: whoever had this did better, and nobody knows whether this was the reason.' };
/** @param {{id:string, do:string, cost:string, design:string}} lever */
export const offer = ({ id, do: does, cost, design }) => { const [text = does, price = cost, note = ''] = OFFERS[id] ?? []; return { text, cost: price, rests: [RESTS_ON[design] ?? 'What this rests on is not known.', note].filter(Boolean).join(' ') }; };

/** Words of help instead of a chance. The number to call comes first. */
export const APART = Object.freeze({
  'self-harm': { title: 'There is somebody to talk to', lines: ['If you are thinking of hurting yourself or of ending your life, please talk to somebody today. In the US you can call or text 988 at any hour, and findahelpline.com lists lines for other countries.'], link: ['findahelpline.com', 'https://findahelpline.com/'] },
  danger: { title: 'Call for help first', lines: ['Call 911 in the US, 112 in Europe, otherwise the local number.', 'The city cannot help in danger, and it works out no chances for this.'] },
  crime: { title: 'No chances for this', lines: ['The city does not work out chances for this, because the figures would only help somebody to do harm.'] },
  health: { title: 'No chances for this', lines: ['The city does not work out chances for this, because what helps with an illness depends on things only a doctor can see.'] },
  money: { title: 'No advice about money', lines: ['The city gives no advice about debts, betting or trading: it does not know what you have and what you owe, and a wrong figure can cost you both.'] },
});
