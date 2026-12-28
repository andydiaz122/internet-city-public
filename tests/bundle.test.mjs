// What is in which page. The city and the town are made from the same sources, and neither of them drags the other along.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PAGES } from '../server/page.mjs';
import { ROOT, bundleFile, bundleSource, featureList } from '../tools/bundle.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-bundle-'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

/** Every source file that has gone into a page, seen from the project folder. */
async function sourcesOf({ entry, half }) {
  const { metafile } = await bundleFile(path.join(ROOT, entry), 'nowhere.js', { half, write: false, metafile: true });
  return new Set(Object.keys(metafile.inputs).map((file) => path.relative(ROOT, path.resolve(file)).split(path.sep).join('/')));
}
const city = await sourcesOf(PAGES['/']), town = await sourcesOf(PAGES['/town']);

const ONLY_CITY = ['src/main.js', 'src/people/crowd.js', 'src/world/city.js', 'src/world/web.js', 'src/world/lines.js', 'src/world/trees.js', 'src/world/skyline.js', 'src/world/additions.js', 'src/app/travel.js', 'src/app/home.js', 'features/goals/page.js'];
const ONLY_TOWN = ['src/town/main.js', 'src/town/parts.js', 'src/town/place.js', 'src/town/walk.js', 'src/town/desk.js'];
const BOTH = ['src/engine/engine.js', 'src/player/camera.js', 'src/player/walker.js', 'src/world/ways.js', 'src/web/pages.js', 'src/app/me.js', 'src/ui/index.js'];

test('nobody from the crowd and no house of the city is in the page of the town, and the other way round', () => {
  // Both ways, so that a file that is called something else tomorrow is missed here and not simply absent from both.
  for (const file of ONLY_CITY) { assert.ok(city.has(file), `${file} is not in the city either`); assert.ok(!town.has(file), `the town drags ${file} along`); }
  for (const file of ONLY_TOWN) { assert.ok(town.has(file), `${file} is not in the town either`); assert.ok(!city.has(file), `the city drags ${file} along`); }
  for (const file of BOTH) assert.ok(city.has(file) && town.has(file), `${file} serves both pages`);
});

test('both bundles use procedural figures and exclude external meshes and photo readers', () => {
  for (const files of [city, town]) {
    assert.ok(files.has('src/people/hero.js'));
    for (const file of files) assert.doesNotMatch(file, /(?:people\/(?:wardrobe|likeness)\/|figures\/heads\/|\.glb$)/);
  }
});

test('a part of the city is in the page that it has a half for', async () => {
  const part = (name, files) => { for (const [file, text] of Object.entries(files)) { fs.mkdirSync(path.join(dir, 'features', name), { recursive: true }); fs.writeFileSync(path.join(dir, 'features', name, file), text); } };
  const works = 'export async function create() { return {}; }\n';
  part('of-the-city', { 'page.js': works });
  part('of-the-town', { 'town.js': works });
  part('of-both', { 'page.js': works, 'town.js': works });
  part('unfinished', { 'page.js': works, 'town.js': 'export const nothing = 1;\n' });
  const names = async (half) => [...(await featureList(dir, half)).matchAll(/name: "([^"]+)"/g)].map(([, name]) => name).sort();
  assert.deepEqual(await names('page.js'), ['of-both', 'of-the-city', 'unfinished']);
  assert.deepEqual(await names('town.js'), ['of-both', 'of-the-town'], 'a half that gives no create is left out, and the rest of the town goes on');
  assert.deepEqual(await names(undefined), await names('page.js'), 'who asks for no half gets the one of the city');
});

test('what is written in a file of facts comes into a page by an import', async () => {
  fs.writeFileSync(path.join(dir, 'facts.json'), JSON.stringify({ table: 'round', chairs: 6 }));
  const { outputFiles: [{ text }] } = await bundleSource(`import facts from ${JSON.stringify(path.join(dir, 'facts.json'))} with { type: 'json' }; export const chairs = facts.chairs;`, 'nowhere.js', { write: false });
  const file = path.join(dir, 'facts.mjs');
  fs.writeFileSync(file, text);
  assert.equal((await import(file)).chairs, 6);
});
