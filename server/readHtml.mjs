// Reads what a page says about itself (title, description, colour, icon, name of the site) out of the first part of its HTML.
// There is no DOM: a small scanner walks forward through the text once and never goes back, so no page can make it slow.
import { decodeEntities, fromWindows1252 } from './entities.mjs';

const FIRST_PART = 1_000_000; // bytes; some large sites put hundreds of kilobytes of script before their title
const LONGEST = { title: 200, name: 80, description: 400 };
const MOST_ICONS = 40;
// What stands inside these is not part of the page: scripts, styles, the titles of drawings, what only shows without JavaScript.
const PASS_OVER = ['script', 'style', 'noscript', 'svg', 'math', 'template', 'iframe', 'noframes', 'noembed', 'xmp', 'textarea'];
const CLOSING = new Map([...PASS_OVER, 'title'].map((name) => [name, new RegExp(`</${name}(?=[\\s/>])`, 'gi')]));
const DRAWINGS = new Set(['svg', 'math']); // only these can be closed by "/>"

/** @param {Buffer} body  @param {string} [contentType] the header that came with it
 *  @returns {{title:string, name:string, description:string, colour:string|null, icons:{href:string, size:number, drawable:boolean}[], base:string|null}} */
export function readHtml(body, contentType = '') {
  const said = new Map(), colours = [], icons = [];
  let title = null, base = null;
  scan(decodeHtml(body.subarray(0, FIRST_PART), contentType), {
    title(text) { title ||= clean(decodeEntities(text), LONGEST.title) || null; },
    tag(name, get) {
      if (name === 'base') base ??= get('href')?.trim() || null;
      if (name === 'link') { const icon = readIcon(get); if (icon && icons.length < MOST_ICONS) icons.push(icon); }
      if (name === 'meta') {
        const content = get('content');
        if (!content) return;
        for (const key of [get('name'), get('property')]) {
          const known = key?.trim().toLowerCase();
          if (known === 'theme-color') colours.push({ dark: /dark/i.test(get('media') || ''), text: content });
          else if (known && !said.has(known)) said.set(known, content);
        }
      }
    },
    // Behind the head there is nothing more to find, unless the page is so odd that its title comes later.
    done: () => title !== null,
  });
  const first = (limit, ...keys) => keys.map((key) => clean(said.get(key) || '', limit)).find(Boolean) || '';
  colours.sort((a, b) => a.dark - b.dark);
  colours.push({ text: said.get('msapplication-tilecolor') || '' });
  return {
    title: title || first(LONGEST.title, 'og:title', 'twitter:title', 'title'),
    name: first(LONGEST.name, 'og:site_name', 'application-name', 'apple-mobile-web-app-title'),
    description: first(LONGEST.description, 'description', 'og:description', 'twitter:description'),
    colour: colours.map((c) => readColour(c.text)).find(Boolean) || null,
    icons, base,
  };
}

/** Bytes to text: a byte order mark decides first, then the header, then the page's own <meta>, then a look at the bytes. */
export function decodeHtml(bytes, contentType = '') {
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return decode(bytes, 'utf-8');
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return decode(bytes, 'utf-16le');
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return decode(bytes, 'utf-16be');
  const label = (text) => text.match(/charset\s*=\s*["']?\s*([\w.:-]+)/i)?.[1];
  const inside = bytes.subarray(0, 4096).toString('latin1').match(/<meta[^>]{0,400}charset[^>]{0,100}/i);
  // A page that can be read far enough to find "utf-16" in it is not written in utf-16.
  const own = inside && label(inside[0])?.replace(/^utf-?16.*/i, 'utf-8');
  for (const name of [label(contentType), own]) {
    const text = name && decode(bytes, name);
    if (text) return text;
  }
  return decode(bytes, 'utf-8', true) ?? decode(bytes, 'windows-1252');
}
function decode(bytes, label, strict = false) {
  try {
    const decoder = new TextDecoder(label, { fatal: strict });
    const text = decoder.decode(bytes, { stream: true }); // stream: the last character may be cut in half
    return decoder.encoding === 'windows-1252' ? fromWindows1252(text) : text; // Node 22 leaves 0x80 to 0x9f as they are
  } catch { return null; }
}

const GREATER = 62, SLASH = 47, EQUALS = 61, DOUBLE = 34, SINGLE = 39;
const isSpace = (c) => c === 32 || (c >= 9 && c <= 13 && c !== 11);
const isLetter = (c) => (c >= 97 && c <= 122) || (c >= 65 && c <= 90);

function scan(html, { title, tag, done }) {
  let at = 0;
  while ((at = html.indexOf('<', at)) >= 0) {
    const next = html.charCodeAt(at + 1);
    if (!isLetter(next)) {
      const end = afterOther(html, at);
      if (end < 0 || (html.slice(at, at + 6).toLowerCase() === '</head' && done())) return;
      at = end;
      continue;
    }
    const found = readTag(html, at + 1);
    if (!found) return;
    const { name, attributes } = found;
    at = found.end;
    if (name === 'body' && done()) return;
    const closing = CLOSING.get(name);
    if (closing && !(found.closed && DRAWINGS.has(name))) {
      closing.lastIndex = at;
      const close = closing.exec(html);
      if (!close) return;
      if (name === 'title') title(html.slice(at, close.index));
      at = close.index;
    } else if (name === 'meta' || name === 'link' || name === 'base') {
      tag(name, (key) => (attributes.has(key) ? decodeEntities(attributes.get(key), { attribute: true }) : undefined));
    }
  }
}

/** Comments, <!doctype>, <?php and closing tags: where they end, -1 when they do not. A lone "<" is just text. */
function afterOther(html, at) {
  if (html.startsWith('<!--', at)) {
    if (html.startsWith('<!-->', at)) return at + 5;
    if (html.startsWith('<!--->', at)) return at + 6;
    const end = html.indexOf('-->', at + 4);
    return end < 0 ? -1 : end + 3;
  }
  const next = html[at + 1];
  if (next !== '!' && next !== '?' && next !== '/') return at + 1;
  const end = html.indexOf('>', at);
  return end < 0 ? -1 : end + 1;
}

/** The tag whose name begins at `at`, or null when the text ends before the tag does. Of two equal attributes the first counts. */
function readTag(html, at) {
  const { length } = html, attributes = new Map(), code = (i) => html.charCodeAt(i);
  let i = at;
  while (i < length && !isSpace(code(i)) && code(i) !== SLASH && code(i) !== GREATER) i++;
  const name = html.slice(at, i).toLowerCase();
  for (;;) {
    while (i < length && (isSpace(code(i)) || code(i) === SLASH)) i++;
    if (i >= length) return null;
    if (code(i) === GREATER) return { name, attributes, end: i + 1, closed: code(i - 1) === SLASH };
    const from = i++; // even "=" may begin a name
    while (i < length && !isSpace(code(i)) && code(i) !== SLASH && code(i) !== GREATER && code(i) !== EQUALS) i++;
    const key = html.slice(from, i).toLowerCase();
    while (i < length && isSpace(code(i))) i++;
    let value = '';
    if (code(i) === EQUALS) {
      do i++; while (i < length && isSpace(code(i)));
      const start = i, quoted = code(i) === DOUBLE || code(i) === SINGLE;
      if (quoted) {
        const end = html.indexOf(html[i], i + 1);
        if (end < 0) return null;
        value = html.slice(start + 1, end);
        i = end + 1;
      } else {
        while (i < length && !isSpace(code(i)) && code(i) !== GREATER) i++;
        value = html.slice(start, i);
      }
    }
    if (!attributes.has(key)) attributes.set(key, value);
  }
}

/** One line of ordinary text: no control characters, nothing that turns the direction of writing around, not longer than `limit`. */
export function clean(text, limit) {
  const line = text.slice(0, 20_000).toWellFormed().replace(/[\u0000-\u001f\u007f-\u009f\s]+/g, ' ').replace(/[\u00ad\u200b\u2060\ufeff\u202a-\u202e\u2066-\u2069]/g, '').replace(/ {2,}/g, ' ').trim();
  const signs = [...line];
  return signs.length > limit ? `${signs.slice(0, limit - 1).join('').trimEnd()}…` : line;
}

function readIcon(get) {
  const rel = (get('rel') || '').toLowerCase().split(/\s+/), href = get('href')?.trim();
  const touch = rel.includes('apple-touch-icon') || rel.includes('apple-touch-icon-precomposed');
  if (!href || !(touch || rel.includes('icon'))) return null;
  const type = (get('type') || '').toLowerCase(), end = href.split(/[?#]/)[0].toLowerCase();
  // The city draws photographs and PNGs on its signs; it does not open drawings (SVG) or the old .ico format.
  const drawable = type ? /^image\/(png|jpe?g|gif|webp|avif)$/.test(type) : !/\.(svgz?|ico|cur)$/.test(end);
  const sizes = [...(get('sizes') || '').matchAll(/(\d{1,5})x\d{1,5}/gi)].map((m) => Number(m[1]));
  return { href, size: sizes.length ? Math.max(...sizes) : touch ? 180 : 32, drawable: drawable && !href.startsWith('data:') };
}

/** The best icon for a sign as a complete address: large enough to look good, not a poster. */
export function pickIcon({ icons, base }, pageUrl) {
  const score = ({ size }) => (size <= 512 ? size : 512 - Math.min(400, size / 16));
  const best = icons.filter((icon) => icon.drawable).sort((a, b) => score(b) - score(a))[0];
  if (!best) return null;
  try { return new URL(best.href, base ? new URL(base, pageUrl) : pageUrl).href; } catch { return null; }
}

const NAMED = new Map(Object.entries({
  black: '#000000', silver: '#c0c0c0', gray: '#808080', grey: '#808080', white: '#ffffff', maroon: '#800000', red: '#ff0000', purple: '#800080', fuchsia: '#ff00ff', magenta: '#ff00ff', green: '#008000', lime: '#00ff00',
  olive: '#808000', yellow: '#ffff00', navy: '#000080', blue: '#0000ff', teal: '#008080', aqua: '#00ffff', cyan: '#00ffff', orange: '#ffa500', pink: '#ffc0cb', tomato: '#ff6347', crimson: '#dc143c', rebeccapurple: '#663399', whitesmoke: '#f5f5f5',
}));
const hex = (...rgb) => `#${rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;

/** A CSS colour as #rrggbb, or null when it is none, is see-through or is written in a way this city does not read. */
export function readColour(input) {
  const text = String(input || '').trim().toLowerCase().slice(0, 100);
  if (NAMED.has(text)) return NAMED.get(text);
  const short = text.match(/^#([\da-f])([\da-f])([\da-f])([\da-f])?$/), long = text.match(/^#([\da-f]{6})([\da-f]{2})?$/);
  if (short) return short[4] === '0' ? null : `#${short.slice(1, 4).map((c) => c + c).join('')}`;
  if (long) return long[2] === '00' ? null : `#${long[1]}`;
  const call = text.match(/^(rgb|hsl)a?\(([^()]*)\)$/);
  if (!call) return null;
  const values = call[2].split(/[\s,/]+/).filter(Boolean);
  if (values.length < 3 || values.length > 4 || !values.every((v) => /^[+-]?(\d+\.?\d*|\.\d+)(%|deg)?$/.test(v)) || (values[3] && parseFloat(values[3]) === 0)) return null;
  const [a, b, c] = values.map(parseFloat);
  if (call[1] === 'rgb') return hex(...values.slice(0, 3).map((v) => (v.endsWith('%') ? (parseFloat(v) * 255) / 100 : parseFloat(v))));
  const s = Math.min(100, Math.max(0, b)) / 100, l = Math.min(100, Math.max(0, c)) / 100;
  const channel = (n) => { const k = (((n + a / 30) % 12) + 12) % 12; return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
  return hex(channel(0), channel(8), channel(4));
}
