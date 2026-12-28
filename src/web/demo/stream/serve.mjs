// Serves the demo of the private browser with the city's real program: same doors, same rules, only another page.
//   node src/web/demo/stream/serve.mjs [port]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stop } from 'esbuild';
import { start } from '../../../../server/main.mjs';
import { buildCity } from '../../../../tools/build.mjs';
import { ROOT } from '../../../../tools/bundle.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

/** @param {{port?:number, policy?:object, cacheDir?:string}} o  policy: a pretend internet for tests
 *  @returns {Promise<{entry:string, close:()=>Promise<void>}>} entry: the address with the word that opens the door; more questions follow with "&" */
export async function serveDemo({ port = 0, policy, cacheDir = path.join(ROOT, '.cache') } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-stream-demo-'));
  fs.mkdirSync(path.join(root, 'src'));
  fs.copyFileSync(path.join(HERE, 'index.html'), path.join(root, 'src/index.html'));
  const build = async ({ outDir }) => { try { return await buildCity({ entry: path.join(HERE, 'demo.js'), outDir }); } finally { await stop(); } };
  const city = await start({ port, root, build, policy, cacheDir });
  return { entry: city.entry, async close() { await city.close(); fs.rmSync(root, { recursive: true, force: true }); } };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { entry, close } = await serveDemo({ port: Number(process.argv[2]) || 0 });
  console.log(`The private browser in one shop window: ${entry}&url=https://news.ycombinator.com/`);
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => close().finally(() => process.exit(0)));
}
