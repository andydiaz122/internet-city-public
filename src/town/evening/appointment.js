// A talk by appointment: the visitor has chosen it and sits down on the free chair. It gets dark for a moment, and when it is light again somebody sits opposite them.
// It runs like a film: dark between two parts, and dark after the last word. Then the others have gone, and the visitor's sheet lies there.
// Whoever gets up may sit down again. Whoever walks away has left: at the round table (evening.js) one may stand about and listen, here somebody has come for the visitor alone.
// What is said, by whom and when, is decided in sim/ (docs/ROOMS.md, part 3), and talk.js makes mouths and looks of it. No page and no picture in here, so a test can sit there in numbers.
//   const appointment = createAppointment({ places, looks, slips, walker, house, reads });   await appointment.make({ room, library });   appointment.update(real);   appointment.say('Hello.');
import { castRoom, goesOn, partsIn, stageOf, varied } from '../../../sim/room.js';
import { VISITOR } from '../../../sim/table.js';
import { random } from '../../geometry/random.js';
import { createTalk } from './talk.js';

/** Where a talk is held in each set: at which table, on which chair the visitor sits, and on which the others in the order in which they come. */
const CHAIRS = {
  bar: { table: 'two', yours: 'two-1', theirs: ['two-2'] },
  office: { table: 'desk', yours: 'you', theirs: ['host', 'third'] },
  meeting: { table: 'table', yours: 'you', theirs: ['across', 'across-left', 'across-right'] },
  kitchen: { table: 'table', yours: 'you', theirs: ['father', 'end'] },
  bakery: { table: 'table', yours: 'you', theirs: ['father', 'end'] },
};
const ANYBODY = 'somebody-35'; // how somebody looks to whom their room gives no face
const FIRST = 1.2; // seconds between the light and the first word: one looks at somebody before one listens to them
const HUSHED = 4; // seconds that they look down when they have been asked to stop
const DARK = 3.4, FADES = 0.5; // seconds that it is dark, and until nothing is seen any more
const READS = 3.6; // words that somebody reads in a second without hurrying
const LATER = 'Some time goes by.', ALONE = 'A while later.', AGAIN = 'Once more.'; // what stands in the dark when the room does not say it, after the last word, and before a second try
const AWAY = 2.4; // metres from their chair from where on somebody has left
const LONGEST = 0.25; // seconds: after a picture that took longer nobody talks faster to catch up
const REPEATED = 0.6; // seconds after the last words, said once more, until somebody goes on
const HOURS = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];

/** The hour as somebody would say it: 20.5 is "Half past eight in the evening." */
export function hourOf(hour) {
  const quarters = Math.round(hour * 4), h = Math.floor(quarters / 4) % 24, name = HOURS[h % 12];
  const text = [`${name} o’clock`, `a quarter past ${name}`, `half past ${name}`, `a quarter to ${HOURS[(h + 1) % 12]}`][quarters % 4];
  return `${text[0].toUpperCase()}${text.slice(1)} in the ${h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'}.`;
}

/** Everybody keeps their chair for all parts. Two who never sit there together may have the same one. @returns {Map<string,string>|null} null: there are not chairs enough */
function chairsFor(stages, theirs) {
  const chairs = new Map(), parts = stages.map(({ people }) => people.map(({ id }) => id));
  for (const id of parts.flat()) {
    if (chairs.has(id)) continue;
    const taken = parts.filter((ids) => ids.includes(id)).flat().map((one) => chairs.get(one)), free = theirs.find((chair) => !taken.includes(chair));
    if (!free) return null;
    chairs.set(id, free);
  }
  return chairs;
}
/** What has to be known before anybody sits down, or null when this room cannot be played here: its set is not built, or its table has not chairs enough. */
function plannedFor({ room, library, vary = [], ...more }) {
  const stages = partsIn(varied(room, vary)).map((_, part) => stageOf(room, library, { part, vary })), where = CHAIRS[stages[0].set], chairs = where && chairsFor(stages, where.theirs);
  return chairs ? { notes: [], ...more, room, library, vary, stages, where, chairs } : null;
}
/** Can a talk in this room be held in the town? @param {string[]} [vary] what is different this time: it may be held somewhere else then */
export const isHeldHere = (room, library, vary = []) => Boolean(plannedFor({ room, library, vary }));

/** @param {object} o  places: see place.js; looks: how everybody looks; slips: see slips.js; walker: the visitor's body; house: which house it is in; reads: may the slips be read just now?;
 *  ended: hears 'stop' or 'danger', or 'nobody' when somebody could not come; hears: gives whoever understands more than the rules do just now, as for the round table;
 *  finished: hears `{ room, library, vary, card, notes, known, …, play, opening, mark, earlier, table: null, follows }` whenever a part is over, the visitor has got up or gone, and at `keep`;
 *  dark: shows a line in the dark and what there is to read under it, null when it is light again; empty: everybody at the other tables goes home; listeners: hears `{ to }` while somebody listens, with the name of whoever waits for an answer, and null when nobody does */
export function createAppointment({ places, looks, slips, walker, house, reads, ended = () => {}, hears = () => null, finished = () => {}, dark = () => {}, empty = () => {}, listeners = () => {}, seed = 'appointment', mode = 'typed' }) {
  const r = random(`${seed}/appointment`);
  let plan = null, place = null, phase = 'none', part = 0, talk = null, earlier = [], talks = 0; // phase: 'waits' for the visitor to sit down, 'runs', 'leaves' once they have walked away, 'done' when the others have gone
  let wait = 0, cut = null, over = null, hushed = 0, there = '', back = null, sits = false, told = null, writing = false; // cut: while it is dark, { past, lasts, then, lit, story, begun, isDone, isLost }; over: a sign after which nobody speaks; there: who sits there now; back: the moment to which the visitor returns, see `again`

  const seated = () => Boolean(place) && places.seat?.room === place.room && places.seat.to.id === plan.where.yours;
  const chair = () => place.seats.find(({ id }) => id === plan.where.yours), away = () => Math.hypot(walker.position.x - chair().x, walker.position.z - chair().z);
  const lookOf = ({ id, look }) => looks[look ?? id] ?? looks[ANYBODY], inPart = (n) => plan.stages[n].people;
  const nameOf = (id) => plan.stages.flatMap(({ people }) => people).find((one) => one.id === id)?.name ?? '';
  const everybody = (act) => { for (const person of place?.people.values() ?? []) act(person); };
  const isHeld = () => Boolean(cut) || ['runs', 'leaves', 'done'].includes(phase);

  // ---- who sits there ----
  /** The people of a part take their chairs. Only while it is dark: nobody walks in or out. */
  async function takeChairs(people) {
    const ids = people.map(({ id }) => id).join();
    if (ids === there) return;
    there = '';
    await place.change(people.map((one) => ({ id: one.id, look: lookOf(one), seat: plan.chairs.get(one.id) })));
    there = ids;
  }
  /** The room is there with empty chairs. @returns {Promise<boolean>} false: something else has been chosen meanwhile */
  async function opens(mine) {
    const { where, stages } = mine, all = new Map(stages.flatMap(({ people }) => people).map((one) => [one.id, { id: one.id, look: lookOf(one), table: true }]));
    Promise.resolve(places.expect?.([...all.values()])).catch(() => {}); // they are made while the visitor walks over; whoever cannot be made early is made in the dark
    const mineThere = await places.enter({ set: stages[0].set, table: where.table, people: [], you: { seat: where.yours }, beside: true });
    if (plan !== mine) { mineThere.leave(); return false; }
    place = mineThere; there = '';
    return true;
  }
  /** Nothing is planned any more. The room is given back once the visitor is out of it. */
  function ends({ leave = true } = {}) {
    const wasHeld = isHeld();
    talk?.hush();
    if (cut) dark(null);
    if (leave) place?.leave();
    back?.ok(false);
    plan = place = talk = cut = over = back = null; phase = 'none'; part = 0; earlier = []; wait = hushed = 0; writing = sits = false;
    if (wasHeld) slips.clear();
    tell();
  }

  // ---- one part after another ----
  const says = (event) => slips.say({ ...event, name: nameOf(event.who), cloth: lookOf(inPart(part).find(({ id }) => id === event.who) ?? { id: event.who })?.top });
  function starts(o) {
    talk = createTalk({ ...o, people: place.people, slips, says, r, hear: (level) => place?.hear?.(level), hears, ends: stops });
    phase = 'runs'; sits = true;
    if (!talk.here) talk.does('sits-down');
    if (writing) talk.writes(true);
  }
  async function begins(next) {
    const { room, library, vary, card, notes, known } = plan, mine = plan, last = talk;
    if (last) earlier = [...earlier, { play: last.play, opening: last.opening }];
    talk = null; // whoever sat there goes
    await takeChairs(inPart(next));
    if (plan !== mine) return;
    part = next;
    starts({ opening: castRoom(room, library, { seed: `${seed}/${talks++}`, part, mode, vary, card, notes, known: known?.length ? new Set(known) : undefined, before: last?.state }), mark: last?.mark });
  }
  async function returns({ opening, from, mark, earlier: before = [] }) {
    const mine = plan;
    talk = null;
    await takeChairs(inPart(opening.room.part));
    if (plan !== mine) return;
    part = opening.room.part; earlier = before;
    starts({ opening, from, mark });
  }
  const isLast = () => part + 1 >= plan.stages.length;
  function tellsEnd({ follows = false } = {}) {
    if (!talk) return;
    const { stages, where, chairs, story, ...cast } = plan;
    finished({ ...cast, play: talk.play, opening: talk.opening, mark: talk.mark, earlier, table: null, follows });
  }
  /** It gets dark with a line, something is done while nobody sees it, and it is light again when that is done and there was time to read the line.
   *  story: what else there is to read. Whoever has read it need not wait, see `goOn` */
  function darkens(text, then, { lit = () => { wait = FIRST; }, story = '' } = {}) {
    cut = { past: 0, lasts: DARK + (story.match(/\S+/g)?.length ?? 0) / READS, then, lit, story, begun: false, isDone: false, isLost: false };
    dark(text, story);
  }
  function inTheDark(dt, sat) {
    const mine = cut;
    cut.past += sat ? dt : Infinity; // whoever gets up in the dark wants to see where they go
    if (!cut.begun && cut.past > FADES) {
      cut.begun = true;
      Promise.resolve().then(cut.then).catch((error) => { console.warn(`Nobody can come: ${error.message}`); mine.isLost = true; }).then(() => { mine.isDone = true; });
    }
    if (cut.past < cut.lasts || !cut.isDone) return;
    cut = null; dark(null);
    if (mine.isLost) { ends(); ended('nobody'); } else mine.lit();
  }
  /** The visitor sits there: whoever they have come for is there as well when it is light again. */
  function arrives() {
    const [first] = plan.stages, to = back;
    if (!to) { darkens(first.cut?.text ?? hourOf(first.hour), () => begins(0), { story: plan.story }); return; }
    darkens(AGAIN, () => returns(to), { lit: () => { back = null; talk.repeats(); talk.writes(true); to.ok(true); } });
  }
  /** The last words of this part have been heard. */
  function closes() {
    if (!goesOn(talk.over) || isLast()) { darkens(ALONE, async () => { talk.hush(); tellsEnd(); talk = null; phase = 'done'; await takeChairs([]); }); return; }
    const next = plan.stages[part + 1].cut;
    darkens(next?.text ?? LATER, () => { talk.hush({ keep: true }); tellsEnd({ follows: true }); slips.clear(); if (next?.empty) empty(); return begins(part + 1); });
  }

  // ---- when they are asked to stop ----
  /** After a stop the visitor may want to hear them after all, and then the same talk goes on. After a sign of danger nothing of it is told to anybody. */
  function stops(sign) {
    over = sign;
    talk.hush();
    if (sign === 'stop') { hushed = HUSHED; everybody((person) => person.look('table')); } else talk = null;
    ended(sign);
  }
  function resumes() { over = null; hushed = 0; everybody((person) => person.look(null)); }

  // ---- the visitor ----
  /** The interface hears of it only when something is different. */
  function tell() {
    const to = talk && sits && phase === 'runs' && !over && !cut ? (talk.asks ? nameOf(talk.asks) : '') : null;
    if (to !== told) listeners((told = to) === null ? null : { to });
  }
  /** Whoever gets up beside their chair has not left: the others look up, and go on. Sitting down again after a stop is asking for them. */
  function moves(sat) {
    sits = sat;
    if (!talk) return;
    if (sat && over === 'stop') resumes();
    if (!talk.over) talk.does(sat ? 'sits-down' : 'gets-up');
    if (sat) return;
    if (over) talk.hush();
    tellsEnd({ follows: true });
  }
  /** What was said until then lies on the visitor's sheet. Whoever is still there may say something to somebody who goes. */
  function goesAway() {
    if (!talk || over || talk.over) { if (over === 'stop') talk.does('leaves'); tellsEnd(); ends(); return; }
    talk.does('leaves');
    tellsEnd();
    phase = 'leaves';
  }
  /** A picture while the talk goes on, or after they have been asked to stop. */
  function plays(dt, sat) {
    if (sat !== sits) moves(sat);
    if (!sat && away() > AWAY) { goesAway(); return; }
    if (over) { if (hushed > 0 && (hushed -= dt) <= 0) everybody((person) => person.look(null)); return; }
    if (wait > 0) wait -= dt;
    talk.update(dt, { rests: wait > 0 });
    if (talk.over && sat) closes();
  }
  function goes(dt) {
    if (house() === place.house && !talk.over) { talk.update(dt); return; }
    tellsEnd();
    ends();
  }

  return {
    /** @param {{room:object, library:object, vary?:string[], card?:object, notes?:string[], known?:string[], story?:string}} cast  what is played, and whatever else `finished` shall hear again. story: what the visitor has to know
     *    before the first word, when they have read it nowhere else
     *  @param {()=>(boolean|Promise<boolean>)} [way]  takes the visitor as far as the house while the room is prepared; false: they have gone somewhere else
     *  @returns {Promise<boolean>} true: the visitor sits there. false: they have stopped on the way, and the free chair waits for them; or this room cannot be held here */
    async make(cast, way = () => true) {
      const mine = plannedFor(cast);
      if (!mine) return false;
      ends();
      plan = mine; phase = 'waits';
      const opened = opens(mine), came = way();
      return (await opened) && (await came) !== false && plan === mine && place.you.sit();
    },
    /** Nobody comes any more. */
    cancel: () => { if (plan) ends(); },
    get active() { return Boolean(plan); }, get talk() { return talk; }, get place() { return place; }, get part() { return part; }, get plan() { return plan; },
    /** Is the visitor with somebody here? As long as their chair only waits for them they are not, and the round table is heard as always. */
    get isHeld() { return isHeld(); },
    /** Has the visitor asked them to stop, and still sits there? */
    get stopped() { return over === 'stop' && sits; },
    get runs() { return Boolean(cut) || (phase === 'runs' && !over); },
    /** Is there something to read in the dark, and time left for it? */
    get introduces() { return Boolean(cut?.story) && cut.past < cut.lasts; },
    /** Does the visitor sit there alone again? */
    get spent() { return phase === 'done'; },
    /** Whom this chair waits for: `with Ruben`, or null for any other chair. */
    awaits: (room, id) => (place?.room === room && id === plan.where.yours && !sits && ['waits', 'runs'].includes(phase) ? `with ${inPart(part).map(({ name }) => name).join(' and ')}` : null),
    /** Is this chair kept for somebody who has not come yet? At this table the visitor has a chair of their own, and no other is offered to them. */
    keeps: (room, id) => place?.room === room && phase !== 'done' && id !== plan.where.yours && place.seats.some((seat) => seat.id === id && seat.table === plan.where.table),
    /** Seconds since the last picture: a talk goes by the clock on the wall, however slowly the computer draws. */
    update(real) {
      const dt = Math.min(real, LONGEST);
      if (place?.gone) ends({ leave: false }); // the chairs were asked for by somebody else
      if (!place) return;
      const sat = seated();
      if (cut) { talk?.update(dt, { rests: true }); inTheDark(dt, sat); }
      else if (phase === 'waits') { if (sat) arrives(); }
      else if (phase === 'runs') plays(dt, sat);
      else if (phase === 'leaves') goes(dt);
      else if (phase === 'done' && !sat) ends();
      tell();
      if (isHeld()) slips.update(dt, place.people, reads(), writing);
    },
    say(text) {
      if (over === 'danger') { ended(over); return { ok: true, message: '', text: '' }; } // the numbers once more, never `nobody hears you`
      if (over) return { ok: false, message: 'They have stopped. “Go on” lets them speak again.' };
      if (!talk || cut || phase !== 'runs') return { ok: false, message: 'Nobody is near enough to hear you.' };
      const sign = talk.say(text);
      wait = 0; writing = false;
      if (sign) stops(sign);
      return { ok: true, message: '', text: sign ? '' : text };
    },
    writes(on) { writing = on; if (!over && phase === 'runs') talk?.writes(on); },
    /** Tells the talk as far as it is, while it goes on: whoever closes the page now has not lost it. */
    keep() { if (phase === 'runs') tellsEnd({ follows: true }); },
    /** The visitor has read what stands in the dark, or wants to hear them after all. Then the last words are said once more, unless they were the visitor's own. @returns {boolean} false: nobody has stopped */
    goOn() {
      if (cut?.story) { cut.lasts = 0; return true; }
      if (over !== 'stop' || !seated()) return false;
      resumes();
      wait = talk.last === VISITOR ? 0 : talk.repeats() + REPEATED;
      return true;
    },
    /** Back to an earlier moment: the room is put up again if it has gone, it gets dark once the visitor sits there, and the last words before that moment are said once more.
     *  @param {{opening:object, from:object[], mark?:any, earlier?:object[], cast:object}} o  as for the round table; cast.library: where the room comes from
     *  @returns {Promise<boolean>} false: that is not possible, or the visitor has stopped on the way. Then the moment waits for them on their chair */
    async again(o, way = () => true) {
      const mine = plannedFor({ ...o.cast, known: o.opening.known ? [...o.opening.known] : undefined });
      if (!mine) return false;
      const stays = Boolean(place) && !place.gone && plan.room.id === mine.room.id;
      if (stays) { talk?.hush(); if (cut) dark(null); back?.ok(false); talk = cut = over = null; earlier = []; } else ends();
      plan = mine; phase = 'waits';
      const returned = new Promise((ok) => { back = { ...o, ok }; }), opened = stays || opens(mine), came = stays || way(); // whoever still sits there is taken nowhere
      if (!(await opened) || (await came) === false || plan !== mine || !(seated() || await place.you.sit())) return false;
      return returned;
    },
  };
}
