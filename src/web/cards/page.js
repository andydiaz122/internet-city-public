// The same sheet as an element, for whoever stands in front of it: words can be read aloud, marked and copied, links are links.
import { EDGE } from './paint.js';
import { loadPictures } from './pictures.js';
import { LINK, UNDER, emojiStyle, partsOf } from './type.js';
import { isWebAddress } from './words.js';

const ROOT = 'position:relative;display:block;width:100%;height:100%;margin:0;box-sizing:border-box;overflow:hidden auto;scrollbar-width:none;overscroll-behavior:contain;container-type:inline-size;'
  + 'background:#fff;color:#000;color-scheme:light;text-rendering:geometricPrecision;font-kerning:normal;text-align:left;text-size-adjust:100%;-webkit-text-size-adjust:100%;user-select:text;-webkit-user-select:text;cursor:auto;';

const STRUT = 0.6; // em: higher than half a letter in any font, see below
const SLOW = 8; // ms: a layout that takes longer would make the growing of a window stutter
const REST = 90; // ms without a new shape

/** @param {(tools:{aspect:number, loaded:Map}) => object} layoutOf lays the sheet out for a shape and the pictures there are
 *  @param {{label:string, lang?:string, aspect:number, urls:string[], onLink?:(url:string)=>void, imageUrl:(url:string)=>string}} o */
export function sheetElement(layoutOf, { label, lang, aspect, urls, onLink, imageUrl }) {
  const root = document.createElement('article');
  root.style.cssText = ROOT;
  root.setAttribute('aria-label', label);
  if (lang) root.lang = lang;
  let shape = aspect, known = false, loaded = new Map(), cost = 0, later;
  const draw = () => {
    const start = performance.now(), layout = layoutOf({ aspect: shape, loaded }), { scrollTop } = root;
    // Pictures that hang already are hung again: a new element would be empty for a moment.
    const album = Map.groupBy(root.querySelectorAll('img'), (e) => e.dataset.url);
    root.replaceChildren(build(layout, { onLink, imageUrl, album }));
    root.scrollTop = scrollTop;
    cost = performance.now() - start;
  };
  draw();
  // A sheet that only grows is scaled by its own units (cqw). Only another shape needs another layout.
  new ResizeObserver(([{ contentRect: { width: w, height: h } }]) => { // the exact size; offsetWidth is rounded, and growing would show it
    const first = !known;
    if (!w || !h || (known && Math.abs(w / h / shape - 1) < 0.01)) return;
    [shape, known] = [w / h, true];
    clearTimeout(later);
    if (first || cost < SLOW) draw(); else later = setTimeout(draw, REST);
  }).observe(root);
  if (urls.length) loadPictures(urls, imageUrl).then((found) => { loaded = found; draw(); });
  return root;
}

function build(layout, { onLink, imageUrl, album }) {
  const u = (units) => `${((units / layout.width) * 100).toFixed(6)}cqw`, dot = `${1 / devicePixelRatio}px`; // one pixel of the screen
  // Boxes and lines stand on whole pixels, rounded as on the canvas. The browser does it, so it stays true while a sheet grows.
  const whole = (units) => `round(${u(units)},${dot})`, length = (from, to) => `max(${dot},${whole(to)} - ${whole(from)})`;
  const place = ({ x, y, w, h }) => `position:absolute;left:${whole(x)};top:${whole(y)};width:${length(x, x + w)};height:${length(y, y + h)};`;
  const sheet = document.createElement('div');
  sheet.style.cssText = `position:relative;overflow:clip;height:${u(layout.height)};line-height:0;`;

  const make = {
    rule({ colour, ...box }) {
      const e = document.createElement('div');
      e.style.cssText = `${place(box)}background:${colour};`;
      return e;
    },
    picture({ url, alt, face, ...box }) {
      const before = album.get(url)?.shift(), e = before ?? new Image();
      e.style.cssText = `${place(box)}object-fit:${face ? 'cover' : 'contain'};outline:${u(1)} solid ${EDGE};outline-offset:${u(-1)};`;
      if (before) return e;
      e.alt = alt ?? '';
      if (alt) e.title = alt;
      e.decoding = 'async';
      e.draggable = false;
      e.dataset.url = url;
      e.src = imageUrl(url);
      return e;
    },
    text({ tag, attributes = {}, size, tracking, style, colour, before, lines }) {
      const e = document.createElement(tag);
      for (const [name, value] of Object.entries(attributes)) e.setAttribute(name, value);
      e.style.cssText = `display:block;margin:0;font:${style.bold ? 'bold ' : ''}${u(size)}/0 ${style.family};letter-spacing:${u(tracking)};color:${colour};`;
      e.append(before);
      const small = emojiStyle(u(size), devicePixelRatio);
      const set = (words, rtl) => partsOf(words, style).map((part) => {
        if (!part.emoji) return part.text;
        const own = document.createElement('span');
        own.style.cssText = `font-size:${small.size};${rtl ? '' : `letter-spacing:calc(${u(tracking)} + ${small.beside});`}`;
        own.textContent = part.text;
        return own;
      });
      let open; // the address of a link that goes on in the next line
      for (const { x, y, width, rtl, runs, after } of lines) {
        const line = document.createElement('span'), strut = document.createElement('i'), pieces = runs.flatMap((run) => (run.url && isWebAddress(run.url) ? door(run.url, set(run.text, rtl), onLink) : set(run.text, rtl)));
        if (open && runs[0].url === open && pieces[0].href) pieces[0].tabIndex = -1; // one link is one stop for the Tab key
        open = runs.at(-1).url;
        // The strut stands on the baseline and is the highest thing in the line, so the line begins exactly that much above its
        // baseline, whatever fonts and sizes are in it and however the browser rounds their measures.
        strut.style.cssText = `display:inline-block;height:${STRUT}em;`;
        line.style.cssText = `position:absolute;top:calc(${whole(y)} - ${STRUT}em);${rtl ? `right:${u(layout.width - x - width)}` : `left:${u(x)}`};white-space:pre;tab-size:1;`;
        line.dir = rtl ? 'rtl' : 'ltr';
        line.append(strut, ...pieces, after); // inside the line, or the blank is lost when somebody copies the words
        e.append(line);
      }
      return e;
    },
  };
  sheet.append(...layout.items.map((item) => make[item.kind](item)));
  return sheet;
}

/** A link. In the city it is a door, so the city decides what happens; it never leads away from this page by itself. */
function door(url, words, onLink) {
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.title = url;
  a.draggable = false;
  a.append(...words);
  a.style.cssText = `color:${LINK};text-decoration:underline;text-decoration-thickness:${UNDER.thick}em;text-underline-offset:${UNDER.offset}em;unicode-bidi:isolate;cursor:pointer;`;
  const open = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (onLink) onLink(url); else window.open(url, '_blank', 'noopener,noreferrer');
  };
  a.addEventListener('click', open);
  a.addEventListener('auxclick', (event) => { if (event.button === 1) open(event); });
  return a;
}
