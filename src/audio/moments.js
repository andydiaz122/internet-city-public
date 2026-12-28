// The sounds of what you do and what the city does for you: play('door'), play('build')...
import { fromDb } from './synth/dsp.js';

// near: it is in your hands, so the glass of an open page does not dull it, and it is never lost in the distance.
const MOMENTS = {
  door: { near: true, reach: 3, least: 0.45, echo: 0.35 },
  outside: { near: true, reach: 3, least: 0.45, echo: 0.6 },
  paper: { near: true, reach: 3, least: 0.45, echo: 0.4 },
  refuse: { near: true, reach: 3, least: 0.45, echo: 0.5 },
  wave: { near: true, reach: 2.5, echo: 0.25 },
  talk: { near: true, reach: 2.5, echo: 0.5 },
  line: { near: true, reach: 6, least: 0.35, echo: 0.4 },
  build: { reach: 11, least: 0.25, echo: 0.7 },
  page: { near: true, reach: 2, echo: 0.1 },
};
// Things that happen by themselves can also be asked for.
const LIFE = ['sparrow', 'pigeon', 'bicycle', 'flap'];
/** Every name play() knows. */
export const NAMES = [...Object.keys(MOMENTS), 'arrive', 'bell', ...LIFE];

// The opening: the camera leaves the page in the window, and after two seconds it is outside. [seconds, what, where]
const OPENING = [[0.12, 'page'], [2.3, 'sparrow', { x: -12, y: 6, z: 8 }], [4.9, 'church'], [6.7, 'pigeon', { x: 9, y: 8, z: -3 }]];
const OPENING_SECONDS = 8.4;

export function createMoments({ bank, space, life, graph, rng }) {
  let queue = [], heard = {};

  function play(name, now, { position = null, volume = 1, seconds } = {}) {
    // two links of one post are painted at the same moment: that is one sound, not one sound twice as loud
    if (now - (heard[name] ?? -9) < 0.06) return 0;
    heard = { ...heard, [name]: now };
    if (name === 'arrive') return arrive(now, volume);
    if (name === 'bell') { life.toll(now, 1); return 9; }
    if (LIFE.includes(name)) return life.happen(name, now, { position, gain: 20 * Math.log10(Math.max(volume, 1e-3)) });
    const moment = MOMENTS[name];
    // your own voice is with you; somebody else's comes from the street
    const near = name === 'talk' || name === 'wave' ? !position : moment.near;
    return space.play(bank.take(name, seconds), { ...moment, near, at: now + 0.005, position, gain: volume * fromDb(rng.range(-1, 0.5)), rate: rng.range(0.975, 1.025) });
  }

  function arrive(now, volume) {
    graph.glass(true, now, 0.03);
    queue = OPENING.map(([after, what, position]) => ({ at: now + after, what, position, volume }));
    queue.push({ at: now + 0.35, open: true });
    return OPENING_SECONDS;
  }
  return {
    play,
    prepare() { for (const name of ['page', 'line', 'door', 'outside', 'paper', 'talk', 'wave', 'build', 'refuse']) bank.want(name); },
    /** True while the opening still holds the glass. */
    get opening() { return queue.some((q) => q.open); },
    tick(now) {
      const ripe = queue.filter((q) => q.at <= now);
      if (!ripe.length) return;
      queue = queue.filter((q) => q.at > now);
      for (const { at, what, position, volume, open } of ripe) {
        if (open) graph.glass(false, now, 0.55);
        else if (now - at > 2) continue; // too late to belong to the picture
        else if (what === 'church') space.play(bank.take('church'), { at: now + 0.02, gain: volume, far: [-0.55, -0.83], echo: 0 });
        else play(what, now, { position, volume });
      }
    },
    drop() { queue = []; heard = {}; },
  };
}
