// The stage of the Rehearsal quarter: runs a written scene with an invented counterpart. No model, no clock, no dice.
// A run is one frozen object that goes in and comes out; the visitor's words are in it and nowhere else.
import { createEar } from './hearing.js';
import { missing } from './remarks.js';

const KEYS = new Set(['any', 'has', 'lacks', 'starts', 'minWords', 'maxWords', 'number', 'amount', 'range', 'question', 'else']);
const SILENT = [7, 12]; // seconds before the first and before the second line about it; after that the counterpart waits without a word
const PAUSE = { least: 0.6, most: 1.2, words: 60 }; // seconds; a long answer is followed by a longer pause
export const STAGE = Object.freeze({
  stopped: 'We stop here.', // so that an answer that only sounded like "stop" does not end the play without a word; the page offers to go on
  machineAgain: 'As I said: the figure is invented, and its lines were written beforehand.',
});
const lower = (text) => text.toLowerCase().match(/[a-z']+/g) ?? [];
const need = (value, what) => { if (!value) throw new TypeError(what); return value; };

function checkScene(scene, words, rules) {
  need(scene?.beats?.length && scene.ends?.length && scene.counterpart?.offScript, 'A scene needs beats, ends and a counterpart with its lines for what is not in the script.');
  const places = new Set([...scene.beats, ...scene.ends].map((x) => x.id));
  for (const beat of scene.beats) {
    if (!beat.branches.at(-1)?.if.rule.else) throw new RangeError(`The last branch of ${scene.id}/${beat.id} has to fit always.`);
    for (const { if: { kind, rule }, go } of beat.branches) {
      if (!places.has(go)) throw new RangeError(`${scene.id}/${beat.id}/${kind} goes to ${go}, which does not exist.`);
      for (const key of Object.keys(rule)) if (!KEYS.has(key) || (rules && !(key in rules))) throw new RangeError(`Unknown rule "${key}" in ${scene.id}/${beat.id}/${kind}.`);
      for (const list of ['any', 'has', 'lacks', 'starts'].flatMap((k) => rule[k] ?? [])) if (!(list in words)) throw new RangeError(`Unknown word list "${list}" in ${scene.id}/${beat.id}/${kind}.`);
    }
  }
}
/** In scenes.json the help line stands in quotes inside a stage direction. Only the quoted part is spoken. */
const helpLine = (text) => { const m = /^(.*?)["“](.+?)["”]/s.exec(text); return m ? { line: m[2].trim(), do: m[1].trim() } : { line: text, do: '' }; };

/** Of a long answer the longest sentence, and of that not more than 20 words. */
function longest(text) {
  const words = text.split(/(?<=[.!?])\s+/).map((s) => s.split(/\s+/)).reduce((a, b) => (b.length > a.length ? b : a));
  return words.length > 20 ? `${words.slice(0, 20).join(' ')} …` : words.join(' ');
}

/** @typedef {{who:'counterpart'|'stage', name:string, line:string, wait:number, do:string}} Said  line '': only the gesture. wait: seconds before it
 *  @param {object} scene  one entry of the list `scenes`
 *  @param {{words:Object<string,string>, rules?:object, offScript?:{kind:string,pattern:string}[], machineLine:string, distressLine:string, tuning?:object}} o */
export function createScene(scene, { words, rules, offScript = [], machineLine, distressLine, tuning = {} }) {
  need(words && machineLine && distressLine, 'The stage needs the word lists, the line about the machine and the help line.');
  checkScene(scene, words, rules);
  const own = scene.counterpart, beats = new Map(scene.beats.map((b) => [b.id, b])), ends = new Map(scene.ends.map((e) => [e.id, e]));
  const known = new Set(lower([own.opening, ...scene.beats.flatMap((b) => [b.asks, ...b.branches.map((x) => x.then)])].join(' ')));
  const ear = createEar({ words, offScript, known, tuning });

  const pauseAfter = (n) => Math.round(10 * (PAUSE.least + (PAUSE.most - PAUSE.least) * Math.min(1, n / PAUSE.words))) / 10;
  const by = (beat, line, gesture = '', wait = PAUSE.least) => ({ who: 'counterpart', name: beat?.speaker ?? own.name, line, wait, do: gesture });
  const stage = (line, gesture = '') => ({ who: 'stage', name: '', line, wait: 0, do: gesture });
  /** A line of the counterpart that was heard before in this run is not said again, only its gesture is seen. */
  function speak({ say: before, ...state }, items, change = {}) {
    const said = new Set(state.said), say = [];
    for (const item of items) { const old = item.who === 'counterpart' && said.has(item.line); if (!old && item.line) said.add(item.line); say.push(Object.freeze(old ? { ...item, line: '' } : item)); }
    return { say: Object.freeze(say), state: Object.freeze({ ...state, ...change, said: Object.freeze([...said]) }) };
  }
  const answer = ({ state, say }, branch = null, sure = false, sign = null) => ({ state, say, branch, sure, sign, over: state.over });
  const beatIn = (state) => need(state?.scene === scene.id && (state.over || beats.has(state.beat)) && state, `This is not a run of the scene ${scene.id}.`) && beats.get(state.beat);

  function start(at, run) {
    const beat = beats.get(at);
    if (!beat) throw new RangeError(`The scene ${scene.id} has no place ${at}.`);
    const blank = { scene: scene.id, run, beat: at, said: [], heard: Object.freeze([]), silences: 0, over: false, end: null };
    const { state, say } = speak(blank, [by(beat, at === scene.beats[0].id ? own.opening : beat.asks)]);
    return Object.freeze({ ...state, say });
  }
  /** Seconds count from the last thing that anybody said. */
  function silence(state, beat, seconds) {
    const n = state.silences;
    if (n >= SILENT.length || seconds < SILENT[n]) return answer({ state, say: [] }, null, false, 'silence');
    return answer(speak(state, [by(beat, own.offScript.silence[n] ?? '')], { silences: n + 1 }), null, false, 'silence');
  }
  function outsideTheScene(state, beat, sign) {
    if (sign === 'stop') return answer(speak(state, [stage(STAGE.stopped)], { over: true }), null, true, sign);
    if (sign === 'danger') { const help = helpLine(distressLine); return answer(speak(state, [stage(help.line, help.do)], { over: true }), null, true, sign); }
    if (sign === 'machine') { const first = machineLine.replaceAll('{name}', beat.speaker.split(' ')[0]); return answer(speak(state, [stage(state.said.includes(first) ? STAGE.machineAgain : first)]), null, true, sign); }
    return answer(speak(state, [by(null, own.offScript[{ outside: 'elsewhere' }[sign] ?? sign] ?? '', 'waits')]), null, true, sign);
  }
  /** What is heard after an answer: the line of the branch, then the end or the next question, unless the line has asked it already. */
  function follow(state, beat, branch, sure, text, words_) {
    const end = ends.get(branch.go), next = beats.get(branch.go), items = [by(beat, branch.then, branch.do, pauseAfter(words_))];
    if (next?.timePasses) items.push(stage('', next.timePasses));
    if (end) items.push(by(null, end.line)); else if (!branch.asked) items.push(by(next, next.asks));
    const heard = Object.freeze([...state.heard, Object.freeze({ beat: beat.id, text: text.trim(), branch: branch.if.kind, sure })]);
    return answer(speak(state, items, { beat: end ? null : next.id, heard, silences: 0, over: Boolean(end), end: end?.id ?? null }), branch.if.kind, sure);
  }
  function hear(state, text, { silentFor = 0, second = null } = {}) {
    if (typeof text !== 'string') throw new TypeError('What was heard has to be a text; an empty one is silence.');
    if (!(silentFor >= 0)) throw new RangeError('Silence is counted in seconds, from 0.');
    const beat = beatIn(state);
    if (state.over) return answer({ state, say: [] }); // speech recognition may still deliver a sentence after the end
    const heard = ear.take(text), sign = heard.words ? ear.sign(heard) : null;
    if (sign) return outsideTheScene(state, beat, sign);
    if (!heard.words) return silence(state, beat, silentFor); // an "um" is no answer either
    const { branch, sure } = ear.choose(beat, heard, second);
    return follow(state, beat, branch, sure, text, heard.words);
  }
  /** One sentence to try again, or null. It says what the stage did not hear, for the stage can be wrong; never praise, never a grade. */
  function remark(state) {
    beatIn(state);
    if (!state.end) return null; // stopped, broken off or still running
    const open = state.heard.map((h) => ({ ...h, what: missing(scene, h) })).filter((h) => h.what);
    const one = open.find((h) => h.sure) ?? open[0];
    if (!one) return null;
    const sentence = longest(one.text);
    return Object.freeze({ beat: one.beat, sentence, missing: one.what, sure: one.sure, line: `One to try again: “${sentence}” What the stage did not hear in it: ${one.what}.` });
  }
  return Object.freeze({
    /** A new run. `say` in the state is what is heard first. at: another place than the first */
    begin: ({ at = scene.beats[0].id } = {}) => start(at, 1),
    /** @returns {{state:object, say:Said[], branch:string|null, sure:boolean, sign:string|null, over:boolean}} sign: why no branch was taken: danger, stop, machine, outside, help, begging, flattery, silence */
    hear, remark,
    /** The next run. It starts at the sentence of the remark, without one at the beginning. */
    again: (state) => start(remark(state)?.beat ?? scene.beats[0].id, state.run + 1),
    /** For the visitor's private notes: that they practised. Their words only if they want it, never what became of the talk and no sign of danger. */
    record: (state, { keepWords = false } = {}) => { beatIn(state); return { scene: scene.id, runs: state.run, ...(keepWords === true ? { words: state.heard.map(({ beat, text }) => ({ asked: beats.get(beat).asks, text })) } : {}) }; },
  });
}
