// Window units: frame, sashes, glazing bars and panes, each made once per size and used all over a building.
// A unit stands with its bottom middle at the origin and its face at z = 0; put it at the back of the wall opening.
// { wood: geometry, glass: geometry, gap: geometry|null }  gap = the dark slot of a sash that stands open.
import { Sculpt, arc, archSteps } from './sculpt.js';
import { random } from '../../geometry/random.js';
import { n3, once } from './once.js';

/** Rectangle whose top may be an arch; counter-clockwise from the bottom left. */
function outline({ x0, x1, y0, y1, rise = 0 }, steps) {
  if (rise < 1e-3) return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  return [[x0, y0], [x1, y0], ...arc((x1 - x0) / 2, rise, steps, { x: (x0 + x1) / 2, y: y1 - rise }).reverse()];
}

/** The same shape made smaller by a frame of the given widths; arches stay concentric. */
function inset(o, side, bottom, top) {
  const a = (o.x1 - o.x0) / 2, b = a - side, y1 = o.y1 - top;
  let rise = 0;
  if (o.rise > 1e-3) {
    const R = Math.max(b, (a * a + o.rise * o.rise) / (2 * o.rise) - top);
    rise = R - Math.sqrt(Math.max(0, R * R - b * b));
  }
  return { x0: o.x0 + side, x1: o.x1 - side, y0: o.y0 + bottom, y1, rise };
}

function crownAt(o, x) {
  if (!(o.rise > 1e-3)) return o.y1;
  const a = (o.x1 - o.x0) / 2, R = (a * a + o.rise * o.rise) / (2 * o.rise), d = x - (o.x0 + o.x1) / 2;
  return o.y1 - R + Math.sqrt(Math.max(0, R * R - d * d));
}

/** Frame between two shapes: a flat face at z and inner sides going back `depth`; `lip` also closes the outer sides. */
function ring(m, outer, inner, z, depth, steps, lip = 0) {
  const o = outline(outer, steps), n = outline(inner, steps);
  for (let i = 0; i < o.length; i++) {
    const k = (i + 1) % o.length, [a, b, c, d] = [o[i], o[k], n[k], n[i]];
    m.quad([...a, z], [...b, z], [...c, z], [...d, z], [0, 0, 1], a, b, c, d);
    const l = Math.hypot(c[0] - d[0], c[1] - d[1]) || 1, up = [-(c[1] - d[1]) / l, (c[0] - d[0]) / l, 0];
    m.quad([...d, z], [...c, z], [...c, z - depth], [...d, z - depth], up, [0, 0], [l, 0], [l, depth], [0, depth]);
    if (lip) m.quad([...b, z], [...a, z], [...a, z - lip], [...b, z - lip], [-up[0], -up[1], 0], [0, 0], [l, 0], [l, lip], [0, lip]);
  }
}

/** Keep the part of a convex polygon that lies inside another convex one. */
function clip(polygon, window) {
  let list = polygon;
  for (let i = 0; i < window.length && list.length; i++) {
    const [ax, ay] = window[i], [bx, by] = window[(i + 1) % window.length];
    const side = ([x, y]) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    const next = [];
    list.forEach((p, j) => {
      const q = list[(j + 1) % list.length], s = side(p), t = side(q);
      if (s >= -1e-9) next.push(p);
      if ((s > 1e-9 && t < -1e-9) || (s < -1e-9 && t > 1e-9)) next.push([p[0] + ((q[0] - p[0]) * s) / (s - t), p[1] + ((q[1] - p[1]) * s) / (s - t)]);
    });
    list = next;
  }
  return list;
}

/** Divided panes: every pane sits askew by up to a degree, which is what breaks up the reflections of a real window. */
function panes(wood, glass, light, [nx, ny], z, { r, bar = 0.022, depth = 0.016, steps = 8, tilt = 0.0175, square = false }) {
  const xs = Array.from({ length: nx + 1 }, (_, i) => light.x0 + ((light.x1 - light.x0) * i) / nx);
  const top = square ? light.y1 - light.rise : light.y1;
  const ys = Array.from({ length: ny + 1 }, (_, i) => light.y0 + ((top - light.y0) * i) / ny);
  if (square && light.rise > 0) ys.push(light.y1);
  const shape = outline(light, steps), h = bar / 2;
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
    const cell = [[xs[i], ys[j]], [xs[i + 1], ys[j]], [xs[i + 1], ys[j + 1]], [xs[i], ys[j + 1]]];
    const p = light.rise > 0 ? clip(cell, shape) : cell;
    if (p.length < 3) continue;
    const tx = r.range(-tilt, tilt), ty = r.range(-tilt, tilt), l = Math.hypot(tx, ty, 1);
    const ids = p.map(([x, y]) => glass.vertex([x, y, z - depth], [tx / l, ty / l, 1 / l], [x, y]));
    for (let k = 1; k < ids.length - 1; k++) glass.index.push(ids[0], ids[k], ids[k + 1]);
  }
  for (let i = 1; i < xs.length - 1; i++) wood.block(xs[i] - h, xs[i] + h, light.y0, crownAt(light, xs[i]), z - depth, z, 'flr');
  for (let j = 1; j < ys.length - 1; j++) wood.block(light.x0, light.x1, ys[j] - h, ys[j] + h, z - depth, z - 0.002, 'ftu');
}

const finish = (wood, glass, gap) => ({ wood: wood.build(), glass: glass.build(), gap: gap ? gap.build() : null });
function slot(x0, x1, y0, y1, z) {
  const g = new Sculpt();
  g.block(x0, x1, y0, y1, z, z, 'f');
  return g;
}

/** Sliding sash window. upper/lower: [panes across, panes up]. open: how far the lower sash is pushed up (m). */
export function sash({ w, h, rise = 0, upper = [1, 1], lower = [1, 1], open = 0, split = 0.5, frame = 0.06, stile = 0.048, variant = 0 }) {
  return once(`sash ${n3(w)} ${n3(h)} ${n3(rise)} ${upper} ${lower} ${n3(open)} ${n3(split)} ${n3(frame)} ${n3(stile)} ${variant}`, () => {
    const r = random(`sash${variant}${n3(w)}${n3(h)}`), wood = new Sculpt(), glass = new Sculpt(), steps = archSteps(w, rise);
    const out = { x0: -w / 2 - 0.01, x1: w / 2 + 0.01, y0: -0.01, y1: h + 0.01, rise }, hole = inset(out, frame, 0.045, frame);
    ring(wood, out, hole, 0, 0.1, steps);
    const mid = hole.y0 + (hole.y1 - hole.y0 - rise * 0.4) * split;
    const top = { ...hole, x0: hole.x0 - 0.01, x1: hole.x1 + 0.01, y0: mid - 0.02, y1: hole.y1 + 0.01 }, topLight = inset(top, stile + 0.01, 0.036, stile + 0.01);
    ring(wood, top, topLight, -0.026, 0.016, steps);
    panes(wood, glass, topLight, upper, -0.026, { r, steps });
    const low = { x0: hole.x0 - 0.01, x1: hole.x1 + 0.01, y0: hole.y0 - 0.005 + open, y1: mid + 0.02 + open, rise: 0 }, lowLight = inset(low, stile + 0.01, 0.08, 0.036);
    ring(wood, low, lowLight, -0.064, 0.016, steps, open > 0 ? 0.02 : 0);
    panes(wood, glass, lowLight, lower, -0.064, { r, steps });
    return finish(wood, glass, open > 0.01 ? slot(hole.x0, hole.x1, hole.y0 - 0.01, low.y0 + 0.005, -0.082) : null);
  });
}

/** Two tall leaves meeting in the middle, with a fixed light above when `transom` > 0. */
export function casement({ w, h, rise = 0, lights = [1, 3], transom = 0, leaves = 2, frame = 0.055, stile = 0.055, variant = 0 }) {
  return once(`casement ${n3(w)} ${n3(h)} ${n3(rise)} ${lights} ${n3(transom)} ${leaves} ${n3(frame)} ${n3(stile)} ${variant}`, () => {
    const r = random(`casement${variant}${n3(w)}${n3(h)}`), wood = new Sculpt(), glass = new Sculpt(), steps = archSteps(w, rise);
    const out = { x0: -w / 2 - 0.01, x1: w / 2 + 0.01, y0: -0.01, y1: h + 0.01, rise }, hole = inset(out, frame, 0.04, frame);
    ring(wood, out, hole, 0, 0.1, steps);
    const head = transom > 0 ? hole.y1 - transom : hole.y1;
    if (transom > 0) {
      wood.block(hole.x0, hole.x1, head - 0.035, head + 0.035, -0.08, -0.008, 'ftu');
      const above = { ...hole, y0: head + 0.03 }, light = inset(above, 0.03, 0.03, 0.03);
      ring(wood, above, light, -0.03, 0.016, steps);
      panes(wood, glass, light, [Math.max(1, leaves * lights[0]), 1], -0.03, { r, steps });
    }
    const wide = (hole.x1 - hole.x0) / leaves;
    for (let i = 0; i < leaves; i++) {
      // Leaves follow the arch only as single shapes; with an arched head and no transom they are cut square below it.
      const leaf = { x0: hole.x0 + i * wide - (i ? 0 : 0.01), x1: hole.x0 + (i + 1) * wide + (i === leaves - 1 ? 0.01 : 0), y0: hole.y0 - 0.005, y1: transom > 0 ? head - 0.03 : hole.y1 + 0.01, rise: leaves === 1 && !transom ? hole.rise : 0 };
      const light = inset(leaf, stile, 0.12, stile);
      ring(wood, leaf, light, -0.03 - (i % 2) * 0.004, 0.016, steps);
      panes(wood, glass, light, lights, -0.03 - (i % 2) * 0.004, { r, steps });
    }
    return finish(wood, glass, null);
  });
}

/** Factory window: a grid of thin steel bars, with one section hung on pivots that may stand open. */
export function steel({ w, h, rise = 0, grid = [4, 4], vent = null, tilt = 0, bar = 0.028, variant = 0 }) {
  return once(`steel ${n3(w)} ${n3(h)} ${n3(rise)} ${grid} ${vent} ${n3(tilt)} ${variant}`, () => {
    const r = random(`steel${variant}${n3(w)}${n3(h)}`), wood = new Sculpt(), glass = new Sculpt(), steps = archSteps(w, rise);
    const out = { x0: -w / 2 - 0.01, x1: w / 2 + 0.01, y0: -0.01, y1: h + 0.01, rise }, hole = inset(out, 0.045, 0.05, 0.045);
    ring(wood, out, hole, 0, 0.05, steps);
    panes(wood, glass, hole, grid, -0.006, { r, steps, bar, depth: 0.028, tilt: 0.02, square: rise > 0 && rise < 0.35 });
    let gap = null;
    if (vent) {
      const [i, j, across, up] = vent, cw = (hole.x1 - hole.x0) / grid[0], ch = (hole.y1 - (rise < 0.35 ? hole.rise : 0) - hole.y0) / grid[1];
      const box = { x0: hole.x0 + i * cw - 0.012, x1: hole.x0 + (i + across) * cw + 0.012, y0: hole.y0 + j * ch - 0.012, y1: hole.y0 + (j + up) * ch + 0.012 };
      const cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2, c = Math.cos(tilt), s = Math.sin(tilt);
      const flapWood = new Sculpt(), flapGlass = new Sculpt(), light = inset(box, 0.04, 0.04, 0.04);
      ring(flapWood, box, light, 0.022, 0.03, steps, 0.03);
      panes(flapWood, flapGlass, light, [across, up], 0.022, { r, steps, bar, depth: 0.026, tilt: 0.012 });
      // Pivoted at the middle: the top leans in, the bottom kicks out toward the street.
      for (const [flap, into] of [[flapWood, wood], [flapGlass, glass]]) {
        const base = into.position.length / 3;
        for (let k = 0; k < flap.position.length; k += 3) {
          const y = flap.position[k + 1] - cy, z = flap.position[k + 2], ny = flap.normal[k + 1], nz = flap.normal[k + 2];
          into.ink = [1, 1, 1, 0];
          into.vertex([flap.position[k], cy + y * c + z * s, z * c - y * s], [flap.normal[k], ny * c + nz * s, nz * c - ny * s], [flap.uv[(k / 3) * 2], flap.uv[(k / 3) * 2 + 1]]);
        }
        flap.index.forEach((q) => into.index.push(base + q));
      }
      gap = tilt > 0.03 ? slot(cx - (box.x1 - box.x0) / 2 + 0.02, cx + (box.x1 - box.x0) / 2 - 0.02, box.y0 + 0.02, box.y1 - 0.02, -0.03) : null;
    }
    return finish(wood, glass, gap);
  });
}

/** Large fixed panes between slim metal bars; `bars` and `rails` are positions in metres from the left and the bottom. */
export function fixed({ w, h, bars = [], rails = [], frame = 0.05, bar = 0.05, depth = 0.09, variant = 0 }) {
  return once(`fixed ${n3(w)} ${n3(h)} ${bars.map(n3)} ${rails.map(n3)} ${n3(frame)} ${n3(bar)} ${n3(depth)} ${variant}`, () => {
    const r = random(`fixed${variant}${n3(w)}${n3(h)}`), wood = new Sculpt(), glass = new Sculpt();
    const out = { x0: -w / 2 - 0.01, x1: w / 2 + 0.01, y0: -0.01, y1: h + 0.01, rise: 0 }, hole = inset(out, frame, frame, frame);
    ring(wood, out, hole, 0, depth, 1);
    const xs = [hole.x0, ...bars.map((x) => x - w / 2), hole.x1], ys = [hole.y0, ...rails, hole.y1];
    for (const x of xs.slice(1, -1)) wood.block(x - bar / 2, x + bar / 2, hole.y0, hole.y1, -depth, -0.004, 'flr');
    for (const y of ys.slice(1, -1)) wood.block(hole.x0, hole.x1, y - bar / 2, y + bar / 2, -depth, -0.01, 'ftu');
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
      const tx = r.range(-0.007, 0.007), ty = r.range(-0.007, 0.007);
      const p = [[xs[i], ys[j]], [xs[i + 1], ys[j]], [xs[i + 1], ys[j + 1]], [xs[i], ys[j + 1]]];
      const ids = p.map(([x, y]) => glass.vertex([x, y, -depth + 0.012], [tx, ty, 1], [x, y]));
      glass.index.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
    }
    return finish(wood, glass, null);
  });
}
