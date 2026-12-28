// The year of a post, printed large where the post leaves most of its sheet blank. X's own frame above it stays as it is.
// Its place is worked out once and used twice, on the still picture and over the running page, so that nothing moves when one
// becomes the other.

const FACE = '"Times New Roman", Times, serif';
const MARGIN = 28; // px left, right and below, as on the city's own cards, and at least as much to the post above
const DIGIT = 0.5, TALL = 0.676; // how wide and how tall the digits of Times are, in their size
const LEAST = 64; // px: a smaller year would be one more line of small print

/** @param {{width:number, height:number, used?:number, year:number}} sheet  in px of the page; used: how much of it the post takes, from the top
 *  @returns {{text:string, width:number, height:number, x:number, y:number, size:number}|null} y: the line the digits stand on. null: no room */
export function layYear({ width, height, used, year }) {
  const text = String(year), room = height - MARGIN - (used + MARGIN);
  const size = Math.min((width - 2 * MARGIN) / (text.length * DIGIT), room / TALL);
  return size >= LEAST ? { text, width, height, x: MARGIN, y: height - MARGIN, size } : null;
}

/** The picture of a page with the year on it. */
export function printYear(picture, { text, width, x, y, size }) {
  const canvas = new OffscreenCanvas(picture.width, picture.height), g = canvas.getContext('2d'), dense = picture.width / width;
  g.drawImage(picture, 0, 0);
  g.scale(dense, dense);
  g.font = `${size}px ${FACE}`;
  g.fillText(text, x, y);
  return canvas;
}

/** The same year as a sheet to lay over the running page. The mouse goes through it. */
export function yearSheet({ text, width, height, x, y, size }) {
  const make = (name, attributes) => { const e = document.createElementNS('http://www.w3.org/2000/svg', name); for (const [key, value] of Object.entries(attributes)) e.setAttribute(key, value); return e; };
  const sheet = make('svg', { viewBox: `0 0 ${width} ${height}`, preserveAspectRatio: 'xMidYMax meet', 'aria-hidden': 'true' }), digits = make('text', { x, y, 'font-size': size });
  sheet.style.cssText = `position:absolute;inset:0;width:100%;height:100%;pointer-events:none;font-family:${FACE}`;
  digits.textContent = text;
  sheet.append(digits);
  return sheet;
}
