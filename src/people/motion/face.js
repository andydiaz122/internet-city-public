// Blinking, the small jumps of the eyes and a mouth that follows the voice: the difference between a visitor and a shop dummy.
import { random } from '../../geometry/random.js';
import { Glide, rise } from './glide.js';

const FADES = { after: 2.4, seconds: 3.2, leaves: 0.42 }; // a smile that nobody renews sinks to this part of itself: one that stays is a mask

export class Face {
  constructor(seed = 'face') {
    const own = random(`${seed}/shown`); // apart from the other, so that a face which never shows anything blinks as it always has
    this.shown = { smile: new Glide(), brows: new Glide(), age: 0, wave: own.range(0, 9), skew: own.range(0.05, 0.13) * (own.chance(0.5) ? 1 : -1) }; this.smile = this.brows = 0; this.r = random(seed); this.wait = this.r.range(0.5, 3); this.blink = 0; this.t = -1; this.x = this.y = 0; this.tx = this.ty = 0; this.stay = 0.4; this.voice = this.mouth = 0; }

  /** What a face says without a word. @param {{smile?:number, brows?:number}} o 0..1 each; what is left out stays as it is */
  show({ smile, brows } = {}) {
    const { shown } = this, go = (glide, v, quick, slow) => { if (Number.isFinite(v)) { const to = Math.max(-0.35, Math.min(1, v)); glide.send(to, to > glide.at ? quick : slow); shown.age = 0; } };
    go(shown.smile, smile, 0.42, 0.95); go(shown.brows, brows, 0.24, 0.6);
  }

  /** The lids fall when the eyes go far. */
  close() { if (this.t < 0) { this.t = 0; this.wait = Math.max(this.wait, 1.6); } }

  /** @returns this, with blink 0..1, x, y: where the eyes look, in eyeball radii, and mouth 0..1: how far it is open for the present `voice` */
  update(dt) {
    this.wait -= dt;
    if (this.wait < 0) { this.t = 0; this.wait = this.r.chance(0.15) ? 0.28 : this.r.range(2.2, 6); }
    if (this.t >= 0) { this.t += dt; this.blink = this.t < 0.07 ? this.t / 0.07 : Math.max(0, 1 - (this.t - 0.09) / 0.13); this.blink = Math.min(1, this.blink); if (this.t > 0.22) { this.t = -1; this.blink = 0; } }
    this.stay -= dt;
    if (this.stay < 0) { this.stay = this.r.range(0.5, 2.6); const near = this.r.chance(0.6) ? 0.035 : 0.13; this.tx = this.r.range(-1, 1) * near; this.ty = this.r.range(-0.6, 0.6) * near; }
    const k = 1 - Math.exp(-dt * 40);
    this.x += (this.tx - this.x) * k; this.y += (this.ty - this.y) * k;
    // A jaw is heavy: it opens within a twentieth of a second and falls shut more slowly than a voice breaks off.
    this.mouth += (this.voice - this.mouth) * (1 - Math.exp(-dt * (this.voice > this.mouth ? 20 : 11)));
    if (!this.voice && this.mouth < 0.004) this.mouth = 0;
    const { shown } = this, left = 1 - (1 - FADES.leaves) * rise(((shown.age += dt) - FADES.after) / FADES.seconds), alive = 1 + 0.07 * Math.sin(shown.age * 1.7 + shown.wave) + 0.04 * Math.sin(shown.age * 4.1 + shown.wave);
    this.smile = shown.smile.update(dt) * left * alive; this.brows = shown.brows.update(dt) * left * left;
    return this;
  }
}
