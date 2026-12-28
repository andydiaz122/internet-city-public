// From the plays that are kept to the pairs that count. A pair is two moments of one play that are alike but for one
// thing, and a coin drew which of them came first (`toss` in sim/talk.js). Because the program tosses that coin, the
// comparison is fair for one single person, whatever mood, tiredness or practice do.
//
// What spoils a pair is sorted out here, before anybody looks at what the visitor did in it.
import { MEASURES, WINDOW } from '../measure.js';

const freeze = Object.freeze;
const SIDES = freeze(['trigger', 'control']);
const other = (side) => (side === 'trigger' ? 'control' : 'trigger');

/** A play is evidence about the person, a run about our rules. Whoever hands over a run has made a mistake, and hears so. */
export function onlyPlays(episodes) {
  const list = Array.isArray(episodes) ? episodes : [episodes];
  const wrong = list.findIndex((one) => one?.format !== 'episode/1' || isRun(one));
  if (wrong >= 0 || !Array.isArray(episodes)) throw new TypeError(`Only plays can say something about a person. This is ${list[wrong]?.format === 'episode/1' ? 'an evening of a run' : list[wrong]?.format ? `"${list[wrong].format}"` : 'not a list of plays'}.`);
  return episodes;
}

const luckOf = ({ parts, seed }) => parts?.[0]?.seed ?? seed;
/** The seeds of a run begin like this (sim/crowd/run.js). An evening of a run that calls itself a play is still no play, whichever of its parts tells. */
const isRun = (one) => [one?.seed, ...(Array.isArray(one?.parts) ? one.parts.map((part) => part?.seed) : [])].some((seed) => String(seed ?? '').startsWith('run '));
/**
 * The plays of a block, in the order they were played. Left out, and counted: a moment that was played again, since the
 * worst of six tries is better the next time without any learning; plays in the other mode, since typing is not speaking;
 * and a second play with the same seed, since its coins are the same coins.
 */
export function playsOf(episodes, { since = -Infinity, until, mode = 'typed' } = {}) {
  const inTime = onlyPlays(episodes).filter(({ at }) => at >= since && at <= (until ?? Infinity)).sort((a, b) => a.at - b.at);
  const own = inTime.filter(({ from }) => !from);
  const alike = own.filter((one) => (one.mode ?? 'typed') === mode);
  const seen = new Set();
  const plays = alike.filter((one) => { const luck = luckOf(one); if (luck !== undefined && seen.has(luck)) return false; seen.add(luck); return true; });
  return freeze({ plays, left: freeze({ again: inTime.length - own.length, otherMode: own.length - alike.length, sameLuck: alike.length - plays.length }) });
}

/**
 * The visitor's own turns of a play: what they said, by the number the moments know it under, and where they laughed.
 * A kept evening leaves out what goes without saying, for example that somebody who asks asks; here it is put back.
 */
export function ownTurns({ parts = [] }) {
  let said = -1;
  return parts.flatMap(({ inputs = [] }) => inputs).flatMap((input) => {
    if (input.kind === 'say' && input.move?.act !== 'silence') { said += 1; return [{ asks: input.move?.act === 'ask', ...input.move, kind: 'line', remark: said, at: input.at }]; }
    return input.kind === 'do' && input.what === 'laughs' ? [{ kind: 'deed', what: 'laughs', remark: said, at: input.at }] : [];
  });
}

/** The turns that were looked at after a moment, as `momentsOf` takes them: the next two, up to the remark on which the next moment hangs. Null when the play does not tell. */
export function windowOf(turns, moment, moments) {
  if (!Number.isInteger(moment.remark) || !turns.length) return null;
  const next = Math.min(...moments.map(({ remark }) => remark ?? Infinity).filter((remark) => remark > moment.remark));
  const from = turns.findIndex((turn) => turn.kind === 'line' && turn.remark === moment.remark);
  return from < 0 ? null : turns.slice(from + 1).filter(({ kind, remark }) => remark < next || (remark === next && kind === 'line')).slice(0, WINDOW);
}

/** Whether what came at one moment speaks for the pattern that was written down. */
const speaksFor = (side, did, expects) => (did === (expects === 'more')) === (side === 'trigger');

/**
 * The pairs of one play: which moment came first and what the visitor did at both, or null where one of them never came.
 * Both count alike, also for somebody who speaks only when asked: the engine tosses the next coin only when the visitor has
 * had two remarks to themselves. With the same odds at every turn, 10,000 moments gave 0.401 after the one and 0.396 after its twin.
 * A plain moment of an ordinary evening has no twin, so it compares nothing.
 */
export function pairsOf({ moments = [], room }, question) {
  const mine = moments.filter(({ moment, measure, plain }) => !plain && moment === question.moment && (measure ?? question.measure) === question.measure);
  return [...new Set(mine.map(({ pair }) => pair))].map((pair) => {
    const [first, second] = [0, 1].map((half) => mine.find((one) => one.pair === pair && one.half === half));
    const begins = first?.side ?? other(second.side);
    const did = Object.fromEntries(SIDES.map((side) => [side, (side === begins ? first : second)?.did ?? null]));
    return freeze({ room, pair, first: begins, ...did, lost: did.trigger === null || did.control === null });
  });
}

const count = (list, test) => list.reduce((sum, one) => sum + (test(one) ? 1 : 0), 0);

/** Everything the test needs to know about the pairs of a block: how many went which way, in which rooms, in which order. */
export function tallyOf(pairs, expects) {
  const whole = pairs.filter(({ lost }) => !lost);
  const goes = (one) => (one.trigger === one.control ? 0 : speaksFor('trigger', one.trigger, expects) ? 1 : -1);
  // One half of the pairs by itself: where the visitor did it, how often that speaks for the pattern and how often against it, and where they did not.
  const half = (list, sideOf) => {
    const at = (did, way) => count(list, (one) => one[sideOf(one)] === did && speaksFor(sideOf(one), did, expects) === way);
    return freeze({ a: at(true, true), b: at(true, false), c: at(false, true), d: at(false, false) });
  };
  const rooms = [...new Set(whole.map(({ room }) => room))].map((room) => {
    const there = whole.filter((one) => one.room === room);
    return freeze({ room, s: count(there, (one) => goes(one) > 0), f: count(there, (one) => goes(one) < 0), pairs: there.length });
  });
  const order = Object.fromEntries(SIDES.map((side) => { const begun = pairs.filter(({ first }) => first === side); return [side, freeze({ begun: begun.length, lost: count(begun, ({ lost }) => lost) })]; }));
  return freeze({
    pairs: whole.length, s: count(whole, (one) => goes(one) > 0), f: count(whole, (one) => goes(one) < 0),
    trigger: freeze({ did: count(whole, ({ trigger }) => trigger), of: whole.length }), control: freeze({ did: count(whole, ({ control }) => control), of: whole.length }),
    firsts: half(pairs, ({ first }) => first), seconds: half(whole, ({ first }) => other(first)),
    rooms: freeze(rooms), order: freeze(order),
  });
}

/**
 * So many points more of one order may be lost before what is left is no fair draw any more, and so many pairs of each it
 * takes to say so. Of 100 visitors who lose 20 of 100 pairs whichever came first, 5 are met with silence for nothing.
 */
const TILTS = 0.3;
const FEW = 10;
/** Whether a pair is lost clearly more often when it began with the one moment than when it began with the other. */
export function tilted({ trigger, control }) {
  if (trigger.begun < FEW || control.begun < FEW) return false;
  return Math.abs(trigger.lost / trigger.begun - control.lost / control.begun) >= TILTS - 1e-9;
}

/** Whether one turn by itself shows what the question counts. */
const shows = (question, turn, own) => MEASURES[question.measure]([turn], own ?? {});
/**
 * What the visitor said at a moment, in their own words: the turn that shows it, or, when it is the missing that counts,
 * what they said instead. Never a private remark: its words are not in the play at all. And never the one right after it,
 * which may go on about the same without the engine having noticed.
 */
export function wordsAt(episode, moment, question) {
  const turns = ownTurns(episode);
  const seen = windowOf(turns, moment, episode.moments);
  const own = turns.find((turn) => turn.kind === 'line' && turn.remark === moment.remark);
  const turn = moment.did ? seen?.find((one) => shows(question, one, own)) : seen?.[0];
  const before = turns.slice(0, turns.indexOf(turn)).filter(({ kind }) => kind === 'line').at(-1);
  return turn?.text && !turn.private && !before?.private ? freeze({ at: turn.at ?? null, said: turn.text }) : null;
}
