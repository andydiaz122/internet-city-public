// Draws the picture sheet described in atlas.js. Runs once, when the first shop interior is needed.
import { random } from '../../geometry/random.js';
import { REGIONS, SHEET, WALLS } from './atlas.js';
import { ROOM_WALLS } from './atlas/roomWalls.js';
import { SHOP_WALLS } from './atlas/shopWalls.js';

const SPINES = ['#7a2f2a', '#2f4d5a', '#c9a24a', '#5d6b3a', '#d8cbb0', '#38485e', '#a8562f', '#8a8d86', '#4a3a5a', '#3c3c3c', '#b5443a', '#2f6f6a', '#e8dfc8'];

const PALE = ['#efe6cf', '#e3d3ac', '#d9dfd6', '#f3efe4', '#d8c9b0'];

const fill = (g, c, x, y, w, h) => {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
};

function fade(g, x0, y0, x1, y1, ...stops) {
  const s = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => s.addColorStop(i / (stops.length - 1), c));
  return s;
}

function speckle(g, r, w, h, n, dark = 0.12) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = r.chance(0.5) ? `rgba(0,0,0,${dark})` : `rgba(255,255,255,${dark})`;
    g.fillRect(r.range(0, w), r.range(0, h), r.range(0.6, 2.4), r.range(0.6, 1.6));
  }
}

function spines(g, r, w, h) {
  fill(g, '#1a1410', 0, 0, w, h);
  for (let x = 0; x < w; ) {
    const t = r.range(7, 19), top = r.range(0.02, 0.24) * h, c = r.pick(SPINES);
    g.fillStyle = c;
    g.fillRect(x, top, t, h - top);
    g.fillStyle = fade(g, x, 0, x + t, 0, 'rgba(0,0,0,.35)', 'rgba(255,255,255,.2)', 'rgba(0,0,0,.4)');
    g.fillRect(x, top, t, h - top);
    const ink = r.pick(['rgba(240,215,140,.9)', 'rgba(250,245,230,.9)', 'rgba(20,20,20,.7)']);
    fill(g, ink, x + 1, top + 6, t - 2, 1.6);
    fill(g, ink, x + 1, h - 12, t - 2, 1.6);
    if (t > 9) fill(g, ink, x + t / 2 - 1.3, top + h * 0.2, 2.6, h * r.range(0.25, 0.45));
    x += t + r.range(0, 1.2);
  }
}

const SMALL_PAINTERS = {
  plain(g, r, w, h) {
    fill(g, '#fff', 0, 0, w, h);
  },
  boards(g, r, w, h) {
    for (let i = 0; i < 6; i++) {
      fill(g, r.pick(['#8d6640', '#7c5836', '#9a7249', '#855f3b']), 0, (i * h) / 6, w, h / 6);
      for (let k = 0; k < 14; k++) fill(g, 'rgba(50,28,10,.14)', 0, (i * h) / 6 + r.range(0, h / 6), w, r.range(0.5, 1.4));
      fill(g, 'rgba(20,10,4,.6)', 0, (i * h) / 6, w, 1.4);
      fill(g, 'rgba(20,10,4,.6)', r.range(20, w - 20), (i * h) / 6, 1.4, h / 6);
    }
  },
  chequer(g, r, w, h) {
    const n = 6;
    for (let i = 0; i < n; i++)
      for (let k = 0; k < n; k++) {
        fill(g, (i + k) % 2 ? '#3b2c22' : '#dccfb4', (i * w) / n, (k * h) / n, w / n, h / n);
      }
    speckle(g, r, w, h, 500, 0.08);
    g.strokeStyle = 'rgba(96,82,66,.8)';
    for (let i = 0; i <= n; i++) {
      g.strokeRect((i * w) / n, -2, 0.01, h + 4);
      g.strokeRect(-2, (i * h) / n, w + 4, 0.01);
    }
  },
  machine(g, r, w, h) {
    fill(g, fade(g, 0, 0, w, 0, '#e9ecea', '#f6f7f4', '#cfd5d5'), 0, 0, w, h);
    fill(g, '#6f8a93', 8, 8, w - 16, 34);
    fill(g, '#20282b', 128, 15, 66, 20);
    g.font = '700 15px Menlo';
    g.fillStyle = '#ff9a3d';
    g.fillText('0:29', 142, 30);
    for (const x of [28, 58, 88]) {
      g.fillStyle = '#e8e8e4';
      g.beginPath();
      g.arc(x, 25, 9, 0, 7);
      g.fill();
      fill(g, '#555', x - 1, 17, 2, 8);
    }
    fill(g, '#d8432e', 212, 18, 20, 14);
    fill(g, 'rgba(0,0,0,.14)', 0, 46, w, 2);
    fill(g, '#b8c0c0', 12, 226, 60, 14);
  },
  net(g, r, w, h) {
    for (let x = 0; x < w; x += 2) {
      const s = 205 + Math.sin(x * 0.19) * 26 + Math.sin(x * 0.071 + 1) * 20;
      fill(g, `rgb(${s},${s - 6},${s - 20})`, x, 0, 2, h);
    }
    for (let y = h - 46; y < h - 6; y += 13)
      for (let x = (y / 13) % 2 ? 6 : 0; x < w; x += 13) {
        g.strokeStyle = 'rgba(120,110,90,.55)';
        g.lineWidth = 1.6;
        g.beginPath();
        g.arc(x, y, 4.6, 0, 7);
        g.stroke();
      }
    fill(g, 'rgba(90,80,65,.4)', 0, h - 3, w, 3);
  },
  drape(g, r, w, h) {
    for (let x = 0; x < w; x += 2) {
      const s = 0.62 + 0.3 * Math.sin(x * 0.13) + 0.1 * Math.sin(x * 0.31 + 2);
      g.fillStyle = `rgb(${235 * s},${228 * s},${214 * s})`;
      g.fillRect(x, 0, 2, h);
    }
    g.fillStyle = fade(g, 0, 0, 0, h, 'rgba(0,0,0,.4)', 'rgba(0,0,0,0)', 'rgba(0,0,0,.12)');
    g.fillRect(0, 0, w, h);
  },
  blind(g, r, w, h) {
    for (let y = 0; y < h; y += 9) {
      g.fillStyle = fade(g, 0, y, 0, y + 9, '#f0e9d8', '#cfc6b0', '#5e5648');
      g.fillRect(0, y, w, 9);
    }
    for (const x of [22, w - 24]) fill(g, '#b5a98e', x, 0, 2.4, h);
  },
  spines,
  spines2: spines,
  tins(g, r, w, h) {
    for (let i = 0; i < 5; i++) {
      const x = i * 100, c = ['#c0392b', '#2f5f8a', '#e0b83a', '#3f7a52', '#8c3a6a'][i];
      fill(g, c, x, 0, 100, h);
      fill(g, '#f6f0e0', x, 28, 100, 58);
      fill(g, c, x + 14, 34, 72, 4);
      g.fillStyle = '#2b2320';
      g.textAlign = 'center';
      g.font = '700 15px "Rockwell"';
      g.fillText(['UNREAD', 'BULK', 'OFFER', 'PRIZE', 'URGENT'][i], x + 50, 62);
      g.font = '9px "Gill Sans"';
      g.fillText(['in own juice', 'finest quality', 'act now', 'you have won', 'reply today'][i], x + 50, 77);
      fill(g, '#b9b4a8', x, 0, 100, 5);
      fill(g, '#b9b4a8', x, h - 5, 100, 5);
    }
  },
  sleeves(g, r, w, h) {
    for (let i = 0; i < 4; i++) {
      const x = i * 125, a = r.pick(SPINES), b = r.pick(PALE);
      fill(g, a, x, 0, 123, h);
      if (i % 4 === 0) {
        g.fillStyle = b;
        g.beginPath();
        g.arc(x + 62, 62, 36, 0, 7);
        g.fill();
        g.fillStyle = a;
        g.beginPath();
        g.arc(x + 62, 62, 14, 0, 7);
        g.fill();
      } else if (i % 4 === 1) for (let k = 0; k < 6; k++) fill(g, k % 2 ? b : '#d9a03a', x + 10 + k * 17, 20 + k * 6, 13, 90 - k * 10);
      else if (i % 4 === 2) {
        fill(g, b, x + 10, 12, 103, 12);
        fill(g, b, x + 10, 30, 60, 7);
        g.fillStyle = '#d8672f';
        g.beginPath();
        g.moveTo(x, h);
        g.lineTo(x + 62, 48);
        g.lineTo(x + 123, h);
        g.fill();
      } else {
        fill(g, fade(g, x, 0, x, h, '#e9b36a', '#c4574a', '#38485e'), x, 0, 123, h);
        g.fillStyle = '#f6e3b0';
        g.beginPath();
        g.arc(x + 62, 72, 22, 0, 7);
        g.fill();
      }
    }
  },
  crust(g, r, w, h) {
    fill(g, fade(g, 0, 0, 0, h, '#e0a04a', '#c17a30', '#7d441c'), 0, 0, w, h);
    speckle(g, r, w, h, 400, 0.13);
    g.strokeStyle = 'rgba(250,225,175,.85)';
    g.lineWidth = 6;
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.moveTo(16 + i * 30, 6);
      g.lineTo(30 + i * 30, 62);
      g.stroke();
    }
  },
  paper(g, r, w, h) {
    fill(g, '#f2eee2', 0, 0, w, h);
    for (let i = 0; i < 11; i++) fill(g, 'rgba(50,48,45,.72)', 14, 16 + i * 9, (w - 28) * (i % 5 === 4 ? 0.55 : r.range(0.86, 1)), 2.6);
  },
  wood(g, r, w, h) {
    fill(g, '#8a5f38', 0, 0, w, h);
    for (let i = 0; i < 70; i++) fill(g, r.chance(0.6) ? 'rgba(60,32,12,.18)' : 'rgba(255,220,170,.12)', 0, r.range(0, h), w, r.range(0.6, 2.6));
  },
  newspaper(g, r, w, h) {
    fill(g, '#e6dfcd', 0, 0, w, h);
    g.fillStyle = '#26231f';
    g.textAlign = 'center';
    g.font = '700 21px "Times New Roman"';
    g.fillText('The Daily Feed', w / 2, 24);
    fill(g, '#26231f', 8, 31, w - 16, 1.5);
    g.font = '700 15px "Times New Roman"';
    g.fillText('NOTHING HAPPENED', w / 2, 50);
    g.font = 'italic 10px "Times New Roman"';
    g.fillText('but everyone has a view', w / 2, 63);
    fill(g, '#8f897b', 10, 72, 66, 48);
    fill(g, '#5a554a', 16, 92, 30, 28);
    for (let c = 0; c < 3; c++)
      for (let i = 0; i < 26; i++) {
        const y = 74 + i * 5;
        if (c < 2 && y < 124) {
          if (c === 1) fill(g, 'rgba(40,38,34,.65)', 84, y, 66, 1.7);
          continue;
        }
        fill(g, 'rgba(40,38,34,.65)', 10 + c * 48, y, r.range(36, 43), 1.7);
      }
  },
  papers(g, r, w, h) {
    const page = w / 5, ink = '#2a2722', grey = 'rgba(40,38,34,.62)';
    const line = (text, x, y, size, font = '700 {}px "Times New Roman"', align = 'center') => {
      g.fillStyle = ink;
      g.textAlign = align;
      g.font = font.replace('{}', size);
      g.fillText(text, x, y);
    };
    const columns = (x, y, across, n, to = h - 7) => {
      for (let c = 0; c < n; c++) for (let at = y; at < to; at += 4.4) fill(g, grey, x + c * (across / n), at, (across / n - 5) * (r.chance(0.12) ? 0.6 : 1), 1.6);
    };
    for (let i = 0; i < 5; i++) {
      g.save();
      g.beginPath();
      g.rect(i * page, 0, page, h);
      g.clip();
      g.translate(i * page, 0);
      fill(g, ['#e6dfcd', '#e2dac4', '#e9e3d4', '#dfd6be', '#e8dcc6'][i], 0, 0, page, h);
      const m = page / 2;
      if (i === 0) {
        line('The Daily Feed', m, 20, 18);
        fill(g, ink, 7, 26, page - 14, 1.3);
        line('NOTHING HAPPENED', m, 41, 12.5);
        fill(g, '#8f897b', 8, 50, 58, 42);
        fill(g, '#5a554a', 14, 68, 26, 24);
        columns(72, 50, 60, 1, 92);
        columns(8, 98, page - 12, 3);
      } else if (i === 1) {
        // Hardly any words: somebody has photographed the weather.
        fill(g, '#a9a393', 7, 8, page - 14, 88);
        fill(g, '#cfc8b6', 7, 8, page - 14, 34);
        fill(g, '#e9e3d2', 88, 18, 17, 17);
        for (let k = 0; k < 9; k++) fill(g, k % 2 ? '#6d675b' : '#57524a', 7 + k * 13.6, 96 - r.range(16, 46), 13.6, 50);
        fill(g, '#e2dac4', 7, 96, page - 14, 60);
        line('STILL LOADING', m, 113, 15.5);
        columns(8, 121, page - 12, 4);
      } else if (i === 2) {
        line('SMALL ADS', m, 16, 14, '700 {}px "Helvetica Neue", Arial, sans-serif');
        const words = ['FOR SALE', 'LOST', 'WANTED', 'SWAP', 'MODEM', 'FOUND', 'TO LET', 'FREE', 'CABLES', 'CAT', 'PIXELS', 'HELP'];
        for (let k = 0; k < 12; k++) {
          const x = 6 + (k % 3) * 42, y = 22 + Math.floor(k / 3) * 34;
          g.strokeStyle = grey;
          g.lineWidth = 0.9;
          g.strokeRect(x, y, 40, 32);
          line(words[k], x + 20, y + 11, 8, '700 {}px "Helvetica Neue", Arial, sans-serif');
          for (let q = 0; q < 4; q++) fill(g, grey, x + 4, y + 15 + q * 4, r.range(20, 32), 1.3);
        }
      } else if (i === 3) {
        line('LOCAL PAGE', m, 24, 21);
        line('NOT FOUND', m, 46, 21);
        fill(g, ink, 7, 53, page - 14, 1);
        line('neighbours did not notice', m, 63, 8.5, 'italic {}px "Times New Roman"');
        columns(8, 70, page - 12, 4);
      } else {
        line('CROSSWORDS', 8, 17, 13, '700 {}px "Times New Roman"', 'left');
        const cell = 8;
        fill(g, ink, 8, 24, cell * 9 + 1, cell * 9 + 1);
        for (let k = 0; k < 81; k++) if (!r.chance(0.24)) fill(g, '#efe8d6', 9 + (k % 9) * cell, 25 + Math.floor(k / 9) * cell, cell - 1, cell - 1);
        columns(88, 24, 46, 1, 97);
        fill(g, ink, 7, 102, page - 14, 1);
        columns(8, 108, page - 12, 3);
      }
      fill(g, 'rgba(90,70,40,.13)', 0, h / 2 - 1, page, 2.4); // where it was folded
      g.strokeStyle = 'rgba(70,55,30,.42)';
      g.lineWidth = 2;
      g.strokeRect(0, 0, page, h);
      g.restore();
    }
  },
  box(g, r, w, h) {
    fill(g, '#b98d58', 0, 0, w, h);
    speckle(g, r, w, h, 200, 0.07);
    fill(g, 'rgba(230,205,160,.9)', w / 2 - 9, 0, 18, h);
    fill(g, 'rgba(80,50,20,.3)', 0, 0, w, 2);
    fill(g, '#f4efe2', 14, 62, 34, 26);
    for (let i = 0; i < 9; i++) fill(g, '#222', 18 + i * 3, 76, r.pick([1, 2]), 8);
  },
  phone(g, r, w, h) {
    fill(g, '#d5d8d2', 0, 0, w, h);
    fill(g, '#2b3a33', 8, 22, w - 16, 62);
    fill(g, '#9fbf86', 13, 28, w - 26, 50);
    g.fillStyle = '#26331f';
    g.font = '700 12px Menlo';
    g.textAlign = 'left';
    g.fillText('1 new', 19, 46);
    g.fillText('snake', 19, 62);
    for (let i = 0; i < 12; i++) {
      g.fillStyle = '#6d7672';
      g.beginPath();
      g.roundRect(10 + (i % 3) * 25, 100 + Math.floor(i / 3) * 23, 20, 15, 6);
      g.fill();
    }
  },
  sheets(g, r, w, h) {
    for (let y = 0; y < h; y += 3) fill(g, r.pick(['#f4f0e4', '#e9e3d2', '#dcd4c0', '#cfc6b0']), r.range(0, 2), y, w, 2.4);
  },
  screen(g, r, w, h) {
    fill(g, '#c0c0c0', 0, 0, w, h);
    fill(g, '#22242a', 0, 0, w, 14);
    fill(g, '#fff', 8, 22, w - 16, h - 32);
    g.fillStyle = '#111';
    g.font = '700 15px "Times New Roman"';
    g.textAlign = 'left';
    g.fillText('World Wide Web', 16, 42);
    for (let i = 0; i < 6; i++) fill(g, '#777', 16, 52 + i * 9, r.range(70, 126), 2);
  },
  rug(g, r, w, h) {
    fill(g, '#7a2f2a', 0, 0, w, h);
    for (const [i, c] of [[8, '#d9b765'], [14, '#2f4d5a'], [24, '#e3d3ac'], [28, '#7a2f2a']])
      fill(g, c, i, i, w - 2 * i, h - 2 * i);
    for (let x = 48; x < w - 40; x += 26)
      for (let y = 48; y < h - 34; y += 24) {
        g.fillStyle = '#d9b765';
        g.beginPath();
        g.moveTo(x, y - 9);
        g.lineTo(x + 9, y);
        g.lineTo(x, y + 9);
        g.lineTo(x - 9, y);
        g.fill();
      }
  },
  marble(g, r, w, h) {
    fill(g, '#ebe7df', 0, 0, w, h);
    g.strokeStyle = 'rgba(120,115,110,.35)';
    for (let i = 0; i < 9; i++) {
      g.lineWidth = r.range(0.6, 2.4);
      g.beginPath();
      let x = r.range(0, w), y = 0;
      g.moveTo(x, y);
      while (y < h) {
        x += r.range(-12, 14);
        y += r.range(6, 16);
        g.lineTo(x, y);
      }
      g.stroke();
    }
  },
};

/** @returns {HTMLCanvasElement} */
export function paintSheet() {
  const canvas = document.createElement('canvas');
  canvas.width = SHEET.w;
  canvas.height = SHEET.h;
  const g = canvas.getContext('2d');
  fill(g, '#5a5148', 0, 0, SHEET.w, SHEET.h);
  const draw = (name, painter, units) => {
    const { x, y, w, h } = REGIONS[name];
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.translate(x, y);
    g.scale(w / units[0], h / units[1]);
    g.textBaseline = 'alphabetic';
    g.textAlign = 'left';
    painter(g, random('sheet-' + name), ...units);
    g.restore();
  };
  const painters = { ...SHOP_WALLS, ...ROOM_WALLS };
  for (const name of WALLS) draw(name, painters[name], [640, 339]);
  for (const [name, painter] of Object.entries(SMALL_PAINTERS)) draw(name, painter, [REGIONS[name].w, REGIONS[name].h]);
  return canvas;
}
