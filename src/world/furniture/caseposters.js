// What hangs in a poster case while it waits for its post: the city's own advice to the public, six sheets on one small atlas.
import { CITY, fitted, line, paragraph } from './lettering.js';

export const SHEETS = { columns: 3, rows: 2, count: 6 };
const W = 118, H = 210, CELL = { w: 448, h: 797 }, OLD = '"Hoefler Text", Didot, Georgia, serif', SLAB = 'Rockwell, "American Typewriter", serif';
const CREAM = '#ece0c4', INK = '#211e1a';

const shape = (g, colour, points) => {
  g.fillStyle = colour; g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill();
};
const disc = (g, x, y, r, colour) => { g.fillStyle = colour; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
const field = (g, colour) => { g.fillStyle = colour; g.fillRect(0, 0, W, H); };
const imprint = (g, colour) => line(g, 'INTERNET CITY  ·  PUBLIC ADVICE', W / 2, H - 6, 2.6, { colour, spacing: 0.16 });

const DRAW = [
  function gap(g) {
    field(g, CREAM);
    fitted(g, 'HEADLINE', W / 2, 33, W - 14, 40, { font: 'Impact, "DIN Condensed", sans-serif', weight: '400', colour: INK });
    g.fillStyle = INK; g.fillRect(7, 53, 70, 2.2); g.fillRect(7, 58, 44, 2.2);
    shape(g, '#9b2f1d', [[0, 92], [W, 68], [W, 116], [0, 140]]);
    g.save();
    g.translate(W / 2, 104);
    g.rotate(-Math.atan2(24, W));
    fitted(g, 'Mind the gap', 0, 0, W - 18, 24, { font: CITY, weight: '600', colour: CREAM });
    g.restore();
    // One small person in mid-air.
    disc(g, 91, 58, 3.4, INK);
    g.strokeStyle = INK;
    g.lineCap = 'round';
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(90, 62);
    g.lineTo(86.5, 71);
    g.moveTo(86.5, 71);
    g.lineTo(94, 74);
    g.moveTo(86.5, 71);
    g.lineTo(79, 76);
    g.moveTo(89.4, 64);
    g.lineTo(97, 62);
    g.moveTo(89.4, 64);
    g.lineTo(82, 61);
    g.stroke();
    g.fillStyle = 'rgba(33,30,26,.5)';
    for (let c = 0; c < 3; c++) for (let i = 0; i < 9; i++) g.fillRect(7 + c * 35.5, 146 + i * 3.6 - c * 1.2, i === 8 ? 18 : 33, 1.15);
    line(g, 'between the headline', W / 2, 188, 8.6, { colour: INK }); line(g, 'and the article.', W / 2, 197, 8.6, { colour: INK });
  },
  function trolls(g) {
    field(g, '#1f3a30');
    fitted(g, 'Please do not', W / 2, 25, W - 24, 24, { font: OLD, weight: '400', colour: CREAM });
    fitted(g, 'feed the trolls', W / 2, 45, W - 18, 24, { font: OLD, weight: '400', colour: CREAM });
    g.fillStyle = '#b9a67c'; g.fillRect(0, 92, W, 78); g.fillStyle = '#d2c094'; g.fillRect(0, 86, W, 9);
    g.strokeStyle = 'rgba(31,58,48,.45)';
    g.lineWidth = 0.8;
    for (let r = 0; r < 6; r++) for (let i = 0; i < 9; i++) g.strokeRect(i * 15 - (r % 2) * 7.5, 95 + r * 12.5, 15, 12.5);
    g.fillStyle = '#0d1613'; g.beginPath(); g.arc(W / 2, 150, 38, Math.PI, 0); g.lineTo(W / 2 + 38, 170); g.lineTo(W / 2 - 38, 170); g.fill();
    g.strokeStyle = '#d2c094'; g.lineWidth = 5; g.beginPath(); g.arc(W / 2, 150, 40.5, Math.PI, 0); g.stroke();
    for (const x of [46, 70]) { disc(g, x, 141, 6, '#dba53a'); disc(g, x + 1.6, 142.4, 2.3, '#0d1613'); }
    g.fillStyle = '#4d7268'; g.fillRect(0, 168, W, H); g.strokeStyle = '#88a499'; g.lineWidth = 0.9;
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      for (let x = 0; x <= W; x += 2) {
        const y = 172.5 + i * 3.4 + Math.sin(x * 0.35 + i * 1.7) * 0.8;
        if (x) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.stroke();
    }
    line(g, 'They are not hungry. They are bored.', W / 2, 194, 6, { font: OLD, weight: 'italic', colour: CREAM });
  },
  function up(g) {
    field(g, '#a3bdb6'); disc(g, 82, 88, 25, '#d9902b');
    fitted(g, 'Look up.', W / 2, 36, W - 20, 40, { font: SLAB, weight: '700', colour: INK });
    g.strokeStyle = INK;
    g.lineWidth = 1.1;
    for (const [x, y, s] of [[24, 74, 1], [34, 82, 0.7], [17, 88, 0.6]]) {
      g.beginPath();
      g.moveTo(x - 5 * s, y - 2 * s);
      g.quadraticCurveTo(x - 2 * s, y - 3 * s, x, y);
      g.quadraticCurveTo(x + 2 * s, y - 3 * s, x + 5 * s, y - 2 * s);
      g.stroke();
    }
    shape(g, '#5d7d78', [[0, H], [0, 128], [16, 128], [16, 118], [33, 118], [33, 134], [50, 134], [50, 112], [68, 112], [68, 126], [88, 126],
      [88, 107], [104, 107], [104, 121], [W, 121], [W, H]]);
    shape(g, '#22302b', [[0, H], [0, 150], [12, 150], [12, 142], [40, 142], [40, 156], [58, 156], [58, 146], [80, 146], [80, 160], [96, 160],
      [96, 139], [W, 139], [W, H]]);
    shape(g, '#22302b', [[62, 146], [62, 133], [60.5, 133], [68, 126], [75.5, 133], [74, 133], [74, 146]]);
    g.fillStyle = '#e3b457';
    for (const [x, y] of [[17, 149], [27, 149], [17, 158], [102, 147], [109, 156], [64, 153], [47, 164]]) g.fillRect(x, y, 4, 5.4);
    line(g, 'The sky has no notifications.', W / 2, 188, 7.6, { colour: CREAM }); imprint(g, '#8da39c');
  },
  function escalator(g) {
    field(g, '#d0962c');
    for (let i = 0; i < 9; i++) {
      const x = -14 + i * 16, y = 172 - i * 13;
      shape(g, INK, [[x, y], [x + 16, y], [x + 16, y - 13], [x + 16, 230], [x, 230]]);
      g.fillStyle = '#d0962c';
      for (let k = 0; k < 5; k++) g.fillRect(x + 2 + k * 3, y + 3, 0.7, 40);
    }
    g.strokeStyle = '#9b2f1d'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(-8, 142); g.lineTo(126, 33); g.stroke();
    line(g, 'Stand', 9, 20, 18, { weight: '700', colour: INK, align: 'left' });
    line(g, 'on the right,', 9, 36, 13, { weight: '600', colour: INK, align: 'left' });
    line(g, 'scroll', W - 9, 177, 18, { weight: '700', colour: CREAM, align: 'right' });
    line(g, 'on the left.', W - 9, 193, 13, { weight: '600', colour: CREAM, align: 'right' });
  },
  function waiting(g) {
    field(g, '#e8dec5');
    g.strokeStyle = '#9b2f1d';
    g.lineWidth = 1.1;
    g.strokeRect(6, 6, W - 12, H - 12);
    g.lineWidth = 0.35;
    g.strokeRect(8.4, 8.4, W - 16.8, H - 16.8);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 7 : i % 4 ? 17 : 26, b = a + Math.PI / 16, c = a - Math.PI / 16;
      if (i % 2) continue;
      shape(g, i % 4 ? '#22302b' : '#9b2f1d', [[W / 2 + Math.cos(a) * r, 47 + Math.sin(a) * r], [W / 2 + Math.cos(b) * 6, 47 + Math.sin(b) * 6],
        [W / 2, 47], [W / 2 + Math.cos(c) * 6, 47 + Math.sin(c) * 6]]);
    }
    ['This case', 'is waiting', 'for a post.'].forEach((t, i) => line(g, t, W / 2, 97 + i * 20, 20, { font: OLD, colour: INK }));
    g.fillStyle = '#9b2f1d'; g.fillRect(W / 2 - 14, 152, 28, 0.8);
    paragraph(g, 'Posts stand here in the order in which they were written. Please do not knock on the glass.', 21, 163, W - 42, 6.2,
      { font: OLD, weight: 'italic', colour: INK, align: 'center' });
  },
  function property(g) {
    field(g, '#23333d');
    g.fillStyle = '#d9902b';
    g.beginPath();
    g.arc(W / 2, 78, 37, Math.PI, 0);
    for (let i = 3; i >= 0; i--) g.arc(W / 2 - 37 + 9.25 + i * 18.5, 78, 9.25, 0, Math.PI, true);
    g.fill();
    g.strokeStyle = '#23333d';
    g.lineWidth = 0.9;
    for (const x of [-18.5, 0, 18.5]) { g.beginPath(); g.moveTo(W / 2, 41); g.quadraticCurveTo(W / 2 + x * 1.1, 52, W / 2 + x, 74); g.stroke(); }
    g.strokeStyle = CREAM;
    g.lineWidth = 2.2;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(W / 2, 41);
    g.lineTo(W / 2, 36);
    g.moveTo(W / 2, 71);
    g.lineTo(W / 2, 112);
    g.arc(W / 2 + 5.5, 112, 5.5, Math.PI, 0, true);
    g.stroke();
    fitted(g, 'Lost property', W / 2, 137, W - 16, 24, { font: SLAB, weight: '700', colour: CREAM });
    ['This week: three umbrellas,', 'one train of thought,',
      'twelve passwords.'].forEach((t, i) => line(g, t, W / 2, 158 + i * 9, 7.2, { font: SLAB, weight: '', colour: '#cbbf9f' }));
    imprint(g, '#7d8c93');
  },
];

export function paintCasePosters() {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d');
  canvas.width = CELL.w * SHEETS.columns; canvas.height = CELL.h * SHEETS.rows;
  DRAW.forEach((draw, i) => {
    g.save();
    g.beginPath(); g.rect((i % SHEETS.columns) * CELL.w, Math.floor(i / SHEETS.columns) * CELL.h, CELL.w, CELL.h); g.clip();
    g.translate((i % SHEETS.columns) * CELL.w, Math.floor(i / SHEETS.columns) * CELL.h); g.scale(CELL.w / W, CELL.h / H);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    draw(g);
    g.restore();
  });
  return canvas;
}

/** uv of a corner (0 or 1 each way) of sheet n. */
export const sheetUv = (n, u, v) => {
  const i = ((n % SHEETS.count) + SHEETS.count) % SHEETS.count, inset = 0.004;
  return [((i % SHEETS.columns) + inset + u * (1 - 2 * inset)) / SHEETS.columns,
    1 - (Math.floor(i / SHEETS.columns) + inset + (1 - v) * (1 - 2 * inset)) / SHEETS.rows];
};
