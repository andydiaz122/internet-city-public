// The tools every sound of the city is made with. A sound is a Float32Array: one channel, `rate` samples a second.
// Nothing in synth/ touches the Web Audio API, so all of it runs and is tested without a browser.

export const TAU = Math.PI * 2;
export const fromDb = (db) => 10 ** (db / 20);
export const toDb = (x) => 20 * Math.log10(Math.max(x, 1e-9));
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
export const mix = (a, b, k) => a + (b - a) * k;
/** 0 before `from`, 1 after `to`, soft in between. */
export const smooth = (from, to, x) => { const k = clamp((x - from) / (to - from), 0, 1); return k * k * (3 - 2 * k); };
/** A hill: 0 at `from` and `to`, 1 at `top`. */
export const hill = (from, top, to, x) => (x < top ? smooth(from, top, x) : 1 - smooth(top, to, x));

export const silence = (rate, seconds) => new Float32Array(Math.ceil(rate * seconds));

export function whiteNoise(n, rng) {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = rng() * 2 - 1;
  return out;
}

/** Coefficients of a second order filter. 'low', 'high', 'band' (0 dB in its middle), 'bell' and 'shelf' (above f) take `db`. */
export function biquad(type, f, q, rate, db = 0) {
  const w = (TAU * clamp(f, 1, rate * 0.47)) / rate, c = Math.cos(w), s = Math.sin(w), a = s / (2 * q), g = 10 ** (db / 40);
  let b, d;
  if (type === 'low') { b = [(1 - c) / 2, 1 - c, (1 - c) / 2]; d = [1 + a, -2 * c, 1 - a]; }
  else if (type === 'high') { b = [(1 + c) / 2, -1 - c, (1 + c) / 2]; d = [1 + a, -2 * c, 1 - a]; }
  else if (type === 'band') { b = [a, 0, -a]; d = [1 + a, -2 * c, 1 - a]; }
  else if (type === 'bell') { b = [1 + a * g, -2 * c, 1 - a * g]; d = [1 + a / g, -2 * c, 1 - a / g]; }
  else if (type === 'shelf') {
    const r = 2 * Math.sqrt(g) * a;
    b = [g * (g + 1 + (g - 1) * c + r), -2 * g * (g - 1 + (g + 1) * c), g * (g + 1 + (g - 1) * c - r)];
    d = [g + 1 - (g - 1) * c + r, 2 * (g - 1 - (g + 1) * c), g + 1 - (g - 1) * c - r];
  } else throw new Error(`unknown filter ${type}`);
  return [b[0] / d[0], b[1] / d[0], b[2] / d[0], d[1] / d[0], d[2] / d[0]];
}

/** Runs filters over `x`, one after the other, in place. `loop`: the sound will be repeated, so its end leads into its beginning. */
export function filter(x, filters, loop = false) {
  const n = x.length;
  for (const [b0, b1, b2, a1, a2] of filters) {
    let z1 = 0, z2 = 0;
    for (let i = loop ? -Math.min(n, 40000) : 0; i < n; i++) {
      const v = x[i < 0 ? n + i : i], y = b0 * v + z1;
      z1 = b1 * v - a1 * y + z2;
      z2 = b2 * v - a2 * y;
      if (i >= 0) x[i] = y;
    }
  }
  return x;
}

// Long sounds are made in pieces, so that the page can draw a picture in between: a function* makes one piece, yields, and goes on.
/** Runs such a function to its end and returns what it made. */
export const finish = (work) => { for (;;) { const { value, done } = work.next(); if (done) return value; } };
/** filter() for long sounds, one filter at a time. */
export function* filtering(x, filters, loop = false) { for (const f of filters) { filter(x, [f], loop); yield; } return x; }

/** A band of noise whose middle moves: `at(seconds)` gives [frequency, width as q, gain]. */
export function sweptNoise(rate, seconds, rng, at) {
  const out = silence(rate, seconds), STEP = 32;
  let low = 0, band = 0, g = 0, k = 1, f = 0;
  for (let i = 0; i < out.length; i++) {
    if (i % STEP === 0) { const [hz, q, gain] = at(i / rate); f = 2 * Math.sin((Math.PI * clamp(hz, 20, rate / 6.5)) / rate); k = 1 / q; g += (gain - g) * 0.5; }
    const high = rng() * 2 - 1 - low - k * band;
    band += f * high;
    low += f * band;
    out[i] = band * k * g;
  }
  return out;
}

/** A struck body. Every mode is [frequency, strength, seconds until it has faded by 60 dB].
 *  `contact`: how long the two bodies touch; the longer, the softer, because high modes are not excited. */
export function strike(out, rate, at, modes, { gain = 1, contact = 0.0006 } = {}) {
  const start = Math.max(0, Math.round(at * rate));
  for (const [f, strength, fade] of modes) {
    if (f > rate * 0.45) continue;
    const w = (TAU * f) / rate, r = Math.exp(-6.91 / (fade * rate)), length = Math.min(out.length - start, Math.ceil(fade * 1.35 * rate));
    const soft = 1 / (1 + (f * contact * 2.2) ** 2);
    const a = 2 * r * Math.cos(w), b = -r * r;
    let y1 = gain * strength * soft * Math.sin(w), y2 = 0;
    for (let i = 1; i < length; i++) { out[start + i] += y1; const y = a * y1 + b * y2; y2 = y1; y1 = y; }
  }
  return out;
}

/** One short burst of noise around `f`: a thud, a slap, a puff. `attack` seconds to its top, then `fade` seconds to fall by 60 dB. */
export function burst(rate, rng, { f, q = 0.8, attack = 0.001, fade = 0.05, gain = 1 }) {
  const a = Math.max(1, Math.round(attack * rate)), n = a + Math.ceil(fade * 1.5 * rate) + Math.ceil((2.5 * rate) / f);
  const out = new Float32Array(n), r = Math.exp(-6.91 / (fade * rate));
  let e = 1;
  for (let i = 0; i < n; i++) { if (i > a) e *= r; out[i] = (rng() * 2 - 1) * (i < a ? i / a : e); }
  filter(out, [biquad('band', f, q, rate)]);
  // Narrow bands let less through; without this the low ones would be lost.
  const even = gain * Math.sqrt((rate * q) / f) * 0.5;
  for (let i = 0; i < n; i++) out[i] *= even;
  return out;
}

/** Many tiny snaps: dry leaves, grit, paper, sand. `when()` draws the time of one in seconds.
 *  Their loudness is spread so widely that a few stand out, which is what tells a rustle from a hiss. */
export function snaps(out, rate, rng, { count, when, f: [low, high], fade: [short, long], spread = 0.9, gain = 1, loop = false }) {
  const n = out.length;
  for (let j = 0; j < count; j++) {
    const start = Math.round(when() * rate);
    if (!loop && (start < 0 || start >= n)) continue;
    const f = low * (high / low) ** rng(), t = short * (long / short) ** rng();
    const bell = (rng() + rng() + rng() + rng() - 2) * 1.73; // close enough to a normal distribution
    const w = (TAU * f) / rate, r = Math.exp(-6.91 / (t * rate)), a = 2 * r * Math.cos(w), b = -r * r;
    let y1 = gain * Math.exp(spread * bell) * Math.sin(w) * (rng() < 0.5 ? -1 : 1), y2 = 0;
    const length = Math.ceil(t * 1.2 * rate);
    for (let i = 1; i < length; i++) {
      const at = loop ? (((start + i) % n) + n) % n : start + i;
      if (at >= n) break;
      out[at] += y1;
      const y = a * y1 + b * y2; y2 = y1; y1 = y;
    }
  }
  return out;
}

/** A curve that wanders between -1 and 1 and turns about every `every` seconds. With `period` it closes on itself after that time. */
export function wander(rng, every, period = 0) {
  const n = period ? Math.max(3, Math.round(period / every)) : 0, step = n ? period / n : every;
  const points = Array.from({ length: n || 64 }, () => rng() * 2 - 1);
  return (t) => {
    const x = t / step, i = Math.floor(x), k = x - i;
    if (!n) while (points.length <= i + 1) points.push(rng() * 2 - 1);
    const p = points[n ? ((i % n) + n) % n : i], q = points[n ? (((i + 1) % n) + n) % n : i + 1];
    return p + (q - p) * k * k * (3 - 2 * k);
  };
}

/** Multiplies the sound by `at(seconds)`, in place. */
export function shape(x, rate, at) {
  const STEP = 16;
  let g = at(0);
  for (let i = 0; i < x.length; i += STEP) {
    const next = at((i + STEP) / rate), d = (next - g) / STEP, end = Math.min(x.length, i + STEP);
    for (let j = i; j < end; j++) { x[j] *= g; g += d; }
    g = next;
  }
  return x;
}

/** Adds `from` into `out`, starting at `at` seconds. */
export function add(out, rate, from, at = 0, gain = 1) {
  const start = Math.round(at * rate), end = Math.min(out.length, start + from.length);
  for (let i = Math.max(0, start); i < end; i++) out[i] += from[i - start] * gain;
  return out;
}

/** Rounds off the few points that stick out more than `db` above the loudness of the sound, so that quiet things can be heard without
 *  their peaks being loud. Only for short sounds: the ear cannot hear what happens to one millisecond. */
export function rounded(x, rate, db = 13) {
  const top = fromDb(loudness([x], rate).loudest + db);
  for (let i = 0; i < x.length; i++) x[i] = top * Math.tanh(x[i] / top);
  return x;
}

/** Makes sure a sound begins and ends at nothing, so it can never click. */
export function edges(x, rate, fadeIn = 0.0005, fadeOut = 0.012) {
  const a = Math.min(x.length, Math.max(1, Math.round(fadeIn * rate))), b = Math.min(x.length, Math.max(1, Math.round(fadeOut * rate)));
  for (let i = 0; i < a; i++) x[i] *= i / a;
  for (let i = 0; i < b; i++) x[x.length - 1 - i] *= i / b;
  return x;
}

/** What is left of a sound after it has gone round many corners: `fade` seconds to fall by 60 dB, duller with every reflection.
 *  Eight echo paths feed each other. If they stood still they would ring at a few fixed pitches, and voices would turn into an organ; so
 *  each one sways by half a millisecond, as air does, in whole turns so that the end of a loop still meets its beginning. */
export function* goingFar(x, rate, rng, { fade = 1.5, dull = 1800, dry = 0.35, loop = false } = {}) {
  const n = x.length, SWAY = 0.0006 * rate, BLOCK = 32, PIECE = BLOCK * 1024, k = 1 - Math.exp((-TAU * dull) / rate), out = new Float32Array(n), taps = new Float64Array(8);
  const lines = [23.1, 29.9, 37.3, 43.7, 53.9, 61.1, 71.3, 83.9].map((ms) => {
    const length = Math.round((ms * rng.range(0.96, 1.04) * rate) / 1000), begin = rng() * TAU, turns = Math.max(1, Math.round((rng.range(0.25, 0.9) * n) / rate));
    return { memory: new Float32Array(length), at: 0, last: 0, g: 10 ** ((-3 * length) / rate / fade), step: 0, shift: 0, sway: (i) => SWAY * (1 + Math.sin(begin + (TAU * turns * i) / n)) };
  });
  const start = loop ? -Math.min(n, Math.round(fade * rate)) : 0;
  for (const l of lines) l.shift = l.sway(start);
  for (let from = start; from < n; from += PIECE) {
    for (let block = from, stop = Math.min(n, from + PIECE); block < stop; block += BLOCK) {
      for (const l of lines) l.step = (l.sway(block + BLOCK) - l.shift) / BLOCK;
      for (let i = block, end = Math.min(n, block + BLOCK); i < end; i++) {
        const v = x[i < 0 ? n + i : i];
        let sum = 0, wet = 0;
        for (let j = 0; j < 8; j++) {
          const l = lines[j], m = l.memory, p = l.at + l.shift;
          let a = Math.floor(p);
          const between = p - a;
          if (a >= m.length) a -= m.length;
          const old = m[a] + (m[a + 1 === m.length ? 0 : a + 1] - m[a]) * between;
          l.shift += l.step;
          l.last += (old - l.last) * k;
          taps[j] = l.last * l.g; sum += taps[j]; wet += j & 1 ? -taps[j] : taps[j];
        }
        for (let j = 0; j < 8; j++) { const l = lines[j]; l.memory[l.at] = v * (j & 2 ? -0.35 : 0.35) + taps[j] - sum * 0.25; if (++l.at === l.memory.length) l.at = 0; }
        if (i >= 0) out[i] = v * dry + wet;
      }
    }
    yield;
  }
  return out;
}

// Loudness as people hear it (ITU-R BS.1770: a filter that leaves out rumble and lifts the presence range, then energy).
function loudnessFilters(rate) {
  let K = Math.tan((Math.PI * 1681.974450955533) / rate), Q = 0.7071752369554196;
  const vh = 10 ** (3.999843853973347 / 20), vb = vh ** 0.4996667741545416;
  let a0 = 1 + K / Q + K * K;
  const shelf = [(vh + (vb * K) / Q + K * K) / a0, (2 * (K * K - vh)) / a0, (vh - (vb * K) / Q + K * K) / a0, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0];
  K = Math.tan((Math.PI * 38.13547087602444) / rate); Q = 0.5003270373238773; a0 = 1 + K / Q + K * K;
  return [shelf, [1, -2, 1, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0]];
}

/** Loudness in LUFS. `loudest`: the loudest eighth of a second (a sound level meter set to "fast"), for things that happen;
 *  `whole`: the average, for things that go on.
 *  @param {Float32Array[]} channels */
export function loudness(channels, rate, seconds = 0.125) {
  const n = channels[0].length, window = Math.round(seconds * rate), hop = Math.round(0.005 * rate), energy = new Float64Array(n);
  for (const c of channels) { const y = filter(Float32Array.from(c), loudnessFilters(rate)); for (let i = 0; i < n; i++) energy[i] += y[i] * y[i]; }
  let total = 0, sum = 0, most = 0;
  for (let i = 0; i < n; i++) {
    total += energy[i]; sum += energy[i];
    if (i >= window) sum -= energy[i - window];
    if (i % hop === 0 || i === n - 1) most = Math.max(most, sum);
  }
  const lufs = (e) => -0.691 + 10 * Math.log10(Math.max(e, 1e-15));
  return { loudest: lufs(most / window), whole: lufs(total / n) };
}

/** Brings one or more channels to `lufs`, all by the same amount. `by`: 'loudest' for short sounds, 'whole' for loops. */
export function setLoudness(channels, rate, lufs, by = 'loudest') {
  const g = fromDb(lufs - loudness(channels, rate)[by]);
  for (const c of channels) for (let i = 0; i < c.length; i++) c[i] *= g;
  return channels;
}

/** setLoudness() for long sounds, in pieces. */
export function* settingLoudness(channels, rate, lufs, by = 'loudest') {
  if (by !== 'whole') return setLoudness(channels, rate, lufs, by);
  const [shelf, high] = loudnessFilters(rate);
  let energy = 0;
  for (const c of channels) {
    let p1 = 0, p2 = 0, q1 = 0, q2 = 0;
    for (let i = 0; i < c.length; i++) {
      const v = c[i], y = shelf[0] * v + p1, z = high[0] * y + q1;
      p1 = shelf[1] * v - shelf[3] * y + p2; p2 = shelf[2] * v - shelf[4] * y;
      q1 = high[1] * y - high[3] * z + q2; q2 = high[2] * y - high[4] * z;
      energy += z * z;
    }
    yield;
  }
  const g = fromDb(lufs + 0.691) / Math.sqrt(Math.max(energy / channels[0].length, 1e-15));
  for (const c of channels) for (let i = 0; i < c.length; i++) c[i] *= g;
  return channels;
}
