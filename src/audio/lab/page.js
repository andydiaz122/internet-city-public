// Runs in the browser: plays a scene through the real module into an OfflineAudioContext and hands back what a loudspeaker would get.
import { createSound } from '../index.js';
import * as dsp from '../synth/dsp.js';
import { RATE, RECIPES } from '../recipes.js';
import { NAMES } from '../moments.js';
import { random } from '../../geometry/random.js';

const QUANTUM = 128 / RATE;

/** @param {{seconds:number, seed?:string, every?:number, at?:(t:number)=>object, script?:[number, (sound:object, t:number)=>void][], clock?:Function, alone?:boolean}} o
 *  at: what update() is told at a time; script: things to do at certain times; alone: without the street, which is much quicker */
export async function render({ seconds, seed = 'lab', every = 1 / 8, at = () => ({}), script = [], clock, alone = false }) {
  const context = new OfflineAudioContext(2, Math.round(seconds * RATE), RATE);
  let time = new Date(2026, 9, 24, 16, 20);
  const sound = createSound({ context, seed, clock: clock ? () => clock(context.currentTime) : () => time, idle: (work) => work(() => true), street: !alone });
  const doing = script.map(([t, act]) => [Math.max(0, Math.round(t / QUANTUM) * QUANTUM), act]), looks = new Set();
  for (let t = 0; t < seconds - QUANTUM; t += every) looks.add(Math.round(t / QUANTUM));
  for (const [t] of doing) looks.add(Math.round(t / QUANTUM));
  const act = (t) => {
    sound.update(at(t));
    for (const [when, what] of doing) if (Math.abs(when - t) < QUANTUM / 2) what(sound, t);
  };
  sound.update(at(0));
  await sound.start();
  act(0);
  for (const q of [...looks].sort((a, b) => a - b)) if (q > 0) context.suspend(q * QUANTUM).then(() => { act(q * QUANTUM); context.resume(); });
  const buffer = await context.startRendering();
  return [buffer.getChannelData(0), buffer.getChannelData(1)];
}

/** Steps at a walking or running pace, as [time, act] pairs. */
export const walk = (from, to, speed = 2.5, surface = 'stone', pace = speed > 4 ? 0.32 : 0.42) => Array.from({ length: Math.floor((to - from) / pace) }, (_, i) => [from + i * pace, (s) => s.step(surface, speed)]);

/** What a page has to say about a recording without sending it anywhere. */
export function facts(channels, from = 0, to = Infinity) {
  const cut = channels.map((c) => c.subarray(Math.round(from * RATE), Math.min(c.length, Math.round(to * RATE))));
  let peak = 0, jump = 0, wrong = 0, sum = 0, loudestZero = true;
  for (const c of cut) for (let i = 0; i < c.length; i++) {
    const a = Math.abs(c[i]);
    if (!(a < 10)) wrong++;
    if (a > peak) peak = a;
    if (a) loudestZero = false;
    if (i) jump = Math.max(jump, Math.abs(c[i] - c[i - 1]));
    sum += c[i];
  }
  const { loudest, whole } = dsp.loudness(cut, RATE);
  return { peak: dsp.toDb(peak), jump, wrong, silent: loudestZero, dc: sum / cut[0].length / 2, loudest, whole, left: dsp.loudness([cut[0]], RATE).whole, right: dsp.loudness([cut[1]], RATE).whole };
}

/** 16 bit WAV in pieces of base64, for tools that write files. */
export function wav(channels) {
  const n = channels[0].length, bytes = new DataView(new ArrayBuffer(44 + n * 4)), text = (at, s) => [...s].forEach((c, i) => bytes.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); bytes.setUint32(4, 36 + n * 4, true); text(8, 'WAVEfmt '); bytes.setUint32(16, 16, true); bytes.setUint16(20, 1, true); bytes.setUint16(22, 2, true);
  bytes.setUint32(24, RATE, true); bytes.setUint32(28, RATE * 4, true); bytes.setUint16(32, 4, true); bytes.setUint16(34, 16, true); text(36, 'data'); bytes.setUint32(40, n * 4, true);
  const rounding = random('rounding'); // a little noise, so that rounding to 16 bits does not add tones to very quiet sounds
  for (let i = 0; i < n; i++) for (const c of [0, 1]) bytes.setInt16(44 + i * 4 + c * 2, Math.max(-32768, Math.min(32767, Math.round(channels[c][i] * 32767 + rounding() - rounding()))), true);
  const all = new Uint8Array(bytes.buffer), pieces = [];
  for (let i = 0; i < all.length; i += 3 * 65536) { let s = ''; const end = Math.min(all.length, i + 3 * 65536); for (let j = i; j < end; j += 4096) s += String.fromCharCode(...all.subarray(j, Math.min(end, j + 4096))); pieces.push(btoa(s)); }
  return pieces;
}

/** How long each sound takes to make here, and the longest single piece of that work, in milliseconds. */
export function costs(times = 3) {
  const out = {};
  for (const [name, recipe] of Object.entries(RECIPES)) {
    let total = 0, longest = 0;
    for (let k = 0; k < times; k++) {
      const rate = Math.round(RATE * (recipe.share || 1)), work = (function* () { const made = yield* recipe.make(rate, random(name + k)); yield; yield* dsp.settingLoudness(made, rate, recipe.lufs, recipe.by); })();
      for (;;) { const t = performance.now(), { done } = work.next(), ms = performance.now() - t; total += ms; longest = Math.max(longest, ms); if (done) break; }
    }
    out[name] = [+(total / times).toFixed(1), +longest.toFixed(1)];
  }
  return out;
}
export { NAMES, RATE, RECIPES, createSound, dsp, random };
