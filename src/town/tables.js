// Whom the visitor sits with: the four at the round table (evening.js), or whoever has come for them alone (evening/appointment.js). Both companies may be there at once, and one of them has the visitor.
// No page and no picture in here, so a test can go from one table to the other in numbers.
//   const tables = createTables({ places, library, looks, slips, walker, house, eyes, comes });   tables.update(real);   await tables.plays({ room, library });   tables.say('Hello.');
import { stageOf } from '../../sim/room.js';
import { createAppointment, isHeldHere } from './evening/appointment.js';
import { createEvening } from './evening.js';

/** @param {object} o  what `createEvening` takes, without `reads`; eyes: which house the visitor's eyes are in; comes: `(house) => Promise<boolean>` takes the visitor there, false when they have gone somewhere else;
 *  ended: hears 'stop', 'danger', or 'nobody' when somebody could not come */
export function createTables({ eyes, comes, ended = () => {}, ...o }) {
  const { places, seed = 'town' } = o;
  // Whoever is in danger is entertained at no table: nobody comes any more, and the others are quiet as well.
  const evening = createEvening({ ...o, reads: () => eyes() === 'bar', ended: (sign) => { if (sign === 'danger') appointment.cancel(); ended(sign); } });
  const appointment = createAppointment({ ...o, seed: `${seed}/two`, reads: () => eyes() === appointment.place?.house, empty: () => evening.goHome(), ended: (sign) => { if (sign === 'danger') evening.hushes(); ended(sign); } });
  const table = () => (appointment.isHeld ? appointment : evening), isRound = ({ room }) => room.id === evening.room;
  const houseOf = ({ room, library, vary }) => places.houseOf(stageOf(room, library, { vary }).set);
  /** Does the visitor sit with the four? */
  const isWithThem = () => Boolean(places.seat && evening.place) && places.seat.room === evening.place.room && places.seat.to.table === evening.place.table;

  return {
    evening, appointment,
    /** Seconds since the last picture. */
    update(real) { appointment.update(real); evening.update(real, { elsewhere: appointment.isHeld }); },
    say: (text) => table().say(text), writes: (on) => table().writes(on), goOn: () => table().goOn(),
    /** Whoever closes the page now has not lost what was said. */
    keep() { evening.keep(); appointment.keep(); },
    /** Has the visitor asked them to stop, and still sits there? Does a talk go on with them? Has everything been said that the four had tonight, and they still sit there? */
    get stopped() { return table().stopped; }, get runs() { return table().runs; }, get spent() { return !appointment.isHeld && evening.spent && isWithThem(); },

    /** Does the visitor read in the dark whom they have come for? `goOn` ends it. */
    get introduces() { return appointment.introduces; },

    /** Does somebody have this chair, or is it kept for somebody? */
    taken: (room, seat) => places.taken(room, seat.id) || appointment.keeps(room, seat.id),
    /** Who sits at the table of a free chair, or waits there for the visitor: `{ title, asks }`, or null. asks: the talk for which something may be asked beside this chair */
    company(room, seat) {
      const awaited = appointment.awaits(room, seat.id), there = places.at(room, seat.table), isTheirs = Boolean(there) && there === evening.place;
      return awaited ? { title: awaited, asks: null } : there ? { title: evening.names(there), asks: isTheirs && !evening.tonight?.guessed ? evening.first : null } : null;
    },

    /** In which house a talk in this room can be had, or null when the town has no place for it. */
    holds: (room, library, vary = []) => (isRound({ room }) ? 'bar' : isHeldHere(room, library, vary) ? houseOf({ room, library, vary }) : null),
    /** A talk that the visitor has chosen: whoever they want to see comes, and they are taken there. @param {{room:object, library:object, vary?:string[], card?:object, notes?:string[], known?:string[]}} cast  whatever else is in it comes back in `finished`
     *  @returns {Promise<boolean>} whether they sit there */
    async plays(cast) {
      if (!isRound(cast)) return appointment.make(cast, () => comes(houseOf(cast)));
      appointment.cancel();
      evening.expects(cast);
      return (await comes('bar')) !== false && evening.sits();
    },
    /** Back to an earlier moment of a talk, see the two tables. */
    async again(o) {
      if (!isRound(o.cast)) return appointment.again(o, () => comes(houseOf(o.cast)));
      return (await comes('bar')) !== false && evening.again(o);
    },
  };
}
