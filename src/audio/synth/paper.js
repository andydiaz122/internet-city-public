// Paper, chalk and cloth: thin things that rub. All of it is a rub that catches and slips, with much quieter small crackles in it.
import { add, biquad, burst, edges, filter, filtering, fromDb, hill, mix, rounded, silence, smooth, snaps, sweptNoise, wander } from './dsp.js';

/** The sound of paper that moves: a rub that catches about 44 times a second, in uneven pulls, with small creases snapping in it.
 *  `strong(t)` 0..1 is how much it is moved at a time. These numbers were found by trying hundreds of them. */
function crinkle(out, rate, rng, at, seconds, strong, { f = 2380, creases = 500, crackle = -5 } = {}) {
  const catches = wander(rng, 1 / 44), pull = wander(rng, 1 / 4.8), press = (t) => strong(t) * Math.max(0.05, 0.5 + 0.55 * pull(t)), sheet = silence(rate, seconds);
  add(sheet, rate, sweptNoise(rate, seconds, rng, (t) => [f * (1 + 0.55 * pull(t + 0.05)), 0.77, press(t) * Math.max(0.03, 1 + 1.6 * catches(t))]));
  // The creases stay `crackle` dB below the rub: if they stand out, paper turns into a fire.
  const when = () => { for (let i = 0; i < 40; i++) { const t = rng() * seconds; if (rng() < press(t) ** 1.25) return t; } return -1; };
  const small = snaps(silence(rate, seconds), rate, rng, { count: Math.round(creases * seconds), when, f: [1780, 6600], fade: [0.0036, 0.018], spread: 0.9 });
  const energy = (x) => x.reduce((sum, v) => sum + v * v, 1e-12), k = Math.sqrt(energy(sheet) / energy(small)) * fromDb(crackle);
  for (let i = 0; i < sheet.length; i++) sheet[i] += small[i] * k;
  return add(out, rate, sheet, at);
}
/** A sheet swings against the wall: a soft, low slap. */
const slap = (out, rate, rng, at, gain) => {
  add(out, rate, burst(rate, rng, { f: 210, q: 0.8, attack: 0.012, fade: 0.09, gain: 0.8 * gain }), at);
  add(out, rate, burst(rate, rng, { f: 560, q: 0.7, attack: 0.008, fade: 0.05, gain: 0.45 * gain }), at);
};

/** A large sheet comes off its roll, and swings a little against the wall when it hangs. */
export function unroll(rate, rng) {
  const slide = rng.range(0.84, 0.98), out = silence(rate, slide + 0.62);
  crinkle(out, rate, rng, 0, slide, (t) => 0.25 + 1.1 * hill(-0.05, 0.55, 1.08, t / slide), { creases: 700 });
  for (const [at, gain] of [[slide - 0.05, 1], [slide + 0.15, 0.42], [slide + 0.29, 0.17]]) {
    slap(out, rate, rng, at, 0.4 * gain);
    crinkle(out, rate, rng, at, 0.24, (t) => 0.7 * gain * hill(-0.02, 0.04, 0.24, t));
  }
  return edges(filter(out, [biquad('high', 140, 0.7, rate), biquad('low', 6200, 0.6, rate)]), rate, 0.012, 0.12);
}

/** Posters that the wind lifts off their panel and lets go again: a loop, always moving a little. wind.js gives it its waves. */
export function* posters(rate, rng, { seconds = 15 } = {}) {
  const out = silence(rate, seconds), n = out.length;
  for (let t = 0; t < seconds; t += rng.range(0.22, 0.8)) {
    const big = rng(), long = mix(0.35, 1.3, rng()), top = rng.range(0.25, 0.7), sheet = silence(rate, long + 0.25);
    crinkle(sheet, rate, rng, 0, long, (s) => mix(0.35, 1, big * big) * hill(0, top, 1, s / long), { f: rng.range(1900, 2700) });
    if (big > 0.45) slap(sheet, rate, rng, long * rng.range(0.6, 0.9), 0.5 * big);
    edges(sheet, rate, 0.02, 0.1);
    const start = Math.round(t * rate);
    for (let i = 0; i < sheet.length; i++) out[(start + i) % n] += sheet[i];
    yield;
  }
  yield* filtering(out, [biquad('high', 170, 0.7, rate), biquad('low', 5600, 0.6, rate)], true);
  return [rounded(out, rate, 7)]; // single creases that stick out would make a fire of it
}

/** A line of chalk grows across the paving: a hand draws it in strokes, to and fro, one over the end of the other. The chalk catches about
 *  20 times a second and the stone answers near 600 Hz; without that body it would hiss, and with louder clicks it would crackle. */
export function chalkLine(rate, rng, seconds = 2.6) {
  const out = silence(rate, seconds + 0.2), tone = rng.range(0.93, 1.07);
  for (let t = 0.02, i = 0; t < seconds - 0.1; i++) {
    const long = Math.min(rng.range(0.17, 0.29), seconds + 0.05 - t), back = i % 2, catches = wander(rng, 1 / 20), fine = wander(rng, 1 / 87);
    // it begins carefully, and the last strokes only finish the end of the line
    const firm = rng.range(0.75, 1) * (back ? 0.68 : 1) * mix(0.6, 1, smooth(0, 0.35, t)) * mix(0.45, 1, 1 - smooth(seconds - 0.5, seconds, t));
    const press = (s) => firm * hill(-0.01, 0.6 * long, long, s), grip = (s) => Math.max(0.02, 1 + 1.09 * catches(s));
    add(out, rate, sweptNoise(rate, long, rng, (s) => [2300 * tone * (back ? 1.2 : 1) * (1 + 0.5 * hill(0, 0.5, 1, s / long)), 1.5, press(s) * grip(s) * (1 + 0.4 * fine(s))]), t);
    add(out, rate, sweptNoise(rate, long, rng, (s) => [620 * tone, 0.7, 0.35 * press(s) * grip(s + 0.002)]), t);
    snaps(out, rate, rng, { count: Math.round(260 * long), when: () => t + rng() * long, f: [1600, 4100], fade: [0.0031, 0.0155], spread: 0.8, gain: 0.018 * firm });
    add(out, rate, burst(rate, rng, { f: 900, q: 0.8, attack: 0.0006, fade: 0.016, gain: 0.05 * firm }), t);
    t += long + rng.range(0.022, 0.055);
  }
  return edges(filter(out, [biquad('high', 160, 0.7, rate), biquad('low', 3600, 0.6, rate)]), rate, 0.01, 0.1);
}

/** Somebody waves: a sleeve moves to and fro three times. */
export function sleeve(rate, rng) {
  const out = silence(rate, 1.05);
  let t = 0.02;
  for (let i = 0; i < 4; i++) {
    const long = rng.range(0.19, 0.24), top = rng.range(1250, 1750), rub = wander(rng, 0.016), gain = [0.75, 1, 0.85, 0.5][i];
    add(out, rate, sweptNoise(rate, long, rng, (s) => { const k = s / long; return [mix(560, top, hill(-0.1, 0.55, 1.1, k)), 0.65, 0.5 * gain * hill(0, 0.5, 1, k) * (0.75 + 0.35 * rub(s))]; }), t);
    snaps(out, rate, rng, { count: 24, when: () => t + long * (0.2 + 0.6 * rng()), f: [900, 3200], fade: [0.002, 0.007], spread: 0.7, gain: 0.03 * gain });
    t += long * rng.range(0.93, 1.04);
  }
  return edges(filter(out, [biquad('high', 200, 0.7, rate), biquad('low', 4200, 0.6, rate)]), rate, 0.01, 0.08);
}

/** A page is lifted from a table. */
export function pageLifts(rate, rng) {
  const long = 0.62, out = silence(rate, long + 0.08);
  crinkle(out, rate, rng, 0, long, (t) => 0.15 + 0.9 * hill(-0.05, 0.4, 1, t / long), { f: 1750, creases: 260 });
  return edges(filter(out, [biquad('high', 160, 0.7, rate), biquad('low', 4600, 0.6, rate)]), rate, 0.05, 0.16);
}
