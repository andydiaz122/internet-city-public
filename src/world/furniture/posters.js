// Paper pasted on a hoarding: bills for things that happen in this city. Torn edges are cut out of the sheet itself.
import { random } from '../../geometry/random.js';
import { INK, fitted, line, paragraph, weathered } from './lettering.js';

const SERIF = 'Rockwell, "American Typewriter", serif', BOLD = 'Futura, "Century Gothic", sans-serif', TALL = 'Impact, "DIN Condensed", sans-serif',
  TYPE = '"American Typewriter", Courier, serif', MONO = 'Menlo, monospace';
const W = 62, H = 88;
const fill = (g, colour) => { g.fillStyle = colour; g.fillRect(0, 0, W, H); };
const disc = (g, x, y, r, colour) => { g.fillStyle = colour; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };

const BILLS = {
  band(g) {
    fill(g, '#e3d6b4'); disc(g, W / 2, 35, 25, '#b23a22');
    fitted(g, 'THE NULL', W / 2, 29, 54, 15, { font: TALL, weight: '400', colour: INK });
    fitted(g, 'POINTERS', W / 2, 44, 54, 17, { font: TALL, weight: '400', colour: INK });
    line(g, 'live at the Memory Hole', W / 2, 69, 4.6, { font: BOLD, weight: '500' });
    line(g, 'one night only, then never freed', W / 2, 76, 3.2, { font: BOLD });
  },
  cookies(g) {
    fill(g, '#c8922d'); disc(g, W / 2, 41, 22, '#7a4a20'); disc(g, W / 2 + 15, 24, 7, '#c8922d'); disc(g, W / 2 + 21, 31, 4.5, '#c8922d');
    for (const [x, y] of [[-10, -6], [3, -12], [9, 4], [-4, 7], [-13, 9], [4, 15], [-2, -2]]) disc(g, W / 2 + x, 41 + y, 2.3, '#2d190c');
    fitted(g, 'COOKIE SALE', W / 2, 10, 55, 13, { font: TALL, weight: '400', colour: '#2d190c' });
    fitted(g, 'accept all', W / 2, 74, 48, 13, { font: SERIF, weight: '700', colour: '#f1e4c3' });
  },
  tabs(g) {
    fill(g, '#24414a');
    line(g, 'VOTE', W / 2, 17, 14, { font: BOLD, weight: '700', colour: '#e8dcc0', spacing: 0.1 });
    fitted(g, 'TABS', W / 2, 42, 54, 30, { font: BOLD, weight: '700', colour: '#e8dcc0' });
    g.fillStyle = '#c8922d';
    g.fillRect(6, 60, 50, 1.2);
    line(g, 'one keystroke', W / 2, 68, 5, { font: BOLD, colour: '#e8dcc0' });
    line(g, 'for everybody', W / 2, 75, 5, { font: BOLD, colour: '#e8dcc0' });
  },
  spaces(g) {
    fill(g, '#dccfae');
    line(g, 'VOTE', W / 2, 17, 14, { font: SERIF, weight: '700', colour: '#7d2118', spacing: 0.1 });
    fitted(g, 'SPACES', W / 2, 41, 55, 26, { font: SERIF, weight: '700', colour: '#7d2118' });
    for (let i = 0; i < 4; i++) { g.strokeStyle = '#7d2118'; g.lineWidth = 0.7; g.strokeRect(11 + i * 10.5, 56, 8.5, 8.5); } line(g, 'four more',
      W / 2, 76, 6.5, { font: SERIF, colour: '#7d2118' });
  },
  missing(g) {
    fill(g, '#ece7da'); fitted(g, 'MISSING', W / 2, 14, 52, 16, { font: TALL, weight: '400' });
    g.fillStyle = '#d4cebf'; g.fillRect(8, 26, 46, 28); line(g, '</div>', W / 2, 40.5, 11.5, { font: MONO, weight: '700' });
    paragraph(g, 'Last seen near the end of the page. If found, please close.', 8, 61, 46, 4.1, { font: TYPE, align: 'center' });
    for (let i = 0; i < 8; i++) {
      g.strokeStyle = '#8c8577';
      g.lineWidth = 0.18;
      g.strokeRect(1 + i * 7.5, 77, 7.5, 11);
      g.save();
      g.translate(4.8 + i * 7.5, 82.5);
      g.rotate(-Math.PI / 2);
      line(g, 'line 404', 0, 0, 2, { font: MONO });
      g.restore();
    }
  },
  packet(g) {
    fill(g, '#e6dfcd');
    fitted(g, 'LOST', W / 2, 14, 46, 19, { font: SERIF, weight: '700' });
    line(g, 'ONE PACKET', W / 2, 27.5, 6, { font: SERIF, weight: '700' });
    g.fillStyle = '#a27c4d';
    g.fillRect(17, 35, 28, 20);
    g.fillStyle = '#8a6538';
    g.fillRect(17, 35, 28, 4);
    g.fillStyle = '#d8c79c';
    g.fillRect(29, 35, 4, 20);
    line(g, '1500 bytes', 24, 50, 2, { font: TYPE });
    paragraph(g, 'Grey, shy, 1500 bytes. Last seen between two routers. Answers to the name of ACK.', 7, 63, 48, 4, { font: TYPE, align: 'center' });
  },
  bar(g) {
    fill(g, '#1f2a2c');
    line(g, 'THE', W / 2, 13, 6, { font: SERIF, colour: '#d9c89c', spacing: 0.25 });
    fitted(g, 'LOADING', W / 2, 25, 52, 15, { font: SERIF, weight: '700', colour: '#d9c89c' });
    fitted(g, 'BAR', W / 2, 41, 40, 17, { font: SERIF, weight: '700', colour: '#d9c89c' });
    g.strokeStyle = '#d9c89c'; g.lineWidth = 0.7; g.strokeRect(8, 55, 46, 7); g.fillStyle = '#b8642a'; g.fillRect(9.2, 56.2, 41, 4.6);
    line(g, '99 percent since 2014', W / 2, 68, 3.7, { font: SERIF, colour: '#d9c89c' });
    line(g, 'drinks, eventually', W / 2, 76, 4.6, { font: SERIF, weight: 'italic', colour: '#d9c89c' });
  },
  domains(g) {
    fill(g, '#d5c8a6');
    g.fillStyle = '#2f5a49';
    g.fillRect(0, 0, W, 25);
    fitted(g, 'SWAP MEET', W / 2, 13, 54, 14, { font: TALL, weight: '400', colour: '#eadfc3' });
    fitted(g, 'used domains', W / 2, 38, 52, 11, { font: SERIF, weight: '700', colour: '#2f5a49' });
    ['some never opened', 'one careful owner', 'no hyphens'].forEach((t, i) => line(g, t, W / 2, 51 + i * 6.4, 4.2, { font: TYPE }));
    line(g, 'SUNDAYS ON .COM STREET', W / 2, 78, 3.6, { font: BOLD, weight: '700', colour: '#a5341f' });
  },
};

export const BILL_NAMES = Object.keys(BILLS);
export const BILL = { width: W / 100, height: H / 100 };

/** Draws one bill with a ragged outline; `state` 0..2 = how much weather and how many people have pulled at it. */
export function drawBill(g, name, state) {
  const r = random(`${name} ${state}`), edge = [];
  const run = (x0, y0, x1, y1, bite) => {
    const n = 14;
    for (let i = 0; i < n; i++) {
      const t = i / n, inward = r() * bite * (0.4 + r());
      edge.push([x0 + (x1 - x0) * t + Math.sign(y0 - y1) * -inward * (x0 === x1), y0 + (y1 - y0) * t + Math.sign(x1 - x0) * inward * (y0 === y1)]);
    }
  };
  const ragged = 0.25 + state * 0.35;
  run(0, 0, W, 0, ragged); run(W, 0, W, H, ragged); run(W, H, 0, H, ragged); run(0, H, 0, 0, ragged);
  if (state) { // a corner has gone
    const corner = r.pick([[0, 0], [W, 0], [W, H], [0, H]]), reach = 7 + state * 7;
    for (const p of edge) {
      const dx = Math.abs(p[0] - corner[0]), dy = Math.abs(p[1] - corner[1]), over = reach - dx - dy * 1.2;
      if (over > 0) {
        p[0] += Math.sign(W / 2 - corner[0]) * over * (0.5 + r() * 0.15); p[1] += Math.sign(H / 2 - corner[1]) * over * (0.45 + r() * 0.15);
      }
    }
  }
  const outline = () => { g.beginPath(); edge.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  g.save(); outline(); g.clip();
  BILLS[name](g); weathered(g, W, H, r, { folds: r.chance(0.6), strength: 1.1 + state * 0.9 });
  if (state) { g.fillStyle = `rgba(214,200,170,${0.1 * state})`; g.fillRect(0, 0, W, H); } // sun has eaten the ink
  for (let i = 0; i < 5 + state * 4; i++) {
    const x = r() * W, y = r() * H, l = 5 + r() * 20;
    g.strokeStyle = `rgba(255,250,235,${0.08 + r() * 0.12})`;
    g.lineWidth = 0.15 + r() * 0.3;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + r() * 4 - 2, y + l / 2, x + r() * 6 - 3, y + l);
    g.stroke();
  }
  outline(); g.strokeStyle = 'rgba(240,234,218,.9)'; g.lineWidth = 0.5 + state * 0.7; g.stroke(); // paper shows white where it tore
  g.restore();
}

/** The notice of the city's works department. */
export function drawWorks(g, w, h) {
  g.fillStyle = '#e4d9bd'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1f3a30'; g.fillRect(0, 0, w, 17);
  line(g, 'INTERNET CITY', 7, 8.8, 8, { weight: '600', colour: '#efe6cf', align: 'left', spacing: 0.12 });
  line(g, 'Department of Protocols', w - 7, 9.2, 5.6, { colour: '#d8b56a', align: 'right', spacing: 0.03 });
  fitted(g, 'This part of the internet', w / 2, 34, w - 18, 24, { font: SERIF, weight: '700', colour: '#26221c' });
  fitted(g, 'is still being built.', w / 2, 57, w - 18, 24, { font: SERIF, weight: '700', colour: '#26221c' });
  g.fillStyle = '#8f2f1f'; g.fillRect(9, 72.5, w - 18, 1);
  const rows = [['Works began', '29 October 1969'], ['Completion', 'to be negotiated'], ['Permit', 'RFC 1149'],
    ['On site today', 'nobody, all are in a meeting']];
  rows.forEach(([a, b], i) => {
    const y = 82 + i * 9.4;
    line(g, a, 10, y, 6.6, { colour: '#8f2f1f', align: 'left' });
    line(g, b, 74, y, 6.6, { weight: '600', align: 'left' });
    g.fillStyle = 'rgba(38,34,28,.28)';
    g.fillRect(9, y + 4.6, w - 18, 0.25);
  });
  line(g, 'The city regrets any loss of packets.', w / 2, h - 9, 6, { font: '"Hoefler Text", Georgia, serif', weight: 'italic' });
  weathered(g, w, h, random('works'), { strength: 0.9 });
}
