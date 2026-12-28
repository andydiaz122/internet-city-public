// Strokes that several of the painted back walls need. The canvas of one wall is W x H units.

export const W = 640, H = 339;

export const BRASS = ['#c79a3e', '#b0842f', '#d9b765', '#8f8f8a', '#c9c9c4'];

export const LEATHER = ['#5b2a1c', '#6e3524', '#3d2016', '#274030', '#5a1d22', '#7a5230', '#2c2a35'];

export const CLOTH = ['#7a2f2a', '#2f4d5a', '#c9a24a', '#5d6b3a', '#d8cbb0', '#38485e', '#a8562f', '#8a8d86', '#b98a8f', '#3c3c3c'];

export const fill = (g, c, x, y, w, h) => {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
};

export const disc = (g, c, x, y, r, ry = r) => {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, r, ry, 0, 0, Math.PI * 2);
  g.fill();
};

export const ring = (g, c, x, y, r, w) => {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.stroke();
};

/** Round shading for anything roughly cylindrical. */
export function barrel(g, c, x, y, w, h) {
  fill(g, c, x, y, w, h);
  const s = g.createLinearGradient(x, 0, x + w, 0);
  s.addColorStop(0, 'rgba(0,0,0,.45)');
  s.addColorStop(0.35, 'rgba(255,255,255,.22)');
  s.addColorStop(1, 'rgba(0,0,0,.5)');
  g.fillStyle = s;
  g.fillRect(x, y, w, h);
}

export function wall(g, top, bottom = top) {
  const s = g.createLinearGradient(0, 0, 0, H);
  s.addColorStop(0, top);
  s.addColorStop(1, bottom);
  g.fillStyle = s;
  g.fillRect(0, 0, W, H);
}

export function tiles(g, colour, grout, w, h, y1 = H) {
  fill(g, grout, 0, 0, W, y1);
  g.fillStyle = colour;
  for (let y = 0, r = 0; y < y1; y += h, r++) for (let x = r % 2 ? -w / 2 : 0; x < W; x += w) g.fillRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

/** Shelves with things on them. `thing(x, floor, room)` draws one and returns the width it took. */
export function shelves(g, r, { x = 30, y = 40, w = W - 60, rows = 5, pitch = 46, board = '#5b3c22', back = 'rgba(0,0,0,.28)', uprights = 5 }, thing) {
  fill(g, back, x, y - 4, w, rows * pitch + 4);
  for (let i = 0; i < rows; i++) {
    const floor = y + (i + 1) * pitch - 4;
    for (let at = x + 6; at < x + w - 12; ) at += thing(at, floor, pitch - 8, x + w - at - 6) + r.range(0.5, 3);
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillRect(x, floor - pitch + 4, w, 7); // the shelf above throws a shadow
    fill(g, board, x - 2, floor, w + 4, 4.5);
    fill(g, 'rgba(255,235,200,.25)', x - 2, floor, w + 4, 1);
  }
  for (let i = 0; i <= uprights; i++) fill(g, board, x - 2 + (i * w) / uprights - 2, y - 8, 5, rows * pitch + 8);
}

export const books = (r, colours) => (g) => (x, floor, room) => {
  const w = r.range(3, 8), h = room * r.range(0.66, 0.98);
  barrel(g, r.pick(colours), x, floor - h, w, h);
  g.fillStyle = 'rgba(235,200,120,.6)';
  g.fillRect(x, floor - h * 0.82, w, 1.2);
  g.fillRect(x, floor - h * 0.3, w, 1.2);
  return w;
};

export function frame(g, x, y, w, h, inside, edge = '#6d4a22') {
  fill(g, 'rgba(0,0,0,.35)', x + 2, y + 3, w, h);
  fill(g, edge, x, y, w, h);
  fill(g, '#e9e2d0', x + 3, y + 3, w - 6, h - 6);
  g.save();
  g.beginPath();
  g.rect(x + 8, y + 8, w - 16, h - 16);
  g.clip();
  inside(x + 8, y + 8, w - 16, h - 16);
  g.restore();
}

export function lampPools(g, xs, strength = 0.55) {
  // Dark away from the lamps, a scallop of light under each one: what makes a flat painting read as a lit room.
  g.globalCompositeOperation = 'multiply';
  const s = g.createLinearGradient(0, 0, 0, H);
  s.addColorStop(0, '#b9a48c');
  s.addColorStop(0.35, '#e6d9c6');
  s.addColorStop(1, '#7d6c5c');
  g.fillStyle = s;
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'soft-light';
  for (const x of xs) {
    const p = g.createRadialGradient(x, 30, 6, x, 90, 150);
    p.addColorStop(0, `rgba(255,240,205,${strength + 0.4})`);
    p.addColorStop(1, 'rgba(255,240,205,0)');
    g.fillStyle = p;
    g.fillRect(x - 160, 0, 320, H);
  }
  g.globalCompositeOperation = 'source-over';
}

export const text = (g, t, font, c, x, y) => {
  g.font = font;
  g.fillStyle = c;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(t, x, y);
};

export const loaf = (g, r, x, floor, w) => {
  const h = w * r.range(0.42, 0.55), s = g.createLinearGradient(0, floor - h, 0, floor);
  s.addColorStop(0, '#d9973f');
  s.addColorStop(0.5, '#b4682a');
  s.addColorStop(1, '#6d3a18');
  g.fillStyle = s;
  g.beginPath();
  g.ellipse(x + w / 2, floor - h * 0.45, w / 2, h * 0.55, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(245,215,160,.8)';
  g.lineWidth = 1.2;
  for (let i = 1; i < 4; i++) {
    g.beginPath();
    g.moveTo(x + (w * i) / 4 - 2, floor - h * 0.85);
    g.lineTo(x + (w * i) / 4 + 2.5, floor - h * 0.55);
    g.stroke();
  }
};

export const key = (g, c, x, y, k = 1) => {
  ring(g, c, x, y, 2.6 * k, 1.4 * k);
  fill(g, c, x - 0.7 * k, y + 2.6 * k, 1.4 * k, 9 * k);
  fill(g, c, x, y + 8.5 * k, 2.8 * k, 1.2 * k);
  fill(g, c, x, y + 10.6 * k, 2.2 * k, 1.2 * k);
};

export const washer = (g, x, y, w, c = '#dfe3e2') => {
  fill(g, c, x, y, w, w * 1.25);
  fill(g, 'rgba(0,0,0,.18)', x + w - 2, y, 2, w * 1.25);
  fill(g, '#8fa3a8', x + 4, y + 4, w - 8, 7);
  disc(g, '#444', x + w - 12, y + 7.5, 2.4);
  disc(g, '#aeb6b8', x + w / 2, y + w * 0.72, w * 0.36);
  disc(g, '#1b2427', x + w / 2, y + w * 0.72, w * 0.27);
  disc(g, 'rgba(160,200,215,.5)', x + w * 0.42, y + w * 0.64, w * 0.09, w * 0.05);
};
