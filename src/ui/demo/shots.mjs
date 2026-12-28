// Takes pictures of the interface in its states, to be looked at.
//   node src/ui/demo/shots.mjs [--states=door,map] [--sizes=1440x900,390x844] [--scale=1] [--sheet=2] [--crop=x,y,w,h] [--png=1] [--out=folder]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../../../tools/bundle.mjs';
import { launch, sleep } from '../../../tools/browser.mjs';
import { serveDemo } from './serve.mjs';

const options = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const out = path.resolve(options.out || path.join(ROOT, 'docs/shots/ui')), scale = Number(options.scale || 1);
const sizes = (options.sizes || '1440x900').split(',').map((s) => s.split('x').map(Number));
if (!sizes.every((s) => s.length === 2 && s.every((n) => n > 0))) { console.error('Sizes are written like this: --sizes=1440x900,390x844'); process.exit(1); }

const server = await serveDemo();
// The density belongs to the screen, not to DevTools: where only DevTools pretends it, pages of other origins come out at half their size.
const AS_THE_SCREEN = 0, browser = await launch({ gpu: false, width: sizes[0][0], height: sizes[0][1], args: [`--force-device-scale-factor=${scale}`] });
try {
  for (const [w, h] of sizes) {
    const finger = w <= 1024 && (h < 500 || h > w), page = await browser.open('about:blank', { w, h, scale: AS_THE_SCREEN });
    if (finger) {
      await page.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: AS_THE_SCREEN, mobile: true });
      await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    }
    const go = async (state) => {
      await page.send('Page.navigate', { url: 'about:blank' });
      await page.send('Page.navigate', { url: `${server.url}/index.html?bare#${state}` });
      await page.until('window.demo?.ready', 15000);
    };
    await go('walking');
    const states = options.states && options.states !== 'all' ? options.states.split(',') : await page.eval('demo.states'), files = [];
    for (const state of states) {
      if (state !== 'walking') await go(state);
      await sleep(260); // longer than any movement of the interface
      const clip = options.crop?.split(',').map(Number);
      const { data } = await page.send('Page.captureScreenshot', { ...(options.png ? { format: 'png' } : { format: 'jpeg', quality: 90 }), ...(clip ? { clip: { x: clip[0], y: clip[1], width: clip[2], height: clip[3], scale: 1 } } : {}) });
      const file = path.join(out, `${w}x${h}`, `${state}.${options.png ? 'png' : 'jpg'}`);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, Buffer.from(data, 'base64'));
      files.push(file);
    }
    const errors = page.errors();
    console.log(`${w}x${h}: ${files.length} pictures in ${path.dirname(files[0])}${errors.length ? `\n${errors.map((e) => `  ${e.type}: ${e.text.slice(0, 400)}`).join('\n')}` : ''}`);
    if (options.sheet) {
      const cols = Number(options.sheet), rows = Math.ceil(files.length / cols), sheet = path.join(out, `sheet-${w}x${h}.png`);
      const list = path.join(out, 'list.txt');
      fs.writeFileSync(list, files.map((f) => `file '${f}'`).join('\n'));
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-vf', `tile=${cols}x${rows}:padding=8:color=0x888888`, '-frames:v', '1', sheet]);
      fs.rmSync(list);
      console.log(sheet);
    }
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
  setTimeout(() => process.exit(), 300).unref(); // helpers that Chrome leaves behind would keep us waiting
}
