// The gates as things: shut leaves are really in the way, and with calm() nothing swings.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, MeshBasicMaterial } from 'three/webgpu';

const context = new Proxy({}, { get: (_, name) => (name === 'measureText' ? (t) => ({ width: t.length * 20 }) : name === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
let drawn = 0;
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => { drawn++; return context; } }) };
const { createGates } = await import('../gates.js');
const { GARDENS } = await import('../../../src/world/quarters/plan.js');
const { PORTAL } = await import('../../../src/world/quarters/houses.js');
const says = (more = {}) => ({ title: 'A club', text: 'The word of the host.', foot: 'You are invited', free: false, open: false, lit: false, club: false, ...more });
function build({ calm = false } = {}) {
  const inTheWay = new Set(), swung = [], ways = { add: (footprint) => { inTheWay.add(footprint); return () => inTheWay.delete(footprint); } };
  return { gates: createGates({ materials: { get: () => new MeshBasicMaterial() }, ways, calm: () => calm, onSwing: (one) => swung.push(one.number) }), inTheWay, swung };
}
test('a gate that shuts is in the way at once, and it is out of the way as soon as it begins to open', () => {
  const { gates, inTheWay, swung } = build(), { leaves: [left], gate } = gates.at(4);
  assert.equal(inTheWay.size, 0);
  const open = left.rotation.y;
  gates.set(4, says());
  assert.equal(inTheWay.size, 1);
  const [{ matrix, w, d }] = inTheWay;
  assert.deepEqual([matrix.elements[12], matrix.elements[14], w], [gate.x, gate.z, gate.half * 2]);
  assert.ok(d >= 0.1);
  for (let i = 0; i < 40; i++) gates.update(0.05);
  assert.ok(Math.abs(left.rotation.y) < 1e-6 && Math.abs(open) > 1.5);
  gates.set(4, says({ open: true }));
  assert.equal(inTheWay.size, 0);
  assert.equal(left.rotation.y === open, false);
  for (let i = 0; i < 40; i++) gates.update(0.05);
  assert.equal(left.rotation.y, open);
  assert.deepEqual(swung, [4, 4]);
});
test('with calm() a gate stands where it belongs without a swing, and so does the first picture', () => {
  for (const [o, how] of [[{ calm: true }, {}], [{}, { quick: true }]]) { const { gates } = build(o); gates.set(1, says(), how); assert.ok(Math.abs(gates.at(1).leaves[0].rotation.y) < 1e-6); }
});
test('said twice, a gate is neither shut twice nor painted twice', () => {
  const { gates, inTheWay, swung } = build();
  gates.set(2, says()); const before = drawn;
  gates.set(2, says()); gates.set(2, says({ lit: true, club: true }));
  assert.deepEqual([inTheWay.size, swung.length, drawn], [1, 1, before]);
  assert.ok(gates.at(2).lantern.group.visible && gates.at(2).lantern.glass.emissiveIntensity > 0);
  gates.set(2, says({ club: true })); assert.equal(gates.at(2).lantern.glass.emissiveIntensity, 0);
});
test('a card with the name stands before each taken chair, and none when nobody sits there', () => {
  const { gates } = build(), { mesh } = gates.at(3).cards, seen = () => [mesh.visible, mesh.geometry.drawRange.count / 12];
  gates.set(3, says({ open: true, club: true, names: ['Ada', 'Ben', 'Eve'] })); assert.deepEqual(seen(), [true, 3]);
  gates.set(3, says({ open: true, club: true, names: Array(9).fill('W'.repeat(40)) })); assert.deepEqual(seen(), [true, 5]);
  gates.set(3, says({ open: true })); assert.equal(mesh.visible, false);
  assert.ok([...mesh.geometry.attributes.normal.array].every(Number.isFinite));
});
test('what is drawn stands where the leaves stand, and all six gates are few things to draw', () => {
  const { gates } = build(), all = [], leaf = new Matrix4();
  gates.group.traverse((o) => { if (o.isInstancedMesh) all.push(o); });
  assert.deepEqual(all.map((o) => o.count), [12, 12]);
  const same = (number) => gates.at(number).leaves.every((one, i) => all.every((o) => { o.getMatrixAt((number - 1) * 2 + i, leaf); return leaf.elements.every((x, n) => Math.abs(x - one.matrix.elements[n]) < 1e-5); }));
  assert.ok([1, 2, 3, 4, 5, 6].every(same));
  gates.set(5, says()); gates.update(0.7);
  assert.ok(same(5) && same(6));
  assert.notDeepEqual(gates.at(5).leaves[0].matrix.elements, gates.at(6).leaves[0].matrix.elements);
});
test('the large window of a house is lit exactly while something was said there, and stands where the alley sees it over the wall', () => {
  const { gates } = build(), WALL_TOP = 0.15 + 2.7 + 0.19;
  for (const { id, side, gate } of GARDENS.plots) {
    const number = Number(id.slice(7)), { window } = gates.at(number);
    assert.equal(window.visible, false, `${id} is lit before anybody has said anything`);
    gates.set(number, says({ lit: true, club: true })); assert.equal(window.visible, true, `${id} stays dark`);
    gates.set(number, says({ club: true })); assert.equal(window.visible, false, `${id} stays lit`);
    const { x, y, z } = window.position, top = y + window.geometry.parameters.height / 2, looks = -Math.cos(window.rotation.y) * side;
    assert.ok(top > WALL_TOP + 0.6, `${id}: the window ends at ${top}`);
    assert.ok(Math.abs(z) > Math.abs(gate.z) + 0.3 && Math.abs(z) < 9 && Math.sign(z) === side && Math.abs(x - gate.x) < 6.5, `${id}: ${x}, ${z}`);
    assert.ok(looks > 0.99, `${id} shows its back to the alley`);
  }
});
test('the plate with the rule hangs on the front of the pier beside the arch, where nothing of the wall stands before it', () => {
  const { gates } = build();
  for (const { id, side, gate } of GARDENS.plots) {
    const { plate } = gates.at(Number(id.slice(7))), { width } = plate.geometry.parameters, before = (gate.z - plate.position.z) * side, off = Math.abs(plate.position.x - gate.x);
    assert.ok(before > PORTAL.face && before < PORTAL.face + 0.06, `${id}: ${before} m before the middle of the wall, the pier ends at ${PORTAL.face}`);
    assert.ok(Math.abs(off - PORTAL.beside) + width / 2 <= PORTAL.pier / 2, `${id}: the plate is wider than its pier`);
    assert.ok(off - width / 2 > gate.half, `${id}: the plate hangs into the arch`);
  }
});
