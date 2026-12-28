// The card: the few words of the visitor that a room may use, and nothing else of them. What was guessed is marked until somebody has said that it is so.
import { slotsOf } from './shelf.js';

const MOST = 6;
const LABELS = Object.freeze({
  name: 'What they call you', job: 'Your work', town: 'Where you live', company: 'The company', wish: 'What you want there', field: 'Your field', thing: 'What it is about',
  dread: 'What you are afraid to hear', need1: 'What the ad asks for', need2: 'What it asks for next', need3: 'What it asks for besides', note: 'What the last one wrote down',
});
const text = (value) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 140);

/** Read out of a sentence is a guess; typed as the answer to a question is said. */
const fromWish = (wish, slot) => (wish?.asked?.some(({ id }) => id === slot || id === `card-${slot}`) ? ['said', ''] : ['guessed', 'read out of what you wrote']);

/**
 * @param {object} o  room, library; answers: what the visitor has typed into the questions of the desk, by the place on the card; wish: see wish/1, its `card` was read out of their sentence;
 *   known: what the vault could say, `{ job: { value, because } }`
 * @returns {{slot:string, label:string, value:string, from:'said'|'guessed', because:string, on:boolean}[]} only what the lines of this room can say at all, at most six
 */
export function cardFor({ room, library, answers = {}, wish = null, known = {} }) {
  const one = (slot, value, from, because) => (text(value) ? Object.freeze({ slot, label: LABELS[slot] ?? slot, value: text(value), from, because, on: true }) : null);
  return Object.freeze(slotsOf(room, library).map((slot) => one(slot, answers[slot], 'said', '')
    ?? one(slot, wish?.card?.[slot], ...fromWish(wish, slot))
    ?? one(slot, known[slot]?.value, 'guessed', known[slot]?.because ?? '')).filter(Boolean).slice(0, MOST));
}
const change = (card, slot, fields) => Object.freeze(card.map((one) => (one.slot === slot ? Object.freeze({ ...one, ...fields }) : one)));
/** What somebody has corrected is said, no longer guessed. An empty line takes it off the card. */
export const corrected = (card, slot, value) => change(card, slot, text(value) ? { value: text(value), from: 'said', because: '', on: true } : { on: false });
export const leftOut = (card, slot, out = true) => change(card, slot, { on: !out });
export const agreed = (card, slot) => change(card, slot, { from: 'said', because: '' });
/** As the engine takes it. */
export const onCard = (card) => Object.freeze(Object.fromEntries(card.filter(({ on }) => on).map(({ slot, value }) => [slot, value])));

/** One line about what the room does not get. It has to be true for this card and not in general. */
export function notOnIt(card, { said = '' } = {}) {
  const on = new Set(card.filter((one) => one.on).map(({ slot }) => slot));
  const list = [said && 'the sentence you wrote', !on.has('name') && 'your name', !on.size ? 'anything else about you' : 'anything else the city knows about you'].filter(Boolean);
  return `Not on it: ${list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]}.`;
}
