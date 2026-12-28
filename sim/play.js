// Plays a talk in real time. A page asks "what has happened since?" many times a second and shows what comes back.
// It holds no page, no sound and no clock of its own, so a play can be tested in a loop of numbers.
//
// The talk is always one step ahead: the next line is planned while the last one is being spoken, because people
// overlap. Until a planned line has begun, the visitor can get in before it; then it was never said.
import { earOf } from './ear.js';
import { count, tidy } from './hearing.js';
import { fitToKeep, heardAs } from './private.js';
import { readByRules } from './read.js';
import { blanked } from './room.js';
import { sceneOf } from './scene.js';
import { VISITOR } from './table.js';
import { open, replay, step, waitsFor } from './talk.js';
import { secondsFor } from './turn.js';

/** So long the others wait for somebody who has begun to type, or who has drawn breath to speak. */
const BREATH = Object.freeze({ typed: 20, spoken: 8 });

/** So many milliseconds between two pictures go into learning how people say things, until that is done. */
const LEARNS = 4;

/** A long look away is many short ones. Else a line that was due a second ago would count as kept from beginning, and be put off again at every look. */
const LOOK = 0.5;

/** So long the table waits at most until somebody has understood the visitor's words. After that the rules' own reading counts. */
const PATIENCE = 12;

/** What was said by whom, for reading it again. A line with something from the visitor's card in it is kept as it stands in the file: "How are things in {town}?" */
const written = ({ id, at, kind, who, to, text, card, from, private: hidden }, words) => ({ id, at, who, to, text: words ? text : card ?? text, ...(kind === 'line' ? {} : { kind }), ...(from === 'voice' ? { from } : {}), ...(hidden ? { private: true } : {}) });
const SAID = ['line', 'reaction'];

/** The steps of a play up to the moment before an event, for going back to it: `createPlay(opening, { from: before(…) })`. */
export const before = (opening, inputs, event) => replay(opening, inputs, event).inputs;

/**
 * @param {object} opening  what talk.js needs to open the room; `from` the steps of an earlier play to go on from
 * @returns `advance(seconds)` the events that began since; `begins(text)` the visitor has said this: it stands there at once, and nobody
 *   else begins until `say(move, { reply })` tells what it meant, and perhaps what somebody answers; `reading` whether that is still awaited;
 *   `unsays()` it was meant for nobody there, "stop" for one, and does not stand there any more;
 *   `does(what, to)`; `breath(on)` the visitor is typing or about to speak, nobody else begins; `thinks(on)` the same without words yet; `voice(on)` somebody is being heard;
 *   `passes()` the visitor has nothing to say to this; `scene` what the ear needs; `record()` the whole play as plain data, fit to
 *   keep: the words of private remarks and of the card are left out, unless the visitor wants to have them (`{ words: true }`).
 *   `card` names what was on the card, and `blank` is the same card with three dots for every word: with it the play can be run again.
 */
export function createPlay(opening, { from = [] } = {}) {
  const earlier = replay(opening, from);
  let talk = from.length ? earlier.talk : open(opening);
  let plan = null;
  let clock = talk.clock;
  let breath = null;
  let thinking = false;
  let reading = null;
  let late = null;
  let speaking = false;
  let learned = false;
  let queue = [];
  const inputs = [...from];
  const shown = [...earlier.events];
  /** The lines of the visitor that stood there before they were understood. */
  const ahead = new Set();

  const take = (input) => { inputs.push(input); return step(talk, input); };
  /** The talk stood still while somebody drew breath or a voice was slower than planned: that time has passed for everybody. */
  function catchUp() {
    if (clock > talk.clock + 0.01) talk = take({ kind: 'hold', seconds: clock - talk.clock }).talk;
  }
  function begin(result) {
    talk = result.talk;
    queue = [...queue, ...result.events].sort((a, b) => a.at - b.at || a.id - b.id);
    plan = null;
  }

  const held = () => thinking || !!reading || (breath !== null && clock - breath < BREATH[talk.mode]);
  /** The remark as a step. One that has been waiting to be understood was said when it was typed, not now. */
  function saying(move, { seconds, reply } = {}) {
    const at = reading?.at ?? clock;
    breath = reading = null;
    thinking = false;
    const said = heardAs(talk, move);
    return { kind: 'say', move: said, at, ...(seconds ? { seconds } : {}), ...(reply && !said.private ? { reply } : {}) };
  }
  /** Nobody waits any longer for the reading of these words: the rules' own is taken, and what still comes in for them is too late. */
  function settles() {
    if (!reading) return;
    late = reading.text;
    plan = null;
    begin(take(saying(readByRules(reading.text, sceneOf(talk)).move)));
  }
  /** Whether this is a reading of other words than those that are waiting for one. */
  function isStale({ text }) {
    if (text === undefined || text === reading?.text) return false;
    if (text !== late) return !!reading;
    late = null;
    return true;
  }

  function advance(seconds = 0) {
    learned ||= earOf(talk.graph).learn(LEARNS);
    const news = [];
    let left = Math.max(0, seconds);
    for (; left > LOOK; left -= LOOK) news.push(...goes(LOOK));
    return [...news, ...goes(left)];
  }
  function goes(seconds) {
    clock += seconds;
    if (reading && clock - reading.at > PATIENCE) settles();
    for (let steps = 0; steps < 40 && !talk.over; steps++) {
      const waiting = waitsFor(talk);
      if (waiting) {
        if (held() || speaking || clock < talk.clock + waiting.seconds) break;
        begin(take({ kind: 'waited' }));
        continue;
      }
      plan ??= step(talk, { kind: 'next' });
      const at = plan.events[0]?.at ?? talk.clock;
      if (clock < at || (speaking && at >= talk.clock) || held()) break;
      // They were kept from beginning for a while: then they begin from now, and until they do the visitor can still get in.
      if (clock > at + 1 && !speaking) { plan = null; catchUp(); continue; }
      begin(take({ kind: 'next' }));
    }
    const now = queue.filter((event) => event.at <= clock);
    queue = queue.filter((event) => event.at > clock);
    shown.push(...now);
    return now.filter(({ id }) => !ahead.delete(id));
  }

  /** What was planned and has not begun is dropped; what has begun stays said. */
  function interrupts() {
    plan = null;
    if (clock > talk.clock) catchUp();
  }

  return {
    advance,
    begins(raw) {
      const text = tidy(raw), words = count(text);
      if (reading || talk.over || !words) return [];
      interrupts();
      breath = null;
      reading = Object.freeze({ at: clock, text });
      ahead.add(talk.count);
      return [...advance(0), Object.freeze({ kind: 'line', id: talk.count, at: clock, who: VISITOR, to: 'all', act: 'tell', text, words, seconds: secondsFor(talk.floor, words), turn: talk.turn })];
    },
    say(move, how) {
      if (isStale(move)) return [];
      if (!reading) interrupts();
      begin(take(saying(move, how)));
      return advance(0);
    },
    unsays() {
      if (!reading) return;
      late = reading.text;
      reading = null;
      ahead.clear();
    },
    does(what, to = 'all') {
      settles();
      interrupts();
      begin(take({ kind: 'do', what, to, at: clock }));
      return advance(0);
    },
    breath(on) { breath = on ? breath ?? clock : null; },
    thinks(on) { thinking = on; },
    get reading() { return reading; },
    voice(on) {
      speaking = on;
      if (!on && clock < talk.clock) clock = talk.clock;
    },
    passes() {
      if (!reading && waitsFor(talk)) { clock = Math.max(clock, talk.clock); begin(take({ kind: 'waited', seconds: Math.max(0.5, clock - talk.clock) })); }
      return advance(0);
    },
    get talk() { return talk; },
    get scene() { return sceneOf(talk); },
    get clock() { return clock; },
    get waiting() { return waitsFor(talk); },
    get events() { return shown; },
    record({ words = false } = {}) {
      const keep = words ? (one) => one : fitToKeep;
      return {
        seed: talk.seed, mode: talk.mode, card: Object.keys(talk.slots), blank: blanked({ ...talk.slots, name: talk.you.name }), inputs: inputs.map((input) => (input.move ? { ...input, move: keep(input.move) } : input)),
        lines: shown.filter((event) => SAID.includes(event.kind)).map((event) => keep(written(event, words))),
      };
    },
  };
}
