// The evening at the round table in Ines's bar: four people who talk, whether somebody sits down with them or not, for as many parts as their room has.
// What is said, by whom and when, is decided in sim/ (docs/ROOMS.md, part 3), and evening/talk.js makes mouths and looks of it. Here is who sits there, when a talk begins, and what comes after it.
// No page and no picture in here: the people, the slips and the interface are handed in, so a test can sit at the table in numbers.
//   const evening = createEvening({ places, library, looks, slips, walker, house, reads });   evening.update(real);   evening.say('Is it far?');
import { castRoom, goesOn, partsIn, stageOf, varied } from '../../sim/room.js';
import { VISITOR } from '../../sim/table.js';
import { random } from '../geometry/random.js';
import { createTalk } from './evening/talk.js';

const ROOM = 'a-weekday-at-ines', TABLE = 'round';
/** The chair nearest to the door is free: whoever comes in sees it first, and from there the shelves and the piano are behind the faces. */
const CHAIRS = { ines: 'round-1', tobin: 'round-2', sunil: 'round-3', margo: 'round-4' }, YOURS = 'round-5';
const FIRST = 1.2; // seconds between the door and the first word: whoever comes in looks round before they listen
const REST = [8, 12]; // seconds of quiet when a talk has come to its end: somebody drinks, somebody looks out of the window, and then somebody thinks of something else
const PATIENCE = 12; // seconds the table waits for the visitor who has been asked something and has not begun to write
const HUSHED = 4; // seconds that they look down when they have been asked to stop
const DARK = 3.4, FADES = 0.5; // seconds that it is dark between two parts of the evening, and until nothing is seen any more
const LATER = 'Some time goes by.'; // what stands there in the dark when the room does not say it
/** Good night says who then gets up and goes. Nobody here can, so nobody says it. */
const UNSAID = ['calls-it'];
const LONGEST = 0.25; // seconds: after a picture that took longer nobody talks faster to catch up
const BESIDE = 2.1, AWAY = 2.7, LINGERS = 2.5; // metres from the middle of the table within which somebody stands with them, and from where on they have left; seconds until standing there means something
const AGAIN = 0.6; // seconds after the last words, said once more, until somebody goes on

/** @param {object} o  places: see place.js; library: of sim/; looks: how the four look; slips: see evening/slips.js; walker: the visitor's body; house: which house it is in;
 *  reads: may the slips be read, because the visitor's eyes are in the bar?; ended: hears 'stop' or 'danger';
 *  hears: gives whoever understands more than the rules do just now, `async (text, play) => ({ sign, move, reply })`; until they have answered nobody else begins. Null: the rules read alone;
 *  finished: hears `{ room, vary, notes, known, play, opening, mark, earlier, table, follows }` whenever the visitor has got up, has gone, or a talk is over, and at `keep`: the same play more than once,
 *  when they sit down again. earlier: the talks before it on this evening; follows: the visitor sits there and the evening is not over;
 *  casts: `(room) => ({ room, vary, card, notes, known })`, the room as it is played tonight, which of its evenings, what is on the visitor's card, what holds in it from the first word, and lines heard before;
 *  dark: shows a line in the dark between two parts, null when it is light again;
 *  listeners: hears `{ to }` while people at the visitor's table listen, with the name of whoever waits for an answer, and null when nobody does */
export function createEvening({ places, library, looks, slips, walker, house, reads, ended = () => {}, hears = () => null, finished = () => {}, casts = (room) => ({ room }), dark = () => {}, listeners = () => {}, seed = 'ines', mode = 'typed' }) {
  const r = random(`${seed}/evening`), ids = library.rooms[ROOM].people, heard = new Set(); // heard: what was said on the evenings since this page was opened
  const shelf = { ...library, common: { ...library.common, points: library.common.points.filter(({ id }) => !UNSAID.includes(id)) } };
  let place = null, coming = null, tonight = null, chosen = null, part = 0, talk = null, earlier = [], talks = 0; // tonight: what `casts` has said about this evening; chosen: what the visitor has asked for instead; part: which one of it
  let wait = 0, over = null, spent = false, cut = null, hushed = 0; // over: a sign after which nobody speaks; spent: everything is said; cut: between two parts, { left, text, isDark, isNext }
  let was = false, sits = false, still = 0, stood = false, came = false, writing = false, told = null, chat = { who: null, left: 1 };

  function invite() {
    const people = ids.map((id) => ({ id, look: looks[id], seat: CHAIRS[id] }));
    coming = places.enter({ set: 'bar', table: TABLE, people, you: { seat: YOURS }, beside: true }).then((came) => { place = came; }, (error) => { console.warn(`Nobody comes to the table: ${error.message}`); return new Promise(() => {}); });
    coming.then(() => { coming = null; });
    return coming;
  }

  // ---- one talk after another ----
  const says = (event) => slips.say({ ...event, name: library.lives[event.who]?.name, cloth: looks[event.who]?.top });
  const starts = (o) => { talk = createTalk({ ...o, people: place.people, slips, says, r, hear: (level) => place?.hear?.(level), hears, ends }); if (writing) talk.writes(true); };
  const isLast = () => part + 1 >= partsIn(varied(tonight.room, tonight.vary)).length;
  /** Another evening, on which they do not say again what they have said on the ones before it. */
  function anotherEvening() {
    for (const { play } of [...earlier, talk].filter(Boolean)) for (const { who, text } of play.record().lines) if (who !== VISITOR) heard.add(text);
    const cast = chosen ?? casts(library.rooms[ROOM]), known = new Set([...(cast.known ?? []), ...heard]);
    tonight = { vary: [], notes: [], ...cast, known: known.size ? [...known] : undefined };
    part = 0; earlier = []; spent = false; wait = 0; chosen = null;
  }
  /** The next talk. Of another evening it is the first; of this one the next part, or the same part once more when somebody has left and come back before its end. */
  function begin({ anew = false } = {}) {
    const before = anew ? null : talk;
    if (anew) anotherEvening();
    else { earlier = [...earlier, { play: talk.play, opening: talk.opening }]; if (goesOn(talk.over) && !isLast()) part += 1; }
    const { room, vary, card, notes, known } = tonight;
    const opening = castRoom({ ...room, patience: PATIENCE }, shelf, { seed: `${seed}/${talks++}`, part, mode, vary, card, notes, known, before: before?.state });
    starts({ opening, mark: before?.mark });
  }
  const tellsEnd = ({ follows = false } = {}) => finished({ ...tonight, play: talk.play, opening: talk.opening, mark: talk.mark, earlier, table: { patience: PATIENCE, unsaid: UNSAID }, follows });
  function next(o) { talk.hush({ keep: true }); tellsEnd(o); begin(); }
  /** This talk is over. Where another part follows, whoever sits there sees a cut as in a film; whoever stands about hears them begin again after a while. When nothing follows only a word of the visitor makes them speak. */
  function closes() {
    const isDone = goesOn(talk.over), follows = isDone && !isLast() && sits;
    if (follows) { cut = { left: DARK, text: stageOf(tonight.room, library, { part: part + 1, vary: tonight.vary }).cut?.text ?? LATER, isNext: false }; dark(cut.text); return; }
    spent ||= isDone && isLast();
    next();
    wait = spent ? Infinity : r.range(...REST);
  }
  /** What takes a while is done in the dark, where nobody sees the picture stand still. */
  function darkens(dt) {
    cut.left -= dt;
    if (!cut.isNext && cut.left < DARK - FADES) { cut.isNext = true; next({ follows: true }); slips.clear(); }
    if (cut.left <= 0) lights();
  }
  function lights() {
    const { isNext } = cut;
    cut = null; dark(null);
    if (!isNext) { next({ follows: true }); slips.clear(); }
    wait = FIRST;
  }

  // ---- when they are asked to stop ----
  /** What has to end an evening ends it at once, and nothing was said. After a stop the visitor may want to hear them after all, and then the same talk goes on. */
  function ends(sign) {
    over = sign;
    talk.hush();
    if (sign === 'stop') { quiet(); hushed = HUSHED; for (const person of place.people.values()) person.look('table'); } else talk = null;
    ended(sign);
  }
  function resumes() { over = null; wait = hushed = 0; quiet(); for (const person of place.people.values()) person.look(null); }
  /** Everybody looks down, and after a while they go on among themselves, as one sees it from the square. Getting up and sitting down again is asking for them. */
  function stopped(dt, sat) {
    if (sat !== sits) {
      sits = sat;
      if (sat) { resumes(); talk.does('sits-down'); return; }
      talk.does('gets-up'); talk.hush(); tellsEnd();
    }
    if (hushed > 0 && (hushed -= dt) <= 0) for (const person of place.people.values()) person.look(null);
    if (hushed <= 0) chatter(dt);
  }
  /** From the square one sees them talk and hears nothing: somebody has the word for a while, then somebody else. */
  function chatter(dt) {
    if ((chat.left -= dt) > 0) return;
    if (chat.who) { place.people.get(chat.who)?.speak(0); if (r.chance(0.2)) for (const id of ids) if (id !== chat.who && r.chance(0.6)) place.people.get(id)?.play('laugh'); }
    chat = chat.who ? { who: null, left: r.range(0.2, 0.9) } : { who: r.pick(ids), left: r.range(1.6, 4.5) };
    if (chat.who) place.people.get(chat.who)?.speak(true);
  }
  const quiet = () => { if (chat.who) place.people.get(chat.who)?.speak(0); chat = { who: null, left: r.range(0.4, 1.2) }; };
  /** Somebody else has asked for these chairs: what was said until now is told, and nobody says another word. */
  function lets() {
    if (cut) { cut = null; dark(null); }
    calledAway();
    talk?.hush();
    place = talk = null; was = sits = false;
    tell(false);
  }

  // ---- the visitor ----
  const table = () => place.room.tables.find(({ id }) => id === TABLE), away = () => Math.hypot(walker.position.x - table().x, walker.position.z - table().z);
  const seated = () => places.seat?.room === place.room && places.seat.to.table === TABLE;
  const takesChair = async () => seated() || places.sit(place.room, place.room.seats.find(({ id }) => id === YOURS));
  /** The interface hears of it only when something is different. */
  function tell(there) {
    const to = there && talk.asks ? library.lives[talk.asks].name : there ? '' : null;
    if (to !== told) listeners((told = to) === null ? null : { to });
  }
  function comesIn() {
    quiet();
    if (over) return; // whoever was in danger is not entertained again
    if (!talk || spent || chosen) begin({ anew: true }); else if (talk.left) begin(); // what they were saying behind the visitor's back stays there
    came = true; wait = Math.max(wait, FIRST);
  }
  /** Whoever is called away from the table has got up without a word. */
  function calledAway() { if (sits && talk) { talk.does('gets-up'); tellsEnd(); } sits = false; }
  function goesOut() {
    if (cut) lights();
    calledAway();
    if (over === 'stop') { over = null; talk.does('leaves'); }
    talk?.hush();
    stood = false;
  }
  function goes(dt, sat) {
    if (cut && !sat) lights(); // whoever gets up in the dark wants to see where they go
    const near = away();
    if (sat !== sits) { sits = sat; still = 0; stood = false; talk.does(sat ? 'sits-down' : 'gets-up'); if (sat) wait = 0; else tellsEnd(); }
    still = near < BESIDE && !sat && walker.speed < 0.2 && !walker.busy ? still + dt : 0;
    if (still > LINGERS && !stood && wait <= 0) { stood = true; talk.does('stands-by'); }
    if (near > AWAY && !sat && (stood || talk.here)) { stood = false; if (talk.here) { talk.does('leaves'); tellsEnd(); } }
    if (wait > 0) wait -= dt; else if (came) { came = false; talk.does('comes-near'); }
    talk.update(dt, { rests: wait > 0 || Boolean(cut) });
    if (cut) darkens(dt); else if (talk.over) closes();
  }

  return {
    /** Asks the four in. Resolves when all of them sit there. */
    invite: () => coming ?? invite(),
    get talk() { return talk; }, get place() { return place; }, room: ROOM,
    /** Which part of the evening it is, and what `casts` has said about it. */
    get part() { return part; }, get tonight() { return tonight; },
    /** Has the visitor asked them to stop, and still sits there? */
    get stopped() { return was && sits && over === 'stop'; },
    /** Does the visitor sit with them while the evening goes on? */
    get runs() { return was && sits && !over && !spent; },
    /** The first talk of this evening: what is asked and guessed beside the free chair holds for all of them. */
    get first() { return earlier[0]?.play ?? talk?.play; },
    /** Has everything been said that this evening had? They still answer. */
    get spent() { return was && spent; },
    /** Who sits there, for the line that offers a chair: `with Ines, Tobin, Margo and Sunil`. Of a company that somebody else has asked in nobody knows the names here. */
    names: (company) => (company === place ? `with ${ids.map((id) => library.lives[id].name).join(', ').replace(/, (?=[^,]*$)/, ' and ')}` : 'with them'),
    /** Seconds since the last picture: a talk goes by the clock on the wall, however slowly the computer draws. @param {{elsewhere?:boolean}} o elsewhere: the visitor sits with somebody else, who has the slips; from there one sees these four talk and hears nothing */
    update(real, { elsewhere = false } = {}) {
      const dt = Math.min(real, LONGEST);
      if (place?.gone) lets();
      if (!place) { if (!coming && !places.current && !places.busy) invite(); if (!elsewhere) slips.update(dt, new Map(), false); return; }
      const here = house() === place.house && !elsewhere;
      if (here !== was) { was = here; if (here) comesIn(); else goesOut(); }
      if (!here) {
        writing = false;
        if (!elsewhere || over !== 'danger') chatter(dt);
        tell(false);
        if (!elsewhere) slips.update(dt, place.people, false);
        return;
      }
      const sat = seated();
      if (over === 'stop') stopped(dt, sat); else if (talk) goes(dt, sat);
      tell(Boolean(talk) && !over && sits);
      slips.update(dt, place.people, reads(), writing);
    },
    /** The visitor says something to whoever sits there. */
    say(text) {
      if (was && over === 'danger') { ended(over); return { ok: true, message: '', text: '' }; } // the numbers once more, never `nobody hears you`
      if (was && over) return { ok: false, message: 'They have stopped. “Go on” lets them speak again.' };
      if (!talk || !was || (!sits && away() > AWAY)) return { ok: false, message: 'Nobody is near enough to hear you.' };
      if (cut) lights();
      const sign = talk.say(text);
      wait = 0; writing = false;
      if (!sign) return { ok: true, message: '', text };
      ends(sign);
      return { ok: true, message: '', text: '' };
    },
    writes(on) { writing = on; if (!over) talk?.writes(on); },
    /** Somebody at another table has said that they are in danger: here nobody goes on as if nothing had happened. */
    hushes() { if (cut) { cut = null; dark(null); } talk?.hush(); talk = null; over = 'danger'; },
    /** The visitor has chosen this evening on a page: it begins when they come in, whatever was said here before. @param {object} cast as `casts` gives it */
    expects(cast) { chosen = cast; },
    /** The visitor sits down with them. @returns {Promise<boolean>} false: nobody is there, or there was no way */
    sits: async () => Boolean(place) && takesChair(),
    /** They get up and go home while it is dark. Afterwards they come back, as after everything. */
    goHome: () => place?.leave({ dark: true }),
    /** Tells the evening as far as it is, while it goes on: whoever closes the page now has not lost it. */
    keep() { if (was && talk?.here) tellsEnd({ follows: true }); },
    /** The visitor wants to hear them after all. The last words are said once more, unless they were the visitor's own. @returns {boolean} false: nobody has stopped */
    goOn() {
      if (!was || over !== 'stop') return false;
      resumes();
      wait = talk.last === VISITOR ? 0 : talk.repeats() + AGAIN;
      return true;
    },
    /** Back to an earlier moment at this table: the visitor sits there again, the last words before it are said once more, and nobody else begins for a while.
     *  @param {{opening:object, from:object[], mark?:any, earlier?:object[], cast?:object}} o  opening, from: as createPlay takes them; earlier: the talks before it on that evening, `{ play, opening }`; cast: what `casts` said about it
     *  @returns {Promise<boolean>} false: that is not possible just now */
    async again(o) {
      if (!place || !was) return false;
      if (cut) lights();
      talk?.hush();
      const before = { talk, over };
      talk = over = null;
      const there = await takesChair();
      if (!place || talk) return false;
      if (!there) { ({ talk, over } = before); return false; }
      sits = true; came = stood = spent = false; wait = 0;
      tonight = { room: library.rooms[ROOM], vary: [], notes: [], ...o.cast, known: o.opening.known ? [...o.opening.known] : undefined };
      part = o.opening.room.part; earlier = o.earlier ?? [];
      starts(o);
      talk.repeats();
      talk.writes(true);
      return true;
    },
  };
}
