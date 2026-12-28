// One place that knows how to bundle browser code. Every caller picks its own outfile, so parallel
// builders never overwrite each other's bundle.
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { featuresWith } from './features.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const three = path.join(ROOT, 'node_modules/three');
const SURFACES = path.join(ROOT, 'assets/surfaces');
const RECIPES = path.join(ROOT, 'src/materials/recipes');

/** How a written module names a file: from ROOT, not by its whole path. That path would end in the finished city, and with it the name of whoever built it. */
const fromRoot = (file) => JSON.stringify(`./${path.relative(ROOT, file).split(path.sep).join('/')}`);

// Lists the surface folders and shader recipes at build time, so adding a material never means editing a shared file.
const cityIndex = (half) => ({
  name: 'city-index',
  setup(build) {
    build.onResolve({ filter: /^virtual:/ }, ({ path: p }) => ({ path: p, namespace: 'city-index' }));
    build.onLoad({ filter: /^virtual:surfaces$/, namespace: 'city-index' }, () => {
      const list = {};
      for (const name of fs.readdirSync(SURFACES).sort()) {
        const file = path.join(SURFACES, name, 'surface.json');
        if (!fs.existsSync(file)) continue;
        try { list[name] = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { console.warn(`skipped surface ${name}: ${e.message}`); }
      }
      return { contents: `export default ${JSON.stringify(list)}`, loader: 'js' };
    });
    build.onLoad({ filter: /^virtual:recipes$/, namespace: 'city-index' }, async () => {
      const files = fs.existsSync(RECIPES) ? fs.readdirSync(RECIPES).filter((f) => f.endsWith('.js')).sort() : [];
      const good = [];
      for (const f of files) {
        // One builder's half-written file must not break everybody else's bundle.
        try { await esbuild.transform(fs.readFileSync(path.join(RECIPES, f), 'utf8'), { loader: 'js', logLevel: 'silent' }); good.push(f); }
        catch (e) { console.warn(`skipped recipe ${f}: ${e.errors?.[0]?.text || e.message}`); }
      }
      const contents = good.map((f, i) => `import r${i} from ${fromRoot(path.join(RECIPES, f))};`).join('\n')
        + `\nexport default Object.assign({}, ${good.map((_, i) => `r${i}`).join(', ') || '{}'});`;
      return { contents, loader: 'js', resolveDir: ROOT };
    });
    build.onLoad({ filter: /^virtual:features$/, namespace: 'city-index' }, async () => ({ contents: await featureList(ROOT, half), loader: 'js', resolveDir: ROOT }));
  },
});

/** A module with the parts of the city that bring something for a page: [{ name, create }]. Each of them is bundled alone first, which also finds
 *  names it asks for and nobody gives; one that is not finished is left out.
 *  @param {string} half  the file a part brings for this page: page.js for the city, town.js for the town */
export async function featureList(root, half = 'page.js') {
  const good = [];
  for (const name of featuresWith(half, root)) {
    const file = path.join(root, 'features', name, half);
    try {
      const { metafile } = await esbuild.build({ ...options, alias: {}, external: ['three', 'three/*', 'virtual:*'], entryPoints: [file], outfile: half, write: false, metafile: true });
      if (!metafile.outputs[half].exports.includes('create')) throw new Error(`${half} exports no create`);
      good.push({ name, file });
    } catch (error) {
      const [first] = error.errors || [];
      console.warn(`skipped feature ${name}: ${first ? `${path.basename(first.location?.file || '')}:${first.location?.line} ${first.text}` : error.message}`);
    }
  }
  return good.map(({ file }, i) => `import { create as create${i} } from ${fromRoot(file)};`).join('\n') + `\nexport default [${good.map(({ name }, i) => `{ name: ${JSON.stringify(name)}, create: create${i} }`).join(', ')}];`;
}

const options = {
  bundle: true,
  format: 'esm',
  target: 'es2022',
  logLevel: 'silent',
  loader: { '.css': 'text' },
  // Addons import plain 'three'; pointing it at the WebGPU build keeps one copy of every class.
  alias: {
    'three/webgpu': path.join(three, 'build/three.webgpu.js'),
    'three/tsl': path.join(three, 'build/three.tsl.js'),
    'three/addons': path.join(three, 'examples/jsm'),
    three: path.join(three, 'build/three.webgpu.js'),
  },
};

/** @param {{half?:string, split?:boolean}} extra  what esbuild takes besides, and `half`: with which file the parts in features/ take part in this bundle;
 *  split: what is asked for with import() becomes a file of its own beside the outfile, so nobody loads a face before its owner comes */
export async function bundleFile(entry, outfile, { half, split = false, ...extra } = {}) {
  const name = path.basename(outfile, '.js');
  const out = split ? { entryPoints: [{ in: entry, out: name }], outdir: path.dirname(outfile), splitting: true, chunkNames: `${name}-[name]-[hash]` } : { entryPoints: [entry], outfile };
  return esbuild.build({ ...options, plugins: [cityIndex(half)], ...out, ...extra });
}

export async function bundleSource(contents, outfile, { half, ...extra } = {}) {
  return esbuild.build({ ...options, plugins: [cityIndex(half)], stdin: { contents, resolveDir: ROOT, loader: 'js' }, outfile, ...extra });
}
