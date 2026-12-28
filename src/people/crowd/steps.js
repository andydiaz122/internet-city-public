// How people move among each other: along their way, round whoever is in it, side by side with their company, through nothing.
const ease = (dt, rate) => 1 - Math.exp(-dt * rate);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

const AHEAD = 1.35; // metres: where on their way people look
const ROOM = 0.68; // two people pass each other with that much between their middles
const HORIZON = 2.8; // seconds
const SHOULDER = 0.64; // a couple walks this far apart
const WAYS = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7]; // metres to the right

export class Steps {
  /** @param people the persons of minds.js @param {import('./ground.js').Ground} ground */
  constructor(people, ground) { Object.assign(this, { people, ground, near: [], guests: [] }); }

  /** @param visitor {x, z, vx, vz} */
  move(p, dt, visitor) {
    if (p.state === 'sit') { p.speed = p.turn = p.vx = p.vz = 0; return; }
    if (p.path) this.follow(p, dt, visitor);
    else if (p.leader && p.leader.path) this.accompany(p, dt, visitor);
    else this.stand(p, dt);
    this.makeRoom(p, dt, visitor);
    p.heading += p.turn * dt;
    const fx = Math.sin(p.heading), fz = Math.cos(p.heading), x = p.x, z = p.z;
    p.x += fx * p.speed * dt + p.slip * -fz * dt; p.z += fz * p.speed * dt + p.slip * fx * dt;
    if (p.speed > 0.02 || p.slip) this.ground.out(p);
    p.vx = (p.x - x) / dt; p.vz = (p.z - z) / dt;
  }

  /** Turn and walk towards a direction. `wish` metres per second */
  steer(p, dt, dx, dz, wish) {
    const angle = turnTo(p.heading, Math.atan2(dx, dz)), slow = p.speed < 0.35, sharp = Math.max(0, Math.cos(angle));
    p.turn += (clamp(angle * 4.2, slow ? -3.4 : -2.1, slow ? 3.4 : 2.1) - p.turn) * ease(dt, 9);
    const want = wish * (0.12 + 0.88 * sharp * sharp), change = clamp(want - p.speed, -2.6 * dt, 1.5 * dt);
    p.speed = Math.max(0, p.speed + change);
  }

  follow(p, dt, visitor) {
    const { path } = p, last = path.length - 1;
    while (p.at < last && Math.hypot(path[p.at][0] - p.x, path[p.at][1] - p.z) < AHEAD) p.at++;
    const c = path[p.at], left = Math.hypot(c[0] - p.x, c[1] - p.z), final = p.at === last, l = left || 1, wish = this.avoid(p, dt, visitor, (c[0] - p.x) / l, (c[1] - p.z) / l, p.pace * (p.phoning ? 0.8 : 1));
    if (final && (left < 0.07 || (left < 0.3 && p.speed < 0.12))) { p.path = null; p.aside = 0; return this.stand(p, dt); }
    // Near the end nobody steps aside any more: they want to stand exactly there.
    const k = final ? clamp(left / AHEAD, 0, 1) : 1, rx = -(c[1] - p.z) / l, rz = (c[0] - p.x) / l;
    this.steer(p, dt, c[0] - p.x + rx * p.aside * k, c[1] - p.z + rz * p.aside * k, final ? Math.min(wish, Math.sqrt(1.8 * left) + 0.05) : wish);
  }

  /** Keep beside the one you are walking with, or behind where there is no room for two. */
  accompany(p, dt, visitor) {
    const q = p.leader, fx = Math.sin(q.heading), fz = Math.cos(q.heading), dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || 1, ahead = dx * fx + dz * fz, across = dz * fx - dx * fz;
    p.slot -= dt;
    if (p.slot < 0) {
      // Whoever is on the left stays on the left, unless there is a tree.
      const fits = (s) => [0.2, 1.2].every((k) => this.ground.free(q.x + fx * k - fz * SHOULDER * s, q.z + fz * k + fx * SHOULDER * s, 0.24)), here = Math.abs(across) > 0.15 ? Math.sign(across) : p.beside || p.likes;
      p.slot = 0.5; p.beside = fits(here) ? here : ahead < 0.3 && fits(-here) && Math.abs(across) < 0.3 ? -here : 0;
    }
    const close = Math.max(0, 0.52 - d) * 2.4, along = clamp(Math.hypot(q.vx, q.vz) + ((p.beside ? 0 : -0.95) - ahead) * 1.3 + (close * ahead) / d, 0, q.pace * 1.4);
    const over = clamp((p.beside * SHOULDER - across) * 1.3 + (close * across) / d, -0.6, 0.6), vx = fx * along - fz * over, vz = fz * along + fx * over, l = Math.hypot(vx, vz) || 1;
    if (l < 0.22) { p.facing = q.heading; return this.stand(p, dt); }
    const free = this.avoid(p, dt, visitor, vx / l, vz / l, l);
    this.steer(p, dt, (vx - (vz * p.aside) / AHEAD) / l, (vz + (vx * p.aside) / AHEAD) / l, free);
  }

  stand(p, dt) {
    p.speed = Math.max(0, p.speed - 2.6 * dt);
    const angle = p.facing === null ? 0 : turnTo(p.heading, p.facing);
    p.turn += ((Math.abs(angle) < 0.02 ? 0 : clamp(angle * 3.2, -2.4, 2.4)) - p.turn) * ease(dt, 8);
  }

  /** A shuffle to the side when somebody has come too close, above all the visitor. */
  makeRoom(p, dt, visitor) {
    let want = 0;
    const from = (q, r) => { const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz); if (d < r) want += (r - d) * 3 * (dz * Math.sin(p.heading) - dx * Math.cos(p.heading) < 0 ? -1 : 1); };
    from(visitor, 0.6);
    for (const all of [this.people, this.guests]) for (const q of all) if (q !== p && Math.abs(q.x - p.x) < 0.5 && Math.abs(q.z - p.z) < 0.5) from(q, 0.48);
    p.slip += (clamp(want, -0.8, 0.8) - p.slip) * ease(dt, 7);
    if (Math.abs(p.slip) < 0.004) p.slip = 0;
  }

  /** How far to step aside (p.aside, metres to the right of the way) and how much speed is left. (tx, tz): the way ahead, a unit vector */
  avoid(p, dt, visitor, tx, tz, wish) {
    p.decide -= dt;
    if (p.decide <= 0) { p.decide = 0.1; this.choose(p, visitor, tx, tz, Math.max(wish, 0.5)); }
    p.waited = p.speed < 0.15 ? p.waited + dt : 0;
    if (p.waited > 2.2) { p.through = 1.6; p.waited = 0; } // nobody gives way: squeeze past
    p.through -= dt;
    p.aside += (p.step - p.aside) * ease(dt, p.step ? 5 : 1.6);
    return wish * p.hold;
  }

  /** Compare a few ways past the people ahead by their closest approach in the next seconds, and take the cheapest. */
  choose(p, visitor, tx, tz, speed) {
    const { near } = this;
    near.length = 0; p.step = 0; p.hold = 1;
    if (p.through > 0) return;
    const look = (q) => { const dx = q.x - p.x, dz = q.z - p.z; if (dx * dx + dz * dz < 22 && dx * tx + dz * tz > -0.3) near.push(q); };
    for (const all of [this.people, this.guests]) for (const q of all) if (q !== p && q !== p.leader && q !== p.mate) look(q);
    look(visitor);
    if (!near.length) return;
    let best = Infinity;
    for (const a of WAYS) {
      const l = Math.hypot(AHEAD, a), dx = (tx * AHEAD - tz * a) / l, dz = (tz * AHEAD + tx * a) / l;
      let cost = Math.abs(a) * 0.2 + Math.abs(a - p.aside) * 0.14 - a * 0.02, first = HORIZON; // when in doubt, to the right
      for (const q of near) {
        const ex = q.x - p.x, ez = q.z - p.z, wx = dx * speed - q.vx, wz = dz * speed - q.vz, ww = wx * wx + wz * wz, soon = ww > 1e-4 ? (ex * wx + ez * wz) / ww : 0, t = clamp(soon, 0.6, HORIZON);
        const miss = Math.hypot(ex - wx * t, ez - wz * t), room = q === visitor ? ROOM + 0.14 : ROOM;
        if (miss >= room) continue;
        cost += (1 - miss / room) * (0.5 + 2.8 * (1 - t / HORIZON));
        if (soon > 0 && miss < 0.5) first = Math.min(first, soon);
      }
      for (const d of [0.45, 0.95, 1.5]) if (!this.ground.free(p.x + dx * d, p.z + dz * d, 0.24)) { cost += 6 - 2 * d; break; }
      if (cost < best) { best = cost; p.step = a; p.hold = clamp((first - 0.28) / 0.9, 0, 1); }
    }
  }
}
