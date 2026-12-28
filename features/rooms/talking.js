// A room that is played on a page: what has been said so far, whose turn it is, and what the visitor can do about it.
// No page and no clock in here: somebody says how much time has gone by, so a test can sit at the table in numbers.
import { createPlay } from '../../sim/play.js';
import { readByRules } from '../../sim/read.js';
import { castRoom, goesOn, partsIn, stageOf, varied } from '../../sim/room.js';
import { VISITOR } from '../../sim/table.js';
import { rowOf } from './telling.js';

const LONGEST = 0.25; // seconds: after a picture that took longer nobody talks faster to catch up
const SKIPS = 12; // seconds that may pass at once when the visitor has nothing to say and wants the others to go on
const TICK = 0.1; // seconds
const OPEN = new Set(['near', 'in', 'leaving']);

/** The rules alone, for whoever has no language model. */
export const byRules = Object.freeze({ hear: async (text, play) => ({ ...readByRules(text, play.scene), by: 'rules', sent: null }) });

/**
 * @param {object} o  room, library, seed, vary, card, notes, known, mode: as for castRoom; seeds: one for each part, when an evening from elsewhere is taken up; here: the visitor already sits
 *   there when it begins; before: seconds in which the room is there and nobody has spoken yet; listener: reads what the visitor says (sim/listen.js);
 *   waits: the others wait after every line until the visitor lets them go on; saved: what `saved()` gave before the page was loaded again, or `backTo` of keeping.js:
 *   then nobody begins before the visitor says so;
 *   changed: is told when there is something new to show
 * @returns what a page shows: `rows`, `phase` ('near' beside the table, 'in' the talk, 'leaving', 'cut' between two parts, 'over', 'stopped', 'danger'),
 *   `asker` who waits for an answer; and what a visitor can do
 */
export function createTalking({ room, library, seed, seeds = [], here = false, before = 0, vary = [], card = {}, notes = [], known, mode = 'typed', listener = byRules, waits = false, saved = null, changed = () => {} }) {
  const count = partsIn(varied(room, vary)).length, done = [], seedOf = (at) => seeds[at] ?? `${seed}/${at}`;
  let part = 0, play = null, stage = null, names = {}, rows = [], phase = 'near', stoppedIn = null, held = false, reading = false, settles = 0, answers = null; // answers: what comes of a remark that was understood only after the visitor had stopped

  const alone = () => stage.people.length === 1;
  const inTime = (events) => [...events].sort((a, b) => a.at - b.at || a.id - b.id);
  /** Whoever was looked at and has spoken before the look came need not be told of it any more. */
  const isLate = ({ kind, id, at }) => kind === 'opening' && play.events.some((event) => event.kind === 'line' && event.who === VISITOR && event.id > id && event.at <= at);
  function take(events) {
    const fresh = events.filter((event) => !isLate(event)).map((event) => rowOf(event, { names, alone: alone() })).filter(Boolean).map((row) => ({ ...row, id: `${part}-${row.id}` }));
    if (fresh.length) rows = [...rows, ...fresh];
    const before = phase;
    if (OPEN.has(phase)) {
      if (play.talk.over) phase = goesOn(play.talk.over) && part + 1 < count ? 'cut' : 'over';
      else if (phase === 'near' && play.talk.you.at === 'in') phase = 'in';
    }
    if (fresh.length || phase !== before) changed();
    return fresh;
  }
  function openingOf() {
    const cast = castRoom(room, library, { seed: seedOf(part), part, before: done.at(-1)?.talk, vary, card, notes, known, mode });
    return here && !part ? { ...cast, you: { ...cast.you, at: 'in', joined: 0 } } : cast;
  }
  function openPart(from = []) {
    stage = stageOf(room, library, { part, vary });
    names = Object.fromEntries(stage.people.map(({ id, name }) => [id, name]));
    play = createPlay(openingOf(), { from });
    phase = 'near';
    settles = saved && part <= saved.done.length ? 0 : before; // whoever says or does something meanwhile need not wait for the end of it
    take(inTime(play.events));
  }

  /** Lets time pass until somebody has said something, at most `most` seconds. @returns whether anybody did */
  function pass(most) {
    for (let gone = 0; gone < most && OPEN.has(phase); gone += TICK) if (take(play.advance(TICK)).some(({ kind }) => kind === 'says')) return true;
    return false;
  }
  /** The line is heard to its end, and then nobody begins before the visitor says so. */
  function hold() {
    play.breath(true);
    const last = play.events.findLast(({ kind }) => kind === 'line');
    if (last) take(play.advance(Math.max(0, last.at + last.seconds - play.clock)));
    held = true;
  }
  function end(sign) { stoppedIn = phase; phase = sign === 'danger' ? 'danger' : 'stopped'; play.breath(false); changed(); }

  if (saved) { for (const inputs of saved.done) { openPart(inputs); done.push(play); part += 1; } }
  openPart(saved?.inputs);
  if (saved && OPEN.has(phase)) { if (saved.phase === 'leaving') phase = 'leaving'; else hold(); }

  return {
    get rows() { return rows; }, get phase() { return phase; }, get stage() { return stage; }, get part() { return part; }, get count() { return count; },
    /** Opposite one person there is no standing beside, and every word is meant for the visitor. */
    get alone() { return alone(); },
    /** What the page says between two parts. */
    get cut() { return phase === 'cut' ? stageOf(room, library, { part: part + 1, vary }).cut?.text ?? 'Some time goes by.' : null; },
    /** How often the visitor has said something, in all parts. */
    get said() { return [...done, play].reduce((sum, one) => sum + one.events.filter(({ kind, who }) => kind === 'line' && who === VISITOR).length, 0); },
    get waits() { return waits; }, get held() { return held; }, get here() { return here; }, get reading() { return reading; }, get over() { return play.talk.over; },
    get asker() { return play.waiting?.why === 'asked' && OPEN.has(phase) ? names[play.talk.last.who] ?? null : null; },
    /** The plays of all parts so far, for the sheet and for keeping. */
    get plays() { return [...done, play]; },
    /** As much as is needed to be at the same place again after the page was loaded anew. Private words are not in it. */
    saved: () => ({ seed, seeds, here, vary, card, notes, known: known ? [...known] : null, mode, phase, waits, done: done.map((one) => one.record().inputs), inputs: play.record().inputs }),

    /** Some time has gone by on the wall. */
    update(seconds) {
      if (!OPEN.has(phase) || held || reading) return;
      if (settles > 0) { settles -= seconds; return; }
      const spoken = take(play.advance(Math.min(seconds, LONGEST))).some(({ kind }) => kind === 'says');
      if (spoken && waits) hold();
    },
    /** The visitor has begun to write, or has thought better of it. */
    writes(on) { if (!held) play.breath(on); },
    /** Says it. Resolves when the others have understood it. */
    async say(text) {
      const words = String(text ?? '').trim();
      if (!words || !OPEN.has(phase) || reading) return;
      held = false;
      settles = 0;
      const there = rows.length;
      if (play.begins) take(play.begins(words));
      play.thinks(true);
      reading = true;
      const heard = await listener.hear(words, play).catch(() => byRules.hear(words, play)).finally(() => { reading = false; play.thinks(false); }); // whatever fails there: nothing that was said is lost
      if (phase === 'danger') return;
      if (heard.sign === 'stop' || heard.sign === 'danger') { // it was said to nobody there, so it does not stand there either
        play.unsays();
        rows = rows.filter(({ kind }, i) => i < there || kind !== 'yours');
        if (phase === 'stopped' && heard.sign === 'stop') changed(); else end(heard.sign);
        return;
      }
      answers = () => { answers = null; take(play.say(heard.move, heard.reply ? { reply: heard.reply } : {})); };
      if (OPEN.has(phase)) { answers(); changed(); }
    },
    /** The visitor has nothing to say, and the others go on at once. */
    nothing() {
      if (!OPEN.has(phase) || reading) return;
      held = false;
      settles = 0;
      play.breath(false);
      const spoken = play.waiting && take(play.passes()).some(({ kind }) => kind === 'says');
      if (!spoken) pass(SKIPS);
      if (waits && OPEN.has(phase)) hold();
    },
    sit() { if (phase === 'near') { held = false; settles = 0; take(play.does('sits-down')); } },
    /** Gets up and goes. The table may still be heard for a while. */
    leave() {
      if (phase !== 'near' && phase !== 'in') return;
      held = waits = false;
      settles = 0;
      if (phase === 'in') take(play.does('gets-up'));
      take(play.does('leaves'));
      if (OPEN.has(phase)) { phase = 'leaving'; changed(); }
    },
    /** Nobody asks why. */
    stop() { if (OPEN.has(phase)) end('stop'); },
    goOn() { if (phase === 'stopped') { phase = stoppedIn; held = false; answers?.(); changed(); } else if (held) { held = false; play.breath(false); changed(); } },
    next() { if (phase === 'cut') { done.push(play); part += 1; openPart(); changed(); } },
    waitForMe(on) { waits = on; if (!on && held) { held = false; play.breath(false); } changed(); },
  };
}
