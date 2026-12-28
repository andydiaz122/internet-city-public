// Displays for idle hours: records, bicycles, toys, chess, stars, radios, and the first web server.
import { TorusKnotGeometry } from 'three/webgpu';
import { linear, scaleTint } from '../../../geometry/colour.js';
import { tube } from '../../../geometry/shapes.js';
import { lathe, once, post, rod, sawn, slab } from '../kit.js';
import { card, lit } from '../room.js';
import { ball, bookPile, BRASS, cylinder, hex, hoop, IRON, many, rim, shelf, spread, ticket, wide, WOOD } from './parts.js';

/** One of the four printed covers, for a sleeve or a magazine w x h. */
export const cover = (q, w, h) => ({ picture: 'sleeves', key: `cover${q} ${w}`, fit: (u, v) => [(q + u / w + 0.5) / 4, v / h + 0.5] });

export function records(s) {
  const { b, r } = s;
  for (let k = 0; k < 2; k++)
    spread(s, many(s, 0.4), 0.28).forEach((x) =>
      lit(b, post(0.31, 0.31, 0.012), {
        x,
        y: s.y + 0.02 + k * 0.5,
        z: s.z - 0.2 - k * 0.3,
        rx: -0.16,
        ry: r.range(-0.12, 0.12),
        ...cover(r.int(0, 3), 0.31, 0.31),
        light: 0.88,
        rough: 0.4,
      }),
    );
  shelf(s, 0.5, s.z - 0.5, 0.2);
  const x = s.x0 + wide(s) * 0.3, z = s.z - s.d + 0.32;
  lit(b, slab(0.46, 0.12, 0.36, 0.01), { x, y: s.y + 1.12, z, ...WOOD, light: 0.8 });
  lit(b, cylinder(0.15, 0.012, 24), { x: x - 0.03, y: s.y + 1.18, z, tint: [0.012, 0.012, 0.014], rough: 0.15, day: 0.6, light: 0.9 });
  lit(b, cylinder(0.045, 0.014, 14), { x: x - 0.03, y: s.y + 1.181, z, tint: linear('#d8672f'), light: 0.9 });
}

export function bicycle(s, x, y, z, ry, colour, k = 1, light = 0.8) {
  const v = s.b.at({ x, y, z, ry, s: k }),
    paint = { tint: linear(colour), light, rough: 0.25, day: 0.5 },
    steel = { tint: [0.6, 0.6, 0.62], metal: 0.85, rough: 0.22, day: 0.5, light };
  const A = [-0.5, 0.34, 0], C = [-0.04, 0.29, 0], T = [-0.17, 0.8, 0], H = [0.36, 0.83, 0], L = [0.385, 0.7, 0], F = [0.53, 0.34, 0];
  const pipe = (n, p, q, w = 0.014) => lit(v, once('bike-' + n, [w], () => tube([p, q], w, { sides: 6 })), paint);
  pipe('top', T, H);
  pipe('down', C, L, 0.017);
  pipe('seat', C, [-0.185, 0.86, 0]);
  pipe('head', [0.35, 0.87, 0], L, 0.018);
  pipe('chain', A, C, 0.009);
  pipe('stay', A, T, 0.008);
  lit(v, once('bike-fork', [], () => tube([L, [0.46, 0.5, 0], F], 0.012, { sides: 6 })), steel);
  for (const [wx, wy] of [[A[0], A[1]], [F[0], F[1]]]) {
    lit(v, hoop(0.325, 0.018, 22, 3), { x: wx, y: wy, tint: [0.02, 0.02, 0.02], light: 0.7, rough: 0.8 });
    for (const q of [0, 1]) lit(v, rim(0.303, 0.008, 22), { x: wx, y: wy, z: q ? -0.006 : 0.006, ry: q * Math.PI, ...steel });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI;
      lit(v, once('spoke', [], () => rod(0.6, 0.0016, 3)), { x: wx - Math.cos(a) * 0.3, y: wy - Math.sin(a) * 0.3, rz: a - Math.PI / 2, ...steel });
    }
    lit(v, once('hub', [], () => rod(0.07, 0.016, 6)), { x: wx, y: wy, z: -0.035, rx: Math.PI / 2, ...steel });
  }
  lit(v, cylinder(0.085, 0.006, 18), { x: C[0], y: C[1], z: 0.03, rx: Math.PI / 2, ...steel });
  lit(
    v,
    once('saddle', [], () => sawn([[-0.13, 0.02], [-0.08, 0.035], [0.12, 0.02], [0.13, 0], [0, -0.012], [-0.1, -0.025]], 0.09)),
    { x: -0.2, y: 0.885, tint: linear('#6b3a1f'), light: 0.85 },
  );
  lit(
    v,
    once('handlebar', [], () =>
      tube([[-0.05, -0.02, -0.26], [0.0, 0.03, -0.22], [0.05, 0.05, -0.08], [0.05, 0.05, 0.08], [0, 0.03, 0.22], [-0.05, -0.02, 0.26]], 0.011, { sides: 6 }),
    ),
    { x: 0.35, y: 0.9, ...steel },
  );
}

export function bikes(s) {
  const n = Math.max(1, Math.floor((wide(s) - 0.3) / (s.side ? 2.2 : 1.45))), colours = ['#b5442f', '#e0b83a', '#2f6f6a', '#d9d2c0'];
  spread(s, n, Math.min(0.95, wide(s) / 2)).forEach((x, i) => {
    bicycle(s, x, s.y, s.z - 0.4 - (i % 2) * 0.12, (i % 2 ? Math.PI : 0) + 0.1, colours[i % 4], wide(s) < 1.7 ? Math.min(1, (wide(s) - 0.2) / 1.75) : 1);
  });
  if (wide(s) > 2.4 && !s.side) bicycle(s, (s.x0 + s.x1) / 2, s.y + 1.45, s.z - s.d + 0.1, 0.0, '#38485e', 0.95);
}

/** The shapes everybody meets first. */
export function primitives(s) {
  const { b } = s, n = many(s, 0.8, 0.45);
  spread(s, n, 0.45).forEach((x, i) => {
    const z = s.z - 0.42, h = [0.5, 0.75, 0.35, 0.6][i % 4], o = { x, z, light: 0.95, rough: 0.35, day: 0.6 };
    lit(b, post(0.42, h, 0.42, 0.006), { x, y: s.y, z, tint: [0.75, 0.75, 0.73], light: 0.7 });
    if (i % 4 === 0)
      lit(b, once('knot', [], () => new TorusKnotGeometry(0.17, 0.055, 72, 9)), { ...o, y: s.y + h + 0.27, ry: 0.5, tint: linear('#2fa36b') });
    else if (i % 4 === 1) lit(b, slab(0.28, 0.28, 0.28), { ...o, y: s.y + h + 0.24, ry: 0.7, rx: 0.5, tint: linear('#c9c4ba') });
    else if (i % 4 === 2) lit(b, ball(0.2, 20), { ...o, y: s.y + h + 0.2, tint: linear('#d8432e') });
    else {
      const e = 0.26, m = { ...o, tint: linear('#e8b22a'), glow: 0.4 };
      for (const [ax, rot] of [['y', {}], ['x', { rz: -Math.PI / 2 }], ['z', { rx: Math.PI / 2 }]])
        for (const p of [0, e])
          for (const q of [0, e]) {
            const at = ax === 'y' ? [p, 0, q] : ax === 'x' ? [0, p, q] : [p, q, 0];
            lit(b, rod(e, 0.006, 4), { ...m, x: x - e / 2 + at[0], y: s.y + h + 0.08 + at[1], z: z - e / 2 + at[2], ...rot });
          }
    }
  });
}

export function toys(s) {
  const { b, r } = s, paint = ['#d8432e', '#2f7f9f', '#3f8a5a', '#e07a2f', '#e0b83a', '#7a5aa0'];
  shelf(s, 0.55, s.z - s.d * 0.72, 0.26);
  spread(s, many(s, 0.34), 0.25).forEach((x, i) =>
    lit(b, i % 2 ? ball(0.09, 12) : slab(0.15, 0.15, 0.15, 0.012), {
      x,
      y: s.y + 0.565 + (i % 2 ? 0.09 : 0.075),
      z: s.z - s.d * 0.72,
      ry: r.range(0, 1),
      tint: hex(paint, r),
      light: 0.85,
      rough: 0.35,
    }),
  );
  spread(s, many(s, 0.5), 0.3).forEach((x, i) => {
    const z = s.z - 0.24, v = b.at({ x, y: s.y, z, ry: r.range(-0.4, 0.4) });
    if (i % 3 === 0) {
      lit(v, slab(0.3, 0.09, 0.15, 0.02), { y: 0.085, tint: hex(paint, r), light: 0.85, rough: 0.2 });
      lit(v, slab(0.16, 0.08, 0.13, 0.02), { x: -0.02, y: 0.16, tint: [0.85, 0.83, 0.78], light: 0.85, rough: 0.2 });
      for (const p of [-0.09, 0.09])
        for (const q of [-0.07, 0.07]) lit(v, cylinder(0.042, 0.02, 10), { x: p, y: 0.042, z: q + 0.01, rx: Math.PI / 2, tint: [0.03, 0.03, 0.03] });
    } else if (i % 3 === 1)
      for (let k = 0; k < 5; k++) lit(v, cylinder(0.1 - k * 0.016, 0.042, 12), { y: k * 0.043, tint: linear(paint[k]), light: 0.85, rough: 0.3 });
    else {
      const fur = { tint: linear('#a87a4a'), light: 0.8, rough: 1 };
      lit(v, ball(0.1, 10), { y: 0.1, ...fur });
      lit(v, ball(0.075, 10), { y: 0.25, ...fur });
      for (const q of [-1, 1]) {
        lit(v, ball(0.028, 7), { x: q * 0.055, y: 0.31, ...fur });
        lit(v, ball(0.036, 7), { x: q * 0.095, y: 0.15, z: 0.03, sy: 1.6, ...fur });
        lit(v, ball(0.04, 7), { x: q * 0.06, y: 0.035, z: 0.09, sz: 1.5, ...fur });
      }
      lit(v, ball(0.03, 7), { y: 0.235, z: 0.065, tint: linear('#d9b98a'), light: 0.9 });
      lit(v, ball(0.01, 5), { y: 0.245, z: 0.094, tint: [0.02, 0.02, 0.02] });
    }
  });
}

const PIECES = {
  pawn: [[0.03, 0], [0.03, 0.01], [0.012, 0.025], [0.009, 0.045], [0.018, 0.055], [0.01, 0.066], [0, 0.072]],
  king: [[0.036, 0], [0.036, 0.012], [0.014, 0.035], [0.011, 0.085], [0.024, 0.1], [0.02, 0.125], [0.006, 0.13], [0.006, 0.15], [0, 0.15]],
  rook: [[0.033, 0], [0.033, 0.012], [0.016, 0.03], [0.015, 0.065], [0.023, 0.07], [0.023, 0.09], [0, 0.09]],
};

export function chess(s) {
  const { b, r } = s;
  spread(s, Math.max(1, Math.round(wide(s) / 0.95)), 0.48).forEach((x, i) => {
    const z = s.z - 0.36, big = 1.55, v = b.at({ x, y: s.y + 0.02, z, ry: 0.12 * (i % 2 ? -1 : 1) }), cell = 0.062 * big;
    lit(v, slab(0.56 * big, 0.04, 0.56 * big, 0.008), { y: 0.02, ...WOOD, tint: [0.6, 0.42, 0.3], light: 0.6 });
    lit(v, slab(cell * 8, 0.004, cell * 8), {
      y: 0.042,
      picture: 'chequer',
      key: 'board',
      fit: (u, w) => [u / (cell * 8) + 0.5, w / (cell * 8) + 0.5],
      light: 0.8,
      rough: 0.3,
    });
    for (let k = 0; k < 15; k++) {
      const kind = k < 2 ? 'king' : k < 5 ? 'rook' : 'pawn', white = k % 2;
      lit(v, lathe(kind, PIECES[kind], 7), {
        x: (r.int(0, 7) - 3.5) * cell,
        y: 0.044,
        z: (white ? r.int(3, 7) : r.int(0, 4)) * cell - 3.5 * cell,
        s: big,
        tint: white ? [0.8, 0.72, 0.55] : [0.035, 0.022, 0.018],
        light: 0.85,
        rough: 0.25,
      });
    }
  });
}

export function observatory(s) {
  const { b } = s, x = s.x0 + wide(s) * 0.36, z = s.z - 0.5;
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + 0.4;
    lit(
      b,
      once('tripod-leg', [i], () => tube([[0, 1.0, 0], [Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34]], 0.017, { sides: 5 })),
      { x, y: s.y, z, ...WOOD, light: 0.7 },
    );
  }
  const t = b.at({ x, y: s.y + 1.06, z, rz: 0.62, ry: -0.5 });
  lit(t, once('telescope', [], () => rod(0.95, 0.062, 14)), { x: 0.5, rz: Math.PI / 2, tint: [0.82, 0.82, 0.8], light: 0.9, rough: 0.2, day: 0.5 });
  lit(t, once('telescope-hood', [], () => rod(0.16, 0.074, 14)), { x: 0.62, rz: Math.PI / 2, ...BRASS, light: 0.9 });
  lit(t, once('eyepiece', [], () => rod(0.16, 0.026, 10)), { x: -0.44, rz: Math.PI / 2, ...BRASS, light: 0.9 });
  lit(b, ball(0.26, 22), { x: s.x1 - 0.55, y: s.y + 1.25, z: s.z - 0.55, tint: [0.62, 0.6, 0.55], light: 0.95, rough: 1 });
  lit(b, rod(0.8, 0.003, 3), { x: s.x1 - 0.55, y: s.y + 1.5, z: s.z - 0.55, tint: [0.1, 0.1, 0.1] });
  if (wide(s) > 2) lit(b, ball(0.1, 14), { x: s.x1 - 1.15, y: s.y + 1.62, z: s.z - 0.4, tint: linear('#b5532a'), light: 0.95 });
}

export function radios(s) {
  const { b, r } = s;
  shelf(s, 0.6, s.z - s.d * 0.7, 0.3);
  const set = (x, y, z, k) => {
    const v = b.at({ x, y, z, s: k, ry: r.range(-0.15, 0.15) }), body = linear(r.pick(['#5b3420', '#7a4a2a', '#b5442f', '#d9cfae', '#2f5d52']));
    lit(v, post(0.38, 0.25, 0.17, 0.03), { tint: body, light: 0.75, rough: 0.25, day: 0.5 });
    lit(v, slab(0.19, 0.17, 0.006), { x: -0.07, y: 0.128, z: 0.087, tint: [0.55, 0.45, 0.28], light: 0.7, rough: 0.9 });
    for (let i = 0; i < 5; i++) lit(v, slab(0.19, 0.006, 0.006), { x: -0.07, y: 0.065 + i * 0.031, z: 0.091, tint: scaleTint(body, 0.6) });
    lit(v, slab(0.11, 0.07, 0.006), { x: 0.11, y: 0.17, z: 0.087, tint: [1, 0.72, 0.32], glow: 1.1 });
    for (const q of [0.08, 0.14]) lit(v, cylinder(0.018, 0.02, 9), { x: q, y: 0.07, z: 0.085, rx: Math.PI / 2, ...BRASS, light: 0.9 });
  };
  spread(s, many(s, 0.55), 0.34).forEach((x) => set(x, s.y + 0.615, s.z - s.d * 0.7, r.range(0.85, 1.1)));
  spread(s, many(s, 0.85), 0.42).forEach((x, i) => {
    set(x, s.y, s.z - 0.28, r.range(1.15, 1.4));
    if (i % 2 === 0)
      for (let k = 0; k < 9; k++)
        lit(
          b,
          once('leaf', [], () => sawn([[0, 0], [0.035, 0.09], [0.02, 0.2], [0, 0.24], [-0.02, 0.2], [-0.035, 0.09]], 0.003)),
          { x: x + 0.38, y: s.y + 0.1, z: s.z - 0.24, ry: k * 0.7, rx: 0.4 + (k % 3) * 0.2, s: 1.1, tint: linear(k % 2 ? '#3f6a34' : '#5a8a44'), light: 0.8 },
        );
    if (i % 2 === 0)
      lit(
        b,
        lathe('small-pot', [[0.05, 0], [0.07, 0.11], [0.075, 0.12], [0, 0.11]], 9),
        { x: x + 0.38, y: s.y, z: s.z - 0.24, tint: linear('#a8603c'), light: 0.75 },
      );
  });
}

/** Where it all began: one machine on one desk. */
export function firstServer(s) {
  const { b, r } = s, x = (s.x0 + s.x1) / 2, z = s.z - 0.5;
  lit(b, slab(1.3, 0.035, 0.66, 0.006), { x, y: s.y + 0.5, z, ...WOOD, light: 0.7 });
  for (const q of [-1, 1]) lit(b, post(0.04, 0.48, 0.6), { x: x + q * 0.6, y: s.y, z, ...IRON, light: 0.4 });
  lit(b, slab(0.44, 0.37, 0.36, 0.02), { x: x - 0.1, y: s.y + 0.77, z: z - 0.05, tint: [0.03, 0.03, 0.033], light: 0.7, rough: 0.4 });
  card(b, 'screen', 0.36, 0.28, { x: x - 0.1, y: s.y + 0.635, z: z + 0.132, light: 0, glow: 0.85 });
  lit(b, slab(0.3, 0.3, 0.3, 0.006), { x: x + 0.42, y: s.y + 0.67, z: z - 0.05, tint: [0.03, 0.03, 0.033], light: 0.7 });
  lit(b, slab(0.42, 0.025, 0.16, 0.005), { x: x - 0.08, y: s.y + 0.53, z: z + 0.24, tint: [0.05, 0.05, 0.055], light: 0.8 });
  ticket(s, x + 0.42, s.y + 0.66, z + 0.108, ['this machine', 'is a server', 'do not turn off'], { w: 0.2, h: 0.13, ink: '#b5342a', face: 'marker', rx: 0 });
  spread(s, 2, 0.35).forEach((q) => bookPile(s, q, s.y, s.z - 0.25, r.int(4, 8)));
}
