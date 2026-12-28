// How pigeons spend their day, without a picture: they walk about and peck, look up when somebody comes, and when somebody comes too close
// the whole flock is in the air, goes once round the square and comes down somewhere quieter.
import { CatmullRomCurve3, Vector3 } from 'three/webgpu';
import { SQUARE } from '../plan.js';
import { placesOf } from '../placement.js';
import { BIRDS } from './shape.js';

/** Where a flock may come down: x, z, radius. Open paving, clear of benches, trees, the signpost and the words painted on the square. */
export const GROUNDS = [[2.3, 8.1, 1.7], [8.2, 4.4, 1.6], [6.4, -5.6, 1.8], [-4.6, -5.4, 1.8], [-10, 0.4, 1.4], [0.4, -12.6, 1.7], [10.2, -11.5, 1.6], [-9.6, -11.2, 1.7], [-3.4, 12.4, 1.5]];
const SIZES = [15, BIRDS - 15]; // birds in each of the two flocks

const SHY = { still: 1.2, walk: 3.9, run: 5.2, ride: 6.5 }; // metres at which they fly up, by what comes
const WARY = 1.1; // metres before that they walk away
const CATCHING = 8; // metres from one flock to the next at which fear jumps over
const RING = 9, HIGH = 9.5, CRUISE = 10.5, STALL = 2.4; // the round over the square; metres a second in the air and at touchdown
const STRIDE = 0.12, APART = 0.34;

const POST = new Vector3().setFromMatrixPosition(placesOf('fingerpost')[0].matrix), AROUND = 4.6; // the signpost, and how far from it the flock keeps

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** @param r a random() of its own  @returns {{birds:object[], update(dt, visitor):Vector3[]}} update gives back where flocks have just taken off */
export function createFlocks(r) {
  const flocks = SIZES.map((size, i) => {
    const flock = { ground: GROUNDS[i], up: null, fright: Infinity };
    flock.birds = Array.from({ length: size }, () => {
      const bird = { flock, x: 0, y: SQUARE.paving, z: 0, yaw: r.range(-3.1, 3.1), pitch: 0, roll: 0, open: 0, flap: 0, bend: 0, peck: 0, thrust: 0, look: 0, step: 0, tuck: 0, walked: r() * 9, goal: null, doing: 'stand', left: r.range(0, 2), beat: r() * 6, brisk: r.range(0.94, 1.06), delay: 0, gone: 0 };
      return Object.assign(bird, spotOn(flock.ground, []));
    });
    return flock;
  });
  const birds = flocks.flatMap((f) => f.birds);

  /** A free spot on a ground, a little away from everybody in `others`. */
  function spotOn([x, z, wide], others) {
    let best = null;
    for (let i = 0; i < 12; i++) {
      const a = r() * 2 * Math.PI, d = Math.sqrt(r()) * wide, p = { x: x + Math.sin(a) * d, z: z + Math.cos(a) * d };
      const room = Math.min(9, ...others.map((o) => Math.hypot(o.x - p.x, o.z - p.z)));
      if (!best || room > best.room) best = { ...p, room };
      if (room > APART) break;
    }
    return { x: best.x, z: best.z };
  }

  // ---- on the ground ----
  function think(bird) {
    const what = r();
    bird.left = r.range(0.5, 2);
    if (what < 0.42) { bird.doing = 'peck'; bird.left = r.int(1, 4) * 0.42; } else if (what < 0.85) { bird.doing = 'walk'; bird.goal = spotOn(bird.flock.ground, bird.flock.birds.filter((b) => b !== bird)); bird.left = r.range(1.2, 3.2); } else { bird.doing = 'look'; bird.aim = r.range(-1.1, 1.1); }
  }
  function strut(bird, dt, visitor, shy) {
    const away = Math.hypot(bird.x - visitor.x, bird.z - visitor.z);
    if (away < shy + WARY && bird.doing !== 'flee' && r() < dt * 4) { bird.doing = 'flee'; bird.left = r.range(0.6, 1.3); bird.goal = { x: bird.x + ((bird.x - visitor.x) / away) * 1.1 + r.range(-0.4, 0.4), z: bird.z + ((bird.z - visitor.z) / away) * 1.1 + r.range(-0.4, 0.4) }; }
    bird.left -= dt;
    if (bird.left < 0) think(bird);
    let speed = 0;
    if ((bird.doing === 'walk' || bird.doing === 'flee') && bird.goal) {
      const dx = bird.goal.x - bird.x, dz = bird.goal.z - bird.z, turn = turnTo(bird.yaw, Math.atan2(dx, dz));
      if (Math.hypot(dx, dz) < 0.06) bird.left = 0; else {
        speed = (bird.doing === 'flee' ? 0.75 : 0.33) * bird.brisk * smooth(1.6, 0.3, Math.abs(turn));
        bird.yaw += Math.sign(turn) * Math.min(Math.abs(turn), dt * 4.5);
        bird.x += Math.sin(bird.yaw) * speed * dt; bird.z += Math.cos(bird.yaw) * speed * dt;
      }
    }
    // Head first: while the body goes on the head stays where it is, then it is thrust forward.
    bird.walked += (speed * dt) / STRIDE;
    const beat = bird.walked % 1, ease = Math.min(1, dt * 14), moving = speed > 0.02 ? 1 : 0;
    bird.thrust += (moving * (beat < 0.7 ? 0.016 - (0.032 * beat) / 0.7 : -0.016 + (0.032 * (beat - 0.7)) / 0.3) - bird.thrust) * ease;
    bird.step += (moving * Math.sin(bird.walked * Math.PI) - bird.step) * ease;
    const down = bird.doing === 'peck' ? smooth(0, 0.16, (bird.left % 0.42)) * smooth(0.42, 0.26, bird.left % 0.42) : 0;
    bird.peck += (down - bird.peck) * Math.min(1, dt * 26);
    bird.look += ((bird.doing === 'look' ? bird.aim : 0) - bird.look) * Math.min(1, dt * 11);
    for (const key of ['pitch', 'roll', 'open', 'flap', 'bend', 'tuck']) bird[key] *= Math.exp(-dt * 11);
    bird.y = SQUARE.paving;
  }

  // ---- in the air ----
  function rise(flock, from) {
    const [x, z] = flock.ground, mine = middle(flock), busy = flocks.map((f) => f.ground);
    const quiet = GROUNDS.filter((g) => !busy.includes(g)).map((g) => [Math.hypot(g[0] - from.x, g[1] - from.z), g]).filter(([d]) => d > 8).sort((a, b) => b[0] - a[0]);
    const to = r.pick(quiet.slice(0, 4))[1], start = Math.atan2(x, z), sweep = turnTo(start, Math.atan2(to[0], to[1]));
    // Round the way that leads away from whoever has come, and always the whole way round.
    const side = Math.sign((mine.x - from.x) * Math.cos(start) - (mine.z - from.z) * Math.sin(start)) || 1, round = 2 * Math.PI + (side > 0 ? (sweep + 2 * Math.PI) % (2 * Math.PI) : (2 * Math.PI - sweep) % (2 * Math.PI));
    const flee = Math.hypot(mine.x - from.x, mine.z - from.z) || 1, points = [new Vector3(x, 0, z), new Vector3(x + ((mine.x - from.x) / flee) * 3, 2.3, z + ((mine.z - from.z) / flee) * 3)];
    const steps = Math.round(round / 0.75), wave = r() * 6;
    for (let i = 1; i < steps; i++) { const a = start + (side * round * i) / steps, k = i / steps, out = RING + Math.sin(k * 9 + wave) * 0.9; points.push(new Vector3(Math.sin(a) * out, HIGH * smooth(0, 0.22, k) * smooth(1.12, 0.8, k) + 2.6 + Math.sin(k * 11 + wave) * 0.8, Math.cos(a) * out)); }
    const last = points.at(-1), glide = new Vector3(last.x - to[0], 0, last.z - to[1]).normalize();
    points.push(new Vector3(to[0] + glide.x * 3, 1.5, to[1] + glide.z * 3), new Vector3(to[0], 0, to[1]));
    for (const p of points.slice(1, -1)) { const dx = p.x - POST.x, dz = p.z - POST.z, d = Math.hypot(dx, dz) || 1; if (d < AROUND) { p.x = POST.x + (dx / d) * AROUND; p.z = POST.z + (dz / d) * AROUND; } }
    const path = new CatmullRomCurve3(points, false, 'centripetal'), spots = [];
    path.arcLengthDivisions = 300;
    flock.up = { path, long: path.getLength() };
    flock.from = [x, z];
    flock.ground = to;
    flock.fright = Infinity;
    for (const bird of flock.birds) {
      const spot = spotOn(to, spots), near = Math.hypot(bird.x - from.x, bird.z - from.z);
      spots.push(spot);
      const a = r() * 2 * Math.PI, d = Math.sqrt(r()) * 2.2;
      Object.assign(bird, { doing: 'fly', delay: Math.max(0, near - 3) * 0.07 + r.range(0, 0.22), gone: 0, began: { x: bird.x - x, z: bird.z - z }, spot: { x: spot.x - to[0], z: spot.z - to[1] }, own: new Vector3(Math.sin(a) * d, r.range(-0.9, 0.9), Math.cos(a) * d), speed: 0, swing: r() * 6 });
    }
  }
  const at = new Vector3(), ahead = new Vector3();
  function place(bird, s, out) {
    const { path, long } = bird.flock.up, u = Math.min(1, s / long), leave = smooth(12, 0, s), arrive = smooth(long - 15, long - 0.5, s), free = (1 - leave) * (1 - arrive), sway = bird.swing + s * 0.09;
    path.getPointAt(u, out);
    out.x += bird.began.x * leave + bird.spot.x * arrive + (bird.own.x * Math.cos(sway) - bird.own.z * Math.sin(sway)) * free;
    out.z += bird.began.z * leave + bird.spot.z * arrive + (bird.own.z * Math.cos(sway) + bird.own.x * Math.sin(sway)) * free;
    out.y = SQUARE.paving + Math.max(0, out.y + bird.own.y * free);
    return out;
  }
  function fly(bird, dt) {
    const { long } = bird.flock.up;
    if (bird.delay > 0) { bird.delay -= dt; bird.peck *= 0.8; return false; }
    const left = long - bird.gone;
    bird.speed = Math.min(bird.speed + dt * 9, CRUISE * bird.brisk, Math.max(STALL, Math.sqrt(2 * 3.6 * Math.max(0, left)) * 0.9 + 1), 2.6 + bird.gone * 1.4);
    bird.gone = Math.min(long, bird.gone + bird.speed * dt);
    place(bird, bird.gone, at);
    place(bird, Math.min(long, bird.gone + 0.35), ahead);
    if (left > 0.4) {
      const turn = turnTo(bird.yaw, Math.atan2(ahead.x - at.x, ahead.z - at.z)), slope = Math.atan2(ahead.y - at.y, Math.hypot(ahead.x - at.x, ahead.z - at.z));
      const swift = Math.min(1, dt * 9);
      bird.yaw += turn * Math.min(1, dt * 8);
      bird.roll += (Math.max(-0.95, Math.min(0.95, -turn * 3.2)) * smooth(0, 5, bird.speed) - bird.roll) * Math.min(1, dt * 5);
      const flare = smooth(4.2, 0.6, left);
      bird.pitch += (-slope * 0.8 * (1 - flare) - 0.15 * (1 - flare) - flare * 0.75 - bird.pitch) * swift;
      // Hard strokes while it climbs and brakes; in between it beats lazily and sails through the bends.
      const work = Math.max(smooth(16, 3, bird.gone), flare, smooth(0.05, 0.4, slope)), sail = (1 - work) * smooth(0.35, 0.7, Math.sin(bird.gone * 0.16 + bird.swing) * 0.5 + 0.5);
      bird.beat += dt * (6.2 + 3.4 * work) * bird.brisk * 2 * Math.PI;
      const wide = (0.62 + 0.45 * work) * (1 - sail);
      bird.flap = Math.sin(bird.beat) * wide + 0.12 + sail * 0.16;
      bird.bend = Math.sin(bird.beat - 1.1) * wide * 0.62 - sail * 0.1;
      bird.open += (1 - bird.open) * Math.min(1, dt * 16);
      bird.tuck += ((left < 3 ? 0 : 1) - bird.tuck) * Math.min(1, dt * 6);
    }
    Object.assign(bird, { x: at.x, y: at.y, z: at.z, peck: bird.peck * 0.8, look: bird.look * 0.9, thrust: 0, step: 0 });
    return left > 0.02 ? false : (bird.doing = 'stand', bird.left = r.range(0.2, 1.4), true);
  }
  const middle = (flock) => flock.birds.reduce((m, b) => m.add(at.set(b.x, b.y, b.z)), new Vector3()).divideScalar(flock.birds.length);

  return {
    birds, flocks,
    update(dt, { position, speed = 0, riding = false }) {
      const shy = riding && speed > 0.5 ? SHY.ride : speed > 3.5 ? SHY.run : speed > 0.25 ? SHY.walk : SHY.still, off = [];
      for (const flock of flocks) {
        if (flock.up) { for (const bird of flock.birds) if (bird.doing === 'fly') fly(bird, dt); else strut(bird, dt, position, 0); if (flock.birds.every((b) => b.doing !== 'fly')) flock.up = null; continue; }
        flock.fright -= dt;
        if (flock.fright < 0 || flock.birds.some((b) => Math.hypot(b.x - position.x, b.z - position.z) < shy)) {
          const here = middle(flock);
          rise(flock, position);
          off.push(here);
          for (const other of flocks) if (other !== flock && !other.up && other.fright === Infinity && here.distanceTo(middle(other)) < CATCHING) other.fright = r.range(0.25, 0.5);
        } else for (const bird of flock.birds) strut(bird, dt, position, shy);
      }
      return off;
    },
  };
}
