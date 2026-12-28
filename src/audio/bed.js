// Something that goes on for hours, made of a few seconds of sound. Playing those seconds round and round would give the ear a rhythm to
// find; so a bed stays only a while in one part of the sound, then moves to another part, hidden in a long crossfade.
const FADE = 2.4;
const STEPS = 33;
const rise = Float32Array.from({ length: STEPS }, (_, i) => Math.sin((Math.PI / 2) * (i / (STEPS - 1))));
const fall = Float32Array.from(rise).reverse();

/** @returns {{tick(now:number, buffer:AudioBuffer|null):void, stop(at:number):void, playing:boolean}} */
export function createBed(context, out, rng) {
  let piece = null, until = 0; // the part that is playing, and when the next one takes over
  function leave(at) {
    piece.gain.gain.setValueCurveAtTime(fall, at, FADE);
    piece.source.stop(at + FADE + 0.02);
    piece = null;
  }
  return {
    get playing() { return Boolean(piece); },
    /** Call it now and then. If nobody does, the part that is playing goes on. */
    tick(now, buffer) {
      if (!buffer || (piece && now < until - 0.3)) return;
      const at = Math.max(now + 0.02, piece ? until : 0), source = new AudioBufferSourceNode(context, { buffer, loop: true }), gain = new GainNode(context, { gain: 0 });
      source.connect(gain).connect(out);
      source.onended = () => { source.disconnect(); gain.disconnect(); };
      gain.gain.setValueCurveAtTime(rise, at, FADE);
      source.start(at, rng() * buffer.duration);
      if (piece) leave(at);
      piece = { source, gain, up: at + FADE + 0.001 };
      until = at + FADE + rng.range(4, 9);
    },
    /** Fades away. A part that is still coming up finishes that first, because two curves on one gain must not overlap. */
    stop(now) { if (piece) leave(Math.max(now + 0.02, piece.up)); },
  };
}
