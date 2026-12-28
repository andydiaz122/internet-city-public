// The Chrome the tools and tests drive: however a run ends, nothing of it stays on the computer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launch, sleep } from '../tools/browser.mjs';

const TOOL = new URL('../tools/browser.mjs', import.meta.url).href, CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const until = async (what, condition, ms = 15_000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(50)) if (condition()) return; assert.fail(`never happened: ${what}`); };
const profilesOf = (pid) => fs.readdirSync(os.tmpdir()).filter((name) => name.startsWith(`internet-city-chrome-${pid}-`));

/** Another program that uses the tool. `said` is everything it has printed so far. */
function program(code, env = {}) {
  const child = spawn(process.execPath, ['--input-type=module', '-e', `import { launch } from ${JSON.stringify(TOOL)};\n${code}`], { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'inherit'] });
  const run = { child, said: '', ended: new Promise((ok) => child.once('close', ok)) };
  child.stdout.on('data', (text) => { run.said += text; });
  return run;
}

test('a program that is killed takes its Chrome along, and the next start clears its profile away', async () => {
  const run = program('const browser = await launch({ gpu: false }); await browser.open("about:blank"); console.log(`pid ${browser.pid}`); setInterval(() => {}, 1000);');
  await until('the other program to start its Chrome', () => /pid \d+/.test(run.said), 90_000);
  const pid = Number(run.said.match(/pid (\d+)/)[1]);
  assert.ok(alive(pid) && profilesOf(run.child.pid).length === 1);
  run.child.kill('SIGKILL');
  await run.ended;
  await until('its Chrome to end', () => !alive(pid));
  await (await launch({ gpu: false })).close();
  assert.deepEqual(profilesOf(run.child.pid), []);
  assert.deepEqual(profilesOf(process.pid), []);
});

test('a Chrome that gets stuck at its start is ended, and a second one is tried', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-test-')), fake = path.join(dir, 'chrome');
  try {
    fs.writeFileSync(fake, `#!/bin/sh\nif [ ! -e "$0.stuck" ]; then echo $$ > "$0.stuck"; exec sleep 600; fi\nexec "${CHROME}" "$@"\n`, { mode: 0o755 });
    const run = program('const browser = await launch({ gpu: false, patience: [700, 60_000] }); const page = await browser.open("about:blank"); console.log(await page.eval("1 + 1")); await browser.close();', { CHROME_PATH: fake });
    await run.ended;
    assert.equal(run.said.trim(), '2');
    assert.ok(!alive(Number(fs.readFileSync(`${fake}.stuck`, 'utf8'))), 'the stuck one is gone');
    assert.deepEqual(profilesOf(run.child.pid), []);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
