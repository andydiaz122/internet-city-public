import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, Vector3 } from 'three/webgpu';
import { createHero, CHOICES } from '../src/people/hero.js';
import { createCompany } from '../src/town/figures/table.js';
import { LOOKS } from '../src/town/figures/looks.js';

function checkDrawing(hero) {
  const [body] = hero.group.children;
  assert.ok(body.isInstancedMesh && body.count > 20);
  assert.ok(body.count <= body.instanceMatrix.count);
  assert.ok(body.instanceMatrix.array.every(Number.isFinite));
  assert.ok(body.instanceColor.array.every(Number.isFinite));
  return body;
}

test('a visitor can change clothes, walk, stop, and ride without loading an asset', async () => {
  const hero = await createHero(), body = checkDrawing(hero), before = body.instanceColor.array.slice();
  await hero.setLook({ body: 'b', height: '1.65', top: '#783438', hair: 'long', glasses: 'round' });
  assert.equal(hero.height, 1.65);
  assert.notDeepEqual(before, body.instanceColor.array);
  hero.move({ speed: 1.4 });
  for (let i = 0; i < 120; i++) hero.update(1 / 60);
  const heard = hero.footfalls;
  assert.ok(heard >= 3 && heard <= 5);
  hero.move({ speed: 0 });
  hero.play('wave');
  for (let i = 0; i < 120; i++) hero.update(1 / 60);
  assert.equal(hero.footfalls, heard);
  const contacts = { saddle: [0, 1, -0.3], pedals: [[0.12, 0.35, 0.1], [-0.12, 0.2, -0.1]], grips: [[0.25, 1, 0.22], [-0.25, 1, 0.22]] };
  hero.move({ speed: 3, ride: { bike: { seat: 1 }, contacts } });
  hero.update(0.1);
  checkDrawing(hero);
  assert.equal(hero.footfalls, heard);
  hero.dispose();
});

test('the reader can hold a book and a guest can look up, speak and take a sip', async () => {
  const hero = await createHero({ seed: 'guest' });
  await hero.sit({ seat: { kind: 'bench', h: 0.44 } });
  const { sitter } = hero.inside();
  for (const { hip, knee } of sitter.legs) {
    assert.ok(sitter.at(knee)[2] > sitter.at(hip)[2]);
    assert.ok(sitter.at(knee)[1] * sitter.size > 0.44);
  }
  assert.ok(hero.eyes[1] < 1.4 && hero.eyes[1] > 1);
  hero.watch(new Vector3(2, 1.8, 1));
  hero.speak(0.7);
  hero.show({ smile: 0.5 });
  hero.update(0.1);
  assert.ok(hero.inside().face.mouth > 0);
  hero.give({ home: [-0.2, 0.76, 0.5], high: 0.05, tall: 0.1 });
  assert.ok(hero.act('drink'));
  for (let i = 0; i < 12; i++) hero.update(0.1);
  assert.ok(hero.lifted && hero.glass(new Matrix4()).elements[13] > 0.76);
  for (let i = 0; i < 30; i++) hero.update(0.1);
  assert.ok(!hero.lifted);
  await hero.sit(null);
  assert.ok(hero.eyes[1] > 1.5);
  checkDrawing(hero);
  hero.dispose();
});

test('all wardrobe options fit in the drawing and use finite transforms', async () => {
  const hero = await createHero();
  for (const [part, choices] of Object.entries(CHOICES)) for (const choice of choices) {
    await hero.setLook({ glasses: 'round', beard: 'short', topStyle: 'puffer', hat: 'cap', [part]: choice.id || choice });
    checkDrawing(hero);
  }
  hero.dispose();
});

test('the town seats each guest with the same renderer as the visitor', async () => {
  const company = await createCompany({ group: new Group() });
  const guests = Object.entries(LOOKS).map(([id, look], i) => company.seat({
    id, look, seat: { kind: 'chair', x: i, y: 0, z: -1, ry: 0, h: 0.45 },
    table: { x: i, z: 0, r: 0.67, h: 0.75 }, cup: null,
  }));
  for (let i = 0; i < 24; i++) {
    company.update(1 / 60, i / 60, new Vector3(0, 1.2, 1));
    await Promise.resolve();
  }
  assert.ok(company.ready);
  assert.ok(guests.length > 0);
  for (const guest of guests) {
    assert.ok(guest.head().toArray().every(Number.isFinite));
    assert.ok(guest.play('nod'));
  }
  company.close();
});
