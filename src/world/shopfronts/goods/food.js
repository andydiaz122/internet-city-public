// Displays that make you hungry or thirsty.
import { linear, scaleTint } from '../../../geometry/colour.js';
import { lathe, rod, slab } from '../kit.js';
import { lit } from '../room.js';
import { ball, BRASS, cylinder, GLASSY, hex, many, shelf, spread, ticket, wide, WOOD } from './parts.js';

const crusty = { picture: 'crust', key: 'loaf', fit: (u, v) => [(u * 2.2) % 1, Math.min(1, v * 2.5)] };

export function loaf(s, x, y, z, k = 1, round = false, light = 0.78) {
  const { r } = s;
  lit(s.b, ball(0.1, k < 0.7 ? 6 : 8), {
    x,
    y: y + 0.045 * k,
    z,
    ry: r.range(-0.4, 0.4),
    sx: (round ? 1 : 1.55) * k,
    sy: 0.62 * k,
    sz: k,
    light,
    tint: scaleTint([1, 0.96, 0.9], r.range(0.75, 1.15)),
    ...crusty,
  });
}

export function bakery(s) {
  const { b, r } = s;
  shelf(s, 0.62, s.z - s.d * 0.7, 0.3, true);
  spread(s, many(s, 0.3), 0.25).forEach((x, i) => loaf(s, x, s.y + 0.63, s.z - s.d * 0.7, r.range(0.9, 1.25), i % 3 === 0));
  spread(s, many(s, 0.62), 0.32).forEach((x, i) => {
    if (i % 3 === 1) {
      // a cake on a stand
      lit(
        b,
        lathe('cake-stand', [[0.1, 0], [0.09, 0.012], [0.02, 0.03], [0.02, 0.17], [0.17, 0.185], [0.175, 0.2], [0, 0.2]], 14),
        { x, y: s.y, z: s.z - 0.24, tint: [0.85, 0.83, 0.78], ...GLASSY, light: 0.75 },
      );
      const icing = hex(['#6b3d22', '#f0dfc0', '#d98a94', '#f6efe0'], r);
      lit(b, cylinder(0.125, 0.1, 16), { x, y: s.y + 0.2, z: s.z - 0.24, tint: icing, light: 0.85, rough: 0.35 });
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * 6.283;
        lit(b, ball(0.016, 5), {
          x: x + Math.cos(a) * 0.095,
          y: s.y + 0.308,
          z: s.z - 0.24 + Math.sin(a) * 0.095,
          tint: [0.7, 0.04, 0.05],
          light: 0.9,
          rough: 0.2,
        });
      }
    } else {
      // a basket of rolls, or a pile of the famous cookies
      const cookies = i % 3 === 2;
      lit(
        b,
        lathe('basket', [[0.17, 0], [0.21, 0.1], [0.215, 0.115], [0.2, 0.1], [0.16, 0.03], [0, 0.03]], 14),
        { x, y: s.y, z: s.z - 0.24, tint: [0.42, 0.26, 0.12], light: 0.6, picture: 'wood', rough: 0.8 },
      );
      for (let k = 0; k < (cookies ? 11 : 7); k++) {
        const a = k * 2.4, q = 0.13 * Math.sqrt(k / 11);
        if (cookies)
          lit(b, cylinder(0.052, 0.016, 7), {
            x: x + Math.cos(a) * q,
            y: s.y + 0.09 + (11 - k) * 0.007,
            z: s.z - 0.24 + Math.sin(a) * q,
            rx: r.range(-0.4, 0.4),
            rz: r.range(-0.4, 0.4),
            tint: scaleTint([0.62, 0.36, 0.15], r.range(0.8, 1.2)),
            light: 0.85,
          });
        else loaf(s, x + Math.cos(a) * q, s.y + 0.09 + (k < 3 ? 0.05 : 0), s.z - 0.24 + Math.sin(a) * q, 0.62, true);
      }
      if (cookies) ticket(s, x, s.y + 0.0, s.z - 0.03, ['essential cookies'], { w: 0.26, h: 0.075 });
    }
  });
}

export function delicatessen(s) {
  const { b, r } = s,
    tin = (x, y, z) =>
      lit(b, cylinder(0.05, 0.11, 8), {
        x,
        y,
        z,
        ry: r.range(0, 6),
        picture: 'tins',
        key: 'round',
        fit: (u, v) => [(u / 0.314) % 1, v / 0.11],
        light: 0.85,
        rough: 0.35,
      });
  const n = Math.max(1, Math.round(wide(s) / 1.7));
  spread(s, n, wide(s) / (2 * n)).forEach((x) => {
    for (let row = 0; row < 5; row++) for (let i = 0; i < 5 - row; i++) tin(x + (i - (4 - row) / 2) * 0.108, s.y + row * 0.112, s.z - 0.26);
    ticket(s, x, s.y + 0.57, s.z - 0.26, ['UNSOLICITED', 'buy 1 get 9,999'], { w: 0.3, h: 0.13, ink: '#a8432f' });
  });
  const rail = s.y + 1.95;
  lit(b, rod(wide(s) - 0.3, 0.012, 6), { x: s.x0 + 0.15, y: rail, z: s.z - 0.3, rz: -Math.PI / 2, tint: [0.5, 0.5, 0.5], metal: 0.8, rough: 0.3 });
  spread(s, many(s, 0.26), 0.3).forEach((x, i) => {
    if (i % 3 === 0)
      lit(
        b,
        lathe('ham', [[0, 0], [0.07, 0.03], [0.11, 0.13], [0.09, 0.26], [0.04, 0.36], [0.018, 0.42], [0, 0.42]], 10),
        { x, y: rail - 0.48, z: s.z - 0.3, tint: linear('#9a4a34'), light: 0.8, rough: 0.4 },
      );
    else
      for (let k = 0; k < 4; k++)
        lit(
          b,
          lathe('sausage', [[0, -0.061], [0.026, -0.042], [0.032, 0], [0.026, 0.042], [0, 0.061]], 6),
          {
            x: x + (k % 2 ? 0.012 : -0.012),
            y: rail - 0.12 - k * 0.115,
            z: s.z - 0.3,
            tint: linear(i % 3 === 1 ? '#7a2f22' : '#a5553a'),
            light: 0.8,
            rough: 0.35,
          },
        );
    lit(b, rod(0.08, 0.004, 3), { x, y: rail - 0.08, z: s.z - 0.3, tint: [0.7, 0.6, 0.45] });
  });
  spread(s, Math.max(1, n - 1) + 1, 0.3).forEach((x, i) => {
    lit(b, cylinder(0.15, 0.09, 16), { x: x + (i ? -0.1 : 0.1), y: s.y, z: s.z - s.d + 0.25, tint: linear('#d9a83e'), light: 0.8 });
    lit(b, cylinder(0.13, 0.08, 16), { x: x + (i ? -0.1 : 0.1), y: s.y + 0.09, z: s.z - s.d + 0.25, tint: linear('#b5342a'), light: 0.8, rough: 0.3 });
  });
}

export function bar(s) {
  const { b, r } = s, y = s.y + 0.55;
  lit(b, slab(wide(s) - 0.1, 0.045, 0.34, 0.008), { x: (s.x0 + s.x1) / 2, y, z: s.z - 0.24, ...WOOD, tint: [0.8, 0.6, 0.45], light: 0.7, rough: 0.25 });
  spread(s, many(s, 0.72), 0.4).forEach((x, i) => {
    lit(b, cylinder(0.16, 0.05, 14), { x, y: s.y + 0.28, z: s.z - 0.72, tint: linear('#6e1f1f'), light: 0.7, rough: 0.35 });
    lit(b, cylinder(0.022, 0.28, 6), { x, y: s.y, z: s.z - 0.72, ...BRASS, light: 0.5 });
    if (i % 2 === 0)
      lit(
        b,
        lathe('pint', [[0.032, 0], [0.042, 0.13], [0.042, 0.15], [0, 0.15]], 10),
        { x: x + r.range(-0.1, 0.1), y: y + 0.022, z: s.z - 0.2, tint: linear('#c98a2b'), glow: 0.12, light: 0.9, rough: 0.1, day: 0.6 },
      );
    else {
      lit(
        b,
        lathe('bottle', [[0.03, 0], [0.033, 0.01], [0.033, 0.13], [0.013, 0.18], [0.013, 0.24], [0, 0.24]], 8),
        { x, y: y + 0.022, z: s.z - 0.24, tint: linear(r.pick(['#1f4a2c', '#5a2f12'])), light: 0.8, ...GLASSY },
      );
      lit(b, lathe('candle', [[0.022, 0], [0.026, 0.05], [0, 0.05]], 8), { x: x + 0.13, y: y + 0.022, z: s.z - 0.2, tint: [1, 0.75, 0.4], glow: 1.6 });
    }
  });
}
