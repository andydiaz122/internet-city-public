// What stands around a window: sills, lintels, hoods on consoles, pediments, architraves, keystones.
// Every part has its zero where the opening is: sills at its bottom edge, everything else at its top edge, x = 0 in its middle.
import { Sculpt, arc, archSteps, profileSolid, surround, sweep } from './sculpt.js';
import { n3, once } from './once.js';

/** Bracket seen from the side: a scroll that swells at the top and curls at the foot. y = 0 is its top. `leaf` lies down its front. */
export function console_(high, out, wide, leaf = true) {
  return once(`console ${n3(high)} ${n3(out)} ${n3(wide)} ${leaf}`, () => {
    const s = [[0, 0], [1, 0], [1, 0.1], [0.94, 0.2], [0.74, 0.36], [0.5, 0.56], [0.42, 0.72], [0.5, 0.84], [0.42, 0.95], [0.22, 1], [0, 0.96]];
    const m = profileSolid(s.map(([o, u]) => [o * out, -u * high]), wide);
    if (!leaf) return m.build();
    // Seen from nearby, a bare scroll reads as a plank.
    return profileSolid(s.slice(1, 8).map(([o, u]) => [o * out + 0.012, -u * high * 0.98]).concat([[0.1 * out, -0.7 * high], [0.1 * out, 0]]), wide * 0.42, { into: m }).build();
  });
}

/** A dark fillet under whatever sticks out, as deep as the shadow that falls on it. That shadow is a texel or two high and its edge would
 *  stagger along the wall; the edge of the fillet is a line. */
const underneath = (m, y, wide, out) => {
  const drop = Math.min(0.09, out * 0.85);
  profileSolid([[0, y], [0.022, y], [0, y - drop]], wide, { into: m.shade(0.56) });
  m.shade(1);
};

/** Sill with a sloping top and a drip edge. Reaches `deep` back to the window frame. */
export function sill(w, { high = 0.11, out = 0.075, ear = 0.1, deep = 0.15, feet = false } = {}) {
  return once(`sill ${n3(w)} ${n3(high)} ${n3(out)} ${n3(ear)} ${n3(deep)} ${feet}`, () => {
    const m = profileSolid([[-deep, 0.018], [out - 0.014, 0], [out, -0.014], [out, -high + 0.02], [out - 0.02, -high], [0, -high]], w + 2 * ear);
    underneath(m, -high, w + 2 * ear - 0.05, out);
    if (feet) for (const s of [-1, 1]) profileSolid([[0, -high], [out * 0.85, -high], [out * 0.8, -high - 0.05], [out * 0.35, -high - 0.13], [0, -high - 0.16]], 0.11, { into: m, x: s * (w / 2 + ear - 0.1) });
    return m.build();
  });
}

/** Straight stone over an opening. kind: 'plain', 'capped' (thin moulding on top), 'cut' (sunk pattern), 'eared' (drops at the ends) */
export function lintel(w, { high = 0.24, out = 0.03, ear = 0.13, kind = 'plain' } = {}) {
  return once(`lintel ${n3(w)} ${n3(high)} ${n3(out)} ${n3(ear)} ${kind}`, () => {
    const m = new Sculpt(), a = w / 2 + ear;
    if (kind === 'cut') {
      m.block(-a, a, 0, high, 0, out, 'lrtu');
      const y0 = high * 0.26, y1 = high * 0.74, d = out - 0.018, b = a - 0.1;
      m.block(-a, a, y1, high, out, out, 'f').block(-a, a, 0, y0, out, out, 'f').block(-a, -b, y0, y1, out, out, 'f').block(b, a, y0, y1, out, out, 'f').block(-0.07, 0.07, y0, y1, out, out, 'f');
      for (const [p, q] of [[-b, -0.07], [0.07, b]]) {
        m.shade(0.72).block(p, q, y0, y1, d, d, 'f').shade(1);
        m.quad([p, y0, out], [p, y0, d], [p, y1, d], [p, y1, out], [1, 0, 0], [0, 0], [0.02, 0], [0.02, y1], [0, y1]);
        m.quad([p, y0, out], [q, y0, out], [q, y0, d], [p, y0, d], [0, 1, 0], [p, 0], [q, 0], [q, 0.02], [p, 0.02]);
        m.quad([p, y1, d], [q, y1, d], [q, y1, out], [p, y1, out], [0, -1, 0], [p, 0], [q, 0], [q, 0.02], [p, 0.02]);
      }
      return m.build();
    }
    m.slab(-a, a, 0, high, 0, out, 0.014);
    if (kind === 'eared') for (const s of [-1, 1]) m.slab(s < 0 ? -a : w / 2 + 0.015, s < 0 ? -w / 2 - 0.015 : a, -0.2, 0.002, 0, out, 0.014, 'lru');
    if (kind === 'capped') sweep([[out, 0], [out + 0.02, 0.01], [out + 0.05, 0.045], [out + 0.05, 0.065], [0, 0.085]], [[-a, -0.004], [-a, 0], [a, 0], [a, -0.004]], { into: m, y: high });
    return m.build();
  });
}

const HOOD = (d) => [[0, 0], [0.03, 0.004], [0.045, 0.03], [d - 0.045, 0.045], [d - 0.045, 0.085], [d - 0.03, 0.09], [d - 0.008, 0.12], [d, 0.15], [d, 0.165], [0, 0.2]];

/** Projecting hood: a small cornice over a frieze, carried by consoles. crown: 'flat', 'gable' or 'bow' */
export function hood(w, { out = 0.2, frieze = 0.15, crown = 'flat', ear = 0.14, consoles = 0.36, pitch = 0.3 } = {}) {
  return once(`hood ${n3(w)} ${n3(out)} ${n3(frieze)} ${crown} ${n3(ear)} ${n3(consoles)} ${n3(pitch)}`, () => {
    const m = new Sculpt(), a = w / 2 + ear;
    m.block(-a, a, 0, frieze, 0, 0.035, 'flru');
    sweep(HOOD(out), [[-a, -0.004], [-a, 0], [a, 0], [a, -0.004]], { into: m, y: frieze });
    if (crown !== 'flat') {
      const r = [[0, 0], [0, out * 0.7], [0.03, out * 0.78], [0.075, out * 0.98], [0.1, out], [0.115, out], [0.13, 0]], b = a + out - 0.03, y = frieze + 0.165;
      const path = crown === 'gable' ? [[-b, y], [0, y + pitch], [b, y]] : arc(b, pitch, 10, { y });
      surround(r, path, { into: m, round: crown === 'bow' });
      m.sheet([...path].reverse(), [0, 0, 0.03], [1, 0, 0], [0, 1, 0]);
      if (crown === 'bow') m.slab(-0.09, 0.09, y + 0.03, y + pitch - 0.03, 0, 0.09, 0.03, 'lrtu');
    }
    if (consoles) for (const s of [-1, 1]) append(m, console_(consoles, out * 0.8, 0.1), s * (w / 2 + ear * 0.5), frieze, 0);
    return m.build();
  });
}

/** Moulded frame up the sides and over the top (arched when rise > 0). y = 0 is the bottom of the opening. */
export function architrave(w, h, { rise = 0, wide = 0.15, out = 0.05, foot = 0 } = {}) {
  return once(`architrave ${n3(w)} ${n3(h)} ${n3(rise)} ${n3(wide)} ${n3(out)} ${n3(foot)}`, () => {
    const p = [[0, 0], [0, out * 0.55], [wide * 0.38, out * 0.55], [wide * 0.42, out * 0.8], [wide * 0.76, out * 0.8], [wide * 0.8, out], [wide * 0.94, out * 1.3], [wide, out * 1.3], [wide, 0]];
    const a = w / 2, top = rise > 0.001 ? arc(a, rise, archSteps(w, rise), { y: h - rise }) : [[-a, h], [a, h]];
    const m = surround(p, [[-a, foot], ...top, [a, foot]], { round: rise > 0.001 });
    if (foot) for (const s of [-1, 1]) m.slab(s < 0 ? -a - wide - 0.02 : a, s < 0 ? -a : a + wide + 0.02, 0, foot, 0, out * 1.5, 0.012, 'lrt');
    return m.build();
  });
}

/** Wedge stone in the crown of an arch or lintel. y = 0 is its foot. */
export function keystone(high = 0.34, top = 0.2, foot = 0.13, out = 0.07) {
  return once(`keystone ${n3(high)} ${n3(top)} ${n3(foot)} ${n3(out)}`, () => {
    const m = new Sculpt(), a = foot / 2, b = top / 2, l = Math.hypot(high, b - a), n = high / l, s = -(b - a) / l, o = out;
    m.quad([-a, 0, o * 0.8], [a, 0, o * 0.8], [b, high, o], [-b, high, o], [0, 0, 1], [-a, 0], [a, 0], [b, high], [-b, high]);
    m.quad([a, 0, o * 0.8], [a, 0, 0], [b, high, 0], [b, high, o], [n, s, 0], [0, 0], [o, 0], [o, high], [0, high]);
    m.quad([-a, 0, 0], [-a, 0, o * 0.8], [-b, high, o], [-b, high, 0], [-n, s, 0], [0, 0], [o, 0], [o, high], [0, high]);
    m.quad([-b, high, o], [b, high, o], [b, high, 0], [-b, high, 0], [0, 1, 0], [-b, 0], [b, 0], [b, o], [-b, o]);
    m.quad([-a, 0, 0], [a, 0, 0], [a, 0, o * 0.8], [-a, 0, o * 0.8], [0, -1, 0], [-a, 0], [a, 0], [a, o], [-a, o]);
    m.block(-a * 0.55, a * 0.55, high * 0.2, high * 0.82, 0, o + 0.022, 'flrtu');
    return m.build();
  });
}

/** Copies a finished geometry into a Sculpt that is still being made. */
export function append(m, g, x = 0, y = 0, z = 0, turn = 0) {
  const { position: p, normal: n, uv } = g.attributes, base = m.position.length / 3, c = Math.cos(turn), s = Math.sin(turn);
  for (let i = 0; i < p.count; i++) {
    m.vertex([p.getX(i) * c + p.getZ(i) * s + x, p.getY(i) + y, p.getZ(i) * c - p.getX(i) * s + z], [n.getX(i) * c + n.getZ(i) * s, n.getY(i), n.getZ(i) * c - n.getX(i) * s], [uv.getX(i), uv.getY(i)]);
  }
  for (let i = 0; i < g.index.count; i++) m.index.push(base + g.index.getX(i));
  return m;
}
