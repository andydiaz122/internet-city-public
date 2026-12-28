// Horizontal things: string courses, the main cornice with its brackets and dentils, balustrades, parapets and copings.
// They follow house.line(y), so corners are mitred, free ends return, and projecting bays are followed.
import { Sculpt, profileSolid, sweep } from './sculpt.js';
import { console_ } from './heads.js';
import { legs } from './house.js';
import { n3, once } from './once.js';
import { turned } from '../../geometry/shapes.js';

/** Profiles as [out, up], bottom to top. */
export const PROFILES = {
  band: (h, o) => [[0, 0], [o * 0.8, 0.012], [o, 0.024], [o, h - 0.03], [o * 0.8, h - 0.012], [0, h]],
  torus: (h, o) => [[0, 0], [o * 0.4, 0], [o * 0.4, h * 0.2], [o * 0.7, h * 0.3], [o * 0.95, h * 0.45], [o, h * 0.6], [o * 0.9, h * 0.76], [o * 0.6, h * 0.86], [0, h]],
  shelf: (h, o) => [[0, 0], [o * 0.18, h * 0.04], [o * 0.3, h * 0.2], [o * 0.34, h * 0.32], [o * 0.82, h * 0.4], [o * 0.82, h * 0.66], [o * 0.9, h * 0.7], [o * 0.98, h * 0.84], [o, h * 0.92], [0, h * 1.12]],
};

/** A profile that stands `forward` of the wall gets an underside and a top that reach back to it. */
const reachBack = (profile, forward) => (forward ? [[-forward, profile[0][1]], ...profile.slice(0, -1), [-forward, profile.at(-1)[1]]] : profile);

/** Moulding along all street fronts at height y. */
export function course(house, material, profile, y, { tint, grime = 0.12, bay, back = 0.3, wear = 0.35, forward = 0 } = {}) {
  const top = profile.at(-1)[1], tone = (out, up) => (up <= 0 ? [0.56, 0.56, 0.56, 0] : [1, 1, 1, up > top * 0.8 ? wear : 0]);
  // A dark fillet as deep as the shadow: see underneath() in heads.js.
  const drop = Math.min(0.09, 0.85 * Math.max(...profile.map(([out]) => out))), under = forward ? [] : [[0, -drop], [0.022, 0]];
  house.up.add(material, sweep([...under, ...reachBack(profile, forward).slice(under.length ? 1 : 0)], house.line(y, { bay, back, forward }), { y, tone }).build(), { tint, grime });
}

/** Calls fn(place, i, n) for things that repeat along a line in plan, evenly on each straight piece. */
export function march(path, every, inset, fn, shortest = 0.9) {
  for (const leg of legs(path)) {
    if (leg.length < shortest) continue;
    const run = leg.length - 2 * inset, n = Math.max(1, Math.round(run / every)), c = Math.cos(leg.ry), s = Math.sin(leg.ry);
    for (let i = 0; i <= n; i++) {
      const x = -run / 2 + (run * i) / n;
      fn({ x: leg.x + x * c, z: leg.z - x * s, ry: leg.ry, step: run / n, along: x }, i, n);
    }
  }
}

/** Like march, but for a row of small things at a fixed step, `z` in front of the line. Calls fn(place). */
export function studs(path, { step, z = 0, shortest = 0.9 }, fn) {
  for (const leg of legs(path)) {
    if (leg.length < shortest) continue;
    const n = Math.floor(leg.length / step), c = Math.cos(leg.ry), s = Math.sin(leg.ry);
    for (let i = 0; i < n; i++) { const x = (i + 0.5 - n / 2) * step; fn({ x: leg.x + x * c + z * s, z: leg.z - x * s + z * c, ry: leg.ry }); }
  }
}

/** Plain moulded block that carries a small cornice; y = 0 is its top. */
export const modillion = (high, out, wide) => once(`modillion ${n3(high)} ${n3(out)} ${n3(wide)}`, () => profileSolid([[0, 0], [out, 0], [out, -high * 0.34], [out * 0.45, -high * 0.62], [out * 0.3, -high], [0, -high]], wide, { soft: 2 }).build());

/** A row of small blocks under a cornice. */
export function dentils(length, { size = 0.075, gap = 0.06, high = 0.1, out = 0.07 } = {}) {
  return once(`dentils ${n3(length)} ${n3(size)} ${n3(gap)} ${n3(high)} ${n3(out)}`, () => {
    const m = new Sculpt(), n = Math.floor(length / (size + gap)), step = length / n;
    for (let i = 0; i < n; i++) { const x = -length / 2 + step * (i + 0.5); m.block(x - size / 2, x + size / 2, 0, high, 0, out, 'flru'); }
    return m.build();
  });
}

const CROWNS = {
  // Pressed metal over a panelled frieze, the pride of every tenement.
  italianate: (h, p) => [[0, 0], [0.05, 0.004], [0.07, 0.04], [0.1, 0.06], [0.1, 0.085], [0.04, 0.1], [0.04, h * 0.6], [0.075, h * 0.63], [0.1, h * 0.68], [p - 0.1, h * 0.72], [p - 0.1, h * 0.82], [p - 0.075, h * 0.83], [p - 0.05, h * 0.88], [p - 0.01, h * 0.94], [p, h * 0.965], [p, h], [0, h * 1.07]],
  classical: (h, p) => [[0, 0], [0.04, 0], [0.04, h * 0.1], [0.06, h * 0.11], [0.06, h * 0.2], [0.09, h * 0.24], [0.03, h * 0.26], [0.03, h * 0.56], [0.09, h * 0.62], [0.11, h * 0.66], [p - 0.08, h * 0.7], [p - 0.08, h * 0.82], [p - 0.05, h * 0.84], [p - 0.02, h * 0.93], [p, h * 0.97], [p, h], [0, h * 1.1]],
  plain: (h, p) => [[0, 0], [0.03, 0], [0.045, h * 0.12], [0.03, h * 0.16], [0.03, h * 0.5], [p * 0.5, h * 0.62], [p * 0.5, h * 0.7], [p - 0.04, h * 0.74], [p - 0.04, h * 0.88], [p, h * 0.96], [p, h], [0, h * 1.12]],
};

/** Main cornice from y up. brackets: { every, high, out, wide } big consoles; small: the same, one or more between them;
 *  dentil: true or sizes; panels: sunk panels in the frieze between the brackets; forward: stands that far in front of the wall, on
 *  columns. Returns the height of its top above y. */
export function cornice(house, { y, high = 1, out = 0.6, kind = 'italianate', material = 'metal_painted', tint, grime = 0.15, brackets = null, small = null, dentil = false, panels = false, bay = [], back = 0.45, forward = 0 }) {
  const profile = reachBack(CROWNS[kind](high, out), forward), path = house.line(y, { bay, back, forward }), up = house.up;
  const tone = (o, u) => [1, 1, 1, u > high * 0.995 ? 0.5 : u < high * 0.12 ? 0.25 : 0.06];
  up.add(material, sweep(profile, path, { y, tone, soft: 0.8 }).build(), { tint, grime });
  const soffit = y + high * (kind === 'plain' ? 0.62 : 0.7), face = 0.04;
  if (brackets) {
    const b = { every: 0.95, high: high * 0.56, out: out - 0.14, wide: 0.13, inset: 0.12, ...brackets }, leaf = house.h < 14;
    const g = console_(b.high, b.out, b.wide, leaf);
    march(path, b.every, b.inset, ({ step, along, ...place }, i, n) => {
      up.add(material, g, { ...place, y: soffit + 0.012, z: place.z, tint, grime });
      if (i === n) return;
      const c = Math.cos(place.ry), s = Math.sin(place.ry);
      const beside = (dx, dz) => ({ x: place.x + dx * c + dz * s, z: place.z - dx * s + dz * c, ry: place.ry });
      if (small) {
        const q = { high: b.high * 0.42, out: b.out * 0.72, wide: 0.08, count: 1, ...small }, k = console_(q.high, q.out, q.wide, leaf);
        for (let j = 1; j <= q.count; j++) up.add(material, k, { ...beside((step * j) / (q.count + 1), 0), y: soffit + 0.012, tint, grime });
      }
      if (panels) up.add(material, friezePanel(step - b.wide - 0.14, high * 0.3), { ...beside(step / 2, face), y: y + high * 0.34, tint, grime });
    });
  }
  if (dentil) for (const leg of legs(path)) if (leg.length > 0.9) {
    const d = { high: high * 0.09, out: 0.09, ...(dentil === true ? {} : dentil) };
    const c = Math.cos(leg.ry), s = Math.sin(leg.ry);
    up.add(material, dentils(leg.length - 0.04, d), { x: leg.x + 0.05 * s, z: leg.z + 0.05 * c, ry: leg.ry, y: soffit - d.high + 0.004, tint, grime });
  }
  return high * 1.1;
}

function friezePanel(w, h) {
  return once(`frieze ${n3(w)} ${n3(h)}`, () => {
    const m = new Sculpt(), a = w / 2, b = h / 2, r = 0.035, o = 0.022, s = Math.SQRT1_2;
    // A raised rim around a field: light catches four edges of it.
    m.block(-a, a, b - r, b, 0, o, 'ftu').block(-a, a, -b, -b + r, 0, o, 'ftu').block(-a, -a + r, -b + r, b - r, 0, o, 'flr').block(a - r, a, -b + r, b - r, 0, o, 'flr');
    m.quad([-0.09, 0, 0], [0, -0.09, 0], [0, 0, 0.05], [0, 0, 0.05], [-s * 0.7, -s * 0.7, s], [0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]);
    m.quad([0, -0.09, 0], [0.09, 0, 0], [0, 0, 0.05], [0, 0, 0.05], [s * 0.7, -s * 0.7, s], [0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]);
    m.quad([0.09, 0, 0], [0, 0.09, 0], [0, 0, 0.05], [0, 0, 0.05], [s * 0.7, s * 0.7, s], [0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]);
    m.quad([0, 0.09, 0], [-0.09, 0, 0], [0, 0, 0.05], [0, 0, 0.05], [-s * 0.7, s * 0.7, s], [0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]);
    return m.build();
  });
}

const baluster = () => once('baluster', () => turned([[0.055, 0], [0.034, 0.07], [0.068, 0.2], [0.034, 0.42], [0.055, 0.52]], 6));

/** Stone balustrade along a line: posts, a rail, balusters between, now and then a solid panel. y = its foot. */
export function balustrade(house, { y, path = null, material = 'stone_trim', tint, high = 0.86, every = 2.2, set = 0.02 }) {
  const line = path || house.line(y, { back: 0.9 }), up = house.up, k = (high - 0.32) / 0.54;
  const rail = [[-0.11, 0], [0.09, 0], [0.13, 0.03], [0.13, 0.08], [0.1, 0.1], [-0.12, 0.11]], plinth = [[-0.12, 0], [0.12, 0], [0.12, 0.12], [0.09, 0.15], [-0.1, 0.16]];
  up.add(material, sweep(plinth, line, { y }).build(), { tint, grime: 0.25 });
  up.add(material, sweep(rail, line, { y: y + high - 0.16 }).build(), { tint, grime: 0.2 });
  const post = once(`post ${n3(high)}`, () => new Sculpt().slab(-0.15, 0.15, 0.05, high + 0.02, -0.14, 0.15, 0.02, 'lrt').block(-0.18, 0.18, high, high + 0.07, -0.17, 0.18, 'flrtu').block(-0.15, 0.15, 0.05, high, -0.14, -0.14, 'b').build());
  march(line, every, 0.16, ({ step, along, ...place }, i, n) => {
    up.add(material, post, { ...place, y, tint, grime: 0.2 });
    if (i === n) return;
    const c = Math.cos(place.ry), s = Math.sin(place.ry), room = step - 0.34, count = Math.max(2, Math.round(room / 0.21));
    for (let j = 0; j < count; j++) {
      const dx = 0.17 + (room * (j + 0.5)) / count;
      up.add(material, baluster(), { x: place.x + dx * c, z: place.z - dx * s, y: y + 0.15, sy: k, tint, grime: 0.15 });
    }
  });
}

/** Flat stones or sheet metal on top of a wall that is `deep` thick and stands behind the line. */
export function coping(house, { y, path = null, deep = 0.3, over = 0.05, high = 0.09, material = 'stone_trim', tint, grime = 0.35, back = 0.3 }) {
  const p = [[0, 0], [over, 0], [over, high], [-deep, high * 0.7], [-deep, 0.03]];
  house.up.add(material, sweep(p, path || house.line(y, { back }), { y }).build(), { tint, grime });
}

/** Corbel table: small steps of brick or stone that carry something wider above. */
export const corbel = (high, out, wide) => once(`corbel ${n3(high)} ${n3(out)} ${n3(wide)}`, () => profileSolid([[0, 0], [out, 0], [out, -high * 0.35], [out * 0.66, -high * 0.35], [out * 0.66, -high * 0.68], [out * 0.33, -high * 0.68], [out * 0.33, -high], [0, -high]], wide).build());
