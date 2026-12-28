// The town without a picture, for tests: the round table and the talks by appointment are the real ones (src/town/tables.js), and so is the part that lays the sheet there.
import assert from 'node:assert/strict';
import { Vector3 } from 'three/webgpu';
import { library } from '../../../sim/content/library.js';
import { FLOOR, SEATS, TABLES } from '../../../src/town/rooms/bar/plan.js';
import { createTables } from '../../../src/town/tables.js';
import { looseMe } from '../../../src/app/me/loose.js';
import { drawing } from '../../stage/tests/stand.mjs';
import { create } from '../town.js';

const STEP = 1 / 30, DOOR = new Vector3(-4, FLOOR, -8.5), CURTAIN = new Vector3(12, FLOOR, 0), FAR = new Vector3(0, 0, 5), YOURS = 'round-5';
/** The rooms in which somebody can sit here: the bar, and an office in the set house. */
const ROOMS = { bar: { seats: SEATS, tables: TABLES }, office: { seats: [['you', 15, 1], ['host', 15, -1], ['third', 16, -1]].map(([id, x, z]) => ({ id, table: 'desk', x, z, ry: 0 })), tables: [{ id: 'desk', x: 15, z: 0 }] } };
export { DOOR, YOURS };

/** A line to the server half of the rooms, as long as there is one, with a language model at its end that somebody has switched on. @param {(question:{system:string, user:string})=>string} model */
const lineTo = (model) => () => {
  const ears = { message: [], close: [] }, says = (words) => queueMicrotask(() => { for (const ear of ears.message) ear({ data: JSON.stringify(words) }); });
  says({ voice: { state: 'ready' } });
  return { readyState: 1, addEventListener: (what, ear) => ears[what].push(ear), send(text) { const { ask, id, ...question } = JSON.parse(text); if (ask === 'voice') says({ id, text: model(question), ms: 1 }); } };
};

/** The bar in numbers, the vault in memory, and a page that only writes down what is laid on it. `hears` listens instead of whatever the pages of the rooms have. */
export async function bar({ seed = 'sheet-1', me = null, model = null, hears = null } = {}) {
  const kept = me ?? await looseMe(), now = { t: 0, house: null, seat: null, room: null }, said = [], told = [], darks = [], walker = { position: FAR.clone(), speed: 0, busy: false }, held = new Set(), lines = [];
  const stands = ({ x, z }) => walker.position.set(x, FLOOR, z + 0.7), chairOf = (room, id) => room.seats.find((s) => s.id === id);
  const seated = (some, room) => new Map(some.map(({ id, seat }) => { const { x, z } = chairOf(room, seat); return [id, { id, seat, head: () => new Vector3(x, FLOOR + 1.22, z), speak() {}, look() {}, show() {}, play() {} }]; }));
  const places = {
    current: null, busy: false, get seat() { return now.seat && { to: chairOf(now.room, now.seat), room: now.room }; }, houseOf: (set) => (set === 'bar' ? 'bar' : 'set'), async expect() {},
    at: (room, table) => [...held].find((one) => one.room === room && one.table === table && one.people.size) ?? null, taken: (room, id) => [...held].some((one) => one.room === room && [...one.people.values()].some(({ seat }) => seat === id)),
    async enter({ set, table, people: some, you }) {
      const room = ROOMS[set], place = {
        house: places.houseOf(set), room, table, seats: room.seats, people: seated(some, room), gone: false, hear() {}, async change(others) { place.people = seated(others, room); },
        you: { sit: () => places.sit(room, chairOf(room, you.seat)) }, leave() { place.gone = true; held.delete(place); if (places.current === place) places.current = [...held].at(-1) ?? null; },
      };
      held.add(place);
      return (places.current = place);
    },
    async sit(room, to) { Object.assign(now, { room, seat: to.id }); stands(to); return true; },
    async stand() { now.seat = null; },
  };
  const city = {
    me: kept, uses: {}, talk: model ? lineTo(model) : undefined, walker, place: places, lying: null, home: (line) => lines.push(line), listening: () => !city.lying,
    ui: { card(next) { const old = city.lying; city.lying = next; if (old && old !== next) old.closed?.(); }, tell: (text) => told.push(text), pages() {}, open: (slip) => { city.opened = slip; } }, travel: { inner() {}, follow() {}, show() {}, door: () => null },
    sheet: (o) => ({ card: { title: o.title, closed: o.closed, draw: () => drawing(o.draw) }, content: o, redraw() {} }),
  };
  const part = await create(city);
  const tables = createTables({
    places, library, looks: {}, slips: { say: (line) => said.push({ ...line, t: now.t }), clear() {}, update() {} }, walker, house: () => now.house, eyes: () => now.house, seed,
    comes: async (house) => { if (now.house !== house) { now.seat = null; now.house = house; walker.position.copy(house === 'bar' ? DOOR : CURTAIN); } return true; },
    ended: (sign) => told.push(sign), finished: (o) => city.uses.finished?.(o), casts: (room) => city.uses.casts?.(room), listeners() {}, hears: () => hears ?? city.uses.hears?.() ?? null, dark: (text) => darks.push(text),
  }), { evening } = tables, round = ROOMS.bar;
  for (const what of ['say', 'writes', 'again', 'plays', 'holds']) city.uses[what] = tables[what];
  await evening.invite();
  const card = () => city.lying?.draw() ?? null;
  const it = {
    city, me: kept, tables, evening, part, said, told, darks, now, walker, card, lines,
    run(seconds) { for (const end = now.t + seconds; now.t < end;) { now.t += STEP; tables.update(STEP); } },
    /** The same for whatever takes a moment besides: somebody comes in the dark, or the visitor walks over. */
    async passes(seconds) { for (const end = now.t + seconds; now.t < end;) { it.run(STEP / 2); for (let i = 0; i < 6; i++) await null; } },
    comesIn() { now.house = 'bar'; walker.position.copy(DOOR); it.run(6); },
    sitsDown() { places.sit(round, chairOf(round, YOURS)); it.run(2); },
    getsUp() { stands(now.seat ? chairOf(now.room, now.seat) : chairOf(round, YOURS)); now.seat = null; it.run(0.1); },
    goesOut() { now.seat = null; walker.position.copy(DOOR); it.run(0.1); now.house = null; walker.position.copy(FAR); it.run(0.1); },
    says(text) { tables.writes(true); it.run(2); const answer = tables.say(text); tables.writes(false); return answer; },
    /** What E does just now, and what the line beside it says. */
    line: () => city.uses.lies?.()?.about(true) ?? null,
    press() { city.uses.lies().use(); },
    follow(words) { const to = card()?.links.get(words); assert.ok(to, `“${words}” is on the sheet: ${[...(card()?.links.keys() ?? [])].join(' | ')}`); return to(); },
    evenings: () => kept.all('episode'),
  };
  return it;
}
