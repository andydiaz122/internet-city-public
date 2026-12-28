// How a body gets from one place to another: slowly, then fast, then slowly again, and never with a jolt when it changes its mind half way.

/** 0..1 with neither speed nor push at the ends, as an arm moves that is in no hurry. */
export const rise = (t) => { const c = t <= 0 ? 0 : t >= 1 ? 1 : t; return c * c * c * (10 + c * (6 * c - 15)); };
/** Up and down again between two moments, 1 in the middle; soft at both ends. */
export const bump = (from, to, t) => { const c = (t - from) / (to - from); return c <= 0 || c >= 1 ? 0 : Math.sin(Math.PI * c) ** 2; };

/** A number that goes where it is sent, from wherever it is and however fast it is moving at that moment. */
export class Glide {
  constructor(at = 0) { Object.assign(this, { at, aim: at, speed: 0, push: 0, t: 1, seconds: 1, c: null }); }

  send(aim, seconds) {
    const T = Math.max(seconds, 1 / 60), way = aim - this.at, v = this.speed * T, a = this.push * T * T;
    this.c = [this.at, v, a / 2, 10 * way - 6 * v - 1.5 * a, -15 * way + 8 * v + 1.5 * a, 6 * way - 3 * v - 0.5 * a];
    this.aim = aim; this.seconds = T; this.t = 0;
    return this;
  }

  /** Without a way: for the first moment of somebody, or after a cut. */
  set(at) { Object.assign(this, { at, aim: at, speed: 0, push: 0, c: null }); return this; }

  update(dt) {
    if (!this.c) return this.at;
    this.t += dt;
    const u = this.t / this.seconds, T = this.seconds, [p, v, a, b, c, d] = this.c;
    if (u >= 1) { this.set(this.aim); return this.at; }
    this.at = p + u * (v + u * (a + u * (b + u * (c + u * d))));
    this.speed = (v + u * (2 * a + u * (3 * b + u * (4 * c + u * 5 * d)))) / T;
    this.push = (2 * a + u * (6 * b + u * (12 * c + u * 20 * d))) / (T * T);
    return this.at;
  }
}

/** Goes after something that may jump, without ever jumping itself: a weight on a spring that does not swing back. Exact for any length of a picture. */
export class Spring {
  constructor(at = 0) { this.at = at; this.speed = 0; }
  /** @param {number} rate 1/s: after about 4 / rate seconds it has got there */
  follow(goal, rate, dt) {
    const off = this.at - goal, push = (this.speed + rate * off) * dt, left = Math.exp(-rate * dt);
    this.speed = (this.speed - rate * push) * left; this.at = goal + (off + push) * left;
    return this.at;
  }
}
