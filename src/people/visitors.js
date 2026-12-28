// The other people in the city: a figure for each of them, a slip with their name above the head, and above that what they say.
import { Group, Vector3 } from 'three/webgpu';
import { LOTS } from '../world/plan.js';
import { Aside } from './crowd/aside.js';
import { buildingBoxes } from './visitors/buildings.js';
import { compileBeside } from './visitors/compile.js';
import { createFigures } from './visitors/figure.js';
import { createLayout } from './visitors/layout.js';
import { createPaper } from './visitors/paper.js';
import { createSight } from './visitors/sight.js';
import { readingTime } from './visitors/words.js';

const AIR = 0.2, MOST_AIR = 30; // between the head and the slip: metres, but never more than so many CSS pixels, or a name hangs far above somebody near
const NEAR = 25, FAR = 40; // metres: full size up to NEAR, a little smaller until FAR
const SMALLEST = 0.8;
const BEYOND = 2; // metres: a slip comes nearer than FAR and goes this much later, so it does not blink at the border
const APPEAR = 0.16, VANISH = 0.08; // seconds for a slip to come and to go; it goes faster, because another may need its place
const GROW = 0.2; // seconds for a figure to come
const SETTLE = 0.045; // seconds, how quickly a slip moves to a better place
const SENTENCES = 3; // slips of talk above one head; what is said meanwhile waits for its turn
const LEAST = 3; // seconds that every one of them stays
const WAITING = 5; // sentences; somebody who talks faster than anybody reads loses the oldest of them
const RISE = { name: 112, talk: 250 }; // CSS pixels a slip may be raised to make room: a name three rows and a bit, talk more, because it is worth more
const LINE = 12; // CSS pixels: a slip raised by more than this gets a strip down to its head
const DOOR = { over: 2.2, before: 0.5 }; // metres: where the slip hangs that says how many are inside

/**
 * @param {{presence:object, camera:PerspectiveCamera, terrain?:((x:number, z:number)=>number)|{height(x:number, z:number):number}, materials?:object, calm?:boolean, make?:Function, lots?:object[], door?:(lot:string)=>Matrix4}} o
 *   presence: see web/presence.js; terrain: height of the ground; materials: passed on to createHero; calm: no movement of slips;
 *   door: the threshold of a house, looking out; without it the middle of its front
 * @returns {{group:Group, update(dt:number, t:number):void, near(position:{x:number, z:number}, distance?:number):object|null, shows(id):boolean, close():void}}
 *   update: once per frame, after the camera has moved; near: the person standing next to that place, or null; shows: is that person in the picture,
 *   near enough to be read, and no house between? For everybody else there are the slips at its edge (ui/others.js)
 */
export function createVisitors({ presence, camera, terrain, materials, calm, make, lots = LOTS, door = (id) => lots.find((lot) => lot.id === id)?.matrix }) {
  const group = new Group(), bodies = new Group(), slips = new Group(), others = new Map();
  group.name = 'visitors';
  group.userData.bake = false; // nothing here stands still: no part in the baked light, nor in the shadows of still things
  group.add(bodies, slips);
  const pixelRatio = Math.min(globalThis.devicePixelRatio || 1, 2), quiet = calm ?? globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const compiling = compileBeside((object) => { for (let o = object; o; o = o.parent) if (o === bodies) return true; return false; });
  const paper = createPaper({ pixelRatio }), figures = createFigures({ group: bodies, materials, make, compiling });
  const sees = createSight(buildingBoxes(lots)), arrange = createLayout();
  const ground = typeof terrain === 'function' ? terrain : terrain?.height ? (x, z) => terrain.height(x, z) : null;
  const head = new Vector3(), seen = new Vector3(), at = new Vector3(), here = new Vector3(), aside = new Aside();
  let drawnAt = 0, drawn = 0, warm = 30;

  // The first slip ever drawn makes the graphics chip prepare; that happens here, before anybody comes.
  const first = createSlip('name', ' ');
  first.mesh.frustumCulled = false;
  first.mesh.onBeforeRender = (renderer) => compiling.watch(renderer);

  const stops = [
    presence.onJoin(meet),
    presence.onLeave((person) => { const other = others.get(person.id); if (other) { other.figure.leave(); other.left = true; } }),
    presence.onSay(({ person, text }) => {
      const other = others.get(person.id);
      if (!other) return;
      // Nothing is drawn while the page is hidden, but time goes on.
      other.unsaid = [...other.unsaid, { text, at: drawnAt + (performance.now() - drawn) / 1000 }].slice(-WAITING);
      other.figure.play('talk');
    }),
    presence.onWave(({ person }) => others.get(person.id)?.figure.play('wave')),
  ];
  for (const person of presence.people.values()) meet(person);

  function meet(person) {
    others.set(person.id, { ...silent(), person, figure: figures.figure(person.look, person.id), look: person.look, height: 1.76, size: 0, jumps: person.jumps, hides: false, gone: 0 });
  }
  /** What there is to read above a head, or a door, before anything has been written. dx, dy: from where the slips would be to where there is room. */
  function silent() { return { name: null, talk: [], unsaid: [], readUntil: 0, shows: false, far: true, left: false, dx: 0, dy: 0, settled: false, strip: null }; }

  function createStrip() {
    const mesh = paper.strip();
    slips.add(mesh);
    return { mesh, fade: 0 };
  }

  function createSlip(kind, text) {
    const mesh = paper.slip(kind, text);
    slips.add(mesh);
    return { mesh, text, width: mesh.userData.width, height: mesh.userData.height, fade: 0, up: null, until: Infinity, under: false };
  }

  /** Brings the slips of talk up to date. The newest is the lowest, and the oldest always goes first. */
  function talk(other, t) {
    for (const old of other.talk) if (t > old.until && !old.fade) discard(old);
    other.talk = other.talk.filter((s) => t <= s.until || s.fade);
    while (other.unsaid.length && other.talk.filter((s) => t <= s.until).length < SENTENCES) {
      const { text, at } = other.unsaid.shift(), from = other.talk.length ? t : at;
      other.readUntil = Math.max(from, other.readUntil) + readingTime(text) / 1000; // who reads it reads what came before first
      const until = Math.max(from + LEAST, other.readUntil);
      if (until > t) other.talk.unshift(Object.assign(createSlip('talk', text), { until }));
    }
  }

  function update(dt, t) {
    drawnAt = t; drawn = performance.now();
    camera.updateMatrixWorld();
    paper.update();
    if (warm) first.mesh.visible = --warm > 0;
    const picture = { width: globalThis.innerWidth, height: globalThis.innerHeight, tan: Math.tan((camera.fov * Math.PI) / 360) };
    const labels = [], { me } = presence; // main.js tells presence where the visitor is before it calls this
    aside.look(camera, me ? here.set(me.x, ground ? ground(me.x, me.z) : me.y, me.z) : null);
    countInside();
    for (const [id, other] of others) {
      if (other.figure && !other.left) stand(other, dt, t);
      const label = lookFor(other, picture, t);
      if (label) labels.push(label);
      else if (other.left) { [other.name, ...other.talk, other.strip].forEach(discard); others.delete(id); }
    }
    const places = arrange(labels.filter((l) => l.wanted), picture, t);
    startAnew(labels.flatMap((label) => show(label, places.get(label.key), picture, dt)));
  }

  /** Whoever steps inside stays before the window as a figure and reads. Over the door it says how many do, and not who: that is written above their heads. */
  function countInside() {
    const many = new Map();
    for (const { inside } of presence.people.values()) if (inside) many.set(inside, (many.get(inside) || 0) + 1);
    for (const lot of many.keys()) {
      const at = !others.has(`in ${lot}`) && door(lot);
      if (at) { seen.set(0, 0, DOOR.before).applyMatrix4(at); others.set(`in ${lot}`, { ...silent(), person: { id: `in ${lot}`, name: '' }, lot, figure: null, x: seen.x, y: seen.y, z: seen.z, height: DOOR.over }); }
    }
    for (const other of others.values()) if (other.lot) { const n = many.get(other.lot) || 0; other.left = !n; if (n) other.person.name = `${n} inside`; }
  }

  /** The body: where it is, how it walks. */
  function stand(other, dt, t) {
    const { person, figure } = other, { hero } = figure, { x, z, heading, speed, turn, jumps } = person;
    if (person.look !== other.look) { other.look = person.look; figure.dress(person.look); }
    if (jumps !== other.jumps) { other.jumps = jumps; other.size = 0; other.settled = false; }
    other.x = x; other.z = z; other.y = ground ? ground(x, z) : person.y; other.head = other.height * 0.92;
    aside.step(other, dt, false);
    if (!hero) return;
    other.height = hero.height;
    figure.fade(other.gone);
    if (figure.unpack(t) || other.size) other.size = quiet ? 1 : Math.min(1, other.size + dt / GROW);
    hero.group.position.set(x, other.y, z);
    hero.group.rotation.y = heading;
    hero.group.scale.setScalar(Math.max(0.001, 1 - (1 - other.size) ** 3)); // 2 mm: too small to be seen, but drawn
    hero.group.visible = other.gone < 1;
    hero.move({ speed, turn });
    hero.update(dt, t);
  }

  /** What there is to read above somebody's head, how large, and whether it should be seen at all. Null: nothing. */
  function lookFor(other, picture, t) {
    const { person } = other;
    if (other.x === undefined) return null;
    if ((other.name?.text ?? '') !== person.name) {
      const fade = other.name?.fade || 0;
      discard(other.name);
      other.name = person.name ? Object.assign(createSlip('name', person.name), { fade, under: fade > 0 }) : null; // a new name lies where the old one was
    }
    head.set(other.x, other.y + other.height, other.z);
    const distance = head.distanceTo(camera.position);
    seen.copy(head).applyMatrix4(camera.matrixWorldInverse);
    const depth = -seen.z, metre = picture.height / (2 * picture.tan * Math.max(depth, 0.3)); // CSS pixels per metre there
    const air = Math.min(AIR * metre, MOST_AIR), x = picture.width / 2 + seen.x * metre, y = picture.height / 2 - seen.y * metre - air;
    other.far = distance > (other.far ? FAR : FAR + BEYOND);
    const inPicture = depth > 0.4 && x > -30 && x < picture.width + 30 && y > -picture.height / 2 && y < picture.height + 30;
    talk(other, t);
    const size = distance < NEAR ? 1 : 1 - (1 - SMALLEST) * Math.min(1, (distance - NEAR) / (FAR - NEAR));
    const stack = [other.name, ...other.talk].filter(Boolean), living = stack.filter((s) => t <= s.until); // nobody has to have a name
    other.shows = !other.left && inPicture && !other.far && sees(other, camera.position, head, t);
    const wanted = other.shows && living.length > 0 && !other.hides;
    if (!wanted && stack.every((s) => !s.fade)) { other.settled = false; return null; }
    return {
      key: person.id, other, wanted, x, y, air, depth, distance, size, stack, t, reach: living.length > 1 ? RISE.talk : RISE.name,
      width: Math.max(...living.map((s) => s.width)) * size, height: living.reduce((sum, s) => sum + s.height, 0) * size,
    };
  }

  /** Puts the slips of one person into the world. `place` is missing when there is no room or nothing should be seen.
   *  @returns {{slip:object, left:number, right:number, top:number, bottom:number, order:number}[]} what shows, in CSS pixels */
  function show({ other, wanted, x, y, air, depth, distance, size, stack, t, width, height }, place, picture, dt) {
    const follow = quiet || !other.settled ? 1 : 1 - Math.exp(-dt / SETTLE);
    if (place) {
      other.dx += (place.left + width / 2 - x - other.dx) * follow;
      other.dy += (place.top + height - y - other.dy) * follow;
      other.settled = true;
    }
    const bottom = y + other.dy;
    const fade = (thing, on) => {
      const was = thing.fade, step = quiet ? 1 : on ? dt / APPEAR : dt / VANISH, { userData: paint } = thing.mesh.material;
      thing.fade = on ? Math.min(1, was + step) : Math.max(0, was - step);
      thing.mesh.visible = thing.fade > 0;
      // Complete: nothing shines through any more. That holds until it has been drawn, for while somebody uses a page no pictures are made.
      const anew = (was < 1 && thing.fade === 1) || (paint.anew && !paint.drawn);
      Object.assign(paint, { fade: thing.fade, anew: anew ? 1 : 0, drawn: false });
      return thing.mesh.visible;
    };
    const shown = [], order = 10_000 - distance;
    let up = 0; // the slips of one person touch, so that it is clear who says what
    for (const slip of stack) {
      const stays = t <= slip.until;
      slip.up = slip.up === null ? up : slip.up + (up - slip.up) * follow;
      if (stays) up += slip.height * size;
      if (!fade(slip, Boolean(place && wanted && stays))) continue;
      const w = slip.width * size, h = slip.height * size, left = fine(x + other.dx - w / 2), low = fine(bottom - slip.up);
      put(slip.mesh, left, low - h, w, h, depth, picture, order);
      shown.push({ slip, left, right: left + w, top: low - h, bottom: low, order });
    }
    const raised = y - bottom > LINE;
    if (raised) other.strip ||= createStrip();
    if (other.strip && fade(other.strip, Boolean(raised && place && wanted))) {
      const { mesh } = other.strip, { width: w } = mesh.userData, hair = y + air * 0.8; // it ends just above it
      put(mesh, fine(x - w / 2), fine(bottom), w, Math.max(1, hair - bottom), depth, picture, 9000);
    }
    return shown;
  }

  /** Where one slip has lain on another, the lower one would keep the letters of the upper one for a while (paper.js). */
  function startAnew(shown) {
    for (const a of shown) {
      const under = shown.some((b) => b !== a && b.order >= a.order && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1);
      if (under || a.slip.under) a.slip.mesh.material.userData.anew = 1;
      a.slip.under = under;
    }
  }

  const fine = (v) => Math.round(v * pixelRatio) / pixelRatio; // edges on whole pixels stay sharp

  /** Everything in CSS pixels, except the depth in metres. `order`: later is on top, and all of it after everything else. */
  function put(mesh, left, top, width, height, depth, picture, order) {
    const metre = (2 * picture.tan * depth) / picture.height; // metres per CSS pixel
    at.set((left + width / 2 - picture.width / 2) * metre, (picture.height / 2 - top - height / 2) * metre, -depth);
    mesh.position.copy(at.applyMatrix4(camera.matrixWorld));
    mesh.quaternion.setFromRotationMatrix(camera.matrixWorld);
    mesh.scale.set(width * metre, height * metre, 1);
    mesh.renderOrder = order;
  }

  function discard(slip) { if (slip) paper.discard(slip.mesh); }

  function near(position, distance = 2.4) {
    let nearest = null, least = distance;
    for (const person of presence.people.values()) {
      const d = Math.hypot(person.position.x - position.x, person.position.z - position.z);
      if (d <= least) { nearest = person; least = d; }
    }
    return nearest;
  }

  return {
    group, update, near,
    shows: (id) => Boolean(others.get(id)?.shows),
    close() {
      for (const stop of stops) stop();
      for (const other of others.values()) { other.figure?.leave(); [other.name, ...other.talk, other.strip].forEach(discard); }
      others.clear();
      figures.close();
      compiling.close();
      discard(first);
      paper.dispose();
      group.removeFromParent();
    },
  };
}
