// The rooms that can be entered: those of the town, and those an assistant has written for this visitor. What a page says about one is counted from its files, never promised.
import { castRoom, partsIn, SLOT_NAMES } from '../../sim/room.js';
import { open, step, waitsFor } from '../../sim/talk.js';

/** Under this name a written room lies among the notes of this part in the vault. */
export const WRITTEN = 'rooms/written/';
/** The own ones stand behind those of the town, and none of them takes the place of one that is there. */
const behind = (there, own) => ({ ...there, ...Object.fromEntries(own.filter(({ id }) => !there[id]).map((one) => [one.id, one])) });
export const isWritten = (notes, room) => notes.some(({ id }) => id === `${WRITTEN}${room}`);

/** The library with the rooms from the visitor's vault in it. The town's own come first: nothing written elsewhere takes the place of one of them.
 *  @param {{id:string, value:object}[]} notes */
export function shelfOf(town, notes = []) {
  const own = notes.filter(({ id, value }) => id.startsWith(WRITTEN) && value?.room?.id);
  if (!own.length) return town;
  return Object.freeze({
    ...town,
    rooms: behind(town.rooms, own.map(({ value }) => value.room)),
    webs: behind(town.webs, own.flatMap(({ value }) => value.webs ?? [])),
    lives: behind(town.lives, own.flatMap(({ value }) => value.lives ?? [])),
  });
}

const lengths = new WeakMap();
const SEEDS = ['a', 'b', 'c'];
/** How many minutes it takes: what the file says, else how long the people there talk by themselves. Whoever joins in makes it about twice as long. */
export function minutesOf(room, library) {
  if (lengths.has(room)) return lengths.get(room);
  const seconds = partsIn(room).reduce((sum, _, part) => sum + (partsIn(room)[part].seconds ?? median(SEEDS.map((seed) => alone(room, library, part, seed)))), 0);
  const minutes = Math.max(1, Math.round(seconds / 60));
  lengths.set(room, minutes);
  return minutes;
}
const median = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
const TWICE = 2, STEPS = 2000;
function alone(room, library, part, seed) {
  let talk = open(castRoom(room, library, { seed, part, fast: true }));
  for (let i = 0; i < STEPS && !talk.over; i++) ({ talk } = step(talk, { kind: waitsFor(talk) ? 'waited' : 'next' }));
  return talk.clock * TWICE;
}

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const PEOPLE = ['nobody', 'one person', 'two people', 'three people', 'four people', 'five people', 'six people'];
/** "Four people, about four minutes." */
export function sizeOf(room, library) {
  const minutes = minutesOf(room, library), { length } = room.people;
  return `${(PEOPLE[length] ?? `${length} people`).replace(/^./, (c) => c.toUpperCase())}, about ${minutes === 1 ? 'one minute' : `${WORDS[minutes] ?? minutes} minutes`}.`;
}

/** The words that the lines of this room can take from a card, in a fixed order. Nothing else is ever asked for or given. */
export function slotsOf(room, library) {
  const webs = partsIn(room).flatMap((part) => part.webs ?? []).map((id) => library.webs[id]);
  const text = JSON.stringify([webs, room.people.map((one) => (typeof one === 'string' ? library.lives[one] : one)), library.common]);
  const names = [...(text.includes('{you}') ? ['name'] : []), ...SLOT_NAMES.filter((name) => text.includes(`{${name}}`))];
  return Object.freeze(names);
}
