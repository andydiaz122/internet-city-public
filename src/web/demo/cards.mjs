// Shows the cards: sample posts, or real ones asked for by this small server on your own computer.
//   node src/web/demo/cards.mjs                     prints an address to open
//   node src/web/demo/cards.mjs <folder> <query>... takes a picture of each, such as "feed=bluesky&limit=3" "profile=github:torvalds"
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { createFeeds } from '../../../server/feeds/index.mjs';
import { createImages } from '../../../server/images.mjs';
import { createLookups } from '../../../server/lookups.mjs';
import { launch } from '../../../tools/browser.mjs';
import { ROOT, bundleFile } from '../../../tools/bundle.mjs';

const WIDE = 3070; // pixels, so that a profile fits beside its canvas
const PAGE = `<!doctype html><meta charset="utf-8"><title>Cards</title><link rel="icon" href="data:,"><style>body{margin:0;padding:24px;background:#8a8f94;font:16px "Times New Roman",Times,serif}main{display:flex;flex-wrap:wrap;gap:24px}
section{display:flex;gap:16px;align-items:flex-start}.box{position:relative;background:#fff;contain:strict}#followed{position:fixed;left:0;bottom:0;background:#fff;padding:2px 8px;z-index:9}#followed:empty{display:none}</style><p id="followed"></p><main></main><script type="module" src="/page.js"></script>`;

/** @returns {Promise<{url:string, close():Promise<void>}>} */
export async function serveCards({ cacheDir = path.join(ROOT, '.cache') } = {}) {
  const lookups = createLookups(), feeds = createFeeds({ ...lookups, cacheDir: path.join(cacheDir, 'feeds') }), images = createImages({ ...lookups, cacheDir: path.join(cacheDir, 'images') });
  const file = path.join(cacheDir, `cards-demo-${process.pid}.js`);
  await fs.mkdir(cacheDir, { recursive: true });
  await bundleFile(path.join(ROOT, 'src/web/demo/cardsPage.js'), file);
  const script = await fs.readFile(file);
  await fs.rm(file);
  const server = http.createServer(async (request, response) => {
    const { pathname, searchParams } = new URL(request.url, 'http://127.0.0.1'), send = (status, type, body) => response.writeHead(status, { 'content-type': type, 'x-content-type-options': 'nosniff' }).end(body);
    try {
      if (pathname === '/') return send(200, 'text/html; charset=utf-8', PAGE);
      if (pathname === '/page.js') return send(200, 'text/javascript; charset=utf-8', script);
      if (pathname === '/api/image') { const { type, body } = await images.get(searchParams.get('url')); return send(200, type, body); }
      const answer = pathname === '/api/post' ? await feeds.post(searchParams.get('url')) : pathname === '/api/profile' ? await feeds.profile(searchParams.get('of'))
        : pathname.startsWith('/api/feed/') ? await feeds.feed(pathname.slice(10), Object.fromEntries(searchParams)) : null;
      return answer ? send(200, 'application/json', JSON.stringify(answer)) : send(404, 'text/plain', 'There is nothing here.');
    } catch (error) { return send(error.status ?? 500, 'application/json', JSON.stringify({ error: { code: error.code ?? 'broken', message: error.message } })); }
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => new Promise((ok) => { server.closeAllConnections(); server.close(ok); }) };
}

if (process.argv[1] === import.meta.filename) {
  const [folder, ...queries] = process.argv.slice(2), demo = await serveCards();
  if (!folder) console.log(`The cards hang at ${demo.url}  (Ctrl+C ends it)\n  ${demo.url}?feed=bluesky&limit=9\n  ${demo.url}?profile=github:torvalds`);
  else {
    const browser = await launch({ gpu: false, args: ['--disable-updater-scheduler'] }); // or Chrome wakes Google's updater, which keeps this process alive for minutes
    try {
      for (const [i, query] of queries.entries()) {
        const page = await browser.open(`${demo.url}?${query}`, { w: WIDE, h: 1060 });
        await page.until('document.body?.dataset.ready === "yes"', 90_000);
        const height = await page.eval('document.documentElement.scrollHeight');
        await page.send('Emulation.setDeviceMetricsOverride', { width: WIDE, height, deviceScaleFactor: 1, mobile: false });
        await page.eval('new Promise((ok) => setTimeout(ok, 400))');
        console.log(await page.shot(path.join(folder, `${String(i + 1).padStart(2, '0')}.jpg`), 90), page.errors().map((e) => e.text).join('\n'));
        await page.close();
      }
    } finally { await browser.close(); await demo.close(); }
  }
}
