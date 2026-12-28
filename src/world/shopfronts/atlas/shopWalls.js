// Back walls of shops, seen dimly through their windows: shelves full of whatever is sold there.
import { barrel, books, BRASS, CLOTH, disc, fill, frame, key, lampPools, LEATHER, loaf, ring, shelves, text, tiles, W, wall, washer } from './brushes.js';

export const SHOP_WALLS = {
  bakery(g, r) {
    tiles(g, '#efe6d2', '#c9bda4', 15, 7.5);
    shelves(g, r, { x: 24, w: 400, y: 50, rows: 4, pitch: 46, uprights: 3 }, (x, f, room, left) => {
      const w = Math.min(left, r.range(16, 30));
      if (w > 9) loaf(g, r, x, f, w);
      return Math.max(6, w);
    });
    for (let i = 0; i < 3; i++) {
      const x = 40 + i * 132;
      barrel(g, '#9a6b36', x, 276, 78, 46);
      for (let k = 0; k < 9; k++) {
        g.save();
        g.translate(x + 8 + k * 7.5, 280);
        g.rotate(r.range(-0.16, 0.16));
        const s = g.createLinearGradient(-4, 0, 4, 0);
        s.addColorStop(0, '#7e471d');
        s.addColorStop(0.5, '#dfa653');
        s.addColorStop(1, '#7e471d');
        g.fillStyle = s;
        g.beginPath();
        g.ellipse(0, -26, 4.2, 32, 0, 0, 7);
        g.fill();
        g.restore();
      }
      fill(g, '#7c5226', x, 290, 78, 3);
    }
    fill(g, '#2f2a27', 452, 58, 160, 92);
    fill(g, '#6d4a22', 448, 54, 168, 4);
    text(g, 'today', 'italic 22px "Snell Roundhand"', '#efe9da', 532, 76);
    for (let i = 0; i < 4; i++) {
      fill(g, 'rgba(240,235,220,.7)', 466, 94 + i * 12, r.range(60, 92), 2);
      fill(g, 'rgba(240,235,220,.7)', 578, 94 + i * 12, 18, 2);
    }
    fill(g, '#4a4643', 456, 180, 150, 130);
    fill(g, '#26211f', 470, 200, 122, 44);
    fill(g, 'rgba(255,140,40,.75)', 474, 226, 114, 15);
    fill(g, '#26211f', 470, 256, 122, 44);
    fill(g, '#b9b4ac', 480, 194, 102, 3);
    fill(g, '#b9b4ac', 480, 250, 102, 3);
    lampPools(g, [120, 320, 530]);
  },
  keys(g, r) {
    wall(g, '#8c6a45', '#6f5033');
    for (let y = 10; y < 220; y += 5) for (let x = 8; x < W; x += 5) fill(g, 'rgba(40,20,8,.35)', x, y, 1, 1);
    for (let row = 0; row < 11; row++)
      for (let i = 0; i < 46; i++) if (r.chance(0.9)) key(g, r.pick(BRASS), 24 + i * 13 + r.range(-0.6, 0.6), 22 + row * 17, r.range(0.85, 1.12));
    fill(g, '#4e3420', 0, 214, W, 125);
    for (let row = 0; row < 4; row++)
      for (let i = 0; i < 16; i++) {
        fill(g, '#6b4a2d', 6 + i * 39.5, 222 + row * 28, 36, 24);
        fill(g, 'rgba(255,220,170,.15)', 6 + i * 39.5, 222 + row * 28, 36, 1.5);
        disc(g, '#c79a3e', 24 + i * 39.5, 234 + row * 28, 2);
        fill(g, '#e9dfc4', 14 + i * 39.5, 226 + row * 28, 20, 4);
      }
    lampPools(g, [110, 320, 530]);
  },
  laundry(g, r) {
    tiles(g, '#dfe9e8', '#a9bcbf', 15, 15);
    fill(g, '#4b7f92', 0, 118, W, 10);
    fill(g, '#f3efe2', 0, 128, W, 3);
    for (let i = 0; i < 8; i++) {
      washer(g, 12 + i * 78, 214, 72);
      washer(g, 12 + i * 78, 134, 64, '#cfd8d8');
    }
    for (let i = 0; i < 26; i++) {
      const c = r.pick(['#d8672f', '#2f6f8f', '#e0b83a', '#efe9dd', '#4d8a5a']);
      barrel(g, c, 20 + i * 23.4, 78 - r.range(0, 5), 17, 34);
      fill(g, 'rgba(255,255,255,.75)', 23 + i * 23.4, 88, 11, 8);
    }
    fill(g, '#7d6a52', 12, 112, W - 24, 4);
    lampPools(g, [90, 250, 410, 570], 0.4);
  },
  law(g, r) {
    wall(g, '#3e2a1c', '#2e1f15');
    shelves(g, r, { x: 14, w: 250, y: 24, rows: 6, pitch: 46, board: '#3a2414', uprights: 2 }, books(r, LEATHER)(g));
    shelves(g, r, { x: 376, w: 250, y: 24, rows: 6, pitch: 46, board: '#3a2414', uprights: 2 }, books(r, ['#6e3524', '#6e3524', '#5b2a1c', '#7a5230'])(g));
    fill(g, '#4d3423', 264, 16, 112, 310);
    frame(
      g,
      284,
      40,
      72,
      92,
      (x, y, w, h) => {
        // The founder, whose beard is as long as his contracts.
        const c = x + w / 2, eye = y + 25;
        fill(g, '#463b2c', x, y, w, h);
        disc(g, '#6f5f46', c, y + 30, 25, 28);
        disc(g, '#211e1c', c, y + h + 8, 31, 36);
        fill(g, '#efeadd', c - 5, y + 44, 10, 13);
        disc(g, '#b9b1a2', c, y + 21, 13.5, 13);
        disc(g, '#c79f80', c, y + 27, 10, 13);
        disc(g, '#cfc7b8', c, y + 41, 10, 12);
        fill(g, '#8a6a52', c - 1, eye + 2, 2.4, 6);
        fill(g, '#9d9485', c - 6, y + 34, 12, 2.4);
        for (const q of [-4.5, 4.5]) {
          fill(g, '#a79e8f', c + q - 3, eye - 3.4, 6, 1.6);
          fill(g, '#2c211a', c + q - 1.4, eye, 2.8, 2);
        }
      },
      '#a57f36',
    );
    frame(g, 290, 150, 60, 44, (x, y, w, h) => {
      for (let i = 0; i < 6; i++) fill(g, '#8d8676', x, y + i * 4.6, w * r.range(0.7, 1), 1.1);
    });
    // The clerk's desk, with a banker's lamp shining on it.
    fill(g, '#65432a', 266, 262, 108, 77);
    fill(g, '#9a6b3d', 258, 257, 124, 6);
    fill(g, '#e8e0cc', 274, 254, 24, 3);
    fill(g, '#e8e0cc', 342, 254, 26, 3);
    const shine = g.createRadialGradient(320, 243, 2, 320, 246, 40);
    shine.addColorStop(0, 'rgba(255,226,150,.75)');
    shine.addColorStop(1, 'rgba(255,214,130,0)');
    g.fillStyle = shine;
    g.fillRect(276, 236, 88, 26);
    fill(g, '#c79a3e', 318.7, 222, 2.6, 34);
    disc(g, '#c79a3e', 320, 256, 11, 2.4);
    g.fillStyle = '#2f7a50';
    g.beginPath();
    g.ellipse(320, 237, 22, 11, 0, Math.PI, 0);
    g.fill();
    fill(g, '#f4dc98', 299, 236, 42, 2);
    lampPools(g, [130, 320, 510], 0.35);
  },
  stationery(g, r) {
    wall(g, '#b9c6b8', '#93a394');
    shelves(g, r, { x: 20, w: 370, y: 34, rows: 6, pitch: 44, board: '#e9e4d3', uprights: 6 }, (x, f, room, left) => {
      const w = Math.min(left, r.range(14, 30)), n = r.int(2, 7), c = r.pick(['#f3ead2', '#d9b765', '#c9d6cf', '#c4756a', '#7f9bb0', '#efe9dd', '#38485e']);
      for (let i = 0; i < n; i++) {
        fill(g, c, x, f - (i + 1) * 4.4, w, 3.7);
        fill(g, 'rgba(0,0,0,.18)', x, f - i * 4.4 - 1, w, 1);
      }
      return w;
    });
    fill(g, '#efeadb', 412, 26, 206, 176);
    for (let i = 0; i < 6; i++)
      for (let k = 0; k < 7; k++) {
        const x = 416 + k * 28.6, y = 30 + i * 28.6;
        fill(g, '#4e5a50', x, y, 26, 26);
        for (let n = 0; n < 5; n++)
          if (r.chance(0.7)) {
            disc(g, r.pick(['#efe7d2', '#d8c49a', '#c9756a', '#a8bcc8']), x + 5 + (n % 3) * 7.5, y + 20 - Math.floor(n / 3) * 7, 3.6);
            disc(g, 'rgba(0,0,0,.4)', x + 5 + (n % 3) * 7.5, y + 20 - Math.floor(n / 3) * 7, 1.3);
          }
      }
    fill(g, '#6b5136', 408, 216, 214, 123);
    for (let i = 0; i < 6; i++) {
      fill(g, '#80633f', 414, 222 + i * 19, 202, 16);
      fill(g, '#d9b765', 500, 228 + i * 19, 30, 3);
    }
    lampPools(g, [110, 300, 515]);
  },
  phones(g, r) {
    wall(g, '#6f5a92', '#4a3c66');
    for (let i = 0; i < 11; i++)
      for (let k = 0; k < 4; k++) {
        const x = 20 + i * 37, y = 30 + k * 62, c = r.pick(['#2e3b52', '#3c3c3c', '#a93a3a', '#d8d4c8', '#3b6b58', '#d9a03a', '#7d8a94']);
        fill(g, 'rgba(0,0,0,.35)', x + 2, y + 3, 19, 44);
        g.fillStyle = c;
        g.beginPath();
        g.roundRect(x, y, 19, 44, 6);
        g.fill();
        fill(g, '#a8c08a', x + 3, y + 7, 13, 11);
        for (let n = 0; n < 12; n++) fill(g, 'rgba(255,255,255,.65)', x + 3.4 + (n % 3) * 4.6, y + 23 + Math.floor(n / 3) * 4.6, 3, 2.4);
        fill(g, '#f7e04b', x + 1, y + 48, 17, 7);
      }
    for (const [x, y, c, a, b] of [
      [446, 26, '#e8432e', 'MONO', '1.99'], [540, 26, '#f3c02f', 'POLY', '3.99'], [446, 150, '#2aa198', 'LOGO', '0.99'], [540, 150, '#d94f8a', 'VIBRA', '5.00'],
    ]) {
      fill(g, 'rgba(0,0,0,.3)', x + 3, y + 4, 84, 112);
      fill(g, c, x, y, 84, 112);
      text(g, a, '900 24px "Arial Black"', '#fff', x + 42, y + 32);
      disc(g, '#fff', x + 42, y + 76, 25);
      text(g, b, '900 17px "Arial Black"', c, x + 42, y + 77);
    }
    fill(g, '#cfc9da', 0, 288, W, 51);
    lampPools(g, [110, 320, 530], 0.4);
  },
  deli(g, r) {
    tiles(g, '#f1ece0', '#b9b2a2', 15, 7.5);
    fill(g, '#8e3427', 0, 6, W, 9);
    fill(g, '#8a8a86', 20, 34, 340, 3);
    for (let i = 0; i < 15; i++) {
      const x = 32 + i * 22;
      fill(g, '#7a7a76', x, 36, 1, 8);
      if (i % 3 === 0) {
        const s = g.createRadialGradient(x - 3, 66, 3, x, 72, 26);
        s.addColorStop(0, '#c9705a');
        s.addColorStop(1, '#6b2c1f');
        g.fillStyle = s;
        g.beginPath();
        g.ellipse(x, 74, 10, 28, 0, 0, 7);
        g.fill();
      } else for (let k = 0; k < 4; k++) disc(g, k % 2 ? '#8c3a2a' : '#7a2f22', x + (k % 2 ? 1.5 : -1.5), 52 + k * 13, 4.4, 7.4);
    }
    shelves(g, r, { x: 376, w: 244, y: 30, rows: 6, pitch: 44, board: '#d9d2c0', uprights: 2 }, (x, f) => {
      const c = r.pick(['#2f5f8a', '#c0392b', '#e0b83a', '#3f7a52', '#e8e2d2']);
      barrel(g, c, x, f - 20, 14, 20);
      fill(g, 'rgba(255,250,235,.85)', x, f - 14, 14, 7);
      if (r.chance(0.6)) {
        barrel(g, c, x + 1, f - 36, 13, 16);
      }
      return 14;
    });
    fill(g, '#dfe3e2', 20, 200, 330, 139);
    fill(g, '#20282a', 28, 208, 314, 60);
    for (let i = 0; i < 10; i++) {
      fill(g, '#efeae0', 34 + i * 31, 250, 27, 8);
      disc(g, r.pick(['#c9705a', '#e8d5a0', '#8c3a2a', '#e6b7a2', '#f0e6c0']), 47 + i * 31, 244, 12, 8);
    }
    lampPools(g, [100, 270, 500]);
  },
  optician(g, r) {
    wall(g, '#dfe3e4', '#b8bfc2');
    for (const x0 of [18, 432])
      for (let k = 0; k < 7; k++) {
        fill(g, '#f7f3e6', x0, 26 + k * 34, 190, 28);
        fill(g, 'rgba(120,130,135,.6)', x0, 54 + k * 34, 190, 3);
        for (let i = 0; i < 5; i++) {
          const x = x0 + 20 + i * 37, y = 43 + k * 34, c = r.pick(['#241d1a', '#6b3a1f', '#8f1f24', '#2c3f5c', '#a5a5a0', '#c79a3e']);
          ring(g, c, x - 6, y, 5, 1.6);
          ring(g, c, x + 6, y, 5, 1.6);
          fill(g, c, x - 1.4, y - 2, 2.8, 1.3);
        }
      }
    fill(g, '#fdfcf6', 262, 24, 116, 206);
    fill(g, '#2c2f33', 262, 24, 116, 3);
    ['I', 'A M', 'N O T', 'A R O B', 'O T I P R O', 'M I S E Y O U'].forEach((t, i) =>
      text(g, t, `700 ${[42, 30, 23, 17, 12, 9][i]}px "Arial"`, '#1d1d1f', 320, [54, 95, 128, 156, 180, 200][i]),
    );
    fill(g, '#8b9296', 0, 280, W, 59);
    lampPools(g, [112, 320, 528], 0.3);
  },
  bar(g, r) {
    wall(g, '#2b211a', '#1c1613');
    const glow = g.createLinearGradient(0, 40, 0, 200);
    glow.addColorStop(0, '#f1b45c');
    glow.addColorStop(1, '#8c4f1f');
    g.fillStyle = glow;
    g.fillRect(40, 36, W - 80, 164);
    for (let row = 0; row < 3; row++) {
      const f = 86 + row * 54;
      for (let x = 48; x < W - 56; ) {
        const w = r.range(6.5, 10), h = r.range(26, 40), c = r.pick(['#3a6b3f', '#7a3f16', '#d9cfa8', '#6b1f1c', '#25424f', '#c98a2b', '#e9e4d6']);
        g.globalAlpha = 0.9;
        barrel(g, c, x, f - h * 0.66, w, h * 0.66);
        barrel(g, c, x + w * 0.32, f - h, w * 0.36, h * 0.36);
        g.globalAlpha = 1;
        fill(g, 'rgba(245,238,215,.85)', x + 0.6, f - h * 0.45, w - 1.2, h * 0.2);
        x += w + r.range(1, 4);
      }
      fill(g, '#4a2f1b', 36, f, W - 72, 5);
    }
    for (const x of [36, 224, 412, W - 42]) fill(g, '#3c2717', x, 20, 8, 200);
    fill(g, '#4b2d18', 0, 226, W, 113);
    fill(g, '#8a5a30', 0, 222, W, 8);
    for (let i = 0; i < 8; i++) {
      fill(g, '#5f3b21', 8 + i * 80, 242, 68, 84);
      fill(g, 'rgba(0,0,0,.3)', 14 + i * 80, 248, 56, 72);
    }
    for (let i = 0; i < 4; i++) {
      fill(g, '#d5b25a', 250 + i * 30, 198, 5, 26);
      disc(g, '#e6cb80', 252.5 + i * 30, 197, 5);
    }
    lampPools(g, [130, 320, 510], 0.25);
  },
  tailor(g, r) {
    wall(g, '#46564c', '#354239');
    for (let i = 0; i < 8; i++) {
      fill(g, 'rgba(0,0,0,.18)', 8 + i * 80, 210, 66, 110);
      fill(g, 'rgba(255,255,255,.06)', 11 + i * 80, 213, 60, 104);
    }
    fill(g, '#caa24d', 24, 52, 250, 3);
    for (let i = 0; i < 17; i++) {
      const x = 30 + i * 14.4, c = r.pick(['#24282f', '#3b3f45', '#4a3a2e', '#5b6470', '#2c3a33', '#7c6f5d']);
      fill(g, '#bfae8a', x + 5, 46, 1.4, 12);
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(x, 66);
      g.lineTo(x + 6.5, 58);
      g.lineTo(x + 13, 66);
      g.lineTo(x + 12.4, 172);
      g.lineTo(x + 0.6, 172);
      g.fill();
      fill(g, 'rgba(255,255,255,.1)', x + 2, 68, 1.5, 100);
    }
    shelves(g, r, { x: 300, w: 190, y: 34, rows: 6, pitch: 32, board: '#3a2a1c', uprights: 3 }, (x, f, room, left) => {
      const w = Math.min(left, 27);
      const n = 4;
      for (let i = 0; i < n; i++) {
        fill(g, r.pick(CLOTH), x, f - (i + 1) * 5.4, w, 4.9);
        fill(g, 'rgba(0,0,0,.25)', x, f - i * 5.4 - 1, w, 0.9);
      }
      return w;
    });
    frame(
      g,
      516,
      30,
      96,
      220,
      (x, y, w, h) => {
        const s = g.createLinearGradient(x, y, x + w, y + h);
        s.addColorStop(0, '#c5cfca');
        s.addColorStop(0.5, '#7f8d87');
        s.addColorStop(1, '#4d5a54');
        g.fillStyle = s;
        g.fillRect(x - 5, y - 5, w + 10, h + 10);
      },
      '#a57f36',
    );
    fill(g, '#57402a', 290, 252, 210, 87);
    fill(g, '#7d5c3a', 286, 248, 218, 6);
    lampPools(g, [140, 395, 560], 0.4);
  },
};
