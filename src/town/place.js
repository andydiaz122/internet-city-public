// Sitting down with people. `city.place` for the parts in features/, see docs/FEATURES.md.
//   const place = await city.place.enter({ set: 'bar', table: 'round', people: [{ id: 'ines', look, seat: 'round-2' }], you: { seat: 'round-5' } });
//   city.place.expect([{ id: 'mother', look }]);      said early, while the visitor still reads: they are made without anybody waiting for them
import { Group, Vector3 } from 'three/webgpu';
import { angleBetween } from '../player/angle.js';
import { createWardrobe } from './figures/wardrobe.js';
import { inTheWay } from './walk.js';

const BELOW = -30; // metres: people are drawn for the first time under the ground, where the pause that this costs shows nobody half made
// Where somebody can stand before they sit down: metres from the middle of the chair, radians from where it looks. Never before it, where the table is.
const BESIDE = Array.from({ length: 10 }, (_, i) => 0.6 + i * 0.05), ROUND = Array.from({ length: 49 }, (_, i) => Math.PI + ((i - 24) / 24) * (Math.PI * 2 / 3));
const SHOULDERS = 0.46; // metres that somebody who sits down keeps from the middle of every other chair
const BACK = 0.24; // metres behind the middle of the seat: whoever leans back has everybody at the table before them
const HIGHER = { stool: 0.29 }; // metres that one sits higher than on a chair
const LOOKED_AT = 0.24; // radians beside somebody's head within which one looks at them
const GLASS = 7; // metres: from nearer than this one sees through a window who sits inside
const INSIDE = 0.5; // of the way from the middle of the picture to its edge: no farther out is somebody who sits alone with the visitor

const point = new Vector3(), view = new Vector3(), look = new Vector3();
/** A table at which nobody sits, for as long as one company goes and the next one is made. */
const nobody = (room) => ({ room, group: new Group(), company: {}, people: new Map(), chairs: new Map(), heads: [] });

/** @param {{scene, camera, engine, materials, rig, walker, ways, rooms:Map<string,object>, setHouse, createCompany, at:(x:number,z:number)=>string|null}} o
 *  rooms: the houses with one room, by their ids; at: which house a point is in (doors.js); laid: hears which room the set house has put up, or null */
export function createPlaces({ scene, camera, engine, materials, rig, walker, ways, rooms, setHouse, createCompany, at, laid = () => {}, wardrobe = createWardrobe({ scene, materials }) }) {
  let current = null, seat = null, going = null, wanted = false; // going: until the company before this one is away; wanted: somebody waits for their chairs, so a moment in which the visitor looks elsewhere has to do
  const asked = new Set(), parties = new Set(), held = new Set(), waiting = new Set(), fromSets = []; // asked: companies that have been asked in and do not sit yet; parties: everybody who sits somewhere; held: what `enter` has given and nobody has given back; waiting: [question, answer]; fromSets: takes the furniture of the room that is up out of the way again

  /** Resolves with the first picture in which `ask` says yes. */
  const until = (ask) => new Promise((ok) => { if (ask()) ok(); else waiting.add([ask, ok]); });

  // ---- the visitor on a chair ----

  // Whoever is sent somewhere gets up first, whoever it is that sends them.
  const { goTo } = walker;
  walker.goTo = async (...where) => { if (seat) await stand(); return goTo(...where); };

  /** Where to stand before sitting down: behind the chair or at one of its sides, wherever one can get to, the nearest first. Nobody climbs over a neighbour. */
  function standFor(room, chair) {
    const { x, z, ry } = chair, others = room.seats.filter((s) => s.id !== chair.id);
    const past = (p, s) => { const dx = x - p.x, dz = z - p.z, k = Math.max(0, Math.min(1, ((s.x - p.x) * dx + (s.z - p.z) * dz) / (dx * dx + dz * dz))); return Math.hypot(p.x + dx * k - s.x, p.z + dz * k - s.z); };
    const spots = BESIDE.flatMap((away) => ROUND.map((turn) => new Vector3(x + Math.sin(ry + turn) * away, 0, z + Math.cos(ry + turn) * away)));
    const far = (p) => Math.hypot(p.x - walker.position.x, p.z - walker.position.z);
    const { reaches } = ways.within(walker.position);
    return spots.filter((p) => ways.free(p.x, p.z) && others.every((s) => past(p, s) > SHOULDERS)).sort((a, b) => far(a) - far(b)).find((p) => far(p) < 0.3 || reaches(p.x, p.z)) || null;
  }
  async function sit(room, to) {
    if (seat?.to === to) return true;
    if (seat) await stand();
    const spot = standFor(room, to);
    if (!spot || !(await walker.goTo(spot, { near: 0.12, face: new Vector3(to.x, 0, to.z) }))) return false;
    seat = { to, room };
    await rig.sit({ ...eyesOn(to), y: room.box.y0, ry: to.ry, eyes: 1.18 + (HIGHER[to.kind] || 0), first: firstLook(room, to) });
    return true;
  }
  const eyesOn = ({ x, z, ry }) => ({ x: x - Math.sin(ry) * BACK, z: z - Math.cos(ry) * BACK });
  /** How far beside straight ahead the first look from a chair goes. It takes in everybody, so it goes to the middle of a company. For one person it turns no further than it must:
   *  in a wide window one sees the room beside them, and in a narrow one at least them. */
  function firstLook(room, to) {
    const { ry, table } = to, { x, z } = eyesOn(to);
    const company = [...parties].filter((party) => party.room === room).flatMap(({ people, chairs }) => [...people].filter(([id]) => chairs.get(id).table === table).map(([, person]) => person.head()));
    const aside = company.map((head) => angleBetween(ry, Math.atan2(head.x - x, head.z - z)));
    if (aside.length === 1) { const most = Math.atan(Math.tan(rig.sides) * INSIDE); return aside[0] - Math.max(-most, Math.min(most, aside[0])); }
    return aside.length ? (Math.min(...aside) + Math.max(...aside)) / 2 : 0;
  }
  async function stand() {
    if (!seat) return;
    seat = null;
    const up = rig.rise();
    walker.place(walker.position, rig.yaw + Math.PI);
    await up;
  }

  // ---- people ----

  /** Can the visitor see any of these heads, or would they if somebody appeared there? */
  function seen(house, heads) {
    const p = camera.position, here = at(p.x, p.z);
    return heads.some((head) => {
      if (here !== house && Math.hypot(head.x - p.x, head.z - p.z) > GLASS) return false;
      view.copy(head).project(camera);
      return view.z < 1 && Math.abs(view.x) < 1.15 && Math.abs(view.y) < 1.3;
    });
  }
  /** Everybody on their chairs, but still under the ground. */
  async function invite(room, table, people, yours) {
    // Whoever has no chair of their own sits as far across from the visitor as they can: a neighbour is somebody whom one does not see.
    const across = (s) => (yours ? Math.hypot(s.x - yours.x, s.z - yours.z) : 0);
    const free = room.seats.filter((s) => (!table || s.table === table) && s.id !== yours?.id && !people.some(({ seat: id }) => id === s.id)).sort((a, b) => across(b) - across(a));
    const group = new Group(), there = new Map(), chairs = new Map(), heads = [];
    group.name = 'company';
    group.position.y = BELOW;
    scene.add(group);
    const company = await createCompany({ group, materials, engine, wardrobe }), party = { room, group, company, people: there, chairs, heads };
    parties.add(party);
    try {
      // Everybody gets a chair before anybody is made: so nobody takes one that somebody after them has asked for.
      for (const { id, seat: wish } of people) {
        const wished = room.seats.find((s) => s.id === wish);
        if (wished && [...chairs.values()].includes(wished)) throw new Error(`Two people have asked for the chair "${wish}": ${[...chairs].find(([, chair]) => chair === wished)[0]} and ${id}.`);
        const chair = wished || free.shift();
        if (!chair) throw new Error(`There is no chair left for ${id}.`);
        chairs.set(id, chair);
        heads.push(new Vector3(chair.x, room.box.y0 + 1.2, chair.z));
      }
      for (const { id, look: worn } of people) {
        const chair = chairs.get(id), person = company.seat({ id, look: worn, seat: chair, table: room.tables.find((t) => t.id === chair.table) || null, cup: room.cups?.(chair.id) });
        there.set(id, person);
        await arrived(person); // one after the other: to make somebody takes the computer a moment, and four such moments at once are a picture that stands still
      }
    } catch (error) { dismiss(party); throw error; } // nobody stays behind under the ground
    return party;
  }
  /** Everybody of a company goes, and what they were made of. */
  function dismiss(party) {
    for (const person of party.people.values()) person.leave();
    parties.delete(party);
    party.company.close?.();
    party.group.removeFromParent();
  }
  /** Has one of them this chair? */
  const sitsOn = (party, id) => [...party.chairs.values()].some((chair) => chair.id === id);
  /** Has the visitor left this space? Nobody stands in a room while it is taken down. */
  const outOf = (box) => () => { const { x, z } = walker.position; return !box || x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1; };
  /** Resolves when somebody is there from head to foot. */
  const arrived = (person) => (person.ready?.then ? person.ready : until(() => person.ready));

  // The furniture of a room that is put up stands in the way of whoever walks, until that room is gone.
  const falls = () => { while (fromSets.length) fromSets.pop()(); }, stands = (room) => { for (const print of inTheWay(room)) fromSets.push(ways.add(print)); };
  /** Puts up a room in the set house for somebody who only wants to see it. Nobody sits there, and no company elsewhere has to go. */
  async function show(set) {
    if (current?.house === 'set') await current.leave();
    await until(outOf(setHouse.room?.box));
    falls();
    const room = await setHouse.show(set, { before: async (built) => { stands(built); laid(built); } });
    return room;
  }
  /** @param {{set:string, table?:string, people?:{id:string, look:object, seat?:string}[], you?:{seat?:string}, beside?:boolean}} o  set: 'bar', 'home', or a room that the set house can put up;
   *  beside: whoever sits at another table, or in another house, stays there. Otherwise everybody goes for whoever comes */
  let queue = Promise.resolve(); // one company after the other, or two of them would sit on the same chairs
  function enter(what) { asked.add(what); const mine = queue.then(() => settle(what)).finally(() => { asked.delete(what); }); queue = mine.catch(() => {}); return mine; }
  async function settle(what) {
    const { set, table = null, people = [], you = {}, beside = false } = what, isReplaced = () => [...asked].some((one) => one !== what && !one.beside); // whoever has to go again at once need not appear
    const house = rooms.has(set) ? set : 'set', stays = beside && current && (current.house !== house || current.table !== table) ? current : null;
    let guests = null, chosen = null;
    const lay = async (room) => {
      const chairs = room.seats.filter((s) => !table || s.table === table);
      if (!chairs.length) throw new Error(`There is no table "${table}" in ${set}.`);
      chosen = room.seats.find((s) => s.id === you.seat) || chairs.find((s) => !people.some(({ seat: id }) => id === s.id));
      guests = await invite(room, table, people, chosen);
    };
    const planned = house === 'set' ? setHouse.plan?.(set) : null;
    if (planned) await lay(planned); // to make somebody takes a second or two: nobody has to look at a curtain for it
    wanted = true;
    await (current && !stays ? current.leave() : going);
    wanted = false;
    const seatThem = async (room) => { if (!guests) await lay(room); guests.room = room; stands(room); guests.group.position.y = 0; };
    if (house === 'set') { await until(outOf(setHouse.box)); falls(); }
    const room = house === 'set' ? await setHouse.show(set, { before: seatThem }) : rooms.get(house);
    if (!guests) { await lay(room); await until(() => isReplaced() || (!seen(house, guests.heads) && !(seat?.room === room && sitsOn(guests, seat.to.id)))); if (!isReplaced()) guests.group.position.y = 0; }
    if (house === 'set') laid(room);
    const place = {
      set, house, room, table, get people() { return guests.people; }, seats: room.seats, noise: room.noise,
      /** Have these chairs been given back, or has somebody else asked for them? */
      get gone() { return left !== null; },
      /** Somebody else sits here from now on, or nobody. Only while it is dark: whoever was there is gone at once, and nobody walks in. @param {{id:string, look:object, seat?:string}[]} others */
      async change(others) {
        dismiss(guests);
        guests = nobody(room);
        const next = await invite(room, table, others, chosen);
        if (left) { dismiss(next); return; } // the visitor has gone meanwhile, and nobody waits here any more
        next.room = room; next.group.position.y = 0;
        guests = next;
        if (seat?.room === room && seat.to.table === chosen?.table) rig.looks(firstLook(room, seat.to)); // the visitor sat there before them
      },
      /** How loud the visitor speaks, 0..1, true if nobody measures it, 0 when they have finished: the others listen to them as they listen to each other. */
      hear: (level) => guests.company.hear?.(level),
      /** Does one of the others sit there? */
      taken: (id) => [...guests.chairs.values()].some((chair) => chair.id === id),
      you: {
        get seated() { return seat ? seat.to.id : null; },
        /** Walks to a chair and sits down on it. Resolves false when there was no way. */
        sit: (id = chosen?.id) => { const to = room.seats.find((s) => s.id === id); if (!to) throw new Error(`There is no chair "${id}" in ${set}.`); return sit(room, to); },
        stand,
        /** Whose face the visitor looks at, or null. */
        facing() {
          camera.getWorldDirection(look);
          let best = null, least = LOOKED_AT;
          for (const [id, person] of guests.people) { const off = look.angleTo(point.copy(person.head()).sub(camera.position)); if (off < least) { best = id; least = off; } }
          return best;
        },
      },
      /** Where somebody's head is on the screen, in pixels from the upper left corner. */
      screen(id) {
        const person = guests.people.get(id);
        if (!person) return { x: 0, y: 0, visible: false };
        view.copy(person.head()).project(camera);
        const { width, height } = engine.size;
        return { x: ((view.x + 1) / 2) * width, y: ((1 - view.y) / 2) * height, visible: view.z < 1 && Math.abs(view.x) < 1 && Math.abs(view.y) < 1 };
      },
      /** The visitor gets up. The others stay on their chairs until nobody can miss them: in a house until the visitor has left it, in a set until they are out of the room. @param {{dark?:boolean}} o dark: nobody sees anything just now, so they go at once */
      leave({ dark = false } = {}) { return (left ||= going = disperse(dark)); },
    };
    let left = null;
    async function disperse(dark) {
      held.delete(place);
      if (current === place) current = stays && !stays.gone ? stays : null;
      if (seat?.room === room && (house === 'set' || !table || seat.to.table === table)) await stand();
      const { x0, z0, x1, z1 } = room.box, { position: p } = walker;
      if (house === 'set') {
        await until(() => p.x < x0 || p.x > x1 || p.z < z0 || p.z > z1);
        laid(null);
        await setHouse.clear();
        falls();
      } else await until(() => dark || ((wanted || at(p.x, p.z) !== house) && (guests.group.position.y < 0 || !seen(house, guests.heads))));
      dismiss(guests);
    }
    held.add(current = place);
    return place;
  }
  return {
    enter, show,
    /** The house that has this set: one with a room of its own, or the set house, which puts up everything else. */
    houseOf: (set) => (rooms.has(set) ? set : 'set'),
    /** Who will be needed soon. Resolves when they could sit down at once; nobody has to wait for that. @param {{id:string, look:object, table?:boolean}[]} people as for `enter`; table: false for somebody who will stand */
    expect: (people) => wardrobe.expect(people),
    get current() { return current; },
    /** Who sits at this table: what `enter` has given for it, or null. */
    at: (room, table) => [...held].find((one) => one.room === room && one.seats.some((s) => s.table === table && one.taken(s.id))) ?? null,
    /** Is a company on its way to its chairs? */
    get busy() { return asked.size > 0; },
    /** The chair the visitor sits on: { to, room }, or null. */
    get seat() { return seat; },
    sit, stand,
    /** Does somebody sit there, or are they on their way to that chair, or not yet gone from it? */
    taken: (room, id) => [...parties].some((party) => party.room === room && sitsOn(party, id)),
    /** For every picture. eyes: where the visitor's are */
    update(dt, t, eyes) {
      for (const party of parties) party.company.update(dt, t, eyes);
      wardrobe.update(t);
      for (const one of waiting) if (one[0]()) { waiting.delete(one); one[1](); }
    },
  };
}
