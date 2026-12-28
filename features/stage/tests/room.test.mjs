// The room, who stands in it, and the picture of both: measured, because nobody looks at twelve scenes after every change.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group, MeshBasicMaterial, PerspectiveCamera, Vector3 } from 'three/webgpu';
import { CHOICES } from '../../../src/people/outfit.js';
import { REHEARSAL } from '../../../src/world/quarters/plan.js';
import { glance, mouthAt, seated } from '../actor.js';
import { CAST, SILENT } from '../cast.js';
import { PROPS, SOLID } from '../props.js';
import { buildIdle, buildRoom, buildStill, createLamps, placeOn } from '../set.js';
import { shotOf } from '../shot.js';
import { bill, file, harder } from './stand.mjs';

const materials = { get: () => new MeshBasicMaterial() }, [X0, Z0, X1, Z1] = REHEARSAL.stage;
const gap = ([x, z], { at, face = 0 }, [w, d]) => { const a = (face * Math.PI) / 180, dx = x - at[0], dz = z - at[1]; return Math.hypot(Math.max(0, Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) - w / 2), Math.max(0, Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) - d / 2)); };

test('all twelve scenes have somebody opposite, five sentences and ways to make them harder; nobody wears what the wardrobe does not have', () => {
  const ids = file.scenes.map((s) => s.id).sort();
  for (const has of [CAST, bill.scenes, harder.scenes]) assert.deepEqual(Object.keys(has).sort(), ids);
  const looks = [...Object.values(CAST), ...Object.values(CAST).map((c) => c.second).filter(Boolean), ...Object.values(SILENT)].map((c) => c.look);
  for (const look of looks) for (const [part, value] of Object.entries(look)) if (CHOICES[part]) assert.ok(CHOICES[part].some((c) => (c.id ?? c) === value), `${part}: ${value}`);
  assert.equal(new Set(looks.map((l) => JSON.stringify(l))).size, looks.length, 'No two look alike.');
  for (const [id, list] of Object.entries(harder.scenes)) for (const v of list) if (v.silent) assert.ok(SILENT[id], `${id}/${v.id}: nobody is there`);
});

test('every thing of the kit is as large as the kit says and stands on the floor', () => {
  for (const { id: prop, size: [w, d, h], maxTriangles } of file.kit) {
    assert.ok(PROPS[prop], `${prop} is missing`);
    const box = new Box3();
    let triangles = 0;
    PROPS[prop]({ add(material, geometry, o = {}) { triangles += (geometry.index?.count ?? geometry.attributes.position.count) / 3; geometry.computeBoundingBox(); const { x = 0, y = 0, z = 0 } = o; box.union(geometry.boundingBox.clone().translate(new Vector3(x, y, z))); } });
    const size = box.getSize(new Vector3());
    if (w > 0.2) assert.ok(size.x <= w * 1.35 + 0.05 && size.x >= w * 0.6, `${prop} is ${size.x.toFixed(2)} m wide, not ${w}`);
    if (h > 0.2 && !['clock', 'window', 'whiteboard', 'screen'].includes(prop)) assert.ok(Math.abs(size.y - h) < h * 0.2, `${prop} is ${size.y.toFixed(2)} m high, not ${h}`);
    assert.ok(box.min.y > -0.06, `${prop} is in the floor`);
    assert.ok(triangles <= maxTriangles * 3, `${prop} has ${triangles} triangles, the kit wants ${maxTriangles}`);
    assert.ok(size.z < d + 0.75, `${prop} is ${size.z.toFixed(2)} m deep`);
  }
});

test('every room stands on the stage with all its things, and the visitor\'s mark is free', () => {
  for (const scene of file.scenes) {
    const { group, solid, place } = buildRoom({ materials, scene, wall: '#cccccc' }), { them, you, second } = CAST[scene.id];
    const box = new Box3().setFromObject(group);
    assert.ok(box.min.x > X0 && box.max.x < X1 && box.min.z > Z0 && box.max.z < Z1, `${scene.id} does not fit on the stage`);
    assert.ok(solid.length > 0);
    assert.equal(group.userData.bake, false);
    for (const p of scene.place.props) if (p.at && SOLID[p.prop]) for (const mark of [you, second?.you].filter(Boolean)) assert.ok(gap(mark, p, SOLID[p.prop]) >= 0.28, `${scene.id}: the visitor stands in the ${p.prop}`);
    for (const one of [them, second].filter(Boolean)) if (one.seat) assert.ok(scene.place.props.some((p) => p.prop === one.seat && p.at && gap(one.at, p, [0.3, 0.3]) < 0.12), `${scene.id}: there is no ${one.seat} to sit on`);
    const at = place.point(you);
    assert.ok(at.z > Z0 && at.z < Z1 && at.x > X0 && at.x < X1);
  }
});

test('in the picture the face of the other one is where nothing covers it: not the card, not the subtitle, not the visitor', () => {
  for (const scene of file.scenes) for (const [width, height] of [[1600, 900], [1280, 720], [1920, 1080], [390, 844]]) {
    const cast = CAST[scene.id], place = placeOn(scene.place.size);
    for (const o of [{ ...cast.them, you: cast.you }, ...(cast.second ? [cast.second] : [])]) {
      const you = place.point(o.you), them = place.point(o.at), tall = o.seat ? 1.24 : Number((o.look ?? cast.look).height) * 0.94;
      for (const age of [0, 3, 9]) {
        const { position, target, fov } = shotOf({ you: you.toArray(), them: them.toArray(), tall, width, height, age, far: cast.far }), camera = new PerspectiveCamera(fov, width / height, 0.05, 200);
        camera.position.set(...position); camera.lookAt(...target); camera.updateMatrixWorld();
        const seen = (x, y, z) => { const v = new Vector3(x, y, z).project(camera); return [((v.x + 1) / 2) * width, ((1 - v.y) / 2) * height]; };
        const [x, y] = seen(them.x, them.y + tall * 0.93, them.z), name = `${scene.id} ${width}x${height}`;
        if (width < 700) { assert.ok(x > 50 && x < width - 50 && y > 215 && y < height * 0.42, `${name}: the face is at ${x.toFixed(0)}, ${y.toFixed(0)}`); continue; }
        assert.ok(x > 160 && x < width - 440 - 60, `${name}: the face is at ${x.toFixed(0)}, behind the card`);
        assert.ok(y > 90 && y < height - 190, `${name}: the face is at a height of ${y.toFixed(0)}`);
        const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion), [edge] = seen(you.x + right.x * 0.34, you.y + 1.4, you.z + right.z * 0.34), [head] = seen(you.x, you.y + 1.65, you.z);
        assert.ok(x - edge > width * 0.025, `${name}: the visitor's shoulder covers the face (${edge.toFixed(0)} against ${x.toFixed(0)})`);
        assert.ok(head > -60, `${name}: of the visitor nothing is to be seen (${head.toFixed(0)})`);
      }
    }
  }
});

test('somebody who says nothing is seen all the same: beside the other one, before the card, and not in the furniture', () => {
  for (const [id, silent] of Object.entries(SILENT)) for (const [width, height] of [[1600, 900], [1280, 720]]) {
    const scene = file.scenes.find((s) => s.id === id), { them, you, look, far } = CAST[id], place = placeOn(scene.place.size), tall = them.seat ? 1.24 : Number(look.height) * 0.94;
    const { position, target, fov } = shotOf({ you: place.point(you).toArray(), them: place.point(them.at).toArray(), tall, width, height, age: 9, far }), camera = new PerspectiveCamera(fov, width / height, 0.05, 200);
    camera.position.set(...position); camera.lookAt(...target); camera.updateMatrixWorld();
    const seen = (at, y) => { const v = place.point(at); return ((new Vector3(v.x, v.y + y, v.z).project(camera).x + 1) / 2) * width; };
    const x = seen(silent.at, silent.seat ? 1.15 : 1.55);
    assert.ok(x > seen(them.at, tall) + 80 && x < width - 440 - 40, `${id} ${width}x${height}: ${x.toFixed(0)}`);
    if (silent.seat) assert.ok(scene.place.props.some((p) => p.prop === silent.seat && p.at && gap(silent.at, p, [0.3, 0.3]) < 0.12), `${id}: there is no ${silent.seat} to sit on`);
    else for (const p of scene.place.props) if (p.at && SOLID[p.prop]) assert.ok(gap(silent.at, p, SOLID[p.prop]) >= 0.2, `${id}: somebody stands in the ${p.prop}`);
  }
});

test('whoever is calm sees no movement of the camera', () => {
  const at = (age, calm) => shotOf({ you: [0, 0, 2], them: [0, 0, 0], width: 1600, height: 900, age, calm });
  assert.deepEqual(at(1, true), at(7, true));
  for (const axis of [0, 1]) { const moved = Math.abs(at(1, false).position[axis] - at(7, false).position[axis]); assert.ok(moved > 0.001 && moved < 0.08, `It moves ${moved} m.`); }
});

test('the mouth moves while somebody speaks and stays between closed and open', () => {
  const all = Array.from({ length: 400 }, (_, i) => mouthAt(i / 30));
  assert.ok(all.every((v) => v >= 0 && v <= 1));
  assert.ok(Math.max(...all) > 0.7 && Math.min(...all) < 0.1);
  assert.equal(glance('looks at the laptop'), 'down');
  assert.equal(glance('looks out of the window'), null);
  assert.equal(glance('looks up'), null);
  assert.equal(glance('waits'), null);
  const { contacts } = seated('chair', 'table');
  assert.ok(contacts.saddle[1] > 0.35 && contacts.grips[0][0] > 0 && contacts.grips[1][0] < 0);
});

test('the lamps come up and go out, and at once for whoever is calm', () => {
  const lamps = createLamps(), room = new Group();
  assert.equal(lamps.mesh.count, 14);
  assert.equal(lamps.lit, false);
  lamps.on(true, true);
  assert.equal(lamps.lit, true);
  lamps.shine(room, placeOn([4, 4, 2.6]).matrix, [4, 4], 2.35);
  assert.equal(room.children.length, 2);
  assert.ok(buildStill(materials).children.length > 0 && buildIdle(materials).userData.bake === false);
});
