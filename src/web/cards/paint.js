// Draws a laid-out sheet on a canvas, for whoever sees it from further away.
// Everything is drawn in real pixels, not through a scaled context: emoji have other widths in small type, and lines sit on whole
// pixels, here as in the element.
import { fromLeft } from './order.js';
import { LINK, PAPER, UNDER, emojiType, fontOf, partsOf } from './type.js';

export const EDGE = 'rgba(0,0,0,.2)'; // keeps a white picture from melting into the paper

/** @param {Map<string, HTMLImageElement|null>} pictures  @param {number} scale pixels for one unit of the sheet */
export function paintCanvas(context, layout, { pictures, scale }) {
  const { canvas } = context;
  context.fillStyle = PAPER;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.textBaseline = 'alphabetic';
  context.textAlign = 'left';
  context.textRendering = 'geometricPrecision';
  context.fontKerning = 'normal';
  context.imageSmoothingQuality = 'high';
  context.lineJoin = 'round';
  for (const item of layout.items) {
    if (item.kind === 'text') text(context, item, scale);
    else if (item.kind === 'rule') { context.fillStyle = item.colour; context.fillRect(...boxOf(item, scale)); }
    else picture(context, item, pictures.get(item.url), scale);
  }
}

/** A box as a browser puts it on whole pixels: never thinner than one. */
function boxOf({ x, y, w, h }, scale) {
  const [left, top] = [Math.round(x * scale), Math.round(y * scale)];
  return [left, top, Math.max(1, Math.round((x + w) * scale) - left), Math.max(1, Math.round((y + h) * scale) - top)];
}

function text(context, item, scale) {
  const size = item.size * scale, tracking = item.tracking * scale, small = emojiType(size);
  const setIn = ({ emoji, rtl }, spaced) => {
    context.font = fontOf(item.style, emoji ? small.size : size);
    context.letterSpacing = `${tracking + (emoji && spaced ? small.beside : 0)}px`;
    context.direction = rtl ? 'rtl' : 'ltr';
  };
  for (const line of item.lines) {
    const y = Math.round(line.y * scale); // letters stand on whole pixels, and the element rounds in the same place
    if (y - size > context.canvas.height) break; // the rest lies below the picture
    const blocks = fromLeft(line, (words) => partsOf(words, item.style)).map(({ url, parts }) => {
      const wide = parts.map((part) => { setIn(part, !line.rtl); return { ...part, width: context.measureText(part.text).width }; });
      return { url, parts: wide, width: sum(wide) };
    });
    let x = line.rtl ? (line.x + line.width) * scale - sum(blocks) : line.x * scale;
    for (const { url, parts, width } of blocks) {
      const each = (draw) => parts.reduce((left, part) => { setIn(part, !line.rtl); draw(part, left); return left + part.width; }, x);
      if (url) {
        underline(context, { x, y, width, size });
        each(({ text: words, emoji }, left) => { if (!emoji) context.strokeText(words, left, y); }); // the line makes way for the tails of the letters
      }
      context.fillStyle = url ? LINK : item.colour;
      x = each(({ text: words }, left) => context.fillText(words, left, y)); // whatever the direction, `left` is where it begins on the canvas
    }
  }
}
const sum = (list) => list.reduce((all, { width }) => all + width, 0);

/** The line under a link, as browsers draw it: whole pixels, at a whole distance. Then letters are drawn in white, a little fatter. */
function underline(context, { x, y, width, size }) {
  context.fillStyle = LINK;
  context.fillRect(x, y + Math.round(size * UNDER.offset), width, Math.max(1, Math.round(size * UNDER.thick)));
  context.strokeStyle = PAPER;
  context.lineWidth = Math.max(2, size * 0.13);
}

function picture(context, item, image, scale) {
  if (!image) return;
  const { naturalWidth: wide, naturalHeight: high } = image, [x, y, w, h] = boxOf(item, scale);
  if (item.face) { // portraits are square everywhere; one that is not loses its edges
    const side = Math.min(wide, high);
    context.drawImage(image, (wide - side) / 2, (high - side) / 2, side, side, x, y, w, h);
  } else context.drawImage(image, x, y, w, h);
  const line = Math.max(1, Math.floor(scale));
  context.strokeStyle = EDGE;
  context.lineWidth = line;
  context.strokeRect(x + line / 2, y + line / 2, w - line, h - line);
}
