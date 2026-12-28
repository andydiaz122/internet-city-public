// One talk at the table, from the first word to the last: what the engine (sim/play.js) gives out becomes mouths, looks, laughter and slips of paper.
// No page and no picture in here: the people and the slips are handed in.
import { count } from '../../../sim/hearing.js';
import { look } from '../../../sim/look.js';
import { createPlay } from '../../../sim/play.js';
import { readByRules } from '../../../sim/read.js';
import { VISITOR } from '../../../sim/table.js';
import { voiceOf } from '../figures/demo.js';

const TURNS = [0.12, 0.7]; // seconds until a listener has turned to somebody who begins
const JOINS = 0.45; // seconds within which everybody laughs who laughs together
const WAITS = 0.72; // of the looks while the visitor writes, or has been asked and says nothing yet: so many wait for the words
const ENDS = new Set(['stop', 'danger']); // signs after which nobody says another word
const UNDERSTANDS = 8; // seconds: when whoever listens more closely has not answered by then, what the rules have understood counts
/** What a line does to the face of whoever says it, and of those who hear it. */
const FACES = {
  joke: { says: { smile: 0.3, brows: 0.15 }, hears: { smile: 0.5, brows: 0 } }, dry: { says: { smile: 0.1, brows: 0.25 }, hears: { smile: 0.34, brows: 0 } },
  soft: { says: { smile: 0, brows: 0.35 }, hears: { smile: 0, brows: 0.3 } }, news: { says: { smile: 0, brows: 0.2 }, hears: { smile: 0, brows: 0.45 } },
  story: { says: { smile: 0.18, brows: 0.2 }, hears: { smile: 0.2, brows: 0.1 } }, object: { says: { smile: 0, brows: -0.25 }, hears: { smile: 0, brows: 0.2 } },
  asks: { says: { smile: 0.12, brows: 0.4 }, hears: { smile: 0.05, brows: 0.15 } }, any: { says: { smile: 0.08, brows: 0.08 }, hears: { smile: 0.05, brows: 0 } },
};

/** @param {object} o  opening: from castRoom; from: the steps of an earlier play to go on from; mark: whatever whoever sent the visitor back wants to hear again when it is over;
 *  says: puts a line on paper; r: the luck of the evening; hear: how loud the visitor speaks, for those who listen; hears, ends: see createEvening */
export function createTalk({ opening, from, mark = null, people, slips, says, r, hear, hears, ends }) {
  const play = createPlay(opening, { from }), voices = new Map(), due = [], eyes = new Map([...people.keys()].map((id) => [id, { until: 0, k: 0 }]));
  let now = 0, line = null, writes = false, open = null; // open: what the visitor has just said, while somebody still works out what it means, { heard, until }
  const later = (seconds, act) => due.push([now + seconds, act]);
  const mouth = (id, level) => (id === VISITOR ? hear(level) : people.get(id)?.speak(level));
  /** Who has asked the visitor something and waits for the answer. */
  const asks = () => (play.waiting?.why === 'asked' && line && line.who !== VISITOR ? line.who : null);
  const speaks = ({ who, text, seconds }) => voices.set(who, { voice: voiceOf(text, r), began: now, seconds });

  /** Some of them look up at the visitor, never all at the same moment. */
  function notice(many, smile) {
    const some = [...eyes].map((one) => [r(), one]).sort(([a], [b]) => a - b).slice(0, many);
    for (const [, [id, eye]] of some) later(r.range(0.1, 0.8), () => { people.get(id).look(VISITOR); people.get(id).show({ smile, brows: 0.3 }); eye.until = now + r.range(1.3, 2.6); });
  }
  const begins = {
    line(event) {
      const { who, seconds, mood, asks } = event, faces = FACES[mood === 'any' && asks ? 'asks' : mood] ?? FACES.any;
      line = event;
      speaks(event);
      if (who !== VISITOR) says({ ...event, asks: asks && (event.to === VISITOR || event.to === 'all') });
      for (const [id, eye] of eyes) { eye.k = 0; eye.until = Math.max(Math.min(eye.until, now + r.range(...TURNS)), id === who ? 0 : now); }
      people.get(who)?.show(faces.says);
      // A face answers to what it has understood, and that is most of the sentence.
      for (const [id, person] of people) if (id !== who) later(seconds * 0.6 + r.range(0, 0.4), () => { if (line === event) person.show(faces.hears); });
    },
    reaction(event) { speaks(event); says(event); people.get(event.who)?.show((FACES[event.mood] ?? FACES.any).hears); },
    nod({ who }) { people.get(who)?.play('nod'); },
    laugh({ who }) { for (const id of who) later(r.range(0, JOINS), () => people.get(id)?.play('laugh')); },
    opening({ why, who, seconds }) { const eye = eyes.get(who); if (why === 'glance' && eye) { people.get(who).look(VISITOR); eye.until = now + seconds; } },
    deed({ what }) { if (what === 'sits-down') { notice(people.size, 0.4); later(r.range(0.5, 1), () => people.get(r.pick([...people.keys()]))?.play('nod')); } else notice(2, 0.2); },
  };
  const begin = (events) => { for (const event of events) begins[event.kind]?.(event); };

  /** Nobody waits any longer: what has been understood by now counts. */
  function settles() { const one = open; open = null; if (one && play.reading) begin(play.say(one.heard.move, { reply: one.heard.reply })); }

  /** Where somebody looks next, and for how long. */
  function turn(id, person, eye) {
    const spoken = line && play.clock < line.at + line.seconds ? line : null, waits = !spoken && (writes || asks()) && r.chance(WAITS);
    const { on, seconds } = waits ? { on: VISITOR, seconds: r.range(1.6, 3.2) } : look(play.talk, spoken, id, eye.k++);
    person.look(on);
    eye.until = now + seconds;
  }
  const linesIn = () => play.events.filter(({ kind }) => kind === 'line');

  return {
    play, opening, mark,
    /** How it ended, `{ why }`, or null while it goes on. */
    get over() { return play.talk.over; },
    /** Where the same evening goes on: who knows what, and what has been said. */
    get state() { return play.talk; },
    get here() { return play.talk.you.at === 'in'; },
    /** Has the visitor gone from the table? What the others say then is not meant for somebody who comes back. */
    get left() { return play.talk.you.left !== null; },
    /** Whoever has said the last line. */
    get last() { return linesIn().at(-1)?.who ?? null; },
    get asks() { return asks(); },
    /** @param {{rests?:boolean}} o rests: nobody begins anything; they still look about */
    update(dt, { rests = false } = {}) {
      now += dt;
      if (open && now > open.until) settles();
      if (!rests) begin(play.advance(dt));
      for (const [id, { voice, began, seconds }] of voices) {
        const share = (now - began) / seconds;
        mouth(id, share < 1 ? voice.at(share * voice.seconds) : 0);
        if (share >= 1) voices.delete(id);
      }
      for (const one of due.filter(([at]) => at <= now)) { due.splice(due.indexOf(one), 1); one[1](); }
      for (const [id, eye] of eyes) if (now >= eye.until) turn(id, people.get(id), eye);
    },
    does(what) { settles(); begin(play.does(what)); },
    /** The last words of the others, once more: whoever comes back to a moment needs something to answer to. @returns {number} the seconds that takes */
    repeats() {
      const last = linesIn().filter(({ who }) => who !== VISITOR).at(-1);
      if (last) begins.line({ ...last, at: play.clock });
      return last?.seconds ?? 0;
    },
    /** @returns {'stop'|'danger'|null} what has to end this evening at once; then nothing was said */
    say(text) {
      settles();
      const heard = readByRules(text, play.scene), better = hears();
      if (ENDS.has(heard.sign)) return heard.sign;
      // The ear drops an "um" and mends "dont"; what stands on the sheet later is what was typed.
      if (!better) { begin(play.say({ ...heard.move, text: text.trim(), words: count(text) })); return null; }
      const one = open = { heard, until: now + UNDERSTANDS };
      begin(play.begins(text)); // they look at the visitor at once, and wait
      better(text, play).catch(() => null).then((said) => {
        if (open !== one) return; // they have got up meanwhile, or have said something else
        if (ENDS.has(said?.sign)) { open = null; play.unsays(); ends(said.sign); return; }
        if (said?.move) one.heard = said;
        settles();
      });
      return null;
    },
    /** The visitor has begun to write, or has thought better of it. */
    writes(on) { writes = on; play.breath(on); },
    /** Nobody is there to hear it any more: every mouth is shut, nobody is told where to look, and nobody waits for words that will not come. @param {{keep?:boolean}} o keep: the last words may be read to their end */
    hush({ keep = false } = {}) {
      settles();
      play.breath(false);
      for (const id of voices.keys()) mouth(id, 0);
      voices.clear(); due.length = 0; line = null; writes = false;
      for (const [id, eye] of eyes) { people.get(id).look(null); eye.until = 0; }
      if (!keep) slips.clear();
    },
  };
}
