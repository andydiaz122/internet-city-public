// A foot meets the ground twice: first the heel, then the ball of the foot. Both are made separately, so that every
// step can combine two different ones, closer together when you run.
//
// What makes a step a step, found by trying: the ground has no pitch of its own (a few clear tones sound like a drum), so the
// thud is noise in which every band fades at its own speed; between heel and ball the sole keeps rubbing (without it, two taps);
// and above all a few hard grains crack under the sole (without them nobody hears a foot at all).
import { add, biquad, burst, edges, filter, fromDb, hill, rounded, setLoudness, silence, snaps, strike, sweptNoise, wander } from './dsp.js';

const GROUND = {
  // thud: [strongest at, dB lost per octave above it, seconds the lowest band needs to fade by 60 dB]; low: where the bass ends
  // knock: [frequency, dB, seconds]; rub: [frequency, dB]; grit: [grains, dB, seconds]; ring: the little pitch that boards do have
  stone: { thud: [230, 5.4, 0.17], low: 130, knock: [1500, 5, 0.014], rub: [1150, -9], grit: [14, -3, 0.0055], ring: [] },
  asphalt: { thud: [200, 6.4, 0.14], low: 130, knock: [980, 1, 0.012], rub: [1750, -7], grit: [27, -5, 0.004], ring: [] },
  wood: { thud: [390, 8.6, 0.22], low: 85, knock: [1650, -14, 0.01], rub: [1250, -8], grit: [21, -1, 0.0046], ring: [[184, -9, 0.13], [311, -11, 0.1], [497, -15, 0.07]] },
  leaves: { thud: [360, 4.4, 0.24], low: 110, knock: [700, -14, 0.008], rub: [1300, -4], grit: [40, -7, 0.0034], ring: [], crackle: [310, 4, 0.007] },
};
export const SURFACES = Object.keys(GROUND);

/** One contact, 'heel' or 'toe', at a loudness of -20 LUFS (the ball of the foot 4.5 dB less). */
export function footfall(rate, rng, surface, part) {
  const { thud: [strongest, dark, ring], low, knock, rub, grit, ring: modes, crackle } = GROUND[surface];
  const heel = part === 'heel', out = silence(rate, crackle ? 0.42 : 0.34), size = rng.range(0.92, 1.08);
  const centre = strongest * (heel ? 1 : 1.3), vary = () => rng.range(-2.5, 2.5);

  for (let f = 100, k = 0; f < 7000; f *= 2, k++) {
    const octaves = Math.log2(f / centre), db = octaves > 0 ? -dark * octaves : 2.8 * octaves;
    add(out, rate, burst(rate, rng, { f: f * size * rng.range(0.9, 1.1), q: 0.75, attack: heel ? 0.0032 : 0.0024, fade: ring * (0.018 / ring) ** (k / 6) * rng.range(0.8, 1.25), gain: fromDb(db + vary()) }));
  }
  if (heel) add(out, rate, burst(rate, rng, { f: knock[0] * rng.range(0.85, 1.2), q: 0.9, attack: 0.0002, fade: knock[2], gain: fromDb(knock[1] + vary()) }));
  strike(out, rate, 0.0008, modes.map(([f, db, fade]) => [f * size, fromDb(db + rng.range(-2, 2)) * (heel ? 1 : 0.7), fade]), { contact: 0.0012 });

  // The sole rubs over the ground: from the heel until the ball is down, then a little longer while the foot pushes off.
  const long = heel ? rng.range(0.12, 0.16) : rng.range(0.16, 0.28), f = rub[0] * rng.range(0.8, 1.25), level = fromDb(rub[1] + vary()), grain = wander(rng, 0.0125);
  add(out, rate, sweptNoise(rate, long, rng, (t) => [f * (0.85 + (0.4 * t) / long), 0.45, level * hill(0, heel ? 0.075 : 0.03, long, t) * Math.max(0.05, 1 + grain(t))]), 0.003);

  const [grains, db, fade] = grit, spray = heel ? 0.03 : 0.06;
  snaps(out, rate, rng, { count: Math.max(3, Math.round(grains * (heel ? 0.45 : 0.55) * rng.range(0.7, 1.4))), when: () => 0.0004 + spray * rng() * rng(), f: [1100, 6600], fade: [fade * 0.6, fade * 1.8], spread: 1.25, gain: fromDb(db) });
  if (crackle) breakLeaves(out, rate, rng, heel, crackle);

  filter(out, [biquad('high', low, 0.7, rate), biquad('low', 7400, 0.6, rate)]);
  edges(out, rate, 0.0003, 0.05);
  return setLoudness([rounded(out, rate, 12)], rate, heel ? -20 : -24.5)[0];
}

// Dry leaves break in many small snaps, thick where the foot presses, thinning out as they come to rest.
function breakLeaves(out, rate, rng, heel, [count, db, fade]) {
  const press = heel ? 0.048 : 0.066, when = () => (rng() < 0.36 ? press * Math.sqrt(rng()) * (0.35 + 0.9 * rng()) : press * 0.7 + 0.27 * rng() * rng());
  snaps(out, rate, rng, { count: Math.round(count * (heel ? 0.8 : 1.15) * rng.range(0.75, 1.3)), when, f: [1700, 6700], fade: [fade * 0.5, fade * 2.2], spread: 0.75, gain: fromDb(db) });
  snaps(out, rate, rng, { count: 8, when, f: [650, 2200], fade: [fade, fade * 4], spread: 0.9, gain: fromDb(db + 1) }); // the bigger, curled ones
}
