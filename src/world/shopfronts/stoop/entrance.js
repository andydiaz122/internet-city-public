// The parlour door of a row house at the head of its steps, with railings, lantern, bells and sometimes a wreath.
import { linear, mixTint, scaleTint } from '../../../geometry/colour.js';
import { tube } from '../../../geometry/shapes.js';
import { addressStrip } from '../addresses.js';
import { jamb, leaf, recess, threshold, transomLight } from '../doors.js';
import { bells, lantern, pumpkin } from '../fixtures.js';
import { newel, railing, treadUnder, underStoop } from '../ironwork.js';
import { archPath, lathe, once, post, sawn, Shape, slab, sweep, triangle } from '../kit.js';
import { paintLine } from '../lettering.js';
import { raisedWord } from '../letters3d.js';
import { consoleBracket, pilaster } from '../parts.js';
import { card, lit, room } from '../room.js';
import { archLight } from '../windows.js';
import { flight, hood } from './stonework.js';

/** The parlour door: its steps, what frames it, the leaf at the back of a small vestibule. */
export function entrance(s) {
  const { b, ctx, L, r, stone, spec, iron, door } = s, d = L.door, head = d.y + d.h, top = head + d.transom, half = d.w / 2, o = { tint: stone.tint };
  const v = b.at({ x: d.x }), wide = d.w + 2 * d.surround, flightW = wide + 0.06, arch = s.crown === 'arch';
  v.add(stone.material, flight(flightW, L.risers, L.floor, L.tread), o);
  v.add(stone.material, slab(flightW, 0.06, d.set + 0.05, 0.012), {
    y: L.floor - 0.022,
    z: (0.05 - d.set) / 2 - 0.02,
    tint: scaleTint(stone.tint, 1.05),
    grime: 0.15,
  });

  if (s.crown === 'classical') {
    const white = linear(r.pick(['#e6e0d2', '#e6e0d2', '#d9d0bd', '#ece8de']));
    for (const q of [-1, 1])
      pilaster(v, {
        x: q * (half + d.surround / 2),
        w: d.surround,
        y0: d.y,
        y1: top + 0.02,
        proj: 0.1,
        back: 0.05,
        paint: white,
        face: r.chance(0.5) ? 'flute' : 'panel',
        grime: 0.12,
      });
    v.add('wood_painted', slab(wide, 0.2, 0.1, 0.006), { y: top + 0.11, z: 0.05, tint: white, grime: 0.1 });
    v.add('wood_painted', slab(wide - 0.1, 0.012, 0.012), { y: top + 0.075, z: 0.105, tint: white });
    hood(v, { x: 0, y: top + 0.2, w: wide, out: 0.1, stone: { material: 'wood_painted', tint: white }, k: 0.95 });
  } else {
    const y1 = arch ? head - 0.02 : 3.42;
    for (const q of [-1, 1]) {
      pilaster(v, {
        x: q * (half + d.surround / 2),
        w: d.surround,
        y0: d.y,
        y1,
        proj: 0.1,
        back: 0.05,
        material: stone.material,
        paint: stone.tint,
        face: 'panel',
        grime: 0.1,
      });
      if (!arch) consoleBracket(v, { x: q * (half + d.surround / 2), y: 3.4, w: 0.18, h: 0.4, out: 0.3, material: stone.material, paint: stone.tint });
    }
    if (arch) {
      const rise = d.transom - 0.02, y = head;
      v.add(
        stone.material,
        once('door-arch', [d.w, rise, d.surround], () =>
          sweep(
            [
              [d.surround, -0.02], [d.surround, 0.07], [d.surround * 0.8, 0.1], [d.surround * 0.62, 0.1], [d.surround * 0.5, 0.065], [0.05, 0.065],
              [0.02, 0.045], [0, 0.0], [0, -0.05],
            ],
            archPath(d.w, 0, rise, { steps: 16 }),
            { on: 'wall', round: true },
          ),
        ),
        { y, tint: stone.tint, grime: 0.08 },
      );
      v.add(
        stone.material,
        once('door-keystone', [], () => sawn([[-0.08, 0], [0.08, 0], [0.125, 0.36], [-0.125, 0.36]], 0.19)),
        { y: y + rise - 0.035, z: 0.075, tint: scaleTint(stone.tint, 1.08), grime: 0.06 },
      );
      if (r.chance(0.6))
        v.add(stone.material, raisedWord(r.pick(['@', '&', '#', '~']), { face: 'rockwell', height: 0.24, depth: 0.018 }).geometry, {
          y: y + rise + 0.16,
          z: 0.17,
          tint: scaleTint(stone.tint, 1.15),
        });
    } else {
      v.add(stone.material, slab(d.w + 0.02, 3.826 - top, 0.06), { y: (3.814 + top) / 2, z: 0.0, tint: stone.tint, grime: 0.15 });
      hood(v, { x: 0, y: 3.81, w: wide + 0.04, out: 0.3, stone, k: 1 });
    }
  }

  // The address goes from pilaster to pilaster right above the leaf, where the number of the house would be.
  const number = spec.enter ? '' : s.number;
  if (spec.enter) addressStrip(v, ctx, s.address, { y: head + 0.2, z: 0.125, room: wide + 0.1, seed: spec.seed });

  // Vestibule and door.
  const lining = mixTint(s.sash, [0.3, 0.2, 0.12], 0.25), back = d.set, inner = d.h - 0.05;
  v.add('wood_painted', recess(d.w - 0.014, d.h + d.transom - (arch ? 0.02 : 0) - 0.008, back - 0.12), { y: d.y, z: -0.12, tint: lining, grime: 0.1 });
  const w = v.at({ y: d.y, z: -back }),
    double = d.w > 1.25,
    hand = L.side > 0 ? -1 : 1,
    wear = r.range(0.05, 0.3),
    kind = spec.enter || r.chance(0.6) ? 'arched' : 'panel';
  w.add('wood_painted', jamb(d.w - 0.1, inner), { tint: s.sash, grime: 0.06 });
  const lw = d.w - 0.1;
  if (double)
    for (const q of [-1, 1])
      leaf(w.at({ x: (q * lw) / 4, z: -0.012 }), {
        w: lw / 2 - 0.004,
        h: inner - 0.006,
        kind: 'arched',
        paint: door,
        hand: -q,
        handle: 'knob',
        letterbox: q > 0,
        wear,
      });
  else leaf(w.at({ z: -0.012 }), { w: lw - 0.006, h: inner - 0.006, kind, paint: door, hand, handle: 'knob', wear });
  if (arch) {
    archLight(w, { x: 0, y: d.h, z: 0, w: d.w, rise: d.transom - 0.02, f: 0.04, paint: s.sash, spokes: 3 });
    if (number)
      ctx.signs.add(w, { width: 0.42, height: 0.2, y: d.h + 0.18, z: 0.012, sharpness: 420 }, (g, W, H) =>
        paintLine(g, number, { face: 'clarendon', style: 'gilt', x: W / 2, y: H / 2, w: W * 0.94, h: H * 0.95, spacing: 0.05 }),
      );
  } else transomLight(w, ctx, { w: d.w, h: d.transom, y: d.h, paint: s.sash, number });
  if (kind === 'panel') w.add('wood_painted', post(d.w, d.h, 0.01), { z: -0.09, tint: [0.02, 0.02, 0.02] });
  // A bowl flat against the ceiling: a hanging globe would cover the number on the transom.
  lit(
    v,
    lathe('hall-lamp', [[0, -0.072], [0.06, -0.06], [0.09, -0.035], [0.095, 0]], 14),
    { y: top - (arch ? 0.02 : 0) - 0.012, z: -0.2, tint: [1, 0.86, 0.62], glow: 1.5 },
  );
  room(b.at({ y: d.y }), {
    x0: d.x - 0.85,
    x1: d.x + 0.85,
    z: -back - 0.08,
    depth: 2.4,
    ceiling: 2.78,
    picture: 'hall',
    light: 0.8,
    lamps: 1,
    shade: 'globe',
    lampY: 2.2,
  });
  if (spec.enter) threshold(v, d.w - 0.14, 0.38, { y: L.floor, z: -back + 0.06 });
  else
    card(v, r.pick(['paper', 'rug']), d.w * 0.66, 0.36, {
      y: L.floor + 0.012,
      z: -0.02,
      rx: -Math.PI / 2,
      tint: scaleTint(linear('#7a5a3a'), 1.3),
      light: 0.1,
      day: 0.8,
      rough: 1,
    });

  if (!spec.enter)
    bells(b, ctx, {
      x: d.x + hand * (half + d.surround * 0.5),
      y: d.y + 1.28,
      z: 0.1,
      n: r.int(3, 5),
      names: Array.from({ length: 5 }, () => r.pick(['ADMIN', 'ROOT', 'GUEST', 'NOBODY', 'A. COWARD', 'USER 7', 'TEST', 'DAEMON', 'LOCAL', 'NULL'])),
    });
  lantern(b, { x: d.x - L.side * (half + d.surround + 0.16), y: d.y + 1.86, z: 0.0, size: 1.15, paint: iron });
  if (!spec.enter && r.chance(0.4)) wreath(w, r, { y: 1.5, z: 0.02 });
  rails(s, flightW);
}

function wreath(b, r, { y, z }) {
  const leafShape = once('wreath-leaf', [], () => {
    const m = new Shape(), q = [0, 0.05, 0.012], rim = [[0, 0], [0.028, 0.035], [0.02, 0.078], [0, 0.1], [-0.02, 0.078], [-0.028, 0.035]];
    rim.forEach(([x, h], i) => {
      const [u, v] = rim[(i + 1) % 6];
      triangle(m, [x, h, 0], [u, v, 0], q, [x * 9, 0, 1], [[x, h], [u, v], [0, 0.05]]);
    });
    return m.build();
  });
  for (let i = 0; i < 26; i++) {
    const a = (i / 13) * Math.PI * 2 + (i > 12 ? 0.24 : 0), k = i > 12 ? 0.115 : 0.155;
    b.add('stucco', leafShape, {
      x: Math.cos(a) * k,
      y: y + Math.sin(a) * k,
      z: z + (i % 3) * 0.007,
      rz: a - 0.5 + (i % 2),
      rx: -0.35,
      tint: linear(r.pick(['#b5532a', '#d8902a', '#8a3a24', '#6b6a3a', '#c9742a'])),
    });
  }
}

/** Railings on both sides, newels at the foot, the gate below, and what the season has put on the steps. */
function rails(s, flightW) {
  const { b, ctx, L, r, iron, stone, spec } = s,
    d = L.door,
    n = L.risers,
    { floor, tread, reach } = L,
    foot = reach - tread * 0.5,
    style = r.pick(['plain', 'rings', 'scrolls']);
  const at = flightW / 2 - 0.075;
  for (const q of [-1, 1]) {
    const v = b.at({ x: d.x + q * at }), over = railing(v, { n, floor, tread, foot, style, tint: iron }), y = floor / n;
    newel(v, { x: 0, y, z: foot, h: over(foot) - y + 0.05, tint: iron, k: L.wide ? 1.25 : 1 });
  }
  const inner = -L.side; // the side of the steps that people see from the windows
  underStoop(b.at({ x: d.x + inner * (flightW / 2 - 0.018), z: inner > 0 ? 0.8 : 0.08, ry: (inner * Math.PI) / 2 }), {
    w: 0.72,
    high: inner > 0 ? floor * 0.62 : floor * 0.76,
    low: inner > 0 ? floor * 0.76 : floor * 0.42,
    tint: iron,
    stone,
  });
  if (r.chance(spec.enter ? 1 : 0.55))
    for (let i = 0, k = r.int(1, 2); k < n - 1 && i < 3; k += r.int(1, 2), i++) {
      const z = reach - (k - 0.5) * tread;
      pumpkin(b, r, { x: d.x - inner * (at - 0.2), y: treadUnder(n, floor, tread, z) - 0.008, z, size: r.range(0.09, 0.135) });
    }
}
