// Other people's programs. They come in exactly one version, and none may start something while it is being installed: that would run on
// every computer of everybody who tries the city, before they have seen a line of it.
import fs from 'node:fs/promises';
import path from 'node:path';

const BY_ITSELF = /^(pre|post)?install$/, SAFE = 'ignore-scripts=true';
const read = (file) => fs.readFile(file, 'utf8').catch(() => null);
/** Settings of npm may hold keys. A file that says nothing but "start nothing" does not, and it is the one that is wanted here. */
export const isHarmless = (text) => text.split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#')).every((line) => line.replace(/\s/g, '') === SAFE);

/** Every package that lies in node_modules, also those with an @ and those below others. */
async function* packagesIn(folder) {
  for (const name of (await fs.readdir(folder).catch(() => [])).sort()) {
    if (name.startsWith('.')) continue;
    const at = path.join(folder, name);
    if (name.startsWith('@')) { yield* packagesIn(at); continue; }
    const text = await read(path.join(at, 'package.json'));
    if (text) yield { name: JSON.parse(text).name || name, about: JSON.parse(text), builds: (await fs.readdir(at)).includes('binding.gyp') };
    yield* packagesIn(path.join(at, 'node_modules'));
  }
}

/** @returns {Promise<Array<{file:string, what:string}>>} */
export async function checkPackages(root) {
  const file = 'package.json', about = JSON.parse(await fs.readFile(path.join(root, file), 'utf8')), { dependencies = {}, devDependencies = {}, scripts = {} } = about, found = [];
  for (const [name, version] of Object.entries({ ...dependencies, ...devDependencies })) if (!/^\d+\.\d+\.\d+$/.test(version)) found.push({ file, what: `${name} has no fixed version` });
  for (const name of Object.keys(scripts)) if (BY_ITSELF.test(name) || name === 'prepare') found.push({ file, what: `"${name}" would run on every computer that installs this` });
  const settings = await read(path.join(root, '.npmrc'));
  if (settings?.trim() && isHarmless(settings)) return found; // then npm starts nothing by itself
  const starting = new Set();
  for await (const { name, about: { scripts: own = {} }, builds } of packagesIn(path.join(root, 'node_modules'))) if (builds || Object.keys(own).some((script) => BY_ITSELF.test(script))) starting.add(name);
  const lock = JSON.parse(await read(path.join(root, 'package-lock.json')) ?? '{}');
  for (const [at, { hasInstallScript }] of Object.entries(lock.packages ?? {})) if (hasInstallScript) starting.add(at.split('node_modules/').at(-1));
  for (const name of starting) found.push({ file, what: `${name} starts a program while it is being installed. A file .npmrc with the line ${SAFE} prevents that` });
  return found;
}
