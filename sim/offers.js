// What could come back to a remark, worked out before anybody says it: the replies that were written for what the words
// may mean, and who would take the word if none of them fits. The talk itself is not touched; every step gives a new one.
import { race } from './chance.js';
import { keptNow, wordIn } from './kept.js';
import { heardAs } from './private.js';
import { readBare, readByRules, readingsOf } from './read.js';
import { sceneOf } from './scene.js';
import { closing, drawOf, inPairs, mayTurnToVisitor, others, possible, pullOf } from './table.js';
import { step } from './talk.js';
import { asRead, word } from './word.js';

const freeze = Object.freeze;

/** So many meanings are looked at. On 98 remarks that meant something a fitting one was among the first 16 in 91. */
const NEAREST = 16;
/** For so many of them, the likeliest, everything is offered that was written; of the others the line that would come by itself. */
const IN_FULL = 5;
/** Almost the words of an example: then the rules have it right, and nobody else has to be asked. */
const EXACTLY = 0.9;
/** After so many steps the first line has come. A laugh or a pause may stand before it. */
const SOON = 6;
/** How often somebody may give a question back. */
const ASKS_BACK = freeze({ pairs: 0.5, table: 0.4 });

/** The talk right after this remark. */
const rightAfter = (talk, move, at) => step(talk, { kind: 'say', move: heardAs(talk, move), at, isTaken: true }).talk;

/** The first line that somebody would say then, if anybody does. */
function firstLine(after) {
  let now = after;
  for (let i = 0; i < SOON && !now.over; i++) {
    const next = step(now, { kind: 'next' });
    now = next.talk;
    const line = next.events.find(({ kind }) => kind === 'line');
    if (line) return line;
    if (next.events.some(({ kind }) => kind === 'wait')) break;
  }
  return null;
}

const exact = (name) => name.includes(':');
/** Whether a line was written for this very thing, and is not one of those that fit everything. */
const isMeant = ({ last }, point) => !point.arm && [...(point.re ?? []), ...(point.onward ?? [])].some((tie) => exact(tie) && last.names.includes(tie));

/** What was written for this very thing and can be said now, the line that would come by itself first. Of each point one way to put it. */
function writtenFor(after, { inFull }) {
  if (after.arm) return [];
  const line = firstLine(after), point = line && after.graph.points.get(line.point);
  const first = point && isMeant(after, point) ? [{ who: line.who, point: line.point, text: asRead(line) }] : [];
  // The answer to something private is not kept in the record, so it is the one that comes by itself.
  if (!inFull || after.yours?.move.private) return first;
  const draw = drawOf(after).for('which way to put it');
  const besides = possible(after).filter((one) => one.point.id !== first[0]?.point && isMeant(after, one.point));
  return [...first, ...besides.map((one) => ({ who: one.who, point: one.point.id, text: asRead(word(after, one, draw)) }))];
}

const ASKS = freeze({
  you: 'gives the last question back', view: 'asks what they think of it', why: 'asks why', mean: 'asks what was meant by that', who: 'asks who that was', when: 'asks when that was', where: 'asks where that was',
  how: 'asks how that went', really: 'can hardly believe it', more: 'wants to hear more of it', wow: 'is struck by it',
});
/** What the visitor would have to mean for an answer, in a few words. */
function meansOf({ heard }, { key, asksOn, on }) {
  const entry = heard.get(key);
  if (entry) return entry.means ?? `asks: ${entry.like[0]}`;
  return asksOn ? ASKS[asksOn] : on ? `speaks of ${on.replaceAll('-', ' ')}` : 'gives some other answer to what was asked';
}

/** What the engine alone has to answer: a coin has been thrown, nobody heard it, somebody asks once more after a last word, or says goodbye. */
const isSettled = ({ arm, over, last }, move) => !!arm || !!over || move.act === 'close' || ['@unheard', '@pushes'].includes(last.names[0]);

/**
 * Works out the replies one after the other and rests after each, so that a page can go on drawing in between.
 * @param {string} text  what the visitor said
 * @param {object} talk  the talk as it stood when they said it; one that goes back (not `fast`)
 * @param {{at: number, move?: object}} o  when that was, and the rules' own reading
 * @returns {Generator<void, null | {move, bare, replies: {who, text, point, means, move}[], known: boolean, who: string[], asks: boolean, goesOn: boolean, near: boolean, after: object}>}
 *   null when nobody has to be asked. `replies` what was written, the rules' own choice first, and what each takes the words to mean; `who` could answer in words of their
 *   own, the likeliest first; `asks` whether with a question; `goesOn` they have a list and go on by themselves; `near` the words
 *   touch something that somebody here keeps back; `bare` the remark without a meaning, for when none of the replies fits
 */
export function* offersFor(text, talk, { at = talk.clock, move } = {}) {
  const scene = sceneOf(talk);
  const own = move ?? readByRules(text, scene).move;
  const after = rightAfter(talk, own, at);
  if (isSettled(after, own)) return null;
  const written = writtenFor(after, { inFull: true }), known = written.length > 0;
  yield;
  const readings = readingsOf(text, scene, NEAREST);
  const same = (one) => one.key === own.key && one.asksOn === own.asksOn;
  if (known && (own.sure >= 1 || readings.some((one) => one.like >= EXACTLY && same(one.move)))) return null;

  const beside = [own.key, ...(own.also ?? [])].filter(Boolean);
  const replies = new Map();
  const add = (line, how) => {
    // The same words can answer to two things. Where one of them is a reason, it matters which was meant.
    const name = `${how.reason ?? ''}|${line.text}`;
    if (line.text !== (talk.last && asRead(talk.last)) && !replies.has(name)) replies.set(name, freeze({ ...line, means: meansOf(talk.graph, how), move: how }));
  };
  for (const line of written) add(line, own);
  for (const [i, { move: one }] of readings.entries()) {
    // What else was plainly in the same breath stays with it.
    const also = beside.includes(one.key) ? beside.filter((key) => key !== one.key) : [];
    const how = also.length ? { ...one, also } : one;
    if (!same(one)) for (const line of writtenFor(rightAfter(talk, how, at), { inFull: i < IN_FULL })) add(line, how);
    yield;
  }

  const pairs = inPairs(talk);
  const draw = drawOf(talk).for('own words', talk.you.said);
  const pulls = others(after).sort((a, b) => pullOf(after, b) - pullOf(after, a));
  const called = after.minds[after.last.to] ? after.last.to : race(draw, 'who answers', pulls, (id) => pullOf(after, id));
  const goesOn = talk.graph.agenda.size > 0 && !closing(after);
  return freeze({
    move: own, bare: readBare(text, scene), replies: freeze([...replies.values()]), known, after, goesOn,
    who: freeze([called, ...pulls.filter((id) => id !== called)]),
    asks: !goesOn && mayTurnToVisitor(after) && draw('asks back') < (pairs ? ASKS_BACK.pairs : ASKS_BACK.table),
    near: keptNow(talk).some(({ words }) => !!wordIn(text, words)),
  });
}
