// Displays of paper: contracts, stationery, books, maps, newspapers, pictures, drawings.
import { linear } from '../../../geometry/colour.js';
import { lathe, once, post, rod, Shape, slab } from '../kit.js';
import { paintLine } from '../lettering.js';
import { card, lit } from '../room.js';
import { ball, bookPile, bookRow, BRASS, CLOTH, GLASSY, hex, hoop, hung, many, shelf, spread, wide, WOOD } from './parts.js';
import { cover } from './pastimes.js';

export function solicitors(s) {
  const { b, r } = s;
  // The terms, unrolled across the window: nobody has ever seen the end of them.
  const x0 = s.x0 + 0.3, x1 = s.x1 - 0.3, cx = (x0 + x1) / 2;
  const ribbon = once('scroll', [x1 - x0], () => {
    const m = new Shape(),
      n = 26,
      w = 0.34,
      at = (t) => {
        const x = (t - 0.5) * (x1 - x0);
        return [x, 0.1 + 0.07 * Math.sin(t * 19) * (0.4 + t)];
      };
    for (let i = 0; i < n; i++) {
      const [xa, ya] = at(i / n), [xb, yb] = at((i + 1) / n), l = Math.hypot(xb - xa, yb - ya), k = [-(yb - ya) / l, (xb - xa) / l, 0.15];
      m.quad(
        [xa, ya - 0.03, w / 2],
        [xb, yb - 0.03, w / 2],
        [xb, yb + 0.05, -w / 2],
        [xa, ya + 0.05, -w / 2],
        k,
        [(i % 2) / 2, 0],
        [(i % 2) / 2 + 0.5, 0],
        [(i % 2) / 2 + 0.5, 1],
        [(i % 2) / 2, 1],
      );
    }
    return m.build();
  });
  lit(b, ribbon, { x: cx, y: s.y, z: s.z - 0.27, picture: 'paper', key: 'scroll', fit: (u, v) => [v, u], light: 0.85, rough: 0.9 });
  for (const [x, k] of [[x0, 1.4], [x1, 0.8]])
    lit(
      b,
      once('scroll-roll', [], () => rod(0.4, 0.05, 10)),
      { x, y: s.y + 0.07 * k, z: s.z - 0.47, rx: Math.PI / 2, s: k, sy: 1 / k, picture: 'sheets', light: 0.8 },
    );
  const books = (x, z, n) => {
    for (let i = 0; i < n; i++)
      lit(b, slab(0.27, 0.06, 0.2, 0.006), {
        x,
        y: s.y + 0.03 + i * 0.062,
        z,
        ry: r.range(-0.15, 0.15),
        tint: hex(['#5b2a1c', '#3d2016', '#274030', '#5a1d22'], r),
        light: 0.7,
        rough: 0.4,
      });
  };
  spread(s, Math.max(2, many(s, 1.1)), 0.5).forEach((x, i) => {
    const z = s.z - s.d * 0.72;
    if (i % 2) books(x, z, r.int(4, 6));
    else {
      // brass scales, slightly out of balance
      lit(
        b,
        lathe('scales-foot', [[0.11, 0], [0.11, 0.015], [0.03, 0.04], [0.014, 0.1], [0.012, 0.5], [0.025, 0.52], [0, 0.55]], 12),
        { x, y: s.y, z, ...BRASS, light: 0.8 },
      );
      lit(b, slab(0.5, 0.014, 0.014), { x, y: s.y + 0.49, z, rz: 0.12, ...BRASS, light: 0.8 });
      for (const q of [-1, 1]) {
        lit(
          b,
          lathe('scales-pan', [[0, 0], [0.06, 0.006], [0.09, 0.03], [0.084, 0.03], [0, 0.012]], 12),
          { x: x + q * 0.245, y: s.y + 0.22 + q * 0.03, z, ...BRASS, light: 0.8 },
        );
        for (const e of [-0.07, 0.07])
          lit(b, rod(0.24, 0.0025, 3), { x: x + q * 0.245 + e, y: s.y + 0.25 + q * 0.03, z, rz: Math.atan2(e, 0.24), ...BRASS, light: 0.6 });
      }
    }
  });
}

export function stationer(s) {
  const { b, r } = s;
  shelf(s, 0.55, s.z - s.d * 0.72, 0.26);
  const pile = (x, y, z, n, w = 0.2) => {
    for (let i = 0; i < n; i++)
      lit(b, slab(w, 0.022, w * 0.72), {
        x: x + r.range(-0.01, 0.01),
        y: y + 0.011 + i * 0.023,
        z,
        ry: r.range(-0.12, 0.12),
        tint: hex(['#7a2f2a', '#2f4d5a', '#d9b765', '#e9e2d2', '#5d6b3a', '#38485e', '#c4756a'], r),
        light: 0.8,
        rough: 0.6,
      });
  };
  spread(s, many(s, 0.3), 0.25).forEach((x) => pile(x, s.y + 0.565, s.z - s.d * 0.72, r.int(2, 9), r.range(0.15, 0.22)));
  spread(s, many(s, 0.52), 0.3).forEach((x, i) => {
    const z = s.z - 0.24;
    if (i % 3 === 0) {
      lit(
        b,
        lathe('ink', [[0.04, 0], [0.045, 0.01], [0.045, 0.045], [0.018, 0.06], [0.018, 0.075], [0.024, 0.077], [0.024, 0.095], [0, 0.095]], 8),
        { x, y: s.y, z, tint: hex(['#1b2438', '#3a1420', '#12302a'], r), ...GLASSY, light: 0.8 },
      );
      lit(
        b,
        lathe('cup', [[0.035, 0], [0.04, 0.1], [0.034, 0.1], [0.03, 0.01], [0, 0.01]], 10),
        { x: x + 0.13, y: s.y, z: z - 0.05, tint: hex(CLOTH, r), light: 0.8 },
      );
      for (let k = 0; k < 6; k++)
        lit(b, rod(0.17, 0.0035, 4), {
          x: x + 0.13 + Math.cos(k * 1.05) * 0.018,
          y: s.y + 0.01,
          z: z - 0.05 + Math.sin(k * 1.05) * 0.018,
          rz: Math.cos(k) * 0.14,
          rx: Math.sin(k) * 0.14,
          tint: hex(['#e0b83a', '#c0392b', '#2f6f6a', '#38485e'], r),
          light: 0.85,
        });
    } else if (i % 3 === 1) {
      // the guestbook, open
      for (const q of [-1, 1])
        lit(b, slab(0.2, 0.022, 0.27), { x: x + q * 0.1, y: s.y + 0.1, z, rx: 0.42, rz: q * 0.07, tint: [0.92, 0.88, 0.78], light: 0.95, rough: 0.9 });
      lit(b, slab(0.44, 0.012, 0.29), { x, y: s.y + 0.084, z: z - 0.004, rx: 0.42, tint: linear('#6e1f1f'), light: 0.7 });
      s.ctx.signs.add(b, { width: 0.36, height: 0.23, x, y: s.y + 0.123, z: z + 0.006, rx: 0.42 - Math.PI / 2, sharpness: 420 }, (g, W, H) => {
        ['great site!', 'first!!!', 'greetings from Oslo', 'nice counter'].forEach((t, k) =>
          paintLine(g, t, {
            face: ['hand', 'marker', 'script', 'comic'][k],
            ink: ['#22315a', '#a8432f', '#2b2320', '#2f6f4a'][k],
            x: W * (k % 2 ? 0.75 : 0.25),
            y: H * (k < 2 ? 0.3 : 0.68),
            w: W * 0.4,
            h: H * 0.2,
            spacing: 0,
          }),
        );
      });
    } else pile(x, s.y, z, r.int(5, 11), 0.24);
  });
}

export function books(s) {
  const { b, r } = s;
  for (let k = 0; k < 2; k++) {
    shelf(s, 0.42 + k * 0.44, s.z - s.d * 0.78, 0.22);
    bookRow(s, s.x0 + 0.14, s.x1 - 0.14, s.y + 0.435 + k * 0.44, s.z - s.d * 0.78, { h: 0.28 + k * 0.04 });
  }
  spread(s, many(s, 0.42), 0.26).forEach((x, i) => {
    const z = s.z - 0.22;
    if (i % 3 === 1) {
      for (const q of [-1, 1])
        lit(b, slab(0.15, 0.016, 0.22), {
          x: x + q * 0.074,
          y: s.y + 0.1,
          z,
          rx: 0.6,
          rz: q * 0.1,
          tint: [0.93, 0.89, 0.79],
          picture: 'paper',
          key: 'page',
          fit: (u, v) => [Math.abs(u) / 0.15 + 0.5, v / 0.22 + 0.5],
          light: 0.95,
        });
    } else if (i % 3 === 2) lit(b, post(0.19, 0.27, 0.03), { x, y: s.y + 0.005, z, rx: -0.2, ry: r.range(-0.2, 0.2), tint: hex(CLOTH, r), light: 0.9 });
    else bookPile(s, x, s.y, z, r.int(3, 7));
  });
}

/** So many answers that they no longer fit. */
export function overflowing(s) {
  books(s);
  spread(s, many(s, 0.8), 0.5).forEach((x, i) => bookPile(s, x, s.y, s.z - 0.5, 16 + (i % 2) * 9, 1.1));
}

export const globe = (s, x, y, z, k, tint, light = 0.9) => {
  lit(s.b, lathe('globe-foot', [[0.11, 0], [0.11, 0.015], [0.02, 0.04], [0.014, 0.12], [0, 0.12]], 10), { x, y, z, s: k, ...BRASS, light: 0.7 });
  lit(s.b, ball(0.15, 16), {
    x,
    y: y + 0.27 * k,
    z,
    s: k,
    rz: 0.41,
    picture: 'maps',
    key: 'globe',
    fit: (u, v) => [0.06 + (u / 0.95) * 0.36, 0.52 + (v / 0.3) * 0.38],
    tint,
    light,
    rough: 0.3,
  });
  lit(s.b, hoop(0.17, 0.006, 20, 4), { x, y: y + 0.27 * k, z, s: k, rz: 0.41, ry: 0, ...BRASS, light: 0.85 });
};

export function mapmaker(s) {
  const { b, r } = s;
  spread(s, many(s, 0.72), 0.36).forEach((x, i) => {
    const z = s.z - 0.3;
    if (i % 2 === 0) globe(s, x, s.y, z, r.range(0.95, 1.6), [1, 1, 1]);
    else {
      lit(b, lathe('map-bin', [[0.12, 0], [0.13, 0.3], [0.12, 0.3], [0.11, 0.02], [0, 0.02]], 12), { x, y: s.y, z, tint: linear('#5e4327'), light: 0.6 });
      for (let k = 0; k < 7; k++)
        lit(b, rod(0.55, 0.022, 7), {
          x: x + Math.cos(k * 0.9) * 0.05,
          y: s.y + 0.03,
          z: z + Math.sin(k * 0.9) * 0.05,
          rx: Math.sin(k) * 0.12,
          rz: Math.cos(k) * 0.12,
          tint: hex(['#e9e2d2', '#dcd4c0', '#cfd8d0', '#e4c77d'], r),
          light: 0.85,
        });
    }
  });
  const w = Math.min(1.7, wide(s) * 0.55), x = (s.x0 + s.x1) / 2;
  hung(s, x, s.y + 1.425, s.z - s.d + 0.1, w, 0.95);
  card(b, 'maps', w, 0.95, { x, y: s.y + 0.95, z: s.z - s.d + 0.1, part: [0.05, 0.5, 0.42, 0.92], light: 0.85 });
}

export function newsagent(s) {
  const { b, r } = s;
  for (let k = 0; k < 3; k++)
    spread(s, many(s, 0.36), 0.26).forEach((x) => {
      const daily = r.chance(0.45);
      lit(b, post(daily ? 0.29 : 0.21, daily ? 0.37 : 0.28, 0.006), {
        x: x + r.range(-0.01, 0.01),
        y: s.y + 0.02 + k * 0.42,
        z: s.z - 0.18 - k * 0.2,
        rx: -0.2,
        light: 0.9,
        rough: 0.8,
        ...(daily ? { picture: 'newspaper', key: 'd', fit: (u, v) => [u / 0.29 + 0.5, v / 0.37 + 0.5] } : cover(r.int(0, 3), 0.21, 0.28)),
      });
    });
  for (let k = 1; k < 3; k++) lit(b, slab(wide(s) - 0.2, 0.03, 0.14), { x: (s.x0 + s.x1) / 2, y: s.y + k * 0.42, z: s.z - 0.2 - k * 0.2, ...WOOD, light: 0.6 });
}

export function gallery(s) {
  const { b, r } = s,
    n = Math.max(1, Math.round(wide(s) / 1.35)),
    art = [[0.085, 0.47, 0.285, 0.82], [0.39, 0.4, 0.61, 0.87], [0.71, 0.47, 0.92, 0.8]],
    first = r.int(0, 2);
  spread(s, n, wide(s) / (2 * n)).forEach((x, i) => {
    const w = 0.78, h = 0.92, y = s.y + 0.42, z = s.z - 0.45;
    card(b, 'gallery', w, h, { x, y, z: z + 0.021, part: art[(i + first) % 3], light: 0.95 });
    lit(b, slab(w + 0.07, h + 0.07, 0.035, 0.006), { x, y: y + h / 2, z, tint: [0.03, 0.03, 0.03], light: 0.6 });
    for (const q of [-1, 1]) lit(b, rod(1.62, 0.012, 5), { x: x + q * 0.32, y: s.y, z: z - 0.03, rz: q * 0.17, rx: -0.06, ...WOOD, light: 0.6 });
    lit(b, slab(0.7, 0.03, 0.07), { x, y: y - 0.02, z, ...WOOD, light: 0.7 });
  });
}

export function drawingBoard(s) {
  stationer(s);
  const x = s.x0 + wide(s) * 0.5;
  hung(s, x, s.y + 1.25, s.z - s.d + 0.06, 0.9, 0.62);
  s.ctx.signs.add(s.b, { width: 0.9, height: 0.62, x, y: s.y + 1.25, z: s.z - s.d + 0.06, sharpness: 220 }, (g, W, H) => {
    g.fillStyle = '#fbfaf5';
    g.fillRect(0, 0, W, H);
    g.lineWidth = 0.7;
    g.lineCap = 'round';
    const wob = (x0, y0, x1, y1) => {
      for (const d of [0, 0.7]) {
        g.beginPath();
        g.moveTo(x0 + d, y0 - d);
        g.quadraticCurveTo((x0 + x1) / 2 + d * 2, (y0 + y1) / 2 - 1 + d, x1 - d, y1 + d);
        g.stroke();
      }
    };
    const boxAt = (x0, y0, w, h, c) => {
      g.strokeStyle = '#2b2320';
      g.fillStyle = c;
      g.fillRect(x0 + 1, y0 + 1, w - 2, h - 2);
      wob(x0, y0, x0 + w, y0);
      wob(x0 + w, y0, x0 + w, y0 + h);
      wob(x0 + w, y0 + h, x0, y0 + h);
      wob(x0, y0 + h, x0, y0);
    };
    boxAt(9, 10, 24, 14, '#ffc9c9');
    boxAt(56, 10, 24, 14, '#b2f2bb');
    boxAt(33, 38, 24, 14, '#ffec99');
    wob(33, 17, 55, 17);
    wob(21, 25, 37, 37);
    wob(68, 25, 54, 37);
    ['idea', 'later', 'coffee'].forEach((t, i) =>
      paintLine(g, t, { face: 'hand', ink: '#2b2320', x: [21, 68, 45][i], y: [17, 17, 45][i], w: 18, h: 9, spacing: 0 }),
    );
  });
}
