// A robot visits the real city: the real server, the real page, real sites, with a real mouse and a real keyboard.
//   npm run walk                       every walk, two at a time -> docs/shots/walk/ (pictures and report.md)
//   npm run walk -- bike stream        only these
//   options: --size 1600x900  --at-once 2  --out DIR
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT } from './bundle.mjs';
import { OPEN, openCity, within } from './play.mjs';
import { createRobot } from './walk/robot.mjs';
import { WALKS } from './walk/steps.mjs';

const argv = process.argv.slice(2), options = {}, names = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) options[argv[i].slice(2)] = argv[++i]; else names.push(argv[i]);
const out = path.resolve(options.out || path.join(ROOT, 'docs/shots/walk')), size = (options.size || '1600x900').split('x').map(Number);
const wanted = names.length ? names : Object.keys(WALKS), unknown = wanted.filter((n) => !WALKS[n]);
if (unknown.length) { console.error(`There is no walk called ${unknown.join(', ')}. Walks: ${Object.keys(WALKS).join(', ')}`); process.exit(2); }

if (options.alone) process.exit(await walk(wanted[0]) ? 0 : 1);
else process.exit(await all() ? 0 : 1);

/** One walk in this process. */
async function walk(name) {
  const { about, query = '?skip', wait = OPEN, expected, steps } = WALKS[name], results = [];
  let city = null, went = true;
  const note = (title, ok, ms, text) => { results.push({ title, ok, ms, text }); console.log(`${ok ? '  ok ' : 'FAIL '} ${name}: ${title} (${(ms / 1000).toFixed(1)} s)${text ? `\n        ${String(text).slice(0, 600)}` : ''}`); if (!ok) went = false; };
  const began = performance.now();
  try {
    city = await openCity({ size, query, wait });
    note('The city opens', true, performance.now() - began, '');
    const robot = createRobot(city.page, city.browser, { out });
    robot.open = (url, width) => city.browser.open(url, { w: width, h: 900 });
    robot.second = async () => createRobot(await city.another(), city.browser, { out });
    Object.assign(robot, { halt: city.halt, startAgain: city.startAgain });
    for (const [i, [title, seconds, step]] of steps.entries()) {
      const at = performance.now();
      // A step that took too long must not go on clicking while the next one is running.
      let over = false;
      const hands = new Proxy(robot, { get: (r, key) => (typeof r[key] === 'function' ? (...o) => { if (over) throw new Error('This step is over.'); return r[key](...o); } : r[key]), set: (r, key, value) => { r[key] = value; return true; } });
      try {
        const text = await within(seconds * 1000, step(hands), title).finally(() => { over = true; });
        note(title, true, performance.now() - at, typeof text === 'string' ? text : '');
      } catch (error) {
        note(title, false, performance.now() - at, error.message);
        await robot.shot(`${name}-failed-${i + 1}`).catch(() => {});
        await robot.outside().catch(() => {});
      }
    }
    const problems = city.problems().filter((text) => !expected?.test(text)), shy = city.cameraShy();
    note('The browser has nothing to complain about', !problems.length, 0, [...problems.slice(0, 8), ...(shy.length ? [`No picture of: ${shy.join(', ')}`] : [])].join('\n        '));
  } catch (error) { note('The city opens', false, performance.now() - began, error.message); } finally { await city?.close(); }
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, `${name}.json`), JSON.stringify({ name, about, results }, null, 1));
  return went;
}

/** Every walk in a process of its own, a few at a time, so that one that hangs or crashes does not take the others along. */
async function all() {
  const waiting = [...wanted], bad = [];
  const next = async () => {
    for (let name = waiting.shift(); name; name = waiting.shift()) {
      fs.rmSync(path.join(out, `${name}.json`), { force: true });
      const limit = 60 + WALKS[name].steps.reduce((sum, [, seconds]) => sum + seconds, 0);
      const child = spawn(process.execPath, [fileURLToPath(import.meta.url), name, '--alone', 'yes', '--out', out, '--size', size.join('x')], { stdio: ['ignore', 'inherit', 'inherit'] });
      const timer = setTimeout(() => child.kill(), limit * 1000);
      const code = await new Promise((ok) => child.once('exit', ok));
      clearTimeout(timer);
      if (code !== 0) bad.push(name);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Number(options['at-once'] || 2)) }, next));
  const reports = Object.keys(WALKS).map((n) => path.join(out, `${n}.json`)).filter((f) => fs.existsSync(f)).map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
  fs.writeFileSync(path.join(out, 'report.md'), `# What the robot found\n\n${reports.map((r) => `## ${r.name}: ${r.about}\n\n${r.results.map((s) => `- ${s.ok ? 'works' : '**fails**'}: ${s.title} (${(s.ms / 1000).toFixed(1)} s)${s.text ? `. ${String(s.text).replace(/\s+/g, ' ').slice(0, 300)}` : ''}`).join('\n')}`).join('\n\n')}\n`);
  console.log(bad.length ? `\nNot everything works: ${bad.join(', ')}. See ${path.join(out, 'report.md')}` : `\nEverything works. See ${path.join(out, 'report.md')}`);
  return !bad.length;
}
