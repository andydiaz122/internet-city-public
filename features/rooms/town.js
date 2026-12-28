// What the town does with an evening at the round table, and with every talk by appointment: when the visitor gets up, or everything has been said, their sheet lies there. One line at the
// lower edge says so, one key opens it; nothing jumps into the picture. What they said stays in their vault, and from the sheet they can go back to a moment of it.
import { library } from '../../sim/content/library.js';
import { VISITOR } from '../../sim/table.js';
import { askedAbout } from './evenings.js';
import { asPlayed, leadsBack } from './keeping.js';
import { hasLuck, luckIn } from './sheet/luck.js';
import { countGone, roomAsked } from './mirroring.js';
import { heardOn } from './nights.js';
import { create as createPages } from './page.js';
import { createDoor } from './sheet/door.js';
import { backTo, eveningOf, eveningsOf, firstTime } from './sheet/keep.js';
import { openSheet } from './sheet/page.js';

const NEAR = 2; // metres from where it lies within which the line speaks of it: a little further stand the door and the other tables
const TONIGHT = 'Your sheet from tonight', TALK = 'Your sheet from this talk'; // the round table has evenings, and an interview may be in the morning
/** With these variations of their room the people at the table ask about the day of the real talk: once it is over, and while it is still to come. */
const ASKS = { after: 'something-was-on', ahead: 'something-ahead' };

export async function create(city) {
  const pages = createPages(city); // what lies before you, the talk as text, the evenings and the mirror: the same pages as at /rooms, on the desk at home
  const { me, uses } = city, { nights } = pages.shared, told = new WeakMap(), cards = new Map(); // told: the evenings of this visit by their first play, what each is called in the vault and how much of it lies there; cards: what stood on the visitor's card, which no evening keeps
  let lying = null, number = 0, listed = false, tonight = ''; // lying: the sheet that nobody has read yet, { id, at, title }; tonight: one sentence about which evening this is
  const evenings = () => eveningsOf(me), find = (id) => evenings().find((one) => one.id === id);
  /** The line on the desk at home stands there as soon as there is a sheet to read. */
  function list() {
    if (listed || !evenings().length) return;
    listed = true;
    city.home?.({ order: 30, get text() { return evenings().length ? 'Your last sheet' : 'No sheet'; }, get note() { return evenings()[0]?.value.title ?? 'they lie here after an evening'; }, run: () => { if (evenings().length) read(evenings()[0].id); } });
  }
  me.load('episode').then(list, () => {}); // without a vault what was said tonight stays in this page
  const door = createDoor({ roomOf: (play) => library.rooms[play.talk.room.id], listening: () => city.listening(), touch: () => Boolean(city.ui.touch), evenings: () => evenings().filter(({ value }) => !value.from).length });
  /** One question beside the free chair, before the first word of an evening, or else which evening this is. An evening that has begun asks nothing. */
  uses.asks = (play) => (told.has(play) || lying ? null : door.asks(play) ?? (tonight ? { line: tonight } : null));

  uses.hears = pages.shared.hears;

  /** Which evening it is and what the visitor has heard before; the room as the open question of the mirror wants it; and the day that is near, if there is one that they may ask about. */
  uses.casts = (room) => {
    const { vary, notes, known, line } = nights.tonight(room), near = pages.shared.near(), day = near && room.vary?.some(({ id }) => id === ASKS[near.when]) ? near : null;
    const called = day && pages.shared.library().rooms[day.room]?.called;
    tonight = line;
    return { room: roomAsked(room, me.all('question')), vary: day ? [...vary, ASKS[day.when]] : vary, notes, known, card: called ? { thing: called } : undefined, day };
  };
  /** What came of their question goes to the evening that was played for that day, also when tonight leaves nothing to keep. */
  function answers(day, events) {
    const came = day && askedAbout(events, day.when), was = came && find(day.id)?.value.wrote;
    if (!was || (was.asked?.[day.when] && (came.heard === undefined || came.heard === was.heard))) return;
    try { pages.shared.write(day.id, { asked: { ...was.asked, [day.when]: true }, ...(came.heard === undefined ? {} : { heard: came.heard }) }); } catch (error) { console.warn(`What was heard was not kept: ${error.message}`); }
  }
  /** Writes an evening down. @returns {boolean} whether it lies in the vault */
  function keeps({ id, at }, talks, { room, library: from = library, vary, notes, card, mark, table = null, care = false, guessed = null, asked = false }) {
    const [first] = talks, wrote = { ...(care ? { care } : {}), ...find(id)?.value.wrote }, shelf = { ...from, rooms: { ...from.rooms, [room.id]: room } };
    const guess = mark ? {} : guessed ? { guessed, asked } : door.of(first.play); // on the page before the talk, or beside the free chair
    const value = eveningOf({ play: talks.map((one) => one.play), opening: first.opening, vary, table, room, notes, library: shelf, from: mark, at, id, evenings: evenings(), wrote, ...guess });
    if (!value) return false;
    if (card) cards.set(id, card);
    try { me.put('episode', value, { source: 'practice', id, at }); return true; } catch (error) { console.warn(`This evening was not kept: ${error.message}`); return false; }
  }
  /** A part is over, the visitor has got up, or has gone: the evening is written down as far as it is. Its sheet lies there once it does not go on at once, and only when the visitor has said something since they last found one.
   *  A talk that came after others belongs to their evening, and what was only heard is remembered as well. */
  uses.finished = ({ play, opening, earlier = [], day = null, follows = false, ...cast }) => {
    const talks = [...earlier, { play, opening }], [first] = talks, events = talks.flatMap((one) => one.play.events), now = Date.now();
    const said = events.filter(({ who, kind }) => who === VISITOR && kind === 'line').length, old = told.get(first.play) ?? { id: `evening-${now.toString(36)}-${number++}`, at: now, said: 0, talks: 0, laid: 0, kept: false };
    const kept = said > 0 && (said !== old.said || talks.length !== old.talks) ? keeps(old, talks, cast) : old.kept, lies = kept && !follows && said !== old.laid;
    told.set(first.play, { ...old, said, talks: talks.length, kept, laid: lies ? said : old.laid });
    if (!cast.mark) { nights.keep(cast.room, heardOn({ at: old.at, room: cast.room, vary: cast.vary, talks })); answers(day, events); }
    if (!lies) return;
    lying = { id: old.id, at: city.walker.position.clone(), title: cast.table ? TONIGHT : TALK };
    list();
  };

  /** Back to the table and to the moment before this event. */
  async function sayFrom(id, { event }) {
    const entry = find(id), mark = entry && firstTime(entry.value, id, event), first = mark && find(mark.episode), as = first && asPlayed(first.value, pages.shared.library()), card = mark && cards.get(mark.episode), to = first && backTo(first.value, mark.event, as, card);
    if (!to) return false;
    city.ui.card(null);
    const { room, vary = [], notes = [], wrote } = first.value;
    const there = await uses.again({ ...to, mark, cast: { room: as.rooms[room], library: as, vary, notes, card, care: Boolean(wrote?.care) } });
    if (there) city.ui.open?.('talk'); // whoever wants to say it now finds the field open
    return there;
  }
  function read(id) {
    const entry = find(id);
    if (lying?.id === id) lying = null;
    if (!entry) return;
    const first = find(firstTime(entry.value, id).episode)?.value, all = pages.shared.library(); // a second try goes back into the first evening as well
    openSheet(city, { episode: entry.value, id, sayFrom: first && leadsBack(first, all) ? (place) => sayFrom(id, place) : null, barred: 'The room has been rewritten since. There is no way back into this evening.', luck: hasLuck(entry.value, all) && leadsBack(entry.value, all) ? () => luckIn(entry.value, all) : null, gone: (taken) => { for (const one of taken) { countGone(me, one); nights.forget(one.room, one.at); } } });
  }

  const paper = { kind: 'sign', about: () => ({ verb: 'Read', title: lying?.title ?? TALK }), use: () => read(lying?.id) };
  uses.lies = () => (lying && find(lying.id) && city.walker.position.distanceTo(lying.at) < NEAR ? paper : null);
  /** How many rooms come before this one, where a room says what follows it (`after`): first the call, then the team, then the pay. */
  function stepsBefore(id, all, seen = new Set()) { const one = Object.values(all.rooms).find((room) => room.after?.room === id); return one && !seen.has(one.id) ? 1 + stepsBefore(one.id, all, seen.add(one.id)) : 0; }
  /** The talks that can be had in this house without a word at the desk. The one that the visitor has been to least comes first, and nothing before what it follows. */
  uses.talks = (house) => {
    const all = pages.shared.library(), been = ({ id }) => evenings().filter(({ value }) => value.room === id).length;
    return Object.values(all.rooms).filter((room) => uses.holds?.(room, all) === house).map((room) => [been(room), stepsBefore(room.id, all), room]).sort(([a, before], [b, after]) => a - b || before - after).map(([, , { id, title }]) => ({ id, title }));
  };
  uses.meets = (id) => pages.shared.meets(id);
  return { get lying() { return lying?.id ?? null; }, read, evenings, door, pages, update: pages.update };
}
