// Robin Vale does not exist. The vault of this made-up person is there for everybody who wants to try the city, to work on it or to
// show it without showing themselves:  npm start -- --vault demo
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../../tools/bundle.mjs';
import { featuresWith } from '../../tools/features.mjs';

/** Every part of the city adds what it needs to be tried: features/<name>/demo.mjs exports demo(now), a list of entries. */
export async function moveIn(vault, { root = ROOT, now = Date.now(), log = console.error } = {}) {
  vault.put({ kind: 'name', source: 'you', value: 'Robin Vale' });
  for (const name of featuresWith('demo.mjs', root)) {
    try { vault.putMany((await import(pathToFileURL(path.join(root, 'features', name, 'demo.mjs')).href)).demo(now)); } catch (error) { log(`Robin Vale comes without what "${name}" adds: ${error.message}`); }
  }
}
