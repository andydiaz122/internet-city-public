// Things screwed to the front or standing before it: lamps, hanging signs, bells, notices, boards, benches, crates, pumpkins.
import { linear } from '../../geometry/colour.js';
import { random } from '../../geometry/random.js';
import { tube } from '../../geometry/shapes.js';
import { lathe, once, post, rod, sawn, Shape, slab, triangle } from './kit.js';
import { age, paintLine } from './lettering.js';
import { lit } from './room.js';

const BLACK = [0.022, 0.022, 0.024], WARM = [1, 0.86, 0.6];

const circle = (r, n = 16, x = 0, y = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });

/** Swan-neck lamp over a fascia: fixed at y on the wall, its shade hangs `out` in front of it, lit. */
export function gooseneck(b, { x, y, z = 0.02, out = 0.52, paint = BLACK, on = true }) {
  const v = b.at({ x, y, z });
  v.add('metal_painted', lathe('rose', [[0.05, 0], [0.05, 0.012], [0.02, 0.022], [0, 0.022]], 8), { rx: Math.PI / 2, tint: paint });
  v.add(
    'metal_painted',
    once('swan', [out], () =>
      tube(
        [[0, 0, 0], [0, 0.05, 0.05], [0, 0.17, out * 0.22], [0, 0.22, out * 0.5], [0, 0.19, out * 0.78], [0, 0.1, out * 0.94], [0, 0.02, out]],
        0.0115,
        { sides: 6 },
      ),
    ),
    { tint: paint },
  );
  const s = v.at({ y: 0.02, z: out, rx: -0.28 });
  s.add(
    'metal_painted',
    lathe('swan-shade', [[0.15, -0.15], [0.152, -0.142], [0.135, -0.1], [0.075, -0.045], [0.035, -0.03], [0.03, 0.015], [0, 0.02]], 14),
    { tint: paint },
  );
  if (on)
    lit(
      s,
      once('swan-light', [], () => {
        const m = new Shape(), ring = circle(0.142, 14);
        ring.forEach((p, i) => {
          const q = ring[(i + 1) % 14];
          triangle(m, [0, -0.115, 0], [p[0], -0.141, p[1]], [q[0], -0.141, q[1]], [0, -1, 0], [[0, 0], [0, 0], [0, 0]]);
        });
        return m.build();
      }),
      { tint: WARM, glow: 2.6 },
    );
}

/** Square street lantern on a bracket or flat on the wall (reach = 0.1). */
export function lantern(b, { x, y, z = 0, reach = 0.17, size = 1, paint = BLACK }) {
  const v = b.at({ x, y, z, s: size });
  v.add('metal_painted', slab(0.07, 0.2, 0.02, 0.006), { y: 0.04, z: 0.01, tint: paint });
  v.add(
    'metal_painted',
    once('lantern-arm', [reach], () => tube([[0, 0.1, 0.01], [0, 0.17, reach * 0.5], [0, 0.2, reach]], 0.009, { sides: 5 })),
    { tint: paint },
  );
  const l = v.at({ y: -0.13, z: reach });
  l.add(
    'metal_painted',
    once('lantern-cap', [], () => lathe('lantern-cap', [[0.082, 0.235], [0.086, 0.243], [0.03, 0.3], [0.03, 0.32], [0, 0.33]], 4)),
    { ry: Math.PI / 4, tint: paint },
  );
  l.add(
    'metal_painted',
    once('lantern-foot', [], () => lathe('lantern-foot', [[0, -0.02], [0.025, -0.015], [0.052, 0.01], [0.054, 0.02], [0, 0.02]], 4)),
    { ry: Math.PI / 4, tint: paint },
  );
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]])
    l.add('metal_painted', post(0.009, 0.225, 0.009), { x: sx * 0.046, y: 0.015, z: sz * 0.046, rz: -sx * 0.06, rx: sz * 0.06, tint: paint });
  lit(
    l,
    once('lantern-glass', [], () => lathe('lantern-glass', [[0.05, 0.02], [0.068, 0.235]], 4)),
    { ry: Math.PI / 4, tint: [1, 0.8, 0.5], light: 0.4, glow: 0.55, rough: 0.1 },
  );
  lit(l, lathe('flame', [[0.008, 0.06], [0.018, 0.09], [0.012, 0.14], [0, 0.16]], 6), { tint: WARM, glow: 5 });
}

const OUTLINES = {
  round: () => circle(0.3, 28),
  shield: () => [[-0.28, 0.34], [0.28, 0.34], [0.28, 0], [0.22, -0.18], [0.1, -0.32], [0, -0.38], [-0.1, -0.32], [-0.22, -0.18], [-0.28, 0]],
  board: () => [[-0.3, -0.24], [0.3, -0.24], [0.3, 0.24], [-0.3, 0.24]],
  tall: () => [[-0.2, -0.42], [0.2, -0.42], [0.2, 0.34], [0.12, 0.42], [-0.12, 0.42], [-0.2, 0.34]],
  loaf: () => [[-0.32, -0.16], [0.32, -0.16], [0.33, 0.05], [0.26, 0.17], [0.1, 0.2], [-0.1, 0.2], [-0.26, 0.17], [-0.33, 0.05]],
  key: () => {
    const gap = Math.asin(0.05 / 0.2),
      bow = Array.from({ length: 15 }, (_, i) => {
        const t = -Math.PI / 2 + gap + ((2 * Math.PI - 2 * gap) * i) / 14;
        return [Math.cos(t) * 0.2, 0.24 + Math.sin(t) * 0.2];
      });
    return [
      [-0.05, -0.42], [0.05, -0.42], [0.05, -0.36], [0.17, -0.36], [0.17, -0.28], [0.05, -0.28], [0.05, -0.22], [0.2, -0.22], [0.2, -0.14], [0.05, -0.14],
      ...bow,
    ];
  },
};

const HOLES = { key: () => [circle(0.095, 12, 0, 0.26)] };

/** Hanging sign, seen edge-on from the shop's front and full from the sidewalk. draw(g, w, h) paints both faces (cm). */
export function bladeSign(
  b,
  ctx,
  { x, y, z = 0.05, shape = 'round', reach = 0.72, paint, edge = [0.5, 0.36, 0.14], metal = BLACK, draw = null, lit: glows = 0 },
) {
  const v = b.at({ x, y, z }), outline = OUTLINES[shape](), xs = outline.map((p) => p[0]), ys = outline.map((p) => p[1]);
  const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys), top = Math.max(...ys), mid = (Math.max(...ys) + Math.min(...ys)) / 2;
  const hang = reach - w / 2;
  v.add('iron', slab(0.05, 0.3, 0.016, 0.004), { y: top + 0.06, z: 0.008, tint: metal });
  v.add('iron', rod(reach + 0.05, 0.011, 6), { y: top + 0.12, rx: Math.PI / 2 });
  v.add(
    'iron',
    once('blade-curl', [reach], () =>
      tube(
        [
          [0, 0, 0], [0, 0.03, reach * 0.3], [0, 0.1, reach * 0.55], [0, 0.19, reach * 0.62], [0, 0.23, reach * 0.52], [0, 0.2, reach * 0.44],
          [0, 0.17, reach * 0.48],
        ],
        0.008,
        { sides: 5 },
      ),
    ),
    { y: top + 0.12 },
  );
  v.add('iron', lathe('blade-tip', [[0, -0.02], [0.02, 0], [0, 0.05]], 6), { y: top + 0.12, z: reach + 0.05, rx: Math.PI / 2 });
  for (const s of [-0.3, 0.3]) v.add('iron', rod(0.1, 0.004, 4), { y: top + 0.02, z: hang + s * w });
  const board = v.at({ z: hang, ry: -Math.PI / 2 }); // its x runs out from the wall
  board.add('metal_painted', once('blade-board', [shape], () => sawn(outline, 0.034, { holes: (HOLES[shape] || (() => []))() })), { tint: paint, grime: 0.1 });
  if (!draw) return;
  for (const s of [1, -1])
    ctx.signs.add(board, { width: w - 0.012, height: h - 0.012, y: mid, z: s * 0.0185, ry: s > 0 ? 0 : Math.PI, sharpness: 300, lit: glows }, (g, W, H) => {
      const trace = (k) => {
        g.beginPath();
        outline.forEach(([px, py], i) => {
          const X = W / 2 + s * px * k, Y = H / 2 - (py - mid) * k;
          if (i) g.lineTo(X, Y);
          else g.moveTo(X, Y);
        });
        g.closePath();
      };
      g.save();
      trace(97);
      g.clip();
      draw(g, W, H);
      g.restore();
      trace(93);
      g.strokeStyle = `rgb(${edge.map((c) => Math.round(255 * c ** 0.45)).join(',')})`;
      g.lineWidth = 1.1;
      g.stroke();
      age(g, W, H, 0.5, shape);
    });
}

/** Brass plate with bell pushes and name cards; `n` flats. */
export function bells(b, ctx, { x, y = 1.38, z, n = 4, names = [] }) {
  const h = 0.05 + n * 0.042, v = b.at({ x, y, z });
  v.add('brass', slab(0.13, h, 0.012, 0.004), { z: 0.006, grime: 0.15 });
  for (let i = 0; i < n; i++)
    v.add(
      'steel',
      lathe('push', [[0.009, 0], [0.009, 0.006], [0.006, 0.009], [0, 0.009]], 7),
      { x: -0.045, y: h / 2 - 0.045 - i * 0.042, z: 0.012, rx: Math.PI / 2 },
    );
  ctx.signs.add(v, { width: 0.085, height: h - 0.03, x: 0.015, z: 0.0135, sharpness: 520 }, (g, W, H) => {
    for (let i = 0; i < n; i++) {
      const Y = (i + 0.5) * (H / n);
      g.fillStyle = '#f1ead8';
      g.fillRect(0.2, Y - 1.2, W - 0.4, 2.4);
      g.fillStyle = '#2a2520';
      g.font = '1.5px "American Typewriter"';
      g.fillText(names[i] || '', W / 2, Y + 0.1);
    }
  });
}

/** Paper stuck to a flat surface facing +z. lines: [text, face, share of height, colour?]. */
export function notice(b, ctx, { w = 0.21, h = 0.3, paper = '#f2ecdc', lines, tape = true, seed = 'notice', border = null, ...place }) {
  ctx.signs.add(b, { width: w, height: h, sharpness: 520, ...place }, (g, W, H) => {
    g.fillStyle = paper;
    g.fillRect(0.2, 0.2, W - 0.4, H - 0.4);
    if (border) {
      g.strokeStyle = border;
      g.lineWidth = 0.35;
      g.strokeRect(0.9, 0.9, W - 1.8, H - 1.8);
    }
    let y = H * 0.09;
    for (const [text, face, share, ink = '#26221d'] of lines) {
      const box = H * share;
      paintLine(g, text, { face, ink, x: W / 2, y: y + box / 2, w: W * 0.84, h: box * 0.86, spacing: 0.01 });
      y += box;
    }
    if (tape) {
      g.fillStyle = 'rgba(226,214,170,.85)';
      for (const [tx, ty, a] of [[2, 1.2, -0.7], [W - 2, 1.2, 0.7]]) {
        g.save();
        g.translate(tx, ty);
        g.rotate(a);
        g.fillRect(-2, -0.7, 4, 1.4);
        g.restore();
      }
    }
    age(g, W, H, 0.7, seed);
  });
}

/** Slate, yesterday's words half wiped off, today's on top. The slate is painted too: thin chalk alone would be dropped at the edges. */
function chalk(g, W, H, lines, seed) {
  const r = random('chalk-' + seed), total = lines.reduce((sum, l) => sum + l[2], 0);
  g.fillStyle = '#1b1f1d';
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 26; i++) {
    g.save();
    g.translate(r.range(0, W), r.range(0, H));
    g.rotate(r.range(-0.5, 0.2));
    g.fillStyle = `rgba(232,234,226,${r.range(0.015, 0.05)})`;
    g.beginPath();
    g.ellipse(0, 0, r.range(6, 22), r.range(1.5, 5), 0, 0, 7);
    g.fill();
    g.restore();
  }
  let y = H * 0.045;
  for (const [text, face, share, ink = '#f6f3ea'] of lines) {
    const box = (H * 0.91 * share) / total;
    paintLine(g, text, { face, ink, x: W / 2, y: y + box / 2, w: W * 0.93, h: box * 0.96, spacing: 0 });
    y += box;
  }
  for (let i = 0; i < 420; i++) {
    g.fillStyle = 'rgba(27,31,29,.55)';
    g.fillRect(r.range(0, W), r.range(0, H), 0.3, 0.16);
  } // chalk skips over the grain
}

/** Two-sided board on the sidewalk. lines as in notice(), in chalk. */
export function chalkBoard(b, ctx, { x, z, ry = 0, w = 0.56, h = 0.92, lines, seed = 'board' }) {
  const v = b.at({ x, z, ry }), lean = 0.17;
  for (const s of [1, -1]) {
    const f = v.at({ z: s * (Math.sin(lean) * h + 0.012), ry: s > 0 ? 0 : Math.PI }).at({ rx: -lean });
    f.add('wood_varnished', slab(w, 0.055, 0.028, 0.006), { y: h - 0.03, tint: [1.3, 1.25, 1.2] });
    f.add('wood_varnished', slab(w, 0.055, 0.028, 0.006), { y: 0.14, tint: [1.3, 1.25, 1.2], grime: 0.25 });
    for (const q of [-1, 1]) f.add('wood_varnished', post(0.045, h, 0.028, 0.006), { x: q * (w / 2 - 0.022), tint: [1.3, 1.25, 1.2], grime: 0.2 });
    f.add('wood_painted', post(w - 0.08, h - 0.2, 0.012), { y: 0.16, tint: [0.018, 0.02, 0.019] });
    ctx.signs.add(f, { width: w - 0.09, height: h - 0.21, y: 0.155 + (h - 0.21) / 2, z: 0.008, sharpness: 420 }, (g, W, H) => chalk(g, W, H, lines, seed));
  }
}

/** Slatted bench against the wall. */
export function bench(b, { x, z = 0.34, w = 1.5, paint = null, seed = 0 }) {
  const v = b.at({ x, z }), wood = paint ? 'wood_painted' : 'wood_varnished', o = { tint: paint || [1.6, 1.5, 1.4], grime: 0.2 };
  for (let i = 0; i < 4; i++) v.add(wood, slab(w, 0.032, 0.085, 0.008), { y: 0.45 - (i === 0 ? 0.008 : 0), z: 0.165 - i * 0.1, rx: i === 0 ? 0.12 : 0, ...o });
  for (let i = 0; i < 3; i++) v.add(wood, slab(w, 0.075, 0.026, 0.008), { y: 0.57 + i * 0.105, z: -0.2 - i * 0.022, rx: -0.2, ...o });
  for (const s of w > 1.8 ? [-1, 0, 1] : [-1, 1]) {
    const leg = v.at({ x: s * (w / 2 - 0.14) });
    leg.add(
      'iron',
      once('bench-leg', [], () =>
        tube([[0, 0, 0.21], [0, 0.22, 0.17], [0, 0.43, 0.2], [0, 0.435, -0.14], [0, 0.5, -0.19], [0, 0.84, -0.265]], 0.017, { sides: 6 }),
      ),
      {},
    );
    leg.add('iron', once('bench-foot', [], () => tube([[0, 0, -0.27], [0, 0.2, -0.18], [0, 0.43, -0.13]], 0.017, { sides: 6 })), {});
    leg.add('iron', once('bench-arm', [], () => tube([[0, 0.43, 0.2], [0, 0.62, 0.215], [0, 0.665, 0.14], [0, 0.655, -0.2]], 0.014, { sides: 6 })), {});
  }
}

/** Slatted wooden crate; fill(v, w, d) puts things in it, v standing on the crate's bottom board. */
export function crate(b, { x, y = 0, z, ry = 0, rx = 0, w = 0.5, h = 0.24, d = 0.34, tint = [2, 1.75, 1.35], fill = null }) {
  const v = b.at({ x, y, z, ry, rx }), o = { tint, grime: 0.2 };
  v.add('plywood', slab(w, 0.012, d), { y: 0.02, ...o });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const y1 = 0.075 + i * (h - 0.11);
      v.add('plywood', slab(w, 0.075, 0.011), { y: y1, z: (s * d) / 2, ...o });
      v.add('plywood', slab(0.011, 0.075, d), { x: (s * w) / 2, y: y1, ...o });
    }
    for (const q of [-1, 1]) v.add('plywood', post(0.028, h, 0.028), { x: s * (w / 2 - 0.02), z: q * (d / 2 - 0.02), ...o });
  }
  if (fill) fill(v.at({ y: 0.03 }), w - 0.03, d - 0.03);
}

const gourd = (ribs) =>
  once('pumpkin', [ribs], () => {
    const m = new Shape(), rows = 6, cols = ribs * 2;
    const p = (i, k) => {
      const a = (i / cols) * Math.PI * 2, t = (k / rows) * Math.PI, rib = i % 2 ? 1 : 0.88, r = Math.sin(t) ** 0.72 * rib;
      return [Math.cos(a) * r, -Math.cos(t) * 0.72 * (1 - 0.16 * Math.exp(-(((t - Math.PI) / 0.5) ** 2))), Math.sin(a) * r];
    };
    for (let k = 0; k < rows; k++)
      for (let i = 0; i < cols; i++) {
        const [a, b, c, d] = [p(i + 1, k), p(i, k), p(i, k + 1), p(i + 1, k + 1)],
          n = (q) => {
            const l = Math.hypot(q[0], q[1] * 1.7, q[2]) || 1;
            return [q[0] / l, (q[1] * 1.7) / l, q[2] / l];
          };
        const base = m.position.length / 3;
        [[a, i + 1], [b, i], [c, i], [d, i + 1]].forEach(([q, col]) => {
          const dark = col % 2 ? 1 : 0.66;
          m.paint(dark, dark * 0.96, dark * 0.9, 0.05);
          m.vertex(q, n(q), [q[0], q[1]]);
        });
        m.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    return m.build();
  });

const PUMPKINS = ['#d8691a', '#e07b22', '#c9571a', '#e3a04a', '#d9cbb0', '#8a9a72'];

export function pumpkin(b, r, { x, y = 0, z, size = 0.17, colour = null }) {
  const flat = r.range(0.82, 1.05), v = b.at({ x, y: y + size * 0.7 * flat, z, ry: r.range(0, 6), rz: r.range(-0.08, 0.08) });
  v.add('stucco', gourd(size > 0.15 ? 9 : 7), { sx: size, sy: size * flat, sz: size, tint: linear(colour || r.pick(PUMPKINS)) });
  v.add(
    'wood_painted',
    once('stalk', [], () => tube([[0, 0, 0], [0.01, 0.5, 0], [0.12, 0.9, 0.05]], 0.13, { sides: 5 })),
    { y: size * 0.6 * flat, s: size * 0.42, tint: linear('#6b6a3a') },
  );
}

/** A few letters and flyers nobody picked up. */
export function letterPile(b, r, { x, z, n = 9, spread = 0.4, y = 0.01 }) {
  for (let i = 0; i < n; i++)
    b.add('stucco', slab(r.pick([0.23, 0.16, 0.21]), 0.003, r.pick([0.11, 0.2, 0.15])), {
      x: x + r.range(-spread, spread),
      y: y + i * 0.0032,
      z: z + r.range(-spread * 0.4, spread * 0.4),
      ry: r.range(0, 6),
      tint: r.pick([[0.8, 0.76, 0.66], [0.72, 0.7, 0.66], [0.75, 0.62, 0.45], [0.62, 0.3, 0.2], [0.5, 0.6, 0.62]]),
      grime: 0.25,
    });
}
