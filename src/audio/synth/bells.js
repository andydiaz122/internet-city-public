// Three bells: the church far away, a bicycle far down the street, and the small one on a spring over a shop door.
import { add, biquad, burst, edges, filter, goingFar, silence, strike } from './dsp.js';

// A church bell is tuned to these partials: hum, prime, minor third, fifth, octave and what lies above.
// [ratio to the prime, strength, seconds to fade by 60 dB]
const CHURCH = [[0.5, 0.55, 15], [1, 0.8, 9.5], [1.2, 0.95, 7.5], [1.5, 0.35, 4], [2, 1, 5.2], [2.52, 0.3, 2.4], [2.66, 0.25, 2.2], [3.01, 0.4, 2.4], [4.17, 0.26, 1.5], [5.43, 0.14, 0.9], [6.8, 0.1, 0.6]];

/** One stroke of the hour from a tower many streets away: the clang of the clapper is still there, the rest is tone and roofs. */
export function* churchBell(rate, rng, { prime = 466, seconds = 9, dull = 2900 } = {}) {
  const out = silence(rate, seconds), modes = [];
  for (const [ratio, strength, fade] of CHURCH) {
    // No bell is perfectly round, so every partial is two that beat slowly against each other.
    const f = prime * ratio * rng.range(0.998, 1.002), beat = rng.range(0.4, 2.1), loud = strength * ratio ** 0.6;
    modes.push([f - beat / 2, loud * 0.6, fade], [f + beat / 2, loud * 0.4, fade * 0.92]);
  }
  for (let i = 0; i < modes.length; i += 6) { strike(out, rate, 0, modes.slice(i, i + 6), { contact: 0.0001 }); yield; }
  add(out, rate, burst(rate, rng, { f: prime * 5, q: 0.6, attack: 0.0012, fade: 0.05, gain: 1.8 }));
  filter(out, [biquad('low', dull, 0.6, rate), biquad('high', 120, 0.6, rate)]);
  // The strike arrives before its echoes and has to stand out from them; smeared, the tones of a bell are nearer to a horn's.
  return [edges(yield* goingFar(out, rate, rng, { fade: 2.7, dull, dry: 1 }), rate, 0.002, 1.4)];
}

/** A bicycle bell: the thumb pushes the lever twice, and each time a little hammer dances against the dome. */
export function* bicycleBell(rate, rng) {
  const out = silence(rate, 4), f = rng.range(2520, 2900), long = rng.range(1.4, 2);
  const dome = [[f, 1, long], [f * 1.006, 0.6, long * 0.93], [f * 1.85, 0.85, long * 0.6], [f * 1.861, 0.47, long * 0.57], [f * 4.7, 0.12, long * 0.33]];
  let t = 0.01;
  for (const strikes of [rng.int(9, 12), rng.int(7, 11)]) {
    for (let i = 0; i < strikes; i++) {
      strike(out, rate, t, dome.map(([g, a, fade]) => [g, a * rng.range(0.75, 1.15), fade]), { gain: (i % 2 ? 0.8 : 1) * (1 - (0.35 * i) / strikes), contact: 0.00004 });
      t += 0.0795 * rng.range(0.92, 1.08);
      if (i % 4 === 3) yield;
    }
    t += rng.range(0.3, 0.48);
  }
  filter(out, [biquad('low', 7000, 0.6, rate)]);
  return [edges(yield* goingFar(out, rate, rng, { fade: 0.9, dull: 5000, dry: 0.6 }), rate, 0.001, 0.4)];
}

/** The bell over a shop door: small, of brass, on a spring, so it keeps nodding and its clapper strikes less and less evenly. Its overtones
 *  are nearly as strong as its lowest tone and it dies away soon; one long tone struck evenly is a smoke detector. */
export function* shopBell(rate, rng, { nods = 8 } = {}) {
  const out = silence(rate, 2.3), f = 2190 * rng.range(0.97, 1.04), long = rng.range(0.55, 0.7);
  const body = [[f, 1, long], [f * 1.0036, 0.7, long * 0.92], [f * 2.89, 0.92, long * 0.55], [f * 2.897, 0.55, long * 0.52], [f * 3.45, 0.13, long * 0.28], [f * 5.07, 0.065, long * 0.15]];
  for (let i = 0, t = 0.004; i < nods && t < 1.9; i++) {
    const loud = Math.exp(-i * 0.3) * rng.range(0.6, 1.1);
    strike(out, rate, t, body.map(([g, a, fade]) => [g * rng.range(0.998, 1.002), a * rng.range(0.6, 1.25), fade]), { gain: loud, contact: 0.00004 });
    add(out, rate, burst(rate, rng, { f: 3600, q: 0.6, attack: 0.0002, fade: 0.012, gain: 0.22 * loud }), t);
    if (rng.chance(0.85)) strike(out, rate, t + rng.range(0.018, 0.04), body, { gain: loud * 0.45, contact: 0.00006 }); // the clapper bounces
    t += 0.23 * rng.range(0.58, 1.38) * (1 + 0.03 * i);
    if (i % 3 === 2) yield;
  }
  return [edges(filter(out, [biquad('low', 8000, 0.6, rate)]), rate, 0.0004, 0.25)];
}
