// The city as a program of its own: a window of Chrome that is installed from this computer and may show any site (Chrome calls it an
// "isolated web app"; its <controlledframe> is a browser view like a tab). Chrome still has this behind switches meant for developers,
// so an update may change it. Everything lives in a folder of its own and nothing touches the visitor's usual Chrome.
import { execFile, spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BrowserError, createPipe } from '../localBrowser/pipe.mjs';

const SWITCHES = '--enable-features=IsolatedWebApps,IsolatedWebAppDevMode,ControlledFrame,IsolatedWebAppUnmanagedInstall';
const QUIET = ['--no-first-run', '--no-default-browser-check'];
const FIRST_SIZE = '--window-size=1600,1000'; // later Chrome remembers how large the window was
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

const LETTERS = 'abcdefghijklmnopqrstuvwxyz234567';
/** A new address for a window: 32 random bytes and three that say it is loaded from this computer, five bits to a letter. */
export function newAddress() {
  const bits = [...randomBytes(32), 0, 0, 2].map((byte) => byte.toString(2).padStart(8, '0')).join('');
  return `isolated-app://${bits.match(/.{5}/g).map((five) => LETTERS[parseInt(five, 2)]).join('')}/`;
}
/** What Chrome calls the window with this address: a hash of a hash, its hexadecimal digits written as letters from a to p. */
export function idOf(address) {
  const hash = (what) => createHash('sha256').update(what).digest();
  return [...hash(hash(address)).subarray(0, 16)].map((byte) => String.fromCharCode(97 + (byte >> 4), 97 + (byte & 15))).join('');
}

/** Chrome without a window, told what to do through a pipe, only for as long as `work` takes. begun: hears its number */
async function withChrome({ program, profile, begun }, work) {
  const chrome = spawn(program, ['--headless=new', '--remote-debugging-pipe', `--user-data-dir=${profile}`, ...QUIET, '--mute-audio', SWITCHES, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const pipe = createPipe(chrome.stdio[3], chrome.stdio[4]), gone = new Promise((ok) => { chrome.once('exit', ok); chrome.once('error', ok); });
  gone.then(() => pipe.end(new BrowserError('gone', 'Chrome stopped before the city was installed.')));
  begun?.(chrome.pid);
  try { return await work(pipe); } finally {
    pipe.send('Browser.close').catch(() => {}); // lets it write everything down
    await Promise.race([gone, sleep(5000)]);
    chrome.kill('SIGKILL');
    await gone;
  }
}

/** Installs the window and makes sure that this Chrome lets it show any site. */
export const install = ({ program, profile, address, port, begun }) => withChrome({ program, profile, begun }, async ({ send }) => {
  const tooOld = () => new BrowserError('no_app', 'This version of Chrome cannot install the city as an app.');
  await send('PWA.install', { manifestId: address, installUrlOrBundleUrl: `http://127.0.0.1:${port}/` }, '', 60_000).catch(() => { throw tooOld(); });
  await send('PWA.launch', { manifestId: address, url: `${address}check` }, '', 30_000).catch(() => { throw tooOld(); });
  let page = null;
  for (let look = 0; look < 60; look++, await sleep(150)) {
    page ??= (await send('Target.getTargets', { filter: [{}] })).targetInfos.find((t) => t.url === `${address}check`);
    if (!page) continue;
    page.session ??= (await send('Target.attachToTarget', { targetId: page.targetId, flatten: true })).sessionId;
    // The window is there a moment before its page is.
    const { result } = await send('Runtime.evaluate', { expression: 'document.readyState === "complete" && typeof HTMLControlledFrameElement', returnByValue: true }, page.session).catch(() => ({ result: {} }));
    if (result.value === 'function') return;
    if (result.value) break;
  }
  throw tooOld();
});

export const uninstall = ({ program, profile, address }) => withChrome({ program, profile }, ({ send }) => send('PWA.uninstall', { manifestId: address }, '', 30_000));

/** Opens the window like any other program. behind: without taking the keyboard from whoever works here (macOS) */
export function open({ program, profile, address, first = false, behind = false, extra = [] }) {
  const words = [`--user-data-dir=${profile}`, ...QUIET, ...(first ? [FIRST_SIZE] : []), SWITCHES, ...extra, `--app-id=${idOf(address)}`];
  const [command, all] = process.platform === 'darwin' ? ['open', [...(behind ? ['-g'] : []), '-n', '-a', path.resolve(program, '../../..'), '--args', ...words]] : [program, words];
  const child = spawn(command, all, { stdio: 'ignore', detached: true });
  child.unref();
  return new Promise((ok, fail) => { child.once('spawn', ok); child.once('error', () => fail(new BrowserError('no_start', 'Chrome did not start.'))); });
}

/** Shows a web address in the visitor's usual browser. No shell reads it, so nothing in it can be a command. */
export function showOutside(url) {
  const [command, ...words] = { darwin: ['open'], win32: ['rundll32', 'url.dll,FileProtocolHandler'] }[process.platform] || ['xdg-open'];
  const child = spawn(command, [...words, url], { stdio: 'ignore', detached: true });
  child.on('error', (error) => console.error(`Your browser did not open: ${error.message}`));
  child.unref();
}

/** The number of the Chrome that uses this folder now, or 0. It leaves it behind in the name of a link. */
export async function running(profile) {
  const pid = Number((await fs.readlink(path.join(profile, 'SingletonLock')).catch(() => '')).split('-').at(-1));
  if (!pid) return 0;
  const command = await new Promise((ok) => { execFile('ps', ['-ww', '-o', 'command=', '-p', String(pid)], (error, text) => ok(error ? '' : text)); });
  return command.includes(`--user-data-dir=${profile} `) ? pid : 0;
}
/** Asks the Chrome of this folder to close, and waits until it has. */
export async function closeWindow(profile) {
  const pid = await running(profile);
  if (!pid) return;
  try { process.kill(pid, 'SIGTERM'); } catch { return; }
  for (let look = 0; look < 50 && await running(profile); look++) await sleep(100);
}
