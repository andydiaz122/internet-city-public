// People talking, far enough away that only the melody is left. The syllables are drawn at random, so there are no words to find.
import { TAU, biquad, clamp, edges, filter, filtering, goingFar, hill, mix, silence, smooth } from './dsp.js';

// First three resonances of the mouth for nine vowels (Peterson and Barney 1952), in Hz, for a man; a woman's lie about 17 % higher.
const VOWELS = [[730, 1090, 2440], [660, 1720, 2410], [530, 1840, 2480], [390, 1990, 2550], [570, 840, 2410], [440, 1020, 2240], [300, 870, 2240], [640, 1190, 2390], [490, 1350, 1690]];

/** Somebody's voice. */
export function voice(rng, { woman = rng.chance(0.5) } = {}) {
  return { pitch: woman ? rng.range(175, 225) : rng.range(96, 135), size: woman ? rng.range(1.13, 1.2) : rng.range(0.96, 1.05), lively: rng.range(0.13, 0.28), pace: rng.range(0.85, 1.18), breath: rng.range(0.02, 0.07) };
}

/** One breath of talking: `count` syllables that glide into each other, with soft consonants between them. */
function phrase(rate, rng, { pitch, size, lively, pace, breath }, count) {
  const syllables = [];
  let t = 0.03;
  for (let i = 0; i < count; i++) {
    const last = i === count - 1, stress = i === 0 || rng.chance(0.38) ? 1 : rng.range(0.45, 0.75), seconds = (rng.range(0.12, 0.2) + stress * 0.05 + (last ? 0.09 : 0)) / pace;
    const consonant = rng.pick(['stop', 'stop', 'hiss', 'hum', 'hum', 'glide']);
    syllables.push({ at: t, seconds, stress, vowel: rng.pick(VOWELS).map((f) => f * size * rng.range(0.95, 1.05)), consonant, tone: rng.range(-0.7, 0.7) * lively + (stress - 0.7) * lively * 1.6, slide: rng.range(-1.3, 0.8) * lively });
    t += seconds + (rng.chance(0.07) ? rng.range(0.08, 0.2) : 0);
  }
  const total = t + 0.1, out = silence(rate, total), BLOCK = 24, formants = [0, 0, 0], state = new Float64Array(8), coef = new Float64Array(12);
  let turn = rng(), at = 0, voiced = 0, hiss = 0, tilt = 0, hissBand = 0, hissLow = 0, uneven = 1, strong = 1;
  const ease = 1 - Math.exp(-1 / (0.011 * rate)), widths = [75, 100, 140, 220], hissTo = 2 * Math.sin((Math.PI * Math.min(3600 * size, rate / 6.5)) / rate);
  for (let i = 0; i < out.length; i += BLOCK) {
    const now = i / rate;
    while (at < count - 1 && now >= syllables[at + 1].at) at++;
    const s = syllables[at], next = syllables[Math.min(count - 1, at + 1)], k = (now - s.at) / s.seconds, before = syllables[Math.max(0, at - 1)];
    // the mouth is always on its way from one vowel to the next
    for (let j = 0; j < 3; j++) formants[j] = k < 0.35 ? mix(mix(before.vowel[j], s.vowel[j], 0.5), s.vowel[j], smooth(0, 0.35, k)) : mix(s.vowel[j], mix(s.vowel[j], next.vowel[j], 0.5), smooth(0.65, 1, k));
    const open = s.consonant === 'stop' ? smooth(0.2, 0.36, k) : s.consonant === 'hiss' ? smooth(0.28, 0.46, k) : s.consonant === 'hum' ? 0.42 + 0.58 * smooth(0.18, 0.4, k) : 0.6 + 0.4 * smooth(0, 0.35, k);
    const loud = k < 0 || k > 1 ? 0 : s.stress * open * (1 - 0.75 * smooth(0.72, 1, k)) * (1 - 0.35 * (at / count));
    const noise = s.consonant === 'hiss' ? 0.5 * hill(0, 0.18, 0.44, k) : s.consonant === 'stop' ? 0.45 * hill(0.17, 0.21, 0.36, k) : 0;
    // talking is not singing: the pitch slides within every syllable and sinks toward the end of the breath
    const f0 = pitch * Math.max(0.55, 1 + mix(s.tone, next.tone, smooth(0.5, 1, k)) + s.slide * (clamp(k, 0, 1) - 0.4) + 0.42 * (0.5 - at / count) * lively);
    for (let j = 0; j < 4; j++) {
      const f = clamp(j < 3 ? formants[j] : 3400 * size, 80, rate * 0.45), r = Math.exp((-Math.PI * widths[j]) / rate);
      coef[3 * j + 2] = -r * r; coef[3 * j + 1] = 2 * r * Math.cos((TAU * f) / rate); coef[3 * j] = 1 - coef[3 * j + 1] - coef[3 * j + 2];
    }
    const step = f0 / rate, end = Math.min(out.length, i + BLOCK);
    for (let n = i; n < end; n++) {
      voiced += (loud - voiced) * ease; hiss += (noise * s.stress - hiss) * ease * 2;
      turn += step * uneven;
      if (turn >= 1) { turn -= 1; uneven = 1 + 0.035 * (rng() - 0.5); strong = 1 + 0.3 * (rng() - 0.5); } // no two periods are alike; without this it is a trombone
      // the vocal folds: they open slowly, close quickly, stay shut for a moment
      const flow = strong * (turn < 0.42 ? 0.5 - 0.5 * Math.cos((Math.PI * turn) / 0.42) : turn < 0.55 ? Math.cos((Math.PI * (turn - 0.42)) / 0.26) : 0), air = rng() * 2 - 1;
      let x = (flow - tilt) * voiced * 7 + air * breath * voiced * (0.3 + flow);
      tilt = flow;
      for (let j = 0; j < 4; j++) { const y = coef[3 * j] * x + coef[3 * j + 1] * state[2 * j] + coef[3 * j + 2] * state[2 * j + 1]; state[2 * j + 1] = state[2 * j]; state[2 * j] = y; x = y; }
      const high = air - hissLow - 0.9 * hissBand; hissBand += hissTo * high; hissLow += hissTo * hissBand;
      out[n] = x + hissBand * hiss * 0.16;
    }
  }
  return edges(out, rate, 0.01, 0.05);
}

// Added up, the voices should fall as slowly toward the top as a real crowd does: about 1 dB from 500 Hz to 2 kHz, 7 dB to 4 kHz.
const BRIGHTER = (rate) => [biquad('shelf', 1300, 0.6, rate, 15), biquad('bell', 620, 0.8, rate, -5), biquad('bell', 190, 0.7, rate, 7), biquad('high', 110, 0.6, rate)];

/** The voices of a square: little groups in which one talks and the others listen, all of them too far away to follow. Two channels. */
export function* babble(rate, rng, { seconds = 21, groups = 15 } = {}) {
  const n = Math.round(rate * seconds), left = new Float32Array(n), right = new Float32Array(n);
  for (let g = 0; g < groups; g++) {
    const people = Array.from({ length: rng.int(2, 3) }, () => voice(rng)), side = rng.range(-0.85, 0.85), near = rng.range(0.45, 1);
    const l = Math.sqrt(0.5 - side * 0.42) * near, r = Math.sqrt(0.5 + side * 0.42) * near;
    let t = rng.range(0, 3);
    while (t < seconds - 0.5) {
      const said = phrase(rate, rng, rng.pick(people), rng.int(3, 13)), start = Math.round(t * rate);
      for (let i = 0; i < said.length; i++) { const at = (start + i) % n; left[at] += said[i] * l; right[at] += said[i] * r; }
      t += said.length / rate + (rng.chance(0.3) ? rng.range(1, 3.5) : rng.range(0.1, 0.7));
      yield;
    }
  }
  const out = [];
  for (const x of [left, right]) {
    yield* filtering(x, BRIGHTER(rate), true);
    out.push(yield* filtering(yield* goingFar(x, rate, rng, { fade: 1.2, dull: 3000, dry: 0.5, loop: true }), [biquad('low', 2900, 0.6, rate)], true));
  }
  return out;
}

/** What you hear of somebody who says something nearby, or of yourself: a murmur, as if through a scarf. */
export function murmur(rate, rng) {
  const who = voice(rng), out = phrase(rate, rng, { ...who, breath: 0.05 }, rng.int(3, 5));
  filter(out, [biquad('low', 900, 0.6, rate), biquad('low', 1500, 0.6, rate), biquad('high', 110, 0.6, rate)]);
  return edges(out, rate, 0.02, 0.08);
}
