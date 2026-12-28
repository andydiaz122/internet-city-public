// What a place answers when something strikes in it. House fronts are not mirrors: windows, sills and cornices smear every
// reflection over some milliseconds, and each one comes back duller. After the first few there is only a faint tail.
import { biquad, filter, fromDb, silence } from './dsp.js';

// walls: [milliseconds, dB, side], side -1 left .. 1 right. In a street 20 m wide the near front answers after a few steps' width,
// the far one after 50 to 60 ms, and then they play on between themselves. The square is wide: late and weak.
export const SPACES = {
  street: { seconds: 0.45, walls: [[8, -15, 1], [23, -13, -1], [37, -14, 0.5], [55, -15, -0.6], [71, -18, 0.9], [97, -20, -0.9], [121, -23, 0.4]], smear: 0.007, tail: { from: 0.018, db: -36, fade: 0.7 }, dull: 3600 },
  square: { seconds: 0.6, walls: [[62, -24, -0.7], [94, -22, 0.8], [118, -23, -0.4], [151, -26, 0.5], [204, -29, -0.8]], smear: 0.012, tail: { from: 0.05, db: -44, fade: 1.1 }, dull: 2700 },
};

/** The two channels of an impulse response: what comes back after one single clap of strength 1. */
export function answer(rate, rng, { seconds, walls, smear, tail, dull }) {
  return [-1, 1].map((ear) => {
    const out = silence(rate, seconds);
    for (const [ms, db, side] of walls) {
      const start = Math.round((rate * ms * rng.range(0.98, 1.02)) / 1000), n = Math.round(smear * 4 * rate);
      const gain = fromDb(db) * Math.sqrt(1 + 0.75 * side * ear), even = 1 / Math.sqrt(smear * rate * 0.17);
      for (let i = 0; i < n; i++) out[start + i] += (rng() * 2 - 1) * gain * even * Math.exp(-i / (smear * rate)) * Math.min(1, i / (0.0015 * rate));
    }
    const first = Math.round(tail.from * rate), level = fromDb(tail.db), r = Math.exp(-6.91 / (tail.fade * rate));
    for (let i = first, e = level; i < out.length; i++, e *= r) out[i] += (rng() * 2 - 1) * e * Math.min(1, (i - first) / (0.03 * rate));
    filter(out, [biquad('low', dull, 0.6, rate), biquad('high', 110, 0.6, rate)]);
    for (let i = 0, n = Math.round(0.08 * rate); i < n; i++) out[out.length - 1 - i] *= i / n;
    return out;
  });
}
