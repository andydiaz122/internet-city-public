// Where sounds come from. Left and right follow from the listener's position and heading, loudness and dullness from the distance.
//
// You hear with the camera's ears: heading is counted like its yaw (rig.yaw in player/camera.js), so 0 looks north, PI / 2 west, and
// ahead is (-sin h, 0, -cos h). The heading of a walker is another number, half a turn away.
import { clamp } from './synth/dsp.js';
import { OPEN, aim } from './graph.js';

const WIDTH = 0.75; // how far to one side a sound may move; all the way would be like wearing one half of a pair of headphones
const GONE = 90; // metres after which nothing is heard
const MOST = 26; // sounds at the same time

export function createSpace(context, graph) {
  const ear = { x: 0, y: 1.6, z: 0, heading: 0 }, sounding = new Set();
  let moved = -1;

  /** Where `position` lies for the ear: pan -1..1 and distance; `far` things have a direction (x, z) and no distance. */
  function direction({ position, far }) {
    const x = far ? far[0] : position.x - ear.x, z = far ? far[1] : position.z - ear.z, y = far ? 0 : (position.y ?? ear.y) - ear.y;
    const flat = Math.hypot(x, z) || 1e-6, distance = far ? 0 : Math.hypot(flat, y), k = far ? 1 : Math.min(1, flat / 1.5);
    const right = (Math.cos(ear.heading) * x - Math.sin(ear.heading) * z) / flat, ahead = (-Math.sin(ear.heading) * x - Math.cos(ear.heading) * z) / flat;
    return { pan: clamp(WIDTH * right * k, -1, 1), distance, behind: Math.max(0, -ahead) * k };
  }
  function settle(s, now, slow) {
    const { pan, distance, behind } = direction(s), g = s.gain * Math.max(s.least, s.reach / Math.max(s.reach, distance));
    aim(s.pan.pan, pan, now, slow);
    aim(s.level.gain, g, now, slow);
    if (s.dull) aim(s.dull.frequency, clamp(17000 * Math.exp(-Math.max(0, distance - s.reach) / 32) * (1 - 0.4 * behind), 700, OPEN), now, slow);
  }

  const space = {
    ear, direction,
    listen({ x, y, z, heading }) { Object.assign(ear, { x, y: y + 1.6, z, heading }); },
    /** Plays a buffer once.
     *  @param {{at:number, gain?:number, position?:object, far?:number[], reach?:number, least?:number, pan?:number, near?:boolean, echo?:number, rate?:number}} o
     *  reach: metres within which it has its full loudness; least: the smallest share of it that is left by distance
     *  @returns {number} seconds it lasts, 0 if it is too far away to be heard */
    play(buffer, { at, gain = 1, position = null, far = null, reach = 3, least = 0, pan = 0, near = false, echo = 0.7, rate = 1 }) {
      if (position && least === 0 && Math.hypot(position.x - ear.x, position.z - ear.z) > GONE) return 0;
      if (sounding.size >= MOST) { if (!near) return 0; sounding.values().next().value.stop(at); }
      const source = new AudioBufferSourceNode(context, { buffer, playbackRate: rate }), level = new GainNode(context, { gain }), side = new StereoPannerNode(context, { pan });
      const placed = Boolean(position || far), dull = placed ? new BiquadFilterNode(context, { type: 'lowpass', frequency: OPEN, Q: -3 }) : null, answer = echo > 0 ? new GainNode(context, { gain: echo }) : null;
      if (dull) { dull.frequency.automationRate = 'k-rate'; source.connect(dull).connect(level); } else source.connect(level);
      level.connect(side).connect(near ? graph.near : graph.street);
      if (answer) level.connect(answer).connect(graph.send);
      const sound = { position: position && { x: position.x, y: position.y, z: position.z }, far, gain, reach, least, level, dull, pan: side, placed,
        stop(when) { aim(level.gain, 0, when, 0.03); source.stop(when + 0.3); sounding.delete(sound); } };
      if (placed) {
        // the first value is set, not approached
        const { pan: p, distance, behind } = direction(sound), g = gain * Math.max(least, reach / Math.max(reach, distance));
        side.pan.value = p; level.gain.value = g;
        dull.frequency.value = clamp(17000 * Math.exp(-Math.max(0, distance - reach) / 32) * (1 - 0.4 * behind), 700, OPEN);
      }
      source.onended = () => { sounding.delete(sound); for (const n of [source, level, side, dull, answer]) n?.disconnect(); };
      sounding.add(sound);
      source.start(at);
      return buffer.duration / rate;
    },
    /** Sounds stay where they are while you walk and turn. */
    follow(now) {
      if (now - moved < 0.03) return;
      moved = now;
      for (const s of sounding) if (s.placed) settle(s, now, 0.06);
    },
    hush(now) { for (const s of [...sounding]) s.stop(now); },
    get count() { return sounding.size; },
  };
  return space;
}
