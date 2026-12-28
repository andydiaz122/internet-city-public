// Pictures drawn once with a 2D canvas and kept as a single channel: lettering for the brass, relief for the iron covers.
// Edges are blurred a little on purpose: the shaders cut the letters out of the blur, which stays sharp close up.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RedFormat, RepeatWrapping, UnsignedByteType } from 'three/webgpu';

const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); };

function finish(data, w, h, format, name, repeat = false) {
  const t = new DataTexture(data, w, h, format, UnsignedByteType);
  t.name = name;
  t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 16;
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

/** Red channel of a canvas, first row at v = 0 at the bottom. */
function oneChannel(g, name) {
  const { width: w, height: h } = g.canvas, rgba = g.getImageData(0, 0, w, h).data, out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[(h - 1 - y) * w + x] = rgba[(y * w + x) * 4];
  return finish(out, w, h, RedFormat, name);
}

/** The same picture, softened. */
function soften(g, px) {
  const { width: w, height: h } = g.canvas, soft = canvasOf(w, h);
  soft.filter = `blur(${px}px)`;
  soft.drawImage(g.canvas, 0, 0);
  return soft;
}

/** Letters one by one, so spacing is ours and not the font's. `heavier` thickens them: brass cannot be cast as thin as a hairline is printed. */
function spaced(g, text, x, y, gap, heavier = 0) {
  const widths = [...text].map((c) => g.measureText(c).width), total = widths.reduce((a, b) => a + b, 0) + gap * (text.length - 1);
  let at = x - total / 2;
  g.lineWidth = heavier; g.lineJoin = 'round';
  [...text].forEach((c, i) => { g.fillText(c, at + widths[i] / 2, y); if (heavier) g.strokeText(c, at + widths[i] / 2, y); at += widths[i] + gap; });
}

/** Text around a circle; `top` reads clockwise over the top, otherwise counter-clockwise along the bottom. */
function around(g, text, cx, cy, radius, gap, top = true) {
  const widths = [...text].map((c) => g.measureText(c).width + gap), total = widths.reduce((a, b) => a + b, 0) / radius;
  let angle = -total / 2;
  [...text].forEach((c, i) => {
    const mid = angle + widths[i] / 2 / radius;
    g.save(); g.translate(cx, cy); g.rotate(top ? mid : -mid); g.translate(0, top ? -radius : radius); g.fillText(c, 0, 0); g.restore();
    angle += widths[i] / radius;
  });
}

export const INLAY = { w: 2048, h: 1408 };
export const NAMES = ['THE TIMELINE', '.COM STREET', 'LOCALHOST LANE', '.ORG STREET'];
const cell = (x, y, w, h) => ({ x, y, w, h, u0: x / INLAY.w, u1: (x + w) / INLAY.w, v0: 1 - (y + h) / INLAY.h, v1: 1 - y / INLAY.h, aspect: w / h });
export const INLAYS = {
  name: (i) => cell(0, i * 176, 2048, 176),
  year: (i) => cell((i % 8) * 256, 704 + Math.floor(i / 8) * 128, 256, 128),
  mark: cell(0, 1088, 320, 320),
  plate: cell(320, 1088, 768, 256),
  stud: cell(1088, 1088, 64, 64),
  bar: cell(1170, 1088, 64, 64),
};

let inlay = null;
export function inlayAtlas() {
  if (inlay) return inlay;
  const g = canvasOf(INLAY.w, INLAY.h);
  g.fillStyle = '#000'; g.fillRect(0, 0, INLAY.w, INLAY.h);
  g.fillStyle = g.strokeStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.font = '600 168px "Gill Sans", Optima, sans-serif';
  NAMES.forEach((name, i) => { const c = INLAYS.name(i); spaced(g, name, c.x + c.w / 2, c.y + 148, 26); });
  g.font = '110px "Bodoni 72", Didot, serif';
  for (let i = 0; i < 21; i++) { const c = INLAYS.year(i); spaced(g, String(i ? 2026 - i : new Date().getFullYear()), c.x + c.w / 2, c.y + 100, 5, 3.6); }

  // The survey mark: the point from which every address in the city is counted.
  const m = INLAYS.mark, cx = m.x + m.w / 2, cy = m.y + m.h / 2;
  const ring = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); };
  ring(150, 9); ring(92, 5);
  g.font = '600 32px "Gill Sans", sans-serif'; g.textBaseline = 'middle';
  around(g, 'HERE IS ZERO, ZERO', cx, cy, 121, 6); around(g, '127.0.0.1', cx, cy, 121, 6, false);
  g.lineWidth = 6; g.beginPath(); g.moveTo(cx - 80, cy); g.lineTo(cx + 80, cy); g.moveTo(cx, cy - 80); g.lineTo(cx, cy + 80); g.stroke();
  g.beginPath(); g.arc(cx, cy, 20, 0, 7); g.fill();

  const p = INLAYS.plate;
  g.lineWidth = 9; g.beginPath(); g.roundRect(p.x + 14, p.y + 14, p.w - 28, p.h - 28, 30); g.stroke();
  g.font = '700 84px "Gill Sans", sans-serif'; spaced(g, 'NO DUMPING', p.x + p.w / 2, p.y + 94, 10);
  g.font = '600 48px "Gill Sans", sans-serif'; spaced(g, 'DRAINS TO THE CLOUD', p.x + p.w / 2, p.y + 176, 3);
  const d = INLAYS.stud; g.beginPath(); g.arc(d.x + 32, d.y + 32, 23, 0, 7); g.fill();
  const b = INLAYS.bar; g.fillRect(b.x - 8, b.y + 18, 80, 28);
  inlay = oneChannel(soften(g, 2.4), 'ground-inlay-atlas');
  return inlay;
}

const COVER = 768, SHARP = 0.8, LIDS = [ // covers are drawn in cells of 768 and kept a little smaller
  ['HTTP', 'HYPERTEXT MAIN', 'PORT 80', 'waffle'], ['TCP/IP', 'TRUNK LINE', 'RFC 793  1981', 'weave'], ['DNS', 'NAMES & ADDRESSES', 'PORT 53', 'rays'], ['SMTP', 'PNEUMATIC MAIL', 'PORT 25', 'chevrons'],
  ['SSH', 'SEALED CONDUIT', 'PORT 22', 'studs'], ['FTP', 'FILE TRANSFER', 'PORT 21  1971', 'bars'], ['BGP', 'BORDER GATEWAY', 'PORT 179', 'net'], ['ICMP', 'ECHO TEST POINT', 'PING HERE', 'studs'],
];
export const LID = { names: LIDS.map((l) => l[0]), columns: 4, rows: 2, frame: 0.385, pixels: Math.round(COVER * SHARP) }; // frame: radius in metres that fills a cell

const PATTERNS = {
  waffle(g, R) { for (let x = -R; x < R; x += 44) for (let y = -R; y < R; y += 44) g.fillRect(x + 7, y + 7, 30, 30); },
  weave(g, R) { for (let i = 0, y = -R; y < R; y += 34, i++) for (let j = 0, x = -R; x < R; x += 68, j++) { g.fillRect(x + (i % 2) * 34 + 5, y + 6, 56, 11); g.fillRect(x + (i % 2) * 34 + 28, y - 11, 11, 28); } },
  rays(g, R) { for (let i = 0; i < 48; i++) { g.save(); g.rotate((i / 48) * Math.PI * 2); for (let r = 60 + (i % 2) * 24; r < R; r += 48) g.fillRect(r, -7, 32, 14); g.restore(); } },
  chevrons(g, R) { g.lineWidth = 13; for (let y = -R - 40; y < R + 40; y += 40) { g.beginPath(); for (let x = -R; x <= R; x += 46) g.lineTo(x, y + ((Math.round((x + R) / 46) % 2) * 24)); g.stroke(); } },
  studs(g, R) { for (let i = 0, y = -R; y < R; y += 34, i++) for (let x = -R + (i % 2) * 20; x < R; x += 40) { g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); } },
  bars(g, R) { for (let i = 0, y = -R; y < R; y += 30, i++) for (let x = -R + (i % 2) * 44; x < R; x += 88) g.fillRect(x, y + 6, 70, 15); },
  net(g, R) { g.lineWidth = 10; const a = 30, h = a * Math.sqrt(3); for (let i = -9; i < 10; i++) for (let j = -7; j < 8; j++) { const x = i * a * 1.5, y = j * h + (i % 2 ? h / 2 : 0); g.beginPath(); for (let k = 0; k < 7; k++) g.lineTo(x + Math.cos((k * Math.PI) / 3) * a, y + Math.sin((k * Math.PI) / 3) * a); g.stroke(); } },
};

let lids = null;
/** Relief of the covers: black is deep, white stands proud. */
export function lidAtlas() {
  if (lids) return lids;
  const g = canvasOf(LID.pixels * LID.columns, LID.pixels * LID.rows), unit = COVER / 2 / LID.frame; // units of the drawing per metre
  g.scale(LID.pixels / COVER, LID.pixels / COVER);
  g.fillStyle = '#000'; g.fillRect(0, 0, COVER * LID.columns, COVER * LID.rows);
  LIDS.forEach(([name, top, bottom, pattern], i) => {
    const cx = ((i % LID.columns) + 0.5) * COVER, cy = (Math.floor(i / LID.columns) + 0.5) * COVER;
    const disc = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(cx, cy, r * unit, 0, 7); g.fill(); };
    const ring = (r, w, c) => { g.strokeStyle = c; g.lineWidth = w * unit; g.beginPath(); g.arc(cx, cy, r * unit, 0, 7); g.stroke(); };
    disc(0.385, '#8c8c8c'); ring(0.366, 0.02, '#c8c8c8'); // frame
    disc(0.336, '#000'); disc(0.33, '#6a6a6a'); ring(0.318, 0.018, '#e6e6e6');
    g.save(); g.beginPath(); g.arc(cx, cy, 0.217 * unit, 0, 7); g.clip(); g.translate(cx, cy);
    g.fillStyle = g.strokeStyle = '#c4c4c4';
    PATTERNS[pattern](g, 0.225 * unit);
    g.restore();
    ring(0.222, 0.01, '#d8d8d8');
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
    g.font = `700 ${0.056 * unit}px "Gill Sans", sans-serif`;
    around(g, top, cx, cy, 0.264 * unit, 7); around(g, bottom, cx, cy, 0.264 * unit, 7, false);
    // The name on a clear band through the middle.
    const size = (name.length > 4 ? 0.106 : 0.13) * unit, gap = 9;
    g.font = `800 ${size}px "Gill Sans", Futura, sans-serif`;
    const w = g.measureText(name).width + gap * (name.length - 1) + 36;
    g.fillStyle = '#5c5c5c'; g.beginPath(); g.roundRect(cx - w / 2, cy - size * 0.56, w, size * 1.12, 12); g.fill();
    g.strokeStyle = '#d0d0d0'; g.lineWidth = 7; g.stroke();
    g.fillStyle = '#fff'; spaced(g, name, cx, cy + size * 0.05, gap);
    for (const s of [-1, 1]) { g.fillStyle = '#000'; g.beginPath(); g.roundRect(cx + s * 0.264 * unit - 11, cy - 24, 22, 48, 10); g.fill(); }
  });
  lids = oneChannel(soften(g, 1.7 * SHARP), 'ground-lid-atlas');
  return lids;
}

export { canvasOf, finish };
export const RGBA = RGBAFormat;
