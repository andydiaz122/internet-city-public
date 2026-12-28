// Still pictures of pages, for every closed window in the city. Taken once and kept for a while.
import { createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { hostOf } from './addresses.mjs';
import { measure } from './inside.mjs';
import { BrowserError } from './pipe.mjs';
import { settle, sleep } from './settle.mjs';

const DAY = 86_400_000;
/** A page may be another one tomorrow. A copy in the Internet Archive never is, and the Archive has enough to do. */
const keep = (url) => (/^https:\/\/web\.archive\.org\/web\/\d{14}/.test(url) ? 90 * DAY : DAY);
const PATIENCE = 9_000; // ms for one page, from the first request to the picture
const AGAIN = 10 * 60_000; // ms before a page that gave no picture is asked again
const QUALITY = 80;
const SOON = 500; // ms until a page that is still empty is looked at again
// A picture of so many points takes 1100 to 1400 bytes with nothing on it, up to 2800 with a turning circle, and far more with anything to look at.
const POINTS = 64_000;
const BLANK = 4000;
const OUR_FILES = /^[0-9a-f]{40}\.(jpg|json|[0-9a-f-]{36}\.draft)$/;
const PASSING = new Set(['gone', 'closing', 'no_start', 'slow', 'stuck', 'protocol', 'offline', 'unknown_host']); // may be over in a moment: may be tried again at once
const WAITS = 60_000; // ms after which whoever asked has been told that it takes too long (server/routes.mjs)

/** Runs jobs a few at a time, the oldest first. `most()` is asked every time, so the number may change. */
export function createRow(most) {
  const waiting = [];
  let running = 0;
  const next = () => {
    while (waiting.length && running < most()) {
      running += 1;
      const { job, ok, fail } = waiting.shift();
      job().then(ok, fail).finally(() => { running -= 1; next(); });
    }
  };
  return (job) => new Promise((ok, fail) => { waiting.push({ job, ok, fail }); next(); });
}

/** A page can keep what it shows where no script may look (a closed shadow root). Then a small picture of it tells. */
async function drawn(page, { width, height }) {
  const scale = Math.sqrt(POINTS / (width * height));
  return (await page.picture({ format: 'png', clip: { x: 0, y: 0, width, height, scale } })).length > BLANK;
}

/** Opens a page, gives it time to finish and hands it to `use`, together with the verdict on it, again if it sends us on to
 *  another one meanwhile. A page on which nothing can be found has all the time there is. The page is closed in any case.
 *  `curtain`: ms more for a page that is still behind the word "loading". */
export async function visit(open, { url, width, height, patience = PATIENCE, curtain }, use) {
  let timer, turnAway;
  const no = new Promise((_, fail) => { turnAway = fail; });
  no.catch(() => {});
  // A robot check may stand at the door or come a moment later. Either way the visit is over.
  const page = await open({ width, height, tell(kind, { reason, message }) { if (reason === 'robot_check') turnAway(new BrowserError(reason, message)); } });
  const end = Date.now() + patience; // the time is the page's; a computer with much to do needs longer to open one
  try {
    const late = new Promise((_, fail) => { timer = setTimeout(() => fail(new BrowserError('timeout', `${hostOf(url)} did not answer in time.`)), patience); });
    await Promise.race([page.go(url), late, no]);
    clearTimeout(timer);
    for (;;) {
      await Promise.race([settle(page, end, { curtain }), no]);
      try {
        const verdict = await Promise.race([page.verdict(), no]), empty = verdict.reason === 'empty';
        if (empty && Date.now() < end) { await sleep(SOON); continue; }
        const there = empty && (await drawn(page, { width, height })) ? { ...verdict, ok: true, reason: '', message: '' } : verdict;
        return await Promise.race([use(page, there), no]);
      } catch (error) { if (error.code !== 'replaced' || Date.now() > end) throw error; }
    }
  } finally {
    clearTimeout(timer);
    await page.close();
  }
}

/** @param {{open:(o:{width:number, height:number, tell:Function})=>Promise<object>, dir:string, most:()=>number}} o */
export function createShots({ open, dir, most, now = Date.now }) {
  const row = createRow(most), taking = new Map(), failed = new Map();
  let swept = 0;

  async function read(name) {
    try {
      const file = path.join(dir, `${name}.jpg`);
      const { until, contentHeight, title } = JSON.parse(await fs.readFile(path.join(dir, `${name}.json`), 'utf8'));
      await fs.access(file); // the city's cache may have been emptied by half
      return now() < until ? { file, contentHeight, title } : null;
    } catch { return null; }
  }
  async function write(name, picture, about) {
    await fs.mkdir(dir, { recursive: true });
    // Never half a picture: written beside its place first, then moved there.
    for (const [ending, content] of [['jpg', picture], ['json', JSON.stringify({ until: now() + keep(about.url), ...about })]]) {
      const draft = path.join(dir, `${name}.${randomUUID()}.draft`);
      await fs.writeFile(draft, content);
      await fs.rename(draft, path.join(dir, `${name}.${ending}`));
    }
    return { file: path.join(dir, `${name}.jpg`), contentHeight: about.contentHeight, title: about.title };
  }
  /** Pictures that are over, and drafts of a server that was stopped in the middle. */
  async function sweep() {
    if (now() - swept < DAY / 24) return;
    swept = now();
    for (const name of await fs.readdir(dir).catch(() => [])) {
      if (!OUR_FILES.test(name)) continue;
      const file = path.join(dir, name), stat = await fs.stat(file).catch(() => null);
      if (stat && now() - stat.mtimeMs > DAY && !(await read(name.slice(0, 40)))) await fs.rm(file, { force: true });
    }
  }

  const take = (name, wanted) => visit(open, wanted, async (page, { ok, reason, message, title }) => {
    if (!ok) throw new BrowserError(reason, message);
    const contentHeight = await page.ask(measure);
    return write(name, await page.picture({ format: 'jpeg', quality: QUALITY }), { url: wanted.url, contentHeight, title });
  });

  async function make(name, wanted) {
    const asked = now();
    const before = await read(name);
    if (before) return before;
    const no = failed.get(name);
    if (no && now() < no.until) throw no.error;
    failed.delete(name);
    sweep().catch((error) => console.warn(`private browser: old pictures could not be removed: ${error.message}`));
    try {
      return await row(async () => {
        if (now() - asked > WAITS) throw new BrowserError('slow', 'Nobody waits for this picture any more.'); // the others in the row come first
        return take(name, wanted).catch((error) => { if (error.code === 'gone') return take(name, wanted); throw error; });
      });
    } catch (error) {
      if (error instanceof BrowserError && !PASSING.has(error.code)) failed.set(name, { error, until: now() + AGAIN });
      if (failed.size > 500) failed.delete(failed.keys().next().value);
      throw error;
    }
  }

  /** @returns {Promise<{file:string, contentHeight:number, title:string}>} */
  return function shot(wanted) {
    const name = createHash('sha256').update(`${wanted.width}x${wanted.height} ${wanted.url}`).digest('hex').slice(0, 40);
    if (!taking.has(name)) taking.set(name, make(name, wanted).finally(() => taking.delete(name)));
    return taking.get(name);
  };
}
