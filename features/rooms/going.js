// The talk that is going on: it begins, it is still there after the page was loaded again, and when it is over it becomes an evening in the vault.
import { atTable } from '../../sim/episode.js';
import { quiet } from './keeping.js';
import { roomAsked } from './mirroring.js';
import { createTalking } from './talking.js';

/** Where the running talk lies until it is over: a note of this part in the vault, so it goes with "Forget everything". */
export const NOTE = 'rooms/going';
const BEFORE = 2; // seconds: one sees who sits there, and a screen reader has begun to say it, before the first of them speaks
const SAVES = 20; // seconds between two times that a running talk is written down, besides after every remark
const OPEN = new Set(['near', 'in', 'leaving', 'cut', 'stopped']);

const seedFrom = (toss) => Math.floor(toss() * 36 ** 6).toString(36).padStart(6, '0');

/**
 * @param {object} o  me: the vault; library(): all rooms there are; listener(): who reads what the visitor says; now; toss; changed
 * @returns `begin(plan, heard)`, heard: the lines that the visitor knows from earlier evenings; `goBack(plan, saved)` to an earlier moment; `restore()`; `update(seconds)`; `drop()`; `plan` what was chosen before the door: { room, vary, card, notes, guessed, asked, from, table }
 */
export function createGoing({ me, library, listener, now = Date.now, toss = Math.random, changed = () => {} }) {
  let talking = null, plan = null, room = null, began = 0, since = 0, seen = '', known = [];

  function save() {
    since = 0;
    if (talking && OPEN.has(talking.phase)) me.put('note', { plan, began, talk: talking.saved() }, { source: 'practice', id: NOTE });
  }
  const forget = () => { if (me.all('note').some(({ id }) => id === NOTE)) me.remove('note', NOTE); };
  /** Written down when the visitor has said or done something, and when the talk has come to another place. */
  function heard() {
    const what = `${talking?.phase} ${talking?.said} ${talking?.waits}`;
    if (talking && what !== seen) { seen = what; if (OPEN.has(talking.phase)) save(); else forget(); }
    changed();
  }
  function open(more) {
    const all = library();
    room = plan.moments ? { ...all.rooms[plan.room], moments: plan.moments } : all.rooms[plan.room];
    const { room: there, shelf } = atTable(room, all, plan.table); // an evening from the town goes on by the rules of its table
    talking = createTalking({ room: there, library: shelf, vary: plan.vary, card: plan.card, notes: plan.notes, before: BEFORE, listener: { hear: (text, play) => listener().hear(text, play) }, changed: () => queueMicrotask(heard), ...more });
    seen = ''; heard();
  }

  return {
    get talking() { return talking; }, get plan() { return plan; }, get began() { return began; }, get known() { return known; }, get room() { return room; },
    begin(chosen, heard = []) {
      const all = library().rooms, asked = chosen.care ? quiet(all[chosen.room]) : roomAsked(all[chosen.room], me.all('question'));
      plan = Object.freeze({ vary: [], card: {}, notes: [], guessed: [], asked: false, from: null, ...chosen, moments: asked.moments ?? null }); // what the mirror asks tonight stays, whatever is put on its table meanwhile
      began = now(); known = heard;
      open({ seed: seedFrom(toss), known: known.length ? new Set(known) : undefined });
    },
    goBack(chosen, saved) {
      plan = Object.freeze({ vary: saved.vary, card: saved.card, notes: saved.notes, guessed: [], asked: false, ...chosen });
      began = now(); known = saved.known;
      open({ ...saved, known: known.length ? new Set(known) : undefined, saved });
    },
    /** After the page was loaded again. A room that is not there any more, or a note that is no talk, is let go. */
    restore() {
      const note = me.all('note').find(({ id }) => id === NOTE)?.value;
      if (talking || !note) return false;
      try {
        if (!library().rooms[note.plan.room]) return false;
        ({ plan, began } = note);
        known = note.talk.known ?? [];
        open({ ...note.talk, known: known.length ? new Set(known) : undefined, saved: note.talk });
        return true;
      } catch (error) { console.warn(`The talk could not be taken up again: ${error.message}`); talking = plan = null; forget(); return false; }
    },
    update(seconds) {
      if (!talking) return;
      talking.update(seconds);
      if ((since += seconds) > SAVES) save();
    },
    save,
    /** Nothing of it is kept. */
    drop() { talking = plan = null; seen = ''; forget(); changed(); },
  };
}
