// What happens by itself: a sparrow, pigeons, a poster in a gust, a bicycle bell streets away, and the church on the hour.
import { PLACES } from './places.js';
import { fromDb } from './synth/dsp.js';

const AXIS = { timeline: [0, -1], com: [1, 0], localhost: [0, 1], org: [-1, 0] };
const CHURCH = [-0.55, -0.83]; // the direction (x, z) in which its tower stands
const BETWEEN_STROKES = 2.7;

// How far each one carries. `rest`: the shortest pause in seconds before it may happen again.
const KINDS = {
  sparrow: { reach: 9, high: [3.5, 8], away: [6, 21], rest: 4, echo: 0.8, gain: [-6, 1] },
  pigeon: { reach: 8, high: [5, 11], away: [8, 22], rest: 12, echo: 0.8, gain: [-4, 1] },
  flap: { reach: 7, high: [1.6, 2.2], away: [2, 15], rest: 3, echo: 0.4, gain: [-4, 1], windy: 0.4 },
  bicycle: { distant: true, rest: 70, echo: 0.5, gain: [-2, 2] },
};

/** @param {{street?:boolean}} o street: false for nothing that happens by itself; what is asked for is still heard */
export function createLife({ bank, space, wind, rng, clock, street = true }) {
  const next = {};
  let place = null, hour = clock().getHours(), strokes = null;

  // The pauses between two calls are drawn so that the average is right and no rhythm appears: mostly short, sometimes long.
  const pause = (kind, every) => KINDS[kind].rest + Math.max(1, every - KINDS[kind].rest) * -Math.log(1 - 0.97 * rng());

  function spot({ away, high }) {
    const { ear } = space, y = rng.range(...high), axis = AXIS[place];
    const near = (v) => (place === 'square' ? Math.max(-22, Math.min(22, v)) : v);
    if (!axis) { const a = rng() * 2 * Math.PI, d = rng.range(...away); return { x: near(ear.x + Math.sin(a) * d), y, z: near(ear.z + Math.cos(a) * d) }; }
    // in a street things sit along the houses and in the trees, not behind the fronts
    const s = rng.range(...away) * (rng.chance(0.5) ? 1 : -1), side = rng.range(6, 9.5) * (rng.chance(0.5) ? 1 : -1);
    return axis[0] ? { x: ear.x + s, y, z: side } : { x: side, y, z: ear.z + s };
  }
  function happen(kind, now, { gain = 0, position } = {}) {
    const k = KINDS[kind], loud = fromDb(gain + rng.range(...k.gain)), rate = rng.range(0.97, 1.03);
    const a = rng() * 2 * Math.PI, where = k.distant ? { far: [Math.sin(a), Math.cos(a)] } : { position: position || spot(k), reach: k.reach };
    return space.play(bank.take(kind), { at: now + 0.02, gain: loud, rate, echo: k.echo, ...where });
  }
  /** The church: on the hour by the visitor's own clock, and whenever toll() asked for it. */
  function ring(now) {
    if (strokes && now >= strokes.next) {
      space.play(strokes.buffer, { at: now + 0.02, gain: rng.range(0.88, 1), far: CHURCH, echo: 0 });
      strokes.next += BETWEEN_STROKES * rng.range(0.995, 1.005);
      if (strokes.next < now) strokes = null; // the city was away for a while; a late bell would tell the wrong time
      else if (--strokes.left === 0) { strokes = null; bank.want('church'); }
    }
    const time = clock();
    if (time.getHours() === hour) return;
    hour = time.getHours();
    if (time.getMinutes() < 2) toll(now, hour % 12 || 12);
  }
  function toll(now, count) { strokes = { left: count, next: now + 0.1, buffer: bank.take('church') }; }

  return {
    prepare() { for (const kind of ['sparrow', 'pigeon', 'bicycle', 'church']) bank.want(kind); },
    tick(now, id) {
      ring(now);
      const moved = id !== place;
      place = id;
      if (!street) return;
      if (moved) {
        // the first moments in a place are its introduction, so something is heard soon
        for (const kind of Object.keys(KINDS)) { const every = PLACES[place].every[kind]; next[kind] = every ? now + Math.min(pause(kind, every), every) * rng.range(0.3, 1) : Infinity; }
        if (PLACES[place].every.flap) bank.want('flap');
      }
      for (const kind of Object.keys(KINDS)) {
        if (now < next[kind]) continue;
        if (KINDS[kind].windy && wind.at(now, 0.5) < KINDS[kind].windy) { next[kind] = now + 1; continue; } // it waits for a gust
        const late = now - next[kind];
        next[kind] = now + pause(kind, PLACES[place].every[kind]);
        if (late < 5) happen(kind, now); // after a longer absence nothing is made up for
      }
    },
    happen,
    toll,
  };
}
