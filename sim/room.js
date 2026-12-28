// A room file says who sits where and what is at stake. This puts the file together with the library (lives, webs,
// manners, shared words) and gives the opening that a talk needs. The same room can be opened louder, with other
// people in it, or later the same evening. A room file never holds anything of the visitor: that is a note of its own.
import { carryOf } from './talk.js';

const freeze = Object.freeze;

/** What an evening is for. The page picks its words by it; the engine only knows `be-examined`, which goes by a list. */
export const PURPOSES = freeze(['tell', 'ask', 'refuse', 'report', 'leave', 'listen', 'get-to-know', 'persuade', 'be-examined']);

/** The rooms that have been built (src/town). Whoever builds another one adds its name here. */
export const SETS = freeze(['bar', 'office', 'meeting', 'kitchen', 'bakery', 'home']);

/** `put(room, 'place.noise', 0.8)`: a copy in which one thing is different. */
export function put(object, path, value) {
  const [key, ...rest] = path.split('.');
  const inner = Array.isArray(object) ? [...object] : { ...object };
  inner[key] = rest.length ? put(object?.[key] ?? {}, rest.join('.'), value) : value;
  return inner;
}

/** What a chosen variation changes, or an answer at the desk: `loud`, `how-far:they-like-me`. */
function changesOf(room, id) {
  const [question, choice] = id.split(':');
  const one = choice === undefined ? room.vary?.find((other) => other.id === id) : room.asks?.find((other) => other.id === question)?.choices?.find((other) => other.id === choice);
  if (!one) throw new Error(`The room "${room.id}" has no variation or answer called "${id}".`);
  return Object.entries(one.set ?? {});
}

/** The room with the chosen variations and answers: `varied(room, ['loud', 'how-far:they-like-me'])`. */
export const varied = (room, ids = []) => ids.flatMap((id) => changesOf(room, id)).reduce((now, [path, value]) => put(now, path, value), room);

const merged = (a = {}, b = {}) => ({ ...a, ...b });
/** A person made for this room: who they are stands in the room, how they talk comes from a manner in the library. */
export function lifeOf(person, library) {
  if (typeof person === 'string') return library.lives[person];
  const base = library.lives[person.life] ?? library.manners?.[person.manner] ?? {};
  return freeze({ ...base, ...person, id: person.id ?? base.id, temper: merged(base.temper, person.temper), lines: merged(base.lines, person.lines), reacts: merged(base.reacts, person.reacts), touch: merged(base.touch, person.touch), ...(base.actor || person.actor ? { actor: merged(base.actor, person.actor) } : {}) });
}

/** After these ends the next part of an evening follows. Whoever has left, or was left, does not get one. */
export const goesOn = (over) => over?.why === 'time is up' || over?.why === 'nothing left';
export const partsIn = (room) => room.parts ?? [{ webs: Object.keys(room.cast ?? {}), seconds: room.place?.clock }];

/** Lines may name a few things that the visitor has put on their card for this room, and nothing else. */
const SHORT = ['job', 'town', 'company', 'wish', 'field', 'thing'];
/** These stand on the card as sentences: what one is afraid to hear, what an ad asks for, what the last one wrote down. */
const SENTENCES = ['dread', 'need1', 'need2', 'need3', 'note'];
export const SLOT_NAMES = freeze([...SHORT, ...SENTENCES]);
const ASKS = /^(?:why|what|how|when|where|who|which|do|does|did|are|is|was|were|have|has|had|can|could|will|would|should|am|don't|didn't|aren't|isn't|won't|can't)\b/i;
const tidy = (value) => String(value).replace(/[{}<>\p{C}]/gu, ' ').replace(/\s+/g, ' ').trim();
const cutTo = (most, text) => (text.length <= most ? text : text.slice(0, most + 1).replace(/\s+\S*$/, '').slice(0, most));
/** Somebody says it aloud: it begins with a capital and ends as a question or a sentence does. */
const asSaid = (text) => { const line = text.charAt(0).toUpperCase() + text.slice(1); return /[.?!…]$/.test(line) ? line : line + (ASKS.test(line) ? '?' : '.'); };
const asQuoted = (text) => text.replace(/[\s.,;:]+$/, '');
const onCard = (name, value) => { const text = cutTo(SHORT.includes(name) ? 60 : 140, tidy(value)); return text && (name === 'dread' ? asSaid(text) : asQuoted(text)); };
const slotsFrom = (card = {}) => freeze(Object.fromEntries(SLOT_NAMES.filter((name) => card?.[name]).map((name) => [name, onCard(name, card[name])]).filter(([, text]) => text)));
/** A line as it was said, from the line as it is kept: `withCard('How are things in {town}?', card)`. What is no longer on the card is three dots. */
export const withCard = (text, card) => { const slots = { ...slotsFrom(card), you: card?.name }; return text.replace(/\{([\w-]+)\}/g, (_, name) => slots[name] ?? '…'); };

/** A card without its words that still takes as long to say and asks where the words asked: `{ dread: '… … … …?' }`. */
export const blanked = (card) => freeze(Object.fromEntries(Object.entries(card).filter(([, text]) => text)
  .map(([name, text]) => [name, `${text.trim().split(/\s+/).map(() => '…').join(' ')}${text.trim().endsWith('?') ? '?' : ''}`])));

/** Somebody as they are on this evening: quieter than usual, or sooner hurt. */
const tonight = (life, temper) => (life && temper?.[life.id] ? freeze({ ...life, temper: merged(life.temper, temper[life.id]) }) : life);
/** What holds in this room from the first word, under the names that lines ask for with `when.notes`. */
export const givenIn = (room) => Object.keys(room.given ?? {}).filter((note) => room.given[note]);

/** The places of the card that a line of this room can name as it stands. What holds only when the visitor has allowed it (`given`, false in the file) names nothing yet. */
export function slotsIn(room, library) {
  const isOff = (note) => room.given?.[note] === false;
  const points = partsIn(room).flatMap(({ webs = [] }) => webs).flatMap((id) => library.webs?.[id]?.points ?? []).filter(({ when }) => ![when?.notes ?? []].flat().some(isOff));
  return new Set([...JSON.stringify(points).matchAll(/\{(\w+)\}/g)].map(([, slot]) => slot));
}

/** What the visitor came to say, as the talk names it. The words for it (`is`) stay in the file, for the sheet afterwards. */
const keysOf = (toSay) => toSay && freeze(toSay.map(({ heard }) => `you:${heard}`));
/** What somebody there needs to know: by which remarks of the visitor they learn it, and with which lines they ask for it. */
const needsOf = ({ toKnow, cast }, webs) => toKnow && freeze(toKnow.map(({ who, is, heard, asked = [] }) => {
  const web = heard[0].split('/')[0];
  return freeze({ who: cast?.[web]?.[who] ?? webs[web].cast[who].life, is, heard: freeze(heard.map((id) => `you:${id}`)), asked: freeze([...asked]) });
}));

/**
 * @param {object} room     a file in the format room/1
 * @param {object} library  `lives`, `webs`, `manners`, `said` by id, `common`, `moments`
 * @param {object} o        `seed`; `part` of the evening; `before` the talk of the part before; `vary` ids of variations; `card` what
 *   the visitor lets this room know; `notes` what earlier rooms left behind; `known` lines heard on earlier evenings; `mode`
 * @returns the opening for `createPlay` or `open`
 */
export function castRoom(room, library, { seed, part = 0, before, vary = [], card, notes = [], known, mode = 'typed', fast } = {}) {
  const now = varied(room, vary);
  const { seconds, webs = [], begins, people = now.people } = partsIn(now)[part];
  const lives = people.map((person) => tonight(lifeOf(person, library), now.temper));
  const missing = [...webs.filter((id) => !library.webs[id]), ...people.filter((person, i) => !lives[i]?.id)];
  if (missing.length) throw new Error(`The room "${room.id}" names something that is not in the library: ${missing.map((one) => one.id ?? one).join(', ')}.`);
  const { matter, wish, warmth, trust, moments, no, tense, patience, lingers, toSay, you = {}, place = {} } = now;
  return freeze({
    room: freeze({ id: now.id, part, about: place.about, role: you.role, seconds, begins, cuts: part < partsIn(now).length - 1, noise: place.noise ?? 0, matter, wish, warmth, trust, moments, no, tense, patience, lingers, toSay: keysOf(toSay), toKnow: needsOf(now, library.webs), seated: !!you.seated }),
    webs: webs.map((id) => library.webs[id]), lives, cast: now.cast, common: library.common, said: library.said, moments: library.moments, seed, mode, known, fast,
    notes: freeze([...notes, ...givenIn(now)]), slots: slotsFrom(card), you: card?.name ? { name: cutTo(40, tidy(card.name)) } : {}, ...(before ? { carry: carryOf(before) } : {}),
  });
}

/** Everything a set must know before the first word: which room, which light, who sits there, how loud it is. */
export const stageOf = (room, library, { part = 0, vary = [] } = {}) => {
  const now = varied(room, vary);
  const { people = now.people, cut } = partsIn(now)[part];
  return freeze({
    set: now.place?.set, hour: now.place?.hour ?? 19, noise: now.place?.noise ?? 0, listeners: now.place?.listeners ?? 0, cut: cut ?? null, seat: now.you?.seat ?? null,
    people: freeze(people.map((person) => { const { id, name, look } = lifeOf(person, library); return freeze({ id, name, look: look ?? null }); })),
  });
};
