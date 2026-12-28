// A memory of how you used to get here. These are the real tones of a modem handshake (ITU-T V.25 and V.21), all one octave lower,
// slow enough to be a tune: V.21's two pairs, 980 and 1180 Hz, 1650 and 1850 Hz, are a small third and a whole tone.
import { TAU, add, biquad, edges, filter, fromDb, goingFar, hill, silence, sweptNoise } from './dsp.js';

const HALF = 0.5;

/** About `seconds` long, tail included. */
export function* handshake(rate, rng, seconds = 5) {
  const out = silence(rate, seconds), warm = [1, 0.12, 0.05];
  const tone = (at, long, f, gain, { soft = 0.09, flipped = 0 } = {}) => {
    const start = Math.round(at * rate), n = Math.round(long * rate);
    for (let i = 0; i < n && start + i < out.length; i++) {
      const t = i / rate, e = Math.min(1, t / soft) * Math.min(1, (long - t) / soft), w = TAU * f * HALF * t;
      // V.25: the answering tone turns its phase round every 450 ms, which sounds like a slow breath
      const turned = flipped ? Math.cos(Math.PI * Math.min(1, Math.max(0, ((t % flipped) - flipped + 0.05) / 0.05))) * (Math.floor(t / flipped) % 2 ? -1 : 1) : 1;
      out[start + i] += gain * e * e * (3 - 2 * e) * turned * (warm[0] * Math.sin(w) + warm[1] * Math.sin(2 * w) + warm[2] * Math.sin(3 * w));
    }
  };
  const scale = (seconds - 1.2) / 3.8;
  tone(0.05 * scale, 1.25 * scale, 2100, 0.5, { flipped: 0.45 * scale });
  yield;
  // the caller offers its two notes, the other side answers with its own
  let t = 1.2 * scale;
  for (const [f, long] of [[1180, 0.24], [980, 0.3], [1180, 0.16], [980, 0.42]]) { tone(t, (long + 0.12) * scale, f, 0.55, { soft: 0.05 }); t += long * scale; }
  for (const [f, long] of [[1650, 0.2], [1850, 0.16], [1650, 0.36], [1850, 0.5]]) { tone(t, (long + 0.14) * scale, f, 0.36, { soft: 0.05 }); t += long * scale; }
  yield;
  tone(2.45 * scale, 1.3 * scale, 1200, 0.32, { soft: 0.3 });
  // then both talk at once, and it is only a breath of noise
  const long = 1.5 * scale;
  add(out, rate, sweptNoise(rate, long, rng, (s) => [850, 0.7, fromDb(-13) * hill(0, 0.45, 1, s / long)]), 2.5 * scale);
  filter(out, [biquad('low', 1500, 0.6, rate), biquad('high', 200, 0.6, rate)]);
  yield;
  return [edges(yield* goingFar(out, rate, rng, { fade: 1.7, dull: 1600, dry: 0.3 }), rate, 0.05, 0.6)];
}
