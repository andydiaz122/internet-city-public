// Decides which of my own steps are worth a message. The world tells where I am many times a second; the others need to
// know it when it changed, a little less often than the server allows, and always how it ended.
import { LIMITS, cleanPlace, turnBetween } from './rules.js';

const EVERY = 1000 / (LIMITS.moves.rate - 1); // ms
const WINDOW = 70; // ms over which the speed is measured
const PAUSE = 600; // ms between two calls: what happened in between was not walking
const SILENT = 450; // ms without a call: the page went to the background, perhaps in the middle of a step
const ALONG = 0.6; // radians between where I look and where I go, before that counts as sliding along a wall

/** @param {{send:(message:object)=>boolean, now:()=>number, clock?:()=>number}} o now: the time of the frame being drawn;
 *  clock: the same time, but it goes on when no frames are drawn */
export function createSteps({ send, now, clock = now }) {
  let trail = [], calledAt = 0, due = 0, place = null, placedAt = 0, sent = null, timer = null, wakesAt = 0;

  /** @param {{x:number, y?:number, z:number, heading?:number, speed?:number}} me speed: metres a second, measured here when it is missing
   *  @returns {boolean} false when nobody can stand there */
  function move({ x, y = 0, z, heading = 0, speed }) {
    const t = now(), last = trail.at(-1);
    calledAt = clock();
    if (last && (t - last.t > PAUSE || Math.hypot(x - last.x, z - last.z) > 0.5 + (LIMITS.speed * (t - last.t)) / 1000)) trail = [];
    if (last && t <= last.t) trail.pop();
    trail.push({ t, x, z });
    while (trail.length > 2 && t - trail[1].t >= WINDOW) trail.shift();
    const next = cleanPlace([x, y, z, heading, ...velocity(heading, speed)]);
    if (!next) return false;
    place = next;
    placedAt = t;
    if (!differs() || clock() < due || transmit()) watch();
    return true;
  }

  function velocity(heading, speed) {
    const a = trail[0], b = trail.at(-1), before = trail.at(-2);
    if (!before || Math.hypot(b.x - before.x, b.z - before.z) < 0.0005 || speed === 0) return [0, 0];
    const seconds = (b.t - a.t) / 1000, vx = (b.x - a.x) / seconds, vz = (b.z - a.z) / seconds;
    const measured = Math.hypot(vx, vz), straight = Math.abs(turnBetween(Math.atan2(vx, vz), heading)) < ALONG;
    if (straight && speed > 0) { const v = Math.min(speed, LIMITS.speed); return [Math.sin(heading) * v, Math.cos(heading) * v]; }
    const k = Math.min(1, LIMITS.speed / measured);
    return [vx * k, vz * k];
  }

  const isWalking = (p) => p[4] !== 0 || p[5] !== 0;
  function differs() {
    if (!sent) return true;
    return Math.hypot(place[0] - sent[0], place[2] - sent[2]) > 0.01 || Math.abs(place[1] - sent[1]) > 0.02
      || Math.abs(turnBetween(sent[3], place[3])) > 0.02 || isWalking(place) !== isWalking(sent);
  }

  function transmit() {
    if (!send({ type: 'move', at: place, t: Math.round(placedAt * 10) / 10 })) return false; // repeat() comes with the connection
    sent = place;
    due = Math.max(due + EVERY, clock());
    return true;
  }

  /** What had to wait is said as soon as it may be, and who was walking when move() was last called is not left walking. */
  function watch() {
    if (!differs() && !isWalking(place)) return;
    const wakes = Math.max(clock() + 1, differs() ? due : calledAt + SILENT);
    if (timer && wakesAt <= wakes) return; // it looks again when it wakes
    clearTimeout(timer);
    wakesAt = wakes;
    timer = setTimeout(wake, wakes - clock());
  }

  function wake() {
    timer = null;
    const t = clock();
    if (differs()) { if (t >= due && !transmit()) return; }
    else if (t >= calledAt + SILENT) { place = [...place.slice(0, 4), 0, 0]; placedAt = t; }
    watch();
  }

  return {
    move,
    /** The others know nothing of me yet, for example after the connection came back. */
    repeat() { sent = null; if (place) { placedAt = clock(); transmit(); } },
    /** Has anybody been told where I am? */
    get known() { return sent !== null; },
    close() { clearTimeout(timer); timer = null; },
  };
}
