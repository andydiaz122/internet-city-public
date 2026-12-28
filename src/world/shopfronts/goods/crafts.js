// Displays of the trades: keys, washing machines, glasses, telephones, suits, umbrellas.
import { linear, scaleTint } from '../../../geometry/colour.js';
import { tube, turned } from '../../../geometry/shapes.js';
import { lathe, once, post, rod, sawn, slab } from '../kit.js';
import { paintLine } from '../lettering.js';
import { join } from '../letters3d.js';
import { lit } from '../room.js';
import { ball, BRASS, CLOTH, cylinder, GLASSY, hex, hoop, hung, IRON, many, rim, shelf, spread, ticket, wide, WOOD } from './parts.js';

/** Old door key, 0.3 long: a pierced bow, a turned shank with a collar, a notched bit. */
export function doorKey() {
  const ring = (rx, ry, n, y) =>
    Array.from({ length: n }, (_, i) => {
      const a = ((i + 0.5) / n) * Math.PI * 2;
      return [Math.cos(a) * rx, y + Math.sin(a) * ry];
    });
  const bow = sawn(ring(0.058, 0.05, 11, 0.055), 0.016, { holes: [ring(0.034, 0.026, 8, 0.057)], back: false });
  const shank = turned([[0.009, -0.2], [0.011, -0.03], [0.02, -0.022], [0.011, 0.006]], 6);
  const bit = sawn(
    [[0, -0.185], [0.052, -0.185], [0.052, -0.162], [0.03, -0.162], [0.03, -0.15], [0.052, -0.15], [0.052, -0.122], [0, -0.122]],
    0.012,
    { back: false },
  );
  return join([bow, shank, bit]);
}

export function locksmith(s) {
  const { b, r } = s, back = s.z - s.d * 0.75;
  const middle = (s.x0 + s.x1) / 2, span = wide(s) - 0.3;
  lit(b, slab(span, 0.62, 0.02), { x: middle, y: s.y + 0.8, z: back, tint: linear('#2f4a3c'), light: 0.62, rough: 0.95 });
  for (const q of [-1, 1]) {
    lit(b, slab(span + 0.08, 0.05, 0.05, 0.01), { x: middle, y: s.y + 0.8 + q * 0.325, z: back + 0.01, ...WOOD, light: 0.85 });
    lit(b, slab(0.05, 0.7, 0.05, 0.01), { x: middle + q * (span / 2 + 0.015), y: s.y + 0.8, z: back + 0.01, ...WOOD, light: 0.85 });
    lit(b, rod(1.5, 0.004, 4), { x: middle + q * span * 0.42, y: s.y + 1.14, z: back, ...IRON });
  }
  spread(s, many(s, 0.36), 0.34).forEach((x, i) => {
    const k = r.range(0.9, 1.75), y = s.y + 1.06 - 0.105 * k - (i % 2) * 0.05;
    lit(b, once('door-key', [], doorKey), {
      x,
      y,
      z: back + 0.036,
      s: k,
      rz: r.range(-0.06, 0.06),
      ...BRASS,
      tint: r.pick([[0.85, 0.58, 0.2], [0.62, 0.62, 0.63], [0.5, 0.3, 0.14]]),
      light: 0.95,
    });
    lit(b, once('peg', [], () => rod(0.05, 0.006, 5)), { x, y: y + 0.075 * k, z: back + 0.01, rx: Math.PI / 2, ...IRON });
  });
  spread(s, many(s, 0.34), 0.3).forEach((x, i) => {
    const k = r.range(0.8, 1.5), z = s.z - 0.16 - (i % 2) * 0.1;
    const v = b.at({ x, y: s.y, z, s: k, ry: r.range(-0.3, 0.3) });
    lit(v, slab(0.1, 0.085, 0.036, 0.013), { y: 0.043, ...(i % 2 ? BRASS : { tint: [0.4, 0.4, 0.42], metal: 0.85, rough: 0.3, day: 0.5 }), light: 0.95 });
    lit(v, cylinder(0.011, 0.004, 8), { y: 0.044, z: 0.017, rx: Math.PI / 2, tint: [0.02, 0.02, 0.02], light: 0.3 });
    lit(v, slab(0.006, 0.022, 0.004), { y: 0.03, z: 0.0185, tint: [0.02, 0.02, 0.02], light: 0.3 });
    lit(
      v,
      once('shackle', [], () =>
        tube([[-0.032, 0, 0], [-0.032, 0.045, 0], [-0.02, 0.07, 0], [0, 0.078, 0], [0.02, 0.07, 0], [0.032, 0.045, 0], [0.032, 0, 0]], 0.0085, { sides: 4 }),
      ),
      { y: 0.08, tint: [0.6, 0.6, 0.62], metal: 0.9, rough: 0.2, day: 0.5, light: 0.95 },
    );
  });
  const x = s.x1 - 0.42;
  lit(b, slab(0.44, 0.5, 0.36, 0.02), { x, y: s.y + 0.25, z: s.z - 0.42, tint: linear('#26332e'), light: 0.6, rough: 0.35 });
  lit(b, cylinder(0.055, 0.03, 14), { x: x - 0.02, y: s.y + 0.3, z: s.z - 0.24, rx: Math.PI / 2, ...BRASS, light: 0.9 });
  ticket(s, x, s.y + 0.5, s.z - 0.4, ['must contain one', 'UPPERCASE key'], { w: 0.34, h: 0.15 });
}

export function laundry(s) {
  const { b, r } = s, n = Math.max(1, Math.floor((wide(s) - 0.2) / 0.76)), z = s.z - s.d + 0.2;
  spread(s, n, 0.5).forEach((x, i) => {
    lit(b, post(0.68, 0.94, 0.6, 0.012), {
      x,
      y: s.y,
      z,
      light: 0.72,
      rough: 0.3,
      picture: 'machine',
      key: 'front',
      fit: (u, v) => [u / 0.68 + 0.5, v / 0.94 + 0.5],
    });
    lit(b, hoop(0.2, 0.026, 18, 4), { x, y: s.y + 0.43, z: z + 0.31, tint: [0.62, 0.65, 0.66], metal: 0.8, rough: 0.2, day: 0.6, light: 0.8 });
    lit(
      b,
      lathe('porthole', [[0.19, 0], [0.15, 0.04], [0, 0.065]], 14),
      { x, y: s.y + 0.43, z: z + 0.3, rx: Math.PI / 2, tint: [0.02, 0.035, 0.045], ...GLASSY, light: 0.5 },
    );
    const c = hex(CLOTH, r);
    for (let k = 0; k < 4; k++)
      lit(b, ball(0.07, 7), {
        x: x + Math.cos(k * 1.7 + i) * 0.085,
        y: s.y + 0.4 + Math.sin(k * 1.7 + i) * 0.07,
        z: z + 0.33,
        sz: 0.35,
        tint: scaleTint(k % 2 ? c : hex(CLOTH, r), 0.6),
        light: 0.4,
      });
    if (i % 2 === 0)
      for (let k = 0; k < 5; k++)
        lit(b, slab(0.32, 0.05, 0.24, 0.018), {
          x,
          y: s.y + 0.97 + k * 0.052,
          z,
          tint: hex(['#e9e2d2', '#7fa9b8', '#d8b65a', '#c4756a', '#dfe5e2'], r),
          light: 0.85,
          rough: 0.95,
        });
    else {
      lit(
        b,
        lathe('soap', [[0.06, 0], [0.065, 0.01], [0.065, 0.2], [0.03, 0.24], [0.03, 0.27], [0, 0.27]], 10),
        { x, y: s.y + 0.94, z, tint: linear('#d8672f'), light: 0.85, rough: 0.3 },
      );
    }
  });
  ticket(s, s.x0 + 0.45, s.y + 0.98, s.z - 0.32, ['HARD REFRESH', '30 min · very hot'], { w: 0.34, h: 0.16, face: 'grotesque', ink: '#a8432f' });
}

export function phoneShop(s) {
  const { b, r } = s, tones = ['#2e3b52', '#a93a3a', '#d8d4c8', '#3b6b58', '#d9a03a', '#7d8a94', '#5a4a7a'];
  for (let k = 0; k < 3; k++) {
    lit(b, post(wide(s) - 0.2, 0.12 + k * 0.17, 0.2), {
      x: (s.x0 + s.x1) / 2,
      y: s.y,
      z: s.z - 0.16 - k * 0.2,
      tint: linear(k % 2 ? '#e8dff0' : '#cfc0e0'),
      light: 0.7,
    });
    spread(s, many(s, 0.21), 0.25).forEach((x) => {
      if (r.chance(0.1)) return;
      lit(b, post(0.056, 0.135, 0.026), {
        x: x + r.range(-0.02, 0.02),
        y: s.y + 0.12 + k * 0.17,
        z: s.z - 0.16 - k * 0.2,
        ry: r.range(-0.35, 0.35),
        rx: -0.1,
        tint: scaleTint(hex(tones, r), 1.6),
        light: 0.95,
        rough: 0.25,
        picture: 'phone',
        key: 'front',
        fit: (u, v) => [u / 0.056 + 0.5, v / 0.135 + 0.5],
      });
    });
  }
  ticket(s, s.x0 + 0.5, s.y + 0.66, s.z - s.d + 0.12, ['TEXT  "CRAZY"', 'TO 80085', 'and regret it monthly'], {
    w: 0.62,
    h: 0.4,
    paper: '#f3c02f',
    ink: '#5a1d5a',
    face: 'impact',
  });
}

export function opticians(s) {
  const { b, r } = s, frames = ['#241d1a', '#6b3a1f', '#8f1f24', '#2c3f5c', '#c79a3e', '#3f6b5a'];
  for (let k = 0; k < 2; k++) {
    shelf(s, 0.02 + k * 0.32, s.z - 0.2 - k * 0.2, 0.18, true);
    spread(s, many(s, 0.33), 0.28).forEach((x) => {
      const o = { tint: hex(frames, r), light: 0.85, rough: 0.25 },
        y = s.y + 0.075 + k * 0.32,
        z = s.z - 0.17 - k * 0.2,
        a = r.range(-0.3, 0.3),
        v = b.at({ x, y, z, ry: a });
      for (const q of [-1, 1]) {
        lit(v, rim(0.03, 0.0048), { x: q * 0.037, ...o });
        lit(v, slab(0.004, 0.005, 0.12), { x: q * 0.07, y: 0.012, z: -0.06, ...o });
      }
      lit(v, slab(0.016, 0.004, 0.005), { y: 0.008, ...o });
    });
  }
  const x = (s.x0 + s.x1) / 2, w = Math.min(0.95, wide(s) - 0.3), z = s.z - s.d + 0.05;
  hung(s, x, s.y + 1.32, z, w, w * 1.22);
  s.ctx.signs.add(b, { width: w, height: w * 1.22, x, y: s.y + 1.32, z, sharpness: 260 }, (g, W, H) => {
    g.fillStyle = '#e9ece9';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#2f5f8a';
    g.fillRect(0, 0, W, H * 0.17);
    paintLine(g, 'Select all squares with', { face: 'gill', ink: '#fff', x: W / 2, y: H * 0.05, w: W * 0.8, h: H * 0.055, spacing: 0 });
    paintLine(g, 'traffic lights', { face: 'grotesque', ink: '#fff', x: W / 2, y: H * 0.115, w: W * 0.8, h: H * 0.09, spacing: 0 });
    const q = W / 3;
    for (let i = 0; i < 9; i++) {
      const X = (i % 3) * q + 0.8, Y = H * 0.19 + Math.floor(i / 3) * q, z = q - 1.6;
      const sky = g.createLinearGradient(0, Y, 0, Y + z);
      sky.addColorStop(0, '#a9c3cf');
      sky.addColorStop(0.62, '#d9d2bd');
      sky.addColorStop(0.64, '#77756f');
      sky.addColorStop(1, '#55544f');
      g.fillStyle = sky;
      g.fillRect(X, Y, z, z);
      g.fillStyle = '#8a5a44';
      g.fillRect(X, Y + z * 0.2, z * 0.24, z * 0.46);
      if ([1, 4, 5].includes(i)) {
        g.fillStyle = '#22231f';
        g.fillRect(X + z * 0.42, Y + z * 0.12, z * 0.2, z * 0.5);
        g.fillRect(X + z * 0.5, Y + z * 0.6, z * 0.04, z * 0.3);
        ['#d8432e', '#e8b22a', '#3f9a5a'].forEach((c, k) => {
          g.fillStyle = c;
          g.beginPath();
          g.arc(X + z * 0.52, Y + z * (0.2 + k * 0.155), z * 0.062, 0, 7);
          g.fill();
        });
      } else if (i % 2) {
        g.fillStyle = '#e8e4d8';
        for (let k = 0; k < 5; k++) g.fillRect(X + z * (0.1 + k * 0.18), Y + z * 0.74, z * 0.1, z * 0.2);
      } else {
        g.fillStyle = ['#b5443a', '#d9a03a', '#3b5f7d'][i % 3];
        g.beginPath();
        g.roundRect(X + z * 0.3, Y + z * 0.56, z * 0.5, z * 0.2, 1.4);
        g.fill();
        g.fillStyle = '#1d1d1d';
        for (const u of [0.42, 0.68]) {
          g.beginPath();
          g.arc(X + z * u, Y + z * 0.77, z * 0.06, 0, 7);
          g.fill();
        }
      }
    }
  });
}

const TORSO = [
  [0.02, 0], [0.13, 0.0], [0.15, 0.06], [0.125, 0.22], [0.145, 0.36], [0.175, 0.48], [0.15, 0.56], [0.065, 0.6], [0.055, 0.67], [0.03, 0.7], [0, 0.7],
];

export function tailor(s) {
  const { b, r } = s;
  spread(s, Math.max(1, Math.round(wide(s) / 0.95)), 0.5).forEach((x, i) => {
    const z = s.z - 0.42, coat = hex(['#24282f', '#4a3a2e', '#5b6470', '#2c3a33', '#6b5a48', '#3a2c3a'], r), v = b.at({ x, y: s.y, z, ry: r.range(-0.3, 0.3) });
    lit(v, lathe('stand-foot', [[0.13, 0], [0.13, 0.012], [0.03, 0.03], [0.014, 0.06], [0.014, 0.62], [0, 0.62]], 10), { ...WOOD, light: 0.6 });
    lit(v, lathe('torso', TORSO, 12), { y: 0.6, sz: 0.68, tint: i % 3 === 2 ? linear('#cbb994') : coat, light: 0.78, rough: 0.95 });
    if (i % 3 !== 2) {
      for (const q of [-1, 1]) {
        lit(
          v,
          once('lapel', [], () => sawn([[0, 0], [0.075, 0.22], [0.045, 0.29], [0.02, 0.3], [-0.004, 0.02]], 0.012)),
          { x: q * 0.004, y: 0.84, z: 0.098, rx: -0.08, sx: q, tint: scaleTint(coat, 1.35), light: 0.85, rough: 0.95 },
        );
        lit(
          v,
          once('sleeve', [], () => tube([[0, 0, 0], [0.03, -0.2, 0.02], [0.025, -0.44, 0.06]], [0.056, 0.05, 0.04], { sides: 8 })),
          { x: q * 0.165, y: 1.1, sx: q, tint: coat, light: 0.7, rough: 0.95 },
        );
      }
      lit(
        v,
        once('shirt', [], () => sawn([[0, 0], [0.045, 0.24], [-0.045, 0.24]], 0.006)),
        { y: 0.87, z: 0.107, rx: -0.08, tint: [0.85, 0.83, 0.78], light: 0.9 },
      );
      lit(v, slab(0.022, 0.2, 0.005), { y: 0.99, z: 0.114, rx: -0.08, tint: hex(['#6e1f1f', '#c9a24a', '#2f6f6a'], r), light: 0.9 });
    } else lit(v, slab(0.012, 0.36, 0.004), { x: 0.06, y: 0.98, z: 0.1, tint: linear('#e0b83a'), light: 0.9 });
  });
  spread(s, many(s, 0.5), 0.28).forEach((x) => {
    for (let k = 0; k < 3; k++)
      lit(b, rod(0.42, 0.045, 8), {
        x: x - 0.21,
        y: s.y + 0.045 + (k === 2 ? 0.08 : 0),
        z: s.z - 0.12 - (k === 2 ? 0.045 : k * 0.09),
        rz: -Math.PI / 2,
        tint: hex(CLOTH, r),
        light: 0.8,
        rough: 0.95,
      });
  });
}

export function umbrellas(s) {
  const { b, r } = s, canopy = once('umbrella', [], () => lathe('umbrella', [[0.46, 0], [0.42, 0.08], [0.3, 0.17], [0.14, 0.225], [0, 0.24]], 8));
  spread(s, many(s, 0.95, 0.55), 0.55).forEach((x, i) => {
    const v = b.at({ x, y: s.y + 1.35 + (i % 2) * 0.32, z: s.z - 0.55, rx: 0.5, rz: r.range(-0.3, 0.3) }),
      c = hex(['#d8a02a', '#b5342a', '#2f5d72', '#e9e2d2'], r);
    lit(v, canopy, { tint: c, light: 0.8, rough: 0.8 });
    lit(v, rod(0.75, 0.007, 5), { y: -0.5, ...IRON, light: 0.6 });
  });
  spread(s, many(s, 0.6), 0.36).forEach((x, i) => {
    const z = s.z - 0.24;
    if (i % 2)
      for (const q of [-0.06, 0.06]) {
        lit(
          b,
          once('boot', [], () => tube([[0, 0.3, 0], [0, 0.1, 0], [0, 0.045, 0.03], [0, 0.04, 0.13]], [0.05, 0.043, 0.045, 0.036], { sides: 8 })),
          { x: x + q, y: s.y, z, ry: q * 3, tint: linear(i % 4 === 1 ? '#d8a02a' : '#2f5d4a'), light: 0.85, rough: 0.25, day: 0.5 },
        );
      }
    else {
      lit(b, cylinder(0.13, 0.035, 20), { x, y: s.y + 0.16, z, rx: Math.PI / 2, ...BRASS, light: 0.9 });
      lit(b, cylinder(0.112, 0.006, 20), { x, y: s.y + 0.16, z: z + 0.034, rx: Math.PI / 2, tint: [0.88, 0.85, 0.76], light: 0.95 });
      lit(b, slab(0.008, 0.15, 0.004), { x, y: s.y + 0.18, z: z + 0.043, rz: 0.7, tint: [0.02, 0.02, 0.02] });
    }
  });
}
