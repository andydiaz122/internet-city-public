// The board above the finish: the goal in large letters, as on a race. It says the file's word for the goal, never what was typed.
const EMPTY = 'THE REHEARSAL', PAPER = '#f4f1e8', INK = '#141414';

/** The words in one or two lines, whichever may be larger. @returns {string[]} */
export function linesOf(text) {
  const words = text.toUpperCase().split(/\s+/).filter(Boolean);
  if (words.length < 2 || text.length <= 16) return [words.join(' ')];
  const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
  return cuts.reduce((best, cut) => (Math.max(...cut.map((l) => l.length)) < Math.max(...best.map((l) => l.length)) ? cut : best));
}

/** @param {{word:()=>string|null, address:string}} o  @returns content for a pane, with changed() for a new word */
export function createSign({ word, address }) {
  let version = 0;
  function picture(width, height) {
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(width), height: Math.round(height) }), g = canvas.getContext('2d'), lines = linesOf(word() ?? EMPTY), tall = canvas.height * 0.78 / lines.length;
    g.fillStyle = PAPER; g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
    const font = (px) => `700 ${px}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
    g.font = font(100);
    const widest = Math.max(...lines.map((l) => g.measureText(l).width)), px = Math.min(tall * 1.16, 100 * canvas.width * 0.92 / widest);
    g.font = font(px);
    lines.forEach((l, i) => g.fillText(l, canvas.width / 2, canvas.height / 2 + (i - (lines.length - 1) / 2) * Math.min(tall, px * 1.05) + px * 0.04));
    return canvas;
  }
  return { content: { via: 'live', years: false, waits: true, title: 'The finish', url: address, address, version: () => version, picture: async (w, h) => picture(w, h), element: () => picture(1440, 304) }, changed() { version++; } };
}
