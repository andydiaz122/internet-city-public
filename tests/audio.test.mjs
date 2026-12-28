// The sound of the city. First the sounds themselves, which are plain arithmetic, then the whole module in a real browser: everything that
// would reach the loudspeaker is rendered by an OfflineAudioContext and measured. Nothing here is played aloud and nothing needs the internet.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bundleSource } from '../tools/bundle.mjs';
import { openLab } from '../src/audio/lab/render.mjs';
import { random } from '../src/geometry/random.js';
import { RATE, RECIPES } from '../src/audio/recipes.js';
import { biquad, filter, finish, fromDb, loudness, setLoudness, silence, toDb } from '../src/audio/synth/dsp.js';
import { placeOf, surfaceOf } from '../src/audio/places.js';
import { createWind } from '../src/audio/wind.js';
import { createSpace } from '../src/audio/space.js';
import { createSound } from '../src/audio/index.js';

const rateOf = (recipe) => Math.round(RATE * (recipe.share || 1));
const made = (name, seed) => { const recipe = RECIPES[name], rate = rateOf(recipe); return { rate, recipe, channels: finish(recipe.make(rate, random(seed))) }; };
const energy = (x) => x.reduce((sum, v) => sum + v * v, 0) / x.length;
/** Mean level of a band in dB. */
const band = (x, rate, from, to) => 10 * Math.log10(energy(filter(Float32Array.from(x), [biquad('high', from, 0.7, rate), biquad('high', from, 0.7, rate), biquad('low', to, 0.7, rate), biquad('low', to, 0.7, rate)])) + 1e-15);

// ---- the sounds ----

test('the loudness meter reads what the standard says', () => {
  const tone = silence(RATE, 2).map((_, i) => fromDb(-23) * Math.sin((2 * Math.PI * 997 * i) / RATE));
  assert.ok(Math.abs(loudness([tone], RATE).whole + 23 + 3.01) < 0.05 || Math.abs(loudness([tone, tone], RATE).whole + 23) < 0.05, `one channel ${loudness([tone], RATE).whole}, two ${loudness([tone, tone], RATE).whole}`);
});

test('every sound can be made from any seed: real numbers, no click at its ends, no hum of zero hertz', () => {
  for (const [name, { by }] of Object.entries(RECIPES)) for (const seed of by === 'whole' ? ['a'] : ['a', 'b', 'c']) {
    const { channels, rate, recipe } = made(name, `${name} ${seed}`);
    setLoudness(channels, rate, recipe.lufs, recipe.by);
    for (const x of channels) {
      let peak = 0, sum = 0, step = 0;
      for (let i = 0; i < x.length; i++) { peak = Math.max(peak, Math.abs(x[i])); sum += x[i]; if (i) step = Math.max(step, Math.abs(x[i] - x[i - 1])); }
      assert.ok(Number.isFinite(sum), `${name} ${seed}: numbers that are none`); // one of them would have spoiled the sum
      assert.ok(peak > 0.001, `${name} is silent`);
      assert.ok(toDb(peak) < -1, `${name} ${seed}: peak ${toDb(peak).toFixed(1)} dBFS`);
      assert.ok(Math.abs(sum / x.length) < 0.0005, `${name}: mean ${sum / x.length}`);
      if (by === 'whole') assert.ok(Math.abs(x[0] - x.at(-1)) <= step, `${name}: the loop has a seam`);
      else assert.ok(Math.abs(x[0]) < 0.004 && Math.abs(x.at(-1)) < 0.001, `${name}: begins at ${x[0]}, ends at ${x.at(-1)}`);
    }
  }
});

test('a sparrow chirps between 3 and 6 kHz in sweeps of 30 to 80 ms, a pigeon coos near 400 Hz', () => {
  const chirps = [];
  for (let seed = 0; seed < 14; seed++) {
    const { channels: [x], rate } = made('sparrow', `bird ${seed}`);
    assert.ok(band(x, rate, 2900, 6500) > band(x, rate, 200, 2000) + 20, 'its energy lies high');
    const { channels: [y], rate: low } = made('pigeon', `bird ${seed}`);
    assert.ok(band(y, low, 280, 560) > band(y, low, 1200, 6000) + 20, 'its energy lies low');
    // how long the sound stays within 12 dB of its top
    const hop = Math.round(rate * 0.002), level = [];
    for (let i = 0; i + hop < x.length; i += hop) level.push(energy(x.subarray(i, i + hop)));
    const top = Math.max(...level);
    let run = 0;
    for (const e of [...level, 0]) { if (e > top / 16) run++; else { if (run > 6) chirps.push(run * 2); run = 0; } }
  }
  chirps.sort((a, b) => a - b);
  const median = chirps[chirps.length >> 1];
  assert.ok(chirps.length > 40 && median >= 35 && median <= 80 && chirps.at(-1) < 125, `${chirps.length} chirps, typically ${median} ms, at most ${chirps.at(-1)} ms`);
});

test('wind falls toward the treble like pink to brown noise, and the far hum has no tone in it', () => {
  const { channels: [x], rate } = made('wind', 'w'), slope = (band(x, rate, 1400, 2800) - band(x, rate, 175, 350)) / 3;
  assert.ok(slope < -2.5 && slope > -9, `${slope.toFixed(1)} dB per octave`);
  // a motor would show as one frequency that stands out of its neighbours
  const { channels: [h], rate: r } = made('hum', 'h');
  const levels = Array.from({ length: 40 }, (_, i) => { const f = 45 * 1.05 ** i; return toDb(Math.sqrt(energy(filter(Float32Array.from(h), [biquad('band', f, 30, r)])))); });
  for (let i = 2; i < levels.length - 2; i++) { const around = (levels[i - 2] + levels[i + 2]) / 2; assert.ok(levels[i] - around < 4, `${(45 * 1.05 ** i).toFixed(0)} Hz stands out by ${(levels[i] - around).toFixed(1)} dB`); }
});

test('the wind comes in slow waves and never stands still', () => {
  const wind = createWind(random('weather')), values = Array.from({ length: 6000 }, (_, i) => wind.at(i * 0.1));
  assert.ok(values.every((v) => v >= 0 && v <= 1));
  assert.ok(Math.max(...values) > 0.75 && Math.min(...values) < 0.2, 'gusts and lulls');
  let fastest = 0;
  for (let i = 1; i < values.length; i++) fastest = Math.max(fastest, Math.abs(values[i] - values[i - 1]) * 10);
  assert.ok(fastest < 1.2, `changes by ${fastest.toFixed(2)} a second`);
  // Waves that come evenly are surf. Of the pauses between two gusts the long ones must be many times as long as the short ones.
  const hour = createWind(random('an hour')), x = Array.from({ length: 7200 }, (_, i) => hour.at(i / 2)), tops = [];
  for (let i = 4; i < x.length - 4; i++) if (x[i] > 0.55 && x[i] === Math.max(...x.slice(i - 4, i + 5)) && i / 2 - (tops.at(-1) ?? -9) > 4) tops.push(i / 2);
  const pauses = tops.slice(1).map((t, i) => t - tops[i]).sort((a, b) => a - b), at = (q) => pauses[Math.floor(q * pauses.length)];
  assert.ok(at(0.9) / at(0.1) > 4, `pauses of ${at(0.1)} to ${at(0.9)} s`);
});

test('places and grounds are understood by the names the rest of the city uses', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-audio-'));
  try {
    await bundleSource(`export { ARMS, SQUARE, placeName, along } from './src/world/plan.js';`, path.join(dir, 'plan.mjs'), { platform: 'node' });
    const { ARMS, placeName, along } = await import(path.join(dir, 'plan.mjs'));
    for (const arm of Object.values(ARMS)) {
      const p = along(arm.id, 40, 8);
      assert.equal(placeOf(placeName(p.x, p.z)), arm.id);
      assert.equal(placeOf(arm.id), arm.id);
      assert.equal(placeOf(arm), arm.id);
    }
    assert.equal(placeOf(placeName(0, 0)), 'square');
    for (const odd of [undefined, null, '', 7, {}, 'Nowhere']) assert.equal(placeOf(odd), 'square');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  assert.deepEqual(['stone', 'asphalt', 'wood', 'leaves', 'granite', 'wood_varnished', 'fallen leaves', undefined, 9].map(surfaceOf), ['stone', 'asphalt', 'wood', 'leaves', 'stone', 'wood', 'leaves', 'stone', 'stone']);
});

test('left and right are those of the camera', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-audio-'));
  try {
    await bundleSource(`export { createCameraRig } from './src/player/camera.js'; export { PerspectiveCamera, Vector3 } from 'three/webgpu';`, path.join(dir, 'camera.mjs'), { platform: 'node' });
    const { createCameraRig, PerspectiveCamera, Vector3 } = await import(path.join(dir, 'camera.mjs'));
    const rig = createCameraRig({ camera: new PerspectiveCamera(), walker: { position: new Vector3(), heading: 0, speed: 0 }, open: () => true }), space = createSpace(null, null);
    for (rig.yaw = -7; rig.yaw < 7; rig.yaw += 0.7) {
      space.listen({ x: 4, y: 0, z: -9, heading: rig.yaw });
      const right = rig.right(), ahead = rig.forward(), hear = (way, metres) => space.direction({ position: { x: 4 + way.x * metres, y: 1.6, z: -9 + way.z * metres } });
      assert.ok(hear(right, 5).pan > 0.7 && hear(right, -5).pan < -0.7, `what is on the right of the picture sounds from the right, yaw ${rig.yaw.toFixed(1)}`);
      assert.ok(Math.abs(hear(ahead, 5).pan) < 1e-6 && hear(ahead, 5).behind < 1e-6 && hear(ahead, -5).behind > 0.99, 'ahead is ahead');
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('without a browser, and before start, everything is harmless', async () => {
  const sound = createSound();
  sound.update(); sound.update({ position: null, heading: NaN, place: 3 }); sound.set(); sound.set({ on: 1, volume: 'loud' }); sound.set({ volume: 0.5 });
  assert.equal(sound.step(), 0);
  assert.equal(sound.play('door'), 0);
  assert.equal(sound.state, 'waiting');
  assert.deepEqual(await sound.start(), { ok: false, message: 'This browser cannot make sound.' });
  sound.close();
});

// ---- the city, listened to ----

const lab = await openLab();
test.after(() => lab.close());
/** Runs code in the page. `L` is the lab: render(), facts(), walk(), dsp. */
const inPage = (code) => lab.page.eval(`(async () => { const L = lab, N = 0, E = -Math.PI / 2, S = Math.PI; // looking north, east, south
  const spot = { square: [2, 12], timeline: [3, -62], com: [60, 6], org: [-62, -6], localhost: [6, 70] };
  const stand = (place, heading = N, inside = false) => ({ position: { x: spot[place][0], y: 0.15, z: spot[place][1] }, heading, place, speed: 0, inside });
  // How far apart the two channels' colours lie: the level above 2 kHz against the level below 500 Hz.
  const bright = (x) => { const e = (f) => { const y = L.dsp.filter(Float32Array.from(x), f); let s = 0; for (const v of y) s += v * v; return 10 * Math.log10(s + 1e-12); }; return e([L.dsp.biquad('high', 2000, 0.7, L.RATE)]) - e([L.dsp.biquad('low', 500, 0.7, L.RATE)]); };
  // Without the street: only what is asked for is made and heard.
  const alone = async (seconds, script, at = () => stand('com')) => L.render({ seconds, at, script, alone: true });
  // Renders run side by side; each has a thread of its own.
  const both = async (names, make) => Object.fromEntries(await Promise.all(names.map(async (n) => [n, await make(n)])));
  ${code} })()`);

test('the street is quiet: -30 to -35 LUFS, peaks far below -6 dBFS, Localhost Lane the quietest', async () => {
  const facts = await inPage(`return both(Object.keys(spot), async (p) => L.facts(await L.render({ seconds: 26, seed: 'test', at: () => stand(p) }), 4));`);
  for (const [place, f] of Object.entries(facts)) {
    assert.equal(f.wrong, 0, `${place}: numbers that are none`);
    assert.ok(f.whole > -36.5 && f.whole < -29, `${place}: ${f.whole.toFixed(1)} LUFS`);
    assert.ok(f.peak < -9, `${place}: peak ${f.peak.toFixed(1)} dBFS`);
    assert.ok(Math.abs(f.dc) < 0.0005, `${place}: mean ${f.dc}`);
    if (place !== 'localhost') assert.ok(f.whole > facts.localhost.whole + 0.5, `${place} ${f.whole.toFixed(1)}, Localhost Lane ${facts.localhost.whole.toFixed(1)}`);
  }
});

test('even when everything happens by itself at once, the street stays under -6 dBFS', async () => {
  const f = await inPage(`const all = ['sparrow', 'pigeon', 'bicycle', 'flap', 'bell'];
    const script = [3, 5, 7].flatMap((t) => all.map((n, i) => [t + i * 0.11, (s) => { if (n === 'bell') s.engine.life.toll(t, 12); else for (let k = 0; k < 3; k++) s.engine.life.happen(n, t, {}); }]));
    return L.facts(await L.render({ seconds: 14, seed: 'crowded', at: () => stand('timeline'), script }));`);
  assert.equal(f.wrong, 0);
  assert.ok(f.peak < -6, `peak ${f.peak.toFixed(1)} dBFS`);
});

test('steps lie about 7 dB above the street, are never alike, and have a heel and a toe 60 to 120 ms apart', async () => {
  const r = await inPage(`const out = await both(['stone', 'asphalt', 'wood', 'leaves'].flatMap((s) => [s + 2.5, s + 6.2]), async (n) => { const surface = n.slice(0, -3), speed = Number(n.slice(-3));
      const script = L.walk(0.5, 6.3, speed, surface, 0.45), [l, r] = await alone(6.8, script), x = l.map((v, i) => v + r[i]);
      // energy in windows of 4 ms; the two strongest rises of every step
      const hop = L.RATE * 0.004, level = []; for (let i = 0; i + hop < x.length; i += hop) { let s = 0; for (let j = i; j < i + hop; j++) s += x[j] * x[j]; level.push(10 * Math.log10(s / hop + 1e-9)); }
      const gaps = script.map(([t]) => { const from = Math.floor((t * L.RATE) / hop); const rise = (i) => Math.max(level[i], level[i + 1]) - Math.max(level[i - 1], level[i - 2], level[i - 3]); let heel = from, toe = 0, best = 3;
        for (let i = from; i < from + 6; i++) if (rise(i) > rise(heel)) heel = i;
        for (let i = heel + 12; i < heel + 33; i++) if (rise(i) > best) { best = rise(i); toe = i; }
        return toe ? (toe - heel) * 4 : 0; });
      return { ...L.facts([l, r], 0.5, 6.3), gaps };
    });
    const street = L.facts(await L.render({ seconds: 20, seed: 'test', at: () => stand('com') }), 4); return { out, street };`);
  for (const [name, f] of Object.entries(r.out)) {
    assert.equal(f.wrong, 0);
    assert.ok(f.loudest - r.street.whole > 4 && f.loudest - r.street.whole < 13.5, `${name}: ${(f.loudest - r.street.whole).toFixed(1)} dB above the street`);
    assert.ok(f.peak < -1.5, `${name}: peak ${f.peak.toFixed(1)}`);
    const seen = f.gaps.filter(Boolean), good = seen.filter((g) => g >= 52 && g <= 124);
    assert.ok(seen.length >= f.gaps.length * 0.6, `${name}: the second transient is seen in ${seen.length} of ${f.gaps.length} steps`);
    assert.ok(good.length >= seen.length * 0.75, `${name}: ${f.gaps} ms`);
  }
  const mean = (g) => g.filter(Boolean).reduce((a, b) => a + b, 0) / g.filter(Boolean).length;
  assert.ok(mean(r.out['stone2.5'].gaps) > mean(r.out['stone6.2'].gaps) + 15, 'closer together when running');
  assert.ok(new Set(r.out['stone2.5'].gaps).size > 2, 'no two steps are alike');
});

test('off is silence to the last bit, and neither switching nor starting clicks', async () => {
  const r = await inPage(`const x = await L.render({ seconds: 22, seed: 'switch', at: () => stand('square'), script: [
      [6, (s) => s.set({ on: false })], [8, (s) => s.play('door')], [8.2, (s) => s.step()], [9, (s) => s.set({ on: true })],
      // somebody who cannot decide: in the middle of a fade, again and again
      ...Array.from({ length: 14 }, (_, i) => [13 + i * 0.07, (s) => s.set({ on: i % 2 === 1, volume: i % 3 ? 1 : 0.3 })]), [14.1, (s) => s.set({ on: true, volume: 1 })], [17, (s) => s.set({ volume: 0.5 })], [19, (s) => s.set({ volume: 0 })]] });
    return { start: L.facts(x, 0, 1), before: L.facts(x, 4, 6), fade: L.facts(x, 5.98, 7.2), off: L.facts(x, 7.2, 8.95), again: L.facts(x, 8.95, 10), back: L.facts(x, 11, 13), restless: L.facts(x, 12.98, 14.5), steady: L.facts(x, 15, 17), half: L.facts(x, 17.8, 19), none: L.facts(x, 20.5, 22) };`);
  assert.ok(r.off.silent, `while off the peak is ${r.off.peak}`);
  assert.ok(r.none.peak < -100, `volume 0 leaves ${r.none.peak} dBFS`);
  const usual = Math.max(r.before.jump, r.back.jump, r.steady.jump);
  for (const [when, f] of Object.entries({ start: r.start, fade: r.fade, again: r.again, restless: r.restless })) assert.ok(f.jump <= usual * 1.25, `${when}: a jump of ${f.jump.toFixed(4)}, usual are ${usual.toFixed(4)}`);
  assert.ok(Math.abs(r.back.whole - r.before.whole) < 6, 'the street is as loud as before');
  assert.ok(r.steady.whole - r.half.whole > 7, 'half the volume is much quieter');
});

test('an open page shuts the street out: quieter and duller; the door in your hand stays clear', async () => {
  const r = await inPage(`const at = (inside) => () => stand('square', N, inside), [open, shut] = await Promise.all([false, true].map((i) => L.render({ seconds: 12, seed: 'glass', at: at(i) })));
    const door = async (inside) => L.facts(await alone(4, [[0.5, (s) => s.play('door', { position: { x: 61, y: 1.5, z: 8 } })]], () => stand('com', N, inside)));
    return { open: L.facts(open, 3), shut: L.facts(shut, 3), brightOpen: bright(open[0]), brightShut: bright(shut[0]), door: await door(false), doorInside: await door(true) };`);
  assert.ok(r.open.whole - r.shut.whole > 7, `${(r.open.whole - r.shut.whole).toFixed(1)} dB quieter`);
  assert.ok(r.brightOpen - r.brightShut > 10, `${(r.brightOpen - r.brightShut).toFixed(1)} dB duller`);
  assert.ok(Math.abs(r.door.loudest - r.doorInside.loudest) < 1.5, `the door: ${r.door.loudest.toFixed(1)} and ${r.doorInside.loudest.toFixed(1)}`);
});

test('things are heard where they are: left, right, near and far', async () => {
  const r = await inPage(`const from = async (x, z, heading) => { const f = L.facts(await alone(3, [[0.4, (s) => s.play('talk', { position: { x, y: 1.6, z } })]], () => ({ position: { x: 0, y: 0, z: -60 }, heading, place: 'timeline' }))); return { side: f.right - f.left, loud: f.loudest }; };
    const where = { eastFacingNorth: [6, -60, N], westFacingNorth: [-6, -60, N], eastFacingSouth: [6, -60, S], northFacingEast: [0, -66, E], ahead: [0, -64, N], near: [0, -62, N], far: [0, -90, N], gone: [0, 90, N] };
    return both(Object.keys(where), (n) => from(...where[n]));`);
  assert.ok(r.eastFacingNorth.side > 4, `east, facing north: right by ${r.eastFacingNorth.side.toFixed(1)} dB`);
  assert.ok(r.westFacingNorth.side < -4);
  assert.ok(r.eastFacingSouth.side < -4, 'turned round, it is on the left');
  assert.ok(r.northFacingEast.side < -4, 'north is left of somebody who looks east');
  assert.ok(Math.abs(r.ahead.side) < 1.5, 'straight ahead is in the middle');
  assert.ok(r.near.loud - r.far.loud > 12, `far away is quiet: ${(r.near.loud - r.far.loud).toFixed(1)} dB`);
  assert.ok(r.gone.loud < -90, 'and 150 m away it is gone');
});

test('every name in play() is heard, soft, and different each time; names that do not exist are not', async () => {
  const r = await inPage(`const out = await both(L.NAMES, async (name) => { const lengths = [], x = await alone(name === 'arrive' || name === 'bell' ? 11 : 7, [[0.3, (s) => lengths.push(s.play(name))]]); return { ...L.facts(x), seconds: lengths[0] }; });
    const twice = await alone(8, [[0.3, (s) => s.play('refuse')], [4.3, (s) => s.play('refuse')]]); let same = 0, all = 0; for (let i = 0; i < L.RATE; i++) { const a = twice[0][0.3 * L.RATE + i], b = twice[0][4.3 * L.RATE + i]; same += (a - b) ** 2; all += a * a + b * b; }
    const nothing = await alone(2, [[0.3, (s) => { lengths = [s.play('trumpet'), s.play(), s.play(null, null), s.play('constructor'), s.play('door', { position: { x: NaN }, volume: NaN }), s.play('door', { volume: 0 })]; }]]); var lengths;
    return { out, different: same / all, lengths };`);
  for (const [name, f] of Object.entries(r.out)) {
    assert.equal(f.wrong, 0, name);
    assert.ok(f.seconds > 0.3 && f.seconds < 12, `${name}: ${f.seconds} s`);
    assert.ok(f.loudest > -52 && f.loudest < -17, `${name}: ${f.loudest.toFixed(1)} LUFS`);
    assert.ok(f.peak < -3, `${name}: peak ${f.peak.toFixed(1)} dBFS`);
  }
  assert.ok(r.different > 0.5, 'the second time is another recording');
  assert.deepEqual(r.lengths.slice(0, 4), [0, 0, 0, 0]);
  assert.ok(r.lengths[4] > 1, 'a door without a place is still a door');
});

test('the church strikes the hour, once, with the right number of strokes', async () => {
  const strokes = await inPage(`const heard = []; let hooked = false;
    // the clock passes three in the afternoon after four seconds
    await L.render({ seconds: 20, seed: 'hour', at: () => stand('square'), clock: (t) => new Date(2026, 9, 24, 14, 59, 56 + t), script: [[0.1, (s) => { const { space } = s.engine, play = space.play; space.play = (b, o) => { if (o.far && o.echo === 0) heard.push(o.at); return play(b, o); }; }]] });
    return heard;`);
  assert.equal(strokes.length, 3, `${strokes}`);
  assert.ok(strokes[0] > 3.9 && strokes[0] < 4.5);
  for (let i = 1; i < 3; i++) assert.ok(strokes[i] - strokes[i - 1] > 2.3 && strokes[i] - strokes[i - 1] < 3.1);
});

test('nonsense in the arguments never reaches the loudspeaker', async () => {
  const f = await inPage(`const odd = [undefined, null, NaN, Infinity, -1, 'x', {}, []]; const script = odd.flatMap((v, i) => [[0.3 + i * 0.4, (s) => { s.update({ position: v, heading: v, place: v, speed: v, inside: v }); s.update({ position: { x: v, y: v, z: v } }); s.step(v, v); s.play('talk', { position: v, volume: v, seconds: v }); s.play('talk', v); s.set({ volume: v === -1 ? 1 : v }); s.set(v ?? undefined); }]]);
    const x = await L.render({ seconds: 6, at: () => ({}), script }); return L.facts(x);`);
  assert.equal(f.wrong, 0);
  assert.ok(f.peak < -1);
});

test('for real: it starts, rests completely while off, and comes back', async () => {
  const r = await inPage(`const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), until = async (yes, ms = 5000) => { for (const end = performance.now() + ms; !yes() && performance.now() < end;) await wait(15); }; let made = 0; const Real = window.AudioContext; window.AudioContext = class extends Real { constructor(...a) { super(...a); made++; } };
    try {
      const quiet = L.createSound(); quiet.set({ on: false }); quiet.update({ place: 'square' }); quiet.step(); quiet.play('door'); const none = made; const off = await quiet.start(); const still = made; quiet.close();
      let looks = 0; const s = L.createSound({ clock: () => { looks++; return new Date(); } }), started = await s.start(), step = s.step('stone', 2.5), door = s.play('door'), t0 = s.engine.context.currentTime; await until(() => s.engine.context.currentTime > t0 + 0.1);
      const runs = s.engine.context.currentTime > t0; await until(() => !s.engine.bank.busy, 9000); const counted = looks; await until(() => looks > counted + 1, 3000); const alone = looks > counted + 1; s.set({ on: false }); await until(() => s.engine.context.state === 'suspended'); await wait(100); const state = s.engine.context.state, t1 = s.engine.context.currentTime; const last = looks; s.update({ place: 'com' }); await wait(500); const rests = looks === last;
      const frozen = s.engine.context.currentTime === t1, voices = s.engine.space.count, busy = s.play('door'); s.set({ on: true }); await until(() => s.engine.context.state === 'running' && s.engine.context.currentTime > t1);
      const back = s.engine.context.state, moves = s.engine.context.currentTime > t1; const c = s.engine.context;
      // the browser takes the sound away for a while: what happens in that time is not saved up to burst out later
      await wait(1050); await c.suspend(); const held = [s.state, s.play('door'), s.step()]; document.dispatchEvent(new Event('keydown')); await until(() => s.state === 'running'); const freed = [s.state, s.play('door') > 1]; s.close(); await until(() => c.state === 'closed');
      // a page that is opened in a tab behind the others: nothing is built until somebody looks at it, and then it is there
      let seen = 'hidden'; Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => seen }); const look = (how) => { seen = how; document.dispatchEvent(new Event('visibilitychange')); };
      const h = L.createSound(), behind = await h.start(), before = h.state; look('visible'); await until(() => h.state === 'running'); const shown = h.state; look('hidden'); await until(() => h.engine?.context.state === 'suspended'); const away = h.engine?.context.state; h.close(); delete document.visibilityState;
      return { none, off, still, started, step, door, runs, alone, rests, state, frozen, voices, busy, back, moves, held, freed, closed: c.state, made, behind, before, shown, away };
    } finally { window.AudioContext = Real; }`);
  assert.equal(r.none, 0, 'nothing is opened before start');
  assert.deepEqual(r.off, { ok: true, message: 'The sound is switched off.' });
  assert.equal(r.still, 0, 'nor while the sound is off');
  assert.deepEqual(r.started, { ok: true, message: '' });
  assert.ok(r.step >= 0.06 && r.step <= 0.12 && r.door > 1, `step ${r.step}, door ${r.door}`);
  assert.ok(r.runs);
  assert.equal(r.state, 'suspended');
  assert.ok(r.alone, 'a page too busy to call update() does not stop the wind');
  assert.ok(r.frozen, 'the audio clock stands still');
  assert.ok(r.rests, 'and nothing is worked out while the sound is off');
  assert.equal(r.voices, 0);
  assert.equal(r.busy, 0);
  assert.equal(r.back, 'running');
  assert.ok(r.moves);
  assert.deepEqual(r.held, ['suspended', 0, 0]);
  assert.deepEqual(r.freed, ['running', true], 'the next key press brings the sound back');
  assert.equal(r.closed, 'closed');
  assert.equal(r.made, 2, 'one for each of the two that were heard');
  assert.deepEqual([r.behind.ok, r.before, r.shown, r.away], [true, 'off', 'running', 'suspended'], 'a page behind other tabs is silent, sounds when shown, and rests when hidden again');
  assert.deepEqual(lab.page.errors(), [], 'the page reported errors');
});
