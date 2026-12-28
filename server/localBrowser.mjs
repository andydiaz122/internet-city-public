// The private browser: one headless Chrome on this computer, for sites that do not let other pages show them and for the
// still pictures of all the others. It starts when somebody first needs it and ends when nobody has for a while.
import { startChrome } from './localBrowser/chrome.mjs';
import { createLivePages } from './localBrowser/live.mjs';
import { openPage } from './localBrowser/page.mjs';
import { BrowserError } from './localBrowser/pipe.mjs';
import { createShots, visit } from './localBrowser/shots.mjs';
import { createPolicyProxy } from './policyProxy.mjs';

const IDLE = 10 * 60_000; // ms without any page before Chrome is closed
const TRIES = [8_000, 20_000]; // ms Chrome gets to start. Once in several hundred times it stands still; the next one does not
const COOL_DOWN = 20_000; // ms before it is tried again after that

/** @param {{checkUrl:Function, resolvePublic:Function, cacheDir:string, idle?:number, rest?:number, log?:Function}} o  cacheDir: where the still
 *    pictures are kept; rest: ms a page stays open that nobody looks at */
export function createLocalBrowser({ checkUrl, resolvePublic, cacheDir, idle = IDLE, rest, log = console.error }) {
  const policy = { checkUrl, resolvePublic };
  let running = null, inUse = 0, timer = null, closed = false, no = null;

  async function start([patience, ...later] = TRIES) {
    const proxy = await createPolicyProxy(policy);
    try {
      const chrome = await startChrome({ proxyPort: proxy.port, patience });
      chrome.gone.then(() => { if (running?.chrome === chrome) running = null; proxy.close(); });
      return chrome;
    } catch (error) {
      await proxy.close();
      log(`private browser: ${error.message} ${error.cause?.message || ''}`);
      if (error.code === 'no_start' && later.length && !closed) return start(later);
      throw error;
    }
  }
  /** The browser, started. Everybody who asks while it starts waits for the same one. */
  function chrome() {
    if (closed) return Promise.reject(new BrowserError('closing', 'The city is closing.'));
    if (no && Date.now() < no.until) return Promise.reject(no.error);
    if (!running) {
      const mine = { chrome: null, job: null };
      mine.job = start().then((started) => { mine.chrome = started; no = null; return started; }, (error) => {
        if (running === mine) running = null;
        no = { error, until: Date.now() + COOL_DOWN };
        throw error;
      });
      running = mine;
    }
    return running.job;
  }
  async function stop() {
    clearTimeout(timer);
    const was = running;
    running = null;
    const started = await was?.job.catch(() => null);
    await started?.close();
  }

  /** A page, counted: Chrome stays as long as there is one. */
  async function open(o) {
    clearTimeout(timer);
    inUse += 1;
    const done = () => {
      inUse -= 1;
      if (!inUse && !closed) { timer = setTimeout(() => stop(), idle); timer.unref(); }
    };
    try {
      const page = await openPage(await chrome(), { policy, ...o });
      let counted = true;
      return { ...page, get info() { return page.info; }, get passed() { return page.passed; }, get closed() { return page.closed; }, async close() { if (counted) { counted = false; done(); } await page.close(); } };
    } catch (error) { done(); throw error; }
  }

  /** Checks an address and writes it in one way, so that one page is one picture. */
  const plain = (url) => { checkUrl(url); return new URL(url).href; };
  const live = createLivePages({ open, rest, log });
  // While somebody uses a page the pictures for the street wait a little longer.
  const shot = createShots({ open, dir: cacheDir, most: () => (live.active ? 1 : 2) });

  return {
    shot: async ({ url, width = 1280, height = 800 }) => shot({ url: plain(url), width, height }),
    /** Opens the page once and looks: is it usable, or does the site turn an automated browser away? */
    async probe(url) {
      try {
        return await visit(open, { url: plain(url), width: 1280, height: 800, curtain: 0 }, (page, verdict) => verdict);
      } catch (error) {
        if (!(error instanceof BrowserError) || ['closing', 'no_chrome', 'no_start', 'gone', 'slow', 'stuck', 'protocol', 'offline'].includes(error.code)) throw error;
        return { ok: false, reason: error.code, message: error.message, title: '' };
      }
    },
    /** Process number of its Chrome, 0 while there is none. */
    get pid() { return running?.chrome?.pid || 0; },
    /** Shows a page through a websocket and passes on what the visitor does. */
    attach: (ws, { url, width, height }) => live.attach(ws, { url, width, height }),
    async close() {
      closed = true;
      live.close();
      await stop();
    },
  };
}
