// Doors and stones: heavy things that touch each other. Thuds are noise in bands that fade at their own speed; only metal rings.
import { add, biquad, burst, edges, filter, fromDb, hill, mix, rounded, silence, snaps, strike, sweptNoise, wander } from './dsp.js';

const thud = (out, rate, rng, at, bands, gain = 1) => { for (const [f, db, fade, attack = 0.002] of bands) add(out, rate, burst(rate, rng, { f: f * rng.range(0.92, 1.08), q: 0.8, attack, fade: fade * rng.range(0.85, 1.2), gain: gain * fromDb(db) }), at); };

/** The bolt of a lock: two small clicks of metal in wood. */
export function latch(rate, rng, { firm = 1 } = {}) {
  const out = silence(rate, 0.32), f = rng.range(1750, 2150), gap = rng.range(0.042, 0.062);
  const bolt = [[f, 0.5, 0.03], [f * 1.63, 0.42, 0.024], [f * 2.37, 0.3, 0.017], [f * 3.1, 0.16, 0.011]];
  for (const [at, gain] of [[0.002, 0.55], [0.002 + gap, firm]]) {
    strike(out, rate, at, bolt.map(([g, a, fade]) => [g * rng.range(0.97, 1.03), a * rng.range(0.7, 1.2), fade]), { gain: gain * 0.5, contact: 0.00008 });
    thud(out, rate, rng, at, [[260, 3, 0.05], [520, 0, 0.035], [1150, -3, 0.02], [2600, -7, 0.01, 0.0005]], gain);
  }
  return edges(rounded(out, rate, 11), rate, 0.0004, 0.05); // the very first contact would be a crack; in the hand it is a click
}

/** A shop door falls into its frame, softly: a dull weight, and a second time when it has bounced; the pane trembles in its putty. */
export function doorShuts(rate, rng) {
  const out = silence(rate, 0.95), deep = 77 * rng.range(0.95, 1.06);
  for (const [at, gain] of [[0.004, 1], [0.004 + rng.range(0.095, 0.12), 0.28]]) thud(out, rate, rng, at, Array.from({ length: 7 }, (_, o) => [deep * 2 ** o, -9.6 * o + rng.range(-1.5, 1.5), 0.5 * 0.5 ** o, 0.012]), gain);
  snaps(out, rate, rng, { count: 18, when: () => 0.006 + 0.09 * rng() * rng(), f: [1400, 3600], fade: [0.006, 0.02], spread: 0.7, gain: 0.046 });
  return edges(filter(out, [biquad('high', 50, 0.7, rate), biquad('low', 6500, 0.6, rate)]), rate, 0.001, 0.12);
}

/** Air that a moving door pushes through the gap. */
export const doorAir = (rate, rng, seconds = 0.6) => edges(sweptNoise(rate, seconds, rng, (t) => { const k = t / seconds; return [mix(260, 620, k * k), 0.6, 0.5 * hill(0, 0.78, 1, k)]; }), rate, 0.02, 0.05);

/** A locked door, gently: the handle goes down, the door gives a few millimetres, twice, its bolt knocking in the plate, and the handle
 *  comes back. */
export function lockedDoor(rate, rng) {
  const out = silence(rate, 1.35), deep = 82 * rng.range(0.95, 1.08);
  add(out, rate, latch(rate, rng, { firm: 0.6 }), 0.01, 0.2);
  let t = 0.24;
  for (const gain of [1, 0.65]) {
    thud(out, rate, rng, t, Array.from({ length: 7 }, (_, o) => [deep * 2 ** o, -3.4 * o + rng.range(-1.5, 1.5), 0.4 * 0.45 ** o, 0.0015]), gain);
    add(out, rate, latch(rate, rng, { firm: 0.8 }), t + 0.02, 0.18 * gain);
    t += rng.range(0.225, 0.275);
  }
  add(out, rate, latch(rate, rng, { firm: 0.35 }), t + 0.13, 0.13);
  return edges(filter(out, [biquad('high', 55, 0.7, rate), biquad('low', 5600, 0.6, rate)]), rate, 0.001, 0.12);
}

/** One block of stone comes to rest on another. `size` 0 (a brick) to 1 (a step of a staircase). It must be dull: every octave up is a
 *  third as loud and gone sooner, and it lands within a hundredth of a second, not at once. Harder, and it is a shot or a hammer. */
export function stone(rate, rng, size) {
  const deep = mix(230, 92, size) * rng.range(0.92, 1.08), long = mix(0.18, 0.37, size), slide = mix(0.06, 0.2, size) * rng.range(0.8, 1.25), out = silence(rate, slide + long * 1.6 + 0.35);
  const slip = wander(rng, 1 / 110), f = mix(1300, 760, size) * rng.range(0.85, 1.15), grind = slide + 0.025;
  add(out, rate, sweptNoise(rate, grind, rng, (t) => { const s = slip(t); return [f * (1 + 0.25 * s), 0.6, 1.4 * hill(0, 0.6, 1, t / grind) * Math.max(0.02, 1 + s)]; }));
  thud(out, rate, rng, slide, Array.from({ length: 6 }, (_, o) => [deep * 2 ** o, -10.8 * o + rng.range(-1.5, 1.5), long * 0.8 ** o, 0.012 / (1 + o * 0.5)]).filter(([g]) => g < 6000));
  snaps(out, rate, rng, { count: Math.round(mix(3, 11, size)), when: () => slide + 0.004 + 0.37 * rng() * rng(), f: [1300, 5200], fade: [0.003, 0.012], spread: 1.05, gain: 0.03 });
  return edges(filter(out, [biquad('high', 48, 0.7, rate), biquad('low', 6000, 0.6, rate)]), rate, 0.004, 0.06);
}
