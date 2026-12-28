// How far luck alone carries a count. The same way of behaving at the same table gives another number every evening,
// and as long as two evenings lie no further apart than that, they say nothing about anybody having changed.
import { drained, gettingReady, runsOf, valueOf } from './run.js';
import { fitted } from './standIn.js';

const freeze = Object.freeze;
const round = (value) => Math.round(value * 1000) / 1000;

/** The value below which a share of all evenings lies; between two evenings it is read off in between. `p` of n + 1 places, so that 5 to 95 holds 90 of 100 fresh ones. */
export function quantile(sorted, p) {
  const at = Math.min(sorted.length, Math.max(1, p * (sorted.length + 1))) - 1;
  const low = Math.floor(at);
  return sorted[low] + (at - low) * ((sorted[low + 1] ?? sorted[low]) - sorted[low]);
}

/** Too few to say where the last five of a hundred lie. */
const FEWEST = 40;
/**
 * The band of a count over runs: the 5th, the 50th and the 95th of a hundred evenings.
 * `apart` is how far two of these evenings lie apart in 90 of 100 pairs: less than that is luck.
 */
export function luckOf(runs, count) {
  const values = runs.evenings.map((one) => valueOf(one, count)).filter(Number.isFinite);
  if (values.length < FEWEST) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const [low, middle, high] = [0.05, 0.5, 0.95].map((p) => round(quantile(sorted, p)));
  const half = values.length >> 1;
  const gaps = values.slice(0, half).map((value, i) => Math.abs(value - values[half + i])).sort((a, b) => a - b);
  return freeze({ low, middle, high, apart: round(quantile(gaps, 0.9)), of: values.length });
}

const sentence = (words) => words[0].toUpperCase() + words.slice(1);

/** What is shown beside the visitor's own number, in the order of a sheet. `as` says how the number is read. */
export const BESIDE = freeze({
  turnShare: { is: 'your part of all remarks', as: 'percent' },
  wordShare: { is: 'your part of all words', as: 'percent' },
  share: { is: 'your part of the talking time', as: 'percent' },
  words: { is: 'words in one remark of yours', as: 'number' },
  longest: { is: 'words in your longest remark', as: 'whole' },
  questions: { is: 'questions you asked', as: 'whole' },
  askedOn: { is: 'times you asked on', as: 'whole' },
  ownStory: { is: 'things of your own you told', as: 'whole' },
  hedged: { is: 'remarks with a maybe or an I think', as: 'whole' },
  asked: { is: 'questions put to you', as: 'whole' },
});
const PLACES = freeze({ percent: 100, number: 10, whole: 1 });
/** The ends of a band are rounded outwards: nobody asks 1.1 questions, and the band must not get narrower by being written down. */
const written = (value, as, round = Math.round) => (as === 'percent' ? `${round(100 * value)} of 100` : String(round(value * PLACES[as]) / PLACES[as]));

/** From where to where the next evening may lie. Nobody says less than nothing, or more than all. */
const nextTo = (yours, apart, as) => freeze({ low: round(Math.max(0, yours - apart)), high: round(Math.min(as === 'percent' ? 1 : Infinity, yours + apart)) });

/**
 * Beside each count of an evening the band that luck gives somebody who behaves in the same way, a hundred evenings long
 * (`low`, `middle`, `high`), and how far the visitor's next evening may lie from this one although nobody has changed
 * anything (`next`). The two are not the same. This evening was luck as well, so the band sits a little to one side: for
 * the part of all remarks it holds the next evening 79 times in 100, and `next` holds it 91 times (measured with ways whose
 * true shares are known). The weakest row is the longest remark: there `next` holds only 84.
 * For somebody who went early there is no row for a share: over the part of all remarks `next` held only 8 to 84 of 100, over the questions 88 to 100.
 * Neither says whether this evening was a usual one.
 * @param {object} o `evenings`, `seed`, and `vary`, `card`, `mode`, `floor` as for a run; `quiet` when the visitor fell silent early (`quietOf`); `left` when they left
 */
export function* bandOf(counts, room, library, { evenings = 100, seed = 'band', quiet, left, ...more } = {}) {
  const graphs = yield* gettingReady(room, library, more);
  const strategy = yield* fitted(counts, { room, library, quiet, left, seed, graphs, ...more });
  const runs = yield* runsOf({ room, library, strategy, evenings, seed, graphs, reads: false, ...more });
  const yours = { ...counts, turnShare: counts.of ? counts.turns / counts.of : null };
  const rows = Object.entries(BESIDE).filter(([count, { as }]) => Number.isFinite(yours[count]) && (as !== 'percent' || left === undefined)).map(([count, { is, as }]) => {
    const band = luckOf(runs, count);
    if (!band) return null;
    const next = nextTo(yours[count], band.apart, as);
    return freeze({ count, is, as, yours: round(yours[count]), ...band, next, says: `${sentence(is)}: ${written(yours[count], as)}. If you did everything the same again, luck alone could put it anywhere from ${written(next.low, as, Math.floor)} to ${written(next.high, as, Math.ceil)}.` });
  }).filter(Boolean);
  return freeze({ format: 'band/1', room: room.id, evenings, about: strategy.says, rows: freeze(rows) });
}
export const bandFor = (counts, room, library, options) => drained(bandOf(counts, room, library, options));
