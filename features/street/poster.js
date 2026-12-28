// One item as a printed bill: Times on white, black, at most one picture, and that in black as well, so nobody shouts louder than the
// others. How often something was liked is never on it. Everything is drawn on a canvas, so words from outside are only ever words.
import { weathered } from '../../src/world/furniture/lettering.js';
import { authorOf, dateOf, hostOf, isFilm } from './item.js';

export const SIZE = { column: [768, 1152], stall: [1152, 768] };
const SERIF = '"Times New Roman", Times, serif', PAPER = '#f6f3e9', INK = '#111', LINK = '#0000ee', SMALL = 32, BODY = 42, EDGE = 54;

/** Words in rows of a certain width. A word that is longer than a row is cut into pieces; what does not fit ends with an ellipsis. */
export function rowsOf(g, text, width, most = Infinity) {
  const rows = [], wide = (words) => g.measureText(words).width;
  let row = '';
  for (let word of String(text || '').split(/\s+/).filter(Boolean)) {
    while (wide(word) > width && word.length > 1) {
      let n = Math.max(1, Math.min(word.length - 1, Math.floor((word.length * width) / wide(word))));
      while (n > 1 && wide(word.slice(0, n)) > width) n--;
      if (row) rows.push(row);
      row = ''; rows.push(word.slice(0, n)); word = word.slice(n);
      if (rows.length > most) break;
    }
    const longer = row ? `${row} ${word}` : word;
    if (row && wide(longer) > width) { rows.push(row); row = word; } else row = longer;
    if (rows.length > most) break;
  }
  if (row) rows.push(row);
  if (rows.length <= most) return rows;
  const kept = rows.slice(0, most);
  let last = kept.at(-1) ?? '';
  while (last && wide(`${last}\u2026`) > width) last = last.slice(0, -1);
  if (most > 0) kept[most - 1] = `${last.replace(/[\s,.;:]+$/, '')}\u2026`;
  return kept;
}

/** Sets text as large as it fits into a box, from the top or in the middle of it. @returns the y below its last row */
export function setText(g, text, { x, y, width, height, most = 120, least = BODY, weight = '', leading = 1.06, align = 'left', style = '', middle = false }) {
  const font = (size) => { g.font = `${style} ${weight} ${size}px ${SERIF}`.trim(); };
  const whole = (room) => String(text || '').split(/\s+/).every((word) => g.measureText(word).width <= room);
  let size = most, rows = [];
  for (; ; size = Math.max(least, Math.round(size * 0.92))) {
    font(size);
    rows = rowsOf(g, text, width);
    if ((rows.length * size * leading <= height && whole(width)) || size === least) break; // rather smaller letters than a word in pieces
  }
  const all = rows.length;
  rows = rowsOf(g, text, width, Math.max(1, Math.floor(height / (size * leading))));
  // A title breaks into rows of about the same length, so that no short word stands alone in the last one.
  if (size > 50 && rows.length === all) for (let room = width * 0.95; room > width / 2 && whole(room); room -= width * 0.05) { const even = rowsOf(g, text, room); if (even.length > all) break; rows = even; }
  if (middle) y += Math.max(0, (height - rows.length * size * leading) / 2);
  g.textAlign = align; g.textBaseline = 'alphabetic';
  rows.forEach((row, i) => g.fillText(row, align === 'center' ? x + width / 2 : x, y + size * 0.86 + i * size * leading));
  return y + rows.length * size * leading;
}

const rule = (g, x, y, w, thick = 3) => g.fillRect(x, y, w, thick);
function small(g, text, x, y, width, { align = 'left', size = SMALL } = {}) { g.font = `${size}px ${SERIF}`; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillText(rowsOf(g, text, width, 1)[0] || '', x, y); }
/** What it is on the left, when it is from on the right, and a line below. */
function head(g, item, x, y, w) {
  small(g, item.what || 'A page', x, y + SMALL, w * 0.6);
  const date = dateOf(item.at);
  small(g, g.measureText(date).width > w * 0.4 ? date.replace(/([A-Z][a-z]{2})[a-z]+/, '$1') : date, x + w, y + SMALL, w * 0.42, { align: 'right' });
  rule(g, x, y + SMALL + 16, w);
  return y + SMALL + 19;
}
/** Whose it is and where E leads. Blue belongs to what can be entered; on black paper it could not be read. */
function foot(g, item, x, bottom, w, { ink = INK, link = LINK, align = 'left' } = {}) {
  const at = align === 'center' ? x + w / 2 : x, author = authorOf(item), host = hostOf(item.url);
  g.fillStyle = ink; rule(g, x, bottom - 124, w);
  if (author) small(g, author, at, bottom - 66, w, { size: 42, align });
  g.fillStyle = link; small(g, host, at, bottom - 12, w, { size: 38, align });
  const wide = Math.min(w, g.measureText(host).width), left = align === 'center' ? at - wide / 2 : at;
  if (host) rule(g, left, bottom - 4, wide, 3);
  g.fillStyle = ink;
  return bottom - 124;
}
/** Cut to fill its box, and printed in black. */
function print(g, picture, x, y, w, h) {
  const k = Math.max(w / picture.width, h / picture.height), sw = w / k, sh = h / k;
  g.save();
  g.filter = 'grayscale(1) contrast(1.1)';
  g.drawImage(picture, (picture.width - sw) / 2, (picture.height - sh) * 0.4, sw, sh, x, y, w, h);
  g.restore();
}
const paper = (g, w, h, colour) => { g.fillStyle = colour; g.fillRect(0, 0, w, h); };

/** Every layout: (g, width, height, item, picture). `takes`: whether this item suits it. */
export const LAYOUTS = {
  /** A picture above its title. */
  picture: { takes: (item, picture) => Boolean(picture) && item.kind !== 'video', draw(g, w, h, item, picture) {
    paper(g, w, h, PAPER); g.fillStyle = INK;
    const wide = w - 2 * EDGE, top = head(g, item, EDGE, EDGE, wide) + 22, tall = Math.round(h * 0.42);
    print(g, picture, EDGE, top, wide, tall);
    const low = foot(g, item, EDGE, h - EDGE, wide), y = setText(g, item.title, { x: EDGE, y: top + tall + 22, width: wide, height: (low - top - tall - 40) * (item.text ? 0.66 : 1), most: 92, weight: 'bold' });
    if (item.text && low - y > 110) setText(g, item.text, { x: EDGE, y: y + 14, width: wide, height: low - y - 34, most: BODY, least: BODY, leading: 1.14 });
  } },
  /** The title from the top, as in a book. */
  plain: { takes: () => true, draw(g, w, h, item) {
    paper(g, w, h, PAPER); g.fillStyle = INK;
    const wide = w - 2 * EDGE, top = head(g, item, EDGE, EDGE, wide) + 26, low = foot(g, item, EDGE, h - EDGE, wide);
    const y = setText(g, item.title, { x: EDGE, y: top, width: wide, height: (low - top) * (item.text ? 0.56 : 0.94), most: item.text ? 136 : 190, least: 54, weight: 'bold' });
    if (item.text && low - y > 110) setText(g, item.text, { x: EDGE, y: y + 24, width: wide, height: low - y - 50, most: 50, least: BODY, leading: 1.16 });
  } },
  /** A playbill: every row of the title as wide as the sheet, in a double frame. */
  bill: { takes: (item) => String(item.title || '').length <= 64 && String(item.title || '').split(/\s+/).every((word) => word.length < 15), draw(g, w, h, item) {
    paper(g, w, h, PAPER); g.strokeStyle = g.fillStyle = INK;
    g.lineWidth = 9; g.strokeRect(30, 30, w - 60, h - 60); g.lineWidth = 2.5; g.strokeRect(45, 45, w - 90, h - 90);
    const x = 84, wide = w - 2 * x, low = foot(g, item, x, h - 92, wide, { align: 'center' });
    small(g, item.what || 'A page', w / 2, 122, wide, { align: 'center', size: 36 }); rule(g, w / 2 - 60, 146, 120);
    const words = String(item.title || '').split(/\s+/).filter(Boolean), n = Math.min(5, Math.max(1, Math.round(words.join(' ').length / 11))), long = words.join(' ').length / n, rows = [];
    for (const word of words) { if (rows.length && (rows.at(-1).length + word.length / 2 < long || rows.length === n)) rows[rows.length - 1] += ` ${word}`; else rows.push(word); }
    if (rows.length > 1 && rows.at(-1).length < long / 2) rows.push(rows.splice(-2).join(' ')); // two letters as wide as the sheet would be the loudest thing in the street
    const space = low - 176 - (item.text ? 190 : 20), sizes = rows.map((row) => { g.font = `bold 100px ${SERIF}`; return Math.min(250, (100 * wide) / Math.max(1, g.measureText(row).width)); }), tall = sizes.reduce((a, b) => a + b * 0.98, 0), k = Math.min(1, space / tall);
    let y = 170 + (space - tall * k) / 2;
    rows.forEach((row, i) => { const size = sizes[i] * k; g.font = `bold ${size}px ${SERIF}`; g.textAlign = 'center'; g.fillText(row, w / 2, y + size * 0.82, wide); y += size * 0.98; });
    if (item.text) setText(g, item.text, { x, y: low - 178, width: wide, height: 160, most: BODY, least: BODY, leading: 1.14, align: 'center', style: 'italic' });
  } },
  /** White on black. */
  black: { takes: (item) => String(item.title || '').length <= 150, draw(g, w, h, item) {
    paper(g, w, h, '#141311'); g.fillStyle = PAPER;
    const wide = w - 2 * EDGE, top = head(g, item, EDGE, EDGE, wide) + 40, low = foot(g, item, EDGE, h - EDGE, wide, { ink: PAPER, link: PAPER });
    const y = setText(g, item.title, { x: EDGE, y: top, width: wide, height: (low - top) * (item.text ? 0.66 : 0.92), most: item.text ? 150 : 200, least: 54, leading: 1.0 });
    if (item.text && low - y > 110) setText(g, item.text, { x: EDGE, y: low - Math.min(220, low - y - 20), width: wide, height: Math.min(200, low - y - 30), most: BODY, least: BODY, leading: 1.14 });
  } },
  /** Words that need no title: what somebody wrote, with a large first letter. */
  words: { takes: (item) => item.kind === 'post' && String(item.title || '').length > 90, draw(g, w, h, item) {
    paper(g, w, h, PAPER); g.fillStyle = INK;
    const wide = w - 2 * EDGE, top = head(g, item, EDGE, EDGE, wide) + 20, low = foot(g, item, EDGE, h - EDGE, wide), text = String(item.title).trim(), first = [...text][0], big = 250;
    g.font = `bold ${big}px ${SERIF}`; g.textAlign = 'left'; g.fillText(first, EDGE - 6, top + big * 0.76);
    const aside = Math.min(wide * 0.5, g.measureText(first).width + 18), rest = text.slice(first.length), size = text.length > 260 ? 46 : 58;
    g.font = `${size}px ${SERIF}`;
    const beside = rowsOf(g, rest, wide - aside).slice(0, Math.floor((big * 0.86) / (size * 1.1))), left = rest.trim().split(/\s+/).slice(beside.join(' ').split(' ').length).join(' ');
    beside.forEach((row, i) => g.fillText(row, EDGE + aside, top + 14 + size * 0.86 + i * size * 1.1));
    setText(g, left, { x: EDGE, y: top + 14 + beside.length * size * 1.1, width: wide, height: low - top - 40 - beside.length * size * 1.1, most: size, least: BODY, leading: 1.1 });
  } },
  /** A film: its picture between black bars, or a title card where the shelf gives none, and where it plays. */
  film: { takes: (item) => item.kind === 'video', draw(g, w, h, item, picture) {
    paper(g, w, h, '#0c0c0b'); g.fillStyle = PAPER;
    const wide = w - 2 * EDGE, tall = picture ? Math.round((w * 9) / 16) : 0, top = 118;
    small(g, item.what || 'A film', EDGE, 80, wide * 0.6); small(g, dateOf(item.at), w - EDGE, 80, wide * 0.42, { align: 'right' });
    if (picture) print(g, picture, 0, top, w, tall); else rule(g, EDGE, top - 19, wide);
    const low = foot(g, item, EDGE, h - EDGE, wide, { ink: PAPER, link: PAPER });
    if (isFilm(item.url)) small(g, 'It plays in The Picture House.', EDGE, low - 26, wide, { size: 38 });
    setText(g, item.title, { x: EDGE, y: top + tall + 26, width: wide, height: low - top - tall - 110, least: 48, ...(picture ? { most: 104, weight: 'bold' } : { most: 170, style: 'italic', align: 'center', middle: true }) });
  } },
  /** On a market stall: a wide sheet, the picture on the left, what it is on the right. */
  offer: { wide: true, takes: () => true, draw(g, w, h, item, picture) {
    paper(g, w, h, PAPER); g.fillStyle = INK;
    const left = picture ? Math.round(w * 0.42) : 0, x = EDGE + (left ? left - EDGE + 40 : 0), wide = w - EDGE - x;
    if (picture) print(g, picture, 0, 0, left, h);
    const top = head(g, item, x, EDGE - 6, wide) + 20, low = foot(g, item, x, h - EDGE + 6, wide);
    const y = setText(g, item.title, { x, y: top, width: wide, height: (low - top) * (item.text ? 0.52 : 0.94), most: picture ? 92 : item.text ? 124 : 210, least: 48, weight: 'bold', middle: !item.text });
    if (item.text && low - y > 70) setText(g, item.text, { x, y: y + 14, width: wide, height: low - y - 32, most: BODY, least: BODY, leading: 1.12 });
  } },
  /** What the city itself has to say, between all the others. */
  notice: { takes: (item) => Boolean(item.notice), draw(g, w, h, item) {
    paper(g, w, h, '#fffefa'); g.fillStyle = INK;
    rule(g, EDGE, EDGE, w - 2 * EDGE, 9); rule(g, EDGE, EDGE + 16, w - 2 * EDGE, 2.5);
    const wide = w - 2 * EDGE, top = EDGE + 58, low = h - EDGE - 150;
    small(g, item.what, EDGE, top, wide);
    const y = setText(g, item.title, { x: EDGE, y: top + 34, width: wide, height: (low - top) * 0.6, most: 104, least: 60, weight: 'bold' });
    setText(g, item.text, { x: EDGE, y: y + 30, width: wide, height: low - y - 40, most: 46, least: BODY, leading: 1.18 });
    rule(g, EDGE, low, wide); g.fillStyle = LINK;
    small(g, item.link, EDGE, low + 78, wide, { size: 50 }); rule(g, EDGE, low + 90, Math.min(wide, g.measureText(item.link).width), 3);
    g.fillStyle = INK; small(g, item.url, EDGE, low + 140, wide, { size: 34 });
  } },
};

/** A layout for this item that none of its neighbours has. Which one it is depends only on the item, so a poster looks the same all day. */
export function layoutFor(item, picture, { stall = false, taken = [] } = {}) {
  if (item.notice) return 'notice';
  if (stall) return 'offer';
  const all = Object.keys(LAYOUTS).filter((name) => !LAYOUTS[name].wide && LAYOUTS[name].takes(item, picture)), first = ['film', 'picture', 'words'].find((name) => all.includes(name) && !taken.includes(name));
  if (first) return first;
  const free = all.filter((name) => !taken.includes(name)), from = free.length ? free : all;
  return from[[...String(item.id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % from.length];
}

/** Prints one bill. @param rng numbers from 0 to 1 for the stains */
export function drawPoster(g, [w, h], item, { layout = 'plain', picture = null, rng = Math.random } = {}) {
  g.save();
  g.clearRect(0, 0, w, h);
  LAYOUTS[layout].draw(g, w, h, item, picture);
  const cm = Math.min(w, h) / 108;
  g.scale(cm, cm);
  weathered(g, w / cm, h / cm, rng, { folds: true, strength: 0.75 });
  g.restore();
}
