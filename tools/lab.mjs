// Render any lab module from its named camera views, in the real engine.
//   node tools/lab.mjs src/world/trees.lab.js                      all views -> docs/shots/lab/trees/
//   node tools/lab.mjs src/world/trees.lab.js --view close --size 1920x1080
//   node tools/lab.mjs src/world/trees.lab.js --cam 0,1.7,6 --look 0,3,0 --fov 40 --name detail
//   options: --out DIR  --dpr 2  --frames 40  --sheet (one contact sheet)  --perf (uncapped frame times)  --query part=block (several allowed)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, bundleSource } from './bundle.mjs';
import { serveStatic } from './staticServer.mjs';
import { launch } from './browser.mjs';

const argv = process.argv.slice(2);
const file = argv.find((a) => !a.startsWith('--') && a.endsWith('.js'));
if (!file) { console.error('usage: node tools/lab.mjs <module.lab.js> [--view name] [--cam x,y,z --look x,y,z]'); process.exit(2); }
const opt = (name, fallback) => { const i = argv.indexOf('--' + name); return i < 0 ? fallback : argv[i + 1]; };
const all = (name) => argv.flatMap((a, i) => (a === '--' + name ? [argv[i + 1]] : []));
const flag = (name) => argv.includes('--' + name);
const vec = (s) => s.split(',').map(Number);

const abs = path.resolve(file);
const label = path.basename(abs).replace(/(\.lab)?\.js$/, '');
const out = path.resolve(opt('out', path.join(ROOT, 'docs/shots/lab', label)));
const [w, h] = opt('size', '1600x900').split('x').map(Number);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-lab-'));
let browser, server, failed = false;
try {
  const bundle = path.join(tmp, 'lab.js');
  await bundleSource(`import * as lab from ${JSON.stringify(abs)};\nimport { runLab } from ${JSON.stringify(path.join(ROOT, 'src/lab/run.js'))};\nrunLab(lab);`, bundle);
  server = await serveStatic({
    root: ROOT,
    routes: {
      '/lab.html': { type: 'text/html', body: '<!doctype html><meta charset=utf-8><link rel=icon href=data:,><style>html,body{margin:0;height:100%;overflow:hidden;background:#000}</style><script type=module src="/__lab.js"></script>' },
      '/__lab.js': { type: 'text/javascript', body: () => fs.readFileSync(bundle) },
    },
  });
  browser = await launch({ width: w, height: h, dpr: Number(opt('dpr', 1)), uncapped: flag('perf') });
  const page = await browser.open(`${server.url}/lab.html?${all('query').join('&')}`);
  const t0 = Date.now();
  await page.until('window.__lab && window.__lab.ready', Number(opt('timeout', 45000)));
  console.log(`ready in ${Date.now() - t0} ms`);
  const custom = opt('cam') ? { [opt('name', 'custom')]: { cam: vec(opt('cam')), look: vec(opt('look', '0,1.5,0')), fov: Number(opt('fov', 45)) } } : null;
  const views = custom || (await page.eval('window.__lab.views'));
  const wanted = all('view');
  const files = [];
  for (const [name, view] of Object.entries(views)) {
    if (!custom && wanted.length && !wanted.includes(name)) continue;
    const stats = await page.eval(`window.__lab.show(${JSON.stringify(view)}, ${Number(opt('frames', 36))})`);
    const f = await page.shot(path.join(out, `${label}-${name}.jpg`));
    files.push(f);
    console.log(`${f}  ${JSON.stringify(stats)}`);
  }
  if (flag('sheet') && files.length > 1) {
    const cols = Math.ceil(Math.sqrt(files.length));
    const cw = Math.round(1800 / cols / 2) * 2, ch = Math.round((cw * h) / w / 2) * 2;
    const inputs = files.flatMap((f) => ['-i', f]);
    const layout = files.map((_, i) => `${(i % cols) * cw}_${Math.floor(i / cols) * ch}`).join('|');
    const graph = files.map((_, i) => `[${i}]scale=${cw}:${ch},setsar=1[v${i}]`).join(';') + ';' + files.map((_, i) => `[v${i}]`).join('') + `xstack=inputs=${files.length}:layout=${layout}:fill=black`;
    const sheet = path.join(out, `${label}-sheet.jpg`);
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...inputs, '-filter_complex', graph, '-q:v', '3', sheet]);
    console.log('sheet: ' + sheet);
  }
  const problems = page.messages.filter((m) => m.type !== 'log' && m.type !== 'info' && m.type !== 'debug');
  const seen = [...new Set(problems.map((m) => `[${m.type}] ${m.text.slice(0, 700)}`))];
  if (seen.length) console.log(`--- ${seen.length} distinct browser message(s)\n${seen.slice(0, 12).join('\n')}`);
  for (const m of page.messages.filter((m) => m.type === 'log').slice(0, 20)) console.log('log: ' + m.text.slice(0, 400));
} catch (e) {
  failed = true;
  console.error('LAB FAILED: ' + (e.errors ? e.errors.map((x) => `${x.location?.file}:${x.location?.line} ${x.text}`).join('\n') : e.message));
} finally {
  await browser?.close();
  server?.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
