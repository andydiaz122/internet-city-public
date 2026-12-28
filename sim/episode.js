// One evening as it is kept: which room, which luck, what was done and said. From that it can be read, counted and played again.
// It is the only thing that says anything about the visitor, so it is told apart from a run by its format, and a run is refused.
// Kept are the steps and the words of the record (sim/play.js). The words of private remarks are not in it, nor what stood on the card.
import { hash } from './chance.js';
import { countsOf, momentsOf } from './measure.js';
import { castRoom, partsIn, SLOT_NAMES, varied } from './room.js';
import { open, replay } from './talk.js';
import { VISITOR } from './table.js';

const freeze = Object.freeze;
export const FORMAT = 'episode/1';
/** Which rules it was played by. Whoever changes what a step does counts this up; who forgets it is found out by the words, see `again`. */
export const ENGINE = '2';
/** Characters that the vault takes for one evening (src/app/me/kinds.js). */
export const LARGEST = 40_000;
/** Of these, what the sheet and the visitor's own words on it will need when the evening itself is kept first. */
const FOR_THE_SHEET = 6_000;
const DAY = /^\d{4}-\d\d-\d\d$/;
const short = (text) => hash(text).toString(36).slice(-7);
const isLine = ({ kind }) => kind === 'line' || kind === 'reaction';
const wordsIn = (text) => String(text).split(/\s+/).filter(Boolean).length;

/** Which part of its evening a talk belongs to. It is kept only where it is not simply the next one: when somebody came back to the table before the cut, one talk followed another in the same part. */
const lastPart = (room, vary) => partsIn(varied(room, vary)).length - 1;
const partOf = ({ part }, i, last) => Math.min(part ?? i, last);

/** Everything from the library that can be heard in this room, and nothing else. */
function heardIn(room, library, vary) {
  const now = varied(room, vary), parts = partsIn(now), people = [now.people, ...parts.map((part) => part.people)].flat().filter(Boolean);
  return {
    room, webs: [...new Set(parts.flatMap(({ webs = [] }) => webs))].map((id) => library.webs[id]),
    people: people.map((one) => (typeof one === 'string' ? library.lives[one] : [library.lives[one.life], library.manners?.[one.manner]])),
    common: library.common, said: library.said, moments: (now.moments ?? []).map((one) => library.moments?.find(({ id }) => id === (one.id ?? one))),
  };
}
/** What the files of a room say, as a few letters: other words, other people or other rules in them give other letters. */
export const fingerprint = (room, library, vary = []) => hash(JSON.stringify(heardIn(room, library, vary))).toString(36);

/** Every line that can be said at this table, with the names of those who sit there in it. */
function textsIn(value, into = new Set(), seen = new Set()) {
  if (typeof value === 'string') into.add(value);
  else if (value && typeof value === 'object' && !seen.has(value)) { seen.add(value); for (const one of value instanceof Map ? value.values() : Object.values(value)) textsIn(one, into, seen); }
  return into;
}
/** Lines that were heard on earlier evenings are kept as a few letters each. Which lines those were is found in the files again. */
const lettersOf = (known, texts) => [...known].filter((text) => texts.has(text)).map(short).join(' ');
function linesOf(letters, texts) {
  const wanted = new Set(letters.split(' ').filter(Boolean));
  return wanted.size ? [...texts].filter((text) => wanted.has(short(text))) : undefined;
}

/**
 * The table in the town keeps two rules that are in no file: how long it waits for the visitor, and what nobody there can say. An evening is only the same evening with them,
 * so they are kept beside it: `{ patience, unsaid }`.
 */
export function atTable(room, library, table) {
  if (!table) return { room, shelf: library };
  const points = library.common.points.filter(({ id }) => !table.unsaid.includes(id));
  return { room: { ...room, patience: table.patience }, shelf: { ...library, common: { ...library.common, points } } };
}

/** The moments a coin threw in, without a word of anybody. A pair whose second half never came says so: its `did` is null. A plain moment belongs to no pair. */
function tossedIn(talk, events, bank, room) {
  const one = ({ moment, side, pair, half, plain, measure, did, turn, remark }) => ({ moment, side, pair, half, ...(plain ? { plain } : {}), measure, did, turn, remark, room });
  const came = momentsOf(talk, events, bank).map(one), has = (a, half) => came.some((b) => b.moment === a.moment && b.pair === a.pair && b.half === half);
  const missing = came.flatMap((a) => (a.plain || has(a, 1 - a.half) ? [] : [{ ...a, side: a.side === 'trigger' ? 'control' : 'trigger', half: 1 - a.half, did: null, turn: null, remark: null }]));
  return [...came, ...missing];
}

/** A remark without what `moveOf` puts back by itself: who, the number of its words, and everything that was not the case. */
function slim({ text, ...move }) {
  const usual = { who: VISITOR, to: 'all', tone: 0, depth: 0, sure: 1, links: false, asks: move.act === 'ask', ...(text ? { words: wordsIn(text) } : {}) };
  const rest = Object.entries(move).filter(([field, value]) => value !== usual[field] && !(field === 'marks' && !value.length));
  return { ...Object.fromEntries(rest), ...(text === undefined ? {} : { text }) };
}
/** The time beside a line is there to be read, so hundredths are enough. The times of the steps are not touched: the evening is made from them again. */
const slimmed = (record) => ({
  ...record, inputs: record.inputs.map((input) => (input.move ? { ...input, move: slim(input.move) } : input)), lines: record.lines.map((line) => ({ ...line, at: Math.round(line.at * 100) / 100 })),
});
/** Forty times "the next one" in a row are one step with a number. */
const packed = (inputs) => inputs.reduce((all, input) => { const last = all.at(-1); return input.kind === 'next' && last?.kind === 'next' ? [...all.slice(0, -1), { ...last, times: (last.times ?? 1) + 1 }] : [...all, input]; }, []);
const unpacked = (inputs) => inputs.flatMap(({ times = 1, ...input }) => Array(times).fill(input));

const besideYours = (reach) => (lines) => { const mine = lines.flatMap(({ who }, i) => (who === VISITOR ? [i] : [])); return lines.filter((_, i) => mine.some((at) => Math.abs(at - i) <= reach)); };
const lines = (keep) => (part) => ({ ...part, lines: keep(part.lines) });
/** What goes when an evening is too long for the vault, one after the other. The steps give every line back as long as the room stays as it was, and the sheet keeps the
 *  places that count. Only when that is not enough the steps go as well: then the evening can be read, and not played again. */
const THINNER = [
  (part) => ({ ...part, inputs: packed(part.inputs) }), lines(besideYours(2)), lines(besideYours(1)), lines((all) => all.filter(({ who }) => who === VISITOR)), lines(() => []),
];
/** What the visitor said, out of the steps: where the lines have gone already nothing else holds their words. */
const yoursIn = (inputs) => inputs.filter(({ move }) => move).map(({ at, move: { to = 'all', text, private: hidden } }) => ({ id: null, at: Math.round(at * 100) / 100, who: VISITOR, to, ...(hidden ? { private: true } : { text }) }));
const size = (value) => JSON.stringify(value).length;
export function fitted(episode, { most = LARGEST } = {}) {
  const thin = (now, way) => (size(now) <= most ? now : { ...now, parts: now.parts.map(way) });
  const now = THINNER.reduce(thin, episode);
  if (size(now) <= most) return freeze(now);
  return freeze(THINNER.slice(1).reduce(thin, { ...episode, cut: true, parts: episode.parts.map((part) => ({ ...part, inputs: [], lines: part.lines.length ? part.lines : yoursIn(part.inputs) })) }));
}

/**
 * @param {object} o  play: from createPlay, or one for each part of the evening, and more than one for a part in which somebody came back to the table; table: see `atTable`; room, library: what it was cast from; at: when, in ms; day: on the visitor's own clock;
 *   vary, known, notes: as castRoom got them; here: the visitor already sat there when it began; first: the first play of that day; from: { episode, event } when it goes on from
 *   an earlier moment; guessed: [{ count, said, was }]; asked: was there a guess at the door?; sheet, wrote: see sim/sheet.js
 * @returns {object} episode/1, plain data and small enough for the vault
 */
export function played({ play, room, library, at, day, vary = [], known = [], notes = [], here = false, first = false, from = null, guessed = [], asked = false, sheet = null, wrote = {}, table = null }) {
  const plays = [play].flat(), { talk } = plays.at(-1);
  if (plays.some(({ talk: { fast, seed } }) => fast || String(seed).startsWith('run '))) throw new Error('This is the result of a run. It says something about our rules and nothing about anybody.');
  const events = plays.flatMap((one) => one.events), { slots, you, mode } = talk, name = you.name ? { name: you.name } : {}, card = Object.entries({ ...slots, ...name });
  const last = lastPart(room, vary), inPart = ({ talk: { room: { part } } }, i) => (part === Math.min(i, last) ? {} : { part });
  const heard = lettersOf(known, textsIn(plays.map((one) => one.talk.graph))), dots = Object.fromEntries(card.filter(([, text]) => wordsIn(text) > 1).map(([slot, text]) => [slot, wordsIn(text)]));
  return fitted({
    format: FORMAT, room: room.id, title: room.title, day, at, mode, vary: [...vary], card: card.map(([slot]) => slot), seed: plays[0].talk.seed, engine: ENGINE, content: fingerprint(room, library, vary),
    ...(heard ? { known: heard } : {}), ...(notes.length ? { notes: [...notes] } : {}), ...(here ? { here: true } : {}), ...(Object.keys(dots).length ? { dots } : {}), ...(table ? { table } : {}),
    parts: plays.map((one, i) => ({ ...slimmed(one.record()), until: one.clock, ...inPart(one, i) })), first, from, guessed, asked,
    moments: tossedIn(talk, events, library.moments ?? [], room.id), counts: countsOf(events, { mode }), over: talk.over?.why ?? null, sheet, wrote,
  }, { most: sheet ? LARGEST : LARGEST - FOR_THE_SHEET });
}

/** What the visitor said on an evening, in order; null where the words are not kept. */
export const yoursOf = ({ parts }) => parts.flatMap(({ inputs, lines }) => (inputs.length
  ? inputs.filter(({ move }) => move && move.act !== 'silence').map(({ move }) => move.text ?? null) : lines.filter(({ who }) => who === VISITOR).map(({ text }) => text ?? null)));
/**
 * An evening without these words of the visitor. That something was said stays, and so does what was counted, because the talk went the way it went. A list of words cannot know
 * everything that is nobody's business, so the visitor can say it. The sheet may still show them: whoever leaves words out makes it anew.
 */
export function withoutWords(episode, words) {
  const bare = ({ text, echo, ...rest }) => rest, has = (one) => one?.text === words;
  return freeze({ ...episode, parts: episode.parts.map((part) => ({
    ...part, inputs: part.inputs.map((input) => (has(input.move) ? { ...input, move: { words: wordsIn(words), ...bare(input.move) } } : input)),
    lines: part.lines.map((line) => (line.who === VISITOR && has(line) ? { ...bare(line), private: true } : line)),
  })) });
}
/** What comes back without its words is nobody's business, whether the list of words has found it or the visitor has left it out. */
const unkept = (event) => (event.kind === 'line' && event.who === VISITOR && event.text === undefined && !event.private ? freeze({ ...event, private: true }) : event);

/** Is this an evening that somebody has played? The result of a run is none, whatever else it holds. */
export const isEpisode = (value) => !!value && typeof value === 'object' && value.format === FORMAT && typeof value.room === 'string' && DAY.test(value.day) && Number.isFinite(value.at)
  && Array.isArray(value.parts) && value.parts.length > 0 && value.parts.every((part) => typeof part?.seed === 'string' && !part.seed.startsWith('run ') && Array.isArray(part.inputs) && Array.isArray(part.lines) && (part.part === undefined || (Number.isInteger(part.part) && part.part >= 0)));

const sameWords = (events, lines) => {
  const now = new Map(events.filter(isLine).map((event) => [event.id, event]));
  return lines.every(({ id, who, text, private: hidden }) => { const event = now.get(id); return event?.who === who && (hidden || (event.card ?? event.text) === text); });
};

/** Can this evening be played again? Only while its steps are there, the rules are the same, and the room is the same word for word. */
export const playable = (episode, library) => isEpisode(episode) && !episode.cut && episode.engine === ENGINE && Boolean(library.rooms?.[episode.room])
  && fingerprint(library.rooms[episode.room], library, episode.vary ?? []) === episode.content;

/** Whether one talk followed another in the same part of this evening: at the table in the town somebody may go, come back and sit down again. */
export function wentOn(episode, library) {
  const room = library.rooms?.[episode.room], last = room ? lastPart(room, episode.vary ?? []) : 0;
  return Boolean(room) && episode.parts.some((talk, i, all) => i > 0 && partOf(talk, i, last) === partOf(all[i - 1], i - 1, last));
}

/**
 * The evening once more, from its steps: `{ talk, events, parts: [{ opening, inputs }] }`. Of a private remark only that there was one comes back, and what stood on the
 * card is three dots. null when it would not be the same evening: the room was rewritten, the rules are others, or somebody says other words than those that were kept.
 */
export function again(episode, library) {
  if (!playable(episode, library)) return null;
  const { vary = [], mode, notes = [] } = episode, { room, shelf } = atTable(library.rooms[episode.room], library, episode.table), last = lastPart(room, vary);
  const card = Object.fromEntries(episode.card.filter((slot) => slot === 'name' || SLOT_NAMES.includes(slot)).map((slot) => [slot, Array(episode.dots?.[slot] ?? 1).fill('…').join(' ')]));
  const cast = (one, i, before, known) => castRoom(room, shelf, { seed: one.seed, part: partOf(one, i, last), before, vary, card, notes, known, mode }), parts = [], events = [];
  const known = episode.known ? linesOf(episode.known, textsIn(episode.parts.map((one, i) => open(cast(one, i)).graph))) : undefined;
  let talk;
  for (const [i, one] of episode.parts.entries()) {
    const { lines, until = Infinity } = one, inputs = unpacked(one.inputs), now = cast(one, i, talk, known), opening = episode.here && !i ? { ...now, you: { ...now.you, at: 'in', joined: 0 } } : now;
    let run;
    try { run = replay(opening, inputs); } catch { return null; } // a step that these rules do not know
    if (!sameWords(run.events, lines)) return null;
    talk = run.talk;
    events.push(...run.events.filter(({ at }) => at <= until).sort((a, b) => a.at - b.at || a.id - b.id).map(unkept)); // as they were seen: what had not begun when somebody got up is not there
    parts.push(freeze({ opening, inputs }));
  }
  return freeze({ talk, events: freeze(events), parts: freeze(parts) });
}

/** An evening that was too long to keep its steps, read from the play itself and as it may be kept: three dots where the card stood, and of a private remark only that there was one. */
export function seen(play) {
  const plays = [play].flat(), inOrder = ({ events, clock }) => events.filter(({ at }) => at <= clock).sort((a, b) => a.at - b.at || a.id - b.id);
  return freeze({ talk: plays.at(-1).talk, events: freeze(plays.flatMap(inOrder).map(({ card, text, ...event }) => (event.private || text === undefined ? event : { ...event, text: card ?? text }))) });
}
