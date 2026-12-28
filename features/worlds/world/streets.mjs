// The streets of a world: who sits where, who may know of whom, and the steps of everybody six times a second. All of it lies in memory only.
import { LIMITS } from '../protocol.js';
import { chooseStreet } from '../near.js';
import { SEATS, pack } from '../packets.js';

const BUNDLES = 6; // a second. The page draws everybody 150 ms late, so that this is even walking
const QUIET = 10_000; // ms until somebody for whom nothing moves is told the time all the same
const BEHIND = 32_768, STUCK = 1 << 19; // bytes: a slow listener misses steps, a stuck one is hung up on

/** Somebody without a card has no seat: nobody is told more than how many they are. */
const seated = (person) => person.seat !== null;
/** One of the two has shut the door on the other. */
export const apart = (a, b) => a !== b && (a.shut.has(b.id) || b.shut.has(a.id));

/** @param {{now:()=>number, size?:number, keep?:number, lost:(person)=>void}} o lost: somebody whose line takes nothing any more */
export function createStreets({ now, size, keep, lost }) {
  const streets = new Map(), began = now();
  let opened = 0, closed = false;

  const tell = (person, message) => {
    if (closed) return undefined;
    if (person.ws.buffered > STUCK) return lost(person);
    return person.ws.send(typeof message === 'string' ? message : JSON.stringify(message));
  };
  /** The others in the street who may know of this one. */
  const others = (person) => [...person.street.people.values()].filter((other) => other !== person && !apart(person, other));
  const intro = (person, unseen = false) => ({ seat: person.seat, ...(unseen ? {} : { id: person.id, card: person.card }) });
  const tellAll = (person, message, plain = message) => {
    for (const other of others(person)) tell(other, message);
    for (const looker of person.street.lookers) if (plain) tell(looker, plain);
  };

  /** @param {string[]} friends  keys. To name somebody a friend who has shut the door leads nowhere: else one could find them by it
   *  @returns {{people:object[], unseen:number}} whom the newcomer meets */
  function enter(person, friends = []) {
    const known = [...streets.values()], shutOut = new Set(known.flatMap(({ people }) => [...people.values()]).filter((p) => apart(person, p)).map((p) => p.id));
    const choice = chooseStreet(known.map(({ id, people }) => ({ id, people: [...people.values()].map((p) => p.id) })), { friends: friends.filter((id) => !shutOut.has(id)) }, { size, keep });
    // Somebody who only looks takes nobody's seat and goes where most people are.
    const liveliest = known.sort((a, b) => b.people.size - a.people.size)[0]?.id ?? null, walks = person.how === 'walk';
    let street = streets.get(walks ? choice : liveliest);
    if (!street) { street = { id: ++opened, people: new Map(), lookers: new Set(), next: 0 }; streets.set(street.id, street); }
    person.street = street;
    person.at = null;
    person.toldAt = now();
    person.fresh = true; // the first bundle tells of everybody, not only of those who move
    if (walks) {
      person.seat = freeSeat(street);
      street.people.set(person.seat, person);
      if (!person.card.name) person.card = { ...person.card, name: `Visitor ${person.seat + 1}` };
      tellAll(person, { type: 'join', ...intro(person) }, { type: 'join', ...intro(person, true) });
    } else { person.seat = null; street.lookers.add(person); street.recount = true; }
    return { people: walks ? others(person).map((other) => intro(other)) : [...street.people.values()].map((other) => intro(other, true)), unseen: street.lookers.size };
  }
  /** The one that has been empty for longest, so that nobody takes an old seat for its last owner. */
  function freeSeat(street) {
    while (street.people.has(street.next)) street.next = (street.next + 1) % SEATS;
    const seat = street.next;
    street.next = (seat + 1) % SEATS;
    return seat;
  }
  /** With the next steps and not at once: whoever looks in and is gone a thousand times a second would else fill the lines of a whole street with it, and
   *  every city in it would hang up. */
  function countUnseen(street) {
    if (!street.recount) return;
    street.recount = false;
    for (const p of [...street.people.values(), ...street.lookers]) tell(p, { type: 'unseen', count: street.lookers.size });
  }

  function leave(person) {
    const { street } = person;
    if (!street) return;
    if (seated(person) && street.people.get(person.seat) === person) { street.people.delete(person.seat); tellAll(person, { type: 'leave', seat: person.seat }); }
    if (street.lookers.delete(person)) street.recount = true;
    person.street = null;
    if (!street.people.size && !street.lookers.size) streets.delete(street.id);
  }

  /** The two vanish for each other, or meet again when neither keeps the door shut any more. */
  function shut(person, id, on) {
    const other = person.street && [...person.street.people.values()].find((p) => p.id === id && p !== person), before = other && apart(person, other);
    person.shut = new Set([...person.shut].filter((one) => one !== id).concat(on ? [id] : []));
    if (!other || before === apart(person, other)) return;
    for (const [a, b] of [[person, other], [other, person]]) { tell(a, before ? { type: 'join', ...intro(b) } : { type: 'leave', seat: b.seat }); a.fresh = true; }
  }

  function say(person, text) {
    if (!person.at) return;
    for (const other of others(person)) if (other.at && Math.hypot(other.at.x - person.at.x, other.at.z - person.at.z) <= LIMITS.hears) tell(other, { type: 'say', seat: person.seat, text });
  }

  function tick() {
    const t = now();
    for (const street of streets.values()) {
      countUnseen(street);
      const there = [...street.people.values()].filter((p) => p.at), moved = there.filter((p) => p.moved);
      const step = (p) => ({ seat: p.seat, ...p.at, age: t - p.movedAt, wave: p.wave }), bundle = (list) => Buffer.from(pack(list.map(step), { tick: t - began }));
      const everybody = [...street.people.values(), ...street.lookers], fresh = everybody.some((p) => p.fresh), quiet = (p) => t - p.toldAt >= QUIET;
      if (!moved.length && !fresh && !everybody.some(quiet)) continue;
      const some = bundle(moved), all = fresh ? bundle(there) : null;
      for (const person of everybody) {
        const list = person.fresh ? there : moved, seen = list.filter((other) => !apart(person, other));
        // Each has their own silence: a bundle without a step, or one that does not come, would say that somebody walks here whom they cannot see.
        if (!seen.length && !quiet(person)) { person.fresh = false; continue; }
        if (person.ws.buffered > BEHIND) { person.fresh = true; continue; } // it misses these steps, and then hears where everybody is by now
        person.ws.send(seen.length < list.length ? bundle(seen) : person.fresh ? all : some);
        person.fresh = false;
        person.toldAt = t;
      }
      for (const p of moved) { p.moved = false; p.wave = false; }
    }
  }
  const timer = setInterval(tick, 1000 / BUNDLES);

  return {
    enter, leave, shut, say, tick,
    card(person, card) { person.card = { ...card, name: card.name || `Visitor ${person.seat + 1}` }; tellAll(person, { type: 'card', seat: person.seat, card: person.card }, null); },
    get people() { let n = 0; for (const { people } of streets.values()) n += people.size; return n; },
    get unseen() { let n = 0; for (const { lookers } of streets.values()) n += lookers.size; return n; },
    get streets() { return streets.size; },
    /** From now on nobody is told anything: when a world closes for a moment, its visitors should not see each other go one by one. */
    close() { closed = true; clearInterval(timer); },
  };
}
