// What stands in chalk on the boards before open pages. All slates lie side by side on one canvas.
import { random } from '../../geometry/random.js';

export const SLATES = 5; // as many pages stay open (LEFT_OPEN in web/pages.js)
const WIDE = 420, HIGH = 640, EDGE = 26, MOST = 72; // pixels, pixels, pixels, letters
const CHALK = '#f3f0e6', FACE = 'Chalkduster, "Chalkboard SE", "Comic Sans MS", cursive';

export function slateSheet() { return Object.assign(document.createElement('canvas'), { width: WIDE * SLATES, height: HIGH }); }

/** Words in rows no wider than `width`, or null when one of them alone is wider. */
function rowsOf(g, words, width) {
  const rows = [''];
  for (const word of words) {
    if (g.measureText(word).width > width) return null;
    const longer = `${rows.at(-1)} ${word}`.trim();
    if (g.measureText(longer).width > width) rows.push(word); else rows[rows.length - 1] = longer;
  }
  return rows;
}

/** Writes a title on slate number `n`, as large as it fits. */
export function writeSlate(map, n, title) {
  const g = map.image.getContext('2d'), r = random(`slate ${title}`), tidy = title.replace(/\s+/g, ' ').trim(), text = tidy.length > MOST ? `${tidy.slice(0, MOST).replace(/\s\S*$/, '')}…` : tidy;
  g.save();
  g.translate(n * WIDE, 0);
  g.beginPath(); g.rect(0, 0, WIDE, HIGH); g.clip();
  g.fillStyle = '#1b1f1d'; g.fillRect(0, 0, WIDE, HIGH);
  for (let i = 0; i < 26; i++) { // what stood there yesterday, half wiped off
    g.fillStyle = `rgba(232,234,226,${r.range(0.015, 0.05)})`;
    g.beginPath(); g.ellipse(r.range(0, WIDE), r.range(0, HIGH), r.range(40, 150), r.range(8, 30), r.range(-0.5, 0.2), 0, 7); g.fill();
  }
  g.fillStyle = CHALK; g.strokeStyle = CHALK; g.textAlign = 'center'; g.lineCap = 'round'; g.lineWidth = 5;
  g.font = `34px ${FACE}`; g.fillText('still open:', WIDE / 2, 66);
  g.beginPath(); g.moveTo(WIDE * 0.2, 92); g.quadraticCurveTo(WIDE * 0.5, 84, WIDE * 0.81, 95); g.stroke();
  let size = 92, rows = null;
  while (size > 20 && (!rows || rows.length * size * 1.16 > HIGH - 190)) { size *= 0.94; g.font = `${size}px ${FACE}`; rows = rowsOf(g, text.split(' '), WIDE - 2 * EDGE); }
  const top = 92 + (HIGH - 92 - (rows?.length || 1) * size * 1.16) / 2;
  (rows || [text]).forEach((row, i) => g.fillText(row, WIDE / 2, top + size * (0.86 + i * 1.16), WIDE - 2 * EDGE));
  g.fillStyle = 'rgba(27,31,29,.5)';
  for (let i = 0; i < 900; i++) g.fillRect(r.range(0, WIDE), r.range(0, HIGH), 3, 1.5); // chalk skips over the grain
  g.restore();
  map.needsUpdate = true;
}
