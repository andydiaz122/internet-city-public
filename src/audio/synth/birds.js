// Sparrows and pigeons. A bird's voice is nearly one pure tone whose pitch moves fast; the way it moves is the bird.
import { TAU, biquad, edges, filter, hill, mix, silence, smooth, whiteNoise } from './dsp.js';

/** One sparrow. It has its own two or three sweeps and hardly ever leaves them. Returns a function that makes one chirp,
 *  a little different every time. */
export function sparrow(rng) {
  const low = rng.range(3050, 3650), top = rng.range(4600, 5800), mid = mix(low, top, rng.range(0.25, 0.5));
  const up = () => rng.range(0.03, 0.045), down = () => rng.range(0.045, 0.075);
  // the pitch at every turn and the seconds until the next one
  const path = rng.pick([
    [[low, up()], [top, down()], [low * 1.04, 0]],
    [[mid, up()], [top, down()], [low, 0]],
    [[low * 1.05, up()], [top, 0.04], [mid, 0.034], [top * 0.9, down()], [low, 0]],
    [[top * 0.94, 0.032], [mid, 0.034], [top, down()], [low * 1.08, 0]],
  ]);
  const second = rng.range(0.05, 0.16), third = second * rng.range(0.2, 0.5), rough = rng.range(0.1, 0.32), roughness = rng.range(130, 210);
  return (rate) => {
    const drift = rng.range(0.97, 1.03), pace = rng.range(0.94, 1.07), out = silence(rate, 0.26);
    const seconds = path.reduce((sum, p) => sum + p[1], 0) * pace;
    let phase = 0;
    for (let leg = 0, start = 0; leg < path.length - 1; leg++) {
      const [from, length] = path[leg], [to] = path[leg + 1], long = length * pace, end = start + long;
      for (let i = Math.ceil(start * rate); i < end * rate; i++) {
        const t = i / rate, k = (t - start) / long, f = drift * mix(from, to, from < to ? k ** 0.8 : k ** 1.2);
        phase += (TAU * f) / rate;
        const body = hill(-0.002, seconds * 0.22, seconds, t) * (1 - 0.45 * (leg ? 1 - smooth(0, 0.22, k) : 0)) * (1 - 0.45 * (leg < path.length - 2 ? smooth(0.78, 1, k) : 0));
        const loud = body * mix(0.6, 1, (f / drift - low) / (top - low)) * (1 - rough * (0.5 + 0.5 * Math.sin(TAU * roughness * t)));
        out[i] = loud * (Math.sin(phase) + second * Math.sin(2 * phase + 1) + third * Math.sin(3 * phase + 2));
      }
      start = end;
    }
    return edges(out, rate, 0.003, 0.01);
  };
}

/** A pigeon on a ledge: short, long, short, with a deep roll in the long one. */
export function pigeon(rng) {
  const f = rng.range(405, 465), roll = rng.range(16, 18.5), long = rng.range(0.66, 0.8);
  return (rate) => {
    const out = silence(rate, long + 0.85), pitch = f * rng.range(0.98, 1.02);
    // [begins, seconds, loudness, how deep it rolls]
    const notes = [[0.02, 0.2, 0.7, 0.8], [0.33, long, 1, 0.69], [0.44 + long, 0.21, 0.78, 0.69]];
    for (const [at, seconds, loud, deep] of notes) {
      let phase = 0;
      const start = Math.round(at * rng.range(0.98, 1.02) * rate), n = Math.round(seconds * rate), whole = seconds > 0.4;
      for (let i = 0; i < n; i++) {
        const k = i / n, bend = k < 0.35 ? mix(whole ? 0.85 : 0.97, 1, smooth(0, 0.35, k)) : mix(1, whole ? 0.76 : 0.88, smooth(0.35, 1, k));
        phase += (TAU * pitch * bend) / rate;
        const purr = 1 - deep * smooth(-0.3, 0.7, Math.sin(TAU * roll * k * seconds));
        out[start + i] = loud * hill(0, 0.25, 1, k) * purr * (Math.sin(phase) + 0.016 * Math.sin(2 * phase + 1) + 0.04 * Math.sin(3 * phase + 2));
      }
    }
    const breath = filter(whiteNoise(out.length, rng), [biquad('band', pitch * 0.85, 1.2, rate)]);
    let air = 0;
    for (let i = 0; i < out.length; i++) { air += (Math.abs(out[i]) - air) * 0.004; out[i] += breath[i] * air * 0.3; }
    filter(out, [biquad('low', 2600, 0.7, rate)]);
    return edges(out, rate, 0.01, 0.04);
  };
}
