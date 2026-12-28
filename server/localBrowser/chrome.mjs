// One private Chrome: starts it with everything switched off that a shop window does not need, and makes sure that
// neither a process nor its throwaway profile is left behind.
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BrowserError, createPipe } from './pipe.mjs';
import { sleep } from './settle.mjs';

export const DENSITY = 1.5; // real pixels per page pixel in every picture; Chrome can only set this for all pages at once
const PROFILE = 'internet-city-browser-', PID = 'chrome.pid';
const AT_ONCE = 700; // ms in which Chrome tells its name when it is well

const PLACES = {
  darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', path.join(os.homedir(), 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome')],
  linux: ['/opt/google/chrome/chrome', '/usr/bin/google-chrome-stable', '/usr/bin/google-chrome'],
  win32: ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'],
};

// Web features that open a system window, reach a device, hand something to another program, or fetch language models of
// several gigabytes.
const NOT_FOR_PAGES = ['WebBluetooth', 'WebUSB', 'WebHID', 'Serial', 'WebNFC', 'SmartCard', 'DirectSockets', 'WebShare', 'WebPrinting', 'WebAuth', 'Presentation',
  'RemotePlayback', 'DocumentPictureInPictureAPI', 'GetDisplayMedia', 'EyeDropperAPI', 'FileSystemAccessLocal', 'ContactsManager', 'WebXR', 'FedCm',
  'AIPromptAPI', 'AISummarizationAPI', 'AIWriterAPI', 'AIRewriterAPI', 'AIProofreadingAPI', 'TranslationAPI', 'LanguageDetectionAPI'];
// Things Chrome does on its own: looking for televisions in the house, taking the media keys, asking its maker for hints,
// for the time and for what else it might offer.
const NOT_BY_ITSELF = ['NetworkTimeServiceQuerying', 'AimEnabled', 'AimServerEligibilityEnabled', 'AimServerRequestOnStartupEnabled', 'MediaRouter', 'DialMediaRouteProvider', 'HardwareMediaKeyHandling', 'MediaSessionService', 'GlobalMediaControls', 'OptimizationHints', 'Translate',
  'AutofillServerCommunication', 'SegmentationPlatform', 'WebPayments', 'SecurePaymentConfirmationBrowser',
  'MacAppCodeSignClone', // a copy of the whole program at every start, for updates while it runs; it would be left behind
  'WebRtcHideLocalIpsWithMdns', // announces names in the network at home; pages get no address of this computer in any case
  // An http address means http: old sites have nothing else, and the "upgrade" ends in a warning nobody sees.
  'HttpsUpgrades', 'HttpsFirstModeIncognito', 'HttpsFirstBalancedModeAutoEnable'];

const flags = (profile, proxyPort) => [
  '--headless=new', '--remote-debugging-pipe', `--user-data-dir=${profile}`, '--no-startup-window', '--no-first-run', '--no-default-browser-check',
  // The proxy is the only way out. "<-loopback>" takes away the usual exception for this computer; the resolver rule means
  // that even a connection that ignored the proxy could not find anybody.
  `--proxy-server=http://127.0.0.1:${proxyPort}`, '--proxy-bypass-list=<-loopback>', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1',
  '--disable-quic', '--webrtc-ip-handling-policy=disable_non_proxied_udp',
  '--gaia-url=https://127.0.0.1', // Chrome asks its maker who is signed in, whatever the settings say; the proxy refuses this address
  '--disable-updater-scheduler', // otherwise it wakes its updater after 20 s, a program of its own that knows no proxy
  '--enable-automation', '--mute-audio', '--hide-scrollbars', '--deny-permission-prompts', '--disable-extensions', '--disable-component-extensions-with-background-pages',
  '--disable-default-apps', '--disable-sync', '--disable-background-networking', '--disable-component-update', '--disable-domain-reliability', '--metrics-recording-only', '--no-pings',
  '--disable-breakpad', '--use-mock-keychain', '--password-store=basic', '--disable-search-engine-choice-screen', '--disable-print-preview', '--disable-speech-api',
  '--disable-hang-monitor', '--disable-prompt-on-repost', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
  // Programs that watch the windows of all others (to arrange them, to fill in passwords) would make Chrome describe every
  // page to them again and again. Nobody can see these windows, and it takes several times the work and now and then a crash.
  '--disable-platform-accessibility-integration',
  `--force-device-scale-factor=${DENSITY}`, `--disable-features=${NOT_BY_ITSELF}`, `--disable-blink-features=${NOT_FOR_PAGES}`,
  '--blink-settings=pictureInPictureEnabled=false',
];

const SETTINGS = {
  // Only web addresses. Everything else (mailto:, tel:, zoommtg:, file:) would start a program or read a file on the
  // visitor's computer; Chrome refuses it for pages, frames and new windows alike.
  policy: { url_blocklist: ['*'], url_allowlist: ['http://*', 'https://*', 'about:*', 'blob:*', 'data:*'] },
  printing: { enabled: false }, // window.print() then returns at once instead of waiting for a dialog nobody sees
  webrtc: { ip_handling_policy: 'disable_non_proxied_udp' },
  signin: { allowed: false, allowed_on_next_startup: false },
  credentials_enable_service: false, profile: { password_manager_enabled: false }, autofill: { profile_enabled: false, credit_card_enabled: false },
  safebrowsing: { enabled: false }, search: { suggest_enabled: false }, translate: { enabled: false }, net: { network_prediction_options: 2 },
  https_only_mode_enabled: false, https_first_mode_incognito_enabled: false, https_first_balanced_mode_enabled: false, https_upgrades: { policy: { upgrades_enabled: false } },
};
const STATE = {
  // Chrome opens at most 32 connections to one proxy, which a single news page can use up.
  net: { max_connections_per_proxy: 99, max_connections_per_proxy_for_websocket: 99 },
  // Nobody is asked for a name and a password: the window for it would never be seen, and the page would wait for ever. The
  // site's own words come instead. (It also means that nobody is signed in silently with what this computer knows.)
  auth: { schemes: '' },
  browser: { enabled_labs_experiments: [] },
};

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (error) { return error.code === 'EPERM'; } };
const removeFolder = (folder) => fs.promises.rm(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });

/** Ends a Chrome at once, together with everything it has started: it is the head of a process group of its own. Once in some
 *  hundred starts it gets stuck in its very first moment. It splits itself there to start its crash handler, the new half never
 *  moves again, and the old one waits for it; without this the new half would stay for ever. */
function endGroup(pid) {
  if (!(pid > 1)) return; // -1 would mean everybody
  try { process.kill(process.platform === 'win32' ? pid : -pid, 'SIGKILL'); } catch { /* nobody is left */ }
}

// When this server ends in an ordinary way, whatever is still running ends with it. (When it dies without a word the pipes
// close, and Chrome ends itself.)
const leftOver = new Set();
function atTheEnd(fn) {
  if (!leftOver.size) process.once('exit', clearUp);
  leftOver.add(fn);
  return () => { leftOver.delete(fn); if (!leftOver.size) process.removeListener('exit', clearUp); };
}
const clearUp = () => { for (const fn of leftOver) fn(); };

/** Profiles carry the number of the server they belong to. If that server was killed, its last profile is still here, and
 *  in the worst case so is the Chrome that used it. */
async function sweep() {
  for (const name of await fs.promises.readdir(os.tmpdir())) {
    const owner = name.startsWith(PROFILE) && Number(name.slice(PROFILE.length).split('-')[0]);
    if (!owner || alive(owner)) continue;
    const profile = path.join(os.tmpdir(), name);
    await endChromeOf(profile);
    await removeFolder(profile).catch(() => {});
  }
}
/** Numbers of programs are used again, so its command line has to name this very profile before we end it. */
async function endChromeOf(profile) {
  const pid = Number(await fs.promises.readFile(path.join(profile, PID), 'utf8').catch(() => ''));
  if (!pid || process.platform === 'win32') return;
  const command = await new Promise((ok) => { execFile('ps', ['-ww', '-o', 'command=', '-p', String(pid)], (error, text) => ok(error ? '' : text)); });
  if (!command.includes(`--user-data-dir=${profile} `)) return;
  endGroup(pid);
}

export function findChrome() {
  const found = process.env.CHROME_PATH || (PLACES[process.platform] || []).find((file) => fs.existsSync(file));
  if (!found || !fs.existsSync(found)) throw new BrowserError('no_chrome', 'This page needs Google Chrome on this computer, and it was not found.');
  return found;
}

/** @param {{proxyPort:number, extra?:string[], patience?:number, usual?:number}} o  ms Chrome gets for its first answer, and for any other
 *  @returns {Promise<{send:Function, on:Function, forget:Function, pid:number, gone:Promise<void>, close:()=>Promise<void>}>} */
export async function startChrome({ proxyPort, extra = [], patience = 20_000, usual }) {
  const program = findChrome();
  await sweep().catch(() => {});
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), `${PROFILE}${process.pid}-`));
  fs.mkdirSync(path.join(profile, 'Default'));
  fs.writeFileSync(path.join(profile, 'Default', 'Preferences'), JSON.stringify(SETTINGS));
  fs.writeFileSync(path.join(profile, 'Local State'), JSON.stringify(STATE));

  const chrome = spawn(program, [...flags(profile, proxyPort), ...extra], {
    stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32',
    // A report about a crash holds pieces of the page. It goes away with the profile and does not lie among the owner's own.
    env: { ...process.env, BREAKPAD_DUMP_LOCATION: path.join(profile, 'Crashpad') },
  });
  if (chrome.pid) fs.writeFileSync(path.join(profile, PID), String(chrome.pid));
  const pipe = createPipe(chrome.stdio[3], chrome.stdio[4], usual);
  const closedInTime = atTheEnd(() => { endGroup(chrome.pid); fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }); });
  const exited = new Promise((ok) => { chrome.once('exit', ok); chrome.once('error', ok); });
  const gone = exited.then(async () => {
    endGroup(chrome.pid);
    pipe.end(new BrowserError('gone', 'The private browser stopped.'));
    await removeFolder(profile).catch(() => {});
    closedInTime();
  });

  let closing = null;
  async function close() {
    chrome.kill('SIGTERM');
    const hurry = setTimeout(() => endGroup(chrome.pid), 2500);
    await gone;
    clearTimeout(hurry);
  }
  /** One page may well be too busy to answer; then Chrome itself is asked for its name. When it does not even tell that, it
   *  will not come back, and nobody would ever get a page again. So it ends, and whoever comes next gets a new one. */
  async function send(method, params, session, patience) {
    try { return await pipe.send(method, params, session, patience); } catch (error) {
      if (error.code !== 'slow') throw error;
      if (!session) { await browser.close(); throw error; }
      const itself = send('Browser.getVersion').then(() => true, () => false);
      throw (await Promise.race([itself, sleep(AT_ONCE)])) ? new BrowserError('stuck', 'This page does not answer.', { cause: error }) : error;
    }
  }
  const browser = { send, on: pipe.on, forget: pipe.forget, pid: chrome.pid, gone, close: () => (closing ??= close()) };

  try {
    // Every new window stops at its first moment and waits for us, also those that pages open (see page.mjs).
    await browser.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true, filter: [{ type: 'page' }] }, '', patience);
    await browser.send('Target.setDiscoverTargets', { discover: true, filter: [{ type: 'page' }] }); // tells where a new window goes
  } catch (cause) {
    await browser.close();
    throw new BrowserError('no_start', 'The private browser did not start.', { cause });
  }
  return browser;
}
