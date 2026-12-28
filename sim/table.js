// Who speaks next, and what they say: first the person, then one of the things that this person could say now.
// No sentence is made here. Every line comes out of the graph.
import { luck, race } from './chance.js';
import { RUNGS, wishOf } from './mind.js';

/**
 * The floor rule: a person's pull = share of talk × urge + back × e^(−forget × turns since they spoke). `spread` and
 * `back` are fitted to published tables of four and five (docs/research/20_deep_simulation/groups.md, 5.3), the offsets
 * to two published medians. All other figures are judgement.
 */
export const FLOOR = Object.freeze({
  spread: 0.35, back: 0.4, forget: 0.5, answers: 0.9, urge: Object.freeze([0.7, 1.5]),
  wordsPerSecond: 3.3, offset: Object.freeze([0.05, 0.58]), soonest: -1, latest: 1.5, sees: 0.3,
  lapse: 0.04, dryLapse: 0.3, lapseSeconds: Object.freeze([1, 1.6]), beforeCut: 2.4, afterHard: 12, still: 5, spent: 0.5,
  react: Object.freeze({ joke: 0.34, news: 0.22, soft: 0.2, dry: 0.12, story: 0.16, object: 0.08, any: 0.05 }),
  nod: 0.34, laugh: 0.6, glance: 0.1,
  goesOn: 1.4, second: 0.45, thread: 0.7, threadLasts: 6, returns: 0.12, returnsFor: 4, remembers: 0.05,
  opens: 0.05, soon: 0.16, elsewhere: 0.25, subject: 150, nextSubject: 0.15, nextQuestion: 0.2, closes: 4, goodbye: 0.3, idle: 2,
  urges: Object.freeze([0.4, 1.2, 0.4]), addsLater: 0.15, ownGoesOn: 0.6, leavesIt: 0.8, listens: Object.freeze([0.7, 0.4]),
  minded: 0.82, known: 0.3, again: 0.1, asksBack: Object.freeze({ inRow: 2, tense: 1 }), toVisitor: 1.5, quiet: Object.freeze({ every: 60, most: 4 }), leftLying: 0.45, unheard: 0.4,
  waits: Object.freeze({ typed: Object.freeze({ asked: 14, free: 7 }), spoken: Object.freeze({ asked: 8, free: 2.6 }) }),
  moments: Object.freeze({ apart: 4, own: 2, room: 75, silence: 3.4 }),
});

export const VISITOR = 'you';
const within = (x, low, high) => Math.min(high, Math.max(low, x));

export const has = (talk, id) => talk.said[id] !== undefined;
export const drawOf = (talk) => luck(talk.seed);
export const others = (talk) => Object.keys(talk.minds);
export const inPairs = (talk) => others(talk).length === 1;

/** So many turns later the visitor's words may still answer a question, if others only threw something in. */
const STILL_ASKED = 4;
/** What answers nothing but the last line. */
const NO_ANSWER = new Set(['greet', 'thank', 'sorry', 'close', 'ask', 'praise', 'insult', 'request', 'plead']);
/**
 * The question to the visitor that their next words would answer: the last line, or one that they left open. With `act`
 * known, thanks or a greeting go to whoever spoke last.
 */
export function askedNow(talk, act) {
  const { last, asking, turn } = talk;
  if (last && last.who !== VISITOR && last.asks && (last.to === VISITOR || inPairs(talk))) return last;
  return asking && turn - asking.turn <= STILL_ASKED && !NO_ANSWER.has(act) ? asking.line : null;
}

/** What has just happened, as a name. Luck hangs on it and not on the number of the turn: one remark more leaves the rest of the evening alone. */
export function placeOf({ last, you, reactor, paused }) {
  const what = !last ? 'the beginning' : last.who !== VISITOR ? last.point : ['silence', 'deed'].includes(last.act) ? `you ${last.act} ${you.said}` : `you ${you.said}`;
  return `${what}|${reactor ?? ''}|${paused ? 'pause' : ''}`;
}

/** The next place on the list of somebody who has one: the lowest number of which nothing has been said and something can be. */
function agendaNow(talk) {
  const places = [...talk.graph.agenda].sort(([a], [b]) => a - b);
  for (const [, points] of places) {
    if (points.some((point) => has(talk, point.base))) continue;
    const now = points.filter((point) => linesFor(talk, point).length);
    if (now.length) return now;
  }
  return [];
}

/** So long a line keeps the table to itself: in turns, and in seconds beyond the time of the scene. */
const HOLDS = Object.freeze({ turns: 6, seconds: 60 });
const tiesOnTo = (point, id) => !!id && !!(point.re?.includes(id) || point.own?.includes(id));
/** Nothing holds a scene for longer than a minute over its time. */
const isOverdue = ({ clock, began, room }) => clock - began > (room.seconds ?? Infinity) + HOLDS.seconds;
/** Whether something has just been said that must not stay without its answer (`holds`), and somebody has one. */
function isHeld(talk) {
  const { holding, turn } = talk;
  if (!holding || turn - holding.turn > HOLDS.turns || isOverdue(talk)) return false;
  return tied(talk, holding.point).some((point) => !point.closes && !point.idle && linesFor(talk, point).length);
}
/** A question that somebody at the table has just asked, or a line that holds it: nobody talks about the weather now, or begins with something else. */
const isWaiting = (talk) => (!!talk.last && talk.last.who !== VISITOR && talk.last.asks && !talk.paused) || isHeld(talk);

/** Something that was hard to say still hangs over the table: for two lines, and a few seconds at least. */
const isStill = ({ last, yours, softAt, hardAt, turn, clock, floor }) => (last?.who === VISITOR ? yours?.move.depth : last?.depth) > 0 || (softAt !== null && (turn - softAt < 3 || clock - hardAt < floor.still));

/** So long after something that was hard to say, by whomever, a scene is not cut: whoever heard it may need a while for an answer. */
const isFresh = ({ hardAt, clock, floor }) => hardAt !== null && clock - hardAt < floor.afterHard;

/** The room's time is up, everything on the list has been asked, or nobody has anything left to say. */
export function closing(talk) {
  if (talk.dry) return true;
  if (isHeld(talk)) return false;
  if (talk.room.seconds !== undefined && talk.clock - talk.began >= talk.room.seconds) return true;
  return talk.graph.agenda.size > 0 && !agendaNow(talk).length;
}
/**
 * Whether somebody may end it now. Where another scene follows, the end comes like a line of its own: not into an open question, and not while something
 * that was hard to say still hangs over the table, unless nobody has anything else to say.
 */
const mayClose = (talk) => closing(talk) && (!talk.room.cuts || talk.dry || isOverdue(talk) || !(isWaiting(talk) || isStill(talk) || isFresh(talk)));
/** In a scene that another one follows nobody fills the second half with the weather: when there is no more to say, it ends. */
const isSpent = ({ room, clock, began, floor }) => !!room.cuts && clock - began >= (room.seconds ?? Infinity) * floor.spent;

const general = (tie) => tie.startsWith('@');
/** Names that say nothing about the subject: "a question", "a request", "anything at all". */
const vague = (name) => general(name) && !name.includes(':');
const toVisitor = (point) => point.re?.some((tie) => general(tie) || tie.startsWith('you:')) ?? false;

/** Not everything comes to everybody's mind on every evening. An answer does, to whoever was asked or spoken to. */
function inMind(talk, point) {
  if (point.first || point.closes || point.agenda !== undefined || point.answers || toVisitor(point)) return true;
  if (talk.last?.to === point.who && point.re?.includes(talk.last.point)) return true;
  if (tiesOnTo(point, talk.holding?.point)) return true;
  // Between two nobody takes the word away, so whoever has more to say has it in mind.
  if (inPairs(talk) && point.own?.includes(talk.last?.point)) return true;
  // What belongs to the goodbye is said, whatever came in between.
  if (talk.closed && Array.isArray(point.opens) && point.opens.includes(talk.closed)) return true;
  if (point.onward?.some((tie) => talk.last?.names?.includes(tie))) return true;
  return drawOf(talk)('in mind', point.who, point.id) < (point.minded ?? talk.floor.minded);
}

const inside = (value, range) => value >= range[0] && value <= range[1];
const feelingOf = (mind, key) => (key === 'wish' ? wishOf(mind) : mind[key] ?? mind.temper[key] ?? 0);

function fitsMove(wanted, move) {
  if (!move) return false;
  const { act, words, depth, tone, links, has: parts, lacks, without, on, off } = wanted;
  if (act && !act.includes(move.act)) return false;
  if ((on && !on.includes(move.on)) || off?.includes(move.on)) return false;
  if (without?.some((mark) => move.marks?.includes(mark))) return false;
  if (words && !inside(move.words, words)) return false;
  if (depth && !inside(move.depth, depth)) return false;
  if (tone && !inside(move.tone, tone)) return false;
  if (links !== undefined && links !== move.links) return false;
  if (parts && !parts.every((part) => move.has?.includes(part))) return false;
  return !lacks || lacks.some((part) => move.lacks?.includes(part));
}

/** After the second "Sorry, what was that?" in a row people nod and go on; where much is at stake they ask only once. "Sundays, you mean?" is no such question. */
const tiredOfAsking = ({ askedBack, floor, room }, point) => askedBack.inRow >= floor.asksBack.inRow || (!!room.tense && !point?.confirms && askedBack.all >= floor.asksBack.tense);

/** Whether what has been told tonight, and what people knew when they sat down (`before`), is as a condition wants it. */
const hasNotes = (when, { notes, knew }) => !(when?.notes?.some((note) => !notes.includes(note)) || when?.without?.some((note) => notes.includes(note)) || when?.before?.some((note) => !knew.includes(note)));

/** Whether the conditions of a point hold: how its speaker feels, how long the talk has gone on, what the visitor just did. */
export function holds(when, talk, who) {
  if (!when) return true;
  const mind = talk.minds[who];
  for (const key of ['warmth', 'trust', 'strain', 'interest', 'wish']) if (when[key] && !inside(feelingOf(mind, key), when[key])) return false;
  if (when.rung && !when.rung.includes(RUNGS[mind.rung])) return false;
  if (when.turn && !inside(talk.turn, when.turn)) return false;
  if (when.seconds && !inside(talk.clock - talk.began, when.seconds)) return false;
  if (when.together && !inside(talk.you.joined === null ? -1 : talk.turn - talk.you.joined, when.together)) return false;
  if (when.quiet && !inside(talk.clock - talk.you.since, when.quiet)) return false;
  if (when.said && !inside(talk.you.said, when.said)) return false;
  if (when.pushed && !inside(talk.no?.pushed ?? 0, when.pushed)) return false;
  if (when.noise && !inside(talk.room.noise ?? 0, when.noise)) return false;
  if (when.others && !inside(others(talk).length, when.others)) return false;
  if (when.tired !== undefined && when.tired !== tiredOfAsking(talk)) return false;
  if (!hasNotes(when, talk)) return false;
  return !when.you || fitsMove(when.you, talk.yours?.move);
}

/** The line that somebody has to say again: the one that the visitor means, else the last one. */
export const meantLine = ({ last, before }) => (last?.about?.text ? last.about : before);
const SLOT = /\{([\w-]+)\}/g;
/** What a slot in a line stands for: the visitor's word, their name, the last line, or something from their card. */
export function slot(talk, name) {
  if (name === 'x') return talk.yours?.move.echo;
  if (name === 'you') return talk.you.name;
  if (name === 'again') return meantLine(talk)?.text;
  if (name === 'back') return talk.yours?.move.back;
  return talk.slots[name];
}

/** Why somebody says something although nothing just before it asked for it. Then the line must stand on its own: `cold`. */
const UNASKED = new Set(['opens', 'new subject', 'remembers']);

/** "Yes." and "What for?" belong to everybody. When a subject needs them as an answer, it does not matter who has said them before. */
const SMALL = 2;
const isSmall = (text) => text.split(' ').length <= SMALL;

/** The words a point still has. Nobody says the same sentence twice, except "I see." A line with an empty slot stays unsaid. */
export function wordsLeft(talk, point, why) {
  const pool = has(talk, point.id) && point.again ? point.again : (UNASKED.has(why) && point.cold) || (why === 'remembers' ? [] : point.says);
  const full = pool.filter((text) => !text.includes('{') || [...text.matchAll(SLOT)].every(([, name]) => slot(talk, name)));
  const needed = !has(talk, point.id) && talk.graph.webs.includes(point.web);
  const left = full.filter((text) => !talk.words[text] || (needed && isSmall(text)));
  return left.length || !point.repeats ? left : full;
}

/** A web ties on to what a visitor does in general only while it is what the table talks about. One that nobody begins waits for just that. */
const isCurrent = (talk, point) => !talk.graph.webs.includes(point.web) || !talk.graph.starts.has(point.web) || point.web === (talk.before?.web ?? null);

/** "Tell me more." can be asked about anything, and so it wears out: for so many turns nobody says it again. */
const ASKS_AGAIN = 8;
const asksInGeneral = (point) => !!point.often && !!point.asks && !point.asksBack && !point.arm;
/** Some lines belong to whoever said the line that is meant, and some to the others: nobody tells the table to leave the visitor in peace after asking them something. */
const isTheirTurn = (talk, { who, lastSpeaker }) => lastSpeaker === undefined || (lastSpeaker === false && inPairs(talk)) || ((talk.last?.about?.who ?? talk.before?.who) === who) === lastSpeaker;

function fits(talk, point) {
  if (!talk.minds[point.who]) return false;
  const often = point.often || (point.again && has(talk, point.id));
  if (has(talk, point.id) && !often) return false;
  if (!point.often && point.base !== point.id && has(talk, point.base)) return false;
  if (point.often && !point.arm && talk.turn - (talk.said[point.base] ?? -99) < (asksInGeneral(point) ? ASKS_AGAIN : 2)) return false;
  // Whoever has got all they asked for does not ask "How do you mean?".
  if (asksInGeneral(point) && talk.last?.who === VISITOR && talk.yours?.move.lacks?.length === 0) return false;
  if (point.idle && (talk.idle >= talk.floor.idle || isWaiting(talk) || isStill(talk) || isSpent(talk))) return false;
  if (point.asksBack && tiredOfAsking(talk, point)) return false;
  // "I'm just listening." Then they are left in peace until they speak again.
  if (point.asks && point.to === VISITOR && talk.you.alone && !inPairs(talk)) return false;
  if (!isTheirTurn(talk, point)) return false;
  if (point.re?.includes('@pushes') && talk.no?.who !== point.who) return false;
  if (point.arm && (talk.arm?.moment !== point.arm.moment || talk.arm.side !== point.arm.side || talk.arm.who !== point.who)) return false;
  // A subject may begin because somebody sits down; what they say in general belongs to the one that is being talked about.
  if (talk.last?.who === VISITOR && !isCurrent(talk, point) && !(point.first && talk.last.act === 'deed') && point.re?.some((tie) => general(tie) && !tie.includes('/') && talk.last.names.includes(tie))) return false;
  if (point.after && !point.after.some((id) => has(talk, id))) return false;
  if (point.not?.some((id) => has(talk, id))) return false;
  // Counted from where its subject began. What everybody may say counts from the beginning of the evening.
  if (point.late && talk.turn - (talk.since[point.web] ?? 0) < point.late) return false;
  if (point.closes && !mayClose(talk)) return false;
  if (point.to === VISITOR && talk.you.at !== 'in' && !toVisitor(point)) return false;
  // Luck is asked once. What has been chosen as the answer to these words comes.
  if (point.chance !== undefined && point.id !== talk.reply?.point && drawOf(talk)('comes to it', point.id, placeOf(talk), talk.visits[placeOf(talk)] ?? 0) >= point.chance) return false;
  return inMind(talk, point) && holds(point.when, talk, point.who);
}

/** The lines that a point could be said with now. None when it does not fit. */
function linesFor(talk, point, why) {
  return fits(talk, point) ? wordsLeft(talk, point, why) : [];
}

/** At most every so many lines may turn to the visitor, or the evening becomes a questioning. Somebody silent is asked once a minute, four times at most. */
export function mayTurnToVisitor({ you, floor, clock, turn, minds }) {
  const people = Object.keys(minds).length;
  if (people === 1) return true;
  if (you.joined === null || you.alone) return false;
  if (you.unanswered >= Math.min(floor.quiet.most, 1 + Math.floor((clock - you.since) / floor.quiet.every))) return false;
  return you.turnedTo < 1 + (floor.toVisitor / (people + 1)) * (turn - you.joined);
}

const pushOf = (talk, point) => (point.pull ?? 1)
  * (point.more ? Math.exp(Object.entries(point.more).reduce((sum, [key, k]) => sum + k * feelingOf(talk.minds[point.who], key), 0)) : 1);

/** Collects what could be said now. Of two reasons to say the same, the stronger one counts. */
function gather(talk) {
  const { last, reactor, floor, known } = talk;
  const alone = inPairs(talk);
  const found = new Map();
  return {
    found,
    add(point, why, tie, asked = false) {
      // After a pause in which nobody began, whoever spoke last may go on, and so may whoever only said "Ha."
      if (point.who === last?.who && why !== 'goes on' && !alone && !talk.paused) return;
      if (point.who === reactor && why !== 'answers' && !alone && !talk.paused) return;
      if ((found.get(point.id)?.tie ?? 0) >= tie) return;
      const lines = linesFor(talk, point, why);
      if (!lines.length) return;
      const fresh = known ? lines.filter((text) => !known.has(text)) : lines;
      const again = point.who === reactor && !alone ? floor.again : 1;
      found.set(point.id, { who: point.who, point, why, tie, asked, lines: fresh.length ? fresh : lines, fit: tie * again * pushOf(talk, point) * (fresh.length ? 1 : floor.known) });
    },
  };
}

const tied = (talk, name) => talk.graph.ties.get(name) ?? [];

function afterVisitor(talk, { found, add }) {
  const { last } = talk;
  const wanted = last.to !== 'all' && talk.minds[last.to] ? last.to : null;
  const theirs = (point) => !wanted || point.who === wanted;
  for (const name of last.names) {
    // Asked what they think, people without a view on this say what they had on their mind anyway.
    if (name === '@no-view' && !found.size) startAnew(talk, { add: (point, why, tie) => point.to !== VISITOR && theirs(point) && add(point, why, tie, true) });
    // Whoever has something to say about it comes before the one who was asked and only could say that they do not know.
    if (vague(name) && found.size) break;
    // What else was in the same breath waits until the first thing has been answered.
    if (name.startsWith('you:') && found.size) continue;
    // Nobody answers for somebody else what that person thinks.
    const points = tied(talk, name).filter((point) => !point.arm && point.who !== talk.reactor && (name !== '@view' || theirs(point)) && linesFor(talk, point).length);
    if (!points.length) continue;
    // Whoever goes is wished a good night first. What is said about them waits for the door.
    const now = name === '@leaves' && points.some((point) => point.to === VISITOR) ? points.filter((point) => point.to === VISITOR) : points;
    for (const point of now) add(point, 'answers', point.second && point.who !== wanted ? talk.floor.addsLater : 1, point.who === wanted);
    if (!wanted || points.some((point) => point.who === wanted)) break;
  }
}

function afterLine(talk, { add }) {
  const { last, floor, yours, turn } = talk;
  for (const point of tied(talk, last.point)) {
    if (point.own?.includes(last.point) && point.who === last.who) add(point, 'goes on', floor.goesOn);
    else if (point.re?.includes(last.point) && point.who !== last.who) add(point, 'answers', 1, last.asks && last.to === point.who);
  }
  // Somebody else has something to say to the visitor's remark as well. "Yes. A program." is said once.
  if (yours && turn - yours.turn <= 3 && yours.move.key) for (const point of tied(talk, yours.move.key)) if (!point.second && !point.often && !point.now && point.who !== last.who) add(point, 'answers too', floor.second);
}

/** What the others say about somebody who has just gone, and who still hears them from the doorway. */
export const aboutWhoLeft = (talk) => (talk.you.left === null ? [] : tied(talk, '@leaves').filter((point) => point.to !== VISITOR && linesFor(talk, point).length));

/**
 * What was being talked about before the visitor spoke, and what somebody could still say to an earlier line. A new subject has its first lines to itself.
 * Once somebody has called it an evening, only the ending itself is taken up again when the visitor has said something into it.
 */
function backTo(talk, { add }) {
  const { thread, last, turn, floor, trail, fresh, begun, closed, said } = talk;
  const answersTo = (id) => tied(talk, id).filter((point) => point.re?.includes(id) && !point.now && (!fresh || closed || point.web === begun.at(-1)));
  if (thread && (!closed || thread.turn > said[closed]) && thread.point !== last.point && turn - thread.turn <= floor.threadLasts) {
    for (const point of answersTo(thread.point)) add(point, 'comes back', floor.thread);
  }
  if (closed) return;
  for (const earlier of trail) {
    if (earlier.point === last.point) continue;
    const soon = turn - earlier.turn <= floor.returnsFor;
    for (const point of answersTo(earlier.point)) add(point, soon ? 'returns' : 'remembers', soon ? floor.returns : floor.remembers);
  }
}

/** A subject that somebody has to begin before its side lines make sense. */
const isAsleep = ({ graph, begun }, web) => graph.starts.has(web) && !begun.includes(web);
/** The subjects that share this evening: those that have come up, and those that somebody could still begin with what people know. */
const subjectsOf = (talk) => talk.graph.webs.filter((web) => talk.begun.includes(web) || talk.graph.openers.some((point) => point.first && point.web === web && hasNotes(point.when, talk)));
/**
 * How ready the table is for another subject: hardly at first, more than for another side of this one when its share of the evening is over, and
 * soon after that as much as for an answer. While nobody has begun with any, somebody does as soon as the visitor has been answered.
 */
function readiness(talk) {
  const { floor, room, clock, newest, begun, last } = talk;
  if (!begun.length) return last?.who === VISITOR ? 0.001 : 1;
  const share = room.seconds === undefined ? floor.subject : room.seconds / Math.max(1, subjectsOf(talk).length);
  return Math.min(1, 0.001 + floor.nextSubject * ((clock - newest) / share) ** 4);
}
/** Whether somebody may begin with this now: with any subject once one is under way, else with the one that the room begins with. Never into an open question. */
const mayBegin = (talk, { first, web }) => first && !isWaiting(talk) && (talk.begun.length > 0 || web === talk.room.begins || !isAsleep(talk, talk.room.begins));

/** Whether a subject of this part has an ending of its own that can be said now. */
const hasOwnEnd = (talk) => talk.graph.openers.some((point) => point.closes && talk.graph.webs.includes(point.web) && linesFor(talk, point).length);
/** Whether an ending that somebody has begun still has a line that can be said now. */
function endingGoesOn(talk) {
  const { web } = talk.graph.points.get(talk.closed);
  return possible(talk).some(({ point, why }) => why === 'opens' || point.web === web);
}
/**
 * A part that another one follows ends as a scene in a film does: its time is up, nothing that was said waits for an answer, and nothing that was hard to say
 * still hangs over the table. If it has an ending of its own, that is said to the last line. Nobody says good night.
 */
export function cutsNow(talk) {
  const { room, last, closed } = talk;
  if (!room.cuts || !last || last.who === VISITOR || last.asks || last.goesOn || !closing(talk)) return false;
  return closed ? !endingGoesOn(talk) : (isOverdue(talk) || !(isStill(talk) || isFresh(talk))) && !hasOwnEnd(talk);
}

/** What needs nothing before it: the next question of a list, a new side of the subject, another subject, the end. */
function startAnew(talk, { add, found }) {
  const { graph, floor, turn, closed } = talk;
  const alone = inPairs(talk);
  // Somebody has called it an evening. What still comes belongs to the goodbye.
  if (closed) {
    for (const point of graph.openers) if (point.closes ? !alone && !talk.room.cuts && drawOf(talk)('says goodbye too', point.who) < floor.goodbye : point.opens !== true && point.opens?.includes(closed)) add(point, point.closes ? 'closes' : 'opens', 1);
    return;
  }
  // Between two nobody takes the word away, so whoever has begun something finishes it before anything new begins.
  if (alone && [...(found?.values() ?? [])].some(({ why }) => why === 'goes on')) return;
  if (graph.agenda.size && !closing(talk)) for (const point of agendaNow(talk)) add(point, 'next question', alone ? 1 : floor.nextQuestion);
  const ownEnd = hasOwnEnd(talk);
  let ready = null;
  for (const point of graph.openers) {
    if (point.agenda !== undefined) continue;
    if (point.closes) { if (graph.webs.includes(point.web) || !(ownEnd || talk.room.cuts)) add(point, 'closes', floor.closes); continue; }
    if (isAsleep(talk, point.web)) { if (mayBegin(talk, point)) add(point, 'new subject', ready ??= readiness(talk)); continue; }
    if (!point.opens) continue;
    const sources = point.opens === true ? null : point.opens.filter((id) => has(talk, id));
    if (sources && !sources.length) continue;
    const since = sources ? turn - Math.max(...sources.map((id) => talk.said[id])) : turn;
    add(point, 'opens', (since < 2 ? floor.soon : floor.opens) * (isCurrent(talk, point) ? 1 : floor.elsewhere));
  }
}

/** Everything that could be said now, each with the reason why it ties on (`why`), how well it fits (`fit`) and the lines it has. */
export function possible(talk) {
  const { graph, last } = talk;
  const list = gather(talk);
  if (!last) {
    for (const point of graph.openers) if (point.first && isAsleep(talk, point.web) && point.web === (talk.room.begins ?? point.web)) list.add(point, 'opens', 1);
    if (!list.found.size) startAnew(talk, list);
    return [...list.found.values()];
  }
  if (last.who === VISITOR && talk.arm?.how === 'line') {
    for (const point of graph.arms) list.add(point, 'answers', 1);
    if (list.found.size) return [...list.found.values()];
  }
  if (last.who === VISITOR) afterVisitor(talk, list);
  else {
    afterLine(talk, list);
    for (const point of aboutWhoLeft(talk)) list.add(point, 'answers', 1);
    if (talk.you.left !== null && list.found.size) return [...list.found.values()];
  }
  // "Right." and a silence give the word back to the table, and so does a glass that is put down without a word from anybody.
  const free = last.who !== VISITOR || ['silence', 'agree', 'nod'].includes(last.act) || (last.act === 'deed' && !list.found.size);
  if (free || (talk.closed && !list.found.size)) backTo(talk, list);
  if (free || last.act === 'deed' || !list.found.size) startAnew(talk, list);
  const room = mayTurnToVisitor(talk);
  return [...list.found.values()].filter((one) => one.why === 'answers' || one.why === 'answers too' || one.point.to !== VISITOR || room);
}

/** What needs no answer when the last words have been said. */
const PARTING = new Set(['greet', 'close', 'thank', 'agree', 'nod', 'silence', 'deed']);
/**
 * What can still be said after the last words: the rest of an answer, and an answer to just what the visitor has said to them. Nothing general, nothing new,
 * and nothing at all from somebody who has gone.
 */
export function saysStill(talk) {
  const { last, ends, reply } = talk;
  if (ends.why === 'they left') return [];
  if (last.who !== VISITOR) return last.goesOn ? possible(talk).filter(({ why }) => why === 'goes on') : [];
  if (PARTING.has(last.act)) return [];
  const isMeant = (point) => point.id === reply?.point || point.re?.some((tie) => !vague(tie) && last.names.includes(tie));
  const could = possible(talk).filter(({ point, why }) => why === 'answers' && isMeant(point));
  return could.length || !reply || reply.point ? could : [reply];
}

/** How much somebody pulls the word to themselves now. */
export function pullOf(talk, who) {
  const { floor, last, turn, spoke, rates, you } = talk;
  const mind = talk.minds[who];
  const after = last?.who === VISITOR;
  const [always, byInterest, byWarmth] = floor.urges;
  const urge = after ? within(always + byInterest * mind.interest + byWarmth * mind.warmth, ...floor.urge) : 1;
  const seen = after && you.faces === who ? 2 : 1;
  return rates[who] * urge * seen + (spoke[who] === undefined ? 0 : floor.back * Math.exp(-floor.forget * (turn - spoke[who])));
}

/** First who takes the word, then what they say. Whoever was asked by name answers most of the time. */
export function choose(talk, could, draw) {
  const asked = could.filter((one) => one.asked);
  const from = asked.length && draw('whoever was asked answers') < talk.floor.answers ? asked : could;
  const best = new Map();
  for (const one of from) best.set(one.who, Math.max(best.get(one.who) ?? 0, one.fit));
  const who = race(draw, 'who takes the word', [...best.keys()], (id) => pullOf(talk, id) * best.get(id));
  const theirs = from.filter((one) => one.who === who);
  // A greeting is one thing, however many of its lines have something behind them, and each of the lines has the same chance.
  const linesOf = (base) => theirs.filter(({ point }) => point.base === base).reduce((sum, { lines }) => sum + lines.length, 0);
  return race(draw, 'what they say', theirs, (one) => (one.fit * one.lines.length) / linesOf(one.point.base), (one) => one.point.id);
}
