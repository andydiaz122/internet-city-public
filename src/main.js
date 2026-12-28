// The internet, as a city. Starts everything, then runs the loop that lets it live.
import { Euler, Quaternion, Vector3 } from 'three/webgpu';
import { PAINT_AT, createArrivalSheet, openingShot } from './arrival.js';
import { createEngine } from './engine/engine.js';
import { bakeLight } from './engine/light.js';
import { createSharpness } from './engine/sharpness.js';
import { createMaterials } from './materials/library.js';
import { buildCity } from './world/city.js';
import { createWays } from './world/ways.js';
import { createLines } from './world/lines.js';
import { createWeb } from './world/web.js';
import { createAdditions } from './world/additions.js';
import { buildLots } from './world/lots.js';
import { buildSkyline } from './world/skyline.js';
import { createBoards } from './world/boards.js';
import { createPigeons } from './world/pigeons.js';
import { createRollers } from './world/rollers.js';
import { createWires } from './world/wires.js';
import { createDust } from './world/dust.js';
import { screenOf } from './world/facades.js';
import { ARMS, LOTS, SQUARE, STREET, open, placeName, yearAt } from './world/plan.js';
import { GARDENS, NAMED, gardenAt } from './world/quarters/plan.js';
import { underfoot } from './world/ground/underfoot.js';
import { PLACES, placesOf } from './world/placement.js';
import { CHOICES, DEFAULT_LOOK, createHero } from './people/hero.js';
import { createCrowd } from './people/crowd.js';
import { createVisitors } from './people/visitors.js';
import { createWalker } from './player/walker.js';
import { createBicycle } from './player/bicycle.js';
import { createCameraRig, pose } from './player/camera.js';
import { createSight } from './player/sight.js';
import { createInput } from './player/input.js';
import { createPages } from './web/pages.js';
import { xDesk } from './web/papers.js';
import { programme } from './web/cinema.js';
import { ANY_SITE, forgetSites } from './web/frame.js';
import { createPresence } from './web/presence.js';
import { LINKED } from './web/linked.js';
import { SITES } from './web/sites.js';
import { TIMELINE } from './web/timeline.js';
import * as api from './web/api.js';
import { isProgram, readAddress } from './web/address.js';
import { createSound } from './audio/index.js';
import { createInterface } from './ui/index.js';
import { createHistory } from './app/history.js';
import { createHome } from './app/home.js';
import { openMe } from './app/me.js';
import { createMemory } from './app/memory.js';
import { createMirror } from './app/mirror.js';
import { createThings } from './app/things.js';
import { createPosts } from './app/posts.js';
import { createTravel } from './app/travel.js';
import { giftsOf, startFeatures } from './app/features.js';
import FEATURES from 'virtual:features';
import { markDoor } from './world/doors.js';

const WELCOME_POST = 'https://x.com/anmoltukrel/status/2135147978532737435';
const STILL_OURS = new Set(['Escape', 'Tab', '/', '?', 'Shift']); // keys the city keeps while somebody is in a page, until they have touched it
const HAIR = 0.75; // metres: from nearer than this nobody can be drawn well
const query = new URLSearchParams(location.search);
const quaternionOf = (yaw, pitch) => new Quaternion().setFromEuler(new Euler(pitch, yaw, 0, 'YXZ'));

async function start() {
  const sheet = createArrivalSheet();
  if (!('gpu' in navigator)) { sheet.fail('This city is drawn with WebGPU, which this browser does not offer. A current Chrome, Edge or Safari does.'); return; }
  // A line that broke may mean that the program was started again, and one that is turned away does not say why.
  const connect = async (path, again) => { if (again) await api.renew().catch(() => {}); return api.socket(path); };
  const me = await openMe({ connect }), memory = createMemory(me);

  const root = document.createElement('div');
  root.id = 'city';
  document.body.prepend(root);
  const lessMovement = () => memory.get('settings').calm || matchMedia('(prefers-reduced-motion: reduce)').matches, calm = lessMovement();
  const engine = await createEngine({ parent: root, cutoutCount: 3 });
  const sharpness = createSharpness(engine, query.get('quality') || memory.get('settings').quality);
  const { camera, scene, canvas } = engine;
  sheet.progress(0.08);
  const materials = await createMaterials();
  const city = await buildCity({ scene, materials, engine });
  sheet.progress(0.35);
  await bakeLight({ scene, engine }); // before anything that moves, and before the skyline, which casts no light into the streets
  sheet.progress(0.45);

  // ---- who and what is there ----
  const ways = createWays(city.obstacles);
  const homeDoor = city.doors.find((d) => d.site === 'home');
  const walker = createWalker({ ways, position: new Vector3(0, STREET.height, 14), heading: Math.PI });
  const worn = () => memory.get('look') || DEFAULT_LOOK;
  const hero = await createHero({ look: worn(), materials });
  const bicycle = createBicycle({ materials });
  bicycle.fit(hero.height);
  scene.add(hero.group, bicycle.group);
  sheet.progress(0.6);
  const crowd = await createCrowd({ count: Number(query.get('people') ?? 48), obstacles: city.obstacles, region: open, materials, ways });
  scene.add(crowd.group);
  sheet.progress(0.72);
  const rig = createCameraRig({ camera, walker, open, stands: createSight(PLACES, city.obstacles), height: () => hero.height });
  const lines = createLines({ scene, ways, materials });
  const lots = buildLots({ materials, replay: engine.replay }), dust = createDust({ materials });
  const rollers = createRollers({ materials }), wires = createWires({ materials }), pigeons = createPigeons({ materials }), boards = createBoards({ materials, ways });
  scene.add(lots.group, dust.mesh, buildSkyline({ materials, engine }).group, rollers.group, wires.group, pigeons.group, boards.group);
  for (const roller of city.rollers) rollers.add(roller.site, roller);
  const additions = createAdditions({ scene, materials, engine, ways, city, lots, dust, rollers });
  /** The word painted before a door: its address, or the name of the person who lives there. */
  const wordOf = ({ site, lot }) => { const { url, year, name } = SITES[site]; return additions.standing.get(lot.id)?.kind === 'profile' ? name : [new URL(url).host.replace(/^(www|m)\./, ''), year].filter(Boolean).join(' '); };
  const web = createWeb({ scene, ways, materials, wordOf, calm: lessMovement });
  const sound = createSound();
  const presence = createPresence({ connect, name: memory.get('name'), look: worn() });
  const visitors = createVisitors({ presence, camera, terrain: ways.height, materials });
  scene.add(visitors.group);
  pigeons.onFly((at) => sound.play('flap', { position: at }));

  // ---- windows onto the web ----
  const pages = createPages({ engine, scene });
  const things = createThings({ camera, walker, ways, rig, web, lines });
  const xLot = LOTS.find((l) => l.spec?.site === 'x'), glass = screenOf(xLot.spec);
  const screen = pages.addPane({ kind: 'screen', matrix: xLot.matrix.clone().multiply(glass.matrix), width: glass.width, height: glass.height });
  things.add({ kind: 'screen', pane: screen });
  const shopPane = new Map(), posters = [];
  for (const page of city.pages) {
    const pane = pages.addPane(page);
    if (page.kind === 'post') { posters.push(pane); if (!('history' in page.place)) things.add({ kind: 'post', pane }); } else shopPane.set(page.site, pane);
  }
  const panes = Object.fromEntries(Object.entries(city.panes).map(([name, at]) => [name, pages.addPane(at)])); // in the quarters; empty until a part hangs something there
  for (const door of city.doors) things.add({ kind: 'door', site: door.site, door, pane: shopPane.get(door.site) || null });
  for (const lot of LOTS) if (lot.empty) things.add({ kind: 'lot', lot });
  things.add({ kind: 'bicycle', bike: walker.bike });

  // ---- the interface ----
  let travel = null;
  const together = {
    engine, pages, rig, walker, ways, memory, sound, things, lines, web, additions, screen, crowd, camera,
    linkSpots: [new Vector3(-7.4, 0, 4.6), new Vector3(-7.4, 0, 8.4)], // on the square below the big screen: its links are painted here
    markVisited: (door, on = true) => { markDoor(scene, door, on); web.visit(door, on); },
    linked: (from, to) => { if (from.site && to.site) { memory.link(from.site, to.site); hangWires(1.6); } },
    reportTown, rollers,
    // The rest is for the parts in features/ (docs/FEATURES.md).
    me, scene, materials, hero, presence, visitors, lots, panes, calm: lessMovement, listening: () => listening(),
    /** What happens instead of the usual: person(person) when somebody turns to another visitor. */
    uses: {},
    /** Puts a line on the visitor's own page (src/app/home.js). */
    home: (line) => own.add(line),
  };
  /** The links between the houses, as wires: those the sites themselves have, and those the visitor has followed. */
  function hangWires(seconds = 0) {
    const lots = new Map(city.doors.map((d) => [d.site, d.lot])), known = LINKED.pairs.map(([a, b]) => new Set([a, b]));
    const own = memory.get('links').filter(([a, b]) => !known.some((pair) => pair.has(a) && pair.has(b)));
    wires.set([...LINKED.pairs, ...own].map(([a, b]) => [lots.get(a), lots.get(b)]).filter(([from, to]) => from && to), { seconds });
  }
  const ui = createInterface({
    root: Object.assign(document.body.appendChild(document.createElement('div')), { id: 'interface' }),
    sites: SITES, city: { lots: LOTS, arms: ARMS, quarters: NAMED, square: SQUARE, street: STREET, trees: placesOf('tree').filter((p) => !p.wild).map(({ matrix: { elements: m } }) => ({ x: m[12], z: m[14] })) },
    choices: CHOICES, look: worn(), name: memory.get('name'), first: !memory.get('visits'),
    actions: {
      go: (intent, o) => travel.go(intent, o), use: () => travel.use(faced), leave: () => travel.leave(), back: () => travel.back(), reload: () => travel.reload(),
      fill: (on) => travel.fill(on), year: (n) => travel.year(n), outside: (url) => travel.outside(url),
      say, wave,
      look: dress,
      name: (name) => { memory.set('name', name); presence.rename(name); },
      wardrobe, setting, forget, act: (what) => faced?.act?.(what),
    },
  });
  together.ui = ui;
  ui.show(false);
  const mirror = createMirror({ rig, walker, hero, engine, room: () => ui.room });
  const posts = createPosts({ pages, things, crowd, follow: (url) => travel.follow(url) });
  together.posts = posts;
  together.travel = travel = createTravel(together);
  travel.inner('town', () => { location.assign('/town'); return { ok: true }; }); // the small town is a page of its own

  // ---- what hangs in the windows ----
  for (const [id, pane] of shopPane) {
    if (id === 'home') continue;
    if (id === 'x' && !ANY_SITE) pages.setContent(pane, xDesk({ outside: travel.outside, posts: [...TIMELINE].sort((a, b) => b.date.localeCompare(a.date)).map((p) => ({ year: p.year, label: `${p.author}: ${p.subject}`, url: p.url })), put: async (url) => { const post = await api.post(url).catch((e) => ({ error: e.message })); if (post.error) return { ok: false, message: post.error }; posts.show(screen, post); travel.followLinks(post); return { ok: true }; } }));
    else if (id === 'youtube') pages.setContent(pane, programme({ show: travel.films }));
    else pages.setContent(pane, travel.usual(SITES[id]));
  }
  const home = shopPane.get('home');
  const own = createHome({
    name: () => memory.get('name'), visited: () => memory.get('visited'), built: () => memory.get('built'), follow: (address) => travel.follow(address), go: (url) => travel.follow(url, readAddress(url)),
    wardrobe: () => ui.open('wardrobe'), forget: () => ui.open('settings', { forget: true }),
  });
  createHistory({ panes: posters.filter((p) => 'history' in p.place), pages, things, me, visited: () => memory.get('visited'), go: (url) => travel.follow(url, readAddress(url)) });
  for (const v of memory.get('visited')) { const door = city.doors.find((d) => d.site === v.key); if (door) together.markVisited(door); }
  for (const b of memory.get('built').filter((x) => x.kind !== 'profile')) try { await travel.raise(b, { seconds: 0, wait: false }); } catch (e) { console.warn(`Could not rebuild ${b.key}: ${e.message}`); }
  posts.showX(screen, TIMELINE.find((p) => p.url.endsWith('2135147978532737435')) || { url: WELCOME_POST, author: 'Anmol Tukrel', date: '2026-12-21' });
  posts.fillTimeline(posters).catch((e) => console.warn(`The Timeline is not complete: ${e.message}`));
  sheet.progress(0.85);

  // ---- hands and keys ----
  let faced = null, hovered = null, pointerAt = '', opening = true, wardrobeOpen = false;
  const listening = () => !opening && !ui.typing && !travel.inside && !wardrobeOpen;
  const input = createInput({
    canvas,
    enabled: listening,
    onKey(e) {
      if (opening) return false;
      const inPage = e.target instanceof Element && e.target.closest('#pages');
      if (e.key === 'Escape' && (e.repeat || (ui.panel && ui.key(e)))) return true; // every press is one step back, and what lies on top goes first
      if (e.key === 'Escape' && travel.inside) { if (pages.filled) travel.fill(false); else travel.leave(); return true; }
      if (inPage) return false; // the page somebody is using gets its keys
      if (travel.inside && !ui.panel && !ui.typing && !e.metaKey && !e.ctrlKey && !e.altKey && !STILL_OURS.has(e.key) && pages.takeKeys()) return false; // whoever types while a page is open means the page
      if (ui.key(e)) return true;
      if (ui.typing || e.metaKey || e.ctrlKey || e.altKey || e.repeat || !listening()) return false;
      if (e.code === 'KeyE' || e.code === 'Enter') { if (faced) { travel.use(faced); return true; } return false; }
      if (e.code === 'KeyG') { wave(); return true; }
      if (e.code === 'KeyB') { if (walker.riding) walker.getOff(); else walker.getOn(); return true; }
      if (e.key === 'Escape' && (walker.busy || walker.riding)) { if (walker.busy) walker.stop(); else walker.getOff(); return true; }
      return false;
    },
  });
  input.onPick(async ({ x, y }) => {
    const found = things.pick(x, y, engine.size.width, engine.size.height);
    if (!found) return;
    if (found.ground) { walker.goTo(found.ground, { run: walker.position.distanceTo(found.ground) > 14, stay: true }); return; }
    if (found.line) { travel.to(found.thing); return; } // a link takes you there at once, wherever it is
    const { thing } = found, away = Math.hypot(walker.position.x - thing.stand.x, walker.position.z - thing.stand.z);
    if (away > 2.5 && thing.kind !== 'screen' && thing.kind !== 'bicycle' && !(await walker.goTo(thing.stand, { run: away > 12, face: thing.middle }))) return;
    travel.use(thing);
  });

  // While a page is open, a click on the street beside it steps outside.
  for (const way of ['dragover', 'drop']) document.addEventListener(way, (e) => e.preventDefault()); // a photo dropped beside its place would take the place of the city
  document.addEventListener('pointerdown', (e) => {
    if (travel.inside && pages.used?.arrived && (e.target === document.body || e.target === root || e.target === engine.pages || e.target === document.documentElement)) travel.leave();
  });

  function wardrobe(on) {
    if (on === wardrobeOpen) return;
    wardrobeOpen = on;
    if (!on) { mirror.close(); return; }
    if (travel.inside) travel.leave({ quick: true });
    walker.place(walker.position); // off the bicycle, at once
    mirror.open();
  }
  async function dress(look) {
    memory.set('look', look);
    presence.dress(look);
    await hero.setLook(look);
    bicycle.fit(hero.height);
  }
  /** Only what the others have heard appears as said. */
  function say(text) {
    const { ok, message, text: words } = together.uses.say?.(text) || presence.say(text);
    if (ok) { ui.heard({ name: memory.get('name') || 'You', text: words, mine: true }); hero.play('talk'); sound.play('talk'); }
    return { ok, message };
  }
  function wave() {
    const { ok, message } = together.uses.wave?.() || presence.wave();
    hero.play('wave');
    sound.play('wave');
    if (!ok) ui.tell(message);
  }
  function setting(name, value) {
    memory.setting(name, value);
    if (name === 'sound') sound.set({ on: value });
    if (name === 'quality') sharpness.set(value);
    ui.settings(memory.get('settings'));
  }
  async function forget() {
    for (const a of [...additions.standing.values()]) additions.remove(a);
    await memory.forget();
    // Nor does anybody else see or read any longer who has been here.
    ui.look(DEFAULT_LOOK); ui.name(''); presence.dress(DEFAULT_LOOK); presence.rename('');
    await hero.setLook(DEFAULT_LOOK);
    bicycle.fit(hero.height);
    for (const d of city.doors) together.markVisited(d, false);
    reportTown();
    own.redraw();
    await Promise.all([forgetSites(), api.forget()]);
    pages.startOver();
  }
  function reportTown() {
    web.lay(city.doors);
    hangWires();
    /** Whose house it is: "bluesky:name.example" is a profile, everything else says it by its address. */
    const intentOf = ({ kind, key }) => (kind === 'profile' ? { kind, source: key.slice(0, key.indexOf(':')), handle: key.slice(key.indexOf(':') + 1) } : undefined);
    ui.town({ visited: memory.get('visited').map((v) => v.lot), built: [...additions.standing.values()].map((a) => ({ lot: a.lot.id, url: a.url, title: a.name, intent: intentOf(a) })), line: null, web: web.paths });
  }

  presence.onSay(({ person, text }) => { ui.heard({ name: person.name || 'Somebody', text, mine: false }); sound.play('talk', { position: person.position }); });
  presence.onWave(({ person }) => sound.play('wave', { position: person.position }));
  presence.onJoin((p, already) => { if (!already) ui.tell(`${p.name || 'Somebody'} is in the city.`); });
  presence.onNote(({ message }) => ui.tell(message));

  // ---- the parts of the city that live in folders of their own ----
  const features = await startFeatures(FEATURES, {
    only: query.get('features'), give: giftsOf(together),
    join({ group, still = [] }) { for (const one of [group, ...still]) if (one) scene.add(one); if (!query.has('norecording')) for (const one of still) engine.replay.add(one); },
  });
  sheet.progress(0.9);

  // ---- the loop ----
  let slow = 0, footfalls = 0;
  engine.onUpdate((dt, t, real) => {
    sharpness.update(real, !pages.crowded);
    const hand = input.take();
    if (listening()) { rig.look(hand.yaw, hand.pitch); rig.zoom(hand.zoom); }
    const { x, y } = input.walk, f = rig.forward(), r = rig.right();
    walker.update(dt, { x: f.x * y + r.x * x, z: f.z * y + r.z * x, run: input.run });
    const { bike, riding } = walker, contacts = bicycle.show(bike);
    hero.group.position.copy(walker.position);
    hero.group.rotation.set(riding ? -bike.tilt : 0, walker.heading, riding ? bike.lean : 0, 'YXZ');
    hero.move({ speed: walker.speed, turn: walker.turn, ride: riding ? { bike, contacts } : null });
    hero.update(dt, t);
    if (hero.footfalls !== footfalls && !riding) sound.step(underfoot(walker.position.x, walker.position.z), walker.speed);
    footfalls = hero.footfalls;
    rig.update(dt, real);
    const reading = rig.busy && travel.inside && !rig.moving, eye = camera.position, p = walker.position;
    if (reading) bicycle.group.visible = false;
    // On its way to a page the camera flies past the visitor's head. Drawn from so near it would be nothing but hair.
    hero.group.visible = !reading && (Math.hypot(eye.x - p.x, eye.z - p.z) > HAIR || eye.y > p.y + 2.3);
    city.update(dt, t);
    crowd.update(dt, t, walker.position);
    pigeons.update(dt, t, walker);
    presence.move({ x: walker.position.x, z: walker.position.z, heading: walker.heading, speed: walker.speed, inside: travel.inside?.thing.door?.lot.id || '' });
    visitors.update(dt, t);
    additions.update(real);
    rollers.update(real);
    wires.update(real);
    boards.update(real);
    lots.update(dt);
    dust.update(dt);
    lines.update(real);
    web.update(real);
    features.update(dt, t, real);
    own.update(real);
    pages.update(real);
    slow += dt;
    if (slow > 0.12) { slow = 0; lookAround(); }
  });

  function lookAround() {
    const inside = travel.inside, place = placeName(walker.position.x, walker.position.z);
    sound.update({ position: walker.position, heading: rig.yaw, place, speed: walker.speed, inside: Boolean(inside) });
    // Whoever reads needs no sixty pictures of the street a second. A page that needs the whole graphics chip gets it, and behind one
    // that fills the window there is nothing to see: then the street stands still until you step outside.
    engine.calm = Boolean(inside && pages.settled && !rig.moving);
    engine.resting = engine.calm && Boolean(inside.pane.content.heavy || pages.filled);
    faced = listening() ? things.facing([...presence.people.values()]) : null;
    boards.set(pages.open.map(({ pane, title }) => ({ door: [...things.all].find((t) => t.kind === 'door' && t.pane === pane)?.door, title })).filter((b) => b.door));
    const at = `${input.pointer.x},${input.pointer.y},${camera.position.x.toFixed(1)},${camera.position.z.toFixed(1)}`;
    if (at !== pointerAt) {
      pointerAt = at;
      const found = listening() && input.pointer.over && !input.dragging ? things.pick(input.pointer.x, input.pointer.y, engine.size.width, engine.size.height) : null;
      hovered = found?.thing || null;
      canvas.style.cursor = hovered ? 'pointer' : 'default';
    }
    if (faced?.pane?.more) faced.pane.more();
    ui.here({ address: addressOf(walker.position, place), place });
    ui.facing(inside || opening || wardrobeOpen ? null : describe(faced, true) || describe(hovered, false));
    ui.you({ x: walker.position.x, z: walker.position.z, heading: walker.heading });
    ui.people([...[...presence.people.values()].map((p) => ({ id: p.id, name: p.name, x: p.position.x, z: p.position.z, shows: visitors.shows(p.id) })), ...(together.uses.people?.() || [])], { camera, you: walker.position });
  }

  function describe(thing, near) {
    if (!thing) return null;
    if (thing.about) { const said = thing.about(near); return said && { kind: 'sign', near, line: '', address: '', links: [], ...said }; }
    if (thing.kind === 'lot') return { kind: 'sign', near, verb: 'Build something', title: 'on this lot', line: 'Any address will do', address: '', links: [] };
    if (thing.kind === 'bicycle') return { kind: 'sign', near, verb: 'Ride', title: 'your bicycle', line: 'B calls it from anywhere', address: '', links: [] };
    if (thing.kind === 'person') return { kind: 'person', near, verb: 'Say hello to', title: thing.person.name || 'somebody', line: '', address: '', links: [] };
    if (thing.kind === 'post' || thing.kind === 'screen') {
      const { post } = thing.pane;
      if (!post) return null;
      const links = (post.links || []).map((l) => ({ ...l, visited: memory.get('visited').some((v) => sameHost(v.url, l.url)) }));
      return { kind: 'post', near, verb: 'Read', links, ...posts.describe(post) };
    }
    const site = SITES[thing.site];
    if (!site) return null;
    if (thing.site === 'home') return { kind: 'door', near, verb: 'Go home', title: 'Your place', line: site.line, address: '127.0.0.1', via: 'home', links: [] };
    const guest = thing.pane?.usual && thing.pane.content; // something else than usual hangs in the window: a film, a page a link leads to
    return { kind: 'door', near, verb: site.via === 'outside' && !ANY_SITE ? 'Look at' : 'Step inside', title: site.name, line: (guest && guest.title !== site.name && guest.title) || site.line, address: isProgram(site.url) ? '' : guest ? guest.address || guest.url : site.url, via: site.via, links: [] };
  }

  // ---- the opening ----
  for (let i = 0; i < 3; i++) await nextFrame(); // the page paints before the heavy first frame
  const front = openingShot(home, engine.size.width / engine.size.height, quaternionOf);
  rig.show(() => front.at(0), 0);
  await engine.pipeline.prepare(); // all shaders, several at a time; otherwise the first pictures make them one by one
  engine.start();
  const warm = engine.frame + 8;
  while (engine.frame < warm) await nextFrame();
  await materials.ready();
  if (!query.has('norecording')) { for (const part of city.still) engine.replay.add(part); engine.replay.start(); }
  sheet.progress(1);
  ui.settings(memory.get('settings'));
  reportTown();
  sheet.ready();
  // For the tools in tools/, and for anybody who opens the console to see how this works.
  window.city = {
    engine, sharpness, ways, walker, rig, travel, things, pages, ui, additions, presence, me, memory, crowd, hero, mirror, lines, web, sound, features, ready: true,
    get listening() { return listening(); },
    /** look([[x, y, z], [x, y, z], fov]) holds the camera there; look(null) gives it back. */
    look: (view) => (view ? rig.show(pose(new Vector3(...view[0]), new Vector3(...view[1]), view[2]), 0) : rig.release(0)),
  };

  // The post on the big screen links to the bike shop: that link is the first one painted on the square.
  const welcome = screen.post;
  api.post(welcome.url).then((full) => Object.assign(welcome, full, { embed: welcome.embed })).catch((e) => console.warn(`The post on the screen came without its text: ${e.message}`));
  let painted = false;
  const skip = query.has('skip');
  const paintWelcome = () => {
    if (painted) return;
    painted = true;
    web.grow(skip || calm ? 0 : 5);
    if (screen.post === welcome) travel.followLinks({ links: [{ url: 'https://bikearoundnyc.com/' }] });
  };

  if (!skip) await sheet.clicked;
  sound.set({ on: memory.get('settings').sound });
  sound.start().then(({ ok, message }) => { if (!ok && !skip) ui.tell(message); });
  if (skip || calm) sheet.root.remove();
  else {
    const homeStand = new Vector3(3.4, 0, 4.2).applyMatrix4(homeDoor.lot.matrix);
    walker.place(homeStand, Math.PI);
    pages.setContent(home, { url: 'http://127.0.0.1/', title: 'The Internet', element: () => { sheet.root.style.position = 'absolute'; return sheet.root; }, picture: () => Promise.reject(new Error('not needed')) });
    const shot = openingShot(home, camera.aspect, quaternionOf);
    await rig.show(() => shot.at(0), 0);
    const cover = pages.coverWindow(home);
    cover(1);
    sound.play('arrive');
    walker.goTo(new Vector3(0.4, 0, 13.6), { face: new Vector3(0, 0, -30) });
    const stopCover = engine.onUpdate(() => cover(1 - ease(Math.min(1, age() / 1.9))));
    const began = performance.now(), age = () => (performance.now() - began) / 1000;
    rig.show((seconds) => shot.at(seconds), 0);
    setTimeout(paintWelcome, PAINT_AT * 1000);
    await Promise.race([wait(shot.duration * 1000), anyKey()]);
    stopCover();
    cover(0);
  }
  if (!painted) paintWelcome();
  pages.setContent(home, own.content);
  opening = false;
  rig.yaw = 0.21; // the first picture: the visitor stands beside the street they could walk into, not before it
  rig.pitch = -0.03;
  if (skip) walker.place(new Vector3(0.4, 0, 13.6), Math.PI);
  await rig.release(skip || calm ? 0 : 1.7);
  ui.show(true);
  memory.count();
  const wished = readAddress(asWritten(location.hash.slice(1)));
  if (wished && wished.kind !== 'local') travel.go(wished); // anybody can write a link to this page
}

function addressOf(p, place) {
  if (place === 'X Square') return 'internet://square';
  const quarter = Object.values(NAMED).find((q) => q.name === place);
  if (quarter) { const garden = quarter === GARDENS && gardenAt(p.x, p.z); return `internet://${quarter.id}${garden ? `/${garden.id.slice(7)}` : ''}`; }
  const arm = Object.values(ARMS).find((a) => a.name === place);
  const s = arm.dir.x * p.x + arm.dir.z * p.z - SQUARE.half;
  if (arm.id === 'timeline') return `internet://timeline/${Math.floor(yearAt(s))}`;
  return `internet://${{ com: '.com', org: '.org', localhost: 'localhost' }[arm.id]}/${Math.max(1, Math.round(s))}`;
}
/** What stands after the # of our own address. A lone per cent sign makes no sense there, but somebody may have typed one. */
const asWritten = (text) => { try { return decodeURIComponent(text); } catch { return text; } };
const sameHost = (a, b) => { try { return new URL(a).hostname.replace(/^www\./, '') === new URL(b).hostname.replace(/^www\./, ''); } catch { return false; } };
const nextFrame = () => new Promise((ok) => requestAnimationFrame(ok));
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const ease = (t) => t * t * (3 - 2 * t);
const anyKey = () => new Promise((ok) => { for (const type of ['keydown', 'pointerdown']) window.addEventListener(type, ok, { once: true }); });

start().catch((error) => {
  console.error(error);
  const sheet = document.getElementById('arrival') || document.body.appendChild(document.createElement('div'));
  sheet.textContent = `The city could not be built: ${error.message}`;
});
