// What somebody chooses between "What lies before you?" and the first sentence of a person: which room, at most three answers, one guess. Everything may be left out.
// Pure: every step gives back a new plan, and `begins` turns the last one into what a talk needs.
import { guessTonight } from '../../sim/guess.js';
import { cardFor, onCard } from './card.js';

const freeze = Object.freeze;
export const EMPTY = freeze({ step: 'ask', said: '', wish: null, gate: null, found: null, room: null, part: 0, questions: freeze([]), answers: freeze({}), again: false, different: null, card: freeze([]), guess: null, asked: false, guessed: '', care: false, open: null, touched: null });

/** Whether this is played at all, and if it is, where. Only two of the five answers of the gate open a room; everything else shuts it, also an answer that nobody knows yet. */
export const isOpen = (gate) => gate?.goes === 'play' || gate?.goes === 'care';
const LISTENS = new Set(['tell', 'report']); // rooms in which somebody listens or takes it down: about something that hurt no other one is offered, whoever finds it
function looked(said, wish, { gateOf, findRooms, library }) {
  const gate = gateOf(wish), fits = ({ room }) => library.rooms[room] && (gate.goes === 'play' || LISTENS.has(library.rooms[room].purpose));
  return freeze({ ...EMPTY, step: 'found', said, wish, gate, found: isOpen(gate) ? freeze([...findRooms(wish, library)].filter(fits)) : freeze([]) });
}
/** @param {{wishOf, gateOf, findRooms, library}} o  of sim/desk/ */
export function heard(plan, said, o) {
  const words = String(said).trim();
  return words ? looked(words, o.wishOf(words), o) : EMPTY;
}
/** "Are you safe now?" was asked, and this is the answer. */
export const answersSafe = (plan, answer, o) => looked(plan.said, o.answerIn(plan.wish, 'safe', answer), o);

const HARDER = new Set(['rather-not', 'known-from']); // questions that choose among the evenings this room can have. Whoever knows the room chooses that themselves

/** @param {{questionsFor, library, evenings:number, been:number, night?:string|null, known:object, toss:()=>number, mode?:string}} o  evenings: how many there have been; been: how many of them in this room; night: which evening of this room comes next, the variation for it; known: what the vault could put on the card; care: this room was written for something that hurt */
export function chosen(plan, id, { questionsFor, library, evenings = 0, been = 0, night = null, known = {}, care: always = false, toss = Math.random, mode = 'typed' }, part = 0) {
  const room = library.rooms[id], wish = plan.wish ?? null, again = (been > 0 || Boolean(night)) && (room.vary ?? []).length > 0, care = always || (plan.gate?.goes === 'care' && Boolean(plan.found?.some((one) => one.room === id)));
  return freeze({
    ...plan, step: 'door', room: id, part, answers: freeze({}), again, different: night, open: null, touched: null, guessed: '',
    questions: freeze([...questionsFor(wish ?? { said: '', card: {}, asked: [] }, room, library)].filter((one) => !again || !HARDER.has(one.id)).slice(0, 3)),
    card: cardFor({ room, library, wish, known }), care, ...(care ? { guess: null, asked: false } : guessTonight(room, { evenings, toss, mode })), // nobody is asked for a number about something that hurt
  });
}

/** An answer to one of the questions; an empty one takes it back. What goes onto the card is there at once. */
export function answered(plan, id, answer, { library, known = {} }) {
  const answers = freeze({ ...plan.answers, [id]: answer }), question = plan.questions.find((one) => one.id === id);
  if (!question?.card) return freeze({ ...plan, answers });
  const typed = Object.fromEntries(plan.questions.filter(({ card }) => card).map((one) => [one.card, answers[one.id]]));
  const was = new Map(plan.card.map((one) => [one.slot, one])), fresh = cardFor({ room: library.rooms[plan.room], library, answers: typed, wish: plan.wish, known });
  return freeze({ ...plan, answers, card: freeze(fresh.map((one) => (one.slot === question.card ? one : was.get(one.slot) ?? one))) });
}

/** One more of several answers, or one less. Whoever has chosen as many as there may be takes one away first. */
export const toggled = (list, id, most) => freeze(list.includes(id) ? list.filter((one) => one !== id) : list.length < most ? [...list, id] : list);

/** The wish with everything in it that was answered before a room is written. What the assistant has to know goes to where the brief looks for it.
 *  @param {{answerWith, changeWish}} o  of sim/desk/ */
export function wishWith(wish, questions, answers, { answerWith, changeWish }) {
  const full = questions.filter(({ id }) => answers[id]?.length).reduce((so, question) => answerWith(so, question, answers[question.id]), wish);
  return answers.wants ? changeWish(full, { wants: answers.wants }) : full;
}

/** A room that was written for this wish: it is entered as if the desk had found it, so that what the gate has said holds there too. */
export const forWritten = (wish, room, { gateOf }) => freeze({ ...EMPTY, said: wish.said, wish, gate: gateOf(wish), found: freeze([freeze({ room, part: 0 })]) });

/** What a talk needs to begin, and what is kept of the choice. What the answers change in the room says the desk itself.
 *  @param {{makeWish, answerWith, openingOf, library}} o  of sim/desk/ */
export function begins(plan, { makeWish, answerWith, openingOf, library }) {
  const card = onCard(plan.card), number = Number.parseInt(plan.guessed, 10);
  const wish = plan.questions.reduce((so, question) => answerWith(so, question, plan.answers[question.id] || null), makeWish({ ...plan.wish, room: plan.room, card }));
  return freeze({
    room: plan.room, part: plan.part, vary: freeze([...new Set([...openingOf(wish, library.rooms[plan.room]).vary, plan.different].filter(Boolean))]), card, asked: plan.asked, care: plan.care,
    guessed: freeze(plan.guess && Number.isFinite(number) && number >= 0 ? [freeze({ count: plan.guess.count, said: number, was: null })] : []),
    wish: plan.wish && wish,
  });
}
