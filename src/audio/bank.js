// Sounds are made here, a few milliseconds at a time while the page has nothing better to do, and kept until they are needed.
// A sound that has been heard is replaced by another one, so a door never closes twice in the same way.
import { settingLoudness } from './synth/dsp.js';
import { RATE, RECIPES } from './recipes.js';

/** Runs `work(more)` when the browser is idle; `more()` says whether there is still time. */
function whenIdle(work) {
  if (typeof requestIdleCallback === 'function') return requestIdleCallback((deadline) => work(() => deadline.timeRemaining() > 4 || deadline.didTimeout), { timeout: 400 });
  return setTimeout(() => { const end = performance.now() + 4; work(() => performance.now() < end); }, 30);
}

/** @param {{context:BaseAudioContext, rng:Function, idle?:Function, onReady?:Function}} o */
export function createBank({ context, rng, idle = whenIdle, onReady = () => {} }) {
  const shelves = new Map(), jobs = [];
  let waiting = false, open = false;

  const shelf = (name) => shelves.get(name) || shelves.set(name, { ready: [], last: null, coming: 0 }).get(name);
  function begin(name, seconds) {
    const recipe = RECIPES[name], rate = Math.round(RATE * (recipe.share || 1));
    return { name, rate, work: making(recipe, rate, seconds) };
  }
  function* making(recipe, rate, seconds) {
    const channels = yield* recipe.make(rate, rng, seconds);
    yield;
    return yield* settingLoudness(channels, rate, recipe.lufs, recipe.by);
  }
  /** One small piece of work. Returns true when the sound is finished. */
  function proceed(job) {
    const { value: channels, done } = job.work.next();
    if (!done) return false;
    const buffer = context.createBuffer(channels.length, channels[0].length, job.rate);
    channels.forEach((c, i) => buffer.copyToChannel(c, i));
    shelf(job.name).ready.push(buffer);
    return true;
  }
  function finish(job) { while (!proceed(job)); shelf(job.name).coming--; }

  function go() {
    if (waiting || !open || !jobs.length) return;
    waiting = true;
    idle((more) => {
      waiting = false;
      if (!open) return;
      // the list may have become empty since this was asked for: take() finishes what is needed at once
      while (jobs.length) {
        if (proceed(jobs[0])) {
          const { name } = jobs.shift();
          shelf(name).coming--;
          onReady(name);
        }
        if (!more()) break;
      }
      go();
    });
  }

  const bank = {
    /** Have `count` different ones of this sound ready soon. */
    want(name, count = RECIPES[name].keep || 1) {
      const s = shelf(name);
      while (s.ready.length + s.coming < count) { s.coming++; jobs.push(begin(name)); }
      go();
    },
    /** The buffer of something that goes on, or null while it is still being made. */
    loop: (name) => shelf(name).ready[0] || null,
    /** A sound to be heard now. If none lies ready it is made on the spot, and so is one that has to last a certain time. */
    take(name, seconds) {
      const s = shelf(name), several = RECIPES[name].keep || 1;
      if (seconds) { s.coming++; finish(begin(name, seconds)); return s.ready.pop(); }
      while (!s.ready.some((b) => b !== s.last)) { // never the same one twice in a row, however busy the page is
        const i = jobs.findIndex((j) => j.name === name);
        if (i >= 0) finish(jobs.splice(i, 1)[0]); else { s.coming++; finish(begin(name)); }
      }
      s.last = rng.pick(s.ready.filter((b) => b !== s.last));
      // Of a footstep several lie ready and are used again, but now and then one is replaced, so that no walk is the same as the one before.
      if (several === 1 || (s.ready.length === several && rng.chance(0.25))) s.ready = s.ready.filter((b) => b !== s.last);
      bank.want(name, several);
      return s.last;
    },
    /** Nothing is made while the sound is off. */
    open(on) { open = on; go(); },
    get busy() { return jobs.length > 0; },
  };
  return bank;
}
