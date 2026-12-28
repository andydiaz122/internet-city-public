// How a bicycle moves under its rider: it leans to turn, rolls on when nobody pedals, and never turns on the spot.
// The walker hands over its body (position, heading, speed, turn) while somebody rides. No drawing here.
import { angleBetween } from './angle.js';

export const CRUISE = 7, SPRINT = 9.6; // metres a second
export const BESIDE = 0.42; // how far to the left of the bicycle its owner stands before getting on
export const SECONDS = 0.85; // getting on or off
const COMING = 0.5; // seconds until a bicycle you have called is there
const G = 9.81, WHEELBASE = 1.06, FRONT = 0.55, REAR = 0.51, NOSE = 0.86;
const TIGHTEST = 1.35; // metres, radius of the smallest curve while rolling
const ASIDE = [0, 0.22, 0.45, 0.72, 1.05, 1.45, 1.9, 2.4]; // how far a rider looks to the side for a way round something
const GRIP = 6.4; // sideways acceleration a rider dares, m/s²
const READY = Math.PI - 0.7; // cranks of somebody waiting: the right pedal high and in front

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = (dt, rate) => 1 - Math.exp(-dt * rate);

/** @param {{body:object, ways:object, moveBy:(x:number,z:number)=>void}} o body: the walker */
export function createRiding({ body, ways, moveBy }) {
  let state = 'off'; // off | on (getting on) | riding | stopping | down (getting off)
  let done = null, round = 1; // round: the side on which the last obstacle was passed
  /** Everything the figure and the bicycle need to be drawn. x, y, z, heading: where the bicycle is, ridden or parked. */
  const bike = {
    x: 0, y: 0, z: 0, heading: 0, here: false,
    seat: 0, // 0 standing beside it, 1 in the saddle
    side: 0, along: 0, // where the rider stood before getting on, seen from the bicycle: to the left, forward
    coming: 0, // 1..0 while it rolls up from behind
    lean: 0, steer: 0, tilt: 0, crank: READY, rolled: 0, foot: 1, effort: 0, speed: 0,
  };

  const finish = (ok) => { if (done) { const f = done; done = null; f(ok); } };
  const settle = () => { bike.x = body.position.x; bike.y = body.position.y; bike.z = body.position.z; bike.heading = body.heading; };

  const riding = {
    bike,
    get active() { return state !== 'off'; },
    get rolling() { return state === 'riding'; },

    /** Gets on: the parked bicycle when you stand beside it, or else it rolls up from behind to your right hand side.
     *  Resolves true when you sit. */
    getOn() {
      if (state !== 'off') return Promise.resolve(state === 'riding');
      const p = body.position, sin = Math.sin(body.heading), cos = Math.cos(body.heading);
      if (riding.within(1.1)) {
        const dx = p.x - bike.x, dz = p.z - bike.z, s = Math.sin(bike.heading), c = Math.cos(bike.heading);
        Object.assign(bike, { side: dx * c - dz * s, along: dx * s + dz * c, coming: 0 });
        p.x = bike.x; p.z = bike.z; body.heading = bike.heading;
      } else {
        const x = p.x - cos * BESIDE, z = p.z + sin * BESIDE, room = ways.free(x, z); // no room beside you: it comes to stand under you
        Object.assign(bike, { side: room ? BESIDE : 0, along: 0, coming: 1, lean: 0, steer: 0 });
        if (room) { p.x = x; p.z = z; }
      }
      body.speed = body.turn = 0;
      state = 'on';
      Object.assign(bike, { here: true, seat: 0, crank: READY, foot: 1, effort: 0 });
      settle();
      return new Promise((ok) => { finish(false); done = ok; });
    },
    /** Is the parked bicycle that near to you? */
    within: (metres) => bike.here && Math.hypot(body.position.x - bike.x, body.position.z - bike.z) < metres,
    /** Where to stand to get on the parked one. */
    stand: () => ({ x: bike.x + Math.cos(bike.heading) * BESIDE, z: bike.z - Math.sin(bike.heading) * BESIDE }),

    /** Brakes, then gets off to the left. Resolves true when you stand beside it. */
    getOff() {
      if (state === 'off') return Promise.resolve(true);
      if (state !== 'down') state = 'stopping';
      return new Promise((ok) => { finish(false); done = ok; });
    },

    /** You are somewhere else at once; the bicycle stays where it was. */
    drop() { if (state === 'off') return; state = 'off'; bike.seat = bike.coming = 0; park(); finish(false); },

    /** @param {{x:number, z:number, amount:number, run:boolean}} want direction in the world */
    update(dt, want) {
      if (state === 'off') return;
      if (state === 'on' || state === 'down') {
        if (bike.coming > 0) bike.coming = Math.max(0, bike.coming - dt / COMING);
        else bike.seat = clamp(bike.seat + (state === 'on' ? dt : -dt) / SECONDS);
        still(dt);
        if (state === 'on' && bike.seat === 1) { state = 'riding'; finish(true); } else if (state === 'down' && bike.seat === 0) stepAside();
        return;
      }
      roll(dt, state === 'stopping' ? { x: 0, z: 0, amount: 0, run: false, brake: true } : want);
      if (state === 'stopping' && body.speed < 0.25) { body.speed = 0; Object.assign(bike, { side: BESIDE, along: 0 }); state = 'down'; }
    },
  };

  function stepAside() {
    const p = body.position, x = p.x + Math.cos(body.heading) * BESIDE, z = p.z - Math.sin(body.heading) * BESIDE;
    settle();
    state = 'off';
    if (ways.open(x, z)) { p.x = x; p.z = z; }
    park();
    finish(true);
  }
  function park() { Object.assign(bike, { lean: -0.075, steer: 0.32, foot: 1, effort: 0, speed: 0 }); }

  /** Standing with one foot on the ground. */
  function still(dt) {
    body.speed = body.turn = bike.speed = 0;
    bike.lean += (-0.12 * bike.seat - bike.lean) * ease(dt, 8);
    bike.steer += (0.12 - bike.steer) * ease(dt, 6);
    ground(dt);
    settle();
  }

  function roll(dt, { x, z, amount, run, brake = false }) {
    const pushing = amount > 0.05, off = pushing ? angleBetween(body.heading, wayRound(Math.atan2(x, z))) : 0;
    // Fast ahead, slower round a corner, slow for what lies behind you.
    const goal = pushing ? amount * (run ? SPRINT : CRUISE) * (1 - 0.72 * smooth(0.45, 1.9, Math.abs(off))) : 0;
    const v = body.speed, faster = goal > v;
    if (faster) body.speed = Math.min(goal, v + Math.min(3.6, 1.2 + (goal - v) * 0.9) * dt);
    else if (pushing || brake) body.speed = Math.max(goal, v - Math.min(7.5, 1.5 + (v - goal) * 3) * dt);
    else body.speed = Math.max(0, v - (0.45 + v * 0.55) * dt);

    // A rolling wheel makes a curve; somebody who hardly moves swings the bicycle round with a foot on the ground.
    const s = body.speed, most = Math.max(Math.min(s / TIGHTEST, GRIP / Math.max(s, 0.1)), pushing ? 1.7 * clamp(1 - s / 1.6) : 0);
    body.turn += (clamp(off * 2.8, -most, most) - body.turn) * ease(dt, 7);
    body.heading += body.turn * dt;

    const was = { x: body.position.x, z: body.position.z }, sin = Math.sin(body.heading), cos = Math.cos(body.heading);
    moveBy(sin * s * dt, cos * s * dt);
    nose(dt, sin, cos);
    if (dt > 0) body.speed = Math.max(0, Math.min(s, ((body.position.x - was.x) * sin + (body.position.z - was.z) * cos) / dt + 0.5)); // against a wall nobody gets faster
    ground(dt);
    settle();

    // What can be seen of it.
    bike.speed = body.speed;
    bike.rolled += body.speed * dt;
    const waiting = pushing ? 0 : 1 - smooth(0.25, 1.3, body.speed);
    bike.foot += (waiting - bike.foot) * ease(dt, waiting > bike.foot ? 7 : 9);
    bike.lean += (-Math.atan((body.speed * body.turn) / G) - 0.12 * bike.foot - bike.lean) * ease(dt, 9);
    bike.steer += (clamp(Math.atan((WHEELBASE * body.turn) / Math.max(body.speed, 0.9)), -0.6, 0.6) - bike.steer) * ease(dt, 12);
    const pedalling = pushing && (faster || goal > v - 0.4);
    bike.effort += ((pedalling ? clamp((goal - v) / 3 + (run ? 0.55 : 0.15)) : 0) - bike.effort) * ease(dt, 3);
    if (pedalling) bike.crank += ((2 * Math.PI * Math.max(body.speed, 0.7)) / (3.4 + 0.42 * body.speed)) * dt; // a higher gear the faster it goes
    else { const rest = bike.foot > 0.5 ? READY : 0, step = bike.foot > 0.5 ? 2 * Math.PI : Math.PI, to = rest + Math.round((bike.crank - rest) / step) * step; bike.crank += (to - bike.crank) * ease(dt, 5); }
  }

  /** The heading closest to the wanted one that leads past whatever stands in the way. */
  function wayRound(wish) {
    const p = body.position, far = 1.3 + body.speed * 0.42;
    for (const a of ASIDE) for (const side of a ? [round, -round] : [1]) {
      const h = wish + a * side;
      if (!ways.clear(p, { x: p.x + Math.sin(h) * far, z: p.z + Math.cos(h) * far })) continue;
      if (a) round = side;
      return h;
    }
    return wish;
  }

  /** The front wheel meets walls, vans and lamp posts first: it is turned along them. */
  function nose(dt, sin, cos) {
    const p = body.position, tip = { x: p.x + sin * NOSE, z: p.z + cos * NOSE }, q = ways.pushOut({ ...tip });
    const dx = q.x - tip.x, dz = q.z - tip.z;
    if (dx || dz) { p.x += dx * 0.6; p.z += dz * 0.6; body.heading += angleBetween(body.heading, Math.atan2(q.x - p.x, q.z - p.z)) * ease(dt, 14); }
    if (ways.open(q.x, q.z)) return;
    for (const a of [0.12, -0.12, 0.3, -0.3, 0.55, -0.55, 0.85, -0.85, 1.2, -1.2, 1.6, -1.6]) {
      if (!ways.open(p.x + Math.sin(body.heading + a) * NOSE, p.z + Math.cos(body.heading + a) * NOSE)) continue;
      body.heading += a * ease(dt, 10);
      body.speed *= 1 - Math.min(0.9, Math.abs(a) * 3 * dt);
      p.x -= sin * body.speed * dt * Math.min(1, Math.abs(a)); p.z -= cos * body.speed * dt * Math.min(1, Math.abs(a));
      return;
    }
    p.x -= sin * body.speed * dt; p.z -= cos * body.speed * dt;
    body.speed = 0;
  }

  /** Both wheels stand on the ground, on the kerb too. */
  function ground(dt) {
    const p = body.position, sin = Math.sin(body.heading), cos = Math.cos(body.heading);
    const front = ways.height(p.x + sin * FRONT, p.z + cos * FRONT), rear = ways.height(p.x - sin * REAR, p.z - cos * REAR);
    p.y += ((front * REAR + rear * FRONT) / WHEELBASE - p.y) * ease(dt, 18);
    bike.tilt += (Math.atan((front - rear) / WHEELBASE) - bike.tilt) * ease(dt, 18);
  }
  return riding;
}
