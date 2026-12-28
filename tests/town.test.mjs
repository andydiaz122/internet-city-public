// The small town, without a browser: its ground, its doors, the camera that goes through them, and the chairs. What stands there is the stand-in, plain boxes
// that keep to the same contracts; townHouses.test.mjs asks the same of the houses as they are built.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bundleSource } from '../tools/bundle.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-town-'));
await bundleSource(`export * from '${globalThis.TOWN ?? './src/town/stand-in.js'}'; export { from } from './src/town/doors.js'; export { createWalk, inTheWay } from './src/town/walk.js'; export { createPlaces } from './src/town/place.js'; export { createResidents } from './src/town/residents.js'; export { Group, MeshBasicMaterial, MeshStandardNodeMaterial, PerspectiveCamera, Texture, Vector3 } from 'three/webgpu'; export { float, vec3, vec4 } from 'three/tsl';`, path.join(dir, 'town.mjs'), { platform: 'node' });
const { HOUSES, START, open, height, buildTown, buildBar, buildHome, buildSetHouse, from, createWalk, inTheWay, createPlaces, createResidents, Group, MeshBasicMaterial, MeshStandardNodeMaterial, PerspectiveCamera, Texture, Vector3, float, vec3, vec4 } = await import(path.join(dir, 'town.mjs'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

const birds = () => Array.from({ length: 1024 }, () => ({ set() { return this; }, copy() { return this; } })); // the pigeons of the square write into their material where they are
const kit = { paint: vec3(1), grime: float(0), surfaces: { wood_varnished: { albedo: 'a', normal: 'n', orm: 'o' } }, load: () => new Texture(), clouds: () => vec4(0), standard: () => Object.assign(new MeshStandardNodeMaterial(), { colorNode: vec3(1), normalNode: {} }) };
const materials = { get: () => Object.assign(new MeshBasicMaterial(), { userData: { poses: birds(), coats: birds() } }), define: () => new MeshBasicMaterial(), kit }, engine = { size: { width: 1600, height: 900 }, sky: { bounce: { rooms: null } } };
const [town, bar, home, setHouse] = [await buildTown({ materials, engine, scene: new Group() }), await buildBar({ materials, engine }), await buildHome({ materials, engine }), await buildSetHouse({ materials, engine })];
const DOORS = town.doors.map((door) => [door.id, door]), ROOMS = [['bar', bar], ['home', home]];

/** People made of nothing. They need a moment until they can be drawn, and their heads are where heads are. */
const createCompany = async ({ group }) => {
  const people = [];
  return {
    people, group,
    seat({ id, seat, table, cup }) { const person = { id, seat, table, cup, ready: false, gone: false, head: () => new Vector3(seat.x + Math.sin(seat.ry) * 0.12, seat.y + 1.2, seat.z + Math.cos(seat.ry) * 0.12), leave() { person.gone = true; }, age: 0 }; people.push(person); group.userData.atOnce = Math.max(group.userData.atOnce || 0, people.filter(({ ready }) => !ready).length); return person; },
    update(dt) { for (const person of people) if ((person.age += dt) > 0.4) person.ready = true; },
    close() { group.userData.closed = true; },
  };
};

/** Somebody at the start, and a clock that runs as fast as the computer can count. */
function visit({ rate = 60 } = {}) {
  const camera = new PerspectiveCamera(47, 16 / 9, 0.08, 900), walk = createWalk({ town, bar, home, setHouse, houses: HOUSES, start: START, open, height, camera }), { walker, rig, doorways, ways } = walk, dt = 1 / rate;
  const visitor = { laid: null }, scene = new Group(), places = createPlaces({ scene, camera, engine, materials, rig, walker, ways, rooms: new Map(ROOMS), setHouse, createCompany, at: doorways.at, laid: (room) => { visitor.laid = room; } });
  const step = (want = { x: 0, z: 0 }, run = false) => { walker.update(dt, { ...want, run }); doorways.update(dt); rig.update(dt, dt); camera.updateMatrixWorld(); setHouse.update(dt, 0); places.update(dt, 0, camera.position); };
  /** Lets time go by until something has been done. */
  async function during(work, seconds = 40, each = () => {}) {
    let answer, done = false;
    Promise.resolve(work).then((a) => { answer = a; done = true; }, (error) => { answer = error; done = true; });
    for (let t = 0; t < seconds && !done; t += dt) { step(); each(); await null; await null; await null; }
    assert.ok(done, `nothing came of it in ${seconds} s; the visitor is at ${walker.position.toArray().map((v) => v.toFixed(1))}`);
    if (answer instanceof Error) throw answer;
    return answer;
  }
  for (let i = 0; i < rate; i++) step();
  return Object.assign(visitor, { ...walk, camera, places, scene, step, during, dt });
}
const at = (p) => `${p.x.toFixed(2)}, ${p.z.toFixed(2)}`;

test('the visitor begins in the open air, on free ground, and looks at the bar', () => {
  const { walker, ways, house, rig, camera } = visit();
  assert.equal(house(), null);
  assert.ok(ways.free(START.x, START.z), 'something stands where the visitor begins');
  const { x, z } = bar.box ? town.doors.find((d) => d.id === 'bar') : {}, way = rig.forward(), off = Math.acos((way.x * (x - walker.position.x) + way.z * (z - walker.position.z)) / Math.hypot(x - walker.position.x, z - walker.position.z));
  assert.ok(off < 0.45, `the bar is ${off.toFixed(2)} radians beside the middle of the first picture`);
  assert.ok(Math.hypot(camera.position.x - walker.position.x, camera.position.z - walker.position.z) > 2.2, 'the camera has room behind the visitor');
});

for (const [id, door] of DOORS) test(`from the start one walks through the door "${id}" and out again, and never through a wall`, async () => {
  const visitor = visit(), { walker, ways, house, beside, during } = visitor;
  const onGround = () => { const { x, z } = walker.position, out = ways.pushOut({ x, z }); assert.ok(open(x, z, 0.3), `in a wall at ${at(walker.position)}`); assert.ok(Math.hypot(out.x - x, out.z - z) < 0.05, `in something at ${at(walker.position)}`); };
  assert.equal(await during(walker.goTo(beside(door, -1.5)), 40, onGround), true, 'no way in');
  assert.equal(house(), id, `ended at ${at(walker.position)}`);
  assert.equal(await during(walker.goTo(beside(door, 2)), 40, onGround), true, 'no way out');
  assert.equal(house(), null);
});

/** What is wrong with the camera in this one picture: it is in a wall, or a wall is between it and the visitor's eyes. */
function seenThrough({ camera, walker }) {
  const c = camera.position, p = walker.position, eyes = { x: p.x, y: p.y + 1.6, z: p.z }, steps = Math.ceil(Math.hypot(c.x - eyes.x, c.z - eyes.z) / 0.05);
  if (!open(c.x, c.z, 0.05)) return `it is in a wall at ${at(c)}`;
  for (let k = 1; k <= steps; k++) {
    const x = c.x + ((eyes.x - c.x) * k) / steps, y = c.y + ((eyes.y - c.y) * k) / steps, z = c.z + ((eyes.z - c.z) * k) / steps;
    const lintel = town.doors.find((door) => { const { out, side } = from(door, x, z); return out < 0 && out > -0.3 && Math.abs(side) < door.w / 2; });
    if (!open(x, z, 0) || (lintel && y > height(x, z) + lintel.h)) return `a wall lies between it and the visitor at ${at({ x, z })}, ${y.toFixed(1)} m up`;
  }
  return null;
}

const COMING = [['straight', [0, 4]], ['across the square', [2.6, 3.2]], ['from the other side', [-2.6, 3.2]], ['along the front', [3, 0.8]]]; // metres to the right of a door and before it
for (const [id, door] of DOORS) test(`the camera goes in and out through the door "${id}" without a jump and never shows the inside of a wall`, () => {
  let walks = 0;
  for (const visitor of [visit({ rate: 60 }), visit({ rate: 15 })]) for (const run of [false, true]) for (const [way, [right, before]] of COMING) for (const aside of [0, 0.9, -0.9]) {
    const { walker, rig, house, beside, camera, ways, step, dt } = visitor, rate = Math.round(1 / dt), s = Math.sin(door.ry), c = Math.cos(door.ry);
    const begin = new Vector3(door.x + s * before + c * right, 0, door.z + c * before - s * right), said = `${rate} pictures a second, ${run ? 'running' : 'walking'} ${way}, looking ${aside} aside`;
    if (!ways.free(begin.x, begin.z)) continue;
    walks++;
    walker.place(begin, 0);
    const step1 = beside(door, 0.45), inside = beside(door, -1.2), legs = [step1, inside, step1, beside(door, 4)];
    rig.yaw = Math.atan2(step1.x - begin.x, step1.z - begin.z) + Math.PI + aside;
    for (let i = 0; i < rate; i++) step();
    const was = camera.position.clone();
    let late = 0, been = false;
    for (let t = 0; t < 15 && legs.length; t += dt) {
      const [goal] = legs, dx = goal.x - walker.position.x, dz = goal.z - walker.position.z, far = Math.hypot(dx, dz);
      if (far < (run ? 0.6 : 0.3)) { legs.shift(); continue; }
      step({ x: dx / far, z: dz / far }, run);
      assert.equal(seenThrough(visitor), null, `${said}, after ${t.toFixed(2)} s with the visitor at ${at(walker.position)}`);
      const pace = camera.position.distanceTo(was) / dt;
      assert.ok(pace < (run ? 52 : 34), `${said}: the camera jumps ${(pace * dt).toFixed(2)} m, to ${at(camera.position)}`);
      was.copy(camera.position);
      if (house()) { been = true; late = rig.near < 1 ? late + dt : 0; assert.ok(late < 0.14, `${said}: in the house for ${late.toFixed(2)} s, and the camera is not at the visitor's eyes yet`); }
      if (house() && rig.near === 1) assert.ok(Math.hypot(camera.position.x - walker.position.x, camera.position.z - walker.position.z) < 0.45 && Math.abs(camera.position.y - walker.position.y - 1.6) < (id === 'reading' ? 0.2 : 0.05), `${said}: the camera is ${at(camera.position)}, the visitor ${at(walker.position)}`);
    }
    assert.ok(been && !legs.length, `${said}: ended at ${at(walker.position)}`);
    for (let i = 0; i < rate * 2; i++) step();
    assert.ok(rig.near === 0 || Math.hypot(camera.position.x - walker.position.x, camera.position.z - walker.position.z) < 0.1, `${said}: outside, the camera is behind the visitor again`);
  }
  assert.ok(walks >= 24, `only ${walks} walks were possible`);
});

test('no two faces share a plane in a doorway: they would flicker before whoever goes through', () => {
  const corners = [new Vector3(), new Vector3(), new Vector3()], along = new Vector3(), up = new Vector3();
  for (const door of town.doors) {
    const faces = [], s = Math.sin(door.ry), c = Math.cos(door.ry);
    for (const part of [town, bar, home, setHouse].flatMap(({ still, moving }) => [...still, ...moving])) part.updateMatrixWorld(true), part.traverse((mesh) => {
      if (!mesh.isMesh || mesh.isInstancedMesh || mesh.isSkinnedMesh) return;
      const { position } = mesh.geometry.attributes, { index } = mesh.geometry, count = index ? index.count : position.count;
      for (let i = 0; i < count; i += 3) {
        corners.forEach((corner, k) => corner.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld));
        const middle = ['x', 'y', 'z'].map((axis) => corners.reduce((sum, corner) => sum + corner[axis] / 3, 0)), dx = middle[0] - door.x, dz = middle[2] - door.z;
        if (Math.abs(dx * c - dz * s) > door.w / 2 + 0.05 || dx * s + dz * c > 0.1 || dx * s + dz * c < -0.45 || middle[1] < 0.3 || middle[1] > 3) continue;
        const normal = along.subVectors(corners[1], corners[0]).cross(up.subVectors(corners[2], corners[0])).clone(), area = normal.length() / 2;
        if (area > 0.004) faces.push({ mesh, normal: normal.normalize(), plane: normal.dot(corners[0]), box: ['x', 'y', 'z'].map((axis) => [Math.min(...corners.map((corner) => corner[axis])), Math.max(...corners.map((corner) => corner[axis]))]) });
      }
    });
    const twice = faces.flatMap((one, i) => faces.slice(i + 1).filter((other) => other.mesh !== one.mesh && one.normal.dot(other.normal) > 0.9995 && Math.abs(one.plane - other.plane) < 0.0015
      && one.box.every(([from, to], axis) => Math.min(to, other.box[axis][1]) - Math.max(from, other.box[axis][0]) > (Math.abs(one.normal.getComponent(axis)) > 0.7 ? -0.002 : 0.03))).map((other) => `${one.mesh.name} and ${other.mesh.name}`));
    assert.deepEqual([...new Set(twice)], [], `in the doorway "${door.id}"`);
  }
});

test('every chair can be reached and sat on, and whoever sits looks round as far as a head turns', async () => {
  await setHouseUp();
  for (const [name, room] of [...ROOMS, ['office', office]]) for (const seat of room.seats) {
    const visitor = visit(), { places, rig, camera, during, walker, step } = visitor, said = `${name}, ${seat.id}`;
    if (name === 'office') for (const print of inTheWay(office)) visitor.ways.add(print);
    const door = town.doors.find((d) => d.id === (name === 'office' ? 'set' : name));
    walker.place(visitor.beside(door, -1.2), 0);
    assert.equal(await during(places.sit(room, seat)), true, `${said}: no way to this chair`);
    assert.equal(places.seat.to.id, seat.id);
    const eyes = camera.position.y - room.box.y0;
    assert.ok(Math.abs(eyes - (seat.kind === 'stool' ? 1.47 : 1.18)) < 0.02, `${said}: the eyes are ${eyes.toFixed(2)} m above the floor`);
    assert.ok(Math.hypot(camera.position.x - seat.x, camera.position.z - seat.z) < 0.3, `${said}: the eyes are not over the chair`);
    const looks = new Vector3(), facing = () => { camera.getWorldDirection(looks); return Math.atan2(looks.x, looks.z); }, off = () => Math.abs(Math.atan2(Math.sin(facing() - seat.ry), Math.cos(facing() - seat.ry)));
    assert.ok(off() < 0.02, `${said}: looks ${off().toFixed(2)} radians past the table`);
    for (const way of [1, -1]) { for (let i = 0; i < 90; i++) { rig.look(way * 0.05, way * 0.05); step(); } assert.ok(Math.abs(off() - (75 * Math.PI) / 180) < 0.02, `${said}: the head turns ${((off() * 180) / Math.PI).toFixed(0)} degrees`); assert.ok(Math.abs(Math.abs(Math.asin(looks.y)) - Math.PI / 6) < 0.02, `${said}: and tilts ${Math.asin(looks.y).toFixed(2)}`); }
    await during(places.stand());
    assert.equal(places.seat, null);
    assert.equal(await during(places.sit(room, seat)), true, `${said}: who has just got up cannot sit down again`);
    await during(places.stand());
    const across = Math.atan2(seat.x + Math.sin(seat.ry) * 1.1 - camera.position.x, seat.z + Math.cos(seat.ry) * 1.1 - camera.position.z), past = Math.abs(Math.atan2(Math.sin(facing() - across), Math.cos(facing() - across)));
    assert.ok(past < 0.1, `${said}: who gets up looks ${past.toFixed(2)} radians past what was before them`);
    assert.ok(Math.abs(camera.position.y - walker.position.y - 1.6) < 0.05, `${said}: stands up again`);
    const { x, z } = walker.position, out = visitor.ways.pushOut({ x, z });
    assert.ok(open(x, z, 0.3) && Math.hypot(out.x - x, out.z - z) < 0.05, `${said}: gets up into something, at ${at(walker.position)}`);
  }
});
const FOUR = ['ines', 'tobin', 'margo', 'sunil'].map((id) => ({ id, look: {} }));
test('people take their chairs while nobody can see it, and whoever sits down with them sees four faces at once', async () => {
  for (const mine of bar.seats.filter((s) => s.table === 'round')) {
    const visitor = visit(), { places, camera, walker, during, beside, scene, step } = visitor, door = town.doors.find((d) => d.id === 'bar'), said = `from ${mine.id}`;
    const place = await during(places.enter({ set: 'bar', table: 'round', people: FOUR, you: { seat: mine.id } })), group = scene.children.find((o) => o.name === 'company');
    assert.equal(group.position.y, 0, 'they sit in the room and not below it');
    assert.equal(group.userData.atOnce, 1, 'one after the other, or the picture stands still for as long as it takes to make them all');
    assert.ok([...place.people.values()].every(({ ready }) => ready), 'and nobody is seen half made');
    assert.equal(new Set([...place.people.values()].map(({ seat }) => seat.id).concat(mine.id)).size, 5, 'nobody sits on somebody');
    assert.ok([...place.people.values()].every(({ table, seat }) => table.id === 'round' && place.taken(seat.id)));
    assert.equal(await during(walker.goTo(beside(door, -1.3))), true);
    assert.equal(await during(place.you.sit()), true, said);
    assert.equal(place.you.seated, mine.id);
    const at = FOUR.map(({ id }) => place.screen(id));
    // From the chair that is kept free for the visitor all four are in the middle three quarters of the picture. On any other one has a neighbour at one's elbow, and turns the head a little to see them.
    const inside = ({ x, y, visible }, edge) => visible && x > edge && x < 1600 - edge && y > 150 && y < 700, where = at.map(({ x, y }, i) => `${FOUR[i].id} ${x.toFixed(0)}, ${y.toFixed(0)}`).join('; ');
    if (mine.id === 'round-5') assert.ok(at.every((one) => inside(one, 200)), `${said}: ${where} of 1600 x 900`); else assert.ok(at.filter((one) => inside(one, 40)).length >= 2 && at.every(({ x }) => x > -100 && x < 1700), `${said}: ${where} of 1600 x 900`);
    const { x, z } = place.people.get('margo').head();
    visitor.rig.yaw = Math.atan2(x - camera.position.x, z - camera.position.z) + Math.PI; step(); step();
    assert.equal(place.you.facing(), 'margo', said);
    await during(place.you.stand());
    await during(place.you.sit());
    assert.equal(await during(walker.goTo(beside(door, 6))), true, 'who is called away gets up by themselves');
    assert.equal(place.you.seated, null);
    assert.equal(visitor.rig.seat, null, 'and nobody leaves their eyes on the chair');
    let gone = false;
    place.leave().then(() => { gone = true; });
    visitor.rig.yaw = START.yaw + Math.PI;
    for (let i = 0; i < 120 && !gone; i++) { step(); await null; await null; await null; }
    assert.ok(gone && !scene.children.includes(group) && [...place.people.values()].every((p) => p.gone) && group.userData.closed, 'they have gone as soon as nobody looked');
  }
});

test('somebody who turns round before they set out is on the way already', async () => {
  const { walker, step } = visit(), begun = walker.position.clone(), there = walker.goTo(new Vector3(walker.position.x + 0.2, 0, walker.position.z + 1), { near: 0.1 });
  walker.heading = Math.PI; // looks the other way
  for (let i = 0; i < 6; i++) { step(); assert.ok(walker.busy, `picture ${i}`); await null; }
  walker.stop();
  assert.ok(!walker.busy && (await there) === false && walker.position.distanceTo(begun) < 0.6);
});

test('whoever is put somewhere goes on looking the way they were put', async () => {
  const { walker, step, during } = visit();
  assert.equal(await during(walker.goTo(new Vector3(walker.position.x, 0, walker.position.z - 2))), true);
  walker.place(walker.position, 0);
  for (let i = 0; i < 90; i++) step();
  assert.ok(Math.abs(Math.sin(walker.heading / 2)) < 0.02, `turned back by ${walker.heading.toFixed(2)} radians`);
});

test('whoever is taken to a place in a room looks at what they came for, and their head does not whirl', async () => {
  for (const [id, face] of [['bar', [-6.95, -12.3]], ['home', [-9.1, 7.85]], ['home', [-3.85, 9.6]]]) {
    const { walker, camera, rig, during, beside, step, dt } = visit(), door = town.doors.find((d) => d.id === id), looks = new Vector3();
    let was = null, most = 0;
    const watch = () => { if (rig.near === 1 && was !== null) most = Math.max(most, Math.abs(Math.atan2(Math.sin(rig.yaw - was), Math.cos(rig.yaw - was))) / dt); was = rig.yaw; };
    assert.equal(await during(walker.goTo(beside(door, -1.6), { face: new Vector3(face[0], 0, face[1]) }), 40, watch), true);
    for (let i = 0; i < 100; i++) { step(); watch(); }
    camera.getWorldDirection(looks);
    const off = Math.abs(Math.atan2(Math.sin(Math.atan2(looks.x, looks.z) - Math.atan2(face[0] - camera.position.x, face[1] - camera.position.z)), Math.cos(Math.atan2(looks.x, looks.z) - Math.atan2(face[0] - camera.position.x, face[1] - camera.position.z))));
    assert.ok(off < 0.12, `${id}: looks ${off.toFixed(2)} radians past it`);
    assert.ok(most < 3, `${id}: the head turns ${most.toFixed(1)} radians a second`);
    rig.look(0.8, 0);
    const mine = rig.yaw;
    for (let i = 0; i < 180; i++) step();
    assert.ok(Math.abs(rig.yaw - mine) < 0.01, 'and it stays where the visitor turns it');
  }
});

test('nobody appears or vanishes while the visitor looks at the chairs', async () => {
  const visitor = visit(), { places, walker, during, beside, scene, step } = visitor, door = town.doors.find((d) => d.id === 'bar');
  assert.equal(await during(walker.goTo(beside(door, -1.3), { face: new Vector3(-6.85, 0, -9.05) })), true);
  visitor.rig.yaw = Math.atan2(-6.85 - walker.position.x, -9.05 - walker.position.z) + Math.PI; step();
  let place = null;
  places.enter({ set: 'bar', table: 'round', people: FOUR }).then((p) => { place = p; });
  const wait = async (seconds) => { for (let t = 0; t < seconds; t += 1 / 60) { step(); await null; await null; await null; } };
  await wait(3);
  const group = scene.children.find((o) => o.name === 'company');
  assert.ok(!place && group.position.y < -5, 'they appear on their chairs before the eyes of the visitor');
  visitor.rig.yaw += Math.PI;
  await wait(0.5);
  assert.ok(place && group.position.y === 0, 'they do not come although nobody looks');
  visitor.rig.yaw -= Math.PI; await wait(0.2);
  place.leave();
  await wait(2);
  assert.ok(scene.children.includes(group), 'they vanish before the eyes of the visitor');
  visitor.rig.yaw += Math.PI;
  await wait(0.5);
  assert.ok(scene.children.includes(group), 'whoever turns round in the same room finds the table empty');
  let next = null;
  visitor.rig.yaw -= Math.PI; await wait(0.2);
  places.enter({ set: 'bar', table: 'round', people: FOUR.slice(0, 2) }).then((p) => { next = p; });
  await wait(1);
  assert.ok(!next && scene.children.includes(group), 'they give up their chairs before the eyes of the visitor');
  visitor.rig.yaw += Math.PI;
  await wait(1);
  assert.ok(next && !scene.children.includes(group), 'the next ones wait for chairs that nobody gives up');
  const second = scene.children.find((o) => o.name === 'company');
  next.leave();
  await wait(0.5);
  assert.ok(scene.children.includes(second));
  assert.equal(await during(walker.goTo(beside(door, 5))), true);
  assert.ok(!scene.children.some((o) => o.name === 'company'), 'outside nobody misses them');
});

test('a room is put up behind the curtain, with everybody on their chairs when it opens', async () => {
  const visitor = visit(), { places, walker, during, beside, scene, step, ways } = visitor, door = town.doors.find((d) => d.id === 'set');
  assert.equal(await during(walker.goTo(beside(door, 2))), true);
  const place = await during(places.enter({ set: 'office', people: FOUR.slice(0, 2) }), 20), group = scene.children.find((o) => o.name === 'company');
  assert.equal(group.position.y, 0);
  assert.equal(visitor.laid, place.room, 'its chairs can be sat on');
  const chair = place.seats.find(({ id }) => !place.taken(id));
  assert.ok(Math.hypot(ways.pushOut({ x: chair.x, z: chair.z }).x - chair.x, ways.pushOut({ x: chair.x, z: chair.z }).z - chair.z) > 0.1, 'one walks through its furniture');
  assert.equal(await during(place.you.sit()), true);
  await during(place.you.stand());
  assert.equal(await during(walker.goTo(beside(door, 3))), true);
  await during(place.leave());
  assert.equal(visitor.laid, null);
  assert.ok(!scene.children.includes(group) && Math.hypot(ways.pushOut({ x: chair.x, z: chair.z }).x - chair.x, ways.pushOut({ x: chair.x, z: chair.z }).z - chair.z) < 0.01, 'the room has gone and one still stumbles over it');
});

test('a room that is put up only to be seen has chairs to sit on, and nobody in the bar gets up for it', async () => {
  const visitor = visit(), { places, walker, during, beside, ways } = visitor, door = town.doors.find((d) => d.id === 'set');
  const bar = await during(places.enter({ set: 'bar', table: 'round', people: FOUR.slice(0, 2) }), 20), add = ways.add;
  let standing = 0;
  ways.add = (print) => { const gone = add(print); standing++; return () => { standing--; gone(); }; };
  assert.equal(await during(walker.goTo(beside(door, -1.4))), true);
  const [first, second] = setHouse.list ?? ['office', 'kitchen'], blocked = (room) => { const { x, z } = room.seats[0], out = ways.pushOut({ x, z }); return Math.hypot(out.x - x, out.z - z) > 0.1; };
  const one = await during(places.show(first), 20);
  assert.ok(blocked(one), 'one walks through its furniture');
  assert.equal(await during(places.sit(one, one.seats[0])), true, 'its chair cannot be sat on');
  await during(places.stand());
  assert.equal(await during(walker.goTo(beside(door, -1.4))), true, 'no way back to the slate');
  const two = await during(places.show(second), 20);
  assert.equal(visitor.laid, two, 'the chairs are those of the room that stands there');
  assert.ok(two !== one && blocked(two));
  assert.equal(standing, inTheWay(two).length, 'something of the room before it still stands in the way');
  assert.equal(places.current, bar, 'the company in the bar still sits there');
});

test('a date at the small table leaves the four at the round one where they are, and the visitor sits with whoever they have come for', async () => {
  const visitor = visit(), { places, walker, during, beside, scene, step, camera } = visitor, door = town.doors.find((d) => d.id === 'bar'), companies = () => scene.children.filter((o) => o.name === 'company').length;
  const wait = async (seconds) => { for (let t = 0; t < seconds; t += 1 / 60) { step(); await null; await null; await null; } };
  const four = await during(places.enter({ set: 'bar', table: 'round', people: FOUR, you: { seat: 'round-5' }, beside: true }));
  assert.equal(await during(walker.goTo(beside(door, -1.3), { face: new Vector3(-6.85, 0, -9.05) })), true);
  const two = await during(places.enter({ set: 'bar', table: 'two', people: [], you: { seat: 'two-1' }, beside: true }), 5); // although the visitor looks at the round table
  assert.deepEqual([places.current === two, four.gone, two.gone, companies()], [true, false, false, 2]);
  assert.deepEqual([places.at(bar, 'round') === four, places.at(bar, 'two')], [true, null], 'nobody sits at the small table yet');
  assert.equal(await during(two.you.sit()), true);
  await during(two.change([{ id: 'ruben', look: {}, seat: 'two-2' }]));
  assert.deepEqual([[...two.people.keys()], two.taken('two-2'), places.taken(bar, 'two-2'), places.at(bar, 'two') === two, two.people.get('ruben').ready], [['ruben'], true, true, true, true]);
  const { people } = two, [ruben] = [...people.values()];
  await during(two.change([{ id: 'femke', look: {}, seat: 'two-2' }]));
  assert.deepEqual([ruben.gone, [...two.people.keys()], companies()], [true, ['femke'], 2], 'one chair, one after the other');
  assert.equal(two.you.seated, 'two-1');
  const { x, z } = two.people.get('femke').head();
  visitor.rig.yaw = Math.atan2(x - camera.position.x, z - camera.position.z) + Math.PI; step(); step();
  assert.equal(two.you.facing(), 'femke');
  four.leave({ dark: true });
  await wait(0.1);
  assert.deepEqual([[...four.people.values()].every((p) => p.gone), companies(), two.you.seated, places.current === two], [true, 1, 'two-1', true], 'the others go home in the dark, and nobody gets up for that');
  await during(two.change([]));
  assert.deepEqual([two.people.size, places.at(bar, 'two')], [0, null]);
  two.leave();
  await wait(1.5);
  assert.deepEqual([two.gone, two.you.seated, places.current], [true, null, null]);
});

test('whoever comes to the visitor in the dark is well inside the picture when it is light again, in a narrow window too', async () => {
  for (const [aspect, set, table, yours, theirs] of [[16 / 9, 'bar', 'two', 'two-1', 'two-2'], [4 / 3, 'bar', 'two', 'two-1', 'two-2'], [1 / 2, 'bar', 'two', 'two-1', 'two-2']]) {
    const visitor = visit(), { places, camera, during, rig, step } = visitor, said = `${set}, ${aspect.toFixed(2)}`;
    camera.aspect = aspect; camera.updateProjectionMatrix();
    const place = await during(places.enter({ set, table, people: [], you: { seat: yours }, beside: true }));
    assert.equal(await during(place.you.sit()), true, said);
    rig.look(0.9, 0.2); // looks round while nobody is there
    const across = () => { step(); step(); return (place.screen('ruben').x / engine.size.width) * 2 - 1; };
    await during(place.change([{ id: 'ruben', look: {}, seat: theirs }]));
    assert.ok(Math.abs(across()) < 0.52, `${said}: ${across().toFixed(2)} of the way to the edge`);
    if (aspect > 1) assert.ok(Math.abs(across()) > 0.3, `${said}: nothing is left of the room beside them`);
    await during(place.you.stand());
    assert.equal(await during(place.you.sit()), true, said);
    assert.ok(Math.abs(across()) < 0.52, `${said}, sits down with them: ${across().toFixed(2)}`);
  }
});

test('whoever comes too late to a table that has been given back goes again at once', async () => {
  const visitor = visit(), { places, during, scene, step } = visitor;
  const place = await during(places.enter({ set: 'bar', table: 'two', people: [], beside: true }));
  const coming = place.change([{ id: 'ruben', look: {} }]);
  place.leave();
  await during(coming);
  for (let i = 0; i < 30; i++) { step(); await null; await null; }
  assert.deepEqual([place.people.size, scene.children.filter((o) => o.name === 'company').length, places.current], [0, 0, null]);
});

test('whoever is asked in while a date is being prepared does not stay under the ground', async () => {
  const visitor = visit(), { places, during, scene } = visitor;
  const four = places.enter({ set: 'bar', table: 'round', people: FOUR, beside: true }), two = places.enter({ set: 'bar', table: 'two', people: [], beside: true });
  await during(Promise.all([four, two]));
  assert.ok(scene.children.filter((o) => o.name === 'company').every((group) => group.position.y === 0));
});

let office = null;
/** Puts the office up, with the curtain that takes its time. */
async function setHouseUp() { if (office) return; let done = false; setHouse.show('office').then((room) => { office = room; done = true; }); for (let i = 0; i < 600 && !done; i++) { setHouse.update(1 / 60, 0); await null; await null; } assert.ok(done, 'the curtain never opens'); }

/** A body without a picture: it is where it is told to be. */
const doll = async () => ({
  group: new Group(), async sit() {}, update() {}, play() {}, show() {}, shift() {}, move() {}, watch(p, { who }) { this.sees = who; }, lookAt(p) { this.looks = p; },
  inside: () => ({ sitter: { legs: [-0.1, 0.1].map((x) => ({ hip: [x, 0.5, 0], knee: [x, 0.5, 0.4] })), at: (p) => p, size: 1 } }),
});
const BESIDE = [0, 1, 2, 3].map((i) => ({ id: `tree-${i}`, x: Math.sin(i * 1.57), y: 0.6, z: Math.cos(i * 1.57), ry: i * 1.57 })); // a bench round the tree, for a square that has none
async function neighbours() {
  const visitor = visit(), { walker, ways, doorways, scene, dt } = visitor, door = town.doors.find(({ id }) => id === 'reading'), opened = new Set();
  const residents = await createResidents({ scene, materials, ways, doorways, seats: town.seats?.length ? town.seats : BESIDE, door, make: doll });
  return Object.assign(visitor, {
    residents, door, opened,
    pass(seconds, each = () => {}) {
      for (let t = 0; t < seconds; t += dt) {
        doorways.update(dt, residents.passing);
        residents.update(dt, walker.position, walker.position);
        for (const { id } of town.doors) if (!doorways.shut(id)) opened.add(id);
        if (each(t) === true) return true;
      }
      return false;
    },
  });
}

test('somebody takes a letter to the box and goes in again; nobody sees them appear, and only their own door opens for them', async () => {
  const { residents, doorways, door, opened, pass, walker } = await neighbours(), { bearer, position: p } = residents;
  let was = false; const came = [], done = [];
  walker.place(new Vector3(START.x, 0, START.z), 0);
  assert.ok(pass(90, () => {
    const there = bearer.group.visible;
    if (there !== was) { came.push(there); assert.ok(doorways.shut(door.id), 'the door stood open while somebody appeared or was gone'); was = there; }
    if (done.at(-1) !== residents.doing) done.push(residents.doing);
    if (there) assert.ok(open(p.x, p.z, 0.15), `in a wall at ${at(p)}`);
    return came.length === 2;
  }), `is still about after a minute and a half: ${residents.doing} at ${at(p)}`);
  assert.deepEqual(done.filter((what) => what !== 'inside'), ['walks', 'posts', 'walks', 'leaves']);
  assert.deepEqual([...opened], ['reading'], 'they walk past the other doors');
  assert.ok(!pass(60, () => bearer.group.visible), 'the next letter is written in less than a minute');
});

test('whoever carries a letter waits for a visitor in their way, looks at them, goes round, and never walks through them', async () => {
  const { residents, pass, walker } = await neighbours(), { bearer, position: p } = residents, you = walker.position;
  assert.ok(pass(60, () => bearer.group.visible && Math.hypot(p.x - residents.home.x, p.z - residents.home.z) > 3.5), 'nobody has come out');
  // The visitor steps in front of them, 1.1 m away, and stays there.
  const heading = bearer.group.rotation.y; let least = Infinity, looked = false;
  walker.place(new Vector3(p.x + Math.sin(heading) * 1.1, 0, p.z + Math.cos(heading) * 1.1), 0);
  assert.ok(pass(60, () => { least = Math.min(least, Math.hypot(p.x - you.x, p.z - you.z)); looked ||= Boolean(bearer.looks); return residents.doing === 'posts'; }), `never reached the box: ${at(p)}`);
  assert.ok(looked, 'does not look up at whoever stands there');
  assert.ok(least > 0.5, `came ${least.toFixed(2)} m near`);
});

test('whoever reads on the bench looks up at a visitor who comes near, once, and goes on reading', async () => {
  const { residents, pass, walker } = await neighbours(), { reader, seat } = residents, seen = [];
  pass(2);
  assert.equal(reader.sees, 'book');
  walker.position.set(seat.x + 1.4, 0, seat.z + 1.4);
  pass(20, () => { if (seen.at(-1) !== reader.sees) seen.push(reader.sees); });
  assert.deepEqual(seen, ['you', 'book']);
});
