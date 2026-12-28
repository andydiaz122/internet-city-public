// Everything in the bar that is written or drawn. 1 unit is 1 cm; see src/materials/signs.js.
import { linear } from '../../../geometry/colour.js';
import { random } from '../../../geometry/random.js';
import { box } from '../../../geometry/shapes.js';

const SERIF = '"Times New Roman", Times, serif', HAND = '"Bradley Hand", "Segoe Print", "Comic Sans MS", cursive', W = 'wood_varnished';
const FRAME = { tint: [0.7, 0.72, 0.8], grime: 0.15 };

export function framed(at, w, h, wide = 0.03, deep = 0.022, o = FRAME) {
  for (const s of [-1, 1]) { at.add(W, box(w + wide * 2, wide, deep, { bevel: wide / 7 }), { y: s * (h + wide) / 2, ...o }); at.add(W, box(wide, h + wide * 0.4, deep * 0.96, { bevel: wide / 7 }), { x: s * (w + wide) / 2, ...o }); }
}

/** Draws on a small sheet first. Blown up it is soft like an old photograph; with `strokes` it is painted again with a brush in the colours of the small one. */
function small(g, w, h, fine, draw, strokes = null) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * fine); c.height = Math.round(h * fine);
  const s = c.getContext('2d', { willReadFrequently: true });
  s.scale(c.width / w, c.height / h); draw(s, w, h);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, h);
  if (!strokes) return;
  const { data } = s.getImageData(0, 0, c.width, c.height), r = random(strokes);
  g.lineCap = 'round';
  for (let i = 0; i < w * h * 2.6; i++) {
    const x = r() * w, y = r() * h, at = (Math.min(c.height - 1, Math.floor(y * fine)) * c.width + Math.min(c.width - 1, Math.floor(x * fine))) * 4, k = 0.86 + r() * 0.3, a = (r() - 0.5) * 0.9 + (y < h * 0.62 ? 0.5 : 0), l = 0.4 + r() * 0.9;
    g.strokeStyle = `rgba(${data[at] * k},${data[at + 1] * k},${data[at + 2] * k},0.75)`; g.lineWidth = 0.25 + r() * 0.4;
    g.beginPath(); g.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
}

/** Letters by hand: each a little off the line. */
function hand(g, text, x, y, size, r, { font = HAND, weight = 400 } = {}) {
  g.save(); g.translate(x, y); g.rotate((r() - 0.5) * 0.03); g.font = `${weight} ${size}px ${font}`; g.fillText(text, 0, 0); g.restore();
}

export function chalk(at, signs) {
  framed(at, 0.62, 0.86, 0.035);
  signs.add(at, { width: 0.62, height: 0.86, z: -0.004, sharpness: 640, grime: 0.05 }, (g, w, h) => {
    const r = random('chalk');
    g.fillStyle = '#1f2422'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) { g.strokeStyle = `rgba(214,218,208,${0.012 + r() * 0.035})`; g.lineWidth = 2 + r() * 6; const x = r() * w, y = r() * h, a = r() * 1.2 - 0.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 22, y + Math.sin(a) * 22); g.stroke(); } // wiped with a sleeve
    g.fillStyle = 'rgba(238,236,222,0.92)';
    hand(g, 'Today', w / 2, 8.5, 8.6, r, { weight: 700 });
    hand(g, 'pea soup', w / 2 - 8, 19, 6.4, r); hand(g, '5', w - 9, 19, 6.4, r);
    hand(g, 'bread & cheese', w / 2 - 5, 27, 6, r); hand(g, '4', w - 9, 27, 6.2, r);
    hand(g, 'pie', w / 2 - 15, 35, 6.2, r); hand(g, '(ask)', w - 13, 35, 5.4, r);
    g.strokeStyle = 'rgba(238,236,222,0.7)'; g.lineWidth = 0.42; g.beginPath(); for (let x = 9; x < w - 8; x += 1.5) g.lineTo(x, 43 + Math.sin(x) * 0.4); g.stroke();
    g.fillStyle = 'rgba(243,214,142,0.94)';
    hand(g, 'Thursdays', w / 2, 52, 8, r, { weight: 700 });
    hand(g, 'darts from six', w / 2, 61, 5.7, r); hand(g, 'Tobin from eight', w / 2, 69, 5.7, r);
    g.fillStyle = 'rgba(238,236,222,0.6)'; hand(g, '(be kind to the piano)', w / 2, 77.5, 4.3, r);
  });
}

export function debts(at, signs) {
  signs.add(at, { width: 0.21, height: 0.3, sharpness: 1150, grime: 0.12 }, (g, w, h) => {
    const r = random('who owes what');
    g.fillStyle = '#e8dfc6'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(70,96,140,0.32)'; g.lineWidth = 0.06; for (let y = 5.2; y < h; y += 1.75) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = 'rgba(170,60,50,0.4)'; g.beginPath(); g.moveTo(2.4, 0); g.lineTo(2.4, h); g.stroke();
    g.fillStyle = '#23304f'; hand(g, 'on the slate', w / 2 + 0.6, 2.7, 2.7, r, { weight: 700 });
    g.textAlign = 'left';
    [['Tobin', '14.50'], ['Sunil', '6'], ['the postman', '2'], ['T. again', '9'], ['Hotel (soap)', '31'], ['Ruben', '3.50'], ['Tobin', '11'], ['Walt', '4']].forEach(([name, sum], i) => {
      const y = 6.4 + i * 2.65; g.fillStyle = i === 7 ? '#3a3a3a' : '#23304f'; hand(g, name, 3.1, y, 2.15, r); g.textAlign = 'right'; hand(g, sum, w - 1.2, y, 2.15, r); g.textAlign = 'left';
      if ([1, 2, 5].includes(i)) { g.strokeStyle = '#23304f'; g.lineWidth = 0.2; g.beginPath(); g.moveTo(2.8, y + 0.2); g.lineTo(w - 1.4, y - 0.25); g.stroke(); } // paid
    });
    g.textAlign = 'center'; g.fillStyle = '#7a3327'; hand(g, 'leave this one', w / 2 + 2, h - 2.1, 1.75, r);
    g.fillStyle = '#b0352b'; g.beginPath(); g.arc(w / 2, 0.9, 0.55, 0, 7); g.fill();
  });
}

export function kitchenNote(at, signs) {
  signs.add(at, { width: 0.2, height: 0.15, sharpness: 900, grime: 0.3 }, (g, w, h) => {
    const r = random('monday');
    g.fillStyle = '#d8c69a'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(120,80,30,0.16)'; g.beginPath(); g.ellipse(w * 0.8, h * 0.8, 5, 3.4, 0.4, 0, 7); g.fill();
    g.fillStyle = '#3a2d20'; hand(g, 'Kitchen closed', w / 2, 4.8, 2.7, r, { weight: 700 }); hand(g, 'until Monday', w / 2, 9.2, 2.6, r);
  });
}

export function pumpClip(at, signs, i) {
  const [name, sort, paper, ink] = [['Old Canal', 'bitter', '#7d2f26', '#f3e6c8'], ['Lamplighter', 'stout', '#1f2320', '#dcb765'], ['Sunday Best', 'pale ale', '#e6d3a0', '#2f4a3c']][i];
  at.add('china', box(0.082, 0.1, 0.004, { bevel: 0.0015 }), { z: -0.004, tint: linear(ink) });
  signs.add(at, { width: 0.078, height: 0.096, sharpness: 1000 }, (g, w, h) => {
    g.fillStyle = paper; g.fillRect(0, 0, w, h); g.strokeStyle = ink; g.lineWidth = 0.14; g.strokeRect(0.4, 0.4, w - 0.8, h - 0.8);
    g.fillStyle = ink; g.font = `700 1.5px ${SERIF}`; const [a, c] = name.split(' '); g.fillText(a, w / 2, c ? 3.1 : 3.9, w - 1.2); if (c) g.fillText(c, w / 2, 4.9, w - 1.2);
    g.font = `italic 1.05px ${SERIF}`; g.fillText(sort, w / 2, 7.4);
  });
}

/** A man who laughs with his head back. Nobody in particular: he was drawn for this wall. */
export function laughing(at, signs) {
  signs.add(at, { width: 0.13, height: 0.17, sharpness: 2100 }, (sheet, W0, H0) => { small(sheet, W0, H0, 7.5, (g, w, h) => {
    const r = random('Walt'), ink = (v, a = 1) => `rgba(${Math.round(v * 1.02)},${Math.round(v * 0.94)},${Math.round(v * 0.8)},${a})`;
    const back = g.createLinearGradient(0, 0, w, h); back.addColorStop(0, ink(92)); back.addColorStop(0.55, ink(64)); back.addColorStop(1, ink(34)); g.fillStyle = back; g.fillRect(0, 0, w, h);
    for (const [x, y, q, v] of [[2, 3, 2.4, 170], [10.6, 2.2, 1.7, 190], [11.6, 6.4, 1.2, 150], [1.2, 8.2, 1.4, 120]]) { const f = g.createRadialGradient(x, y, 0, x, y, q); f.addColorStop(0, ink(v, 0.55)); f.addColorStop(0.7, ink(v, 0.35)); f.addColorStop(1, ink(v, 0)); g.fillStyle = f; g.fillRect(0, 0, w, h); } // lamps far behind
    const path = (points, fill) => { g.beginPath(); points.forEach((p, i) => (i ? g.bezierCurveTo(...p) : g.moveTo(...p))); g.closePath(); g.fillStyle = fill; g.fill(); };
    const shade = (x0, y0, x1, y1, ...stops) => { const f = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([t, v]) => f.addColorStop(t, ink(v))); return f; };
    // jacket and shirt
    path([[0.6, 17], [0.9, 13.9, 2.4, 12.6, 4.4, 11.9], [6, 13.2, 7.6, 13, 8.7, 11.6], [10.9, 12.2, 12.2, 13.6, 12.6, 17]], shade(1, 12, 12, 17, [0, 46], [0.5, 30], [1, 18]));
    path([[4.3, 11.8], [5, 13.8, 5.9, 15.6, 6.5, 17], [7.2, 15.2, 8.2, 13.3, 8.8, 11.6], [7.4, 12.9, 5.8, 12.9, 4.3, 11.8]], shade(4, 12, 9, 16, [0, 214], [1, 176]));
    // the neck, stretched
    path([[4.35, 12.1], [4.5, 10.6, 4.1, 9.4, 3.7, 8.4], [5.4, 9.2, 7.2, 9.2, 8.1, 8.3], [8.2, 9.8, 8.4, 10.9, 8.75, 11.8], [7.4, 13, 5.6, 13, 4.35, 12.1]], shade(3.6, 9, 9, 11, [0, 122], [0.45, 176], [1, 118]));
    // the head, thrown back and turned to the right: the chin is nearly as high as the ear
    path([[3.2, 8.3], [2.1, 6.9, 2, 4.9, 3.2, 3.5], [4.3, 2.3, 5.9, 1.9, 7.1, 2.3], [7.7, 2.5, 8, 2.9, 8.35, 3.3], [8.9, 3.5, 9.5, 3.8, 9.55, 4.2], [9.5, 4.55, 9.1, 4.65, 8.95, 4.85], [9.25, 5.3, 9.35, 5.7, 9.2, 6.2], [9.4, 6.9, 9.3, 7.9, 8.5, 8.6], [7.2, 9.6, 4.6, 9.7, 3.2, 8.3]], shade(2.4, 7, 9.4, 4, [0, 118], [0.4, 184], [0.75, 214], [1, 188]));
    // hair, gone thin, blown back
    path([[3.6, 8.5], [1.8, 7.6, 1.1, 5, 2.5, 3.1], [3.7, 1.5, 5.2, 1.3, 6.5, 2.1], [5.9, 2.4, 5.1, 2.8, 4.7, 3.6], [4.2, 4.6, 4.4, 5.3, 3.9, 6], [3.7, 6.8, 3.9, 7.7, 3.6, 8.5]], shade(1.4, 7, 6, 1.6, [0, 60], [0.6, 128], [1, 170]));
    g.lineCap = 'round';
    const line = (points, width, v, a = 1) => { g.beginPath(); g.moveTo(...points[0]); for (const p of points.slice(1)) g.quadraticCurveTo(...p); g.strokeStyle = ink(v, a); g.lineWidth = width; g.stroke(); };
    // a mouth wide open, and what a laugh does to a face
    path([[7.1, 6.3], [7.7, 5.7, 8.6, 5.4, 9.05, 5.55], [9.15, 6.2, 9, 7, 8.3, 7.5], [7.7, 7.5, 7.2, 7, 7.1, 6.3]], ink(26));
    path([[7.35, 6.15], [7.9, 5.75, 8.6, 5.55, 9, 5.65], [9, 5.9, 8.9, 5.98, 8.8, 6], [8.3, 6, 7.8, 6.15, 7.45, 6.45]], ink(232));
    line([[6.55, 5], [6.35, 6.1, 6.9, 7.3]], 0.13, 96, 0.8); line([[6.1, 5.2], [5.8, 6.4, 6.4, 7.7]], 0.09, 110, 0.55);
    line([[6.35, 3.95], [6.95, 3.4, 7.65, 3.75]], 0.2, 44); line([[6.2, 4.25], [6.9, 4.1, 7.5, 4.05]], 0.08, 100, 0.7); // eyes shut
    line([[6.05, 3.25], [6.8, 2.6, 7.75, 3]], 0.26, 120, 0.9); line([[5.6, 3.9], [5.2, 4.1, 5, 4.5]], 0.07, 100, 0.7); line([[5.65, 4.2], [5.3, 4.6, 5.25, 5]], 0.07, 100, 0.6);
    path([[4.35, 5.5], [3.9, 5, 4.1, 4.4, 4.7, 4.5], [5.2, 4.7, 5.2, 5.6, 4.9, 6.2], [4.6, 6.4, 4.4, 6, 4.35, 5.5]], shade(4, 5, 5.2, 6, [0, 150], [1, 190])); line([[4.6, 4.9], [4.95, 5.2, 4.7, 5.8]], 0.09, 90, 0.8);
    const round = (x, y, q, v, a) => { const f = g.createRadialGradient(x, y, 0, x, y, q); f.addColorStop(0, ink(v, a)); f.addColorStop(1, ink(v, 0)); g.fillStyle = f; g.fillRect(x - q, y - q, q * 2, q * 2); };
    round(5.4, 10, 2.3, 40, 0.75); round(4, 8, 1.6, 50, 0.5); round(7.9, 9.5, 1.1, 60, 0.5); // under the jaw
    round(7.2, 5.05, 0.85, 250, 0.55); round(5.8, 2.9, 1.3, 250, 0.4); round(8.6, 3.75, 0.5, 252, 0.6); round(8.55, 8, 0.8, 236, 0.45); round(5.7, 6.7, 1.1, 110, 0.4);
    for (let i = 0; i < 60; i++) { const a = r() * 1.9 + 2.5, q = 2.5 + r() * 0.7; line([[5.4 + Math.cos(a) * q, 4.9 + Math.sin(a) * q], [5.4 + Math.cos(a + 0.18) * (q + 0.25), 4.9 + Math.sin(a + 0.18) * (q + 0.25), 5.4 + Math.cos(a + 0.4) * q, 4.9 + Math.sin(a + 0.4) * q]], 0.08, 60 + r() * 170, 0.4); } // hair
    const dark = g.createRadialGradient(w / 2, h * 0.45, 4, w / 2, h * 0.45, 11); dark.addColorStop(0, 'rgba(0,0,0,0)'); dark.addColorStop(1, 'rgba(14,9,4,0.62)'); g.fillStyle = dark; g.fillRect(0, 0, w, h);
  });
    const r = random('grain');
    for (let i = 0; i < 2600; i++) { sheet.fillStyle = r() < 0.5 ? 'rgba(255,240,210,0.06)' : 'rgba(0,0,0,0.08)'; sheet.fillRect(r() * W0, r() * H0, 0.07, 0.07); }
    sheet.strokeStyle = '#e6dcc2'; sheet.lineWidth = 0.9; sheet.strokeRect(0.4, 0.4, W0 - 0.8, H0 - 0.8);
  });
}

export function sheetMusic(at, signs, title, seed) {
  signs.add(at, { width: 0.21, height: 0.29, sharpness: 700, grime: 0.12 }, (g, w, h) => {
    const r = random(seed);
    g.fillStyle = '#ece3cc'; g.fillRect(0, 0, w, h); g.fillStyle = '#26211c'; g.font = `700 1.5px ${SERIF}`; g.fillText(title, w / 2, 2.1);
    g.strokeStyle = '#4a433a'; g.fillStyle = '#26211c';
    for (let s = 0; s < 8; s++) {
      const y = 4.2 + s * 3.05; g.lineWidth = 0.045; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(1.4, y + i * 0.3); g.lineTo(w - 1.4, y + i * 0.3); g.stroke(); }
      for (let x = 2.8; x < w - 2; x += 0.55 + r() * 0.75) { const q = y - 0.15 + r() * 1.5; g.beginPath(); g.ellipse(x, q, 0.19, 0.14, -0.4, 0, 7); g.fill(); g.lineWidth = 0.06; g.beginPath(); g.moveTo(x + 0.17, q); g.lineTo(x + 0.17, q - 1); g.stroke(); }
    }
    g.strokeStyle = 'rgba(150,40,30,0.75)'; g.lineWidth = 0.1; g.beginPath(); g.ellipse(w * 0.6, 14.2, 2.1, 1, 0.1, 0, 7); g.stroke();
  });
}

/** Scratched with something small and hard, a long time ago; one has to know where to look. */
export function scratches(at, signs) {
  signs.add(at, { width: 0.075, height: 0.028, sharpness: 1700 }, (g) => {
    g.strokeStyle = '#a5825a'; g.lineWidth = 0.085; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const line of [[[0.5, 0.6], [0.85, 2.2], [1.25, 1.1], [1.6, 2.25], [1.95, 0.5]], [[2.35, 2.3], [2.95, 0.55], [3.5, 2.2]], [[2.6, 1.6], [3.3, 1.5]], [[4.1, 0.5], [4.15, 2.2], [5, 2.1]], [[5.3, 0.7], [6.8, 0.5]], [[6, 0.6], [6.1, 2.3]]]) { g.beginPath(); line.forEach((p) => g.lineTo(...p)); g.stroke(); }
  });
}
export const makersName = (at, signs) => signs.add(at, { width: 0.26, height: 0.045, sharpness: 900 }, (g, w, h) => { g.fillStyle = '#c9a357'; g.font = `italic 700 2.7px ${SERIF}`; g.fillText('Wexcombe & Daughter', w / 2, h / 2); });

export function clockFace(at, signs, r) {
  signs.add(at, { width: r * 2, height: r * 2, sharpness: 1000, grime: 0.12 }, (g, w) => {
    const m = w / 2; g.fillStyle = '#ece2c8'; g.beginPath(); g.arc(m, m, m, 0, 7); g.fill(); g.fillStyle = '#201c18'; g.font = `700 ${m * 0.24}px ${SERIF}`;
    for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2, long = i % 5 ? 0.03 : 0.07; g.save(); g.translate(m, m); g.rotate(a); g.fillRect(-m * (i % 5 ? 0.006 : 0.014), -m * 0.94, m * (i % 5 ? 0.012 : 0.028), m * long); g.restore(); if (i % 5 === 0) g.fillText(String(i / 5 || 12), m + Math.sin(a) * m * 0.72, m - Math.cos(a) * m * 0.72); }
    g.font = `italic ${m * 0.12}px ${SERIF}`; g.fillText('Ossel & Pike', m, m * 1.36);
  });
}
export const clockNote = (at, signs) => signs.add(at, { width: 0.16, height: 0.05, sharpness: 900, grime: 0.15 }, (g, w, h) => { g.fillStyle = '#e8dfc6'; g.fillRect(0, 0, w, h); g.fillStyle = '#23304f'; hand(g, '7 min. fast', w / 2, h / 2 + 0.2, 2.9, random('fast')); });

export const dial = (at, signs) => signs.add(at, { width: 0.115, height: 0.048, sharpness: 1100, lit: 0.55 }, (g, w, h) => {
  g.fillStyle = '#e7bd72'; g.fillRect(0, 0, w, h); g.fillStyle = '#3a2412'; g.font = `700 0.95px ${SERIF}`;
  ['55', '70', '90', '120', '160'].forEach((v, i) => g.fillText(v, 1.4 + i * 2.15, 1.35)); for (let i = 0; i < 28; i++) g.fillRect(0.8 + i * 0.37, 2.5, 0.05, i % 4 ? 0.5 : 0.95); g.fillStyle = '#a3261c'; g.fillRect(w * 0.61, 0.4, 0.13, h - 0.8);
});

export function dartboard(at, signs, r) {
  signs.add(at, { width: r * 2, height: r * 2, sharpness: 620, grime: 0.15 }, (g, w) => {
    const m = w / 2, ring = (a, b2, fill, i) => { g.fillStyle = fill; g.beginPath(); g.arc(m, m, m * b2, ((i - 0.5) * Math.PI) / 10, ((i + 0.5) * Math.PI) / 10); g.arc(m, m, m * a, ((i + 0.5) * Math.PI) / 10, ((i - 0.5) * Math.PI) / 10, true); g.fill(); };
    g.fillStyle = '#1b1917'; g.beginPath(); g.arc(m, m, m, 0, 7); g.fill();
    for (let i = 0; i < 20; i++) { const dark = i % 2; ring(0.07, 0.74, dark ? '#22201d' : '#d9c79c', i); ring(0.7, 0.75, dark ? '#8e2f27' : '#2f5b41', i); ring(0.42, 0.465, dark ? '#8e2f27' : '#2f5b41', i); }
    g.fillStyle = '#2f5b41'; g.beginPath(); g.arc(m, m, m * 0.07, 0, 7); g.fill(); g.fillStyle = '#8e2f27'; g.beginPath(); g.arc(m, m, m * 0.03, 0, 7); g.fill();
    g.fillStyle = '#d8d0bd'; g.font = `700 ${m * 0.12}px "Gill Sans", sans-serif`;
    [6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5, 20, 1, 18, 4, 13].forEach((n, i) => { const a = (i * Math.PI) / 10; g.fillText(String(n), m + Math.cos(a) * m * 0.87, m + Math.sin(a) * m * 0.87); });
  });
}

/** Pictures nobody has looked at for years. kind: 'canal', 'boat', 'team' */
export function picture(at, signs, kind, w, h) {
  framed(at, w, h, 0.028, 0.02);
  signs.add(at, { width: w, height: h, z: -0.003, sharpness: 520, grime: 0.18 }, (g, W0, H) => {
    g.fillStyle = '#e4d9bd'; g.fillRect(0, 0, W0, H);
    const e = 3.2;
    g.save(); g.beginPath(); g.rect(e, e, W0 - 2 * e, H - 2 * e); g.clip(); g.translate(e, e);
    small(g, W0 - 2 * e, H - 2 * e, kind === 'team' ? 3 : 4, (p, w1, h1) => scene(p, w1, h1, kind), kind === 'team' ? null : kind);
    g.restore();
  });
}

function scene(g, ww, hh, kind) {
  const r = random(kind), soft = (y0, y1, ...c) => { const f = g.createLinearGradient(0, y0, 0, y1); c.forEach((v, i) => f.addColorStop(i / (c.length - 1), v)); return f; };
  if (kind === 'team') { // a photograph of a darts team
    g.fillStyle = soft(0, hh, '#9a8a6c', '#6d5f49', '#4b4032'); g.fillRect(0, 0, ww, hh);
    for (let row = 0; row < 2; row++) for (let i = 0; i < 6 - row; i++) {
      const cx = (i + 0.5 + row * 0.5) * (ww / 6), cy = hh * (0.4 + row * 0.24) + (r() - 0.5) * 1.6, s = ww * 0.05;
      g.fillStyle = r.pick(['#2b251e', '#3b3227', '#574a38', '#1f1b16']); g.beginPath(); g.ellipse(cx, cy + s * 3, s * 1.75, s * 2.5, 0, 0, 7); g.fill(); g.fillStyle = '#d2bd97'; g.fillRect(cx - s * 0.4, cy + s * 0.7, s * 0.8, s * 0.7);
      g.beginPath(); g.ellipse(cx, cy, s * 0.8, s, 0, 0, 7); g.fill(); g.fillStyle = r() < 0.7 ? '#2a231b' : '#a89a80'; g.beginPath(); g.ellipse(cx, cy - s * 0.45, s * 0.86, s * 0.66, 0, Math.PI, 7); g.fill();
      g.fillStyle = 'rgba(60,40,20,0.8)'; for (const k of [-0.3, 0.3]) g.fillRect(cx + k * s - s * 0.1, cy - s * 0.05, s * 0.2, s * 0.16); g.fillRect(cx - s * 0.25, cy + s * 0.45, s * 0.5, s * 0.12);
    }
    g.fillStyle = 'rgba(150,110,50,0.13)'; g.fillRect(0, 0, ww, hh);
    return;
  }
  const water = hh * 0.62;
  g.fillStyle = kind === 'canal' ? soft(0, hh, '#8296a4', '#c9b48e', '#9a8f74') : soft(0, hh, '#b7936a', '#e2c48c', '#8c8a6e'); g.fillRect(0, 0, ww, hh);
  for (let i = 0; i < 12; i++) { g.fillStyle = `rgba(240,226,196,${0.1 + r() * 0.2})`; g.beginPath(); g.ellipse(r() * ww, r() * water * 0.6, 3 + r() * 6, 0.7 + r() * 1.4, 0, 0, 7); g.fill(); }
  for (let i = 0; i < 9; i++) {
    const bw = ww / 7.4, bh = water * (0.42 + r() * 0.36), bx = i * bw * 0.9 - 1.5, wall = r.pick(['#8a4f38', '#a0764e', '#6c5a4a', '#b08c62', '#7b3f30']);
    g.fillStyle = wall; g.fillRect(bx, water - bh, bw * 0.95, bh); g.fillStyle = r.pick(['#4d3a34', '#5c4a44']); g.beginPath(); g.moveTo(bx - 0.3, water - bh); g.lineTo(bx + bw * 0.47, water - bh - 1.6 - r() * 1.6); g.lineTo(bx + bw, water - bh); g.fill();
    for (let k = 0; k < 8; k++) { g.fillStyle = r() < 0.25 ? '#f0c878' : '#2f2a26'; g.fillRect(bx + bw * (0.16 + (k % 2) * 0.42), water - bh + 1.2 + Math.floor(k / 2) * bh * 0.23, bw * 0.2, bh * 0.12); }
    g.fillStyle = wall; g.globalAlpha = 0.45; g.fillRect(bx, water, bw * 0.95, bh * 0.55); g.globalAlpha = 1;
  }
  const wet = g.createLinearGradient(0, water, 0, hh); wet.addColorStop(0, 'rgba(90,100,84,0.35)'); wet.addColorStop(1, 'rgba(44,58,56,0.95)'); g.fillStyle = wet; g.fillRect(0, water, ww, hh - water);
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(240,222,170,${0.08 + r() * 0.24})`; g.fillRect(r() * ww, water + r() * (hh - water), 1 + r() * 4, 0.25); }
  if (kind !== 'boat') return;
  const cx = ww * 0.52, cy = hh * 0.77;
  g.fillStyle = '#231f1f'; g.beginPath(); g.moveTo(cx - 10, cy - 1.8); g.quadraticCurveTo(cx - 7.5, cy + 1.8, cx, cy + 1.8); g.quadraticCurveTo(cx + 8, cy + 1.8, cx + 10.5, cy - 2.4); g.closePath(); g.fill();
  g.fillStyle = '#a03c2a'; g.fillRect(cx - 6, cy - 4, 9, 2.5); g.fillStyle = '#f0d9a0'; g.fillRect(cx - 4.6, cy - 3.3, 1.2, 1); g.fillRect(cx - 1.6, cy - 3.3, 1.2, 1); g.strokeStyle = '#3a2f28'; g.lineWidth = 0.35; g.beginPath(); g.moveTo(cx + 5, cy - 2); g.lineTo(cx + 5, cy - 11); g.stroke();
}

/** What hangs on the board by the door: [x, y, w, h in cm, turn, paper, lines ...]. The first line is written larger. */
const NOTICES = [
  [1.5, 1.4, 14, 10.5, -0.04, '#ece4cf', 'Darts', 'Thursdays, six o’clock', 'we are two short'], [17, 0.9, 13, 12.5, 0.03, '#d7dfe0', 'Piano lessons', 'children mostly', 'patience included', 'ask for Tobin'],
  [32.6, 1.6, 14.5, 9.5, -0.02, '#e2d3a8', 'Found', 'one glove, left', '(behind the bar)'], [2.4, 13.6, 12, 11.4, 0.06, '#e8c9b8', 'The choir', 'needs a bass.', 'Any bass.'],
  [16.2, 15, 15.5, 9.4, -0.05, '#efe8d8', 'Drains, taps, leaks', 'Sunil', 'also Sundays'], [33.4, 12.8, 13, 12, 0.05, '#ece4cf', 'Lost', 'grey cat, white foot', 'answers to nothing'],
  [1.8, 26.6, 14.5, 9.6, -0.03, '#e2d3a8', 'For sale', 'ladder, nearly whole'], [18.4, 26, 12.4, 10.6, 0.02, '#d7dfe0', 'Quiz', 'postponed', '(who knows)'], [32.4, 26.4, 14, 10, -0.06, '#e8c9b8', 'Umbrella', 'please return it.', 'It was raining.'],
];
export const papers = (at, signs) => signs.add(at, { width: 0.48, height: 0.38, sharpness: 1500 }, (g) => {
  const r = random('lost, found, for sale');
  for (const [x, y, w, h, turn, paper, first, ...rest] of NOTICES) {
    g.save();
    g.translate(x + w / 2, y + h / 2); g.rotate(turn);
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(-w / 2 + 0.15, -h / 2 + 0.2, w, h);
    g.fillStyle = paper; g.fillRect(-w / 2, -h / 2, w, h);
    g.fillStyle = '#2b2a2c'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    hand(g, first, 0, -h / 2 + 3.2, first.length > 14 ? 1.75 : 2.4, r); rest.forEach((line, i) => hand(g, line, 0, -h / 2 + 5.6 + i * 1.9, 1.35, r));
    g.fillStyle = r.pick(['#a83226', '#2f5a8a', '#c79a2c']); g.beginPath(); g.arc(0, -h / 2 + 0.75, 0.36, 0, 7); g.fill();
    g.restore();
  }
});
