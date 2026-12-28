import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createPacking } from '../src/materials/packing.js';
import { bundleSource } from '../tools/bundle.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-test-'));
await bundleSource(`export * from './src/geometry/batch.js'; export { BoxGeometry, BufferAttribute, BufferGeometry, InterleavedBuffer, InterleavedBufferAttribute } from 'three/webgpu';`, path.join(dir, 'a.mjs'), { platform: 'node' });
const { mergeParts, placement, BoxGeometry, BufferAttribute, BufferGeometry, InterleavedBuffer, InterleavedBufferAttribute } = await import(path.join(dir, 'a.mjs'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

const part = (geometry, o = {}) => ({ geometry, matrix: placement(o), tint: o.tint || [1, 1, 1], grime: o.grime || 0, extra: o.extra || null });

/** More than zero when the faces of a closed shape look outward. */
function volume({ attributes: { position: { array: p } }, index: { array: index } }) {
  let sum = 0;
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
    sum += (p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c])) / 6;
  }
  return sum;
}

test('parts keep their size, and mirrored ones are not turned inside out', () => {
  const box = new BoxGeometry(1, 2, 3), near = (a, b) => assert.ok(Math.abs(a - b) < 1e-4, `${a} instead of ${b}`);
  near(volume(mergeParts([part(box, { x: 4, ry: 1 })])), 6);
  near(volume(mergeParts([part(box, { x: 4, ry: 1, sx: -1 })])), 6);
  near(volume(mergeParts([part(box.toNonIndexed(), { sx: -1, s: 2 }), part(box, { y: 9 })])), 54);
});

test('normals keep their length when a part is stretched', () => {
  const { array } = mergeParts([part(new BoxGeometry(), { sx: 5, sy: 0.1, rz: 0.4 })]).attributes.normal;
  for (let i = 0; i < array.length; i += 3) assert.ok(Math.abs(Math.hypot(array[i], array[i + 1], array[i + 2]) - 1) < 1e-6);
});

test('tint and grime reach every point, and an own colour of the part is laid over them', () => {
  const plain = new BoxGeometry(), own = new BoxGeometry(), { count } = own.attributes.position;
  own.setAttribute('color', new BufferAttribute(new Float32Array(count * 4).fill(0.5), 4));
  const merged = mergeParts([part(plain, { tint: [2, 0.5, 0], grime: 0.2 }), part(own, { tint: [1, 1, 1], grime: 0.5 })]);
  const colour = merged.attributes.color.array, first = [255, 128, 0, 51], second = [128, 128, 128, 191]; // sqrt(tint / 2)
  for (let i = 0; i < count; i++) assert.deepEqual([...colour.subarray(i * 4, i * 4 + 4)], first);
  for (let i = count; i < count * 2; i++) assert.deepEqual([...colour.subarray(i * 4, i * 4 + 4)], second);
});

test('a value for a special material is there for its own part only', () => {
  const { flap } = mergeParts([part(new BoxGeometry(), { extra: { flap: [1, 2, 3, 4] } }), part(new BoxGeometry())]).attributes;
  assert.deepEqual([...flap.array.subarray(0, 8)], [1, 2, 3, 4, 1, 2, 3, 4]);
  assert.deepEqual([...flap.array.subarray(23 * 4, 25 * 4)], [1, 2, 3, 4, 0, 0, 0, 0]);
});

test('model files that pack their numbers land in the same place', () => {
  const box = new BoxGeometry(), { position, normal, uv } = box.attributes, { count } = position;
  const row = new Float32Array(count * 8), packed = new BufferGeometry(), whole = new BufferGeometry();
  for (let i = 0; i < count; i++) row.set([position.getX(i), position.getY(i), position.getZ(i), normal.getX(i), normal.getY(i), normal.getZ(i), uv.getX(i), uv.getY(i)], i * 8);
  const buffer = new InterleavedBuffer(row, 8);
  packed.setAttribute('position', new InterleavedBufferAttribute(buffer, 3, 0));
  packed.setAttribute('normal', new InterleavedBufferAttribute(buffer, 3, 3));
  packed.setAttribute('uv', new InterleavedBufferAttribute(buffer, 2, 6));
  packed.setIndex(box.index);
  whole.setAttribute('position', new BufferAttribute(Int16Array.from(position.array, (v) => Math.round(v * 32767)), 3, true));
  whole.setIndex(box.index);
  const o = { x: 3, rx: 0.5, s: 2 }, right = mergeParts([part(box, o)]).attributes;
  const same = (a, b, most) => a.array.forEach((v, i) => assert.ok(Math.abs(v - b.array[i]) <= most));
  for (const name of ['position', 'normal', 'uv']) same(right[name], mergeParts([part(packed, o)]).attributes[name], 0);
  same(right.position, mergeParts([part(whole, o)]).attributes.position, 1e-4);
});

test('signs of all sizes lie on their sheet without touching, and little of it is lost', () => {
  const SIZE = 1024, GAP = 6, sheet = createPacking(SIZE, GAP), lying = [];
  let seed = 7;
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let misses = 0; misses < 60;) {
    const w = Math.round(10 + 190 * chance() ** 2), h = Math.round(8 + 120 * chance() ** 2), at = sheet.place(w, h);
    if (at) lying.push({ ...at, w, h }); else misses++;
  }
  for (const [i, a] of lying.entries()) {
    assert.ok(a.x >= GAP && a.y >= GAP && a.x + a.w <= SIZE - GAP && a.y + a.h <= SIZE - GAP, `a sign hangs over the edge: ${JSON.stringify(a)}`);
    for (const b of lying.slice(i + 1)) assert.ok(a.x + a.w + GAP <= b.x || b.x + b.w + GAP <= a.x || a.y + a.h + GAP <= b.y || b.y + b.h + GAP <= a.y, `two signs lie on each other: ${JSON.stringify([a, b])}`);
  }
  const used = lying.reduce((sum, a) => sum + (a.w + GAP) * (a.h + GAP), 0) / SIZE ** 2;
  assert.ok(used > 0.8, `only ${Math.round(used * 100)} % of the sheet are used by ${lying.length} signs`);
});

test('a sign as big as the sheet has room on an empty one only', () => {
  const sheet = createPacking(512, 6);
  assert.deepEqual(sheet.place(500, 500), { x: 6, y: 6 });
  assert.equal(sheet.place(1, 1), null);
  assert.equal(createPacking(512, 6).place(501, 20), null);
});
