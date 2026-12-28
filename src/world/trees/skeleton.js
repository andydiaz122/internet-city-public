// Grows the wood of one tree and marks every spot where leaves sit.
import { Vector3 } from 'three/webgpu';
import { random } from '../../geometry/random.js';
import { crownReach } from './habits.js';

const UP = new Vector3(0, 1, 0);
const OPEN = new Vector3(0, 0, 1); // the light comes from above the street
const GOLDEN = 2.39996;
const TIP = 0.0022; // whatever ends in the air ends as thin as a bud

const perpendicular = (d, r) => {
  const v = new Vector3(r() - 0.5, r() - 0.5, r() - 0.5);
  return v.addScaledVector(d, -v.dot(d)).normalize();
};
const turned = (d, side, angle) => d.clone().multiplyScalar(Math.cos(angle)).addScaledVector(side, Math.sin(angle)).normalize();

/** A piece of wood: points with radii, plus how much limb and twig movement the wind gives each point.
 *  rank: 0..1, high ones are left out first in the distance. parent: what it grows from.
 *  tall: how much higher than wide the wood is at each point (branch collars are).
 *  saddle: { at, out, stem, k } bends the wood round the stem it grows from, k = 1 where it touches its bark. */
function branch({ level, points, radii, limb, twig, phase, rank, parent = null, tall = null, saddle = null }) {
  const run = lengths(points);
  return { level, points, radii, limb, twig, phase, rank, parent, tall, saddle, run, length: run.at(-1) };
}
const lengths = (points) => { let sum = 0; return points.map((p, i) => (i ? (sum += p.distanceTo(points[i - 1])) : 0)); };

/** Bark flows from a stem into a limb: extra points where the limb comes out, and how much wider it is at each of them.
 *  A steep limb runs up inside the stem first and parts from it slowly, so there is a ridge below it and no socket.
 *  points start on the axis of the stem; `stem` is its radius there, `base` that of the limb. */
function collar(points, stem, base) {
  const first = points[1].clone().sub(points[0]), step = first.length(), flat = Math.max(0.4, Math.hypot(first.x, first.z) / step);
  const lift = Math.min(1, Math.max(0, first.y / step - 0.45) / 0.35), steep = lift > 0.2 ? lift : 0;
  const skin = Math.min(step * 0.6, (stem * 0.97) / flat), near = base * 0.5, soft = base * 1.8;
  const widest = Math.min(0.55, Math.max(0.08, (stem * 0.62) / base - 1)) * (1 - 0.85 * steep); // wider ones would reach round the stem
  const stops = [skin * 0.8, skin, ...[0.22, 0.6, 1.2, 2.3].map((k) => skin + base * k)].filter((s) => s < step * 0.94);
  points.splice(1, 0, ...stops.map((s) => points[0].clone().addScaledVector(first, s / step)));
  const run = lengths(points), swell = run.map((s) => { const e = Math.max(0, s - skin); return 0.55 * Math.exp(-e / near) + 0.45 * Math.exp(-e / soft); }), inside = [];
  const out = first.clone().setY(0).normalize(), start = points[0].clone();
  if (steep) {
    points.forEach((p, i) => p.addScaledVector(out, stem * 0.5 * steep * Math.exp(-run[i] / (stem * 4))));
    for (const [drop, k] of [[2.6, 0.06], [1.8, 0.16], [1.1, 0.27], [0.5, 0.4]]) inside.push(start.clone().addScaledVector(UP, -drop * stem * steep).addScaledVector(out, k * stem * steep));
    points.unshift(...inside);
  }
  return {
    wider: [...inside.map(() => 1 + widest), ...swell.map((k) => 1 + widest * k)], tall: [...inside.map(() => 1), ...swell.map((k) => 1 + 0.7 * k * (1 - steep))],
    saddle: { at: start, out, stem, k: [...inside.map(() => 0), ...swell.map((k) => k * (1 - steep))] },
  };
}

function at(b, s) {
  const target = s * b.length;
  let i = 1;
  while (i < b.points.length - 1 && b.run[i] < target) i++;
  const k = (target - b.run[i - 1]) / Math.max(1e-6, b.run[i] - b.run[i - 1]);
  const mix = (a) => a[i - 1] + (a[i] - a[i - 1]) * k;
  return {
    point: b.points[i - 1].clone().lerp(b.points[i], k), direction: b.points[i].clone().sub(b.points[i - 1]).normalize(),
    radius: mix(b.radii), limb: mix(b.limb), twig: mix(b.twig),
  };
}

/** @returns {{habit, branches: object[], spots: object[]}} spots: {point, direction, out, limb, twig, phase, open, tip} */
export function growTree(habit, seed) {
  const r = random(seed);
  const branches = [], spots = [];
  const { height: H, clear } = habit;

  /** March forward, bending toward the light, until the crown ends. */
  function grow({ from, direction, length, steps, wander, lift, light = 0, keepInside = true, start = 0.25 }) {
    const points = [from.clone()], d = direction.clone(), p = from.clone(), step = length / steps;
    const drift = perpendicular(d, r).multiplyScalar(wander);
    for (let i = 1; i <= steps; i++) {
      d.addScaledVector(UP, lift * step).addScaledVector(OPEN, light * step).add(drift.clone().multiplyScalar(step)).normalize();
      if (i % 2) drift.lerp(perpendicular(d, r).multiplyScalar(wander), 0.8);
      p.addScaledVector(d, step);
      const over = Math.hypot(p.x, p.z) / crownReach(habit, p.y, p.x, p.z);
      if (keepInside && i / steps > start && (over > 1.03 || p.y > H + 0.15)) break;
      points.push(p.clone());
    }
    if (points.length < 3) points.push(points.at(-1).clone().addScaledVector(d, step * 0.6));
    return points;
  }
  const taper = (n, a, b, power = 1) => Array.from({ length: n }, (_, i) => b + (a - b) * (1 - i / (n - 1)) ** power);

  const openness = (p) => Math.min(1, 0.75 * (Math.hypot(p.x, p.z) / crownReach(habit, p.y, p.x, p.z)) ** 1.4 + 0.25 * ((p.y - clear) / (H - clear)));

  /** Leaf bunches sit on short spurs; the outermost bit of a twig is often already bare. */
  function addSpots(b, from, to, spacing) {
    for (let s = from * b.length + spacing * r(); s < to * b.length; s += spacing * r.range(0.45, 1.6)) {
      const a = at(b, s / b.length);
      spots.push({ ...a, out: perpendicular(a.direction, r), phase: b.phase, open: openness(a.point), tip: false });
    }
    if (to < 1) return;
    const end = at(b, 1);
    spots.push({ ...end, out: end.direction, phase: b.phase, open: 1, tip: true });
  }

  /** A direction to the side of a branch; twigs lie flat more often than not, which gives the crown its tiers. */
  function sideways(direction, side, up) {
    const across = new Vector3().crossVectors(direction, UP);
    if (across.lengthSq() < 0.01) across.set(r() - 0.5, 0, r() - 0.5);
    return across.normalize().multiplyScalar(side).addScaledVector(UP, up).normalize();
  }

  function twigs(parent, from, spacing, longest) {
    let side = r.chance(0.5) ? 1 : -1;
    for (let s = from * parent.length + r() * spacing; s < parent.length * 0.98; s += spacing * r.range(0.6, 1.4)) {
      const a = at(parent, s / parent.length);
      side = -side;
      const whip = r.chance(0.17); // a shoot of this year: long, crooked and bare at the end
      const length = longest * (whip ? r.range(0.95, 1.5) : r.range(0.4, 1) * (1 - 0.4 * (s / parent.length)));
      const direction = turned(a.direction, sideways(a.direction, side, r.range(-0.45, 0.75)), r.range(0.65, 1.25));
      const points = grow({ from: a.point, direction, length, steps: whip ? 5 : 3, wander: whip ? 1.6 : 0.75, lift: 0.3, keepInside: false });
      const n = points.length;
      const b = branch({
        level: 3, points, parent, radii: taper(n, Math.min(whip ? 0.0075 : 0.0055, a.radius * 0.7), whip ? 0.0026 : 0.0018), phase: parent.phase, rank: r() * (whip ? 0.4 : 1), // bare ones draw the outline
        limb: Array(n).fill(a.limb), twig: Array.from({ length: n }, (_, i) => Math.min(1, a.twig + 0.4 * (i / (n - 1)))),
      });
      branches.push(b);
      if (whip) for (const k of [0.84, 0.5, 0.68]) {
        const from = at(b, k + r.range(-0.06, 0.06)), tip = Array(3).fill(from.twig);
        const side = turned(from.direction, perpendicular(from.direction, r), r.range(0.4, 0.7));
        branches.push(branch({ level: 3, parent: b, points: grow({ from: from.point, direction: side, length: length * r.range(0.16, 0.36), steps: 2, wander: 1.5, lift: 0.8, keepInside: false }), radii: [0.0042, 0.0034, 0.0022], phase: b.phase, rank: r() * (k > 0.8 ? 0.4 : 1), limb: Array(3).fill(from.limb), twig: tip }));
      }
      addSpots(b, 0.15, whip ? r.range(0.3, 0.55) : r.chance(0.4) ? r.range(0.6, 0.85) : 1, 0.1 / habit.fullness);
    }
  }

  /** `least`: how long the ones at the tip still are; a limb that has the light of the road to itself ends in a fan. */
  function laterals(parent, from, spacing, least) {
    let side = r.chance(0.5) ? 1 : -1;
    for (let s = from * parent.length + r() * spacing; s < parent.length * 0.96; s += spacing * r.range(0.65, 1.35)) {
      const k = s / parent.length, a = at(parent, k);
      side = -side;
      const length = Math.min(2.3, least + (parent.length - s) * r.range(0.3, 0.6));
      const direction = turned(a.direction, sideways(a.direction, side, r.range(-0.25, 0.6)), r.range(0.65, 1.1));
      const points = grow({ from: a.point, direction, length, steps: 5, wander: 0.45, lift: 0.16 });
      const n = points.length, thick = Math.min(0.018, a.radius * 0.62, 0.005 + length * 0.0078);
      const b = branch({
        level: 2, points, parent, radii: taper(n, thick, 0.0026), phase: parent.phase, rank: r(),
        limb: Array(n).fill(a.limb), twig: Array.from({ length: n }, (_, i) => 0.55 * (i / (n - 1)) ** 1.3),
      });
      branches.push(b);
      twigs(b, 0.16, 0.2 / habit.fullness, 0.82);
      addSpots(b, 0.4, 1, 0.14 / habit.fullness);
    }
  }

  function limb(from, radius, azimuth, k) {
    const over = Math.max(0, Math.sin(azimuth)) * habit.arch; // how far it goes over the road: such a limb climbs first and then bows down under its own weight
    const angle = habit.rise[0] + (habit.rise[1] - habit.rise[0]) * k ** 0.8 + over * (0.9 - 1.8 * k) + r.range(-0.12, 0.12);
    const direction = new Vector3(Math.cos(azimuth) * Math.cos(angle), Math.sin(angle), Math.sin(azimuth) * Math.cos(angle));
    const points = grow({ from, direction, length: 6.6 * (1 - 0.45 * k) * (1 + 1.7 * over), steps: 14, wander: 0.2, lift: 0.035 + 0.09 * k - 0.24 * over, light: 0.07 + 0.12 * over });
    const base = Math.min(radius * 0.52, 0.014 + lengths(points).at(-1) * 0.0112), { wider, tall, saddle } = collar(points, radius, base);
    const n = points.length, run = lengths(points), length = run.at(-1);
    const b = branch({
      level: 1, points, tall, saddle, phase: r(), rank: r(),
      radii: run.map((s, i) => (TIP + (base - TIP) * (1 - s / length) ** 0.85) * wider[i]),
      limb: run.map((s) => Math.min(1, (s / 4.6) ** 1.4)), twig: Array(n).fill(0),
    });
    branches.push(b);
    laterals(b, 0.18, 0.34 / habit.fullness, 0.6 + 2.2 * over);
    twigs(b, 0.35, 0.3, 0.8);
    addSpots(b, 0.45, 1, 0.3);
  }

  // The stem. A forked tree's thickest leader simply goes on where the trunk ends, the others leave from inside it.
  const heading = r() * 6.28, bow = r.range(0.4, 1) * habit.lean, forked = habit.leaders > 1;
  // It leans a little from the ground up and is nowhere quite straight.
  const axis = (y) => {
    const away = bow * (y / H) ** 1.5 + 0.02 * y;
    return new Vector3(Math.cos(heading) * away + 0.05 * (Math.sin(y * 1.1 + heading) - Math.sin(heading)), y, Math.sin(heading) * away + 0.32 * (y / H) ** 1.4 + 0.05 * (Math.sin(y * 0.9 + 2 * heading) - Math.sin(2 * heading)));
  };
  const split = forked ? clear + r.range(-0.3, 0.15) : H;
  const heights = [0, 0.06, 0.14, 0.26, 0.45, 0.75, 1.15, 1.6, 2.1, 2.6, 3.0];
  for (let y = 3.5; y < split - 0.2; y += 0.55) heights.push(y);
  heights.push(split);
  const flare = (y) => 1 + 0.12 * Math.exp(-y / 0.1) + 0.24 * Math.exp(-y / 0.5); // the roots come on top, see wood.js
  const thickness = (y) => habit.trunk * (forked ? 1 - 0.2 * (y / split) : Math.max(0.05, 1 - (y / H) ** 1.15)) * flare(y);
  const points = heights.map(axis), radii = heights.map(thickness), limbSway = heights.map(() => 0);

  const leader = (i, from, tilt) => {
    const a = heading + (i / habit.leaders) * 6.283 + r.range(-0.3, 0.3);
    const direction = new Vector3(Math.cos(a) * tilt, 1, Math.sin(a) * tilt * 0.8 + 0.06).normalize();
    return grow({ from, direction, length: (H - split) * r.range(0.93, 1.04), steps: 13, wander: 0.15, lift: 0.1, start: 0.6 });
  };
  const leaderSway = (n) => Array.from({ length: n }, (_, j) => 0.45 * (j / (n - 1)) ** 1.8);
  const stems = [];
  if (forked) {
    const onward = leader(0, points.at(-1), r.range(0.16, 0.24)).slice(1), n = onward.length, sway = leaderSway(n), foot = thickness(split);
    onward.forEach((p, i) => {
      points.push(p);
      radii.push(TIP + (foot * (0.76 + 0.24 * Math.exp(-i * 1.6)) - TIP) * (1 - (i + 1) / n) ** 0.8);
      limbSway.push(sway[i]);
    });
  }
  const trunk = branch({ level: 0, points, radii, limb: limbSway, twig: points.map(() => 0), phase: 0, rank: 0 });
  branches.push(trunk);
  stems.push({ stem: trunk, first: (split === H ? clear - 0.2 : split + 0.25) / trunk.length });
  for (let i = 1; i < habit.leaders; i++) {
    const p = leader(i, axis(split - 0.22), r.range(0.3, 0.46)), n = p.length, R = thickness(split), thick = R * (habit.leaders === 2 ? 0.68 : 0.6);
    // It runs up inside the trunk first and parts from it slowly: a fork has a ridge below it, not a socket.
    const away = p[1].clone().sub(p[0]).setY(0).normalize(), out = (k) => away.clone().multiplyScalar(R * k);
    const foot = [[1.5, 0.16], [1.1, 0.27], [0.75, 0.41], [0.45, 0.6]].map(([drop, k]) => axis(split - drop).add(out(k)));
    p.forEach((point, j) => point.add(out(0.88 * Math.exp(-j * 0.35))));
    const stem = branch({
      level: 0, points: [...foot, ...p], radii: [...foot.map((_, j) => thick * (0.92 + 0.02 * j)), ...taper(n, thick, TIP, 0.8)],
      limb: [...foot.map(() => 0), ...leaderSway(n)], twig: Array(n + foot.length).fill(0), phase: r(), rank: 0,
    });
    branches.push(stem);
    stems.push({ stem, first: 0.24 });
  }
  const total = stems.reduce((sum, { stem, first }) => sum + stem.length * (1 - first), 0);
  stems.forEach(({ stem, first }, i) => {
    const count = Math.round((habit.limbs * stem.length * (1 - first)) / total), foot = at(stem, first).point, top = stem.points.at(-1);
    const away = forked ? Math.atan2(top.z - foot.z, top.x - foot.x) : null;
    for (let j = 0; j < count; j++) {
      const k = (j + r.range(0.1, 0.9)) / count, a = at(stem, first + (0.97 - first) * k ** 1.1);
      let azimuth = heading + i * 1.7 + j * GOLDEN + r.range(-0.4, 0.4);
      if (away !== null && Math.cos(azimuth - away) < -0.2) azimuth += Math.PI; // limbs of a fork grow outwards
      // Every third one has found its way to the light above the road, where it meets those from the other side.
      if (habit.arch > 0.2 && j % 3 === 1 && (away === null || Math.sin(away) > -0.6)) azimuth = Math.PI / 2 + r.range(-0.7, 0.7);
      else azimuth += 0.3 * Math.cos(azimuth);
      if (habit.gap && Math.abs(((azimuth - habit.gap[0] + 9.42) % 6.283) - 3.14) < habit.gap[1] && k < 0.7) continue;
      limb(a.point, a.radius, azimuth, k);
    }
    twigs(stem, forked ? 0.7 : 0.8, 0.2, 0.6);
    addSpots(stem, 0.85, 1, 0.12);
  });
  return { habit, branches, spots };
}
