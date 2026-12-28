// The sound of the city, all of it made in code. createSound() is silent and costs nothing until start(), which has to follow a click or a
// key press because browsers allow no sound before that. Every call is harmless at any time: before start(), while the sound is off, with
// half its arguments missing.
import { random } from '../geometry/random.js';
import { clamp, fromDb, mix, smooth } from './synth/dsp.js';
import { RATE } from './recipes.js';
import { aim, createGraph } from './graph.js';
import { createAmbience } from './ambience.js';
import { createBank } from './bank.js';
import { createLife } from './life.js';
import { NAMES, createMoments } from './moments.js';
import { createSpace } from './space.js';
import { createWind } from './wind.js';
import { placeOf, surfaceOf } from './places.js';

const WALK = 2.5; // m/s, see player/walker.js
const FADE_IN = 0.12, FADE_OUT = 0.08; // seconds for two thirds of the way
const ASLEEP = 1; // seconds after switching off until the audio thread stops
const PATIENCE = 1000; // milliseconds a browser may take to begin after it was asked
const ALONE = 400; // milliseconds without a call after which the city looks after itself
const FIRST = ['hum', 'wind', 'stone-heel', 'stone-toe', 'leaves', 'page', 'fewLeaves', 'line', 'asphalt-heel', 'asphalt-toe', 'voices'];

const number = (x, fallback) => (Number.isFinite(x) ? x : fallback);

/** @param {{context?:BaseAudioContext, seed?:string, clock?:()=>Date, idle?:Function, street?:boolean}} o all of them only for tests: another context to
 *  play into, a seed that repeats the same hour, the time of day, when the browser has a moment to spare, and street: false for nothing
 *  that sounds by itself */
export function createSound({ context: given = null, seed = `${Date.now()}`, clock = () => new Date(), idle, street = true } = {}) {
  let on = true, volume = 1, started = false, hidden = false, city = null, sleep = 0, pulse = 0, asked = 0, foot = 1, stepped = -1, ticked = -1;
  const here = { x: 0, y: 0.15, z: 0, heading: 0, place: 'square', inside: false }, unknown = new Set();
  const page = given || typeof document === 'undefined' ? null : document;
  const wanted = () => started && on && !hidden;

  function build() {
    const context = given || new AudioContext({ latencyHint: 'playback', sampleRate: RATE });
    const rng = random(seed), graph = createGraph(context, rng), wind = createWind(random(`${seed} wind`));
    const bank = createBank({ context, rng, idle, onReady: () => tick(true) }), space = createSpace(context, graph);
    if (street) for (const name of FIRST) bank.want(name, name.includes('-') ? 3 : 1);
    const ambience = street ? createAmbience({ context, bank, graph, space, wind, rng }) : null, life = createLife({ bank, space, wind, rng, clock, street });
    const moments = createMoments({ bank, space, life, graph, rng });
    if (street) { moments.prepare(); life.prepare(); }
    return { context, rng, graph, bank, space, ambience, life, moments };
  }

  /** One look at the city. Everything is timed by the context's own clock. While the graphics chip is too busy for a picture, at the
   *  beginning for instance, nobody calls update(); then a timer does, or the wind would stand still in the middle of a gust. */
  function tick(now_ = false) {
    if (!city || !wanted()) return;
    const { context, graph, space, ambience, life, moments } = city, now = context.currentTime;
    if (!now_ && now - ticked < 0.035) return;
    if (ticked < 0) aim(graph.always.gain, 1, now, 0.9); // the street comes up slowly
    ticked = now;
    clearTimeout(pulse);
    if (!given) pulse = setTimeout(() => tick(true), ALONE);
    space.listen(here);
    if (!moments.opening) graph.glass(here.inside, now);
    graph.answer(here.place === 'square' ? 'square' : 'street', now);
    ambience?.tick(now, here.place);
    life.tick(now, here.place);
    moments.tick(now);
    space.follow(now);
  }

  /** Brings the loudspeaker to what is wanted now: always from where it is, so nothing clicks however fast somebody changes their mind. */
  function settle() {
    if (!city) return;
    const { context, graph, bank, space, moments } = city, now = context.currentTime, gain = graph.volume.gain;
    clearTimeout(sleep);
    clearTimeout(pulse);
    gain.cancelScheduledValues(now);
    aim(gain, wanted() ? volume * volume : 0, now, wanted() ? FADE_IN : FADE_OUT);
    bank.open(wanted());
    if (wanted()) { wake(); tick(true); return; }
    gain.setValueAtTime(0, now + 12 * FADE_OUT);
    moments.drop();
    space.hush(now + 6 * FADE_OUT);
    if (!given) sleep = setTimeout(() => { if (!wanted()) context.suspend().catch(() => {}); }, ASLEEP * 1000);
  }

  // A browser may refuse to begin, or stop the sound by itself (a phone call). The next touch brings it back.
  const silent = () => !given && city.context.state !== 'running';
  const wake = () => { if (silent()) { asked = performance.now(); city.context.resume().catch(() => {}); } };
  const touched = () => { if (city && wanted()) wake(); };
  /** Is anybody listening? While the browser holds the sound back its clock stands still, and everything asked for in that time would be
   *  heard at once when it goes on. */
  const listening = () => city && wanted() && !(silent() && performance.now() - asked > PATIENCE);
  const looked = () => { hidden = page.visibilityState === 'hidden'; if (city) settle(); else begin(); };

  /** Resolves with { ok, message } as soon as it is known whether anything can be heard; never waits longer than a moment. */
  async function heard() {
    if (!on) return { ok: true, message: 'The sound is switched off.' };
    const { context } = city;
    if (given || context.state === 'running') return { ok: true, message: '' };
    const running = await new Promise((done) => {
      const seen = () => { if (context.state === 'running') finish(true); }, late = setTimeout(() => finish(false), 1500);
      const finish = (ok) => { clearTimeout(late); context.removeEventListener('statechange', seen); done(ok); };
      context.addEventListener('statechange', seen);
    });
    return running || !on ? { ok: true, message: '' } : { ok: false, message: 'The browser holds the sound back until your next click or key press.' };
  }

  function begin() {
    if (city || !wanted()) return null;
    if (!given && typeof AudioContext === 'undefined') return 'This browser cannot make sound.';
    try { city = build(); } catch (error) { console.warn(`The city stays silent: ${error.message}`); return 'The sound could not be started.'; }
    settle();
    return null;
  }

  return {
    async start() {
      if (!started) {
        started = true;
        page?.addEventListener('visibilitychange', looked);
        for (const kind of ['pointerdown', 'keydown']) page?.addEventListener(kind, touched, { capture: true, passive: true });
        hidden = page?.visibilityState === 'hidden';
      }
      const problem = begin();
      if (problem) return { ok: false, message: problem };
      return city ? heard() : { ok: true, message: 'The sound is switched off.' };
    },

    /** Where you are; call it a few times a second or every frame. heading: where the camera looks, its yaw (0 is north, PI / 2 west), not
     *  the heading of the walker. A `speed` may be given too, but nothing here needs it: steps are heard when step() is called. */
    update({ position, heading, place, inside } = {}) {
      here.x = number(position?.x, here.x);
      here.y = number(position?.y, here.y);
      here.z = number(position?.z, here.z);
      here.heading = number(heading, here.heading);
      if (place !== undefined && place !== null) here.place = placeOf(place);
      if (inside !== undefined) here.inside = Boolean(inside);
      tick();
    },

    /** One footfall: the heel, then the ball of the foot, closer together when you run. */
    step(surface = 'stone', speed = WALK) {
      if (!listening()) return 0;
      const { context, rng, bank, space } = city, now = context.currentTime, pace = Math.abs(number(speed, WALK));
      if (now - stepped < 0.1 && stepped >= 0) return 0;
      stepped = now;
      foot = -foot; // one foot is always a little heavier than the other
      const kind = surfaceOf(surface), run = smooth(3.2, 5.2, pace);
      const loud = 0.5 * run - 3.5 * (1 - smooth(0.6, 2.2, pace)) + (foot > 0 ? 0 : -1.4) + rng.range(-1.2, 1.2), gap = mix(rng.range(0.086, 0.112), rng.range(0.061, 0.07), run);
      const common = { near: true, echo: 1, pan: 0.09 * foot };
      space.play(bank.take(`${kind}-heel`), { ...common, at: now + 0.004, gain: fromDb(loud), rate: rng.range(0.94, 1.06) });
      space.play(bank.take(`${kind}-toe`), { ...common, at: now + 0.004 + gap, gain: fromDb(loud + rng.range(-1, 1)), rate: rng.range(0.94, 1.06) });
      return gap;
    },

    /** Plays one of NAMES once. position {x, y, z}: where it happens; volume 0..1 (up to 2); seconds: how long 'line' and 'build' take.
     *  @returns {number} how many seconds it lasts, 0 if nothing is heard */
    play(name, options) {
      if (!NAMES.includes(name)) { if (!unknown.has(name)) { unknown.add(name); console.warn(`There is no sound called "${name}".`); } return 0; }
      if (!listening()) return 0;
      const { position, volume: loud, seconds } = options || {}, at = position && Number.isFinite(position.x) && Number.isFinite(position.z) ? { x: position.x, y: number(position.y, 1.4), z: position.z } : null;
      city.space.listen(here);
      return city.moments.play(name, city.context.currentTime, { position: at, volume: clamp(number(loud, 1), 0, 2), seconds: seconds > 0.3 && seconds < 20 ? seconds : undefined });
    },

    /** on: true or false; volume: 0..1. Both glide. */
    set({ on: next, volume: loud } = {}) {
      if (next !== undefined) on = Boolean(next);
      if (Number.isFinite(loud)) volume = clamp(loud, 0, 1);
      if (!city) begin(); else settle();
    },

    /** 'waiting' (before start), 'off', 'running' or 'suspended' (the browser holds it back). */
    get state() { return !started ? 'waiting' : !wanted() || !city ? 'off' : given ? 'running' : city.context.state === 'running' ? 'running' : 'suspended'; },
    /** For tools and tests. */
    get engine() { return city; },
    /** Gives everything back. */
    close() {
      started = false;
      clearTimeout(sleep);
      clearTimeout(pulse);
      page?.removeEventListener('visibilitychange', looked);
      for (const kind of ['pointerdown', 'keydown']) page?.removeEventListener(kind, touched, { capture: true });
      if (city && !given && city.context.state !== 'closed') city.context.close().catch(() => {});
      city?.bank.open(false);
      city = null;
    },
  };
}
