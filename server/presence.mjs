// Connects the people who have the city open. Each of them holds one websocket; twelve times a second everybody gets one
// bundle with what changed. Nothing a page says is taken at its word: ids are given out here, everything else is measured
// and cleaned by src/web/presence/rules.js, and whatever does not fit is ignored.
//
// From a page:   { type: 'hello', name, look }   once, as the answer to 'ready'
//                { type: 'move', at: [x, y, z, heading, vx, vz], t }: t is the page's own clock in ms when it was there
//                { type: 'say', text }   { type: 'wave' }
//                { type: 'name', name }   { type: 'look', look }   { type: 'here' }: still there, nothing new
// To a page:     { type: 'ready' }   first: whatever a page says earlier may be lost, because this part of the server is
//                  loaded only when somebody comes
//                { type: 'welcome', id, name, now, people: [person] }
//                { type: 'news', now, join: [person], name: [[id, name]], look: [[id, look]], move: [[id, age, ...at]],
//                  say: [[id, text]], wave: [id], leave: [id], ask: true }   only the parts there is something to say about;
//                  ask wants a 'here' back
//                { type: 'full', message }   and then the connection closes
// person: { id, name, look, age, at }. now is this program's clock in ms, age how many ms before it somebody was at that place.
import { randomUUID } from 'node:crypto';
import { LIMITS, cleanLook, cleanPlace, cleanText, createAllowance } from '../src/web/presence/rules.js';
import { createClock } from '../src/web/presence/track.js';

const BUNDLES = 12; // a second
const ASK = 10_000; // ms between two questions whether everybody is still there; somebody who stands still has nothing to send
const SLEPT = 2_000; // ms between two ticks: the computer was asleep, and nobody can be blamed for their silence
const BEHIND = 256 * 1024; // bytes waiting for a page that has stopped reading
const LATE = 1_000; // ms: older than this no step can be, whatever a page's clock says

/** Codes with which this server ends a connection. */
export const CLOSE = { leaving: 1001, rude: 1008, broken: 1011, later: 1013 };

/** @param {{now?:()=>number, tickMs?:number, idleMs?:number, people?:number, log?:(text:string)=>void}} o only tests need these
 *  @returns {{attach(ws):void, close():void, readonly size:number}} */
export function createPresence({ now = () => performance.now(), tickMs = 1000 / BUNDLES, idleMs = 30_000, people = LIMITS.people, log = console.warn } = {}) {
  const members = new Set(); // everybody who is connected, also those who have not said hello yet
  const askMs = Math.min(ASK, idleMs / 3);
  let news = blank(), timer = null, tickedAt = 0, askedAt = 0, visitors = 0, closed = false;

  function attach(ws) {
    if (closed) return ws.close(CLOSE.leaving, 'The city is closed');
    if (members.size >= people) {
      ws.send(JSON.stringify({ type: 'full', message: `${people} people are out on the streets already, and that is as many as fit. You can walk around, but you will not see each other until somebody leaves.` }));
      return ws.close(CLOSE.later, 'The city is full');
    }
    const may = Object.fromEntries(['moves', 'talks', 'waves', 'changes', 'nonsense', 'all'].map((what) => [what, createAllowance(LIMITS[what], now)]));
    const member = { ws, may, id: null, number: 0, name: '', look: {}, at: null, movedAt: -Infinity, later: null, clock: createClock(), heardAt: now() };
    members.add(member);
    ws.onClose(() => gone(member));
    // An error in here would otherwise end the whole program, because it happens inside the socket's own event.
    ws.onMessage((data, binary) => {
      try { hear(member, data, binary); } catch (error) { log(`presence: ${error.stack || error}`); hangUp(member, CLOSE.broken, 'Something went wrong'); }
    });
    if (!timer) { tickedAt = askedAt = now(); timer = setInterval(tick, tickMs); timer.unref?.(); }
    return send(member, '{"type":"ready"}');
  }

  function hear(member, data, binary) {
    if (!members.has(member)) return;
    member.heardAt = now();
    if (!member.may.all()) return hangUp(member, CLOSE.rude, 'Too many messages');
    const message = binary || data.length > LIMITS.message ? null : parse(data);
    const act = message && Object.hasOwn(ACTIONS, message.type) ? ACTIONS[message.type] : null;
    const understood = act && (member.id !== null || message.type === 'hello') && act(member, message);
    if (!understood && !member.may.nonsense()) hangUp(member, CLOSE.rude, 'Too much that makes no sense');
  }

  // Each returns whether the message made sense. Too much of a good thing makes sense, but nothing happens.
  const ACTIONS = {
    hello(member, { name, look }) {
      if (member.id !== null) return false;
      member.number = ++visitors;
      member.id = newId();
      member.name = nameFor(member, name);
      member.look = cleanLook(look) || {};
      const t = now(), others = [...members].filter((m) => m.at && m !== member);
      send(member, JSON.stringify({ type: 'welcome', id: member.id, name: member.name, now: tenths(t), people: others.map((m) => describe(m, t)) }));
      return true;
    },
    move(member, { at, t }) {
      const place = cleanPlace(at);
      if (!place) return false;
      const step = { place, date: dateOf(member, t) };
      // Too fast: only the newest step counts, a moment later. It may be the one that tells where somebody stopped.
      if (member.may.moves()) stand(member, step); else member.later = step;
      return true;
    },
    say(member, { text }) {
      const words = cleanText(text, LIMITS.talk);
      if (words && member.at && member.may.talks()) news.say.push([member.id, words]);
      return Boolean(words);
    },
    wave(member) {
      if (member.at && member.may.waves()) news.wave.add(member.id);
      return true;
    },
    name(member, { name }) {
      if (typeof name !== 'string') return false;
      if (member.may.changes()) { member.name = nameFor(member, name); news.name.add(member); }
      return true;
    },
    look(member, { look }) {
      const clean = cleanLook(look);
      if (clean && member.may.changes()) { member.look = clean; news.look.add(member); }
      return Boolean(clean);
    },
    here: () => true,
  };
  function stand(member, { place, date }) {
    if (!member.at) news.join.add(member); // now there is somewhere to draw them
    member.at = place;
    member.movedAt = date;
    member.later = null;
    news.move.add(member);
  }
  /** When a step was made, by our clock. Steps may arrive bunched together, and dated by their arrival they would look like
   *  jumps. A page with a wrong clock harms nobody but its own walk: it can only be a little late, never early. */
  function dateOf(member, t) {
    const came = now(), earliest = Math.max(came - LATE, member.movedAt + 1);
    if (!Number.isFinite(t)) return came;
    member.clock.hear(t, came);
    return Math.max(Math.min(earliest, came), Math.min(came, member.clock.ours(t)));
  }
  const nameFor = (member, name) => cleanText(name, LIMITS.name) || `Visitor ${member.number}`;

  function tick() {
    const t = now(), passed = t - tickedAt, slept = passed > Math.max(SLEPT, 5 * tickMs);
    tickedAt = t;
    for (const member of [...members]) {
      if (slept) member.heardAt += passed;
      if (t - member.heardAt > idleMs) hangUp(member, CLOSE.leaving, 'Nothing heard for a while');
      else if (member.later && member.may.moves()) stand(member, member.later);
    }
    const ask = t - askedAt >= askMs, changes = pack(t);
    if (!changes && !ask) return;
    if (ask) askedAt = t;
    news = blank();
    const text = JSON.stringify({ type: 'news', now: tenths(t), ...changes, ...(ask ? { ask } : {}) });
    for (const member of [...members]) if (member.id !== null) send(member, text);
  }

  /** What changed since the last bundle, or null. Somebody who came and went in between is not mentioned. */
  function pack(t) {
    const known = (member) => members.has(member) && member.at && !news.join.has(member);
    const parts = {
      join: [...news.join].map((m) => describe(m, t)),
      name: [...news.name].filter(known).map((m) => [m.id, m.name]),
      look: [...news.look].filter(known).map((m) => [m.id, m.look]),
      move: [...news.move].filter(known).map((m) => [m.id, tenths(t - m.movedAt), ...m.at]),
      say: news.say, wave: [...news.wave], leave: news.leave,
    };
    const full = Object.entries(parts).filter(([, list]) => list.length);
    return full.length ? Object.fromEntries(full) : null;
  }
  const describe = (member, t) => ({ id: member.id, name: member.name, look: member.look, age: tenths(t - member.movedAt), at: member.at });

  function send(member, text) {
    // Leaving out a bundle would leave that page wrong for ever, so a page that has stopped reading starts over instead.
    if (member.ws.buffered > BEHIND) return hangUp(member, CLOSE.later, 'Too slow');
    try { member.ws.send(text); } catch (error) { log(`presence: could not send: ${error.message}`); hangUp(member, CLOSE.broken, 'Could not send'); }
    return undefined;
  }

  function hangUp(member, code, reason) {
    gone(member);
    try { member.ws.close(code, reason); } catch (error) { log(`presence: could not close: ${error.message}`); }
  }

  function gone(member) {
    if (!members.delete(member)) return;
    if (member.at && !news.join.delete(member)) news.leave.push(member.id);
    if (!members.size) { clearInterval(timer); timer = null; news = blank(); }
  }

  function newId() {
    for (;;) {
      const id = randomUUID().slice(0, 8);
      if (![...members].some((m) => m.id === id)) return id;
    }
  }

  return {
    attach,
    /** How many are connected. */
    get size() { return members.size; },
    close() {
      closed = true;
      for (const member of [...members]) hangUp(member, CLOSE.leaving, 'The city is closing');
    },
  };
}

const blank = () => ({ join: new Set(), name: new Set(), look: new Set(), move: new Set(), say: [], wave: new Set(), leave: [] });
const tenths = (ms) => Math.round(ms * 10) / 10;

function parse(text) {
  try {
    const message = JSON.parse(text);
    return message && typeof message === 'object' && typeof message.type === 'string' ? message : null;
  } catch { return null; }
}
