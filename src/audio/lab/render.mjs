// Records the city's sounds in headless Chrome and writes WAV files, for measuring and for listening.
//   node src/audio/lab/render.mjs --out DIR [--only place,walk-stone,...] [--facts] [--costs]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundleSource } from '../../../tools/bundle.mjs';
import { launch } from '../../../tools/browser.mjs';
import { serveStatic } from '../../../tools/staticServer.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

/** Opens a page with the lab in it: `lab.*` is everything page.js and scenes.js export. Close it with close(). */
export async function openLab({ args = [], html = '' } = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-sound-')), bundle = path.join(tmp, 'lab.js');
  let browser, server;
  const close = async () => { await browser?.close(); await server?.close?.(); fs.rmSync(tmp, { recursive: true, force: true }); };
  try {
    await bundleSource(`import * as page from ${JSON.stringify(path.join(HERE, 'page.js'))}; import { SCENES } from ${JSON.stringify(path.join(HERE, 'scenes.js'))}; window.lab = { ...page, SCENES };`, bundle);
    server = await serveStatic({ root: HERE, routes: {
      '/': { type: 'text/html', body: `<!doctype html><meta charset=utf-8><title>sound</title><link rel=icon href="data:,">${html}<script type=module src="/lab.js"></script>` },
      '/lab.js': { type: 'text/javascript', body: () => fs.readFileSync(bundle) },
    } });
    browser = await launch({ gpu: false, args });
    const page = await browser.open(`${server.url}/`);
    await page.until('Boolean(window.lab)', 15000);
    return { page, browser, close };
  } catch (error) { await close(); throw error; }
}

/** Records one scene and writes it to `file`; returns its facts. */
export async function record(page, name, file) {
  const { pieces, facts } = await page.eval(`(async () => { const sound = await lab.SCENES[${JSON.stringify(name)}](); window.__pieces = lab.wav(sound); return { pieces: __pieces.length, facts: lab.facts(sound) }; })()`);
  if (file) { const out = fs.openSync(file, 'w'); for (let i = 0; i < pieces; i++) fs.writeSync(out, Buffer.from(await page.eval(`__pieces[${i}]`), 'base64')); fs.closeSync(out); }
  return facts;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const opt = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1]; };
  const only = opt('only', '')?.split(',').filter(Boolean), out = opt('out', null), lab = await openLab();
  try {
    if (process.argv.includes('--costs')) console.table(await lab.page.eval('lab.costs()'));
    if (out) fs.mkdirSync(out, { recursive: true });
    for (const name of await lab.page.eval('Object.keys(lab.SCENES)')) {
      if (only.length && !only.some((o) => name === o || name.startsWith(`${o}-`))) continue;
      if (!only.length && process.argv.includes('--costs')) continue;
      const f = await record(lab.page, name, out && path.join(out, `${name}.wav`));
      console.log(name.padEnd(20), `average ${f.whole.toFixed(1)} LUFS`, `loudest ${f.loudest.toFixed(1)}`, `peak ${f.peak.toFixed(1)} dBFS`, `left/right ${(f.right - f.left).toFixed(1)}`, f.wrong ? `WRONG NUMBERS ${f.wrong}` : '');
    }
    const errors = lab.page.errors();
    if (errors.length) console.error(errors);
  } finally { await lab.close(); }
}
