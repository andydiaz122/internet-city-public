// Opens the real city in a private Chrome: the real server on a free port, the real page, real sites.
//   const city = await openCity({ size: [1600, 900] });
//   await city.ev("city.travel.go({ kind: 'place', id: 'timeline' })");
//   await city.close();
// A city that somebody has open on the usual port is not touched, and neither is anybody's vault: a new, empty one is made and thrown away.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { placeOf, start } from '../server/main.mjs';
import { buildOnce } from './build.mjs';
import { launch, sleep } from './browser.mjs';

/** @param {{size?:[number,number], dpr?:number, query?:string, uncapped?:boolean, patience?:number, wait?:string|null, args?:string[]}} o
 *    args: for Chrome, but "--vault" with "demo" or "none" behind it is for the city: a made-up visitor lives in it, or nobody
 *    query: `?skip` starts on the square without the opening; wait: what must be true before the page counts as open, null for nothing
 *  @returns {Promise<{page:object, ev:(js:string)=>Promise<any>, another:(query?:string)=>Promise<object>, url:string, problems:()=>string[], cameraShy:()=>string[],
 *    halt:()=>Promise<void>, startAgain:()=>Promise<void>, close:()=>Promise<void>}>} */
export async function openCity({ size = [1600, 900], dpr = 1, query = '?skip', uncapped = false, patience = 90_000, wait = OPEN, args = [] } = {}) {
  const at = args.indexOf('--vault'), wish = at < 0 ? '' : String(args[at + 1]);
  if (wish && !['demo', 'none'].includes(wish)) throw new Error('A city that a program opens has a new vault of its own, or "--vault" with "demo" or "none".');
  const own = await fs.mkdtemp(path.join(os.tmpdir(), 'internet-city-vault-')), vault = wish ? await placeOf(wish) : { folder: path.join(own, 'vault'), keyFolder: path.join(own, 'keys') };
  const doorFolder = path.join(own, 'keys'); // also for a city without a vault: its page may stay open while it starts again
  let server = await start({ port: 0, build: buildOnce, vault, doorFolder }), browser = null;
  const close = async () => { await browser?.close(); await server.close(); await fs.rm(own, { recursive: true, force: true }); };
  try {
    browser = await launch({ width: size[0], height: size[1], dpr, uncapped, args: wish ? args.filter((_, i) => i !== at && i !== at + 1) : args });
    const pages = [];
    const another = async (words = query, until = wait) => {
      const page = await browser.open(`${server.entry}${words.replace('?', '&')}`);
      pages.push(page);
      if (until) {
        await page.until(`(${until}) || (${BROKEN})`, patience);
        const broken = await page.eval(BROKEN).catch(() => false);
        if (broken) throw new Error(`${broken}\n${page.errors().map((e) => e.text.slice(0, 700)).join('\n').slice(0, 3000)}`);
      }
      return page;
    };
    const page = await another();
    const complaints = () => [...new Set(pages.flatMap((p) => p.messages).filter((m) => !QUIET.has(m.type)).map((m) => `[${m.type}] ${m.text}`))];
    return {
      page, another, close, browser, url: server.url, ev: page.eval,
      /** The program behind the page ends, and later starts again at the same address. The page stays open. */
      halt: () => server.close(),
      async startAgain() { server = await start({ port: Number(new URL(server.url).port), build: buildOnce, vault, doorFolder }); },
      /** What the browser complained about, each complaint once. */
      problems: () => complaints().filter((text) => !NO_PICTURE.test(text)).map((text) => text.slice(0, 500)),
      /** The addresses that could not be photographed. The city hangs a drawn picture in their windows, so this is no fault of its own. */
      cameraShy: () => complaints().filter((text) => NO_PICTURE.test(text)).map((text) => new URL(new URL(text.match(/http\S+/)[0]).searchParams.get('url')).host),
    };
  } catch (error) { await close(); throw error; }
}
/** The opening is over, the visitor may walk. */
export const OPEN = "window.city?.ready && city.listening";
/** What the first page says when the start has failed: no reason to wait any longer. */
const BROKEN = "(document.getElementById('arrival')?.textContent || '').match(/The (?:city|town) could not be built.*/)?.[0] || false";
/** The server says honestly that a site shows it no page (422), did not answer (502) or took too long (504). */
const NO_PICTURE = /status of (422|502|504)\b.*\/api\/shot\?/;
const QUIET = new Set(['log', 'info', 'debug', 'verbose', 'startGroup', 'endGroup', 'startGroupCollapsed']);

/** Like Promise.race with a clock, for steps that must not hang a whole run. */
export async function within(ms, promise, what = 'that') {
  let timer;
  try { return await Promise.race([promise, new Promise((_, no) => { timer = setTimeout(() => no(new Error(`${what} took longer than ${ms} ms`)), ms); })]); } finally { clearTimeout(timer); }
}
export { sleep };
