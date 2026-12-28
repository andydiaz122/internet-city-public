// Step van of a parcel company: a tall riveted box with a snub nose. Two firms run it, with different ideas about delivery.
import { Mesher, box, tube, turned } from '../../geometry/shapes.js';
import { linear } from '../../geometry/colour.js';
import { AMBER, BLACK, LAMP_RED, TRIM } from './carBody.js';
import { createShell } from './carShape.js';
import { enamel, fitted, paragraph } from './lettering.js';
import { numberPlate } from './plates.js';
import { Prefab, pair, remember, stamp } from './prefab.js';
import { bead, curve, dense, lay, patch, pillow, roundedRect, shutLine, slab, soften, spread, sweep, trace, unit } from './sheet.js';
import { cutSkins } from './shell.js';
import { buildWheel, tyreLetters, wheelHouse } from './wheels.js';

const AXLES = [1.36, -1.62], WHEEL = 0.355, ARCH = 0.425, FOOT = 0.42;
const BOX = createShell({
  half: 0.87, low: FOOT, high: curve([[-2.6, 2.6], [-1.2, 2.66], [0.6, 2.66], [1.9, 2.55]]), nose: [5, 9], tail: [14, 14], m: 12,
  wide: [1, 0.985], front: [2.02, 1.6], rear: [-2.6, -2.58], edge: 0.93,
});
const NOSE = createShell({
  half: 0.8, low: FOOT, high: curve([[1.4, 1.36], [1.9, 1.33], [2.3, 1.25], [2.55, 1.13]]), nose: [4.4, 6], tail: [8, 8], m: 6,
  wide: [1, 0.93], front: [2.52, 2.36], rear: [1.3, 1.3], edge: 0.9,
});
const MARKER = pillow(0.1, 0.036, 0.05, { e: 0.6, around: 8, plain: true }); // small lamps along the edge of the roof
const DOOR = { front: 0.88, rear: 0.0, low: 0.47, high: 2.36 };
const rect = (x0, x1, y0, y1, r, n = 3) => soften([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], r, n);
/** Side of the box, or of the nose where that stands out further: for whatever runs across their joint. */
const hull = (z, y) => { const p = BOX.side(z, y), q = z > 1.35 ? NOSE.side(z, y) : p; return q[0] > p[0] ? q : p; };

/** The line where the nose comes out of the box: up the cheek, then over the bonnet to the middle. */
function joint() {
  const meet = (inside, lo, hi) => {
    for (let i = 0; i < 22; i++) { const z = (lo + hi) / 2; if (inside(z)) lo = z; else hi = z; } return (lo + hi) / 2;
  };
  const at = (y) => meet((z) => BOX.side(z, y)[0] > NOSE.side(z, y)[0], 1.36, 2.01);
  const foot = meet((y) => Math.hypot(at(y) - AXLES[0], y - WHEEL) < ARCH + 0.03, 0.62, 0.85); // where it meets the trim of the wheel arch
  const cheek = spread(foot, NOSE.edgeY(1.7) - 0.01, 8).map((y) => [at(y), y]), [side, out] = trace(NOSE.side, cheek, -1);
  const top = [0.03, 0.07, 0.13, 0.22, 0.36, 0.55, side.at(-1)[0]].map((d) => side.at(-1)[0] - d).map((x) => {
    const z = meet((q) => BOX.screen(1)(x, NOSE.top(x, q))[2] > q, 1.5, 2.3); return [x, NOSE.top(x, z), z];
  });
  const up = [...out, ...top.map(([x]) => [x * 0.4, 1, 0])].map(([x, y, z]) => unit([x, y, z + 0.5]));
  let path = [...side, ...top].map((p, i) => p.map((v, k) => v + up[i][k] * 0.004));
  const eased = (line) => line.map((p, j) => (j && j < line.length - 1 ? p.map((v, k) => (line[j - 1][k] + 2 * v + line[j + 1][k]) / 4) : p));
  for (let i = 0; i < 2; i++) path = eased(path);
  return path;
}

function assemble(b) {
  const both = pair(b);
  const body = { slot: 'body', grime: 0.09 };
  const from = Math.asin((FOOT - WHEEL) / ARCH),
    arch = (a) => spread(Math.PI - from, from, 14).map((t) => [a + Math.cos(t) * ARCH, WHEEL + Math.sin(t) * ARCH]);
  const heel = BOX.byAngle(-Math.PI / 4, 0)[2], toe = BOX.byAngle(Math.PI / 4, 0)[2];
  const skins = cutSkins(BOX, { base: 0, rises: [0.25, 0.5, 0.72, 0.86], along: [0.8, 0.5, 0.2, -0.15, -0.5, -0.8], turn: [0.77, 0.86, 0.915],
    bottom: [[heel, FOOT], ...arch(AXLES[1]), ...arch(AXLES[0]), [toe, FOOT]] });

  // Sides with the door window and a small pane in front of it.
  const slant = (y) => BOX.post(Math.PI / 4)(y).z - 0.05;
  const doorPane = dense(rect(DOOR.rear + 0.1, DOOR.front - 0.1, 1.36, 2.18, 0.06), 0.35),
    quarter = dense(soften([[0.99, 1.36], [slant(1.36), 1.36], [slant(2.18), 2.18], [0.99, 2.18]], 0.05), 0.35);
  const band = dense(rect(-2.46, -0.06, 1.36, 2.3, 0.012, 1), 0.4);
  const side = skins.side({ holes: [doorPane, quarter, band], fine: 1.1 }), painted = patch(BOX.side, band, { flip: true, fine: 1.4 });
  both('car_paint', side, body); both('car_paint', painted, { slot: 'band' });
  both('rubber', skins.side({ holes: [doorPane, quarter], fine: 3, inward: true, lift: -0.03 }), { tint: linear('#5a564c') });
  for (const hole of [doorPane, quarter]) pane(both, BOX.side, hole, true, 0.16);
  for (const a of AXLES) {
    const edge = (t) => hull(a + Math.cos(t) * ARCH, WHEEL + Math.sin(t) * ARCH);
    wheelHouse(both, edge, { a, y: WHEEL, r: ARCH, from, to: Math.PI - from });
    const lip = (t) => [a + Math.cos(t) * (ARCH + 0.02), Math.max(FOOT + 0.002, WHEEL + Math.sin(t) * (ARCH + 0.02))];
    const [path, up] = trace(hull, spread(from, Math.PI - from, 16).map(lip), -1);
    both('rubber', bead(path, up, 0.055, 0.028, { ends: true }), { tint: TRIM, grime: 0.12 });
  }
  // Rub rails, panel seams with rivets, the rail of the sliding door.
  const line3 = (y, z0, z1, n) => trace(BOX.side, spread(z0, z1, n).map((z) => [z, y]), -1);
  const rail = (y, z0, z1, w, h, material, o) => both(material, bead(...line3(y, z0, z1, 7), w, h, { ends: true, steps: 2 }), o);
  const alloy = { tint: [0.62, 0.6, 0.56], grime: 0.62 };
  rail(0.92, -2.34, -0.04, 0.05, 0.016, 'chrome', alloy); rail(1.3, -2.34, -0.04, 0.034, 0.013, 'chrome', alloy);
  rail(2.42, -0.95, 0.94, 0.045, 0.022, 'chrome', alloy); rail(0.445, AXLES[1] + 0.47, AXLES[0] - 0.47, 0.05, 0.014, 'rubber', { tint: TRIM });
  const rivet = stud(0.008, 0.004);
  for (const z of [-1.88, -1.27, -0.66]) {
    both('seam', shutLine(...lay(trace(BOX.side, [[z, 0.95], [z, 2.5]], -1), [side, painted]), 0.004, { lift: 0.0032 }), { grime: 0.3 });
    for (const y of [1.02, 1.14, 1.42, 1.58, 1.74, 1.9, 2.06, 2.22, 2.4]) for (const s of [-0.02, 0.02]) {
      const p = BOX.side(z + s, y);
      both('car_paint', rivet, { x: p[0] + 0.002, y, z: p[2], rz: -Math.PI / 2, slot: y > 1.36 && y < 2.3 ? 'band' : 'body' });
    }
  }
  const [gap, gapUp] = trace(BOX.side, dense(rect(DOOR.rear, DOOR.front, DOOR.low, DOOR.high, 0.05), 0.3), -1);
  both('seam', shutLine(gap, gapUp, 0.009, { closed: true, lift: 0.002 }));
  const grip = BOX.side(0.09, 1.2)[0];
  both('rubber', slab(roundedRect(0.05, 0.2, 0.015, 2), { depth: 0.008, back: false }),
    { x: grip + 0.004, y: 1.17, z: 0.09, ry: Math.PI / 2, tint: BLACK });
  both('chrome', tube([[grip, 1.09, 0.09], [grip + 0.038, 1.11, 0.09], [grip + 0.038, 1.23, 0.09], [grip, 1.25, 0.09]], 0.009, { sides: 6 }),
    { tint: [0.8, 0.78, 0.74], grime: 0.4 });

  roof(b, skins, body);
  front(b, both, skins, body);
  back(b, both, skins, body);
  cab(b);
  // Chassis, steps and mud flaps.
  b.add('rubber', box(1.4, 0.16, 4.5, { base: true }), { y: 0.3, z: -0.1, tint: BLACK });
  both('steel', box(0.18, 0.025, 0.62), { x: 0.76, y: 0.33, z: 0.44, tint: [0.5, 0.5, 0.5], grime: 0.6 });
  both('rubber', box(0.24, 0.3, 0.012, { base: true }), { x: 0.72, y: 0.13, z: AXLES[1] - 0.48, tint: TRIM, grime: 0.35 });
}

/** Low five-sided head of a rivet, standing on y = 0. */
function stud(r, h) {
  const m = new Mesher(), at = (i) => { const a = (i / 5) * Math.PI * 2; return [Math.sin(a), Math.cos(a)]; };
  for (let i = 0; i < 5; i++) {
    const [a, c] = at(i), [d, e] = at(i + 1), k = m.vertex([a * r, 0, c * r], [a, 0.5, c], [0, 0]);
    m.vertex([d * r, 0, e * r], [d, 0.5, e], [0, 0]);
    m.vertex([0, h, 0], [0, 1, 0], [0, 0]);
    m.index.push(k, k + 1, k + 2);
  }
  return m.build();
}

function pane(add, skin, hole, flip, hide) {
  add('car_glass', patch(skin, hole, { flip, lift: -0.012, fine: 0.5 }), { tint: [0.012, 0.017, 0.015], grime: hide });
  const [path, up] = trace(skin, hole, flip ? -1 : 1);
  add('rubber', bead(path, up, 0.032, 0.009, { closed: true, steps: 2 }), { tint: BLACK });
}

function roof(b, skins, body) {
  b.add('car_paint', skins.roof([0.86, 0.72, 0.45, 0.001]), { slot: 'top', grime: 0.05 });
  b.add('rubber', skins.lining(0.04, [0.72, 0.001]), { tint: linear('#5a564c') });
  const gutter = spread(-2.3, 1.3, 9).map((z) => [z, BOX.edgeY(z) - 0.012]);
  pair(b)('chrome', bead(...trace(BOX.side, gutter, -1), 0.03, 0.02, { steps: 2, ends: true }), { tint: [0.7, 0.68, 0.63], grime: 0.55 });
  b.add('car_paint', box(0.5, 0.09, 0.62, { base: true, bevel: 0.03 }), { y: 2.635, z: -0.5, slot: 'top', grime: 0.25 });
  for (const x of [-0.42, 0, 0.42]) {
    b.add('car_paint', MARKER, { x, y: 2.5, z: BOX.screen(1)(x, 2.5)[2] + 0.006, tint: AMBER });
  }
}

function front(b, both, skins, body) {
  const face = BOX.screen(1), low = 1.4, high = 2.19;
  const side = (y) => BOX.post(Math.PI / 4)(y).x - 0.035;
  const glass = dense(soften([[0.035, low], [side(low), low], [side(high), high], [0.035, high]], 0.055), 0.24),
    other = glass.map(([x, y]) => [-x, y]).reverse();
  b.add('car_paint', skins.front({ holes: [glass, other], fine: 0.3 }), body);
  b.add('rubber', skins.front({ holes: [glass, other], fine: 1, inward: true, lift: -0.03 }), { tint: linear('#5a564c') });
  for (const hole of [glass, other]) pane((m, g, o) => b.add(m, g, o), face, hole, false, 0.1);
  for (const s of [1, -1]) {
    const at = (x, y, d) => { const [[p], [n]] = trace(face, [[s * x, y]]); return [p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d]; };
    b.add('rubber', tube([at(0.09, 1.45, 0.012), at(0.3, 1.475, 0.012), at(0.58, 1.5, 0.014)], 0.007, { sides: 5 }), { tint: BLACK });
    b.add('rubber', tube([at(0.34, 1.375, 0.014), at(0.33, 1.43, 0.034), at(0.32, 1.478, 0.018)], [0.011, 0.008, 0.006], { sides: 5 }),
      { tint: BLACK });
  }
  // Nose: its own small shell, cut for lamps and grille.
  const nose = cutSkins(NOSE, { base: 0, rises: [0.35, 0.6], along: [0.7, 0.35, 0, -0.5] }), snout = NOSE.screen(1);
  const turns = Array.from({ length: 20 }, (_, i) => (i / 20) * Math.PI * 2);
  const lamp = turns.map((t) => [0.56 + Math.cos(t) * 0.098, 0.9 + Math.sin(t) * 0.098]), left = lamp.map(([x, y]) => [-x, y]).reverse();
  const grille = dense(rect(-0.37, 0.37, 0.68, 1.06, 0.05), 0.2);
  const bonnet = [nose.front({ holes: [lamp, left, grille], fine: 0.3 }), nose.roof([0.76, 0.5, 0.2, 0.001])];
  for (const g of bonnet) b.add('car_paint', g, body);
  const zy = ([, y, z]) => [z, y], rim = [0.7, 0.35, 0, -0.5].map((k) => zy(NOSE.byAngle(NOSE.alongAngle(k), NOSE.edge)));
  // Its lower edge follows the wheel arch.
  const arch = [1.2, 0.95, 0.7, 0.45, 0.16].map((t) => [AXLES[0] + Math.cos(t) * (ARCH + 0.008),
    Math.max(FOOT, WHEEL + Math.sin(t) * (ARCH + 0.008))]);
  const cheek = [...[0, ...[0.35, 0.6].map(NOSE.rowOf), NOSE.edge].map((w) => zy(NOSE.byAngle(Math.PI / 4, w))), ...rim,
    [rim[3][0], arch[0][1]], ...arch];
  both('car_paint', patch(NOSE.side, cheek, { flip: true, fine: 0.3 }), body);
  both('rubber', tube(joint(), 0.0145, { sides: 6 }), { tint: BLACK });
  // Lid of the bonnet: one gap up both sides and across the front, a bright strip down the middle.
  const onBonnet = (path) => lay(trace((x, z) => [x, NOSE.top(x, z), z], path, -1), bonnet);
  const lid = soften([[0.6, 1.66], [0.6, 2.3], [-0.6, 2.3], [-0.6, 1.66]], [0, 0.12, 0.12, 0]);
  b.add('seam', shutLine(...onBonnet(dense(lid, 0.1, false)), 0.008, { lift: 0.0025 }));
  b.add('chrome', bead(...onBonnet(spread(1.66, 2.24, 8).map((z) => [0, z])), 0.022, 0.009, { steps: 2, ends: true }),
    { tint: [0.72, 0.7, 0.66], grime: 0.45 });
  // The dark behind the grille reaches past the opening, or one could look through the empty nose from the side.
  const behind = ([x, y]) => [x * 1.25, 0.87 + (y - 0.87) * 1.35];
  b.add('rubber', patch((x, y) => { const p = snout(x, y); return [p[0], p[1], p[2] - 0.06]; }, grille.map(behind), { fine: 0.6 }), { tint: BLACK });
  // Slats behind the frame, leaning back as the nose does.
  for (const x of spread(-0.31, 0.31, 9)) {
    const low = snout(x, 0.7)[2], high = snout(x, 1.04)[2];
    b.add('car_paint', box(0.026, 0.38, 0.03), { x, y: 0.87, z: (low + high) / 2 - 0.02, rx: Math.atan2(high - low, 0.34), ...body });
  }
  const [frame, frameUp] = trace(snout, grille);
  b.add('chrome', bead(frame, frameUp, 0.03, 0.014, { closed: true }), { tint: [0.72, 0.7, 0.66], grime: 0.5 });
  for (const s of [1, -1]) {
    const p = snout(0.56, 0.9), c = b.at({ x: s * 0.56, y: 0.9, z: p[2], ry: s * 0.12, rx: -0.03 });
    c.add('chrome', turned([[0.112, -0.012], [0.113, 0.01], [0.102, 0.026], [0.094, 0.016]], 22),
      { rx: Math.PI / 2, tint: [0.82, 0.8, 0.77], grime: 0.35 });
    c.add('chrome', turned([[0.094, 0.012], [0.08, -0.03], [0.045, -0.062], [0, -0.07]], 14), { rx: Math.PI / 2, tint: [1, 0.99, 0.96] });
    c.add('car_paint', turned([[0.013, -0.07], [0.012, -0.025], [0, -0.018]], 6), { rx: Math.PI / 2, tint: [0.9, 0.87, 0.8] });
    c.add('car_glass', turned([[0.094, 0.012], [0.06, 0.03], [0, 0.037]], 16),
      { rx: Math.PI / 2, tint: [0.78, 0.76, 0.7], grime: 0.34 }); // fluted glass, so half milky
    const q = snout(0.57, 0.71);
    b.add('car_paint', turned([[0.042, -0.006], [0.042, 0.012], [0.03, 0.026], [0, 0.031]], 12),
      { x: s * 0.57, y: 0.71, z: q[2], rx: Math.PI / 2, tint: AMBER });
  }
  // Pressed steel bumper wrapped round the nose, its ends turned in toward the wings.
  const keys = [0.075, 0.09, 0.115, 0.15, 0.21, 0.3, 0.42], ends = [0.15, 0.62, 0.9, 1, 1, 1, 1],
    stand = [0.012, 0.026, 0.045, 0.058, 0.06, 0.06, 0.06];
  const turn = [...keys, 0.5, ...keys.map((k) => 1 - k).reverse()], size = [...ends, 1, ...[...ends].reverse()],
    off = [...stand, 0.06, ...[...stand].reverse()];
  const rim0 = (k) => NOSE.byAngle(k * Math.PI, 0), outs = turn.map((k) => {
    const p = rim0(k - 0.01), q = rim0(k + 0.01); return unit([q[2] - p[2], 0, p[0] - q[0]]);
  });
  const way = Math.sign(outs[7][2]), away = outs.map(([x, , y]) => [x * way, 0, y * way]);
  b.add('chrome', sweep(turn.map((k, i) => { const p = rim0(k); return [p[0] + away[i][0] * off[i], 0.47, p[2] + away[i][2] * off[i]]; }), away,
    0.055, 0.165, size), { tint: [0.6, 0.58, 0.54], grime: 0.5 });
  // Mirrors on arms.
  both('rubber', tube([[0.79, 1.72, 1.64], [0.9, 1.74, 1.72], [0.93, 1.74, 1.72]], 0.011, { sides: 6 }), { tint: BLACK });
  both('rubber', tube([[0.8, 1.5, 1.7], [0.9, 1.52, 1.73], [0.93, 1.56, 1.72]], 0.011, { sides: 6 }), { tint: BLACK });
  both('rubber', pillow(0.115, 0.32, 0.07, { e: 0.35, around: 12 }), { x: 0.935, y: 1.65, z: 1.72, tint: TRIM });
  both('chrome', slab(roundedRect(0.092, 0.28, 0.015, 2), { depth: 0.004, back: false }),
    { x: 0.935, y: 1.65, z: 1.684, ry: Math.PI, tint: [0.84, 0.87, 0.89] });
}

function back(b, both, skins, body) {
  const face = BOX.screen(-1);
  const glass = dense(rect(0.09, 0.51, 1.5, 2.08, 0.05), 0.3), other = glass.map(([x, y]) => [-x, y]).reverse();
  const panel = [skins.back({ holes: [glass, other], fine: 0.8 }), skins.corners()];
  for (const g of panel) b.add('car_paint', g, body);
  for (const hole of [glass, other]) pane((m, g, o) => b.add(m, g, o), face, hole, true, 0.3);
  const z = face(0, 1)[2], line3 = (path, w, closed) => {
    b.add('seam', shutLine(...lay(trace(face, path, -1), panel, { closed }), w, { closed, lift: 0.002 }));
  };
  line3(dense(rect(-0.61, 0.61, 0.64, 2.36, 0.03), 0.4), 0.01, true);
  line3(spread(0.65, 2.35, 5).map((y) => [0, y]), 0.013, false);
  for (const y of [0.86, 1.36, 2.2]) both('chrome', box(0.12, 0.05, 0.026),
    { x: 0.59, y, z: face(0.59, y)[2] - 0.005, tint: [0.62, 0.6, 0.56], grime: 0.6 });
  b.add('chrome', tube([[0.055, 0.8, z], [0.055, 0.82, z - 0.035], [0.055, 1.32, z - 0.035], [0.055, 1.34, z]], 0.011, { sides: 6 }),
    { tint: [0.75, 0.73, 0.69], grime: 0.5 });
  for (const s of [1, -1]) {
    const c = b.at({ x: s * 0.71, y: 0, z, ry: Math.PI });
    c.add('rubber', box(0.13, 0.42, 0.076, { bevel: 0.008 }),
      { y: 0.87, z: -0.013, tint: BLACK }); // deep enough to reach the corner, which curves away
    [[0.985, LAMP_RED], [0.87, AMBER], [0.755, [0.7, 0.68, 0.62]]].forEach(([y, tint]) => c.add('car_paint',
      turned([[0.05, 0], [0.05, 0.014], [0.036, 0.024], [0, 0.028]], 11), { y, z: 0.024, rx: Math.PI / 2, tint }));
    b.add('car_paint', MARKER, { x: s * 0.55, y: 2.47, z: face(0.55, 2.47)[2], tint: LAMP_RED });
  }
  // Step bumper with a tread plate.
  b.add('metal_painted', box(1.62, 0.13, 0.24, { bevel: 0.015 }), { y: 0.47, z: z - 0.12, tint: linear('#4b4a45'), grime: 0.3 });
  b.add('steel', box(1.5, 0.006, 0.19), { y: 0.538, z: z - 0.12, tint: [0.6, 0.6, 0.6], grime: 0.5 });
}

/** What you see through the glass: seat, wheel, dashboard, a wall with shelves, parcels behind the rear doors. */
function cab(b) {
  const dark = (g, place, tint = '#2b2a28') => b.add('rubber', g, { ...place, tint: linear(tint) });
  dark(box(1.5, 0.03, 1.72), { y: 0.62, z: 0.82 }); dark(box(1.62, 2.0, 0.03, { base: true }), { y: 0.5, z: -0.08 }, '#4a463d');
  dark(box(1.36, 0.3, 0.42, { bevel: 0.05 }), { y: 1.25, z: 1.56 });
  for (const x of [-0.4]) {
    dark(pillow(0.5, 0.16, 0.5, { e: 0.4, around: 8 }), { x, y: 1.0, z: 0.55 }, '#3d3f41');
    dark(pillow(0.48, 0.72, 0.14, { e: 0.42, around: 12 }), { x, y: 1.42, z: 0.28, rx: -0.12 }, '#3d3f41');
    dark(tube(spread(0, Math.PI * 2, 16).slice(0, -1).map((t) => [Math.sin(t) * 0.22, Math.cos(t) * 0.22, 0]), 0.015, { sides: 5, closed: true }),
      { x, y: 1.42, z: 1.18, rx: -0.95 }, '#121211');
    dark(tube([[x, 1.42, 1.18], [x, 1.2, 1.34]], 0.025, { sides: 6 }), {}, '#121211');
  }
  // A clipboard and a few forgotten parcels on the dashboard and the empty seat side.
  for (const [x, y, z, w, h, d, t, ry] of [[0.36, 1.42, 1.5, 0.3, 0.09, 0.2, '#a27c4d', 0.3], [0.42, 1.5, 1.52, 0.17, 0.07, 0.13, '#b89a6c', -0.2],
    [0.42, 0.8, 0.3, 0.46, 0.34, 0.4, '#a27c4d', 0.1], [0.4, 1.08, 0.28, 0.34, 0.22, 0.3, '#b08b59', -0.15]]) b.add('rubber', box(w, h, d),
    { x, y, z, ry, tint: linear(t) });
  dark(box(1.6, 1.9, 0.03, { base: true }), { y: 0.5, z: -2.2 }, '#262420');
  for (const [x, y, w, h, t] of [[0.38, 1.36, 0.5, 0.34, '#a27c4d'], [0.3, 1.69, 0.36, 0.3, '#b89a6c'], [-0.34, 1.4, 0.56, 0.42, '#97713f'],
    [-0.26, 1.78, 0.4, 0.3, '#ad8653'], [-0.5, 2.0, 0.2, 0.16, '#c4b38f']]) b.add('rubber', box(w, h, 0.24), { x, y, z: -2.38, tint: linear(t) });
}

const SLAB = 'Rockwell, "Rockwell MT", "American Typewriter", serif', GEO = 'Futura, "Century Gothic", sans-serif';

const LIVERY = {
  tcp: {
    body: '#1c3a2e', band: '#e6dcc0', top: '#d9d0b8', wheel: [0.75, 0.7, 0.58], font: SLAB, ink: '#e6dcc0',
    side(g, w, h) {
      const x = 80, column = w - x - 4;
      fitted(g, 'TCP', 37, h * 0.5, 68, 50, { font: SLAB, weight: '700', colour: '#1c3a2e' });
      fitted(g, 'Parcel Service', x + column / 2, h * 0.35, column, 30, { font: SLAB, weight: '400', colour: '#1c3a2e' });
      g.fillStyle = '#8f2f1f'; g.fillRect(x + 1, h * 0.56, column - 2, 1.3);
      fitted(g, 'every packet, in order', x + column / 2, h * 0.755, column - 2, 17, { font: SLAB, weight: '700', colour: '#8f2f1f' });
    },
    name: 'TCP', rear: 'If you did not receive this van, we will send it again.', number: 'Sequence no. 1042', bumper: 'HOW IS MY ROUTING?  ASK ICMP',
      load: ['MAX PACKET', '1500 BYTES', 'larger items travel in pieces'],
  },
  udp: {
    body: '#9a2c12', band: '#e9e0c9', top: '#e2d9c2', wheel: [0.32, 0.31, 0.3], font: GEO, ink: '#efe6cf',
    side(g, w, h) {
      g.save(); g.transform(1, 0, -0.2, 1, 9, 0);
      g.fillStyle = '#9a2c12'; [[4, 0.3, 15], [0, 0.42, 21], [8, 0.54, 11]].forEach(([x, y, l]) => g.fillRect(x, h * y, l, 2.4));
      fitted(g, 'UDP', 58, h * 0.45, 60, 38, { font: GEO, weight: '700', colour: '#9a2c12' });
      fitted(g, 'EXPRESS', 156, h * 0.45, 112, 38, { font: GEO, weight: '500', colour: '#2a2723' });
      g.restore();
      fitted(g, 'probably delivered', 142, h * 0.82, 128, 16, { font: GEO, weight: '700', colour: '#2a2723' });
    },
    name: 'UDP', rear: 'If you can read this, it arrived.', number: 'van no. not recorded', bumper: 'NO NEED TO REPLY',
      load: ['NO RECEIPTS', 'NO RETRIES', 'ask the driver, if you see one'],
  },
};

export function buildVan(b, item, ctx, rng) {
  const id = item.livery || rng.pick(['tcp', 'udp']), look = LIVERY[id];
  remember(ctx, 'van', () => new Prefab(assemble)).place(b, {}, { body: linear(look.body), band: linear(look.band), top: linear(look.top) });
  const size = { radius: WHEEL, width: 0.2, rim: 0.215 },
    wheel = remember(ctx, `van wheel ${id}`,
      () => new Prefab((p) => buildWheel(p, { ...size, kind: 'steel', tint: look.wheel, sides: 28, fine: true })));
  AXLES.forEach((z) => { for (const s of [1, -1]) {
    const c = b.at({ x: s * 0.745, y: WHEEL, z, ry: s < 0 ? Math.PI : 0 }).at({ rx: rng.range(0, 6) }); wheel.place(c); tyreLetters(ctx, c, size);
  } });

  const side = stamp(ctx, `van side ${id}`, { width: 2.24, height: 0.74, sharpness: 300 }, look.side);
  const load = stamp(ctx, `van load ${id}`, { width: 0.4, height: 0.2, sharpness: 440 }, (g, w, h) => {
    enamel(g, w, h, { field: '#e3d8ba', edge: '#2a2622', radius: 1, border: 0.35, gap: 0.9 });
    fitted(g, look.load[0], w / 2, 5, w - 6, 5.2, { weight: '700' });
    fitted(g, look.load[1], w / 2, 10.6, w - 6, 5.2, { weight: '700' });
    fitted(g, look.load[2], w / 2, 15.9, w - 6, 3, { weight: '600' });
  });
  for (const s of [1, -1]) {
    // The box is slightly barrel-shaped, so the lettering is laid along it.
    b.add(side.material, remember(ctx, `van side ${id} ${s}`, () => side.laid((x, y) => {
      const p = BOX.side(-1.26 - s * x, 1.83 + y); return [s * (p[0] + 0.004), p[1], p[2]];
    })));
    load.add(b, { x: s * (BOX.side(0.44, 0.98)[0] + 0.004), y: 0.98, z: 0.46, ry: (s * Math.PI) / 2 });
  }
  const head = stamp(ctx, `van head ${id}`, { width: 0.7, height: 0.17, sharpness: 420 }, (g, w, h) => fitted(g, look.name, w / 2, h / 2 + 0.4, w, h,
    { font: look.font, weight: '700', colour: look.ink, spacing: 0.1, rim: look.body }));
  b.add(head.material, remember(ctx, `van head laid ${id}`, () => head.laid((x, y) => { // the forehead curves both ways
    const [[p], [n]] = trace(BOX.screen(1), [[x, 2.34 + y * 0.96]]); return p.map((v, k) => v + n[k] * 0.004);
  }, 6, 2)));
  const z = BOX.screen(-1)(0, 1)[2] - 0.004;
  // Each door leaf has its own half of the rear lettering; the bar of the lock stands between them.
  stamp(ctx, `van rear ${id}`, { width: 1.12, height: 0.36, sharpness: 420 }, (g, w, h) => {
    fitted(g, look.name, 25, 12, 30, 17, { font: look.font, weight: '700', colour: look.ink, rim: look.body });
    g.fillStyle = look.ink; g.fillRect(8, 24.4, 34, 6.4); // on a plate: thin letters alone would break up from across the street
    fitted(g, look.number, 25, 27.75, 30, 4.6, { weight: '700', colour: look.body });
    paragraph(g, look.rear, 62, 5, 48, 5.6, { font: look.font, weight: '700', colour: look.ink, rim: look.body });
  }).add(b, { y: 1.12, z, ry: Math.PI });
  stamp(ctx, `van bumper ${id}`, { width: 1.4, height: 0.09, sharpness: 380 },
    (g, w, h) => fitted(g, look.bumper, w / 2, h / 2 + 0.2, w, h * 0.86, { weight: '700', colour: '#ddd2b4', spacing: 0.08 })).add(b,
    { y: 0.47, z: z - 0.241, ry: Math.PI });
  const plate = numberPlate(ctx, `10.0.0.${rng.int(2, 254)}`);
  b.add('rubber', box(0.52, 0.128, 0.014), { y: 0.47, z: 2.607, tint: BLACK });
  plate.add(b, { y: 0.47, z: 2.615 }); plate.add(b, { x: -0.33, y: 0.74, z: z - 0.002, ry: Math.PI });
  return { obstacle: { w: 1.9, d: 5.46, z: -0.11 } };
}
