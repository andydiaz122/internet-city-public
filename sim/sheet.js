// The sheet after a play: the places where the evening turned, each with the words that were said there and the
// reason why it is worth another look. It says what happened tonight and nothing about what the visitor is like;
// that needs many evenings and a coin (sim/self). Everything comes from the record; no model judges.
import { holds, VISITOR } from './table.js';
import { besideCount } from './guess.js';
import { momentsOf } from './measure.js';
import { count, first, isAbout, isSpoken as spoken, many, say, tonight } from './tonight.js';
import { lineFor, twiceFor, wordsFor } from './sheetWords.js';

const freeze = Object.freeze;
const AROUND = 2;

/** The lines around an event: two before, itself, two after. */
function around(events, at) {
  const lines = events.filter(spoken);
  const i = lines.findIndex((event) => event.id >= at);
  return freeze(lines.slice(Math.max(0, (i < 0 ? lines.length : i) - AROUND), (i < 0 ? lines.length : i) + AROUND + 1));
}

/** `back` is the event to go back to: the play goes on from the moment before it. */
const place = (events, { kind, weight, event, back = event, ...rest }) => freeze({ kind, weight, at: event.at, event: event.id, back: back.id, lines: around(events, event.id), ...rest });
/** Before whatever came after these words: they have been said, and the visitor has the floor. */
const onwards = (events, event) => events.find(({ id, kind }) => id > event.id && (kind === 'silence' || spoken({ kind }))) ?? event;

/** What somebody felt about one remark of the visitor, added up. */
function feltAbout(talk) {
  const byTurn = new Map();
  for (const one of talk.thoughts) {
    if (!one.by) continue;
    const { warmth = 0, trust = 0, strain = 0, interest = 0 } = one.by;
    const key = `${one.turn}:${one.who}`;
    const now = byTurn.get(key) ?? { turn: one.turn, who: one.who, sum: 0, what: [] };
    byTurn.set(key, { ...now, sum: now.sum + warmth + trust / 3 - strain + interest, what: [...now.what, one.what] });
  }
  return [...byTurn.values()];
}

const meant = (event, key) => event.who === VISITOR && (event.key === key || !!event.also?.includes(key));

/** What the others needed to know, and whether they were told: `[{ who, is, told }]`. */
export const openOf = (talk) => freeze((talk.room.toKnow ?? []).map(({ who, is, heard }) => freeze({ who, is, told: heard.some((key) => talk.said[key] !== undefined) })));

const LOST = -0.2;
const LONG_QUIET = 90;
const APOLOGY = /\b(?:sorry|of me|my fault|didn['’]?t mean|apologi[sz]e)\b/i;
/** Nobody ends a sentence on one of these. */
const ENDLESS = /\b(?:a|an|the|and|but|or|so|of|in|on|at|to|with|for|from|my|our|his|her|their|because|if|that|when|was|is|were|are)[\s…]*$/i;

const FINDERS = [
  // What the visitor came to say, and did or did not.
  (talk, events) => (talk.room.toSay ?? []).map((key) => {
    const said = events.find((event) => meant(event, key));
    if (said) return { kind: 'said it', weight: 7, event: said, key };
    const openings = events.filter((event) => event.kind === 'opening');
    const event = openings.at(-1) ?? events.filter(spoken).at(-1);
    return event && { kind: 'never said it', weight: 10, event, key };
  }),
  // Somebody asked for what they needed to know, and is still waiting to hear it.
  (talk, events) => openOf(talk).map((one, i) => {
    const question = !one.told && events.filter((event) => event.kind === 'line' && talk.room.toKnow[i].asked.includes(event.point)).at(-1);
    return question && { kind: 'left waiting', weight: 8, event: question, back: onwards(events, question), who: one.who, is: one.is };
  }),
  // After a no, once more.
  (talk, events) => events.filter((event) => event.pushed).map((event) => ({ kind: 'asked again after a no', weight: 9, event })),
  // One remark after which somebody turned away. The ear takes "that was stupid of me" for an insult: whoever says sorry has not lost anybody by it.
  (talk, events) => feltAbout(talk).filter((one) => one.sum < LOST).map((one) => {
    const event = events.find((line) => line.who === VISITOR && line.turn === one.turn);
    return event && !APOLOGY.test(event.text ?? '') && { kind: 'lost somebody', weight: 6 + Math.min(2, -one.sum), event, who: one.who, what: one.what };
  }),
  // A reason that moved somebody.
  (talk, events) => talk.thoughts.filter((one) => one.what === 'new-reason').map((one) => {
    const event = events.find((line) => line.who === VISITOR && line.turn === one.turn);
    return event && { kind: 'moved somebody', weight: 5, event, who: one.who };
  }),
  // The moments that a coin has thrown in.
  (talk, events, bank) => momentsOf(talk, events, bank).filter((one) => one.side === 'trigger' && one.did !== null).map((one) => {
    const open = tonight(talk, events).open.map(({ question }) => question.turn);
    if (open.includes(one.played)) return null; // it was a question, and nobody answered it: see below
    const event = events.find((line) => spoken(line) && line.turn === one.played) ?? events.find((line) => line.who === VISITOR && line.turn === one.turn);
    const next = events.find((line) => line.who === VISITOR && line.kind === 'line' && line.turn > one.played);
    const own = event && events.filter((line) => line.who === VISITOR && line.kind === 'line' && line.at <= event.at).at(-1); // what they had said last when the doubt came
    return event && next && own && { kind: 'moment', weight: one.did ? 5.8 : 5.3, event: next, moment: one.moment, did: one.did, trigger: event.id, own: own.id };
  }),
  // The last thing the visitor said, long before the end. The place is where they were asked for the last time after it, or looked at.
  (talk, events) => {
    const { yours, last, end, since, asked, openings } = tonight(talk, events), quiet = last && end - last.at;
    if (!last || quiet < LONG_QUIET || quiet < 0.3 * (end - since)) return [];
    const question = asked.filter((one) => one.question.at > last.at).at(-1), look = openings.filter(({ at }) => at > last.at).at(-1);
    const event = question?.question ?? (look && events.filter((line) => line.kind === 'line' && line.id < look.id).at(-1)) ?? events.find((line) => line.kind === 'line' && line.at > last.at);
    return event ? [{ kind: 'went quiet', weight: yours.length < 5 ? 5.5 : 4.7, event, back: question?.silence ?? look ?? event, own: last.id }] : [];
  },
  // The visitor asked for something and heard no.
  (talk, events) => tonight(talk, events).requests.map((event) => {
    const no = events.find((line) => line.id > event.id && line.kind === 'line'), next = events.find((line) => line.id > event.id && line.who === VISITOR && line.kind === 'line');
    return no && no.to === VISITOR && ['dodge', 'refuse'].includes(no.act) && { kind: 'heard a no', weight: next ? 5.6 : 4.8, event: no, back: onwards(events, no), own: event.id };
  }),
  // Somebody disagreed, not as a question.
  (talk, events) => {
    const { yours, lines } = tonight(talk, events), until = (event) => yours.find(({ id }) => id > event.id)?.id ?? Infinity;
    return yours.map((event) => {
      const against = lines.filter(({ id, who, to, act, asks }) => id > event.id && id < until(event) && who !== VISITOR && to === VISITOR && act === 'object' && !asks);
      return against.length && { kind: 'heard an objection', weight: 4.8 + 0.2 * against.length, event: against[0], back: onwards(events, against[0]), own: event.id };
    });
  },
  // Somebody asked, and got no answer. What was asked about the visitor's own words comes first, then the last question of the evening: they were still asking.
  (talk, events) => {
    const { open, lines } = tonight(talk, events);
    return open.map(({ question, silence }, i) => {
      const own = lines.filter(({ id }) => id < question.id).at(-1), about = own?.who === VISITOR && isAbout(question) && own.words > 1;
      return { kind: 'left a question open', weight: about ? 5.4 : i === open.length - 1 ? 4 + Math.min(1.4, 0.4 * i) : 2, event: question, back: silence, ...(about ? { own: own.id } : {}) };
    });
  },
  // The visitor asked, somebody gave them a whole answer, and it ended with a word.
  (talk, events) => {
    const { yours, lines } = tonight(talk, events);
    return yours.filter((event) => event.words <= 2 && !event.asks).map((event) => {
      const at = lines.indexOf(event), answer = lines[at - 1], asked = lines[at - 2];
      return asked?.who === VISITOR && asked.asks && answer.to === VISITOR && ['answer', 'tell'].includes(answer.act) && !answer.point?.startsWith('common/again') && answer.words >= 5 && { kind: 'took the answer', weight: 5.5, event, own: asked.id, answer: answer.id };
    });
  },
  // Somebody wanted to know what the visitor thinks, and got one word. "No" is a whole answer to "Do you play?", and is left alone.
  (talk, events) => tonight(talk, events).asked.filter(({ question, answer }) => answer && question.act === 'ask' && question.words >= 5 && answer.words <= 2 && !answer.asks && !answer.marks?.some((mark) => ['yes', 'no'].includes(mark)))
    .map(({ question, answer }) => ({ kind: 'one word back', weight: 5.45, event: answer, own: question.id, trigger: question.id })),
  // Somebody said something that is hard to say.
  (talk, events) => events.filter((event) => event.kind === 'line' && event.who !== VISITOR && event.depth === 2).map((event) => {
    const next = events.find((line) => line.who === VISITOR && line.kind === 'line' && line.at > event.at), before = events.filter((line) => line.kind === 'line' && line.id < event.id).at(-1);
    return { kind: 'was told something', weight: before?.who === VISITOR && before.asks ? 6.2 : next?.asks && next.links && next.id === events.find((line) => line.kind === 'line' && line.id > event.id).id ? 5 : 3, event, back: onwards(events, event) };
  }),
  // The visitor said something of their own, and somebody asked what came next, or nobody did.
  (talk, events) => {
    const { stories, theirs, yours } = tonight(talk, events), until = (event) => yours.find(({ id }) => id > event.id)?.id ?? Infinity;
    const asked = stories.filter((event) => theirs.some((line) => line.id > event.id && line.id < until(event) && line.to === VISITOR && isAbout(line) && line.act === 'ask')).map(({ id }) => id);
    const against = (event) => theirs.some((line) => line.id > event.id && line.id < until(event) && line.to === VISITOR && line.act === 'object');
    return stories.map((event) => (asked.includes(event.id) ? { kind: 'told something of their own', weight: 2 + event.depth / 2, event } : { kind: 'nobody asked', weight: against(event) ? 2 : 5.6, event, asked }));
  },
  // A sentence without an end.
  (talk, events) => tonight(talk, events).yours.filter(({ text = '' }) => ENDLESS.test(text)).map((event) => ({ kind: 'broke off', weight: 6.5, event })),
  // Many words, and hardly any came back.
  (talk, events) => {
    const { yours, lines, middle } = tonight(talk, events), after = (event) => lines.find(({ id }) => id > event.id);
    return yours.filter((event) => event.words >= 25 && after(event)?.words <= 4 && after(event).who !== VISITOR).map((event) => ({ kind: 'long for short', weight: (yours.length > 2 && middle >= 25 ? 5.8 : 4.4) + event.words / 100, event }));
  },
  // "Sorry" again and again. The place is the remark that had something to say besides.
  (talk, events) => {
    const { sorry } = tonight(talk, events), worth = sorry.filter(({ text, words }) => words >= 6 && !/^\s*sorry[^,.]*[.!]?\s*$/i.test(text) && text.trim().endsWith('.'));
    return sorry.length >= 3 && worth.length ? [{ kind: 'said sorry', weight: 5.9, event: worth.find(({ key }) => key) ?? worth.reduce((a, b) => (b.words > a.words ? b : a)) }] : [];
  },
];

/** The longest remark that is anybody's business: where a sheet begins when it has nothing better to begin with. */
function yourLongest(events) {
  const mine = events.filter((event) => event.who === VISITOR && event.kind === 'line' && !event.private);
  return mine.length ? [place(events, { kind: 'your longest', weight: 1, event: mine.reduce((a, b) => (b.words > a.words ? b : a)) })] : [];
}
/** The places worth another look, the most telling one first. `bank` is the bank of moments. */
export function placesOf(talk, events, bank = []) {
  const found = FINDERS.flatMap((find) => find(talk, events, bank)).filter(Boolean).map((one) => place(events, one));
  if (!found.length) found.push(...yourLongest(events));
  if (!found.length && events.some(spoken)) found.push(place(events, { kind: 'only listened', weight: 1, event: events.filter((event) => event.kind === 'opening').at(-1) ?? events.filter(spoken).at(-1) }));
  const seen = new Set();
  return freeze(found.sort((a, b) => b.weight - a.weight || a.at - b.at).filter((one) => !seen.has(one.event) && seen.add(one.event)));
}

export const turningPoint = (talk, events, bank) => placesOf(talk, events, bank)[0] ?? null;

/**
 * Where somebody had more to tell and nobody asked: `[{ point, who, turn, left, depth, whole }]`, the most first. Only that there was
 * more, and how much, never the words: they are still there on another evening for whoever asks. depth: how hard it is to say; whole: not a word of it was heard.
 */
export function unaskedOf(talk) {
  const { graph, said } = talk;
  const layersBelow = (id) => (graph.ties.get(`@more:${id}`) ?? []).filter((point) => point.id.startsWith(`${id}.more`));
  return freeze([...graph.points.values()].filter((point) => said[point.id] !== undefined).map((point) => {
    const below = layersBelow(point.id), open = below.filter((layer) => said[layer.id] === undefined && holds(layer.when, talk, layer.who));
    return freeze({ point: point.id, who: point.who, turn: said[point.id], left: open.length, depth: Math.max(0, ...open.map((layer) => layer.depth ?? 0)), whole: below.every((layer) => said[layer.id] === undefined) });
  }).filter(({ left }) => left).sort((a, b) => b.left - a.left || a.turn - b.turn));
}

/** What somebody thought when these words were said, as the author wrote it. The page marks it as written, not as known. */
export const thoughtAt = (talk, event) => talk.thoughts.find((one) => one.text && one.turn >= event.turn && one.turn <= event.turn + 2) ?? null;

// ---- the sheet ----

const MOST_LINES = 5, TRIES = 3;
/** Three to five lines: how it came to this place, and what came of it. */
function shownAt(t, { kind, event, trigger, own }) {
  const { lines: all, events } = { lines: t.events.filter((one) => one.kind === 'line'), events: t.events }, at = all.findIndex(({ id }) => id === event);
  if (kind === 'went quiet') { const last = all.findIndex(({ id }) => id === own); return [...new Set([...all.slice(last, last + 2), ...all.slice(Math.max(at, last + 2), at + 2)])]; }
  const start = own === undefined ? at - (kind === 'was told something' ? 2 : 1) : all.findIndex(({ id }) => id === own), between = all.slice(Math.max(0, start), at + 3);
  if (between.length <= MOST_LINES) return between;
  const needed = new Set([own, trigger, event]), kept = between.filter(({ id, to, who }) => needed.has(id) || who === VISITOR || to === VISITOR || id > event);
  return kept.length ? kept.slice(0, MOST_LINES) : events.slice(0, 0);
}
const lineOn = (t, event, place) => freeze({
  event: event.id, at: t.clock(event.at), who: event.who, name: event.who === VISITOR ? 'you' : t.nameOf(event.who), yours: event.who === VISITOR, here: event.id === place.event,
  text: event.private ? null : event.text,
});
/** The remarks of the visitor that come right after one that is nobody's business: whoever says more there may still be speaking of it, whatever the rules have made of the words. */
const afterPrivate = ({ yours }) => new Set(yours.filter((_, i) => yours[i - 1]?.private).map(({ id }) => id));
/** What one of them was thinking at this place, as the author of the room wrote it: about the visitor's remark, or while they spoke to the visitor or were asked by them. */
function thoughtOn(t, lines, place) {
  const near = lines.filter(({ who, to, id, private: hidden }) => !hidden && (who === VISITOR || to === VISITOR || id === place.event || place.kind === 'was told something')), by = new Map(near.map((line) => [line.text, line]));
  const one = t.talk.thoughts.find(({ text, of }) => text && by.has(of));
  return one ? freeze({ name: t.nameOf(one.who), at: t.clock(by.get(one.of).at), of: one.of, text: one.text }) : null;
}

/** Where there was more to hear, the hardest things first, and only what the visitor was there for, did not ask about, and nobody at the table has heard a word of. What is only news about a fridge stands there when there is nothing else. */
function unaskedOn(t) {
  const all = unaskedOf(t.talk).filter(({ whole, point }) => whole && !t.yours.some(({ about, asks }) => asks && about === point)).sort((a, b) => b.depth - a.depth).map(({ point, turn, left, depth }) => ({ left, depth, line: t.lines.find((event) => event.point === point && event.turn === turn) })).filter(({ line }) => line);
  return all.filter(({ depth }, i) => depth > 0 || i === 0).slice(0, 2).map(({ left, line }, i) => {
    const more = i ? `${left === 1 ? 'One more thing' : `${first(count(left))} more things`} came after this one, for whoever asked.` : `There ${left === 1 ? 'was one more thing' : `were ${count(left)} more things`} to it.`;
    return say(`${t.clock(line.at)}, ${t.nameOf(line.who)}: “${line.text}” ${more}`, [line], { left });
  });
}

/** The words a room has for what the visitor came to say: `{ "you:the-bakery/not-taking-over": "that you will not take over the bakery" }`. */
export const sayingsOf = (room) => freeze(Object.fromEntries((room.toSay ?? []).filter(({ is }) => is).map(({ heard, is }) => [`you:${heard}`, is])));
/** Where every further word on a no is pushing, on a date or at a goodbye, nobody goes back to before the no. "I'd have to think about that" is one too. */
const refusedOn = ({ talk, events, yours }) => {
  const answers = yours.filter(({ act }) => act === 'request').map((event) => events.find((line) => line.id > event.id && line.kind === 'line' && line.who !== VISITOR));
  return talk.room.no === 'ends' && (Boolean(talk.no) || events.some(({ who, to, act }) => who !== VISITOR && to === VISITOR && act === 'refuse') || answers.some((line) => line?.act === 'dodge'));
};

/** The guess at the door beside what it came to. */
const guessOn = (guess) => { const text = besideCount(guess); return text && say(text, [], { said: guess.said, ...(guess.was === null ? {} : { was: guess.was }) }); };

/** How far luck alone carries a count, as sim/crowd says it. A line is drawn for a share; for a number of words there is no end of the line. */
export const luckOn = ({ says, as, yours, next }) => freeze({ text: says, ...(as === 'percent' ? { low: next.low, middle: yours, high: next.high } : {}) });

/** What stands on every sheet, whatever happened there. `refused`: a no on a date, after which nobody asks again, not even here. */
const sheetWith = (talk, { title, day, place, before, tried, refused, ...rest }) => {
  const left = refused ? 0 : Math.max(0, TRIES - tried);
  return freeze({
    format: 'sheet/1', room: talk.room.id, title, day, seed: talk.seed, place: freeze(place), before, ask: 'What did you want to say here, and did not?',
    again: freeze({ left, why: refused ? 'The answer was no. It is not played again.' : left ? '' : 'You have been back here three times.' }), ...rest,
  });
};

/** The same moment once more: the last words before it, what the visitor said this time, and what came back. Null when nothing was said this time that can be kept. */
function secondSheet(t, { from, before, ...rest }) {
  const mine = t.yours.find(({ id }) => id >= from);
  if (!mine || mine.private) return null;
  const at = t.lines.indexOf(mine), start = t.lines.findIndex(({ id }) => id >= from), lines = [...new Set([...t.lines.slice(Math.max(0, start - 1), start), ...t.lines.slice(Math.max(start, at - 1), at + 3)])].slice(0, MOST_LINES);
  const words = twiceFor(t, { mine, from, before }), place = { event: mine.id };
  return sheetWith(t.talk, {
    ...rest, before: freeze({ lines: before.lines, at: before.place.at }), place: { kind: 'twice', moment: null, event: mine.id, back: from, at: before.place.at },
    head: freeze(words.head), lines: freeze(lines.map((line) => lineOn(t, line, place))), after: freeze(words.after), when: before.when, thought: thoughtOn(t, lines, place), unkept: 0,
    fold: freeze({ guess: freeze([]), luck: freeze([]), places: freeze([]), unasked: freeze([]) }),
  });
}

/**
 * What lies there when the visitor gets up, as data with finished sentences; the page only sets it.
 * @param {object} extras  day: "2026-12-24"; guessed: [{ count, said, was }]; luck: rows of `bandFor` (sim/crowd), or nothing; tried: how often this place has been said again; from, before: this is
 *   a second try, `from` the event it goes on from and `before` the sheet of the first time; says: see sayingsOf
 * @returns {object|null} null when the visitor said nothing, or only what is nobody's business
 */
export function sheetOf(talk, events, bank = [], { day = null, title = talk.room.title ?? '', guessed = [], luck = [], tried = 0, from = null, before = null, says = {} } = {}) {
  if (talk.fast) throw new Error('This is the result of a run. It says something about our rules and nothing about anybody.');
  const t = tonight(talk, events), refused = refusedOn(t);
  if (!t.yours.some((line) => !line.private)) return null;
  if (from !== null && before) return secondSheet(t, { from, before, title, day, tried, refused });
  const open = placesOf(talk, events, bank).filter((one) => one.at >= t.since && !t.events.find(({ id }) => id === one.event)?.private), near = afterPrivate(t), shows = (one, what) => shownAt(t, one).some(what);
  const clear = open.filter((one) => !shows(one, (line) => line.private)), best = clear.find((one) => !shows(one, ({ id }) => near.has(id))) ?? clear[0] ?? yourLongest(t.events)[0] ?? open[0], others = open.filter((one) => one !== best); // beside what is nobody's business no place is looked for
  const place = says[best.key] ? { ...best, is: says[best.key] } : best, lines = shownAt(t, place), words = wordsFor(t, place), unasked = unaskedOn(t), there = new Set([...lines.map(({ id }) => id), ...unasked.flatMap((one) => one.events)]); // what stands on the sheet already is no other place
  return sheetWith(talk, {
    title, day, tried, refused, before: null, place: { kind: place.kind, moment: place.moment ?? null, event: place.event, back: place.back, at: t.clock(place.at) },
    head: freeze(words.head), lines: freeze(lines.map((line) => lineOn(t, line, place))), after: freeze(words.after), when: words.when, thought: thoughtOn(t, lines, place), unkept: t.yours.filter((line) => line.private).length,
    fold: freeze({
      guess: freeze(guessed.map(guessOn).filter(Boolean)), luck: freeze(luck.map(luckOn)),
      places: freeze(others.filter(({ event, weight }) => weight >= 2 && !there.has(event)).slice(0, 4).sort((a, b) => a.at - b.at).map((one) => lineFor(t, one)).filter(Boolean)), unasked: freeze(unasked),
    }),
  });
}
