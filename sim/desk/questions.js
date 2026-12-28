// At most three questions more, one at a time, and only where the answer changes the room. What an answer is worth is worked
// out from the files: how likely each answer is, times the share of the lines that would be different then
// (docs/research/20_deep_simulation/what-a-situation-is-made-of.md). Every question can be left out, and then the room is as it stands.
//
// Nothing here asks where somebody comes from, how old they are, what they believe or how their health is.
import { partsIn, slotsIn } from '../room.js';
import { HABITS, HABITS_AT_MOST } from './habits.js';
import { OCCASIONS, occasionOf } from './occasions.js';
import { asSentence } from './words.js';
import { answerTo, answered, change, readingOf } from './wish.js';

const freeze = Object.freeze;
export const QUESTIONS_AT_MOST = 3;
/** What changes less than this is not worth a question. */
const WORTH_ASKING = 0.15;
/** One line of the room holds the sentence somebody dreads, and it is the one they came for; the name of a firm is colour. [J] */
const CARD_WORTH = freeze({ dread: 0.6, company: 0.3, job: 0.3, field: 0.25, thing: 0.25, wish: 0.25, town: 0.16, need1: 0.4, need2: 0, need3: 0, note: 0 });
const CARD_ASKS = freeze({ dread: 'Which sentence would you not like to hear? Write it as they would say it.', company: 'What is the firm called?', job: 'What is the job called?', field: 'What kind of work is it?', thing: 'What is it about, in one or two words?', wish: 'What would you like, in a few words?', town: 'In which town is it?', need1: 'Do you have the ad? You can paste it here.' });

const list = (value) => (value === undefined ? [] : Array.isArray(value) ? value : [value]);
const websOf = (room, library) => [...new Set(partsIn(room).flatMap(({ webs = [] }) => webs))].map((id) => library.webs?.[id]).filter(Boolean);
const FEELS = /^(?:warmth|trust|strain|interest)$/;

/** Which share of the lines can be different when this one thing in the room is. */
function shareOf(path, value, room, points) {
  if (!points.length) return 0;
  const [what, who] = path.split('.');
  const share = (test) => points.filter(test).length / points.length;
  if (what === 'given') return share(({ when }) => [...list(when?.notes), ...list(when?.without)].includes(who));
  if (what === 'matter' || what === 'wish') return share(({ when }) => when?.rung || when?.wish);
  if (what === 'people') return Math.max(0, (room.people.length - list(value).length) / room.people.length);
  if (['cast', 'parts'].includes(what)) return 0.6;
  // How somebody is on this evening colours everything they say, and decides some of it.
  if (what === 'temper') return 0.25 + share(({ more, when }) => more || when);
  if (['warmth', 'trust'].includes(what)) return 0.1 + share(({ more, when }) => [...Object.keys(more ?? {}), ...Object.keys(when ?? {})].some((key) => FEELS.test(key)));
  if (what === 'no') return 0.1;
  return 0.12;
}
const changeOf = (set, room, points) => Math.min(1, Object.entries(set ?? {}).reduce((sum, [path, value]) => sum + shareOf(path, value, room, points), 0));

const LATELY = freeze([freeze({ id: 'never', says: 'No, never' }), freeze({ id: 'long-ago', says: 'Yes, a year ago or longer' }), freeze({ id: 'lately', says: 'Yes, in the last months' })]);
const question = (id, ask, gain, more) => freeze({ id, ask, gain: Math.round(100 * gain) / 100, choices: null, card: null, most: 1, ...more });

/** Questions the room brings itself: its own, and which of its evenings somebody would rather not have. */
function ofRoom(wish, room, library) {
  const webs = websOf(room, library);
  const points = webs.flatMap(({ points: all = [] }) => all);
  const slots = slotsIn(room, library);
  const own = (room.asks ?? []).map((one) => (one.card
    ? !wish.card?.[one.card] && question(one.id, one.ask, CARD_WORTH[one.card] ?? 0.2, { card: one.card })
    : question(one.id, one.ask, (one.choices ?? []).reduce((sum, { set }) => sum + changeOf(set, room, points), 0) / Math.max(1, one.choices?.length ?? 0), { choices: freeze((one.choices ?? []).map(({ id, says }) => freeze({ id, says }))) })));
  const asked = new Set((room.asks ?? []).map(({ card }) => card));
  const forCard = Object.keys(CARD_ASKS).filter((slot) => slots.has(slot) && !wish.card?.[slot] && !asked.has(slot)).map((slot) => question(`card-${slot}`, CARD_ASKS[slot], CARD_WORTH[slot], { card: slot }));
  const unwanted = (room.vary ?? []).filter((one) => one.unwanted);
  const worth = unwanted.reduce((sum, { set }) => sum + changeOf(set, room, points), 0) / Math.max(1, unwanted.length);
  const worst = unwanted.length > 1 && question('rather-not', 'Which of these would you rather not have? You can play exactly that one.', worth, { choices: freeze(unwanted.map(({ id, title }) => freeze({ id, says: title }))) });
  // Whoever has been there lately knows the plain evening and gets the harder one; so this is asked only where there is one. [J]
  const known = unwanted.length > 0 && question('known-from', 'Have you been in a situation like this before? When was the last time?', (worth * 2) / 3, { choices: LATELY });
  return [...own, ...forCard, worst, known].filter(Boolean);
}

/** Without a room the answers go into the text for an assistant: who it is, how they are, what is to be done there. */
function forBrief(wish) {
  const { who, wants, kind } = readingOf(wish);
  const asList = (pairs) => freeze(pairs.map(([id, says]) => freeze({ id, says })));
  const opposite = who[0] ?? (kind && occasionOf(kind.value).opposite);
  return [
    question('habits', 'When it gets difficult, what does the other one do? Choose up to five.', 0.6, { choices: asList(HABITS.map(({ id, says }) => [id, says])), most: HABITS_AT_MOST }),
    !kind?.sure && question('occasion', 'Which of these is it most like?', 0.9, { choices: asList(OCCASIONS.map(({ id, is }) => [id, asSentence(is).replace(/\.$/, '')])) }),
    !(wants?.sure || wish.wants) && question('wants', 'What do you want to be able to do there?', 0.8, { choices: asList([['tell', 'Say something'], ['ask', 'Ask for something'], ['refuse', 'Say no'], ['report', 'Report something'], ['leave', 'Leave'], ['listen', 'Listen'], ['get-to-know', 'Get to know somebody'], ['persuade', 'Explain and convince'], ['be-examined', 'Answer questions']]) }),
    !opposite && question('who', 'Who sits opposite you? A role is enough: a boss, a sister, somebody at a counter.', 0.7), !wish.card?.dread && question('dread', CARD_ASKS.dread, 0.5, { card: 'dread' }),
  ].filter(Boolean);
}

/**
 * The questions that are worth asking now, the one that changes most first. Ask one, put the answer into the wish
 * (`answered`, or `change` for the card), and ask again: what has been answered or left out does not come back.
 * @param {object} wish       wish/1
 * @param {object|null} room  the room somebody has chosen; null when one is to be written
 * @param {object} library    the shelves of the town
 * @returns {{ id, ask, gain, choices: { id, says }[]|null, card: string|null, most: number }[]}  at most three in all, those
 *   that were asked before included. `choices: null` asks for a few words; `card` says on which place of the card they go
 */
export function questionsFor(wish, room, library) {
  const left = QUESTIONS_AT_MOST - (wish.asked ?? []).filter(({ id }) => id !== 'safe').length;
  const open = (room ? ofRoom(wish, room, library) : forBrief(wish)).filter(({ id, gain }) => gain >= WORTH_ASKING && !(wish.asked ?? []).some((one) => one.id === id));
  return freeze([...open].sort((a, b) => b.gain - a.gain).slice(0, Math.max(0, left)));
}

/** The wish with the answer in it; `value` null when somebody left the question out. What belongs on the card stands only there. */
export const answerWith = (wish, { id, card }, value = null) => (card && value ? answered(change(wish, { card: { [card]: value } }), id, null) : answered(wish, id, value));

/** What the answers mean for the room: `castRoom(room, library, { ...openingOf(wish, room), seed, … })`. */
export function openingOf(wish, room) {
  const answers = (room.asks ?? []).filter(({ choices }) => choices).map(({ id, choices }) => [id, choices.find((one) => one.id === answerTo(wish, id))?.id]).filter(([, choice]) => choice).map(([id, choice]) => `${id}:${choice}`);
  const unwanted = (room.vary ?? []).filter((one) => one.unwanted);
  const worst = unwanted.find(({ id }) => id === answerTo(wish, 'rather-not')) ?? (answerTo(wish, 'known-from') === 'lately' ? unwanted[0] : undefined);
  return freeze({ vary: freeze([...answers, ...(worst ? [worst.id] : [])]), card: wish.card });
}
