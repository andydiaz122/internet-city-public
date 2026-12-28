// What the visitor has said about one goal, as it lies in the vault (kind `goal`), and what each click makes of it. Every change gives a new
// object. Whether the figures can use it says chances.js, which throws where something makes no sense: nothing is quietly left out here.

/** The five words for "compared with people who start the same way", in standard deviations. */
export const FIVE = Object.freeze([{ id: -1.5, name: 'clearly below' }, { id: -0.7, name: 'below' }, { id: 0, name: 'like most' }, { id: 0.7, name: 'above' }, { id: 1.5, name: 'clearly above' }]);
export const ENOUGH = 10; // so many results before the city compares them with what it had said
const MOST = 240; // letters of a sentence for oneself

const own = (o, key) => Object.hasOwn(o, key), group = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const line = (x) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, MOST) : '');

export const newGoal = (words, goal, now) => ({ words: line(words), goal, first: {}, answers: {}, levers: [], own: {}, next: null, since: now });
/** An entry of the vault as the pages use it, or null when it is none. */
export function readGoal(value) {
  if (typeof value?.words !== 'string') return null;
  const next = line(value.next?.then) ? { when: line(value.next.when), then: line(value.next.then) } : null;
  return { words: line(value.words), goal: typeof value.goal === 'string' ? value.goal : null, first: group(value.first), answers: group(value.answers), levers: Array.isArray(value.levers) ? value.levers.filter((l) => typeof l === 'string') : [], own: group(value.own), next, since: Number(value.since) || 0 };
}

const without = (o, key) => { const { [key]: _, ...rest } = o; return rest; };
/** Which step is next, or which group one belongs to at a step. null: none of them. */
export const withFirst = (said, id, value) => ({ ...said, first: value === null ? without(said.first, id) : { ...said.first, [id]: value } });
/** null: left out, even where the answers at home would propose something. */
export const withAnswer = (said, id, value) => ({ ...said, answers: { ...said.answers, [id]: value } });
export const withLever = (said, id, on) => ({ ...said, levers: on ? [...said.levers.filter((l) => l !== id), id] : said.levers.filter((l) => l !== id) });
export const withNext = (said, when, then) => ({ ...said, next: line(then) ? { when: line(when), then: line(then) } : null });
/** One real try at a step. */
export function withTry(said, step, passed) {
  const { tries = 0, passed: before = 0 } = group(said.own[step]);
  return { ...said, own: { ...said.own, [step]: { tries: tries + 1, passed: before + (passed ? 1 : 0) } } };
}
/** The last try is taken back. */
export function withoutTry(said, step, passed) {
  const { tries = 0, passed: before = 0 } = group(said.own[step]);
  return { ...said, own: tries <= 1 ? without(said.own, step) : { ...said.own, [step]: { tries: tries - 1, passed: Math.max(0, before - (passed ? 1 : 0)) } } };
}

const nearest = (value) => FIVE.reduce((best, one) => (Math.abs(one.id - value) < Math.abs(best.id - value) ? one : best)).id;
/** The answers that count: what was said here comes before what the answers at home propose.
 *  @param {Object<string,{value:number, from:string[]}>} proposed from proposals() of features/you/known.js
 *  @returns {{answers:Object<string,number>, from:Object<string,string[]>}} from: where a proposal comes from, for those that are one */
export function answersWith(said, proposed, asked) {
  const ideas = asked.filter((id) => own(proposed, id) && !own(said.answers, id));
  return { answers: { ...said.answers, ...Object.fromEntries(ideas.map((id) => [id, nearest(proposed[id].value)])) }, from: Object.fromEntries(ideas.map((id) => [id, proposed[id].from])) };
}

/** What the city had said before a try, and what came of it (kind `record`). chance null: it had said nothing, and then nothing is written down. */
export const recordOf = ({ goal, step, name, chance, passed, now }) => ({ what: name, tried: 1, through: passed ? 1 : 0, since: now, goal, step, ...(chance === null ? {} : { said: Math.round(chance * 1e4) / 1e4 }) });
/** How good the city's figures were for this visitor. 0 is perfect; whoever always says 50 of 100 gets .25.
 *  @param {object[]} values of the kind `record`; those the city had said nothing about do not count
 *  @returns {{many:number, score:number|null}} score: null until there are ten */
export function brier(values) {
  const told = values.filter((r) => typeof r?.said === 'number' && r.said >= 0 && r.said <= 1 && (r.through === 0 || r.through === 1) && r.tried === 1);
  return { many: told.length, score: told.length < ENOUGH ? null : told.reduce((sum, r) => sum + (r.said - r.through) ** 2, 0) / told.length };
}
