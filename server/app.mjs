// Opens the city as a program of its own, in which every site can be shown, also those that refuse to be part of another page.
//   node server/app.mjs [--port 4646] [--vault folder|none|demo] [--key system|file]   sets everything up the first time, then opens the window
//   node server/app.mjs --remove        takes the window away again, with everything that was signed in to in it
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { buildOnce, isStarted } from '../tools/build.mjs';
import { CAN_LOOK, lookFor } from './app/caller.mjs';
import { closeWindow, idOf, install, newAddress, open, running, uninstall } from './app/chrome.mjs';
import { NAME, openDoor } from './app/door.mjs';
import { findChrome } from './localBrowser/chrome.mjs';
import { placeOf, start } from './main.mjs';

const PORT = 4646, DOOR = 4647;
const LOOK = 2000; // ms between two looks whether the window is still there
const OTHERWISE = 'The city also opens in any browser with: npm start';

/** The folder in which this window keeps everything: its address and the profile of its Chrome. */
const homeFolder = () => process.env.CITY_APP_DIR || path.join({ darwin: path.join(os.homedir(), 'Library/Application Support'), win32: process.env.LOCALAPPDATA }[process.platform] || path.join(os.homedir(), '.local/share'), NAME + ' Public');
const read = async (file) => { try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch { return null; } };

/** @param {{port?:number, door?:number, folder?:string, say?:(text:string)=>void, show?:boolean, build?:Function}} o  door: the port of the
 *    window's own door; it is written down at the first start, because the window is tied to it. show: open the window (tests do it
 *    themselves); outside: see door.mjs; vault, doorFolder: see main.mjs
 *  @returns {Promise<{url:string, address:string, door:number, profile:string, first:boolean, gone:Promise<void>, close():Promise<void>}>} */
export async function startApp({ port = PORT, door: wanted = DOOR, folder = homeFolder(), say = console.log, show = true, build = buildOnce, outside, vault = {}, doorFolder } = {}) {
  const program = findChrome(), profile = path.join(folder, 'Chrome'), file = path.join(folder, 'app.json');
  const known = await read(file), { address, door: at } = known || { address: newAddress(), door: wanted };
  const city = await start({ port, build, vault, doorFolder });
  let door = null, watching = null, installing = 0; // the number of the Chrome that puts the window in place
  const close = async () => { clearInterval(watching); await closeWindow(profile); await door?.close(); await city.close(); };
  try {
    if (!city.cookie) throw new Error('A city is open already, and it does not let this window in. Close it where it was started, then try again.');
    const isWindow = CAN_LOOK ? lookFor({ name: path.basename(program), chrome: async () => installing || running(profile) }) : () => true;
    door = await openDoor({ port: at, city: city.port, cookie: city.cookie, address, isWindow, outside }).catch((error) => { throw error.code === 'EADDRINUSE' ? new Error(`Port ${at} is in use. Is the city's window open already?`) : error; });
    if (!known) {
      say('Setting up a window for the city. This is done once.');
      await fs.mkdir(profile, { recursive: true, mode: 0o700 });
      await install({ program, profile, address, port: door.port, begun: (pid) => { installing = pid; } }).finally(() => { installing = 0; });
      await fs.writeFile(file, JSON.stringify({ address, door: door.port }));
    }
    if (show) await open({ program, profile, address, first: !known });
  } catch (error) { await close(); throw error; }

  /** Resolves when the window has been closed by its visitor. */
  const gone = new Promise((ok) => {
    let seen = false;
    watching = setInterval(async () => { const is = await running(profile); if (is) seen = true; else if (seen) { clearInterval(watching); ok(); } }, LOOK);
    watching.unref();
  });
  return { url: city.url, address, door: door.port, profile, first: !known, gone, close };
}

/** @returns {Promise<string>} what has become of it, in a sentence */
export async function removeApp({ folder = homeFolder(), trash = path.join(os.homedir(), '.Trash') } = {}) {
  const known = await read(path.join(folder, 'app.json')), profile = path.join(folder, 'Chrome');
  if (!known) return 'There is no window of the city to remove.';
  await closeWindow(profile);
  await uninstall({ program: findChrome(), profile, address: known.address }).catch(() => {}); // its icon; the folder goes in any case
  if (process.platform !== 'darwin') return `The window is removed. What it kept is still in ${folder}, and you can delete that folder.`;
  await fs.rename(folder, path.join(trash, `${path.basename(folder)} ${new Date().toISOString().slice(0, 19).replaceAll(':', '.')}`));
  return 'The window is removed. What it kept is in your Trash, with the sites you were signed in to; empty the Trash to be rid of it.';
}

async function run() {
  const usage = `Usage: npm run app -- [--port ${PORT}] [--vault folder|none|demo] [--key system|file] [--remove]`;
  let options;
  try { options = parseArgs({ options: { port: { type: 'string' }, vault: { type: 'string' }, key: { type: 'string' }, remove: { type: 'boolean' } } }).values; } catch (error) { console.error(`${error.message}\n${usage}`); process.exitCode = 2; return; }
  if (options.remove) { console.log(await removeApp()); return; }
  const port = Number(options.port ?? PORT);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) { console.error('A port is a number from 1024 to 65535.'); process.exitCode = 2; return; }

  for (const kind of ['uncaughtException', 'unhandledRejection']) process.on(kind, (error) => console.error('Something broke, the city stays open.', error));
  let app = null, asked = 0, vault;
  try { vault = await placeOf(options.vault, options.key); } catch (error) { console.error(error.message); process.exit(2); }
  const leave = async () => {
    if (asked) { if (Date.now() - asked > 700) process.exit(1); return; } // see main.mjs
    asked = Date.now();
    setTimeout(() => process.exit(1), 12_000).unref();
    await app?.close();
    process.exit(0);
  };
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, leave);

  try { app = await startApp({ port, vault, doorFolder: vault.keyFolder }); } catch (error) { console.error(`${error.message}\n${OTHERWISE}`); process.exit(1); }
  if (app.first && process.platform === 'darwin') console.log(`Chrome has also put an icon called "${NAME}" into the Applications folder of your home folder. It works only while this program runs.`);
  if (!CAN_LOOK) console.log('On this system the city cannot see which program is asking. While the window is open, any program on this computer that poses as it can read the answers of the city and make it forget everything.');
  console.log('The city is open in a window of its own. Close it with Command+Q, or press Ctrl+C here.');
  await app.gone;
  await leave();
}

if (isStarted(import.meta.url)) run().catch((error) => { console.error(`The city could not open: ${error.message}`); process.exitCode = 1; });
