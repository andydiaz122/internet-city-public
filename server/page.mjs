// The pages themselves: the city at / and the town at /town, each with the bundle it loads. Without a bundle a page still opens and says what is missing.
import fs from 'node:fs/promises';
import path from 'node:path';

/** Every page there is, by its address. entry: where its script begins; name: what that script is called in dist/; half: the file with which a part in
 *  features/ takes part in it. The server, the door of the window and the builder read this table, so another page is another line. */
export const PAGES = Object.freeze({
  '/': { name: 'city', entry: 'src/main.js', index: 'src/index.html', half: 'page.js' },
  '/town': { name: 'town', entry: 'src/town/main.js', index: 'src/town/index.html', half: 'town.js' },
  '/rooms': { name: 'rooms', entry: 'features/rooms/alone.js', index: 'features/rooms/index.html', half: 'page.js' },
});
const SOURCES = ['src', 'features', 'sim', 'assets/surfaces', 'tools/bundle.mjs', 'tools/build.mjs', 'tools/features.mjs'];
const MOST_PROBLEMS = 20;

/** All pages, by their address. Each is built when it is first wanted, and never two at once: whoever builds only once ends the helper program behind
 *  him (tools/build.mjs), and with it whatever another build had begun.
 *  @param {{root:string, build:(o:object)=>Promise<{file:string}>, dev?:boolean, log?:Function}} o  dev: build again when a source file has changed
 *  @returns {Map<string, object>} */
export function createPages({ root, build, dev = false, log = console.error }) {
  let last = Promise.resolve();
  const inTurn = (options) => { const mine = last.then(() => build(options)); last = mine.catch(() => {}); return mine; };
  return new Map(Object.entries(PAGES).map(([address, page]) => [address, createPage({ ...page, root, build: inTurn, dev, log })]));
}

function createPage({ name, entry, index, half, root, build, dev, log }) {
  const outDir = path.join(root, 'dist'), sources = SOURCES.map((place) => path.join(root, place));
  let job = null, builtFrom = 0; // the newest source file when the last build began

  /** Resolves with { file } or { source }: a script that puts the reason on the page. Never rejects. */
  const make = () => build({ name, entry: path.join(root, entry), half, beside: path.join(root, 'src'), outDir }).then(({ file }) => ({ file }), (error) => {
    const problems = error.problems || [error.message];
    log(`The ${name} could not be built, so its page only says why:\n  ${(error.problems || [error.stack]).join('\n  ')}`);
    return { source: notice(name, problems, dev ? 'Load this page again when that is mended.' : 'Mend that and start the city again.') };
  });

  /** Called when the page is asked for, and for the city itself when it starts. */
  async function refresh() {
    // Compared with the files as they were, not with the clock: files can be dated a moment, or a year, ahead of it.
    const newestNow = dev ? await newest(sources) : 0;
    if (job && newestNow === builtFrom) return;
    builtFrom = newestNow;
    job = make();
  }

  return {
    index: path.join(root, index),
    script: `/dist/${name}.js`,
    outDir,
    refresh,
    async bundle() { if (!job) await refresh(); return job; },
    /** Resolves when no build is writing any more. */
    async settled() { await job; },
  };
}

/** When anything in these places last changed. A folder changes when a file comes or goes. */
async function newest(places) {
  const times = await Promise.all(places.map(async (place) => {
    const stat = await fs.stat(place).catch(() => null);
    if (!stat?.isDirectory()) return stat?.mtimeMs ?? 0;
    const names = (await fs.readdir(place).catch(() => [])).filter((name) => !name.startsWith('.'));
    return Math.max(stat.mtimeMs, await newest(names.map((name) => path.join(place, name))));
  }));
  return Math.max(0, ...times);
}

/** What somebody reads who has neither the word nor the cookie. It says nothing about the visitor, and it has no script. */
export const LOCKED = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>The Internet</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  body { margin: 0; background: #fff; color: #000; font: 22px/1.45 "Times New Roman", Times, serif; }
  main { margin: 18vh 24px 10vh clamp(24px, 11vw, 220px); max-width: 34em; }
  h1 { font-size: clamp(38px, 5vw, 84px); line-height: 1; letter-spacing: -.02em; font-weight: 700; margin: 0 0 .55em -.04em; }
  p { margin: 0; }
  kbd { font: inherit; font-weight: 700; }
</style>
</head>
<body>
<main>
<h1>This door is locked.</h1>
<p>The city opens only for whoever has started it. Look into the window in which it was started: the address printed there ends in a long word. Open exactly that address. If the city keeps your things, <kbd>npm start</kbd> in a second window opens it for you.</p>
</main>
</body>
</html>
`;

/** Set like the first page of the city (src/arrival.js), which it stands in for. tools/play.mjs knows the headline. */
const notice = (name, problems, advice) => `// There is no ${name} to load. This only says why.
const sheet = document.getElementById('arrival') || document.body;
const put = (parent, tag, text, style) => { const e = document.createElement(tag); e.textContent = text; e.style.cssText = style; parent.append(e); return e; };
sheet.replaceChildren();
sheet.style.cssText += ';overflow:auto;background:#fff;color:#000;font:22px/1.45 "Times New Roman",Times,serif';
const main = put(sheet, 'main', '', 'margin:18vh 24px 10vh clamp(24px,11vw,220px);max-width:44em');
put(main, 'h1', 'The ${name} could not be built.', 'font-size:clamp(38px,5vw,84px);line-height:1;letter-spacing:-.02em;font-weight:700;margin:0 0 .55em -.04em');
for (const text of ${JSON.stringify([...problems.slice(0, MOST_PROBLEMS), ...(problems.length > MOST_PROBLEMS ? [`and ${problems.length - MOST_PROBLEMS} more`] : [])])}) put(main, 'p', text, 'font:16px/1.45 Courier,monospace;color:#555;white-space:pre-wrap;overflow-wrap:anywhere;margin:0 0 .4em;padding-left:2ch;text-indent:-2ch');
put(main, 'p', ${JSON.stringify(advice)}, 'margin:1.5em 0 0');
`;
