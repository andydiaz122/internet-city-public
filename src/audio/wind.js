// The weather: wind that comes in flurries, single long gusts and lulls, and travels through the city from the west.
import { clamp, smooth, wander } from './synth/dsp.js';

const TYPICAL = 11; // seconds between two gusts; half of the pauses are shorter, a few are very long
const LULL = 0.17; // the wind between the gusts

/** @returns {{at(t:number, side?:number):number}} strength 0..1 at a time; `side` 0..1 is how far down the wind you ask */
export function createWind(rng) {
  const base = wander(rng, 19), ripple = wander(rng, 1.7), flurry = wander(rng, 0.63), normal = () => (rng() + rng() + rng() + rng() - 2) * 1.73;
  let gusts = [], last = -6;
  return {
    at(t, side = 0) {
      while (last < t + 1) {
        // Evenly spread pauses, even random ones, make wind sound like surf. So: many short pauses, some long, and no two gusts of one shape.
        const start = last + clamp(TYPICAL * Math.exp(0.72 * normal()), 2.5, 48), up = 1.3 + 5 * rng() ** 1.6, down = rng.range(2.6, 6) + up * rng.range(0.4, 1.7);
        gusts.push({ start, top: start + up, end: start + up + down, strong: 0.2 + 0.75 * rng() ** 1.15, late: rng.range(0.9, 2.6) });
        last = start;
      }
      gusts = gusts.filter((g) => g.end + g.late > t - 1);
      let sum = 0;
      for (const g of gusts) { const s = t - g.late * side; sum += g.strong * (s < g.top ? smooth(g.start, g.top, s) : 1 - smooth(g.top, g.end, s)); }
      // gusts that meet do not simply add up, and the stronger the wind the more ragged it is
      const blow = 1 - Math.exp(-1.25 * sum), ragged = 1 + (0.1 + 0.16 * blow) * (ripple(t + side * 5) + 0.6 * flurry(t + side * 3));
      return clamp((LULL + 0.07 * base(t) + 0.88 * blow) * ragged, 0.05, 1);
    },
  };
}
