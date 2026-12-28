// "Which of these ways gets a second question from Margo more often?" A thousand runs give an answer to twelve digits, and
// it can still hang on a number that somebody here once made up. So the question is put to two hundred versions of the
// rules. Only what comes first in most of them is said, and never what we have put in ourselves.
import { SWITCHES, versionOf, withoutThe } from './constants.js';
import { drained, evening, gettingReady, RUN, runsOf } from './run.js';
import { strategyOf } from './strategies.js';

const freeze = Object.freeze;
const mean = (list) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
const all = (tally) => Object.values(tally).reduce((a, b) => a + b, 0);
const from = (tally, who) => (who ? tally[who] ?? 0 : all(tally));

/**
 * What can be asked about a way: something that happens around the visitor. `is` is said after "Which of these ways …".
 * What the visitor does themselves, and what somebody feels, cannot be asked: the first is how the way was written, the
 * second is one of our numbers added up.
 */
export const QUESTIONS = freeze({
  'is asked more': { is: 'gets more questions', of: (one, who) => from(one.asksYou, who) },
  'a second question': { is: 'gets a second question more often', of: (one, who) => (who ? from(one.asksYou, who) >= 2 : Object.values(one.asksYou).some((n) => n >= 2)) },
  'is spoken to more': { is: 'is spoken to more', of: (one, who) => from(one.speaksToYou, who) },
  'left lying': { is: 'has more remarks left lying', of: (one) => one.leftLying },
  'a secret': { is: 'hears more often what they do not tell everybody', of: (one, who) => one.told.some((told) => !who || told.who === who), asks: true },
  'talks longer': { is: 'keeps the talk going longer', of: (one) => one.seconds / 60, unless: ['leaves', 'quietAfter'] },
  'gets a yes': { is: 'gets a yes more often', of: (one) => one.matter?.stands === 'agree' },
  'gets something': { is: 'gets at least a part of it more often', of: (one) => ['agree', 'partial', 'condition'].includes(one.matter?.stands) },
  'gets a last no': { is: 'gets a last no more often', of: (one) => !!one.matter?.no },
  'another evening': { is: 'ends with a wish for another evening more often', of: (one) => !!one.wish?.yes },
  'they go': { is: 'is left sitting more often', of: (one) => one.over.why === 'they left' },
});

const DONE_BY = freeze(['turns', 'turnShare', 'words', 'longest', 'questions', 'followUps', 'tiesOn', 'askedOn', 'ownStory', 'hedged', 'answered', 'share', 'wordShare', 'firstWord', 'cutIn', 'tookPauses', 'tookAll', 'seconds']);
const FELT = freeze(['warmth', 'trust', 'strain', 'interest']);

/** Whether we know the answer before any run, because we wrote it down. */
function writtenDown({ count, ways }) {
  if (DONE_BY.includes(count)) return `We decide how much a way ${count === 'words' || count === 'longest' ? 'says at once' : 'does that'} when we write it. No run can tell you anything about it.`;
  if (FELT.includes(count)) return `How ${count === 'interest' ? 'interested' : count === 'trust' ? 'trusting' : count === 'strain' ? 'strained' : 'warm'} somebody becomes is a number that we add for each thing you do. Asking for it only gives you our own numbers back.`;
  const { unless = [], asks } = QUESTIONS[count] ?? {};
  const written = ways.find((way) => unless.some((what) => way.manner?.[what] !== undefined));
  if (written) return `"${written.id}" is written to stop early. That is why its evening is shorter.`;
  const silent = asks && ways.find((way) => way.manner && !way.manner.does.asks);
  return silent ? `"${silent.id}" never asks one of them about their life, and here nobody tells such a thing without being asked.` : null;
}

const VERSIONS = 200;
/** One answer in so many versions counts as settled [J]. */
const ENOUGH = 0.8;
const EVENINGS = 20;
/** So many evenings of each way when one thing of ours is switched off. */
const CLOSER = 120;
/** A lead that shrinks to this part of itself without one of our numbers was that number [J]. */
const LEFT = 1 / 3;

/** What each way comes to on the same evenings, on average, with these numbers and these shared words. */
function* compared({ room, library, ways, count, who, vary, card, mode, graphs }, { evenings, seed, floor, heart }) {
  const { of } = QUESTIONS[count];
  const found = [];
  for (const strategy of ways) {
    const { evenings: records } = yield* runsOf({ room, library, strategy, evenings, seed, vary, card, mode, graphs, floor, heart, reads: false });
    found.push(mean(records.map((one) => Number(of(one, who)))));
  }
  return found;
}

const leadOf = (values, first) => values[first] - Math.max(...values.filter((_, i) => i !== first));
/** `common/curious@margo` is the habit `curious`. What belongs to a subject or to one person's life is no habit of everybody's. */
const habitOf = (id) => (id?.startsWith('common/') ? id.slice('common/'.length).split(/[@.]/)[0] : null);
/** What everybody could say, without some of the habits. */
function thinned(graph, ids) {
  const stays = ({ id }) => !ids.includes(habitOf(id));
  return freeze({ ...graph, ties: new Map([...graph.ties].map(([tie, points]) => [tie, points.filter(stays)])), openers: graph.openers.filter(stays), arms: graph.arms.filter(stays) });
}

const DOING = freeze({
  tell: 'you tell something', answer: 'you answer', ask: 'you ask something', reason: 'you give a reason', object: 'you speak against something', offer: 'you offer something', request: 'you want something',
  plead: 'you beg', agree: 'you agree', praise: 'you praise somebody', joke: 'you make a joke', silence: 'you say nothing', refuse: 'you say no',
});
/**
 * What everybody here has ready for whatever a visitor does, in families: "Everybody asks back when you tell something" is
 * one rule of ours, although in the bar it stands under two dozen names. And each such remark by itself.
 */
function habitsOf(graphs) {
  const points = graphs.flatMap((graph) => [...graph.points.values()]).filter(({ id }) => habitOf(id));
  const tied = (point, act) => point.re?.some((tie) => tie === `@${act}` || tie.startsWith(`@${act}:`));
  const names = (list) => [...new Set(list.map(({ id }) => habitOf(id)))];
  const families = Object.entries(DOING).flatMap(([act, when]) => [true, false].map((asks) => ({ id: `common/${asks ? 'asks' : 'speaks'} after ${act}`, ids: names(points.filter((point) => !!point.asks === asks && tied(point, act))), is: `our rule that everybody ${asks ? 'asks back' : 'has something to say'} when ${when}` })));
  return [...families, ...names(points).map((id) => ({ id: `common/${id}`, ids: [id], is: `one remark that everybody here has ready: "${points.find((point) => habitOf(point.id) === id).says[0]}"` }))].filter(({ ids }) => ids.length);
}

const HABITS = 10;
/** The habits that come up much more with one way than with another: what does not cannot make the difference. */
function* habitsThatDiffer({ room, library, ways, vary, card, mode, graphs }, seed) {
  const seen = {};
  for (const [i, way] of ways.entries()) {
    for (let k = 0; k < EVENINGS; k++) {
      const { events } = yield* evening({ room, library, graphs, way, seed: `${RUN}${seed} ${k}`, vary, card, mode });
      for (const { point } of events) if (habitOf(point)) (seen[habitOf(point)] ??= ways.map(() => 0))[i]++;
    }
  }
  const apart = ({ ids }) => { const times = ways.map((_, i) => ids.reduce((sum, id) => sum + (seen[id]?.[i] ?? 0), 0)); return Math.max(...times) - Math.min(...times); };
  return habitsOf(graphs).map((habit) => ({ ...habit, apart: apart(habit) })).filter((habit) => habit.apart >= EVENINGS / 4).sort((a, b) => b.apart - a.apart || b.ids.length - a.ids.length).slice(0, HABITS);
}

/**
 * The one thing of ours that carries the lead, if there is one: a number, or something that everybody here has ready.
 * Each is switched off by itself, on the same evenings.
 */
function* carriedBy(question, first, seed, many) {
  const plain = yield* compared(question, { evenings: many, seed });
  const lead = leadOf(plain, first);
  if (!(lead > 0)) return null;
  const falls = (values) => leadOf(values, first) < LEFT * lead;
  // All numbers at once first. If the lead stands without any of them, it is none of them that carries it.
  const fallsWithout = function* (rows, evenings) { return falls(yield* compared(question, { evenings, seed, ...withoutThe(rows) })); };
  if (yield* fallsWithout(SWITCHES.flatMap(({ rows }) => rows), many)) {
    for (const { id, is, rows } of SWITCHES) if ((yield* fallsWithout(rows, Math.ceil(many / 3))) && (yield* fallsWithout(rows, many))) return { what: id, is };
  }
  for (const { id, ids, is } of yield* habitsThatDiffer(question, seed)) {
    if (falls(yield* compared({ ...question, graphs: question.graphs.map((graph) => thinned(graph, ids)) }, { evenings: many, seed }))) return { what: id, is };
  }
  return null;
}
const refused = (question, why, more = {}) => freeze({ format: 'settles/1', about: 'our rules', settled: false, refused: true, why, first: null, in: 0, of: 0, ...more, says: `We do not answer this. ${why}` });

/**
 * Puts a question to many versions of the rules.
 * @param {object} question `room`, `library`; `ways` two or more, by name or as functions; `count` one of `QUESTIONS`; `who` at
 *   the table it is about; `vary`, `card`, `mode` as for a play
 * @param {object} o `versions`; `evenings` in each of them; `seed`; `closer` with how many evenings what carries the lead is searched for, 0 for not at all
 */
export function* settling({ room, library, ways: given, count, who, vary = [], card, mode = 'typed' }, { versions = VERSIONS, evenings = EVENINGS, seed = 'settles', closer = CLOSER } = {}) {
  const ways = given.map(strategyOf);
  const known = writtenDown({ count, ways });
  if (known) return refused(count, known);
  if (!QUESTIONS[count]) throw new Error(`Nobody can ask for "${count}" here. There are: ${Object.keys(QUESTIONS).join(', ')}.`);
  const question = { room, library, ways, count, who, vary, card, mode, graphs: yield* gettingReady(room, library, { vary, card }) };
  const firsts = ways.map(() => 0);
  const values = [];
  for (let v = 0; v < versions; v++) {
    // Every version has evenings of its own. With the same ones the luck of twenty evenings would look like a rule.
    const found = yield* compared(question, { evenings, seed: `${seed} ${v}`, ...versionOf(`${seed} ${v}`) });
    values.push(found);
    const best = Math.max(...found);
    if (found.filter((value) => value === best).length === 1) firsts[found.indexOf(best)]++;
  }
  const first = firsts.indexOf(Math.max(...firsts));
  const settled = firsts[first] >= ENOUGH * versions;
  const averages = freeze(Object.fromEntries(ways.map((way, i) => [way.id, Math.round(1000 * mean(values.map((one) => one[i]))) / 1000])));
  const alike = versions - firsts.reduce((a, b) => a + b, 0);
  const answer = { first: alike === versions ? null : ways[first].id, in: firsts[first], of: versions, alike, averages, evenings };
  if (settled && closer) {
    const by = yield* carriedBy(question, first, `${seed} closer`, closer);
    if (by) return refused(count, `"${ways[first].id}" comes first in ${firsts[first]} of ${versions}, but only because of ${by.is}. We wrote that ourselves.`, { ...answer, by: by.what });
  }
  return freeze({
    format: 'settles/1', about: 'our rules', settled, refused: false, ...answer,
    says: settled ? `Which of these ways ${QUESTIONS[count].is}? By our rules "${ways[first].id}", first in ${firsts[first]} of ${versions} versions.` : unsettled(answer),
  });
}
function unsettled({ first, in: times, of, alike }) {
  if (!first) return 'Our rules do not settle this. In this room these ways come out exactly alike.';
  return `Our rules do not settle this. "${first}" comes first in only ${times} of ${of} versions${alike ? `, and in ${alike} nobody does` : ''}.`;
}
export const settles = (question, options) => drained(settling(question, options));
