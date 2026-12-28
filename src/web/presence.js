// The other people in the city, as this page knows them. They are shown a moment after it happened, so that uneven news
// becomes an even walk. Works without a page around it, so that it can be tested in Node.
import { LIMITS, cleanLook, cleanText, createAllowance } from './presence/rules.js';
import { createClock, createTrack } from './presence/track.js';
import { createLine } from './presence/line.js';
import { createSteps } from './presence/steps.js';

const PATH = '/api/presence';
const LATER = 120; // ms: how far in the past the others are shown
const SPACING = 300; // ms between two changes of name or clothes
const FORGET = 6_000; // ms without a connection until the others leave the picture
const WORRY = 4_000; // ms without a connection until the visitor hears about it
const FULL = 10_000; // ms before knocking again at a full city

const clockNow = () => performance.now();
/** The time of the picture being drawn, the same for everything in it, so that walking is as even as the frames are. */
const frameNow = () => { const t = globalThis.document?.timeline?.currentTime; return typeof t === 'number' ? t : performance.now(); };

/**
 * @param {{connect:(path:string, again:boolean)=>WebSocket|Promise<WebSocket>, name?:string, look?:object}} o connect is called for every try and may fail
 *
 * people: Map id -> { id, name, look, x, y, z, heading, speed, turn, jumps, position: {x, y, z}, text }, the others only.
 *   Everything about their place is worked out when it is read, for the frame being drawn. heading is the rotation.y of a figure
 *   that faces +z. text is the last thing they said. jumps goes up when somebody is suddenly somewhere else.
 * me: { id, name, look, x, y, z, heading }. The server may change the name (it cleans it, and an empty one becomes "Visitor 3").
 * move({x, y?, z, heading, speed?}) wants to be called on every frame, and copes with less.
 * say(text), wave() return { ok, text?, message? }; message is a sentence for the visitor.
 * onJoin(fn(person, already)), onLeave(fn(person)), onSay(fn({person, text})), onWave(fn({person})): about the others, never
 *   about me. already: true for those who were out on the streets before you.
 * onNote(fn({ code: 'lost'|'back'|'full', message })): what the visitor should know about the connection.
 * Every on... returns a function that stops it.
 */
export function createPresence({ connect, name = '', look = {}, now = clockNow, frame = now === clockNow ? frameNow : now, pauses }) {
  const people = new Map(), tracks = new WeakMap(), clock = createClock();
  const heard = { join: new Set(), leave: new Set(), say: new Set(), wave: new Set(), note: new Set() };
  // A little stricter than the server, so that what I believe to have said was really passed on.
  const mayTalk = createAllowance({ rate: LIMITS.talks.rate * 0.75, burst: LIMITS.talks.burst - 1 }, now);
  const mayWave = createAllowance({ rate: LIMITS.waves.rate * 0.75, burst: LIMITS.waves.burst }, now);
  const wanted = { name: cleanText(name, LIMITS.name), look: cleanLook(look) || {} };
  const me = { id: null, name: wanted.name, look: wanted.look, x: 0, y: 0, z: 0, heading: 0 };
  let forget = null, worry = null, worried = false, full = false;

  const emit = (what, ...args) => {
    for (const fn of heard[what]) try { fn(...args); } catch (error) { console.error(error); } // one bad listener must not silence the others
  };
  const on = (what) => (fn) => { heard[what].add(fn); return () => heard[what].delete(fn); };

  function meet({ id, name: called, look: worn, age, at }, t, already = false) {
    if (id === me.id) return;
    let person = people.get(id);
    const isNew = !person;
    if (isNew) { person = createPerson(id); people.set(id, person); }
    person.name = called;
    person.look = worn;
    tracks.get(person).add(t - age, at);
    if (isNew) emit('join', person, already);
  }

  function createPerson(id) {
    const track = createTrack();
    const live = () => track.play(frame(), (clock.theirs(frame()) ?? 0) - LATER);
    const position = { get x() { return live().x; }, get y() { return live().y; }, get z() { return live().z; } };
    const person = {
      id, name: '', look: {}, text: '', position,
      get x() { return live().x; }, get y() { return live().y; }, get z() { return live().z; },
      get heading() { return live().heading; }, get speed() { return live().speed; }, get turn() { return live().turn; }, get jumps() { return live().jumps; },
    };
    tracks.set(person, track);
    return person;
  }

  function lose(id) {
    const person = people.get(id);
    if (!person) return;
    people.delete(id);
    emit('leave', person);
  }

  const HEAR = {
    ready() { line.send({ type: 'hello', name: wanted.name, look: wanted.look }); },
    welcome({ id, name: called, now: t, people: here }) {
      me.id = id;
      me.name = called;
      clock.reset();
      clock.hear(t, now());
      const ids = new Set(here.map((p) => p.id));
      for (const known of [...people.keys()]) if (!ids.has(known)) lose(known);
      for (const person of here) meet(person, t, true);
      calm();
      steps.repeat();
    },
    news({ now: t, join = [], name: names = [], look: looks = [], move = [], say = [], wave = [], leave = [], ask }) {
      clock.hear(t, now());
      for (const person of join) meet(person, t);
      for (const [id, called] of names) if (id === me.id) me.name = called; else if (people.has(id)) people.get(id).name = called;
      for (const [id, worn] of looks) if (people.has(id)) people.get(id).look = worn;
      for (const [id, age, ...at] of move) if (people.has(id)) tracks.get(people.get(id)).add(t - age, at);
      for (const [id, text] of say) { const person = people.get(id); if (person) { person.text = text; emit('say', { person, text }); } }
      for (const id of wave) if (people.has(id)) emit('wave', { person: people.get(id) });
      for (const id of leave) lose(id);
      if (ask) line.send({ type: 'here' });
    },
    full({ message }) {
      line.wait(FULL);
      if (!full) emit('note', { code: 'full', message });
      full = true;
    },
  };

  function receive(text) {
    try {
      const message = JSON.parse(text);
      if (Object.hasOwn(HEAR, message.type)) HEAR[message.type](message);
    } catch (error) { console.warn(`Could not follow the news about other people: ${error.message}`); }
  }

  function lost() {
    me.id = null;
    forget ??= setTimeout(() => { for (const id of [...people.keys()]) lose(id); }, FORGET);
    worry ??= setTimeout(() => {
      if (full) return;
      worried = true;
      emit('note', { code: 'lost', message: 'Other people cannot be reached right now. The city keeps trying.' });
    }, WORRY);
  }
  function calm() {
    clearTimeout(forget); clearTimeout(worry);
    forget = worry = null;
    if (full) emit('note', { code: 'back', message: 'There is room in the city again. You and the others can see each other now.' });
    else if (worried) emit('note', { code: 'back', message: 'You can see the other people again.' });
    full = worried = false;
  }

  const line = createLine({ connect, path: PATH, now, ...(pauses ? { pauses } : {}), onMessage: receive, onLost: lost });
  const steps = createSteps({ send: (message) => me.id !== null && line.send(message), now: frame, clock: now });
  const sendName = spaced(() => me.id !== null && line.send({ type: 'name', name: wanted.name }));
  const sendLook = spaced(() => me.id !== null && line.send({ type: 'look', look: wanted.look }));

  /** Sends something the others should notice, or says in words why that is not possible. */
  function act(message, may, hurry) {
    if (me.id === null) return { ok: false, message: full ? 'The city is full, so nobody can hear or see you.' : 'Nobody can hear or see you right now. The city is trying to reach the others.' };
    if (!steps.known) return { ok: false, message: 'You are not out on the street yet.' };
    if (!may()) return { ok: false, message: hurry };
    if (!line.send(message)) return { ok: false, message: 'That did not get through. Try it again.' };
    return people.size ? { ok: true } : { ok: true, message: 'Nobody else is in the city right now.' };
  }

  return {
    people, me,
    get state() { return line.state; },
    move(state) {
      const { x, y = 0, z } = state.position ?? state, { heading = me.heading, speed } = state;
      Object.assign(me, { x, y, z, heading });
      return steps.move({ x, y, z, heading, speed });
    },
    say(text) {
      const words = cleanText(text, LIMITS.talk);
      if (!words) return { ok: false, message: 'There was nothing to say in that.' };
      return { ...act({ type: 'say', text: words }, mayTalk, 'One thing after the other. Wait a second and say it again.'), text: words };
    },
    wave: () => act({ type: 'wave' }, mayWave, 'You are still waving.'),
    /** @returns {string} the name as the others see it; '' until the server has thought of one */
    rename(text) { me.name = wanted.name = cleanText(text, LIMITS.name); sendName(); return me.name; },
    dress(worn) {
      const clean = cleanLook(worn);
      if (!clean) { console.warn('That look cannot be sent to the others:', worn); return false; }
      me.look = wanted.look = clean;
      sendLook();
      return true;
    },
    onJoin: on('join'), onLeave: on('leave'), onSay: on('say'), onWave: on('wave'), onNote: on('note'),
    close() {
      for (const timer of [forget, worry]) clearTimeout(timer);
      sendName.stop(); sendLook.stop(); steps.close(); line.close();
      me.id = null;
      people.clear();
    },
  };
}

/** Runs at once, then at most once every SPACING ms; the last call always counts. */
function spaced(run) {
  let timer = null, again = false;
  const go = () => { run(); again = false; timer = setTimeout(() => { timer = null; if (again) go(); }, SPACING); };
  return Object.assign(() => { if (timer) again = true; else go(); }, { stop: () => clearTimeout(timer) });
}
