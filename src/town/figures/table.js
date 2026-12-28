// People who sit and stand together in a room.
//   const company = await createCompany({ group, materials });
//   const margo = company.seat({ id: 'margo', look: LOOKS.margo, seat, table, cup });   seat and table as a room gives them; cup: what a room says stands there, or null
//   margo.look('you'); margo.speak(0.6); margo.play('laugh');
//   company.update(dt, t, eyes);                                                          every picture; eyes: where the visitor's are
// Somebody who has not been told where to look attends by themselves: to whoever speaks most of the time, to the others now and then, to the table.
// How long, how often and in which order people look, nod and take the word was measured by others; the numbers are in docs, "How a group talks".
import { Group, Matrix4, Vector3 } from 'three/webgpu';
import { Batch } from '../../geometry/batch.js';
import { linear } from '../../geometry/colour.js';
import { random } from '../../geometry/random.js';
import { turned } from '../../geometry/shapes.js';
import { createHero } from '../../people/hero.js';
import { compileBeside } from '../../people/visitors/compile.js';
import { createFigures } from '../../people/visitors/figure.js';

/** What a hand has to know of a glass: half its width where one takes hold of it, how high that is, how tall it is, half its opening. */
const CUPS = {
  pint: { radius: 0.0372, high: 0.072, tall: 0.151, rim: 0.0408 }, wine: { radius: 0.0355, high: 0.126, tall: 0.198, rim: 0.034 },
  tumbler: { radius: 0.0392, high: 0.046, tall: 0.087, rim: 0.041 }, tea: { radius: 0.0385, high: 0.044, tall: 0.067, rim: 0.0415 }, beaker: { radius: 0.0365, high: 0.047, tall: 0.096, rim: 0.0385 },
};
const APART = 2.4; // seconds between two people who shift their weight: a table that moves as one is a machine
const SPOKEN = 0.03, PAUSE = 0.32; // louder than this is a voice; quiet for so long is the end of what was said
// How often a listener turns to the speaker and to each of the others, and a speaker to each of the others and to the table; what is left belongs to whoever they answer.
// After the short glances away (motion/eyes.js) that makes 62 of 100 seconds on the speaker, and 40 on whoever is answered, 12 on each of the others.
const SHARE = { first: 0.74, speaker: 0.38, other: 0.16, rest: 0.45 }, SPEAKS = { other: 0.145, down: 0.19 }; // first: when somebody new begins most people turn to them before they look round

/** How far before a seat the edge of a table is, for something `x` metres to the left of whoever sits there. */
export function edgeOf(table, seat) {
  const f = [Math.sin(seat.ry), Math.cos(seat.ry)], l = [f[1], -f[0]], turn = table.ry || 0, c = Math.cos(turn), n = Math.sin(turn), dx = seat.x - table.x, dz = seat.z - table.z;
  const flat = (x, z) => [x * c - z * n, x * n + z * c], [px, pz] = flat(dx, dz), [fx, fz] = flat(...f), [lx, lz] = flat(...l);
  return (x) => {
    const ox = px + lx * x, oz = pz + lz * x;
    if (table.r) { const along = -(ox * fx + oz * fz), off = ox * ox + oz * oz - along * along; return along - Math.sqrt(Math.max(0, table.r * table.r - off)); }
    let near = -Infinity;
    for (const [o, d, half] of [[ox, fx, table.w / 2], [oz, fz, table.d / 2]]) if (Math.abs(d) > 1e-4) near = Math.max(near, (-Math.sign(d) * half - o) / d);
    return near;
  };
}

/** @param {{group:Group, materials:object, make?:typeof createHero, seed?:string, wardrobe?:object}} o group: where the bodies hang, in the coordinates of the town;
 *  wardrobe: who has been made already, see wardrobe.js */
export async function createCompany({ group, materials, make = createHero, seed = 'company', wardrobe = null }) {
  const bodies = new Group(), r = random(seed), people = new Map(), point = new Vector3(), held = new Matrix4();
  bodies.name = 'people at a table'; bodies.userData.bake = false;
  group.add(bodies);
  const compiling = compileBeside((object) => { for (let o = object; o; o = o.parent) if (o === bodies) return true; return false; });
  const watch = (renderer) => compiling.watch(renderer);
  const you = { id: 'you', voice: 0, spoke: -9, began: -9, since: 0 }, eyes = new Vector3(0, 1.5, 0);
  let now = 0, shifted = -9, speaker = null, before = null, lamp = false;

  /** @param {{id:string, look:object, seat:{x:number, y:number, z:number, ry:number, kind:string, h?:number}, table?:{x:number, z:number, r?:number, w?:number, d?:number, h:number}|null, cup?:{matrix:Matrix4, kind:string, move?:(m?:Matrix4)=>void}|null}} o
   *  seat.y: the floor below it; kind: 'chair' 'stool' 'bench' 'armchair', or 'stand'; table.h: above that floor */
  function seat({ id, look, seat: place, table = null, cup }) {
    const own = look.look || look, manner = { mood: 0.06, lively: 0.5, habits: [], ...own.manner }, stands = place.kind === 'stand', edge = table && edgeOf(table, place), mine = random(`${seed}/${id}`);
    // Everybody has a wardrobe of their own with one body in it: a face belongs to one person, and nobody who comes later may get it.
    const body = wardrobe && (wardrobe.take(id, own, Boolean(table)) || wardrobe.made(id, own, Boolean(table), bodies, compiling));
    const figures = body?.figures || createFigures({ group: bodies, materials, compiling, make: (o) => make({ ...o, atTable: Boolean(table) }) }), figure = body?.figure || figures.figure(own, id);
    let settled; const arrived = new Promise((ok) => { settled = ok; });
    const p = { id, own, place, table, figure, manner, cup, stands, there: false, ready: false, r: mine, voice: 0, began: -9, spoke: -9, since: 0, told: null, choice: null, until: 0, next: mine.range(4, 16), nod: mine.range(3, 9), sip: mine.range(14, 60), head: new Vector3(place.x, place.y + (stands ? 1.6 : 1.2), place.z), frame: new Matrix4().makeRotationY(place.ry).setPosition(place.x, place.y, place.z), aside: 0, drinks: false };
    people.set(id, p);
    if (cup === undefined && table && !stands) p.cup = beaker(p);
    Object.assign(p, { arrive() {
      const { hero } = figure;
      p.there = true;
      bodies.add(hero.group);
      for (const piece of hero.group.children) piece.onBeforeRender = watch; // the first one that is drawn brings the renderer
      hero.group.position.set(place.x, place.y, place.z); hero.group.rotation.set(0, place.ry, 0); hero.group.visible = true;
      hero.move({ speed: 0, turn: 0 }); hero.light(lamp);
      const sits = hero.sit({ seat: stands ? null : { kind: place.kind, h: place.h, table: table && { h: table.h, edge } }, manner });
      if (p.cup && !stands) { const shape = CUPS[p.cup.kind] || CUPS.beaker, home = point.setFromMatrixPosition(p.cup.matrix).applyMatrix4(held.copy(p.frame).invert()).toArray(); hero.give({ ...shape, home }); for (const [i, name] of (manner.hands || []).entries()) if (name === 'glass') hero.shift({ hands: [i ? null : name, i ? name : null] }); }
      hero.show({ smile: manner.mood });
      return sits;
    }, arrived() { p.ready = true; settled(); }, leave() { if (!people.delete(id)) return; p.cup?.move?.(); p.cup?.remove?.(); if (body) { body.ready = p.ready; wardrobe.give(body); } else { figures.close(); figure.leave(); } } });
    return {
      id,
      /** Whether the body is there, dressed and sits. `arrived` is a promise of the same. */
      get ready() { return p.ready; }, arrived,
      /** @param {number|boolean} level how loud the voice is just now; true: somebody speaks and nobody measures it */
      speak(level) { p.voice = level === true ? -1 : Math.max(0, Math.min(1, Number(level) || 0)); },
      /** @param {'you'|'table'|'away'|string|Vector3|null} at null: wherever they like */
      look(at) { p.told = at ?? null; if (at === 'away') p.aside = (mine.chance(0.5) ? 1 : -1) * mine.range(0.7, 1.1); },
      show(o) { figure.hero?.show({ ...o, ...(o?.smile !== undefined && { smile: Math.max(o.smile, o.smile < 0 ? o.smile : manner.mood) }) }); },
      play(name) { return Boolean(figure.hero?.act(name)); },
      /** Between the eyes, in the world. */
      head: () => p.head.clone(),
      leave: p.leave,
    };
  }

  /** What stands before somebody when the room has put nothing there. */
  function beaker({ id, place, table }) {
    const c = Math.cos(place.ry), n = Math.sin(place.ry), x = -0.25, z = edgeOf(table, place)(x) + 0.15, batch = new Batch();
    batch.add('wood_painted', turned([[0.0001, 0.004], [0.0335, 0], [0.0355, 0.004], [0.0385, 0.094], [0.0375, 0.096], [0.0362, 0.094], [0.0338, 0.07], [0.0001, 0.069]], 28), { tint: linear(random(id).pick(['#d9cdb4', '#7f8f86', '#a7583a', '#c4a35a'])), grime: 0.04 });
    const glass = batch.build(materials, { name: `glass of ${id}` }), matrix = new Matrix4().makeTranslation(place.x + c * x + n * z, place.y + table.h + 0.001, place.z - n * x + c * z);
    glass.matrixAutoUpdate = false; glass.matrix.copy(matrix); bodies.add(glass);
    return { kind: 'beaker', matrix, move(to = matrix) { glass.matrix.copy(to); glass.matrixWorldNeedsUpdate = true; }, remove() { glass.removeFromParent(); } };
  }

  const speaks = (p) => p.voice !== 0;
  /** Whom somebody attends to who has not been told, and for how long. */
  function attend(p) {
    const others = [...[...people.values()].filter((o) => o !== p).map((o) => o.id), 'you'], dice = p.r(), who = speaker && speaker !== p.id ? speaker : null;
    if (who) { // listening
      const rest = others.filter((o) => o !== who), often = p.new ? SHARE.first : SHARE.speaker;
      p.new = false;
      if (dice < often) return [who, p.r.range(2.4, 6)];
      if (dice < often + SHARE.other * rest.length && rest.length) return [p.r.pick(rest), p.r.range(0.9, 2.0)];
      return down(p, rest, 0.9, 2.2);
    }
    if (speaker === p.id) { // speaking: mostly to whoever spoke before, and to each of the others
      const rest = others.filter((o) => o !== before), to = others.includes(before) ? before : p.r.pick(others);
      if (dice < SPEAKS.other * Math.min(3, rest.length)) return [p.r.pick(rest), p.r.range(1.0, 2.4)];
      return dice > 1 - SPEAKS.down ? down(p, others, 0.7, 1.4) : [to, p.r.range(1.4, 3)];
    }
    // Nobody speaks. One looks at whoever did, at the table, at somebody else who might begin.
    if (dice < SHARE.rest && others.includes(before)) return [before, p.r.range(1.6, 3.4)];
    return dice < 0.72 ? [p.r.pick(others), p.r.range(1.2, 2.6)] : down(p, others, 1.6, 3.6);
  }
  /** At the table, unless somebody else does that already: a table where all look down has had bad news. */
  function down(p, others, least, most) { const taken = [...people.values()].some((o) => o !== p && o.told === null && o.choice === 'table'); return [taken && others.length ? p.r.pick(others) : 'table', p.r.range(least, most)]; }

  function where(p) {
    let at = p.told;
    if (at === null) {
      if (now > p.until || (p.choice !== 'table' && p.choice !== 'you' && !people.has(p.choice))) { const [who, seconds] = attend(p); p.choice = who; p.until = now + seconds; }
      at = p.choice;
    }
    if (at === 'you') return [point.copy(eyes), { who: 'you', face: true, visitor: true }];
    if (people.has(at) && at !== p.id) return [point.copy(people.get(at).head), { who: at, face: true }];
    if (at?.isVector3) return [point.copy(at), { who: at }];
    const { place, table } = p, s = Math.sin(place.ry), c = Math.cos(place.ry);
    if (at === 'away') { const a = place.ry + p.aside; return [point.set(place.x + Math.sin(a) * 4, p.head.y + 0.1, place.z + Math.cos(a) * 4), { who: `away ${p.aside}` }]; }
    // Across the table rather than at one's own hands: the lids of somebody who looks straight down seem closed.
    const far = table ? edgeOf(table, place)(0) + 0.42 + 0.2 * Math.sin(p.next) : 1.1, x = 0.28 * Math.sin(p.next * 2.3);
    return [point.set(place.x + s * far + c * x, place.y + (table ? table.h + 0.03 : 0.4), place.z + c * far - s * x), { who: 'table' }];
  }

  /** Who has the word: whoever began last of those who speak. Everybody hears it a little later than the others. */
  function hear(dt) {
    let has = null;
    for (const o of [you, ...people.values()]) {
      if (speaks(o)) { if (o.since > PAUSE || o.began < 0) { o.began = now; } o.since = 0; o.spoke = now; } else o.since += dt;
      if (o.since <= PAUSE && o.began >= 0 && (!has || o.began > has.began)) has = o;
    }
    const id = has?.id ?? null;
    if (id === speaker) return;
    if (speaker) { // somebody has finished: one of the others nods, two times in three, if it was more than a word
      const done = speaker === 'you' ? you : people.get(speaker);
      before = speaker;
      if (done && done.spoke - done.began > 1.3) { const near = [...people.values()].filter((p) => p !== done && !speaks(p) && p.there); if (near.length && r.chance(0.65)) r.pick(near).nod = r.range(0.05, 0.4); }
    }
    speaker = id;
    for (const p of people.values()) if (p.id !== id && id) { p.new = true; p.until = Math.min(p.until, now + p.r.range(0.12, 0.85)); } else if (p.id === id) p.until = Math.min(p.until, now + p.r.range(0, 0.5));
  }

  /** Weight shifts, nods, a sip: what nobody has to order. Never two people at the same moment. */
  function live(p, dt) {
    const { hero } = p.figure, { manner } = p, busy = speaks(p) || p.since < 1;
    if (now > p.next && now - shifted > APART) {
      shifted = now; p.next = now + p.r.range(10, 30) * (1.25 - 0.5 * manner.lively);
      const hands = manner.habits.length && p.r.chance(0.55) ? p.r.pick(manner.habits) : null;
      hero.shift({ side: p.r.range(-1, 1), lean: (manner.lean || 0) + p.r.range(-0.22, 0.22), feet: [p.r.range(-0.07, 0.07), p.r.range(-0.07, 0.07)], hands, seconds: p.r.range(1.2, 1.9) });
    }
    p.nod -= dt;
    if (p.nod < 0) { p.nod = p.r.range(5, 13) / (0.6 + manner.lively); if (!busy && speaker && speaker !== p.id) { hero.act('nod'); if (p.r.chance(0.3)) hero.show({ smile: manner.mood + p.r.range(0.12, 0.35) }); } }
    p.sip -= dt;
    if (p.sip < 0) { p.sip = p.r.range(35, 95); if (!busy && p.cup && now - (company.drank ?? -9) > 5) { company.drank = now; hero.act('drink'); } }
    // Whoever speaks says some of it with a hand.
    if (speaks(p) && (p.gesture = (p.gesture ?? p.r.range(0.3, 1.6)) - dt) < 0) { p.gesture = p.r.range(2.6, 7) / (0.6 + manner.lively); hero.act('gesture'); }
  }

  const company = {
    people, compiling, seat,
    /** The word is with the visitor, or not: then everybody listens to them as they listen to each other. @param {number|boolean} level as for a person */
    hear(level) { you.voice = level === true ? -1 : Math.max(0, Number(level) || 0); },
    /** Who has the word: an id, 'you', or null. */
    get speaker() { return speaker; },
    /** The soft lamp on every face, for a room whose light does not reach them. */
    light(on) { lamp = on; for (const p of people.values()) p.figure.hero?.light(on); },
    /** Whether everybody is there. */
    get ready() { return [...people.values()].every((p) => p.ready); },
    /** @param {number} dt @param {number} t @param {Vector3} visitor where the visitor's eyes are */
    update(dt, t, visitor) {
      now += dt;
      if (visitor) eyes.copy(visitor);
      hear(dt);
      let unpacked = false; // one after the other: whatever is drawn for the first time keeps the picture waiting
      for (const p of people.values()) {
        const { hero } = p.figure;
        if (!hero) continue;
        if (!p.there) { p.sits = p.arrive(); p.sits.then(() => { p.taught = true; }); }
        if (!p.ready && !unpacked) { unpacked = true; if (p.figure.unpack(t) && p.taught) p.arrived(); }
        if (dt) live(p, dt);
        const [at, what] = where(p);
        hero.watch(at, what);
        hero.speak((p.voice < 0 ? murmur(now + p.next) : p.voice) * 0.82);
        hero.update(dt);
        const e = hero.eyes;
        if (e) p.head.set(e[0], e[1], e[2]).applyMatrix4(p.frame);
        // The glass goes where the hand is as long as it is off the table, and then back to its own place.
        if (p.cup?.move && !p.stands) { const up = hero.lifted && hero.glass(held); if (up) p.cup.move(up.premultiply(p.frame)); else if (p.drinks) p.cup.move(); p.drinks = Boolean(up); }
      }
    },
    close() { for (const p of [...people.values()]) p.leave(); compiling.close(); bodies.removeFromParent(); },
  };
  return company;
}

/** How loud somebody is whom nobody measures: syllables, words, and now and then a breath. */
export const murmur = (t) => { const word = 0.55 + 0.45 * Math.sin(t * 5.1 + Math.sin(t * 1.7)); return Math.max(0, Math.min(1, (0.2 + 0.8 * Math.abs(Math.sin(t * 13.4 + Math.sin(t * 3.1)))) * word * (Math.sin(t * 1.13) > -0.9 ? 1 : 0.1))); };
