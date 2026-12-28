// A talk that goes on by itself, and that the visitor can join, listen to, disturb and leave.
//
// Every step takes a talk and gives back a new one with the events that happened. Nothing is changed in place:
// when the visitor cuts in, the page goes back to the talk before the line that was planned, and that line
// never happened. The way a room was opened and the list of steps are the whole play, so it can be run again word for word.
import { luck, pick, race } from './chance.js';
import { weave } from './weave.js';
import { namesOfAsking, upFrom } from './askOn.js';
import { moveOf, namesOf, tells } from './moves.js';
import { feel, reasonOf, strikesOf, wake } from './mind.js';
import { heardAs, hushAfter } from './private.js';
import { change, more } from './record.js';
import { askedNow, FLOOR, drawOf, inPairs, VISITOR, wordsLeft } from './table.js';
import { next, secondsFor, waitsFor } from './turn.js';

export { next, waitsFor };
const freeze = Object.freeze;
const record = (entries, fast) => (fast ? { ...entries } : freeze({ ...entries }));

/** The moments of a room that this visitor can meet: a silence is felt only when people speak aloud. A room may narrow down after what a moment comes. */
const momentsFor = (room, bank, mode) => freeze((room.moments ?? []).flatMap((one) => {
  const known = bank.find(({ id }) => id === (one.id ?? one));
  return known && (!known.only || known.only === mode) ? [freeze({ ...known, times: one.times ?? 3, plain: !!one.plain, after: freeze({ ...known.after, ...one.after }) })] : [];
}));

/**
 * Opens a room.
 * @param {object} o  `room` noise, seconds, patience, warmth, moments, no, lingers, seated; `webs` the subjects of the evening; `lives` the
 *   people present; `common` what everybody can say; `said` more ways to say what somebody can mean; `moments` the bank of small moments; `cast` who has which part in a web;
 *   With `room.cuts` another part of the evening follows, and nobody says good night at the end of this one.
 *   `slots` what lines may name of the visitor's card; `notes` what an earlier room left behind; `known` the lines the visitor
 *   heard on earlier evenings; `carry` an earlier part of the same evening; `mode` 'typed' or 'spoken'; `graph` a graph woven
 *   before, for many runs of one room; `fast` for runs that never go back; `floor` and `heart` other numbers for the rules (sim/crowd/constants.js).
 *   What is at stake (`matter`) and what somebody secretly wishes (`wish`) stand in the web; the room may change figures of them.
 */
export function open({ room = {}, webs = [], lives, common, said, moments = [], cast, seed, you = {}, floor = {}, heart, slots = {}, notes = [], known, carry, mode = 'typed', graph, fast = false }) {
  const rules = freeze({ ...FLOOR, ...floor });
  const woven = graph ?? weave({ webs, lives, common, cast, said });
  const present = Object.values(woven.lives);
  const rates = present.map((life) => [life.id, Math.exp(rules.spread * (life.temper?.talk ?? 0))]);
  const all = rates.reduce((sum, [, rate]) => sum + rate, 0);
  const draw = luck(seed).for('people');
  const matter = woven.matter && freeze({ ...woven.matter, ...room.matter });
  const wish = woven.wish && freeze({ ...woven.wish, ...room.wish });
  const minds = present.map((life) => [life.id, wake(life, draw, { matter, wish, warmth: room.warmth?.[life.id], trust: room.trust?.[life.id], was: carry?.minds[life.id], heart })]);
  const clock = carry?.clock ?? 0;
  // Nobody overhears a talk between two. There, and where the room says so, the visitor sits at the table from the first word.
  const seated = present.length === 1 || room.seated || carry?.you.at === 'in';
  const talk = {
    room: freeze({ ...room, matter }), graph: woven, floor: rules, seed: String(seed), slots: freeze({ ...slots }), mode, fast, known: known ? new Set(known) : null,
    moments: momentsFor(room, moments, mode), rates: freeze(Object.fromEntries(rates.map(([id, rate]) => [id, rate / all]))), minds: freeze(Object.fromEntries(minds)),
    you: freeze({ left: null, said: 0, hush: 0, turnedTo: 0, unanswered: 0, alone: false, since: clock, faces: null, name: null, ...carry?.you, at: seated ? 'in' : 'away', joined: seated ? carry?.turn ?? 0 : null, ...you }),
    turn: carry?.turn ?? 0, clock, lasted: 0, began: beganAt(room, carry, clock), count: carry?.count ?? 0, notes: freeze([...new Set([...(carry?.notes ?? []), ...notes])]),
    // What people knew when they sat down is something else than what they have been told since.
    knew: carry?.knew ?? freeze([...notes]),
    begun: freeze((carry?.begun ?? []).filter((id) => woven.webs.includes(id))), newest: clock, since: carry?.since ?? freeze({}), fresh: 0, holding: null,
    said: record(carry?.said, fast), words: record(carry?.words, fast), spoke: record(carry?.spoke, fast), visits: record({}, fast),
    thoughts: carry?.thoughts ?? freeze([]), tosses: carry?.tosses ?? freeze([]), recent: freeze([]), trail: freeze([]),
    subject: null, told: record({}, fast), answered: null, softAt: null, hardAt: null, asking: null,
    last: null, before: null, thread: null, yours: null, reply: null, reactor: null, waited: false, paused: false, dry: false, closed: null, idle: 0, no: null, arm: null, ends: null, over: null, // ends: the last words have been said, and why it will be over
    askedBack: carry?.askedBack ?? freeze({ all: 0, inRow: 0 }),
  };
  return fast ? talk : freeze(talk);
}

/** What the next part of the same evening keeps: how everybody feels, what they know, and every line that is used up. */
export const carryOf = ({ room: { part }, began, minds, notes, knew, words, said, spoke, begun, since, turn, clock, count, tosses, thoughts, askedBack, you: { said: remarks, name, at, hush } }) =>
  freeze({ part, began, minds, notes, knew, words, said, spoke, begun, since, turn, clock, count, tosses, thoughts, askedBack, you: freeze({ said: remarks, name, at, hush }) });
/** Whoever goes on in the same part of an evening is as far into it as they were, and has a minute at least. */
const LEAST = 60;
const beganAt = ({ part, seconds = Infinity }, carry, clock) => (part === undefined || carry?.part !== part ? clock : Math.max(carry.began, clock - seconds + LEAST));

const SIDES = ['trigger', 'control'];
/** A plain moment has no quiet twin: where the coin falls on that side, the evening goes on as if none had been thrown. */
const howOf = (moment, side) => (moment.plain && side === 'control' ? 'nothing' : moment[side]?.how ?? 'line');
/** Whether something that was written for just these words is still unsaid. */
const isAnswered = ({ graph, said }, { key, also = [] }) => [key, ...also].some((name) => name && (graph.ties.get(name) ?? []).some(({ id }) => said[id] === undefined));

/** Who plays the moment: one person who has words left for each side. Whoever played the first half of a pair plays the second. */
function playerOf(talk, moment, move, pair) {
  const former = talk.tosses.find((one) => one.moment === moment.id && one.pair === pair);
  const needs = SIDES.filter((side) => howOf(moment, side) === 'line' && side !== former?.side);
  if (!needs.length) return former?.who ?? null;
  const could = Object.keys(talk.minds).filter((id) => (move.to === 'all' || move.to === id) && (!former?.who || former.who === id)
    && needs.every((side) => talk.graph.arms.some((point) => point.who === id && point.arm.moment === moment.id && point.arm.side === side && wordsLeft(talk, point).length)));
  return race(drawOf(talk).for('moment', moment.id, pair), 'who plays it', could, (id) => talk.rates[id]);
}

/**
 * Every so often a coin decides whether a moment is the trigger or its quiet twin. The two halves of a pair come in drawn
 * order, far enough apart that each has the visitor's next two remarks to itself, and only while there is time for both.
 * On an evening on which nobody asks anything about themselves the moments are plain. They come where nobody has an answer to
 * just these words, neither a written one nor one that was chosen for them (`isTaken`), and of several that fit luck takes one.
 */
function toss(talk, move, asked, isTaken) {
  const { moments, tosses, floor, turn, room, you, graph } = talk;
  const before = tosses.at(-1);
  // Nobody doubts, teases or passes over what was hard to say, or what this evening hangs on (`must`).
  const isHeavy = move.depth > 1 || move.private || [move.key, ...(move.also ?? [])].some((key) => graph.heard.get(key)?.must);
  if (talk.arm || talk.no || talk.ends || move.asksOn || isHeavy || !moments.length || (before && (turn - before.turn < floor.moments.apart || you.said - before.remark < floor.moments.own))) return null;
  const free = !isTaken && !isAnswered(talk, move);
  const could = moments.flatMap((moment) => {
    const done = tosses.filter((one) => one.moment === moment.id).length;
    const { act = ['tell', 'answer', 'reason'], words = 5, asked: only, without = [], marks } = moment.after;
    if ((moment.plain && !free) || done >= 2 * moment.times || !act.includes(move.act) || move.words < words || (only !== undefined && only !== asked)) return [];
    if (without.some((mark) => move.marks?.includes(mark)) || (marks && !marks.some((mark) => move.marks?.includes(mark)))) return [];
    if (done % 2 === 0 && room.seconds !== undefined && room.seconds - (talk.clock - talk.began) < floor.moments.room) return [];
    // Words can only be passed over at a table that has something else to go back to.
    if (SIDES.some((side) => howOf(moment, side) === 'passes') && (!talk.before || talk.before.asks || inPairs(talk))) return [];
    const who = playerOf(talk, moment, move, done >> 1);
    return who === undefined ? [] : [{ moment, who, pair: done >> 1, half: done % 2 }];
  });
  if (!could.length) return null;
  const { moment, who, pair, half } = could.find((one) => !one.moment.plain) ?? pick(drawOf(talk)('which moment', tosses.length), could);
  const first = drawOf(talk)('coin', moment.id, pair) < 0.5;
  const side = (half === 0) === first ? 'trigger' : 'control';
  return freeze({ moment: moment.id, side, pair, half, turn, remark: you.said, how: howOf(moment, side), ...(moment.plain ? { plain: true } : {}), ...(who ? { who } : {}) });
}

/** After a last word on something, asking for the same again is pushing. Where a no may be asked about, one new reason is still fair. */
function pushes(talk, move, entry) {
  const { no, room, graph } = talk;
  if (!no || !['request', 'plead', 'offer', 'reason', 'object', 'ask', 'tell'].includes(move.act)) return false;
  const meant = [entry, ...(move.also ?? []).map((key) => graph.heard.get(key))].filter(Boolean);
  const wanted = meant.filter((one) => one.wants);
  const argues = !!(move.reason || move.kind) || move.act === 'reason' || meant.some((one) => one.reason);
  const same = wanted.length ? wanted.some((one) => one.wants === no.denies) : move.act === 'plead' || argues || (move.act === 'request' && move.links);
  return same && !(room.no === 'stands' && no.asked === 0 && argues);
}

const EXTRA = new Set(['with-me', 'against-me', 'new-reason', 'same-reason', 'asked-me']);
const threadOf = (talk) => (talk.last && talk.last.who !== VISITOR && talk.graph.webs.includes(talk.last.web) ? freeze({ point: talk.last.point, turn: talk.turn }) : talk.thread);

/** What a remark does to everybody present, each in their own way, with the causes. */
function felt(talk, move, { entry, asked, pushed, start }) {
  const { room, graph, floor } = talk;
  const [toAll, toOthers] = floor.listens;
  const alone = inPairs(talk);
  const also = (move.also ?? []).map((key) => graph.heard.get(key)).filter(Boolean);
  // What else was in the same breath counts as well, but only what it adds: a view that pleases or offends, or another reason.
  const parts = [{ move, entry, pushed }, ...also.map((other) => ({ move: moveOf({ ...move, act: other.act, asks: !!other.asks, reason: other.reason, depth: 0, words: 0 }), entry: other, extra: true }))];
  const minds = {};
  const thoughts = [];
  for (const [id, mind] of Object.entries(talk.minds)) {
    const share = alone || move.to === id || entry?.about === id ? 1 : move.to === 'all' ? toAll : toOthers;
    minds[id] = mind;
    for (const part of parts) {
      const strikes = strikesOf(part.move, { mind: minds[id], entry: part.entry, asked, matter: room.matter, pushed: part.pushed }).filter((strike) => !part.extra || EXTRA.has(strike));
      if (part.extra && !strikes.length) continue;
      const change = feel(minds[id], strikes, { share, depth: Math.max(1, move.depth), reason: room.matter ? reasonOf(part.move, room.matter) : null, matter: room.matter });
      minds[id] = change.mind;
      if (!talk.fast) for (const one of change.why) thoughts.push(freeze({ ...one, turn: talk.turn, at: start, of: move.private ? null : move.text ?? null }));
    }
  }
  return { minds: freeze(minds), thoughts };
}

/** So many turns later "Why, Margo?" may still mean what Margo said, and "And then?" the answer that the visitor was given. */
const STILL_MEANT = 10;
const JUST_ANSWERED = 4;
/** Whether somebody has more to say when the visitor asks on about this. */
const goesDeeper = ({ graph, said }, asksOn, about) => namesOfAsking(asksOn, { ...about, up: upFrom(about.point, graph.points) }).exact
  .some((name) => (graph.ties.get(name) ?? []).some(({ id }) => said[id] === undefined));
/**
 * The line that asking on is about, and who should answer: what the visitor has just been told, if there is more of it and the others have
 * only gone on talking; else the last thing said by whoever is named, else the last thing anybody said. "And you, Tobin?" gives the
 * last question to Tobin, and "What do you think?" is not only for the last speaker.
 */
function askedOn(talk, move) {
  const { subject, told, answered, minds, turn, graph } = talk;
  if (!move.asksOn || !subject) return null;
  const named = move.named && minds[move.to] ? move.to : null;
  const view = move.asksOn === 'view' || (move.asksOn === 'you' && !subject.asks);
  const isTheirs = move.asksOn !== 'you' && !view;
  const wasTold = isTheirs && answered && turn - answered.turn <= JUST_ANSWERED && (!named || answered.who === named) && goesDeeper(talk, move.asksOn, answered);
  const own = wasTold ? answered : named && isTheirs && told[named] && turn - told[named].turn <= STILL_MEANT ? told[named] : subject;
  const who = named ?? (view ? (minds[move.to] ? move.to : null) : own.who);
  // Nobody says somebody else's question again as if it were their own.
  return freeze({ ...own, who, ...(who === own.who ? {} : { notTheirs: true }), up: freeze(upFrom(own.point, graph.points)) });
}

function lineOf(talk, move, { start, lasts, question, unheard, pushed, about }) {
  const former = talk.last;
  return freeze({
    kind: 'line', at: start, who: VISITOR, to: move.to, act: move.act, asks: move.asks, links: move.links, depth: move.depth, marks: move.marks ?? [],
    ...(move.key ? { key: move.key } : {}), ...(move.also ? { also: move.also } : {}), ...(move.on ? { on: move.on } : {}), ...(move.evades ? { evades: true } : {}), ...(move.has ? { has: move.has, lacks: move.lacks } : {}),
    ...(move.asksOn ? { asksOn: move.asksOn, ...(about ? { about: about.point } : {}) } : {}),
    text: move.text, words: move.words, seconds: lasts, gap: start - talk.clock, turn: talk.turn, sure: move.sure,
    ...(former && former.who !== VISITOR && start < talk.clock - 0.5 ? { cutsIn: true } : {}), ...(question ? { asked: question.point } : {}),
    ...(unheard ? { unheard: true } : {}), ...(pushed ? { pushed: true } : {}), ...(move.private ? { private: true } : {}),
  });
}

/** The line that was chosen for this very remark (listen.js). Not when a coin has just decided what comes next, or when nobody heard the words. */
const replyTo = (talk, reply, { arm, unheard, silent, move }) => (reply && talk.minds[reply.who] && !arm && !unheard && !silent && !move.private ? freeze({ ...reply }) : null);

/**
 * The visitor says something. `fields` is the reading of their words; see read.js. `reply` is what somebody answers, when that is settled already: `{ who, point, text }` a
 * written line, `{ who, text, asks }` one that nobody wrote. `isTaken` that somebody is still looking for one, so that no plain moment comes instead.
 */
export function say(talk, fields, { at, seconds, reply, isTaken = !!reply } = {}) {
  if (talk.over) return { talk, events: [] };
  const { room, floor, you, turn } = talk;
  const heard = heardAs(talk, fields);
  const on = askedOn(talk, heard);
  const move = on?.who ? moveOf({ ...heard, to: on.who }) : heard;
  const start = at ?? talk.clock + 0.3;
  const lasts = seconds ?? secondsFor(floor, move.words);
  const entry = move.key ? talk.graph.heard.get(move.key) : undefined;
  const silent = move.act === 'silence';
  const question = askedNow(talk, move.act);
  const asked = !!question;
  const unheard = !silent && drawOf(talk)('is heard', you.said) < Math.max(0, (room.noise ?? 0) - 0.5) * floor.unheard;
  const pushed = !unheard && pushes(talk, move, entry);
  // Whoever says "Sorry, what?" to a question hears it again, and may then answer it.
  const about = on ?? (asked ? freeze({ point: question.point, who: question.who, asks: true, text: question.text, ...(question.card ? { card: question.card } : {}) }) : null);
  const { minds, thoughts } = unheard ? { minds: talk.minds, thoughts: [] } : felt(talk, move, { entry, asked, pushed, start });
  const tossed = unheard ? null : toss(talk, move, asked, isTaken);
  const arm = tossed?.how === 'nothing' ? null : tossed;
  const mood = move.act === 'joke' ? 'joke' : move.depth && move.tone < 0 ? 'soft' : silent ? 'none' : 'any';
  const names = unheard ? ['@unheard'] : namesOf(move, { asked: question?.point ?? null, pushed, about: on });
  return {
    talk: change(talk, {
      turn: turn + 1, clock: start + lasts, lasted: lasts, minds, reactor: null, waited: false, paused: false,
      last: freeze({ who: VISITOR, to: move.to, names: freeze(names), asks: move.asks, act: move.act, asked, mood, ...(about ? { about } : {}), loose: move.act === 'tell' && !move.links && !move.key && !move.on && !move.private && move.depth < 2 && !asked }),
      thread: threadOf(talk), yours: freeze({ move, turn }), reply: replyTo(talk, reply, { arm, unheard, silent, move }), asking: asked && tells(move) && !silent ? null : talk.asking,
      arm: arm ?? talk.arm, tosses: tossed ? freeze([...talk.tosses, tossed]) : talk.tosses,
      no: talk.no && (pushed || entry?.wants === talk.no.denies) ? freeze({ ...talk.no, asked: talk.no.asked + 1, pushed: talk.no.pushed + (pushed ? 1 : 0) }) : talk.no,
      said: move.key || move.also ? more(talk, talk.said, Object.fromEntries([move.key, ...(move.also ?? [])].filter(Boolean).map((key) => [key, turn]))) : talk.said,
      notes: entry?.notes ? freeze([...new Set([...talk.notes, ...[entry.notes].flat()])]) : talk.notes,
      hardAt: move.depth || move.private ? start + lasts : talk.hardAt,
      recent: move.text ? freeze([...talk.recent, move.text].slice(-4)) : talk.recent,
      spoke: more(talk, talk.spoke, { [VISITOR]: turn }),
      askedBack: unheard || silent || move.unsure || move.act === 'odd' ? talk.askedBack : freeze({ ...talk.askedBack, inRow: 0 }),
      you: freeze({ ...you, at: 'in', joined: you.joined ?? turn, ...(silent ? {} : { said: you.said + 1, unanswered: 0, alone: !!entry?.alone, since: start + lasts, hush: hushAfter(talk, move) }) }),
      thoughts: thoughts.length ? freeze([...talk.thoughts, ...thoughts]) : talk.thoughts,
    }),
    events: silent ? [] : [lineOf(talk, move, { start, lasts, question, unheard, pushed, about: on })],
  };
}

const QUIET = new Set(['looks', 'laughs', 'nods', 'comes-near']);

/** The visitor does something without a word: comes near, sits down, looks at somebody, leaves. */
export function does(talk, what, { to = 'all', at } = {}) {
  if (talk.over) return { talk, events: [] };
  const { you, turn } = talk;
  const now = at ?? talk.clock;
  const events = [freeze({ kind: 'deed', at: now, who: VISITOR, what, to, turn })];
  const faces = to === 'all' ? you.faces : to;
  if (QUIET.has(what)) {
    const near = what === 'comes-near' && you.at === 'away' ? 'near' : you.at;
    return { talk: change(talk, { you: freeze({ ...you, faces, at: near }) }), events };
  }
  const sits = what === 'sits-down';
  const leaves = what === 'leaves';
  return {
    talk: change(talk, {
      turn: turn + 1, waited: false, reactor: null, reply: null, thread: threadOf(talk),
      last: freeze({ who: VISITOR, to, names: freeze([`@${what}`]), asks: false, act: 'deed', links: true, asked: false, mood: 'none' }),
      you: freeze({
        ...you, faces, at: leaves ? 'away' : sits || you.at === 'in' ? 'in' : 'near', left: leaves ? now : null,
        joined: sits ? you.joined ?? turn : you.joined, since: sits && you.joined === null ? now : you.since,
      }),
    }),
    events,
  };
}

/** The visitor was given room and said nothing. `seconds` when they made it plain sooner. */
export function waited(talk, input = {}) {
  const waiting = waitsFor(talk);
  if (!waiting) return { talk, events: [] };
  const seconds = input.seconds ?? waiting.seconds;
  const silence = freeze({ kind: 'silence', at: talk.clock, seconds, why: waiting.why });
  if (waiting.why === 'free') return { talk: change(talk, { waited: true, paused: true, clock: talk.clock + seconds }), events: [silence] };
  const quiet = say(talk, { act: 'silence', words: 0 }, { at: talk.clock, seconds });
  return { talk: change(quiet.talk, { paused: true }), events: [silence] };
}

/** Time goes by in which nobody could begin, because the visitor drew breath or a voice took longer than planned. */
const hold = (talk, { seconds }) => ({ talk: seconds > 0 ? change(talk, { clock: talk.clock + seconds }) : talk, events: [] });

const STEPS = { hold, next: (talk) => next(talk), waited, say: (talk, input) => say(talk, input.move, input), do: (talk, input) => does(talk, input.what, input) };

/** One step by name. Every event gets a number that is the same whenever the play is run again. */
export function step(talk, input) {
  const how = STEPS[input.kind];
  if (!how) throw new Error(`A talk has no step called "${input.kind}".`);
  const result = how(talk, input);
  if (!result.events.length) return result;
  return {
    talk: change(result.talk, { count: talk.count + result.events.length }),
    events: result.events.map((event, i) => freeze({ ...event, id: talk.count + i })),
  };
}

/** Runs a play again. `until` stops before the step in which the event of that number happened. */
export function replay(opening, inputs, until = Infinity) {
  let talk = open(opening);
  const events = [];
  const taken = [];
  for (const input of inputs) {
    const result = step(talk, input);
    if (result.events.some((event) => event.id === until)) break;
    talk = result.talk;
    events.push(...result.events);
    taken.push(input);
  }
  return { talk, events, inputs: taken };
}
