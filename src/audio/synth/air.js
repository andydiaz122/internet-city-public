// What is always there: wind, leaves and the far hum of a city. Made as loops whose end leads into their beginning.
// The loops themselves are even; the slow waves come from wind.js, so that nothing in here can be recognised when it comes round again.
import { biquad, filtering, fromDb, silence, snaps, wander, whiteNoise } from './dsp.js';

/** Air pushing past house corners and branches: dark, wide noise. Two channels that share their deepest part, as two ears do. */
export function* gusts(rate, rng, seconds = 17) {
  const n = Math.round(rate * seconds), shared = whiteNoise(n, rng);
  yield;
  const out = [];
  for (let ear = 0; ear < 2; ear++) {
    const own = whiteNoise(n, rng), x = new Float32Array(n);
    let brown = 0;
    for (let i = -Math.round(rate / 2); i < n; i++) { const j = i < 0 ? n + i : i; brown = brown * 0.985 + (shared[j] * 0.8 + own[j]) * 0.12; if (i >= 0) x[i] = brown; }
    yield;
    out.push(yield* filtering(x, [biquad('high', 70, 0.6, rate), biquad('low', 900, 0.5, rate)], true));
  }
  return out;
}

/** Leaves in the wind: too many small touches to count, so they add up to noise, but noise that flutters irregularly about seven
 *  times a second. On top of it the few dry leaves that can be told apart: `ticks` a second, `dry` dB louder or softer than the rest. */
export function* leaves(rate, rng, { seconds = 13, ticks = 95, dry = -14, restless = 0.72, dark = -6 } = {}) {
  const n = Math.round(rate * seconds), out = whiteNoise(n, rng);
  yield;
  yield* filtering(out, [biquad('high', 1500, 0.5, rate), biquad('low', 5400, 0.5, rate), biquad('shelf', 2500, 0.7, rate, dark)], true);
  const flutter = wander(rng, 0.135, seconds), shiver = wander(rng, 0.045, seconds), breath = wander(rng, 1.3, seconds), STEP = 24;
  const at = (t) => Math.max(0.04, 1 + restless * flutter(t)) * (1 + 0.3 * shiver(t)) * (1 + 0.22 * breath(t));
  let energy = 0;
  for (let i = 0, g = at(0); i < n; i += STEP) {
    const next = at((i + STEP) / rate), d = (next - g) / STEP;
    for (let j = i; j < Math.min(n, i + STEP); j++) { out[j] *= g; g += d; energy += out[j] * out[j]; }
    g = next;
  }
  yield;
  const single = snaps(silence(rate, seconds), rate, rng, { count: Math.round(ticks * seconds), when: () => rng() * seconds, f: [1700, 6200], fade: [0.0045, 0.017], spread: 0.75, loop: true });
  const k = Math.sqrt(energy / single.reduce((sum, v) => sum + v * v, 0)) * fromDb(dry);
  for (let i = 0; i < n; i++) out[i] += single[i] * k;
  return [out];
}

/** Everything the city does far away, all at once. No engine can be told apart: no steady tone, no pulse. */
export function* farHum(rate, rng, seconds = 23) {
  const n = Math.round(rate * seconds), shared = whiteNoise(n, rng), slow = wander(rng, 2.9, seconds), slower = wander(rng, 1.7, seconds);
  yield;
  const out = [];
  for (let ear = 0; ear < 2; ear++) {
    const own = whiteNoise(n, rng), deep = new Float32Array(n), wash = new Float32Array(n);
    for (let i = 0; i < n; i++) { deep[i] = shared[i] + own[i] * 0.5; wash[i] = shared[i] * 0.5 + own[i]; }
    yield;
    yield* filtering(deep, [biquad('low', 105, 0.6, rate), biquad('low', 190, 0.5, rate), biquad('high', 44, 0.6, rate)], true);
    yield* filtering(wash, [biquad('band', 330, 0.45, rate), biquad('low', 620, 0.5, rate)], true);
    for (let i = 0; i < n; i++) { const t = i / rate; deep[i] = deep[i] * (1 + 0.16 * slow(t)) + wash[i] * 0.16 * (1 + 0.3 * slower(t)); }
    out.push(deep);
    yield;
  }
  return out;
}
