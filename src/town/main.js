// The town: one square, five houses, and people to sit down with. Starts everything in the order of src/main.js, then runs the loop that lets it live.
import { Box3, Vector3 } from 'three/webgpu';
import { HELP } from '../../features/stage/help.js';
import { library } from '../../sim/content/library.js';
import { createArrivalSheet } from '../arrival.js';
import { createEngine } from '../engine/engine.js';
import { bakeLight } from '../engine/light.js';
import { createSharpness } from '../engine/sharpness.js';
import { createMaterials } from '../materials/library.js';
import { CHOICES, DEFAULT_LOOK, createHero } from '../people/hero.js';
import { pose } from '../player/camera.js';
import { createInput } from '../player/input.js';
import { createPages } from '../web/pages.js';
import { forgetSites } from '../web/frame.js';
import * as api from '../web/api.js';
import { createSound } from '../audio/index.js';
import { createInterface } from '../ui/index.js';
import { openMe } from '../app/me.js';
import { createMemory } from '../app/memory.js';
import { createMirror } from '../app/mirror.js';
import { createThings } from '../app/things.js';
import { giftsOf, startFeatures } from '../app/features.js';
import FEATURES from 'virtual:features';
import { createDesk } from './desk.js';
import { from } from './doors.js';
import { createDark } from './evening/dark.js';
import { createSlips } from './evening/slips.js';
import { HOUSES, LOOKS, START, buildBar, buildHome, buildSetHouse, buildTown, createCompany, height, open } from './parts.js';
import { createPlaces } from './place.js';
import { createResidents } from './residents.js';
import { createTables } from './tables.js';
import { createTravel } from './travel.js';
import { createWalk } from './walk.js';

const CITY = '/'; // where the reading room leads
const HAIR = 0.75; // metres: from nearer than this nobody can be drawn well
const INDOORS = 0.66; // share of the usual pace at which one walks between chairs
const TURNING = 1.5; // radians a second that the keys turn the head of somebody who sits
const OUT = 1.4; // metres before a door at which somebody stands who has come out of it
const AMONG = 3.4; // metres from which one is asked to sit down with people
const STANDS = 'stand'; // the name of what the first key under "Go on" does
const READABLE = 1.5, AHEAD = 0.5; // metres and radians within which somebody on a chair can take up what lies before them
/** Whom or what somebody looks at who has come in to be shown the place: in the bar the table and the counter behind it, at home the armchair and the fire. In the set house the slate. */
const SIGHTS = { bar: new Vector3(-11.8, 0, -12.9), home: new Vector3(-10.6, 0, 12.4), set: new Vector3(12.05, 0, -0.94) };
const NAMES = { bar: 'Ines’s bar', home: 'Your house', set: 'The set house', reading: 'The reading room' }, TO = { bar: 'Ines’s bar', set: 'the set house' };
const FOR_TWO = 'two'; // the table in the bar at which one sits with one person
const LIGHT = { bounds: new Box3(new Vector3(-34, 0, -20), new Vector3(28, 14, 30)), rays: 240 }; // as far as one sees into the streets: where the bounced light ends, a front fades into pale blue
/** The marks of the opening: the share of the waiting that is over when something is there, and the seconds until the next one on the computer this was made on. */
const MARKS = { engine: [0.07, 1.3], built: [0.36, 0.5], light: [0.47, 0.1], people: [0.52, 0.1], drawn: [0.56, 2], ready: [1, 0] };
const query = new URLSearchParams(location.search);

async function start() {
  const sheet = createArrivalSheet();
  sheet.root.querySelector('h1').textContent = 'The Town';
  sheet.root.querySelector('h1 + p').textContent = 'One square, five houses, and people who have time. Go in, sit down, say something.';
  if (!('gpu' in navigator)) { sheet.fail('This town is drawn with WebGPU, which this browser does not offer. A current Chrome, Edge or Safari does.'); return; }
  let hurried = false;
  const reached = createProgress((share) => sheet.progress(share, hurried ? 'You are outside in a moment.' : undefined));
  const wants = anyHand().then(() => { hurried = true; });
  const connect = async (path, again) => { if (again) await api.renew().catch(() => {}); return api.socket(path); };
  const me = await openMe({ connect }), memory = createMemory(me);

  const root = document.createElement('div');
  root.id = 'city'; // the pages and the interface look for the picture under this name
  document.body.prepend(root);
  const lessMovement = () => memory.get('settings').calm || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const engine = await createEngine({ parent: root, cutoutCount: 3 });
  const sharpness = createSharpness(engine, query.get('quality') || memory.get('settings').quality);
  const { camera, scene, canvas } = engine;
  reached('engine');
  const materials = await createMaterials();
  const [town, bar, setHouse, home] = await Promise.all([buildTown({ scene, materials, engine }), buildBar({ materials, engine }), buildSetHouse({ materials, engine }), buildHome({ scene, materials, engine })]);
  const built = [town, bar, setHouse, home], still = built.flatMap((part) => part.still);
  for (const group of built.flatMap((part) => [part.still, part.moving].flat())) if (!group.parent) scene.add(group);
  reached('built');
  await bakeLight({ scene, engine, ...LIGHT });
  for (const part of built) part.air?.(); // a room with lamps of its own writes their light into that of the town, for the people in it
  reached('light');

  // ---- who and what is there ----
  let hero = null;
  const { door: left, ...state } = history.state ?? {}, way = left && town.doors.find(({ id }) => id === left);
  if (left) history.replaceState(state, ''); // once: whoever loads the page anew begins where everybody begins
  const start = way ? { x: way.x + Math.sin(way.ry) * OUT, z: way.z + Math.cos(way.ry) * OUT, yaw: way.ry + Math.PI } : START;
  const { ways, walker, doorways, rig, house, beside } = createWalk({ town, bar, home, setHouse, houses: HOUSES, start, open, height, camera, tall: () => hero?.height || 1.76 });
  const worn = () => memory.get('look') || DEFAULT_LOOK;
  hero = await createHero({ look: worn(), materials });
  scene.add(hero.group);
  const residents = await createResidents({ scene, materials, ways, doorways, seats: town.seats, door: town.doors.find(({ id }) => id === 'reading') });
  reached('people');
  const sound = createSound();
  const places = createPlaces({ scene, camera, engine, materials, rig, walker, ways, rooms: new Map([['bar', bar], ['home', home]]), setHouse, createCompany, at: doorways.at, laid: (room) => setOut('set', room) });

  // ---- windows, desks and what one can use ----
  const pages = createPages({ engine, scene });
  const things = createThings({ camera, walker, ways, rig, lots: [], street: { height: height(START.x, START.z) } });

  // ---- the interface ----
  let faced = null, hovered = null, pointerAt = '', opening = true, wardrobeOpen = false, leaving = false;
  const together = {
    engine, pages, rig, walker, ways, memory, sound, things, camera, lines: null, web: null, lots: [], crowd: null, presence: null, visitors: null,
    me, scene, materials, hero, panes: {}, calm: lessMovement, listening: () => listening(), uses: {}, town, rooms: { bar, home, set: setHouse },
    /** Sitting down with people, see place.js. */
    place: places,
    /** Puts a line on the visitor's own page, which lies on the desk at home. */
    home: (line) => own.add(line),
  };
  const ui = createInterface({
    root: Object.assign(document.body.appendChild(document.createElement('div')), { id: 'interface' }),
    sites: {}, city: { map: null, lots: [], arms: {}, quarters: {} }, choices: CHOICES, look: worn(), name: memory.get('name'), first: !memory.get('town'),
    actions: {
      go: (intent, o) => travel.go(intent, o), use: () => (seated() && !faced ? fromSeat() : travel.use(faced)), leave: () => travel.leave(), back: () => travel.back(), reload: () => travel.reload(),
      fill: (on) => travel.fill(on), year: (n) => travel.year(n), outside: (url) => travel.outside(url),
      say, wave, stand: () => places.stand(), writes: (on) => together.uses.writes?.(on),
      look: dress,
      name: (name) => memory.set('name', name),
      wardrobe, setting, forget, act: (what) => (faced ? faced.act?.(what) : what === STANDS && places.stand()),
    },
  });
  together.ui = ui;
  ui.show(false);
  const mirror = createMirror({ rig, walker, hero, engine, room: () => ui.room });
  const travel = createTravel({ engine, pages, rig, walker, ui, sound, things, outside: (address) => toTheCity(address) });
  together.travel = travel;

  // ---- what lies on the desk at home ----
  const { desk } = home.places, away = (seat) => Math.hypot(seat.x - desk.x, seat.z - desk.z);
  const chair = home.seats.filter((seat) => seat.table).reduce((a, b) => (away(a) < away(b) ? a : b)), top = home.tables.find(({ id }) => id === chair.table);
  const own = createDesk({
    desk: { x: top.x, y: home.box.y0 + top.h, z: top.z, ry: Math.atan2(chair.x - top.x, chair.z - top.z) }, pages, things, materials, name: () => memory.get('name'), follow: (address) => travel.follow(address),
    wardrobe: () => ui.open('wardrobe'), forget: () => ui.open('settings', { forget: true }), city: () => toTheCity(),
  });
  for (const group of own.still) { scene.add(group); still.push(group); }

  // ---- hands and keys ----
  const seated = () => Boolean(places.seat), atDesk = () => places.seat?.to === chair;
  /** What E does for somebody on a chair before whom nothing lies. */
  const fromSeat = () => (tables.stopped || tables.introduces ? tables.goOn() : places.stand());
  let working = false; // the visitor has taken up what lies on their desk
  const listening = () => !opening && !leaving && !ui.typing && !travel.inside && !wardrobeOpen;
  /** Whoever writes at the table can still look at whom they are writing to. */
  const looking = () => listening() || (seated() && ui.panel === 'talk' && !opening && !leaving);
  const input = createInput({
    canvas, turns: true,
    enabled: listening,
    onKey(e) {
      if (opening || leaving) return false;
      const inPage = e.target instanceof Element && e.target.closest('#pages');
      if (e.key === 'Escape' && (e.repeat || (ui.panel && ui.key(e)))) return true;
      if (e.key === 'Escape' && travel.inside) { if (pages.filled) travel.fill(false); else travel.leave(); return true; }
      if (inPage) return false;
      if (ui.key(e)) return true;
      if (ui.typing || e.metaKey || e.ctrlKey || e.altKey || e.repeat || !listening()) return false;
      if (seated() && e.code === 'Escape') { places.stand(); return true; }
      if (seated() && e.code === 'KeyE' && !faced) { fromSeat(); return true; }
      if (e.code === 'KeyE' || e.code === 'Enter') { if (faced) { travel.use(faced); return true; } return false; }
      if (e.code === 'KeyG') { wave(); return true; }
      if (e.key === 'Escape' && walker.busy) { walker.stop(); return true; }
      return false;
    },
  });
  input.onPick(({ x, y }) => {
    const found = things.pick(x, y, engine.size.width, engine.size.height);
    if (!found) return;
    if (seated()) { if (found.thing && found.thing === readable()) travel.use(found.thing); return; }
    if (found.ground) walker.goTo(found.ground, { run: walker.position.distanceTo(found.ground) > 14 }); else travel.use(found.thing);
  });
  document.addEventListener('pointerdown', (e) => {
    if (travel.inside && pages.used?.arrived && (e.target === document.body || e.target === root || e.target === engine.pages || e.target === document.documentElement)) travel.leave();
  });

  const goIn = (door) => walker.goTo(beside(door, -1.5), { face: SIGHTS[door.id] || beside(door, -9) }), goOut = (door) => walker.goTo(beside(door, OUT), { face: beside(door, 9) });
  /** What the visitor reads is put away, because they go somewhere. */
  function putAway() { if (!travel.inside) return; travel.leave({ quick: true }); if (!rig.seat) rig.release(); }
  /** Takes the visitor to where somebody waits for them. In the set house they stop before the curtain until their room is up. */
  function comes(id) {
    putAway();
    if (house() === id && id !== 'set') return true;
    if (house() !== id) ui.tell(`You are on your way to ${TO[id]}.`);
    return goIn(town.doors.find((door) => door.id === id));
  }
  for (const door of town.doors) {
    const { x, z, w, id } = door, middle = new Vector3(x, height(x, z) + 1.2, z), outside = beside(door, OUT);
    things.add({
      kind: 'desk', of: `door ${id}`, at: () => middle, stand: () => outside.clone(), reach: 3.6, size: w * 0.75,
      about: () => (house() === id ? { verb: 'Go out', title: 'to the square' } : { verb: id === 'reading' ? 'Go through' : 'Go in', title: NAMES[id] || '', line: id === 'reading' ? 'The way into the big city' : '' }),
      use: () => (house() === id ? goOut(door) : goIn(door)),
    });
  }
  // What the line at the top shows can be typed there as well, and a house is found by its name.
  const HOUSES_HERE = town.doors.filter(({ id }) => id !== 'reading');
  ui.pages('town', [{ name: 'The square', address: 'internet://town/square' }, ...HOUSES_HERE.map(({ id }) => ({ name: NAMES[id], address: `internet://town/${id}` }))]);
  travel.inner('town', (page) => {
    const door = HOUSES_HERE.find(({ id }) => id === page), here = HOUSES_HERE.find(({ id }) => id === house());
    if (!door && page !== 'square') return { ok: false, message: 'There is no such place in the town.' };
    putAway();
    if (door && door !== here) goIn(door); else if (!door && here) goOut(here);
    return { ok: true };
  });
  const chairs = new Map(), ahead = new Vector3(), toward = new Vector3();
  /** What somebody on a chair has before them to read, or undefined. */
  const readable = () => [...things.all].find(({ pane, middle }) => pane?.content && middle.distanceTo(camera.position) < READABLE && camera.getWorldDirection(ahead).angleTo(toward.copy(middle).sub(camera.position)) < AHEAD);
  /** Every chair that nobody sits on can be sat on. */
  function setOut(name, room) {
    for (const thing of chairs.get(name) || []) things.remove(thing);
    chairs.set(name, (room?.seats || []).map((seat) => {
      const taken = () => tables.taken(room, seat), spot = new Vector3(seat.x, room.box.y0 + 0.6, seat.z);
      const mine = room === home && seat === chair; // whoever sits down at their own desk takes up what lies there
      const company = () => tables.company(room, seat); // a free chair among people is offered from the door
      const talks = () => (room === bar && seat.table === FOR_TWO && !company() ? offered('bar') : []); // at a table for two where nobody sits one can ask somebody to come
      const thing = things.add({
        kind: 'desk', of: `chair ${seat.id}`, at: () => spot, size: 0.3, about: () => (seated() || taken() ? null : sitDown(mine ? { title: 'at your desk' } : company(), talks())), act: meets,
        async use() { if (!taken() && await places.sit(room, seat) && mine) travel.use(travel.door('home')); },
      });
      return Object.defineProperty(thing, 'reach', { get: () => (taken() ? 0 : company() ? AMONG : 1.25) }); // asked anew each time: people come and go, and a chair with somebody on it must not hide the free one beside it
    }));
  }
  /** What stands beside a free chair: with whom one would sit there, or who could be asked to come. */
  function sitDown(company, talks) {
    const { title = '', asks = null } = company ?? {};
    return { verb: 'Sit down', title, ...(asks && together.uses.asks?.(asks)), ...(talks.length ? { line: 'or ask somebody to come' } : null), links: linksTo(talks) };
  }
  /** The talks that can be had in this house, for whoever has not chosen one at home. */
  const offered = (id) => (together.uses.talks?.(id) ?? []).filter((talk) => talk.id !== tables.evening.room), linksTo = (talks) => talks.map(({ id, title }) => ({ act: id, text: title })), meets = (id) => together.uses.meets(id);
  setOut('bar', bar);
  setOut('home', home);

  // The slate beside the curtain: whoever is here without an appointment finds one there. Where nobody can be met, it puts up one room after the other.
  const slate = new Vector3(...setHouse.slate);
  const titleOf = (i) => setHouse.titles[i % setHouse.titles.length].replace(/^The/, 'the');
  let next = 0, building = false;
  things.add({
    kind: 'desk', of: 'slate', at: () => slate, reach: 2.4, size: 0.4, behind: true, // whoever comes out of a room looks at the street
    about: () => (building ? null : onSlate(offered('set'))), use: () => { const [first] = offered('set'); return first ? meets(first.id) : putUp(); }, act: (id) => (setHouse.list.includes(id) ? putUp(id) : meets(id)),
  });
  function onSlate([first, ...others]) {
    if (first) return { verb: 'Begin', title: `“${first.title}”`, line: others.length ? 'or one of these' : '', links: linksTo(others) };
    return { verb: 'Put up', title: titleOf(next), line: 'or one of these. They are empty today', links: setHouse.list.map((id, i) => ({ act: id, text: titleOf(i) })) };
  }
  async function putUp(id = setHouse.list[next % setHouse.list.length]) {
    if (building) return;
    building = true;
    next = setHouse.list.indexOf(id) + 1;
    try { await places.show(id); } finally { building = false; }
  }

  function wardrobe(on) {
    if (on === wardrobeOpen) return;
    wardrobeOpen = on;
    if (!on) { mirror.close(); if (house()) rig.yaw = walker.heading + Math.PI; return; } // into the room, as the figure did just now
    if (travel.inside) travel.leave({ quick: true });
    places.stand();
    walker.place(walker.position);
    mirror.open();
  }
  async function dress(look) { memory.set('look', look); await hero.setLook(look); }
  /** What is said goes to whoever listens. In an empty room nobody does. */
  function say(text) {
    const { ok, message, text: words } = together.uses.say?.(text) || { ok: false, message: 'Nobody is near enough to hear you.' };
    if (ok) { ui.heard({ name: memory.get('name') || 'You', text: words, mine: true }); sound.play('talk'); }
    return { ok, message };
  }
  function wave() { together.uses.wave?.(); hero.play('wave'); sound.play('wave'); }
  function setting(name, value) {
    memory.setting(name, value);
    if (name === 'sound') sound.set({ on: value });
    if (name === 'quality') sharpness.set(value);
    ui.settings(memory.get('settings'));
  }
  async function forget() {
    await memory.forget();
    ui.look(DEFAULT_LOOK); ui.name('');
    await hero.setLook(DEFAULT_LOOK);
    own.redraw();
    await Promise.all([forgetSites(), api.forget()]);
    pages.startOver();
  }
  /** Out of the town. The page grows white, and the first page of the city is white as well. */
  function toTheCity(address = '') {
    if (leaving) return;
    leaving = true;
    history.replaceState({ ...history.state, door: 'reading' }, ''); // whoever comes back comes out of the door they went in by
    const white = Object.assign(document.body.appendChild(document.createElement('div')), { id: 'leaving' });
    white.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:0;transition:opacity .45s linear;z-index:9;';
    requestAnimationFrame(() => { white.style.opacity = 1; });
    setTimeout(() => location.assign(address ? `${CITY}#${encodeURIComponent(address)}` : CITY), 500);
  }

  // ---- the parts that live in folders of their own ----
  const features = await startFeatures(FEATURES, {
    only: query.get('features'), give: giftsOf(together),
    join({ group, still: more = [] }) { for (const one of [group, ...more]) if (one) scene.add(one); if (!query.has('norecording')) for (const one of more) engine.replay.add(one); },
  });
  reached('drawn');

  // ---- whom one can sit with ----
  const slips = createSlips({ scene, camera, size: () => engine.size, calm: lessMovement });
  const tables = createTables({
    places, library, looks: LOOKS, slips, walker, house, eyes: () => doorways.at(camera.position.x, camera.position.z), comes, listeners: (who) => ui.listeners(who),
    ended: (sign) => { if (sign === 'stop') ui.close(); else if (sign === 'nobody') ui.tell('Nobody can come just now. Please try it once more.'); else ui.card({ title: 'Please talk to a person', body: helpful }); },
    hears: () => together.uses.hears?.() ?? null, finished: (o) => together.uses.finished?.(o), casts: (room) => together.uses.casts?.(room) ?? { room }, dark: createDark({ calm: lessMovement }), seed: query.get('seed') || Math.random().toString(36).slice(2, 10), // another evening each time: its coins have to fall anew
  });
  for (const what of ['say', 'writes', 'again', 'plays', 'holds']) together.uses[what] ??= tables[what];
  document.addEventListener('visibilitychange', () => { if (document.hidden) tables.keep(); });

  // ---- the loop ----
  const reading = town.doors.find((door) => door.id === 'reading'), eyes = new Vector3();
  let slow = 0, footfalls = 0;
  engine.onUpdate((dt, t, real) => {
    sharpness.update(real, !pages.crowded);
    const hand = input.take(), { x, y } = input.walk, { turn } = input, sitting = seated();
    if (looking()) {
      // Whoever walks by the keys holds the view themselves. Whoever is taken somewhere leaves it to the camera, as long as they do not touch it.
      if (hand.yaw || hand.pitch || x || y || turn) rig.look(hand.yaw + (turn - (sitting ? x : 0)) * TURNING * real, hand.pitch - (sitting ? y * TURNING * 0.6 * real : 0));
      rig.zoom(hand.zoom);
    }
    const f = rig.forward(), r = rig.right(), pace = sitting ? 0 : house() ? INDOORS : 1;
    walker.update(dt, { x: (f.x * y + r.x * x) * pace, z: (f.z * y + r.z * x) * pace, run: input.run && !house() });
    hero.group.position.copy(walker.position);
    hero.group.rotation.set(0, walker.heading, 0, 'YXZ');
    hero.move({ speed: walker.speed, turn: walker.turn, ride: null });
    hero.update(dt, t);
    if (hero.footfalls !== footfalls) sound.step(house() ? 'wood' : 'stone', walker.speed);
    footfalls = hero.footfalls;
    doorways.update(dt, residents.passing);
    rig.update(dt, real);
    const p = walker.position, shot = rig.busy && !wardrobeOpen;
    // Whoever looks out of their own eyes does not see themselves.
    hero.group.visible = !shot && !rig.seat && (Math.hypot(camera.position.x - p.x, camera.position.z - p.z) > HAIR || camera.position.y > p.y + 2.3);
    if (rig.near > 0.5) eyes.copy(camera.position); else eyes.set(p.x, p.y + hero.height * 0.93, p.z);
    for (const part of built) part.update(dt, t, walker.position);
    home.reflection?.update(camera.position, hero.group, house() === 'home' && !shot);
    places.update(dt, t, eyes);
    residents.update(dt, p, eyes, !opening);
    tables.update(real);
    features.update(dt, t, real);
    own.update(real);
    if (travel.inside && atDesk()) working = true;
    else if (working && !rig.moving) { working = false; if (atDesk()) places.stand(); } // sitting down there takes it up, putting it away gets one up
    pages.update(real);
    if (reading && !leaving && !opening) { const { out, side } = from(reading, p.x, p.z); if (out < -0.25 && Math.abs(side) < reading.w && out > -3) toTheCity(); }
    slow += dt;
    if (slow > 0.12) { slow = 0; lookAround(); }
  });

  function lookAround() {
    const { inside } = travel, here = house(), { x, z } = walker.position;
    sound.update({ position: walker.position, heading: rig.yaw, place: 'square', speed: walker.speed, inside: Boolean(here || inside) });
    engine.calm = Boolean(inside && pages.settled && !rig.moving);
    engine.resting = engine.calm && pages.filled;
    faced = (listening() && ((!tables.runs && together.uses.lies?.()) || (seated() ? readable() : things.facing()))) || null; // what has just been laid there for the visitor comes first, but nobody lays a sheet between people who talk
    const at = `${input.pointer.x},${input.pointer.y},${camera.position.x.toFixed(1)},${camera.position.z.toFixed(1)}`;
    if (at !== pointerAt) {
      pointerAt = at;
      hovered = (listening() && input.pointer.over && !input.dragging && things.pick(input.pointer.x, input.pointer.y, engine.size.width, engine.size.height)?.thing) || null;
      canvas.style.cursor = hovered ? 'pointer' : 'default';
    }
    ui.here({ address: `internet://town/${here || 'square'}`, place: NAMES[here] || 'The square', within: Boolean(here) });
    ui.facing(inside || opening || wardrobeOpen ? null : seated() && !faced ? onSeat() : describe(faced, true) || describe(hovered, false));
    ui.you({ x, z, heading: walker.heading });
    ui.people(together.uses.people?.() || [], { camera, you: walker.position });
  }
  /** What somebody on a chair can do, and what there is to know when nobody at the table says anything. */
  function onSeat() {
    const sign = { kind: 'sign', near: true, title: '', address: '', links: [] };
    const stands = [{ act: STANDS, text: 'Stand up' }];
    if (tables.stopped) return { ...sign, verb: 'Go on', line: 'They have stopped', links: stands };
    if (tables.introduces) return { ...sign, verb: 'Begin', links: stands };
    return { ...sign, verb: 'Stand up', line: tables.spent ? 'Everything is said for tonight. Ask them something' : '' };
  }
  function describe(thing, near) {
    const said = thing?.about?.(near);
    return said ? { kind: 'sign', near, line: '', address: '', links: [], ...said } : null;
  }

  // ---- the opening ----
  for (let i = 0; i < 3; i++) await nextFrame();
  await engine.pipeline.prepare();
  engine.start();
  putUp().catch((error) => console.warn(`The set house stays empty: ${error.message}`)); // there is a room behind the curtain when somebody comes
  const warm = engine.frame + 8;
  while (engine.frame < warm) await nextFrame();
  await materials.ready();
  await home.reflection?.prepare(hero.group);
  if (!query.has('norecording')) { for (const part of still.flatMap(recordable)) engine.replay.add(part); engine.replay.start(); }
  reached('ready');
  ui.settings(memory.get('settings'));
  sheet.ready();
  // For the tools in tools/, and for anybody who opens the console to see how this works.
  window.city = {
    engine, sharpness, ways, walker, rig, travel, things, pages, ui, me, memory, hero, mirror, sound, features, town, places, residents, tables, evening: tables.evening, appointment: tables.appointment, slips, doorways, rooms: together.rooms, ready: true,
    get listening() { return listening(); },
    /** look([[x, y, z], [x, y, z], fov]) holds the camera there; look(null) gives it back. */
    look: (view) => (view ? rig.show(pose(new Vector3(...view[0]), new Vector3(...view[1]), view[2]), 0) : rig.release(0)),
  };

  const skip = query.has('skip');
  if (!skip) await Promise.race([sheet.clicked, wants]);
  sound.set({ on: memory.get('settings').sound });
  sound.start().then(({ ok, message }) => { if (!ok && !skip) ui.tell(message); });
  sheet.root.style.pointerEvents = 'none';
  sheet.root.style.opacity = 0;
  setTimeout(() => sheet.root.remove(), skip ? 0 : 320);
  opening = false;
  ui.show(true);
  memory.count('town');
}

/** Resolves when somebody wants to go in: any click on the first sheet, any key that is not for the browser. Whoever is too early need not do it again. */
function anyHand() {
  return new Promise((ok) => {
    const heard = (e) => { if (e.metaKey || e.ctrlKey || e.altKey || ['Tab', 'Shift'].includes(e.key)) return; for (const type of ['pointerdown', 'keydown']) window.removeEventListener(type, heard); ok(); };
    for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, heard);
  });
}

/** How far the opening is, as a share that never stands still: between two marks it creeps toward the next one, and gets there only when that is reached. */
function createProgress(show) {
  const names = Object.keys(MARKS);
  let timer = null;
  return (name) => {
    const [from, seconds] = MARKS[name], [to] = MARKS[names[names.indexOf(name) + 1]] || [1], began = performance.now();
    clearInterval(timer);
    show(from);
    if (from < 1) timer = setInterval(() => show(from + (to - from) * (1 - Math.exp((began - performance.now()) / 1000 / (seconds * 0.6)))), 80);
  };
}

const nextFrame = () => new Promise((ok) => requestAnimationFrame(ok));

/** What lies there when somebody at the table has said that they or somebody else is in danger. The talk has ended by then. */
function helpful() {
  const words = document.createElement('div'), say = (text) => { const p = document.createElement('p'); p.textContent = text; p.style.margin = '0 0 .7em'; words.append(p); };
  say('What you wrote sounds serious. The people at this table are not real and cannot help you. Others can, and they are there at any hour.');
  for (const [where, how] of HELP.lines) say(`${where}: ${how}.`);
  say(`${HELP.finder.name} ${HELP.finder.line}.`);
  return words;
}

/** Only a group of nothing but meshes can be recorded (engine/replay.js). One with groups in it is opened; what lies loose between those is drawn as ever. */
const recordable = (group) => (group.children.every((o) => o.material) ? [group] : group.children.filter((o) => o.isGroup).flatMap(recordable));

start().catch((error) => {
  console.error(error);
  const sheet = document.getElementById('arrival') || document.body.appendChild(document.createElement('div'));
  sheet.textContent = `The town could not be built: ${error.message}`;
});
