// One talk on the stage, from "Begin" to the last word: builds the room, brings the two together, and takes everything away again.
import { Vector3 } from 'three/webgpu';
import { FLOOR } from '../../src/world/quarters/kit.js';
import { REHEARSAL } from '../../src/world/quarters/plan.js';
import { pose } from '../../src/player/camera.js';
import { glance } from './actor.js';
import { CAST, SILENT } from './cast.js';
import { practised } from './diary.js';
import { drawCard } from './cards.js';
import { createHarder } from './harder.js';
import { HELP } from './help.js';
import { why } from './remarks.js';
import { STAGE, createScene } from './scene.js';
import { buildRoom } from './set.js';
import { NARROW, shotOf } from './shot.js';
import { createTalk } from './talk.js';

const PATIENCE = 7; // seconds for the way to the mark; after that the visitor stands there
const AWAY = 2.6; // metres from the mark: whoever is further away has left
const ENOUGH = 3; // times the same place; after that only the real talk helps
const THE_STAGE = 'The stage';
const IDLE = 90; // seconds a stopped talk waits with its lamps on
const [X0, Z0, X1] = REHEARSAL.stage;
const HOUSE = pose(new Vector3((X0 + X1) / 2 + 0.6, FLOOR + 2.3, Z0 - 5.6), new Vector3((X0 + X1) / 2 - 0.9, FLOOR + 1.7, Z0 + 7), 47); // from the audience

/** @param {{city:object, file:object, harder:object, bill:object, actors:object, group:Group, idle:Group, lamps:object, dusk:object, voice:object, subtitle:object, settings:object, done:(id:string, state:object)=>void, open:(id:string)=>void}} o
 *    done: a talk is over; open: the visitor wants to see every way it could have gone */
export function createPlay({ city, file, harder: harderFile, bill, actors, group, idle, lamps, dusk, voice, subtitle, settings, done, open }) {
  const { ui, walker, rig, ways, sound, travel, me, calm } = city, scenes = new Map(file.scenes.map((s) => [s.id, s]));
  let run = null;

  const point = (v) => [v.x, v.y, v.z];
  /** Over the visitor's shoulder, on whoever is speaking. */
  function frame(seconds = 1.6) {
    const { you, talking } = run;
    rig.show((age) => { const { position, target, fov } = shotOf({ you: point(you), them: point(talking.at), tall: talking.tall, width: innerWidth, height: innerHeight, age, calm: calm(), far: run?.cast.far }); return pose(new Vector3(...position), new Vector3(...target), fov); }, calm() ? 0 : seconds);
  }
  async function toMark(spot, face, hurry) {
    const mine = run;
    run.you = spot; run.there = false;
    const quick = calm() || walker.position.distanceTo(spot) > 40;
    if (!quick) await Promise.race([walker.goTo(spot, { run: hurry, face, near: 0.12 }), new Promise((ok) => { mine.late = ok; mine.wait = PATIENCE; })]);
    if (run !== mine) return false;
    if (quick || Math.hypot(walker.position.x - spot.x, walker.position.z - spot.z) > 0.25) walker.place(spot, Math.atan2(face.x - spot.x, face.z - spot.z));
    walker.faceTo(face);
    run.there = true;
    return true;
  }
  const somebody = (scene, o, name, place) => actors.enter({ look: o.look, name, at: place.point(o.at), heading: place.turn(o.face), seat: o.seat, hands: o.hands, down: o.down, away: o.away });

  async function begin(id) {
    const written = scenes.get(id);
    if (!written) return;
    leave({ quiet: true });
    const cast = CAST[id], harder = createHarder(harderFile, written, settings.hard[id] ?? 'written');
    if (travel.inside) travel.leave({ quick: true });
    const { group: room, solid, place, size, high } = buildRoom({ materials: city.materials, scene: { ...written, open: cast.away }, wall: cast.wall });
    lamps.shine(room, place.matrix, size, high);
    group.add(room);
    idle.visible = false;
    lamps.on(true, calm());
    const person = somebody(written, { ...cast.them, look: cast.look, away: cast.away || harder?.away }, written.counterpart.name, place), people = new Map([[written.counterpart.name, person]]);
    if (cast.second) people.set(cast.second.name, somebody(written, cast.second, cast.second.name, place));
    const silent = harder?.silent && SILENT[id] ? somebody(written, SILENT[id], `${id} silent`, place) : null, marks = new Map([[written.counterpart.name, place.point(cast.you)], ...(cast.second ? [[cast.second.name, place.point(cast.second.you)]] : [])]);
    const s = { mode: 'coming', narrow: innerWidth < NARROW, who: written.counterpart.name, lines: [], draft: '', turn: 0, clock: null, stopped: STAGE.stopped, time: false, end: null, remark: null, enough: false, keep: { date: '', only: true, done: false, news: '' } };
    const mine = run = { id, written, cast, s, room, people, silent, marks, talking: person, you: marks.get(written.counterpart.name), there: false, tries: new Map(), runs: 1, tried: null, idle: 0, off: solid.map((o) => ways.add(o)) };
    mine.talk = createTalk({ scene: createScene(written, { words: file.words, rules: file.rules, offScript: file.offScript, machineLine: file.machineLine, distressLine: file.distressLine }), harder, voice, on });
    mine.paper = city.sheet({ title: () => (s.mode === 'danger' ? 'Please talk to a person' : bill.scenes[id].for), address: `internet://rehearsal/stage/${id}`, draw: (k) => drawCard(k, s, act), closed: putAway });
    ui.card(mine.paper.card);
    sound.play('door', { position: person.at });
    rig.show(HOUSE, calm() ? 0 : 1.2);
    const come = await toMark(mine.you, person.at, true);
    if (!come || run !== mine) return;
    frame();
    mine.ready = true; // the talk begins as soon as somebody is there to have it with, see update
  }
  function start(how, lines = []) {
    const { s, talk } = run;
    Object.assign(s, { mode: 'talk', lines, draft: '', turn: s.turn + 1, end: null, remark: null, time: false });
    run.talking = run.people.get(run.written.counterpart.name);
    how(talk);
    s.clock = talk.clock;
    if (!ui.panel) ui.card(run.paper.card);
    run.paper.redraw();
  }

  function on(what, given) {
    const { s } = run;
    if (what === 'say') {
      const by = run.people.get(given.name), stage = given.who === 'stage';
      if (by && by !== run.talking) { run.talking = by; frame(); const spot = run.marks.get(given.name); if (spot && !spot.equals(run.you)) toMark(spot, by.at, false).then((ok) => { if (ok) frame(); }); }
      if (given.line) { s.lines = [...s.lines, { name: stage ? THE_STAGE : given.name, line: given.line }]; if (by) by.speak(true); }
      if (given.do) { const where = glance(given.do); if (by && where) by.glance(where); if (/paper|page|folder|letter|note/i.test(given.do)) sound.play('paper', { position: run.talking.at }); }
      subtitle.show(stage ? { name: given.line && THE_STAGE, line: given.line || `${given.do[0].toUpperCase()}${given.do.slice(1)}.` } : given); // "Two hours later."
      if (given.line) run.paper.redraw();
    } else if (what === 'quiet') { for (const one of run.people.values()) one.speak(false); } else if (what === 'over') over(given);
  }
  function over({ sign, state }) {
    const { s, id, talk } = run, scene = run.written;
    s.clock = null; s.draft = '';
    if (sign === 'danger') { danger(); return; }
    done(id, state);
    if (!state.end) { Object.assign(s, { mode: 'stopped', time: sign === 'time' }); run.idle = 0; run.paper.redraw(); return; }
    const remark = talk.remark(), at = remark?.beat ?? 'whole';
    run.tries.set(at, (run.tries.get(at) ?? 0) + 1);
    Object.assign(s, { mode: 'after', end: scene.ends.find((e) => e.id === state.end), remark: remark && { ...remark, why: why(scene, state.heard.findLast((h) => h.beat === remark.beat)) }, enough: run.tries.get(at) >= ENOUGH });
    run.sentence = remark?.sentence ?? state.heard.find((h) => h.beat === run.tried)?.text ?? state.heard.at(-1)?.text ?? '';
    run.tried = remark?.beat ?? null;
    s.keep.done = false;
    if (s.enough) { lamps.on(false, calm()); dusk.fall(calm()); }
    run.idle = 0;
    run.paper.redraw();
  }
  /** Nothing of the scene is left standing but the words that help. Nothing is kept, and there is no other run. */
  function danger() {
    const { s } = run;
    s.mode = 'danger';
    subtitle.show(null);
    voice.stop();
    strike();
    rig.release(1.2);
    run.laying = true; // laid anew, so that whoever cannot see it hears its title
    ui.card(null);
    ui.card(run.paper.card);
    run.laying = false;
  }

  const act = {
    say(text) {
      const { talk, s } = run, words = String(text).trim(), answer = talk.hear(words);
      if (!run || !answer || answer.sign === 'danger') return;
      if (answer.sign !== 'stop') { s.lines = [...s.lines, { name: 'You', line: words }]; subtitle.show({ name: 'You', line: words }); city.hero?.play('talk'); }
      s.draft = ''; s.turn++;
      run.paper.redraw();
    },
    typing(text) { run.s.draft = text; run.talk.typing(text); },
    stop() { run?.talk.stop(); },
    goOn() { const { beat } = run.talk.state; run.runs++; start((talk) => talk.begin(beat), run.s.lines.filter(({ name }) => name !== THE_STAGE)); },
    again() { run.runs++; if (!lamps.lit) lamps.on(true); start((talk) => talk.again()); },
    leave: () => leave(),
    ways() { const { id } = run; leave(); open(id); },
    date(text) { run.s.keep.date = text; },
    only(yes) { run.s.keep.only = yes; run.s.keep.done = false; run.paper.redraw(); },
    keep() {
      const mine = run, { s, id } = run, { keep } = s;
      const { entry, saved } = me.put('rehearsal', practised({ scene: id, runs: run.runs, now: Date.now(), keepWords: !keep.only, sentence: run.sentence, realDate: keep.date }), { source: 'practice', ...(run.kept && { id: run.kept }) });
      run.kept = entry.id;
      Object.assign(keep, { done: true, news: 'Kept, on this computer only.' });
      saved.then((ok) => ok, () => false).then((ok) => { if (ok === false && run === mine) { Object.assign(keep, { done: false, news: 'Your vault cannot be reached just now, so this is not written down yet.' }); mine.paper.redraw(); } });
      run.paper.redraw();
    },
    finder: () => travel.outside(HELP.finder.url),
  };

  /** The card was closed, by its own link, by Escape, or because something else took its place. */
  function putAway() {
    if (!run || run.laying) return;
    const { mode } = run.s, mine = run;
    if (mode === 'talk') { run.talk.stop(); if (run === mine && run.s.mode !== 'danger') ui.tell(STAGE.stopped, { stay: true, action: { label: 'Go on from the same place', run: () => { if (run === mine && run.s.mode === 'stopped') act.goOn(); } } }); } else leave();
  }
  /** The room goes, and with it whoever stood in it. */
  function strike() {
    if (!run.room) return;
    run.room.removeFromParent();
    run.room.traverse((o) => { if (o.name) o.geometry?.dispose(); }); // the pools of light are the same for every room
    for (const off of run.off) off();
    for (const one of run.people.values()) one.leave();
    run.silent?.leave();
    Object.assign(run, { room: null, off: [] });
    idle.visible = true;
    lamps.on(false);
    dusk.lift();
  }
  function leave({ quiet = false } = {}) {
    if (!run) return;
    const last = run;
    last.talk.leave();
    voice.stop();
    subtitle.show(null);
    strike();
    run = null; // first, so that the card that closes now has nothing to stop
    last.late?.();
    ui.card(null);
    if (!quiet) { rig.behind(); rig.release(1.1); }
  }

  return {
    begin, leave, act,
    get on() { return Boolean(run); },
    get state() { return run ? { ...run.s, there: run.there, beat: run.talk.state?.beat ?? null, turn: run.talk.turn } : null; }, // for tests in the city
    update(dt) {
      if (!run) return;
      const { s, talk } = run;
      if (run.wait > 0) { run.wait -= dt; if (run.wait <= 0) run.late?.(); }
      if (s.mode === 'coming' && run.ready && (run.talking.ready || (run.patience = (run.patience ?? 0) + dt) > PATIENCE)) { run.ready = false; start((t) => t.begin()); }
      if (s.mode === 'talk') { talk.tick(dt); if (run && talk.clock !== null && Math.ceil(talk.clock) !== Math.ceil(s.clock ?? 0)) { s.clock = talk.clock; run.paper.redraw(); } }
      if (!run?.room || !run.there) return;
      if (Math.hypot(walker.position.x - run.you.x, walker.position.z - run.you.z) > AWAY) { leave(); return; }
      if (!ui.panel && s.mode !== 'talk' && (run.idle += dt) > IDLE) leave();
    },
  };
}
