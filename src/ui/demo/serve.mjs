// Serves the demo page and prints its address: node src/ui/demo/serve.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, bundleFile } from '../../../tools/bundle.mjs';
import { serveStatic } from '../../../tools/staticServer.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), LAB = path.join(ROOT, 'docs/shots/lab');
const VIEWS = ['arrival', 'bikeshop', 'timeline', 'sidewalk', 'facade', 'high'];

/** The newest picture of the city that shows this view. The art gets better while this is being written. */
function behind(view) {
  let best = null;
  try {
    for (const folder of fs.readdirSync(LAB)) {
      const file = path.join(LAB, folder, `city-${view}.jpg`);
      const time = fs.statSync(file, { throwIfNoEntry: false })?.mtimeMs;
      if (time && (!best || time > best.time)) best = { file, time };
    }
  } catch { /* no pictures yet: the demo then stands on a plain ground */ }
  return best?.file || null;
}
export async function serveDemo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-demo-')), file = path.join(dir, 'demo.js');
  await bundleFile(path.join(HERE, 'demo.js'), file, { sourcemap: false });
  const script = fs.readFileSync(file);
  fs.rmSync(dir, { recursive: true, force: true });
  const NOTHING = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="9"><rect width="16" height="9" fill="#b9b2a4"/></svg>');
  const pictures = Object.fromEntries(VIEWS.map((v) => { const found = behind(v); return [`/behind/${v}.jpg`, found ? { type: 'image/jpeg', body: fs.readFileSync(found) } : { type: 'image/svg+xml', body: NOTHING }]; }));
  const start = { type: 'text/html; charset=utf-8', body: fs.readFileSync(path.join(HERE, 'index.html')) };
  return serveStatic({ root: HERE, routes: { '/': start, '/demo.js': { type: 'text/javascript', body: script }, ...pictures } });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) serveDemo().then(({ url }) => console.log(`The interface over a still picture: ${url}`)).catch((e) => { console.error(e.message); process.exit(1); });
