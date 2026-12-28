// What passers-by want: to get somewhere, to look at a window, to finish a sentence. A stage of sixty metres moves with the
// visitor: whoever has left it comes back somewhere else on it, out of sight.
import { ARMS } from '../../world/plan.js';
import { random } from '../../geometry/random.js';
import { ZEBRA, whereOn } from './streets.js';
import { turnTo } from './steps.js';

const STAGE = 60, GONE = 67; // metres
const LAST = { window: [9, 26], phone: [16, 50], chat: [35, 100] };
const READS = 3.9, BEFORE = 2.1, STOPS = 0.9; // metres from a page to the camera of somebody who reads it, metres from a window to somebody who stands before it, seconds they have stood
const FEET = Object.keys(ARMS).flatMap((arm) => [1, -1].map((side) => ({ arm, side })));

export class Minds {
  /** @param cast from cast.js @param seen (x, z) => boolean: would the visitor notice somebody appearing there */
  constructor(cast, { streets, ground, spots, seen, seed }) {
    const r = random(seed + '-minds');
    Object.assign(this, { streets, ground, spots, seen, r, meetings: [], used: new Set(), stood: 0 });
    this.people = cast.map((c, i) => ({
      i, cast: c, x: 0, y: 0, z: 0, eye: 1.7, heading: 0, speed: 0, turn: 0, vx: 0, vz: 0, slip: 0, aside: 0, step: 0, hold: 1, decide: (i % 6) / 60, waited: 0, through: 0, path: null, at: 0, facing: null,
      pace: 1.32 * c.pace * c.height, drift: r.range(-0.24, 0.24), state: 'walk', node: null, spot: null, meeting: null, left: 0, look: null, phoning: false, yaw: 0, pitch: 0, nod: false,
      leader: null, mate: null, likes: r.pick([1, -1]), beside: 0, slot: 0, glance: 0, notice: r.range(0, 6), speaks: 0, says: null, jumped: true,
    }));
    // Every fourth person has company. They set off, stop and arrive together.
    for (let i = 0; i + 1 < this.people.length; i += 5) { const a = this.people[i + 1], b = this.people[i]; a.mate = b; b.mate = a; b.leader = a; b.pace = a.pace; }
    this.leads = this.people.filter((p) => !p.leader);
  }

  /** Everybody somewhere on the stage, at once. */
  settle(visitor, anywhere) {
    for (const p of this.leads) if (!p.meeting) { this.free(p); p.x = p.z = 9999; }
    for (const p of this.leads) if (!p.meeting) this.place(p, visitor, anywhere);
  }

  free(p) { if (p.spot) p.spot.taken = false; p.spot = null; }
  crowded(x, z, p, room = 1.3) { return this.people.some((q) => q !== p && q !== p.mate && Math.abs(q.x - x) < room && Math.abs(q.z - z) < room); }

  /** Put somebody (and their company) somewhere on the stage where nobody sees them appear. */
  place(p, visitor, anywhere = false) {
    const { r, streets } = this, fits = (x, z) => { const d = Math.hypot(x - visitor.x, z - visitor.z); return d < STAGE && d > (anywhere ? 2.2 : 8) && (anywhere || !this.seen(x, z)) && !this.crowded(x, z, p); };
    this.free(p);
    const kind = r(), stop = p.mate ? (kind < 0.42 ? 'chat' : kind < 0.54 ? 'window' : null) : kind < 0.12 ? 'window' : kind < 0.24 && p.cast.phones ? 'phone' : kind < 0.38 && p.cast.sits ? 'seat' : null;
    if (stop) {
      const open = this.spots.filter((s) => s.kind === stop && !s.taken && !this.used.has(s) && (!p.mate || s.mate) && fits(s.x, s.z));
      if (open.length) return this.arrive(p, r.pick(open));
    }
    for (let k = 0; k < 40; k++) {
      if (r.chance(0.22)) {
        const a = r.pick(FEET), b = r.pick(FEET.filter((f) => f.arm !== a.arm)), way = streets.square(a, b, p.drift), i = r.int(0, way.length - 4);
        if (!fits(...way[i])) continue;
        return this.setOff(p, way.slice(i), { arm: b.arm, side: b.side, s: 0, dir: 1 });
      }
      const f = r.pick(FEET), dir = r.pick([1, -1]), s = r.range(1, streets.end(f.arm)), [x, z] = streets.at(f.arm, f.side, dir, s, p.drift);
      if (!fits(x, z)) continue;
      p.node = { ...f, s, dir };
      p.x = x; p.z = z;
      return this.setOff(p, null);
    }
    this.setAside(p);
  }

  /** Nowhere to go for the moment: far away, tried again later. */
  setAside(p) { for (const q of [p, p.mate]) if (q) Object.assign(q, { x: 9000 + q.i * 3, z: 9000, path: null, state: 'away', left: 1, jumped: true }); }

  /** Walking already, in the middle of a way. */
  setOff(p, path, node) {
    if (path) { p.path = path; p.at = 0; p.node = node; [p.x, p.z] = path[0]; p.state = 'walk'; p.left = 0; this.manner(p); } else this.next(p);
    const c = p.path[Math.min(3, p.path.length - 1)];
    p.heading = Math.atan2(c[0] - p.x, c[1] - p.z);
    const start = (q) => Object.assign(q, { speed: q.pace, turn: 0, aside: 0, slip: 0, facing: null, jumped: true, vx: Math.sin(p.heading) * q.pace, vz: Math.cos(p.heading) * q.pace });
    start(p);
    if (p.mate) { const m = p.mate, f = p.heading; Object.assign(m, { x: p.x - Math.cos(f) * 0.64 * m.likes, z: p.z + Math.sin(f) * 0.64 * m.likes, heading: f, state: 'walk', path: null, beside: m.likes, look: null }); this.ground.out(m); start(m); this.manner(m); }
  }

  manner(p) { p.phoning = !p.mate && p.cast.phones && this.r.chance(0.13); p.look = null; p.says = null; }

  /** Standing or sitting at a spot from the beginning. */
  arrive(p, spot) {
    spot.taken = true; p.spot = spot;
    const put = (q, at) => { Object.assign(q, { x: at.x, z: at.z, heading: at.heading, facing: at.heading, speed: 0, turn: 0, vx: 0, vz: 0, slip: 0, path: null, jumped: true }); };
    put(p, spot);
    if (p.mate) put(p.mate, spot.mate);
    p.node = spot.on ? { ...spot.on, dir: this.r.pick([1, -1]) } : { square: true };
    this.stay(p);
  }

  stay(p) {
    const { r } = this, { spot } = p, { kind } = spot;
    for (const q of [p, p.mate]) if (q) { q.state = kind === 'seat' ? 'sit' : 'stay'; q.look = spot.look || null; q.phoning = kind === 'phone' || (kind === 'seat' && r.chance(0.6)); q.says = null; }
    if (kind === 'chat' || p.mate) { p.says = p.mate; p.mate.says = p; p.speaks = 0; p.turns = r.chance(0.5); }
    p.left = kind === 'seat' ? Infinity : r.range(...LAST[kind]);
  }

  /** The next thing to do, from where somebody is now. */
  next(p) {
    const { r, streets } = this, n = p.node, here = [p.x, p.z];
    this.free(p); p.state = 'walk'; p.facing = null; this.manner(p);
    if (p.mate) { p.mate.state = 'walk'; p.mate.facing = null; this.manner(p.mate); }
    const go = (way, node) => { p.path = way; p.at = 0; p.node = node; };
    if (n.square) { const f = r.pick(FEET); return go(streets.between(here, streets.at(f.arm, f.side, 1, 0, p.drift)), { ...f, s: 0, dir: 1 }); }
    const end = streets.end(n.arm), from = [here], stop = r.chance(0.34) && this.spotAhead(p, n);
    if (stop) {
      const s = stop.on.s, way = streets.walk(n.arm, n.side, n.s + n.dir * 0.8, s - n.dir * 0.9, p.drift);
      stop.taken = true; p.spot = stop;
      return go([...from, ...way, [stop.x, stop.z]], { ...n, s });
    }
    if (n.dir > 0) {
      if (n.s > end - 4) return go([...from, ...streets.walk(n.arm, n.side, end - 1, Math.max(1, end - r.range(20, 50)), p.drift)], { ...n, s: Math.max(1, end - 20), dir: -1 });
      return go([...from, ...streets.walk(n.arm, n.side, n.s + 0.8, end, p.drift)], { ...n, s: end, dir: 1 });
    }
    if (n.s > ZEBRA + 2 && r.chance(0.3)) {
      const side = -n.side, dir = r.pick([1, -1]), s = ZEBRA + r.range(-0.8, 0.8);
      return go([...from, ...streets.walk(n.arm, n.side, n.s - 0.8, s + 0.7, p.drift), ...streets.cross(n.arm, n.side, s)], { ...n, side, s, dir });
    }
    const to = r.pick(FEET.filter((f) => f.arm !== n.arm));
    return go([...from, ...(n.s > 1.2 ? streets.walk(n.arm, n.side, n.s - 0.8, 0.5, p.drift) : []), ...streets.square(n, to, p.drift)], { ...to, s: 0, dir: 1 });
  }

  /** A free spot on this sidewalk, six to forty-five metres on, that one can get to from the line. */
  spotAhead(p, n) {
    const open = this.spots.filter((s) => {
      const d = s.on && s.on.arm === n.arm && s.on.side === n.side ? (s.on.s - n.s) * n.dir : 0;
      return d > 6 && d < 45 && !s.taken && !this.used.has(s) && s.kind !== 'seat' && (p.mate ? s.mate : s.kind === 'window' || (s.kind === 'phone' && p.cast.phones)) && this.reachable(s, n);
    });
    return open.length ? this.r.pick(open) : null;
  }
  reachable(s, n) { const [x, z] = this.streets.at(n.arm, n.side, n.dir, s.on.s - n.dir * 0.9); return [0.25, 0.5, 0.75].every((k) => this.ground.free(x + (s.x - x) * k, z + (s.z - z) * k, 0.24)); }

  /** A window belongs to whoever reads there: the camera has gone up to it, or the visitor has stopped before it. Who stands there goes on, who was on the
   *  way there goes elsewhere, and nobody new comes. @param {{eye:Vector3, ahead:Vector3}|null} view where the camera is and what it looks at */
  makeWay(dt, visitor, view) {
    this.stood = Math.hypot(visitor.vx, visitor.vz) < 0.2 ? this.stood + dt : 0;
    this.used.clear();
    for (const s of this.spots) if (s.kind === 'window') {
      const [x, y, z] = s.look, dx = view ? x - view.eye.x : Infinity, dz = view ? z - view.eye.z : Infinity, d = Math.hypot(dx, dz);
      if ((d < READS && dx * view.ahead.x + (y - view.eye.y) * view.ahead.y + dz * view.ahead.z > 0.8 * d) || (this.stood > STOPS && Math.hypot(x - visitor.x, z - visitor.z) < BEFORE)) this.used.add(s);
    }
    if (this.used.size) for (const p of this.leads) if (this.used.has(p.spot)) {
      if (p.state === 'walk') p.node = { ...this.nodeAt(p), dir: p.node.dir }; // from where they are, not from the window they never reached
      this.next(p);
    }
  }

  /** Once per frame and person. */
  think(p, dt, visitor) {
    if (p.state === 'away') { p.left -= dt; if (p.left < 0 && !p.leader) this.place(p, visitor); return; }
    if (!p.leader) {
      if (p.state === 'walk' && !p.path) { if (p.spot) { p.facing = p.spot.heading; this.stay(p); } else if (p.meeting) this.watch(p); else this.next(p); }
      else if (p.state === 'stay' && (p.left -= dt) < 0) this.next(p);
      // The last metres to a window for two are walked on one's own feet.
      if (p.mate && p.path && !p.mate.path && (p.spot || p.meeting) && p.at === p.path.length - 1) { const at = p.spot ? p.spot.mate : p.mate.place; if (at) { p.mate.path = [[p.mate.x, p.mate.z], [at.x, at.z]]; p.mate.at = 1; p.mate.facing = at.heading; } }
    }
    this.talk(p, dt);
    this.gaze(p, dt, visitor);
  }

  /** People who leave the stage are needed elsewhere. */
  recycle(p, visitor) { if (!p.leader && !p.meeting && p.state !== 'away' && Math.hypot(p.x - visitor.x, p.z - visitor.z) > GONE) this.place(p, visitor); }

  talk(p, dt) {
    if (p.leader || !p.says) return;
    p.speaks -= dt;
    if (p.speaks < 0) { p.speaks = this.r.range(2.6, 5.2); p.turns = this.r.chance(0.75) ? !p.turns : p.turns; const s = p.turns ? p : p.mate; if (Math.hypot(p.x - p.mate.x, p.z - p.mate.z) < 1.6 && !s.phoning) s.gesture = true; }
    p.nod = !p.turns && p.speaks % 1.9 < 0.7; p.mate.nod = p.turns && p.speaks % 1.7 < 0.6;
  }

  /** Where the eyes go: whoever one talks to, the thing one looks at, the visitor for a moment, now and then anywhere. */
  gaze(p, dt, visitor) {
    p.glance -= dt; p.notice -= dt;
    const to = (x, y, z) => { const dx = x - p.x, dz = z - p.z; p.yaw = Math.max(-1.05, Math.min(1.05, turnTo(p.heading, Math.atan2(dx, dz)))); p.pitch = Math.atan2(p.eye - y, Math.max(0.4, Math.hypot(dx, dz))); };
    const dx = visitor.x - p.x, dz = visitor.z - p.z, d = Math.hypot(dx, dz);
    if (d < 3.4 && p.notice < 0 && Math.abs(turnTo(p.heading, Math.atan2(dx, dz))) < 1.2) { if (p.notice < -1.7) p.notice = this.r.range(7, 16); else return to(visitor.x, 1.68, visitor.z); }
    const partner = p.says || (p.mate && !p.phoning && p.glance > 1.6 ? p.mate : null);
    if (p.glance < 0) { p.glance = this.r.range(1.2, 5); p.off = [this.r.range(-0.55, 0.55), this.r.range(-0.05, 0.16)]; if (p.look) p.off = [this.r.range(-0.4, 0.4), this.r.range(-0.5, 0.25)]; }
    if (partner && !(p.glance < 0.5)) return to(partner.x, partner.eye || 1.6, partner.z);
    if (p.look) { const [x, y, z] = p.look, l = Math.hypot(x - p.x, z - p.z) || 1; return to(x - ((z - p.z) / l) * p.off[0], y + p.off[1], z + ((x - p.x) / l) * p.off[0]); }
    // A glance is short; most of the time one looks where one is going.
    const short = p.glance < 0.9 && p.off ? 1 : 0;
    p.yaw = short * (p.off?.[0] || 0); p.pitch = short * (p.off?.[1] || 0) + 0.04;
  }

  // ---- gathering in front of something ----

  /** @param matrix its front looks along +z @returns {() => void} lets them go */
  gather(matrix, count, spread = 1) {
    const e = matrix.elements, l = Math.hypot(e[8], e[10]) || 1, m = { x: e[12], z: e[14], fx: e[8] / l, fz: e[10] / l, y: Math.max(1.2, Math.min(2.2, e[13])), want: count, members: [], places: [], over: false };
    // A loose half circle; the middle stays open for the visitor, and half of the sidewalk for everybody else.
    const r = random(`${m.x.toFixed(1)},${m.z.toFixed(1)}`);
    for (let k = 0; k < 90 && m.places.length < count + 3; k++) {
      const a = (r.chance(0.5) ? 1 : -1) * r.range(0.24, 1.02), d = r.range(1.75, 2.5 + 0.13 * count) * spread, x = m.x + (m.fx * Math.cos(a) + m.fz * Math.sin(a)) * d, z = m.z + (m.fz * Math.cos(a) - m.fx * Math.sin(a)) * d;
      const t = whereOn(x, z)?.t, mine = whereOn(m.x + m.fx * 0.1, m.z + m.fz * 0.1)?.t;
      if (!this.ground.free(x, z, 0.28) || (t !== undefined && (t < 5.95 || (mine < 8 ? t > 8.0 : t < 7.9))) || m.places.some((q) => Math.hypot(q.x - x, q.z - z) < 0.72)) continue;
      m.places.push({ x, z, heading: Math.atan2(m.x - x, m.z - z) + r.range(-0.12, 0.12), taken: null });
    }
    this.meetings.push(m);
    return () => { if (m.over) return; m.over = true; this.meetings = this.meetings.filter((o) => o !== m); for (const p of [...m.members]) this.leave(p); };
  }

  leave(p) {
    const m = p.meeting;
    if (!m) return;
    m.members = m.members.filter((q) => q !== p);
    if (p.place) p.place.taken = null;
    p.meeting = p.place = null; p.look = null;
    if (!p.leader) { p.node = this.nodeAt(p); p.path = null; p.state = 'walk'; }
  }
  nodeAt(p) { const on = whereOn(p.x, p.z); return on ? { arm: on.arm, side: on.side, s: Math.max(0, on.s), dir: this.r.pick([1, -1]) } : { square: true }; }

  watch(p) { for (const q of [p, p.mate]) if (q && q.meeting) { q.state = 'stay'; q.facing = q.place.heading; q.look = [q.meeting.x, q.meeting.y, q.meeting.z]; } p.left = Infinity; if (p.mate && this.r.chance(0.6)) { p.says = p.mate; p.mate.says = p; p.speaks = 1; } }

  /** Send people to a gathering near the visitor; one call looks at one meeting. */
  tend(m, visitor, anywhere) {
    const d = Math.hypot(m.x - visitor.x, m.z - visitor.z);
    if (d > GONE + 8) { for (const p of [...m.members]) this.leave(p); return; }
    const open = m.places.filter((q) => !q.taken), short = m.want - m.members.length;
    if (d > STAGE || short <= 0 || !open.length || this.people.filter((p) => p.meeting).length > this.people.length * 0.45) return;
    const unseen = anywhere || !this.seen(m.x + m.fx * 2, m.z + m.fz * 2), on = whereOn(m.x + m.fx * 2, m.z + m.fz * 2), size = (p) => (p.mate ? 2 : 1);
    const could = this.leads.filter((p) => !p.meeting && p.state !== 'sit' && size(p) <= Math.min(short, open.length));
    const join = (p) => { let first = null; for (const q of [p, p.mate]) if (q) { const at = q === p ? open.shift() : open.sort((a, b) => Math.hypot(a.x - first.x, a.z - first.z) - Math.hypot(b.x - first.x, b.z - first.z)).shift(); first ||= at; at.taken = q; q.meeting = m; q.place = at; m.members.push(q); q.phoning = false; } };
    if (unseen) {
      const p = could.sort((a, b) => Math.hypot(b.x - visitor.x, b.z - visitor.z) - Math.hypot(a.x - visitor.x, a.z - visitor.z)).find((q) => anywhere || q.state === 'away' || !this.seen(q.x, q.z));
      if (!p) return;
      this.free(p); join(p);
      for (const q of [p, p.mate]) if (q) Object.assign(q, { x: q.place.x, z: q.place.z, heading: q.place.heading, facing: q.place.heading, speed: 0, turn: 0, vx: 0, vz: 0, slip: 0, path: null, jumped: true });
      return this.watch(p);
    }
    if (!on) return;
    const near = could.filter((p) => { const w = p.state === 'walk' && whereOn(p.x, p.z); return w && w.arm === on.arm && w.side === on.side && w.t > 6 && Math.abs(w.s - on.s) < 32 && Math.abs(w.s - on.s) > 3; }).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0];
    if (!near) return;
    this.free(near); join(near);
    const s = whereOn(near.x, near.z).s, dir = Math.sign(on.s - s) || 1;
    near.path = [[near.x, near.z], ...this.streets.walk(on.arm, on.side, s + dir * 0.8, on.s - dir * 0.8, near.drift), [near.place.x, near.place.z]]; near.at = 0; near.state = 'walk';
  }
}
