// Every sound of the city: how it is made and how loud it is. Loudness is in LUFS, the unit of loudness meters: 'whole' is the average of
// something that goes on, 'loudest' the loudest eighth of a second of something that happens. The street itself lies near -32.
import { add, edges, hill, setLoudness, silence } from './synth/dsp.js';
import { farHum, gusts, leaves } from './synth/air.js';
import { babble, murmur } from './synth/voices.js';
import { bicycleBell, churchBell, shopBell } from './synth/bells.js';
import { doorAir, doorShuts, latch, lockedDoor, stone } from './synth/impacts.js';
import { chalkLine, pageLifts, posters, sleeve, unroll } from './synth/paper.js';
import { pigeon, sparrow } from './synth/birds.js';
import { footfall, SURFACES } from './synth/steps.js';
import { handshake } from './synth/modem.js';
import { SPACES, answer } from './synth/echo.js';

/** Samples a second. Nothing here sounds above 9000 Hz, so 32000 are enough, and everything costs a third less than with 48000. */
export const RATE = 32000;

/** Each piece is brought to its own loudness before it is laid over the others. */
const lay = (out, rate, piece, at, lufs) => add(out, rate, setLoudness([piece], rate, lufs)[0], at);

function* shopDoor(rate, rng) {
  const out = silence(rate, 2.5);
  lay(out, rate, latch(rate, rng), 0.01, -22);
  lay(out, rate, doorAir(rate, rng, 0.55), 0.09, -34);
  yield;
  const [bell] = yield* shopBell(rate, rng, { nods: rng.int(7, 10) });
  yield;
  lay(out, rate, bell, 0.13, -23.5);
  return [out];
}
function* backOutside(rate, rng) {
  const out = silence(rate, 1.6);
  lay(out, rate, doorAir(rate, rng, 0.52), 0, -32);
  lay(out, rate, doorShuts(rate, rng), 0.5, -21);
  lay(out, rate, latch(rate, rng, { firm: 0.8 }), 0.524, -24); // the bolt snaps in just after the wood
  yield;
  return [out]; // the shop bell stays inside: through a door only its lowest tone is left, and that is a beep
}
/** A house rises in `seconds`: stones find their places, most of them half-way up, and the last thing is the whole weight coming to rest. */
function* building(rate, rng, seconds = 1.4) {
  const out = silence(rate, seconds + 1.6), stones = 13;
  for (let i = 0; i < stones; i++) {
    const k = (i + rng.range(0.15, 0.85)) / stones, at = seconds * (0.5 + Math.sign(k - 0.5) * 0.5 * Math.abs(2 * k - 1) ** 1.35) * 0.86;
    lay(out, rate, stone(rate, rng, rng.range(0.1, 0.75)), at, -27 + 5 * hill(-0.3, 0.5, 1.2, k) + rng.range(-2.5, 1.5));
    yield;
  }
  lay(out, rate, stone(rate, rng, 1), seconds - 0.5, -20.5);
  yield;
  const [memory] = yield* handshake(rate, rng, seconds + 1.5);
  yield;
  lay(out, rate, memory, 0.05, -36);
  yield;
  return [edges(out, rate, 0.004, 0.3)];
}
function* sparrowTalks(rate, rng) {
  const chirp = sparrow(rng), count = rng.int(3, 10), pace = rng.range(0.24, 0.5), out = silence(rate, 0.4 + count * pace * 1.35 + 0.3);
  for (let i = 0, t = 0.02; i < count; i++) { add(out, rate, chirp(rate), t, rng.range(0.55, 1)); t += pace * (rng.chance(0.15) ? rng.range(1.6, 2.4) : rng.range(0.85, 1.2)); if (t > out.length / rate - 0.3) break; yield; }
  return [out];
}
function* pigeonCalls(rate, rng) {
  const coo = pigeon(rng), times = rng.int(2, 4), out = silence(rate, times * 1.75 + 0.2);
  for (let i = 0; i < times; i++) { add(out, rate, coo(rate), 0.02 + i * rng.range(1.6, 1.72), rng.range(0.8, 1)); yield; }
  return [out];
}
/** Seconds of a poster that a gust gets hold of. */
function* flap(rate, rng) { const [x] = yield* posters(rate, rng, { seconds: 1.6 }); return [edges(x, rate, 0.25, 0.7)]; }

const once = (make) => function* (rate, rng, seconds) { return [make(rate, rng, seconds)]; };

/** name: { make, lufs, by, share (of RATE, for sounds without anything high), keep (how many different ones lie ready) } */
export const RECIPES = {
  // what is always there
  hum: { make: farHum, lufs: -39, by: 'whole', share: 1 / 4 },
  wind: { make: gusts, lufs: -37, by: 'whole', share: 1 / 4 },
  leaves: { make: leaves, lufs: -37, by: 'whole' },
  fewLeaves: { make: (rate, rng) => leaves(rate, rng, { ticks: 24, dry: -5, restless: 0.95, dark: -7, seconds: 17 }), lufs: -40, by: 'whole' },
  voices: { make: babble, lufs: -40, by: 'whole', share: 1 / 2 },
  posters: { make: posters, lufs: -37, by: 'whole' },
  // what happens by itself
  sparrow: { make: sparrowTalks, lufs: -29 },
  pigeon: { make: pigeonCalls, lufs: -31, share: 1 / 2 },
  flap: { make: flap, lufs: -31 },
  bicycle: { make: bicycleBell, lufs: -38, share: 1 / 2 },
  church: { make: churchBell, lufs: -36, share: 1 / 2 },
  // what you do
  door: { make: shopDoor, lufs: -22 },
  outside: { make: backOutside, lufs: -21 },
  paper: { make: once(unroll), lufs: -25 },
  build: { make: building, lufs: -20.5 },
  page: { make: once(pageLifts), lufs: -28 },
  talk: { make: once(murmur), lufs: -27, share: 1 / 2 },
  wave: { make: once(sleeve), lufs: -31 },
  line: { make: once(chalkLine), lufs: -29 },
  refuse: { make: once(lockedDoor), lufs: -24 },
};
for (const surface of SURFACES) for (const part of ['heel', 'toe']) {
  RECIPES[`${surface}-${part}`] = { make: once((rate, rng) => footfall(rate, rng, surface, part)), lufs: part === 'heel' ? -25 : -29.5, keep: 8 };
}

/** The echo of a place, as an impulse response. It is not levelled: how much comes back is part of the place. */
export const echoOf = (space, rng) => answer(RATE, rng, SPACES[space]);
