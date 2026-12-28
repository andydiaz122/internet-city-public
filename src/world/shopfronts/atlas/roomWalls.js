// Back walls of rooms that could belong to anybody: books, pictures, maps, a parlour, a hall, an empty shop.
import { barrel, books, CLOTH, disc, fill, frame, H, lampPools, LEATHER, ring, shelves, W, wall } from './brushes.js';

export const ROOM_WALLS = {
  books(g, r) {
    wall(g, '#4a3524', '#37271a');
    shelves(
      g,
      r,
      { x: 12, w: W - 24, y: 20, rows: 7, pitch: 43, board: '#5e412a', uprights: 6 },
      books(r, [...LEATHER, ...CLOTH, '#d9d2bf', '#e4c77d', '#b5443a', '#2f6f6a'])(g),
    );
    g.strokeStyle = '#a87a45';
    g.lineWidth = 4;
    for (const d of [0, 34]) {
      g.beginPath();
      g.moveTo(430 + d, 330);
      g.lineTo(462 + d * 0.8, 12);
      g.stroke();
    }
    g.lineWidth = 3;
    for (let i = 0; i < 10; i++) {
      const k = i / 10;
      g.beginPath();
      g.moveTo(432 + k * 32, 314 - k * 304);
      g.lineTo(464 + k * 25, 314 - k * 304);
      g.stroke();
    }
    lampPools(g, [110, 320, 530]);
  },
  gallery(g, r) {
    wall(g, '#eeeae2', '#cfc9bf');
    const marks = [
      (x, y, w, h) => {
        for (let i = 0; i < 9; i++)
          fill(g, r.pick(['#1f2a38', '#c8552f', '#e3b83c', '#dcd6c8', '#4f7a72']), x + (i % 3) * (w / 3), y + Math.floor(i / 3) * (h / 3), w / 3, h / 3);
      },
      (x, y, w, h) => {
        fill(g, '#26323a', x, y, w, h);
        disc(g, '#e9c66a', x + w * 0.62, y + h * 0.36, w * 0.17);
        fill(g, '#c9613a', x, y + h * 0.66, w, h * 0.34);
      },
      (x, y, w, h) => {
        fill(g, '#e6e0d0', x, y, w, h);
        g.strokeStyle = '#1e1e1e';
        g.lineWidth = 2;
        for (let i = 0; i < 7; i++) {
          g.beginPath();
          g.moveTo(x + 6, y + 10 + i * 14);
          g.bezierCurveTo(x + w * 0.3, y + r.range(0, h), x + w * 0.7, y + r.range(0, h), x + w - 6, y + 10 + i * 14);
          g.stroke();
        }
      },
    ];
    [[54, 60, 130, 120], [250, 44, 140, 160], [456, 64, 132, 116]].forEach(([x, y, w, h], i) => frame(g, x, y, w, h, marks[i], '#2b2b2b'));
    fill(g, '#9d968a', 0, 318, W, 21);
    fill(g, '#3a3835', 250, 268, 140, 9);
    fill(g, '#3a3835', 262, 277, 5, 42);
    fill(g, '#3a3835', 373, 277, 5, 42);
    lampPools(g, [119, 320, 522], 0.6);
  },
  workshop(g, r) {
    wall(g, '#a39b8c', '#7a7266');
    fill(g, '#c4a06a', 20, 26, 330, 160);
    for (let y = 32; y < 184; y += 7) for (let x = 26; x < 348; x += 7) fill(g, 'rgba(60,35,10,.4)', x, y, 1.3, 1.3);
    for (let i = 0; i < 26; i++) {
      const x = 34 + (i % 13) * 24, y = 40 + Math.floor(i / 13) * 74, c = r.pick(['#b23a2e', '#3b5f7d', '#2b2b2b', '#d9a03a']);
      if (i % 4 === 0) {
        ring(g, '#8f9496', x + 6, y + 8, 7, 3);
        fill(g, '#8f9496', x + 4, y + 15, 4, 36);
      } else {
        fill(g, '#a9aeb0', x + 5, y, 3, 26);
        fill(g, c, x + 2.5, y + 24, 8, 26);
      }
    }
    for (const [cx, cy] of [[430, 92], [560, 92]]) {
      ring(g, '#1d1d1f', cx - 30, cy + 20, 29, 4);
      ring(g, '#1d1d1f', cx + 40, cy + 20, 29, 4);
      g.strokeStyle = r.pick(['#b5442f', '#2f6f6a', '#e0b83a']);
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(cx - 30, cy + 20);
      g.lineTo(cx - 12, cy - 18);
      g.lineTo(cx + 28, cy - 20);
      g.lineTo(cx + 2, cy + 20);
      g.closePath();
      g.moveTo(cx - 16, cy - 28);
      g.lineTo(cx + 2, cy + 20);
      g.moveTo(cx + 24, cy - 34);
      g.lineTo(cx + 40, cy + 20);
      g.stroke();
    }
    fill(g, '#6b4a2d', 10, 226, W - 20, 13);
    fill(g, '#4a331f', 24, 239, 12, 100);
    fill(g, '#4a331f', W - 36, 239, 12, 100);
    for (let i = 0; i < 12; i++)
      barrel(g, r.pick(['#b23a2e', '#3b5f7d', '#d9a03a', '#7d8a86', '#3f6b4a']), 40 + i * 48, 226 - r.range(12, 30), r.range(16, 34), 30);
    fill(g, '#3a3f42', 60, 254, 150, 72);
    for (let i = 0; i < 4; i++) fill(g, '#9ba1a3', 66, 262 + i * 17, 138, 2);
    lampPools(g, [130, 330, 520], 0.4);
  },
  records(g, r) {
    wall(g, '#3a3f3a', '#272b28');
    for (let k = 0; k < 4; k++)
      for (let i = 0; i < 14; i++) {
        const x = 16 + i * 44, y = 18 + k * 46, c = r.pick(CLOTH), d = r.pick(['#efe6cf', '#1f1f1f', '#d9a03a', '#c4574a', '#dcd6c8']);
        fill(g, 'rgba(0,0,0,.4)', x + 2, y + 2, 38, 38);
        fill(g, c, x, y, 38, 38);
        const t = r.int(0, 3);
        if (t === 0) disc(g, d, x + 19, y + 19, 11);
        else if (t === 1) fill(g, d, x, y + 24, 38, 8);
        else if (t === 2) {
          fill(g, d, x + 5, y + 5, 28, 4);
          fill(g, d, x + 5, y + 12, 18, 4);
        } else {
          g.fillStyle = d;
          g.beginPath();
          g.moveTo(x, y + 38);
          g.lineTo(x + 38, y);
          g.lineTo(x + 38, y + 38);
          g.fill();
        }
      }
    fill(g, '#6b4a2d', 0, 226, W, 113);
    for (let i = 0; i < 8; i++) {
      fill(g, '#241a12', 6 + i * 80, 214, 70, 30);
      for (let n = 0; n < 24; n++) fill(g, r.pick([...CLOTH, '#efe6cf', '#e8e0c8']), 8 + i * 80 + n * 2.8, 212 + r.range(0, 5), 2.2, 30);
      fill(g, '#80593a', 4 + i * 80, 240, 74, 90);
      fill(g, 'rgba(0,0,0,.2)', 4 + i * 80, 326, 74, 4);
    }
    lampPools(g, [110, 320, 530], 0.4);
  },
  empty(g, r) {
    wall(g, '#a69c8b', '#867c6d');
    for (let i = 0; i < 26; i++) {
      g.globalAlpha = 0.12;
      disc(g, r.pick(['#5d5246', '#cfc6b3']), r.range(0, W), r.range(0, H), r.range(20, 80), r.range(12, 50));
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 5; i++) fill(g, 'rgba(215,205,185,.55)', 40 + i * 118, 40, 92, 120);
    for (let i = 0; i < 40; i++) fill(g, '#5b5348', r.range(20, 620), r.range(40, 200), 1.4, 1.4);
    g.fillStyle = '#b6ab97';
    g.beginPath();
    g.moveTo(372, 339);
    g.lineTo(400, 236);
    g.lineTo(520, 228);
    g.lineTo(566, 339);
    g.fill();
    g.strokeStyle = 'rgba(70,60,48,.35)';
    g.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.moveTo(412 + i * 22, 236);
      g.lineTo(404 + i * 30, 339);
      g.stroke();
    }
    g.strokeStyle = '#8d6c42';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(150, 336);
    g.lineTo(186, 60);
    g.moveTo(204, 336);
    g.lineTo(226, 60);
    g.stroke();
    g.lineWidth = 3.5;
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.moveTo(154 + i * 3.8, 306 - i * 29);
      g.lineTo(206 + i * 2.4, 306 - i * 29);
      g.stroke();
    }
    fill(g, '#241f1a', 319, 0, 1.6, 74);
    disc(g, '#fff3cf', 320, 80, 6, 8);
    lampPools(g, [320], 0.45);
  },
  parlour(g, r) {
    wall(g, '#7f8a72', '#6b7560');
    for (let y = 0; y < 250; y += 22)
      for (let x = (y / 22) % 2 ? 11 : 0; x < W; x += 22) {
        disc(g, 'rgba(215,205,160,.3)', x, y, 4.5, 6.5);
        disc(g, 'rgba(60,70,50,.35)', x, y, 1.8, 3);
      }
    fill(g, '#e4dcc8', 0, 250, W, 6);
    fill(g, '#d8cfb9', 0, 256, W, 83);
    for (const [x, y, w, h, c] of [[60, 60, 84, 64, '#8aa0a8'], [168, 48, 52, 70, '#b98a5a'], [408, 56, 96, 70, '#6d7f5a'], [530, 72, 50, 44, '#a85f4a']])
      frame(
        g,
        x,
        y,
        w,
        h,
        (a, b, m, n) => {
          fill(g, c, a, b, m, n);
          fill(g, 'rgba(40,50,40,.5)', a, b + n * 0.6, m, n * 0.4);
          disc(g, 'rgba(250,235,190,.7)', a + m * 0.7, b + n * 0.3, 5);
        },
        '#8d6a34',
      );
    fill(g, '#efe9dc', 246, 150, 148, 189);
    fill(g, '#1c1714', 276, 196, 88, 143);
    fill(g, 'rgba(255,130,40,.6)', 292, 300, 56, 39);
    fill(g, '#dcd3c0', 238, 142, 164, 11);
    frame(
      g,
      268,
      40,
      104,
      92,
      (x, y, w, h) => {
        const s = g.createLinearGradient(x, y, x + w, y + h);
        s.addColorStop(0, '#d5dcd6');
        s.addColorStop(1, '#7f8c86');
        g.fillStyle = s;
        g.fillRect(x - 5, y - 5, w + 10, h + 10);
      },
      '#b08a3c',
    );
    shelves(g, r, { x: 470, w: 150, y: 146, rows: 4, pitch: 44, board: '#5e412a', uprights: 1 }, books(r, [...LEATHER, ...CLOTH])(g));
    fill(g, '#7a5a34', 78, 236, 88, 6);
    fill(g, '#7a5a34', 84, 242, 5, 97);
    fill(g, '#7a5a34', 156, 242, 5, 97);
    fill(g, '#b9b09a', 119, 206, 5, 30);
    g.fillStyle = '#ffe3a3';
    g.beginPath();
    g.moveTo(104, 206);
    g.lineTo(112, 176);
    g.lineTo(132, 176);
    g.lineTo(140, 206);
    g.fill();
    lampPools(g, [122, 320], 0.5);
  },
  maps(g, r) {
    wall(g, '#c9c2ae', '#a19a86');
    for (const [x, y, w, h, sea] of [[30, 26, 250, 150, '#9fc0c9'], [310, 26, 140, 170, '#d8d2b8'], [474, 26, 142, 120, '#a9c7c4']]) {
      fill(g, 'rgba(0,0,0,.3)', x + 3, y + 4, w, h);
      fill(g, sea, x, y, w, h);
      for (let i = 0; i < 7; i++) {
        g.fillStyle = r.pick(['#d9cf9a', '#b9c98a', '#e2b98a', '#cfa7a0', '#a8bd8c']);
        g.beginPath();
        const cx = x + r.range(26, w - 26), cy = y + r.range(24, h - 24);
        for (let a = 0; a < 13; a++) {
          const q = r.range(9, 25), t = (a / 13) * 6.28;
          g.lineTo(cx + Math.cos(t) * q * 1.35, cy + Math.sin(t) * q);
        }
        g.fill();
        g.strokeStyle = 'rgba(90,70,50,.4)';
        g.lineWidth = 0.8;
        g.stroke();
      }
      g.strokeStyle = 'rgba(60,80,90,.35)';
      g.lineWidth = 0.6;
      for (let i = 1; i < 6; i++) {
        g.beginPath();
        g.moveTo(x + (w * i) / 6, y);
        g.lineTo(x + (w * i) / 6, y + h);
        g.moveTo(x, y + (h * i) / 6);
        g.lineTo(x + w, y + (h * i) / 6);
        g.stroke();
      }
      fill(g, '#4b3421', x - 3, y - 5, w + 6, 6);
      fill(g, '#4b3421', x - 3, y + h, w + 6, 5);
    }
    fill(g, '#5e4327', 20, 222, 330, 117);
    for (let i = 0; i < 6; i++) {
      fill(g, '#785836', 26, 228 + i * 18, 318, 15);
      disc(g, '#d9b765', 120, 236 + i * 18, 2);
      disc(g, '#d9b765', 250, 236 + i * 18, 2);
    }
    for (const [x, c] of [[400, '#7fa9b8'], [470, '#c9a86a'], [545, '#8fb39a']]) {
      const s = g.createRadialGradient(x - 9, 236, 2, x, 248, 27);
      s.addColorStop(0, '#f5efd8');
      s.addColorStop(0.3, c);
      s.addColorStop(1, '#3d4a4c');
      g.fillStyle = s;
      g.beginPath();
      g.arc(x, 246, 25, 0, 7);
      g.fill();
      fill(g, '#5e4327', x - 3, 271, 6, 14);
      fill(g, '#5e4327', x - 14, 284, 28, 5);
    }
    fill(g, '#6b4a2d', 368, 289, 220, 8);
    fill(g, '#4e3420', 374, 297, 208, 42);
    lampPools(g, [150, 380, 545]);
  },
  news(g, r) {
    wall(g, '#d6cfc0', '#aaa292');
    for (let k = 0; k < 6; k++) {
      for (let i = 0; i < 21; i++) {
        const x = 16 + i * 29.2,
          y = 20 + k * 47,
          c = r.pick(['#b5443a', '#2f4d5a', '#e4c77d', '#efe9dd', '#3f6b4a', '#d8672f', '#1f1f1f', '#c9d6cf', '#8a5a7a']);
        fill(g, c, x, y, 26, 36);
        fill(g, 'rgba(255,255,255,.85)', x + 2, y + 3, 22, 5);
        fill(g, r.pick(['#c9a68a', '#7f9bb0', '#d9b765', '#5d6b3a']), x + 4, y + 12, 18, 16);
      }
      fill(g, '#6d5a42', 10, 48 + k * 47, W - 20, 11);
      fill(g, 'rgba(255,240,210,.25)', 10, 48 + k * 47, W - 20, 1.5);
    }
    lampPools(g, [110, 320, 530]);
  },
  hall(g, r) {
    wall(g, '#d5c8ab', '#b3a588');
    fill(g, '#5d4431', 0, 214, W, 125);
    for (let i = 0; i < 10; i++) {
      fill(g, 'rgba(0,0,0,.25)', 8 + i * 64, 226, 50, 96);
      fill(g, '#6f523b', 11 + i * 64, 229, 44, 90);
    }
    for (let i = 0; i < 11; i++) {
      fill(g, '#8d6c4a', 330 + i * 28, 318 - i * 25, 330 - i * 28, 5);
      fill(g, i % 2 ? '#4a3524' : '#54402c', 330 + i * 28, 323 - i * 25, 330 - i * 28, 21);
    }
    g.strokeStyle = '#3a2717';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(326, 250);
    g.lineTo(610, -4);
    g.stroke();
    g.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      g.beginPath();
      g.moveTo(334 + i * 20, 243 - i * 18);
      g.lineTo(334 + i * 20, 316 - i * 18);
      g.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const x = 34 + (i % 4) * 34, y = 92 + Math.floor(i / 4) * 44;
      fill(g, '#b08d4c', x, y, 30, 40);
      fill(g, '#2a2119', x + 6, y + 8, 18, 3);
      fill(g, '#efe7d2', x + 8, y + 24, 14, 7);
    }
    if (r.chance(1)) fill(g, '#efe9da', 66, 98, 9, 22);
    disc(g, '#fff0c4', 210, 34, 15, 11);
    fill(g, '#241f1a', 209, 0, 2, 24);
    lampPools(g, [210, 480], 0.5);
  },
  toys(g, r) {
    wall(g, '#f0d98a', '#d9b765');
    shelves(g, r, { x: 18, w: W - 36, y: 30, rows: 5, pitch: 54, board: '#fff7e0', uprights: 5 }, (x, f, room, left) => {
      const c = r.pick(['#d8432e', '#2f7f9f', '#3f8a5a', '#e07a2f', '#7a5aa0', '#f3efe0']), t = r.int(0, 4), w = Math.min(left, r.range(18, 30));
      if (t === 0) {
        disc(g, c, x + w / 2, f - w / 2, w / 2);
        disc(g, 'rgba(255,255,255,.4)', x + w * 0.36, f - w * 0.66, w * 0.12);
      } else if (t === 1) {
        barrel(g, c, x, f - w, w, w);
        fill(g, 'rgba(255,255,255,.85)', x + w * 0.25, f - w * 0.75, w * 0.5, w * 0.5);
      } else if (t === 2) {
        disc(g, '#8a5a34', x + w / 2, f - w * 0.42, w * 0.4, w * 0.42);
        disc(g, '#8a5a34', x + w / 2, f - w * 1.02, w * 0.3);
        disc(g, '#8a5a34', x + w * 0.26, f - w * 1.26, w * 0.1);
        disc(g, '#8a5a34', x + w * 0.74, f - w * 1.26, w * 0.1);
      } else if (t === 3) {
        fill(g, c, x, f - w * 0.5, w, w * 0.34);
        fill(g, c, x + w * 0.2, f - w * 0.8, w * 0.5, w * 0.34);
        disc(g, '#222', x + w * 0.22, f - w * 0.13, w * 0.13);
        disc(g, '#222', x + w * 0.78, f - w * 0.13, w * 0.13);
      } else for (let i = 0; i < 3; i++) fill(g, r.pick(['#d8432e', '#2f7f9f', '#3f8a5a', '#e07a2f']), x + i * 2, f - (i + 1) * 11, w - i * 4, 10.4);
      return w + 3;
    });
    lampPools(g, [110, 320, 530]);
  },
};
