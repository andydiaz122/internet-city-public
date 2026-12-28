// How the city writes on its own furniture. One municipal face, a few enamel plates, and paper that is stuck on.
import { fitText } from '../../materials/signs.js';

export const CITY = '"Gill Sans", "Gill Sans MT", Optima, sans-serif';
export const CREAM = '#efe6cf', INK = '#1d1b18', BOTTLE = '#1f3a30';

/** Letters painted straight onto a body have thin strokes that are cut to pieces from afar (signs are alpha tested);
 *  a rim in the body's own colour holds them together. */
function write(g, text, x, y, size, rim) {
  if (rim) { g.strokeStyle = rim; g.lineWidth = Math.min(1.6, size * 0.42); g.lineJoin = 'round'; g.strokeText(text, x, y); }
  g.fillText(text, x, y);
}

export function line(g, text, x, y, size, { font = CITY, weight = '', colour = INK, spacing = 0, align = 'center', rim = null } = {}) {
  g.font = `${weight} ${size}px ${font}`.trim();
  g.letterSpacing = `${(spacing * size).toFixed(2)}px`;
  g.fillStyle = colour; g.textAlign = align;
  write(g, text, x, y, size, rim);
  g.letterSpacing = '0px';
}

/** Text as large as it fits into w x h, centred on x, y. */
export function fitted(g, text, x, y, w, h, { font = CITY, weight = '600', colour = INK, spacing = 0, rim = null } = {}) {
  const size = fitText(g, text, `${weight} {}px ${font}`, w, h, spacing);
  g.fillStyle = colour; g.textAlign = 'center';
  write(g, text, x, y, size, rim);
  g.letterSpacing = '0px';
  return size;
}

/** Words flowing into a column; returns the y below the last line. */
export function paragraph(g, text, x, y, width, size, { leading = 1.28, font = CITY, weight = '', colour = INK, align = 'left', rim = null } = {}) {
  g.font = `${weight} ${size}px ${font}`.trim();
  g.fillStyle = colour; g.textAlign = align;
  const at = align === 'center' ? x + width / 2 : x;
  let row = '';
  for (const word of text.split(' ')) {
    const longer = row ? `${row} ${word}` : word;
    if (g.measureText(longer).width > width && row) { write(g, row, at, y, size, rim); y += size * leading; row = word; } else row = longer;
  }
  if (row) { write(g, row, at, y, size, rim); y += size * leading; }
  return y;
}

export function roundPath(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

/** Vitreous enamel: a coloured field with a thin line inside its edge, and the chips that forty winters leave. */
export function enamel(g, w, h, { field = BOTTLE, edge = CREAM, radius = 1.4, border = 0.35, gap = 0.9, chips = null } = {}) {
  g.fillStyle = field; roundPath(g, 0, 0, w, h, radius); g.fill();
  const shine = g.createLinearGradient(0, 0, 0, h);
  shine.addColorStop(0, 'rgba(255,255,255,.09)'); shine.addColorStop(0.5, 'rgba(255,255,255,0)'); shine.addColorStop(1, 'rgba(0,0,0,.14)');
  g.fillStyle = shine; roundPath(g, 0, 0, w, h, radius); g.fill();
  g.strokeStyle = edge; g.lineWidth = border; roundPath(g, gap, gap, w - 2 * gap, h - 2 * gap, Math.max(0.2, radius - gap * 0.6)); g.stroke();
  if (!chips) return;
  for (let i = 0; i < 5; i++) {
    const side = chips(), along = chips();
    const x = side < 0.5 ? along * w : side < 0.75 ? 0 : w, y = side < 0.25 ? 0 : side < 0.5 ? h : along * h, r = 0.3 + chips() * 0.7;
    g.fillStyle = '#2b1a12'; g.beginPath(); g.ellipse(x, y, r * 1.25, r, chips() * 3, 0, 7); g.fill();
    g.fillStyle = '#6b3a1f'; g.beginPath(); g.ellipse(x, y, r * 0.7, r * 0.6, 0, 0, 7); g.fill();
  }
}

/** Stains, folds and fading on paper that has been outside for a while. */
export function weathered(g, w, h, rng, { folds = false, strength = 1 } = {}) {
  for (let i = 0; i < 9; i++) {
    const x = rng() * w, y = rng() * h, r = (0.06 + rng() * 0.22) * Math.max(w, h);
    const blot = g.createRadialGradient(x, y, 0, x, y, r);
    blot.addColorStop(0, `rgba(96,70,38,${(0.07 * strength).toFixed(3)})`); blot.addColorStop(1, 'rgba(96,70,38,0)');
    g.fillStyle = blot; g.fillRect(0, 0, w, h);
  }
  const damp = g.createLinearGradient(0, h * 0.8, 0, h);
  damp.addColorStop(0, 'rgba(70,52,30,0)'); damp.addColorStop(1, `rgba(70,52,30,${0.22 * strength})`);
  g.fillStyle = damp; g.fillRect(0, h * 0.8, w, h * 0.2);
  if (!folds) return;
  for (const f of [1 / 3, 2 / 3]) { g.fillStyle = 'rgba(60,44,26,.13)'; g.fillRect(0, h * f, w, 0.18); g.fillRect(w * 0.5, 0, 0.18, h); }
}
