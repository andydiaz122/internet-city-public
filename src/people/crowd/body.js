// Pose in local metres. The same clock drives the footsteps, swinging arms and hanging boards.
const TAU = Math.PI * 2;
const STRIDE = 1.24; // ground covered between two contacts by the same foot
const smooth = (x) => x * x * (3 - 2 * x);
const mix = (a, b, t) => a + (b - a) * t;

// At rest, every few seconds one foot moves a little forward or back. Lift it before moving it.
function rest(foot, t) {
  const step = Math.floor(t), u = Math.min(1, (t - step) * 5);
  const sign = step % 2 ? 1 : -1;
  foot.y = u === 1 ? 0 : 0.027 * Math.sin(Math.PI * u);
  foot.z = sign * 0.047 * (1 - 2 * smooth(Math.max(0, Math.min(1, (u - 0.2) / 0.6))));
}

export class Body {
  constructor(person, phase) {
    this.person = person;
    this.phase = phase;
    this.time = phase * 9;
    this.talk = 0;
    this.phone = this.moving = this.yaw = this.pitch = 0;
    this.feet = [{ x: -0.096 }, { x: 0.096 }];
  }

  update(dt, at, { sit = null, phone = 0, yaw = 0, pitch = 0, nod = false } = {}) {
    this.time += dt;
    const { person, time } = this, speed = sit === null ? at.speed : 0;
    const ease = at.jumped ? 1 : 1 - Math.exp(-10 * dt);
    this.seated = sit !== null;
    this.phone = mix(this.phone, person.bag ? 0 : phone, ease);
    this.yaw = mix(this.yaw, yaw * (1 - this.phone), ease);
    this.pitch = mix(this.pitch, mix(pitch, 0.45, this.phone) + (nod ? 0.09 * Math.sin(time * 7) : 0), ease);
    this.talk = at.gesture ? 1 : Math.max(0, this.talk - dt);
    this.phase = (this.phase + dt * speed / (STRIDE * person.width)) % 1;
    const pace = Math.min(1, speed / 0.95);
    this.moving = Math.abs(this.moving - pace) < 0.0001 ? pace : mix(this.moving, pace, ease);
    const beat = this.phase * TAU, shift = time / 7;
    this.sway = this.seated ? 0 : mix(-0.038 * Math.cos((shift - 0.1) * TAU), -0.021 * Math.sin(beat), this.moving);
    this.hips = this.seated ? sit / person.height + 0.085 : 0.89 - 0.032 * this.moving * Math.cos(beat) ** 2;
    for (let i = 0; i < 2; i++) {
      const foot = this.feet[i];
      if (this.seated) { foot.y = 0; foot.z = i ? 0.43 : 0.39; continue; }
      rest(foot, shift + 0.5 * i);
      // During contact the sole moves backwards at exactly the speed of travel.
      const cycle = (this.phase + i * 0.5) % 1, up = Math.max(0, 2 * cycle - 1);
      foot.y = mix(foot.y, 0.095 * Math.sin(up * Math.PI), this.moving);
      foot.z = mix(foot.z, STRIDE * (0.25 - cycle + smooth(up)), this.moving);
    }
  }
}
