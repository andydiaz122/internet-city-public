// The city's own sheets of paper: what hangs in a window when there is no web page to show there.
// A paper is described once and used twice: as an element you can click, and as a picture seen from the street.
const BASE = 'position:absolute;inset:0;overflow:auto;background:#fff;color:#000;font:20px/1.42 "Times New Roman",Times,serif;box-sizing:border-box;';
const LINK = 'color:#00e;text-decoration:underline;text-underline-offset:.12em;cursor:pointer;background:none;border:0;padding:0;font:inherit;text-align:left;';
const VISITED = LINK.replace('#00e', '#551a8b');

export function h(tag, style, ...children) {
  const e = document.createElement(tag);
  if (style) e.style.cssText = style;
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) e.append(c);
  return e;
}
export function link(text, run, visited = false) {
  const b = h('button', visited ? VISITED : LINK, text);
  b.type = 'button';
  b.addEventListener('click', () => run());
  return b;
}

/** Turns `build() -> HTMLElement` into content for pages.setContent. Everything must be styled inline. */
export const paper = (title, url, build) => ({ via: 'live', title, url, element: build, picture: (w, hgt) => pictureOf(build(), w, hgt) });

export async function pictureOf(element, width, height) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject width="100%" height="100%">${new XMLSerializer().serializeToString(h('div', `position:relative;width:${width}px;height:${height}px;background:#fff`, element))}</foreignObject></svg>`;
  const image = new Image(width, height);
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  canvas.getContext('2d').drawImage(image, 0, 0);
  return canvas;
}

const sheet = (...children) => h('div', `${BASE}padding:clamp(26px,5.5%,72px) clamp(28px,7%,96px);`, ...children);
const title = (text) => h('h1', 'font-size:2.7em;line-height:1;letter-spacing:-.018em;margin:0 0 .35em;', text);
const small = (...c) => h('p', 'font-size:.82em;color:#555;margin:0 0 .6em;', ...c);
const rule = () => h('hr', 'border:0;border-top:1px solid #000;margin:1.1em 0 .9em;');

/** One sentence where a page would be: something is on its way, or did not come. It may end in a link.  @param {{text:string, run:()=>void}} [end] */
export const message = (heading, url, text, end) => paper(heading, url, () => sheet(title(heading), h('p', 'font-size:1.25em;margin:0;max-width:28em;', text, end && [link(end.text, end.run), '.'])));

/** A page that did not come: what has happened, and the ways that are left.  @param {{text:string, run:()=>void}[]} ways */
export const trouble = (heading, url, text, ways) => paper(heading, url, () => sheet(
  title(heading),
  h('p', 'font-size:1.25em;margin:0 0 1em;max-width:28em;', text),
  ways.map((way) => h('p', 'font-size:1.25em;margin:0 0 .3em;', link(way.text, way.run))),
));

/** A site that lets nobody else show it. */
export const notice = (site, reason, { outside }) => {
  const { hostname, pathname } = new URL(site.url), host = hostname.replace(/^www\./, '');
  return paper(site.name, site.url, () => sheet(
    title(host),
    pathname === '/' ? null : small(`${host}${pathname}`.replace(/^(.{90}).+$/, '$1…')),
    h('p', 'font-size:1.25em;margin:0 0 1em;max-width:26em;', reason || `${host} does not let other pages show it, so it cannot open in this window.`),
    h('p', 'font-size:1.25em;margin:0 0 1.4em;', link(pathname === '/' ? `Open ${host} in your browser` : 'Open this page in your browser', () => outside(site.url))),
    rule(), small('This is the site’s decision, not a fault. Its past is open, though: pick a year at the top.'),
  ));
};

/** The desk of the x.com building: any post can be put on the big screen outside. */
export const xDesk = ({ put, outside, posts }) => paper('x.com', 'https://x.com/', () => {
  const field = h('input', 'font:19px Courier,monospace;width:100%;max-width:33em;box-sizing:border-box;padding:.45em .5em;border:1px solid #000;border-radius:0;background:#fff;color:#000;');
  field.placeholder = 'https://x.com/name/status/…';
  field.setAttribute('aria-label', 'Link to a post on X');
  const say = h('p', 'color:#555;margin:.5em 0 0;min-height:1.4em;', ' ');
  const send = async () => {
    if (!field.value.trim()) return;
    say.textContent = 'Looking it up.';
    const answer = await put(field.value.trim());
    say.textContent = answer.ok ? 'It is on the big screen outside.' : answer.message;
  };
  field.addEventListener('keydown', (e) => { if (e.key === 'Enter') send(); });
  return sheet(
    title('x.com'),
    h('p', 'margin:0 0 1.2em;max-width:36em;', 'X shows profiles and the home feed only on its own pages. It does let any single post be shown elsewhere, so this city can do that.'),
    h('p', 'margin:0 0 .4em;', 'Put a post on the big screen outside. Paste its link:'),
    field, h('p', 'margin:.7em 0 0;', link('Show it', send)), say,
    rule(),
    h('p', 'margin:0 0 .6em;', 'Posts standing on The Timeline, from today back to the first one in 2006:'),
    h('ul', 'columns:2;column-gap:2.4em;padding:0;margin:0 0 1.2em;list-style:none;', posts.map((p) => h('li', 'break-inside:avoid;margin:0 0 .28em;', `${p.year}  `, link(p.label, () => put(p.url))))),
    h('p', 'margin:0;', link('Open x.com in your browser', () => outside('https://x.com/'))),
  );
});
