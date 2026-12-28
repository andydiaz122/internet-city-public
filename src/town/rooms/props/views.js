// What lies outside the windows, painted once for a room in centimetres: it hangs some metres behind the pane, so it moves as one walks past.
import { random } from '../../../geometry/random.js';

/** Draws something out of focus: small, and then enlarged. A blur asked for on every stroke keeps the graphics chip busy for seconds and has it thrown out by the browser. */
function hazy(g, W, H, by, draw) {
  const small = document.createElement('canvas'), k = g.canvas.width / W / by;
  small.width = Math.ceil(W * k); small.height = Math.ceil(H * k);
  const s = small.getContext('2d');
  s.scale(k, k); draw(s);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(small, 0, 0, small.width / k, small.height / k);
}

const stain = (g, r, x, y, w, h, colour, n) => { for (let i = 0; i < n; i++) { const a = x + r() * w, b = y + r() * h, long = r.range(40, 260); const s = g.createLinearGradient(0, b, 0, b + long); s.addColorStop(0, colour); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(a, b, r.range(4, 26), long); } };

/** A yard behind offices on a grey day: the house opposite, its pipes, a birch that has kept its last leaves. */
function view_yard(g, W, H) {
  const r = random('yard'), roof = H * 0.285;
  const sky = g.createLinearGradient(0, 0, 0, roof); sky.addColorStop(0, '#dde3e6'); sky.addColorStop(1, '#f1f1ec'); g.fillStyle = sky; g.fillRect(0, 0, W, roof + 5);
  hazy(g, W, H, 14, (s) => { for (let i = 0; i < 16; i++) { s.fillStyle = r.chance(0.5) ? 'rgba(160,172,182,.35)' : 'rgba(255,255,255,.5)'; s.beginPath(); s.ellipse(r() * W, r() * roof * 0.8, r.range(80, 260), r.range(14, 40), 0, 0, 7); s.fill(); } });
  // The house opposite: render that was pale once.
  const wall = g.createLinearGradient(0, roof, 0, H); wall.addColorStop(0, '#a9a59a'); wall.addColorStop(0.5, '#98948a'); wall.addColorStop(1, '#6f6c66'); g.fillStyle = wall; g.fillRect(0, roof, W, H);
  stain(g, r, 0, roof, W, H * 0.4, 'rgba(60,58,54,.16)', 120); stain(g, r, 0, roof, W, H * 0.5, 'rgba(230,226,214,.1)', 60);
  g.fillStyle = '#5b5751'; g.fillRect(0, roof - 9, W, 12); g.fillStyle = '#7c7870'; g.fillRect(0, roof - 12, W, 4); g.fillStyle = 'rgba(40,38,36,.35)'; g.fillRect(0, roof + 3, W, 16);
  for (const [x, w, h] of [[W * 0.2, 60, 95], [W * 0.72, 90, 70]]) { g.fillStyle = '#80695c'; g.fillRect(x, roof - h - 10, w, h); g.fillStyle = '#4e4640'; g.fillRect(x - 5, roof - h - 14, w + 10, 9); for (let i = 0; i < w / 22; i++) { g.fillStyle = '#9b5f45'; g.fillRect(x + 6 + i * 21, roof - h - 34, 13, 21); } }
  const pane = (x, y, w, h, kind) => {
    g.fillStyle = '#c9c5b9'; g.fillRect(x - 7, y - 7, w + 14, h + 12); g.fillStyle = 'rgba(30,28,26,.4)'; g.fillRect(x - 7, y + h + 9, w + 14, 9);
    const glass = g.createLinearGradient(x, y, x + w * 0.4, y + h); if (kind === 'lit') { glass.addColorStop(0, '#f3d79c'); glass.addColorStop(1, '#d9a55c'); } else { glass.addColorStop(0, '#59646b'); glass.addColorStop(0.5, '#363d42'); glass.addColorStop(1, '#23282b'); } g.fillStyle = glass; g.fillRect(x, y, w, h);
    if (kind === 'lit') { g.fillStyle = '#7a5c3c'; g.fillRect(x + w * 0.12, y + h * 0.45, w * 0.3, h * 0.55); g.fillStyle = '#fff2cf'; g.fillRect(x + w * 0.5, y + 10, w * 0.36, 7); }
    if (kind === 'blind') for (let i = 0; i < 17; i++) { g.fillStyle = i % 2 ? '#a9a99f' : '#c3c2b7'; g.fillRect(x, y + i * 7, w, 6); }
    if (kind === 'sky') { g.fillStyle = 'rgba(214,222,226,.5)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w * 0.3, y + h); g.lineTo(x, y + h); g.fill(); }
    if (kind === 'plants') for (let i = 0; i < 9; i++) { g.fillStyle = r.pick(['#4e6a45', '#5f7a4b', '#3f5638']); g.beginPath(); g.ellipse(x + r() * w, y + h - r() * 34, 11, 17, r() * 3, 0, 7); g.fill(); }
    g.fillStyle = '#d8d4c8'; g.fillRect(x + w / 2 - 3, y, 6, h); g.fillRect(x, y + h * 0.3, w, 5);
  };
  const kinds = ['sky', 'blind', 'lit', 'dark', 'plants', 'sky', 'dark', 'blind', 'sky', 'dark', 'blind', 'lit', 'sky', 'plants', 'dark', 'sky'];
  let k = 0; for (let row = 0; row < 3; row++) for (let i = 0; i < 7; i++) pane(70 + i * 196 + (i > 3 ? 40 : 0), roof + 62 + row * 292, 98, 158, kinds[k++ % kinds.length]);
  for (const x of [W * 0.155 - 60, W * 0.615]) { const s = g.createLinearGradient(x, 0, x + 17, 0); s.addColorStop(0, '#59564f'); s.addColorStop(0.4, '#9d998e'); s.addColorStop(1, '#4e4b46'); g.fillStyle = s; g.fillRect(x, roof, 17, H); g.fillStyle = 'rgba(40,38,35,.3)'; g.fillRect(x + 17, roof, 12, H); for (let y = roof + 60; y < H; y += 190) { g.fillStyle = '#55524c'; g.fillRect(x - 4, y, 25, 9); } }
  g.strokeStyle = '#3a3834'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, roof + 250); g.quadraticCurveTo(W * 0.4, roof + 270, W, roof + 246); g.stroke();
  g.fillStyle = '#b7b8b1'; g.fillRect(W * 0.66, roof + 300, 86, 62); g.fillStyle = '#63655f'; for (let i = 0; i < 9; i++) g.fillRect(W * 0.66 + 6, roof + 306 + i * 6, 52, 3);
  // The birch.
  const bx = W * 0.4; g.lineCap = 'round';
  g.strokeStyle = '#cfcabd'; g.lineWidth = 15; g.beginPath(); g.moveTo(bx, H); g.quadraticCurveTo(bx + 18, H * 0.7, bx - 6, H * 0.36); g.stroke();
  g.fillStyle = '#3b3733'; for (let i = 0; i < 22; i++) g.fillRect(bx - 4 + r.range(-5, 12), H * 0.4 + r() * H * 0.6, r.range(5, 12), 3);
  const twig = (x, y, a, long, thick) => { if (long < 16) return; const ex = x + Math.cos(a) * long, ey = y + Math.sin(a) * long; g.strokeStyle = thick > 3 ? '#8f897d' : '#5a4c42'; g.lineWidth = thick; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + ex) / 2 + 6, (y + ey) / 2, ex, ey); g.stroke(); for (let i = 0; i < 3; i++) twig(x + (ex - x) * r.range(0.45, 1), y + (ey - y) * r.range(0.45, 1), a + r.range(-0.7, 0.7), long * r.range(0.5, 0.72), thick * 0.6); if (thick < 2.4) for (let i = 0; i < 6; i++) { g.fillStyle = r.pick(['#d3a437', '#c48a2c', '#dcbb55', '#a8862f']); g.beginPath(); g.ellipse(ex + r.range(-13, 13), ey + r.range(-8, 20), 4.6, 3.1, r() * 3, 0, 7); g.fill(); } };
  for (let i = 0; i < 9; i++) twig(bx + 4, H * (0.4 + i * 0.045), i % 2 ? -0.5 - r() * 0.5 : -2.6 + r() * 0.5, r.range(110, 170), 6);
  twig(bx - 6, H * 0.37, -1.6, 150, 6);
  g.fillStyle = 'rgba(214,220,224,.16)'; g.fillRect(0, roof, W, H); // the air between
}

/** Over the roofs from the third floor on a clear autumn day: a park, houses behind it, a sky with some wind in it. */
function view_park(g, W, H) {
  const r = random('park'), line = H * 0.5;
  const sky = g.createLinearGradient(0, 0, 0, line); sky.addColorStop(0, '#86aacb'); sky.addColorStop(0.7, '#cfdde4'); sky.addColorStop(1, '#efe6d6'); g.fillStyle = sky; g.fillRect(0, 0, W, line + 40);
  hazy(g, W, H, 18, (g) => { for (let i = 0; i < 22; i++) { g.fillStyle = `rgba(255,253,248,${r.range(0.25, 0.7)})`; g.beginPath(); g.ellipse(r() * W, r.range(0.05, 0.72) * line, r.range(120, 420), r.range(16, 52), -0.06, 0, 7); g.fill(); } });
  hazy(g, W, H, 3, (g) => { for (let x = 0; x < W;) { const w = r.range(70, 190), h = r.range(60, 230); const c = r.pick(['#a99c92', '#b8a898', '#8f8f94', '#b59a86', '#9aa3a8']); g.fillStyle = c; g.fillRect(x, line - h + 30, w, h + 30); g.fillStyle = 'rgba(255,230,190,.35)'; g.fillRect(x, line - h + 30, w * 0.3, h); g.fillStyle = 'rgba(60,66,76,.5)'; for (let a = x + 12; a < x + w - 14; a += 22) for (let b = line - h + 46; b < line + 20; b += 30) g.fillRect(a, b, 10, 16); x += w + r.range(-14, 26); } });
  // The park: grass, a path, and trees from the far edge to the near one, each lit from the upper left.
  const grass = g.createLinearGradient(0, line + 16, 0, H); grass.addColorStop(0, '#8d9465'); grass.addColorStop(0.4, '#747c48'); grass.addColorStop(1, '#4d5630'); g.fillStyle = grass; g.fillRect(0, line + 16, W, H);
  g.fillStyle = '#c9bd9f'; g.beginPath(); g.moveTo(W * 0.3, H); g.bezierCurveTo(W * 0.42, H * 0.8, W * 0.7, H * 0.72, W * 0.6, line + 40); g.lineTo(W * 0.612, line + 40); g.bezierCurveTo(W * 0.75, H * 0.72, W * 0.5, H * 0.82, W * 0.4, H); g.fill();
  const hues = [[150, 84, 30], [186, 128, 44], [118, 56, 32], [158, 140, 58], [92, 104, 54], [196, 152, 66], [128, 98, 46]];
  for (let row = 0; row < 5; row++) for (let i = 0; i < 17 - row * 2; i++) {
    const size = 60 + row * 34, x = r() * W, y = line + 6 + row * H * 0.088, [cr, cg, cb] = r.pick(hues), air = 0.42 - row * 0.09;
    g.fillStyle = 'rgba(50,46,30,.35)'; g.beginPath(); g.ellipse(x + size * 0.3, y + size * 1.32, size * 0.9, size * 0.16, 0, 0, 7); g.fill();
    g.fillStyle = '#4b3f35'; g.fillRect(x - size * 0.05, y + size * 0.4, size * 0.1, size * 0.92);
    for (let k = 0; k < 74; k++) { const a = r() * 6.3, e = Math.sqrt(r()), u = Math.cos(a) * e, v = Math.sin(a) * e, light = 0.78 - 0.34 * v - 0.2 * u + r.range(-0.12, 0.12), c = [cr, cg, cb].map((q, n) => Math.round((q * light) * (1 - air) + [196, 206, 210][n] * air)); g.fillStyle = `rgb(${c})`; g.beginPath(); g.ellipse(x + u * size * 0.86, y + v * size * 0.78, size * r.range(0.09, 0.2), size * r.range(0.07, 0.14), r() * 3, 0, 7); g.fill(); }
  }
}

/** Behind a kitchen: the last light over the roofs, and the windows of people who are at home. */
function view_evening(g, W, H) {
  const r = random('evening'), line = H * 0.52;
  const sky = g.createLinearGradient(0, 0, 0, line); sky.addColorStop(0, '#22324f'); sky.addColorStop(0.55, '#4f6484'); sky.addColorStop(0.85, '#a38a8a'); sky.addColorStop(1, '#d9a27c'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  hazy(g, W, H, 14, (g) => { for (let i = 0; i < 12; i++) { g.fillStyle = `rgba(${r.chance(0.5) ? '214,150,130' : '70,84,112'},.35)`; g.beginPath(); g.ellipse(r() * W, r.range(0.4, 0.95) * line, r.range(140, 420), r.range(7, 20), -0.03, 0, 7); g.fill(); } });
  const houses = (base, tone, lit, scale) => { for (let x = -60; x < W;) { const w = r.range(150, 260) * scale, h = r.range(120, 230) * scale, top = base - h; g.fillStyle = tone; g.beginPath(); g.moveTo(x, H); g.lineTo(x, top); g.lineTo(x + w / 2, top - w * 0.32); g.lineTo(x + w, top); g.lineTo(x + w, H); g.fill(); g.fillRect(x + w * 0.68, top - w * 0.36, 20 * scale, 60 * scale); for (let b = top + 26 * scale; b < H; b += 74 * scale) for (let a = x + 20 * scale; a < x + w - 34 * scale; a += 52 * scale) { if (r.chance(lit)) { g.fillStyle = r.pick(['#f3c26b', '#eaa94e', '#ffd894', '#d98f3e']); g.fillRect(a, b, 25 * scale, 38 * scale); g.fillStyle = tone; g.fillRect(a + 11.5 * scale, b, 2.4 * scale, 38 * scale); } else { g.fillStyle = 'rgba(110,130,165,.22)'; g.fillRect(a, b, 25 * scale, 38 * scale); } } x += w + r.range(-6, 30); } };
  houses(line + 60, '#3a4157', 0.22, 0.6); houses(line + 210, '#1f2433', 0.34, 1.05);
  g.strokeStyle = '#141824'; g.lineCap = 'round'; const twig = (x, y, a, l, t) => { if (l < 14) return; const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l; g.lineWidth = t; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke(); twig(ex, ey, a - r.range(0.2, 0.6), l * r.range(0.6, 0.82), t * 0.66); twig(ex, ey, a + r.range(0.2, 0.6), l * r.range(0.6, 0.82), t * 0.66); }; twig(W * 0.72, H, -1.62, H * 0.17, 16);
}

export default { view_yard, view_park, view_evening };
