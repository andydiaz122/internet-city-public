// The people of a world, as src/people/visitors.js draws them: the same shape as web/presence.js, but what arrives are the bytes of packets.js.
// Works without a page around it, so that it can be tested in Node.
import { cleanPlace, insideCity } from '../../src/web/presence/rules.js';
import { createSteps } from '../../src/web/presence/steps.js';
import { createClock, createTrack } from '../../src/web/presence/track.js';
import { pack, toPlace, toStep, unpack } from './packets.js';

export const LATER = 150; // ms: how far in the past the others are shown
const MOST = 64; // people. A street holds 40; a world that sends more would only make the picture slow
const EVERY = 95; // ms between two of my own steps
const FAR = 4, MARGIN = 40; // metres between two steps: nobody has walked that; ms
/** Somebody of whom only the place is known: a figure of one grey, without a name. */
export const SHAPE = Object.freeze({ skin: '#9a9a98', hair: 'none', beard: 'none', eyes: '#6f7a80', glasses: 'none', hat: 'none', topStyle: 'sweater', top: '#9a9a98', bottomStyle: 'chinos', bottom: '#8c8c8a', shoes: '#8c8c8a' });

const clockNow = () => performance.now();
/** The time of the picture being drawn, the same for everything in it. */
const frameNow = () => { const t = globalThis.document?.timeline?.currentTime; return typeof t === 'number' ? t : performance.now(); };

/** @param {{now?:()=>number, frame?:()=>number, silent?:(key:string)=>boolean, absent?:(key:string)=>boolean}} o  silent: of whom the visitor wants to hear nothing;
 *    absent: on whom they have shut the door. The world leaves those out, but nobody should have to rely on it
 *  people: Map id -> { id, key, seat, already, name, look, line, text, position, x, y, z, heading, speed, turn, jumps }. key: who they are in this world, null for a shape */
export function createPeople({ now = clockNow, frame = now === clockNow ? frameNow : now, silent = () => false, absent = () => false } = {}) {
  const people = new Map(), seats = new Map(), tracks = new WeakMap(), places = new WeakMap(), clock = createClock();
  const heard = { join: new Set(), leave: new Set(), say: new Set(), wave: new Set() };
  let met = 0;
  const emit = (what, ...args) => { for (const fn of heard[what]) try { fn(...args); } catch (error) { console.error(error); } }; // one bad listener must not silence the others
  const on = (what) => (fn) => { heard[what].add(fn); return () => heard[what].delete(fn); };

  function createPerson({ seat, id: key, card }, already = false) {
    const track = createTrack(), live = () => track.play(frame(), (clock.theirs(frame()) ?? 0) - LATER);
    const position = { get x() { return live().x; }, get y() { return live().y; }, get z() { return live().z; } };
    const person = {
      id: `world-${met += 1}`, key, seat, already, text: '', position, ...worn(card),
      get x() { return live().x; }, get y() { return live().y; }, get z() { return live().z; },
      get heading() { return live().heading; }, get speed() { return live().speed; }, get turn() { return live().turn; }, get jumps() { return live().jumps; },
    };
    tracks.set(person, track);
    return person;
  }
  const worn = (card) => (card ? { name: card.name || 'Somebody', look: card.look, line: card.line } : { name: '', look: SHAPE, line: '' });

  function lose(person) {
    if (seats.get(person.seat) === person) seats.delete(person.seat);
    if (people.delete(person.id)) emit('leave', person);
  }
  function sit(entry) {
    const before = seats.get(entry.seat);
    if (before) lose(before);
    if (seats.size >= MOST) return;
    seats.set(entry.seat, createPerson(entry));
  }

  return {
    people,
    /** Everybody in the street, also those who have not taken a step yet. */
    get all() { return [...seats.values()]; },
    /** What the city's server passes on: welcome, join, card, leave, say. */
    tell(message) {
      const { type, seat } = message, person = seats.get(seat);
      if (type === 'welcome') {
        clock.reset();
        const known = new Map([...seats.values()].filter((p) => p.key).map((p) => [p.key, p]));
        seats.clear();
        // After a break the same people are there, perhaps on other seats: nobody should see them go and come.
        for (const entry of message.people.filter(({ id }) => !id || !absent(id)).slice(0, MOST)) {
          const old = known.get(entry.id);
          if (!old) { seats.set(entry.seat, createPerson(entry, true)); continue; }
          known.delete(entry.id);
          seats.set(entry.seat, Object.assign(old, { seat: entry.seat, ...worn(entry.card) }));
        }
        const stay = new Set(seats.values());
        for (const p of [...people.values()]) if (!stay.has(p)) lose(p);
      }
      if (type === 'join' && !(message.id && absent(message.id))) sit(message);
      if (type === 'card' && person) Object.assign(person, worn(message.card));
      if (type === 'leave' && person) lose(person);
      if (type === 'say' && person && people.has(person.id) && !silent(person.key)) { person.text = message.text; emit('say', { person, text: message.text }); }
    },
    /** A bundle of steps. @returns {null|'version'|'broken'} why it was of no use */
    hear(bytes) {
      const { time, people: steps, refused } = unpack(bytes, seats, { inside: insideCity });
      if (refused) return refused.why;
      clock.hear(time, now());
      for (const step of steps) {
        const person = seats.get(step.seat), isNew = !people.has(person.id), place = toPlace(step), before = places.get(person), at = time - step.age;
        // Steps come in bundles, so one may be older than the moment being shown. A walker makes up for that. But somebody who has travelled
        // would glide through the houses to where they are, so to them it happens now.
        const travelled = before && Math.hypot(place[0] - before[0], place[2] - before[2]) > FAR;
        tracks.get(person).add(travelled ? Math.max(at, clock.theirs(now()) - LATER + MARGIN) : at, place);
        places.set(person, place);
        if (isNew) { people.set(person.id, person); emit('join', person, person.already); }
        if (step.wave) emit('wave', { person });
      }
      return null;
    },
    /** Nobody is there any more. */
    clear() { for (const person of [...seats.values()]) lose(person); seats.clear(); },
    onJoin: on('join'), onLeave: on('leave'), onSay: on('say'), onWave: on('wave'),
  };
}

/** My own steps, about ten a second while I walk, and always how it ended.
 *  @param {{send:(bytes:Uint8Array)=>void, now?:()=>number, frame?:()=>number}} o */
export function createOwnSteps({ send, now = () => performance.now(), frame = frameNow }) {
  let latest = null, due = 0, timer = null, wave = false, place = null, began = now(); // began: the clock a world hears starts when the visitor comes in. That of the page says when it was opened, and two worlds could tell by it that they have the same visitor
  const steps = createSteps({ now: frame, clock: now, send: (message) => { latest = place = message; if (!timer) { const wait = due - now(); if (wait <= 0) go(); else timer = setTimeout(go, wait); } return true; } });
  function go() {
    clearTimeout(timer);
    timer = null;
    if (!latest) return;
    const { at, t } = latest, tick = Math.max(0, now() - began);
    send(pack([{ seat, ...toStep(at), age: Math.max(0, now() - t), wave }], { tick }));
    latest = null; wave = false;
    due = now() + EVERY;
  }
  let seat = 0;
  return {
    move: (state) => steps.move(state),
    /** A new street: another seat, and nobody there knows where I am. */
    begin(mine) { seat = mine; due = 0; began = now(); steps.repeat(); },
    /** @returns {boolean} false: nobody knows yet where I am */
    wave() { if (!place) return false; wave = true; latest = { at: cleanPlace(place.at) ?? place.at, t: now() }; go(); return true; },
    get known() { return place !== null; },
    close() { clearTimeout(timer); timer = null; steps.close(); },
  };
}
