// Pictures of the real city from fixed places, to compare one state of the work with the next.
//   npm run shots                                   every view -> docs/shots/city/
//   npm run shots -- --view square --view timeline  only these
//   npm run shots -- --cam 0,2,30 --look 0,3,0 --fov 40 --name mine
//   options: --size 2560x1440  --dpr 2  --out DIR  --sheet (all on one page)  --hide (no interface)
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { ROOT } from './bundle.mjs';
import { openCity, sleep, within } from './play.mjs';

const argv = process.argv.slice(2);
const opt = (name, usual) => { const i = argv.indexOf(`--${name}`); return i < 0 ? usual : argv[i + 1]; };
const all = (name) => argv.flatMap((a, i) => (a === `--${name}` ? [argv[i + 1]] : []));
const flag = (name) => argv.includes(`--${name}`);
const numbers = (text) => text.split(',').map(Number);

// Either a camera (cam, look, fov) or something to do first (go); `settle` is how long the picture needs, in seconds.
const go = (intent) => `city.travel.go(${JSON.stringify(intent)})`;
const VIEWS = {
  first: { settle: 4 },
  square: { cam: [19, 7.5, 20.5], look: [-5, 3.2, -12], fov: 50 },
  above: { cam: [-46, 58, 74], look: [2, 0, -14], fov: 42 },
  timeline: { do: go({ kind: 'place', id: 'timeline' }), settle: 6 },
  posts: { cam: [1.6, 1.75, -46], look: [-4.6, 1.9, -66], fov: 44, settle: 4 },
  first_posts: { cam: [0.8, 1.7, -132], look: [2, 2.6, -152], fov: 46, settle: 5 },
  com: { cam: [30, 1.75, 1.5], look: [70, 4.2, -2], fov: 46 },
  org: { cam: [-30, 1.75, 1.8], look: [-70, 4.2, -1], fov: 46 },
  localhost: { cam: [-1.4, 1.75, 30], look: [1.6, 3.6, 70], fov: 46 },
  shop: { cam: [14.4, 1.7, -13.4], look: [16.6, 2.2, -23], fov: 46, settle: 5 },
  facades: { cam: [-12, 1.7, 4], look: [-18, 9, -24], fov: 56 },
  inside: { do: go({ kind: 'site', url: 'https://bikearoundnyc.com/' }), settle: 9 },
  person: { do: "city.travel.leave(), city.travel.go({ kind: 'place', id: 'square' }).then(() => city.ui.open('wardrobe'))", settle: 3 },
};

const size = numbers(opt('size', '1600x900').replace('x', ','));
const out = path.resolve(opt('out', path.join(ROOT, 'docs/shots/city')));
const wanted = all('view');
const views = opt('cam') ? { [opt('name', 'mine')]: { cam: numbers(opt('cam')), look: numbers(opt('look', '0,2,0')), fov: Number(opt('fov', 47)) } } : Object.fromEntries(Object.entries(VIEWS).filter(([name]) => !wanted.length || wanted.includes(name)));
if (!Object.keys(views).length) { console.error(`There is no such view. Views: ${Object.keys(VIEWS).join(', ')}`); process.exit(2); }

let city = null, failed = 0;
try {
  city = await openCity({ size, dpr: Number(opt('dpr', 1)) });
  if (flag('hide')) await city.ev('city.ui.show(false)');
  const files = [];
  for (const [name, view] of Object.entries(views)) {
    try {
      await city.ev(view.cam ? `city.look(${JSON.stringify([view.cam, view.look, view.fov])})` : 'city.look(null)');
      if (view.do) await within(30_000, city.ev(`Promise.resolve(${view.do}).then(() => true)`), name);
      await sleep((view.settle ?? 1.2) * 1000);
      files.push(await city.page.shot(path.join(out, `${name}.jpg`)));
      console.log(files.at(-1));
    } catch (error) { failed++; console.log(`${name}: ${error.message.slice(0, 400)}`); }
  }
  console.log(JSON.stringify(await city.ev('city.engine.stats()')));
  if (flag('sheet') && files.length > 1) {
    const cols = Math.ceil(Math.sqrt(files.length)), w = Math.round(2000 / cols / 2) * 2, h = Math.round((w * size[1]) / size[0] / 2) * 2;
    const graph = `${files.map((_, i) => `[${i}]scale=${w}:${h},setsar=1[v${i}]`).join(';')};${files.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${files.length}:layout=${files.map((_, i) => `${(i % cols) * w}_${Math.floor(i / cols) * h}`).join('|')}:fill=black`;
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...files.flatMap((f) => ['-i', f]), '-filter_complex', graph, '-q:v', '3', path.join(out, 'sheet.jpg')]);
    console.log(path.join(out, 'sheet.jpg'));
  }
  const problems = city.problems();
  if (problems.length) console.log(`--- the browser said\n${problems.slice(0, 12).join('\n')}`);
} catch (error) { failed++; console.error(error.message); } finally { await city?.close(); }
process.exit(failed ? 1 : 0);
