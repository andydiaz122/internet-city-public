// Plays back how somebody walked, a moment after it happened. No drawing and no network here.
//
// News about a person arrives in uneven steps, and only when something about them changed. The figure follows the path these
// steps describe and never leaves it: when news is late it walks on for a moment and then stands, and when news comes back it
// walks the missing piece a little faster instead of sliding or jumping to the place where it should be.
import { turnBetween } from './rules.js';

const REACH = 180; // ms of walking after the last news before the figure stands
const HALT = 90; // ms of the way that go into braking; braking takes twice as long
const BRISK = 5; // metres a second: what somebody may be hurried to when they are behind
const LOST = 3000; // ms behind: too far to walk it off
const HIDDEN = 500; // ms between two pictures: nobody was watching
const QUIET = 200; // ms without news from somebody who stood: they stood until just before the next news
const NO_STEP = 0.5; // metres: for a smaller mistake nobody who stands takes a step, because no one would see why
const DRIFT = 0.05; // metres a second: that mistake goes away so slowly that it is not seen and no leg has to move
const TOP = 8; // metres a second: nobody is ever shown faster than this

const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
const fade = (dt, time) => 1 - Math.exp(-dt / time);
const still = (point) => !point.vx && !point.vz;

/** `pose` belongs to the track and changes with every play(): { x, y, z, heading, speed, turn, jumps }.
 *  speed is metres a second as shown, turn radians a second, jumps how often the person was suddenly somewhere else. */
export function createTrack() {
  let path = []; // what is known: { t, x, y, z, heading, vx, vz, jump }; headings keep counting past a full turn
  let played = null, shownAt = null, rate = 1, faced = 0;
  const off = { x: 0, y: 0, z: 0, heading: 0 }; // from the path to the figure, after news that changed the path under its feet
  const pose = { x: 0, y: 0, z: 0, heading: 0, speed: 0, turn: 0, jumps: 0 };

  /** @param {number} t when they were there, by the server's clock  @param {number[]} place [x, y, z, heading, vx, vz] */
  function add(t, [x, y, z, heading, vx, vz]) {
    const last = path.at(-1);
    const point = { t, x, y, z, vx, vz, heading: last ? last.heading + turnBetween(last.heading, heading) : heading, jump: false };
    if (!last) { path.push(point); return; }
    if (t <= last.t) return; // older than what we know
    const gap = t - last.t, stood = still(last), distance = Math.hypot(x - last.x, z - last.z);
    const before = played === null ? null : at(played);
    point.jump = distance > 1.5 + 0.009 * Math.min(gap, stood ? QUIET : 2000);
    if (!point.jump && stood && gap > QUIET) {
      const walk = distance / Math.max(1.2, Math.hypot(vx, vz) / 2), turn = Math.abs(point.heading - last.heading) / 8;
      const since = t - clamp(1000 * Math.max(walk, turn), 40, gap);
      if (since > last.t) path.push({ ...last, t: since, jump: false });
      if (played > since) played = since;
    }
    path.push(point);
    if (path.length > 80) path = path.slice(-60); // nobody is looking
    if (!before) return;
    const now = at(played);
    off.x += before.x - now.x; off.y += before.y - now.y; off.z += before.z - now.z; off.heading += before.heading - now.heading;
  }

  /** Where the path is at time `t`. */
  function at(t) {
    let i = path.length - 1;
    while (i > 0 && path[i].t > t) i--;
    const a = path[i], b = path[i + 1];
    if (!b) {
      const ahead = clamp(t - a.t, 0, REACH) / 1000;
      return { x: a.x + a.vx * ahead, y: a.y, z: a.z + a.vz * ahead, heading: a.heading, vx: a.vx, vz: a.vz };
    }
    if (b.jump || t <= a.t) return { ...a, vx: 0, vz: 0 };
    const ms = b.t - a.t, span = ms / 1000, s = (t - a.t) / ms, s2 = s * s, s3 = s2 * s;
    const dx = b.x - a.x, dz = b.z - a.z, most = 3 * Math.hypot(dx, dz);
    const from = pull(a, span, most), to = pull(b, span, most);
    const ahead = 3 * s2 - 2 * s3, leave = s3 - 2 * s2 + s, reach = s3 - s2; // cubic Hermite curve
    const dAhead = 6 * s - 6 * s2, dLeave = 3 * s2 - 4 * s + 1, dReach = 3 * s2 - 2 * s; // and how fast it goes
    return {
      x: a.x + dx * ahead + from.x * leave + to.x * reach,
      y: a.y + (b.y - a.y) * s,
      z: a.z + dz * ahead + from.z * leave + to.z * reach,
      heading: a.heading + (b.heading - a.heading) * ahead + (bend(i) * leave + bend(i + 1) * reach) * ms,
      vx: (dx * dAhead + from.x * dLeave + to.x * dReach) / span,
      vz: (dz * dAhead + from.z * dLeave + to.z * dReach) / span,
    };
  }

  /** The speed at a point as a tangent of the curve, never so strong that the curve swings past its ends. */
  function pull(point, span, most) {
    const length = Math.hypot(point.vx, point.vz) * span, k = length > most ? (most / length) * span : span;
    return { x: point.vx * k, z: point.vz * k };
  }

  /** How fast the heading turns at point `i`, taken from both sides so that a turn has no corners. */
  function bend(i) {
    const slope = (j) => (path[j].jump ? 0 : (path[j].heading - path[j - 1].heading) / (path[j].t - path[j - 1].t));
    if (i === 0) return slope(1);
    const before = slope(i);
    if (i === path.length - 1) return before;
    const after = slope(i + 1);
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  }

  /** Moves the figure on to now. @param {number} now our clock  @param {number} goal the moment to show, by the server's clock */
  function play(now, goal) {
    if (!path.length) return pose;
    const dt = shownAt === null ? 0 : now - shownAt, first = played === null, end = path.at(-1);
    if (!first && dt <= 0) return pose;
    shownAt = now;
    if (first || dt > HIDDEN || Math.abs(goal - played) > LOST) return resume(first, still(end) ? goal : Math.min(goal, end.t + REACH));

    const from = played, here = at(from), speed = Math.hypot(here.vx, here.vz);
    const fastest = speed > 0.2 ? clamp(BRISK / speed, 1.2, 1.8) : 6;
    rate = Math.min(fastest, rate + (clamp(1 + (goal - played - dt) / 250, 0.6, fastest) - rate) * fade(dt, 100));
    let step = dt * rate;
    if (!still(end)) {
      const left = Math.max(0, end.t + REACH - played);
      step = Math.min(step, left, dt * Math.sqrt(left / HALT)); // even braking, which ends, unlike an ever slower creep
    }
    rate = step / dt;
    played += step;
    if (still(end) && played >= end.t) { played = Math.max(played, goal); rate = 1; }

    const jumped = path.some((p) => p.jump && p.t > from && p.t <= played);
    while (path.length > 2 && path[2].t <= played) path.shift();
    if (jumped) { off.x = off.y = off.z = off.heading = 0; pose.jumps++; }
    settle(dt, speed);
    return show(at(played), jumped ? 0 : dt);
  }

  /** Takes a little of the remaining mistake away, as much as walking hides, or hardly anything. */
  function settle(dt, speed) {
    off.y -= off.y * fade(dt, 100);
    off.heading -= off.heading * fade(dt, 100);
    const far = Math.hypot(off.x, off.z);
    if (far < 1e-4) { off.x = off.z = 0; return; }
    const allowed = Math.max(speed * 0.35, far > NO_STEP ? 1.2 : DRIFT);
    const k = Math.min(far * fade(dt, 120), (allowed * dt) / 1000) / far;
    off.x -= off.x * k; off.z -= off.z * k;
  }

  /** Straight to `time`: at the beginning, after the page was hidden, or when somebody is hopelessly behind. */
  function resume(first, time) {
    const { x, z } = pose;
    played = time; rate = 1;
    off.x = off.y = off.z = off.heading = 0;
    while (path.length > 2 && path[2].t <= played) path.shift();
    const next = at(played);
    if (!first && Math.hypot(next.x - x, next.z - z) > 1.5) pose.jumps++;
    return show(next, 0);
  }

  /** @param {number} dt ms since the last picture, 0 when there is no way from there to here */
  function show(next, dt) {
    let dx = next.x + off.x - pose.x, dz = next.z + off.z - pose.z;
    const way = Math.hypot(dx, dz), most = (TOP * dt) / 1000;
    if (dt && way > most) { // two pieces of news that contradict each other: go there, but no faster than people go
      const k = 1 - most / way;
      off.x -= dx * k; off.z -= dz * k;
      dx -= dx * k; dz -= dz * k;
    }
    const heading = next.heading + off.heading;
    // The legs move by this number, so it is what was shown and not what was meant.
    const speed = dt ? (Math.min(way, most) * 1000) / dt : Math.hypot(next.vx, next.vz);
    pose.x += dx; pose.y = next.y + off.y; pose.z += dz;
    pose.heading = turnBetween(0, heading);
    pose.speed = speed <= DRIFT + 0.01 ? 0 : speed;
    pose.turn = dt ? ((heading - faced) * 1000) / dt : 0;
    faced = heading;
    return pose;
  }

  return { add, play, pose };
}

/** Somebody else's clock, learned from the fastest of the recent messages, so that a late one does no harm. */
export function createClock(memory = 20_000) {
  let seen = [];
  return {
    /** @param {number} theirs the time in the message  @param {number} ours when it came */
    hear(theirs, ours) {
      const behind = ours - theirs;
      if (seen.length && behind - seen[0].behind > 2000) seen = []; // one of the two clocks was set, or slept
      seen = [...seen.filter((s) => s.behind < behind && s.ours > ours - memory), { ours, behind }];
    },
    reset() { seen = []; },
    /** What their clock shows at our time, or null before the first message. */
    theirs: (ours) => (seen.length ? ours - seen[0].behind : null),
    /** Our time when their clock showed that. */
    ours: (theirs) => (seen.length ? theirs + seen[0].behind : null),
  };
}
