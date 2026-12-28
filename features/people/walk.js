// How the figures get about: along the same lines and with the same steps as the passers-by, round everybody, and never in front of a door. They come and go
// where the visitor does not look, stop when the visitor turns to them, and follow nobody. Nobody comes into The Rehearsal: there one practises
// what the others are not to see yet.
import { ARMS, SQUARE } from '../../src/world/plan.js';
import { QUARTERS, quarterAt } from '../../src/world/quarters/plan.js';
import { Steps, turnTo } from '../../src/people/crowd/steps.js';
import { whereOn } from '../../src/people/crowd/streets.js';

const COME = [22, 40], FIRST = [5, 20], GONE = 52; // metres from the visitor: where somebody sets off, where somebody already is at the start, and where they are taken away
const STOP = 3.4, DOOR = 1.5, LOOKED = 0.5; // metres and seconds: how near one has to be to be stopped for, how far a figure stays from doors, how long a look counts
const OFF = 1e5; // metres: where nobody ever is
const PACE = 1.18, TRIES = 14, TIRED = 70; // m/s; and somebody who has stood for so many seconds walks on
const SIDEWALK = 13;
const STUCK = 2.2, GOT = 0.6; // seconds and metres: whoever has not got farther than that walks against something
const FEET = Object.keys(ARMS).flatMap((arm) => [1, -1].map((side) => ({ arm, side }))); // where the sidewalks meet the square

export class Walk {
  /** @param {{streets:object, ground:{free, out}, others?:object[], doors?:()=>{x,z}[], seen:(x,z)=>boolean, random?:()=>number}} o others: whoever else is about, with x, z, vx, vz */
  constructor({ streets, ground, others = [], doors = () => [], seen, random = Math.random }) {
    Object.assign(this, { streets, ground, doors, seen, random, people: [] });
    this.steps = new Steps([], ground);
    this.others = others;
  }

  /** @returns {object} somebody who is not in the street yet */
  add(key, more = {}) {
    const p = { key, x: OFF, y: 0, z: OFF, vx: 0, vz: 0, heading: 0, speed: 0, turn: 0, slip: 0, aside: 0, step: 0, hold: 1, decide: this.random() * 0.1, waited: 0, through: 0, path: null, at: 0, facing: null, pace: (more.pace ?? PACE) * (0.9 + this.random() * 0.2), phoning: false, leader: null, mate: null, state: 'away', jumps: 0, jumped: false, kept: null, looked: -99, stood: 0, wait: this.random(), from: { x: OFF, z: OFF, t: 0 } }; // from: where they last got on
    this.people.push(p);
    this.steps.people = [...this.people, ...this.others];
    return p;
  }
  remove(p) { this.away(p, Infinity); this.people = this.people.filter((q) => q !== p); this.steps.people = [...this.people, ...this.others]; }
  /** Nobody steps aside for somebody who is not there. */
  away(p, wait) { Object.assign(p, { state: 'away', wait, x: OFF, z: OFF, vx: 0, vz: 0, path: null, kept: null }); }

  between([a, b]) { return a + (b - a) * this.random(); }
  one(list) { return list[Math.floor(this.random() * list.length)]; }

  /** A way that leads past the visitor, or null where nobody else has any business. */
  way(v, first) {
    if (quarterAt(v.x, v.z) === QUARTERS.rehearsal) return null;
    const { streets } = this, here = whereOn(v.x, v.z), aside = (this.random() - 0.5) * 0.5, sign = this.random() < 0.5 ? -1 : 1;
    if (here && here.t < SIDEWALK) {
      const side = this.random() < 0.7 ? here.side : -here.side, end = streets.end(here.arm), clip = (s) => Math.max(0.5, Math.min(end - 0.5, s)), from = clip(here.s - sign * this.between(first ? FIRST : COME)), to = clip(here.s + sign * 60);
      return Math.abs(to - from) < 14 ? null : streets.walk(here.arm, side, from, to, aside);
    }
    if (Math.abs(v.x) <= SQUARE.half && Math.abs(v.z) <= SQUARE.half) {
      const a = this.one(FEET), b = this.one(FEET.filter((f) => f.arm !== a.arm));
      const over = streets.square(a, b, aside);
      return [...(first ? over.slice(Math.floor(this.random() * over.length * 0.6)) : [...streets.walk(a.arm, a.side, 16, 0.5, aside), ...over]), ...streets.walk(b.arm, b.side, 0.5, 40, aside)];
    }
    const spot = (range) => { for (let i = 0; i < TRIES; i++) { const a = this.random() * Math.PI * 2, d = this.between(range), x = v.x + Math.sin(a) * d, z = v.z + Math.cos(a) * d; if (this.ground.free(x, z)) return [x, z]; } return null; };
    const p = spot(first ? FIRST : COME), q = p && spot(COME);
    return q ? streets.between(p, q) : null;
  }

  /** Puts somebody at the beginning of a way, if nobody sees it. `first`: the visitor has just arrived, so everybody may already be there. */
  come(p, v, first = false) {
    for (let i = 0; i < TRIES; i++) {
      const path = this.way(v, first);
      if (!path || path.length < 8) continue;
      const [x, z] = path[0], d = Math.hypot(x - v.x, z - v.z);
      if (d < 4 || (!first && this.seen(x, z)) || d > GONE - 4 || !this.ground.free(x, z)) continue;
      if (this.steps.people.some((q) => q !== p && q.state !== 'away' && Math.hypot(q.x - x, q.z - z) < 1.4)) continue;
      Object.assign(p, { x, z, path, at: 1, heading: Math.atan2(path[1][0] - x, path[1][1] - z), speed: p.pace, turn: 0, vx: 0, vz: 0, slip: 0, aside: 0, step: 0, facing: null, kept: null, stood: 0, state: 'walk', jumped: true, jumps: p.jumps + 1 });
      return true;
    }
    return false;
  }
  /** The visitor is somewhere else all at once. Whoever is about there anyway stays; the others are found on their way already. */
  arrive(v) { for (const p of this.people) if ((p.state === 'away' || Math.hypot(p.x - v.x, p.z - v.z) > FIRST[1] + 10) && !this.come(p, v, true)) this.away(p, 0.3); }
  /** The end of a way in full view: they walk on. */
  onward(p, v) {
    const here = whereOn(p.x, p.z), { streets } = this;
    if (here && here.t < SIDEWALK) {
      const dir = Math.cos(p.heading - Math.atan2(streets.at(here.arm, here.side, 1, here.s + 2)[0] - streets.at(here.arm, here.side, 1, here.s)[0], streets.at(here.arm, here.side, 1, here.s + 2)[1] - streets.at(here.arm, here.side, 1, here.s)[1])) >= 0 ? 1 : -1, end = streets.end(here.arm);
      const s = here.s + dir * 45, to = s > 2 && s < end - 1 ? s : here.s - dir * 45;
      p.path = streets.walk(here.arm, here.side, here.s, Math.max(1, Math.min(end - 1, to)), 0);
    } else { const q = this.way(v, true)?.at(-1); p.path = q ? streets.between([p.x, p.z], q) : null; }
    p.at = 0;
  }
  /** Something stands in the way that the lines do not know, or somebody was pushed off theirs: a few steps to a free place, and on from there. */
  around(p) {
    const end = p.path.at(-1);
    for (let i = 0; i < 3 * TRIES; i++) {
      const a = this.random() * Math.PI * 2, d = 1 + this.random() * 3, q = [p.x + Math.sin(a) * d, p.z + Math.cos(a) * d];
      if (![0.3, 0.5, 0.75, 1].every((k) => this.ground.free(p.x + (q[0] - p.x) * k, p.z + (q[1] - p.z) * k))) continue;
      Object.assign(p, { path: [[p.x, p.z], q, ...this.streets.between(q, end)], at: 1, aside: 0 });
      return;
    }
  }
  atDoor(p) { return this.doors().some((d) => Math.hypot(d.x - p.x, d.z - p.z) < DOOR); }

  /** @param v {x, z, vx, vz} the visitor  @param held key of the figure whose paper lies open, or null  @param t seconds */
  update(dt, t, v, held = null) {
    for (const p of this.people) {
      if (p.state === 'away') { p.wait -= dt; if (p.wait <= 0) { p.wait = 0.4 + this.random() * 0.8; this.come(p, v); } continue; }
      const d = Math.hypot(p.x - v.x, p.z - v.z), wanted = d < STOP + 1 && (held === p.key || (t - p.looked < LOOKED && d < STOP && p.stood < TIRED));
      if (d > GONE && !this.seen(p.x, p.z)) { this.away(p, 0.2); continue; }
      if (wanted && !p.kept && !this.atDoor(p)) { p.kept = { path: p.path, at: p.at }; p.path = null; }
      if (p.kept) {
        p.stood += dt;
        const angle = Math.atan2(v.x - p.x, v.z - p.z);
        p.facing = Math.abs(turnTo(p.heading, angle)) > 0.25 ? angle : p.facing;
        if (!wanted) { Object.assign(p, p.kept, { kept: null, facing: null, from: { x: p.x, z: p.z, t } }); }
      } else {
        p.stood = Math.max(0, p.stood - dt * 0.5);
        if (!p.path) this.onward(p, v);
        if (Math.hypot(p.x - p.from.x, p.z - p.from.z) > GOT) p.from = { x: p.x, z: p.z, t };
        else if (t - p.from.t > STUCK) { if (p.path) this.around(p); p.from = { x: p.x, z: p.z, t }; }
      }
      this.steps.move(p, dt, v);
    }
  }
}
