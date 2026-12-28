// What is always there: the far hum, wind, leaves, the voices of the square, and on The Timeline the paper of the posters.
import { clamp, fromDb, toDb } from './synth/dsp.js';
import { aim } from './graph.js';
import { createBed } from './bed.js';
import { PLACES } from './places.js';

const TREES = [[0.94, 0.34], [-0.77, 0.64], [-0.17, -0.98]]; // three directions (x, z) in which leaves are heard; the wind reaches them one after the other
const POSTERS = 6.75; // metres from the middle of The Timeline to its panels

export function createAmbience({ context, bank, graph, space, wind, rng }) {
  const gain = (to, value = 0) => { const g = new GainNode(context, { gain: value }); g.connect(to); return g; };
  const side = (pan = 0) => { const p = new StereoPannerNode(context, { pan }); p.connect(graph.always); return p; };
  const layer = (name, out) => { const level = gain(out); return { name, level, bed: createBed(context, level, rng), now: 0, was: -1 }; };

  const hum = layer('hum', graph.always), air = layer('wind', graph.always), few = layer('fewLeaves', side());
  const leaves = TREES.map((far, i) => { const pan = side(); return { ...layer('leaves', pan), pan, far, late: i / 2 }; });
  const talkSide = side(), talk = { ...layer('voices', talkSide), pan: talkSide };
  const paper = [-1, 1].map((s) => { const pan = side(); return { ...layer('posters', pan), pan, across: s * POSTERS }; });
  const all = [hum, air, few, ...leaves, talk, ...paper];
  let here = null, before = 0;

  function set(l, db, now) {
    const value = db < -55 ? 0 : fromDb(db);
    if (Math.abs(value - l.was) > 0.015 * Math.max(value, l.was)) { l.was = value; aim(l.level.gain, value, now, 0.18); }
    // a layer that cannot be heard does not run
    if (value > 0) l.bed.tick(now, bank.loop(l.name)); else if (l.bed.playing) l.bed.stop(now + 1);
  }
  const turn = (l, target, now) => { if (Math.abs(target - (l.turned ?? 9)) > 0.01) { l.turned = target; aim(l.pan.pan, target, now, 0.07); } };

  for (const name of ['hum', 'wind', 'leaves', 'fewLeaves', 'voices']) bank.want(name);
  return {
    /** @param {string} place id of the place the listener is in */
    tick(now, place) {
      const p = PLACES[place];
      if (!here) here = { ...p }; // the first time there is nothing to glide from
      const k = 1 - Math.exp(-clamp(now - before, 0, 1) / 1.8);
      before = now;
      for (const key of ['hum', 'wind', 'leaves', 'paper']) here[key] += (p[key] - here[key]) * k;
      if (p.paper > -50) bank.want('posters');

      set(hum, here.hum, now);
      // Loudness follows the wind: twice the wind is about 4 dB more air and 6 dB more leaves. 0.38 is the wind of an average moment.
      const blow = (side_, steep) => steep * toDb(wind.at(now, side_) / 0.38);
      set(air, here.wind + blow(0.3, 0.7), now);
      set(few, here.leaves + blow(0.5, 0.35), now);
      for (const l of leaves) {
        set(l, here.leaves - 4 + blow(l.late, 1), now);
        turn(l, space.direction(l).pan, now);
      }
      // The voices belong to the square. In the streets they stay behind you.
      const { ear } = space, away = Math.hypot(ear.x, ear.z), d = space.direction({ position: { x: 0, z: 0 } });
      set(talk, here.wind * 0.5 - Math.max(0, 22 * Math.log10(Math.max(away, 1) / 20)), now);
      turn(talk, d.pan * Math.min(1, away / 24), now);
      for (const l of paper) {
        const across = l.across - ear.x;
        set(l, here.paper + blow(l.across > 0 ? 0.35 : 0.65, 1.05) - 14 * Math.log10(Math.max(4, Math.abs(across)) / 4) - 1, now);
        turn(l, space.direction({ position: { x: l.across, z: ear.z - 1.5 } }).pan, now);
      }
    },
    stop(now) { for (const l of all) l.bed.stop(now); },
  };
}
