// What the words on the desk do: looking for a room, the few answers, the card, and the way through the door.
import * as page from './deskPage.js';
import { agreed, corrected, leftOut } from './card.js';
import { quiet } from './keeping.js';
import { roomAsked } from './mirroring.js';
import { nightOf } from './nights.js';
import { answerIn, answerWith, findRooms, gateOf, makeWish, noneFor, openingOf, questionsFor, wishOf } from './others.js';
import { EMPTY, answered, answersSafe, begins, chosen, forWritten, heard } from './planning.js';
import { WRITTEN, isWritten } from './shelf.js';
import { ADDRESS as TALK } from './talkPage.js';

const HOME = 'internet://home/';
/** What was written here last lies in the vault once, not every time. */
export const WISH = 'desk';

export function createDesk(shared) {
  const { me, go, going, library, evenings, nights, toss, city, voice } = shared, s = { plan: EMPTY, draft: '' };
  const plan = (next) => { s.plan = next; shared.redraw(); };
  const lastWish = () => me.all('wish').find(({ id }) => id === WISH)?.value ?? null;
  /** What the vault could put on the card. Only what the visitor has said to the city about themselves, and always as a guess. */
  const known = () => { const name = me.one('name'); return name ? { name: { value: name, because: 'the city calls you that' } } : {}; };
  const ofRoom = (room) => evenings().filter(({ value }) => value.room === room);
  const about = (room) => ({ library: library(), questionsFor, evenings: evenings().filter(({ value }) => !value.from).length, been: ofRoom(room).length, night: nights.tonight(library().rooms[room]).night, known: known(), care: me.all('note').find(({ id }) => id === `${WRITTEN}${room}`)?.value.care === true, toss });
  const desk = () => ({ wishOf, makeWish, gateOf, findRooms, answerIn, answerWith, openingOf, library: library() });

  /** What was chosen, as a talk takes it. Whoever wants an evening once more finds people who remember nothing of it. */
  function ready(plan) {
    const chose = begins(plan, desk()), room = library().rooms[chose.room], tonight = nights.tonight(room), isNext = nightOf(room, chose.vary) === tonight.night;
    if (chose.wish) me.put('wish', chose.wish, { source: 'you', id: WISH });
    return { chose: { ...chose, notes: isNext ? tonight.notes : [] }, known: tonight.known };
  }
  /** The same talk in the town: somebody sits there, and the visitor is taken to them. story: what they read in the dark before it begins. @returns {Promise<boolean>} */
  function goes(plan, story) {
    const { chose: { room, wish, part, ...chose }, known } = ready(plan), all = library(), written = all.rooms[room];
    return city.uses.plays({ ...chose, known, story, library: all, room: chose.care ? quiet(written) : roomAsked(written, me.all('question')) });
  }
  /** Can what is chosen be played in the town? Not on the pages at /rooms, where there is none. */
  const isHeld = (plan) => plan.step === 'door' && Boolean(city.uses?.holds?.(library().rooms[plan.room], library(), begins(plan, desk()).vary));

  const act = {
    draft(text) { s.draft = text; }, ask(text) { const words = (text ?? s.draft).trim(); if (words) plan(heard(EMPTY, words, desk())); }, askIt: () => act.ask(), safe: (answer) => plan(answersSafe(s.plan, answer, desk())),
    again() { s.draft = s.plan.said; plan(EMPTY); }, last() { const wish = lastWish(); if (wish) { s.draft = wish.said; act.ask(wish.said); } }, forgetLast() { me.remove('wish', WISH); shared.redraw(); },
    choose: (room) => { const found = s.plan.found?.find((one) => one.room === room); plan(chosen(s.plan, room, about(room), found?.part ?? 0)); },
    answer: (id, answer) => plan(answered(s.plan, id, answer, { library: library(), known: known() })),
    openCard: (slot) => plan({ ...s.plan, open: slot, touched: null }), correct: (slot, text) => plan({ ...s.plan, open: null, touched: slot, card: corrected(s.plan.card, slot, text) }),
    leaveOut: (slot, out = true) => plan({ ...s.plan, card: leftOut(s.plan.card, slot, out) }), agree: (slot) => plan({ ...s.plan, touched: slot, card: agreed(s.plan.card, slot) }),
    different: (id) => plan({ ...s.plan, different: id }), guess(text) { s.plan = { ...s.plan, guessed: text }; },
    begin() {
      const { chose, known } = ready(s.plan);
      shared.letGo();
      going.begin(chose, known);
      s.plan = EMPTY; s.draft = '';
      go(TALK);
    },
    there() { const { plan: chose } = s; s.plan = EMPTY; s.draft = ''; return goes(chose); },
    back: () => go(TALK), write() { shared.writeFor?.(s.plan.said || s.draft); go(`${HOME}rooms/new`); },
    evenings: () => go(`${HOME}evenings`), mirror: () => go(`${HOME}mirror`), voice: () => go(`${HOME}voice`),
    outside: (url) => city.travel.outside(url), town: () => { location.assign('/town'); },
  };
  /** Into a room from the page where rooms are written; `wish`: what it was written for. */
  shared.chooseRoom = (room, wish = null) => { s.plan = wish ? forWritten(wish, room, desk()) : EMPTY; act.choose(room); };
  /** Straight into a room of the town, without the desk: nothing is asked, and nothing about the visitor goes in. What they would have read at the desk stands in the dark. */
  shared.meets = (room) => goes({ ...chosen(EMPTY, room, about(room)), card: [], guess: null, asked: false }, library().rooms[room].about);
  const seen = () => ({
    ...s, held: isHeld(s.plan), library: library(), evenings: evenings().length, alone: city.alone === true, last: s.plan.step === 'ask' ? lastWish()?.said ?? '' : '',
    going: going.talking && going.talking.phase !== 'over' ? library().rooms[going.plan.room]?.title : null, none: s.plan.step === 'found' && !s.plan.found.length ? noneFor(s.plan.wish) : '', listens: voice.state === 'ready', written: Object.keys(library().rooms).filter((room) => isWritten(me.all('note'), room)),
  });
  return {
    address: page.ADDRESS, title: () => page.titleOf(seen()), act, state: s,
    draw: (k) => page.drawDesk(k, { ...seen(), dayAfter: s.plan.step === 'ask' && shared.dayAfter?.(k) }, act),
    /** The same question on the visitor's own desk in the town, with its field. */
    onDesk: (k) => k.field({ label: 'What lies before you?', hint: 'Enter looks for a room.', value: s.draft, most: 1200, onInput: act.draft, onEnter: (text) => { act.ask(text); if (text.trim()) go(page.ADDRESS); } }),
  };
}
