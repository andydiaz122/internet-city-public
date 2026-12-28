// One step of a talk that goes on by itself: a line, a short reaction, a pause, or it waits for the visitor.
import { contentOf } from './alike.js';
import { normal, pick, race } from './chance.js';
import { leaving, settledBy } from './mind.js';
import { change, more } from './record.js';
import { aboutWhoLeft, choose, closing, cutsNow, drawOf, inPairs, others, placeOf, possible, saysStill, VISITOR } from './table.js';
import { asRead, word, wordCount } from './word.js';

const freeze = Object.freeze;
const within = (x, low, high) => Math.min(high, Math.max(low, x));
export const secondsFor = (floor, words) => Math.max(0.5, words / floor.wordsPerSecond);

/** Whether the talk is waiting for the visitor: they were asked, or there is nobody else. */
export function waitsFor(talk) {
  const { last, you, waited, floor, ends } = talk;
  if (!last || last.who === VISITOR || waited || you.at !== 'in' || talk.over) return null;
  const waits = floor.waits[talk.mode];
  if (last.asks && last.to === VISITOR) return { why: 'asked', seconds: talk.room.patience ?? waits.asked };
  if (inPairs(talk) && !last.goesOn && !ends) return { why: 'free', seconds: waits.free };
  return null;
}

/** Whoever has the last word after the visitor has gone: it is over because they left. */
const whyOver = ({ you }, how) => freeze(you.left === null ? how : { why: 'you left', by: VISITOR });
/** The end, and why. When the last words have been said, the reason is known already. */
function isOver(talk, at, how) {
  const over = talk.ends ?? whyOver(talk, how);
  return { talk: change(talk, { over }), events: [freeze({ kind: 'over', at, ...over })] };
}

/** The only one who has an answer to what was just said, if there is only one. */
function onlyAnswer(talk) {
  const who = [...new Set(possible(talk).filter(({ why }) => why === 'answers').map((one) => one.who))];
  return who.length === 1 ? who[0] : null;
}

/** Somebody laughs, says "No!" or "Oh, love", and what was said is still open. Not whoever is the only one with an answer: after "Ha." it would be gone. */
function reaction(talk, draw, start, gap) {
  const { last, floor, minds, rates, graph } = talk;
  if (!last || talk.reactor || last.asks || last.mood === 'none') return null;
  if (last.to !== 'all' && last.to !== VISITOR && draw('leaves it to them') < floor.leavesIt) return null;
  const mood = last.mood ?? 'any';
  if (draw('reacts') >= (floor.react[mood] ?? floor.react.any)) return null;
  const answers = onlyAnswer(talk);
  const could = others(talk).filter((id) => id !== last.who && id !== talk.reply?.who && id !== answers).map((id) => {
    const bank = graph.lives[id].reacts ?? {};
    return { id, texts: (bank[mood] ?? bank.any ?? []).filter((text) => !talk.words[text]) };
  }).filter((one) => one.texts.length);
  const one = race(draw, 'who reacts', could, ({ id }) => rates[id] * (last.who === VISITOR ? 0.5 + minds[id].interest : 1), ({ id }) => id);
  if (!one) return null;
  const text = race(draw, 'which reaction', one.texts);
  const words = wordCount(text);
  const event = freeze({ kind: 'reaction', at: start, who: one.id, to: last.who, mood, text, words, seconds: Math.max(0.4, words / floor.wordsPerSecond), gap });
  return {
    talk: change(talk, {
      turn: talk.turn + 1, clock: start + event.seconds, lasted: event.seconds, reactor: one.id, paused: false,
      words: more(talk, talk.words, { [text]: true }), spoke: more(talk, talk.spoke, { [one.id]: talk.turn }),
    }),
    events: [event],
  };
}

/** What goes on over and after a line without taking the word: a nod, laughter, a look at the visitor. */
function besides(talk, draw, line) {
  const { floor, graph, you } = talk;
  const rest = others(talk).filter((id) => id !== line.who);
  const end = line.at + line.seconds;
  const events = [];
  if (line.words >= 7 && rest.length && draw('nods') < floor.nod) {
    const who = race(draw, 'who nods', rest);
    events.push(freeze({ kind: 'nod', at: line.at + line.seconds * (0.65 + 0.3 * draw('when it nods')), who, text: pick(draw('which nod'), graph.lives[who].back ?? ['Mm.']), seconds: 0.4 }));
  }
  if (line.mood === 'joke') {
    const who = rest.filter((id) => draw('laughs', id) < floor.laugh);
    if (who.length) events.push(freeze({ kind: 'laugh', at: end, who: freeze(who), seconds: 0.6 + 0.9 * draw('how long they laugh') }));
  }
  if (you.at !== 'in') return events;
  const opening = (why, seconds) => events.push(freeze({ kind: 'opening', why, at: end, who: line.who, seconds }));
  if (line.asks && line.to === VISITOR) opening('asked you', talk.room.patience ?? floor.waits[talk.mode].asked);
  else if (line.asks && line.to === 'all') opening('asked all', 2);
  else if (line.to !== VISITOR && draw('looks over') < floor.glance) opening('glance', 1);
  return events;
}

/** Notes that a tossed moment has happened. It is void when the words for it were missing after all. */
const playedNow = (talk, by, point) => freeze(talk.tosses.map((one) => (one !== talk.arm ? one
  : freeze({ ...one, played: talk.turn, ...(by ? { by } : {}), ...(one.how === 'line' && !point?.arm ? { void: true } : {}) }))));

const TRAIL = 14;
/** So many lines a new subject has to itself before somebody comes back to the old one. */
const TO_ITSELF = 4;

/** Where a line belongs that was not written before. Nothing hangs on it: it moves nobody and opens nothing. */
const OWN = 'own';
/** Such a line as one that can be said. Where somebody goes through a list, the next question follows by itself. */
const ownLine = (talk) => {
  const { reply: { who, text, asks }, graph, you, yours } = talk;
  const id = `${OWN}/${you.said}`;
  return { why: 'answers', lines: [text], from: 'voice', point: { id, base: id, web: OWN, who, to: VISITOR, act: 'answer', asks: !!asks, ack: graph.agenda.size > 0 && !closing(talk), ...(yours?.move.on ? { on: yours.move.on } : {}) } };
};

const TOLD = freeze({ least: 3, share: 0.6 });
/** The written lines that say little more than what somebody has just told in words of their own. Nobody tells it again. */
function toldBy({ points }, text) {
  const told = contentOf(text);
  return [...points.values()].flatMap(({ says }) => says).filter((line) => {
    const words = [...contentOf(line)];
    return words.length >= TOLD.least && words.filter((one) => told.has(one)).length >= words.length * TOLD.share;
  });
}

/** What was chosen as the answer to these very words (listen.js): one of the lines that can be said now, or one that nobody wrote. */
function chosenNow(talk, could) {
  const { reply } = talk;
  if (!reply) return null;
  if (!reply.point) return ownLine(talk);
  const one = could.find(({ point }) => point.id === reply.point);
  if (!one) return null;
  const picked = one.lines.filter((line) => asRead(word(talk, { ...one, lines: [line] }, () => 0.5)) === reply.text);
  return { ...one, lines: picked.length ? picked : one.lines };
}

/** Nobody asks on about "Good evening." or "That's all I know." What was said before that is still what a "Why?" means. */
const SMALL = new Set(['greet', 'agree', 'nod', 'thank', 'close', 'answer', 'refuse', 'dodge']);
/** The line that asking on would now be about. A short answer thrown in by a coin keeps the question it did not really answer. */
function subjectNow({ graph, last, yours }, point, turn, asksYou, { text, card }) {
  const everybodys = !graph.webs.includes(point.web) && !graph.lives[point.web] && point.web !== OWN && point.id.split('.').length < 2;
  if (everybodys && !asksYou && !point.arm && SMALL.has(point.act ?? 'tell')) return null;
  const held = point.arm && last?.who === VISITOR ? yours?.move.key : null;
  return freeze({ point: point.id, who: point.who, turn, text, ...(card ? { card } : {}), ...(asksYou ? { asks: true } : {}), ...(point.on ? { on: point.on } : {}), ...(held ? { held } : {}) });
}

function speak(talk, one, draw, start, gap) {
  const { point, why } = one;
  const { floor, graph, last: former, turn } = talk;
  const said = word(talk, one, draw);
  const words = wordCount(said.text);
  const to = point.to ?? 'all';
  const mood = point.mood ?? 'any';
  // The sentence that the visitor does not want to hear is a question or it is none, whatever its writer expected.
  const asks = said.written.includes('{dread}') ? said.text.endsWith('?') : !!point.asks;
  const line = freeze({
    kind: 'line', at: start, who: point.who, to, act: point.act ?? 'tell', asks, point: point.id, why, text: said.text, from: said.from,
    words, seconds: secondsFor(floor, words), mood, depth: point.depth ?? 0, turn,
    ...(gap === undefined ? {} : { gap }), ...(point.tells ? { tells: point.tells } : {}), ...(point.on ? { on: point.on } : {}),
    ...(point.arm ? { arm: point.arm } : {}), ...(point.does ? { does: point.does } : {}), ...(point.final ? { final: true } : {}),
    ...(said.card ? { card: said.card } : {}),
  });
  const own = (graph.ties.get(point.id) ?? []).some((next) => next.own?.includes(point.id) && talk.said[next.id] === undefined);
  const goesOn = !line.asks && !point.ends && ((own && draw('goes on') < floor.ownGoesOn) || (!!point.ack && inPairs(talk)));
  const asksYou = line.asks && to === VISITOR;
  // "Why do you ask?" is answered, and the question is still there.
  const open = point.renews && former?.about?.asks ? graph.points.get(former.about.point) : null;
  const last = freeze({
    who: point.who, to, point: point.id, web: point.web, asks, act: line.act, mood, depth: line.depth, goesOn, text: said.text, ...(said.card ? { card: said.card } : {}),
    ...(open ? { to: VISITOR, point: open.id, web: open.web, asks: true, goesOn: false } : {}),
  });
  const inWeb = graph.webs.includes(point.web);
  const begins = inWeb && !talk.begun.includes(point.web);
  const toThem = former?.who === VISITOR || why === 'answers too';
  const subject = open ? null : subjectNow(talk, point, turn, asksYou, said);
  // The last words are heard to their end like all others, and only then it is over (stepFrom). Whoever stands in the lane after leaving still hears the table for a while.
  const ends = point.ends && !(point.ends === 'you left' && talk.room.lingers) ? whyOver(talk, { why: point.ends === true ? 'ended' : point.ends, by: point.who }) : talk.ends;
  const now = change(talk, {
    turn: turn + 1, clock: line.at + line.seconds, lasted: line.seconds, reactor: null, reply: null, waited: false, paused: false, last, ends,
    // A web stays what the table talks about until another web begins; a greeting does not change the subject.
    before: inWeb || !talk.before ? last : freeze({ ...last, web: talk.before.web }),
    recent: freeze([...talk.recent, said.text].slice(-4)),
    trail: inWeb && !line.asks ? freeze([...talk.trail, freeze({ point: point.id, turn })].slice(-TRAIL)) : talk.trail,
    arm: null, tosses: talk.arm ? playedNow(talk, point.who, point) : talk.tosses,
    asking: last.asks && (last.to === VISITOR || inPairs(talk)) ? freeze({ line: last, turn }) : talk.asking,
    thread: toThem ? talk.thread : null,
    ...(begins ? { begun: freeze([...talk.begun, point.web]), newest: start, since: freeze({ ...talk.since, [point.web]: turn }) } : {}),
    fresh: begins && talk.begun.length ? TO_ITSELF : Math.max(0, talk.fresh - 1),
    holding: point.holds ? freeze({ point: point.id, turn }) : [...(point.re ?? []), ...(point.own ?? [])].includes(talk.holding?.point) ? null : talk.holding,
    said: more(talk, talk.said, { [point.id]: turn, [point.base]: turn }),
    ...(subject ? { subject, told: more(talk, talk.told, { [point.who]: subject }), ...(former?.who === VISITOR && to === VISITOR && !asksYou ? { answered: subject } : {}) } : {}),
    ...(mood === 'soft' ? { softAt: turn } : {}), ...(mood === 'soft' || line.depth ? { hardAt: line.at + line.seconds } : {}),
    words: more(talk, talk.words, Object.fromEntries([said.written, ...(said.small ? [said.small] : []), ...(point.web === OWN ? toldBy(graph, said.text) : [])].map((text) => [text, true]))),
    spoke: more(talk, talk.spoke, { [point.who]: turn }),
    ...(point.when?.wish ? { minds: freeze({ ...talk.minds, [point.who]: settledBy(talk.minds[point.who], point.when) }) } : {}),
    notes: point.notes ? freeze([...new Set([...talk.notes, ...[point.notes].flat()])]) : talk.notes,
    closed: point.closes ? talk.closed ?? point.id : talk.closed,
    askedBack: point.asksBack ? freeze({ all: talk.askedBack.all + (point.confirms ? 0 : 1), inRow: talk.askedBack.inRow + 1 }) : talk.askedBack,
    // Two words about the weather are a pause; eight are a store being emptied.
    idle: point.idle ? talk.idle + 1 : inWeb ? 0 : talk.idle,
    no: point.final ? freeze({ who: point.who, turn, denies: point.denies ?? null, pushed: 0, asked: 0 }) : talk.no,
    you: asksYou ? freeze({ ...talk.you, turnedTo: talk.you.turnedTo + 1, unanswered: talk.you.unanswered + 1 }) : talk.you,
    thoughts: point.thinks && !talk.fast ? freeze([...talk.thoughts, freeze({ turn, at: start, who: point.who, text: point.thinks, of: said.text })]) : talk.thoughts,
  });
  return { talk: now, events: [line, ...besides(talk, draw, line)] };
}

/** Nobody takes the word for a while. The page may use the time; the visitor may take it. */
function pause(talk, seconds, why, fields = {}) {
  const events = [freeze({ kind: 'lapse', why, at: talk.clock, seconds })];
  if (talk.you.at === 'in' && !['left lying', 'passed over', 'the cut', 'the end'].includes(why)) events.push(freeze({ kind: 'opening', why: 'lapse', at: talk.clock, seconds }));
  return { talk: change(talk, { turn: talk.turn + 1, clock: talk.clock + seconds, paused: true, ...fields }), events };
}

/** The only other person has had enough. What is called after them gets no answer. */
function goes(talk, draw) {
  const id = others(talk)[0];
  const lines = talk.graph.lives[id].lines ?? {};
  const text = race(draw, 'how they go', [lines.going ?? lines.bye ?? 'I have to go.'].flat());
  const words = wordCount(text);
  const at = talk.clock + 0.6;
  const seconds = secondsFor(talk.floor, words);
  const line = freeze({ kind: 'line', at, who: id, to: VISITOR, act: 'close', asks: false, text, words, seconds, mood: 'any', depth: 0, turn: talk.turn, why: 'has had enough', from: 'written' });
  const last = freeze({ who: id, to: VISITOR, act: 'close', asks: false, mood: 'any', depth: 0, goesOn: false, text });
  return { talk: change(talk, { turn: talk.turn + 1, clock: at + seconds, lasted: seconds, reactor: null, reply: null, waited: false, paused: false, last, ends: whyOver(talk, { why: 'they left', by: id }) }), events: [line] };
}

/**
 * Somebody takes the word, or for a moment nobody does; that moment is a step of its own, so that the visitor can use it.
 * When nobody has anything to say after a pause either, the evening closes.
 */
function goOn(talk, draw, gap) {
  const { floor, clock, last, paused, room } = talk;
  const could = talk.ends ? saysStill(talk) : possible(talk);
  const chosen = chosenNow(talk, could);
  if (chosen) return speak(talk, chosen, draw, paused ? clock : clock + gap, paused ? undefined : gap);
  const ties = could.filter((one) => !['opens', 'new subject', 'remembers'].includes(one.why));
  const quiet = !could.length ? 1 : ties.length ? floor.lapse : floor.dryLapse;
  if (last && !paused && !inPairs(talk) && !ties.some((one) => one.asked) && draw('nobody starts') < quiet) {
    return pause(talk, floor.lapseSeconds[0] + floor.lapseSeconds[1] * draw('how long nobody starts'), 'nobody starts');
  }
  const start = paused ? clock : clock + gap;
  const one = choose(talk, could, draw);
  if (one) return speak(talk, one, draw, start, paused ? undefined : gap);
  // Nobody has more to say about the new subject, so the old one may come back.
  if (talk.fresh) return goOn(change(talk, { fresh: 0 }), draw, gap);
  // Between two, having nothing to add is no reason to go: the visitor has the word first.
  if (inPairs(talk) && last?.goesOn) return { talk: change(talk, { last: freeze({ ...last, goesOn: false }) }), events: [] };
  const dry = change(talk, { dry: true });
  const goodbye = choose(dry, possible(dry), draw);
  if (goodbye) return speak(dry, goodbye, draw, start, paused ? undefined : gap);
  const late = room.seconds !== undefined && clock - talk.began >= room.seconds;
  return isOver(change(dry, { turn: talk.turn + 1 }), clock, { why: late ? 'time is up' : 'nothing left' });
}

function stepFrom(talk, draw) {
  const { floor, last, clock, arm, you, ends } = talk;
  const alone = inPairs(talk);
  // After the last words it is quiet for a moment, so that the visitor can say something to them. Then it is over, unless somebody has an answer to just that.
  if (ends && !saysStill(talk).length) return talk.paused || last.who === VISITOR || you.left !== null ? isOver(talk, clock) : pause(talk, alone ? floor.waits[talk.mode].free : floor.beforeCut, 'the end');
  if (alone && !ends && you.joined !== null && leaving(Object.values(talk.minds)[0]) === 'goes') return goes(talk, draw);
  if (you.left !== null && clock - you.left > (talk.room.lingers ?? 0)) return isOver(talk, clock, { why: 'you left', by: VISITOR });

  // Before a cut it is quiet for a moment: whoever wants to say something to the last words still can.
  if (cutsNow(talk)) return talk.paused ? isOver(talk, clock, { why: 'time is up' }) : pause(talk, floor.beforeCut, 'the cut');

  // Nobody talks about somebody who is still putting on their coat.
  if (last?.act === 'close' && !talk.paused && aboutWhoLeft(talk).length) return pause(talk, 2.5 + 1.5 * draw('the door'), 'the door');

  // The two moments that are made of nothing: silence after the visitor's words, or the others going on as if nothing had been said.
  if (last?.who === VISITOR && arm?.how === 'silence') return pause(talk, floor.moments.silence, 'moment', { arm: null, tosses: playedNow(talk) });
  if (last?.who === VISITOR && arm?.how === 'passes') return pause(talk, 0.4, 'passed over', { arm: null, tosses: playedNow(talk), last: talk.before, yours: null });

  // A remark that takes up nothing and says nothing of the visitor is sometimes left lying, and the table finds its way back.
  if (last?.who === VISITOR && last.loose && !talk.reply && !alone && !arm && talk.before && draw('leaves it lying') < floor.leftLying) {
    return pause(talk, 1.2 + draw('how long it lies'), 'left lying', { last: talk.before, yours: null });
  }
  // People begin while the last words are still being said, but nobody answers to something that has not happened yet, or before half of it is out.
  const soonest = last?.act === 'deed' ? floor.sees : Math.max(floor.soonest, -talk.lasted / 2);
  const gap = last ? within(floor.offset[0] + floor.offset[1] * normal(draw('gap')), soonest, floor.latest) : 0;
  const short = !arm && !talk.paused && reaction(talk, draw, clock + gap, gap);
  if (short) return short;
  // What somebody has told the visitor, and did not tell lightly, stands in the room for a moment. The visitor may ask on.
  if (!talk.paused && !alone && last?.to === VISITOR && !last.asks && !last.goesOn && (last.depth || last.mood === 'soft')) return pause(talk, 1.7 + 1.1 * draw('how long it stands'), 'stands in the room');
  return goOn(talk, draw, gap);
}

export function next(talk) {
  if (talk.over) return { talk, events: [] };
  const waiting = waitsFor(talk);
  if (waiting) return { talk, events: [freeze({ kind: 'wait', at: talk.clock, ...waiting })] };
  const place = placeOf(talk);
  const times = talk.visits[place] ?? 0;
  const result = stepFrom(talk, drawOf(talk).for('after', place, times));
  return { talk: change(result.talk, { visits: more(talk, talk.visits, { [place]: times + 1 }) }), events: result.events };
}
