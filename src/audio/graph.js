// The way every sound takes to the ear:
//
//   street: wind, leaves, voices, birds, echoes  ->  glass (closed while a page is open)  -.
//   near: your steps, the door in your hand, paper  ---------------------------------------+-> guard -> volume -> loudspeaker
//
// It is built the same way for the real AudioContext and for the offline one the tests listen to.
import { fromDb } from './synth/dsp.js';
import { RATE, echoOf } from './recipes.js';

export const OPEN = RATE / 2; // Hz: a filter that takes nothing away. It cannot be set higher
const CLOSED = 620; // what a shop window lets through
const BEHIND_GLASS = fromDb(-7);

/** Moves a parameter toward `value` from wherever it is now, so there is never a jump. `slow` is the time in seconds for two thirds of the way. */
export const aim = (param, value, now, slow = 0.05) => { param.setTargetAtTime(value, now, slow); };

/** Straight up to -6 dBFS; whatever would go higher is rounded off and never passes -1. Built for inputs up to 2. */
function guardCurve() {
  const n = 4097, curve = new Float32Array(n), from = 0.5, room = 0.38;
  for (let i = 0; i < n; i++) { const v = (4 * i) / (n - 1) - 2, a = Math.abs(v); curve[i] = Math.sign(v) * (a <= from ? a : from + room * Math.tanh((a - from) / room)); }
  return curve;
}

export function createGraph(context, rng) {
  const node = (Kind, options, to) => { const n = new Kind(context, options); if (to) n.connect(to); return n; };
  const volume = node(GainNode, { gain: 0 }, context.destination);
  const guard = node(WaveShaperNode, { curve: guardCurve() }, volume);
  const together = node(GainNode, { gain: 0.5 }, guard); // the curve covers -2..2
  const near = node(GainNode, {}, together);
  const behind = node(GainNode, {}, together);
  const glass = node(BiquadFilterNode, { type: 'lowpass', frequency: OPEN, Q: -3 }, behind);
  glass.frequency.automationRate = 'k-rate'; // once every 128 samples is often enough, and far cheaper
  const street = node(GainNode, {}, glass);
  const always = node(GainNode, { gain: 0 }, street); // the ambience, which comes up slowly at the beginning

  // What the houses answer. A room costs processor time as long as anything is connected to it, heard or not, so only one of them is.
  const send = node(GainNode, { channelCount: 1, channelCountMode: 'explicit' }), rooms = {};
  for (const space of ['street', 'square']) {
    const [left, right] = echoOf(space, rng), buffer = context.createBuffer(2, left.length, RATE);
    buffer.copyToChannel(left, 0);
    buffer.copyToChannel(right, 1);
    const room = node(ConvolverNode, { disableNormalization: true, buffer, channelCount: 1, channelCountMode: 'explicit' }, street);
    rooms[space] = { door: node(GainNode, { gain: 0 }, room), open: false, leaves: Infinity };
  }

  let closed = null;
  return {
    near, street, always, volume, send,
    /** The street behind the window of a page: quieter and duller. */
    glass(on, now, slow = 0.14) {
      if (closed === on) return;
      closed = on;
      aim(glass.frequency, on ? CLOSED : OPEN, now, on ? slow : slow * 1.6);
      aim(behind.gain, on ? BEHIND_GLASS : 1, now, slow);
    },
    /** 'street': the houses answer early and close by. 'square': late and faint. Called often; the room you left is shut when it has faded. */
    answer(space, now, slow = 0.5) {
      for (const [name, room] of Object.entries(rooms)) {
        if (name === space && !room.open) { send.connect(room.door); aim(room.door.gain, 1, now, slow); room.open = true; room.leaves = Infinity; }
        if (name === space) { if (room.leaves < Infinity) { aim(room.door.gain, 1, now, slow); room.leaves = Infinity; } continue; }
        if (room.open && room.leaves === Infinity) { aim(room.door.gain, 0, now, slow); room.leaves = now + 7 * slow; }
        if (room.open && now > room.leaves) { send.disconnect(room.door); room.open = false; }
      }
    },
  };
}
