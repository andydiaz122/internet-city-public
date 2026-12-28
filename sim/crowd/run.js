// The same evening a thousand times. What comes out says something about our rules: what they make of a way of
// behaving. It says nothing about anybody. So the result has a format of its own, and whatever wants to learn something
// about the visitor has to refuse it (see `refuseRuns`).
import { luck } from '../chance.js';
import { countsOf, momentsOf } from '../measure.js';
import { RUNGS, wishOf } from '../mind.js';
import { castRoom, goesOn, partsIn, varied } from '../room.js';
import { open, step, waitsFor } from '../talk.js';
import { VISITOR } from '../table.js';
import { weave } from '../weave.js';
import { readingAhead, strategyOf } from './strategies.js';

const freeze = Object.freeze;
export const FORMAT = 'runs/1';
/** Every seed of a run begins with this. No play ever gets such a seed, so an evening of a run cannot pass for a play. */
export const RUN = 'run ';
/** Nobody sits down before a few lines have been said. The same for every way, or the ways would differ in this. */
const SITS_AFTER = 5;
const MOST = 1500;
/** So many steps are one slice of work. A page has about eight milliseconds for a picture. */
const SLICE = 12;

export const isRuns = (value) => value?.format === FORMAT;
/** For whoever collects proof about the visitor: a run is none, and must not be taken for it quietly. */
export function refuseRuns(value) {
  for (const one of [value].flat()) {
    if (isRuns(one) || String(one?.seed ?? '').startsWith(RUN)) throw new Error('This is a run. It shows what our rules do, not what somebody did. Only an evening that was played counts here.');
  }
  return value;
}

/** What the way does now, as a step of the talk. */
function inputOf(talk, way, draw, mine) {
  if (talk.you.at !== 'in') return talk.you.left === null && talk.turn > SITS_AFTER ? { kind: 'do', what: 'sits-down' } : { kind: 'next' };
  const now = way(talk, draw, mine);
  if (now?.does) return { kind: 'do', what: now.does };
  if (now) return { kind: 'say', move: now };
  return waitsFor(talk) ? { kind: 'waited' } : { kind: 'next' };
}

/** One evening with all its parts. It stops after every few steps, so that a page can show a picture in between. */
export function* evening({ room, library, graphs, way, seed, vary, card, mode, floor, heart, fast = true }) {
  const events = [];
  const inputs = [];
  const mine = [];
  let talk;
  for (let part = 0; part < graphs.length; part++) {
    if (talk && !goesOn(talk.over)) break;
    talk = open({ ...castRoom(room, library, { seed: `${seed}/${part}`, part, before: talk, vary, card, mode, fast }), graph: graphs[part], floor, heart });
    const draw = luck(`${seed}/${part}`).for('the visitor');
    for (let i = 0; i < MOST && !talk.over; i++) {
      const input = inputOf(talk, way, draw, mine);
      if (input.move?.text) mine.push(input.move.text);
      const result = step(talk, input);
      talk = result.talk;
      events.push(...result.events);
      if (!fast) inputs.push(input);
      if (i % SLICE === SLICE - 1) yield;
    }
  }
  return { talk, events, inputs };
}

/** What everybody could say is the same on all evenings, so it is woven once for each part, and what the visitor's ways say is read once. */
export function* gettingReady(room, library, { vary = [], card } = {}) {
  const graphs = [];
  for (const part of partsIn(varied(room, vary)).keys()) {
    const opening = castRoom(room, library, { seed: 'graph', part, vary, card });
    const { webs, lives, common, cast, said } = opening;
    graphs.push(weave({ webs, lives, common, cast, said }));
    yield;
    yield* readingAhead(open({ ...opening, graph: graphs[part] }));
  }
  return graphs;
}
export const graphsOf = (room, library, how) => drained(gettingReady(room, library, how));

const round = (value, to = 1000) => (Number.isFinite(value) ? Math.round(value * to) / to : value);
const rounded = (fields) => freeze(Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, round(value)])));
const tally = (list) => freeze(list.reduce((all, one) => ({ ...all, [one]: (all[one] ?? 0) + 1 }), {}));

/** What the words of one person are of all words, from the moment the visitor joined. Good for typed plays, where seconds mean nothing. */
export function wordShareOf(events, who = VISITOR) {
  const from = events.find((event) => event.who === VISITOR && (event.what === 'sits-down' || event.kind === 'line'))?.at ?? Infinity;
  const spoken = events.filter((event) => (event.kind === 'line' || event.kind === 'reaction') && event.at >= from);
  const all = spoken.reduce((sum, event) => sum + event.words, 0);
  return all ? spoken.reduce((sum, event) => sum + (event.who === who ? event.words : 0), 0) / all : null;
}

/** After how many seconds at the table the visitor said the last thing, and for how long the talk went on after that. */
export function quietOf(events) {
  const joined = events.find((event) => event.who === VISITOR && (event.what === 'sits-down' || event.kind === 'line'))?.at;
  if (joined === undefined) return freeze({ after: null, for: null });
  const mine = events.filter((event) => event.kind === 'line' && event.who === VISITOR);
  const end = Math.max(...events.map((event) => event.at));
  const last = mine.length ? mine.at(-1).at : joined;
  return freeze({ after: round(last - joined), for: round(end - last) });
}

const endOf = ({ over }) => freeze({ why: over?.why ?? 'cut short', by: over?.by ?? null });
function matterOf(talk) {
  const { matter } = talk.room;
  if (!matter) return null;
  const asked = [...talk.graph.heard.values()].some((entry) => entry.wants && talk.said[entry.key] !== undefined);
  return freeze({ who: matter.who, stands: RUNGS[talk.minds[matter.who]?.rung ?? 0], asked, no: !!talk.no });
}
const wishNow = (talk) => (talk.graph.wish ? freeze({ who: talk.graph.wish.who, yes: wishOf(talk.minds[talk.graph.wish.who]) >= 0 }) : null);

/** How many of the visitor's remarks were followed by nobody. */
const leftLying = (events) => events.filter(({ kind }) => ['line', 'reaction', 'lapse'].includes(kind)).filter((event, i, all) => event.who === VISITOR && all[i + 1]?.kind === 'lapse').length;

/** What an evening counts: the same as for a play, and the visitor's part of the remarks and of the words. */
function countedIn(events) {
  const counts = countsOf(events, { mode: 'spoken' });
  return rounded({ ...counts, turnShare: counts.of ? counts.turns / counts.of : null, wordShare: wordShareOf(events) });
}

/** One evening in plain numbers. No lines are kept: whoever wants to read one plays it again by its seed. */
function recordOf({ talk, events }, { seed, bank }) {
  const theirs = events.filter((event) => event.kind === 'line' && event.who !== VISITOR);
  const yours = events.filter((event) => event.kind === 'line' && event.who === VISITOR);
  return freeze({
    seed, seconds: round(talk.clock), lines: theirs.length + yours.length, over: endOf(talk),
    counts: countedIn(events), quiet: quietOf(events),
    asksYou: tally(theirs.filter((event) => event.asks && event.to === VISITOR).map((event) => event.who)),
    speaksToYou: tally(theirs.filter((event) => event.to === VISITOR).map((event) => event.who)),
    leftLying: leftLying(events),
    told: freeze(theirs.filter((event) => talk.graph.points.get(event.point)?.when?.trust?.[0] > 0).map((event) => freeze({ who: event.who, what: event.point, at: round(event.at) }))),
    matter: matterOf(talk), wish: wishNow(talk),
    moments: freeze(momentsOf(talk, events, bank).map(({ moment, side, pair, half, did }) => freeze({ moment, side, pair, half, did }))),
    feels: freeze(Object.fromEntries(Object.entries(talk.minds).map(([id, { warmth, trust, strain, interest }]) => [id, rounded({ warmth, trust, strain, interest })]))),
  });
}

/** A count by its name: one of the visitor's counts, or something that happened around them. */
export const valueOf = (one, count) => (typeof count === 'function' ? count(one) : count in one.counts ? one.counts[count] : one[count]);

const WHICH = Object.freeze({ low: 0.05, middle: 0.5, high: 0.95 });
/** Three evenings to read: one with little of what was counted, one from the middle, one with much. */
function threeOf(evenings, count) {
  const sorted = evenings.filter((one) => Number.isFinite(valueOf(one, count))).sort((a, b) => valueOf(a, count) - valueOf(b, count) || (a.seed < b.seed ? -1 : 1));
  return sorted.length ? Object.entries(WHICH).map(([which, at]) => ({ which, one: sorted[Math.round(at * (sorted.length - 1))] })) : [];
}

const LINES = ['line', 'reaction', 'lapse', 'silence', 'deed'];
const readable = ({ talk, events }) => freeze(events.filter((event) => LINES.includes(event.kind)).map((event) => freeze({
  at: round(event.at, 10), who: event.who ?? null, name: talk.graph.lives[event.who]?.name ?? (event.who === VISITOR ? 'You' : null), what: event.kind === 'line' || event.kind === 'reaction' ? 'says' : event.what ?? event.kind,
  ...(event.text ? { text: event.text } : {}), ...(event.seconds ? { seconds: round(event.seconds, 10) } : {}), ...(event.to ? { to: event.to } : {}), ...(event.why ? { why: event.why } : {}),
})));

/** The same work in the same slices, and each slice says how far the whole is. */
function* told(slices, far) {
  let part = slices.next();
  while (!part.done) { yield far; part = slices.next(); }
  yield far;
  return part.value;
}

/**
 * The runs in slices: `for (const { done, of } of runsOf(...))`. A page takes as many slices as it has time for before the
 * next picture and goes on afterwards. What the last `next()` gives back as `value` is the result.
 * @param {object} o `room`, `library`; `strategy` a way or its name; `evenings`; `seed`; `vary`, `card`, `mode` as for a play;
 *   `floor` and `heart` other numbers for the rules (constants.js); `count` by which the three evenings to read are chosen; `reads` false for none
 */
export function* runsOf({ room, library, strategy, evenings = 1000, seed = 'crowd', vary = [], card, mode = 'typed', floor, heart, count = 'share', reads = true, graphs }) {
  const way = strategyOf(strategy);
  const all = { room, library, way, vary, card, mode, floor, heart, graphs: graphs ?? (yield* told(gettingReady(room, library, { vary, card }), { done: 0, of: evenings })) };
  const records = [];
  for (let i = 0; i < evenings; i++) {
    const own = `${RUN}${seed} ${i}`;
    const played = yield* told(evening({ ...all, seed: own }), { done: i, of: evenings });
    records.push(recordOf(played, { seed: own, bank: library.moments }));
    yield { done: i + 1, of: evenings };
  }
  const read = [];
  for (const { which, one } of reads ? threeOf(records, count) : []) {
    const played = yield* told(evening({ ...all, seed: one.seed, fast: false }), { done: evenings, of: evenings });
    read.push(freeze({ which, count: typeof count === 'function' ? count.name : count, value: round(valueOf(one, count)), seed: one.seed, over: one.over, lines: readable(played) }));
  }
  return freeze({
    format: FORMAT, about: 'what our rules make of a way of behaving', room: room.id, title: room.title, way: way.id, says: way.says, seed: String(seed), mode, vary: freeze([...vary]),
    ...(floor || heart ? { version: freeze({ floor: floor ?? {}, heart: heart ?? {} }) } : {}), evenings: freeze(records), read: freeze(read),
  });
}

/** Works until it is done, for tools and tests. */
export function drained(slices) {
  let part = slices.next();
  while (!part.done) part = slices.next();
  return part.value;
}
export const runRoom = (options) => drained(runsOf(options));
/** One evening, played to its end, in plain numbers. */
export const bearing = (slices, about) => recordOf(drained(slices), about);
