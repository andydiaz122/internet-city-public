// Whether columns and stalls stand where nobody needs the room: measured in the city's own plan, with everything that stands in it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { bundleSource } from '../../../tools/bundle.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'street-places-'));
after(() => fs.rmSync(dir, { recursive: true, force: true }));
await bundleSource(`export * from './features/street/places.js'; export { layWeb } from './src/world/web.js'; export { createWays } from './src/world/ways.js'; export { ARMS, LOTS, STREET } from './src/world/plan.js'; export { PLACES } from './src/world/placement.js'; export { doorOf as doorAt } from './src/world/shopfronts/layout.js'; export { lookOf } from './src/world/shopfronts/trades.js'; export { Matrix4, Vector3 } from 'three/webgpu';`, path.join(dir, 'a.mjs'), { platform: 'node' });
const { ARMS, COLUMN, CORNERS, LOTS, Matrix4, PLACES, STALL, Vector3, columnAt, createWays, doorAt, footprints, layWeb, lookOf, noticeOf, placesOf, sidesOf } = await import(path.join(dir, 'a.mjs'));

const LONG = { van: 5.5, car: 4.4, trike: 2.2, scooter: 1.95 }, SIZE = { tree: [1.5, 1.2], panel: [1.4, 0.42], bench: [1.8, 0.68], lamp: [0.5, 0.5], planter: [2.4, 0.6], bikes: [3.3, 1.55] };
const things = PLACES.filter((p) => p.kind !== 'barrier').map((p) => ({ kind: p.kind, matrix: p.matrix, w: p.model ? 1.9 : (SIZE[p.kind] ?? [0.6, 0.6])[0], d: LONG[p.model] ?? (SIZE[p.kind] ?? [0.6, 0.6])[1] })), ways = createWays(things);
const doorOf = (lot) => ({ lot, site: lot.spec?.site || lot.id, at: lot.spec ? lot.matrix.clone().multiply(new Matrix4().makeTranslation(doorAt(lot.spec, lookOf(lot.spec)), 0, 0)) : lot.matrix, door: { width: 1.1 } });
const doors = LOTS.filter((l) => l.spec?.site || l.empty).map(doorOf), lines = layWeb(doors, createWays(things.filter((t) => t.kind !== 'vehicle')));
const spot = (matrix) => new Vector3().setFromMatrixPosition(matrix), away = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

const group = CORNERS, places = placesOf(group), columns = group.columns.map((c) => [c, spot(columnAt(c))]);

test(`eleven posters and a notice on four columns, and four stalls, each with a name of its own`, () => {
  assert.deepEqual([places.length, places.filter((p) => p.kind === 'stall').length, new Set(sidesOf(group).map((p) => p.id)).size, places.includes(noticeOf(group)), noticeOf(group).arm], [15, 4, 16, false, 'timeline']);
});
test(`columns leave the walking zone, the crossings, the painted lines, the doors and everything that stands there alone`, () => {
  for (const [[arm, side, s], at] of columns) {
    const name = `${arm} ${side}`;
    assert.ok(COLUMN.across + COLUMN.foot < 7.4, name);
    assert.ok(COLUMN.across - COLUMN.foot > 5.5, `${name} stands on the road`);
    assert.ok(s - COLUMN.foot > 4.5, `${name} stands on the crossing`);
    for (const t of things) assert.ok(away(spot(t.matrix), at) > COLUMN.foot + (t.kind === 'vehicle' ? 1 : Math.min(t.w, t.d) / 2), `${name} stands in a ${t.kind}, ${away(spot(t.matrix), at).toFixed(2)} m`);
    for (const d of doors) assert.ok(away(spot(d.at), at) > 3, `${name} stands before ${d.site}`);
    for (const l of lines) for (const p of l.points) assert.ok(away(p, at) > COLUMN.foot, `${name} stands on the line of ${l.site ?? l.host ?? ''}`);
    assert.ok(ARMS[arm]);
  }
});
test(`stalls stand on lots without a house, inside of them, and leave the middle free for the sign`, () => {
  for (const { lot } of places.filter((p) => p.kind === 'stall')) {
    assert.ok(lot.empty, lot.id);
    assert.ok(Math.abs(STALL.aside) + STALL.width / 2 <= lot.width / 2, `${lot.id} is ${lot.width} m wide`);
  }
  assert.ok(Math.abs(STALL.aside) - STALL.width / 2 > 0.4);
  assert.ok(STALL.front < 0);
});
test(`before every poster there is room to stand, with everything in the way that is in the way`, () => {
  const taken = [...group.columns.flatMap(footprints.column), ...group.stalls.map(footprints.stall)].map((box) => ways.add(box));
  for (const p of sidesOf(group)) assert.ok(ways.free(p.stand.x, p.stand.z, 0.3), `${p.id}: ${p.stand.toArray().map((v) => v.toFixed(1))}`);
  for (const [c, at] of columns) assert.ok(!ways.free(at.x + 0.6, at.z), `one walks through the column ${c}`);
  for (const out of taken) out();
  for (const [, at] of columns) assert.ok(ways.free(at.x, at.z, 0.2), 'what was added goes away again');
});
