// Drives a private headless Chrome over the DevTools protocol (no dependencies). Each launch has its own throwaway profile, so
// several builders can test at the same time.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createPipe } from '../server/localBrowser/pipe.mjs';

const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PROFILE = 'internet-city-chrome-';
const START = [25_000, 60_000]; // ms for the first sign of life. Once in some hundred starts Chrome gets stuck in its very first moment; then it gets a second try
const ANSWER = 10 * 60_000; // ms; a page may be told to do something that takes long
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (error) { return error.code === 'EPERM'; } };

// Rendering tests share one graphics chip. At most SLOTS of them run at once; the rest wait their turn.
// Pages without 3D use their own, longer row (`gpu: false`).
const SLOTS = { gpu: Number(process.env.CITY_GPU_SLOTS || 3), plain: 6 };
async function takeSlot(row, waitMs = 15 * 60000) {
  const end = Date.now() + waitMs;
  let told = false;
  while (Date.now() < end) {
    for (let i = 0; i < SLOTS[row]; i++) {
      const file = path.join(os.tmpdir(), `internet-city-${row}-slot-${i}`);
      try { fs.writeFileSync(file, String(process.pid), { flag: 'wx' }); return () => fs.rmSync(file, { force: true }); }
      catch {
        let pid = 0;
        try { pid = Number(fs.readFileSync(file, 'utf8')); } catch { /* its owner is gone */ }
        if (!(pid > 0 && alive(pid))) fs.rmSync(file, { force: true });
      }
    }
    if (!told) { console.log('waiting for a free render slot...'); told = true; }
    await sleep(400 + Math.random() * 400);
  }
  throw new Error('No free render slot');
}

/** Profiles carry the number of the program they belong to. What a killed one has left behind goes away with the next start. */
function sweep() {
  for (const name of fs.readdirSync(os.tmpdir())) {
    const owner = name.startsWith(PROFILE) && Number(name.slice(PROFILE.length).split('-')[0]);
    if (owner && !alive(owner)) try { fs.rmSync(path.join(os.tmpdir(), name), { recursive: true, force: true }); } catch { /* the next start tries again */ }
  }
}

/** One try. It is told what to do over pipes: they close with us, however we end, and then Chrome ends itself. */
async function begin(words, patience) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), `${PROFILE}${process.pid}-`));
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-pipe', `--user-data-dir=${profile}`, ...words], {
    stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'], detached: true,
    env: { ...process.env, BREAKPAD_DUMP_LOCATION: path.join(profile, 'Crashpad') }, // reports about crashes go away with the profile
  });
  const pipe = createPipe(chrome.stdio[3], chrome.stdio[4], ANSWER), gone = new Promise((ok) => { chrome.once('exit', ok); chrome.once('error', ok); });
  let said = '', ending = null;
  chrome.stderr.on('data', (text) => { said = (said + text).slice(-400); });
  /** Everything it has started as well: it is the head of a process group of its own. */
  const kill = () => { try { process.kill(-chrome.pid, 'SIGKILL'); } catch { /* nobody is left */ } };
  const clearUp = () => { if (chrome.pid) kill(); fs.rmSync(profile, { recursive: true, force: true, maxRetries: 4, retryDelay: 150 }); };
  process.once('exit', clearUp);
  const end = () => (ending ??= (async () => {
    chrome.kill();
    const hurry = setTimeout(kill, 2500);
    await gone;
    clearTimeout(hurry);
    pipe.end(new Error('Chrome has ended.'));
    chrome.stderr.destroy(); // somebody Chrome has started may still hold its other end, and we would wait for them
    clearUp();
    process.removeListener('exit', clearUp);
  })());
  gone.then(() => pipe.end(new Error(`Chrome has ended: ${said}`)));
  try { await pipe.send('Browser.getVersion', {}, '', patience); } catch (error) { await end(); throw new Error(`Chrome did not start: ${error.message} ${said}`); }
  return { pipe, end, pid: chrome.pid };
}

/** @param {{width?:number,height?:number,dpr?:number,uncapped?:boolean,gpu?:boolean,args?:string[],patience?:number[]}} o uncapped: ignore vsync, for real frame times;
 *  gpu: false for pages without 3D, which then do not wait for the graphics chip; patience: ms for each try to start */
export async function launch({ width = 1600, height = 900, dpr = 1, uncapped = false, gpu = true, args = [], patience = START } = {}) {
  const leave = await takeSlot(gpu ? 'gpu' : 'plain');
  process.once('exit', leave);
  sweep();
  const words = [
    '--no-first-run', '--no-default-browser-check', '--use-mock-keychain', '--password-store=basic',
    '--disable-updater-scheduler', // otherwise it wakes Google's updater after 20 s, a program of its own
    '--disable-features=MacAppCodeSignClone', // a copy of the whole program at every start, left behind when it is killed
    '--disable-platform-accessibility-integration', // nobody can see these windows, so no other program needs them described
    ...(gpu ? ['--use-angle=metal', '--enable-gpu'] : ['--disable-gpu']), '--mute-audio', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required',
    '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling',
    ...(uncapped ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []),
    `--window-size=${width},${height}`, ...args, 'about:blank',
  ];
  let chrome = null, broken = null;
  for (const ms of patience) { try { chrome = await begin(words, ms); break; } catch (error) { broken = error; } }
  if (!chrome) { leave(); throw broken; }
  const { pipe } = chrome, { send } = pipe;

  let opened = 0;
  async function open(url, { w = width, h = height, scale = dpr } = {}) {
    // Each page has a window of its own. As a second tab it would put the first one into the background, where nothing is drawn.
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', newWindow: opened++ > 0 });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const s = (method, params) => send(method, params, sessionId);
    const messages = [];
    pipe.on(sessionId, (method, { exceptionDetails: fault, type, args: said, entry }) => {
      if (method === 'Runtime.exceptionThrown') messages.push({ type: 'exception', text: fault.exception?.description || fault.text });
      else if (method === 'Runtime.consoleAPICalled') messages.push({ type, text: said.map((a) => a.value ?? a.description ?? '').join(' ') });
      else if (method === 'Log.entryAdded') messages.push({ type: entry.level, text: `${entry.text} ${entry.url || ''}` });
    });
    await Promise.all([s('Page.enable'), s('Runtime.enable'), s('Log.enable')]);
    await s('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: false });
    await s('Page.navigate', { url });

    const page = {
      targetId, send: s, messages,
      /** Hears everything Chrome tells about this page: fn(method, params). */
      on: (fn) => pipe.on(sessionId, fn),
      errors: () => messages.filter((m) => m.type === 'exception' || m.type === 'error'),
      async eval(expression) {
        const r = await s('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
        return r.result.value;
      },
      async until(expression, timeout = 30000) {
        const end = Date.now() + timeout;
        while (Date.now() < end) {
          if (await page.eval(expression).catch(() => false)) return true;
          await sleep(60);
        }
        throw new Error(`Timed out after ${timeout} ms waiting for: ${expression}\n${page.errors().map((e) => e.text).join('\n').slice(0, 1800)}`);
      },
      async shot(file, quality = 88) {
        const { data } = await s('Page.captureScreenshot', { format: 'jpeg', quality });
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, Buffer.from(data, 'base64'));
        return file;
      },
      /** @param {number} [modifiers] keys held meanwhile: Alt 1, Ctrl 2, Cmd 4, Shift 8 */
      async click(x, y, modifiers = 0) {
        await s('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, modifiers });
        await s('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1, modifiers });
        await s('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1, modifiers });
      },
      async drag(x0, y0, x1, y1, steps = 12) {
        await s('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y: y0, button: 'left', buttons: 1, clickCount: 1 });
        for (let i = 1; i <= steps; i++) {
          await s('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0 + ((x1 - x0) * i) / steps, y: y0 + ((y1 - y0) * i) / steps, button: 'left', buttons: 1 });
          await sleep(12);
        }
        await s('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x1, y: y1, button: 'left', clickCount: 1 });
      },
      /** Hold a key for `ms`. key('KeyW','w',87,800) */
      async key(code, key, keyCode, ms = 0) {
        await s('Input.dispatchKeyEvent', { type: 'keyDown', code, key, windowsVirtualKeyCode: keyCode, text: key.length === 1 ? key : undefined });
        if (ms) await sleep(ms);
        await s('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: keyCode });
      },
      type: (text) => s('Input.insertText', { text }),
      close: () => send('Target.closeTarget', { targetId }),
    };
    return page;
  }

  let closing = null;
  const close = () => (closing ??= chrome.end().finally(() => { leave(); process.removeListener('exit', leave); }));
  return { open, close, send, pid: chrome.pid };
}
