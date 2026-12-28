// Bundles the pages for the browser: src/main.js becomes dist/city.js and src/town/main.js dist/town.js, minified, with their source maps. What works
// beside a page gets a script of its own.
//   node tools/build.mjs
import { stop } from 'esbuild';
import { randomUUID } from 'node:crypto';
import { existsSync, realpathSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGES } from '../server/page.mjs';
import { ROOT, bundleFile } from './bundle.mjs';

const BESIDE = { 'likeness.js': 'people/likeness/worker.js' }; // in the output folder: seen from src/

/** A build that did not work, with one readable line per problem. */
export class BuildError extends Error {
  constructor(problems) { super(problems.join('\n')); this.name = 'BuildError'; this.problems = problems; }
}

/** One page: the city, if nothing else is said.
 *  @param {{name?:string, entry?:string, half?:string, beside?:string, outDir?:string}} o  as in PAGES (server/page.mjs); beside: the folder with the scripts that work beside the page
 *  @returns {Promise<{file:string, bytes:number, ms:number}>} of the page's own script. Throws a BuildError */
export async function buildCity({ name = 'city', entry = path.join(ROOT, 'src/main.js'), half = 'page.js', beside: folder = path.dirname(entry), outDir = path.join(ROOT, 'dist') } = {}) {
  const began = performance.now(), file = path.join(outDir, `${name}.js`);
  await fs.access(entry).catch(() => { throw new BuildError([`${path.relative(ROOT, entry)} does not exist yet.`]); });
  const beside = Object.entries(BESIDE).map(([script, source]) => [path.join(folder, source), path.join(outDir, script)]).filter(([source]) => existsSync(source));
  let files;
  try { files = (await Promise.all([[entry, file], ...beside].map(([from, to]) => bundleFile(from, to, { half, split: to === file, minify: true, sourcemap: true, write: false })))).flatMap((r) => r.outputFiles); }
  catch (error) { throw new BuildError(error.errors?.length ? error.errors.map(describe) : [error.message]); }
  // Written beside the old files and then moved over them, so nobody is ever served half a bundle. The map goes first.
  await fs.mkdir(outDir, { recursive: true });
  await clearDrafts(outDir);
  for (const { path: to, contents } of files.sort((a, b) => b.path.length - a.path.length)) {
    const draft = path.join(outDir, `.${path.basename(to)}.${randomUUID()}`);
    try { await fs.writeFile(draft, contents); await fs.rename(draft, to); } finally { await fs.rm(draft, { force: true }); }
  }
  return { file, bytes: files.find((f) => f.path === file).contents.length, ms: Math.round(performance.now() - began) };
}
const DRAFT = new RegExp(`^\\.(${[...Object.values(PAGES).map(({ name }) => `${name}.js`), ...Object.keys(BESIDE)].join('|').replaceAll('.', '\\.')})\\.`);
/** A city that is ended in the middle of a build leaves half a file. A build takes a second, so after a minute nobody is at it any more. */
async function clearDrafts(outDir) {
  for (const name of await fs.readdir(outDir)) {
    const file = path.join(outDir, name), stat = DRAFT.test(name) && await fs.stat(file).catch(() => null);
    if (stat && Date.now() - stat.mtimeMs > 60_000) await fs.rm(file, { force: true });
  }
}
const describe = ({ text, location }) => (location ? `${location.file}:${location.line}:${location.column + 1}  ${text}` : text);

/** The same, but also ends the helper program that esbuild otherwise keeps running for the next build. */
export async function buildOnce(options) {
  try { return await buildCity(options); } finally { await stop(); }
}

/** Whether a module is the program that was started, and not only imported by it. Also when its folder was reached through a link. */
export const isStarted = (moduleUrl) => Boolean(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(moduleUrl);

if (isStarted(import.meta.url)) {
  for (const { name, entry, half } of Object.values(PAGES)) try {
    const { file, bytes, ms } = await buildOnce({ name, entry: path.join(ROOT, entry), half, beside: path.join(ROOT, 'src') });
    console.log(`${path.relative(ROOT, file)}: ${(bytes / 1e6).toFixed(2)} MB in ${ms} ms`);
  } catch (error) {
    console.error(error instanceof BuildError ? `The ${name} could not be built.\n${error.message}` : error);
    process.exitCode = 1;
  }
}
