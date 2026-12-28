// One talk in time: what is said comes after its pause and lasts as long as it takes to say it; then it is the visitor's turn, and silence
// begins to count. Without a clock and without a voice of its own, so that a test can run through ten minutes in a moment.
import { STAGE } from './scene.js';

const READING = { word: 0.34, least: 1.3, gesture: 1.6 }; // seconds a line stays when nobody speaks it
const STOPPED = Object.freeze({ who: 'stage', name: '', line: STAGE.stopped, wait: 0, do: '' });
const NEVER_ENDS = 3; // a voice that takes so many times as long as reading has got stuck somewhere

export const secondsFor = (line) => (line ? Math.max(READING.least, 0.6 + line.split(/\s+/).length * READING.word) : READING.gesture);

/** @param {{scene:object, harder?:object, voice?:{say(line:string, name:string, done:()=>void):boolean, stop():void}, on:(what:string, given?:object)=>void}} o
 *    scene: from createScene; harder: from createHarder; voice.say answers whether it will speak at all
 *    on: 'say' { who, name, line, do }, 'quiet' (the line is over), 'turn' (the visitor's), 'over' { sign, state } */
export function createTalk({ scene, harder = null, voice = null, on }) {
  let state = null, queue = [], now = null, left = 0, silent = 0, turn = false, writing = false, after = null, sign = null, answers = 0, clock = null;

  function start(next) {
    state = next; queue = [...(harder?.opening(next.beat, next.say) ?? next.say)]; now = null; left = queue[0]?.wait ?? 0; silent = 0; answers = 0; after = null; sign = null; turn = false; writing = false;
    clock = harder?.seconds ?? null;
    if (!queue.length) yours();
  }
  function yours() { turn = true; silent = 0; on('turn'); }
  function speak() {
    now = queue.shift();
    on('say', now);
    const spoken = now, long = secondsFor(now.line);
    left = long;
    if (now.line && now.who === 'counterpart' && voice?.say(now.line, now.name, () => { if (now === spoken) left = 0.15; })) left = long * NEVER_ENDS;
  }
  function quiet() {
    now = null;
    on('quiet');
    if (queue.length) { left = queue[0].wait; return; }
    if (after) { const { over } = after; after = null; if (over) { finish(); return; } }
    yours();
  }
  function finish() { turn = false; clock = null; on('over', { sign, state }); }
  function take(answer, extra = []) {
    ({ state } = answer);
    sign = answer.over ? answer.sign : null;
    turn = false;
    queue = extra.length ? [answer.say[0], ...extra, ...answer.say.slice(1)] : [...answer.say];
    after = { over: answer.over };
    if (queue.length) left = queue[0].wait; else if (answer.over) finish(); else yours();
  }
  /** What is being said is over at once, and what comes next comes now. */
  function skip() { voice?.stop(); if (now) quiet(); if (queue.length) left = 0; }
  function halt(why) { silence(); sign = why; state = { ...state, over: true }; if (why === 'stop') on('say', STOPPED); finish(); }
  function silence() { voice?.stop(); queue = []; after = null; if (now) { now = null; on('quiet'); } }

  return {
    get state() { return state; },
    /** Whose turn it is, and whether anything goes on at all. */
    get turn() { return turn; },
    get running() { return Boolean(state) && (!state.over || Boolean(now) || queue.length > 0); },
    get saying() { return now; },
    /** Seconds that are left when there is only so much time, or null. */
    get clock() { return clock; },
    begin: (at) => start(at ? scene.begin({ at }) : scene.begin()),
    /** At most one sentence to try again, see scene.js. */
    remark: () => (state ? scene.remark(state) : null),
    /** Once more from the sentence of the remark. */
    again() { const next = scene.again(state); start(next); },
    /** The visitor has said something. What the other one still has to say comes first, or they would answer a question nobody has asked yet:
     *  then nothing is heard, only their next line comes at once. The last line can be cut short, as in life. @returns the answer, or null */
    hear(text) {
      const words = String(text ?? '').trim();
      if (!state) return null;
      const meant = words ? scene.hear(scene.begin(), words, {}).sign : null; // whoever is in danger or wants to stop is heard at any moment
      if (meant === 'danger' || meant === 'stop') { halt(meant); return { sign: meant, branch: null }; }
      if (queue.length || (now && (!words || state.over))) { skip(); return null; }
      if (state.over || !words) return null;
      silence();
      writing = false;
      const answer = scene.hear(state, words, {});
      if (answer.branch) answers++;
      take(answer, answer.branch && !answer.over ? harder?.after(answers) ?? [] : []);
      return answer;
    },
    /** Somebody who writes is not silent. */
    typing(text) { writing = Boolean(text.trim()); silent = 0; },
    /** At once, whatever is just being said. */
    stop() { if (!state || (state.over && !now && !queue.length)) return; if (state.over) { silence(); finish(); } else halt('stop'); },
    /** Gone without a word: the visitor has left. */
    leave() { silence(); turn = false; clock = null; state = null; },
    tick(dt) {
      if (!state) return;
      if (now || queue.length) {
        left -= dt;
        if (left > 0) return;
        if (now) quiet(); else speak();
        return;
      }
      if (!turn || state.over) return;
      if (clock !== null) { clock = Math.max(0, clock - dt); if (!clock) { halt('time'); return; } }
      if (writing) return;
      silent += dt;
      if (harder?.hurry && silent < 7 && silent >= harder.hurry.after && !harder.hurried(state.beat)) { queue = [harder.hurry.say]; left = 0; turn = false; after = null; return; }
      const answer = scene.hear(state, '', { silentFor: silent });
      if (!answer.say.length) return;
      take(answer);
    },
  };
}
