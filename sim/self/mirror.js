// The mirror: what may be said about one person after many evenings, and what may not.
//
// A block is one question, written down before its first evening together with the direction and the visitor's own odds.
// Every answer is worked out anew from the plays each time it is asked for, and none is ever kept. So a sentence goes when
// the evenings go on which it rests. And it is worked out from all plays of the block as they stand today: a count that has
// passed once and has fallen back since does not pass. What a block holds is the question, the odds, a sentence that the
// visitor wrote to try it out, and how many of its evenings are gone.
import { offBy } from '../guess.js';
import { onlyPlays, pairsOf, playsOf, tallyOf, tilted, wordsAt } from './pairs.js';
import { questionOf, reversed } from './questions.js';
import { HOW_LONG, SAYS, word } from './says.js';
import { onTable, tryOf } from './steps.js';
import { GATE, evidence, lnE, lnEAgainstOdds, shareOfPairs, showsAtOnce, showsLater, shrunk, tooManyThrown } from './test.js';

export { HOW_LONG };
const freeze = Object.freeze;
const isNumber = Number.isFinite;

/**
 * What goes into the vault when a question is put (kind `question`): which one, in which direction, the visitor's own
 * odds, and from when on evenings count. `among` is how many questions this block asks at once; the more there are, the
 * more each has to show. Nothing in it is changed afterwards but `until`, the day it was closed, `step`, the sentence that
 * is being tried (see `nextStep`), and `thrown`, how many of its evenings are not there any more (see `threwAway`).
 */
export const blockOf = ({ question, expects = questionOf(question).expects, own = null, at, mode = 'typed', number = 1, among = 1 }) =>
  freeze({ format: 'block/1', number, question, expects, own: own && freeze({ trigger: own.trigger, control: own.control }), among, mode, since: at, until: null, thrown: 0 });

/**
 * The visitor's own odds for both moments against the pairs: right, off, or not to be told yet. The truth is likely to lie
 * between the shrunk difference and the counted one, so whoever is at most 15 points outside of that was right. Being
 * outside is not enough for "you did not know": a count swings by luck, and of 100 visitors who knew themselves exactly up to
 * 57 would hear it. The odds have to lose a bet as well; then it is 1 of 100 at most,
 * and 3 of 100 where the truth lies between two tens and had to be rounded to one of them.
 */
function guessOf(own, { s, f, pairs }, expects, likely) {
  if (!isNumber(own?.trigger) || !isNumber(own?.control)) return null;
  const [trigger, control] = [own.trigger / 10, own.control / 10];
  const difference = (expects === 'more' ? 1 : -1) * (trigger - control);
  const share = expects === 'more' ? shareOfPairs(trigger, control) : 1 - shareOfPairs(trigger, control);
  const loses = lnE(s, f) - s * Math.log(2 * share) - f * Math.log(2 * (1 - share)) >= Math.log(GATE.ownLoses);
  const near = difference > 0 && difference > likely - GATE.ownOff && difference < (s - f) / pairs + GATE.ownOff;
  const miss = difference === 0 ? 'none' : difference < 0 ? 'other-way' : difference < likely ? 'smaller' : 'larger';
  return freeze({ said: freeze({ trigger: own.trigger, control: own.control }), difference, miss, verdict: near ? 'right' : loses ? 'off' : 'open' });
}

/** Which of the eleven answers holds. The order is the order of doubt: what forbids a sentence comes before what allows it. */
function stateOf({ plays, tally, e, likely, among, thrown, everywhere, guess }) {
  const { s, f, order, firsts, seconds } = tally;
  if (plays < GATE.plays || s + f < GATE.differing) return 'too-few';
  if (tilted(order) || tooManyThrown(thrown, plays)) return 'silent';
  if (e <= GATE.gone) return 'not-found';
  if (e < GATE.trace * among) return 'cannot-tell';
  if (e < GATE.sentence * among) return 'trace';
  if (!showsAtOnce(firsts, s > f ? 1 : -1)) return showsLater(firsts, seconds) ? 'later' : 'trace';
  if (f > s) return 'opposite';
  if (!everywhere) return 'one-room'; // before "small": also a small habit is said to be somebody's own only when it goes along from room to room
  if (likely < GATE.points) return 'small';
  return guess?.verdict === 'right' ? 'you-knew' : 'found';
}

/**
 * A habit goes along from room to room. So it has to show in most of them, and still show when the room that speaks
 * loudest is left out: otherwise it may be the people there, and no matter of the visitor's own.
 */
function acrossRooms(rooms) {
  const speaking = rooms.filter(({ s, f }) => s + f > 0);
  const loudest = speaking.reduce((most, room) => (room.s - room.f > most.s - most.f ? room : most), { s: 0, f: 0 });
  const sum = (key) => speaking.reduce((all, room) => all + room[key], 0) - loudest[key];
  const rest = freeze({ s: sum('s'), f: sum('f') });
  const sameWay = speaking.filter(({ s, f }) => s > f).length;
  const elsewhere = rest.s > rest.f && lnE(rest.s, rest.f) >= Math.log(GATE.elsewhere);
  return freeze({ shownIn: speaking.length, sameWay, loudest: loudest.room ?? null, rest, everywhere: speaking.length >= GATE.rooms && sameWay >= GATE.sameWay * speaking.length - 1e-9 && elsewhere });
}

/** From the counted pairs to the answer. `plays` is the number of plays that brought at least one whole pair. */
export function judge({ plays, tally, expects, among = 1, thrown = 0, own = null }) {
  const e = evidence(tally.s, tally.f);
  const likely = shrunk(tally.s, tally.f, tally.pairs);
  const guess = guessOf(own, tally, expects, likely);
  const across = acrossRooms(tally.rooms);
  return { state: stateOf({ plays, tally, e, likely, among, thrown, guess, everywhere: across.everywhere }), e, likely, guess, ...across };
}

/** Up to three moments that show it, each from another evening and if possible from another room, the latest first. */
function quotesOf(plays, question, expects) {
  const shown = [...plays].reverse().flatMap(({ episode, pairs }) => {
    const good = pairs.filter(({ lost, trigger, control }) => !lost && trigger !== control && trigger === (expects === 'more'));
    const moment = good.length ? episode.moments.find((one) => one.moment === question.moment && one.pair === good[0].pair && one.side === 'trigger') : null;
    const words = moment && wordsAt(episode, moment, question);
    return words ? [freeze({ day: episode.day, room: episode.room, title: episode.title ?? null, ...words })] : [];
  });
  const newRooms = shown.filter((one, i) => shown.findIndex(({ room }) => room === one.room) === i);
  return freeze([...newRooms, ...shown.filter((one) => !newRooms.includes(one))].slice(0, 3));
}

/**
 * From when to when evenings count for the question of a block. A sentence on the table is meant to change what the visitor
 * does, so from its first evening on they say nothing about the habit as it was.
 */
const timeOf = ({ since, until, mode, step }) => ({ since, mode, until: step ? Math.min(until ?? Infinity, step.since - 1) : until });

/**
 * The block after one evening was thrown away or taken out of the vault: a number goes up, and nothing else is kept about
 * it. Whoever throws away what did not go well keeps the better evenings, and no count of those can see that. An evening
 * that would not have counted leaves the block as it was.
 */
export function threwAway(block, episode) {
  const question = questionOf(block.question), { step, until, mode } = block;
  const counted = (time) => playsOf([episode], time).plays.some((play) => pairsOf(play, question).length > 0);
  const more = (one) => freeze({ ...one, thrown: (one.thrown ?? 0) + 1 });
  if (counted(timeOf(block))) return more(block);
  return step && counted({ since: step.since, until, mode }) ? freeze({ ...block, step: more(step) }) : block;
}

const SHOWN = freeze(['small', 'one-room', 'you-knew', 'found']);
/** The habit is there, and large enough to do something about it. */
export const LARGE = freeze(['you-knew', 'found']);
/** Only these three are sentences about the visitor. Everything else says what cannot be said. */
export const ABOUT_YOU = freeze(['small', ...LARGE]);

/**
 * The answer to the question of a block as things stand today. `state` is one of: too-few, silent, not-found, cannot-tell,
 * trace, later, opposite, small, one-room, you-knew, found. Only `small`, `you-knew` and `found` are sentences about the visitor.
 */
export function mirrorOf({ episodes, block, own = block.own }) {
  const question = questionOf(block.question);
  const { expects = question.expects, among = 1, number = null, mode = 'typed', thrown = 0 } = block;
  const { plays: all, left } = playsOf(episodes, timeOf(block));
  const played = all.map((episode) => ({ episode, pairs: pairsOf(episode, question) }));
  const plays = played.filter(({ pairs }) => pairs.some(({ lost }) => !lost));
  const tally = tallyOf(played.flatMap(({ pairs }) => pairs), expects);
  const { state, e, likely, guess, ...across } = judge({ plays: plays.length, tally, expects, among, thrown, own });
  const titles = new Map(all.map(({ room, title }) => [room, title ?? room]));
  const rooms = freeze(tally.rooms.map((one) => freeze({ ...one, title: titles.get(one.room) })));
  const latest = plays.at(-1);
  const last = latest ? tallyOf(latest.pairs, expects) : null;
  const facts = { question, plays: plays.length, s: tally.s, f: tally.f, trigger: tally.trigger, control: tally.control, e, likely, rooms, ...across, loudest: titles.get(across.loudest), order: tally.order, thrown, guess, last, mode, among, number };
  return freeze({
    question: question.id, state, plays: plays.length, pairs: freeze({ s: tally.s, f: tally.f, of: tally.pairs }), e, likely,
    trigger: tally.trigger, control: tally.control, rooms, order: tally.order, own: guess, ...SAYS[state](facts),
    quotes: SHOWN.includes(state) ? quotesOf(plays, question, expects) : freeze([]), left,
  });
}

/**
 * The visitor's own odds against what came. Here no coin was tossed between what they said and what happened, so only one
 * moment of each kind a day counts, the first: several on one evening share its mood and are no independent proof.
 * A side is called off when it loses by twice the gate, because there are two of them.
 */
export function oddsOf({ episodes, block, own = block.own }) {
  const question = questionOf(block.question);
  const days = playsOf(episodes, timeOf(block)).plays.filter(({ first }) => first);
  const gate = 2 * GATE.sentence * (block.among ?? 1);
  const sides = !own ? [] : ['trigger', 'control'].filter((side) => isNumber(own[side])).map((side) => {
    const came = days.flatMap(({ moments = [] }) => moments.filter((one) => one.moment === question.moment && one.side === side && !one.plain && one.did !== null).slice(0, 1)).map(({ did }) => ({ did, said: own[side] / 10 }));
    const e = Math.exp(lnEAgainstOdds(came));
    return freeze({ side, said: own[side], did: came.filter(({ did }) => did).length, of: came.length, e, state: came.length < GATE.plays ? 'too-few' : e >= gate ? 'off' : 'fits' });
  });
  const off = sides.filter(({ state }) => state === 'off');
  const state = !sides.length ? 'not-asked' : off.length ? 'off' : sides.some((one) => one.state === 'too-few') ? 'too-few' : 'fits';
  const told = (one) => `${one.side === 'trigger' ? 'For the moment itself' : 'For the quiet moment'} you had said ${one.said} of ten. It came in ${one.did} of ${one.of}, counting the first one of each day.`;
  const sentence = {
    'not-asked': 'You had not said beforehand what you expect.', 'too-few': 'Too few days to hold your own odds against them.',
    fits: 'Nothing says that your own odds were wrong.', off: off.map(told).join(' '),
  }[state];
  return freeze({ question: question.id, state, sides: freeze(sides), sentence, small: state === 'off' ? 'Somebody who knows exactly how often it comes at the first such moment of a day gets this answer in at most 5 of 100 blocks.' : sides.map(told).join(' ') });
}

const ORDER = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth'];
const mean = (list) => list.reduce((sum, x) => sum + x, 0) / list.length;
/**
 * How far off the guesses at the door were, evening by evening, from 0 (right) to 100. It gives the figures and no
 * verdict: a room with fewer openings is easier to guess, and two evenings are two evenings.
 */
export function guessesOf(episodes) {
  const evenings = [...onlyPlays(episodes)].filter(({ from, asked, guessed }) => !from && asked !== false && guessed?.length).sort((a, b) => a.at - b.at).flatMap(({ day, room, title = null, guessed }) => {
    const guesses = guessed.map(({ count, said, was }) => freeze({ count, said, was, off: offBy(said, was) })).filter(({ off }) => off !== null);
    return guesses.length ? [freeze({ day, room, title, guesses: freeze(guesses), off: Math.round(mean(guesses.map(({ off }) => off))) })] : [];
  });
  const [first, last] = [evenings[0], evenings.at(-1)];
  const nth = ORDER[evenings.length - 1];
  const sentence = !first ? 'No guess yet.' : evenings.length === 1 ? `First guess: ${first.off} points off.` : `First guess: ${first.off} points off. ${nth ? `${nth} guess` : `Guess ${evenings.length}`}: ${last.off} points off.`; // not every evening has one
  const small = evenings.length < 6 ? '' : `The first three were ${Math.round(mean(evenings.slice(0, 3).map(({ off }) => off)))} points off on average, the last three ${Math.round(mean(evenings.slice(-3).map(({ off }) => off)))}.`;
  return freeze({ evenings: freeze(evenings), sentence, small });
}

/** Every question that was ever asked and what came of it, also when nothing did. Without this list only the finds would be remembered, and luck would look like a talent for finding. */
export function ledgerOf(blocks, episodes) {
  const rows = [...blocks].sort((a, b) => a.since - b.since).map((block) => {
    const { state, plays, sentence, small } = mirrorOf({ episodes, block });
    return freeze({ number: block.number, question: block.question, ask: questionOf(block.question).ask, since: block.since, until: block.until ?? null, plays, state, sentence, small });
  });
  const asked = new Set(blocks.map(({ number }) => number)).size;
  const together = Math.min(100, 5 * asked); // whatever the blocks have to do with each other: some of them share evenings
  return freeze({
    rows: freeze(rows), blocks: asked,
    sentence: asked ? `This is block ${asked}. In a block where nothing is there, at most 5 in 100 give a false sentence.` : 'Nothing has been asked yet.',
    small: asked > 1 ? `Over ${word(asked)} blocks that adds up to at most ${together} in 100.` : '',
  });
}

/** After so many evenings a block is closed, whatever it says [J]: half of what is worth finding has been found by then. */
export const LONGEST = 40;
/** `later` decides nothing: by luck the first moments lean to nothing for a while also in somebody whose habit shows at once. */
const DECIDED = freeze(['found', 'you-knew', 'small', 'opposite', 'not-found']);
export const isDecided = ({ state, plays }) => DECIDED.includes(state) || plays >= LONGEST;

/** Whether a block still needs the evenings for itself: its question is not decided, or its sentence is being tried. Closing it ends both. */
const isBusy = (block, episodes) => !block.until && (block.step ? nextStep({ block, episodes }).state === 'trying' : !isDecided(mirrorOf({ episodes, block })));
/** What needs no second block, because it has its answer. That nothing was found so far is none: people change, so it may be asked again, after everything else. */
const SETTLED = freeze(['found', 'you-knew', 'small']);
/**
 * The question to put next, or null while one is still open: an evening has room for one question, and none is replaced
 * inside a block. First what came out the other way round, because that has to be asked anew with new evenings; then what the
 * visitor fears (`fears`, ids of moments from the desk); then what was never asked; last what stayed open.
 */
export function nextQuestion({ blocks = [], episodes = [], questions, mode = 'typed', fears = [] }) {
  if (blocks.some((block) => isBusy(block, episodes))) return null;
  const past = [...blocks].sort((a, b) => b.since - a.since).map((block) => ({ block, state: mirrorOf({ episodes, block }).state }));
  const latest = (id) => past.find(({ block }) => block.question === id);
  const could = questions.filter((question) => (question.only ?? mode) === mode).map((question) => {
    const { block, state } = latest(question.id) ?? {};
    const why = state === 'opposite' ? 'came out the other way round' : fears.includes(question.moment) && !state ? 'you named it' : !state ? 'not asked yet' : SETTLED.includes(state) ? null : 'stayed open';
    return { question, why, expects: state === 'opposite' ? reversed(block.expects) : block?.expects ?? question.expects };
  });
  const RANK = ['came out the other way round', 'you named it', 'not asked yet', 'stayed open'];
  const best = could.filter(({ why }) => why).sort((a, b) => RANK.indexOf(a.why) - RANK.indexOf(b.why))[0];
  return best ? freeze({ question: best.question.id, expects: best.expects, why: best.why, number: Math.max(0, ...blocks.map(({ number }) => number)) + 1 }) : null;
}

/**
 * What comes after an answer: one sentence to try, and never more than one. `state` is `nothing-yet` while there is no answer
 * about the visitor, or one that wants no change; `offer` with the beginning (`begins`) that they may finish; then `trying`,
 * `helps` or `withdrawn`. For the evening with this `seed`, `onTable` says whether the sentence lies on the table. It is kept
 * in the block, as `step` (see `stepOf`), and the block stays open meanwhile: its moment has to come in these evenings too.
 */
export function nextStep({ block, episodes, seed }) {
  const question = questionOf(block.question);
  if (block.step) {
    const tried = tryOf({ step: block.step, question, episodes, mode: block.mode, until: block.until });
    return freeze({ ...tried, onTable: tried.state === 'trying' && !block.until && seed !== undefined && onTable(block.step, seed) });
  }
  const known = LARGE.includes(mirrorOf({ episodes, block }).state);
  // Whoever takes back less when doubted than otherwise needs no sentence against it.
  const other = (block.expects ?? question.expects) !== question.expects;
  return known && !other
    ? freeze({ state: 'offer', begins: question.then, onTable: false, sentence: 'One sentence to try, if you like. You write the end of it.', small: 'In half of the next evenings it lies on the table, a coin says in which. If it brings nothing, it goes again.' })
    : freeze({ state: 'nothing-yet', begins: null, onTable: false, sentence: known ? 'There is nothing to try here.' : 'There is nothing to try yet.', small: '' });
}
