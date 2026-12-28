import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as esbuild from 'esbuild';
import { ROOT } from '../tools/bundle.mjs';

process.env.TZ = 'America/New_York';
// Only the placing of posts is tested here, so the network and drawing modules are left out of the bundle.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-test-'));
await esbuild.build({
  stdin: { contents: "export * from './src/app/posts.js'; export * from './src/world/plan.js'; export { PLACES } from './src/world/placement.js'; export * from './src/web/yearBelow.js';", resolveDir: ROOT }, bundle: true, format: 'esm', platform: 'node', outfile: path.join(dir, 'a.mjs'), logLevel: 'silent',
  plugins: [{ name: 'without-network', setup(b) { b.onResolve({ filter: /\/web\/(api|cards|timeline)\.js$/ }, (a) => ({ path: a.path, namespace: 'empty' })); b.onLoad({ filter: /.*/, namespace: 'empty' }, () => ({ contents: 'export const post=0,feed=0,cardElement=0,drawCard=0,TIMELINE=[];' })); } }] });
const { PLACES, createPosts, layYear, pickInOrder, placeOfYear, yearAt } = await import(path.join(dir, 'a.mjs'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

test('more posts than cases: each case gets the closest year, in order, none twice', () => {
  const got = pickInOrder([2026, 2016, 2006], [2026.9, 2022, 2016.2, 2012, 2006.2]);
  assert.deepEqual(got, [0, 2, 4]);
});
test('fewer posts than cases: every post is shown once, in order, the other cases stay empty', () => {
  const got = pickInOrder([2026, 2021, 2016, 2011, 2006], [2026, 2010, 2006]);
  assert.deepEqual(got, [0, null, null, 1, 2]);
});
test('no posts at all', () => assert.deepEqual(pickInOrder([2026, 2006], []), [null, null]));

test('what the line at the bottom says about a post: the day on your own clock, but a day alone is the same everywhere', () => {
  const { describe } = createPosts({}), post = { source: 'bluesky', author: { name: 'Somebody' }, url: 'https://bsky.app/profile/a.example/post/b' };
  assert.deepEqual(describe({ ...post, time: '2026-12-23T04:30:00Z' }), { title: 'Somebody', line: 'Bluesky, December 22, 2026, 11:30\u00a0PM', address: post.url });
  assert.equal(describe({ ...post, source: 'x', time: '2006-03-21' }).line, 'X, March 21, 2006');
  assert.equal(describe({ ...post, time: null }).line, 'Bluesky');
});

test('the pavement, the posts and the address agree on the year, and no year lies under a tree or a poster case', () => {
  const standing = PLACES.filter((p) => p.arm === 'timeline' && ['tree', 'panel', 'lamp'].includes(p.kind));
  for (let year = 2006; year <= 2026; year++) {
    const s = placeOfYear(year);
    assert.equal(Math.floor(yearAt(s + 0.1)), year > 2025 ? new Date().getFullYear() : year, `behind the stone of ${year}`);
    for (const p of standing) assert.ok(Math.abs(p.s - s) > 1.2, `${year} lies under the ${p.kind} at ${p.s} m`);
  }
  const cases = standing.filter((p) => p.kind === 'panel');
  assert.equal(Math.floor(yearAt(Math.max(...cases.map((p) => p.s)))), 2006, 'the last cases show the first year');
});

test('the year below a post is as wide as the sheet, smaller where the post needs the room, and never touches it', () => {
  const sheet = { width: 560, height: 997, year: 2012 };
  const short = layYear({ ...sheet, used: 248 });
  assert.deepEqual(short, { text: '2012', width: 560, height: 997, x: 28, y: 969, size: 252 }, 'four digits of half their size each, between two margins');
  assert.equal(layYear({ ...sheet, used: 224 }).y, short.y, 'all years stand on the same line');
  for (let used = 0; used <= 1000; used += 7) {
    const year = layYear({ ...sheet, used });
    if (!year) { assert.ok(used > 850, `there was room below ${used} px`); continue; }
    assert.ok(year.size <= 252 && year.size >= 64);
    assert.ok(year.y - year.size * 0.68 >= used + 27, `it lies on a post of ${used} px`);
  }
  assert.equal(layYear({ ...sheet, height: 807, used: 792 }), null, 'the post on the big screen fills its window');
  assert.equal(layYear({ ...sheet, used: undefined }), null, 'nobody knows how tall the post is');
});
