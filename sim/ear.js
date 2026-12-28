// Which of all the things that can be meant here somebody means. Two judges hear every remark. One finds the nearest among
// thousands of written examples (alike.js). The other has learned from all of them together which words speak for which
// meaning, so it also knows a remark whose words are spread over ten examples. What counts is what both find likely.
//
// The learning happens here, on the visitor's computer, in the first seconds of an evening, and always in the same way. It
// learns from the invented examples (sim/content/said) and never from a visitor; no remark is kept.
import { itFor, nearest, stem, wordsOf } from './alike.js';

/** How often the learner goes through all examples, how far it moves for one, and how much a meaning with few of them catches up. */
const ROUNDS = 8;
const STEP = 0.5;
const CATCHES_UP = 0.5;
/** A meaning that is as unlikely as this is left alone: that saves most of the work. */
const HARDLY = 0.002;
/** So much of the verdict is the learner's, as soon as a meaning has enough examples to learn from. */
const SHARE = 0.5;
const ENOUGH = 20;

/** What the learner looks at, and how much each kind counts beside a whole word: two words in a row, three letters, a question mark. */
const COUNTS = { word: 1, pair: 0.7, part: 0.35, form: 0.6, thing: 0.7 };
const DENIES = /^(?:not|never|no|nobody|nothing|cannot|\p{L}+n['’]t)$/u;

/** A reader of remarks: what stands in one, as names of traits. The things this table talks about are "it", whatever they are called. */
function traitsBy(its) {
  const things = Object.entries(its).map(([web, names]) => ({ web, called: itFor(names) }));
  return (raw) => {
    let text = raw.toLowerCase().replace(/[’`]/g, "'");
    const traits = new Map();
    const add = (kind, name) => traits.set(`${kind}:${name}`, COUNTS[kind]);
    for (const { web, called } of things) { const now = called(text); if (now !== text) add('thing', web); text = now; }
    const words = wordsOf(text);
    const stems = words.map((word) => (/^\d/.test(word) ? '#' : stem(word))).filter(Boolean);
    for (const word of stems) {
      add('word', word);
      if (word.length > 3) for (let i = 0; i < word.length; i++) add('part', `<${word}>`.slice(i, i + 3));
    }
    ['^', ...stems].forEach((word, i) => add('pair', `${word} ${stems[i] ?? '$'}`));
    if (/\?\s*$/.test(raw)) add('form', 'asks');
    if (words.some((word) => DENIES.test(word))) add('form', 'denies');
    return traits;
  };
}

/** Always the same order of the examples, a new one in every round. */
function* shuffled(count) {
  const order = Uint32Array.from({ length: count }, (_, i) => i);
  let state = 7;
  for (;;) {
    for (let i = count - 1; i > 0; i--) {
      state = (state * 16807) % 2147483647;
      const j = state % (i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }
    yield order;
  }
}

/**
 * Learns one weight for every trait and meaning: for each example it guesses, and moves the weights by how wrong it was
 * (multinomial logistic regression, steps after AdaGrad). A generator, so that a page can let it learn between two pictures.
 * @returns {Generator<void, (text: string) => Map<string, number>>} how likely every meaning is, all together 1
 */
function* learning(rows, its) {
  const traitsOf = traitsBy(its);
  const read = [];
  const often = new Map();
  for (const { text } of rows) {
    const traits = traitsOf(text);
    read.push(traits);
    for (const trait of traits.keys()) often.set(trait, (often.get(trait) ?? 0) + 1);
    if (read.length % 64 === 0) yield;
  }
  const place = new Map([...often.keys()].map((trait, i) => [trait, i]));
  const worth = (traits) => {
    const known = [...traits].filter(([trait]) => place.has(trait)).map(([trait, counts]) => [place.get(trait), counts * Math.log(1 + rows.length / often.get(trait))]);
    const size = Math.hypot(...known.map(([, value]) => value)) || 1;
    return known.map(([i, value]) => [i, value / size]);
  };
  const examples = [];
  for (const traits of read) { if (examples.push(worth(traits)) % 64 === 0) yield; }
  const meanings = [...new Set(rows.map(({ key }) => key))];
  const count = meanings.length;
  const right = rows.map(({ key }) => meanings.indexOf(key));
  const each = new Float64Array(count);
  for (const one of right) each[one] += 1;
  const weights = new Float32Array(place.size * count);
  const moved = new Float32Array(place.size * count).fill(1e-6);
  const likely = new Float64Array(count);
  const guess = (example) => {
    likely.fill(0);
    for (const [i, value] of example) for (let k = 0, at = i * count; k < count; k++, at++) likely[k] += value * weights[at];
    let top = -Infinity;
    for (let k = 0; k < count; k++) if (likely[k] > top) top = likely[k];
    let sum = 0;
    for (let k = 0; k < count; k++) { likely[k] = Math.exp(likely[k] - top); sum += likely[k]; }
    for (let k = 0; k < count; k++) likely[k] /= sum;
  };
  const orders = shuffled(rows.length);
  for (let round = 0; round < ROUNDS; round++) {
    for (const [n, one] of orders.next().value.entries()) {
      const example = examples[one];
      guess(example);
      const weight = (rows.length / count / each[right[one]]) ** CATCHES_UP;
      for (let k = 0; k < count; k++) {
        const wrong = weight * (likely[k] - (k === right[one] ? 1 : 0));
        if (Math.abs(wrong) < HARDLY) continue;
        for (const [i, value] of example) {
          const at = i * count + k;
          const push = wrong * value;
          moved[at] += push * push;
          weights[at] -= (STEP * push) / Math.sqrt(moved[at]);
        }
      }
      if (n % 16 === 0) yield;
    }
  }
  return (text) => { guess(worth(traitsOf(text))); return new Map(meanings.map((key, k) => [key, likely[k]])); };
}

/** In a wording "{name}" is somebody at the table, in a remark whoever is spoken of. */
const SOMEBODY = 'thatperson';
const named = (text) => text.replaceAll('{name}', SOMEBODY);

/** Does the work of a generator for so many milliseconds. True when it is finished; then `done` has what came of it. */
function goOn(work, ms) {
  const until = performance.now() + ms;
  while (!work.done && performance.now() <= until) {
    const { done, value } = work.steps.next();
    if (done) Object.assign(work, { done: true, value });
  }
  return !!work.done;
}

function createEar({ meanings, its, names }) {
  const rows = meanings.flatMap(({ key, like, asks, web }) => like.map((text) => ({ key, text: named(text), asks, own: its[web] })));
  const all = new Map(meanings.map((one) => [one.key, one]));
  /** While the table talks about the letter, "it" is the letter in everything that belongs to no subject of its own. */
  const shelves = new Map([...Object.keys(its), null].map((web) => [web, { steps: nearest(rows.map(({ own, ...row }) => ({ ...row, it: own ?? its[web] })), { names: [...names, SOMEBODY] }) }]));
  const learner = { steps: learning(rows, its) };
  const wants = [...shelves.values(), learner];
  return Object.freeze({
    /** Goes on learning for so many milliseconds; true when there is nothing left to learn. */
    learn(ms = Infinity) {
      const until = performance.now() + ms;
      return wants.every((work) => work.done || goOn(work, until - performance.now()));
    },
    /**
     * @param {string} text  what was said, without the name of whoever it was said to
     * @param {{current?: string|null, could?: (key: string, asks: boolean) => boolean}} now  the subject under way; what can be meant at all
     * @returns {{key: string, like: number, sure: number}[]} every meaning that shares something with the remark, the surest
     *   first. `like` is how near the nearest example is, `sure` the verdict of both judges
     */
    rank(text, { current = null, could = () => true } = {}) {
      const shelf = shelves.get(current) ?? shelves.get(null);
      goOn(shelf, Infinity);
      const near = shelf.value(named(text));
      const learned = learner.done ? learner.value(named(text)) : null;
      const open = [...all.values()].filter(({ key, asks }) => could(key, !!asks));
      const rest = learned ? open.reduce((sum, { key }) => sum + (learned.get(key) ?? 0), 0) || 1 : 1;
      return open.map(({ key, like: { length } }) => {
        const share = learned ? SHARE * Math.min(1, length / ENOUGH) : 0;
        const like = near.get(key) ?? 0;
        return { key, like, sure: like * (1 - share) + (share && share * (learned.get(key) ?? 0)) / rest };
      }).filter(({ sure }) => sure > 0.01).sort((a, b) => b.sure - a.sure);
    },
  });
}

/** Rooms are opened again and again with the same people and subjects. The last few ears are kept, so nothing is learned twice. */
const KEPT = 4;
const ears = [];
/** The ear for a graph (weave.js). `madeOf` lists what its meanings come from: the same parts make the same ear. */
export function earOf({ madeOf, meanings, it, names }) {
  const at = ears.findIndex((one) => one.madeOf.length === madeOf.length && one.madeOf.every((part, i) => part === madeOf[i]));
  const [found] = at < 0 ? [{ madeOf, ear: createEar({ meanings: meanings(), its: it, names: [...names] }) }] : ears.splice(at, 1);
  ears.unshift(found);
  ears.length = Math.min(ears.length, KEPT);
  return found.ear;
}
