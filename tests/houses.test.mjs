// What one sees of the houses from the sidewalk: the address over every door, shops with something in their depth, and the doors of the garages.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bundleSource } from '../tools/bundle.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-test-'));
await bundleSource(`export { Batch } from './src/geometry/batch.js'; export { random } from './src/geometry/random.js'; export { LOTS } from './src/world/plan.js'; export { SITES } from './src/web/sites.js';
  export { buildGroundFloor } from './src/world/shopfronts.js'; export { fillMiddle } from './src/world/shopfronts/goods/middle.js'; export { WALLS } from './src/world/shopfronts/atlas.js';
  export { DESIGNS } from './src/world/shopfronts/layout.js'; export { DIGITS, rollerDoor } from './src/world/rollerDoor.js'; export { furnish } from './src/world/facades/rooms.js'; export { BoxGeometry } from 'three/webgpu';`, path.join(dir, 'a.mjs'));
const { Batch, random, LOTS, SITES, buildGroundFloor, fillMiddle, WALLS, DESIGNS, DIGITS, rollerDoor, furnish, BoxGeometry } = await import(path.join(dir, 'a.mjs'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

/** A canvas that only remembers what is written on it. */
function paper() {
  const words = [], kept = {}, size = (text) => ({ width: text.length * 10, actualBoundingBoxLeft: 0, actualBoundingBoxRight: 9, actualBoundingBoxAscent: 9, actualBoundingBoxDescent: 1 });
  const known = { fillText: (text) => words.push(text), measureText: size, createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) };
  return { words, g: new Proxy(kept, { get: (o, k) => known[k] ?? o[k] ?? (() => {}), set: (o, k, v) => { o[k] = v; return true; } }) };
}

const signs = { add(batch, o, draw) { const { words, g } = paper(); draw(g, o.width * 100, o.height * 100); batch.add('sign', Object.assign(new BoxGeometry(o.width, o.height, 0.001), { words, strip: Math.abs(o.height - 0.276) < 1e-6 }), o); } };
const built = LOTS.filter((l) => l.spec).map(({ id, spec }) => { const batch = new Batch(); return { id, spec, batch, floor: buildGroundFloor(batch, spec, { signs }) }; });
const parts = (batch) => [...batch.parts.values()].flat();
const box = ({ geometry, matrix }) => { if (!geometry.boundingBox) geometry.computeBoundingBox(); return geometry.boundingBox.clone().applyMatrix4(matrix); };

test('over the door of every site hangs its address, with a padlock only where the line is private', () => {
  for (const { id, spec, batch } of built) {
    const strips = parts(batch).filter((p) => p.geometry.strip), locks = parts(batch).filter((p) => p.geometry.name === 'lock-bow');
    assert.equal(strips.length, spec.enter ? 1 : 0, `${id} has ${strips.length} strips`);
    if (!spec.enter || !SITES[spec.site]?.url) continue;
    const { host, protocol } = new URL(SITES[spec.site].url), name = host.replace(/^www\./, ''), [word] = strips[0].geometry.words;
    assert.ok(word.startsWith(name) || name.endsWith(word), `${spec.site} is at ${name}, not at ${word}`);
    assert.equal(locks.length, protocol === 'https:' ? 1 : 0, `the lock of ${name}`);
  }
});

test('no address covers a page', () => {
  for (const { spec, batch, floor } of built) {
    if (!spec.enter || !floor.page) continue;
    const { min, max } = box(parts(batch).find((p) => p.geometry.strip)), middle = floor.page.matrix.elements[12], half = floor.page.width / 2;
    assert.ok(min.x > middle + half - 0.02 || max.x < middle - half + 0.02, `${spec.site}: the strip from ${min.x.toFixed(2)} to ${max.x.toFixed(2)} hangs before the page`);
  }
});

test('two shapes never share a name, or the locksmith sells keystones', () => {
  const made = new Map(), files = fs.readdirSync('src/world/shopfronts', { recursive: true }).filter((f) => f.endsWith('.js'));
  for (const file of files)
    for (const [, name, how] of fs.readFileSync(path.join('src/world/shopfronts', file), 'utf8').matchAll(/\bonce\(\s*'([^']+)'\s*,\s*\[[^\]]*\]\s*,\s*([^]{0,40})/g)) {
      const shape = how.replace(/\s+/g, ' ').replace(/^(\w+)\).*/, '$1').slice(0, 26);
      if (made.has(name)) assert.equal(shape, made.get(name), `two makers of "${name}", one in ${file}`);
      made.set(name, shape);
    }
  assert.ok(made.size > 60);
});

test('what stands in the depth of a shop neither leaves the room nor touches the goods in the window', () => {
  for (const picture of WALLS) for (const wide of [1.3, 2.2, 3.4, 5]) {
    const b = new Batch(), s = { b, r: random(`${picture}${wide}`), x0: -wide / 2, x1: wide / 2, z0: -1.3, z1: -2.2, ceiling: 3.4 };
    fillMiddle(s, picture);
    if (picture !== 'empty') assert.ok(parts(b).length, `nothing stands in the ${picture}`);
    for (const p of parts(b)) {
      const { min, max } = box(p), what = `${p.geometry.name} in the ${picture}, ${wide} m wide`;
      assert.ok(min.x > s.x0 - 0.06 && max.x < s.x1 + 0.06, `${what}: x ${min.x.toFixed(2)} to ${max.x.toFixed(2)}`);
      assert.ok(min.z > -2.6 && max.z < -0.95, `${what}: z ${min.z.toFixed(2)} to ${max.z.toFixed(2)}`);
      assert.ok(min.y > -0.03 && max.y < s.ceiling + 0.03, `${what}: y ${min.y.toFixed(2)} to ${max.y.toFixed(2)}`);
    }
  }
});

test('a garage door fills its opening from the sill up, and carries the number of its port', () => {
  const o = { width: 4.4, height: 3.25 }, plain = rollerDoor({ ...o, text: 'no number', seed: 'a' }), door = rollerDoor({ ...o, text: 'localhost:5173', seed: 'a' });
  door.computeBoundingBox();
  const { min, max } = door.boundingBox;
  assert.ok(Math.abs(max.y - o.height / 2) < 0.01 && Math.abs(min.y - (DESIGNS.arch.sill - o.height / 2)) < 0.03, `from ${min.y} to ${max.y}`);
  assert.ok(max.x <= o.width / 2 + 1e-6 && min.x >= -o.width / 2 - 1e-6 && max.z < 0.1);
  assert.ok(door.index.count > plain.index.count + 600);
  const looks = Object.entries(DIGITS).map(([digit, at]) => Array.from({ length: 20 }, (_, i) => {
    const spans = at((i + 0.5) / 20);
    spans.forEach(([a, b], k) => assert.ok(a < b && a >= -0.31 && b <= 0.31 && (!k || a >= spans[k - 1][1]), `${digit} at ${(i + 0.5) / 20}: ${JSON.stringify(spans)}`));
    return Array.from({ length: 12 }, (_, k) => (spans.some(([a, b]) => a <= (k - 5.5) / 20 && b >= (k - 5.5) / 20) ? '#' : '.')).join('');
  }).join('\n'));
  assert.equal(new Set(looks).size, 10);
});

test('the windows of a loft are let to several people, those of a reading room to nobody', () => {
  const windows = () => Array.from({ length: 24 }, (_, i) => ({ x: (i % 6) * 2, y: Math.floor(i / 6) * 3.6 + 0.8, w: 1.4, h: 2.2, floor: Math.floor(i / 6) * 3.6 }));
  const covers = (life, seed) => { const list = windows(); furnish(list, random(seed), { life }); return list.map((o) => o.glass.extra.look[1]); };
  const bare = (life) => { let n = 0; for (let k = 0; k < 20; k++) n += covers(life, `${life}${k}`).filter((c) => c === 0).length; return n / 480; };
  assert.deepEqual(covers('loft', 'a'), covers('loft', 'a'));
  assert.ok(bare('loft') < 0.4, `${Math.round(bare('loft') * 100)} % of the loft are bare`);
  assert.ok(bare('hall') > 0.55, `${Math.round(bare('hall') * 100)} % of the reading room are bare`);
});
